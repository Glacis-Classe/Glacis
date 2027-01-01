#!/usr/bin/env python3
"""Imprime en PDF les documents des classes de démonstration : une page HTML de sources/documents, un PDF de dossier/documents.
Chaque classe a les siens : le CP ici, les autres dans leur dossier (cm1-cm2/sources/documents, cm1-cm2/dossier/documents).

    python3 classe-de-demonstration/sources/fabriquer.py            tous les documents
    python3 classe-de-demonstration/sources/fabriquer.py "Lire v"   ceux dont le nom contient ce texte

Chromium imprime la page une fois que charte.js l'a complétée. L'outil s'arrête si une page déborde de sa feuille.
Les PDF sont rangés dans le dépôt : la construction de Glacis les prend tels quels, sans navigateur.
À lancer seulement quand une page change (paquets playwright, fonttools et brotli).
"""
import io
import os
import re
import sys
from functools import lru_cache
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright

ICI = Path(__file__).resolve().parent
CLASSES = [ICI.parent, *(dossier.parent for dossier in sorted(ICI.parent.glob("*/sources")))]
# Rend les pages dont le contenu dépasse la feuille (le pied de page occupe les 12 derniers millimètres).
PAGES_QUI_DEBORDENT = """() => [...document.querySelectorAll(".page")].flatMap((page, rang) => {
  const limite = page.getBoundingClientRect().bottom - 12 * (96 / 25.4);
  const bas = Math.max(...[...page.children].filter(bloc => !bloc.matches(".pied")).map(bloc => bloc.getBoundingClientRect().bottom));
  return bas > limite ? [`page ${rang + 1} : ${Math.round((bas - limite) / (96 / 25.4))} mm de trop`] : [];
})"""


@lru_cache
def police_sans_reglages_d_ecran(chemin):
    """La police sans ses réglages pour les écrans grossiers : l'imprimante n'en a pas l'usage, ils doubleraient le PDF."""
    police = TTFont(chemin)
    options = subset.Options(hinting=False, layout_features=["*"], glyph_names=True, name_IDs=["*"], notdef_outline=True)
    outil = subset.Subsetter(options)
    outil.populate(unicodes=police.getBestCmap())
    outil.subset(police)
    police.flavor = None
    sortie = io.BytesIO()
    police.save(sortie)
    return sortie.getvalue()


def servir_la_police(route):
    """Rend la police allégée à la place du fichier que la page demande."""
    chemin = Path(route.request.url.removeprefix("file://"))
    route.fulfill(body=police_sans_reglages_d_ecran(chemin), content_type="font/ttf")


def destination_de(source):
    """Le PDF d'une page : même matière et même nom, dans le dossier de sa classe."""
    matiere, sources_de_la_classe = source.parent.name, source.parents[2]
    return sources_de_la_classe.parent / "dossier" / "documents" / matiere / f"{source.stem}.pdf"


def imprimer(navigateur, source):
    """Imprime une page HTML ; rend le PDF écrit et ce qui déborde."""
    page = navigateur.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    page.route(re.compile(r"\.(woff2|ttf)$"), servir_la_police)
    page.goto(source.as_uri())
    page.wait_for_selector("html[data-pret]", state="attached", timeout=15000)
    erreurs += page.evaluate(PAGES_QUI_DEBORDENT)
    destination = destination_de(source)
    destination.parent.mkdir(parents=True, exist_ok=True)
    pdf = page.pdf(prefer_css_page_size=True, print_background=True, tagged=False)
    page.close()
    # la date d'impression retirée : la même page donne le même fichier
    destination.write_bytes(re.sub(rb"D:\d{14}\+00'00'", b"D:20261101080000+00'00'", pdf))
    return destination, erreurs


def principal():
    cherche = sys.argv[1] if len(sys.argv) > 1 else ""
    pages = [page for classe in CLASSES for page in sorted((classe / "sources" / "documents").rglob("*.html"))]
    sources = [page for page in pages if cherche in page.stem]
    fautes = 0
    with sync_playwright() as outils:
        navigateur = outils.chromium.launch(executable_path=os.environ.get("CHROME") or None)
        for source in sources:
            destination, erreurs = imprimer(navigateur, source)
            fautes += len(erreurs)
            print(f"{destination.stat().st_size / 1024:6.0f} Ko  {destination.stem}", *erreurs, sep="  ✗ " if erreurs else "")
        navigateur.close()
    sys.exit(1 if fautes else 0)


if __name__ == "__main__":
    principal()
