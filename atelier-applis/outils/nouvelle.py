"""Crée une nouvelle appli à partir du modèle (_modele/).

    python outils/nouvelle.py "Calcul mental"            → dossier calcul-mental/, version 0.1.0
    python outils/nouvelle.py "Calcul mental" calcul     → dossier calcul/

Le nom du dossier devient l'identifiant de l'appli dans Glacis et le nom de son dossier dans « Ma classe/Applis ».
"""
import json, re, shutil, sys, unicodedata
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent


def ident(texte):
    t = unicodedata.normalize("NFD", texte).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:41]


def main():
    if not 2 <= len(sys.argv) <= 3: sys.exit(__doc__)
    nom = sys.argv[1].strip(); id_ = ident(sys.argv[2] if len(sys.argv) == 3 else nom)
    if not nom or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", id_): sys.exit("nom ou identifiant invalide")
    cible = ICI / id_
    if cible.exists(): sys.exit(f"le dossier {id_}/ existe déjà")
    shutil.copytree(ICI / "_modele", cible)
    f = cible / "appli.json"; fiche = json.loads(f.read_text(encoding="utf-8")); fiche["nom"] = nom
    f.write_text(json.dumps(fiche, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    page = cible / "index.html"; html = page.read_text(encoding="utf-8")
    html = html.replace("<title>Nouvelle appli</title>", f"<title>{nom}</title>").replace('nom:"Nouvelle appli"', f'nom:{json.dumps(nom, ensure_ascii=False)}')
    html = html.replace('CLE: "nouvelle-appli"', f'CLE: "{id_}"')
    page.write_text(html, encoding="utf-8")
    print(f"Appli « {nom} » créée dans {id_}/ (version 0.1.0). À personnaliser : index.html, appli.json, icone.svg.")


if __name__ == "__main__":
    main()
