"""Tableaux : actions et réglages en haut ; dock = pointeur, cache, dessin + outils propres (Tableau avec lignages : Surligneur, Règle,
Remplir, Gomme, avec la forme de la souris ; Numération : Faire un paquet, Casser) ; ↶ ↷ et corbeille rouge sur chaque tableau
(plus aucun « Tout effacer », « Vider », « ↺ 0 »…), corbeille sans confirmation, Ctrl+Z / Ctrl+Y ;
Numération : retour au déplacement après Casser et Faire un paquet (réglable), cadre de sélection sur tout le tableau,
terminé même lâché hors du tableau ; menu « Séances » ; Monnaie à l'échelle de la fenêtre."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def controler_dock_de_chaque_tableau(page):
    """Le dock de chaque tableau : seuls annuler, rétablir et la corbeille rouge sont en haut à droite."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate(
        "document.querySelectorAll('.toast').forEach(t=>t.remove()); const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); 0"
    )
    await page.click('.boutonLateral[data-act="tableau"]')
    await page.wait_for_timeout(400)
    DOCK = "[...document.querySelectorAll('#dockDesOutils .dockOutil')].map(b => b.id)"
    for type_tableau, attendus in (
        ("blanc", ["tbEncreEcrire", "tbEncreGomme", "tbRid", "tableauPointeur", "acBulle", "acBanque", "acFleche"]),
        ("ops", ["tableauPointeur", "tbRid", "tbDes"]),
        ("lignes", ["lgSurl", "lgRegle", "lgRemp", "lgGomme"]),
        ("maths", ["acAdditionner", "acPaquet", "acCasser", "acColorier"]),
    ):
        await page.click(f'.ongletSegmente[data-onglet-tableau="{type_tableau}"]')
        await page.wait_for_timeout(500)
        resultat = await page.evaluate(DOCK)
        verifier(resultat == attendus, f"dock de « {type_tableau} » : {resultat}")
        verifier(
            await page.evaluate("!document.querySelector('#dockDesOutils .dkA') && !document.querySelector('#tbSave')"),
            f"« {type_tableau} » : ni action ni Enregistrer dans le dock",
        )
    resultat = await page.evaluate(
        "[!!document.querySelector('#zoneOptionsDuTableau #acCache'), !!document.querySelector('#zoneOptionsDuTableau #acMyst')]"
    )
    verifier(resultat == [True, True], f"Numération : Masquer et Mystère en haut {resultat}")

    # ---------- seuls ↶ ↷ et la corbeille rouge en haut à droite de chaque tableau (au bout de la ligne d'options) ; l'enregistrement est dans la barre de menus ; plus aucun bouton « tout supprimer » ----------
    ANCIENS = "#toTout, #toZero, #acVider, #acPoR, #acEFl, #tbAnn, #tbEff, #lgAnn, #lgCorb, #geoAnnuler, #geoRetablir, #geoVider"
    for type_tableau in ("blanc", "lignes", "maths", "ops", "geometrie", "lecture"):
        await page.click(f'.ongletSegmente[data-onglet-tableau="{type_tableau}"]')
        await page.wait_for_timeout(400)
        resultat = await page.evaluate(
            f"""(() => {{ const d = document.querySelector('#vueDesTableaux > .barreDOptions #tableauPageDroite'), g = d?.querySelector('.historiqueDuTableau'), v = document.querySelector('#tbVider'), z = document.querySelector('#vueDesTableaux').getBoundingClientRect(), a = g?.getBoundingClientRect(),
          m = document.querySelector('#top .rangeeDeBarre #tableauPageMenu')?.getBoundingClientRect(), s = document.querySelector('#top .rangeeDeBarre #sauverLaPageDuTableau')?.getBoundingClientRect(), e = document.querySelector('#top .rangeeDeBarre #boutonChoixDesTableaux')?.getBoundingClientRect();
        return [d ? [...d.querySelectorAll('button')].map(b => b.id) : null, !!document.querySelector('{ANCIENS}'), v ? getComputedStyle(v).color : null, !!(a && z.right - a.right < 60 && a.top - z.top < 60), !document.querySelector('#zoneOptionsDuTableau .historiqueDuTableau'),
          !!(m && s && e && m.right <= s.left + 1 && s.right <= e.left + 1 && s.left - m.right < 30)]; }})()"""
        )
        verifier(
            resultat[0] == ["tbAnnuler", "tbRetablir", "tbVider"]
            and not resultat[1]
            and resultat[2] == "rgb(198, 40, 40)"
            and resultat[3]
            and resultat[4]
            and resultat[5],
            f"« {type_tableau} » : seuls ↶ ↷ et la corbeille rouge en haut à droite du tableau ; enregistrement et écrou à côté de « Séances », dans la barre de menus ; plus de « tout supprimer » {resultat}",
        )


async def controler_ecrire_cacher_montrer(page):
    """Tableau blanc sans mode TBI : écrire à la souris, cacher, montrer ; tout se pose en changeant de tableau."""
    await page.click('.ongletSegmente[data-onglet-tableau="blanc"]')
    await page.wait_for_timeout(400)
    zone = await page.locator("#tableauZone").bounding_box()
    gauche, haut = zone["x"], zone["y"]
    nombre_traits = "(Tableau.prefs().blanc?.encre || []).length"
    # écrire : un trait à la souris
    await page.click("#tbEncreEcrire")
    await page.mouse.move(gauche + 300, haut + 200)
    await page.mouse.down()
    await page.mouse.move(gauche + 600, haut + 240, steps=6)
    await page.mouse.up()
    await page.wait_for_timeout(500)
    verifier(await page.evaluate(nombre_traits) == 1, "Tableau blanc : un trait écrit à la souris, sans mode TBI")
    # cacher : le rideau, puis sa poignée
    await page.click("#tbRid")
    verifier(
        await page.evaluate("!EncreTab.outil && !!document.querySelector('.tableauRideau')"),
        "le cache se pose et repose le stylo",
    )
    poignee = await page.locator(".poigneeDuRideau").bounding_box()
    await page.mouse.move(poignee["x"] + 20, poignee["y"] + poignee["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(poignee["x"] + 20, haut + zone["height"] * 0.75, steps=5)
    await page.mouse.up()
    hauteur = await page.evaluate("Tableau.rideau.y")
    verifier(abs(hauteur - 0.75) < 0.01, f"la poignée découvre le haut du tableau : {hauteur}")
    # montrer : le rond sous la souris
    await page.click("#tableauPointeur")
    await page.mouse.move(gauche + 500, haut + 300)
    rond = await page.locator(".tableauPointeur").bounding_box()
    verifier(
        abs(rond["x"] + rond["width"] / 2 - gauche - 500) < 2 and abs(rond["y"] + rond["height"] / 2 - haut - 300) < 2,
        f"le pointeur suit la souris : {rond}",
    )
    # changer de tableau pose tout
    await page.click("#tbEncreEcrire")
    await page.click('.ongletSegmente[data-onglet-tableau="lignes"]')
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(
            "!EncreTab.outil && !Tableau.rideau && !Tableau.pointeur && !document.querySelector('.tableauRideau, #tableauZone .tableauPointeur, #tbEncreEcrire')"
        ),
        "Lignages : ni stylo, ni cache, ni pointeur venus du Tableau blanc",
    )
    await page.click('.ongletSegmente[data-onglet-tableau="blanc"]')
    await page.wait_for_timeout(400)
    await page.click("#tbVider")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate(nombre_traits) == 0, "la corbeille retire l'encre du Tableau blanc")


async def controler_corbeille_du_tableau_blanc(page):
    """Tableau blanc : la corbeille retire tout sans confirmation ; Ctrl+Z remet."""
    # Tableau blanc : la corbeille retire tout sans confirmation ; Ctrl+Z remet, Ctrl+Y revide
    await page.click('.ongletSegmente[data-onglet-tableau="blanc"]')
    await page.wait_for_timeout(400)
    script_nombre = "(Tableau.prefs().blanc?.elements || []).length"
    await page.click("#acBulle")
    await page.keyboard.type("le chat")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Tableau.prefs().blanc.elements[0]?.texte") == "le chat",
        f"bulle : la frappe aussitôt après le clic arrive dans la bulle ({await page.evaluate('Tableau.prefs().blanc.elements[0]?.texte')})",
    )
    await page.click("#tbVider")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(script_nombre) == 0 and await page.evaluate("!document.querySelector('.fondDeDialogue')"),
        "Tableau blanc : la corbeille vide tout, sans confirmation",
    )
    await page.mouse.click(960, 700)
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate(script_nombre) == 1, "Ctrl+Z remet la bulle")
    await page.keyboard.press("Control+y")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate(script_nombre) == 0, "Ctrl+Y revide")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(200)


async def controler_corbeille_de_la_geometrie(page):
    """Géométrie : la corbeille retire les instruments et les tracés ; annuler les remet."""
    # Géométrie : la corbeille retire les instruments et les tracés ; ↶ les remet (pile de la Géométrie)
    await page.click('.ongletSegmente[data-onglet-tableau="geometrie"]')
    await page.wait_for_timeout(400)
    await page.click("#geoCrayon")
    boite_geometrie = await page.locator(".geometrieSurface").bounding_box()
    await page.mouse.move(boite_geometrie["x"] + 300, boite_geometrie["y"] + 300)
    await page.mouse.down()
    await page.mouse.move(boite_geometrie["x"] + 500, boite_geometrie["y"] + 360, steps=6)
    await page.mouse.up()
    await page.wait_for_timeout(200)
    nombre_figures = await page.evaluate("Geometrie.reglages().figures.length")
    await page.click("#tbVider")
    await page.wait_for_timeout(200)
    verifier(
        nombre_figures > 0
        and await page.evaluate("Geometrie.reglages().figures.length") == 0
        and await page.evaluate("!document.querySelector('.fondDeDialogue')"),
        f"Géométrie : la corbeille retire tout ({nombre_figures} → 0)",
    )
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("Geometrie.reglages().figures.length") == nombre_figures, "Géométrie : ↶ remet tout")
    await page.click("#geoCrayon")
    # Numération : la corbeille remet à zéro ; ↶ remet le nombre
    await page.click('.ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(400)
    nombre_avant = await page.evaluate("Tableau.nombre()")
    await page.click("#tbVider")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Tableau.nombre()") == 0, "Numération : la corbeille remet à zéro")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Tableau.nombre()") == nombre_avant, f"Numération : ↶ remet {nombre_avant}")


async def controler_outils_du_lignage(page):
    """Tableau avec lignages : les quatre outils, leur palette, annuler et la corbeille."""
    # ---------- Tableau avec lignages : les quatre outils, leur palette, ↶ et la corbeille ----------
    await page.click('.ongletSegmente[data-onglet-tableau="lignes"]')
    await page.wait_for_timeout(600)
    verifier(
        await page.evaluate(
            "!!document.querySelector('#zoneOptionsDuTableau #acImg') && !document.querySelector('#acColL') && !document.querySelector('#toTout') && !document.querySelector('#zoneOptionsDuTableau [data-ligne-couleur]')"
        ),
        "lignages : actions en haut, plus de « Tout effacer », couleurs dans le dock",
    )
    verifier(
        await page.evaluate(
            "!!document.querySelector('.historiqueDuTableau #tbAnnuler:disabled') && !!document.querySelector('.historiqueDuTableau #tbRetablir:disabled') && !!document.querySelector('.historiqueDuTableau #tbVider') && !document.querySelector('#lgAnn, #lgCorb')"
        ),
        "↶ ↷ (sans rien à annuler) et corbeille rouge en haut à droite, plus dans le dock",
    )
    verifier(
        await page.evaluate("document.querySelector('#dockDesOutils .paletteOutilLignes') === null"),
        "pas de palette sans outil pris",
    )
    boite_fond = await page.locator("#surfaceDuTableau").bounding_box()

    async def trait(x_depart, y_depart, x1, y1):
        """Trace un trait dans le fond du tableau, d'un point à un autre (positions en proportion du fond)."""
        await page.mouse.move(
            boite_fond["x"] + boite_fond["width"] * x_depart, boite_fond["y"] + boite_fond["height"] * y_depart
        )
        await page.mouse.down()
        await page.mouse.move(
            boite_fond["x"] + boite_fond["width"] * x1, boite_fond["y"] + boite_fond["height"] * y1, steps=10
        )
        await page.mouse.up()
        await page.wait_for_timeout(300)

    CUR = "getComputedStyle(document.querySelector('#surfaceDuTableau .calqueDesMarques')).cursor"
    PAL = "(() => { const p = document.querySelector('#dockDesOutils .paletteOutilLignes'), t = document.querySelector('#dockDesOutils .dockOutil.on'); if (!p || !t) return null; const a = p.getBoundingClientRect(), b = t.getBoundingClientRect(); return [p.querySelectorAll('[data-ligne-couleur]').length, a.bottom <= b.top, Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) < 3]; })()"
    await page.click("#lgSurl")
    await page.wait_for_timeout(300)
    verifier("url(" in await page.evaluate(CUR), "surligneur : la souris prend la forme de l'outil")
    verifier(
        await page.evaluate(PAL) == [5, True, True], f"palette au-dessus du surligneur : {await page.evaluate(PAL)}"
    )
    await page.click('#dockDesOutils .paletteOutilLignes [data-ligne-couleur="rgba(255,140,190,.5)"]')
    await page.wait_for_timeout(100)
    await trait(0.3, 0.3, 0.6, 0.31)
    await page.click("#lgRegle")
    await page.wait_for_timeout(300)
    verifier(
        "url(" in await page.evaluate(CUR) and await page.evaluate(PAL) == [5, True, True],
        "règle : forme du feutre et palette",
    )
    await page.click('#dockDesOutils .paletteOutilLignes [data-ligne-couleur="#d23b3b"]')
    await page.wait_for_timeout(100)
    await trait(0.3, 0.5, 0.7, 0.51)
    script_marques = "(Tableau.prefs().lignes.marques || []).map(m => m.outil + ':' + m.couleur + ':' + (m.outil === 'regle' ? (m.points[0][1] === m.points[1][1]) : ''))"
    resultat = await page.evaluate(script_marques)
    return trait, resultat, boite_fond, CUR


async def controler_outil_remplir(page, resultat, boite_fond, CUR):
    """Remplir : seul l'interligne cliqué ; dans la marge, seulement la marge."""
    verifier(
        resultat == ["surl:rgba(255,140,190,.5):", "regle:#d23b3b:true"],
        f"surlignage rose, trait rouge calé à l'horizontale : {resultat}",
    )
    # Remplir : seul l'interligne cliqué ; dans la marge, seulement la marge ; carreau entier au choix
    await page.click("#lgRemp")
    await page.wait_for_timeout(300)
    verifier(
        "url(" in await page.evaluate(CUR)
        and await page.evaluate("document.querySelectorAll('#dockDesOutils .paletteOutilLignes [data-par]').length")
        == 2,
        "remplir : forme du pinceau, palette avec interligne / carreau",
    )
    await page.click('#dockDesOutils .paletteOutilLignes [data-ligne-couleur="rgba(110,170,240,.4)"]')
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.7)
    await page.wait_for_timeout(200)
    await page.click('#dockDesOutils .paletteOutilLignes [data-ligne-couleur="rgba(120,200,110,.4)"]')
    await page.mouse.click(boite_fond["x"] + 15, boite_fond["y"] + boite_fond["height"] * 0.7)
    await page.wait_for_timeout(200)
    script_remplis = "Tableau.prefs().lignes.remplis || {}"
    resultat = await page.evaluate(script_remplis)
    cles = sorted(resultat)
    verifier(
        len(cles) == 2
        and cles[0][0] == "m"
        and cles[1][0] == "p"
        and cles[0][1:] == cles[1][1:]
        and resultat[cles[0]] == "rgba(120,200,110,.4)"
        and resultat[cles[1]] == "rgba(110,170,240,.4)",
        f"un interligne de la page en bleu, le même dans la marge en vert : {resultat}",
    )
    bandes = await page.evaluate(
        "[...document.querySelectorAll('#surfaceDuTableau .tableauBandes .ligneRemplie')].map(i => { const a = i.getBoundingClientRect(); return Math.round(a.height); })"
    )
    interligne = await page.evaluate("Tableau.geoLignes(Tableau.prefs(), $('#surfaceDuTableau')).I")
    verifier(
        len(bandes) == 2 and all(abs(h - interligne) < 2 for h in bandes),
        f"bandes de la hauteur d'un interligne ({interligne:.1f} px) : {bandes}",
    )
    await page.click('#dockDesOutils .paletteOutilLignes [data-par="carreau"]')
    await page.wait_for_timeout(100)
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.45)
    await page.wait_for_timeout(200)
    verifier(
        len(await page.evaluate(script_remplis)) == 6,
        f"carreau : 4 interlignes d'un coup {await page.evaluate(script_remplis)}",
    )
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.45)
    await page.wait_for_timeout(200)
    verifier(
        len(await page.evaluate(script_remplis)) == 2, "2e clic au même endroit, même couleur : le carreau se vide"
    )
    await page.click('#dockDesOutils .paletteOutilLignes [data-par="interligne"]')
    return script_remplis


async def controler_annuler_un_outil(trait, page, boite_fond, CUR, script_remplis):
    """Annuler défait la dernière action d'un outil, un clic étant un pas."""
    # ↶ annule la dernière action d'un outil (un clic = un pas ; choisir une couleur ou « carreau » n'en est pas un), ↷ la refait
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(300)
    verifier(len(await page.evaluate(script_remplis)) == 6, "↶ : le carreau revient")
    await page.click("#tbRetablir")
    await page.wait_for_timeout(300)
    verifier(len(await page.evaluate(script_remplis)) == 2, "↷ : le carreau repart")
    await page.click("#tbAnnuler")
    await page.click("#tbAnnuler")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(300)
    verifier(
        len(await page.evaluate(script_remplis)) == 1
        and await page.evaluate("Tableau.prefs().lignes.remplirPar") == "interligne",
        "↶ ↶ ↶ : retour à un seul remplissage, le réglage « interligne » reste",
    )
    await page.mouse.click(boite_fond["x"] + 15, boite_fond["y"] + boite_fond["height"] * 0.7)
    await page.wait_for_timeout(200)  # remet le vert dans la marge
    # la gomme efface les marques et un interligne rempli
    await page.click("#lgGomme")
    await page.wait_for_timeout(300)
    verifier(
        "url(" in await page.evaluate(CUR)
        and await page.evaluate("document.querySelector('#dockDesOutils .paletteOutilLignes') === null"),
        "gomme : forme de la gomme, pas de couleurs",
    )
    await trait(0.45, 0.2, 0.45, 0.8)
    resultat = await page.evaluate(
        "[(Tableau.prefs().lignes.marques || []).length, Object.keys(Tableau.prefs().lignes.remplis || {})]"
    )
    verifier(
        resultat[0] == 2
        and len(resultat[1]) == 2
        and await page.evaluate(
            "Tableau.prefs().lignes.marques.every(m=>m.effacements?.length>0) && Object.keys(Tableau.prefs().lignes.effacements||{}).some(k=>k.startsWith('r:p'))"
        ),
        f"gomme locale : marques et remplissages conservés avec découpes sous la souris : {resultat}",
    )


async def controler_corbeille_du_lignage(trait, page):
    """La corbeille rouge retire tout d'un clic, sans fenêtre de confirmation, et annuler remet tout."""
    # la corbeille rouge retire tout d'un clic, modèle écrit compris, sans fenêtre de confirmation ; ↶ remet tout, ↷ revide
    await page.click("#lgGomme")
    await page.wait_for_timeout(200)
    await page.evaluate(
        "Tableau.regler(x => x.lignes.modele = {lignes:{0:'le chat'}}); Tableau.rendreModele(Tableau.prefs(), $('#surfaceDuTableau'))"
    )
    await page.click("#lgSurl")
    await trait(0.3, 0.3, 0.6, 0.3)
    await page.click("#lgSurl")
    await page.wait_for_timeout(200)
    script_etat = "[(Tableau.prefs().lignes.marques || []).length, Object.keys(Tableau.prefs().lignes.remplis || {}).length, Object.values(Tableau.prefs().lignes.modele?.lignes || {}).filter(Boolean).length]"
    await page.click("#tbVider")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(script_etat)
    verifier(
        resultat == [0, 0, 0]
        and await page.evaluate("!document.querySelector('.fondDeDialogue') && !document.querySelector('.toast')"),
        f"corbeille : tout retiré, modèle compris, sans confirmation ni bandeau {resultat}",
    )
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(script_etat)
    verifier(
        resultat == [3, 2, 1] and await page.evaluate("Tableau.prefs().lignes.modele.lignes[0]") == "le chat",
        f"↶ après la corbeille : tout revient, découpes et modèle compris {resultat}",
    )
    await page.click("#tbRetablir")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(script_etat) == [0, 0, 0], "↷ : la corbeille repasse")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(300)
    # plus d'onglet Échecs (11 novembre 2026 : appli du Store)
    verifier(
        await page.evaluate(
            "!document.querySelector('.ongletSegmente[data-onglet-tableau=\"echecs\"]') && document.querySelectorAll('#top .ongletSegmente[data-onglet-tableau]').length === 6"
        ),
        "six onglets de tableaux dans la barre de menus, sans les Échecs",
    )


async def controler_casser_en_numeration(page):
    """Numération : Casser revient au déplacement, sélection par cadre."""
    # ---------- Numération : Casser revient au déplacement (réglable), sélection par cadre ----------
    await page.click('.ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(500)
    await page.evaluate("document.querySelector('#vueDesTableaux .boutonsSegmentes [data-niv=d]').click()")
    await page.wait_for_timeout(400)
    await page.evaluate(
        "Tableau.regler(x => { x.maths.cacheNombre = false; x.maths.retourOutils = {}; }); Tableau.majCache(); Tableau.poserNombre(32)"
    )
    await page.wait_for_timeout(500)
    script_nombre = "[document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').length, document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').length]"
    await page.click("#acCasser")
    await page.wait_for_timeout(200)
    await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=d]").first.click()
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(script_nombre) == [2, 12]
        and await page.evaluate("Manip.mode === null && !document.querySelector('#acCasser.on')"),
        f"Casser puis retour au déplacement : {await page.evaluate(script_nombre)}",
    )
    # réglage : l'outil reste pris
    await page.click("#boutonReglagesNumeration")
    await page.wait_for_timeout(400)
    await page.uncheck('#panneau-numR [data-retour-outils="casser"]')
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("Tableau.prefs().maths.retourOutils.casser === false"), "réglage enregistré")
    await page.evaluate("Panneaux.fermer('numR')")
    await page.wait_for_timeout(300)
    await page.click("#acCasser")
    await page.wait_for_timeout(200)
    await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=d]").first.click()
    await page.wait_for_timeout(400)
    await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=d]").first.click()
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(script_nombre) == [0, 32] and await page.evaluate("Manip.mode === 'casser'"),
        f"réglage décoché : l'outil reste pris {await page.evaluate(script_nombre)}",
    )
    await page.click("#acCasser")
    await page.wait_for_timeout(200)


async def controler_selection_de_zone(page):
    """Sélection de zone sans outil, commencée hors de la zone des éléments."""
    # sélection de zone, sans outil : commencée hors de la zone des éléments, lâchée hors du tableau (en bas de la fenêtre)
    await page.evaluate(
        "Manip.ecrire(m => { let k = 0; m.items.forEach(i => { i.x = k < 4 ? .05 + k * .05 : .6 + (k % 7) * .04; i.y = k < 4 ? .55 : .1 + Math.floor(k / 7) * .1; k++; }); }); Tableau.majNombre()"
    )
    await page.wait_for_timeout(300)
    boite_zone = (await page.locator("#surfaceDuTableau .tableauNumerationZone").bounding_box(),)
    boite_zone = boite_zone[0]
    boite_zone_tableau = await page.locator("#tableauZone").bounding_box()
    verifier(
        boite_zone_tableau["x"] + 4 < boite_zone["x"],
        "la zone des éléments ne couvre pas tout le tableau (essai du cadre commencé à côté)",
    )
    await page.mouse.move(boite_zone_tableau["x"] + 4, boite_zone["y"] + boite_zone["height"] * 0.4)
    await page.mouse.down()
    await page.mouse.move(boite_zone["x"] + boite_zone["width"] * 0.3, 1075, steps=10)
    await page.mouse.up()
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#surfaceDuTableau .pieceManipulable.elementChoisi').length, document.querySelectorAll('.manipulationCadre').length]"
    )
    verifier(resultat == [4, 0], f"cadre lâché hors du tableau : sélection faite, cadre disparu {resultat}")
    # un nouveau cadre remplace la sélection
    await page.mouse.move(boite_zone["x"] + boite_zone["width"] * 0.55, boite_zone["y"] + 2)
    await page.mouse.down()
    await page.mouse.move(
        boite_zone["x"] + boite_zone["width"] * 0.99, boite_zone["y"] + boite_zone["height"] * 0.3, steps=8
    )
    await page.mouse.up()
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#surfaceDuTableau .pieceManipulable.elementChoisi').length, document.querySelectorAll('.manipulationCadre').length]"
    )
    verifier(
        resultat[0] > 0 and resultat[0] != 4 and resultat[1] == 0, f"nouveau cadre : nouvelle sélection {resultat}"
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    verifier(await page.evaluate("Manip.choisis.size") == 0, "Échap vide la sélection")


async def controler_menu_seances(navigateur, page, errs):
    """Le menu Séances de la Numération."""
    # ---------- menu Séances ----------
    await page.click("#sauverLaPageDuTableau")
    await page.wait_for_timeout(300)
    await page.fill("#nomSeanceEnregistree", "Nombre 32")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    await page.click("#tableauPageMenu")
    await page.wait_for_timeout(300)
    verifier(
        "Séances" in await page.evaluate("$('#tableauPageMenu').textContent")
        and await page.evaluate("[...document.querySelectorAll('#tbPgPop .seanceElement b')].map(x => x.textContent)")
        == ["Nombre 32"],
        "séance dans le menu « Séances » de la Numération",
    )
    await page.evaluate("Dialogue.confirmer = async () => true; 0")
    await page.click("#tbPgPop [data-supprimer-page]")
    await page.wait_for_timeout(500)
    verifier(await page.evaluate("PagesTab.liste().length") == 0, "séance supprimée depuis le menu")

    # ---------- Monnaie : à l'échelle de la fenêtre ----------
    await page.evaluate("Monnaie.ouvrir()")
    await page.wait_for_timeout(600)
    for valeur in [10000, 5000, 200, 100, 50]:
        await page.evaluate(f"Monnaie.ajouter({valeur})")
    await page.wait_for_timeout(300)
    script_largeur = "$('#tapisDeMonnaie .monnaieImage.billet').getBoundingClientRect().width"
    grand = await page.evaluate(script_largeur)
    await page.evaluate(
        "(() => { const p = document.getElementById('panneau-monnaie'); p.style.width = '640px'; p.style.height = '420px'; })()"
    )
    await page.wait_for_timeout(600)
    petit = await page.evaluate(script_largeur)
    dedans = await page.evaluate(
        "[...document.querySelectorAll('#tapisDeMonnaie .monnaiePiece')].every(e => { const a = e.getBoundingClientRect(), z = $('#tapisDeMonnaie').getBoundingClientRect(); return a.left >= z.left - 1 && a.top >= z.top - 1 && a.right <= z.right + 1 && a.bottom <= z.bottom + 1; })"
    )
    verifier(
        petit < grand * 0.7 and dedans,
        f"billets plus petits dans une petite fenêtre ({grand:.0f} → {petit:.0f} px), tout dans le tapis : {dedans}",
    )
    await page.evaluate(
        "(() => { const p = document.getElementById('panneau-monnaie'); p.style.width = '1500px'; p.style.height = '700px'; })()"
    )
    await page.wait_for_timeout(600)
    verifier(
        abs(await page.evaluate(script_largeur) - grand) < 2,
        "les billets reprennent leur taille dans une grande fenêtre",
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie le dock des tableaux : actions en haut, outils propres, corbeille."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await controler_dock_de_chaque_tableau(page)
        await controler_ecrire_cacher_montrer(page)
        await controler_corbeille_du_tableau_blanc(page)
        await controler_corbeille_de_la_geometrie(page)
        trait, resultat, boite_fond, CUR = await controler_outils_du_lignage(page)
        script_remplis = await controler_outil_remplir(page, resultat, boite_fond, CUR)
        await controler_annuler_un_outil(trait, page, boite_fond, CUR, script_remplis)
        await controler_corbeille_du_lignage(trait, page)
        await controler_casser_en_numeration(page)
        await controler_selection_de_zone(page)
        await controler_menu_seances(navigateur, page, errs)


asyncio.run(main())
