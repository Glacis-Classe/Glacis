#!/usr/bin/env python3
"""Construit l'appli de ce dossier : une seule page <appli>/index.html, autonome (canevas commun des applis, styles,
script et police Glacis Lecture intégrés), pour qu'elle marche aussi bien dans Glacis que copiée seule.

    python3 _sources/<appli>/construire.py            # écrit <appli>/index.html et <appli>/licences/
    python3 _sources/<appli>/construire.py --verifier # échoue si la page n'est pas à jour

Le nom du dossier est l'identifiant de l'appli. La construction est reproductible : mêmes sources, même page.
"""

import base64
import html
import json
import pathlib
import re
import sys

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
APPLI = RACINE / ICI.name
CANEVAS = RACINE / "_canevas"
# les fichiers du script de l'appli, dans l'ordre où ils sont posés dans la page : ils forment UN seul script
PARTIES = ["appli.js"]
LICENCES = {
    "GPL-3.0.txt": RACINE / "_sources" / "echecs" / "licences" / "GPL-3.0.txt",
    "Glacis-Lecture-OFL.txt": CANEVAS / "polices" / "LICENCE-Glacis-Lecture.txt",
    "Glacis-Lecture-FONTLOG.txt": CANEVAS / "polices" / "FONTLOG-Glacis-Lecture.txt",
}


def lire(chemin):
    """Le texte d'un fichier en UTF-8."""
    return chemin.read_text(encoding="utf-8")


def police(poids):
    """La déclaration CSS de la police Glacis Lecture d'un poids donné, écrite dans la page (rien à télécharger)."""
    donnees = base64.b64encode((CANEVAS / "polices" / f"glacis-lecture-{poids}.woff2").read_bytes()).decode("ascii")
    return (
        f'@font-face{{font-family:"Glacis Lecture";font-weight:{poids};font-style:normal;'
        f'src:url(data:font/woff2;base64,{donnees}) format("woff2")}}'
    )


def script_de_appli():
    """Les fichiers du script mis bout à bout dans une fonction immédiate : rien ne sort de la page."""
    corps = "\n".join(lire(ICI / nom).strip() for nom in PARTIES)
    return '(() => {\n"use strict";\n' + corps + "\n})();"


def construire():
    """La page entière : le modèle page.html, ses marqueurs @@…@@ remplacés."""
    fiche = json.loads(lire(APPLI / "appli.json"))
    morceaux = {
        "NOM": html.escape(fiche["nom"]),
        "VERSION": fiche["version"],
        "CANEVASCSS": "\n".join([police(400), police(700), lire(CANEVAS / "canevas.css").strip()]),
        "CSS": lire(ICI / "appli.css").strip(),
        "CANEVASJS": lire(CANEVAS / "canevas.js").strip(),
        "APPLI": script_de_appli(),
    }
    for cle in ("CANEVASJS", "APPLI"):
        if re.search(r"</script", morceaux[cle], re.IGNORECASE):
            sys.exit(f"{cle} contient « </script » : la page serait coupée.")
    return re.sub(r"@@([A-Z]+)@@", lambda marqueur: morceaux[marqueur.group(1)], lire(ICI / "page.html"))


def main():
    """Écrit la page et ses licences, ou dit seulement si la page est à jour (--verifier)."""
    page = construire()
    cible, dossier_des_licences = APPLI / "index.html", APPLI / "licences"
    if "--verifier" in sys.argv:
        a_jour = cible.exists() and lire(cible) == page
        print(f"{ICI.name}/index.html " + ("à jour" if a_jour else "n'est PAS à jour : relancer construire.py"))
        sys.exit(0 if a_jour else 1)
    cible.write_text(page, encoding="utf-8", newline="\n")
    dossier_des_licences.mkdir(exist_ok=True)
    for nom, source in LICENCES.items():
        (dossier_des_licences / nom).write_text(lire(source), encoding="utf-8", newline="\n")
    print(f"{ICI.name}/index.html écrit ({len(page.encode('utf-8')) // 1024} Ko)")


if __name__ == "__main__":
    main()
