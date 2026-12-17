#!/usr/bin/env python3
"""Dessine les images de l'appli « Les sons » : une image WebP par émoji validé dans images_mots.py.

    python3 _sources/les-sons/images.py     # écrit _sources/les-sons/images/<points de code>.webp

Les images viennent de la police Noto Color Emoji (Google, dessins sous licence Apache 2.0, police sous licence SIL OFL
1.1 : textes dans les-sons/licences/). Elles sont enregistrées dans le dépôt : la construction de la page n'a pas besoin
de la police, et donne toujours la même page.
"""

import pathlib
import sys

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:  # la construction de la page n'emploie que nom_fichier() : elle se passe de Pillow
    Image = ImageDraw = ImageFont = None

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from images_mots import IMAGES  # noqa: E402

POLICE = "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf"
COTE = 112  # côté de l’image en pixels (net au vidéoprojecteur, léger dans la page)


def emojis():
    """Toutes les images validées (images_mots.py) : la page n'intègre ensuite que celles qu'elle cite."""
    return sorted(set(IMAGES.values()))


def nom_fichier(emoji):
    """Nom du fichier d'un émoji : ses points de code en hexadécimal, sans le sélecteur de variante."""
    return "_".join("%x" % ord(caractere) for caractere in emoji.replace("\ufe0f", "")) + ".webp"


def dessiner(emoji, police):
    """Dessine un émoji, le recadre sur son contenu et le pose au centre d'un carré transparent."""
    toile = Image.new("RGBA", (320, 160), (0, 0, 0, 0))
    ImageDraw.Draw(toile).text((0, 0), emoji.replace("️", ""), font=police, embedded_color=True)
    cadre = toile.getbbox()
    if not cadre or cadre[2] - cadre[0] > 150:
        sys.exit(f"émoji introuvable dans la police : {emoji!r}")
    image = toile.crop(cadre)
    image.thumbnail((COTE, COTE), Image.LANCZOS)
    carre = Image.new("RGBA", (COTE, COTE), (0, 0, 0, 0))
    carre.paste(image, ((COTE - image.width) // 2, (COTE - image.height) // 2), image)
    return carre


def main():
    """Dessine toutes les images, retire celles qui ne servent plus et affiche le total."""
    police = ImageFont.truetype(POLICE, 109)
    dossier = ICI / "images"
    dossier.mkdir(exist_ok=True)
    attendus = set()
    for emoji in emojis():
        nom = nom_fichier(emoji)
        attendus.add(nom)
        dessiner(emoji, police).save(dossier / nom, "WEBP", quality=70, alpha_quality=50, method=6)
    for vieux in dossier.iterdir():
        if vieux.name not in attendus:
            vieux.unlink()
    poids = sum(fichier.stat().st_size for fichier in dossier.iterdir())
    print(f"{len(attendus)} images, {poids // 1024} Ko")


if __name__ == "__main__":
    main()
