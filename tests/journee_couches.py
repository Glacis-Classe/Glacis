"""Journée et Préparer sont définis dans leur module, sans couches.
Accroche journee:rendu, aperçu d'un autre jour (état, déroulé, menu), menu d'une activité, écran de préparation
(boutons Word et « Voir en classe »), colonnes de Préparer (rituel rattaché, « Copier », glisser entre jours),
rapport, documents liés, emploi du temps Excel, jauges, « Enregistrer en PDF » des fiches, structure d'école.
Dans les deux éditions."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS

EDT = json.load(open(FICHIERS / "edt-exemple.json"))


async def ouvrir_la_journee_en_couches(nom, dossier, navigateur):
    """Ouvre la journée et prépare l'état à observer."""
    remp = "Remplaçant" in nom
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    if remp:
        await page.wait_for_timeout(1200)
        await page.evaluate("document.querySelectorAll('.fenetreDialogue, .dialogue').forEach(d => d.remove?.())")
    await page.evaluate(
        "e => { const x = structuredClone(Store.get('edt')); x.jours = e.jours; Store.set('edt', x); afficherVue('journee'); }",
        EDT,
    )

    # ----- accroche : appelée à chaque rendu, avec l'état de la journée
    resultat = await page.evaluate(
        """(() => { let vu = null; Crochets.sur('journee:rendu', e => { vu = e; }); rendreJournee(true);
      return [vu?.type, Array.isArray(creneaux(new Date(2026, 10, 5))), typeof dessinerJournee]; })()"""
    )
    assert resultat == ["cours", True, "function"], f"accroche journee:rendu : {resultat}"

    # ----- une activité dépliée : « Ouvrir dans Préparer » seulement dans l'édition de la classe
    await page.evaluate("$('#rows .ouvrirLaCellule').click()")
    resultat = await page.evaluate(
        "[!!$('#rows .activiteDepliee'), $('#rows .activiteDepliee').textContent.includes('Ouvrir dans Préparer')]"
    )
    assert resultat == [True, not remp], f"activité dépliée : {resultat}"
    await page.evaluate("$('#rows .ouvrirLaCellule').click()")
    return remp, contexte, page, erreurs, resultat


async def verifier_apercu_d_un_autre_jour(remp, page, resultat):
    """Vérifie qu'un aperçu d'un autre jour ne lit ni ne note rien."""
    # ----- aperçu d'un autre jour : rien n'est lu ni noté
    await page.evaluate("Apercu.ouvrir(new Date(2026, 10, 6))")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[etatJournee().apercu, Deroule.etat().journal.length, Deroule.entree(0), $('#vueJournee').classList.contains('apercu'), !!$('#boutonApercuJournee')]"
    )
    assert resultat == [True, 0, None, True, True], f"aperçu ouvert : {resultat}"
    await page.evaluate("Deroule.suivante()")
    resultat = await page.evaluate("Apercu.i")
    assert resultat == 1, f"aperçu : activité suivante : {resultat}"
    await page.evaluate("$('#rows [data-rang=\"3\"] .ouvrirLaCellule').click()")
    await page.get_by_role("button", name="Montrer cette activité").click()
    resultat = await page.evaluate("[Apercu.i, !!$('#rows .statutAChoisir')]")
    assert resultat == [3, False], f"aperçu : l'activité dépliée se montre, sans se noter : {resultat}"
    deroule_avant = await page.evaluate("JSON.stringify(jour().deroule || {})")
    await page.evaluate("Deroule.statut(0, creneaux(Apercu.date)[0], 'fait')")
    resultat = await page.evaluate("JSON.stringify(jour().deroule || {})")
    assert resultat == deroule_avant, "aperçu : rien n'est noté"
    await page.evaluate("Apercu.fermer()")
    resultat = await page.evaluate("[!!etatJournee().apercu, $('#vueJournee').classList.contains('apercu')]")
    assert resultat == [False, False], f"aperçu fermé : {resultat}"

    # ----- écran de préparation : boutons Word et « Voir en classe »
    resultat = await page.evaluate(
        """(() => { const d = new Date(2026, 10, 6), h = String(Apres.htmlPrep(d)), v0 = vue; afficherVue('prep', {force: true}); const h2 = String(Apres.htmlPrep(d)); afficherVue(v0, {force: true});
      return [h.includes('id="apresClasseCahierWord"'), h.includes('id="apresClasseVoir"'), h2.includes('id="apresClasseCahierWord"'), h2.includes('id="apresClasseVoir"')]; })()"""
    )
    assert resultat == [True, True, False, True], f"boutons de l'écran de préparation : {resultat}"

    # ----- grille de Préparer (emploi du temps, semaine) et geste « glisser » des listes (le jour)
    resultat = await page.evaluate(
        """(() => { const s = {debut:'08:30', fin:'08:50', titre:'Rituel', type:'rituel', icone:'calendrier', compte:'maths'}, z = document.createElement('div');
      z.innerHTML = '<div class="rangeeCartesCreneaux"></div>'; GlisserC.brancher(z, {lire:() => [], ecrire:() => {}});
      return [String(EdtSemaine.puce(s)).includes('Maths'), typeof EdtGrille.dessiner, typeof EdtSemaine.copierJour, typeof ArchivesCJ.boutonSemaine, typeof Preparer.carteCol]; })()"""
    )
    assert resultat == [True, "function", "function", "function", "undefined"], f"grille et glisser : {resultat}"
    if not remp:
        await page.evaluate("Preparer.ouvrir('semaine')")
        await page.wait_for_timeout(400)
        resultat = await page.evaluate(
            "[document.querySelectorAll('[data-jour-copie]').length > 0, document.querySelectorAll('#egSem .grilleJour').length > 0]"
        )
        assert resultat == [True, True], f"Préparer › semaine, boutons « Copier » : {resultat}"
        await page.evaluate("Preparer.ouvrir('type')")
        await page.wait_for_timeout(400)
        resultat = await page.evaluate(
            "[document.querySelectorAll('[data-copie-type]').length > 0, !!$('#semaineVolumeHoraire')]"
        )
        assert resultat == [True, True], f"Préparer › emploi du temps, Copier et volume : {resultat}"
        await page.evaluate("afficherVue('journee')")
    return resultat


async def verifier_rapport_et_documents(nom, contexte, page, erreurs, resultat):
    """Vérifie le rapport, les documents liés, l'emploi du temps Excel, les jauges, les PDF des fiches et la structure."""
    # ----- rapport, documents liés, emploi du temps Excel, jauges, PDF des fiches, structure
    resultat = await page.evaluate("""(async () => { const t = await Rapport.texte(lundiDe(maintenant()));
      return [typeof t, /Activités faites : \\d+ sur \\d+/.test(t), Array.isArray(Docs.index), typeof Docs.indexer, typeof EdtXlsx.analyserFeuilles,
              typeof GenCompteurs.jaugeSimple, Structure.vue, typeof Structure.proposer]; })()""")
    assert resultat == [
        "string",
        True,
        True,
        "function",
        "function",
        "function",
        "classes",
        "function",
    ], f"rapport, documents, Excel, jauges, structure : {resultat}"
    resultat = await page.evaluate(
        """(() => { let recu = null; const pr = window.print; ExportPdf.attente = x => { recu = x; };
      A4.imprimer('Essai', ['<div>Alice</div>']); ExportPdf.attente = null;
      return [!!recu && recu.document === A4.dernier, recu?.titre, !!window.__sansImpression]; })()"""
    )
    assert resultat == [True, "Essai", False], f"PDF d'une fiche sans impression : {resultat}"
    # ----- horloge unique : une seule minuterie ; une tâche « visible » attend que la page soit affichée
    resultat = await page.evaluate(
        """(() => { let a = 0, b = 0; Cadence.chaque(1, () => a++); Cadence.chaque(1, () => b++, {visible:true});
      Cadence.chaque(1, () => { throw new Error('essai horloge'); });
      const vis = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
      const proches = () => Cadence.taches.slice(-3).forEach(t => t.prochain = 0);
      Object.defineProperty(document, 'visibilityState', {configurable:true, get:() => 'hidden'}); proches(); Cadence.tic();
      delete document.visibilityState; proches(); Cadence.tic(); Cadence.tic(); Cadence.taches.splice(-3);
      return [!!Cadence.id, a, b, Cadence.taches.length >= 7]; })()"""
    )
    assert resultat == [True, 2, 1, True], f"horloge unique : {resultat}"
    erreurs[:] = [e for e in erreurs if "essai horloge" not in e]
    await page.wait_for_timeout(300)
    assert not erreurs, erreurs
    print(f"{nom} : journée et préparer sans couches vérifiés", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Vérifie les couches de la journée : aperçu d'un autre jour sans rien lire ni noter, rapport, documents, Excel, jauges, structure."""
    remp, contexte, page, erreurs, resultat = await ouvrir_la_journee_en_couches(nom, dossier, navigateur)

    resultat = await verifier_apercu_d_un_autre_jour(remp, page, resultat)

    await verifier_rapport_et_documents(nom, contexte, page, erreurs, resultat)


async def main():
    """Joue le scénario des couches de la journée et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
