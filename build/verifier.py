#!/usr/bin/env python3
"""Une seule commande pour savoir si tout va bien (docs/LISIBILITE_DEBUTANT.md, 29 novembre 2026).

    python3 build/verifier.py               construire, tests rapides et contrôles du code, types du cœur,
                                            documentation et mode d'emploi (~ 1 min)
    python3 build/verifier.py --scenarios   et, en plus, les scénarios touchés par vos changements (tests/cibles.py)
    python3 build/verifier.py --installer-garde   active la garde : cette vérification avant chaque « git commit »

Lance l'une après l'autre les vérifications qui existent déjà, et finit par un bilan en français : ce qui va, ce qui ne
va pas, et quoi faire. Rien n'est modifié dans le dépôt, sauf la page fabriquée (dist/, ignoré par Git). La garde avant
commit (.githooks/pre-commit) resserre d'abord le plafond des fichiers modifiés (plafond collant :
node build/plafonds.mjs --coller --indexer).
Code de sortie 0 si tout va bien, 1 sinon. Bibliothèque standard seulement.
"""

import shutil, subprocess, sys, time
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent

# (nom affiché, commande, ce qu'il faut faire si elle échoue)
ETAPES = [
    (
        "construire la page",
        [sys.executable, "build/construire.py"],
        "La page ne se fabrique pas : le message ci-dessus nomme le fichier en cause. Corriger, ou annuler la "
        "modification (README.md, partie « Construire et vérifier »).",
    ),
    (
        "tests rapides et contrôles du code",
        [sys.executable, "tests/logique.py"],
        "Les lignes « ERR » ci-dessus disent ce qui ne va pas. « mise en forme » : lancer npm run forme ; « code » : "
        "npm run verifier:code pour le détail ; un test « ✗ » : lire son nom, il dit ce qui était attendu.",
    ),
    (
        "types du cœur (TypeScript)",
        ["node", "build/typage.mjs", "--verifier"],
        "Une ligne nomme le fichier, la ligne et ce que TypeScript attendait : écrire le bon type en JSDoc (@param, "
        "@returns) ou corriger le code ; jamais de @ts-ignore (docs/REGLES_DU_CODE.md § 7, npm run types).",
    ),
    (
        "documentation",
        [sys.executable, "build/verifier-documentation.py"],
        "Chaque ligne « ✗ » nomme le document à compléter (docs/LISEZ-MOI.md › Tenir la documentation à jour).",
    ),
    (
        "documentation vraie et fiches des dossiers",
        [sys.executable, "build/documentation-lisible.py"],
        "Un document cite un fichier qui n'existe plus : corriger le chemin, ou écrire la fiche LISEZ-MOI.md du dossier "
        "nommé (docs/REGLES_DU_CODE.md § 4 bis).",
    ),
    (
        "mode d'emploi",
        [sys.executable, "build/verifier-manuel.py"],
        "Une fonction visible n'a pas sa page : écrire ou compléter un chapitre de docs/manuel/chapitres/ et sa ligne "
        "« couvre: » (docs/manuel/LISEZ-MOI.md).",
    ),
]
SCENARIOS = (
    "scénarios touchés par vos changements",
    [sys.executable, "tests/cibles.py"],
    "Un scénario a échoué : sa sortie complète est dans tests/sorties/echecs/. Le relancer seul : "
    "python3 tests/cibles.py NOM.",
)


def outils_manquants():
    """Ce qu'il faut installer avant de vérifier quoi que ce soit (liste de phrases)."""
    manque = []
    if not shutil.which("node"):
        manque.append("Node.js n'est pas installé (https://nodejs.org, version LTS).")
    if not (RACINE / "node_modules" / "eslint").exists() or not (RACINE / "node_modules" / "typescript").exists():
        manque.append(
            "Les outils de contrôle ne sont pas installés : lancer « npm ci » une fois, à la racine du dépôt."
        )
    if not shutil.which("ruff"):
        manque.append("ruff (mise en forme du Python) manque : « python3 -m pip install -r tests/requirements.txt ».")
    return manque


def lancer(nom, commande, conseil):
    """Lance une étape, montre ses dernières lignes si elle échoue ; renvoie (réussie, durée, résumé d'une ligne)."""
    print(f"… {nom}", flush=True)
    debut = time.time()
    resultat = subprocess.run(commande, cwd=RACINE, capture_output=True, text=True)
    duree = time.time() - debut
    sortie = [ligne for ligne in (resultat.stdout + resultat.stderr).splitlines() if ligne.strip()]
    if resultat.returncode == 0:
        return True, duree, (sortie[-1] if sortie else "")[:110]
    print("\n".join("    " + ligne for ligne in sortie[-15:]))
    print(f"  → {conseil}\n")
    return False, duree, "échec"


def garde_installee():
    """Vrai si la garde avant chaque commit (.githooks/pre-commit) est activée dans ce dépôt."""
    reglage = subprocess.run(["git", "config", "core.hooksPath"], cwd=RACINE, capture_output=True, text=True)
    return reglage.stdout.strip() == ".githooks"


def installer_garde():
    """Active la garde avant chaque commit : Git lancera .githooks/pre-commit à chaque « git commit »."""
    subprocess.run(["git", "config", "core.hooksPath", ".githooks"], cwd=RACINE, check=True)
    print(
        "Garde activée : chaque « git commit » lancera d'abord cette vérification "
        "(README.md, partie « Construire et vérifier »)."
    )
    return 0


def main():
    """Lance les étapes de vérification l'une après l'autre, montre le bilan ; code de sortie 0 si tout va bien."""
    if "--installer-garde" in sys.argv:
        return installer_garde()
    print("Vérification de Glacis (build/verifier.py)\n")
    manque = outils_manquants()
    if manque:
        print("Avant de vérifier, il manque :")
        for manque_un in manque:
            print("  ✗ " + manque_un)
        print("\nVoir README.md, partie « Construire et vérifier » (installer les outils, une fois).")
        return 1
    # Le dépôt public n'a pas build/verifier-documentation.py (retiré à l'export) : on saute cette étape-là.
    etapes = [
        etape
        for etape in ETAPES
        if not (etape[1][-1].endswith("verifier-documentation.py") and not (RACINE / etape[1][-1]).exists())
    ]
    etapes = etapes + ([SCENARIOS] if "--scenarios" in sys.argv else [])
    bilan = []
    for nom, commande, conseil in etapes:
        reussie, duree, resume = lancer(nom, commande, conseil)
        bilan.append((reussie, nom, duree, resume))
        if not reussie and nom == "construire la page":
            break  # sans page, le reste n'a pas de sens
    print("\nBilan :")
    for reussie, nom, duree, resume in bilan:
        print(f"  {'✓' if reussie else '✗'} {nom:<40} {duree:5.0f} s  {resume}")
    if all(reussie for reussie, *_ in bilan) and len(bilan) == len(etapes):
        suite = "" if "--scenarios" in sys.argv else " Pour les scénarios dans un navigateur : --scenarios."
        print(f"\nTout va bien.{suite}")
        if not garde_installee():
            print(
                "Conseil : activez une fois la garde avant chaque commit : python3 build/verifier.py --installer-garde"
            )
        return 0
    print("\nQuelque chose ne va pas : lire le message de l'étape en échec, plus haut. Rien n'a été envoyé ni publié.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
