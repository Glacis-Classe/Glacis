"""Mode TBI/ENI (17 novembre 2026) : réglage du poste ; « Écrire » et « Effacer » dans le dock des Tableaux (encre gardée avec
chaque tableau : ↶ ↷, corbeille, séances, dossier rechargé ; Géométrie par sa propre pile) ; contacts suivis à part (deux
doigts), stylet sensible à l'appui ; outils absents hors du mode, encre toujours visible ; surcouche des autres écrans
(capsule avec la lampe torche, Toucher, encre par écran gardée le temps de la session, Échap, Ctrl+Z ; sur les Tableaux,
la torche passe dans le dock). Deux éditions."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, verifier
from pdf_fixtures import pdf_pages

NOMBRE_TRAITS = "(t => (Tableau.prefs()[t]?.encre || []).length)"
CHEMIN = {
    "blanc": "blanc",
    "lignes": "lignesEl",
    "maths": "maths",
    "ops": "ops",
    "lecture": "lecture",
    "geometrie": "geometrie",
}


async def trait(page, pts):
    """Trace un trait à la souris en passant par les points donnés."""
    await page.mouse.move(*pts[0])
    await page.mouse.down()
    for point in pts[1:]:
        await page.mouse.move(*point, steps=5)
    await page.mouse.up()
    await page.wait_for_timeout(120)


async def outil(page, nom_outil):
    """Prend un outil d'encre dans le dock des tableaux."""
    await page.evaluate("Tableau.afficherDock(true)")
    await page.wait_for_timeout(250)
    await page.click(f"#tbEncre{nom_outil}")
    await page.wait_for_timeout(250)


async def encre(page, nom_tableau):
    return await page.evaluate(f"{NOMBRE_TRAITS}('{CHEMIN[nom_tableau]}')")


async def controler_hors_du_mode_tbi(page):
    """Hors du mode TBI : ni outils d'encre, ni capsule."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")

    # 1. hors du mode : ni outils d'encre, ni capsule ; le projecteur est dans la barre, « Dessiner » dans le dock
    await page.evaluate("Tableau.ouvrir('ops')")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[!!document.querySelector('#tbEncreEcrire'), !!document.querySelector('#tbDes'), getComputedStyle(document.querySelector('#capsuleDeSurcouche')).display, getComputedStyle(document.querySelector('#chipProjecteur')).display !== 'none', !!document.querySelector('#tableauProjecteur')]"
    )
    verifier(resultat == [False, True, "none", True, False], f"sans le mode TBI : {resultat}")

    # 2. Réglages › Affichage : la case du poste
    await page.evaluate("ouvrirReglages()")
    await page.wait_for_timeout(500)
    await page.check("#reglagesModeTableauInteractif")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[document.body.classList.contains('pageModeTableauInteractif'), localStorage.getItem(PREFIXE_DES_CLES + '-tbi'), getComputedStyle(document.querySelector('#capsuleDeSurcouche')).display, getComputedStyle(document.querySelector('#chipProjecteur')).display, !!document.querySelector('#tableauProjecteur')]"
    )
    verifier(
        resultat == [True, "1", "none", "none", True],
        f"mode TBI activé (sur les Tableaux : pas de capsule, le projecteur passe de la barre au dock) : {resultat}",
    )
    await page.evaluate("Panneaux.fermer('reglages')")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[!!document.querySelector('#tbEncreEcrire'), !!document.querySelector('#tbEncreGomme'), !!document.querySelector('#tbDes')]"
    )
    verifier(resultat == [True, True, False], f"dock en mode TBI (Écrire, Effacer, plus de Dessiner) : {resultat}")


async def controler_ecrire_sur_le_tableau_blanc(page):
    """Tableau blanc : écrire, annuler, rétablir, effacer, corbeille."""
    # 3. Tableau blanc : écrire, ↶ ↷, effacer (le trait est coupé), corbeille puis ↶
    await page.evaluate("Tableau.ouvrir('blanc')")
    await page.wait_for_timeout(500)
    await outil(page, "Ecrire")
    verifier(
        await page.evaluate(
            "document.querySelector('#tableauZone .enVivant').classList.contains('prend') && !!document.querySelector('#dockDesOutils .encrePalette [data-emine]')"
        ),
        "Écrire pris, palette au-dessus",
    )
    await trait(page, [(500, 400), (650, 450), (800, 420)])
    await page.wait_for_timeout(500)
    await trait(page, [(500, 600), (900, 600)])
    await page.wait_for_timeout(500)
    verifier(await encre(page, "blanc") == 2, f"deux traits gardés : {await encre(page, 'blanc')}")
    couleur = await page.evaluate("Tableau.prefs().blanc.encre[0]")
    verifier(
        couleur["outil"] == "s"
        and couleur["valeursParPoint"] == 2
        and couleur["couleur"] == "#1d2733"
        and len(couleur["points"].split(",")) >= 6,
        f"format d'un trait : {couleur}",
    )
    verifier(
        await page.evaluate("document.querySelector('#dockDesOutils').classList.contains('ouvert')"),
        "le dock reste sorti pendant qu'on écrit",
    )
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(400)
    verifier(await encre(page, "blanc") == 1, "↶ retire le dernier trait")
    await page.click("#tbRetablir")
    await page.wait_for_timeout(400)
    verifier(await encre(page, "blanc") == 2, "↷ le remet")
    await outil(page, "Gomme")
    await trait(page, [(700, 560), (700, 640)])
    await page.wait_for_timeout(500)
    verifier(await encre(page, "blanc") == 3, f"la gomme coupe le trait en deux : {await encre(page, 'blanc')}")
    await page.click("#tbVider")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "blanc") == 0, "la corbeille retire l'encre")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "blanc") == 3, "↶ remet l'encre retirée par la corbeille")
    pixels = "(() => { const c = document.querySelector('#tableauZone .enToile:not(.enVivant)'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })()"
    return pixels


async def controler_palette_de_l_encre(page, pixels):
    """Palette : surligneur, couleur, épaisseur."""
    verifier(await page.evaluate(pixels) > 200, "l'encre est dessinée")

    # 4. palette : surligneur, couleur, épaisseur
    await outil(page, "Ecrire")
    await page.click("#dockDesOutils .encrePalette [data-emine=surligneur]")
    await page.wait_for_timeout(200)
    await page.click('#dockDesOutils .encrePalette [data-couleur-encre="#7ee07e"]')
    await page.click('#dockDesOutils .encrePalette [data-epaisseur-encre="2"]')
    await page.wait_for_timeout(200)
    await trait(page, [(400, 300), (900, 300)])
    await page.wait_for_timeout(500)
    couleur = await page.evaluate("Tableau.prefs().blanc.encre.at(-1)")
    verifier(
        couleur["outil"] == "h" and couleur["couleur"] == "#7ee07e" and couleur["epaisseur"] > 30,
        f"trait de surligneur : {couleur}",
    )
    await page.click("#dockDesOutils .encrePalette [data-emine=stylo]")
    await page.wait_for_timeout(200)

    # 5. deux doigts en même temps : deux traits ; un stylet : sa pression est gardée
    cdp = await page.context.new_cdp_session(page)
    nombre_traits = await encre(page, "blanc")
    await cdp.send(
        "Input.dispatchTouchEvent",
        {"type": "touchStart", "touchPoints": [{"x": 300, "y": 700, "id": 1}, {"x": 1300, "y": 700, "id": 2}]},
    )
    for k in range(1, 8):
        await cdp.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touchMove",
                "touchPoints": [
                    {"x": 300 + 20 * k, "y": 700 + 10 * k, "id": 1},
                    {"x": 1300 - 20 * k, "y": 700 + 10 * k, "id": 2},
                ],
            },
        )
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    await page.wait_for_timeout(500)
    verifier(
        await encre(page, "blanc") == nombre_traits + 2,
        f"deux doigts, deux traits : {await encre(page, 'blanc') - nombre_traits}",
    )
    for i, (x, pression) in enumerate([(600, 0.2), (680, 0.5), (760, 0.9), (840, 0.9)]):
        await cdp.send(
            "Input.dispatchMouseEvent",
            {
                "type": "mousePressed" if i == 0 else "mouseMoved",
                "x": x,
                "y": 820,
                "button": "left",
                "buttons": 1,
                "clickCount": 1,
                "pointerType": "pen",
                "force": pression,
            },
        )
    return cdp


async def controler_encre_des_autres_tableaux(page, cdp):
    """Les autres tableaux gardent chacun leur encre, au bon endroit."""
    await cdp.send(
        "Input.dispatchMouseEvent",
        {"type": "mouseReleased", "x": 840, "y": 820, "button": "left", "clickCount": 1, "pointerType": "pen"},
    )
    await page.wait_for_timeout(500)
    couleur = await page.evaluate("Tableau.prefs().blanc.encre.at(-1)")
    verifier(
        couleur["valeursParPoint"] == 3 and len(set(couleur["points"].split(",")[2::3])) > 1,
        f"stylet : appui gardé par point : {couleur}",
    )

    # 6. les autres tableaux gardent chacun leur encre, au bon endroit ; la Géométrie par sa pile
    for type_tableau in ["lignes", "maths", "ops", "lecture", "geometrie"]:
        await page.evaluate(f"Tableau.ouvrir('{type_tableau}')")
        await page.wait_for_timeout(600)
        if not await page.evaluate("EncreTab.outil === 'ecrire'"):
            await outil(page, "Ecrire")
        await trait(page, [(700, 500), (800, 560), (900, 520)])
        await page.wait_for_timeout(500)
        verifier(
            await encre(page, type_tableau) == 1,
            f"{type_tableau} : encre gardée dans le tableau ({await encre(page, type_tableau)})",
        )
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "geometrie") == 0, "Géométrie : ↶ retire le trait")
    await page.click("#tbRetablir")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "geometrie") == 1, "Géométrie : ↷ le remet")
    await page.click("#tbVider")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "geometrie") == 0, "Géométrie : corbeille")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "geometrie") == 1, "Géométrie : ↶ après la corbeille")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(
            "EncreTab.outil === null && !document.querySelector('#tableauZone .enVivant').classList.contains('prend')"
        ),
        "Échap repose l'outil",
    )


async def controler_seance_enregistree_avec_encre(page):
    """Séance enregistrée avec son encre ; une ancienne séance sans encre l'efface."""
    # 7. séance enregistrée avec son encre ; une ancienne séance sans encre l'efface
    await page.evaluate("Tableau.ouvrir('blanc')")
    await page.wait_for_timeout(500)
    nombre_traits = await encre(page, "blanc")
    await page.evaluate("Tableau.enregistrer(), 0")
    await page.wait_for_timeout(300)
    await page.fill("#nomSeanceEnregistree", "Encre")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(600)
    await page.evaluate("Tableau.regler(t => { t.blanc.encre = []; }); Tableau.rendre()")
    await page.wait_for_timeout(300)
    await page.click("#tableauPageMenu")
    await page.wait_for_timeout(300)
    await page.click("#tbPgPop [data-ouvrir-page]")
    await page.wait_for_timeout(800)
    verifier(
        await encre(page, "blanc") == nombre_traits,
        f"la séance rouvre l'encre : {await encre(page, 'blanc')} / {nombre_traits}",
    )
    verifier(
        await page.evaluate("Tableau.refusFichier(PagesTab.donnees())") == "",
        "une séance avec encre passe le contrôle des fichiers",
    )
    # (ouverte comme d'un clic : le geste qui l'ouvre en fait un pas de ↶)
    await page.evaluate(
        "HistoTab.geste = performance.now(); Tableau.restaurer({type:'blanc', prefs:{blanc:{elements:[]}}})"
    )
    await page.wait_for_timeout(600)
    verifier(await encre(page, "blanc") == 0, "une séance sans encre l'efface")
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(500)
    verifier(await encre(page, "blanc") == nombre_traits, "↶ après l'ouverture d'une séance")
    return nombre_traits


async def controler_encre_apres_rechargement(page, pixels, nombre_traits):
    """Dossier relu après rechargement : l'encre est toujours là, aussi hors du mode TBI."""
    # 8. dossier relu après rechargement : l'encre est toujours là ; hors du mode TBI, elle reste visible, sans outils
    await page.wait_for_timeout(1500)
    await page.evaluate("localStorage.setItem(PREFIXE_DES_CLES + '-tbi', '0')")
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await page.wait_for_timeout(800)
    await page.evaluate("Tableau.ouvrir('blanc')")
    await page.wait_for_timeout(700)
    verifier(
        await encre(page, "blanc") == nombre_traits, f"encre relue depuis le dossier : {await encre(page, 'blanc')}"
    )
    verifier(
        await page.evaluate("!!document.querySelector('#tbEncreEcrire')") and await page.evaluate(pixels) > 200,
        "hors du mode TBI : encre visible, le Tableau blanc garde ses outils d'encre",
    )

    # 9. surcouche : capsule, écrire, Toucher, encre par écran, Échap, Ctrl+Z, place de la barre
    await page.evaluate("ModeTBI.regler(true)")
    await page.wait_for_timeout(200)
    await page.evaluate("afficherVue('journee')")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("getComputedStyle(document.querySelector('#capsuleDeSurcouche')).display") == "flex",
        "capsule sur l'Accueil",
    )
    await page.click("#capsuleEcrire")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(
            "Surcouche.ouverte && !!document.querySelector('#coucheDeSurcouche .enVivant.prend') && getComputedStyle(document.querySelector('#capsuleDeSurcouche')).display === 'none'"
        ),
        "surcouche ouverte, Écrire pris",
    )
    await trait(page, [(600, 500), (800, 540), (1000, 500)])
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Surcouche.traits().length") == 1 and await page.evaluate("Surcouche.cle") == "journee",
        "encre de l'Accueil",
    )
    await page.click("#barreDeSurcouche [data-surcouche-outil=toucher]")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(
            "!document.querySelector('#coucheDeSurcouche .enVivant').classList.contains('prend') && document.elementFromPoint(960, 600)?.closest('#coucheDeSurcouche') === null"
        ),
        "Toucher : le doigt atteint l'écran dessous",
    )


async def controler_surcouche_d_ecriture(page):
    """La surcouche d'écriture : outils, Ctrl+Z, place de la barre."""
    await page.click("#barreDeSurcouche [data-surcouche-outil=ecrire]")
    await page.wait_for_timeout(150)
    await trait(page, [(600, 700), (900, 700)])
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(150)
    verifier(await page.evaluate("Surcouche.traits().length") == 1, "Ctrl+Z dans la surcouche")
    place = await page.evaluate("document.querySelector('#barreDeSurcouche').dataset.place")
    await page.click("#barreDeSurcouche [data-surcouche-outil=place]")
    await page.wait_for_timeout(150)
    verifier(
        place == "gauche"
        and await page.evaluate("document.querySelector('#barreDeSurcouche').dataset.place") == "centre",
        f"place de la barre : {place}",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("!Surcouche.ouverte && !document.querySelector('#coucheDeSurcouche')"),
        "Échap ferme la surcouche",
    )
    await page.evaluate("afficherVue('rit')")
    await page.wait_for_timeout(600)
    await page.click("#capsuleEcrire")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Surcouche.ouverte && Surcouche.cle.startsWith('rit|') && Surcouche.traits().length === 0"),
        "les Rituels ont leur propre encre",
    )
    await page.click("#barreDeSurcouche [data-surcouche-outil=fermer]")
    await page.wait_for_timeout(200)
    await page.evaluate("afficherVue('journee')")
    await page.wait_for_timeout(500)
    await page.click("#capsuleEcrire")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Surcouche.traits().length") == 1, "l'encre de l'Accueil est retrouvée")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)


async def controler_projecteur_dans_la_presentation(page):
    """La lampe torche éclaire la page présentée ; un clic fixe le faisceau sans tourner la page ; Échap n'éteint qu'elle."""
    await page.click("#capsuleEclairer")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[Projecteur.allume, !!document.querySelector('#prsMode #projecteurVoileCalque:not([hidden])'), document.querySelector('#capsuleEclairer').getAttribute('aria-pressed')]"
    )
    verifier(resultat == [True, True, "true"], f"le projecteur éclaire la présentation : {resultat}")
    await page.mouse.click(900, 400)
    await page.wait_for_timeout(200)
    resultat = await page.evaluate("[Projecteur.fixe, Presentation.n]")
    verifier(resultat == [True, 1], f"un clic fixe le faisceau, la page ne tourne pas : {resultat}")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("!Projecteur.allume && Presentation.actif"), "Échap éteint d'abord le projecteur")


async def controler_presentation_d_un_pdf(page):
    """Présentation d'un PDF : la capsule et la feuille passent dans la présentation, une encre par page."""
    # une encre par page ; ni écrire ni éclairer ne tourne la page
    await page.evaluate(
        """async b64 => {
      await FenDoc.ouvrir({type:'doc', nom:'diaporama.pdf', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})});
      window._f = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'diaporama.pdf'); }""",
        base64.b64encode(pdf_pages(3)).decode(),
    )
    await page.wait_for_function(
        "_f.pdf && _f.pdf.numPages === 3 && document.querySelector('[data-commande-document=\"pres\"]')", timeout=10000
    )
    await page.click('[data-commande-document="pres"]')
    await page.wait_for_function("Presentation.actif && Presentation._dessine === 1", timeout=8000)
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("!!document.querySelector('#prsMode #capsuleDeSurcouche')"),
        "capsule dans la présentation",
    )
    await controler_projecteur_dans_la_presentation(page)
    await page.click("#capsuleEcrire")
    await page.wait_for_timeout(300)
    await trait(page, [(500, 300), (700, 340)])
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[Presentation.n, Surcouche.cle, Surcouche.traits().length, !!document.querySelector('#prsMode #coucheDeSurcouche')]"
    )
    verifier(
        resultat[0] == 1
        and resultat[1].startswith("prs|")
        and resultat[1].endswith("|1")
        and resultat[2] == 1
        and resultat[3],
        f"écrire sur la page 1 : {resultat}",
    )
    await page.click("#barreDeSurcouche [data-surcouche-outil=toucher]")
    await page.wait_for_timeout(150)
    await page.keyboard.press("ArrowRight")
    await page.wait_for_function("Presentation._dessine === 2", timeout=5000)
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Surcouche.cle.endsWith('|2') && Surcouche.traits().length === 0"),
        "page 2 : sa propre encre",
    )
    await page.keyboard.press("ArrowLeft")
    await page.wait_for_function("Presentation._dessine === 1", timeout=5000)
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("Surcouche.traits().length") == 1, "retour à la page 1 : son encre")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("!Surcouche.ouverte && Presentation.actif"), "Échap ferme d'abord la surcouche")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)
    await page.mouse.click(5, 5)
    await page.wait_for_timeout(200)


async def controler_fin_de_la_presentation(contexte, page, errs):
    """Fin de la présentation : la capsule revient ; aller aux Tableaux ferme la surcouche ; la torche est dans le dock."""
    verifier(
        await page.evaluate(
            "!Presentation.actif && document.querySelector('#capsuleDeSurcouche')?.parentNode === document.body"
        ),
        "fin de la présentation : la capsule revient",
    )
    # plein écran de travail (touche F) : toute la page est affichée, la capsule y reste visible
    await page.evaluate("document.documentElement.requestFullscreen()")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[!!document.fullscreenElement, getComputedStyle(document.querySelector('#capsuleDeSurcouche')).display]"
    )
    verifier(resultat == [True, "flex"], f"plein écran : la capsule reste là : {resultat}")
    await page.evaluate("document.exitFullscreen()")
    await page.wait_for_timeout(300)
    await page.evaluate(
        "document.querySelectorAll('.panel[id^=panneau-doc-]').forEach(p => Panneaux.fermer(cleDuPanneau(p)))"
    )
    await page.evaluate("afficherVue('tab')")
    await page.wait_for_timeout(600)
    verifier(not await page.evaluate("Surcouche.ouverte"), "aller aux Tableaux ferme la surcouche")
    verifier(
        await page.evaluate("getComputedStyle(document.querySelector('#capsuleDeSurcouche')).display") == "none",
        "pas de capsule sur les Tableaux",
    )
    await page.evaluate("Tableau.afficherDock(true)")
    await page.click("#tableauProjecteur")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[Projecteur.allume, document.querySelector('#tableauProjecteur').classList.contains('on'), !!document.querySelector('body > #projecteurVoileCalque')]"
    )
    verifier(
        resultat == [True, True, True], f"sur les Tableaux, la lampe torche du dock allume le projecteur : {resultat}"
    )
    await page.evaluate("Tableau.outils()")
    verifier(
        await page.evaluate("document.querySelector('#tableauProjecteur').classList.contains('on')"),
        "le dock redessiné garde l'état du projecteur",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    await page.evaluate("ModeTBI.regler(false); Tableau.ouvrir('ops')")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("!EncreTab.outil && !document.querySelector('#tbEncreEcrire')"),
        "mode TBI coupé : outils repris",
    )
    print("erreurs:", errs or "aucune")
    await contexte.close()


async def classe(navigateur):
    """Joue le scénario du mode TBI et renvoie les erreurs JavaScript."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, has_touch=True)
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + "?t=2026-11-17T10:20")
    await controler_hors_du_mode_tbi(page)
    pixels = await controler_ecrire_sur_le_tableau_blanc(page)
    cdp = await controler_palette_de_l_encre(page, pixels)
    await controler_encre_des_autres_tableaux(page, cdp)
    nombre_traits = await controler_seance_enregistree_avec_encre(page)
    await controler_encre_apres_rechargement(page, pixels, nombre_traits)
    await controler_surcouche_d_ecriture(page)
    await controler_presentation_d_un_pdf(page)
    await controler_fin_de_la_presentation(contexte, page, errs)


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Lance le navigateur et joue le scénario du mode TBI."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await classe(navigateur)
        await navigateur.close()


asyncio.run(main())
