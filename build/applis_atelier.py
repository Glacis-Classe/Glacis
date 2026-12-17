#!/usr/bin/env python3
"""Applis intégrées : construites depuis l'atelier à chaque fabrication de Glacis, jamais recopiées à la main.

Les sources d'une appli vivent dans atelier-applis/ (une appli = un dossier atelier-applis/_sources/<appli>/ qui a son
construire.py, et sa fiche atelier-applis/<appli>/appli.json avec son icône). Glacis range dans sa page le dossier
construit de chaque appli : la fiche, l'icône et la page d'un seul tenant. Ce dossier n'est pas gardé dans Git (1,9 Mo
de pages fabriquées) : on le refait ici, dans dist/applis/<appli>/, ignoré par Git.

    python3 build/applis_atelier.py            construit les applis dont les sources ont changé (sinon rien à faire)
    python3 build/applis_atelier.py --forcer   reconstruit toutes les applis

« build/construire.py » l'appelle avant de fabriquer la page ; on ne le lance seul que pour voir les dossiers construits.

Pourquoi une mémoire (fichier dist/applis/.empreinte) : construire les quatre applis prend quelques secondes ; tant que
rien n'a changé dans l'atelier (ni la mise en forme), les dossiers déjà construits resservent tels quels.
Pourquoi la mise en forme par Prettier : la page rangée dans Glacis reste celle qu'un humain lirait, et c'est elle que
mesurent les cliquets de lisibilité (build/noms.mjs).
Dépend de Prettier (npm ci) ; les constructions de l'atelier n'emploient que la bibliothèque standard de Python.
"""

import hashlib, json, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
ATELIER = RACINE / "atelier-applis"
CONSTRUITES = RACINE / "dist" / "applis"
EMPREINTE = CONSTRUITES / ".empreinte"
PRETTIER = RACINE / "node_modules" / "prettier" / "bin" / "prettier.cjs"
# ce que l'atelier fabrique lui-même à côté de chaque fiche (atelier-applis/.gitignore) : refait ici, jamais repris
FABRIQUES_A_COTE_DE_LA_FICHE = ("index.html", "licences", "donnees")
# ce que l'atelier garde à côté des sources sans que la page en dépende : le guide imprimé, les essais de l'appli
A_COTE_DES_SOURCES = ("guide", "tests")
# ce qui change la mise en forme : une nouvelle version de Prettier ou un nouveau réglage refait aussi les pages
REGLAGES_DE_FORME = (RACINE / ".prettierrc.json", RACINE / "node_modules" / "prettier" / "package.json")


def identifiants():
    """Les applis de l'atelier : chaque dossier de _sources/ qui a son construire.py (triées, comme dans la page)."""
    sources = ATELIER / "_sources"
    if not sources.is_dir():
        return []
    return [dossier.name for dossier in sorted(sources.iterdir()) if (dossier / "construire.py").is_file()]


def dossiers():
    """Les dossiers construits des applis (dist/applis/<appli>/), dans l'ordre des identifiants."""
    return [CONSTRUITES / identifiant for identifiant in identifiants()]


def sans_effet_sur_la_page(parties):
    """Vrai pour un chemin de l'atelier (ses parties : « les-sons », « index.html ») qui ne change aucune page :
    ce que l'atelier a fabriqué lui-même, ses essais, son guide imprimé, le cache de Python."""
    if "__pycache__" in parties:
        return True
    if parties[0] == "_sources":
        return len(parties) >= 3 and parties[2] in A_COTE_DES_SOURCES
    return len(parties) >= 2 and parties[1] in FABRIQUES_A_COTE_DE_LA_FICHE


def fichiers_de_l_atelier():
    """Les fichiers de l'atelier qui peuvent changer une page construite (chemins relatifs, triés). La construction ne
    voit qu'eux : ce que l'empreinte couvre est exactement ce que les pages ont pu lire."""
    return sorted(
        chemin.relative_to(ATELIER).as_posix()
        for chemin in ATELIER.rglob("*")
        if chemin.is_file() and not sans_effet_sur_la_page(chemin.relative_to(ATELIER).parts)
    )


def empreinte_de_l_atelier():
    """L'empreinte SHA-256 de tout ce qui fait les pages : les fichiers de l'atelier et les réglages de Prettier."""
    empreinte = hashlib.sha256()
    for relatif in fichiers_de_l_atelier():
        empreinte.update(relatif.encode("utf-8") + b"\0" + (ATELIER / relatif).read_bytes() + b"\0")
    for reglage in REGLAGES_DE_FORME:
        empreinte.update(reglage.read_bytes() if reglage.is_file() else b"")
    return empreinte.hexdigest()


def construire_dans(atelier_temporaire, identifiant):
    """Lance le construire.py d'une appli sur une copie de l'atelier (le dépôt n'est pas touché) ; rend sa page."""
    construction = subprocess.run(
        [sys.executable, str(atelier_temporaire / "_sources" / identifiant / "construire.py")],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if construction.returncode != 0:
        raise RuntimeError(f"« {identifiant} » ne se construit pas :\n{construction.stdout}{construction.stderr}")
    return (atelier_temporaire / identifiant / "index.html").read_text(encoding="utf-8")


def mettre_en_forme(identifiant, page):
    """La page mise en forme par Prettier, avec les réglages du dépôt : le chemin donné, toujours pris dans le dépôt,
    ne sert qu'à les choisir (une page n'est jamais écrite là)."""
    resultat = subprocess.run(
        ["node", str(PRETTIER), "--stdin-filepath", str(RACINE / "atelier-applis" / identifiant / "index.html")],
        input=page,
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=RACINE,
    )
    if resultat.returncode != 0:
        raise RuntimeError(f"« {identifiant} » : Prettier refuse la page construite :\n{resultat.stderr}")
    return resultat.stdout


def ranger(identifiant, page):
    """Le dossier construit d'une appli : sa fiche et son icône (et tout fichier posé à côté), puis sa page."""
    dossier = CONSTRUITES / identifiant
    shutil.rmtree(dossier, ignore_errors=True)
    dossier.mkdir(parents=True)
    for fichier in sorted((ATELIER / identifiant).iterdir()):
        if fichier.is_file() and fichier.name not in FABRIQUES_A_COTE_DE_LA_FICHE:
            shutil.copyfile(fichier, dossier / fichier.name)
    (dossier / "index.html").write_text(page, encoding="utf-8", newline="\n")


def construire_toutes():
    """Construit toutes les applis de l'atelier dans dist/applis/ ; rend les identifiants construits."""
    if not PRETTIER.exists():
        raise RuntimeError("Prettier manque : lancer « npm ci » une fois, à la racine du dépôt.")
    identifiants_atelier = identifiants()
    with tempfile.TemporaryDirectory() as dossier:
        atelier_temporaire = Path(dossier) / "atelier-applis"
        for relatif in fichiers_de_l_atelier():
            (atelier_temporaire / relatif).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ATELIER / relatif, atelier_temporaire / relatif)
        # chaque appli écrit dans son propre dossier : on peut les construire ensemble
        with ThreadPoolExecutor() as equipe:
            pages = list(
                equipe.map(
                    lambda identifiant: mettre_en_forme(identifiant, construire_dans(atelier_temporaire, identifiant)),
                    identifiants_atelier,
                )
            )
    shutil.rmtree(CONSTRUITES, ignore_errors=True)  # une appli retirée de l'atelier disparaît aussi d'ici
    for identifiant, page in zip(identifiants_atelier, pages):
        ranger(identifiant, page)
    return identifiants_atelier


def preparer(forcer=False):
    """Les dossiers construits, à jour : reconstruits seulement si l'atelier a changé depuis la dernière fois.
    Rend (dossiers, phrase pour la console)."""
    if not identifiants():
        shutil.rmtree(CONSTRUITES, ignore_errors=True)
        return [], "applis intégrées : aucune (pas d'atelier-applis/_sources/)"
    empreinte = empreinte_de_l_atelier()
    deja_faites = EMPREINTE.is_file() and EMPREINTE.read_text(encoding="utf-8") == empreinte
    if deja_faites and not forcer and all((dossier / "index.html").is_file() for dossier in dossiers()):
        return dossiers(), f"applis intégrées : {len(dossiers())} déjà construites (atelier inchangé)"
    construites = construire_toutes()
    EMPREINTE.write_text(empreinte, encoding="utf-8")  # écrite en dernier : une construction coupée se refait
    return dossiers(), "applis intégrées construites depuis l'atelier : " + ", ".join(construites)


def main():
    """Construit les applis de l'atelier (--forcer : même si rien n'a changé) ; code de sortie 1 en cas d'échec."""
    try:
        _, phrase = preparer(forcer="--forcer" in sys.argv)
    except RuntimeError as erreur:
        sys.exit(f"Applis intégrées : {erreur}")
    print(phrase)
    for dossier in dossiers():
        fiche = json.loads((dossier / "appli.json").read_text(encoding="utf-8"))
        print(f"  {dossier.relative_to(RACINE).as_posix()} : {fiche['nom']} {fiche['version']}")


if __name__ == "__main__":
    main()
