"""Garde-fou des repères des visites guidées et des tutoriels (phase 0 de l'assistant, 9 novembre 2026).

Une cible de visite ou de tutoriel s'écrit, alternatives séparées par « | » :
  - « #identifiant »                         un élément qui porte cet identifiant ;
  - « @nom »                                 l'élément qui porte data-tour="nom" ;
  - « #identifiant [data-attribut="valeur"] » un élément repéré par un attribut data- dans une zone.
Jamais de classe CSS ni de sélecteur de structure : la mise en forme change, les repères restent.

À la construction, on vérifie :
  - la forme de chaque alternative (même règle que Reperes.FORME, accompagnement/visites-guidees.js) ;
  - que chaque « @nom » (et chaque « #id [data-tour="nom"] ») est déclaré une seule fois dans src/ (data-tour="nom", "data-tour": "nom",
    setAttribute("data-tour", "nom"), el.dataset.tour = "nom"…) ; les corps de fenêtre « @corps.<panneau> » sont posés par Panneaux.
Le code est lu **tel qu'écrit, mise en page comprise** (depuis la restructuration du 25 novembre 2026) : Prettier peut couper une étape
ou une déclaration sur plusieurs lignes, ce contrôle la retrouve quand même. Avant, il lisait le code ligne par ligne.
L'existence réelle des « #identifiant » (souvent fabriqués à l'exécution) et l'unicité à l'écran sont
contrôlées par le test strict tests/assistant_tutoriels.py.
"""

import re

FORME = re.compile(r'^(#[\w-]+|@[\w.-]+|#[\w-]+ \[data-[\w-]+="[^"\]]+"\])$')
# étapes des tutoriels : ["cible", "titre", "texte"…]
# (\s* franchit les sauts de ligne : une étape coupée sur plusieurs lignes est lue comme une étape sur une ligne)
ETAPE_TUTORIEL = re.compile(r'\[\s*(["\'])((?:\\.|(?!\1).)*)\1\s*,\s*"[^"]+"\s*,\s*["`]')  # chaînes avec \" comprises
# étapes des visites : cible:"…" ou cible:'…' (une cible qui commence par « < » est un dessin, pas un repère : coeur/icones.js)
ETAPE_VISITE = re.compile(r'\bcible\s*:\s*(["\'])((?:(?!\1).)*)\1')
TOUR = r"(?:(?<!\[)data-tour|dataset\.tour)"  # « [data-tour=… » : une cible, pas une déclaration
ENTRE = r'[^;]{0,300}?["\'=]'  # ce qui sépare « data-tour » de sa valeur : « ": », « = », « , », une condition « x ? "a" : "b" »… sur une ou plusieurs lignes
POSE_CORPS = re.compile(r'"data-tour"\s*:\s*"corps\."\s*\+\s*id')
CATALOGUE = "accompagnement/assistant-tutoriels.js"


def _ressemble_a_une_cible(texte):
    return bool(texte) and (texte[0] in "#@.[" or " " in texte or "|" in texte)


def _ligne(texte, pos):
    return texte.count("\n", 0, pos) + 1


def cibles(textes):
    """{(module, ligne, position): cible} pour toutes les étapes de visite et de tutoriel."""
    trouve = {}
    for module, texte in textes.items():
        if module == CATALOGUE:
            for trouvaille in ETAPE_TUTORIEL.finditer(texte):
                if _ressemble_a_une_cible(trouvaille.group(2)):
                    trouve[(module, _ligne(texte, trouvaille.start()), trouvaille.start())] = (
                        trouvaille.group(2).replace('\\"', '"').replace("\\'", "'")
                    )
            for trouvaille in re.finditer(
                r'["\'](@[\w.-]+)["\']', texte
            ):  # repères rangés dans une table (ex. rituels)
                trouve[(module, _ligne(texte, trouvaille.start()), trouvaille.start())] = trouvaille.group(1)
        for trouvaille in ETAPE_VISITE.finditer(texte):
            if not trouvaille.group(2).startswith("<"):
                trouve[(module, _ligne(texte, trouvaille.start()), trouvaille.start())] = trouvaille.group(2)
    return trouve


def declarations(textes, nom):
    """Endroits de src/ qui déclarent le repère « nom » (hors étapes qui l'utilisent) : [(module, ligne)]."""
    motif = re.compile(TOUR + ENTRE + re.escape(nom) + r'["\']')
    return [
        (nom_module, _ligne(texte_module, occurrence.start()))
        for nom_module, texte_module in textes.items()
        for occurrence in motif.finditer(texte_module)
    ]


def verifier(textes):
    """→ liste de messages d'erreur (vide si tout va bien) et nombre de repères contrôlés."""
    erreurs, noms = [], set()
    for (module, n, _), cible in sorted(cibles(textes).items()):
        for alt in cible.split("|"):
            if not FORME.match(alt):
                erreurs.append(f'{module}:{n} : « {alt} » n\'est pas un repère (#id, @nom ou #id [data-x="y"])')
            elif alt.startswith("@"):
                noms.add(alt[1:])
            elif '[data-tour="' in alt:  # « #fenêtre [data-tour="x"] » : x doit aussi être déclaré une fois
                noms.add(alt.split('[data-tour="')[1].rstrip('"]'))
    for nom in sorted(noms):
        if nom.startswith("corps."):
            if not POSE_CORPS.search(textes.get("coeur/panneaux.js", "")):
                erreurs.append(f'@{nom} : Panneaux ne pose plus data-tour="corps.<id>" sur le corps des fenêtres')
            continue
        declarees = declarations(textes, nom)
        if len(declarees) != 1:
            endroits = ", ".join(f"{nom_module}:{n}" for nom_module, n in declarees) or "aucune déclaration"
            erreurs.append(f"@{nom} : déclaré {len(declarees)} fois dans src/ ({endroits}) ; il en faut exactement une")
    return erreurs, len(noms)


if __name__ == "__main__":
    import sys
    from pathlib import Path

    racine = Path(__file__).resolve().parent.parent
    src = racine / "src"
    ordre = [
        ligne.strip()
        for ligne in (racine / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()
        if ligne.strip() and not ligne.startswith("#") and ligne.strip().endswith(".js")
    ]
    erreurs, nombre = verifier({nom_module: (src / nom_module).read_text(encoding="utf-8") for nom_module in ordre})
    print(
        "\n".join(erreurs)
        if erreurs
        else f"Repères des tutoriels : {nombre} repères @ vérifiés, toutes les cibles bien formées."
    )
    sys.exit(1 if erreurs else 0)
