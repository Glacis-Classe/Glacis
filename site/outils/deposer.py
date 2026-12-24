"""Dépose un paquet de version scellé dans la Release GitHub de son étiquette, sans jamais montrer une version incomplète.

    python site/outils/deposer.py <paquet>      # GH_TOKEN (droit contents: write), GITHUB_REPOSITORY et GITHUB_SHA

La Release est d'abord un brouillon, visible du seul projet : les fichiers y sont déposés, retéléchargés, contrôlés avec
leur sceau (outils/sceau.py), et la Release n'est publiée qu'ensuite. Selon ce que GitHub a déjà pour cette étiquette :
  · rien, ou une Release sans fichier (celle qui a servi à créer l'étiquette dans la page Releases) : brouillon, dépôt ;
  · un brouillon laissé par une tentative interrompue : ses fichiers sont remplacés ;
  · une Release publiée avec ses fichiers, scellée pour ce même commit : elle est gardée telle quelle, ce qui permet de
    relancer une publication arrêtée plus loin (mise en ligne du site) ;
  · une Release publiée avec un autre contenu : arrêt. Une version publiée ne se remplace pas, on change de numéro.
"""

import json, os, subprocess, sys, tempfile, time
from pathlib import Path
from regles import canal_de
from releases import gh, telecharger, versions_publiees
from sceau import controler

NOTES = Path(__file__).resolve().parent.parent / "notes"
ESSAIS_DE_RELECTURE = 10
PAUSE_ENTRE_ESSAIS = 3  # secondes


def etat(depot, etiquette):
    """Ce que GitHub a pour cette étiquette : None, ou {isDraft, assets} (gh trouve aussi les brouillons)."""
    commande = ["gh", "release", "view", etiquette, "--repo", depot, "--json", "isDraft,assets"]
    resultat = subprocess.run(commande, capture_output=True, text=True)
    if resultat.returncode == 0:
        return json.loads(resultat.stdout)
    if "release not found" in resultat.stderr:
        return None
    sys.exit(f"lecture de la Release {etiquette} : {resultat.stderr.strip()}")


def relire(depot, etiquette, version):
    """Télécharge les fichiers de la Release, contrôle leur sceau et rend le commit scellé."""
    with tempfile.TemporaryDirectory() as dossier:
        telecharger(depot, etiquette, Path(dossier))
        return controler(dossier, version)


def ouvrir_brouillon(depot, etiquette, version, release):
    """La Release de l'étiquette existe et c'est un brouillon : créée, ou retirée de la vue si elle était publiée vide."""
    if release is None:
        notes = str(NOTES / f"{version}.md")
        titre = f"Glacis {version}"
        gh("release", "create", etiquette, "--repo", depot, "--draft", "--verify-tag", "--title", titre, "-F", notes)
    elif not release["isDraft"]:
        gh("release", "edit", etiquette, "--repo", depot, "--draft=true")


def attendre_la_publication(depot, version):
    """Attend que la liste des Releases montre la version : le site est assemblé juste après d'après cette liste."""
    for _ in range(ESSAIS_DE_RELECTURE):
        if version in versions_publiees(depot):
            return
        time.sleep(PAUSE_ENTRE_ESSAIS)
    sys.exit(f"{version} publiée, mais absente de la liste des Releases : relancer ce travail dans quelques minutes")


def deposer(depot, dossier, commit):
    """Dépose le paquet dans la Release de sa version (voir l'en-tête) ; rend faux si elle était déjà publiée."""
    version = json.loads((dossier / "fiche.json").read_text(encoding="utf-8"))["version"]
    if controler(dossier, version) != commit:
        sys.exit(f"{dossier} n'est pas scellé pour le commit {commit} : rien n'est déposé")
    etiquette = f"v{version}"
    release = etat(depot, etiquette)
    if release and release["assets"] and not release["isDraft"]:
        if relire(depot, etiquette, version) != commit:
            sys.exit(f"{etiquette} est déjà publiée depuis un autre commit : une version publiée ne se remplace pas")
        print(f"{etiquette} déjà publiée depuis ce commit : gardée telle quelle")
        return False
    ouvrir_brouillon(depot, etiquette, version, release)
    fichiers = [str(fichier) for fichier in sorted(dossier.iterdir())]
    gh("release", "upload", etiquette, *fichiers, "--repo", depot, "--clobber")
    if relire(depot, etiquette, version) != commit:
        sys.exit(f"{etiquette} : le brouillon n'est pas celui de ce commit : il n'est pas publié")
    essai = ["--prerelease"] if canal_de(version) == "essai" else []
    gh("release", "edit", etiquette, "--repo", depot, "--draft=false", *essai)
    attendre_la_publication(depot, version)
    print(f"{etiquette} publiée, {len(fichiers)} fichiers relus et contrôlés")
    return True


def main():
    """Dépose le paquet donné dans la Release de sa version."""
    depot, commit = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_SHA")
    if len(sys.argv) != 2 or not depot or not commit:
        sys.exit(__doc__)
    deposer(depot, Path(sys.argv[1]), commit)


if __name__ == "__main__":
    main()
