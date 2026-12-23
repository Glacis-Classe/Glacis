"""Sites : icône au choix (icône, couleur, lettres) ; réglages allégés ; touches de numération dans l'onglet."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def main():
    """Lance le navigateur et vérifie les icônes des sites, les réglages allégés et les touches de la numération."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page(viewport={"width": 1920, "height": 1080})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T17:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(700)
        await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
        await page.evaluate(
            "const p = Store.get('prefs'); p.liens = [{nom:'Lalilo', url:'https://lalilo.example', barre:true}, {nom:'ENT', url:'https://ent.example', barre:true}]; Store.set('prefs', p); rendreLiensBarre()"
        )
        await page.click('.boutonLateral[data-act="reglages"]')
        await page.wait_for_timeout(500)
        h = await page.evaluate("[...document.querySelectorAll('#panneau-reglages h3')].map(h => h.textContent)")
        verifier("Journée et piano" not in h and not any("Numération" in x for x in h), f"sections : {h}")
        await page.evaluate("RubriquesReglages.montrer(null, 'sites')")
        await page.click('#reglagesSitesInternet [data-ico="0"]')
        await page.wait_for_timeout(200)
        await page.click('.fenetreDialogue [data-icone-lien="livre"]')
        await page.click('.fenetreDialogue [data-couleur-lien="#e0791a"]')
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(200)
        await page.click('#reglagesSitesInternet [data-ico="1"]')
        await page.wait_for_timeout(200)
        await page.fill("#lettresLien", "ENT")
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(200)
        liens = await page.evaluate("Store.get('prefs').liens.map(l => [l.icone, l.couleur, l.lettres])")
        verifier(liens[0][:2] == ["livre", "#e0791a"] and liens[1][2] == "ENT", f"icônes : {liens}")
        verifier(
            await page.evaluate("document.querySelectorAll('#sideLiens .iconeLienSite').length") == 2,
            "icônes absentes de la barre latérale",
        )
        await page.evaluate("Panneaux.fermer('reglages'); Tableau.ouvrir()")
        await page.wait_for_timeout(400)
        await page.click("text=Numération")
        await page.wait_for_timeout(300)
        await page.click("#boutonReglagesNumeration")
        await page.wait_for_timeout(300)
        verifier(
            await page.locator("#panneau-numR [data-reglage-numeration-touches]").count() == 3
            and await page.locator("#panneau-numR [data-niv], #panneau-numR [data-reglage-numeration-borne]").count()
            == 4,
            "réglages de numération absents de l'onglet",
        )
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
