"""Garde-fou des valeurs « en dur » dans les feuilles de style (audit d'ergonomie du 12 novembre 2026).

Les couleurs, rayons, ombres, tailles de texte et hauteurs de commande communs sont des variables de
src/styles/charte.css (--rf-*) et de src/styles/verre.css (--vr-*). Pour que l'application cesse de s'en écarter, on
compte, dans chaque feuille de src/ :
  - les COULEURS écrites en dur : #rgb, #rrggbb, rgb(…), rgba(…), hsl(…), hsla(…) (hors images « url(…) ») ;
  - les RAYONS écrits en dur : une déclaration border-radius (ou border-…-radius) sans variable, sauf 0, 50 % et inherit.
Ces nombres sont notés dans build/valeurs-autorisees.txt. C'est un CLIQUET : un nombre ne peut que diminuer.
La construction échoue si une feuille en contient plus qu'autorisé ; une feuille nouvelle part de zéro.

    python build/construire.py --abaisser-valeurs   -> réécrit la liste avec les nombres d'aujourd'hui, jamais plus hauts

N'augmenter un nombre à la main qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""

import re

COULEUR = re.compile(r"#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(\s*[\d.]")
RAYON = re.compile(r"border(?:-[a-z]+){0,2}-radius\s*:\s*([^;}]+)")
LIBRE = re.compile(r"^(0|50%|inherit|initial|unset)(\s*!important)?$")


def compter(css):
    """Renvoie (couleurs, rayons) écrits en dur dans une feuille."""
    css_nu = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css_nu = re.sub(r"url\((?:\"[^\"]*\"|'[^']*'|[^)]*)\)", "url()", css_nu)
    rayons = sum(1 for valeur in RAYON.findall(css_nu) if "var(" not in valeur and not LIBRE.match(valeur.strip()))
    return len(COULEUR.findall(css_nu)), rayons


def lire(chemin):
    """Les plafonds écrits dans la liste : {feuille: (couleurs permises, rayons permis)} ; vide si la liste n'existe pas."""
    plafonds = {}
    if chemin.exists():
        for ligne in chemin.read_text(encoding="utf-8").splitlines():
            if ligne.strip() and not ligne.startswith("#"):
                feuille, couleurs, rayons = ligne.split()
                plafonds[feuille] = (int(couleurs), int(rayons))
    return plafonds


def verifier(textes, chemin):
    """textes : {module .css: contenu}. Renvoie (dépassements, baisses possibles)."""
    autorise, trop, moins = lire(chemin), [], 0
    for feuille, css in textes.items():
        couleurs, rayons = compter(css)
        couleurs_autorisees, rayons_autorises = autorise.get(feuille, (0, 0))
        if couleurs > couleurs_autorisees:
            trop.append(f"{feuille} : {couleurs} couleurs en dur, {couleurs_autorisees} autorisées")
        if rayons > rayons_autorises:
            trop.append(f"{feuille} : {rayons} rayons en dur, {rayons_autorises} autorisés")
        if couleurs < couleurs_autorisees or rayons < rayons_autorises:
            moins += 1
    return trop, moins


ENTETE = """# Valeurs en dur autorisées dans chaque feuille de style : couleurs, puis rayons (voir build/valeurs.py).
# C'est un cliquet : ces nombres ne peuvent que DIMINUER. Après un nettoyage, lancer
# « python build/construire.py --abaisser-valeurs ». Une feuille absente de la liste n'a droit à aucune valeur en dur.
# N'augmenter un nombre qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""


def abaisser(textes, chemin, creer=False):
    """Réécrit la liste : chaque nombre devient min(autorisé, actuel). creer=True : première écriture de la liste."""
    autorise, lignes, n = lire(chemin), [], 0
    for feuille, css in sorted(textes.items()):
        couleurs, rayons = compter(css)
        couleurs_autorisees, rayons_autorises = autorise.get(feuille, (couleurs, rayons) if creer else (0, 0))
        if (min(couleurs, couleurs_autorisees), min(rayons, rayons_autorises)) != (
            couleurs_autorisees,
            rayons_autorises,
        ):
            n += 1
        couleurs, rayons = min(couleurs, couleurs_autorisees), min(rayons, rayons_autorises)
        if couleurs or rayons:
            lignes.append(f"{feuille} {couleurs} {rayons}")
    chemin.write_text(ENTETE + "\n".join(lignes) + "\n", encoding="utf-8")
    return n
