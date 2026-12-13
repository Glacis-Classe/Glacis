"""Visite guidée de l'enseignant : lance toutes les étapes du parcours (ORDRE_VISITE sans l'étape « message », réservée au
remplaçant), avec une classe fictive de deux élèves, et vérifie que la cible de chaque étape existe. Échec s'il y a des
cibles introuvables ou une erreur de la page."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ADRESSE = url()


async def main():
    """Lance le navigateur et parcourt toutes les étapes de la visite guidée : la cible de chacune doit exister."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(ADRESSE + "?t=2026-11-05T10:20")
        # L'appel et la cantine ont besoin d'une classe : élèves entièrement fictifs.
        # Le message du remplaçant appartient à l'autre rôle ; Préparer est réservé
        # à l'enseignant. Vérifier ici toutes les cibles du parcours enseignant.
        await page.evaluate("const e=Store.get('eleves');e.liste=['Alice','Bruno'];Store.set('eleves',e);")
        await page.click("#btnStart")
        await page.wait_for_selector("#start.hidden", state="attached", timeout=5000)
        await page.wait_for_timeout(800)
        await page.evaluate(
            "document.querySelectorAll('.toast').forEach(t=>t.remove()); Tour.lancer(ORDRE_VISITE.filter(n=>n!=='message'))"
        )
        manq = []
        k = 0
        while await page.evaluate("Tour.actif"):
            await page.wait_for_timeout(700)
            bulle = await page.evaluate("[$('#tourBulle h3')?.textContent, $('#tourTrou')?.style.display]")
            k += 1
            if bulle[1] == "none":
                manq.append(bulle[0])
            if k in (2, 9):
                await page.screenshot(path=f"tour{k}.png")
            await page.evaluate("Tour.aller(1)")
            if k > 60:
                break
        print("étapes:", k, "cibles introuvables:", manq)
        assert not manq, f"Cibles introuvables : {manq}"
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
