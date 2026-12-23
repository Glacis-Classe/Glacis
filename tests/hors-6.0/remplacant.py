"""Scénario de l'édition Remplaçant, mis de côté depuis le 22 novembre 2026 (voir LISEZ-MOI.md de ce dossier) : hors de la suite
(tests/tout.py), l'édition n'étant ni construite ni testée avec la 6.0. Relève l'accueil, la journée, l'éditeur de plan
de classe et les visites guidées du remplaçant, puis « erreurs: aucune » s'il n'y a pas d'erreur de la page."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

URL_REMPLACANT = url("Glacis - Remplaçant.html", "remplacant")


async def main():
    """Parcourt l'édition Remplaçant : accueil, saisie des prénoms, journée, plan de classe, tirage, nouvelle classe ; affiche chaque relevé."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(URL_REMPLACANT + "?t=2026-11-05T09:20")
        await page.screenshot(path="start.png")
        await page.click("#btnStart")
        await page.wait_for_timeout(1500)
        print("accueil:", await page.evaluate("!!document.querySelector('#champPrenomsRemplacant')"))
        await page.screenshot(path="accueil.png")
        await page.fill("#champPrenomsRemplacant", "Alice, Bruno\nChloé\nDavid")
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(400)
        print(
            "élèves:",
            await page.evaluate("eleves()"),
            "| clés:",
            await page.evaluate("Object.keys(localStorage).filter(k=>/classe|remp/.test(k)).slice(0,4)"),
        )
        print(
            "visibles:",
            await page.evaluate(
                "['#chipPresents','#chipCantine','#chipRemp','.boutonLateral[data-act=preparer]','#btnRapport','#boutonApercuJournee','#btnPlan','#btnNvClasse','#btnPrenoms'].map(s=>s+':'+!!document.querySelector(s)?.offsetParent)"
            ),
        )
        print("journée:", await page.evaluate("[$('#nowTitre').textContent, $('#friseTitre').textContent]"))
        await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
        await page.screenshot(path="journee.png")
        await page.click("#btnPlan")
        await page.wait_for_timeout(400)
        print("éditeur:", await page.evaluate("!!$('#panneau-plan')"))
        await page.evaluate("Panneaux.fermer('plan')")
        await page.evaluate("Tirage.ouvrir()")
        await page.wait_for_timeout(400)
        await page.screenshot(path="tirage.png")
        await page.evaluate("Panneaux.fermer('tirage')")
        page.on("dialog", lambda dialogue: dialogue.accept())
        await page.click("#btnNvClasse")
        await page.wait_for_timeout(300)
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(500)
        print(
            "après nouvelle classe:",
            await page.evaluate("[eleves().length, !!document.querySelector('#champPrenomsRemplacant')]"),
        )
        print("visites:", await page.evaluate("ORDRE_VISITE"))
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
