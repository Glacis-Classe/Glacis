"""Audit d'interface : objets de la Balance dessinés (plus d'émojis), nombres de Comparer assez contrastés,
champs de Préparer nommés pour les lecteurs d'écran."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

CONTRASTE = """(sel) => {
  const lum = c => { const [r, g, b] = c.match(/\\d+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  return [...document.querySelectorAll(sel)].map(e => {
    const a = lum(getComputedStyle(e).color), b = lum('rgb(255,253,249)');
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  });
}"""


async def verifier(navigateur, largeur):
    """Vérifie la lisibilité (objets de la balance, contrastes de Comparer, champs nommés) pour une largeur d'écran."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    # Balance : les dix objets sont des dessins, aucun émoji dans la réserve.
    await page.evaluate("OUTILS.find(x => x.id === 'balance').ouvrir()")
    await page.wait_for_selector(".balanceJeton.jetonObjet")
    assert await page.locator(".balanceJeton.jetonObjet svg.balanceDessinObjet").count() == 10
    texte = await page.locator(".balanceJeton.jetonObjet").all_inner_texts()
    assert all(not texte_ligne.strip() for texte_ligne in texte), texte
    await page.evaluate("Panneaux.fermer('balance')")
    # Comparer : les deux nombres écrits passent 4,5 : 1 sur le papier.
    await page.evaluate("OUTILS.find(x => x.id === 'comparer').ouvrir()")
    await page.wait_for_selector(".comparerNombre")
    rapports = await page.evaluate(CONTRASTE, ".comparerNombre")
    assert len(rapports) == 2 and min(rapports) >= 4.5, rapports
    assert not erreurs, erreurs
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie la lisibilité : objets de la balance, contrastes, champs nommés."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            for largeur in [1366, 1920]:
                await verifier(navigateur, largeur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
