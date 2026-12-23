"""Filme la vraie application, image par image, dans sa classe de démonstration (prénoms fictifs).

L'horloge de la page est pilotée (30 images par seconde) : le film est fluide quel que soit le poste qui le fabrique.
Le moteur est dans film.py, les vingt et un scénarios dans scenarios.py (voir LISEZ-MOI.md).

Usage :
    python outils/vitrine/filmer.py                    les vingt et un films (environ 4 min chacun)
    python outils/vitrine/filmer.py appel minuteur     ces films-là
    python outils/vitrine/filmer.py --liste            les noms des films
    BROUILLON=1 python outils/vitrine/filmer.py appel  une image sur dix, pour régler un scénario
"""

import argparse
import asyncio

from scenarios import FILMS


def main():
    """Lit les noms demandés et tourne chaque film, l'un après l'autre."""
    analyse = argparse.ArgumentParser(description="Filme la vraie application (voir l'en-tête du fichier).")
    analyse.add_argument("films", nargs="*", metavar="FILM", help="noms des films (tous si aucun)")
    analyse.add_argument("--liste", action="store_true", help="affiche les noms des films")
    options = analyse.parse_args()
    if options.liste:
        print(" ".join(FILMS))
        return
    inconnus = [nom for nom in options.films if nom not in FILMS]
    if inconnus:
        analyse.error(f"films inconnus : {' '.join(inconnus)} (connus : {' '.join(FILMS)})")
    for nom in options.films or FILMS:
        asyncio.run(FILMS[nom]())


if __name__ == "__main__":
    main()
