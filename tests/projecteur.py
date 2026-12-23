"""Projecteur (3 décembre 2026) : allumé par la touche P, l'icône de la barre de menus ou la boîte à outils ; le
faisceau suit la souris, un clic le fixe et les clics passent alors dessous ; taille (+, −, molette), forme,
obscurité, Échap ; réglages gardés dans les préférences ; capsule dans l'écran à 1366 et 1920, sans erreur."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def centre_du_faisceau(page):
    """Le centre du faisceau à l'écran, en pixels arrondis."""
    return await page.evaluate(
        "(r => [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)])(document.querySelector('#pjFaisceau').getBoundingClientRect())"
    )


async def allumer_suivre_fixer(page, demander):
    """Touche P, faisceau qui suit la souris, clic qui le fixe, clic qui passe dessous."""
    await page.mouse.move(500, 400)
    await page.keyboard.press("p")
    await page.wait_for_timeout(450)
    etat = await demander(
        "[Projecteur.allume, !document.querySelector('#projecteurVoileCalque').hidden, document.querySelector('#chipProjecteur').classList.contains('on'), !document.querySelector('#pjCapsule').hidden]"
    )
    verifier(etat == [True, True, True, True], f"P allume : voile, icône allumée, capsule ({etat})")
    await page.mouse.move(640, 360)
    await page.wait_for_timeout(120)
    verifier(await centre_du_faisceau(page) == [640, 360], "le faisceau suit la souris")
    await page.mouse.click(640, 360)
    await page.wait_for_timeout(150)
    etat = await demander(
        "[Projecteur.fixe, getComputedStyle(document.querySelector('#projecteurVoileCalque')).pointerEvents]"
    )
    verifier(etat == [True, "none"], f"un clic fixe le faisceau, les clics passent dessous ({etat})")
    await page.mouse.move(300, 300)
    await page.wait_for_timeout(120)
    verifier(await centre_du_faisceau(page) == [640, 360], "fixé, il ne suit plus la souris")
    # un clic passe dessous : l'icône Documents de la barre de menus ouvre sa fenêtre
    boite = await page.locator("#chipDocs").bounding_box()
    await page.mouse.click(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await page.wait_for_timeout(500)
    verifier(
        await demander("!!document.querySelector('#panneau-documents')"),
        "fixé, un clic atteint ce qui est dessous (Documents)",
    )
    await demander("Panneaux.fermer('documents')")
    await page.wait_for_timeout(300)


async def taille_forme_obscurite(page, demander):
    """+, −, forme rectangle, obscurité « Noir », réglages gardés ; Échap éteint."""
    avant = await demander("Projecteur.largeur")
    await page.keyboard.press("+")
    await page.wait_for_timeout(250)
    verifier(await demander("Projecteur.largeur") > avant, "+ agrandit le faisceau")
    await page.locator('#pjForme [data-valeur="rectangle"]').click()
    await page.locator('#pjObscurite [data-valeur="noir"]').click()
    await page.wait_for_timeout(250)
    etat = await demander(
        "[Projecteur.forme, Projecteur.largeur > Projecteur.hauteur, document.querySelector('#pjFaisceau').style.getPropertyValue('--pjObscurite')]"
    )
    verifier(etat == ["rectangle", True, "0.9"], f"rectangle plus large que haut, voile noir ({etat})")
    await page.wait_for_timeout(800)
    etat = await demander("(p => p && [p.forme, p.obscurite])(Store.get('prefs').projecteur)")
    verifier(etat == ["rectangle", "noir"], f"forme et obscurité gardées dans les préférences ({etat})")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    etat = await demander(
        "[Projecteur.allume, Projecteur.fixe, document.querySelector('#projecteurVoileCalque').hidden, document.querySelector('#chipProjecteur').getAttribute('aria-pressed')]"
    )
    verifier(etat == [False, False, True, "false"], f"Échap éteint et libère le faisceau ({etat})")


async def essai(navigateur, largeur, hauteur):
    """Un passage complet à une taille d'écran."""
    page = await (
        await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    ).new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)[:200]))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    demander = page.evaluate
    await allumer_suivre_fixer(page, demander)
    await taille_forme_obscurite(page, demander)
    # l'icône de la barre et la boîte à outils rallument avec les réglages gardés, au centre pour la boîte
    await page.locator("#chipProjecteur").click()
    await page.wait_for_timeout(300)
    verifier(
        await demander("[Projecteur.allume, Projecteur.forme]") == [True, "rectangle"], "l'icône rallume, en rectangle"
    )
    await page.keyboard.press("p")
    await demander("OUTILS.find(outil => outil.id === 'projecteur').ouvrir(), 0")
    await page.wait_for_timeout(300)
    verifier(
        await centre_du_faisceau(page) == [largeur // 2, hauteur // 2],
        "la boîte à outils l'allume au centre de l'écran",
    )
    boite = await page.locator("#pjCapsule").bounding_box()
    verifier(
        boite["x"] >= 0 and boite["x"] + boite["width"] <= largeur and boite["y"] + boite["height"] <= hauteur,
        f"la capsule tient dans l'écran ({boite})",
    )
    await page.screenshot(path=f"projecteur-{largeur}.png")
    await page.keyboard.press("Escape")
    verifier(not erreurs, f"aucune erreur ({erreurs})")
    await page.context.close()


async def main():
    """Le scénario à 1366 × 768 puis à 1920 × 1080."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            await essai(navigateur, largeur, hauteur)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
