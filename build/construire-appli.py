"""Prépare l'application de bureau (Tauri, dossier tauri/) :

    python build/construire-appli.py
    python build/construire-appli.py --page <fichier>   # avec une page déjà construite (dist/Glacis.html d'ailleurs)

1. construit l'édition Classe (python build/construire.py) ;
2. la copie en tauri/www/index.html (la page que l'application affiche) ;
3. reporte le numéro de version (src/coeur/version.js) dans tauri/src-tauri/tauri.conf.json, Cargo.toml et Cargo.lock ;
4. écrit dans script-src de tauri.conf.json les empreintes des scripts des applis intégrées (build/politique_page.py :
   sans dossier connecté, une appli s'ouvre dans un cadre « blob: » qui hérite de la politique de la page) ;
5. écrit la fiche que lisent les logithèques de Linux (site/outils/fiche_linux.py).
Refuse de commencer si tauri/src-tauri/licences/licences-rust.txt ne correspond plus à Cargo.lock (python
build/licences-rust.py le réécrit avec cargo-about).
L'installateur Windows se fabrique ensuite avec Tauri (voir tauri/LISEZ-MOI.md) : sur GitHub, l'action « Publier »
fait tout et rend « Glacis_<version>_x64-setup.exe » (docs/PUBLICATION.md).
"""

import json, re, shutil, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from politique_page import empreintes_des_applis  # noqa: E402
from numeros import VERSION_JS, trois  # noqa: E402

RACINE = Path(__file__).resolve().parent.parent
TAURI = RACINE / "tauri"


def version():
    """Le numéro de version de src/coeur/version.js, sur trois nombres comme le veut Tauri."""
    correspondance = VERSION_JS.search((RACINE / "src/coeur/version.js").read_text(encoding="utf-8"))
    return trois(correspondance.group(1))  # Tauri veut trois nombres : 4.18 -> 4.18.0 (suffixe -beta.N gardé)


def main():
    """Construit la page, la copie dans tauri/www et reporte le numéro de version dans les fichiers de Tauri."""
    # notices des licences Rust (intégrées à l'application et installées avec elle) : à jour avec Cargo.lock
    verification_licences = subprocess.run([sys.executable, str(RACINE / "build" / "licences-rust.py"), "--verifier"])
    if verification_licences.returncode:
        sys.exit(1)
    if "--page" in sys.argv:  # page construite ailleurs (l'action « Publier » la construit une fois, sous Linux)
        page = Path(sys.argv[sys.argv.index("--page") + 1])
    else:
        subprocess.run([sys.executable, str(RACINE / "build" / "construire.py")], check=True)
        page = RACINE / "dist" / "Glacis.html"
    www = TAURI / "www"
    www.mkdir(exist_ok=True)
    shutil.copyfile(page, www / "index.html")
    numero_version = version()
    conf = TAURI / "src-tauri" / "tauri.conf.json"
    configuration = json.loads(conf.read_text(encoding="utf-8"))
    configuration["version"] = numero_version
    csp = configuration["app"]["security"]["csp"]
    csp["script-src"] = " ".join(["'self'", *empreintes_des_applis(page.read_text(encoding="utf-8"))])
    conf.write_text(json.dumps(configuration, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    cargo = TAURI / "src-tauri" / "Cargo.toml"
    cargo.write_text(
        re.sub(r'(?m)^version = "[^"]*"', f'version = "{numero_version}"', cargo.read_text(encoding="utf-8"), count=1),
        encoding="utf-8",
    )
    # même numéro dans Cargo.lock : la fabrication se fait avec « cargo --locked » (rien d'autre que Cargo.lock)
    verrou = TAURI / "src-tauri" / "Cargo.lock"
    verrou.write_text(
        re.sub(
            r'(\[\[package\]\]\nname = "glacis"\nversion = )"[^"]*"',
            rf'\g<1>"{numero_version}"',
            verrou.read_text(encoding="utf-8"),
            count=1,
        ),
        encoding="utf-8",
    )
    subprocess.run([sys.executable, str(RACINE / "site" / "outils" / "fiche_linux.py")], check=True)
    print(
        f"Application {numero_version} : tauri/www/index.html prêt ({(www / 'index.html').stat().st_size // 1024} Ko)"
    )


if __name__ == "__main__":
    main()
