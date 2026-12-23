#!/usr/bin/env python3
"""Construit l'appli « Échecs » : une seule page echecs/index.html, autonome (styles, scripts et police Glacis
Lecture intégrés), pour qu'elle marche aussi bien servie par Glacis que copiée seule dans un navigateur.

    python3 _sources/echecs/construire.py          # écrit echecs/index.html et echecs/licences/ (GPL de l'appli, licence et journal de la police)
    python3 _sources/echecs/construire.py --verifier  # échoue si echecs/index.html n'est pas à jour

La construction est reproductible : mêmes sources, même page (aucune date, aucun hasard).
"""
import base64
import json
import pathlib
import re
import sys

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
APPLI = RACINE / "echecs"


def lire(nom):
    return (ICI / nom).read_text(encoding="utf-8")


# les fichiers de l'appli (hors le moteur et le robot, posés avant), dans l'ordre où ils sont posés dans la page
PARTIES = ["echecs.js", "echecs-plateau.js", "echecs-souris.js", "echecs-composer.js", "echecs-adversaire.js"]


def script_de_appli():
    """Le script de l'appli : ses fichiers, mis bout à bout (un nom écrit dans l'un est connu des autres)."""
    return "\n".join(lire(nom).strip() for nom in PARTIES)


def construire():
    fiche = json.loads((APPLI / "appli.json").read_text(encoding="utf-8"))
    css = lire("echecs.css")
    for poids in ("400", "700"):
        police = (ICI / "polices" / f"glacis-lecture-{poids}.woff2").read_bytes()
        css = css.replace(f"@@LECTURE{poids}@@", base64.b64encode(police).decode("ascii"))
    icone = (APPLI / "icone.svg").read_text(encoding="utf-8").strip()
    icone = icone.replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg aria-hidden="true"', 1)
    canevas = RACINE / "_canevas"
    morceaux = {
        "CANEVASCSS": (canevas / "canevas.css").read_text(encoding="utf-8").strip(),
        "CANEVASJS": (canevas / "canevas.js").read_text(encoding="utf-8").strip(),
        "VERSION": fiche["version"],
        "CSS": css.strip(),
        "ICONE": icone,
        "REGLES": lire("regles.js").strip(),
        "ROBOT": lire("robot.js").strip(),
        "APPLI": script_de_appli(),
    }
    for cle in ("CANEVASJS", "REGLES", "ROBOT", "APPLI"):
        if re.search(r"</script", morceaux[cle], re.I):
            sys.exit(f"{cle} contient « </script » : la page serait coupée.")
    page = re.sub(r"@@([A-Z]+)@@", lambda m: morceaux[m.group(1)], lire("page.html"))
    reste = re.findall(r"@@[A-Z0-9]+@@", page)
    if reste:
        sys.exit(f"Marqueurs non remplacés : {reste}")
    return page


# fichiers de licence livrés avec l'appli (echecs/licences/) : la GPL de l'appli ; la licence OFL de la police et son
# journal des modifications (Glacis Lecture est une version réduite et renommée d'Andika : la licence les demande)
LICENCES = {"GPL-3.0.txt": ICI / "licences" / "GPL-3.0.txt",
            "Glacis-Lecture-OFL.txt": ICI / "polices" / "LICENCE-Glacis-Lecture.txt",
            "Glacis-Lecture-FONTLOG.txt": ICI / "polices" / "FONTLOG-Glacis-Lecture.txt"}


def main():
    page = construire()
    cible = APPLI / "index.html"
    licences = {nom: source.read_text(encoding="utf-8") for nom, source in LICENCES.items()}
    dossier = APPLI / "licences"
    if "--verifier" in sys.argv:
        ok = cible.exists() and cible.read_text(encoding="utf-8") == page
        ok = ok and dossier.is_dir() and sorted(p.name for p in dossier.iterdir()) == sorted(licences)
        ok = ok and all((dossier / nom).read_text(encoding="utf-8") == texte for nom, texte in licences.items())
        print("echecs/index.html à jour" if ok else "echecs/index.html n'est PAS à jour : relancer construire.py")
        sys.exit(0 if ok else 1)
    cible.write_text(page, encoding="utf-8", newline="\n")
    dossier.mkdir(exist_ok=True)
    for vieux in dossier.iterdir():
        if vieux.name not in licences: vieux.unlink()
    for nom, texte in licences.items():
        (dossier / nom).write_text(texte, encoding="utf-8", newline="\n")
    print(f"echecs/index.html écrit ({len(page.encode('utf-8')) // 1024} Ko, version {json.loads((APPLI / 'appli.json').read_text(encoding='utf-8'))['version']})")


if __name__ == "__main__":
    main()
