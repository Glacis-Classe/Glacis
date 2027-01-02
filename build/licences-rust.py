"""Écrit les notices de licence des bibliothèques Rust de l'application de bureau (Tauri et ses dépendances), une liste
par système, car Windows et Linux n'emploient pas les mêmes :

    python build/licences-rust.py            # écrit les deux listes de tauri/src-tauri/licences/
    python build/licences-rust.py --verifier # dit seulement si elles correspondent encore à Cargo.lock

    licences-rust.txt        application Windows
    licences-rust-linux.txt  application Linux (paquet .deb)

À relancer après chaque changement de tauri/src-tauri/Cargo.lock (mise à jour de Tauri ou d'une bibliothèque) :
build/construire-appli.py refuse une liste qui ne correspond plus (empreinte notée en tête du fichier). Les licences MIT,
Apache 2.0, BSD… demandent que leur texte et la mention de droits accompagnent tout programme compilé distribué : chaque
application intègre la liste de son système (commande « licences_rust » de src/lib.rs, lue dans Réglages › À propos ›
Licences des composants) et l'installe à côté d'elle, sous le même nom partout : licences/licences-rust.txt
(tauri.conf.json pour Windows, tauri.linux.conf.json pour Linux).

Outil : cargo-about (cargo install cargo-about --locked --features cli), configuré par tauri/src-tauri/about.toml
(licences acceptées). Il lit les fichiers de licence des paquets téléchargés par cargo ; il relève la liste d'un système
depuis n'importe quel autre. S'y ajoute, pour Windows, la licence du chargeur WebView2 de Microsoft, intégré par
webview2-com-sys sans fichier de licence (tauri/src-tauri/licences/webview2-sdk.txt, LICENSE.txt du paquet NuGet
Microsoft.Web.WebView2).
"""

import hashlib, json, re, shutil, subprocess, sys, tempfile
from collections import defaultdict
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SRC_TAURI = RACINE / "tauri" / "src-tauri"
LICENCES = SRC_TAURI / "licences"
WEBVIEW2 = LICENCES / "webview2-sdk.txt"
LISTES = {  # système : (cible de compilation, fichier des notices)
    "Windows": ("x86_64-pc-windows-msvc", LICENCES / "licences-rust.txt"),
    "Linux": ("x86_64-unknown-linux-gnu", LICENCES / "licences-rust-linux.txt"),
}
EMPREINTE = re.compile(r"^Empreinte de Cargo\.lock : ([0-9a-f]{64})$", re.M)


def empreinte_verrou():
    """Empreinte de Cargo.lock sans le numéro de version de Glacis (que construire-appli.py change à chaque version)."""
    texte_du_verrou = (SRC_TAURI / "Cargo.lock").read_text(encoding="utf-8")
    texte_du_verrou = re.sub(
        r'(\[\[package\]\]\nname = "glacis"\nversion = )"[^"]*"', r'\1"0.0.0"', texte_du_verrou, count=1
    )
    return hashlib.sha256(texte_du_verrou.encode("utf-8")).hexdigest()


def propre(texte):
    """Fins de ligne Unix, sans espaces en fin de ligne (le texte des licences ne change pas)."""
    return "\n".join(ligne.rstrip() for ligne in texte.replace("\r\n", "\n").split("\n")).strip()


def defaut(systeme):
    """None si la liste de ce système est la sienne et correspond à Cargo.lock, sinon la raison."""
    cible, sortie = LISTES[systeme]
    nom = sortie.relative_to(RACINE)
    if not sortie.exists():
        return f"{nom} manque"
    texte = sortie.read_text(encoding="utf-8")
    if f"pour la cible {cible}." not in texte:
        return f"{nom} n'est pas la liste de l'application {systeme}"
    empreinte_notee = EMPREINTE.search(texte)
    if not empreinte_notee or empreinte_notee.group(1) != empreinte_verrou():
        return f"{nom} ne correspond plus à Cargo.lock"
    return None


def cargo_about(cible):
    """Lance cargo-about pour cette cible dans une copie de la coquille : le vrai Cargo.lock n'est jamais réécrit."""
    with tempfile.TemporaryDirectory() as dossier_provisoire:
        copie = Path(dossier_provisoire) / "src-tauri"
        shutil.copytree(SRC_TAURI, copie, ignore=shutil.ignore_patterns("target", "gen", "licences"))
        resultat = subprocess.run(
            [
                "cargo",
                "about",
                "generate",
                "--format",
                "json",
                "--target",
                cible,
                "-m",
                str(copie / "Cargo.toml"),
                "-c",
                str(copie / "about.toml"),
            ],
            capture_output=True,
            text=True,
        )
        if resultat.returncode:
            sys.exit(
                "cargo-about a échoué (installer : cargo install cargo-about --locked --features cli) :\n"
                + resultat.stderr[-3000:]
            )
        version = subprocess.run(["cargo", "about", "--version"], capture_output=True, text=True).stdout.strip()
        return json.loads(resultat.stdout), version


def licences_retenues(donnees):
    """Le relevé de cargo-about, sans Glacis : paquets par identifiant, licences retenues pour chacun, textes."""
    paquets = {
        crate_cargo["package"]["id"]: crate_cargo["package"]
        for crate_cargo in donnees["crates"]
        if crate_cargo["package"]["name"] != "glacis"
    }
    choisie = defaultdict(list)  # id du paquet -> licences retenues
    textes = []  # (identifiant, nom, texte, paquets)
    for licence in donnees["licenses"]:
        qui = sorted(
            {utilisateur["crate"]["id"] for utilisateur in licence["used_by"]} & paquets.keys(),
            key=lambda i: (paquets[i]["name"], paquets[i]["version"]),
        )
        if not qui:
            continue
        for i in qui:
            choisie[i].append(licence["id"])
        textes.append((licence["id"], licence["name"], propre(licence["text"]), qui))
    manque = [paquet["name"] for i, paquet in paquets.items() if i not in choisie]
    if manque:
        sys.exit("Sans texte de licence : " + ", ".join(manque))
    return paquets, choisie, textes


def presentation(systeme, outil, paquets, choisie):
    """Le haut du fichier : ce que contient l'application, le compte des licences, puis la liste des bibliothèques."""
    tauri = next(paquet for paquet in paquets.values() if paquet["name"] == "tauri")
    compte = defaultdict(int)
    for i in choisie:
        compte[" + ".join(sorted(set(choisie[i])))] += 1
    lignes = [
        f"Glacis — application {systeme} : licences de Tauri et des bibliothèques Rust qu'elle contient",
        "",
        f"Fichier écrit par build/licences-rust.py avec {outil}, pour la cible {LISTES[systeme][0]}.",
        f"Empreinte de Cargo.lock : {empreinte_verrou()}",
        "",
        f"L'application est construite avec Tauri {tauri['version']} (© Tauri Programme within The Commons Conservancy,",
        f"MIT ou Apache 2.0) et contient les {len(paquets)} bibliothèques Rust ci-dessous. Chacune reste sous sa propre",
        "licence ; leur code source est disponible sur https://crates.io (nom et version ci-dessous). Quand une",
        "bibliothèque laisse le choix entre plusieurs licences, celle qui est retenue est indiquée en premier.",
        "",
        "Résumé",
        *[f"  {k} : {n}" for k, n in sorted(compte.items(), key=lambda x: -x[1])],
        "",
        "Bibliothèques (nom, version : licence retenue — licence déclarée — dépôt)",
    ]
    for i in sorted(paquets, key=lambda i: (paquets[i]["name"], paquets[i]["version"])):
        paquet = paquets[i]
        lignes.append(
            f"  {paquet['name']} {paquet['version']} : {' + '.join(sorted(set(choisie[i])))} — {paquet.get('license') or 'fichier de licence'}"
            + (f" — {paquet['repository']}" if paquet.get("repository") else "")
        )
    return [*lignes, ""]


def notice(titre, pour, texte):
    """Un texte de licence complet, sous son titre et le nom de ce qu'il couvre."""
    trait = "=" * 78
    return [trait, titre, f"Pour : {pour}", trait, "", texte, ""]


def notice_webview2(paquets):
    """La licence du chargeur WebView2, si l'application le contient (Windows) ; rien sinon."""
    chargeur = next((paquet for paquet in paquets.values() if paquet["name"] == "webview2-com-sys"), None)
    if not chargeur:
        return []
    if not WEBVIEW2.exists():
        sys.exit(f"{WEBVIEW2.relative_to(RACINE)} manque (licence du chargeur WebView2)")
    return notice(
        "Chargeur WebView2 de Microsoft (Microsoft Edge WebView2 SDK, BSD 3-Clause)",
        f"WebView2LoaderStatic.lib, intégré par webview2-com-sys {chargeur['version']}",
        propre(WEBVIEW2.read_text(encoding="utf-8")),
    )


def ecrire(systeme):
    """Écrit la liste d'un système : sa présentation, puis le texte de chaque licence retenue."""
    cible, sortie = LISTES[systeme]
    donnees, outil = cargo_about(cible)
    paquets, choisie, textes = licences_retenues(donnees)
    lignes = presentation(systeme, outil, paquets, choisie)
    for ident, nom, texte, qui in textes:
        pour = ", ".join(f"{paquets[i]['name']} {paquets[i]['version']}" for i in qui)
        lignes += notice(f"{nom} ({ident})", pour, texte)
    lignes += notice_webview2(paquets)
    sortie.parent.mkdir(exist_ok=True)
    sortie.write_text("\n".join(lignes), encoding="utf-8")
    print(
        f"{sortie.relative_to(RACINE)} : {len(paquets)} bibliothèques, {len(textes)} textes de licence, "
        f"{sortie.stat().st_size // 1024} Ko"
    )


def main():
    """Avec --verifier, dit si les deux listes correspondent à Cargo.lock ; sinon les réécrit avec cargo-about."""
    if "--verifier" in sys.argv:
        raisons = [raison for raison in map(defaut, LISTES) if raison]
        sys.exit(" ; ".join(raisons) + " : lancer python build/licences-rust.py" if raisons else 0)
    for systeme in LISTES:
        ecrire(systeme)


if __name__ == "__main__":
    main()
