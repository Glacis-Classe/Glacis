"""Écrit les notices de licence des bibliothèques Rust de l'application Windows (Tauri et ses dépendances) :

    python build/licences-rust.py            # écrit tauri/src-tauri/licences/licences-rust.txt
    python build/licences-rust.py --verifier # dit seulement si le fichier correspond encore à Cargo.lock

À relancer après chaque changement de tauri/src-tauri/Cargo.lock (mise à jour de Tauri ou d'une bibliothèque) :
build/construire-appli.py et build/publier-appli.py refusent un fichier qui ne correspond plus (empreinte notée en
tête du fichier). Les licences MIT, Apache 2.0, BSD… demandent que leur texte et la mention de droits accompagnent
tout programme compilé distribué : le fichier est intégré à l'application (commande « licences_rust », lue dans
Réglages › À propos › Licences des composants) et installé à côté d'elle (« licences » du dossier d'installation).

Outil : cargo-about (cargo install cargo-about --locked --features cli), configuré par tauri/src-tauri/about.toml
(cible Windows seulement, licences acceptées). Il lit les fichiers de licence des paquets téléchargés par cargo.
S'y ajoute la licence du chargeur WebView2 de Microsoft, intégré par webview2-com-sys sans fichier de licence
(tauri/src-tauri/licences/webview2-sdk.txt, LICENSE.txt du paquet NuGet Microsoft.Web.WebView2).
"""

import hashlib, json, re, shutil, subprocess, sys, tempfile
from collections import defaultdict
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SRC_TAURI = RACINE / "tauri" / "src-tauri"
SORTIE = SRC_TAURI / "licences" / "licences-rust.txt"
WEBVIEW2 = SRC_TAURI / "licences" / "webview2-sdk.txt"
CIBLE = "x86_64-pc-windows-msvc"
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


def a_jour():
    """None si licences-rust.txt correspond à Cargo.lock, sinon la raison."""
    if not SORTIE.exists():
        return f"{SORTIE.relative_to(RACINE)} manque"
    empreinte_notee = EMPREINTE.search(SORTIE.read_text(encoding="utf-8"))
    if not empreinte_notee or empreinte_notee.group(1) != empreinte_verrou():
        return f"{SORTIE.relative_to(RACINE)} ne correspond plus à Cargo.lock"
    return None


def cargo_about():
    """Lance cargo-about dans une copie de la coquille : le vrai Cargo.lock n'est jamais réécrit."""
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
                CIBLE,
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


def ecrire():
    """Écrit licences-rust.txt : le résumé, la liste des bibliothèques, puis le texte de chaque licence retenue."""
    donnees, outil = cargo_about()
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
    chargeurs_webview2 = [paquet for paquet in paquets.values() if paquet["name"] == "webview2-com-sys"]
    if chargeurs_webview2 and not WEBVIEW2.exists():
        sys.exit(f"{WEBVIEW2.relative_to(RACINE)} manque (licence du chargeur WebView2)")
    tauri = next(paquet for paquet in paquets.values() if paquet["name"] == "tauri")
    trait = "=" * 78
    lignes_du_fichier = [
        "Glacis — application Windows : licences de Tauri et des bibliothèques Rust qu'elle contient",
        "",
        f"Fichier écrit par build/licences-rust.py avec {outil}, pour la cible {CIBLE}.",
        f"Empreinte de Cargo.lock : {empreinte_verrou()}",
        "",
        f"L'application est construite avec Tauri {tauri['version']} (© Tauri Programme within The Commons Conservancy,",
        "MIT ou Apache 2.0) et contient les "
        + str(len(paquets))
        + " bibliothèques Rust ci-dessous. Chacune reste sous sa propre",
        "licence ; leur code source est disponible sur https://crates.io (nom et version ci-dessous). Quand une",
        "bibliothèque laisse le choix entre plusieurs licences, celle qui est retenue est indiquée en premier.",
        "",
    ]
    compte = defaultdict(int)
    for i in choisie:
        compte[" + ".join(sorted(set(choisie[i])))] += 1
    lignes_du_fichier += ["Résumé", *[f"  {k} : {n}" for k, n in sorted(compte.items(), key=lambda x: -x[1])], ""]
    lignes_du_fichier += ["Bibliothèques (nom, version : licence retenue — licence déclarée — dépôt)"]
    for i in sorted(paquets, key=lambda i: (paquets[i]["name"], paquets[i]["version"])):
        paquet = paquets[i]
        lignes_du_fichier.append(
            f"  {paquet['name']} {paquet['version']} : {' + '.join(sorted(set(choisie[i])))} — {paquet.get('license') or 'fichier de licence'}"
            + (f" — {paquet['repository']}" if paquet.get("repository") else "")
        )
    lignes_du_fichier.append("")
    for ident, nom, texte, qui in textes:
        lignes_du_fichier += [
            trait,
            f"{nom} ({ident})",
            "Pour : " + ", ".join(f"{paquets[i]['name']} {paquets[i]['version']}" for i in qui),
            trait,
            "",
            texte,
            "",
        ]
    if chargeurs_webview2:
        lignes_du_fichier += [
            trait,
            "Chargeur WebView2 de Microsoft (Microsoft Edge WebView2 SDK, BSD 3-Clause)",
            f"Pour : WebView2LoaderStatic.lib, intégré par webview2-com-sys {chargeurs_webview2[0]['version']}",
            trait,
            "",
            propre(WEBVIEW2.read_text(encoding="utf-8")),
            "",
        ]
    SORTIE.parent.mkdir(exist_ok=True)
    SORTIE.write_text("\n".join(lignes_du_fichier), encoding="utf-8")
    print(
        f"{SORTIE.relative_to(RACINE)} : {len(paquets)} bibliothèques, {len(textes)} textes de licence, "
        f"{SORTIE.stat().st_size // 1024} Ko"
    )


def main():
    """Avec --verifier, dit si le fichier correspond à Cargo.lock ; sinon le réécrit avec cargo-about."""
    if "--verifier" in sys.argv:
        raison = a_jour()
        sys.exit(f"{raison} : lancer python build/licences-rust.py" if raison else 0)
    ecrire()


if __name__ == "__main__":
    main()
