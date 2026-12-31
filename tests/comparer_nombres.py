"""Comparer des nombres (29 novembre 2026) : deux nombres, cinq représentations à basculer sans changer les nombres
(barres, jetons, dizaines et unités, droite graduée, balance), le signe caché puis montré, l'écart, « Au hasard », la limite
des nombres ; à 1366 et 1920, sans erreur ni débordement de la fenêtre."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def verifier_la_saisie_annulee(page):
    """Échap rend le nombre d'avant, Entrée garde le nombre tapé ; la fenêtre reste et le nombre garde le clavier."""
    await page.evaluate("Comparer.regler(x => { x.premier = 7 })")
    for touche, attendu in [("Escape", 7), ("Enter", 15)]:
        await page.locator('#cpA [data-comparer-saisie="premier"]').click()
        await page.keyboard.press("Control+a")
        await page.keyboard.type("15")
        await page.keyboard.press(touche)
        await page.wait_for_timeout(150)
        obtenu = await page.evaluate(
            "[Comparer.prefs().premier, $('#cpA [data-comparer-saisie]').textContent.trim(), !!$('#panneau-comparer')]"
        )
        verifier(obtenu == [attendu, str(attendu), True], f"{touche} après « 15 » tapé sur 7 : {obtenu}")
    verifier(
        await page.evaluate("document.activeElement.dataset.comparerSaisie") == "premier", "le nombre garde le clavier"
    )
    await page.evaluate("Comparer.regler(x => { x.premier = x.second })")


async def essai(navigateur, largeur, hauteur):
    """Vérifie, pour une taille d'écran, les cinq représentations de Comparer les nombres : rien ne déborde de la fenêtre."""
    page = await (
        await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    ).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate("OUTILS.find(o => o.id === 'comparer').ouvrir()")
    await page.wait_for_selector("#comparerDessinSvg")
    evaluer = page.evaluate
    await evaluer(
        "Comparer.regler(x => { x.premier = 7; x.second = 12; x.max = 20; x.signe = true; x.ecart = false; x.mode = 'barres' })"
    )
    verifier(await page.locator("#boutonSigneComparaison").inner_text() == "<", "7 < 12")
    # les cinq représentations, avec les mêmes nombres
    for mode in ["barres", "jetons", "dizaines", "droite", "balance"]:
        await page.locator(f'#panneau-comparer .panneauModes [data-mode="{mode}"]').click()
        await page.wait_for_timeout(150)
        resultat = await evaluer(
            "[Comparer.prefs().mode, Comparer.prefs().premier, Comparer.prefs().second, document.querySelector('#comparerDessinSvg').children.length > 0]"
        )
        verifier(resultat == [mode, 7, 12, True], f"représentation {mode} : mêmes nombres, dessin présent ({resultat})")
    await page.locator('#panneau-comparer .panneauModes [data-mode="jetons"]').click()
    n = await evaluer("document.querySelectorAll('#comparerDessinSvg circle').length")
    verifier(n == 19, f"jetons : 7 + 12 = 19 ({n})")
    # l'écart : les 5 jetons de plus sont entourés, le texte le dit
    await page.locator("#comparerBoutonEcart").click()
    resultat = await evaluer(
        "[document.querySelectorAll('#comparerDessinSvg circle[stroke]').length, document.querySelector('#comparerDessinSvg .comparerEcart')?.textContent]"
    )
    verifier(resultat == [5, "5 de plus"], f"écart : 5 jetons sans partenaire ({resultat})")
    # le signe caché, puis montré d'un clic
    await page.locator("#comparerBoutonVoir").click()
    verifier(await page.locator("#boutonSigneComparaison").inner_text() == "?", "signe caché : « ? »")
    await page.locator("#boutonSigneComparaison").click()
    verifier(await page.locator("#boutonSigneComparaison").inner_text() == "<", "un clic montre le signe")
    # − et + ; un nombre écrit
    await page.locator('#cpA [data-pas="1"]').click()
    await page.locator('#cpB [data-pas="-1"]').click()
    verifier(
        await page.locator("#boutonSigneComparaison").inner_text() == "<"
        and await evaluer("[Comparer.prefs().premier, Comparer.prefs().second]") == [8, 11],
        "8 < 11",
    )
    await page.locator('#cpA [data-comparer-saisie="premier"]').click()
    await page.keyboard.press("Control+a")
    await page.keyboard.type("11")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(150)
    verifier(await page.locator("#boutonSigneComparaison").inner_text() == "=", "11 = 11")
    await verifier_la_saisie_annulee(page)
    # balance : égalité, fléau droit ; le plus grand descend
    await page.locator('#panneau-comparer .panneauModes [data-mode="balance"]').click()
    pente = "(() => { const l = [...document.querySelectorAll('#comparerDessinSvg line')].find(x => +x.getAttribute('stroke-width') === 12); return +l.getAttribute('y2') - +l.getAttribute('y1') })()"
    verifier(abs(await evaluer(pente)) < 0.01, "balance droite quand les nombres sont égaux")
    await page.locator('#cpB [data-pas="1"]').click()
    verifier(await evaluer(pente) > 0, "le plateau du plus grand (à droite) descend")
    # au hasard : deux nombres dans la limite, signe caché ; la limite se règle dans le tiroir
    await evaluer("Comparer.regler(x => (x.max = 100))")
    for _ in range(5):
        await page.locator("#comparerBoutonHasard").click()
        resultat = await evaluer("[Comparer.prefs().premier, Comparer.prefs().second, Comparer.prefs().signe]")
        verifier(
            0 <= resultat[0] <= 100 and 0 <= resultat[1] <= 100 and resultat[2] is False, f"au hasard : {resultat}"
        )
    # rien ne déborde de la fenêtre
    dans_la_fenetre = await evaluer(
        "(() => { const p = document.querySelector('#panneau-comparer').getBoundingClientRect(); return [...document.querySelectorAll('#panneau-comparer .capsule, #panneau-comparer .comparerTete')].every(e => { const r = e.getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1 && r.bottom <= p.bottom + 1 }) })()"
    )
    verifier(dans_la_fenetre, f"capsule et nombres dans la fenêtre ({largeur})")
    verifier(not errs, f"erreurs JavaScript : {errs}")


async def main():
    """Lance le navigateur et vérifie Comparer les nombres aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            await essai(navigateur, largeur, hauteur)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
