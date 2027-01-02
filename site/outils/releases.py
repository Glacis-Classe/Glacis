"""Télécharge les paquets des versions en ligne depuis les Releases GitHub du dépôt : la dernière version stable, et la
dernière pré-version si elle est plus récente que la stable (sinon le canal d'essai annonce la stable).

    python site/outils/releases.py <dossier>            # écrit <dossier>/stable/ et, s'il y a lieu, <dossier>/essai/
    python site/outils/releases.py --retirer 6.2.2      # retire une version : sa Release redevient un brouillon

Une Release compte si son étiquette est un numéro « vX.Y.Z » (ou « vX.Y.Z-beta.N », « vX.Y.Z-rc.N ») et si elle n'est
pas un brouillon. Il faut l'outil gh et GH_TOKEN (le jeton de l'action suffit : le dépôt est public).
Chaque version téléchargée est contrôlée avec son sceau (outils/sceau.py) : un fichier changé depuis sa publication arrête
tout. Les fichiers sont ensuite rangés par outils/assembler.py.
Retirer une version (docs/PUBLICATION.md § 1) ne supprime rien : le site, reconstruit ensuite, annonce la version d'avant.
"""

import json, os, re, subprocess, sys
from pathlib import Path
from regles import canal_de, ordre_version
from sceau import controler

ETIQUETTE = re.compile(r"^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?)$")


def gh(*arguments):
    """Lance gh et rend sa sortie ; arrête tout s'il échoue."""
    resultat = subprocess.run(["gh", *arguments], capture_output=True, text=True)
    if resultat.returncode:
        sys.exit(f"gh {' '.join(arguments)} : {resultat.stderr.strip()}")
    return resultat.stdout


def versions_du_depot(depot, brouillons=False):
    """Les Releases publiées du dépôt (ou seulement ses brouillons) : {version: étiquette}, d'après leur étiquette."""
    trouvees, page = {}, 1
    while True:
        lot = json.loads(gh("api", f"repos/{depot}/releases?per_page=100&page={page}"))
        for release in lot:
            correspondance = ETIQUETTE.match(release["tag_name"])
            if correspondance and release["draft"] == brouillons:
                trouvees[correspondance.group(1)] = release["tag_name"]
        if len(lot) < 100:
            return trouvees
        page += 1


def choisir(versions):
    """{canal: version} : la dernière stable, et la dernière pré-version si elle la dépasse."""
    stables = sorted((v for v in versions if canal_de(v) == "stable"), key=ordre_version)
    essais = sorted((v for v in versions if canal_de(v) == "essai"), key=ordre_version)
    choix = {}
    if stables:
        choix["stable"] = stables[-1]
    if essais and (not stables or ordre_version(essais[-1]) > ordre_version(stables[-1])):
        choix["essai"] = essais[-1]
    return choix


def retirer(depot, version):
    """La Release de la version redevient un brouillon, et le site l'ignore ; sans effet si c'est déjà fait (relance)."""
    if version in versions_du_depot(depot, brouillons=True):
        return print(f"{version} est déjà retirée")
    versions = versions_du_depot(depot)
    if version not in choisir(versions).values():
        sys.exit(f"{version} n'est pas en ligne (en ligne : {', '.join(choisir(versions).values())})")
    restantes = choisir([autre for autre in versions if autre != version])
    if "stable" not in restantes:
        sys.exit(f"{version} est la seule version stable : rien ne pourrait la remplacer")
    gh("release", "edit", versions[version], "--repo", depot, "--draft=true")
    print(f"{version} est retirée ; le site annoncera : {restantes}")


def telecharger(depot, etiquette, dossier):
    """Télécharge dans le dossier tous les fichiers d'une Release (publiée ou en brouillon)."""
    dossier.mkdir(parents=True, exist_ok=True)
    gh("release", "download", etiquette, "--repo", depot, "--dir", str(dossier), "--clobber")


def main():
    """Choisit les versions en ligne, télécharge leurs fichiers et contrôle chaque version."""
    if len(sys.argv) != (3 if sys.argv[1:2] == ["--retirer"] else 2):
        sys.exit(__doc__)
    depot = os.environ.get("GITHUB_REPOSITORY") or sys.exit(
        "GITHUB_REPOSITORY absent (nom du dépôt : organisation/nom)"
    )
    if sys.argv[1] == "--retirer":
        return retirer(depot, sys.argv[2].removeprefix("v"))
    versions = versions_du_depot(depot)
    choix = choisir(versions)
    if "stable" not in choix:
        print("::warning::aucune version stable dans les Releases : seuls les essais sont en ligne")
    for canal, version in choix.items():
        dossier = Path(sys.argv[1]) / canal
        telecharger(depot, versions[version], dossier)
        controler(dossier, version)
        print(f"{canal} : {version} téléchargée ({', '.join(sorted(x.name for x in dossier.iterdir()))})")


if __name__ == "__main__":
    main()
