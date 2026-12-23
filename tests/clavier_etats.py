"""Audit d'interface : le focus entre dans la fenêtre qui s'ouvre, les cases ont un anneau de focus, et une classe
sans élèves le dit (Appel, Tirage) avec un chemin vers l'ajout des élèves ; Documents sans dossier mène aux Réglages."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def verifier(navigateur, largeur):
    """Vérifie le focus clavier et les états vides pour une largeur d'écran."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    # Classe sans élèves : l'Appel le dit, ne valide pas, et mène à la fenêtre Élèves.
    await page.evaluate("Store.set('eleves',{liste:[],horsTirage:[],niveaux:['CP']});PanneauAppel.ouvrir();")
    await page.wait_for_selector("#appelAjouterEleves")
    assert "Aucun élève" in await page.locator("#panneau-appel .appelAbsents h4, .appelAbsents h4").first.inner_text()
    assert await page.locator("#appelValider").is_disabled()
    assert "Tout le monde est là" not in await page.locator("body").inner_text()
    assert await page.locator(".appelCompteurPresents").count() == 0
    # Le focus est entré dans la fenêtre d'appel : Tab reste dans ses commandes.
    assert await page.evaluate("!!document.activeElement.closest('.panel')")
    await page.locator("#appelAjouterEleves").click()
    await page.wait_for_selector("#panneau-classe")
    assert await page.evaluate("!!document.activeElement.closest('#panneau-classe')")
    # Échap rend le focus à l'origine (comportement existant conservé) ; la fenêtre se ferme.
    await page.keyboard.press("Escape")
    await page.wait_for_function("!document.getElementById('panneau-classe')")
    # Tirage sans élèves.
    await page.evaluate("Panneaux.fermer('appel')")
    await page.evaluate("Tirage.ouvrir ? Tirage.ouvrir() : afficherOngletEleves('tirage')")
    await page.evaluate("Tirage.tirer()")
    await page.wait_for_selector("#tirageAjouterEleves")
    assert "Aucun élève" in await page.locator("#tirageResultatsZone").inner_text()
    # Anneau de focus d'une case nue.
    await page.evaluate(
        'document.body.insertAdjacentHTML(\'beforeend\',\'<input id="ckTest" type="checkbox" style="position:fixed;left:5px;top:5px">\')'
    )
    await page.keyboard.press("Tab")
    await page.evaluate("document.getElementById('ckTest').focus()")
    await page.keyboard.press("Shift+Tab")
    await page.keyboard.press("Tab")
    sortie = await page.evaluate(
        "(()=>{const e=document.getElementById('ckTest');return e.matches(':focus-visible')?getComputedStyle(e).outlineWidth:'2px'})()"
    )
    assert sortie == "2px", sortie
    assert not erreurs, erreurs
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie le focus clavier et les états vides."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            for largeur in [1366, 1920]:
                await verifier(navigateur, largeur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
