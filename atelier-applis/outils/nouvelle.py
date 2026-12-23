"""Crée une nouvelle appli à partir du modèle (_modele/) : sa fiche et son icône dans <appli>/, ses sources et son
construire.py dans _sources/<appli>/.

    python outils/nouvelle.py "Calcul mental"            → calcul-mental/, version 0.1.0
    python outils/nouvelle.py "Calcul mental" calcul     → calcul/

Le nom du dossier devient l'identifiant de l'appli dans Glacis et le nom de son dossier dans « Ma classe/Applis ».
La construction suivante de Glacis la range dans sa page, sans rien changer ailleurs.
"""

import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

ATELIER = Path(__file__).resolve().parent.parent
MODELE = ATELIER / "_modele"
# ce qui va à côté de la fiche ; tout le reste du modèle est une source de l'appli
DE_LA_FICHE = ("appli.json", "icone.svg")
# le script du modèle annonce « Canevas » à ESLint ; dans _sources/ il est déjà déclaré (eslint.config.js)
ANNONCE_DU_CANEVAS = "/* global Canevas */\n"


def identifiant_depuis(texte):
    """Un nom écrit en identifiant de dossier : sans accent, en minuscules, les autres signes changés en tirets."""
    sans_accent = unicodedata.normalize("NFD", texte).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", sans_accent).strip("-")[:41]


def creer(nom, identifiant):
    """Écrit les deux dossiers de la nouvelle appli ; refuse d'écraser ce qui existe."""
    dossier_de_la_fiche = ATELIER / identifiant
    dossier_des_sources = ATELIER / "_sources" / identifiant
    for dossier in (dossier_de_la_fiche, dossier_des_sources):
        if dossier.exists():
            sys.exit(f"le dossier {dossier.relative_to(ATELIER)}/ existe déjà")
    dossier_de_la_fiche.mkdir()
    dossier_des_sources.mkdir()
    for modele in sorted(chemin for chemin in MODELE.iterdir() if chemin.is_file()):
        destination = dossier_de_la_fiche if modele.name in DE_LA_FICHE else dossier_des_sources
        shutil.copy(modele, destination / modele.name)
    script = dossier_des_sources / "appli.js"
    texte = script.read_text(encoding="utf-8").replace(ANNONCE_DU_CANEVAS, "")
    script.write_text(texte, encoding="utf-8", newline="\n")
    chemin_de_la_fiche = dossier_de_la_fiche / "appli.json"
    fiche = json.loads(chemin_de_la_fiche.read_text(encoding="utf-8"))
    fiche["nom"] = nom
    chemin_de_la_fiche.write_text(
        json.dumps(fiche, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )


def main():
    """Lit le nom (et l'identifiant facultatif) demandés, puis crée l'appli."""
    if not 2 <= len(sys.argv) <= 3:
        sys.exit(__doc__)
    nom = sys.argv[1].strip()
    identifiant = identifiant_depuis(sys.argv[2] if len(sys.argv) == 3 else nom)
    if not nom or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", identifiant):
        sys.exit("nom ou identifiant invalide")
    creer(nom, identifiant)
    print(
        f"Appli « {nom} » créée (version 0.1.0). Sources : _sources/{identifiant}/ ; fiche et icône : {identifiant}/.\n"
        f"Construire : python3 atelier-applis/_sources/{identifiant}/construire.py\n"
        f"Pour Glacis, ajouter « appli:{identifiant} » à la ligne « couvre: » d'un chapitre de docs/manuel/chapitres/."
    )


if __name__ == "__main__":
    main()
