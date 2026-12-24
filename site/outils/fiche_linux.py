"""Écrit la fiche de Glacis pour les logithèques de Linux (« Logiciels » de Zorin OS et d'Ubuntu) :

    python site/outils/fiche_linux.py

Reprend tauri/linux/fr.glacis_classe.glacis.metainfo.xml (textes, licence, public) et y ajoute la version de
src/coeur/version.js : numéro, date du jour et nouveautés de site/notes/<version>.md. Le résultat va dans
tauri/linux/fabrique/, d'où tauri.linux.conf.json le met dans le paquet .deb. Appelé par build/construire-appli.py.
"""

import datetime
import xml.etree.ElementTree as ET

from paquet import RACINE, SITE, lire_notes, version_du_code
from regles import canal_de, version_linux

LINUX = RACINE / "tauri" / "linux"
NOM = "fr.glacis_classe.glacis.metainfo.xml"


def completer(modele, version, notes, jour):
    """Le modèle de fiche avec la version, publiée le « jour » (AAAA-MM-JJ), et ses notes (une par paragraphe)."""
    fiche = ET.fromstring(modele)
    genre = "stable" if canal_de(version) == "stable" else "development"
    publiee = ET.SubElement(fiche.find("releases"), "release", version=version_linux(version), date=jour, type=genre)
    if notes:
        description = ET.SubElement(publiee, "description")
        for note in notes:
            ET.SubElement(description, "p").text = note
    ET.indent(fiche)
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(fiche, encoding="unicode") + "\n"


def ecrire():
    """Écrit la fiche de la version en cours ; sans nouveautés si ses notes ne sont pas encore écrites (essai local)."""
    version = version_du_code()
    notes = lire_notes(version)[1] if (SITE / "notes" / f"{version}.md").is_file() else []
    modele = (LINUX / NOM).read_text(encoding="utf-8")
    fiche = LINUX / "fabrique" / NOM
    fiche.parent.mkdir(exist_ok=True)
    fiche.write_text(completer(modele, version, notes, datetime.date.today().isoformat()), encoding="utf-8")
    print(f"Fiche pour les logithèques de Linux : {fiche.relative_to(RACINE)}")


if __name__ == "__main__":
    ecrire()
