"""Prépare la version en ligne de démonstration pour la publication (https://glacis-classe.fr/essayer/) :

    python3 build/publier-en-ligne.py

Construit la version en ligne (python3 build/construire.py --en-ligne : dist/en-ligne/index.html et ses aperçus), puis
la contrôle : refus si un aperçu manque (python3 build/manuel.py --apercus prend les captures) ou si la page n'est pas
marquée « en-ligne ». La page est construite sans config/classe.local.json : aucun prénom d'élève.
Rien n'est envoyé ici : l'action « Publier » (.github/workflows/publier.yml) met dist/en-ligne/ dans le paquet de
chaque version, bêtas comprises (site/outils/paquet.py) ; le site sert dans essayer/ celle de la version la plus récente.
"""

import subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
EN_LIGNE = RACINE / "dist" / "en-ligne"
MARQUE_EN_LIGNE = b'<meta name="glacis-publication" content="en-ligne">'


def construire():
    """Construit la version en ligne ; refuse si un aperçu manque (sa capture n'a pas été prise)."""
    sortie = subprocess.run(
        [sys.executable, str(RACINE / "build" / "construire.py"), "--en-ligne"],
        capture_output=True,
        text=True,
    )
    print(sortie.stdout.strip())
    if sortie.returncode != 0:
        sys.exit(sortie.stderr.strip() or "construction refusée")
    if "Captures absentes" in sortie.stdout:
        sys.exit("Aperçus incomplets : lancer python3 build/manuel.py --apercus, puis recommencer.")


def main():
    """Construit la version en ligne et la contrôle."""
    construire()
    page = (EN_LIGNE / "index.html").read_bytes()
    if MARQUE_EN_LIGNE not in page:
        sys.exit("La page construite n'est pas la version en ligne (balise glacis-publication).")
    nombre_apercus = len(list((EN_LIGNE / "apercus").glob("*.jpg")))
    print(f"dist/en-ligne/ prête : index.html ({len(page) // 1024} Ko) et {nombre_apercus} aperçu(s).")


if __name__ == "__main__":
    main()
