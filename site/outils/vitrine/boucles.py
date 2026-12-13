"""Boucles courtes des outils (section « les outils » de la page de présentation) : un geste par boucle, découpé dans
un film déjà rangé dans vitrine/films/ (outils/vitrine/filmer.py puis ranger.py), recadré sur l'outil, avec un fondu
d'entrée et de sortie couleur papier pour que la boucle reprenne sans à-coup. Écrit vitrine/boucles/<nom>.mp4 (H.264,
sans son) et son affiche <nom>.webp (l'état final du geste, montrée sans script et en mouvements réduits).

Usage : python outils/vitrine/boucles.py [nom …]   (sans nom : toutes les boucles)
À relancer quand le film d'origine change ; vérifier le cadrage sur les affiches.
"""

import subprocess
import sys
from pathlib import Path
from typing import NamedTuple

ICI = Path(__file__).resolve().parents[2]
FILMS = ICI / "vitrine" / "films"
SORTIE = ICI / "vitrine" / "boucles"
PAPIER = "0xfcfaf4"
FONDU = 0.35  # durée du fondu d'entrée et de sortie, en secondes


class Boucle(NamedTuple):
    """Un geste découpé dans un film : la zone recadrée (dans le film de 1600 × 900), sa taille finale, son début et
    sa fin en secondes."""

    film: str
    x: int
    y: int
    largeur: int
    hauteur: int
    taille: tuple
    debut: float
    fin: float


BOUCLES = {
    # un poids sur le 2, puis sur le 4 : 6 = 2 + 4
    "balancenb": Boucle("balancenb", 316, 165, 969, 545, (960, 540), 7.0, 13.0),
    # 10, puis 6 et 4 aimantées dessous
    "reglettes": Boucle("reglettes", 225, 141, 1080, 608, (960, 540), 4.0, 10.5),
    # trois quarts en bande, en disque, deux quarts
    "fractions": Boucle("fractions", 288, 196, 1000, 562, (960, 540), 2.5, 9.5),
    # bonds de 4 à 10, puis de 10 à 13
    "droite": Boucle("droite", 145, 276, 1300, 381, (1200, 352), 4.5, 10.5),
}


def ffmpeg(*arguments):
    """Lance ffmpeg en silence ; arrête tout s'il échoue."""
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *arguments], check=True)


def filtres(boucle_choisie):
    """Recadrage et mise à l'échelle de la boucle, puis la même chaîne avec les fondus couleur papier."""
    cadre = f"crop={boucle_choisie.largeur}:{boucle_choisie.hauteur}:{boucle_choisie.x}:{boucle_choisie.y},scale={boucle_choisie.taille[0]}:{boucle_choisie.taille[1]}:flags=lanczos"
    duree = boucle_choisie.fin - boucle_choisie.debut
    fondus = f"fade=t=in:st=0:d={FONDU}:color={PAPIER},fade=t=out:st={duree - FONDU:.2f}:d={FONDU}:color={PAPIER}"
    return cadre, f"{cadre},{fondus}"


def boucle(nom):
    """Écrit vitrine/boucles/<nom>.mp4 et son affiche <nom>.webp (l'image prise une demi-seconde avant la fin)."""
    boucle_choisie = BOUCLES[nom]
    film, debut, duree = boucle_choisie.film, boucle_choisie.debut, boucle_choisie.fin - boucle_choisie.debut
    cadre, avec_fondus = filtres(boucle_choisie)
    SORTIE.mkdir(exist_ok=True)
    # étape 1 : le geste est découpé dans le film, recadré sur l'outil, avec des fondus couleur papier
    ffmpeg(
        "-ss",
        str(debut),
        "-t",
        str(duree),
        "-i",
        str(FILMS / f"{film}.mp4"),
        "-vf",
        avec_fondus,
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "27",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(SORTIE / f"{nom}.mp4"),
    )
    # étape 2 : l'affiche est l'image prise une demi-seconde avant la fin, recadrée de la même façon
    ffmpeg(
        "-ss",
        str(boucle_choisie.fin - 0.5),
        "-i",
        str(FILMS / f"{film}.mp4"),
        "-frames:v",
        "1",
        "-vf",
        cadre,
        "-c:v",
        "libwebp",
        "-quality",
        "82",
        str(SORTIE / f"{nom}.webp"),
    )
    # étape 3 : les poids obtenus, à surveiller (une boucle doit rester légère)
    print(
        f"{nom} : {(SORTIE / f'{nom}.mp4').stat().st_size // 1024} Ko, affiche {(SORTIE / f'{nom}.webp').stat().st_size // 1024} Ko"
    )


def main():
    """Les boucles nommées (toutes si aucun nom)."""
    for nom in sys.argv[1:] or BOUCLES:
        boucle(nom)


if __name__ == "__main__":
    main()
