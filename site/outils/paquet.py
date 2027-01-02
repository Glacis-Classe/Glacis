"""Réunit en un « paquet de version » tout ce qu'une version de Glacis publie, à partir de ce que l'action vient de
fabriquer. Le paquet devient ensuite les fichiers de la Release GitHub de la version (étiquette vX.Y.Z) :

    Glacis.html                      la page (édition Classe), construite par build/construire.py
    fiche.json                       la fiche de la version : numéro, date, titre, notes, taille et empreinte de la page
    latest.json                      la fiche de l'application (signatures écrites par outils/signer-appli.py)
    Glacis_<version>_x64-setup.exe   l'installateur Windows (« -essai » à la fin du nom pour une pré-version)
    Glacis_<version>_amd64.deb       le paquet Linux Debian, Ubuntu, Zorin OS (sauf version « sans paquet Linux »)
    essayer.zip                      la version en ligne et ses aperçus

    python site/outils/paquet.py --installateur <exe> [--deb <deb>] --essayer dist/en-ligne
                                 [--date AAAA-MM-JJ] <dossier du paquet>

Le numéro vient de src/coeur/version.js ; la page doit porter ce numéro (balise glacis-version) et être l'édition
Classe. Les notes viennent de site/notes/<version>.md : une ligne « # Titre », puis un paragraphe par note.
Publier sans Linux, en secours : une note qui commence par « Sans paquet Linux : » le décide et le dit aux lecteurs. Les
ordinateurs Linux gardent alors leur version, et rien ne leur est proposé. Un .deb absent sans cette note est refusé.
Une pré-version (6.1.0-beta.1, 6.1.0-rc.1) part sur le canal d'essai, une version sans suffixe sur le canal stable.
"""

import argparse, datetime, hashlib, json, re, shutil, sys, zipfile
from pathlib import Path
from regles import DOSSIER_APPLI, canal_de, nom_paquet, trois_nombres

SITE = Path(__file__).resolve().parent.parent
RACINE = SITE.parent
VERSION_JS = re.compile(r'VERSION_APPLI = "([0-9A-Za-z.+-]+)"')
EN_LIGNE = "https://glacis-classe.fr"
NOTE_SANS_LINUX = re.compile(r"[*\s]*Sans paquet Linux[*\s]*:")  # gras et espace insécable compris


def version_du_code():
    """Le numéro de src/coeur/version.js, écrit avec trois nombres (6.0 -> 6.0.0)."""
    texte = (RACINE / "src" / "coeur" / "version.js").read_text(encoding="utf-8")
    return trois_nombres(VERSION_JS.search(texte).group(1))


def lire_notes(version):
    """Titre et notes de site/notes/<version>.md : « # Titre », puis un paragraphe par note (lignes jointes)."""
    chemin = SITE / "notes" / f"{version}.md"
    if not chemin.is_file():
        sys.exit(f"notes absentes : {chemin.relative_to(RACINE)} (une ligne « # Titre », puis un paragraphe par note)")
    blocs = [b.strip() for b in re.split(r"\n\s*\n", chemin.read_text(encoding="utf-8")) if b.strip()]
    if not blocs or not blocs[0].startswith("# "):
        sys.exit(f"{chemin.name} : la première ligne doit être « # Titre »")
    titre = blocs[0][2:].strip()
    notes = [" ".join(ligne.strip() for ligne in b.splitlines()) for b in blocs[1:]]
    if not notes:
        sys.exit(f"{chemin.name} : aucune note sous le titre")
    return titre, notes


def sans_linux(notes):
    """Vrai si une note annonce que la version sort sans paquet Linux (voir l'en-tête)."""
    return any(NOTE_SANS_LINUX.match(note) for note in notes)


def controler_linux(notes, deb):
    """Le paquet Linux est là, ou les notes disent qu'il n'y en a pas : jamais l'un et l'autre, jamais aucun des deux."""
    if bool(deb) == sans_linux(notes):
        sys.exit(
            "les notes annoncent « Sans paquet Linux : … », mais un .deb est donné"
            if deb
            else "pas de .deb : le fabriquer, ou l'annoncer par une note « Sans paquet Linux : … »"
        )


def controler_page(page, version, publication):
    """La page porte le bon numéro et la bonne édition (balises glacis-version et glacis-publication)."""
    debut = page[:4000]
    if f'<meta name="glacis-version" content="{version}">'.encode() not in debut:
        sys.exit(f"la page n'est pas en version {version} (balise glacis-version)")
    if f'<meta name="glacis-publication" content="{publication}">'.encode() not in debut:
        sys.exit(f"la page n'est pas l'édition « {publication} » (balise glacis-publication)")


def nom_installateur(version):
    """Nom publié de l'installateur Windows ; celui d'une pré-version finit par « -essai »."""
    return nom_paquet("windows-x86_64", version)


def adresse_paquet(plateforme, version):
    """Adresse d'un paquet sur le site : appli/ (stable) ou appli/essai/ (pré-versions)."""
    sous = DOSSIER_APPLI[canal_de(version)]
    return f"{EN_LIGNE}/appli/" + (f"{sous}/" if sous else "") + nom_paquet(plateforme, version)


def adresse_installateur(version):
    """Adresse de l'installateur Windows sur le site."""
    return adresse_paquet("windows-x86_64", version)


def controler_fichier(fichier, version):
    """Le fichier du paquet existe et porte le numéro de la version (Tauri l'écrit dans son nom)."""
    if not fichier.is_file():
        sys.exit(f"{fichier} absent")
    if f"_{version}_" not in fichier.name:
        sys.exit(f"{fichier.name} n'est pas un paquet de la version {version}")


def zipper(dossier, archive):
    """La version en ligne (index.html et apercus/) dans une archive, chemins relatifs, dates fixes."""
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for fichier in sorted(x for x in dossier.rglob("*") if x.is_file()):
            info = zipfile.ZipInfo(fichier.relative_to(dossier).as_posix(), date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, fichier.read_bytes())


def main():
    """Lit les arguments (voir l'en-tête), contrôle la page et les notes, puis écrit le paquet."""
    lecteur = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    lecteur.add_argument("sortie")
    lecteur.add_argument("--page", default=str(RACINE / "dist" / "Glacis.html"))
    lecteur.add_argument("--installateur", required=True)
    lecteur.add_argument("--deb")
    lecteur.add_argument("--essayer", required=True)
    lecteur.add_argument("--date", default=datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d"))
    arguments = lecteur.parse_args()

    version = version_du_code()
    canal = canal_de(version)
    titre, notes = lire_notes(version)
    controler_linux(notes, arguments.deb)
    page = Path(arguments.page).read_bytes()
    controler_page(page, version, "classe")
    # plateforme de latest.json → fichier fabriqué ; l'installateur Windows est toujours là
    fabriques = {"windows-x86_64": Path(arguments.installateur)}
    if arguments.deb:
        fabriques["linux-x86_64-deb"] = Path(arguments.deb)
    for fichier in fabriques.values():
        controler_fichier(fichier, version)

    sortie = Path(arguments.sortie)
    shutil.rmtree(sortie, ignore_errors=True)
    sortie.mkdir(parents=True)
    (sortie / "Glacis.html").write_bytes(page)
    for plateforme, fichier in fabriques.items():
        shutil.copyfile(fichier, sortie / nom_paquet(plateforme, version))
    fiche = {
        "version": version,
        "date": arguments.date,
        "titre": titre,
        "notes": notes,
        "fichiers": {
            "classe": {
                "url": "Glacis.html",  # outils/assembler.py la range dans le dossier du canal (stable/, essai/)
                "taille": len(page),
                "sha256": hashlib.sha256(page).hexdigest(),
            }
        },
    }
    (sortie / "fiche.json").write_text(json.dumps(fiche, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    fiche_appli = {
        "version": version,
        "notes": "\n".join(notes),
        "pub_date": f"{arguments.date}T00:00:00Z",
        "platforms": {
            plateforme: {"signature": "", "url": adresse_paquet(plateforme, version)} for plateforme in fabriques
        },
    }
    (sortie / "latest.json").write_text(json.dumps(fiche_appli, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    en_ligne = Path(arguments.essayer)
    controler_page((en_ligne / "index.html").read_bytes(), version, "en-ligne")
    zipper(en_ligne, sortie / "essayer.zip")
    print(f"paquet {version} ({canal}) : " + ", ".join(sorted(x.name for x in sortie.iterdir())))


if __name__ == "__main__":
    main()
