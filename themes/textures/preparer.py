"""Prépare les textures d'aquarelle des thèmes à partir des images d'origine (hors du dépôt, voir LISEZ-MOI.md).

    python themes/textures/preparer.py DOSSIER_DES_ORIGINAUX

Les originaux (PNG de 2 048 px, plusieurs Mo, nommés comme la texture : papier.png, pigment.png, ciel-hiver.png…)
ne sont pas suivis ; seules les cartes préparées (WebP) le sont.
"""

import sys
from pathlib import Path
import numpy as np
from PIL import Image

ICI = Path(__file__).resolve().parent
ORIGINAUX = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")


def recadrer(image, largeur=1600, hauteur=900):
    """Recadre l'image au centre au rapport largeur / hauteur voulu, puis la met à la taille voulue."""
    largeur_image, hauteur_image = image.size
    hauteur_coupee = round(largeur_image * hauteur / largeur)
    if hauteur_coupee <= hauteur_image:
        haut = (hauteur_image - hauteur_coupee) // 2
        image = image.crop((0, haut, largeur_image, haut + hauteur_coupee))
    return image.resize((largeur, hauteur), Image.LANCZOS)


def eclaircir(image, garde):
    """Rapproche du blanc : garde = part de la couleur conservée (1 = inchangé)."""
    pixels = np.asarray(image.convert("RGB"), dtype=np.float32) / 255
    return Image.fromarray((np.clip(1 - (1 - pixels) * garde, 0, 1) * 255).astype(np.uint8), "RGB")


def preparer_pigment():
    """Pigment : densité (0 = papier, 1 = le plus chargé), en gris, 1280 x 720."""
    luminosite = np.asarray(recadrer(Image.open(ORIGINAUX / "pigment.png").convert("L")), dtype=np.float32) / 255
    bas, haut = np.percentile(luminosite, 1), np.percentile(luminosite, 99.5)
    densite = np.clip((haut - luminosite) / (haut - bas), 0, 1) ** 1.1
    Image.fromarray((densite * 255).astype(np.uint8), "L").resize((1280, 720), Image.LANCZOS).save(
        ICI / "pigment.webp", quality=62
    )


def preparer_papier():
    """Papier : grain deux fois plus fin (réduit de moitié, répété en miroir), normalisé (le plus clair vaut 1), atténué."""
    quart = (
        Image.open(ORIGINAUX / "papier.png").convert("RGB").resize((1024, 1024), Image.LANCZOS).crop((0, 0, 1024, 576))
    )
    mosaique = Image.new("RGB", (2048, 1152))
    mosaique.paste(quart, (0, 0))
    mosaique.paste(quart.transpose(Image.FLIP_LEFT_RIGHT), (1024, 0))
    mosaique.paste(quart.transpose(Image.FLIP_TOP_BOTTOM), (0, 576))
    mosaique.paste(quart.transpose(Image.ROTATE_180), (1024, 576))
    papier = np.asarray(mosaique.resize((1600, 900), Image.LANCZOS), dtype=np.float32) / 255
    papier = np.clip(papier / np.percentile(papier @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32), 99.7), 0, 1)
    papier = 1 - (1 - papier) * 0.5
    Image.fromarray((np.clip(papier, 0, 1) * 255).astype(np.uint8), "RGB").save(ICI / "papier.webp", quality=74)


def preparer_ciels():
    """Ciels et mur (lavis mouillé dans le mouillé), éclaircis pour garder la bande du haut calme."""
    for nom, source, garde, hauteur in (
        ("ciel-hiver", "ciel-hiver", 1, 700),
        ("ciel-village", "ciel-village", 0.62, 700),
        ("ciel-saint-nicolas", "ciel-saint-nicolas", 0.85, 700),
        ("mur-coin-du-feu", "mur-coin-du-feu", 0.55, 900),
        ("ciel-automne", "ciel-automne", 0.9, 700),
    ):
        eclaircir(Image.open(ORIGINAUX / f"{source}.png"), garde).resize((1600, hauteur), Image.LANCZOS).save(
            ICI / f"{nom}.webp", quality=78
        )


preparer_pigment()
preparer_papier()
preparer_ciels()

for fichier in sorted(ICI.glob("*.webp")):
    print(fichier.name, fichier.stat().st_size // 1000, "Ko")
