"""Les données de la classe ne vivent que dans le dossier ; ce qui est fait sans lui y est versé à son retour."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def main():
    """Montre, étape par étape, où Glacis écrit ses données : navigateur seul, dossier relié, modification, dossier perdu, retour du dossier."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        cles = "Object.keys(localStorage).filter(k => k.startsWith('glacis:') && !/:(prefs|sons|themes)$/.test(k))"
        await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé']})")
        print("1. sans dossier, dans le navigateur :", await page.evaluate(cles))
        await page.evaluate(
            "(async () => { const d = await navigator.storage.getDirectory(); await Dossier.brancher(d); })()"
        )
        await page.wait_for_timeout(500)
        fic = "(async () => { const d = await navigator.storage.getDirectory(); const r = await d.getDirectoryHandle('reglages'); return JSON.parse(await (await (await r.getFileHandle('eleves.json')).getFile()).text()).liste; })()"
        print("2. dossier relié : fichier =", await page.evaluate(fic), "| navigateur =", await page.evaluate(cles))
        await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David']})")
        await page.wait_for_timeout(1200)
        print("3. modification : fichier =", await page.evaluate(fic), "| navigateur =", await page.evaluate(cles))
        await page.evaluate(
            "Store.dir = null; Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David','Emma']})"
        )
        print(
            "4. dossier perdu : navigateur =",
            await page.evaluate(cles),
            "| en attente =",
            await page.evaluate("HorsLigne.liste()"),
        )
        await page.evaluate(
            "(async () => { const d = await navigator.storage.getDirectory(); await Dossier.brancher(d); })()"
        )
        await page.wait_for_timeout(500)
        fichier = await page.evaluate(fic)
        n = await page.evaluate(cles)
        print(
            "5. dossier revenu : fichier =",
            fichier,
            "| navigateur =",
            n,
            "| en attente =",
            await page.evaluate("HorsLigne.liste()"),
        )
        assert fichier[-1] == "Emma" and not n
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
