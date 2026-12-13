"""Captures fixes de l'application (classe de démonstration) et tuiles des outils, dans _travail/captures/.

Usage : python outils/vitrine/captures.py [noms]
    sans nom : accueil, soir, semaine et icones (ce que la page montre) ; les autres (appel, ops, geo, ecriture,
    outils, lignes, minuteur) restent disponibles à la demande.
"""

import asyncio
import json
import re
import sys

from commun import DEMO, TRAVAIL, ouvrir

LARGEUR, HAUTEUR, ECHELLE = 1440, 810, 2  # taille de la fenêtre, échelle des images
SOIR = "=1&t=2026-11-09T16:45"  # la classe de démonstration un lundi à 16 h 45 (le bilan du soir)
PAR_DEFAUT = ["accueil", "soir", "semaine", "icones"]


async def prise(playwright, nom, preparer_la_page, url=None):
    """Ouvre la classe de démonstration, joue `fn`, écrit _travail/captures/<nom>.png ; une erreur est dite, pas levée."""
    navigateur, contexte, page = await ouvrir(playwright, LARGEUR, HAUTEUR, ECHELLE, url=url)
    try:
        await preparer_la_page(page)
        await page.wait_for_timeout(900)
        await page.screenshot(path=str(TRAVAIL / "captures" / f"{nom}.png"))
        print(nom, "ok", page.errs[:2])
    except Exception as e:
        print(nom, "ERR", str(e)[:300])
    await navigateur.close()


async def semaine(page):
    """La semaine dans Préparer."""
    await page.evaluate("Preparer.ouvrir('semaine'),0")
    await page.wait_for_timeout(1500)


async def appel(page):
    """Le panneau de l'appel."""
    await page.evaluate("PanneauAppel.ouvrir(),0")
    await page.wait_for_timeout(1200)


async def rien(page):
    """L'écran tel qu'il s'ouvre (l'Accueil)."""
    await page.wait_for_timeout(500)


async def ops(page):
    """Une opération posée, trois étapes avancées."""
    await page.evaluate("Tableau.ouvrir('ops'),0")
    await page.wait_for_timeout(1200)
    for _ in range(3):
        await page.click("button:has-text('Étape suivante')")
        await page.wait_for_timeout(500)


async def geo(page):
    """Le tableau de géométrie : une règle déplacée, une équerre."""
    await page.evaluate("Store.get('prefs').dockEpingle=true;Tableau.ouvrir('geometrie'),0")
    await page.wait_for_timeout(1200)
    await page.evaluate("document.querySelector('#geo-regle').click()")
    await page.wait_for_timeout(400)
    await page.evaluate("document.querySelector('.geoPalette [data-taille=\"15\"]').click()")
    await page.wait_for_timeout(500)
    await page.mouse.move(720, 440)
    await page.mouse.down()
    await page.mouse.move(800, 600, steps=12)
    await page.mouse.up()
    await page.wait_for_timeout(400)
    await page.evaluate("document.querySelector('#geo-equerre').click()")
    await page.wait_for_timeout(400)
    await page.evaluate("document.querySelector('.geoPalette [data-taille=\"10\"]').click()")
    await page.wait_for_timeout(500)
    await page.mouse.move(40, 300)
    await page.wait_for_timeout(300)


async def ecriture(page):
    """Préparer, l'écriture : une phrase saisie."""
    await page.click('.sbtn:has-text("Préparer")')
    await page.wait_for_timeout(700)
    await page.click('[data-pt="ecriture"]')
    await page.wait_for_timeout(1200)
    await page.locator(".meLi input").nth(0).fill("Le chat dort sur le tapis.")
    await page.wait_for_timeout(600)


async def outils(page):
    """Le menu Outils."""
    await page.evaluate("Outils.ouvrir(),0")
    await page.wait_for_timeout(1500)


async def lignes(page):
    """Le tableau des lignages."""
    await page.evaluate("Tableau.ouvrir('lignes'),0")
    await page.wait_for_timeout(1200)


async def minuteur(page):
    """Le minuteur."""
    await page.evaluate("Minuteur.ouvrir(),0")
    await page.wait_for_timeout(1000)


async def icones(page):
    """Tuiles des outils : relevées dans le menu Outils (nom, couleurs du fond, dessin SVG de outils/icones-illustrees.js),
    pas photographiées ; la page les redessine avec les mêmes règles que Glacis (voir ranger.py)."""
    await page.evaluate("Outils.ouvrir(),0")
    await page.wait_for_timeout(1500)
    releve = await page.evaluate(
        """[...document.querySelectorAll('#p-outils [data-o]')].map(b=>{const t=b.querySelector('.outIllu');if(!t)return null;
      return {o:b.dataset.o,nom:b.querySelector('b').textContent.trim(),g1:t.style.getPropertyValue('--g1').trim(),g2:t.style.getPropertyValue('--g2').trim(),
      dessin:t.querySelector('svg').innerHTML}}).filter(Boolean)"""
    )
    assert releve and all(
        x["g1"] and x["g2"] and x["dessin"] for x in releve
    ), "tuiles des outils introuvables dans le menu Outils"
    assert not any(
        re.search(r"\bid=|url\(#", x["dessin"]) for x in releve
    ), "un dessin porte un identifiant : il ne peut pas être inséré tel quel"
    (TRAVAIL / "captures" / "icones.json").write_text(
        json.dumps(releve, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print("ICONES", len(releve), [x["o"] for x in releve])


CAPTURES = {
    "accueil": rien,
    "semaine": semaine,
    "appel": appel,
    "ops": ops,
    "geo": geo,
    "ecriture": ecriture,
    "outils": outils,
    "lignes": lignes,
    "minuteur": minuteur,
    "icones": icones,
}


async def capturer(noms):
    """Prend les captures nommées, l'une après l'autre (« soir » : l'Accueil à 16 h 45)."""
    from playwright.async_api import async_playwright

    (TRAVAIL / "captures").mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        for nom in noms:
            if nom == "soir":
                await prise(playwright, "soir", rien, url=DEMO + SOIR)
            else:
                await prise(playwright, nom, CAPTURES[nom])


def main():
    """Les captures nommées, ou celles que la page montre."""
    asyncio.run(capturer(sys.argv[1:] or PAR_DEFAUT))


if __name__ == "__main__":
    main()
