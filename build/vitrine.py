#!/usr/bin/env python3
"""La vitrine de Glacis : ce que la page montre d'elle-même dans window.Glacis (restructuration du 26 novembre 2026).

    python3 build/vitrine.py --verifier          la vitrine est bien écrite (npm run verifier:code)
    python3 build/vitrine.py --ajouter NOM…      ajoute des noms à la vitrine, puis la réécrit avec ses import
    python3 build/vitrine.py --retirer NOM…      en retire
    python3 build/vitrine.py --releve FICHIER    la remplace par les noms d'un relevé de la suite (voir plus bas)

Pourquoi une vitrine : esbuild fabrique le programme comme une seule fonction ; chaque module garde sa
portée, et plus aucun nom n'est visible de la page (avant, les modules mis bout à bout partageaient une seule portée,
visible de tout le monde). Les scénarios (tests/*.py) et la console du navigateur ont pourtant besoin d'atteindre Store,
Tableau, Rituels… : la vitrine les rassemble dans un seul objet, window.Glacis, figé (on n'y ajoute ni n'y remplace rien).
tests/vitrine.js, posé par tests/commun.py dans chaque page des scénarios, rend ces noms accessibles tels quels
(« Store.get(…) » plutôt que « Glacis.Store.get(…) ») : les scénarios s'écrivent comme avant.

Ce que contient la vitrine : les noms du premier niveau des modules de src/ que les scénarios emploient vraiment. La liste
de départ vient d'un relevé de toute la suite (VITRINE_RELEVE=fichier python3 tests/cibles.py --tous : chaque nom lu par
une page de scénario y est noté, voir tests/vitrine.js) ; un nouveau scénario qui a besoin d'un autre nom l'ajoute
(« X is not defined » : python3 build/vitrine.py --ajouter X). Un nom de la vitrine est exporté par son module : c'est
une partie de son interface, décrite comme les autres (JSDoc). Un nom réaffecté dans son module après sa déclaration
(« let vue », « let demarre ») est lu par un accesseur, pour que la vitrine donne toujours sa valeur du moment.

Un scénario ne peut pas remplacer une fonction de Glacis (« toast = … ») : il observe ce qu'elle fait (une accroche, un
élément de la page) ; voir docs/TESTS.md."""

import ast, json, re, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
VITRINE = RACINE / "src" / "demarrage" / "vitrine.js"
ENTETE = """/* Vitrine : ce que la page montre d'elle-même, dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin ; personne ne l'emploie.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : esbuild fabrique le programme : chaque module garde sa portée et aucun nom n'est plus
     visible de la page. Les scénarios (tests/*.py) et la console du navigateur atteignent l'application par cet objet figé ;
     tests/vitrine.js rend ses noms accessibles tels quels dans les pages des scénarios. Écrit par build/vitrine.py (jamais
     à la main : « python3 build/vitrine.py --ajouter Nom ») : les noms qu'emploient les scénarios, rangés ; un nom réaffecté
     dans son module (let) est lu par un accesseur, pour donner sa valeur du moment. */
"""


def noms_de_la_page():
    """Les noms du premier niveau de src/ : {nom: (module qui le déclare, réaffecté ou non)} (lus par build/imports.mjs)."""
    resultat = subprocess.run(
        ["node", "build/imports.mjs", "--noms"], cwd=RACINE, capture_output=True, text=True, encoding="utf-8"
    )
    if resultat.returncode:
        sys.exit("build/imports.mjs --noms : " + (resultat.stderr or resultat.stdout).strip()[-800:])
    return {
        n: (module_declarant, reaffecte) for n, (module_declarant, reaffecte) in json.loads(resultat.stdout).items()
    }


def noms_actuels():
    """Les noms de la vitrine telle qu'elle est écrite (clés de l'objet VITRINE de src/demarrage/vitrine.js)."""
    if not VITRINE.exists():
        return []
    texte = VITRINE.read_text(encoding="utf-8")
    corps = (
        texte[texte.index("const VITRINE = {") : texte.index("};", texte.index("const VITRINE = {"))]
        if "const VITRINE = {" in texte
        else ""
    )
    return re.findall(r"^  (?:get )?([A-Za-z_$][\w$]*)(?:,|\(\) \{)$", corps, re.M)


def texte_attendu(voulus):
    """Le texte que doit avoir src/demarrage/vitrine.js pour les noms voulus, et leur nombre."""
    noms = noms_de_la_page()
    inconnus = sorted(n for n in voulus if n not in noms or noms[n][0] == "demarrage/vitrine.js")
    if inconnus:
        sys.exit("Vitrine : nom(s) qu'aucun module de src/ ne déclare au premier niveau : " + ", ".join(inconnus))
    voulus = sorted(set(voulus), key=lambda n: (n.lower(), n))
    lignes = [f"  get {n}() {{\n    return {n};\n  }}," if noms[n][1] else f"  {n}," for n in voulus]
    corps = (
        "/** Les noms de l'application que montre la vitrine (window.Glacis) : ceux qu'emploient les scénarios. */\n"
        "const VITRINE = {\n" + "\n".join(lignes) + "\n};\n\nwindow.Glacis = Object.freeze(VITRINE);\n"
    )
    return ENTETE + corps, len(voulus)


def sans_import(texte):
    return re.sub(r'^(?:import\s*\{[^}]*\}\s*from\s*"[^"\n]+";\n)+\n', "", texte, count=1, flags=re.M)


def ecrire(voulus):
    """Écrit la vitrine pour les noms voulus, puis réécrit ses import (build/imports.mjs --ecrire)."""
    attendu, n = texte_attendu(voulus)
    VITRINE.write_text(attendu, encoding="utf-8")
    resultat = subprocess.run(["node", "build/imports.mjs", "--ecrire"], cwd=RACINE, capture_output=True, text=True)
    print(f"src/demarrage/vitrine.js : {n} noms ; " + resultat.stdout.strip())


def main():
    """Lit l'option donnée (--ajouter, --retirer, --releve ou --verifier) et l'applique."""
    arguments = sys.argv[1:]
    noms = noms_actuels()
    if arguments[:1] == ["--ajouter"]:
        return ecrire(noms + arguments[1:])
    if arguments[:1] == ["--retirer"]:
        return ecrire([x for x in noms if x not in arguments[1:]])
    if arguments[:1] == ["--releve"] and len(arguments) == 2:
        lus = {
            ligne.split()[1]
            for ligne in Path(arguments[1]).read_text(encoding="utf-8").splitlines()
            if len(ligne.split()) == 2
        }
        return ecrire(sorted(lus))
    if arguments != ["--verifier"]:
        sys.exit(__doc__)
    if not VITRINE.exists():
        sys.exit("src/demarrage/vitrine.js manque : python3 build/vitrine.py --ajouter Store")
    attendu, n = texte_attendu(noms)
    # même contenu, à la mise en forme près (Prettier, appliqué par build/imports.mjs --ecrire)
    norme = lambda texte: re.sub(r"\s+", "", sans_import(texte))
    if len(set(noms)) != len(noms) or norme(VITRINE.read_text(encoding="utf-8")) != norme(attendu):
        sys.exit(
            "Vitrine mal écrite (écrite à la main ?) : « python3 build/vitrine.py --ajouter » la réécrit (sans nom : "
            "telle quelle), puis relire le changement (git diff)."
        )
    print(f"Vitrine : {n} noms montrés dans window.Glacis, rangés et lus comme il faut.")


if __name__ == "__main__":
    main()
