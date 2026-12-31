#!/usr/bin/env python3
"""Tous les contrôles du code, lancés chacun jusqu'au bout : npm run verifier:code (et tests/logique.py).

Un contrôle rouge n'arrête pas les autres : une seule vérification montre toutes les fautes. Seule la sortie des contrôles
en échec est montrée, avec ce qu'il faut faire ; les contrôles réussis tiennent en une ligne chacun."""

import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
ESLINT = ["node", "node_modules/eslint/bin/eslint.js", "--max-warnings", "0"]
MESURES = "docs/REGLES_DU_CODE.md § 7 : découper ou renommer ; le plafond d'un fichier ne monte pas"

# (ce qui est contrôlé, commande, quoi faire en cas d'échec) : les plus longs d'abord, ils tournent en même temps
CONTROLES = [
    ("types (TypeScript)", ["node", "build/typage.mjs"], "écrire le bon type en JSDoc ; jamais de @ts-ignore"),
    ("plafonds et feuilles de style", ["node", "build/plafonds.mjs"], MESURES),
    ("ESLint", [*ESLINT, "src"], "chaque ligne donne la place et la règle ; import oublié : npm run imports"),
    (
        "ESLint des applis",
        [*ESLINT, "-c", "atelier-applis/eslint.config.js", "atelier-applis"],
        "chaque ligne donne la place et la règle",
    ),
    ("import et export exacts, trois couches", ["node", "build/imports.mjs"], "suivre le conseil ci-dessus"),
    (
        "chacun chez soi",
        ["node", "build/dependances.mjs"],
        "appeler une fonction du module propriétaire, ou Crochets.sur",
    ),
    ("propriétaire de chaque donnée", ["node", "build/donnees.mjs"], "docs/reference/DONNEES.md § 2"),
    ("en-têtes et longueurs", ["node", "build/forme-code.mjs"], "docs/REGLES_DU_CODE.md § 4 et 7"),
    ("noms, commentaires, densité", ["node", "build/noms.mjs"], MESURES),
    ("texte échappé", ["node", "build/echappement.mjs"], "écrire le HTML avec html`…` ou passer le texte par esc()"),
    ("fabrication par esbuild", ["node", "build/fabriquer.mjs"], "docs/CONSTRUCTION_ET_EDITIONS.md"),
    ("vitrine", [sys.executable, "build/vitrine.py"], "suivre le conseil ci-dessus"),
    (
        "déclarations mortes des feuilles",
        [sys.executable, "build/feuilles-mortes.py"],
        "retirer la déclaration écrasée",
    ),
    ("noms du Python", [sys.executable, "build/noms-python.py"], MESURES),
]
# ceux qui ne lisent pas le JavaScript : une faute de syntaxe dans un module n'y change rien
SANS_JAVASCRIPT = {"déclarations mortes des feuilles", "noms du Python"}


def lancer(controle):
    """Lance un contrôle ; rend (nom, réussi, sa sortie, quoi faire)."""
    nom, commande, conseil = controle
    verifier = [] if nom.startswith("ESLint") else ["--verifier"]
    resultat = subprocess.run(
        [*commande, *verifier], cwd=RACINE, capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    return nom, resultat.returncode == 0, (resultat.stdout + resultat.stderr).strip(), conseil


def controler():
    """Lance tous les contrôles, plusieurs à la fois ; rend leurs résultats dans l'ordre de la liste."""
    with ThreadPoolExecutor(max_workers=max(2, os.cpu_count() or 2)) as ensemble:
        return sans_les_suites_d_une_faute_de_syntaxe(list(ensemble.map(lancer, CONTROLES)))


def sans_les_suites_d_une_faute_de_syntaxe(resultats):
    """Un module qui ne se lit pas (une accolade de trop) fait échouer presque tout, avec des messages hors sujet :
    seul ESLint nomme alors la bonne ligne, les autres contrôles en échec renvoient à lui."""
    a_part = lambda nom: nom.startswith("ESLint") or nom in SANS_JAVASCRIPT
    if not any("Parsing error" in sortie for nom, _, sortie, _ in resultats if nom.startswith("ESLint")):
        return resultats
    renvoi = ("à refaire : un module ne se lit pas", "corriger d'abord la ligne « Parsing error » donnée par ESLint")
    return [
        (nom, reussi, *((sortie, conseil) if reussi or a_part(nom) else renvoi))
        for nom, reussi, sortie, conseil in resultats
    ]


def main():
    """Montre chaque contrôle, et pour ceux en échec leur sortie entière ; code de sortie 1 s'il y en a un."""
    resultats = controler()
    for nom, reussi, sortie, _ in resultats:
        if reussi:
            print(f"✓ {nom} : {sortie.splitlines()[-1] if sortie else 'rien à signaler'}"[:200])
    for nom, reussi, sortie, conseil in resultats:
        if not reussi:
            print(f"\n✗ {nom}\n{sortie}\n  → {conseil}")
    return 0 if all(reussi for _, reussi, _, _ in resultats) else 1


if __name__ == "__main__":
    sys.exit(main())
