"""Les captures annotées de « Prise en main › Les repères » : la barre, le dock et l'assistant, chacun avec ses zones
encadrées et numérotées ; le reste de l'écran est voilé.

Les cadres suivent les vrais éléments de Glacis (leurs sélecteurs) : si l'écran change, il suffit de relancer.
Les numéros sont expliqués sous chaque image, dans prise-en-main.html.

Usage : python outils/vitrine/reperes.py [noms]        (barre, dock, assistant)
Écrit vitrine/images/prise-en-main/repere-<nom>.webp.
"""

import asyncio
import io
import sys

from commun import DEMO, VITRINE, ouvrir

LARGEUR, HAUTEUR, ECHELLE = 1280, 720, 2  # taille de la fenêtre, échelle des images
IMAGES = VITRINE / "images" / "prise-en-main"

# Pour chaque capture : l'écran à ouvrir, l'élément à survoler, la partie gardée (x, y, largeur, hauteur) et les zones.
# Une zone : ses éléments (le cadre les entoure tous) et le côté où se pose son numéro.
REPERES = {
    "barre": {
        "ouvrir": "Tableau.ouvrir('maths'),0",
        "cadre": (0, 0, 1280, 150),
        "zones": [
            (["#barreGauche .ongletSegmente"], "bas"),
            (["#chipPresents", "#chipCantine"], "bas"),
            (["#date", "#horlogeBandeau"], "bas"),
        ],
    },
    "dock": {
        "ouvrir": "0",
        "cadre": (560, 100, 720, 540),
        "zones": [
            ([f"#side .boutonLateral >> nth={rang}" for rang in (0, 1, 2)], "gauche"),
            (["#side .boutonLateral >> nth=3"], "gauche"),
            ([f"#side .boutonLateral >> nth={rang}" for rang in (4, 5, 6, 7)], "gauche"),
            ([f"#side .boutonLateral >> nth={rang}" for rang in (8, 9)], "gauche"),
        ],
    },
    "assistant": {
        "ouvrir": "Tableau.ouvrir('maths'),0",
        "survoler": "#assistantPoignee",
        "cadre": (0, 48, 824, 618),
        "zones": [
            (["#assistantPoignee"], "haut"),
            (["#assistantRecherche"], "droite"),
            (["#assistantGuides"], "droite"),
        ],
    },
}

# Pose le voile, les cadres et les numéros par-dessus la page.
ANNOTER = """zones => {
  const MIEL = "#f3b64f", ENCRE = "#1f2a44", MARGE = 4, RAYON = 15, ECART = 24;
  const trous = [], dessins = [];
  zones.forEach(({ x, y, largeur, hauteur, cote }, rang) => {
    const g = Math.max(x - MARGE, 3), h = Math.max(y - MARGE, 3);
    const d = Math.min(x + largeur + MARGE, innerWidth - 3), b = y + hauteur + MARGE;
    const forme = `x="${g}" y="${h}" width="${d - g}" height="${b - h}" rx="12"`;
    trous.push(`<rect ${forme} fill="black"/>`);
    const cx = { gauche: g - ECART, droite: d + ECART }[cote] ?? Math.max((g + d) / 2, RAYON + 5);
    const cy = { haut: h - ECART, bas: b + ECART }[cote] ?? (h + b) / 2;
    dessins.push(`<rect ${forme} fill="none" stroke="${MIEL}" stroke-width="4"/>
      <circle cx="${cx}" cy="${cy}" r="${RAYON}" fill="${MIEL}" stroke="white" stroke-width="3"/>
      <text x="${cx}" y="${cy + 6}" text-anchor="middle" font-family="Glacis Lecture" font-size="18" font-weight="700"
        fill="${ENCRE}">${rang + 1}</text>`);
  });
  const calque = document.createElement("div");
  calque.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none";
  calque.popover = "manual"; // au-dessus de tout, menus natifs compris
  calque.style.cssText += ";margin:0;padding:0;border:0;background:none;width:100vw;height:100vh;max-width:none;max-height:none";
  calque.innerHTML = `<svg width="${innerWidth}" height="${innerHeight}">
    <mask id="voileDesReperes"><rect width="100%" height="100%" fill="white"/>${trous.join("")}</mask>
    <rect width="100%" height="100%" fill="${ENCRE}" opacity=".34" mask="url(#voileDesReperes)"/>${dessins.join("")}</svg>`;
  document.body.append(calque);
  calque.showPopover();
}"""


async def zone_mesuree(page, selecteurs, cote):
    """Le rectangle qui entoure tous les éléments trouvés par ces sélecteurs, et le côté de son numéro."""
    boites = []
    for selecteur in selecteurs:
        for element in await page.locator(selecteur).all():
            boite = await element.bounding_box()
            if boite:
                boites.append(boite)
    assert boites, f"élément introuvable : {selecteurs}"
    x = min(boite["x"] for boite in boites)
    y = min(boite["y"] for boite in boites)
    droite = max(boite["x"] + boite["width"] for boite in boites)
    bas = max(boite["y"] + boite["height"] for boite in boites)
    return {"x": x, "y": y, "largeur": droite - x, "hauteur": bas - y, "cote": cote}


async def photographier(playwright, nom):
    """Ouvre l'écran, pose les repères et range l'image."""
    from PIL import Image

    repere = REPERES[nom]
    navigateur, _contexte, page = await ouvrir(playwright, LARGEUR, HAUTEUR, ECHELLE, url=DEMO)
    await page.evaluate(repere["ouvrir"])
    await page.wait_for_timeout(1500)
    if "survoler" in repere:
        await page.hover(repere["survoler"])
        await page.wait_for_timeout(1600)
    zones = [await zone_mesuree(page, selecteurs, cote) for selecteurs, cote in repere["zones"]]
    await page.evaluate(ANNOTER, zones)
    x, y, largeur, hauteur = repere["cadre"]
    octets = await page.screenshot(clip={"x": x, "y": y, "width": largeur, "height": hauteur})
    await navigateur.close()
    image = Image.open(io.BytesIO(octets)).convert("RGB")
    chemin = IMAGES / f"repere-{nom}.webp"
    image.save(chemin, quality=82, method=6)
    print(nom, image.size, f"{chemin.stat().st_size // 1024} Ko", "erreurs :", page.errs[:2])


async def tout(noms):
    """Les captures demandées, ensemble."""
    from playwright.async_api import async_playwright

    async with async_playwright() as playwright:
        await asyncio.gather(*(photographier(playwright, nom) for nom in noms))


if __name__ == "__main__":
    asyncio.run(tout(sys.argv[1:] or list(REPERES)))
