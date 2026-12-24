"""Recopie le .deb fabriqué par Tauri en y écrivant un numéro que Linux range dans le bon ordre :

    python site/outils/version_deb.py <paquet .deb> <dossier où le recopier>

Tauri écrit le numéro de Glacis tel quel. Or, pour Linux, 6.1.0-beta.3 est plus récent que 6.1.0 : la logithèque
répondrait « déjà installé » à qui passe de la bêta à la version. Le paquet porte donc « 1:6.1.0~beta.3 » : le « ~ »
range une bêta avant sa version, et le « 1: » (l'« époque » de Debian) range les nouveaux paquets après ceux déjà
installés avec l'ancien numéro. Ne jamais retirer ce « 1: » : tout paquet suivant passerait pour plus ancien.
Le nom du fichier et le numéro affiché par Glacis ne changent pas. À lancer avant la signature du paquet.
"""

import re
import subprocess
import sys
import tempfile
from pathlib import Path

from regles import version_linux

EPOQUE = 1
CHAMP_VERSION = re.compile(r"^Version: (\S+)$", re.MULTILINE)


def renumeroter(controle):
    """Le fichier « control » du paquet avec le numéro dans l'ordre de Linux ; refuse un paquet déjà renuméroté."""
    champ = CHAMP_VERSION.search(controle)
    if not champ or ":" in champ[1]:
        sys.exit("numéro du paquet introuvable, ou déjà réécrit")
    return CHAMP_VERSION.sub(f"Version: {EPOQUE}:{version_linux(champ[1])}", controle)


def recopier(paquet, dossier):
    """Écrit dans « dossier » le même paquet, sous le même nom, avec son numéro réécrit ; rend son chemin."""
    destination = dossier / paquet.name
    with tempfile.TemporaryDirectory() as temporaire:
        contenu = Path(temporaire) / "contenu"
        subprocess.run(["dpkg-deb", "--raw-extract", paquet, contenu], check=True)
        controle = contenu / "DEBIAN" / "control"
        controle.write_text(renumeroter(controle.read_text(encoding="utf-8")), encoding="utf-8")
        # xz : lu par toutes les versions de Debian et d'Ubuntu, au contraire de zstd, le choix d'Ubuntu par défaut
        subprocess.run(["dpkg-deb", "--root-owner-group", "-Zxz", "--build", contenu, destination], check=True)
    return destination


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    recopier(Path(sys.argv[1]), Path(sys.argv[2]))
