"""Réglages communs aux outils de la vitrine (voir LISEZ-MOI.md) : où est la page de Glacis, où travailler, comment
ouvrir la page dans Chromium.

Ce module n'emploie que la bibliothèque standard : Playwright n'est chargé que par les fonctions qui ouvrent un
navigateur (les tests de outils/tests/ le lisent sans rien installer).
"""

import os
import pathlib

RACINE = pathlib.Path(__file__).resolve().parents[2]
TRAVAIL = pathlib.Path(__file__).resolve().parent / "_travail"  # images intermédiaires, ignoré par Git
VITRINE = RACINE / "vitrine"  # ce que le site publie
CHROME = os.environ.get("CHROME")  # chemin d'un Chromium particulier (facultatif)
# Noms de Glacis rendus accessibles dans la page (window.Glacis) : injecté avant le chargement (voir vitrine.js).
NOMS_DE_GLACIS = pathlib.Path(__file__).resolve().parent / "vitrine.js"
CACHE = "#demoRuban{display:none!important}"  # le ruban de la démonstration reste hors champ
ARGS = ["--allow-file-access-from-files", "--force-color-profile=srgb", "--lang=fr-FR"]


def page_de_glacis():
    """La page de Glacis à ouvrir : GLACIS_PAGE (une page construite ailleurs, avant publication), sinon la page
    publiée sur le canal stable, sinon celle du canal d'essai, sinon dist/Glacis.html ; None s'il n'y en a aucune."""
    if os.environ.get("GLACIS_PAGE"):
        return pathlib.Path(os.environ["GLACIS_PAGE"]).resolve()
    for canal in ("stable", "essai"):
        chemin = RACINE / canal / "Glacis.html"
        if chemin.is_file():
            return chemin
    construite = RACINE.parent / "dist" / "Glacis.html"  # la page construite par python3 build/construire.py
    return construite if construite.is_file() else None


_page = page_de_glacis()
PAGE = _page.as_uri() if _page else None
DEMO = PAGE and PAGE + "?classe-demo"  # classe de démonstration : prénoms fictifs, rien d'enregistré


def lancer(playwright, echelle=1):
    """Lance Chromium (celui de CHROME s'il est donné) avec les réglages communs : fichiers locaux, couleurs sRGB.

    `echelle` est celle des images (`device_scale_factor`) : sans elle, une liste déroulante ouverte n'est pas dessinée.
    """
    arguments = [*ARGS, f"--force-device-scale-factor={echelle}"]
    if CHROME:
        return playwright.chromium.launch(executable_path=CHROME, args=arguments)
    return playwright.chromium.launch(args=arguments)


async def preparer_contexte(contexte):
    """Un contexte de navigateur prêt pour Glacis : ses noms sont accessibles dans chaque page (vitrine.js)."""
    await contexte.add_init_script(path=str(NOMS_DE_GLACIS))
    return contexte


async def ouvrir(playwright, w=1440, h=810, dsf=1, url=None, **options):
    """Ouvre la classe de démonstration (ou `url`) dans une fenêtre de w × h, échelle `dsf` ; le ruban est caché.

    Renvoie le navigateur, le contexte et la page ; la page note ses erreurs dans `page.errs`.
    """
    navigateur = await lancer(playwright, dsf)
    contexte = await navigateur.new_context(viewport={"width": w, "height": h}, device_scale_factor=dsf, **options)
    await preparer_contexte(contexte)
    page = await contexte.new_page()
    page.errs = []
    page.on("pageerror", lambda e: page.errs.append(str(e)))
    await page.goto(url or DEMO)
    await page.wait_for_timeout(2200)
    await page.add_style_tag(content=CACHE)
    return navigateur, contexte, page
