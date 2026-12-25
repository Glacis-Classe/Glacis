"""Géométrie : instruments discrets, contact pendant un trait, figures mesurées et curseurs.
Deux éditions et deux résolutions ; empreinte de gomme en géométrie, lignages et canevas commun."""

import asyncio, math
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def ouvrir_la_geometrie(dossier, nom, hauteur, navigateur, largeur):
    """Ouvre la géométrie à la taille donnée et vérifie la palette et le crayon."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        "document.querySelector('#start').classList.add('hidden');Store.get('prefs').dockEpingle=true;Tableau.ouvrir('geometrie')"
    )
    assert await page.locator("#geoOutil,#geoCouleur,#geoPlein,#geoDessin").count() == 0

    async def pos(x, y):
        """Donne la position à l'écran d'un point de la feuille de géométrie."""
        return await page.evaluate(
            "([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(Geometrie.svg.getScreenCTM());return [p.x,p.y]}",
            [x, y],
        )

    async def tracer(points, steps=1):
        """Trace à la souris un trait qui passe par la suite de points donnée."""
        await page.mouse.move(*(await pos(*points[0])))
        await page.mouse.down()
        for point in points[1:]:
            await page.mouse.move(*(await pos(*point)), steps=steps)
        await page.mouse.up()

    # Un seul Crayon (plus de stylo) : sa palette s'ouvre au-dessus, le gris crayonné d'abord, puis les couleurs.
    assert await page.locator("#geoStylo").count() == 0
    await page.locator("#geoCrayon").click()
    crayon = await page.locator(".geometrieSurface").evaluate("(s)=>getComputedStyle(s).cursor")
    assert "url(" in crayon and await page.locator(".paletteDeGeometrie").count() == 1
    assert await page.locator(".paletteDeGeometrie .echantillonCouleur").evaluate_all(
        "(b)=>b.map(x=>x.dataset.geoC)"
    ) == [
        "crayon",
        "#1d2733",
        "#d23b3b",
        "#2f6fd6",
        "#2a8f51",
        "#e0761e",
        "#7048c2",
    ]
    assert await page.locator(".paletteDeGeometrie .swGraphite").evaluate(
        '(e)=>getComputedStyle(e).backgroundImage.includes("gradient") && e.getBoundingClientRect().width>e.getBoundingClientRect().height+4'
    )
    await page.locator('[data-geo-c="#d23b3b"]').click()
    assert await page.evaluate("[Geometrie.reglages().mine,Geometrie.reglages().couleur]") == ["stylo", "#d23b3b"]
    rouge = await page.locator(".geometrieSurface").evaluate("(s)=>getComputedStyle(s).cursor")
    assert "url(" in rouge and rouge != crayon
    p = await page.locator(".paletteDeGeometrie").bounding_box()
    boite_crayon = await page.locator("#geoCrayon").bounding_box()
    assert (
        p["y"] + p["height"] <= boite_crayon["y"]
        and abs(p["x"] + p["width"] / 2 - boite_crayon["x"] - boite_crayon["width"] / 2) < 3
    ), (p, boite_crayon)
    await page.locator('[data-geo-c="crayon"]').click()
    assert await page.evaluate("Geometrie.reglages().mine") == "crayon"
    return contexte, page, erreurs, pos, tracer, p


async def verifier_regle_equerre_compas(page):
    """Vérifie la règle et l'équerre (palette 10, 15 ou 20 cm) et le compas ; le crayon reste en main."""
    # Règle et équerre : palette 10, 15 ou 20 cm ; compas : écartement de 1 à 10 cm par demi-centimètre. Le crayon reste en main.
    for k in ["regle", "equerre"]:
        await page.locator("#geo-" + k).click()
        assert await page.locator(".paletteDeGeometrie [data-taille]").evaluate_all("(b)=>b.map(x=>x.textContent)") == [
            "10 cm",
            "15 cm",
            "20 cm",
        ]
        await page.locator('.paletteDeGeometrie [data-taille="15"]').click()
        assert await page.evaluate(
            "Geometrie.outil==='dessin' && Geometrie.reglages().figures.at(-1).longueur===750 && !document.querySelector('.paletteDeGeometrie [data-taille]')"
        )
    await page.locator("#geo-compas").click()
    for valeur, attendu in [("0", "1"), ("12", "10"), ("3.3", "3.5")]:
        await page.locator("#geometrieEcart").fill(valeur)
        await page.locator("#geometrieEcart").dispatch_event("change")
        assert await page.locator("#geometrieEcart").input_value() == attendu, (valeur, attendu)
    await page.locator('.paletteDeGeometrie [data-geometrie-ecartement="-1"]').click()
    assert await page.locator("#geometrieEcart").input_value() == "3"
    await page.locator("#geometriePoser").click()
    assert await page.evaluate(
        "Geometrie.reglages().figures.at(-1).type==='compas' && Geometrie.reglages().figures.at(-1).rayon===150"
    )
    # Compas sélectionné : la palette règle son écartement, sans en poser un autre.
    await page.locator("#geo-compas").click()
    assert "compas" in await page.locator(".paletteDeGeometrie label").first.inner_text()
    await page.locator('.paletteDeGeometrie [data-geometrie-ecartement="1"]').click()
    assert await page.evaluate("Geometrie.reglages().figures.filter(f=>f.type==='compas').map(f=>f.rayon)") == [175]
    await page.locator("#geo-compas").click()
    assert await page.locator(".paletteDeGeometrie").count() == 1 and await page.locator("#geometrieEcart").count() == 0
    assert await page.locator("[data-retirer]").count() == 3
    # Graduations de 0,5 en 0,5 cm, seuls les entiers écrits (règle de 15 cm : 31 traits, 16 nombres).
    resultat = await page.evaluate(
        "(()=>{const g=document.querySelector('[data-figure=\"'+Geometrie.reglages().figures.find(f=>f.type==='regle').id+'\"]');return [g.querySelectorAll('path')[0].getAttribute('d').split('M').length-1,[...g.querySelectorAll('text')].map(t=>t.textContent).join(' ')]})()"
    )
    assert resultat == [31, " ".join(str(i) for i in range(16))], resultat
    # Ronds de rotation toujours là, crayon en main ; plus de prise centrale.
    assert (
        await page.evaluate("Geometrie.outil") == "dessin" and await page.locator(".geoCentre,.geoMilieu").count() == 0
    )
    resultat = await page.locator(".geometriePoignee").first.evaluate('(e)=>+e.getAttribute("r")')
    assert resultat <= 8, resultat
    assert await page.locator("[data-figure] .geometrieTourne").count() >= 5
    return k, valeur, resultat


async def verifier_retirer_au_clavier(dossier, largeur, page, pos, tracer, p, resultat):
    """Vérifie qu'on retire un instrument au clavier, puis qu'Annuler le retrouve."""
    # Retirer un instrument au clavier, puis le retrouver par Annuler.
    await page.locator("[data-retirer]").last.focus()
    await page.keyboard.press("Enter")
    assert await page.locator("[data-retirer]").count() == 2
    await page.locator("#tbAnnuler").click()
    assert await page.locator("[data-retirer]").count() == 3
    await page.locator("[data-retirer]").last.click()
    assert await page.locator("[data-retirer]").count() == 2
    await page.locator("#tbAnnuler").click()
    # Un seul mouvement rapide traverse la règle dans les coordonnées de la souris : le trait s'arrête au bord.
    await page.evaluate(
        "Geometrie.changer(g=>{g.quadrillage=true;g.figures=g.figures.filter(f=>f.type==='regle');Object.assign(g.figures[0],{x:180,y:250,longueur:300,angle:0});})"
    )
    # Le crayon est resté en main depuis la palette : pas besoin de le reprendre.
    assert await page.evaluate("Geometrie.outil") == "dessin"
    await tracer([(100, 100), (500, 450)])
    points = await page.evaluate("Geometrie.reglages().figures.at(-1).points")
    assert len(points) >= 3 and points[-1][1] < 247 and points[-1][0] >= 470, points
    assert all(not (180 < x < 480 and 250 < y < 315) for x, y in points), points
    # Reprendre de l'espace au-dessus de la règle libère le trait, sans lever le crayon.
    await tracer([(100, 150), (350, 300), (400, 100)], steps=4)
    points = await page.evaluate("Geometrie.reglages().figures.at(-1).points")
    assert points[-1][1] == 100, points
    # Même contact avec une règle tournée ; les points sont vérifiés dans son repère local.
    await page.evaluate(
        "Geometrie.changer(g=>{g.figures=g.figures.filter(f=>f.type==='regle');Object.assign(g.figures[0],{x:300,y:250,angle:25});})"
    )
    points_monde = await page.evaluate(
        "[[100,-100],[200,160]].map(([x,y])=>{const p=Geometrie.monde(Geometrie.reglages().figures[0],{x,y});return [p.x,p.y]})"
    )
    await tracer(points_monde)
    points = await page.evaluate(
        "Geometrie.reglages().figures.at(-1).points.map(([x,y])=>Geometrie.local(Geometrie.reglages().figures[0],{x,y}))"
    )
    assert len(points) >= 3 and all(p["y"] < 0 for p in points), points
    # Une équerre attrape elle aussi le trait en cours, sans départ sur le bord.
    await page.evaluate(
        "Geometrie.changer(g=>g.figures=[{id:'e',type:'equerre',x:180,y:250,longueur:300,angle:0,couleur:'#1f4e8c'}])"
    )
    await tracer([(300, 100), (350, 420)])
    assert await page.evaluate("Geometrie.reglages().figures.at(-1).points.at(-1)[1]<247")
    await page.screenshot(path=str(SORTIES / f"instruments-contact-{largeur}-{dossier or 'classe'}.png"))
    # Rayon réel de la gomme : 14 unités SVG ; le halo suit la souris et ne bloque aucun événement.
    await page.locator("#geoGomme").click()
    a = await pos(700, 100)
    await page.mouse.move(*a)
    resultat = await page.locator("#tableauGommeZone").bounding_box()
    scale = await page.evaluate("Math.hypot(Geometrie.svg.getScreenCTM().a,Geometrie.svg.getScreenCTM().b)")
    assert abs(resultat["width"] - 28 * scale) < 1 and abs(resultat["x"] + resultat["width"] / 2 - a[0]) < 1, resultat
    assert await page.locator("#tableauGommeZone").evaluate("(e)=>getComputedStyle(e).pointerEvents") == "none"
    await page.locator("#geoCrayon").click()
    assert await page.locator("#tableauGommeZone").count() == 0
    return resultat, points, a


def verifier_tourner_les_figures(page, pos, k, valeur, resultat, a):
    """Vérifie la rotation des figures : le centre, les dimensions et les annotations."""

    async def tourner_figure(figure):
        """Tourne une figure avec la souris autour de son centre et vérifie que l'angle change sans rien changer d'autre."""
        # Le centre géométrique est calculé indépendamment ; dimensions et annotations ne changent pas.
        if figure["type"] in ["cercle", "point"]:
            centre_x, centre_y = 0, 0
        elif figure.get("sommets"):
            abscisses, ordonnees = zip(*figure["sommets"])
            centre_x, centre_y = (min(abscisses) + max(abscisses)) / 2, (min(ordonnees) + max(ordonnees)) / 2
        else:
            centre_x, centre_y = figure["w"] / 2, figure["h"] / 2
        a = math.radians(figure.get("angle", 0))
        centre = [
            figure["x"] + centre_x * math.cos(a) - centre_y * math.sin(a),
            figure["y"] + centre_x * math.sin(a) + centre_y * math.cos(a),
        ]
        avant = figure
        for ajout in [60, 30]:
            prise = page.locator('[data-figure="' + figure["id"] + '"] .geometrieTourne .geometriePrise').first
            debut = await prise.evaluate(
                '(e)=>{const p=new DOMPoint(+e.getAttribute("cx"),+e.getAttribute("cy")).matrixTransform(e.getScreenCTM());return [p.x,p.y]}'
            )
            centre_ecran = await pos(*centre)
            dx, dy = debut[0] - centre_ecran[0], debut[1] - centre_ecran[1]
            a = math.radians(ajout)
            fin = [
                centre_ecran[0] + dx * math.cos(a) - dy * math.sin(a),
                centre_ecran[1] + dx * math.sin(a) + dy * math.cos(a),
            ]
            await page.mouse.move(*debut)
            await page.mouse.down()
            await page.mouse.move(*fin, steps=8)
            await page.mouse.up()
            actuel = await page.evaluate("id=>Geometrie.reglages().figures.find(f=>f.id===id)", figure["id"])
            assert abs((actuel["angle"] - avant.get("angle", 0) - ajout + 180) % 360 - 180) < 1.5, (avant, actuel)
            a = math.radians(actuel["angle"])
            assert (
                math.dist(
                    centre,
                    [
                        actuel["x"] + centre_x * math.cos(a) - centre_y * math.sin(a),
                        actuel["y"] + centre_x * math.sin(a) + centre_y * math.cos(a),
                    ],
                )
                < 0.001
            )
            assert {k: valeur for k, valeur in actuel.items() if k not in ["x", "y", "angle"]} == {
                k: valeur for k, valeur in figure.items() if k not in ["x", "y", "angle"]
            }
            avant = actuel
        await page.locator("#tbAnnuler").click()
        resultat = await page.evaluate("id=>Geometrie.reglages().figures.find(f=>f.id===id)", figure["id"])
        assert abs((resultat["angle"] - 60 - figure.get("angle", 0) + 180) % 360 - 180) < 1.5
        await page.locator("#tbRetablir").click()
        resultat = await page.evaluate("id=>Geometrie.reglages().figures.find(f=>f.id===id)", figure["id"])
        assert resultat == avant

    return tourner_figure


async def verifier_ajouter_des_figures(page, valeur, points, tourner_figure):
    """Vérifie l'ajout de figures à partir de leurs mesures."""

    async def retirer_figure(figure, clavier=False):
        """Retire une figure par sa croix (à la souris ou au clavier) et vérifie qu'elle a disparu."""
        figures = await page.evaluate("Geometrie.reglages().figures")
        croix = page.locator('[data-retirer="' + figure["id"] + '"]')
        if clavier:
            await croix.focus()
            await page.keyboard.press("Enter")
        else:
            await croix.click()
        assert await page.locator('[data-figure="' + figure["id"] + '"]').count() == 0
        assert await page.evaluate("Geometrie.reglages().figures.length") == len(figures) - 1
        await page.locator("#tbAnnuler").click()
        assert await page.evaluate("Geometrie.reglages().figures") == figures
        await page.locator("#tbRetablir").click()
        assert await page.locator('[data-figure="' + figure["id"] + '"]').count() == 0
        await page.locator("#tbAnnuler").click()
        assert await page.evaluate("Geometrie.reglages().figures") == figures

    # Chaque longueur est exprimée dans la même échelle que les graduations : 50 unités/cm.
    cas = [
        ("point", []),
        ("segment", [3.5]),
        ("droite", [4]),
        ("cercle", [2.5]),
        ("carre", [3.2]),
        ("rectangle", [4.5, 2.5]),
        ("triangle", [4, 3]),
        ("triangleIso", [4, 3]),
        ("triangleCotes", [4, 3, 5]),
    ]
    await page.evaluate("Geometrie.changer(g=>g.figures=[])")
    for type, mesures in cas:
        await page.locator("#geoFigure").click()
        await page.locator("#geometrieFigureType").select_option(type)
        for i, valeur in enumerate(mesures, 1):
            await page.locator("#geoMesure" + str(i)).fill(str(valeur))
        await page.locator("[data-ok]").click()
        figure = await page.evaluate("Geometrie.reglages().figures.at(-1)")
        assert await page.evaluate("Geometrie.outil==='selection'")
        if type in ["segment", "droite", "cercle", "carre", "rectangle"]:
            assert abs(figure["w"] - 50 * mesures[0]) < 0.001, figure
        if type == "carre":
            assert abs(figure["h"] - 50 * mesures[0]) < 0.001
        if type == "rectangle":
            assert abs(figure["h"] - 50 * mesures[1]) < 0.001
        if type.startswith("triangle"):
            points = figure["sommets"]
            assert abs(math.dist(points[0], points[1]) - 50 * mesures[0]) < 0.001
            if type == "triangleCotes":
                assert (
                    abs(math.dist(points[0], points[2]) - 150) < 0.001
                    and abs(math.dist(points[1], points[2]) - 250) < 0.001
                )
            else:
                assert abs(points[2][1] - 150) < 0.001
        await tourner_figure(figure)
        await retirer_figure(figure, clavier=type == "point")
    return valeur, retirer_figure, cas, i, figure


async def verifier_inegalite_triangulaire(dossier, largeur, page, valeur, cas, i):
    """Vérifie qu'aucune figure n'est ajoutée quand la mesure du triangle est impossible."""
    # Inégalité triangulaire : aucun ajout quand la mesure est impossible.
    avant = await page.evaluate("Geometrie.reglages().figures.length")
    await page.locator("#geoFigure").click()
    await page.locator("#geometrieFigureType").select_option("triangleCotes")
    for i, valeur in enumerate([1, 1, 3], 1):
        await page.locator("#geoMesure" + str(i)).fill(str(valeur))
    await page.locator("[data-ok]").click()
    assert (
        await page.locator(".fondDeDialogue").count() == 1
        and await page.evaluate("Geometrie.reglages().figures.length") == avant
    )
    assert "triangle" in await page.locator("#geometrieFigureErreur").inner_text()
    await page.keyboard.press("Escape")
    figures = await page.evaluate("Geometrie.reglages().figures")
    data = await page.evaluate("PagesTab.donnees()")
    await page.evaluate("d=>Tableau.restaurer(d)", data)
    assert await page.evaluate("Geometrie.reglages().figures") == figures
    assert await page.evaluate("Geometrie.reglages().figures.length") == len(cas)
    assert await page.evaluate("Geometrie.reglages().figures.at(-1).sommets.length") == 3
    await page.locator("#geoFigure").click()
    await page.locator("#geometrieFigureType").select_option("rectangle")
    assert await page.locator(".geometrieFigureApercu [data-retirer]").count() == 0
    await page.screenshot(path=str(SORTIES / f"figures-mesures-{largeur}-{dossier or 'classe'}.png"))
    await page.keyboard.press("Escape")


async def verifier_anciennes_figures(page, tourner_figure, retirer_figure, largeur, dossier):
    """Vérifie les anciennes figures et les formes gommées : prises utilisables hors du masque de gomme."""
    # Anciennes figures et formes gommées : prises utilisables hors du masque de gomme.
    for figure in [
        dict(id="ancien", type="rectangle", x=600, y=400, w=-200, h=-150, angle=0, couleur="#2f6fd6"),
        dict(
            id="ancien",
            type="triangle",
            x=400,
            y=200,
            w=200,
            h=150,
            angle=0,
            couleur="#2f6fd6",
            effacements=[dict(trajet=[[0.2, 0], [0.2, 0.3]], rayonX=0.014, rayonY=0.024)],
        ),
    ]:
        await page.evaluate(
            'f=>{Geometrie.changer(g=>g.figures=[f]);Geometrie.outil="selection";Geometrie.selection=f.id;Geometrie.dessiner()}',
            figure,
        )
        await tourner_figure(figure)
        await retirer_figure(figure, clavier=True)
    await page.evaluate('Geometrie.selection="ancien";Geometrie.dessiner()')
    await page.screenshot(path=str(SORTIES / f"figure-rotation-{largeur}-{dossier or 'classe'}.png"))


async def verifier_halo_de_la_gomme(page, contexte, erreurs):
    """Les deux autres moteurs de dessin montrent le même halo de gomme, puis aucun hors des Tableaux ; ferme l'onglet."""
    # Les deux autres moteurs de dessin montrent le même halo, de 40 pixels de diamètre.
    await page.locator("[data-onglet-tableau=lignes]").click()
    await page.locator("#lgGomme").click()
    fond = await page.locator("#surfaceDuTableau").bounding_box()
    await page.mouse.move(fond["x"] + 250, fond["y"] + 150)
    resultat = await page.locator("#tableauGommeZone").bounding_box()
    assert abs(resultat["width"] - 40) < 1
    await page.locator("#lgRegle").click()
    assert await page.locator("#tableauGommeZone").count() == 0
    await page.locator("[data-onglet-tableau=ops]").click()
    await page.locator("#tbDes").click()
    await page.locator("[data-outil-dessin=gomme]").click()
    fond = await page.locator(".tableauCalque").bounding_box()
    await page.mouse.move(fond["x"] + 250, fond["y"] + 150)
    assert abs((await page.locator("#tableauGommeZone").bounding_box())["width"] - 40) < 1
    await page.evaluate("afficherVue('journee')")
    assert await page.locator("#tableauGommeZone").count() == 0
    assert not erreurs, erreurs
    await contexte.close()


async def verifier(navigateur, nom, dossier, largeur, hauteur):
    """Vérifie les instruments de géométrie : règle, équerre, compas, crayon, gomme, figures et mesures impossibles."""
    contexte, page, erreurs, pos, tracer, p = await ouvrir_la_geometrie(dossier, nom, hauteur, navigateur, largeur)
    k, valeur, resultat = await verifier_regle_equerre_compas(page)
    resultat, points, a = await verifier_retirer_au_clavier(dossier, largeur, page, pos, tracer, p, resultat)

    tourner_figure = verifier_tourner_les_figures(page, pos, k, valeur, resultat, a)

    valeur, retirer_figure, cas, i, _ = await verifier_ajouter_des_figures(page, valeur, points, tourner_figure)
    await verifier_inegalite_triangulaire(dossier, largeur, page, valeur, cas, i)
    await verifier_anciennes_figures(page, tourner_figure, retirer_figure, largeur, dossier)
    await verifier_halo_de_la_gomme(page, contexte, erreurs)


async def poser(page, figs):
    """Pose sur le tableau les figures données, avec l'aimant allumé."""
    await page.evaluate(
        "(figs)=>{Tableau.regler(t=>{t.geometrie={...(t.geometrie||{}),aimant:true,figures:figs}});Geometrie.dessiner()}",
        figs,
    )
    await page.wait_for_timeout(150)


async def glisser_instrument(page, dx, dy, instrument="equerre"):
    """Glisse l'instrument de la distance donnée et rend l'angle et la position où il s'arrête."""
    mesure = await page.evaluate(
        "(type)=>{const f=Geometrie.reglages().figures.find(f=>f.type===type),q=Geometrie.monde(f,{x:14,y:14}),p=new DOMPoint(q.x,q.y).matrixTransform(Geometrie.svg.getScreenCTM());return [p.x,p.y]}",
        instrument,
    )
    k = await page.evaluate("Geometrie.svg.getScreenCTM().a")
    await page.mouse.move(*mesure)
    await page.mouse.down()
    for i in range(1, 9):
        await page.mouse.move(mesure[0] + dx * k * i / 8, mesure[1] + dy * k * i / 8)
    await page.mouse.up()
    await page.wait_for_timeout(150)
    return await page.evaluate(
        "(type)=>{const f=Geometrie.reglages().figures.find(f=>f.type===type),A=Geometrie.monde(f,{x:0,y:0}),B=Geometrie.monde(f,{x:f.longueur||500,y:0});return [((f.angle%360)+360)%360, A.y, B.y, A.x]}",
        instrument,
    )


async def regle_aimantee(page, regle):
    """La règle se colle au côté d'un rectangle ; aimant éteint, elle garde son angle."""
    rectangle = {"id": "c", "type": "rectangle", "x": 200, "y": 300, "w": 300, "h": 200, "angle": 0}
    regle_penchee = {**regle, "x": 150, "y": 330, "angle": 4, "longueur": 500}
    await poser(page, [rectangle, regle_penchee])
    ang, ordonnee_a, ordonnee_b, _ = await glisser_instrument(page, 5, -40, "regle")
    assert (ang < 0.01 or ang > 359.99) and abs(ordonnee_a - 300) < 0.01 and abs(ordonnee_b - 300) < 0.01, (
        "règle collée au côté du rectangle",
        ang,
        ordonnee_a,
        ordonnee_b,
    )
    await poser(page, [rectangle, regle_penchee])
    await page.locator("#geometrieAimant").uncheck()
    ang, *_ = await glisser_instrument(page, 5, -40, "regle")
    assert abs(ang - 4) < 0.01, ("aimant éteint : la règle garde son angle", ang)


async def equerre_aimantee(navigateur):
    """Équerre « magnétique » (29 novembre 2026) : déplacée près de la règle, presque parallèle, elle se colle contre
    son bord et glisse le long ; sinon, contre un segment tracé ; la règle se colle de même au côté d'une figure ;
    loin de toute ligne ou aimant éteint, rien ne change."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("document.querySelector('#start').classList.add('hidden');Tableau.ouvrir('geometrie')")
    await page.wait_for_timeout(400)

    regle = {"id": "r", "type": "regle", "x": 100, "y": 200, "angle": 0, "longueur": 750}
    equerre = {"id": "e", "type": "equerre", "x": 200, "y": 280, "angle": 5, "longueur": 300}
    await poser(page, [regle, equerre])
    ang, ordonnee_a, ordonnee_b, abscisse_a = await glisser_instrument(page, 10, -12)
    assert (ang < 0.01 or ang > 359.99) and abs(ordonnee_a - 265) < 0.01 and abs(ordonnee_b - 265) < 0.01, (
        "équerre collée contre le bord bas de la règle",
        ang,
        ordonnee_a,
        ordonnee_b,
    )
    ang2, ay2, _, ax2 = await glisser_instrument(page, 80, 3)
    assert abs(ay2 - 265) < 0.01 and ax2 > abscisse_a + 60, ("elle glisse le long de la règle", ay2, abscisse_a, ax2)
    # sans règle : contre un segment presque parallèle
    seg = {"id": "s", "type": "segment", "x": 100, "y": 500, "w": 600, "h": 0, "angle": 0}
    await poser(page, [seg, {**equerre, "x": 200, "y": 512, "angle": 352}])
    ang, ordonnee_a, ordonnee_b, _ = await glisser_instrument(page, 5, 0)
    assert (ang < 0.01 or ang > 359.99) and abs(ordonnee_a - 500) < 0.01, (
        "équerre posée sur le segment",
        ang,
        ordonnee_a,
        ordonnee_b,
    )
    await regle_aimantee(page, regle)
    # loin de toute ligne : elle reste comme elle est (angle gardé)
    await poser(page, [regle, {**equerre, "x": 300, "y": 600, "angle": 20}])
    ang, *_ = await glisser_instrument(page, 10, 10)
    assert abs(ang - 20) < 0.01, ("loin de la règle, l'équerre garde son angle", ang)
    assert not erreurs, erreurs
    await contexte.close()


async def main():
    """Joue le scénario des instruments de géométrie aux deux tailles d'écran, puis l'équerre aimantée."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            for nom, dossier in [
                ("Glacis.html", "")
            ]:  # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
                for largeur, hauteur in [(1366, 768), (1920, 1080)]:
                    await verifier(navigateur, nom, dossier, largeur, hauteur)
            await equerre_aimantee(navigateur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
