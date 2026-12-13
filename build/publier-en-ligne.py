"""Dépose la version en ligne de démonstration dans le dépôt du site (« ma-classe-versions »), dossier essayer/.

    python3 build/publier-en-ligne.py <dossier du dépôt ma-classe-versions>

Construit d'abord la version en ligne (python3 build/construire.py --en-ligne : dist/en-ligne/index.html et ses
aperçus), puis remplace <dépôt>/essayer/ par une copie de dist/en-ligne/. Le site la sert à l'adresse
https://glacis-classe.fr/essayer/ (lien « Essayer en ligne » du bandeau de la page de présentation).
Rien n'est envoyé ni publié ici : le dépôt du site publie lui-même lors d'un envoi sur sa branche main, et seulement
sur une décision explicite du responsable du projet.
Garde : refus si un aperçu manque (python3 build/manuel.py prend les captures), si la page n'est pas marquée « en-ligne »
ou si elle contient des prénoms (même contrôle que build/publier-version.py).
"""

import importlib.util, shutil, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
EN_LIGNE = RACINE / "dist" / "en-ligne"
MARQUE_EN_LIGNE = b'<meta name="glacis-publication" content="en-ligne">'


def controle_des_prenoms():
    """La fonction sans_eleves de build/publier-version.py (son nom de fichier ne s'importe pas tel quel)."""
    chemin = RACINE / "build" / "publier-version.py"
    specification = importlib.util.spec_from_file_location("publier_version", chemin)
    module = importlib.util.module_from_spec(specification)
    specification.loader.exec_module(module)
    return module.sans_eleves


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
        sys.exit("Aperçus incomplets : lancer python3 build/manuel.py, puis recommencer.")


def main():
    """Vérifie le dépôt du site, construit la version en ligne, la contrôle, puis la copie dans <dépôt>/essayer/."""
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    depot = Path(sys.argv[1]).resolve()
    if not (depot / "outils" / "signer.py").is_file():
        sys.exit(f"{depot} n'est pas le dépôt du site (outils/signer.py absent)")
    construire()
    page = (EN_LIGNE / "index.html").read_bytes()
    if MARQUE_EN_LIGNE not in page:
        sys.exit("La page construite n'est pas la version en ligne (balise glacis-publication).")
    controle_des_prenoms()("essayer/index.html", page)
    cible = depot / "essayer"
    shutil.rmtree(cible, ignore_errors=True)
    shutil.copytree(EN_LIGNE, cible)
    nombre_apercus = len(list((cible / "apercus").glob("*.jpg")))
    print(f"{cible} : index.html ({len(page) // 1024} Ko) et {nombre_apercus} aperçu(s) déposés ; rien n'est publié.")


if __name__ == "__main__":
    main()
