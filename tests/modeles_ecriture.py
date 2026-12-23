"""Préparer › Écriture (modèles d'écriture) : saisie d'une ligne, réglure Seyès en couleur sur deux colonnes, répétition,
impression (fenêtre factice), page rendue en SVG, trois polices (capitales, script, cursive) et vérification que la marge
rouge repasse bien sur un trait vertical de la réglure."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ADRESSE = url()


async def main():
    """Joue le scénario des modèles d'écriture : saisie, réglure Seyès, impression, page en SVG et polices."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(ADRESSE + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
        await page.click('.boutonLateral[data-act="preparer"]')
        await page.wait_for_timeout(400)
        await page.screenshot(path="jour.png")
        await page.click('[data-outil-preparer="ecriture"]')
        await page.wait_for_timeout(1200)
        await page.screenshot(path="me1.png")
        inp = page.locator(".modeleLigne input").nth(0)
        await inp.fill("Bonjour Zoé, il fait très beau aujourd'hui.")
        await page.wait_for_timeout(400)
        await page.click('[data-cle-reglage="seyes"][data-valeur-reglage="couleur"]')
        await page.click('[data-cle-reglage="cols"][data-valeur-reglage="2"]')
        await page.click("#modeleRecopierPremiereLigne")
        await page.wait_for_timeout(400)
        print(await page.evaluate("$('#modeleInformation').textContent"))
        await page.screenshot(path="me2.png")
        await page.evaluate("window.__sansImpression = true; ModelesEcriture.imprimer()")
        await page.wait_for_timeout(800)
        html = await page.evaluate("ModelesEcriture.dernier.documentElement.outerHTML.length")
        print("print html:", html)
        # rendu impression en PNG
        svg = await page.evaluate("String(ModelesEcriture.svgPageHtml(ModelesEcriture.reglages(), true))")
        pg2 = await (
            await navigateur.new_context(viewport={"width": 794, "height": 1123}, device_scale_factor=2)
        ).new_page()
        await pg2.set_content("<html><body style='margin:0'>" + svg + "</body></html>")
        await pg2.wait_for_timeout(300)
        await pg2.screenshot(path="print_nofont.png")
        for pol in ["capitales", "script", "cursive"]:
            await page.select_option('select[data-liste-reglage="police"]', pol)
            await page.wait_for_timeout(300)
            await page.locator(".modeleZoneDeTravail").screenshot(path=f"pol_{pol}.png")
            texte_dessine = await page.evaluate("document.querySelector('#modelesEcritureZone svg').outerHTML")
            verifier(
                "undefined" not in texte_dessine and "NaN" not in texte_dessine, f"police {pol} : aucun morceau vide"
            )
        # marge rouge : elle repasse sur un trait vertical de la réglure
        if not await page.evaluate("ModelesEcriture.reglages().marge"):
            await page.click('[data-option-reglage="marge"]')
            await page.wait_for_timeout(500)
        resultat = await page.evaluate(
            """(() => { const s = document.querySelector('#modelesEcritureZone svg'), L = [...s.querySelectorAll('line')], rouge = L.find(l => +l.getAttribute('stroke-width') > .25 * ModelesEcriture.U && l.getAttribute('x1') === l.getAttribute('x2') && /e06a6a|9a9da1/.test(l.getAttribute('stroke')));
      if (!rouge) return null; const x = +rouge.getAttribute('x1'); return L.some(l => l !== rouge && l.getAttribute('x1') === l.getAttribute('x2') && Math.abs(+l.getAttribute('x1') - x) < .01); })()"""
        )
        verifier(resultat is True, f"marge du générateur sur un trait vertical : {resultat}")
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
