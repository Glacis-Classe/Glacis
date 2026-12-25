"""Instruments guidant le crayon et toujours saisissables, rotation par les ronds de côté, zoom de la Géométrie,
bulles lignées en fenêtres, flèches tracées à la souris et sélection de groupe sans outil.
Deux éditions, deux résolutions, restauration et modes d'affichage."""

import asyncio, math
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def ouvrir_les_tableaux(nom, largeur, dossier, navigateur):
    """Ouvre les tableaux à la taille donnée et prépare une règle."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        "document.querySelector('#start').classList.add('hidden');Store.get('prefs').dockEpingle=true;Tableau.regler(t=>t.type='geometrie');afficherVue('tab')"
    )

    async def pos(x, y):
        """Donne la position à l'écran d'un point de la feuille de géométrie."""
        return await page.evaluate(
            '([x,y])=>{const s=document.querySelector(".geometrieSurface");const p=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());return [p.x,p.y]}',
            [x, y],
        )

    async def tracer(points):
        """Trace à la souris un trait qui passe par la suite de points donnée."""
        depart = await pos(*points[0])
        await page.mouse.move(*depart)
        await page.mouse.down()
        for point in points[1:]:
            await page.mouse.move(*(await pos(*point)), steps=4)
        await page.mouse.up()

    assert await page.locator("#dockDesOutils .dockOutil").evaluate_all("(bs)=>bs.map(b=>b.id)") == [
        "geoCrayon",
        "geoGomme",
        "geo-regle",
        "geo-equerre",
        "geo-compas",
        "geoFigure",
    ]
    # Poser un instrument depuis sa palette garde l'outil pris : le crayon reste en main.
    await page.locator("#geoCrayon").click()
    for type in ["regle", "equerre", "compas"]:
        await page.locator("#geo-" + type).click()
        await page.locator("#geometriePoser" if type == "compas" else '.paletteDeGeometrie [data-taille="10"]').click()
        assert await page.evaluate("Geometrie.outil==='dessin'&&!Tableau.dessin&&!Geometrie.menu")
    assert await page.locator("[data-figure]").count() == 3
    return contexte, page, erreurs, tracer, type


async def verifier_regle_et_crayon(page, tracer):
    """Vérifie la règle isolée, crayon en main : prise n'importe où, déplacée, puis tournée par le rond de son bout droit."""
    # Règle isolée, crayon en main : prise n'importe où sur son dessin (déplacée), puis tournée par le rond de son bout droit.
    await page.evaluate(
        "Geometrie.changer(g=>{g.figures=g.figures.filter(f=>f.type==='regle');Object.assign(g.figures[0],{x:200,y:250,longueur:300});})"
    )
    await tracer([(350, 282.5), (400, 307.5)])
    figure = await page.evaluate("Geometrie.reglages().figures[0]")
    assert abs(figure["x"] - 250) < 2 and await page.evaluate(
        "!Geometrie.reglages().figures.some(f=>f.type==='trace')"
    ), figure
    await tracer([(562, 307.5), (400, 469.5)])
    figure = await page.evaluate("Geometrie.reglages().figures[0]")
    assert abs(figure["angle"] - 90) < 2, figure
    await page.locator("#tbAnnuler").click()
    assert abs(await page.evaluate("Geometrie.reglages().figures[0].angle")) < 2
    await page.locator("#tbRetablir").click()
    assert abs(await page.evaluate("Geometrie.reglages().figures[0].angle") - 90) < 2
    # Bord de règle tourné : le trait commencé sur le bord même suit le bord malgré les écarts du geste, sans emporter la règle.
    REGLE = "JSON.stringify(Geometrie.reglages().figures[0])"
    regle_avant = await page.evaluate(REGLE)
    await tracer([(432, 180), (440, 220), (419, 260), (444, 300)])
    figure = await page.evaluate("Geometrie.reglages().figures.find(f=>f.type==='trace')")
    assert figure["mine"] == "crayon" and len(figure["points"]) > 3, figure
    assert (
        max(point_figure[0] for point_figure in figure["points"])
        - min(point_figure[0] for point_figure in figure["points"])
        < 2
    ), figure
    assert await page.evaluate(REGLE) == regle_avant
    # Un trait commencé hors de la règle qui passe dessus ne l'emporte pas.
    await tracer([(300, 200), (400, 300), (500, 250)])
    assert await page.evaluate(REGLE) == regle_avant
    await page.locator("#tbAnnuler").click()
    await page.locator("#geoGomme").click()
    await tracer([(430, 210), (430, 280)])
    assert await page.evaluate("Geometrie.reglages().figures.find(f=>f.type==='trace').effacements.length") > 0
    assert await page.evaluate(REGLE) == regle_avant
    await page.locator("#tbAnnuler").click()
    assert await page.evaluate("Geometrie.reglages().figures.some(f=>f.type==='trace')")


async def verifier_gomme_dans_la_regle(largeur, dossier, page, tracer):
    """Vérifie que, gomme en main, l'intérieur de la règle la prend toujours."""
    # Gomme en main, l'intérieur de la règle la prend toujours ; 40 unités, pour quitter l'aimant du trait tracé contre elle.
    abscisse_avant = await page.evaluate("Geometrie.reglages().figures[0].x")
    await tracer([(400, 240), (440, 250)])
    assert abs(await page.evaluate("Geometrie.reglages().figures[0].x") - abscisse_avant - 40) < 2
    await page.locator("#tbAnnuler").click()
    # Les deux côtés de l'équerre et le cercle du compas servent aussi de guides.
    await page.locator("#geo-equerre").click()
    await page.locator('.paletteDeGeometrie [data-taille="10"]').click()
    await page.evaluate(
        "Geometrie.changer(g=>{g.figures=g.figures.filter(f=>f.type==='equerre');Object.assign(g.figures[0],{x:200,y:200,longueur:300});})"
    )
    await page.locator("#geoCrayon").click()
    await tracer([(230, 201), (280, 208), (340, 195)])
    assert await page.evaluate(
        "Geometrie.reglages().figures.at(-1).points.every(p=>p[1]<197)&&Math.max(...Geometrie.reglages().figures.at(-1).points.map(p=>p[1]))-Math.min(...Geometrie.reglages().figures.at(-1).points.map(p=>p[1]))<1"
    )
    await page.locator("#geo-compas").click()
    await page.locator("#geometriePoser").click()
    await page.evaluate(
        "Geometrie.changer(g=>{g.figures=g.figures.filter(f=>f.type==='compas');Object.assign(g.figures[0],{x:450,y:300,rayon:100});})"
    )
    assert await page.evaluate("Geometrie.outil") == "dessin"
    await tracer(
        [
            (450 + 105 * math.cos(poignee), 300 + 105 * math.sin(poignee))
            for poignee in [i * math.pi / 24 for i in range(25)]
        ]
    )
    assert await page.evaluate(
        "Geometrie.reglages().figures.at(-1).points.every(p=>Math.abs(Math.hypot(p[0]-450,p[1]-300)-100)<.01)"
    )
    assert await page.evaluate("Geometrie.reglages().figures[0].x===450&&!Geometrie.reglages().figures[0].angle")
    data = await page.evaluate("PagesTab.donnees()")
    await page.evaluate("d=>Tableau.restaurer(d)", data)
    assert await page.locator("[data-figure]").count() == 2
    # Zoom du dock : la vue s'agrandit sans changer les figures ; 100 % la remet en entier.
    assert await page.locator("#geoZm,#geoZv,#geoZp").count() == 3
    figures = await page.evaluate("JSON.stringify(Geometrie.reglages().figures)")
    await page.locator("#geoZp").click()
    await page.locator("#geoZp").click()
    assert await page.evaluate(
        "[Geometrie.zoom(),Geometrie.svg.getAttribute('viewBox'),document.querySelector('#geoZv').textContent.trim()]"
    ) == [1.5, "166.66666666666669 100 666.6666666666666 400", "150 %"]
    assert await page.evaluate("JSON.stringify(Geometrie.reglages().figures)") == figures
    await page.locator("#geoZv").click()
    assert await page.evaluate("Geometrie.svg.getAttribute('viewBox')") == "0 0 1000 600"
    await page.screenshot(path=str(SORTIES / f"traces-geometrie-{largeur}-{dossier or 'classe'}.png"))


async def verifier_tableau_blanc_et_bulles(page):
    """Vérifie le tableau blanc : trois outils, bulles en fenêtres, flèches tracées à la souris."""
    # Tableau blanc : trois outils (sélectionner se fait sans outil), bulles en fenêtres, flèches tracées à la souris.
    await page.locator("[data-onglet-tableau=blanc]").click()
    assert await page.locator("#dockDesOutils .dockOutil").evaluate_all("(bs)=>bs.map(b=>b.id)") == [
        "tbEncreEcrire",
        "tbEncreGomme",
        "tbRid",
        "tableauPointeur",
        "acBulle",
        "acBanque",
        "acFleche",
    ]
    assert (
        await page.locator(
            "#zoneOptionsDuTableau #acBulle,#zoneOptionsDuTableau #acBanque,#zoneOptionsDuTableau #tbRid,#tbDes"
        ).count()
        == 0
    )
    await page.locator("#acBulle").click()
    assert await page.locator(".fondDeDialogue").count() == 0
    await page.locator(".tableauBulleSaisie").fill("Le chat")
    await page.keyboard.press("Enter")
    await page.locator(".tableauBulleSaisie").fill("regarde.")
    await page.keyboard.press("Escape")
    assert await page.evaluate("Tableau.prefs().blanc.elements[0].texte.split('\\n')[0]") == "Le chat"
    assert "regarde" not in await page.evaluate("Tableau.prefs().blanc.elements[0].texte")
    rayon = await page.evaluate("Tableau.geoBulle(Tableau.prefs().blanc.elements[0]).R")
    corps_bulle = await page.locator(".tableauBulleCorps").bounding_box()
    await page.mouse.click(corps_bulle["x"] + corps_bulle["width"] / 2, corps_bulle["y"] + 1.85 * rayon)
    await page.locator(".tableauBulleSaisie").fill("dort.")
    await page.keyboard.press("Tab")
    assert await page.evaluate("Tableau.prefs().blanc.elements[0].texte.split('\\n')[1]") == "dort."
    # Le texte est tracé en cursive sur la réglure (Seyès par défaut) ; une seconde bulle s'ouvre à côté.
    assert (
        await page.locator(".tableauBulleCorps svg").count() == 1
        and await page.locator(".tableauBulleCorps.lignageSeyes").count() == 1
    )
    await page.locator("#acBulle").click()
    await page.keyboard.press("Escape")
    assert await page.locator(".tableauBlancElement.bulle").count() == 2
    bulle1, bulle2 = [await page.locator(".tableauBlancElement.bulle").nth(k).bounding_box() for k in (0, 1)]
    assert bulle2["x"] > bulle1["x"] + bulle1["width"] - 5, (bulle1, bulle2)
    await page.locator(".tableauBlancElement.bulle").nth(1).locator("[data-bulle-action=x]").click()
    assert await page.locator(".tableauBlancElement.bulle").count() == 1
    assert await page.locator(".toast").count() == 0
    await page.keyboard.press("Control+z")
    assert await page.locator(".tableauBlancElement.bulle").count() == 2
    await page.locator(".tableauBlancElement.bulle").nth(1).locator("[data-bulle-action=x]").click()
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.locator("#tableauxReglureBlanc").select_option("carreaux")
    assert await page.locator(".tableauBulleCorps.lignageCarreaux").count() == 1
    await page.locator("#tableauxReglureBlanc").select_option("seyes")
    box = await page.locator(".tableauBlancElement.bulle").bounding_box()
    poignee = await page.locator(".tableauBulleTaille").bounding_box()
    await page.mouse.move(poignee["x"] + 9, poignee["y"] + 9)
    await page.mouse.down()
    await page.mouse.move(poignee["x"] + 90, poignee["y"] + 9 + rayon, steps=6)
    await page.mouse.up()
    assert (await page.locator(".tableauBlancElement.bulle").bounding_box())["width"] > box[
        "width"
    ] + 20 and await page.evaluate("Tableau.prefs().blanc.elements[0].lignes") == 4


async def verifier_palette_des_fleches(page, type):
    """Vérifie que l'outil Flèche prend sa palette et qu'on trace en faisant glisser la souris."""
    # Flèches : l'outil prend sa palette (forme, couleur, épaisseur) ; on trace en faisant glisser la souris.
    fond = await page.locator("#surfaceDuTableau").bounding_box()
    for k, type in enumerate(["simple", "double", "courbe", "coude"]):
        await page.locator("#acFleche").click()
        assert await page.locator(".tableauFlechePalette [data-forme-fleche]").count() == 4
        await page.locator(f".tableauFlechePalette [data-forme-fleche={type}]").click()
        await page.mouse.move(fond["x"] + fond["width"] * 0.55, fond["y"] + fond["height"] * (0.1 + 0.15 * k))
        await page.mouse.down()
        await page.mouse.move(fond["x"] + fond["width"] * 0.75, fond["y"] + fond["height"] * (0.14 + 0.15 * k), steps=6)
        await page.mouse.up()
        assert await page.evaluate("Tableau.outilBlanc===null && Tableau.blancSel.size===1")
    assert await page.locator(".tableauBlancElement.fleche").count() == 4 and await page.evaluate(
        "Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche').map(e=>e.forme)"
    ) == ["simple", "double", "courbe", "coude"]
    # Un simple clic, outil pris, ne pose rien et repose l'outil (à gauche du dock épinglé).
    await page.locator("#acFleche").click()
    await page.mouse.click(fond["x"] + fond["width"] * 0.15, fond["y"] + fond["height"] * 0.9)
    assert (
        await page.locator(".tableauBlancElement.fleche").count() == 4
        and await page.evaluate("Tableau.outilBlanc") == None
    )
    # Répartir les objets pour un cadre qui sélectionne deux flèches, puis déplacement commun. Les flèches sont posées un peu
    # plus haut qu'avant (le cadre part sous la tête de l'assistant) : le dock épinglé survole le bas du tableau (11 novembre 2026) et la palette des flèches s'ouvre au-dessus de lui.
    await page.evaluate(
        "Tableau.regler(t=>{const fs=t.blanc.elements.filter(e=>e.kind==='fleche');fs.forEach((e,i)=>Object.assign(e,{x:i<2?.12:.65,y:i<2?.56+i*.11:.2+(i-2)*.15,dx:.18,dy:0}));});Tableau.blancSel.clear();Tableau.fond(Tableau.prefs())"
    )
    await page.mouse.move(fond["x"] + fond["width"] * 0.02, fond["y"] + fond["height"] * 0.52)
    await page.mouse.down()
    await page.mouse.move(fond["x"] + fond["width"] * 0.36, fond["y"] + fond["height"] * 0.74, steps=8)
    await page.mouse.up()
    assert await page.evaluate("Tableau.blancSel.size") == 2
    avant = await page.evaluate("Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche').map(e=>({x:e.x,y:e.y}))")
    await page.mouse.move(fond["x"] + fond["width"] * 0.2, fond["y"] + fond["height"] * 0.56)
    await page.mouse.down()
    await page.mouse.move(fond["x"] + fond["width"] * 0.27, fond["y"] + fond["height"] * 0.59, steps=8)
    await page.mouse.up()
    apres = await page.evaluate("Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche').map(e=>({x:e.x,y:e.y}))")
    assert (
        apres[0]["x"] > avant[0]["x"] + 0.05
        and abs((apres[0]["x"] - avant[0]["x"]) - (apres[1]["x"] - avant[1]["x"])) < 0.001
    )
    assert apres[2:] == avant[2:]


async def verifier_extremite_de_la_fleche(dossier, largeur, contexte, page, erreurs):
    """Vérifie qu'une extrémité modifie la longueur et la direction et que la flèche est redessinée sur place."""
    # Une extrémité modifie la longueur et la direction ; la flèche est redessinée sur place (aucune empreinte de l'ancienne forme).
    bout = page.locator(".tableauBlancElement.fleche.elementChoisi [data-bout=fin]").last
    poignee = await bout.bounding_box()
    await page.mouse.move(poignee["x"] + poignee["width"] / 2, poignee["y"] + poignee["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(poignee["x"] + 30, poignee["y"] + 70, steps=5)
    assert await page.evaluate(
        "[...document.querySelectorAll('.tableauBlancElement.fleche')].every(d=>[...d.querySelectorAll('svg')].filter(x=>!x.closest('button')).length===1)"
    )  # le dessin de la flèche (le bouton « Retirer » a son pictogramme depuis le 12 novembre 2026)
    await page.mouse.up()
    assert await page.evaluate("Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche')[1].dy") > 0.03
    # Flèche courbe sélectionnée : le losange jaune règle la courbure.
    await page.evaluate(
        "const e=Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche')[2];Tableau.blancSel.clear();Tableau.blancSel.add(e.id);Tableau.fond(Tableau.prefs());Tableau.outils()"
    )
    poignee = await page.locator(".tableauBlancElement.fleche.elementChoisi [data-ajuste]").bounding_box()
    await page.mouse.move(poignee["x"] + poignee["width"] / 2, poignee["y"] + poignee["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(poignee["x"] + poignee["width"] / 2, poignee["y"] - 60, steps=5)
    await page.mouse.up()
    k = await page.evaluate("Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche')[2].courbure")
    assert k is not None and k < 0.2, k
    # Flèche sélectionnée, outil posé : la palette met en forme la sélection, et seulement elle.
    assert (
        await page.locator(".tableauFlechePalette").count() == 1 and await page.evaluate("Tableau.outilBlanc") == None
    )
    await page.locator('.tableauFlechePalette [data-fleche-couleur="#d23b3b"]').click()
    assert await page.evaluate("Tableau.prefs().blanc.elements.filter(e=>e.kind==='fleche').map(e=>e.couleur)") == [
        "#2f6fd6",
        "#2f6fd6",
        "#d23b3b",
        "#2f6fd6",
    ]
    data = await page.evaluate("PagesTab.donnees()")
    await page.evaluate("d=>Tableau.restaurer(d)", data)
    assert (
        await page.locator(".tableauBlancElement.bulle").count() == 1
        and await page.locator(".tableauBlancElement.fleche").count() == 4
    )
    await page.evaluate("document.body.classList.add('projectionContrastee');document.body.classList.add('leger')")
    await page.screenshot(path=str(SORTIES / f"traces-blanc-{largeur}-{dossier or 'classe'}.png"))
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("document.querySelector('#start').classList.add('hidden');afficherVue('tab')")
    assert (
        await page.locator(".tableauBlancElement.bulle").count() == 1
        and await page.locator(".tableauBlancElement.fleche").count() == 4
    )
    assert not erreurs, erreurs
    await contexte.close()


async def verifier(navigateur, nom, dossier, largeur):
    """Vérifie les tracés des tableaux : règle et crayon, gomme, tableau blanc, bulles, flèches."""
    contexte, page, erreurs, tracer, type = await ouvrir_les_tableaux(nom, largeur, dossier, navigateur)
    await verifier_regle_et_crayon(page, tracer)
    await verifier_gomme_dans_la_regle(largeur, dossier, page, tracer)
    await verifier_tableau_blanc_et_bulles(page)
    await verifier_palette_des_fleches(page, type)
    await verifier_extremite_de_la_fleche(dossier, largeur, contexte, page, erreurs)


async def main():
    """Joue le scénario des tracés des tableaux et dit qu'il ne reste aucune erreur."""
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
