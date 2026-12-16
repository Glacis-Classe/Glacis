"""Atelier de dessin des thèmes de Glacis (20 novembre 2026) : petites fonctions qui écrivent du SVG à plat, et la
fabrique d'un fichier de thèmes contrôlé par build/verifier-theme.py. Règles : docs/THEMES.md.

Tout est dessiné ici, en formes vectorielles (aucune image matricielle, aucune image générée) : sapins, houx, flocons,
guirlandes, cadeaux, maisons… Style commun : aplats, peu de contours, coins arrondis, une ombre par aplat plus sombre.
Les identifiants (dégradés) sont préfixés par le thème ; Glacis les isole de toute façon à chaque copie posée.
"""

import json, math, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent


def n(x):
    """Nombre court : une décimale au plus."""
    texte = f"{x:.1f}"
    return texte[:-2] if texte.endswith(".0") else texte


def pts(liste):
    return " ".join(f"{n(x)},{n(y)}" for x, y in liste)


def chemin(liste, ferme=True):
    """Polyligne lissée (courbes de Catmull-Rom) passant par les points."""
    points = liste + (liste[:2] if ferme else [])
    trace = f"M{n(points[0][0])} {n(points[0][1])}"
    fin = len(liste) if ferme else len(liste) - 1
    for i in range(fin):
        avant, depart, arrivee, apres = (
            points[i - 1] if i or ferme else points[0],
            points[i],
            points[(i + 1) % len(points)],
            points[(i + 2) % len(points)] if i + 2 < len(points) else points[-1],
        )
        controle_depart = (depart[0] + (arrivee[0] - avant[0]) / 6, depart[1] + (arrivee[1] - avant[1]) / 6)
        controle_arrivee = (arrivee[0] - (apres[0] - depart[0]) / 6, arrivee[1] - (apres[1] - depart[1]) / 6)
        trace += f"C{n(controle_depart[0])} {n(controle_depart[1])} {n(controle_arrivee[0])} {n(controle_arrivee[1])} {n(arrivee[0])} {n(arrivee[1])}"
    return trace + ("Z" if ferme else "")


def degrade_lin(id_, arrets, x1=0, y1=0, x2=0, y2=1):
    """Dégradé linéaire SVG : une liste d'arrêts (décalage, couleur, opacité) entre deux points (0 à 1)."""
    arrets_svg = "".join(
        f"<stop offset='{n(decalage)}' stop-color='{couleur}'"
        + (f" stop-opacity='{n(opacite)}'" if opacite != 1 else "")
        + "/>"
        for decalage, couleur, opacite in arrets
    )
    return (
        f"<linearGradient id='{id_}' x1='{n(x1)}' y1='{n(y1)}' x2='{n(x2)}' y2='{n(y2)}'>{arrets_svg}</linearGradient>"
    )


def degrade_rad(id_, arrets, centre_x=None, centre_y=None, rayon=None):
    """Dégradé radial SVG : mêmes arrêts que degrade_lin, centre et rayon facultatifs."""
    arrets_svg = "".join(
        f"<stop offset='{n(decalage)}' stop-color='{couleur}'"
        + (f" stop-opacity='{n(opacite)}'" if opacite != 1 else "")
        + "/>"
        for decalage, couleur, opacite in arrets
    )
    pos = "".join(
        f" {k}='{valeur}'" for k, valeur in (("cx", centre_x), ("cy", centre_y), ("r", rayon)) if valeur is not None
    )
    return f"<radialGradient id='{id_}'{pos}>{arrets_svg}</radialGradient>"


# ------------------------------------------------------------------ motifs
def sapin(centre_x, base, h, vert, ombre, neige=None, tronc="#7a5136", etages=4):
    """Sapin en étages arrondis ; neige : couleur des chapeaux de neige (ou None)."""
    largeur = h * 0.62
    dessin = f"<rect x='{n(centre_x - h * 0.045)}' y='{n(base - h * 0.1)}' width='{n(h * 0.09)}' height='{n(h * 0.1)}' rx='{n(h * 0.015)}' fill='{tronc}'/>"
    haut, bas = base - h, base - h * 0.08
    for i in range(etages):
        haut_etage = haut + (bas - haut) * (i / etages) * 0.82
        bas_etage = haut + (bas - haut) * ((i + 1) / etages)
        demi = largeur / 2 * (0.38 + 0.62 * (i + 1) / etages)
        gauche, droite = centre_x - demi, centre_x + demi
        forme = (
            f"M{n(centre_x)} {n(haut_etage)}C{n(centre_x + demi * 0.3)} {n(haut_etage + (bas_etage - haut_etage) * 0.35)} {n(droite - demi * 0.1)} {n(bas_etage - (bas_etage - haut_etage) * 0.2)} {n(droite)} {n(bas_etage)}"
            f"Q{n(centre_x)} {n(bas_etage + (bas_etage - haut_etage) * 0.16)} {n(gauche)} {n(bas_etage)}C{n(gauche + demi * 0.1)} {n(bas_etage - (bas_etage - haut_etage) * 0.2)} {n(centre_x - demi * 0.3)} {n(haut_etage + (bas_etage - haut_etage) * 0.35)} {n(centre_x)} {n(haut_etage)}Z"
        )
        dessin += f"<path d='{forme}' fill='{vert}'/>"
        dessin += f"<path d='M{n(centre_x)} {n(haut_etage)}C{n(centre_x + demi * 0.3)} {n(haut_etage + (bas_etage - haut_etage) * 0.35)} {n(droite - demi * 0.1)} {n(bas_etage - (bas_etage - haut_etage) * 0.2)} {n(droite)} {n(bas_etage)}Q{n(centre_x + demi * 0.5)} {n(bas_etage + (bas_etage - haut_etage) * 0.1)} {n(centre_x)} {n(bas_etage + (bas_etage - haut_etage) * 0.14)}Z' fill='{ombre}'/>"
        if neige:
            epaisseur_neige = (bas_etage - haut_etage) * 0.42
            dessin += (
                f"<path d='M{n(centre_x)} {n(haut_etage)}C{n(centre_x + demi * 0.22)} {n(haut_etage + epaisseur_neige * 0.5)} {n(centre_x + demi * 0.5)} {n(haut_etage + epaisseur_neige * 0.9)} {n(centre_x + demi * 0.62)} {n(haut_etage + epaisseur_neige)}"
                f"Q{n(centre_x + demi * 0.35)} {n(haut_etage + epaisseur_neige * 1.25)} {n(centre_x + demi * 0.12)} {n(haut_etage + epaisseur_neige * 0.95)}Q{n(centre_x - demi * 0.12)} {n(haut_etage + epaisseur_neige * 1.35)} {n(centre_x - demi * 0.35)} {n(haut_etage + epaisseur_neige * 1.05)}"
                f"Q{n(centre_x - demi * 0.55)} {n(haut_etage + epaisseur_neige * 1.2)} {n(centre_x - demi * 0.62)} {n(haut_etage + epaisseur_neige)}C{n(centre_x - demi * 0.5)} {n(haut_etage + epaisseur_neige * 0.9)} {n(centre_x - demi * 0.22)} {n(haut_etage + epaisseur_neige * 0.5)} {n(centre_x)} {n(haut_etage)}Z' fill='{neige}'/>"
            )
    return dessin


def boule(centre_x, centre_y, rayon, couleur, reflet="#ffffff", attache="#c9a25a"):
    """Boule de Noël : attache, bille colorée et petit reflet clair."""
    return (
        f"<rect x='{n(centre_x - rayon * 0.3)}' y='{n(centre_y - rayon * 1.18)}' width='{n(rayon * 0.6)}' height='{n(rayon * 0.3)}' rx='{n(rayon * 0.08)}' fill='{attache}'/>"
        f"<circle cx='{n(centre_x)}' cy='{n(centre_y)}' r='{n(rayon)}' fill='{couleur}'/>"
        f"<circle cx='{n(centre_x - rayon * 0.35)}' cy='{n(centre_y - rayon * 0.35)}' r='{n(rayon * 0.28)}' fill='{reflet}' opacity='.45'/>"
    )


def cadeau(x, y, w, h, couleur, ombre, ruban):
    """Boîte posée : (x, y) coin haut gauche, couvercle compris."""
    couvercle = h * 0.22
    dessin = f"<rect x='{n(x)}' y='{n(y + couvercle * 0.7)}' width='{n(w)}' height='{n(h - couvercle * 0.7)}' rx='{n(w * 0.05)}' fill='{couleur}'/>"
    dessin += f"<rect x='{n(x + w * 0.55)}' y='{n(y + couvercle * 0.7)}' width='{n(w * 0.45)}' height='{n(h - couvercle * 0.7)}' rx='{n(w * 0.05)}' fill='{ombre}'/>"
    dessin += f"<rect x='{n(x - w * 0.05)}' y='{n(y)}' width='{n(w * 1.1)}' height='{n(couvercle)}' rx='{n(w * 0.05)}' fill='{couleur}'/>"
    dessin += f"<rect x='{n(x + w * 0.42)}' y='{n(y)}' width='{n(w * 0.16)}' height='{n(h)}' fill='{ruban}'/>"
    noeud_x, noeud_y = x + w * 0.5, y
    dessin += f"<path d='M{n(noeud_x)} {n(noeud_y)}C{n(noeud_x - w * 0.35)} {n(noeud_y - h * 0.3)} {n(noeud_x - w * 0.42)} {n(noeud_y + h * 0.02)} {n(noeud_x)} {n(noeud_y)}Z' fill='{ruban}'/>"
    dessin += f"<path d='M{n(noeud_x)} {n(noeud_y)}C{n(noeud_x + w * 0.35)} {n(noeud_y - h * 0.3)} {n(noeud_x + w * 0.42)} {n(noeud_y + h * 0.02)} {n(noeud_x)} {n(noeud_y)}Z' fill='{ruban}'/>"
    return dessin


def feuille_houx(centre_x, centre_y, longueur, angle, couleur, nervure):
    """Feuille de houx : contour à pointes, posée de (cx, cy) dans la direction angle (degrés)."""
    angle_radian = math.radians(angle)
    axe_x, axe_y, normale_x, normale_y = (
        math.cos(angle_radian),
        math.sin(angle_radian),
        -math.sin(angle_radian),
        math.cos(angle_radian),
    )
    larg = longueur * 0.32
    haut, bas = [], []
    for i in range(7):
        avancee = i / 6
        demi_largeur = larg * math.sin(math.pi * avancee) * (1.18 if i % 2 else 0.78)
        haut.append((avancee * longueur, -demi_largeur))
        bas.append((avancee * longueur, demi_largeur))
    contour = haut + bas[::-1][1:-1]
    contour_place = [(centre_x + x * axe_x + y * normale_x, centre_y + x * axe_y + y * normale_y) for x, y in contour]
    dessin = f"<polygon points='{pts(contour_place)}' fill='{couleur}' stroke='{couleur}' stroke-width='{n(longueur * 0.04)}' stroke-linejoin='round'/>"
    dessin += f"<line x1='{n(centre_x)}' y1='{n(centre_y)}' x2='{n(centre_x + longueur * 0.9 * axe_x)}' y2='{n(centre_y + longueur * 0.9 * axe_y)}' stroke='{nervure}' stroke-width='{n(longueur * 0.035)}' stroke-linecap='round'/>"
    return dessin


def houx(centre_x, centre_y, taille, rot=0, vert="#2f6b4a", clair="#4f8c63", baie="#c43a32"):
    """Brin de houx : trois feuilles autour d'un point et trois baies rouges à reflet."""
    dessin = ""
    for ang, couleur in ((rot - 150, vert), (rot - 30, clair), (rot + 95, vert)):
        dessin += feuille_houx(centre_x, centre_y, taille, ang, couleur, "#1f4a34" if couleur == clair else "#5d9b72")
    for dx, dy in ((-0.1, -0.06), (0.08, -0.1), (0, 0.07)):
        dessin += f"<circle cx='{n(centre_x + dx * taille)}' cy='{n(centre_y + dy * taille)}' r='{n(taille * 0.12)}' fill='{baie}'/>"
        dessin += f"<circle cx='{n(centre_x + dx * taille - taille * 0.035)}' cy='{n(centre_y + dy * taille - taille * 0.04)}' r='{n(taille * 0.035)}' fill='#ffffff' opacity='.55'/>"
    return dessin


def flocon(centre_x, centre_y, rayon, couleur, epaisseur=None, opacite=1):
    """Flocon à six branches, chacune portant deux paires de petites barbes."""
    epaisseur = epaisseur or rayon * 0.13
    trace = ""
    for k in range(6):
        angle = math.radians(k * 60 - 90)
        x, y = centre_x + rayon * math.cos(angle), centre_y + rayon * math.sin(angle)
        trace += f"M{n(centre_x)} {n(centre_y)}L{n(x)} {n(y)}"
        for position, longueur_branche in ((0.55, 0.32), (0.8, 0.2)):
            branche_x, branche_y = (
                centre_x + rayon * position * math.cos(angle),
                centre_y + rayon * position * math.sin(angle),
            )
            for sens in (-1, 1):
                angle_branche = angle + sens * math.radians(48)
                trace += f"M{n(branche_x)} {n(branche_y)}L{n(branche_x + rayon * longueur_branche * math.cos(angle_branche))} {n(branche_y + rayon * longueur_branche * math.sin(angle_branche))}"
    attribut_opacite = f" opacity='{n(opacite)}'" if opacite != 1 else ""
    return f"<path d='{trace}' fill='none' stroke='{couleur}' stroke-width='{n(epaisseur)}' stroke-linecap='round'{attribut_opacite}/>"


def guirlande(x1, y1, x2, y2, creux, nombre, couleurs, fil="#5b4a3a", lueur=None, rayon=7):
    """Fil en chaînette entre deux points, ampoules régulières ; lueur : identifiant d'un dégradé radial par couleur."""

    def point(avancee):
        x = x1 + (x2 - x1) * avancee
        y = y1 + (y2 - y1) * avancee + creux * 4 * avancee * (1 - avancee)
        return x, y

    milieu_x, milieu_y = (x1 + x2) / 2, (y1 + y2) / 2 + creux * 2
    dessin = f"<path d='M{n(x1)} {n(y1)}Q{n(milieu_x)} {n(milieu_y)} {n(x2)} {n(y2)}' fill='none' stroke='{fil}' stroke-width='{n(rayon * 0.32)}' stroke-linecap='round'/>"
    for i in range(nombre):
        avancee = (i + 0.5) / nombre
        x, y = point(avancee)
        pente = math.degrees(math.atan2((y2 - y1) + creux * 4 * (1 - 2 * avancee), (x2 - x1)))
        couleur = couleurs[i % len(couleurs)]
        if lueur:
            dessin += (
                f"<circle cx='{n(x)}' cy='{n(y + rayon * 1.6)}' r='{n(rayon * 3.2)}' fill='url(#{lueur[couleur]})'/>"
            )
        dessin += (
            f"<g transform='translate({n(x)} {n(y)}) rotate({n(pente)})'><rect x='{n(-rayon * 0.45)}' y='{n(-rayon * 0.2)}' width='{n(rayon * 0.9)}' height='{n(rayon * 0.75)}' rx='{n(rayon * 0.15)}' fill='{fil}'/>"
            f"<ellipse cx='0' cy='{n(rayon * 1.45)}' rx='{n(rayon * 0.75)}' ry='{n(rayon * 1.05)}' fill='{couleur}'/>"
            f"<ellipse cx='{n(-rayon * 0.25)}' cy='{n(rayon * 1.15)}' rx='{n(rayon * 0.2)}' ry='{n(rayon * 0.35)}' fill='#ffffff' opacity='.6'/></g>"
        )
    return dessin


def maison(x, base, w, h, mur, ombre, toit, neige, fenetre, lueur=None, cheminee=True):
    """Petite maison : murs, toit à deux pans enneigé, fenêtres allumées, porte."""
    hauteur_toit = h * 0.55
    dessin = f"<rect x='{n(x)}' y='{n(base - h)}' width='{n(w)}' height='{n(h)}' fill='{mur}'/>"
    dessin += f"<rect x='{n(x + w * 0.62)}' y='{n(base - h)}' width='{n(w * 0.38)}' height='{n(h)}' fill='{ombre}'/>"
    if cheminee:
        dessin += f"<rect x='{n(x + w * 0.66)}' y='{n(base - h - hauteur_toit * 0.85)}' width='{n(w * 0.13)}' height='{n(hauteur_toit * 0.7)}' fill='{toit}'/>"
        dessin += f"<rect x='{n(x + w * 0.64)}' y='{n(base - h - hauteur_toit * 0.9)}' width='{n(w * 0.17)}' height='{n(hauteur_toit * 0.14)}' rx='{n(hauteur_toit * 0.07)}' fill='{neige}'/>"
    dessin += f"<polygon points='{pts([(x - w * 0.1, base - h), (x + w / 2, base - h - hauteur_toit), (x + w * 1.1, base - h)])}' fill='{toit}'/>"
    epaisseur_neige = hauteur_toit * 0.32
    dessin += (
        f"<path d='M{n(x - w * 0.14)} {n(base - h + epaisseur_neige * 0.25)}L{n(x + w / 2)} {n(base - h - hauteur_toit - epaisseur_neige * 0.2)}L{n(x + w * 1.14)} {n(base - h + epaisseur_neige * 0.25)}"
        f"Q{n(x + w * 1.0)} {n(base - h + epaisseur_neige * 0.6)} {n(x + w * 0.85)} {n(base - h + epaisseur_neige * 0.3)}Q{n(x + w * 0.7)} {n(base - h + epaisseur_neige * 0.7)} {n(x + w * 0.5)} {n(base - h + epaisseur_neige * 0.25)}"
        f"Q{n(x + w * 0.3)} {n(base - h + epaisseur_neige * 0.65)} {n(x + w * 0.12)} {n(base - h + epaisseur_neige * 0.3)}Q{n(x - w * 0.02)} {n(base - h + epaisseur_neige * 0.6)} {n(x - w * 0.14)} {n(base - h + epaisseur_neige * 0.25)}Z' fill='{neige}'/>"
    )
    largeur_fenetre, hauteur_fenetre = w * 0.2, h * 0.26
    for fenetre_x in (x + w * 0.18, x + w * 0.62):
        fenetre_y = base - h * 0.72
        if lueur:
            dessin += f"<circle cx='{n(fenetre_x + largeur_fenetre / 2)}' cy='{n(fenetre_y + hauteur_fenetre / 2)}' r='{n(largeur_fenetre * 1.6)}' fill='url(#{lueur})'/>"
        dessin += f"<rect x='{n(fenetre_x)}' y='{n(fenetre_y)}' width='{n(largeur_fenetre)}' height='{n(hauteur_fenetre)}' rx='{n(largeur_fenetre * 0.12)}' fill='{fenetre}'/>"
        dessin += f"<path d='M{n(fenetre_x + largeur_fenetre / 2)} {n(fenetre_y)}V{n(fenetre_y + hauteur_fenetre)}M{n(fenetre_x)} {n(fenetre_y + hauteur_fenetre / 2)}H{n(fenetre_x + largeur_fenetre)}' stroke='{ombre}' stroke-width='{n(largeur_fenetre * 0.1)}'/>"
    dessin += f"<rect x='{n(x + w * 0.4)}' y='{n(base - h * 0.36)}' width='{n(w * 0.2)}' height='{n(h * 0.36)}' rx='{n(w * 0.04)}' fill='{toit}'/>"
    return dessin


# ------------------------------------------------------------------ fichier de thèmes
def illustration(cadre_vue, svg):
    return {"viewBox": cadre_vue, "svg": svg}


def ornement(ill, zone, x, y, w=None, h=None, rot=0, **k):
    ornement_cree = {"ill": ill, "zone": zone, "x": x, "y": y, "rot": rot, **k}
    ornement_cree["h" if h is not None else "w"] = h if h is not None else w
    return ornement_cree


def ecrire(pack, chemin, rendu=True, apercus=None):
    """Écrit le fichier puis le passe au contrôle (build/verifier-theme.py) ; renvoie son code de sortie."""
    chemin = Path(chemin)
    chemin.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{chemin.name} : {chemin.stat().st_size // 1000} Ko")
    cmd = (
        [sys.executable, str(RACINE / "build" / "verifier-theme.py"), str(chemin)]
        + (["--rendu"] if rendu else [])
        + (["--apercus", str(apercus)] if apercus else [])
    )
    return subprocess.run(cmd).returncode


# ------------------------------------------------------------------ illustration soignée (20 novembre 2026, fond du village)
import random


def sapin_neige(centre_x, base, h, vert, ombre, neige, neige_o, tronc="#5d4438", etages=5, alea=None):
    """Sapin plus naturel : étages à bord dentelé (branches), neige posée en coussins sur chaque étage."""
    hasard = alea or random.Random(int(centre_x * 7 + base))
    largeur = h * 0.5
    dessin = f"<rect x='{n(centre_x - h * 0.03)}' y='{n(base - h * 0.09)}' width='{n(h * 0.06)}' height='{n(h * 0.09)}' fill='{tronc}'/>"
    haut, bas = base - h, base - h * 0.07
    for i in range(etages):
        haut_etage = haut + (bas - haut) * (i / etages) * 0.78
        bas_etage = haut + (bas - haut) * ((i + 1) / etages)
        demi = largeur / 2 * (0.3 + 0.7 * (i + 1) / etages)
        dents = 4 + i
        bord = []
        for k in range(dents + 1):
            fraction = k / dents
            x = centre_x - demi + 2 * demi * fraction
            y = bas_etage + (hasard.uniform(0.02, 0.09) * (bas_etage - haut_etage) if 0 < k < dents else 0) * (
                1 if k % 2 else -0.4
            )
            bord.append((x, y))
        cote_d = f"Q{n(centre_x + demi * 0.35)} {n(haut_etage + (bas_etage - haut_etage) * 0.55)} {n(bord[-1][0])} {n(bord[-1][1])}"
        dessous = "".join(f"L{n(x)} {n(y)}" for x, y in reversed(bord[:-1]))
        dessin += f"<path d='M{n(centre_x)} {n(haut_etage)}{cote_d}{dessous}Q{n(centre_x - demi * 0.35)} {n(haut_etage + (bas_etage - haut_etage) * 0.55)} {n(centre_x)} {n(haut_etage)}Z' fill='{vert}'/>"
        dessin += (
            f"<path d='M{n(centre_x)} {n(haut_etage)}{cote_d}"
            + "".join(f"L{n(x)} {n(y)}" for x, y in reversed(bord[dents // 2 : -1]))
            + f"Z' fill='{ombre}'/>"
        )
        if not neige:
            continue
        epaisseur_neige = (bas_etage - haut_etage) * 0.5
        gauche, droite = centre_x - demi * 0.78, centre_x + demi * 0.78
        dessin += (
            f"<path d='M{n(centre_x)} {n(haut_etage - 1)}Q{n(centre_x + demi * 0.4)} {n(haut_etage + epaisseur_neige * 0.55)} {n(droite)} {n(haut_etage + epaisseur_neige)}"
            f"Q{n(droite - demi * 0.12)} {n(haut_etage + epaisseur_neige * 1.28)} {n(centre_x + demi * 0.38)} {n(haut_etage + epaisseur_neige * 1.05)}Q{n(centre_x + demi * 0.15)} {n(haut_etage + epaisseur_neige * 1.42)} {n(centre_x - demi * 0.08)} {n(haut_etage + epaisseur_neige * 1.1)}"
            f"Q{n(centre_x - demi * 0.35)} {n(haut_etage + epaisseur_neige * 1.35)} {n(centre_x - demi * 0.5)} {n(haut_etage + epaisseur_neige * 1.08)}Q{n(gauche + demi * 0.05)} {n(haut_etage + epaisseur_neige * 1.22)} {n(gauche)} {n(haut_etage + epaisseur_neige)}"
            f"Q{n(centre_x - demi * 0.4)} {n(haut_etage + epaisseur_neige * 0.55)} {n(centre_x)} {n(haut_etage - 1)}Z' fill='{neige}'/>"
        )
        dessin += f"<path d='M{n(centre_x + demi * 0.05)} {n(haut_etage + epaisseur_neige * 0.25)}Q{n(centre_x + demi * 0.45)} {n(haut_etage + epaisseur_neige * 0.75)} {n(droite - demi * 0.05)} {n(haut_etage + epaisseur_neige * 1.02)}' fill='none' stroke='{neige_o}' stroke-width='{n(max(1.2, h * 0.006))}' stroke-linecap='round' opacity='.8'/>"
    return dessin


def fumee(x, y, montee, derive, rayon_depart, couleur="#ffffff", nombre=9, alea=None):
    """Fumée en bouffées rondes qui s'élargissent et s'effacent en montant."""
    hasard = alea or random.Random(int(x + y))
    dessin = ""
    for k in range(nombre):
        fraction = k / (nombre - 1)
        fumee_x = x + derive * fraction**1.3 + hasard.uniform(-4, 4)
        fumee_y = y - montee * fraction
        dessin += f"<circle cx='{n(fumee_x)}' cy='{n(fumee_y)}' r='{n(rayon_depart * (1 + 1.9 * fraction))}' fill='{couleur}' opacity='{n(0.34 * (1 - fraction) ** 1.2 + 0.03)}'/>"
    return dessin


def maison_neige(
    x, base, w, h, mur, mur_o, toit, neige, neige_o, fenetre, lueur, cheminee=True, colombages=None, etage=False
):
    """Maison soignée : murs ombrés, toit à forte pente sous un épais manteau de neige, avant-toit ombré, glaçons,
    fenêtres chaudes avec halo et lumière posée sur la neige, porte ; colombages en option (couleur du bois)."""
    hauteur_toit = h * 0.62
    dessin = ""
    # lumière des fenêtres posée sur la neige devant la maison
    dessin += f"<ellipse cx='{n(x + w * 0.5)}' cy='{n(base + h * 0.06)}' rx='{n(w * 0.55)}' ry='{n(h * 0.09)}' fill='url(#{lueur})' opacity='.7'/>"
    dessin += f"<rect x='{n(x)}' y='{n(base - h)}' width='{n(w)}' height='{n(h)}' fill='{mur}'/>"
    dessin += f"<rect x='{n(x + w * 0.64)}' y='{n(base - h)}' width='{n(w * 0.36)}' height='{n(h)}' fill='{mur_o}'/>"
    if colombages:
        epaisseur_neige = max(2.2, w * 0.035)
        for fenetre_x in (0.0, 0.32, 0.64, 1.0):
            dessin += f"<rect x='{n(x + w * fenetre_x - epaisseur_neige / 2)}' y='{n(base - h)}' width='{n(epaisseur_neige)}' height='{n(h)}' fill='{colombages}'/>"
        dessin += f"<rect x='{n(x)}' y='{n(base - h * 0.52)}' width='{n(w)}' height='{n(epaisseur_neige)}' fill='{colombages}'/>"
        for debut_ratio, fin_ratio in ((0.0, 0.32), (0.64, 1.0)):
            dessin += f"<path d='M{n(x + w * debut_ratio)} {n(base - h * 0.52)}L{n(x + w * fin_ratio)} {n(base - h)}' stroke='{colombages}' stroke-width='{n(epaisseur_neige)}'/>"
    if cheminee:
        dessin += f"<rect x='{n(x + w * 0.68)}' y='{n(base - h - hauteur_toit * 0.82)}' width='{n(w * 0.13)}' height='{n(hauteur_toit * 0.62)}' fill='{mur_o}'/>"
        dessin += f"<rect x='{n(x + w * 0.66)}' y='{n(base - h - hauteur_toit * 0.9)}' width='{n(w * 0.17)}' height='{n(hauteur_toit * 0.16)}' rx='{n(hauteur_toit * 0.08)}' fill='{neige}'/>"
    dessin += f"<polygon points='{pts([(x - w * 0.08, base - h + 1), (x + w / 2, base - h - hauteur_toit), (x + w * 1.08, base - h + 1)])}' fill='{toit}'/>"
    # manteau de neige épais, bord inférieur festonné, ombre bleutée sous l'avant-toit
    epaisseur_neige = hauteur_toit * 0.3
    bas_d, bas_g = base - h + epaisseur_neige * 0.35, base - h + epaisseur_neige * 0.35
    festons = ""
    for k in range(6, -1, -1):
        fraction = k / 6
        festons += f"Q{n(x - w * 0.12 + w * 1.24 * (fraction + 1 / 12))} {n(bas_d + epaisseur_neige * (0.55 if k % 2 else 0.35))} {n(x - w * 0.12 + w * 1.24 * fraction)} {n(bas_g)}"
    dessin += (
        f"<rect x='{n(x)}' y='{n(base - h)}' width='{n(w)}' height='{n(h * 0.1)}' fill='{neige_o}' opacity='.55'/>"
    )
    dessin += f"<path d='M{n(x - w * 0.12)} {n(bas_g)}Q{n(x + w * 0.2)} {n(base - h - hauteur_toit * 0.55)} {n(x + w / 2)} {n(base - h - hauteur_toit - epaisseur_neige * 0.3)}Q{n(x + w * 0.8)} {n(base - h - hauteur_toit * 0.55)} {n(x + w * 1.12)} {n(bas_d)}{festons}Z' fill='{neige}'/>"
    dessin += f"<path d='M{n(x + w / 2)} {n(base - h - hauteur_toit - epaisseur_neige * 0.3)}Q{n(x + w * 0.8)} {n(base - h - hauteur_toit * 0.55)} {n(x + w * 1.12)} {n(bas_d)}' fill='none' stroke='{neige_o}' stroke-width='{n(max(1.5, w * 0.02))}' stroke-linecap='round' opacity='.9'/>"
    # glaçons
    for k in range(3):
        glacon_x = x + w * (0.14 + 0.34 * k)
        glacon_longueur = h * (0.06 + 0.05 * ((k * 7) % 3))
        dessin += f"<path d='M{n(glacon_x - 2.2)} {n(bas_g + epaisseur_neige * 0.4)}L{n(glacon_x + 2.2)} {n(bas_g + epaisseur_neige * 0.4)}L{n(glacon_x)} {n(bas_g + epaisseur_neige * 0.4 + glacon_longueur)}Z' fill='#e8f1fb'/>"
    # fenêtres (un étage en plus si demandé) et porte
    largeur_fenetre, hauteur_fenetre = w * 0.19, h * 0.24
    rangs = [base - h * 0.74] + ([base - h * 0.42] if etage else [])
    for fenetre_y in rangs:
        for fenetre_x in (x + w * 0.14, x + w * 0.67):
            dessin += f"<circle cx='{n(fenetre_x + largeur_fenetre / 2)}' cy='{n(fenetre_y + hauteur_fenetre / 2)}' r='{n(largeur_fenetre * 1.7)}' fill='url(#{lueur})'/>"
            dessin += f"<rect x='{n(fenetre_x)}' y='{n(fenetre_y)}' width='{n(largeur_fenetre)}' height='{n(hauteur_fenetre)}' rx='{n(largeur_fenetre * 0.12)}' fill='{fenetre}'/>"
            dessin += f"<path d='M{n(fenetre_x + largeur_fenetre / 2)} {n(fenetre_y)}V{n(fenetre_y + hauteur_fenetre)}M{n(fenetre_x)} {n(fenetre_y + hauteur_fenetre * 0.45)}H{n(fenetre_x + largeur_fenetre)}' stroke='{mur_o}' stroke-width='{n(largeur_fenetre * 0.09)}'/>"
            dessin += f"<rect x='{n(fenetre_x - largeur_fenetre * 0.14)}' y='{n(fenetre_y + hauteur_fenetre - hauteur_fenetre * 0.02)}' width='{n(largeur_fenetre * 1.28)}' height='{n(hauteur_fenetre * 0.16)}' rx='{n(hauteur_fenetre * 0.08)}' fill='{neige}'/>"
    dy = base - h * 0.38 if not etage else base - h * 0.3
    dessin += f"<path d='M{n(x + w * 0.4)} {n(base)}V{n(dy + w * 0.1)}Q{n(x + w * 0.5)} {n(dy - w * 0.02)} {n(x + w * 0.6)} {n(dy + w * 0.1)}V{n(base)}Z' fill='{toit}'/>"
    dessin += f"<circle cx='{n(x + w * 0.56)}' cy='{n(base - (base - dy) * 0.45)}' r='{n(w * 0.015 + 0.8)}' fill='{fenetre}'/>"
    return dessin


def lampadaire(x, base, h, metal, lumiere, lueur):
    """Lampadaire de ville : halo, mât, socle, lanterne et chapeau enneigé."""
    dessin = f"<circle cx='{n(x)}' cy='{n(base - h)}' r='{n(h * 0.38)}' fill='url(#{lueur})'/>"
    dessin += f"<ellipse cx='{n(x)}' cy='{n(base + 2)}' rx='{n(h * 0.32)}' ry='{n(h * 0.06)}' fill='url(#{lueur})' opacity='.8'/>"
    dessin += f"<rect x='{n(x - h * 0.018)}' y='{n(base - h)}' width='{n(h * 0.036)}' height='{n(h)}' fill='{metal}'/>"
    dessin += f"<rect x='{n(x - h * 0.05)}' y='{n(base - h * 0.06)}' width='{n(h * 0.1)}' height='{n(h * 0.06)}' rx='{n(h * 0.01)}' fill='{metal}'/>"
    dessin += f"<path d='M{n(x - h * 0.07)} {n(base - h)}L{n(x - h * 0.055)} {n(base - h * 1.12)}H{n(x + h * 0.055)}L{n(x + h * 0.07)} {n(base - h)}Z' fill='{lumiere}'/>"
    dessin += f"<path d='M{n(x - h * 0.09)} {n(base - h * 1.12)}L{n(x)} {n(base - h * 1.2)}L{n(x + h * 0.09)} {n(base - h * 1.12)}Z' fill='{metal}'/>"
    dessin += f"<rect x='{n(x - h * 0.085)}' y='{n(base - h * 1.235)}' width='{n(h * 0.17)}' height='{n(h * 0.045)}' rx='{n(h * 0.022)}' fill='#fbfdff'/>"
    return dessin


def bonhomme(x, base, h, volume, contour, ombre, echarpe, echarpe_o, nez="#e98a3a", charbon="#3b3f4a", bois="#6b4e43"):
    """Bonhomme de neige générique : trois boules en volume (volume : dégradé radial), écharpe, carotte, bras en branches."""
    rayon_bas, rayon_milieu, rayon_tete = h * 0.21, h * 0.155, h * 0.115
    y_bas = base - rayon_bas * 0.92
    y_milieu = y_bas - rayon_bas * 0.78 - rayon_milieu * 0.72
    y_tete = y_milieu - rayon_milieu * 0.78 - rayon_tete * 0.7
    dessin = f"<ellipse cx='{n(x + rayon_bas * 0.15)}' cy='{n(base)}' rx='{n(rayon_bas * 1.35)}' ry='{n(rayon_bas * 0.2)}' fill='{ombre}' opacity='.75'/>"
    for cote in (-1, 1):
        a0x, a0y = x + cote * rayon_milieu * 0.8, y_milieu - rayon_milieu * 0.1
        dessin += f"<path d='M{n(a0x)} {n(a0y)}L{n(a0x + cote * h * 0.25)} {n(a0y - h * 0.13)}M{n(a0x + cote * h * 0.16)} {n(a0y - h * 0.08)}L{n(a0x + cote * h * 0.2)} {n(a0y - h * 0.16)}' stroke='{bois}' stroke-width='{n(h * 0.022)}' stroke-linecap='round' fill='none'/>"
    for boule_y, rayon in ((y_bas, rayon_bas), (y_milieu, rayon_milieu), (y_tete, rayon_tete)):
        dessin += f"<circle cx='{n(x)}' cy='{n(boule_y)}' r='{n(rayon)}' fill='url(#{volume})' stroke='{contour}' stroke-width='{n(max(1, h * 0.008))}'/>"
    dessin += f"<path d='M{n(x - rayon_tete * 1.02)} {n(y_tete + rayon_tete * 0.5)}Q{n(x)} {n(y_tete + rayon_tete * 1.0)} {n(x + rayon_tete * 1.02)} {n(y_tete + rayon_tete * 0.5)}L{n(x + rayon_tete * 1.08)} {n(y_tete + rayon_tete * 0.92)}Q{n(x)} {n(y_tete + rayon_tete * 1.42)} {n(x - rayon_tete * 1.08)} {n(y_tete + rayon_tete * 0.92)}Z' fill='{echarpe}'/>"
    dessin += f"<path d='M{n(x + rayon_tete * 0.4)} {n(y_tete + rayon_tete * 1.0)}L{n(x + rayon_tete * 0.85)} {n(y_tete + rayon_tete * 2.3)}L{n(x + rayon_tete * 0.3)} {n(y_tete + rayon_tete * 2.2)}L{n(x + rayon_tete * 0.08)} {n(y_tete + rayon_tete * 1.05)}Z' fill='{echarpe_o}'/>"
    dessin += f"<path d='M{n(x)} {n(y_tete + rayon_tete * 0.02)}L{n(x + rayon_tete * 0.9)} {n(y_tete + rayon_tete * 0.18)}L{n(x)} {n(y_tete + rayon_tete * 0.3)}Z' fill='{nez}'/>"
    for ecart_x in (-0.35, 0.3):
        dessin += f"<circle cx='{n(x + ecart_x * rayon_tete)}' cy='{n(y_tete - rayon_tete * 0.28)}' r='{n(rayon_tete * 0.1)}' fill='{charbon}'/>"
    for k in range(3):
        dessin += f"<circle cx='{n(x)}' cy='{n(y_milieu - rayon_milieu * 0.4 + k * rayon_milieu * 0.4)}' r='{n(rayon_milieu * 0.08)}' fill='{charbon}'/>"
    return dessin


def neige_qui_tombe(zones, nombre, alea, couleur="#ffffff", rmin=1.6, rmax=4.5, opmin=0.55, opmax=0.95):
    """Flocons ronds et doux, répartis dans des rectangles (x0, y0, x1, y1) pondérés par leur surface."""
    surf = [(zone, (zone[2] - zone[0]) * (zone[3] - zone[1])) for zone in zones]
    tot = sum(surface for _, surface in surf)
    dessin = ""
    for _ in range(nombre):
        tirage, acc = alea.uniform(0, tot), 0
        for zone, surface in surf:
            acc += surface
            if tirage <= acc:
                break
        x, y = alea.uniform(zone[0], zone[2]), alea.uniform(zone[1], zone[3])
        rayon = rmin + (rmax - rmin) * alea.random() ** 2.2
        dessin += f"<circle cx='{n(x)}' cy='{n(y)}' r='{n(rayon)}' fill='{couleur}' opacity='{n(alea.uniform(opmin, opmax))}'/>"
    return dessin


def scintillements(points, taille, couleur="#ffffff"):
    """Petits éclats de lumière sur la neige (losanges fins)."""
    dessin = ""
    for x, y, k in points:
        taille_eclat = taille * k
        dessin += f"<path d='M{n(x)} {n(y - taille_eclat)}L{n(x + taille_eclat * 0.22)} {n(y)}L{n(x)} {n(y + taille_eclat)}L{n(x - taille_eclat * 0.22)} {n(y)}ZM{n(x - taille_eclat * 0.7)} {n(y)}L{n(x)} {n(y + taille_eclat * 0.16)}L{n(x + taille_eclat * 0.7)} {n(y)}L{n(x)} {n(y - taille_eclat * 0.16)}Z' fill='{couleur}' opacity='.9'/>"
    return dessin


# ------------------------------------------------------------------ intérieurs et petites scènes (thèmes de saison, 20 novembre 2026)
def fenetre_nuit(x, y, w, h, cadre, ciel_id, neige="#ffffff", alea=None, rideau=None):
    """Fenêtre à petits carreaux sur une nuit d'hiver : ciel en dégradé (identifiant fourni), flocons, appui enneigé,
    rideaux en option (couleur)."""
    hasard = alea or random.Random(int(x + y))
    dessin = f"<rect x='{n(x)}' y='{n(y)}' width='{n(w)}' height='{n(h)}' rx='{n(w * 0.04)}' fill='url(#{ciel_id})'/>"
    dessin += f"<path d='{chemin([(x, y + h * 0.82), (x + w * 0.3, y + h * 0.76), (x + w * 0.65, y + h * 0.8), (x + w, y + h * 0.74), (x + w, y + h), (x, y + h)], ferme=False)}Z' fill='#e8eef7'/>"
    for _ in range(14):
        dessin += f"<circle cx='{n(hasard.uniform(x + 6, x + w - 6))}' cy='{n(hasard.uniform(y + 6, y + h * 0.74))}' r='{n(hasard.uniform(1.4, 3.4))}' fill='{neige}' opacity='{n(hasard.uniform(0.6, 0.95))}'/>"
    epaisseur_cadre = max(6, w * 0.045)
    dessin += f"<rect x='{n(x - epaisseur_cadre / 2)}' y='{n(y - epaisseur_cadre / 2)}' width='{n(w + epaisseur_cadre)}' height='{n(h + epaisseur_cadre)}' rx='{n(w * 0.05)}' fill='none' stroke='{cadre}' stroke-width='{n(epaisseur_cadre)}'/>"
    dessin += f"<path d='M{n(x + w / 2)} {n(y)}V{n(y + h)}M{n(x)} {n(y + h * 0.45)}H{n(x + w)}' stroke='{cadre}' stroke-width='{n(epaisseur_cadre * 0.6)}'/>"
    dessin += f"<rect x='{n(x - epaisseur_cadre * 1.6)}' y='{n(y + h + epaisseur_cadre * 0.3)}' width='{n(w + epaisseur_cadre * 3.2)}' height='{n(epaisseur_cadre * 1.3)}' rx='{n(epaisseur_cadre * 0.4)}' fill='{cadre}'/>"
    if rideau:
        for sens in (-1, 1):
            rideau_x = x - epaisseur_cadre * 2 if sens < 0 else x + w + epaisseur_cadre * 2
            dessin += f"<path d='M{n(rideau_x)} {n(y - epaisseur_cadre * 2)}Q{n(rideau_x + sens * -w * 0.26)} {n(y + h * 0.3)} {n(rideau_x + sens * -w * 0.1)} {n(y + h * 0.62)}Q{n(rideau_x + sens * w * 0.02)} {n(y + h * 0.8)} {n(rideau_x + sens * w * 0.06)} {n(y + h + epaisseur_cadre * 2)}L{n(rideau_x + sens * w * 0.14)} {n(y + h + epaisseur_cadre * 2)}L{n(rideau_x + sens * w * 0.14)} {n(y - epaisseur_cadre * 2)}Z' fill='{rideau}'/>"
    return dessin


def chat_endormi(x, y, taille, pelage, ombre, oreille="#e9a9a0"):
    """Chat roulé en boule, endormi : corps, tête posée, oreilles, queue enroulée, yeux fermés."""
    dessin = f"<ellipse cx='{n(x)}' cy='{n(y + taille * 0.34)}' rx='{n(taille * 0.78)}' ry='{n(taille * 0.1)}' fill='#000000' opacity='.12'/>"
    dessin += f"<path d='M{n(x - taille * 0.7)} {n(y + taille * 0.3)}C{n(x - taille * 0.78)} {n(y - taille * 0.22)} {n(x + taille * 0.5)} {n(y - taille * 0.42)} {n(x + taille * 0.7)} {n(y + taille * 0.12)}C{n(x + taille * 0.76)} {n(y + taille * 0.34)} {n(x - taille * 0.5)} {n(y + taille * 0.4)} {n(x - taille * 0.7)} {n(y + taille * 0.3)}Z' fill='{pelage}'/>"
    for k, dx in enumerate((-0.05, 0.15, 0.35)):
        dessin += f"<path d='M{n(x + taille * dx)} {n(y - taille * (0.24 - 0.02 * k))}Q{n(x + taille * (dx + 0.08))} {n(y - taille * 0.08)} {n(x + taille * (dx + 0.02))} {n(y + taille * 0.06)}' fill='none' stroke='{ombre}' stroke-width='{n(taille * 0.05)}' stroke-linecap='round' opacity='.7'/>"
    dessin += f"<path d='M{n(x + taille * 0.62)} {n(y + taille * 0.22)}C{n(x + taille * 0.4)} {n(y + taille * 0.44)} {n(x - taille * 0.55)} {n(y + taille * 0.44)} {n(x - taille * 0.42)} {n(y + taille * 0.22)}' fill='none' stroke='{ombre}' stroke-width='{n(taille * 0.13)}' stroke-linecap='round'/>"
    tete_x, tete_y, rayon_tete = x - taille * 0.48, y + taille * 0.02, taille * 0.27
    dessin += f"<polygon points='{pts([(tete_x - rayon_tete * 0.85, tete_y - rayon_tete * 0.3), (tete_x - rayon_tete * 0.62, tete_y - rayon_tete * 1.25), (tete_x - rayon_tete * 0.1, tete_y - rayon_tete * 0.7)])}' fill='{pelage}' stroke='{pelage}' stroke-width='{n(taille * 0.03)}' stroke-linejoin='round'/>"
    dessin += f"<polygon points='{pts([(tete_x + rayon_tete * 0.1, tete_y - rayon_tete * 0.75), (tete_x + rayon_tete * 0.62, tete_y - rayon_tete * 1.25), (tete_x + rayon_tete * 0.85, tete_y - rayon_tete * 0.3)])}' fill='{pelage}' stroke='{pelage}' stroke-width='{n(taille * 0.03)}' stroke-linejoin='round'/>"
    dessin += f"<polygon points='{pts([(tete_x - rayon_tete * 0.66, tete_y - rayon_tete * 0.5), (tete_x - rayon_tete * 0.58, tete_y - rayon_tete * 1.0), (tete_x - rayon_tete * 0.3, tete_y - rayon_tete * 0.68)])}' fill='{oreille}'/>"
    dessin += f"<ellipse cx='{n(tete_x)}' cy='{n(tete_y)}' rx='{n(rayon_tete * 1.05)}' ry='{n(rayon_tete * 0.88)}' fill='{pelage}'/>"
    for ecart_x in (-0.38, 0.3):
        dessin += f"<path d='M{n(tete_x + ecart_x * rayon_tete - rayon_tete * 0.16)} {n(tete_y - rayon_tete * 0.02)}Q{n(tete_x + ecart_x * rayon_tete)} {n(tete_y + rayon_tete * 0.12)} {n(tete_x + ecart_x * rayon_tete + rayon_tete * 0.16)} {n(tete_y - rayon_tete * 0.02)}' fill='none' stroke='#4a3a32' stroke-width='{n(taille * 0.022)}' stroke-linecap='round'/>"
    dessin += f"<path d='M{n(tete_x - rayon_tete * 0.06)} {n(tete_y + rayon_tete * 0.2)}L{n(tete_x + rayon_tete * 0.06)} {n(tete_y + rayon_tete * 0.2)}L{n(tete_x)} {n(tete_y + rayon_tete * 0.3)}Z' fill='{oreille}'/>"
    return dessin


def flammes(centre_x, base, h, couleurs=("#f08a2c", "#f7b733", "#fde39a")):
    """Feu de bois en trois flammes emboîtées."""
    dessin = ""
    for k, couleur in enumerate(couleurs):
        echelle = 1 - k * 0.3
        hauteur_flamme, largeur_flamme = h * echelle, h * 0.5 * echelle
        dessin += (
            f"<path d='M{n(centre_x)} {n(base - hauteur_flamme)}C{n(centre_x + largeur_flamme * 0.45)} {n(base - hauteur_flamme * 0.62)} {n(centre_x + largeur_flamme * 0.75)} {n(base - hauteur_flamme * 0.42)} {n(centre_x + largeur_flamme * 0.62)} {n(base - hauteur_flamme * 0.16)}"
            f"C{n(centre_x + largeur_flamme * 0.5)} {n(base)} {n(centre_x - largeur_flamme * 0.5)} {n(base)} {n(centre_x - largeur_flamme * 0.62)} {n(base - hauteur_flamme * 0.16)}C{n(centre_x - largeur_flamme * 0.78)} {n(base - hauteur_flamme * 0.42)} {n(centre_x - largeur_flamme * 0.3)} {n(base - hauteur_flamme * 0.52)} {n(centre_x - largeur_flamme * 0.18)} {n(base - hauteur_flamme * 0.78)}"
            f"C{n(centre_x - largeur_flamme * 0.05)} {n(base - hauteur_flamme * 0.6)} {n(centre_x + largeur_flamme * 0.08)} {n(base - hauteur_flamme * 0.66)} {n(centre_x)} {n(base - hauteur_flamme)}Z' fill='{couleur}'/>"
        )
    return dessin


# ------------------------------------------------------------------ hiver : bouleaux, renard, rouge-gorge, roseaux, glaçons
def bouleau(x, base, h, larg, alea, neige="#fbfdff", tronc="#f2efe8", ombre="#d9d4ca", marque="#3f3a3a"):
    """Bouleau : tronc blanc légèrement effilé, côté ombré, marques sombres, branches fines chargées de neige."""
    dessin = f"<path d='M{n(x - larg / 2)} {n(base)}L{n(x - larg * 0.28)} {n(base - h)}L{n(x + larg * 0.28)} {n(base - h)}L{n(x + larg / 2)} {n(base)}Z' fill='{tronc}'/>"
    dessin += f"<path d='M{n(x + larg * 0.1)} {n(base)}L{n(x + larg * 0.08)} {n(base - h)}L{n(x + larg * 0.28)} {n(base - h)}L{n(x + larg / 2)} {n(base)}Z' fill='{ombre}'/>"
    marques = ""
    for _ in range(int(h / 26)):
        y = alea.uniform(base - h * 0.95, base - 8)
        longueur = larg * alea.uniform(0.3, 0.7)
        hauteur_relative = (base - y) / h
        demi = larg / 2 * (1 - 0.44 * hauteur_relative)
        debut_x = alea.choice((x - demi, x + demi - longueur))
        marques += f"M{n(debut_x)} {n(y)}h{n(longueur)}"
    dessin += f"<path d='{marques}' stroke='{marque}' stroke-width='{n(max(2, larg * 0.09))}' stroke-linecap='round' fill='none'/>"
    branches, neige_branches = "", ""
    for k in range(6):
        y = base - h * (0.42 + 0.1 * k)
        sens = 1 if k % 2 else -1
        longueur = h * alea.uniform(0.16, 0.26) * (1 - k * 0.08)
        x1, y1 = x + sens * longueur, y - longueur * 0.5
        branches += f"M{n(x)} {n(y)}Q{n(x + sens * longueur * 0.5)} {n(y - longueur * 0.08)} {n(x1)} {n(y1)}"
        branches += f"M{n(x + sens * longueur * 0.55)} {n(y - longueur * 0.16)}L{n(x + sens * longueur * 0.72)} {n(y - longueur * 0.48)}"
        neige_branches += f"M{n(x + sens * longueur * 0.2)} {n(y - longueur * 0.06)}Q{n(x + sens * longueur * 0.5)} {n(y - longueur * 0.2)} {n(x1 - sens * longueur * 0.1)} {n(y1 - longueur * 0.02)}"
    dessin += f"<path d='{branches}' stroke='#5d5150' stroke-width='{n(max(1.6, larg * 0.12))}' stroke-linecap='round' fill='none'/>"
    dessin += f"<path d='{neige_branches}' stroke='{neige}' stroke-width='{n(max(2.4, larg * 0.16))}' stroke-linecap='round' fill='none'/>"
    dessin += f"<path d='M{n(x - larg * 0.28)} {n(base - h)}Q{n(x)} {n(base - h - larg * 0.5)} {n(x + larg * 0.28)} {n(base - h)}Z' fill='{neige}'/>"
    return dessin


def renard(x, base, h, poil="#d8742f", poil_o="#b85a22", blanc="#fbf6ee", noir="#3b2f2c"):
    """Renard assis de profil (tourné vers la gauche) : queue touffue au bout blanc, poitrail blanc, pattes noires."""
    dessin = f"<ellipse cx='{n(x + h * 0.05)}' cy='{n(base)}' rx='{n(h * 0.42)}' ry='{n(h * 0.05)}' fill='#c7d5e6' opacity='.8'/>"
    dessin += f"<path d='M{n(x + h * 0.18)} {n(base - h * 0.06)}C{n(x + h * 0.55)} {n(base - h * 0.02)} {n(x + h * 0.62)} {n(base - h * 0.34)} {n(x + h * 0.42)} {n(base - h * 0.42)}C{n(x + h * 0.5)} {n(base - h * 0.26)} {n(x + h * 0.36)} {n(base - h * 0.12)} {n(x + h * 0.1)} {n(base - h * 0.14)}Z' fill='{poil}'/>"
    dessin += f"<path d='M{n(x + h * 0.42)} {n(base - h * 0.42)}C{n(x + h * 0.54)} {n(base - h * 0.46)} {n(x + h * 0.58)} {n(base - h * 0.36)} {n(x + h * 0.52)} {n(base - h * 0.3)}C{n(x + h * 0.5)} {n(base - h * 0.36)} {n(x + h * 0.46)} {n(base - h * 0.38)} {n(x + h * 0.42)} {n(base - h * 0.42)}Z' fill='{blanc}'/>"
    dessin += f"<path d='M{n(x - h * 0.2)} {n(base)}C{n(x - h * 0.24)} {n(base - h * 0.3)} {n(x - h * 0.14)} {n(base - h * 0.56)} {n(x - h * 0.02)} {n(base - h * 0.66)}C{n(x + h * 0.12)} {n(base - h * 0.6)} {n(x + h * 0.26)} {n(base - h * 0.36)} {n(x + h * 0.24)} {n(base)}Z' fill='{poil}'/>"
    dessin += f"<path d='M{n(x + h * 0.06)} {n(base)}C{n(x + h * 0.12)} {n(base - h * 0.2)} {n(x + h * 0.22)} {n(base - h * 0.34)} {n(x + h * 0.22)} {n(base - h * 0.2)}L{n(x + h * 0.24)} {n(base)}Z' fill='{poil_o}'/>"
    dessin += f"<path d='M{n(x - h * 0.16)} {n(base - h * 0.5)}C{n(x - h * 0.08)} {n(base - h * 0.34)} {n(x - h * 0.1)} {n(base - h * 0.14)} {n(x - h * 0.06)} {n(base - h * 0.04)}L{n(x - h * 0.16)} {n(base - h * 0.04)}C{n(x - h * 0.22)} {n(base - h * 0.2)} {n(x - h * 0.22)} {n(base - h * 0.4)} {n(x - h * 0.16)} {n(base - h * 0.5)}Z' fill='{blanc}'/>"
    for patte_x in (-0.15, -0.03):
        dessin += f"<rect x='{n(x + h * patte_x)}' y='{n(base - h * 0.14)}' width='{n(h * 0.06)}' height='{n(h * 0.14)}' rx='{n(h * 0.02)}' fill='{noir}'/>"
    tete_x, tete_y = x - h * 0.1, base - h * 0.7
    dessin += f"<path d='M{n(tete_x - h * 0.3)} {n(tete_y + h * 0.06)}L{n(tete_x - h * 0.06)} {n(tete_y - h * 0.06)}L{n(tete_x + h * 0.14)} {n(tete_y - h * 0.02)}C{n(tete_x + h * 0.16)} {n(tete_y + h * 0.1)} {n(tete_x + h * 0.06)} {n(tete_y + h * 0.16)} {n(tete_x - h * 0.04)} {n(tete_y + h * 0.14)}Z' fill='{poil}'/>"
    dessin += f"<path d='M{n(tete_x - h * 0.3)} {n(tete_y + h * 0.06)}L{n(tete_x - h * 0.1)} {n(tete_y + h * 0.05)}C{n(tete_x - h * 0.06)} {n(tete_y + h * 0.12)} {n(tete_x - h * 0.02)} {n(tete_y + h * 0.15)} {n(tete_x - h * 0.04)} {n(tete_y + h * 0.14)}Z' fill='{blanc}'/>"
    dessin += f"<circle cx='{n(tete_x - h * 0.3)}' cy='{n(tete_y + h * 0.06)}' r='{n(h * 0.022)}' fill='{noir}'/>"
    for oreille_x in (0.02, 0.12):
        dessin += f"<path d='M{n(tete_x + h * (oreille_x - 0.05))} {n(tete_y - h * 0.03)}L{n(tete_x + h * oreille_x)} {n(tete_y - h * 0.2)}L{n(tete_x + h * (oreille_x + 0.06))} {n(tete_y - h * 0.02)}Z' fill='{poil_o if oreille_x > 0.05 else poil}'/>"
        dessin += f"<path d='M{n(tete_x + h * (oreille_x - 0.02))} {n(tete_y - h * 0.04)}L{n(tete_x + h * oreille_x)} {n(tete_y - h * 0.14)}L{n(tete_x + h * (oreille_x + 0.03))} {n(tete_y - h * 0.04)}Z' fill='{noir}' opacity='.75'/>"
    dessin += f"<path d='M{n(tete_x - h * 0.1)} {n(tete_y + h * 0.01)}Q{n(tete_x - h * 0.06)} {n(tete_y - h * 0.01)} {n(tete_x - h * 0.03)} {n(tete_y + h * 0.02)}' fill='none' stroke='{noir}' stroke-width='{n(h * 0.016)}' stroke-linecap='round'/>"
    return dessin


def rouge_gorge(x, y, taille, dos="#8a6f5a", gorge="#e46f35", ventre="#f4ede3", noir="#2f2a28", miroir=False):
    """Rouge-gorge posé, tout rond (tourné vers la gauche ; vers la droite avec miroir) : dos brun, face et poitrine
    orange, ventre clair, queue relevée."""
    sens = -1 if miroir else 1
    abscisse = lambda decalage_x: n(x + sens * decalage_x * taille)
    ordonnee = lambda decalage_y: n(y + decalage_y * taille)
    dessin = f"<path d='M{abscisse(0.3)} {ordonnee(0.0)}L{abscisse(0.66)} {ordonnee(-0.16)}L{abscisse(0.6)} {ordonnee(0.06)}Z' fill='#735a48'/>"
    dessin += f"<circle cx='{abscisse(0)}' cy='{ordonnee(0)}' r='{n(taille * 0.42)}' fill='{dos}'/>"
    dessin += f"<path d='M{abscisse(-0.2)} {ordonnee(0.37)}C{abscisse(0.0)} {ordonnee(0.46)} {abscisse(0.24)} {ordonnee(0.4)} {abscisse(0.34)} {ordonnee(0.24)}C{abscisse(0.18)} {ordonnee(0.3)} {abscisse(-0.02)} {ordonnee(0.26)} {abscisse(-0.2)} {ordonnee(0.37)}Z' fill='{ventre}'/>"
    dessin += f"<path d='M{abscisse(-0.22)} {ordonnee(-0.36)}C{abscisse(-0.48)} {ordonnee(-0.22)} {abscisse(-0.5)} {ordonnee(0.18)} {abscisse(-0.2)} {ordonnee(0.37)}C{abscisse(-0.02)} {ordonnee(0.28)} {abscisse(0.06)} {ordonnee(0.12)} {abscisse(-0.02)} {ordonnee(-0.06)}C{abscisse(-0.1)} {ordonnee(-0.2)} {abscisse(-0.12)} {ordonnee(-0.3)} {abscisse(-0.22)} {ordonnee(-0.36)}Z' fill='{gorge}'/>"
    dessin += f"<path d='M{abscisse(0.02)} {ordonnee(-0.06)}C{abscisse(0.18)} {ordonnee(-0.12)} {abscisse(0.32)} {ordonnee(-0.02)} {abscisse(0.32)} {ordonnee(0.12)}C{abscisse(0.18)} {ordonnee(0.08)} {abscisse(0.08)} {ordonnee(0.06)} {abscisse(0.02)} {ordonnee(-0.06)}Z' fill='#735a48'/>"
    dessin += f"<circle cx='{abscisse(-0.24)}' cy='{ordonnee(-0.16)}' r='{n(taille * 0.045)}' fill='{noir}'/><circle cx='{abscisse(-0.255)}' cy='{ordonnee(-0.175)}' r='{n(taille * 0.014)}' fill='#ffffff'/>"
    dessin += f"<path d='M{abscisse(-0.42)} {ordonnee(-0.13)}L{abscisse(-0.56)} {ordonnee(-0.1)}L{abscisse(-0.42)} {ordonnee(-0.05)}Z' fill='{noir}'/>"
    dessin += f"<path d='M{abscisse(-0.04)} {ordonnee(0.4)}V{ordonnee(0.54)}M{abscisse(0.08)} {ordonnee(0.4)}V{ordonnee(0.54)}' stroke='#6b4a3a' stroke-width='{n(taille * 0.035)}' stroke-linecap='round'/>"
    return dessin


def roseaux(x, base, h, nombre, alea, tige="#a08a6a", neige="#fbfdff"):
    """Touffe de roseaux : tiges courbes, épis bruns coiffés de neige."""
    tetes, tiges = "", ""
    for _ in range(nombre):
        tige_x = x + alea.uniform(-h * 0.25, h * 0.25)
        tige_hauteur = h * alea.uniform(0.6, 1)
        courbure = alea.uniform(-h * 0.12, h * 0.12)
        tiges += f"M{n(tige_x)} {n(base)}Q{n(tige_x + courbure * 0.4)} {n(base - tige_hauteur * 0.6)} {n(tige_x + courbure)} {n(base - tige_hauteur)}"
        tetes += f"<ellipse cx='{n(tige_x + courbure)}' cy='{n(base - tige_hauteur + h * 0.05)}' rx='{n(h * 0.025)}' ry='{n(h * 0.08)}' fill='#8a6a4a'/>"
        tetes += f"<ellipse cx='{n(tige_x + courbure)}' cy='{n(base - tige_hauteur - h * 0.005)}' rx='{n(h * 0.03)}' ry='{n(h * 0.022)}' fill='{neige}'/>"
    return (
        f"<path d='{tiges}' stroke='{tige}' stroke-width='{n(max(1.5, h * 0.018))}' fill='none' stroke-linecap='round'/>"
        + tetes
    )


def glacons(largeur, nombre, alea, degrade_id, haut=10):
    """Rideau de glaçons suspendus à une bordure de neige (pour le haut de l'écran d'accueil)."""
    dessin = f"<path d='{chemin([(0, 0), (largeur, 0), (largeur, haut), (largeur * 0.75, haut * 1.3), (largeur * 0.5, haut * 0.9), (largeur * 0.25, haut * 1.35), (0, haut)], ferme=False)}Z' fill='#fbfdff'/>"
    for k in range(nombre):
        x = (k + 0.5) * largeur / nombre + alea.uniform(-largeur / nombre * 0.25, largeur / nombre * 0.25)
        longueur = alea.choice((0.35, 0.55, 0.8, 1, 0.45, 0.65)) * 70
        w = alea.uniform(5, 9)
        dessin += f"<path d='M{n(x - w)} {n(haut - 2)}Q{n(x - w * 0.3)} {n(haut + longueur * 0.5)} {n(x)} {n(haut + longueur)}Q{n(x + w * 0.3)} {n(haut + longueur * 0.5)} {n(x + w)} {n(haut - 2)}Z' fill='url(#{degrade_id})'/>"
        dessin += f"<path d='M{n(x - w * 0.45)} {n(haut + 2)}Q{n(x - w * 0.2)} {n(haut + longueur * 0.4)} {n(x - w * 0.05)} {n(haut + longueur * 0.7)}' stroke='#ffffff' stroke-width='1.6' fill='none' stroke-linecap='round' opacity='.9'/>"
    return dessin


# ------------------------------------------------------------------ fête de Saint-Nicolas (Lorraine) : âne, pains d'épices, clémentines, façades
def clementine(centre_x, centre_y, rayon, feuille=True, couleur="#f08a2a", couleur_ombre="#d7701a"):
    dessin = f"<circle cx='{n(centre_x)}' cy='{n(centre_y)}' r='{n(rayon)}' fill='{couleur}'/>"
    dessin += f"<path d='M{n(centre_x + rayon * 0.2)} {n(centre_y - rayon * 0.9)}A{n(rayon)} {n(rayon)} 0 0 1 {n(centre_x + rayon * 0.4)} {n(centre_y + rayon * 0.9)}A{n(rayon * 1.2)} {n(rayon * 1.2)} 0 0 0 {n(centre_x + rayon * 0.2)} {n(centre_y - rayon * 0.9)}Z' fill='{couleur_ombre}' opacity='.6'/>"
    dessin += f"<circle cx='{n(centre_x - rayon * 0.35)}' cy='{n(centre_y - rayon * 0.35)}' r='{n(rayon * 0.22)}' fill='#ffffff' opacity='.35'/>"
    if feuille:
        dessin += f"<path d='M{n(centre_x)} {n(centre_y - rayon * 0.9)}C{n(centre_x + rayon * 0.4)} {n(centre_y - rayon * 1.6)} {n(centre_x + rayon * 1.1)} {n(centre_y - rayon * 1.5)} {n(centre_x + rayon * 1.2)} {n(centre_y - rayon * 1.3)}C{n(centre_x + rayon * 0.8)} {n(centre_y - rayon * 0.9)} {n(centre_x + rayon * 0.3)} {n(centre_y - rayon * 0.85)} {n(centre_x)} {n(centre_y - rayon * 0.9)}Z' fill='#3f7d4f'/>"
    return dessin


def coeur_pain_epices(centre_x, centre_y, largeur, rot=0, pate="#b26a35", glacage="#fdf6ea", ruban=None):
    """Cœur de pain d'épices au glaçage blanc (contour en festons et petits points), ruban pour le suspendre en option."""

    def coeur(echelle):
        """Contour fermé du cœur, à l'échelle donnée (1 = taille entière)."""
        w, h = largeur * echelle, largeur * 0.92 * echelle
        return (
            f"M{n(centre_x)} {n(centre_y + h * 0.5)}C{n(centre_x - w * 0.62)} {n(centre_y + h * 0.02)} {n(centre_x - w * 0.62)} {n(centre_y - h * 0.58)} {n(centre_x - w * 0.24)} {n(centre_y - h * 0.52)}"
            f"C{n(centre_x - w * 0.08)} {n(centre_y - h * 0.5)} {n(centre_x)} {n(centre_y - h * 0.36)} {n(centre_x)} {n(centre_y - h * 0.28)}C{n(centre_x)} {n(centre_y - h * 0.36)} {n(centre_x + w * 0.08)} {n(centre_y - h * 0.5)} {n(centre_x + w * 0.24)} {n(centre_y - h * 0.52)}"
            f"C{n(centre_x + w * 0.62)} {n(centre_y - h * 0.58)} {n(centre_x + w * 0.62)} {n(centre_y + h * 0.02)} {n(centre_x)} {n(centre_y + h * 0.5)}Z"
        )

    attribut_rotation = f" transform='rotate({n(rot)} {n(centre_x)} {n(centre_y)})'" if rot else ""
    dessin = f"<g{attribut_rotation}>"
    if ruban:
        dessin += f"<path d='M{n(centre_x)} {n(centre_y - largeur * 0.26)}V{n(centre_y - largeur * 0.62)}' stroke='{ruban}' stroke-width='{n(largeur * 0.05)}'/>"
    dessin += f"<path d='{coeur(1)}' fill='{pate}'/>"
    dessin += f"<path d='{coeur(0.8)}' fill='none' stroke='{glacage}' stroke-width='{n(largeur * 0.035)}' stroke-dasharray='{n(largeur * 0.06)} {n(largeur * 0.04)}' stroke-linecap='round'/>"
    for dx, dy in ((-0.16, -0.06), (0.16, -0.06), (0, 0.14)):
        dessin += f"<circle cx='{n(centre_x + dx * largeur)}' cy='{n(centre_y + dy * largeur)}' r='{n(largeur * 0.035)}' fill='{glacage}'/>"
    return dessin + "</g>"


def facade(x, base, w, h, mur, mur_o, toit, volet, fenetre="#f6d27c", etages=3, neige="#fbfdff"):
    """Haute maison de ville étroite (pierre ocre de Jaumont, enduits colorés) : fenêtres à volets, toit pentu enneigé."""
    dessin = f"<rect x='{n(x)}' y='{n(base - h)}' width='{n(w)}' height='{n(h)}' fill='{mur}'/>"
    dessin += f"<rect x='{n(x + w * 0.7)}' y='{n(base - h)}' width='{n(w * 0.3)}' height='{n(h)}' fill='{mur_o}'/>"
    hauteur_toit = w * 0.55
    dessin += f"<polygon points='{pts([(x - w * 0.06, base - h), (x + w / 2, base - h - hauteur_toit), (x + w * 1.06, base - h)])}' fill='{toit}'/>"
    dessin += f"<path d='M{n(x - w * 0.08)} {n(base - h + 4)}L{n(x + w / 2)} {n(base - h - hauteur_toit - 4)}L{n(x + w * 1.08)} {n(base - h + 4)}Q{n(x + w * 0.8)} {n(base - h - hauteur_toit * 0.2)} {n(x + w / 2)} {n(base - h - hauteur_toit * 0.45)}Q{n(x + w * 0.2)} {n(base - h - hauteur_toit * 0.2)} {n(x - w * 0.08)} {n(base - h + 4)}Z' fill='{neige}'/>"
    largeur_fenetre, hauteur_fenetre = w * 0.22, h / etages * 0.42
    for e in range(etages):
        fenetre_y = base - h + (e + 0.3) * h / etages
        for fenetre_x in (x + w * 0.17, x + w * 0.61):
            dessin += f"<rect x='{n(fenetre_x - largeur_fenetre * 0.32)}' y='{n(fenetre_y)}' width='{n(largeur_fenetre * 0.3)}' height='{n(hauteur_fenetre)}' fill='{volet}'/><rect x='{n(fenetre_x + largeur_fenetre * 1.02)}' y='{n(fenetre_y)}' width='{n(largeur_fenetre * 0.3)}' height='{n(hauteur_fenetre)}' fill='{volet}'/>"
            dessin += f"<rect x='{n(fenetre_x)}' y='{n(fenetre_y)}' width='{n(largeur_fenetre)}' height='{n(hauteur_fenetre)}' rx='{n(largeur_fenetre * 0.1)}' fill='{fenetre}'/>"
    return dessin


def ane(
    x,
    base,
    h,
    robe="#9c958f",
    robe_o="#837c77",
    clair="#d8d1ca",
    sombre="#4d4643",
    couverture="#b8433a",
    frange="#f0c25a",
    panier="#b0814f",
    panier_o="#8e6538",
    contenu=None,
):
    """Âne de profil (tourné vers la gauche), en marche, couverture rouge à franges, panier de bât (contenu : SVG posé dans
    le panier, coordonnées du panier fournies par l'appelant)."""
    longueur = h * 1.2
    corps_x, corps_y = x, base - h * 0.47  # centre du corps (pattes courtes : un âne, pas un cheval)
    dessin = f"<ellipse cx='{n(corps_x + longueur * 0.05)}' cy='{n(base)}' rx='{n(longueur * 0.52)}' ry='{n(h * 0.05)}' fill='#c9d4e2' opacity='.8'/>"
    # pattes (arrière d'abord, plus sombres)
    for position_patte, decal, couleur_patte in (
        (0.3, 0.04, robe_o),
        (-0.28, -0.04, robe_o),
        (0.38, 0, robe),
        (-0.2, 0.02, robe),
    ):
        patte_x = corps_x + longueur * position_patte
        dessin += f"<path d='M{n(patte_x - h * 0.05)} {n(corps_y + h * 0.1)}L{n(patte_x - h * 0.045 + decal * h)} {n(base - h * 0.04)}H{n(patte_x + h * 0.045 + decal * h)}L{n(patte_x + h * 0.05)} {n(corps_y + h * 0.1)}Z' fill='{couleur_patte}'/>"
        dessin += f"<rect x='{n(patte_x - h * 0.05 + decal * h)}' y='{n(base - h * 0.05)}' width='{n(h * 0.1)}' height='{n(h * 0.05)}' rx='{n(h * 0.015)}' fill='{sombre}'/>"
    # queue
    dessin += f"<path d='M{n(corps_x + longueur * 0.44)} {n(corps_y - h * 0.06)}Q{n(corps_x + longueur * 0.54)} {n(corps_y + h * 0.06)} {n(corps_x + longueur * 0.5)} {n(corps_y + h * 0.24)}' stroke='{robe_o}' stroke-width='{n(h * 0.03)}' fill='none' stroke-linecap='round'/>"
    dessin += f"<ellipse cx='{n(corps_x + longueur * 0.5)}' cy='{n(corps_y + h * 0.27)}' rx='{n(h * 0.03)}' ry='{n(h * 0.06)}' fill='{sombre}'/>"
    # corps, ventre
    dessin += (
        f"<ellipse cx='{n(corps_x)}' cy='{n(corps_y)}' rx='{n(longueur * 0.45)}' ry='{n(h * 0.23)}' fill='{robe}'/>"
    )
    dessin += f"<ellipse cx='{n(corps_x)}' cy='{n(corps_y + h * 0.1)}' rx='{n(longueur * 0.3)}' ry='{n(h * 0.09)}' fill='{clair}' opacity='.7'/>"
    # encolure et tête
    cou_x, cou_y = corps_x - longueur * 0.36, corps_y - h * 0.1
    dessin += f"<path d='M{n(cou_x - h * 0.07)} {n(cou_y - h * 0.28)}L{n(cou_x + h * 0.13)} {n(cou_y + h * 0.08)}' stroke='{sombre}' stroke-width='{n(h * 0.06)}' stroke-linecap='round'/>"
    dessin += f"<path d='M{n(cou_x + h * 0.12)} {n(cou_y + h * 0.12)}L{n(cou_x - h * 0.06)} {n(cou_y - h * 0.3)}L{n(cou_x - h * 0.26)} {n(cou_y - h * 0.22)}L{n(cou_x - h * 0.14)} {n(cou_y + h * 0.14)}Z' fill='{robe}'/>"
    tete_x, tete_y = cou_x - h * 0.24, cou_y - h * 0.3
    dessin += f"<ellipse cx='{n(tete_x + h * 0.04)}' cy='{n(tete_y - h * 0.08)}' rx='{n(h * 0.045)}' ry='{n(h * 0.2)}' transform='rotate(-14 {n(tete_x + h * 0.04)} {n(tete_y - h * 0.08)})' fill='{robe_o}'/>"
    dessin += f"<ellipse cx='{n(tete_x + h * 0.12)}' cy='{n(tete_y - h * 0.1)}' rx='{n(h * 0.048)}' ry='{n(h * 0.21)}' transform='rotate(12 {n(tete_x + h * 0.12)} {n(tete_y - h * 0.1)})' fill='{robe}'/>"
    dessin += f"<ellipse cx='{n(tete_x + h * 0.12)}' cy='{n(tete_y - h * 0.1)}' rx='{n(h * 0.022)}' ry='{n(h * 0.14)}' transform='rotate(12 {n(tete_x + h * 0.12)} {n(tete_y - h * 0.1)})' fill='#e7b8b0'/>"
    dessin += f"<path d='M{n(tete_x + h * 0.16)} {n(tete_y + h * 0.04)}C{n(tete_x + h * 0.12)} {n(tete_y - h * 0.1)} {n(tete_x - h * 0.06)} {n(tete_y - h * 0.08)} {n(tete_x - h * 0.16)} {n(tete_y + h * 0.1)}C{n(tete_x - h * 0.22)} {n(tete_y + h * 0.22)} {n(tete_x - h * 0.1)} {n(tete_y + h * 0.28)} {n(tete_x + h * 0.02)} {n(tete_y + h * 0.22)}Z' fill='{robe}'/>"
    dessin += f"<ellipse cx='{n(tete_x - h * 0.13)}' cy='{n(tete_y + h * 0.17)}' rx='{n(h * 0.08)}' ry='{n(h * 0.075)}' fill='{clair}'/>"
    dessin += f"<circle cx='{n(tete_x - h * 0.17)}' cy='{n(tete_y + h * 0.16)}' r='{n(h * 0.012)}' fill='{sombre}'/>"
    dessin += f"<circle cx='{n(tete_x + h * 0.02)}' cy='{n(tete_y + h * 0.02)}' r='{n(h * 0.022)}' fill='{sombre}'/><circle cx='{n(tete_x + h * 0.012)}' cy='{n(tete_y + h * 0.012)}' r='{n(h * 0.007)}' fill='#ffffff'/>"
    # couverture à franges et panier de bât
    cx0, cx1 = corps_x - longueur * 0.22, corps_x + longueur * 0.24
    dessin += f"<path d='M{n(cx0)} {n(corps_y - h * 0.2)}Q{n(corps_x)} {n(corps_y - h * 0.27)} {n(cx1)} {n(corps_y - h * 0.2)}L{n(cx1 + h * 0.02)} {n(corps_y + h * 0.1)}H{n(cx0 - h * 0.02)}Z' fill='{couverture}'/>"
    dessin += f"<path d='M{n(cx0)} {n(corps_y + h * 0.1)}H{n(cx1)}' stroke='{frange}' stroke-width='{n(h * 0.04)}' stroke-dasharray='{n(h * 0.015)} {n(h * 0.015)}'/>"
    px0, px1, py0, py1 = corps_x - longueur * 0.14, corps_x + longueur * 0.18, corps_y - h * 0.12, corps_y + h * 0.2
    if contenu:
        dessin += contenu(px0, px1, py0)
    dessin += f"<path d='M{n(px0)} {n(py0)}H{n(px1)}L{n(px1 - h * 0.04)} {n(py1)}Q{n((px0 + px1) / 2)} {n(py1 + h * 0.05)} {n(px0 + h * 0.04)} {n(py1)}Z' fill='{panier}'/>"
    trame = "".join(f"M{n(px0 + h * 0.03)} {n(py0 + (py1 - py0) * k / 4)}H{n(px1 - h * 0.03)}" for k in range(1, 4))
    trame += "".join(f"M{n(px0 + (px1 - px0) * k / 6)} {n(py0)}V{n(py1)}" for k in range(1, 6))
    dessin += f"<path d='{trame}' stroke='{panier_o}' stroke-width='{n(h * 0.012)}' fill='none' opacity='.7'/>"
    dessin += f"<rect x='{n(px0 - h * 0.02)}' y='{n(py0 - h * 0.02)}' width='{n(px1 - px0 + h * 0.04)}' height='{n(h * 0.04)}' rx='{n(h * 0.02)}' fill='{panier_o}'/>"
    return dessin
