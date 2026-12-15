#!/usr/bin/env python3
"""D'une ligne de la page fabriquée au module qui l'a écrite (docs/LISIBILITE_DEBUTANT.md, 29 novembre 2026).

Une erreur de Glacis (console du navigateur, Réglages › Journal des erreurs) désigne un endroit de la page fabriquée,
par exemple « at construire (file:///…/Glacis.html:64840:22) ». Cette ligne n'existe que dans dist/Glacis.html ; ce
script dit de quel module de src/ elle vient, et à quelle ligne.

    python3 build/trouver-module.py Glacis.html:64840:22
    python3 build/trouver-module.py 64840

La page doit avoir été fabriquée à partir des sources d'aujourd'hui (python3 build/construire.py) : une page plus
ancienne donnerait une autre réponse. Bibliothèque standard seulement.
"""

import re, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
PAGE = RACINE / "dist" / "Glacis.html"
MARQUE = re.compile(r"^\s*// (src/\S+\.js)\s*$")  # esbuild écrit « // src/dossier/module.js » avant chaque module


def trouver(numero):
    """(module, ligne du module ou None, texte de la ligne de la page)."""
    lignes = PAGE.read_text(encoding="utf-8").split("\n")
    if not 1 <= numero <= len(lignes):
        sys.exit(f"La page n'a que {len(lignes)} lignes : {numero} n'y est pas. Refabriquer la page ?")
    texte = lignes[numero - 1]
    module = next(
        (marque.group(1) for ligne_lue in reversed(lignes[:numero]) if (marque := MARQUE.match(ligne_lue))), None
    )
    if not module:
        return None, None, texte
    source = (RACINE / module).read_text(encoding="utf-8").split("\n")
    cible = texte.strip()
    egales = [i + 1 for i, ligne_lue in enumerate(source) if ligne_lue.strip() == cible] if cible else []
    return module, (egales[0] if len(egales) == 1 else None), texte


def main():
    """Lit le numéro de ligne donné en argument et montre le module de src/ et la ligne qui l'ont écrite."""
    if len(sys.argv) < 2 or not re.search(r"\d", sys.argv[1]):
        sys.exit(
            "Donnez le numéro de ligne cité par l'erreur, par exemple :\n"
            "    python3 build/trouver-module.py 64840\n"
            "    python3 build/trouver-module.py Glacis.html:64840:22"
        )
    if not PAGE.exists():
        sys.exit("dist/Glacis.html n'existe pas : python3 build/construire.py d'abord.")
    numero = int(re.search(r"(?:html:)?(\d+)(?::\d+)?\D*$", sys.argv[1]).group(1))
    module, ligne, texte = trouver(numero)
    print(f"dist/Glacis.html, ligne {numero} :\n    {texte.strip()[:160]}\n")
    if not module:
        print("Cette ligne n'appartient à aucun module de src/ (en-tête de la page, styles ou composant de vendor/).")
        return
    if ligne:
        source = (RACINE / module).read_text(encoding="utf-8").split("\n")
        print(f"vient de {module}, ligne {ligne} :")
        for i in range(max(1, ligne - 3), min(len(source), ligne + 2) + 1):
            print(f"  {'→' if i == ligne else ' '} {i:5d}  {source[i - 1][:150]}")
    else:
        print(
            f"vient de {module} (la ligne exacte n'a pas été retrouvée telle quelle : chercher le texte ci-dessus dans ce module)."
        )


if __name__ == "__main__":
    main()
