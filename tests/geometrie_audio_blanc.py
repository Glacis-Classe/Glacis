"""Gestes de géométrie, banque hors ligne, bulles et étiquettes (le lecteur audio a été retiré le 15 novembre 2026).
Deux éditions, 1366 et 1920 ; navigation et restauration des séances."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def controler_figure_de_geometrie(dossier, largeur, page):
    """La géométrie : type de figure et tableau blanc."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        "document.getElementById('start')?.classList.add('hidden');Tableau.regler(t=>t.type='geometrie');Store.get('prefs').dockEpingle=true;localStorage.setItem(Navigation.CLE,'1');afficherVue('tab')"
    )
    await page.locator("[data-onglet-tableau=geometrie]").click()
    await page.locator("#geoFigure").click()
    await page.locator("#geometrieFigureType").select_option("rectangle")
    await page.locator("#geoMesure1").fill("4")
    await page.locator("#geoMesure2").fill("3")
    await page.locator("[data-ok]").click()

    # Figure créée : coordonnées du SVG, puis sélection et déplacement.
    async def pos(x, y):
        return await page.evaluate(
            '([x,y])=>{const s=document.querySelector(".geometrieSurface"),p=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());return [p.x,p.y]}',
            [x, y],
        )

    assert await page.evaluate("Geometrie.reglages().figures.length") == 1
    debut = await pos(400, 300)
    fin = await pos(500, 350)
    await page.mouse.move(*debut)
    await page.mouse.down()
    await page.mouse.move(*fin, steps=5)
    await page.mouse.up()
    assert await page.evaluate("Geometrie.reglages().figures[0].x") == 500
    await page.locator("#geometrieTourner").click()
    assert await page.evaluate("Geometrie.reglages().figures[0].angle") == 15
    await page.locator("#tbAnnuler").click()
    assert await page.evaluate("Geometrie.reglages().figures[0].angle") == 0
    await page.locator("#tbRetablir").click()
    assert await page.evaluate("Geometrie.reglages().figures[0].angle") == 15
    data = await page.evaluate("PagesTab.donnees()")
    await page.evaluate("d=>Tableau.restaurer(d)", data)
    assert await page.locator("[data-figure]").count() == 1
    await page.locator("#geo-regle").click()
    await page.locator('.paletteDeGeometrie [data-taille="10"]').click()
    assert await page.evaluate("Geometrie.outil==='selection' && Geometrie.reglages().figures.at(-1).longueur===500")
    assert await page.evaluate("Geometrie.reglages().figures.length") == 2
    await page.screenshot(path=str(SORTIES / f"geometrie-{largeur}-{dossier or 'classe'}.png"))
    await page.locator("[data-onglet-tableau=blanc]").click()
    assert await page.locator("#acCur").count() == 0


async def controler_banque_de_dessins(dossier, largeur, page):
    """La banque de dessins : recherche, cartes, étiquette."""
    await page.locator("#acBanque").click()
    await page.locator("#banqueRecherche").fill("chat")
    assert await page.locator(".banqueCarte").count() >= 1
    await page.locator("#banqueEtiquette").check()
    await page.locator("[data-mot=chat]").click()
    assert await page.locator(".tableauBlancElement.image img").evaluate("(i)=>i.complete && i.naturalWidth>0")
    await page.locator("#acBanque").click()
    await page.locator("#banqueRecherche").fill("voir")
    assert await page.locator("[data-mot=voir]").count() == 1
    await page.keyboard.press("Escape")
    await page.locator("#acEti").click()
    await page.locator("#etiquetteTexte").fill("Le, chat")
    await page.locator("#etiquettePolice").select_option("cursive")
    await page.locator("[data-ok]").click()
    assert await page.locator(".tableauBlancElement.etiquette.elementAvecCurseur").count() == 2
    # Bulle d'écriture : ouverte sans fenêtre de réglage, déjà en saisie ; Entrée passe à la ligne suivante.
    await page.locator("#acBulle").click()
    assert await page.locator(".fondDeDialogue").count() == 0
    await page.locator(".tableauBulleSaisie").fill("Le chat")
    await page.keyboard.press("Enter")
    await page.locator(".tableauBulleSaisie").fill("regarde.")
    await page.keyboard.press("Tab")
    assert await page.evaluate("Tableau.prefs().blanc.elements.find(e=>e.kind==='bulle').texte") == "Le chat\nregarde."
    boite = await page.locator(".tableauBulleTete").bounding_box()
    await page.mouse.move(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(boite["x"] + boite["width"] / 2 + 220, boite["y"] + 60, steps=5)
    await page.mouse.up()
    assert await page.evaluate("Tableau.prefs().blanc.elements.find(e=>e.kind==='bulle').x") > 0.12
    await page.screenshot(path=str(SORTIES / f"blanc-{largeur}-{dossier or 'classe'}.png"))


async def controler_bulle_apres_rechargement(contexte, page, erreurs):
    """Le lecteur audio n'existe plus ; la bulle survit au rechargement."""
    # le lecteur audio n'existe plus (15 novembre 2026) ; la bulle survit au rechargement
    assert await page.evaluate("typeof LecteurAudio === 'undefined'")
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        "document.getElementById('start')?.classList.add('hidden');afficherVue('tab');Tableau.regler(t=>t.type='blanc');Tableau.rendre()"
    )
    assert (
        await page.locator(".tableauBlancElement.bulle").count() == 1
        and await page.evaluate("Tableau.prefs().blanc.elements.find(e=>e.kind==='bulle').texte") == "Le chat\nregarde."
    )
    assert not erreurs, erreurs
    await contexte.close()


async def verifier(navigateur, nom, dossier, largeur):
    """Vérifie la géométrie, la banque de dessins et la bulle sur une édition, pour une largeur d'écran."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await controler_figure_de_geometrie(dossier, largeur, page)
    await controler_banque_de_dessins(dossier, largeur, page)
    await controler_bulle_apres_rechargement(contexte, page, erreurs)


async def main():
    """Lance le navigateur et vérifie la géométrie, la banque de dessins et la bulle."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            for nom, dossier in [
                ("Glacis.html", "")
            ]:  # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
                for largeur in [1366, 1920]:
                    await verifier(navigateur, nom, dossier, largeur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
