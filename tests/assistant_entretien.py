"""Assistant : actions de fin de semaine, de fin de période et d'entretien (sauvegarde en retard, erreurs à
transmettre, rapport de la semaine, cahier journal Word de la semaine suivante, fin de période, applis du Store)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES

PLAN = [
    {"debut": "08:30", "fin": "10:00", "titre": "Lecture", "type": "francais", "icone": "livre"},
    {"debut": "10:30", "fin": "11:30", "titre": "Nombres", "type": "maths", "icone": "nombres"},
    {"debut": "13:30", "fin": "16:30", "titre": "Sport", "type": "eps", "icone": "eps"},
]


async def heure(page, annee, mois, j, h, minutes):
    """« maintenant() » suit l'horloge de la page à partir de ?t= : on avance l'horloge de l'écart voulu (mois de 0 à 11)."""
    millisecondes = await page.evaluate(
        f"Date.now() + (new Date({annee},{mois},{j},{h},{minutes}).getTime() - maintenant().getTime())"
    )
    await page.clock.set_fixed_time(millisecondes / 1000)


async def conseils(page):
    """Ouvre l'onglet « Conseils » de l'assistant s'il n'est pas déjà affiché, et rend les conseils affichés."""
    if not await page.locator("#panneau-assistant").count():
        await page.evaluate("Assistant.onglet='conseils'; Assistant.ouvrir()")
    if await page.evaluate("Assistant.onglet") != "conseils":
        await page.locator("[data-as-onglet=conseils]").click()
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("document.querySelector('#assistantConseils')?.getAttribute('aria-busy') === 'false'")
    if (
        await page.locator("#assistantTout").count()
        and "Voir seulement" not in await page.locator("#assistantTout").inner_text()
    ):
        await page.locator("#assistantTout").click()
    return await page.evaluate(
        "[...document.querySelectorAll('#assistantConseils .assistantCarte')].map(c => c.dataset.regleConseil)"
    )


async def calme(page):
    await page.wait_for_function(
        "!Assistant._enCours && !Assistant._annulation && document.querySelector('#assistantConseils')?.getAttribute('aria-busy') === 'false'"
    )


async def agir(page, id):
    await page.locator(f'#assistantConseils [data-regle-conseil="{id}"] [data-as-action]').click()
    await calme(page)


async def journal(page):
    return await page.evaluate("Actions.prefs().journal.map(x => [x.id, x.texte, !!x.annule, !!x.auto])")


async def fichier(page, chemin):
    """Lit un fichier du dossier de la classe et rend son texte et sa date de modification, ou rien s'il n'existe pas."""
    return await page.evaluate(
        """async c => { try { const p = c.split('/'), n = p.pop(); let d = Store.dir; for (const x of p) d = await d.getDirectoryHandle(x);
      const f = await (await d.getFileHandle(n)).getFile(); return {texte:await f.text(), modif:f.lastModified}; } catch { return null; } }""",
        chemin,
    )


async def verifier_les_actions_de_fin_de_periode(page):
    """Vérifie, un jeudi de fin de période, le registre d'actions (la fin de période ne fait que signaler)."""
    # jeudi 17 décembre 2026, avant-dernier jour de classe de la période 2 (vacances de Noël le samedi 19)
    await page.goto(url() + "?t=2026-12-17T17:00")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.locator("#btnStart").click()
    await page.wait_for_timeout(900)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(x=>x.remove())")
    await page.evaluate(
        """async () => { const d = await navigator.storage.getDirectory(); for await (const n of d.keys()) await d.removeEntry(n, {recursive:true}); await Dossier.brancher(d); }"""
    )
    await page.evaluate(
        """plan => {
              Store.set('eleves', {liste:['Alice','Bruno','Chloé','David'], horsTirage:[]});
              Store.set('edt', {jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j=>[j,structuredClone(plan)]))});
              Store.set('cj', {jours:{}, imports:{}, bilans:{}});
              Store.set(Store.cleJour(), {date:texteDeLaDate(maintenant()), absents:[], appel:{matin:{absents:[], valide:'x'}, apm:{absents:[], valide:'x'}}, deroule:{journal:plan.map((s, i) => ({i, titre:s.titre, statut:'fait'}))}});
              Store.set('rappels', {liste:[]}); toutRafraichir();
            }""",
        PLAN,
    )
    await page.wait_for_function("Sauvegarde.autoFaite === Store.dir", timeout=20000)

    # Registre : cinq actions de plus, déclarées par leurs modules ; la fin de période ne fait que signaler.
    ids = await page.evaluate("Actions.liste.map(a=>a.id)")
    assert {"sauvegarde", "erreurs", "rapport-semaine", "cahier-journal", "fin-periode"} <= set(ids), ids
    assert await page.evaluate(
        "['sauvegarde','rapport-semaine'].every(i => Actions.trouver(i).niveaux.includes('auto')) && ['erreurs','cahier-journal','fin-periode'].every(i => !Actions.trouver(i).niveaux.includes('auto'))"
    )
    assert await page.evaluate("typeof Actions.trouver('fin-periode').faire") == "undefined"
    await page.evaluate("Assistant.onglet='conseils'; Assistant.ouvrir()")
    await conseils(page)
    await page.evaluate("Assistant.reglerActions(), 0")
    await page.locator(".assistantReglageDialogue").wait_for(state="visible")
    assert (
        await page.locator('.assistantReglageDialogue [data-action="fin-periode"] [data-mode="proposer"]').inner_text()
        == "Signaler"
    )
    assert (
        await page.locator('.assistantReglageDialogue [data-action="sauvegarde"] [data-mode="proposer"]').inner_text()
        == "Proposer"
    )
    await page.locator(".assistantReglageDialogue [data-ok]").click()
    await calme(page)


async def verifier_rien_d_inutile(page):
    """Vérifie qu'aucun conseil inutile n'est proposé quand tout est à jour."""
    # Rien d'inutile : Sauvegarde.auto vient de faire la sauvegarde ; pas de cahier journal Word dans cette classe ;
    # jeudi n'est pas la fin de la semaine ; aucune donnée dans Résultats ; pas d'application Windows.
    conseils_affiches = await conseils(page)
    for x in ["sauvegarde", "erreurs", "rapport-semaine", "cahier-journal", "fin-periode"]:
        assert x not in conseils_affiches, (x, conseils_affiches)

    # Sauvegarde en retard : proposée, faite d'un clic, notée sans « Annuler » ; puis faite seule en automatique.
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.derniereSauvegarde = ajouterJours(maintenant(), -10).toISOString(); Store.set('prefs', p); })()"
    )
    conseils_affiches = await conseils(page)
    assert "sauvegarde" in conseils_affiches, conseils_affiches
    assert "il y a 10 jours" in await page.locator('#assistantConseils [data-regle-conseil="sauvegarde"]').inner_text()
    nb_sauvegardes_avant = await page.evaluate("(async () => (await Sauvegarde.liste()).length)()")
    await agir(page, "sauvegarde")
    assert await page.evaluate("(async () => (await Sauvegarde.liste()).length)()") == nb_sauvegardes_avant + 1
    assert await page.evaluate("Sauvegarde.age() < 1")
    assert (await journal(page))[-1][:3] == [
        "sauvegarde",
        "Sauvegarde du dossier faite (dossier « sauvegardes »)",
        False,
    ]
    assert await page.locator("#assistantJournalSection li").last.locator("[data-as-annuler]").count() == 0
    assert "sauvegarde" not in await conseils(page)
    await heure(page, 2026, 11, 17, 17, 30)
    await page.evaluate(
        "Actions.regler('sauvegarde', 'auto'), (() => { const p = Store.get('prefs'); p.derniereSauvegarde = ajouterJours(maintenant(), -8).toISOString(); p.actions.journal = []; Store.set('prefs', p); })()"
    )
    await page.evaluate("Panneaux.fermer('assistant')")
    await page.evaluate("Assistant.signaler()")
    await page.wait_for_function("Actions.prefs().journal.some(x => x.id === 'sauvegarde' && x.auto)")
    assert await page.evaluate("Sauvegarde.age() < 1")
    await page.evaluate("Actions.regler('sauvegarde', 'proposer')")
    return conseils_affiches


async def verifier_les_erreurs_notees(page):
    """Vérifie la copie du journal des erreurs notées sur ce poste."""
    # Erreurs notées sur ce poste : copier le journal (sans donnée de la classe), puis plus de carte jusqu'à la suivante.
    await page.evaluate(
        "JournalErreurs.vider(), JournalErreurs.noter('erreur', 'Erreur fictive du scénario', 'ligne 1:1')"
    )
    conseils_affiches = await conseils(page)
    assert "erreurs" in conseils_affiches, conseils_affiches
    assert (
        "1 erreur notée sur ce poste"
        in await page.locator('#assistantConseils [data-regle-conseil="erreurs"]').inner_text()
    )
    await agir(page, "erreurs")
    assert "Erreur fictive du scénario" in await page.evaluate("navigator.clipboard.readText()")
    assert "erreurs" not in await conseils(page)
    await page.evaluate("JournalErreurs.noter('promesse', 'Seconde erreur fictive', '')")
    assert "erreurs" in await conseils(page)
    await page.evaluate("JournalErreurs.vider(), JournalErreurs.marquerVu()")

    # Fin de semaine : vendredi 18 décembre, 17 h, bilan complet → rapport de la semaine (en plus du rapport du jour).
    await heure(page, 2026, 11, 18, 17, 0)
    await page.evaluate(
        """plan => Store.set(Store.cleJour(), {date:texteDeLaDate(maintenant()), absents:[], appel:{matin:{absents:[], valide:'x'}, apm:{absents:[], valide:'x'}},
              deroule:{journal:plan.map((s, i) => ({i, titre:s.titre, statut:'fait'}))}})""",
        PLAN,
    )
    conseils_affiches = await conseils(page)
    assert "rapport-semaine" in conseils_affiches and "rapport" in conseils_affiches, conseils_affiches
    assert (
        "semaine du lundi 14 décembre 2026"
        in await page.locator('#assistantConseils [data-regle-conseil="rapport-semaine"]').inner_text()
    )
    await agir(page, "rapport-semaine")
    rapport = await fichier(page, "rapports/rapport-semaine-du-2026-12-14.md")
    assert rapport and "# Rapport de la semaine du lundi 14 décembre 2026" in rapport["texte"], rapport
    assert "rapport-semaine" not in await conseils(page)
    return conseils_affiches, rapport


async def verifier_le_cahier_journal_word(page):
    """Vérifie le cahier journal Word de la semaine suivante, proposé seulement à qui en a déjà un."""
    # Cahier journal Word : seulement pour qui en a déjà un ; la semaine de classe suivante est celle du 4 janvier.
    assert "cahier-journal" not in await conseils(page)
    await page.evaluate(
        "Store.set('cj', {...Store.get('cj'), imports:{'Cahier journal - semaine du 7 décembre 2026.docx':1}})"
    )
    conseils_affiches = await conseils(page)
    assert "cahier-journal" in conseils_affiches, conseils_affiches
    assert (
        "semaine du lundi 4 janvier 2027"
        in await page.locator('#assistantConseils [data-regle-conseil="cahier-journal"]').inner_text()
    )
    await agir(page, "cahier-journal")
    nom = "cahier-journal/Cahier journal - semaine du 4 janvier 2027.docx"
    rapport = await fichier(page, nom)
    assert rapport and rapport["texte"].startswith("PK"), "fichier Word absent"
    assert "Cahier journal - semaine du 4 janvier 2027.docx" in await page.evaluate(
        "Object.keys(Store.get('cj').imports)"
    )
    assert "cahier-journal" not in await conseils(page)
    # Annuler : le fichier non modifié est retiré, la carte revient
    await page.locator("#assistantJournalSection li").last.locator("[data-as-annuler]").click()
    await calme(page)
    assert await fichier(page, nom) is None
    assert "Cahier journal - semaine du 4 janvier 2027.docx" not in await page.evaluate(
        "Object.keys(Store.get('cj').imports)"
    )
    assert "cahier-journal" in await conseils(page)
    # recréé puis modifié dans Word : « Annuler » le garde et le dit
    await agir(page, "cahier-journal")
    await page.wait_for_timeout(1100)
    await page.evaluate(
        """async n => { const d = await Store.dir.getDirectoryHandle('cahier-journal'), w = await (await d.getFileHandle(n)).createWritable(); await w.write('PK modifié'); await w.close(); }""",
        nom.split("/")[1],
    )
    await page.locator("#assistantJournalSection li").last.locator("[data-as-annuler]").click()
    await calme(page)
    assert await fichier(page, nom) is not None
    assert (await journal(page))[-1][0] == "cahier-journal" and not (await journal(page))[-1][2]
    assert "a été modifié depuis" in await page.locator(".toast").last.inner_text()
    return conseils_affiches


async def verifier_la_fin_de_periode(page, largeur, erreurs, ctx):
    """Vérifie le signal de fin de période, pour qui utilise Résultats."""
    # Fin de période : un signal seulement, pour qui utilise Résultats, dans les cinq derniers jours de classe.
    await heure(page, 2026, 11, 14, 9, 0)
    assert "fin-periode" not in await conseils(page)  # Résultats vide
    await page.evaluate("""Store.set('resultats', {...Store.get('resultats'), competences:[
                {id:'c1', disc:'francais', dom:'', lib:'Lire des syllabes', per:[2]}, {id:'c2', disc:'maths', dom:'', lib:'Compter jusqu’à 30', per:[2]},
                {id:'c3', disc:'maths', dom:'', lib:'Compter jusqu’à 10', per:[1]}],
              evals:{c1:{Alice:{code:'A', date:'2026-12-01'}}}}), Resultats.donneesEnMemoire = null""")
    conseils_affiches = await conseils(page)
    assert "fin-periode" in conseils_affiches, conseils_affiches
    texte = await page.locator('#assistantConseils [data-regle-conseil="fin-periode"]').inner_text()
    assert "Fin de la période 2 : 4 jours de classe avant les vacances" in texte, texte
    await page.locator('#assistantConseils [data-regle-conseil="fin-periode"] summary').click()
    texte = await page.locator('#assistantConseils [data-regle-conseil="fin-periode"]').inner_text()
    assert (
        "0 bilan du livret complet sur 4 (P2)" in texte
        and "Pour l’import dans le LSU, il manque" in texte
        and "1 compétence de la période n’a encore aucune évaluation" in texte
    ), texte
    assert "vacances de Noël commencent le samedi 19 décembre 2026" in texte, texte
    assert not any(n in texte for n in ["Alice", "Bruno", "Chloé", "David"])
    assert await page.locator('#assistantConseils [data-regle-conseil="fin-periode"] [data-as-action]').count() == 0
    await page.screenshot(path=str(SORTIES / f"assistant-entretien-{largeur}.png"))
    await page.locator('#assistantConseils [data-regle-conseil="fin-periode"] [data-as-geste]').first.click()
    await page.wait_for_function("vue === 'res' && Resultats.vue === 'appr'")
    await heure(page, 2026, 11, 7, 9, 0)
    assert "fin-periode" not in await conseils(page)  # huit jours de classe avant les vacances
    await page.evaluate("montrerJournee()")

    # le conseil « store-maj » a disparu avec le Store (20 novembre 2026 : les applis sont intégrées à Glacis)
    assert "store-maj" not in await conseils(page)
    assert not erreurs, erreurs
    await ctx.close()


async def main():
    """Lance le navigateur et, aux deux tailles d'écran, déroule les scénarios de fin de semaine et de fin de période de l'assistant."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            ctx = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
            await ctx.grant_permissions(["clipboard-read", "clipboard-write"])
            page = await ctx.new_page()
            erreurs = []
            page.on("pageerror", lambda e: erreurs.append(str(e)))
            page.on(
                "console",
                lambda message: (
                    erreurs.append("Console : " + message.text)
                    if message.type == "error" and "Failed to load resource" not in message.text
                    else None
                ),
            )
            await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
            await verifier_les_actions_de_fin_de_periode(page)
            await verifier_rien_d_inutile(page)
            await verifier_les_erreurs_notees(page)
            await verifier_le_cahier_journal_word(page)
            await verifier_la_fin_de_periode(page, largeur, erreurs, ctx)

        # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : partie retirée, code gardé dans l'historique Git
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
