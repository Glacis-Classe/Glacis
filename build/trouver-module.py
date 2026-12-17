#!/usr/bin/env python3
"""D'une position de la page fabriquée au module qui l'a écrite.

Une erreur de Glacis (console du navigateur, Réglages › Journal des erreurs) désigne un endroit de la page fabriquée,
par exemple « at construire (file:///…/Glacis.html:168:412345) » : ligne 168, 412 345ᵉ caractère. Depuis le lot F du
plan 6.1 (17 décembre 2026), le programme de la page est réduit (build/fabriquer.mjs) : une seule de ses lignes
porte souvent le code de plusieurs modules, d'où la colonne indispensable. Ce script lit la carte des sources (dist/Glacis.programme.map), écrite à côté
de la page par la même fabrication, et dit de quel module de src/ vient cette position, et à quelle ligne.

    python3 build/trouver-module.py Glacis.html:168:412345
    python3 build/trouver-module.py 168:412345

La page et sa carte doivent avoir été fabriquées à partir des mêmes sources que la page où l'erreur est apparue
(python3 build/construire.py ; pour une version publiée, à partir de son étiquette) : une autre page donnerait une
autre réponse. Bibliothèque standard seulement.
"""

import bisect, json, re, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
PAGE, CARTE = RACINE / "dist" / "Glacis.html", RACINE / "dist" / "Glacis.programme.map"
MARQUE = "// tout le script en mode strict"  # dernière ligne de src/index.html avant le programme
BASE64 = {
    lettre: rang for rang, lettre in enumerate("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/")
}


def nombres_du_segment(segment):
    """Les nombres d'un segment de la carte des sources (base 64, VLQ : 5 bits par lettre, signe dans le dernier bit)."""
    nombres, valeur, decalage = [], 0, 0
    for lettre in segment:
        chiffre = BASE64[lettre]
        valeur += (chiffre & 31) << decalage
        if chiffre & 32:
            decalage += 5
            continue
        nombres.append(-(valeur >> 1) if valeur & 1 else valeur >> 1)
        valeur, decalage = 0, 0
    return nombres


def segments_par_ligne(carte):
    """Pour chaque ligne du programme : la liste (colonne du programme, module, ligne du module, colonne du module)."""
    sources = [source.split("src/", 1)[1] if "src/" in source else None for source in carte["sources"]]
    lignes, indice, ligne_source, colonne_source = [], 0, 0, 0
    for ligne in carte["mappings"].split(";"):
        colonne, segments = 0, []
        for segment in filter(None, ligne.split(",")):
            nombres = nombres_du_segment(segment)
            colonne += nombres[0]
            if len(nombres) >= 4:
                indice, ligne_source, colonne_source = (
                    indice + nombres[1],
                    ligne_source + nombres[2],
                    colonne_source + nombres[3],
                )
                segments.append((colonne, sources[indice], ligne_source, colonne_source))
        lignes.append(segments)
    return lignes


def trouver(ligne_page, colonne_page):
    """(module, ligne du module) d'une position de la page (ligne et colonne comptées à partir de 1), ou (None, None)."""
    lignes_page = PAGE.read_text(encoding="utf-8").split("\n")
    depart = next((rang + 1 for rang, texte in enumerate(lignes_page) if MARQUE in texte), None)
    if depart is None:
        sys.exit("Le début du programme n'a pas été trouvé dans dist/Glacis.html : refabriquer la page ?")
    segments = segments_par_ligne(json.loads(CARTE.read_text(encoding="utf-8")))
    ligne_programme = ligne_page - 1 - depart
    if not 0 <= ligne_programme < len(segments) or not segments[ligne_programme]:
        return None, None
    ligne = segments[ligne_programme]
    rang = max(bisect.bisect_right([segment[0] for segment in ligne], colonne_page - 1) - 1, 0)
    _, module, ligne_module, _ = ligne[rang]
    return (f"src/{module}", ligne_module + 1) if module and module != "coeur/construction.js" else (None, None)


def main():
    """Lit la position donnée en argument et montre le module de src/ et la ligne qui l'ont écrite."""
    position = re.search(r"(?:html:)?(\d+)(?::(\d+))?\D*$", sys.argv[1]) if len(sys.argv) > 1 else None
    if not position:
        sys.exit(
            "Donnez la ligne et la colonne citées par l'erreur, par exemple :\n"
            "    python3 build/trouver-module.py 168:412345\n"
            "    python3 build/trouver-module.py Glacis.html:168:412345"
        )
    if not PAGE.exists() or not CARTE.exists():
        sys.exit("dist/Glacis.html ou sa carte des sources manquent : python3 build/construire.py d'abord.")
    ligne_page, colonne_page = int(position.group(1)), int(position.group(2) or 1)
    if not position.group(2):
        print(
            "Sans colonne, c'est le début de la ligne qui est cherché : donnez aussi la colonne (« ligne:colonne »).\n"
        )
    module, ligne = trouver(ligne_page, colonne_page)
    if not module:
        print(
            "Cette position n'appartient à aucun module de src/ (en-tête de la page, styles ou composant de vendor/)."
        )
        return
    source = (RACINE / module).read_text(encoding="utf-8").split("\n")
    print(f"dist/Glacis.html, ligne {ligne_page}, colonne {colonne_page} : vient de {module}, ligne {ligne} :")
    for rang in range(max(1, ligne - 3), min(len(source), ligne + 2) + 1):
        print(f"  {'→' if rang == ligne else ' '} {rang:5d}  {source[rang - 1][:150]}")


if __name__ == "__main__":
    main()
