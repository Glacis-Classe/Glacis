"""Range les médias dans le dépôt du site : films MP4 et leurs affiches, images WebP, tuiles des outils.

Après filmer.py et captures.py. Lit _travail/ et écrit vitrine/films/, vitrine/images/ et les tuiles des outils dans
index.html (entre <!--TUILES--> et <!--/TUILES-->). Retire les films et images que la page ne montre plus.

Usage :
    python outils/vitrine/ranger.py                  tout : films, captures fixes, image de partage, tuiles
    python outils/vitrine/ranger.py appel minuteur   ces films-là seulement (captures et tuiles inchangées)
"""

import html
import json
import re
import shutil
import sys

from commun import TRAVAIL, VITRINE

FILMS = VITRINE / "films"
IMAGES = VITRINE / "images"
# L'affiche de chaque film : l'image prise à cette fraction de sa durée (0 : début, 1 : fin) ; ouverture : sa première
# image, car on la voit sur la vitre avant que le film démarre (vitrine/page.css, .ouvVitre).
AFFICHES = {
    "ouverture": 0,
    "document": 0.98,
    "preparer": 0.98,
    "documents": 0.6,
    "explorer": 0.98,
    "generateurs": 0.98,
    "atelier": 0.98,
    "resultats": 0.98,
    "accueil": 0.98,
    "appel": 0.42,
    "assistant": 0.98,
    "problemes": 0.98,
    "seance": 1,
    "numeration": 0.4,
    "geometrie": 0.98,
    "lignages": 0.45,
    "operations": 0.98,
    "minuteur": 0.5,
    "balancenb": 0.78,
    "droite": 0.74,
    "fractions": 0.78,
    "reglettes": 0.82,
}
FIXES = {"accueil": "accueil", "semaine": "semaine", "soir": "soir"}  # capture -> image de la page


def melange(couleur_a, couleur_b, k):
    """color-mix(in srgb, a k, b), précalculé pour tous les navigateurs : #rrggbb."""
    couleur_a, couleur_b = (
        tuple(int(composante[i : i + 2], 16) for i in (1, 3, 5)) for composante in (couleur_a, couleur_b)
    )
    return "#" + "".join(f"{round(x * k + y * (1 - k)):02x}" for x, y in zip(couleur_a, couleur_b))


def retirer_films_anciens():
    """Retire de vitrine/films/ les films (et affiches) que la page ne montre plus."""
    for fichier in list(FILMS.glob("*.mp4")) + list(FILMS.glob("*.webp")):
        if fichier.stem not in AFFICHES:
            fichier.unlink()


def ranger_films(choix):
    """Copie chaque film fabriqué (ceux de `choix`, ou tous) et écrit son affiche en WebP de 1600 pixels de large."""
    from PIL import Image

    for nom, part in AFFICHES.items():
        if choix and nom not in choix:
            continue
        mp4 = TRAVAIL / "films" / f"{nom}.mp4"
        images = sorted((TRAVAIL / "images" / nom).glob("*.jpg"))
        if not mp4.exists() or not images:
            print("manque", nom)
            continue
        shutil.copyfile(mp4, FILMS / f"{nom}.mp4")
        image = Image.open(images[min(len(images) - 1, round(part * (len(images) - 1)))]).convert("RGB")
        image = image.resize((1600, round(1600 * image.height / image.width / 2) * 2), Image.LANCZOS)
        image.save(FILMS / f"{nom}.webp", quality=80, method=6)
        print(nom, (FILMS / f"{nom}.mp4").stat().st_size // 1024, "Ko")


def ranger_captures():
    """Captures fixes en WebP 1920 × 1080, et l'image de partage (1200 × 630) : l'accueil sur le fond du site."""
    from PIL import Image

    for fichier in IMAGES.glob("*.webp"):  # images retirées de la page
        if fichier.stem not in FIXES.values():
            fichier.unlink()
    for source, destination in FIXES.items():
        image = Image.open(TRAVAIL / "captures" / f"{source}.png").convert("RGB")
        image.resize((1920, 1080), Image.LANCZOS).save(IMAGES / f"{destination}.webp", quality=80, method=6)
    accueil = Image.open(TRAVAIL / "captures" / "accueil.png").convert("RGB").resize((1120, 630), Image.LANCZOS)
    partage = Image.new("RGB", (1200, 630), "#e6edfb")
    partage.paste(accueil, (40, 0))
    partage.save(IMAGES / "partage.jpg", quality=84, optimize=True)


def tuile(outil):
    """Une tuile d'outil de la page : fond aux couleurs de Glacis, dessin SVG relevé dans le menu Outils, nom."""
    style = (
        f"--h:{melange(outil['g1'], '#ffffff', 0.85)};--g2:{outil['g2']};--go:{melange(outil['g2'], '#202b37', 0.4)}"
    )
    return (
        f'\n        <li><span class="tuile" style="{style}">'
        f'<svg viewBox="0 0 64 64" aria-hidden="true">{outil["dessin"]}</svg></span>{html.escape(outil["nom"])}</li>'
    )


def ecrire_tuiles():
    """Tuiles des outils : dessins relevés dans Glacis (captures.py icones), écrits dans index.html entre les repères."""
    releve = TRAVAIL / "captures" / "icones.json"
    if not releve.exists():
        return
    tuiles = json.loads(releve.read_text(encoding="utf-8"))
    liste = "".join(tuile(outil) for outil in tuiles)
    page = VITRINE.parent / "index.html"
    texte = page.read_text(encoding="utf-8")
    texte, n = re.subn(
        r"<!--TUILES-->.*?<!--/TUILES-->",
        lambda correspondance: "<!--TUILES-->" + liste + "\n      <!--/TUILES-->",
        texte,
        flags=re.S,
    )
    assert n == 1, "repères <!--TUILES--> absents de index.html"
    page.write_text(texte, encoding="utf-8")
    for fichier in IMAGES.glob("outil-*.webp"):
        fichier.unlink()  # anciennes tuiles photographiées
    print("tuiles des outils :", len(tuiles))


def bilan(tout):
    """Poids de ce qui est rangé : chaque film (et, après un rangement complet, le total et les images)."""
    if not tout:
        for fichier in sorted(FILMS.glob("*")):
            print(fichier.name, fichier.stat().st_size // 1024, "Ko")
        return
    total = sum(fichier.stat().st_size for fichier in VITRINE.rglob("*") if fichier.is_file())
    print("total", total // 1024, "Ko")
    for fichier in sorted(FILMS.glob("*")) + sorted(IMAGES.glob("*.webp"))[:8]:
        print(fichier.name, fichier.stat().st_size // 1024, "Ko")


def main():
    """Films nommés : eux seuls ; sans nom : films, captures fixes, image de partage et tuiles."""
    choix = sys.argv[1:]
    FILMS.mkdir(parents=True, exist_ok=True)
    IMAGES.mkdir(parents=True, exist_ok=True)
    retirer_films_anciens()
    ranger_films(choix)
    if not choix:
        ranger_captures()
        ecrire_tuiles()
    bilan(tout=not choix)


if __name__ == "__main__":
    main()
