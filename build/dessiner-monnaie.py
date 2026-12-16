#!/usr/bin/env python3
"""Dessine les pièces et les billets de l'outil Monnaie (dessins simplifiés, propres au projet).

Écrit l'objet MONNAIE_IMG de src/coeur/monnaie-images.js : une image SVG par valeur (en centimes),
en adresse « data:image/svg+xml;base64 » (ImgMonnaie la décode comme les anciennes images).
Les chiffres sont des tracés de la police Glacis Lecture (Andika de SIL International réduite et renommée,
OFL 1.1, vendor/polices) : l'image ne dépend d'aucune police installée.

Style : aplats, contour sombre arrondi, comme un dessin de fichier de maths. Ce ne sont pas des
reproductions des pièces et billets officiels : couleurs et tailles relatives seulement, monuments
inventés, ni drapeau, ni signature, ni texte officiel.

Usage : python3 build/dessiner-monnaie.py   (paquets fonttools et brotli)
"""

import base64, re, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

RACINE = Path(__file__).resolve().parent.parent
CIBLE = RACINE / "src/coeur/monnaie-images.js"
POLICE = TTFont(RACINE / "vendor/polices/glacis-lecture-700.woff2")
GLYPHES, CMAP, UNITES_PAR_EM = POLICE.getGlyphSet(), POLICE.getBestCmap(), POLICE["head"].unitsPerEm
TRAIT = "#2b2b2b"


def texte(chaine, abscisse, base, haut, fill, ancre="milieu"):
    """Tracé de la chaîne : hauteur des chiffres = haut ; abscisse = milieu (ou bord gauche si ancre='gauche')."""
    k = haut / 1400  # hauteur des chiffres d'Andika (Glacis Lecture) ≈ 1 400 unités
    larg = sum(GLYPHES[CMAP[ord(caractere)]].width for caractere in chaine) * k
    x = abscisse - larg / 2 if ancre == "milieu" else abscisse
    morceaux = []
    for caractere in chaine:
        glyphe = GLYPHES[CMAP[ord(caractere)]]
        pen = SVGPathPen(GLYPHES)
        glyphe.draw(TransformPen(pen, (k, 0, 0, -k, x, base)))
        morceaux.append(pen.getCommands())
        x += glyphe.width * k
    return f'<path fill="{fill}" d="{" ".join(morceaux)}"/>'


def svg(w, h, corps):
    code = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{corps}</svg>'
    return "data:image/svg+xml;base64," + base64.b64encode(code.encode()).decode()


# ---------- pièces (carré de 180) ----------
def piece(valeur):
    centre, rayon = 90, 84
    if valeur < 10:
        bord, coeur, filet, encre = "#d98a52", "#d98a52", "#b0612f", "#5a2a10"  # cuivre
    elif valeur < 100:
        bord, coeur, filet, encre = "#f2c94c", "#f2c94c", "#c99a1e", "#5e4508"  # or
    elif valeur == 100:
        bord, coeur, filet, encre = "#f2c94c", "#f4f4f2", None, TRAIT  # 1 € : couronne dorée
    else:
        bord, coeur, filet, encre = "#e6e6e3", "#f2c94c", None, TRAIT  # 2 € : couronne argentée
    dessin = f'<circle cx="{centre}" cy="{centre}" r="{rayon}" fill="{bord}" stroke="{TRAIT}" stroke-width="6"/>'
    if filet:
        dessin += f'<circle cx="{centre}" cy="{centre}" r="66" fill="none" stroke="{filet}" stroke-width="4"/>'
    else:
        dessin += f'<circle cx="{centre}" cy="{centre}" r="60" fill="{coeur}" stroke="{TRAIT}" stroke-width="5"/>'
    dessin += '<path d="M48 52a58 58 0 0 1 30-22" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>'
    if valeur >= 100:
        dessin += texte(f"{valeur // 100}€", centre, 114, 56, encre)
    else:
        n = str(valeur)
        haut = 60 if len(n) == 1 else 50
        dessin += texte(n + "c", centre, 90 + haut / 2, haut, encre)
    return svg(180, 180, dessin)


# ---------- billets ----------
BILLETS = {  # valeur en centimes : (largeur, hauteur) de PIECES, teinte claire, teinte sombre, monument
    500: (120, 62, "#c9c2b4", "#5f625c", "temple"),
    1000: (127, 67, "#ef9f84", "#b3332b", "arche"),
    2000: (133, 72, "#93b6e6", "#2d5ca6", "ogive"),
    5000: (140, 77, "#f5b36b", "#c0641b", "arcades"),
    10000: (147, 77, "#93d09c", "#2d8749", "dome"),
    20000: (153, 78.4, "#ebd06a", "#9a7a14", "verriere"),
    50000: (160, 82, "#bb9cdb", "#6a3d98", "tour"),
}


def monument(sorte, x, y, w, h, teinte):
    """Bâtiment inventé, en aplat sombre, dans le rectangle (x, y, w, h)."""
    abscisse = lambda part: x + part * w
    ordonnee = lambda part: y + part * h
    if sorte == "temple":
        dessin = f'<path fill="{teinte}" d="M{abscisse(0)} {ordonnee(0.32)}L{abscisse(0.5)} {ordonnee(0)}L{abscisse(1)} {ordonnee(0.32)}Z"/>'
        dessin += f'<rect fill="{teinte}" x="{abscisse(0)}" y="{ordonnee(0.86)}" width="{w}" height="{h * 0.14}"/>'
        for i in range(4):
            dessin += f'<rect fill="{teinte}" x="{abscisse(0.06 + i * 0.25)}" y="{ordonnee(0.38)}" width="{w * 0.14}" height="{h * 0.46}"/>'
        return dessin
    if sorte == "arche":
        return (
            f'<path fill="{teinte}" d="M{abscisse(0)} {ordonnee(1)}V{ordonnee(0.42)}A{w / 2} {h * 0.42} 0 0 1 {abscisse(1)} {ordonnee(0.42)}V{ordonnee(1)}'
            f'H{abscisse(0.68)}V{ordonnee(0.5)}A{w * 0.18} {h * 0.2} 0 0 0 {abscisse(0.32)} {ordonnee(0.5)}V{ordonnee(1)}Z"/>'
        )
    if sorte == "ogive":
        return (
            f'<path fill="{teinte}" d="M{abscisse(0.1)} {ordonnee(1)}V{ordonnee(0.45)}Q{abscisse(0.1)} {ordonnee(0.1)} {abscisse(0.5)} {ordonnee(0)}Q{abscisse(0.9)} {ordonnee(0.1)} {abscisse(0.9)} {ordonnee(0.45)}V{ordonnee(1)}Z"/>'
            f'<path fill="#fff" fill-opacity=".45" d="M{abscisse(0.3)} {ordonnee(0.95)}V{ordonnee(0.5)}Q{abscisse(0.3)} {ordonnee(0.28)} {abscisse(0.5)} {ordonnee(0.2)}Q{abscisse(0.7)} {ordonnee(0.28)} {abscisse(0.7)} {ordonnee(0.5)}V{ordonnee(0.95)}Z"/>'
            f'<rect fill="{teinte}" x="{abscisse(0.47)}" y="{ordonnee(0.22)}" width="{w * 0.06}" height="{h * 0.73}"/>'
        )
    if sorte == "arcades":
        dessin = f'<rect fill="{teinte}" x="{abscisse(0)}" y="{ordonnee(0.18)}" width="{w}" height="{h * 0.82}"/>'
        dessin += (
            f'<rect fill="{teinte}" x="{abscisse(0.08)}" y="{ordonnee(0)}" width="{w * 0.84}" height="{h * 0.2}"/>'
        )
        for i in range(3):
            centreArcade = abscisse(0.18 + i * 0.32)
            rayonArcade = w * 0.1
            dessin += f'<path fill="#fff" fill-opacity=".45" d="M{centreArcade - rayonArcade} {ordonnee(1)}V{ordonnee(0.62)}A{rayonArcade} {rayonArcade} 0 0 1 {centreArcade + rayonArcade} {ordonnee(0.62)}V{ordonnee(1)}Z"/>'
            dessin += f'<rect fill="#fff" fill-opacity=".45" x="{centreArcade - rayonArcade * 0.7}" y="{ordonnee(0.28)}" width="{rayonArcade * 1.4}" height="{h * 0.14}" rx="2"/>'
        return dessin
    if sorte == "dome":
        return (
            f'<path fill="{teinte}" d="M{abscisse(0.2)} {ordonnee(0.42)}A{w * 0.3} {h * 0.3} 0 0 1 {abscisse(0.8)} {ordonnee(0.42)}Z"/>'
            f'<rect fill="{teinte}" x="{abscisse(0.46)}" y="{ordonnee(0)}" width="{w * 0.08}" height="{h * 0.14}"/>'
            f'<rect fill="{teinte}" x="{abscisse(0)}" y="{ordonnee(0.44)}" width="{w}" height="{h * 0.56}"/>'
            f'<path fill="#fff" fill-opacity=".45" d="M{abscisse(0.38)} {ordonnee(1)}V{ordonnee(0.72)}A{w * 0.12} {w * 0.12} 0 0 1 {abscisse(0.62)} {ordonnee(0.72)}V{ordonnee(1)}Z"/>'
        )
    if sorte == "verriere":
        dessin = f'<path fill="{teinte}" d="M{abscisse(0)} {ordonnee(1)}V{ordonnee(0.3)}Q{abscisse(0.5)} {ordonnee(-0.05)} {abscisse(1)} {ordonnee(0.3)}V{ordonnee(1)}Z"/>'
        for i in range(1, 4):
            dessin += f'<path stroke="#fff" stroke-opacity=".5" stroke-width="3" d="M{abscisse(i / 4)} {ordonnee(1)}V{ordonnee(0.2 if i == 2 else 0.26)}"/>'
        dessin += f'<path stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" d="M{abscisse(0)} {ordonnee(0.62)}H{abscisse(1)}"/>'
        return dessin
    # tour : immeuble moderne en gradins
    return (
        f'<path fill="{teinte}" d="M{abscisse(0)} {ordonnee(1)}V{ordonnee(0.5)}H{abscisse(0.3)}V{ordonnee(0.15)}H{abscisse(0.62)}V{ordonnee(0)}H{abscisse(0.78)}V{ordonnee(0.35)}H{abscisse(1)}V{ordonnee(1)}Z"/>'
        + "".join(
            f'<rect fill="#fff" fill-opacity=".45" x="{abscisse(0.38 + (i % 2) * 0.14)}" y="{ordonnee(0.25 + (i // 2) * 0.2)}" width="{w * 0.08}" height="{h * 0.1}"/>'
            for i in range(6)
        )
    )


def billet(valeur):
    """Le dessin SVG d'un billet de « valeur » centimes : panneau de couleur, monument et valeur."""
    largeurReelle, hauteurReelle, clair, sombre, sorte = BILLETS[valeur]
    largeur, hauteur = round(largeurReelle * 3), round(hauteurReelle * 3)
    marge = 4
    n = str(valeur // 100)
    vague = largeur * 0.36
    dessin = f'<rect x="{marge}" y="{marge}" width="{largeur - 2 * marge}" height="{hauteur - 2 * marge}" rx="7" fill="#fbfaf6" stroke="{TRAIT}" stroke-width="5"/>'
    # panneau de couleur à bord ondulé
    dessin += (
        f'<path fill="{clair}" d="M{vague} {marge + 2.5}H{largeur - marge - 2.5}V{hauteur - marge - 2.5}H{vague}'
        f'C{vague - hauteur * 0.12} {hauteur * 0.72} {vague - hauteur * 0.12} {hauteur * 0.28} {vague} {marge + 2.5}Z"/>'
    )
    # bandes grises des bords
    dessin += f'<rect x="{largeur * 0.05}" y="{marge + 2.5}" width="{largeur * 0.035}" height="{hauteur - 2 * marge - 5}" fill="#9a9a96"/>'
    dessin += f'<rect x="{largeur * 0.86}" y="{marge + 2.5}" width="{largeur * 0.045}" height="{hauteur - 2 * marge - 5}" fill="#9a9a96"/>'
    # petit rectangle bleu
    dessin += f'<rect x="{largeur * 0.14}" y="{hauteur * 0.13}" width="{largeur * 0.1}" height="{hauteur * 0.11}" fill="#2f4fa3"/>'
    # monument
    dessin += monument(sorte, largeur * 0.6, hauteur * 0.44, largeur * 0.22, hauteur * 0.46, sombre)
    # grande valeur dans le panneau, petite valeur en bas à gauche
    dessin += texte(n, vague + largeur * 0.02, hauteur * 0.37, hauteur * 0.25, sombre, ancre="gauche")
    dessin += texte(n, largeur * 0.12, hauteur * 0.87, hauteur * 0.2, sombre, ancre="gauche")
    return svg(largeur, hauteur, dessin)


def propriete(valeur, image):
    """Une ligne de MONNAIE_IMG, l'image coupée en morceaux de 100 caractères joints par « + » (lignes courtes, même texte)."""
    entete, donnees = image.split(",", 1)
    morceaux = [entete + ","] + [donnees[i : i + 100] for i in range(0, len(donnees), 100)]
    return f"  {valeur}:\n" + " +\n".join(f'    "{morceau}"' for morceau in morceaux) + ",\n"


def main():
    """Dessine tous les billets et toutes les pièces, puis réécrit MONNAIE_IMG dans src/coeur/monnaie-images.js."""
    images = {}
    for valeur in (50000, 20000, 10000, 5000, 2000, 1000, 500):
        images[str(valeur)] = billet(valeur)
    for valeur in (200, 100, 50, 20, 10, 5, 2, 1):
        images[str(valeur)] = piece(valeur)
    bloc = "const MONNAIE_IMG = {\n" + "".join(propriete(k, image) for k, image in images.items()) + "};"
    src = CIBLE.read_text(encoding="utf-8")
    nouveau, n = re.subn(r"^const MONNAIE_IMG = \{$.*?^\};$", lambda _: bloc, src, count=1, flags=re.M | re.S)
    if n != 1:
        sys.exit("MONNAIE_IMG introuvable dans " + str(CIBLE))
    CIBLE.write_text(nouveau, encoding="utf-8")
    print(f"{len(images)} images écrites ({len(bloc) // 1024} Ko) dans {CIBLE.relative_to(RACINE)}")


if __name__ == "__main__":
    main()
