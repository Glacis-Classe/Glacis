"""Modules standard : le texte d'un module sans ses import / export (restructuration du 25 novembre 2026).

Chaque module de src/ s'écrit comme un module JavaScript standard : en tête, ce qu'il emprunte à d'autres modules
(« import { Store } from "../coeur/stockage.js"; »), en fin, ce qu'il offre aux autres (« export { Classe, eleves }; »).
Les éditeurs, ESLint et tout développeur lisent ainsi les dépendances.

Depuis le 26 novembre 2026, c'est esbuild qui fabrique le programme de la page en suivant ces import
(build/fabriquer.mjs) : chaque module y garde sa portée. Le texte sans import / export ne sert plus à assembler la page ;
il sert aux contrôles qui lisent le code de chaque module (build/couches.py, build/cliquets.py, build/reperes.py, appelés
par build/construire.py) et à l'analyse des dépendances (build/dependances.mjs, build/imports.mjs, build/donnees.mjs).
Les tests de logique importent les vrais modules, avec leurs import / export (tests/logique/). Avant esbuild, la construction mettait ces textes bout à bout dans l'ordre de
build/modules.txt.

Forme attendue, et seule admise (sinon la construction s'arrête en le disant) :
  - un seul bloc d'« import { … } from "…"; » consécutifs, suivi d'une ligne vide (en général juste après l'en-tête) ;
  - un seul « export { … }; » à la toute fin du fichier, précédé d'une ligne vide ;
  - aucune autre ligne qui commence par « import » ou « export ».
Le même retrait existe en JavaScript (build/modules-standard.mjs) pour l'analyse des dépendances ;
tests/logique.py vérifie que les deux donnent le même texte pour chaque module."""

import re

IMPORTS = re.compile(r'^(?:import\s*\{[^}]*\}\s*from\s*"[^"\n]+";\n)+\n', re.M)
EXPORTS = re.compile(r"\n\nexport\s*\{[^}]*\};\n\Z")
AUTRE = re.compile(r"^(?:import|export)\b", re.M)


def sans_import_export(texte, nom="module"):
    """Le texte du module sans ses import et son export : celui que lisent les contrôles et l'analyse."""
    texte_nu = IMPORTS.sub("", texte, count=1)
    texte_nu = EXPORTS.sub("\n", texte_nu, count=1)
    intrus = AUTRE.search(texte_nu)
    if intrus:
        ligne = texte_nu.count("\n", 0, intrus.start()) + 1
        raise ValueError(
            f"{nom} : « {texte_nu[intrus.start():intrus.start() + 40].splitlines()[0]} » (vers la ligne {ligne} du texte sans import) : "
            "les import vont en un seul bloc suivi d'une ligne vide, l'export en un seul « export { … }; » à la fin "
            "(voir build/modules_standard.py)"
        )
    return texte_nu
