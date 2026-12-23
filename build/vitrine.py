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
élément de la page) ; voir docs/TESTS.md.

La vitrine s'écrit en trois modules, chacun sous les 400 lignes : vitrine.js (le socle, coeur/, et l'objet window.Glacis),
vitrine-enseigner.js (ce qui sert à faire classe : préparer, rituels, tableaux, outils, atelier) et vitrine-classe.js
(tout le reste : journée, élèves, résultats, documents…). vitrine.js réunit les trois, accesseurs compris."""

import json, re, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DEMARRAGE = RACINE / "src" / "demarrage"
VITRINE = DEMARRAGE / "vitrine.js"
# les deux parties de la vitrine : leur objet, les dossiers de src/ dont elles montrent les noms, ce qu'elles montrent
PARTIES = {
    "vitrine-enseigner.js": (
        "VITRINE_ENSEIGNER",
        {"preparer", "rituels", "tableaux", "outils", "atelier"},
        "noms des outils pour enseigner (préparer, rituels, tableaux, outils, atelier)",
    ),
    "vitrine-classe.js": ("VITRINE_CLASSE", None, "noms de la classe (journée, élèves, résultats, documents, aide…)"),
}
ENTETE_PARTIE = """/* Vitrine, partie : les {quoi}, montrés dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin ; seul demarrage/vitrine.js l'emploie.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : écrit par build/vitrine.py (jamais à la main), comme demarrage/vitrine.js qui réunit les parties. */
"""
ENTETE = """/* Vitrine : ce que la page montre d'elle-même, dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin, et les deux parties de la vitrine
     (vitrine-classe.js, vitrine-enseigner.js) ; personne ne l'emploie.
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
    return json.loads(resultat.stdout)


def noms_actuels():
    """Les noms de la vitrine telle qu'elle est écrite (clés des objets de vitrine.js et de ses deux parties)."""
    noms = []
    for fichier, objet in [("vitrine.js", "VITRINE")] + [(fichier, objet) for fichier, (objet, *_) in PARTIES.items()]:
        texte = (DEMARRAGE / fichier).read_text(encoding="utf-8") if (DEMARRAGE / fichier).exists() else ""
        debut = texte.find(f"const {objet} = {{")
        corps = texte[debut : texte.index("};", debut)] if debut >= 0 else ""
        noms += re.findall(r"^  (?:get )?([A-Za-z_$][\w$]*)(?:,|\(\) \{)$", corps, re.M)
    return noms


def partie_de(module):
    """Le fichier de la vitrine qui montre un nom déclaré dans ce module : vitrine.js pour le socle, sinon une partie."""
    dossier = module.split("/")[0]
    if dossier == "coeur":
        return "vitrine.js"
    return next(fichier for fichier, (_, dossiers, _) in PARTIES.items() if dossiers is None or dossier in dossiers)


def objet_de_vitrine(objet, noms, reaffectes, description):
    """Le texte d'un objet de la vitrine : un nom par ligne, un accesseur pour un nom réaffecté dans son module."""
    lignes = [f"  get {n}() {{\n    return {n};\n  }}," if n in reaffectes else f"  {n}," for n in noms]
    return f"/** {description} */\nconst {objet} = {{\n" + "\n".join(lignes) + "\n};\n"


def textes_attendus(voulus):
    """Les textes que doivent avoir vitrine.js et ses deux parties pour les noms voulus ({fichier: texte}), et leur nombre."""
    noms = noms_de_la_page()
    inconnus = sorted(n for n in voulus if n not in noms or noms[n][0].startswith("demarrage/vitrine"))
    if inconnus:
        sys.exit("Vitrine : nom(s) qu'aucun module de src/ ne déclare au premier niveau : " + ", ".join(inconnus))
    voulus = sorted(set(voulus), key=lambda n: (n.lower(), n))
    reaffectes = {n for n in voulus if noms[n][1]}
    montres = {fichier: [n for n in voulus if partie_de(noms[n][0]) == fichier] for fichier in ["vitrine.js", *PARTIES]}
    textes = {
        fichier: ENTETE_PARTIE.format(quoi=quoi)
        + objet_de_vitrine(objet, montres[fichier], reaffectes, f"Les {quoi} que montre la vitrine.")
        for fichier, (objet, _, quoi) in PARTIES.items()
    }
    descripteurs = "".join(f"    ...Object.getOwnPropertyDescriptors({objet}),\n" for objet, *_ in PARTIES.values())
    textes["vitrine.js"] = (
        ENTETE
        + objet_de_vitrine("VITRINE", montres["vitrine.js"], reaffectes, "Les noms du socle que montre la vitrine.")
        + "\n// les accesseurs des parties restent des accesseurs : la vitrine donne toujours la valeur du moment\n"
        + "window.Glacis = Object.freeze(\n  Object.defineProperties({}, {\n"
        + "    ...Object.getOwnPropertyDescriptors(VITRINE),\n"
        + descripteurs
        + "  })\n);\n"
    )
    return textes, len(voulus)


def sans_import(texte):
    return re.sub(r'^(?:import\s*\{[^}]*\}\s*from\s*"[^"\n]+";\n)+\n', "", texte, count=1, flags=re.M)


def ecrire(voulus):
    """Écrit la vitrine pour les noms voulus, puis réécrit ses import (build/imports.mjs --ecrire)."""
    attendus, n = textes_attendus(voulus)
    for fichier, texte in attendus.items():
        (DEMARRAGE / fichier).write_text(texte, encoding="utf-8")
    resultat = subprocess.run(["node", "build/imports.mjs", "--ecrire"], cwd=RACINE, capture_output=True, text=True)
    print(f"src/demarrage/vitrine*.js : {n} noms ; " + resultat.stdout.strip())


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
    attendus, n = textes_attendus(noms)
    # même contenu, à la mise en forme près (Prettier, appliqué par build/imports.mjs --ecrire), export compris
    norme = lambda texte: re.sub(r"\s+", "", re.sub(r"\nexport \{[^}]*\};\n$", "\n", sans_import(texte)))
    ecrits = {fichier: (DEMARRAGE / fichier).read_text(encoding="utf-8") for fichier in attendus}
    if len(set(noms)) != len(noms) or any(norme(ecrits[fichier]) != norme(attendus[fichier]) for fichier in attendus):
        sys.exit(
            "Vitrine mal écrite (écrite à la main ?) : « python3 build/vitrine.py --ajouter » la réécrit (sans nom : "
            "telle quelle), puis relire le changement (git diff)."
        )
    print(f"Vitrine : {n} noms montrés dans window.Glacis, rangés et lus comme il faut.")


if __name__ == "__main__":
    main()
