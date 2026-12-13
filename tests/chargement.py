"""Chargement : la page s'ouvre sans rien cliquer et reste 1,5 s sans erreur JavaScript ni message d'erreur de la console."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def main():
    """Charge Glacis dans le navigateur et vérifie qu'aucune erreur JavaScript ne s'affiche au chargement."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page()
        erreurs = []
        page.on("pageerror", lambda e: erreurs.append("JavaScript : " + str(e)))
        page.on(
            "console", lambda message: erreurs.append("Console : " + message.text) if message.type == "error" else None
        )
        try:
            await page.goto(url())
            await page.wait_for_timeout(1500)
        finally:
            await navigateur.close()
        assert not erreurs, "\n".join(erreurs)
        print("erreurs: aucune")


asyncio.run(main())
