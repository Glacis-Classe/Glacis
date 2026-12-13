"""Aide des tests : rend importables les scripts de outils/ et de outils/vitrine/, même ceux dont le nom a un tiret."""

import importlib.util
import sys
from pathlib import Path

OUTILS = Path(__file__).resolve().parent.parent
RACINE = OUTILS.parent
for dossier in (OUTILS, OUTILS / "vitrine"):
    if str(dossier) not in sys.path:
        sys.path.insert(0, str(dossier))


def charger(chemin):
    """Charge un script de outils/ par son chemin (« signer-appli.py ») comme un module, sans lancer son main()."""
    fichier = OUTILS / chemin
    nom = fichier.stem.replace("-", "_")
    if nom in sys.modules:
        return sys.modules[nom]
    spec = importlib.util.spec_from_file_location(nom, fichier)
    module = importlib.util.module_from_spec(spec)
    sys.modules[nom] = module
    spec.loader.exec_module(module)
    return module
