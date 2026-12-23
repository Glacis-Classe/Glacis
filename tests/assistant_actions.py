"""Assistant : registre d'actions (modes, journal, annulation, automatique), gestes du point du jour, métiers, cantine, bilan en un geste, rapport du jour, reports groupés, remplacement."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES

PLAN = [
    {
        "debut": "08:30",
        "fin": "09:30",
        "titre": "Lecture",
        "type": "francais",
        "icone": "livre",
        "ressources": [{"type": "consignes", "titre": "Lis la page 12", "texte": "Lis la page 12."}],
    },
    {"debut": "09:30", "fin": "11:30", "titre": "Nombres", "type": "maths", "icone": "nombres"},
    {"debut": "13:30", "fin": "16:30", "titre": "Sport", "type": "eps", "icone": "eps"},
]


async def heure(page, annee, mois, j, h, minutes):
    """« maintenant() » suit l'horloge de la page à partir de ?t= : on avance l'horloge de l'écart voulu."""
    millisecondes = await page.evaluate(
        f"Date.now() + (new Date({annee},{mois},{j},{h},{minutes}).getTime() - maintenant().getTime())"
    )
    await page.clock.set_fixed_time(millisecondes / 1000)


async def conseils(page):
    """Ouvre l'onglet « Conseils » de l'assistant s'il n'est pas déjà affiché."""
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


async def calme(page):
    await page.wait_for_function(
        "!Assistant._enCours && !Assistant._annulation && document.querySelector('#assistantConseils')?.getAttribute('aria-busy') === 'false'"
    )


async def verifier_le_reseau_injoignable(page, erreurs):
    """Vérifie qu'une ressource du réseau injoignable n'est pas une erreur de la page."""
    # une ressource du réseau injoignable (vérification des mises à jour, hors ligne) n'est pas une erreur de la page
    page.on(
        "console",
        lambda message: (
            erreurs.append("Console : " + message.text)
            if message.type == "error" and "Failed to load resource" not in message.text
            else None
        ),
    )
    await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await page.goto(url() + "?t=2026-11-09T09:00")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.locator("#btnStart").click()
    await page.wait_for_timeout(900)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(x=>x.remove())")
    await page.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    await page.evaluate(
        """plan => {
              Store.set('eleves', {liste:['Alice','Bruno','Chloé','David'], horsTirage:[]});
              Store.set('metiers', {...Store.get('metiers'), exclus:['David'], semaines:{}});
              Store.set('edt', {jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j=>[j,structuredClone(plan)]))});
              Store.set('cj', {jours:{},imports:{},bilans:{}});
              Store.set('cantine', {habitudes:{lundi:['Alice','Bruno']}, inscriptions:{}});
              Store.set(Store.cleJour(), {date:texteDeLaDate(maintenant()),absents:[],deroule:{journal:[]}});
              Store.set('rappels', {liste:[]}); toutRafraichir();
            }""",
        PLAN,
    )


async def verifier_le_registre_des_actions(page):
    """Vérifie que les actions de l'assistant sont déclarées par leurs modules et qu'une déclaration en double est refusée."""
    # Registre : les actions sont déclarées par leurs modules ; une déclaration en double est refusée.
    ids = await page.evaluate("Actions.liste.map(a=>a.id)")
    assert set(ids) == {
        "bilan",
        "reprises",
        "metiers",
        "cantine",
        "rapport",
        "transition",
        "sauvegarde",
        "erreurs",
        "rapport-semaine",
        "cahier-journal",
        "fin-periode",
        "valider",
    }, (
        ids
    )  # les actions d'entretien sont vérifiées dans tests/assistant_entretien.py, « valider » dans tests/journee_validation.py
    assert await page.evaluate(
        "(() => { try { Actions.declarer({id:'bilan', nom:'x', quand(){}}); return false; } catch { return true; } })()"
    )
    assert await page.evaluate("Actions.mode('metiers')") == "proposer"
    await page.evaluate("Actions.regler('bilan','auto')")  # mode non permis pour cette action : ignoré
    assert await page.evaluate("Actions.mode('bilan')") == "proposer"

    # Point du jour : gestes de l'activité en cours (minuteur, consignes jointes), depuis n'importe quel écran.
    await page.evaluate("afficherVue('rit')")
    await conseils(page)
    gestes = await page.locator("#assistantPointSection [data-as-point]").all_inner_texts()
    assert [geste.strip() for geste in gestes] == ["Minuteur jusqu’à la fin", "Lis la page 12"], gestes
    await page.locator("#assistantPointSection [data-as-point]").first.click()
    assert await page.locator("#panneau-assistant").count() == 0
    assert await page.evaluate("!!Minuteur.fin && Math.round((Minuteur.fin - Date.now())/60000)") == 30
    await page.evaluate("Minuteur.marcheArret(); Panneaux.fermer('minuteur'); afficherVue('journee')")


async def verifier_les_metiers(page, largeur):
    """Vérifie les Métiers proposés par l'assistant : attribués d'un clic, notés au journal, annulables."""
    # Métiers : proposés, attribués d'un clic, notés au journal, annulables ; aucun prénom dans l'assistant.
    await conseils(page)
    assert await page.locator("[data-regle-conseil=cantine]").count() == 0  # l'appel n'est pas encore validé
    assert (await page.locator("[data-regle-conseil=metiers] .assistantAction").inner_text()) == "Attribuer les métiers"
    await page.locator("[data-regle-conseil=metiers] .assistantAction").click()
    await calme(page)
    sem = await page.evaluate("Metiers.data().semaines['2026-11-09']")
    assert sem and "David" not in str(sem) and "Alice" in str(sem), sem
    assert await page.locator("[data-regle-conseil=metiers]").count() == 0
    journal = await page.locator("#assistantJournalSection").inner_text()
    assert "Métiers de la semaine attribués" in journal
    # l'heure de chaque ligne vient de sa date (« date », écrite « t » avant le 4 décembre 2026)
    assert "NaN" not in journal and " h " in journal, journal
    texte = await page.locator("#panneau-assistant").inner_text()
    assert not any(n in texte for n in ["Alice", "Bruno", "Chloé", "David"]), texte
    await page.locator("#assistantJournalSection [data-as-annuler]").click()
    await calme(page)
    assert await page.evaluate("Metiers.data().semaines['2026-11-09']") is None
    assert "annulé" in await page.locator("#assistantJournalSection").inner_text()
    assert await page.locator("#assistantJournalSection [data-as-annuler]").count() == 0
    if (
        await page.locator("#assistantTout").count()
        and "Voir seulement" not in await page.locator("#assistantTout").inner_text()
    ):
        await page.locator("#assistantTout").click()
    assert await page.locator("[data-regle-conseil=metiers]").count() == 1

    # Réglage par action : fenêtre « Ce que l'assistant peut faire » ; « Automatique » seulement si l'action le permet.
    await page.locator("#assistantRegler").click()
    await page.locator(".assistantReglage").wait_for(state="visible")
    assert (
        await page.locator(".assistantReglageLigne").count() == 12
    )  # les actions du registre (sans « store-maj », parti avec le Store), plus « Valider l'activité en cours »
    assert await page.locator("[data-action=bilan] [data-mode=auto]").count() == 0
    assert await page.locator("[data-action=metiers] [data-mode=auto]").count() == 1
    await page.locator("[data-action=metiers] [data-mode=auto]").click()
    assert await page.locator("[data-action=metiers] [data-mode=auto]").get_attribute("aria-pressed") == "true"
    await page.screenshot(path=str(SORTIES / f"assistant-actions-reglage-{largeur}.png"))
    await page.locator(".assistantReglageDialogue [data-ok]").click()
    assert await page.evaluate("Actions.mode('metiers')") == "auto"
    return journal


async def verifier_l_attribution_annulee(page):
    """Vérifie qu'une attribution annulée n'est pas refaite toute seule."""
    # Annulée, l'attribution n'est pas refaite seule : elle reste proposée.
    await page.evaluate("Panneaux.fermer('assistant')")
    await page.evaluate("Assistant.signaler()")
    assert await page.evaluate("Metiers.data().semaines['2026-11-09']") is None
    # Sans trace au journal : faite seule, panneau fermé, signalée par la pastille jusqu'à sa lecture.
    await page.evaluate("Actions.ecrire(p => { p.journal = []; })")
    await page.evaluate("Assistant.signaler()")
    await page.wait_for_function("!!Metiers.data().semaines['2026-11-09']")
    e = await page.evaluate("Actions.entree('metiers:2026-11-09')")
    assert e["auto"] is True and e["donnees"] == {"semaine": "2026-11-09"}, e
    await page.wait_for_function(
        "document.querySelector('#assistantPoignee').dataset.signal === '2'"
    )  # l'appel et l'action faite seule
    await conseils(page)
    assert "(fait tout seul)" in await page.locator("#assistantJournalSection").inner_text()
    assert await page.evaluate("Actions.nonVues()") == 0
    # Désactivée : plus de carte ni de geste.
    await page.locator("#assistantJournalSection [data-as-annuler]").click()
    await calme(page)
    await page.evaluate("Actions.regler('metiers','non')")
    await conseils(page)
    assert await page.locator("[data-regle-conseil=metiers]").count() == 0
    await page.evaluate("Actions.regler('metiers','proposer')")

    # Cantine : seulement une fois l'appel du matin validé ; absents retirés du compte ; annuler retire la validation.
    await page.evaluate(
        "basculerAbsent('Alice'); const j=structuredClone(jour()), a=appelDe(j); a.matin.valide=new Date().toISOString(); ecrireAppel(maintenant(), a)"
    )
    await conseils(page)
    assert (await page.locator("[data-regle-conseil=cantine] .assistantAction").inner_text()) == "Valider 1 repas"
    assert await page.locator("[data-regle-conseil=cantine] [data-as-geste]").inner_text() == "Vérifier la liste"
    await page.locator("[data-regle-conseil=cantine] .assistantAction").click()
    await calme(page)
    assert await page.evaluate("jour().cantine.valide") is True
    assert await page.locator("[data-regle-conseil=cantine]").count() == 0
    assert "Cantine validée : 1 repas" in await page.locator("#assistantJournalSection").inner_text()
    await page.locator("#assistantJournalSection [data-as-annuler]").last.click()
    await calme(page)
    assert (
        await page.evaluate("jour().cantine.valide") is False
        and await page.evaluate("jour().cantine.liste.length") == 2
    )
    if (
        await page.locator("#assistantTout").count()
        and "Voir seulement" not in await page.locator("#assistantTout").inner_text()
    ):
        await page.locator("#assistantTout").click()
    await page.locator("[data-regle-conseil=cantine] [data-as-geste]").click()
    await page.locator("#panneau-cantine").wait_for(state="visible")
    assert (
        await page.locator("#panneau-assistant").count() == 0 and await page.evaluate("jour().cantine.valide") is False
    )
    await page.evaluate("Panneaux.fermer('cantine')")


async def verifier_le_bilan_en_un_geste(page, largeur):
    """Vérifie, après la classe, le bilan en un geste puis le rapport du jour."""
    # Après la classe : bilan en un geste, puis rapport du jour proposé quand le bilan est complet.
    await heure(page, 2026, 10, 9, 17, 0)
    await conseils(page)
    assert (await page.locator("[data-regle-conseil=bilan] h3").inner_text()).startswith("3 activités")
    assert await page.locator("[data-regle-conseil=rapport]").count() == 0
    assert [x.strip() for x in await page.locator("[data-regle-conseil=bilan] button").all_inner_texts()][:2] == [
        "Tout est fait",
        "Je détaille",
    ]
    await page.locator("[data-regle-conseil=bilan] .assistantAction").click()
    await calme(page)
    assert await page.evaluate("jour().deroule.journal.map(x=>x.statut)") == ["fait", "fait", "fait"]
    assert "3 activités notées faites" in await page.locator("#assistantJournalSection").inner_text()
    if (
        await page.locator("#assistantTout").count()
        and "Voir seulement" not in await page.locator("#assistantTout").inner_text()
    ):
        await page.locator("#assistantTout").click()
    assert (
        await page.locator("[data-regle-conseil=bilan]").count() == 0
        and await page.locator("[data-regle-conseil=rapport]").count() == 1
    )
    await page.screenshot(path=str(SORTIES / f"assistant-actions-{largeur}.png"))
    await page.locator("[data-regle-conseil=rapport] .assistantAction").click()
    await calme(page)
    rapport = await page.evaluate("Store.lire('rapports/rapport-du-2026-11-09.md')")
    assert rapport and "3 activités faites sur 3" in rapport, rapport
    assert await page.locator("[data-regle-conseil=rapport]").count() == 0


async def verifier_l_annulation_du_bilan(page, largeur):
    """Vérifie qu'annuler le bilan ne retire le statut que des activités notées par le geste."""
    # Annuler le bilan : seules les activités notées par le geste redeviennent sans statut.
    await page.locator("#assistantJournalSection li", has_text="notées faites").locator("[data-as-annuler]").click()
    await calme(page)
    assert await page.evaluate("(jour().deroule.journal || []).filter(x=>x.statut).length") == 0

    # Reports groupés : aperçu d'abord, rien n'est écrit si l'on annule ; puis écriture et annulation.
    await page.evaluate(
        """() => { const j=structuredClone(jour()); j.deroule.journal=[{i:0,titre:'Lecture',statut:'partiel'},{i:1,titre:'Nombres',statut:'nonfait'},{i:2,titre:'Sport',statut:'fait'}]; Store.set(Store.cleJour(),j); }"""
    )
    await conseils(page)
    assert (await page.locator("[data-regle-conseil=reprises] h3").inner_text()).startswith("2 activités")
    await page.locator("[data-regle-conseil=reprises] .assistantAction").click()
    await page.locator(".reportsGroupe").wait_for(state="visible")
    lignes = await page.locator(".reportLigne").all_inner_texts()
    assert (
        len(lignes) == 2
        and all("mardi 10 novembre 2026" in ligne for ligne in lignes)
        and "8 h 30" in lignes[0]
        and "Nombres" in lignes[1]
    ), lignes
    await page.screenshot(path=str(SORTIES / f"assistant-actions-reports-{largeur}.png"))
    await page.locator(".fondDeDialogue [data-annuler]").click()
    await calme(page)
    assert await page.evaluate("Object.keys(Store.get('cj').jours).length") == 0
    assert "reprise" not in await page.locator("#assistantJournalSection").inner_text()
    await page.locator("[data-regle-conseil=reprises] .assistantAction").click()
    await page.locator(".reportsGroupe").wait_for(state="visible")
    await page.locator(".fondDeDialogue [data-ok]").click()
    await calme(page)
    plan = await page.evaluate("Store.get('cj').jours['2026-11-10'].plan.map(s=>s.contenu || '')")
    assert (
        plan[0].startswith("↪ Suite de lundi 9 : Lecture")
        and plan[1].startswith("↪ Suite de lundi 9 : Nombres")
        and plan[2] == ""
    ), plan
    assert await page.evaluate("jour().deroule.journal.filter(x=>x.reporte).length") == 2
    assert "2 reprises reportées" in await page.locator("#assistantJournalSection").inner_text()
    assert await page.locator("[data-regle-conseil=reprises]").count() == 0
    await (
        page.locator("#assistantJournalSection li", has_text="reprises reportées").locator("[data-as-annuler]").click()
    )
    await calme(page)
    assert await page.evaluate("Store.get('cj').jours['2026-11-10'].plan.every(s=>!s.contenu && !s.report)")
    assert await page.evaluate("jour().deroule.journal.filter(x=>x.reporte).length") == 0


async def verifier_une_action_desactivee(page, erreurs, ctx):
    """Vérifie qu'une action désactivée laisse son rappel, avec son seul geste de navigation."""
    # Action désactivée : le rappel reste, avec son seul geste de navigation ; le bilan s'ouvre sans rien écrire.
    await page.evaluate("Actions.regler('reprises','non')")
    await conseils(page)
    assert await page.locator("[data-regle-conseil=reprises] [data-as-action]").count() == 0
    avant = await page.evaluate("JSON.stringify([Store.get('cj').jours, jour().deroule.journal])")
    await page.locator("[data-regle-conseil=reprises] [data-as-geste]").click()
    await page.locator("#apresClasseBilan").wait_for(state="visible")
    assert await page.evaluate("JSON.stringify([Store.get('cj').jours, jour().deroule.journal])") == avant
    await page.evaluate("Actions.regler('reprises','proposer'); afficherVue('journee')")

    # Le journal ne garde ni prénom ni note.
    journal = await page.evaluate("JSON.stringify(Store.get('prefs').actions.journal)")
    assert not any(n in journal for n in ["Alice", "Bruno", "Chloé", "David"]), journal

    # Remplacement : ni carte du registre, ni réglage, ni journal, ni action automatique ; les gestes de l'activité restent.
    await heure(page, 2026, 10, 9, 10, 0)
    await page.evaluate(
        "Actions.regler('metiers','auto'); Actions.ecrire(p => { p.journal = []; }); const m=structuredClone(Metiers.data()); m.semaines={}; Store.set('metiers', m)"
    )
    await page.evaluate("Remplacant.actif=true;document.body.classList.add('modeRemp')")
    await conseils(page)
    assert await page.evaluate("Assistant.liste.filter(x=>x.action==='registre').length") == 0
    assert (
        await page.locator("#assistantRegler").count() == 0
        and await page.locator("#assistantJournalSection").is_hidden()
    )
    assert await page.evaluate("Metiers.data().semaines['2026-11-09']") is None
    assert "Minuteur jusqu’à la fin" in await page.locator("#assistantPointSection").inner_text()
    assert await page.locator("#panneau-assistant").evaluate(
        "p=>p.getBoundingClientRect().bottom <= innerHeight && p.getBoundingClientRect().right <= innerWidth"
    )
    assert not erreurs, erreurs
    await ctx.close()


async def main():
    """Lance le navigateur et, aux deux tailles d'écran, déroule les scénarios des actions de l'assistant."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            ctx = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
            page = await ctx.new_page()
            erreurs = []
            page.on("pageerror", lambda e: erreurs.append(str(e)))
            await verifier_le_reseau_injoignable(page, erreurs)
            await verifier_le_registre_des_actions(page)
            await verifier_les_metiers(page, largeur)
            await verifier_l_attribution_annulee(page)
            await verifier_le_bilan_en_un_geste(page, largeur)
            await verifier_l_annulation_du_bilan(page, largeur)
            await verifier_une_action_desactivee(page, erreurs, ctx)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
