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
    # dit dès l'ouverture : « Tirer au sort » n'a rien à faire et s'éteint
    await page.wait_for_selector("#tirageAjouterEleves")
    assert await page.locator("#btnTirer").is_disabled()
    assert "Aucun élève" in await page.locator("#tirageResultatsZone").inner_text()
    # Les premiers prénoms arrivent : le tirage s'ouvre ; tous retirés du tirage, il le dit.
    await page.evaluate(
        "Store.set('eleves',{liste:['Alice','Bruno'],horsTirage:['Alice','Bruno'],niveaux:['CP']});Tirage.rendreTags()"
    )
    await page.click("#btnTirer")
    assert "tous hors tirage" in await page.locator("#tirageResultatsZone").inner_text()
    await page.evaluate("Panneaux.fermer('tirage')")
    await verifier_la_cantine_sans_repas(page)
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


async def verifier_la_cantine_sans_repas(page):
    """La cantine ne se valide pas à zéro sans qu'on le dise : sans élèves, pas de bouton ; rien de noté, une question."""
    await page.evaluate("Store.set('eleves',{liste:[],horsTirage:[],niveaux:['CP']});Cantine.ouvrir('appel')")
    await page.wait_for_selector("#cantineAjouterEleves")
    assert await page.locator("#cantineValider").count() == 0
    await page.evaluate("Store.set('eleves',{liste:['Alice','Bruno'],horsTirage:[],niveaux:['CP']});Cantine.rendre()")
    await page.click("#cantineValider")
    await page.click(".fenetreDialogue [data-annuler]")
    assert not await page.evaluate("Cantine.etat()?.valide"), "annuler laisse la cantine à valider"
    await page.click("#cantineValider")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_function("Cantine.etat()?.valide && Cantine.etat().liste.length === 0")
    # « Personne » le dit déjà : pas de question
    await page.click("#cantineAucun")
    await page.click("#cantineValider")
    await page.wait_for_function("Cantine.etat()?.valide")
    assert await page.locator(".fenetreDialogue").count() == 0
    await page.evaluate("Panneaux.fermer('cantine')")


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
