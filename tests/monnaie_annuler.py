"""Monnaie : ↶ (et Ctrl+Z) défait chaque geste. « Vider le tapis » d'abord, puis poser, déplacer, retirer, ranger, échanger,
casser, un prix, la solution ; le tapis revient pièce par pièce, à sa place, et une pièce remise se déplace comme les autres.
↶ est éteint sans geste à défaire ; Ctrl+Z reste au tableau quand on a touché ailleurs. À 1366 × 768."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, jusqua, ctr, glisser_points

TAPIS = "Monnaie.tapis.map(({valeur, x, y}) => [valeur, Math.round(x), Math.round(y)])"
ANNULER = "#panneau-monnaie #monnaieAnnuler"


async def defaire(page, geste, avant):
    """↶ défait le geste : le tapis (valeurs et places) redevient celui d'avant, à l'écran aussi."""
    verifier(await page.evaluate(TAPIS) != avant or geste.startswith("un prix"), f"{geste} : le geste change le tapis")
    await page.click(ANNULER)
    await page.wait_for_timeout(500)  # une pièce lâchée finit de retomber
    apres = await page.evaluate(TAPIS)
    verifier(apres == avant, f"↶ défait « {geste} » : {apres} au lieu de {avant}")
    a_l_ecran = await page.locator("#tapisDeMonnaie .monnaiePiece:not(.monnaiePieceEnMouvement)").count()
    verifier(a_l_ecran == len(avant), f"« {geste} » défait : {a_l_ecran} pièces à l'écran au lieu de {len(avant)}")


async def verifier_vider(page):
    """La corbeille vide le tapis en un geste, ↶ remet tout ; il s'allume seulement quand il sert."""
    verifier(await page.locator(ANNULER).is_disabled(), "aucun geste : ↶ est éteint")
    for valeur in [2000, 1000, 100, 100, 200]:
        await page.click(f'.monnaieBoutonPiece[data-valeur-piece="{valeur}"]')
    await jusqua(page, "Monnaie.tapis.length === 5")
    avant = await page.evaluate(TAPIS)
    await page.click("#mnVid")
    verifier(await page.locator("#tapisDeMonnaie .monnaiePiece").count() == 0, "la corbeille vide le tapis")
    await defaire(page, "vider le tapis", avant)
    await page.click("#mnVid")
    await page.keyboard.press("Control+z")
    verifier(await page.evaluate(TAPIS) == avant, "Ctrl+Z remet aussi le tapis")


async def verifier_les_gestes(page):
    """Chaque geste du tapis se défait ; une pièce remise garde ses gestes."""
    avant = await page.evaluate(TAPIS)
    await page.click('.monnaieBoutonPiece[data-valeur-piece="500"]')
    await defaire(page, "poser", avant)
    premier = "#tapisDeMonnaie .monnaiePiece >> nth=0"
    depart = await ctr(page, premier)
    await glisser_points(page, depart, (depart[0] + 90, depart[1] + 60), 6)
    await defaire(page, "déplacer", avant)
    await glisser_points(page, await ctr(page, premier), await ctr(page, "#monnaieReserveZone"), 6)
    await defaire(page, "glisser vers la réserve", avant)
    await page.click("#tapisDeMonnaie .monnaiePiece >> nth=3")
    await jusqua(page, "Monnaie.tapis.length === 4")
    await defaire(page, "retirer d'un clic", avant)
    depart = await ctr(page, premier)
    await glisser_points(page, depart, (depart[0] + 120, depart[1] + 90), 6)
    deplace = await page.evaluate(TAPIS)
    await page.click("#monnaieRanger")
    await defaire(page, "ranger", deplace)
    await page.click("#monnaieCasser")
    await page.locator('#tapisDeMonnaie .monnaiePiece[title="10 €"]').click()
    await jusqua(page, "Monnaie.tapis.length === 14")
    casse = await page.evaluate(TAPIS)
    await page.click("#monnaieEchanger")
    await jusqua(page, "Monnaie.tapis.length === 5 || Monnaie.outil === 'echange'")
    if await page.evaluate("Monnaie.outil"):
        await page.locator('#tapisDeMonnaie .monnaiePiece[title="1 €"]').first.click()
    await jusqua(page, "Monnaie.tapis.length === 5")
    await defaire(page, "échanger", casse)
    await defaire(page, "casser", deplace)


async def verifier_le_prix(page):
    """« Un prix » vide le tapis : ↶ rend le tapis et le prix d'avant ; la solution aussi se défait, même en route."""
    avant = await page.evaluate(TAPIS)
    await page.click("#monnaiePrix")
    verifier(await page.locator(".monnaieAPayer").count() == 1, "un prix à payer")
    await defaire(page, "un prix au hasard", avant)
    verifier(await page.locator(".monnaieAPayer").count() == 0, "↶ retire aussi le prix")
    verifier(await page.evaluate("Monnaie.prefs().total"), "le total est de nouveau affiché")
    await page.click("#monnaiePrix")
    await page.click('.monnaieBoutonPiece[data-valeur-piece="500"]')
    paye = await page.evaluate(TAPIS)
    await page.click("#monnaieSolution")
    await page.click(ANNULER)
    await page.wait_for_timeout(600)  # la solution se pose toutes les 110 ms : arrêtée, elle n'ajoute plus rien
    verifier(await page.evaluate(TAPIS) == paye, f"↶ arrête la solution et la défait : {await page.evaluate(TAPIS)}")


async def verifier_un_clic_en_attente(page):
    """Un clic sur un billet attend un instant le second : la corbeille puis ↶, dans cet instant, rendent tout le tapis."""
    await page.click('.monnaieBoutonPiece[data-valeur-piece="1000"]')
    await page.wait_for_timeout(700)  # le billet finit de tomber
    avant = await page.evaluate(TAPIS)
    await page.click('#tapisDeMonnaie .monnaiePiece[title="10 €"]')
    attend = await page.evaluate(
        """(() => { const attend = Monnaie.tapis.some(piece => piece.dernierClic);
          document.querySelector('#mnVid').click(); document.querySelector('#monnaieAnnuler').click(); return attend; })()"""
    )
    verifier(attend, "le clic sur un billet attend le second")
    await page.wait_for_timeout(450)
    verifier(await page.evaluate(TAPIS) == avant, f"↶ rend tout le tapis : {await page.evaluate(TAPIS)}")


async def verifier_ctrl_z_ailleurs(page):
    """Ctrl+Z reste à la fenêtre de saisie ouverte devant la Monnaie, et au tableau quand on l'a touché."""
    tapis = await page.evaluate(TAPIS)
    await page.click("#panneau-monnaie .panneauEntete")
    await page.evaluate("void Dialogue.saisir({titre: 'Un nom'})")
    await page.wait_for_timeout(60)
    await page.keyboard.type("Bonjour")
    await page.keyboard.press("Control+z")
    verifier(await page.evaluate(TAPIS) == tapis, "Ctrl+Z dans une fenêtre de saisie ne change pas le tapis")
    verifier(await page.input_value("#champTexteDialogue") != "Bonjour", "Ctrl+Z défait la saisie")
    await page.keyboard.press("Escape")
    # une case du tiroir n'est pas une saisie : Ctrl+Z annule toujours le dernier geste
    await page.click('.monnaieBoutonPiece[data-valeur-piece="100"]')
    await page.wait_for_timeout(500)
    await page.locator("#panneau-monnaie").get_by_role("button", name="Réglages de la monnaie").click()
    await page.focus("#monnaieGrandsBillets")
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(TAPIS) == tapis, "le curseur sur une case de la Monnaie : Ctrl+Z annule le geste")
    avant = await page.evaluate(TAPIS)
    await page.mouse.click(700, 755)
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(100)
    verifier(await page.evaluate(TAPIS) == avant, "Ctrl+Z hors de la Monnaie : son tapis ne change pas")


async def main():
    """Joue les gestes, puis les défait."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (
            await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="no-preference")
        ).new_page()
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)[:300]))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.evaluate("OUTILS.find(outil => outil.id === 'monnaie').ouvrir()")
        await page.wait_for_selector("#tapisDeMonnaie")
        await page.wait_for_timeout(600)
        await verifier_vider(page)
        await verifier_les_gestes(page)
        await verifier_le_prix(page)
        await verifier_un_clic_en_attente(page)
        await verifier_ctrl_z_ailleurs(page)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
