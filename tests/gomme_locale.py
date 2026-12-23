"""Tracé visible hors des instruments et gomme au pixel, sans suppression des objets.
Géométrie, lignages (traits, surligneur, remplissages) et calque commun ; séances et annulation."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES, relire


async def pixels(onglet, selecteur, points):
    """Lit la couleur du dessin à des points donnés et rend leurs pixels."""
    return await onglet.evaluate(
        """async ([sel,P])=>{const svg=document.querySelector(sel).cloneNode(true),v=svg.viewBox.baseVal;
 const x=v.x,y=v.y,W=v.width,H=v.height;svg.setAttribute('width',W);svg.setAttribute('height',H);
 const src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'})),img=new Image();img.src=src;await img.decode();
 const c=document.createElement('canvas');c.width=Math.ceil(W);c.height=Math.ceil(H);const g=c.getContext('2d');g.drawImage(img,0,0,W,H);URL.revokeObjectURL(src);
 return P.map(([a,b])=>[...g.getImageData(Math.round(a-x),Math.round(b-y),1,1).data]);}""",
        [selecteur, points],
    )


async def verifier_le_crayon_de_couleur(onglet, glisser, geo, largeur, dossier):
    """Vérifie le crayon de couleur rouge, et que l'appui sur le bord de la règle trace."""
    # Crayon de couleur (rouge) ; l'appui sur le bord même de la règle trace, il ne prend pas la règle.
    await onglet.locator("#geoCrayon").click()
    await glisser([(250, 250), (550, 248)], geo)
    assert await onglet.evaluate("Geometrie.reglages().figures[0].x") == 180
    y = await onglet.evaluate("Geometrie.reglages().figures.at(-1).points[0][1]")
    assert y < 245, y
    rouges = await pixels(onglet, ".geometrieSurface", [[300, y], [400, y], [500, y]])
    assert all(pixel[0] > 150 and pixel[1] < 100 and pixel[3] > 150 for pixel in rouges), rouges
    instrument = await pixels(onglet, ".geometrieSurface", [[400, 270]])
    await onglet.screenshot(path=str(SORTIES / f"gomme-regle-visible-{largeur}-{dossier or 'classe'}.png"))
    await onglet.locator("#geoGomme").click()
    await glisser([(400, y - 15), (400, y + 15)], geo)
    echantillon = await pixels(onglet, ".geometrieSurface", [[300, y], [400, y], [500, y]])
    assert echantillon[0][3] > 150 and echantillon[1][3] == 0 and echantillon[2][3] > 150, echantillon
    assert await pixels(onglet, ".geometrieSurface", [[400, 270]]) == instrument
    assert await onglet.evaluate("Geometrie.reglages().figures.length") == 2
    await onglet.locator("#tbAnnuler").click()
    assert (await pixels(onglet, ".geometrieSurface", [[400, y]]))[0][3] > 150
    await onglet.locator("#tbRetablir").click()
    assert (await pixels(onglet, ".geometrieSurface", [[400, y]]))[0][3] == 0
    # Trait ancien, peu de points, déplacé et tourné : seule la portion traversée disparaît.
    await onglet.evaluate(
        "Geometrie.changer(g=>g.figures=[{id:'t',type:'trace',x:350,y:300,angle:45,points:[[-100,0],[100,0]],epaisseur:6,couleur:'#1d2733'}])"
    )
    await glisser([(350, 280), (350, 320)], geo)
    echantillon = await pixels(onglet, ".geometrieSurface", [[300, 250], [350, 300], [400, 350]])
    assert echantillon[0][3] > 150 and echantillon[1][3] == 0 and echantillon[2][3] > 150, echantillon
    # Une figure géométrique native peut aussi être gommée localement.
    await onglet.evaluate(
        "Geometrie.changer(g=>g.figures=[{id:'c',type:'cercle',x:700,y:250,w:80,h:0,couleur:'#1d2733'}])"
    )
    await glisser([(780, 230), (780, 270)], geo)
    echantillon = await pixels(onglet, ".geometrieSurface", [[620, 250], [780, 250]])
    assert echantillon[0][3] > 100 and echantillon[1][3] == 0, echantillon
    data = await onglet.evaluate("PagesTab.donnees()")
    await onglet.evaluate("d=>Tableau.restaurer(d)", data)
    assert (await pixels(onglet, ".geometrieSurface", [[780, 250]]))[0][3] == 0


async def verifier_le_geste_interrompu(onglet, geo, glisser, largeur, dossier):
    """Vérifie qu'annuler un geste interrompu ne laisse pas de découpe."""
    # Annuler un geste interrompu ne laisse pas de découpe.
    avant = await onglet.evaluate("JSON.stringify(Geometrie.reglages())")
    await onglet.mouse.move(*(await geo(620, 250)))
    await onglet.mouse.down()
    await onglet.mouse.move(*(await geo(620, 270)))
    await onglet.locator(".geometrieSurface").dispatch_event("pointercancel", {"pointerId": 1})
    await onglet.mouse.up()
    assert await onglet.evaluate("JSON.stringify(Geometrie.reglages())") == avant
    # Lignages : ligne, surlignage et bande restent intacts à gauche/droite du passage (tableau redessiné d'abord : le modèle écrit
    # ajoute ses actions en haut, la barre peut passer sur deux rangs et la feuille se recadrer).
    await onglet.locator("[data-onglet-tableau=lignes]").click()
    mesures = await onglet.evaluate(
        "(()=>{Tableau.regler(t=>{t.lignes.marques=[{outil:'regle',couleur:'#1d2733',points:[[.2,.15],[.8,.15]]},{outil:'surl',couleur:'rgba(255,221,51,.55)',points:[[.2,.3],[.8,.3]]}];t.lignes.remplis={p14:'rgba(110,170,240,.4)'};t.lignes.couleursL={3:'#ff0000'};t.lignes.modele={lignes:{0:'le chat'}};});Tableau.rendre();const f=$('#surfaceDuTableau'),W=f.clientWidth,H=f.clientHeight;const B=OutilsLignes.zonesRemplis(Tableau.prefs(),f)[0];return {W,H,bande:B,ancienne:OutilsLignes.zonesCouleurs(Tableau.prefs(),f)[0]};})()"
    )

    async def page(x, y):
        return await onglet.locator("#surfaceDuTableau").evaluate(
            "(f,p)=>{const r=f.getBoundingClientRect();return [r.x+p[0],r.y+p[1]]}", [x, y]
        )

    x = mesures["W"] * 0.5
    y1 = mesures["H"] * 0.15
    y2 = mesures["H"] * 0.3
    y_bande = mesures["bande"]["y"] + mesures["bande"]["h"] / 2
    y_ancienne = mesures["ancienne"]["y"] + mesures["ancienne"]["h"] / 2
    await onglet.locator("#lgGomme").click()
    await glisser([(x, min(y1, y2, y_bande, y_ancienne) - 25), (x, max(y1, y2, y_bande, y_ancienne) + 25)], page)
    for y in [y1, y2]:
        echantillon = await pixels(
            onglet, ".calqueDesMarques>svg", [[mesures["W"] * 0.3, y], [x, y], [mesures["W"] * 0.7, y]]
        )
        assert echantillon[0][3] > 50 and echantillon[1][3] == 0 and echantillon[2][3] > 50, echantillon
    echantillon = await pixels(
        onglet,
        ".tableauBandes .ligneRemplie svg",
        [[mesures["W"] * 0.3, y_bande], [x, y_bande], [mesures["W"] * 0.7, y_bande]],
    )
    assert echantillon[0][3] > 50 and echantillon[1][3] == 0 and echantillon[2][3] > 50, echantillon
    echantillon = await pixels(
        onglet,
        ".tableauBandes i:not(.ligneRemplie) svg",
        [[mesures["W"] * 0.3, y_ancienne], [x, y_ancienne], [mesures["W"] * 0.7, y_ancienne]],
    )
    assert echantillon[0][3] > 50 and echantillon[1][3] == 0 and echantillon[2][3] > 50, echantillon
    assert await onglet.evaluate("Tableau.prefs().lignes.modele.lignes[0]") == "le chat"
    await onglet.screenshot(path=str(SORTIES / f"gomme-lignages-{largeur}-{dossier or 'classe'}.png"))
    return mesures, page, x, y1


async def verifier_l_annulation_apres_reouverture(onglet, x, y1, glisser, page, mesures):
    """Vérifie que la gomme reste annulable après la réouverture de la page."""
    # Durcissement du 21 novembre 2026. L'historique des tableaux range les changements par gestes : il relit l'état 350 ms
    # après un geste, ou au début du geste suivant. Ce scénario rouvre la page par programme, sans le clic qui précède dans
    # la vraie vie : selon que ces 350 ms sont passées ou non avant la réouverture (machine chargée ou pas), la gomme et la
    # réouverture font un seul pas ou deux (vérifié : avec 700 ms d'attente, il faut toujours deux ↶). Le scénario exigeait
    # le retour du tracé en un seul ↶ et échouait donc « au hasard ». Ce qui compte : la gomme reste annulable après la
    # réouverture, en deux ↶ au plus (un pour la réouverture, un pour la gomme).
    data = await onglet.evaluate("PagesTab.donnees()")
    await onglet.evaluate("d=>Tableau.restaurer(d)", data)
    await onglet.wait_for_timeout(50)
    assert (await pixels(onglet, ".calqueDesMarques>svg", [[x, y1]]))[0][3] == 0
    for pas in (1, 2):
        await onglet.locator("#tbAnnuler").click()
        echantillon = await relire(
            lambda: pixels(onglet, ".calqueDesMarques>svg", [[x, y1]]), lambda pixels_lus: pixels_lus[0][3] > 50, 1500
        )
        if echantillon[0][3] > 50:
            break
    assert echantillon[0][3] > 50, ("↶ (deux fois au plus) ramène le tracé gommé", echantillon, pas)
    # Une marque ajoutée ensuite reste visible dans une zone précédemment gommée.
    if await onglet.evaluate("OutilsLignes.mode!=='gomme'"):
        await onglet.locator("#lgGomme").click()
    await glisser([(x, y1 - 20), (x, y1 + 20)], page)
    await onglet.locator("#lgRegle").click()
    await glisser([(mesures["W"] * 0.3, y1), (mesures["W"] * 0.7, y1)], page)
    assert (await pixels(onglet, ".calqueDesMarques>svg", [[x, y1]]))[0][3] > 50
    await onglet.reload()
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await onglet.evaluate("document.querySelector('#start').classList.add('hidden');afficherVue('tab')")
    await onglet.wait_for_timeout(50)
    assert await onglet.evaluate("Tableau.prefs().lignes.marques.some(m=>m.effacements?.length>0)")


async def verifier_le_calque_commun(onglet, glisser, erreurs, contexte):
    """Vérifie que le calque commun gomme déjà les pixels, comme avant."""
    # Le calque commun gomme déjà les pixels ; ce comportement doit rester identique.
    await onglet.locator("[data-onglet-tableau=ops]").click()
    await onglet.locator("#tbDes").click()
    rect = await onglet.locator(".tableauCalque").bounding_box()
    y_trace = rect["height"] * 0.6

    async def calque(x, y):
        return [rect["x"] + x, rect["y"] + y]

    await glisser([(100, y_trace), (500, y_trace)], calque)
    await onglet.locator("[data-outil-dessin=gomme]").click()
    await glisser([(300, y_trace - 30), (300, y_trace + 30)], calque)
    echantillon = await onglet.evaluate(
        '([y])=>{const c=Tableau.calques.ops,d=c.width/c.getBoundingClientRect().width,g=c.getContext("2d");return [150,300,450].map(x=>g.getImageData(Math.round(x*d),Math.round(y*d),1,1).data[3]);}',
        [y_trace],
    )
    assert echantillon[0] > 100 and echantillon[1] == 0 and echantillon[2] > 100, echantillon
    assert not erreurs, erreurs
    await contexte.close()


async def verifier(navigateur, nom, dossier, largeur, hauteur):
    """Ouvre la page à une taille d'écran donnée et vérifie la gomme locale et le crayon de couleur."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    onglet = await contexte.new_page()
    erreurs = []
    onglet.on("pageerror", lambda e: erreurs.append(str(e)))
    await onglet.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await onglet.evaluate(
        "document.querySelector('#start').classList.add('hidden');Store.get('prefs').dockEpingle=true;Tableau.ouvrir('geometrie');Geometrie.changer(g=>{g.quadrillage=false;g.aimant=false;g.mine='stylo';g.couleur='#d23b3b';g.epaisseur=6;g.figures=[{id:'r',type:'regle',x:180,y:250,longueur:500,couleur:'#1f4e8c'}]})"
    )

    async def geo(x, y):
        """Convertit un point de la règle en coordonnées d'écran."""
        return await onglet.evaluate(
            "([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(Geometrie.svg.getScreenCTM());return [p.x,p.y]}",
            [x, y],
        )

    async def glisser(points, conv):
        """Trace un geste à la souris le long d'une suite de points."""
        await onglet.mouse.move(*(await conv(*points[0])))
        await onglet.mouse.down()
        for point in points[1:]:
            await onglet.mouse.move(*(await conv(*point)), steps=6)
        await onglet.mouse.up()

    await verifier_le_crayon_de_couleur(onglet, glisser, geo, largeur, dossier)
    mesures, page, x, y1 = await verifier_le_geste_interrompu(onglet, geo, glisser, largeur, dossier)
    await verifier_l_annulation_apres_reouverture(onglet, x, y1, glisser, page, mesures)
    await verifier_le_calque_commun(onglet, glisser, erreurs, contexte)


async def main():
    """Lance le navigateur et vérifie la gomme locale aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            for nom, dossier in [
                ("Glacis.html", "")
            ]:  # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
                for largeur, hauteur in [(1366, 768), (1920, 1080)]:
                    await verifier(navigateur, nom, dossier, largeur, hauteur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
