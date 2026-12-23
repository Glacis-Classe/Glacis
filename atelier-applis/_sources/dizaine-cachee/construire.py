#!/usr/bin/env python3
"""Construit l'appli « La dizaine cachée » : une seule page dizaine-cachee/index.html, autonome (canevas commun des applis,
styles, script et police Glacis Lecture intégrés), pour qu'elle marche aussi bien dans Glacis que copiée seule.

    python3 _sources/dizaine-cachee/construire.py            # écrit dizaine-cachee/index.html et dizaine-cachee/licences/
    python3 _sources/dizaine-cachee/construire.py --verifier # échoue si la page n'est pas à jour

La construction est reproductible : mêmes sources, même page.
"""
import base64
import json
import pathlib
import re
import sys

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
APPLI = RACINE / "dizaine-cachee"
CANEVAS = RACINE / "_canevas"


def lire(chemin):
    return chemin.read_text(encoding="utf-8")


# les fichiers du script de l'appli, dans l'ordre où ils sont posés dans la page : ils forment UN seul script
PARTIES = ["dizaine.js", "dizaine-etat.js", "dizaine-questions.js", "dizaine-manipuler.js"]


def script_de_appli():
    """Le script de l'appli : ses fichiers, mis bout à bout dans une fonction immédiate (un nom écrit dans l'un est connu
    des autres, et rien ne sort de la page)."""
    corps = "\n".join(lire(ICI / nom).strip() for nom in PARTIES)
    return '(() => {\n"use strict";\n' + corps + "\n})();"


def construire():
    fiche = json.loads(lire(APPLI / "appli.json"))
    css = lire(ICI / "dizaine.css")
    for poids in ("400", "700"):
        css = css.replace(f"@@LECTURE{poids}@@", base64.b64encode((CANEVAS / "polices" / f"glacis-lecture-{poids}.woff2").read_bytes()).decode("ascii"))
    icone = lire(APPLI / "icone.svg").strip().replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg aria-hidden="true"', 1)
    morceaux = {"VERSION": fiche["version"], "CANEVASCSS": lire(CANEVAS / "canevas.css").strip(), "CSS": css.strip(), "ICONE": icone,
                "CANEVASJS": lire(CANEVAS / "canevas.js").strip(), "APPLI": script_de_appli()}
    for cle in ("CANEVASJS", "APPLI"):
        if re.search(r"</script", morceaux[cle], re.I):
            sys.exit(f"{cle} contient « </script » : la page serait coupée.")
    page = re.sub(r"@@([A-Z0-9]+)@@", lambda m: morceaux[m.group(1)], lire(ICI / "page.html"))
    if re.findall(r"@@[A-Z0-9]+@@", page):
        sys.exit("Marqueurs non remplacés")
    if re.search(r"speechSynthesis", page):
        sys.exit("Aucune voix de synthèse dans les applis.")
    return page


LICENCES = {"GPL-3.0.txt": RACINE / "_sources" / "echecs" / "licences" / "GPL-3.0.txt",
            "Glacis-Lecture-OFL.txt": CANEVAS / "polices" / "LICENCE-Glacis-Lecture.txt",
            "Glacis-Lecture-FONTLOG.txt": CANEVAS / "polices" / "FONTLOG-Glacis-Lecture.txt"}


def main():
    page = construire()
    cible, dossier = APPLI / "index.html", APPLI / "licences"
    licences = {nom: lire(source) for nom, source in LICENCES.items()}
    if "--verifier" in sys.argv:
        ok = cible.exists() and lire(cible) == page and dossier.is_dir() and sorted(p.name for p in dossier.iterdir()) == sorted(licences)
        ok = ok and all(lire(dossier / nom) == texte for nom, texte in licences.items())
        print("dizaine-cachee/index.html à jour" if ok else "dizaine-cachee/index.html n'est PAS à jour : relancer construire.py")
        sys.exit(0 if ok else 1)
    cible.write_text(page, encoding="utf-8", newline="\n")
    dossier.mkdir(exist_ok=True)
    for vieux in dossier.iterdir():
        if vieux.name not in licences: vieux.unlink()
    for nom, texte in licences.items():
        (dossier / nom).write_text(texte, encoding="utf-8", newline="\n")
    print(f"dizaine-cachee/index.html écrit ({len(page.encode('utf-8')) // 1024} Ko, version {json.loads(lire(APPLI / 'appli.json'))['version']})")


if __name__ == "__main__":
    main()
