"""Barre de navigation et onglets : l'appli démarre sans plein écran et l'accueil s'efface ; palette d'outils ; onglet des
rituels et choix du niveau ; réglage des rituels ; la pastille qui glisse dans la barre de droite ne décale pas les icônes ;
sélecteur segmenté du niveau des rituels relié au vrai menu ; la lèvre du dock pousse depuis le bas de l'écran aux
Tableaux. Chaque point affiche « oui » ou une ligne « ERR … » ; échec sur une erreur de la page."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ADRESSE = url()


async def verifier_le_demarrage_sans_plein_ecran(page):
    """Vérifie que l'appli démarre sans passer en plein écran."""
    # accueil : l'appli démarre sans passer en plein écran (le plein écran se choisit avec son bouton) et l'accueil s'efface
    await page.goto(ADRESSE + "?t=2026-11-05T10:20")
    await page.wait_for_timeout(900)
    await page.evaluate(
        "window._fs = 0; Element.prototype.requestFullscreen = function(){ window._fs++; return Promise.resolve(); }; 0"
    )
    await page.click("#btnStart")
    # La sortie animée possède un filet de sécurité de 3 s : vérifier son terme,
    # même quand le rendu du navigateur de CI dépasse le délai nominal.
    await page.wait_for_selector("#start.hidden", state="attached", timeout=5000)
    nb_plein_ecran, cache = await page.evaluate("[window._fs, $('#start').classList.contains('hidden')]")
    print(
        "démarrage sans plein écran automatique:",
        (
            "oui"
            if nb_plein_ecran == 0 and cache
            else f"ERR plein écran demandé {nb_plein_ecran} fois, accueil caché {cache}"
        ),
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.evaluate("Navigation.ouvrir()")
    await page.click('.boutonLateral[data-act="tableau"]')
    await page.wait_for_timeout(500)
    await page.screenshot(path="tab1.png")
    await page.click('.ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(500)
    await page.screenshot(path="tab2.png")
    print(
        "onglet actif:",
        await page.evaluate("$('#top .ongletSegmente.on')?.textContent"),
        "| enregistrer:",
        await page.evaluate("!!$('#vueDesTableaux #tableauPageDroite #sauverLaPageDuTableau')?.offsetParent"),
    )
    await page.click('.ongletSegmente[data-onglet-tableau="ops"]')
    await page.wait_for_timeout(400)
    await page.hover("#languetteDuDock")
    await page.wait_for_timeout(450)
    await page.click("#tbDes")
    await page.wait_for_timeout(300)
    print("palette:", await page.evaluate("!$('#dockDesOutils').classList.contains('hidden')"))
    await page.evaluate("Navigation.ouvrir()")
    await page.click('.boutonLateral[data-act="rituels"]')
    await page.wait_for_timeout(500)
    await page.screenshot(path="rit1.png")
    await page.click('.ongletSegmente[data-onglet-rituel="calcul"]')
    await page.select_option("#rcFormat", "fluence")
    await page.wait_for_timeout(500)
    await page.screenshot(path="rit2.png")
    print(
        "rituel:",
        await page.evaluate("ritPrefs().onglet"),
        "| niveau:",
        await page.evaluate("!!$('#niveauDesRituels')"),
    )
    await page.click("#engrenageRituels")
    await page.wait_for_timeout(300)
    print("réglage rituels ouvert:", await page.evaluate("document.querySelectorAll('.fondDeDialogue, .panel').length"))
    print("barre:", await page.evaluate("$('.boutonLateral[data-act=tableau]').textContent"))


async def verifier_la_pastille_qui_glisse(page):
    """Vérifie que la pastille qui glisse dans la barre de droite ne décale pas les icônes, puis le sélecteur de niveau des Rituels."""
    # la pastille qui glisse dans la barre de droite ne doit pas décaler les icônes
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d=>d.remove())")
    mesure = await page.evaluate(
        """() => new Promise(ok => { const b = $('.boutonLateral[data-act=journee]'), t0 = b.getBoundingClientRect().top, l = []; let g = false;
      $('.boutonLateral[data-act=preparer]').click(); const f0 = performance.now();
      (function boucle(){ l.push(b.getBoundingClientRect().top - t0); g = g || !!document.querySelector('#side .fondGlissant'); performance.now() - f0 < 450 ? requestAnimationFrame(boucle) : ok({ecart:Math.max(...l.map(Math.abs)), g}); })(); })"""
    )
    ecart, glisse = mesure["ecart"], mesure["g"]
    print(
        "barre stable pendant la glissade:",
        "oui" if ecart < 1 else f"ERR décalage {ecart:.0f}px",
        "| pastille vue:",
        glisse,
    )
    # bandeaux harmonisés : le niveau des rituels se choisit avec un sélecteur segmenté, relié au vrai menu
    await page.evaluate(
        "document.querySelectorAll('.panel').forEach(x => Panneaux.fermer(cleDuPanneau(x))); document.querySelectorAll('.fondDeDialogue').forEach(d=>d.remove())"
    )
    await page.evaluate("Navigation.ouvrir()")
    await page.click('.boutonLateral[data-act="rituels"]')
    await page.wait_for_timeout(500)
    seg = await page.evaluate(
        "[...document.querySelectorAll('#vueRituels .segmentsNiveau .btn')].map(b => b.textContent).join(' ')"
    )
    await page.evaluate(
        "[...document.querySelectorAll('#vueRituels .segmentsNiveau .btn')].find(b => b.textContent === 'CE1')?.click()"
    )
    await page.wait_for_timeout(500)
    niv = await page.evaluate("ritNiveau()")
    print(
        "niveau des rituels en segments:",
        "oui" if "CE1" in seg and niv == "CE1" else f"ERR segments {seg!r}, niveau {niv}",
    )
    await page.evaluate(
        "[...document.querySelectorAll('#vueRituels .segmentsNiveau .btn')].find(b => b.textContent === 'CP')?.click()"
    )
    await page.wait_for_timeout(300)


async def verifier_la_levre_du_dock(page, errs, navigateur):
    """Vérifie qu'en arrivant sur les Tableaux la lèvre du dock pousse depuis le bas de l'écran."""
    # en arrivant sur les Tableaux, la lèvre du dock pousse depuis le bas de l'écran (jamais plus haut)
    await page.evaluate("document.querySelector('.boutonLateral[data-act=journee]').click()")
    await page.wait_for_timeout(500)
    hauts = await page.evaluate(
        """() => new Promise(ok => { const l = [], t0 = performance.now(); document.querySelector('.boutonLateral[data-act=tableau]').click();
      (function f(){ const e = document.querySelector('#languetteDuDock'), r = e?.getBoundingClientRect(); if (r?.height) l.push(r.top); performance.now() - t0 < 1000 ? requestAnimationFrame(f) : ok(l); })(); })"""
    )
    hauteur_fenetre = await page.evaluate("innerHeight")
    print(
        "lèvre du dock depuis le bas de l'écran:",
        (
            "oui"
            if hauts and min(hauts) > hauteur_fenetre - 30
            else f"ERR elle apparaît à {min(hauts) if hauts else '?'}px (écran {hauteur_fenetre}px)"
        ),
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios des onglets et de la barre de droite."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await verifier_le_demarrage_sans_plein_ecran(page)
        await verifier_la_pastille_qui_glisse(page)
        await verifier_la_levre_du_dock(page, errs, navigateur)


asyncio.run(main())
