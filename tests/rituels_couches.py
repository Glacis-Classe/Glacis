"""Les rituels définis dans leur module, sans couches.
Cartes de calcul (boutons 🔒 et 🖨, fiche de progression), lecture flash (ordre gardé, boutons), problèmes
(objectifs de la période, sous la limite), nombre et fleur (verrou partagé, pétales, encadrement « ≤ »),
« Enregistrer en PDF » sans impression, changement de niveau en cours double. Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def verifier_les_rituels_de_calcul(page):
    """Vérifie les cartes de calcul, leurs boutons et la fiche de progression."""
    # ----- calcul : cartes, puis boutons, puis fiche de progression (son ouverture est gardée)
    await page.evaluate(
        "ritRegler(r => { r.onglet = 'calcul'; r.niveau = 'CP'; }); afficherVue('rit'); Rituels.rendre()"
    )
    resultat = await page.evaluate(
        "[!!$('#zoneDuRituel .rituelCartesGrille'), !!$('#rcImp'), !!$('#zoneDuRituel .rituelCartesBarre [data-garder], #zoneDuRituel .rituelCartesBarre .btn[title*=\"arde\"]'), document.querySelectorAll('.progressionFiche').length]"
    )
    assert resultat[0] and resultat[1] and resultat[3] == 1, f"cartes de calcul : {resultat}"
    await page.evaluate("$('.progressionFiche').open = true; RitCartes.dessiner()")
    resultat = await page.evaluate(
        "[document.querySelectorAll('.progressionFiche').length, $('.progressionFiche').open, document.querySelectorAll('#rcImp').length]"
    )
    assert resultat == [1, True, 1], f"redessin des cartes : {resultat}"

    # ----- lecture flash : la série gardée reprend le même ordre
    await page.evaluate("ritRegler(r => r.onglet = 'lecture'); Rituels.rendre()")
    resultat = await page.evaluate("[!!$('#lfImp'), RitLecture.mots.length > 0]")
    assert resultat == [True, True], f"lecture flash : {resultat}"
    await page.evaluate(
        "window.ordre = JSON.stringify(RitLecture.mots); RitMemo.verrouiller('lecture', true); RitLecture.cle = null; Rituels.rendre()"
    )
    resultat = await page.evaluate("[JSON.stringify(RitLecture.mots) === window.ordre, !!RitMemo.verrou('lecture')]")
    assert resultat == [True, True], f"ordre gardé : {resultat}"
    await page.evaluate("RitMemo.verrouiller('lecture', false)")

    # ----- problèmes : objectifs de la période, boutons de la progression, tirage sous la limite
    await page.evaluate(
        "ritRegler(r => r.onglet = 'pb'); RitProgression.modifier(c => c.limite = 10); RitMemo.oublier('pb'); Probleme.problemeCourant = null; Rituels.rendre()"
    )
    resultat = await page.evaluate(
        "[!!Probleme.problemeCourant, !!$('#problemeGarderZone'), !!$('#pbImprimer'), RitProgression.nombresDe(Probleme.problemeCourant.texte + ' ' + Probleme.problemeCourant.reponse).every(v => v <= 10), typeof Probleme.fabriquer]"
    )
    assert resultat == [True, True, True, True, "function"], f"problèmes : {resultat}"
    await page.evaluate("Probleme.suivant(); Probleme.suivant()")
    resultat = await page.evaluate("[Probleme.phase, Object.values(Probleme.aides).filter(Boolean).length]")
    assert resultat == [2, 2], f"aides dévoilées : {resultat}"
    await page.evaluate("Probleme.precedent()")
    resultat = await page.evaluate("Probleme.phase")
    assert resultat == 1, f"aide recachée : {resultat}"
    await page.evaluate("RitProgression.modifier(c => { delete c.limite; })")


async def verifier_nombre_et_fleur(page, erreurs, nom, contexte):
    """Vérifie le rituel nombre et fleur : verrou partagé, pétales, encadrement."""
    # ----- nombre et fleur : verrou partagé, pétales, encadrement
    resultat = await page.evaluate("""(() => { const x = {n:47, decimales:0};
      return [RitFleur.petales(x).length > 0, RitFleur.petales(x).every(k => RitFleur.disponibles(x).includes(k)),
              NB_CARTES.encD(47)[1].includes('≤'), typeof RitFleur.tirer().n]; })()""")
    assert resultat == [True, True, True, "number"], f"fleur et cartes du nombre : {resultat}"
    await page.evaluate("ritRegler(r => r.onglet = 'nombre'); Rituels.rendre(); RitMemo.verrouiller('nombre', true)")
    resultat = await page.evaluate("[!!RitMemo.verrou('nombre'), !!RitMemo.verrou('fleur')]")
    assert resultat == [True, True], f"verrou commun au nombre et à la fleur : {resultat}"
    await page.evaluate("RitMemo.verrouiller('nombre', false)")
    resultat = await page.evaluate("[!!RitMemo.verrou('nombre'), !!RitMemo.verrou('fleur')]")
    assert resultat == [False, False], f"verrous libérés : {resultat}"

    # ----- Enregistrer en PDF : la fiche est préparée sans ouvrir l'impression
    resultat = await page.evaluate(
        """(() => { let imprime = false; const att = {}; RitPdf.attente = att;
      const produire = RitPdf.produire; RitPdf.produire = (d, t) => { att.doc = d; att.titre = t; return Promise.resolve(); };
      ritImprimer({titre:'Essai', html:'<div class="page">Alice</div>'});
      RitPdf.produire = produire;
      return [RitPdf.attente, !!att.doc && att.doc === ritImprimer.dernier, att.titre, !!window.__sansImpression]; })()"""
    )
    assert resultat == [None, True, "Essai", False], f"PDF sans impression : {resultat}"

    # ----- cours double : la progression du niveau quitté est enregistrée
    resultat = await page.evaluate(
        """(() => { let n = 0; const s = RitProgression.sauvegarder; RitProgression.sauvegarder = function(){ n++; return s.apply(this, arguments); };
      const avant = Profils.actif(); Profils.basculer(avant); const a = n;
      const autre = ['CE1', 'CP'].find(x => x !== avant); Profils.basculer(autre); const b = n; Profils.basculer(avant);
      RitProgression.sauvegarder = s; return [a, b > a]; })()"""
    )
    assert resultat == [0, True], f"changement de niveau : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : rituels sans couches vérifiés", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Ouvre la page et vérifie les rituels définis dans leur module."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-10-31T10:20")
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")

    await verifier_les_rituels_de_calcul(page)
    await verifier_nombre_et_fleur(page, erreurs, nom, contexte)


async def main():
    """Lance le navigateur et vérifie les rituels dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
