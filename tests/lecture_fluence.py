"""Lecture avec navigation et fluence intégrées.
Lecture : texte affiché mot à mot, bouton Fluence, suivi masqué pendant la fluence, nouveau document qui arrête
la fluence et repart de la page 1, aller à un mot. Les Échecs ne sont plus un tableau (11 novembre 2026 : ils ont
rejoint une appli du Store) : plus d'onglet ni de type « echecs », un ancien réglage resté sur les Échecs revient au
Tableau blanc sans erreur, une séance d'échecs enregistrée n'est plus proposée. Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def verifier(navigateur, nom, dossier):
    """Vérifie la Lecture avec navigation et fluence, puis que les Échecs ne sont plus un tableau."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("document.getElementById('start')?.classList.add('hidden'); afficherVue('tab')")
    await page.wait_for_timeout(200)

    # ----- Lecture
    await page.evaluate(
        "Lecture.regler(x => x.texte = 'Léo a vu la lune. Elle brille dans le ciel. Le chat dort.'); Lecture.ouvrirSource({type:'texte'})"
    )
    await page.wait_for_function("document.querySelectorAll('#surfaceDuTableau .lectureMot').length > 5", timeout=8000)
    resultat = await page.evaluate("Lecture.actions().map(a => a.id)")
    assert "acLFlu" in resultat and "acLSui" in resultat, f"actions de lecture : {resultat}"
    await page.evaluate("Fluence.basculer()")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate("[Fluence.actif, Lecture.actions().map(a => a.id)]")
    assert resultat[0] is True and "acLSui" not in resultat[1], f"fluence ouverte : {resultat}"
    await page.evaluate("Lecture.pageAct = 3; Lecture.ouvrirSource({type:'texte'})")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate("[Fluence.actif, Lecture.pageAct]")
    assert resultat == [False, 0], f"nouveau document : fluence arrêtée, page 1 : {resultat}"
    await page.evaluate("Lecture.suivi = true; Lecture.aller(2)")
    await page.wait_for_timeout(150)
    resultat = await page.evaluate(
        "[Lecture.curseur, document.querySelectorAll('#surfaceDuTableau .lectureMot.on').length, Lecture.touche(new KeyboardEvent('keydown', {key:'ArrowRight'})), Lecture.curseur]"
    )
    assert resultat == [2, 1, True, 3], f"aller et touche de suivi : {resultat}"
    await page.evaluate("Lecture.suivi = false")

    # ----- plus d'Échecs dans les tableaux : ni type, ni onglet ; un ancien réglage resté sur les Échecs revient au Tableau blanc
    resultat = await page.evaluate(
        "[typeof Echecs, 'echecs' in TYPES_TAB, 'echecs' in Tableau.TYPES, !!document.querySelector('[data-onglet-tableau=echecs]')]"
    )
    assert resultat == ["undefined", False, False, False], f"les Échecs sont encore là : {resultat}"
    await page.evaluate(
        """const p = Store.get('prefs'); p.tableau = {...(p.tableau || {}), type:'echecs'}; p.echecs = {mode:'jouer'};
      p.tableauPages = [{id:'p1', nom:'Ancienne partie', couleur:'#2f6fd6', type:'echecs', fichier:'Ancienne partie.tableau.json'}]; Store.set('prefs', p); Tableau.rendre()"""
    )
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[Tableau.prefs().type, document.querySelector('#top .ongletSegmente.on')?.dataset.ongletTableau, document.querySelectorAll('#tbPgPop [data-ouvrir-page]').length, !!document.querySelector('#surfaceDuTableau')]"
    )
    assert resultat == ["blanc", "blanc", 0, True], f"ancien réglage sur les Échecs : {resultat}"
    await page.evaluate("const p = Store.get('prefs'); p.tableauPages = []; delete p.echecs; Store.set('prefs', p)")
    assert not erreurs, erreurs
    print(f"{nom} : lecture vérifiée, plus d'échecs dans les tableaux", flush=True)
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie la Lecture dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=60)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
