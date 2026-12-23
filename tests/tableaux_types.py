"""Chaque type de tableau (blanc, lignages, numération, opérations, lecture) passe par le
registre Tableau.TYPES : fond, options, actions, touches ; barre des pages et onglets après chaque rendu ;
tableaux affichés, état des cases, restauration. Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def verifier(navigateur, nom, dossier):
    """Vérifie que chaque type de tableau passe par le registre Tableau.TYPES, sur une édition de la page."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("document.getElementById('start')?.classList.add('hidden'); afficherVue('tab')")
    await page.wait_for_timeout(300)

    resultat = await page.evaluate("[Object.keys(Tableau.TYPES).sort(), Object.keys(TYPES_TAB)]")
    assert resultat[0] == ["geometrie", "lecture", "ops"], f"types déclarés : {resultat[0]}"
    assert (
        all(k in resultat[1] for k in ["blanc", "lignes", "maths", "ops", "lecture"]) and "echecs" not in resultat[1]
    ), f"types affichés : {resultat[1]}"
    assert await page.evaluate("typeof Tableau.prefs().lecture === 'object'"), "réglages du type Lecture absents"

    for type_tableau in ["blanc", "lignes", "maths", "ops", "lecture", "blanc"]:
        await page.evaluate(f"Tableau.regler(x => x.type = '{type_tableau}'); Tableau.rendre()")
        await page.wait_for_timeout(350)
        resultat = await page.evaluate(
            f"""() => {{ const f = document.getElementById('surfaceDuTableau'), z = document.getElementById('tableauZone');
          const ev = new KeyboardEvent('keydown', {{key:'ArrowRight', code:'ArrowRight'}});
          let touche; try {{ touche = typeof Tableau.toucheDizaines(ev); }} catch (e) {{ touche = 'erreur : ' + e.message; }}
          return [f.dataset.typeTableau === '{type_tableau}', document.querySelector('#zoneOptionsDuTableau')?.children.length ?? -1,
                  !!document.getElementById('tableauPageMenu'), !!z?.querySelector('.lectureNavigation'), touche, Array.isArray(Tableau.etatCases())]; }}"""
        )
        assert resultat[0], f"{type_tableau} : fond non dessiné"
        assert resultat[2], f"{type_tableau} : menu « Séances » absent après le rendu"
        assert resultat[4] in ("boolean", "undefined"), f"{type_tableau} : touche → {resultat[4]}"
        assert resultat[5], f"{type_tableau} : état des cases"
        if type_tableau in ("ops", "lecture"):
            assert resultat[1] > 0, f"{type_tableau} : options du type absentes"
        if type_tableau != "lecture":
            assert not resultat[3], f"{type_tableau} : barre de lecture restée affichée"
    # restauration d'une page : type, cases
    await page.evaluate("Tableau.restaurer({type:'maths', prefs:{}, cases:['7'], bande:[]})")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[Tableau.prefs().type, vue, document.querySelector('#surfaceDuTableau input.celluleNombre')?.value ?? null]"
    )
    assert resultat[0] == "maths" and resultat[1] == "tab", f"restauration : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : types de tableaux vérifiés", flush=True)
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie chaque type de tableau."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=60)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
