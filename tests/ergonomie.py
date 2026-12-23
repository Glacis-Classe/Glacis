"""Parcours de confort : repli sans perte de saisie, dock et projection."""

import asyncio, re
from playwright.async_api import async_playwright, expect
from commun import url, lancer, jusqua, SORTIES


async def preparer_l_ecran_et_mesurer_le_dock(page, decore, largeur, remp):
    """Attend l'accueil affiché, puis vérifie le bilan compact, le thème fictif enrichi et les mesures du dock."""
    # attendre un état (l'accueil affiché, l'écran de départ parti) plutôt qu'un délai fixe
    await jusqua(
        page, "document.querySelector('#start')?.offsetParent === null && !!document.querySelector('#vJour, #side')"
    )
    await page.wait_for_timeout(350)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    if decore:
        # Thème fictif enrichi : aucun fichier ni donnée de classe réel.
        await page.evaluate("""() => {
          const dessin={viewBox:'0 0 100 100',svg:'<rect width="100" height="100" fill="#e7d8c7"/><circle cx="60" cy="50" r="35" fill="#bf7541"/>'};
          const theme={...THEMES.automne,nom:'Essai automne',fond:'dessin',bandeau:['dessin'],colonne:['dessin']};
          Store.set('themes',{packs:{essai:{nom:'Essai',illustrations:{dessin},themes:{automne:theme}}}});
          const p=Store.get('prefs');p.themeAuto=false;p.theme='essai/automne';Store.set('prefs',p);appliquerTheme();
        }""")
        await expect(page.locator("#themeFond")).to_be_attached()
        await expect(page.locator("#bandeauDeTheme")).to_be_attached()
        await expect(page.locator("#colonneDeTheme")).to_be_attached()
    tag = f"{largeur}-{'remplacant' if remp else 'classe'}{'-decore' if decore else ''}"
    if not remp:
        await page.evaluate("Navigation.ouvrir()")
        await page.click('[data-act="preparer"]')
        await expect(page.locator("#apresClassePreparation .journeeContenu").first).to_be_visible()
        await expect(page.locator("#apresClasseBilan")).to_be_hidden()
        await expect(page.locator("#preparerBilanBascule")).to_have_attribute("aria-expanded", "false")
        assert (
            await page.locator("#preparerWord").count() == 1
            and await page.locator("#apresClasseCahierWord").count() == 0
        )
        contenu = page.locator("#apresClassePreparation .journeeContenu").first
        await contenu.fill("Lecture : retrouver les syllabes")
        await page.keyboard.press("Tab")
        await page.locator("#apresClassePreparation .journeeMateriel").first.fill("Ardoises")
        await page.click("#preparerBilanBascule")
        await expect(page.locator("#apresClasseBilan")).to_be_visible()
        await expect(page.locator("#apresClassePreparation .journeeContenu").first).to_have_value(
            "Lecture : retrouver les syllabes"
        )
        await expect(page.locator("#apresClassePreparation .journeeMateriel").first).to_have_value("Ardoises")
        # Le bilan reste fonctionnel et le décompte compact suit ses changements.
        await page.locator('#apresClasseBilan [data-statut-seance="partiel"]').first.click()
        await expect(page.locator("#preparerBilanEtat")).to_contain_text("1 /")
        await expect(page.locator("#apresClasseBilan")).to_be_visible()
        await page.screenshot(path=str(SORTIES / f"ergonomie-bilan-{tag}.png"))
        await page.click("#preparerBilanBascule")
        await page.reload()
        await page.click("#btnStart")
        await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
        await page.evaluate("Navigation.ouvrir()")
        await page.click('[data-act="preparer"]')
        await expect(page.locator("#apresClasseBilan")).to_be_hidden()
        await expect(page.locator("#apresClassePreparation .journeeContenu").first).to_have_value(
            "Lecture : retrouver les syllabes"
        )
        await expect(page.locator("#apresClassePreparation .journeeMateriel").first).to_have_value("Ardoises")
        tailles = await page.locator("#apresClassePreparation .ressourceAjouter button").evaluate_all(
            "(els)=>els.map(e=>e.getBoundingClientRect().height)"
        )
        assert tailles and min(tailles) >= 35.5, tailles
        await page.screenshot(path=str(SORTIES / f"ergonomie-preparer-{tag}.png"))
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="tableau"]')
    await page.click('[data-onglet-tableau="ops"]')
    await page.hover("#languetteDuDock")
    await page.locator("#tbDes").focus()
    await page.keyboard.press("Space")
    assert await page.evaluate("document.activeElement.id") == "tbDes", "focus perdu en ouvrant la palette"
    zone = await page.locator("#tableauZone").bounding_box()
    return tag, zone


async def verifier_les_tuiles_et_les_traits(zone, page, tag, largeur, hauteur):
    """Vérifie qu'un trait près du bas n'est pas perdu par un simple recadrage du canevas."""
    # Un trait près du bas serait perdu par un simple recadrage du canevas.
    x, y = zone["x"] + 60, zone["y"] + zone["height"] * 0.94
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 100, y, steps=8)
    await page.mouse.up()
    pixels_bas = """() => {const c=Tableau.calques.ops,d=c.getContext('2d').getImageData(0,Math.floor(c.height*.85),c.width,Math.max(1,Math.floor(c.height*.15))).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n;}"""
    await page.screenshot(path=str(SORTIES / f"ergonomie-trait-{tag}.png"))
    assert await page.evaluate(pixels_bas) > 0
    await page.hover("#languetteDuDock")
    await page.click("#tableauEpingle")
    await page.mouse.move(400, 250)
    await page.wait_for_timeout(550)
    await expect(page.locator("#tableauEpingle")).to_have_attribute("aria-pressed", "true")
    await expect(page.locator("#dockDesOutils")).to_have_class(re.compile(r".*ouvert.*"))
    await page.mouse.move(400, 250)
    await page.wait_for_timeout(150)
    assert await page.evaluate(pixels_bas) > 0, "trait recadré en épinglant le dock"
    rects = await page.evaluate(
        """() => {const d=$('#dockDesOutils').getBoundingClientRect(),z=$('#tableauZone').getBoundingClientRect(); return {g:d.left,d:d.right,b:d.bottom,h:d.top,zh:z.bottom,vb:$('#vueDesTableaux').getBoundingClientRect().bottom,vh:innerHeight,vw:innerWidth};}"""
    )
    assert rects["g"] >= 0 and rects["d"] <= largeur and rects["b"] <= hauteur, rects
    # épinglé, le dock SURVOLE le tableau (11 novembre 2026) : la zone garde toute sa hauteur et passe sous le dock
    assert rects["zh"] > rects["h"] and rects["vb"] - rects["zh"] < 30, rects
    await page.screenshot(path=str(SORTIES / f"ergonomie-dock-{tag}.png"))
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="journee"]')
    await expect(page.locator("#dockDesOutils")).to_be_hidden()
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="tableau"]')
    await expect(page.locator("#tableauEpingle")).to_have_attribute("aria-pressed", "true")
    assert await page.evaluate(pixels_bas) > 0, "dessin perdu au changement de vue"
    await page.click("#tbAnnuler")
    await page.wait_for_timeout(300)
    assert await page.evaluate(pixels_bas) == 0, "Annuler ne fonctionne plus après redimensionnement"
    await page.reload()
    await page.click("#btnStart")
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="tableau"]')
    await expect(page.locator("#tableauEpingle")).to_have_attribute("aria-pressed", "true")
    await page.click("#tableauEpingle")
    await page.evaluate("document.activeElement.blur()")
    await page.mouse.move(400, 250)
    await page.wait_for_timeout(600)
    assert await page.locator("#dockDesOutils").evaluate('e=>e.inert && !e.classList.contains("ouvert")')
    await page.locator("#languetteDuDock").focus()
    await page.keyboard.press("Tab")
    assert await page.locator("#dockDesOutils").evaluate("e=>!e.inert && e.contains(document.activeElement)")
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="rituels"]')
    await page.click('[data-onglet-rituel="flash"]')
    await page.check('#optionsDuRituel [data-representation-montree="collection"]')
    for rep in ["de", "doigts", "boite", "batons", "chiffre", "lettres", "droite"]:
        await page.uncheck(f'#optionsDuRituel [data-representation-montree="{rep}"]')
    await page.fill("#flashNombreMinimum", "5")
    await page.fill("#flashNombreMaximum", "6")
    await page.locator("#flashNombreMaximum").blur()
    await page.click("#flSuiv")
    carte = await page.evaluate("[Rituels.flash.n,Rituels.flash.cartesMontrees]")
    hauteur_avant = await page.locator("#zoneDuRituel").evaluate("e=>e.clientHeight")
    await page.click(".rituelReglagesReplier")
    await expect(page.locator("#ritReglages")).to_be_hidden()
    assert await page.evaluate("[Rituels.flash.n,Rituels.flash.cartesMontrees]") == carte
    assert await page.locator("#zoneDuRituel").evaluate("e=>e.clientHeight") > hauteur_avant
    await page.click("#boutonReponseFlash")
    assert await page.evaluate(
        """() => { const c=$('#emplacementCarteFlash').getBoundingClientRect(), s=$('#emplacementCarteFlash svg').getBoundingClientRect(); return s.top>=c.top && s.bottom<=c.bottom && s.left>=c.left && s.right<=c.right; }"""
    ), "représentation coupée dans la réponse Flash Maths"
    await page.screenshot(path=str(SORTIES / f"ergonomie-rituels-{tag}.png"))
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="journee"]')


async def verifier_la_navigation_et_les_erreurs(page, tag, remp, erreurs, contexte):
    """Vérifie l'option de projection contrastée (Réglages, rechargement), puis qu'aucune erreur n'est apparue."""
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="rituels"]')
    await expect(page.locator("#ritReglages")).to_be_hidden()
    await page.click(".rituelReglagesReplier")
    await expect(page.locator("#niveauDesRituels")).to_be_attached()
    await expect(page.locator("#ritReglages")).to_be_visible()
    # L'option se commande réellement dans Réglages et survit au rechargement.
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="reglages"]')
    await page.evaluate("RubriquesReglages.montrer(null, 'apparence')")
    await page.check("#reglagesProjection")
    assert await page.evaluate('document.body.classList.contains("projectionContrastee")')
    await page.locator('#panneau-reglages .panneauEntete [title="Fermer"]').click()
    await page.reload()
    await page.click("#btnStart")
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    assert await page.evaluate('document.body.classList.contains("projectionContrastee")')
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="journee"]')
    await page.screenshot(path=str(SORTIES / f"ergonomie-projection-{tag}.png"))
    await page.evaluate("Navigation.ouvrir()")
    await page.click('[data-act="reglages"]')
    await expect(page.locator("#reglagesProjection")).to_be_checked()
    await page.uncheck("#reglagesProjection")
    assert not await page.evaluate('document.body.classList.contains("projectionContrastee")')
    if remp:
        await expect(page.locator('[data-act="preparer"]')).to_be_hidden()
        await expect(page.locator('[data-act="resultats"]')).to_be_hidden()
    assert not erreurs, erreurs
    print("parcours", tag, ": réussi")
    await contexte.close()


async def verifier(navigateur, largeur, hauteur, remp=False, decore=False):
    """Ouvre la page à une taille d'écran donnée et déroule les vérifications d'ergonomie."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on("console", lambda message: erreurs.append(message.text) if message.type == "error" else None)
    adresse = (
        url(nom="Glacis - Remplaçant.html" if remp else "Glacis.html", dossier="remplacant" if remp else "")
        + "?t=2026-11-05T10:20"
    )
    await page.goto(adresse)
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    tag, zone = await preparer_l_ecran_et_mesurer_le_dock(page, decore, largeur, remp)
    await verifier_les_tuiles_et_les_traits(zone, page, tag, largeur, hauteur)
    await verifier_la_navigation_et_les_erreurs(page, tag, remp, erreurs, contexte)


async def main():
    """Lance le navigateur et vérifie l'ergonomie aux deux tailles d'écran, puis avec décor."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            await verifier(navigateur, largeur, hauteur)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026)
        await verifier(navigateur, 1366, 768, decore=True)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
