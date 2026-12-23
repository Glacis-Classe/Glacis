"""Aquarelle cuite (maquette du 20 novembre 2026, docs/THEMES.md § 2 bis). Dans les deux éditions : un dessin qui porte
« cuire » garde ses filtres complets à l'import (turbulence, déplacement), un dessin ordinaire les perd ; en fond, il est
posé d'abord à plat (sans filtre, sans grain du papier ni tache très floue), puis recouvert de son image calculée une
seule fois (même image pour l'écran d'accueil et le fond, couleur du dessin filtré visible au centre) ; mode léger :
l'image cuite est masquée, le dessin à plat reste ; changer de thème puis revenir reprend l'image déjà calculée."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

BASE = {"bg": "#f7f4ec", "accent": "#2f4fa8", "soft": "#e6edfb", "motif": "#cfe3ff"}
FILTRES = (
    "<defs><filter id='aq-bord' x='-10%' y='-10%' width='120%' height='120%'>"
    "<feTurbulence type='fractalNoise' baseFrequency='.03' numOctaves='2' seed='3' result='o'/>"
    "<feDisplacementMap in='SourceGraphic' in2='o' scale='6' xChannelSelector='R' yChannelSelector='G'/></filter>"
    "<filter id='aq-flou' filterUnits='userSpaceOnUse' x='-50' y='-50' width='260' height='190'><feGaussianBlur stdDeviation='12'/></filter>"
    "<filter id='aq-papier' filterUnits='userSpaceOnUse' x='0' y='0' width='160' height='90'>"
    "<feTurbulence type='fractalNoise' baseFrequency='.8' result='t'/></filter></defs>"
)
CUIT = (
    FILTRES + "<rect width='160' height='90' fill='#fbf8f1'/>"
    "<g filter='url(#aq-flou)'><rect x='0' y='0' width='160' height='30' fill='#ff0000'/></g>"
    "<g filter='url(#aq-bord)'><rect x='40' y='30' width='80' height='40' fill='#3cb44b'/></g>"
    "<rect width='160' height='90' filter='url(#aq-papier)' opacity='.3'/>"
)
PACK = {
    "format": "ma-classe-themes",
    "nom": "Essai aquarelle",
    "auteur": "Essai",
    "illustrations": {
        "fond": {"viewBox": "0 0 160 90", "svg": CUIT, "cuire": True},
        "ordinaire": {"viewBox": "0 0 160 90", "svg": CUIT},
    },
    "themes": {"a": {**BASE, "nom": "A", "fond": "fond"}, "b": {**BASE, "nom": "B", "fond": "ordinaire"}},
}


async def verifier(navigateur, nom, dossier):
    """Ouvre la page et vérifie le thème Aquarelle : filtres gardés à l'import, dessin à plat puis image cuite, mode léger."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_timeout(1200)

    # ----- import : filtres complets gardés pour le dessin à cuire seulement
    resultat = await page.evaluate(
        """async p => { await Themes.importer([new File([JSON.stringify(p)], 'aquarelle.json')]);
      const pk = Themes.packs()['essai-aquarelle'];
      return [pk.illustrations.fond.cuire === true, /feTurbulence/.test(pk.illustrations.fond.svg), /feDisplacementMap/.test(pk.illustrations.fond.svg),
              pk.illustrations.ordinaire.cuire === undefined, /feTurbulence/.test(pk.illustrations.ordinaire.svg)]; }""",
        PACK,
    )
    assert resultat == [True, True, True, True, False], f"nettoyage à l'import : {resultat}"

    # ----- à plat d'abord, puis l'image cuite par-dessus (fond de l'appli et écran d'accueil)
    await page.evaluate("Themes.choisir('essai-aquarelle/a')")
    # Durcissement du 22 novembre 2026 : attendre que l'image cuite soit chargée, pas seulement posée (sous la charge, sa
    # largeur était encore 0 au moment de la mesure)
    await page.wait_for_function(
        "[...document.querySelectorAll('#themeFond img.imageCuite, #startFond img.imageCuite')].filter(i => i.complete && i.naturalWidth > 0).length === 2",
        timeout=20000,
    )
    resultat = await page.evaluate(
        """(() => { const f = document.getElementById('themeFond'), s = f.querySelector('svg').innerHTML;
      return [/filter=/.test(s), /#ff0000/i.test(s), /3cb44b/i.test(s), f.querySelector('img.imageCuite').src === document.querySelector('#startFond img.imageCuite').src,
              f.querySelector('img.imageCuite').naturalWidth >= 960, typeof Themes.dureeCuisson === 'number']; })()"""
    )
    assert resultat == [False, False, True, True, True, True], f"à plat puis cuit : {resultat}"
    await page.wait_for_timeout(900)
    # la couleur du dessin filtré (vert) est bien dans l'image cuite, au centre de l'écran d'accueil
    vert = await page.evaluate(
        """(async () => { const i = document.querySelector('#themeFond img.imageCuite'), c = document.createElement('canvas');
      c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const [r, g, b] = x.getImageData(c.width / 2, c.height / 2, 1, 1).data; return g > 140 && r < 110 && b < 110; })()"""
    )
    assert vert, "image cuite : le vert du dessin n'est pas au centre"

    # ----- mode léger : l'image cuite masquée, le dessin à plat reste
    resultat = await page.evaluate(
        """(() => { ModeLeger.regler(true); const f = document.getElementById('themeFond');
      const res = [getComputedStyle(f.querySelector('img.imageCuite')).display, !!f.querySelector('svg rect')]; ModeLeger.regler(false); return res; })()"""
    )
    assert resultat == ["none", True], f"mode léger : {resultat}"

    # ----- autre thème (dessin ordinaire : pas d'image) : l'image du thème quitté est rendue (revokeObjectURL),
    # puis, au retour, elle est recalculée ; tant que le thème reste affiché, la même adresse est reprise
    resultat = await page.evaluate(
        """(async () => { const ancienne = document.querySelector('#themeFond img.imageCuite').src;
      Themes.choisir('essai-aquarelle/b'); const sans = !document.querySelector('#themeFond img.imageCuite');
      Themes.choisir('essai-aquarelle/a');
      const debut = Date.now(); let image = null;
      while (Date.now() - debut < 15000) { image = document.querySelector('#themeFond img.imageCuite'); if (image && image.complete && image.naturalWidth > 0) break; await new Promise(r => setTimeout(r, 100)); }
      const nouvelle = image?.src; const revoquee = await fetch(ancienne).then(() => false, () => true); Themes.choisir('essai-aquarelle/a'); await new Promise(r => setTimeout(r, 300));
      return [sans, !!nouvelle, nouvelle !== ancienne, document.querySelector('#themeFond img.imageCuite')?.src === nouvelle, typeof Themes.dureeCuisson === 'number', revoquee]; })()"""
    )
    assert resultat == [True, True, True, True, True, True], f"retour au thème : {resultat}"

    assert not erreurs, f"erreurs JavaScript : {erreurs}"
    print(f"{nom} : aquarelle cuite vérifiée")
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie le thème Aquarelle dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
