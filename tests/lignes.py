"""« Tableau avec lignages » : feuille de cahier A5 / A4, réglure au choix, image et page de PDF posées sur les lignes."""

import asyncio, base64, pathlib
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAHklEQVR4nGP8z0AaYCJR/aiGUQ2jGkY1jGoYQhoAqxwBH/2Ff5QAAAAASUVORK5CYII="
)


def pdf_minimal():
    """Fabrique à la main un PDF d'une page, assez petit pour l'essai, avec sa table des références."""
    objs = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 120] /Contents 4 0 R >>",
    ]
    flux = b"0 0.5 0.2 rg 20 20 160 80 re f"
    out = b"%PDF-1.4\n"
    pos = []
    for k, objet in enumerate(objs, 1):
        pos.append(len(out))
        out += f"{k} 0 obj\n{objet}\nendobj\n".encode()
    pos.append(len(out))
    out += b"4 0 obj\n<< /Length %d >>\nstream\n" % len(flux) + flux + b"\nendstream\nendobj\n"
    x = len(out)
    out += b"xref\n0 5\n0000000000 65535 f \n" + b"".join(b"%010d 00000 n \n" % decalage for decalage in pos)
    return out + b"trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % x


async def controler_feuille_a5_puis_a4(page):
    """Le support : feuille A5, puis A4, avec les proportions du papier."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove()); Tableau.ouvrir('lignes')")
    await page.wait_for_timeout(500)
    # support : feuille A5, puis A4 ; la feuille garde les proportions du papier
    await page.click('[data-support-format="A5"]')
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "(() => { const f = document.querySelector('#surfaceDuTableau').getBoundingClientRect(); return [document.querySelector('#tableauZone').classList.contains('avecFeuille'), f.height / f.width]; })()"
    )
    verifier(resultat[0] and abs(resultat[1] - 210 / 148) < 0.03, f"feuille A5 : {resultat}")
    await page.click('[data-support-format="A4"]')
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "(() => { const f = document.querySelector('#surfaceDuTableau').getBoundingClientRect(); return f.height / f.width; })()"
    )
    verifier(abs(resultat - 297 / 210) < 0.03, f"feuille A4 : {resultat}")
    # réglure
    await page.select_option("#tableauxReglure", "carreaux")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("document.querySelector('#surfaceDuTableau').classList.contains('lignageCarreaux')"),
        "réglure à carreaux",
    )
    await page.select_option("#tableauxReglure", "seyes3")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Tableau.prefs().lignes.lignage") == "seyes3", "réglure Seyès 3 mm enregistrée")
    # aide dans la barre du haut, jamais sur la feuille
    verifier(
        await page.evaluate(
            "!document.querySelector('#tbAideL') && !document.querySelector('#toAide') && !document.querySelector('#surfaceDuTableau .tableauAstuce')"
        ),
        "plus d'aide sur le tableau avec lignages",
    )
    verifier(
        await page.evaluate(
            "(b => b.getAttribute('aria-label') === 'Tableau avec lignages' && b.textContent.trim() === 'Lignages')(document.querySelector('#top [data-onglet-tableau=lignes]'))"
        ),
        "tableau renommé (nom court dans la barre de menus)",
    )


async def controler_remplir_les_lignes(page):
    """Remplir des lignes après la marge, avec l'outil « Remplir » du dock."""
    # remplir des lignes après la marge : l'outil « Remplir » du dock (épinglé pour le test)
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); Tableau.outils(); })()"
    )
    await page.wait_for_timeout(300)
    await page.click("#lgRemp")
    await page.wait_for_timeout(200)
    boite_fond = await page.locator("#surfaceDuTableau").bounding_box()
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.4)
    await page.wait_for_timeout(200)
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.55)
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[Object.keys(Tableau.prefs().lignes.remplis || {}).length, document.querySelectorAll('#surfaceDuTableau .tableauBandes i').length, !!document.querySelector('#surfaceDuTableau .tableauEdit')]"
    )
    verifier(resultat == [2, 2, False], f"interlignes remplis : {resultat}")
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.4)
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.6, boite_fond["y"] + boite_fond["height"] * 0.55)
    await page.wait_for_timeout(300)
    await page.click("#lgRemp")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator("#surfaceDuTableau .tableauBandes i").count() == 0,
        "un 2e clic avec Remplir enlève la couleur",
    )
    return boite_fond


async def controler_ecriture_sur_les_lignes(page, boite_fond):
    """Écrire plus loin sur la ligne, dans la marge, sans cadre arrondi autour de la saisie."""
    # écrire plus loin sur la ligne (espaces gardés) et dans la marge ; pas de cadre arrondi autour de la saisie
    await page.mouse.click(boite_fond["x"] + boite_fond["width"] * 0.55, boite_fond["y"] + boite_fond["height"] * 0.3)
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "(() => { const i = document.querySelector('#surfaceDuTableau .champEditionTableau'), c = getComputedStyle(i); return [i.value.length, c.borderRadius, c.borderTopWidth, c.boxShadow]; })()"
    )
    verifier(
        resultat[0] > 3 and resultat[1] == "0px" and resultat[2] == "0px" and resultat[3] == "none",
        f"saisie : départ avancé, sans ovale : {resultat}",
    )
    await page.keyboard.type("le  chat")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    lignes = await page.evaluate("Object.values(Tableau.prefs().lignes.modele.lignes)")
    verifier(
        len(lignes) == 1 and lignes[0].startswith("   ") and lignes[0].endswith("le  chat"),
        f"espaces gardés : {lignes!r}",
    )
    boite_fond = await page.locator(
        "#surfaceDuTableau"
    ).bounding_box()  # le modèle écrit ajoute ses actions en haut : la feuille a pu se recadrer
    await page.mouse.click(boite_fond["x"] + 8, boite_fond["y"] + boite_fond["height"] * 0.3)
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("document.querySelector('#surfaceDuTableau .tableauEdit')?.classList.contains('marge')"),
        "saisie dans la marge",
    )
    await page.keyboard.type("12")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    verifier(
        list((await page.evaluate("Tableau.prefs().lignes.modele.marge || {}")).values()) == ["12"],
        "texte écrit dans la marge",
    )
    await page.click("#acModX")
    await page.wait_for_timeout(200)
    # page de gauche / de droite
    await page.click('[data-cote="gauche"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("document.querySelector('#surfaceDuTableau').classList.contains('pageGauche')"),
        "page de gauche",
    )


async def controler_entree_et_ligne_pleine(page):
    """Écrire comme dans un traitement de texte : Entrée passe à la ligne du dessous, une ligne pleine continue sur la
    ligne du dessous (sans en sauter une), le retour arrière en début de ligne la joint à celle du dessus ; la feuille
    ne bouge pas quand on écrit ni quand la corbeille vide tout."""
    lire_fond = "(() => { const r = document.querySelector('#surfaceDuTableau').getBoundingClientRect(); return [Math.round(r.y), Math.round(r.height)]; })()"
    fond_vide = await page.evaluate(lire_fond)
    await page.evaluate("Tableau.editerLigne(3)")
    await page.keyboard.type("le chat")
    await page.keyboard.press("Enter")
    await page.keyboard.type("dort")
    await page.keyboard.press("Enter")
    await page.keyboard.type("il fait beau et le soleil brille sur la maison " * 3, delay=2)
    await page.wait_for_timeout(300)
    lignes = await page.evaluate("Tableau.prefs().lignes.modele.lignes")
    verifier(lignes.get("3") == "le chat" and lignes.get("4") == "dort", f"Entrée : la ligne du dessous : {lignes}")
    numeros = sorted(int(cle) for cle in lignes)
    verifier(
        len(numeros) >= 4 and numeros == list(range(3, 3 + len(numeros))),
        f"ligne pleine : la suite va sur la ligne du dessous, sans en sauter : {lignes}",
    )
    verifier(await page.evaluate(lire_fond) == fond_vide, "la feuille ne bouge pas quand on écrit")
    await page.keyboard.press("Escape")
    # retour arrière au début de « dort » : elle rejoint « le chat », les lignes suivantes remontent
    await page.evaluate("Tableau.editerLigne(4, { curseur: 0 })")
    await page.keyboard.press("Backspace")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[Tableau.prefs().lignes.modele.lignes, document.querySelector('#surfaceDuTableau .champEditionTableau')?.selectionStart]"
    )
    verifier(
        resultat[0].get("3") == "le chat dort" and resultat[0].get("4", "").startswith("il fait") and resultat[1] == 8,
        f"retour arrière en début de ligne : {resultat}",
    )
    await page.keyboard.press("Escape")
    # la corbeille vide tout ; les actions du modèle restent, grisées : la feuille garde sa place et sa taille
    await page.click("#tbVider")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#zoneOptionsDuTableau .actionsDuTableau .btn.ac')].map(bouton => bouton.disabled)"
    )
    verifier(resultat == [True, True, True], f"actions du modèle grisées une fois tout vidé : {resultat}")
    verifier(await page.evaluate(lire_fond) == fond_vide, "la feuille ne bouge pas après la corbeille")


async def controler_image_et_pdf(navigateur, page, errs):
    """Une image, puis une page de PDF, posées sur la feuille."""
    # une image, puis une page de PDF
    async with page.expect_file_chooser() as choix_fichier:
        await page.click("#acImg")
    await (await choix_fichier.value).set_files("image.png")
    await page.wait_for_timeout(800)
    async with page.expect_file_chooser() as choix_fichier:
        await page.click("#acImg")
    await (await choix_fichier.value).set_files("page.pdf")
    await page.wait_for_timeout(2500)
    resultat = await page.evaluate(
        "[(Tableau.prefs().lignesEl?.elements || []).map(e => e.kind), document.querySelectorAll('#surfaceDuTableau .tableauBlancElement.image').length]"
    )
    verifier(resultat == [["image", "image"], 2], f"image et PDF sur les lignes : {resultat}")
    w = await page.evaluate(
        "(() => { const e = document.querySelector('#surfaceDuTableau .tableauBlancElement.image'), f = document.querySelector('#surfaceDuTableau'); return e.getBoundingClientRect().width / f.getBoundingClientRect().width; })()"
    )
    verifier(0.2 < w < 0.6, f"largeur de l'image sur la feuille : {w:.2f}")
    await page.screenshot(path="lignes.png")
    # retour au tableau entier
    await page.click('[data-support-format=""]')
    await page.wait_for_timeout(300)
    verifier(
        not await page.evaluate("document.querySelector('#tableauZone').classList.contains('avecFeuille')"),
        "retour au tableau entier",
    )
    # la marge passe sur un trait vertical du quadrillage (2 carreaux), sans couper un carreau
    for format_feuille in ["", "A5"]:
        await page.click(f'[data-support-format="{format_feuille}"]')
        await page.wait_for_timeout(400)
        await page.evaluate(
            "Tableau.regler(x => { x.lignes.marge = true; x.lignes.lignage = 'seyes2'; }); Tableau.fond(Tableau.prefs())"
        )
        await page.wait_for_timeout(300)
        resultat = await page.evaluate(
            """(() => { const f = document.querySelector('#surfaceDuTableau'), cs = getComputedStyle(f, '::before'), ls = parseFloat(getComputedStyle(f).getPropertyValue('--ls')) * parseFloat(getComputedStyle(document.documentElement).fontSize);
        const centre = parseFloat(cs.left) + parseFloat(cs.width) / 2, k = centre / ls; return [k, Math.abs(k - Math.round(k)) * ls, Tableau.geoLignes(Tableau.prefs(), f).departX > 2 * ls]; })()"""
        )
        verifier(
            abs(resultat[0] - 2) < 0.1 and resultat[1] < 2.5 and resultat[2],
            f"marge sur un trait vertical ({format_feuille or 'tableau'}) : {resultat}",
        )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Prépare une image et un PDF d'essai, puis joue le scénario du tableau à lignes."""
    pathlib.Path("image.png").write_bytes(PNG)
    pathlib.Path("page.pdf").write_bytes(pdf_minimal())
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await controler_feuille_a5_puis_a4(page)
        boite_fond = await controler_remplir_les_lignes(page)
        await controler_ecriture_sur_les_lignes(page, boite_fond)
        await controler_entree_et_ligne_pleine(page)
        await controler_image_et_pdf(navigateur, page, errs)


if __name__ == "__main__":
    asyncio.run(main())
