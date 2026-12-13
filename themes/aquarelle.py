"""Aquarelle dessinée en code pour les thèmes de Glacis (maquette du 20 novembre 2026, thème « Hiver »).

Principe (docs/THEMES.md, à compléter si la piste est retenue) :
- un **lavis** = quelques couches transparentes d'une même forme, chacune déformée au hasard (déformation récursive
  des côtés) : le centre est plus chargé, les bords s'effilochent comme une couleur qui a coulé sur le papier ;
- les lavis d'un même objet sont réunis dans un groupe passé au filtre « bord » : pigment accumulé au bord de la
  tache (bord plus foncé), léger tremblé, grain du papier dans la couleur ;
- le **ciel** est peint « mouillé dans le mouillé » (taches très floues), en laissant du papier blanc ;
- le **trait d'encre** sépia, fin et tremblé, parfois interrompu, est posé après la couleur et un peu à côté ;
- le **papier** : grain fin et fibres, posé sur tout le dessin.

Les filtres coûtent cher : un dessin à l'aquarelle porte « cuire » : le moteur le calcule une seule fois en image à
l'ouverture du thème (Themes.cuire) et l'affiche ensuite sans aucun calcul ; en mode léger, il montre le même dessin
sans filtre (les lavis restent, sans grain ni bord). Un ornement (petit, posé sur les cartes) n'a jamais de filtre :
ses lavis et son trait suffisent à cette taille.
"""

import math
from pathlib import Path
from types import SimpleNamespace

PAPIER = "#fbf8f1"
ENCRE = "#4e4139"


def _arrondi_entier(valeur):
    return str(int(round(valeur)))


def _arrondi_dixieme(valeur):
    return f"{valeur:.1f}".rstrip("0").rstrip(".")


def deformer(poly, alea, var=0.08, prof=2):
    """Déformation récursive : chaque côté reçoit un point milieu déplacé au hasard (proportionnel à sa longueur)."""
    points = list(poly)
    for _ in range(prof):
        nouveaux = []
        for i, depart in enumerate(points):
            arrivee = points[(i + 1) % len(points)]
            nouveaux.append(depart)
            longueur = math.hypot(arrivee[0] - depart[0], arrivee[1] - depart[1])
            nouveaux.append(
                (
                    (depart[0] + arrivee[0]) / 2 + alea.gauss(0, longueur * var),
                    (depart[1] + arrivee[1]) / 2 + alea.gauss(0, longueur * var),
                )
            )
        points = nouveaux
    return points


def chemin(points, fin=False):
    """Contour fermé en coordonnées relatives (entières pour les grands dessins, au dixième pour les petits)."""
    format_nombre = _arrondi_dixieme if fin else _arrondi_entier
    trace, (premier_x, premier_y) = f"M{format_nombre(points[0][0])} {format_nombre(points[0][1])}", points[0]
    courant_x, courant_y = float(format_nombre(premier_x)), float(format_nombre(premier_y))
    for x, y in points[1:]:
        dx, dy = float(format_nombre(x - courant_x)), float(format_nombre(y - courant_y))
        if dx or dy:
            trace += f"l{format_nombre(dx)} {format_nombre(dy)}"
            courant_x, courant_y = courant_x + dx, courant_y + dy
    return trace + "z"


def lavis(poly, couleur, alea, couches=4, opacite=0.24, var=0.07, prof=2, fin=False):
    """Une tache de couleur : plusieurs couches transparentes, chacune déformée (sans groupe ni filtre)."""
    base = deformer(poly, alea, var, 1)
    return "".join(
        f"<path d='{chemin(deformer(base, alea, var * .75, prof), fin)}' fill='{couleur}' fill-opacity='{opacite}'/>"
        for _ in range(couches)
    )


def reserve(poly, alea, var=0.04, fin=False, couleur=PAPIER, opacite=1):
    """Blanc du papier gardé (neige, plastron) : une forme opaque couleur papier, un peu irrégulière."""
    return f"<path d='{chemin(deformer(poly, alea, var, 2), fin)}' fill='{couleur}' fill-opacity='{opacite}'/>"


def peint(contenu, prefixe):
    """Groupe passé au filtre « bord » : pigment au bord, tremblé, grain (calculé une fois, voir en tête)."""
    return f"<g filter='url(#{prefixe}-bord)'>{contenu}</g>"


def mouille(contenu, prefixe):
    """Ciel mouillé dans le mouillé : taches très floues."""
    return f"<g filter='url(#{prefixe}-flou)'>{contenu}</g>"


def ellipse(centre_x, centre_y, rayon_x, rayon_y, nombre=10, rot=0):
    """Les points d'une ellipse (centre, rayons, nombre de points, rotation en radians)."""
    cosinus, sinus = math.cos(rot), math.sin(rot)
    return [
        (
            centre_x
            + rayon_x * math.cos(2 * math.pi * k / nombre) * cosinus
            - rayon_y * math.sin(2 * math.pi * k / nombre) * sinus,
            centre_y
            + rayon_x * math.cos(2 * math.pi * k / nombre) * sinus
            + rayon_y * math.sin(2 * math.pi * k / nombre) * cosinus,
        )
        for k in range(nombre)
    ]


def _reechantillonner(points, pas):
    """Ajoute des points sur chaque segment pour qu'aucun ne dépasse `pas` : le trait peut alors trembler régulièrement."""
    resultat = [points[0]]
    for depart, arrivee in zip(points, points[1:]):
        longueur = math.hypot(arrivee[0] - depart[0], arrivee[1] - depart[1])
        k = max(1, int(longueur / pas))
        resultat += [
            (depart[0] + (arrivee[0] - depart[0]) * i / k, depart[1] + (arrivee[1] - depart[1]) * i / k)
            for i in range(1, k + 1)
        ]
    return resultat


def trait(
    points, alea, couleur=ENCRE, largeur=1.4, opacite=0.78, tremble=0.7, pas=7, coupures=0, double=True, fin=False
):
    """Trait d'encre tremblé (deux passages de plume), éventuellement interrompu."""
    format_nombre = _arrondi_dixieme if fin else _arrondi_entier
    points_reguliers = _reechantillonner(points, pas)

    # un passage de plume : points décalés perpendiculairement au trait, éventuellement coupés en morceaux
    def un_passage(larg, opacite_passage):
        dec = [alea.gauss(0, tremble) for _ in points_reguliers]
        dec = [(dec[max(0, i - 1)] + dec[i] + dec[min(len(dec) - 1, i + 1)]) / 3 for i in range(len(dec))]
        points_decales = []
        for i, (x, y) in enumerate(points_reguliers):
            avant, apres = points_reguliers[max(0, i - 1)], points_reguliers[min(len(points_reguliers) - 1, i + 1)]
            normale_x, normale_y = -(apres[1] - avant[1]), apres[0] - avant[0]
            longueur = math.hypot(normale_x, normale_y) or 1
            points_decales.append((x + normale_x / longueur * dec[i], y + normale_y / longueur * dec[i]))
        morceaux, cour = [], [points_decales[0]]
        for point in points_decales[1:]:
            if coupures and len(cour) > 4 and alea.random() < coupures:
                morceaux.append(cour)
                cour = [point]
            else:
                cour.append(point)
        morceaux.append(cour)
        trace = "".join(
            "M" + "L".join(f"{format_nombre(x)} {format_nombre(y)}" for x, y in morceau)
            for morceau in morceaux
            if len(morceau) > 1
        )
        return f"<path d='{trace}' fill='none' stroke='{couleur}' stroke-width='{_arrondi_dixieme(larg)}' stroke-linecap='round' stroke-linejoin='round' stroke-opacity='{_arrondi_dixieme(opacite_passage)}'/>"

    return un_passage(largeur, opacite) + (un_passage(largeur * 0.55, opacite * 0.55) if double else "")


def filtres(prefixe, largeur, hauteur, graine=3):
    """Filtres d'aquarelle d'un dessin cuit (identifiants préfixés par le nom du dessin)."""
    return (
        f"<filter id='{prefixe}-bord' x='-30%' y='-30%' width='160%' height='160%' color-interpolation-filters='sRGB'>"
        f"<feTurbulence type='fractalNoise' baseFrequency='.035' numOctaves='2' seed='{graine}' result='o'/>"
        "<feDisplacementMap in='SourceGraphic' in2='o' scale='5' xChannelSelector='R' yChannelSelector='G' result='b'/>"
        "<feMorphology in='b' operator='erode' radius='1.8' result='e'/>"
        "<feComposite in='b' in2='e' operator='out' result='r'/>"
        "<feGaussianBlur in='r' stdDeviation='.9' result='rf0'/>"
        "<feComponentTransfer in='rf0' result='rf'><feFuncA type='linear' slope='.65'/></feComponentTransfer>"
        "<feBlend in='rf' in2='b' mode='multiply' result='m'/>"
        f"<feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' seed='{graine + 5}' result='g'/>"
        "<feColorMatrix in='g' type='matrix' values='.38 0 0 0 .78 .38 0 0 0 .78 .38 0 0 0 .78 0 0 0 0 1' result='ga'/>"
        "<feComposite in='m' in2='ga' operator='arithmetic' k1='1'/></filter>"
        f"<filter id='{prefixe}-flou' filterUnits='userSpaceOnUse' x='-200' y='-200' width='{largeur + 400}' height='{hauteur + 400}'>"
        "<feGaussianBlur stdDeviation='26'/></filter>"
        f"<filter id='{prefixe}-papier' filterUnits='userSpaceOnUse' x='0' y='0' width='{largeur}' height='{hauteur}'>"
        "<feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' seed='5' result='t'/>"
        "<feColorMatrix in='t' type='matrix' values='0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .38 0 0 0 -1.2 .62'/></filter>"
        f"<filter id='{prefixe}-fibres' filterUnits='userSpaceOnUse' x='0' y='0' width='{largeur}' height='{hauteur}'>"
        "<feTurbulence type='fractalNoise' baseFrequency='.012 .08' numOctaves='2' seed='9' result='t'/>"
        "<feColorMatrix in='t' type='matrix' values='0 0 0 0 .6 0 0 0 0 .55 0 0 0 0 .45 0 0 0 -.9 .42'/></filter>"
    )


def filtre_textures(prefixe, largeur, hauteur, pigment, papier_img, force=0.38):
    """Essai C (21 novembre 2026) : textures d'aquarelle sans sujet (pigment, papier) posées sur tout le dessin cuit.
    Le grain de pigment n'apparaît que là où il y a de la couleur (quantité de pigment déduite de la luminosité), puis
    tout est multiplié par le papier. `pigment` et `papier_img` : images data: (WebP) à la taille du dessin."""
    return (
        f"<filter id='{prefixe}-tex' filterUnits='userSpaceOnUse' x='0' y='0' width='{largeur}' height='{hauteur}' color-interpolation-filters='sRGB'>"
        f"<feImage href='{pigment}' x='0' y='0' width='{largeur}' height='{hauteur}' preserveAspectRatio='none' result='d'/>"
        "<feColorMatrix in='SourceGraphic' type='matrix' values='-.53 -1.79 -.18 0 2.42 -.53 -1.79 -.18 0 2.42 -.53 -1.79 -.18 0 2.42 0 0 0 0 1' result='p'/>"
        "<feComposite in='d' in2='p' operator='arithmetic' k1='1' result='dp'/>"
        f"<feColorMatrix in='dp' type='matrix' values='-{force} 0 0 0 1 -{force} 0 0 0 1 -{force} 0 0 0 1 0 0 0 0 1' result='m'/>"
        "<feComposite in='SourceGraphic' in2='m' operator='arithmetic' k1='1' result='g'/>"
        f"<feImage href='{papier_img}' x='0' y='0' width='{largeur}' height='{hauteur}' preserveAspectRatio='none' result='pa'/>"
        "<feComposite in='g' in2='pa' operator='arithmetic' k1='1'/></filter>"
    )


def papier(prefixe, largeur, hauteur):
    """Fond de papier (à poser en premier) et grain (à poser en dernier)."""
    return (
        f"<rect width='{largeur}' height='{hauteur}' fill='{PAPIER}'/>",
        f"<rect width='{largeur}' height='{hauteur}' filter='url(#{prefixe}-papier)' opacity='.55'/>"
        f"<rect width='{largeur}' height='{hauteur}' filter='url(#{prefixe}-fibres)' opacity='.3'/>",
    )


# ---------------------------------------------------------------------------------------------------------------
# Convertisseur (21 novembre 2026) : un dessin à plat de l'atelier devient une aquarelle, forme par forme.
#   - forme colorée            -> lavis (couches transparentes déformées), regroupées par paquets d'objets voisins
#   - forme presque blanche    -> blanc du papier gardé (forme opaque, à peine irrégulière)
#   - petite forme (détail)    -> gardée nette (yeux, fenêtres, lumières)
#   - forme à dégradé, groupe à filtre ou découpe -> gardée telle quelle (transformations appliquées)
#   - trait (stroke)           -> trait tremblé de la même couleur
#   - sujets de taille moyenne -> trait d'encre sépia, fin, parfois interrompu
# Pur Python, sans dépendance : chemins M L H V C S Q T A Z (absolus et relatifs), rect, circle, ellipse, polygon,
# polyline, line ; transformations translate, rotate, scale, matrix ; opacités et couleurs héritées des groupes.
import re as _re
import xml.etree.ElementTree as _ET

_NS = "http://www.w3.org/2000/svg"
_HERITE = ("fill", "stroke", "stroke-width", "fill-opacity", "stroke-opacity")


def _mat(texte):
    """Matrice SVG (a, b, c, d, e, f) d'un attribut transform : translate, scale, rotate ou matrix, composés dans l'ordre."""
    matrice = (1, 0, 0, 1, 0, 0)
    for nom, args in _re.findall(r"(\w+)\s*\(([^)]*)\)", texte or ""):
        valeurs = [float(x) for x in _re.split(r"[\s,]+", args.strip()) if x]
        if nom == "translate":
            nouvelle = (1, 0, 0, 1, valeurs[0], valeurs[1] if len(valeurs) > 1 else 0)
        elif nom == "scale":
            nouvelle = (valeurs[0], 0, 0, valeurs[1] if len(valeurs) > 1 else valeurs[0], 0, 0)
        elif nom == "rotate":
            angle = math.radians(valeurs[0])
            cosinus, sinus = math.cos(angle), math.sin(angle)
            nouvelle = (cosinus, sinus, -sinus, cosinus, 0, 0)
            if len(valeurs) == 3:
                nouvelle = _mul(
                    _mul((1, 0, 0, 1, valeurs[1], valeurs[2]), nouvelle), (1, 0, 0, 1, -valeurs[1], -valeurs[2])
                )
        elif nom == "matrix":
            nouvelle = tuple(valeurs[:6])
        else:
            continue
        matrice = _mul(matrice, nouvelle)
    return matrice


def _mul(gauche, droite):
    """Produit de deux matrices SVG : appliquer `droite`, puis `gauche`."""
    return (
        gauche[0] * droite[0] + gauche[2] * droite[1],
        gauche[1] * droite[0] + gauche[3] * droite[1],
        gauche[0] * droite[2] + gauche[2] * droite[3],
        gauche[1] * droite[2] + gauche[3] * droite[3],
        gauche[0] * droite[4] + gauche[2] * droite[5] + gauche[4],
        gauche[1] * droite[4] + gauche[3] * droite[5] + gauche[5],
    )


def _app(matrice, point):
    """Applique une matrice SVG à un point."""
    return (
        matrice[0] * point[0] + matrice[2] * point[1] + matrice[4],
        matrice[1] * point[0] + matrice[3] * point[1] + matrice[5],
    )


def _bezier(depart, controle_depart, controle_arrivee, arrivee, nombre):
    """Points d'une courbe de Bézier cubique (sans le point de départ), `nombre` pas."""
    return [
        (
            (1 - fraction) ** 3 * depart[0]
            + 3 * (1 - fraction) ** 2 * fraction * controle_depart[0]
            + 3 * (1 - fraction) * fraction * fraction * controle_arrivee[0]
            + fraction**3 * arrivee[0],
            (1 - fraction) ** 3 * depart[1]
            + 3 * (1 - fraction) ** 2 * fraction * controle_depart[1]
            + 3 * (1 - fraction) * fraction * fraction * controle_arrivee[1]
            + fraction**3 * arrivee[1],
        )
        for fraction in (k / nombre for k in range(1, nombre + 1))
    ]


def _arc(depart, rayon_x, rayon_y, phi, grand, sens, arrivee):
    """Arc elliptique SVG -> points (conversion par le centre, recommandations SVG F.6.5)."""
    if rayon_x == 0 or rayon_y == 0 or depart == arrivee:
        return [arrivee]
    rayon_x, rayon_y, phi = abs(rayon_x), abs(rayon_y), math.radians(phi)
    cosinus, sinus = math.cos(phi), math.sin(phi)
    dx, dy = (depart[0] - arrivee[0]) / 2, (depart[1] - arrivee[1]) / 2
    x1, y1 = cosinus * dx + sinus * dy, -sinus * dx + cosinus * dy
    exces = x1 * x1 / rayon_x / rayon_x + y1 * y1 / rayon_y / rayon_y
    if exces > 1:
        rayon_x, rayon_y = rayon_x * math.sqrt(exces), rayon_y * math.sqrt(exces)
    num = rayon_x * rayon_x * rayon_y * rayon_y - rayon_x * rayon_x * y1 * y1 - rayon_y * rayon_y * x1 * x1
    coefficient = math.sqrt(max(0, num / (rayon_x * rayon_x * y1 * y1 + rayon_y * rayon_y * x1 * x1))) * (
        -1 if grand == sens else 1
    )
    cx1, cy1 = coefficient * rayon_x * y1 / rayon_y, -coefficient * rayon_y * x1 / rayon_x
    centre_x, centre_y = (
        cosinus * cx1 - sinus * cy1 + (depart[0] + arrivee[0]) / 2,
        sinus * cx1 + cosinus * cy1 + (depart[1] + arrivee[1]) / 2,
    )
    ang = lambda un_x, un_y, deux_x, deux_y: math.atan2(un_x * deux_y - un_y * deux_x, un_x * deux_x + un_y * deux_y)
    angle_depart = ang(1, 0, (x1 - cx1) / rayon_x, (y1 - cy1) / rayon_y)
    angle_parcouru = ang((x1 - cx1) / rayon_x, (y1 - cy1) / rayon_y, (-x1 - cx1) / rayon_x, (-y1 - cy1) / rayon_y)
    if not sens and angle_parcouru > 0:
        angle_parcouru -= 2 * math.pi
    elif sens and angle_parcouru < 0:
        angle_parcouru += 2 * math.pi
    nombre = max(4, int(abs(angle_parcouru) / (math.pi / 10)))
    return [
        (
            centre_x
            + rayon_x * math.cos(angle_depart + angle_parcouru * coefficient / nombre) * cosinus
            - rayon_y * math.sin(angle_depart + angle_parcouru * coefficient / nombre) * sinus,
            centre_y
            + rayon_x * math.cos(angle_depart + angle_parcouru * coefficient / nombre) * sinus
            + rayon_y * math.sin(angle_depart + angle_parcouru * coefficient / nombre) * cosinus,
        )
        for coefficient in range(1, nombre + 1)
    ]


def _quadratique_en_points(depart, controle, arrivee):
    """Courbe quadratique passée en cubique (deux tiers du chemin vers le point de contrôle), en 6 points."""
    return _bezier(
        depart,
        (depart[0] + 2 / 3 * (controle[0] - depart[0]), depart[1] + 2 / 3 * (controle[1] - depart[1])),
        (arrivee[0] + 2 / 3 * (controle[0] - arrivee[0]), arrivee[1] + 2 / 3 * (controle[1] - arrivee[1])),
        arrivee,
        6,
    )


def _chemin_points(trace):
    """Chemin SVG -> liste de sous-chemins [(points, fermé)]."""
    # le chemin SVG est découpé en commandes (les lettres) et en nombres
    jetons = _re.findall(r"[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", trace)
    sous, pts, i, cmd = [], [], 0, None
    cur = deb = (0.0, 0.0)
    ctrl = None

    def nombre_suivant():
        nonlocal i
        i += 1
        return float(jetons[i - 1])

    # commande par commande : majuscule = coordonnées absolues, minuscule = relatives au point courant (cur)
    while i < len(jetons):
        if _re.match(r"[A-Za-z]", jetons[i]):
            cmd = jetons[i]
            i += 1
            if cmd in "Zz":
                if pts:
                    sous.append((pts, True))
                pts, cur, ctrl = [], deb, None
                continue
        rel = cmd.islower()
        lettre = cmd.upper()
        origine_x, origine_y = cur if rel else (0, 0)
        # M ouvre un sous-chemin ; les nombres qui suivent sans lettre sont des segments droits (L)
        if lettre == "M":
            if pts:
                sous.append((pts, False))
            cur = deb = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            pts = [cur]
            cmd = "l" if rel else "L"
            ctrl = None
        elif lettre == "L":
            cur = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            pts.append(cur)
            ctrl = None
        elif lettre == "H":
            cur = ((cur[0] if rel else 0) + nombre_suivant(), cur[1])
            pts.append(cur)
            ctrl = None
        elif lettre == "V":
            cur = (cur[0], (cur[1] if rel else 0) + nombre_suivant())
            pts.append(cur)
            ctrl = None
        # courbe cubique ; avec S, le 1er point de contrôle est le symétrique du précédent
        elif lettre in "CS":
            if lettre == "C":
                controle_1 = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            else:
                controle_1 = (2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]) if ctrl else cur
            controle_2 = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            arrivee = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            pts += _bezier(cur, controle_1, controle_2, arrivee, 8)
            ctrl, cur = controle_2, arrivee
        # courbe quadratique, passée en cubique ; avec T, point de contrôle symétrique du précédent
        elif lettre in "QT":
            if lettre == "Q":
                controle = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            else:
                controle = (2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]) if ctrl else cur
            arrivee = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            pts += _quadratique_en_points(cur, controle, arrivee)
            ctrl, cur = controle, arrivee
        elif lettre == "A":
            rayon_x, rayon_y, phi, grand_arc, sens_arc = (nombre_suivant() for _ in range(5))
            arrivee = (origine_x + nombre_suivant(), origine_y + nombre_suivant())
            pts += _arc(cur, rayon_x, rayon_y, phi, int(grand_arc), int(sens_arc), arrivee)
            cur = arrivee
            ctrl = None
        else:
            i += 1
    if pts:
        sous.append((pts, False))
    return sous


def _forme_points(e, pas=4.0):
    """Éléments SVG simples (path, rect, circle, ellipse, polygon, polyline, line) -> sous-chemins [(points, fermé)]."""
    balise = e.tag.split("}")[-1]
    lire = lambda k, defaut=0: float(e.get(k, defaut) or defaut)
    if balise == "path":
        return _chemin_points(e.get("d", ""))
    if balise == "rect":
        x, y, w, h = lire("x"), lire("y"), lire("width"), lire("height")
        return [([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], True)]
    if balise in ("circle", "ellipse"):
        rayon_x = lire("r") if balise == "circle" else lire("rx")
        rayon_y = lire("r") if balise == "circle" else lire("ry")
        nombre = max(12, min(64, int(math.pi * (rayon_x + rayon_y) / pas)))
        return [
            (
                [
                    (
                        lire("cx") + rayon_x * math.cos(2 * math.pi * k / nombre),
                        lire("cy") + rayon_y * math.sin(2 * math.pi * k / nombre),
                    )
                    for k in range(nombre)
                ],
                True,
            )
        ]
    if balise in ("polygon", "polyline"):
        valeurs = [float(x) for x in _re.split(r"[\s,]+", e.get("points", "").strip()) if x]
        return [(list(zip(valeurs[0::2], valeurs[1::2])), balise == "polygon")]
    if balise == "line":
        return [([(lire("x1"), lire("y1")), (lire("x2"), lire("y2"))], False)]
    return []


def _hex(couleur):
    """Couleur CSS (#rgb, #rrggbb ou un nom courant) -> « #rrggbb », ou None si elle n'est pas comprise."""
    couleur = (couleur or "").strip().lower()
    noms = {"white": "#ffffff", "black": "#000000", "red": "#ff0000"}
    couleur = noms.get(couleur, couleur)
    if _re.fullmatch(r"#[0-9a-f]{3}", couleur):
        couleur = "#" + "".join(x * 2 for x in couleur[1:])
    return couleur if _re.fullmatch(r"#[0-9a-f]{6}", couleur) else None


def _lum(couleur):
    rouge, vert, bleu = (int(couleur[i : i + 2], 16) / 255 for i in (1, 3, 5))
    return 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu


def _aire(points):
    """Aire d'un polygone (formule des lacets)."""
    return (
        abs(
            sum(
                points[i][0] * points[(i + 1) % len(points)][1] - points[(i + 1) % len(points)][0] * points[i][1]
                for i in range(len(points))
            )
        )
        / 2
    )


def _alleger(points, pas, maxi=24):
    """Garde environ un point tous les `pas` pixels (au moins 5, au plus `maxi`) avant la déformation."""
    if len(points) < 6:
        return points
    per = sum(
        math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) for i in range(1, len(points))
    )
    k = max(1, int(len(points) / max(5, min(maxi, per / pas))))
    return points[::k]


def _densifier(points, pas):
    """Ajoute des points pour qu'aucun côté ne dépasse `pas` (une grande forme ondule doucement, sans grosses vagues)."""
    nouveaux = []
    for i, depart in enumerate(points):
        arrivee = points[(i + 1) % len(points)]
        nouveaux.append(depart)
        k = int(math.hypot(arrivee[0] - depart[0], arrivee[1] - depart[1]) / pas)
        nouveaux += [
            (depart[0] + (arrivee[0] - depart[0]) * j / (k + 1), depart[1] + (arrivee[1] - depart[1]) * j / (k + 1))
            for j in range(1, k + 1)
        ]
    return nouveaux


_SANS_TRANSFORMATION = (1, 0, 0, 1, 0, 0)


def _garder_tel_quel(element, matrice, opacite):
    """Recopie l'élément sans le convertir, dans un groupe qui porte sa transformation et son opacité (si besoin)."""
    texte = _ET.tostring(element, encoding="unicode")
    transformation = "matrix(" + " ".join(f"{valeur:.4f}".rstrip("0").rstrip(".") for valeur in matrice) + ")"
    if matrice != _SANS_TRANSFORMATION or opacite < 0.999:
        return f"<g transform='{transformation}' opacity='{opacite:.2f}'>{texte}</g>"
    return texte


def _lavis_et_encre(fermes, couleur, opacite, taille, lavis_peints, apres, reglages):
    """Un lavis de 2 ou 3 couches (3 pour les grandes formes), puis un trait d'encre fin pour les formes de taille
    moyenne et assez foncées. Les lavis vont dans `lavis_peints` (groupe au filtre), l'encre dans `apres`."""
    dimension, fin, alea = reglages.dimension, reglages.fin, reglages.alea
    # les opacités des couches se cumulent jusqu'à la couverture voulue
    couches = 3 if taille > 0.03 else 2
    opacite_couche = 1 - (1 - reglages.couverture * opacite) ** (1 / couches)
    deformation = 0.045 if taille < 0.2 else 0.025
    bases = [
        deformer(
            _densifier(_alleger(forme, dimension * 0.025, 40 if fin else 24), dimension * 0.035), alea, deformation, 1
        )
        for forme in fermes
    ]
    for _ in range(couches):
        lavis_peints.append(
            f"<path d='{''.join(chemin(deformer(base, alea, deformation * .7, 1), fin) for base in bases)}' fill='{couleur}' fill-opacity='{opacite_couche:.2f}'/>"
        )
    if reglages.encre_min <= taille <= reglages.encre_max and _lum(couleur) < 0.8:
        for forme in fermes:
            apres.append(
                trait(
                    _alleger(forme, dimension * 0.012) + [forme[0]],
                    alea,
                    largeur=dimension * 0.0007 + 0.3,
                    opacite=0.42,
                    tremble=dimension * 0.0004,
                    pas=dimension * 0.006,
                    coupures=0.1,
                    double=False,
                    fin=fin,
                )
            )


def _remplir(fermes, couleur, opacite, taille, nombre_points, lavis_peints, apres, reglages):
    """Le remplissage d'une forme : aplat si elle est minuscule, aplat déformé si elle est presque blanche, sinon lavis."""
    dimension, fin = reglages.dimension, reglages.fin
    if taille < reglages.detail or nombre_points < 3:
        # une forme minuscule : un simple aplat
        apres.append(
            f"<path d='{''.join(chemin(forme, fin) for forme in fermes)}' fill='{couleur}' fill-opacity='{opacite:.2f}'/>"
        )
    elif _lum(couleur) > 0.92:
        # une couleur presque blanche : un seul aplat un peu déformé, sans couches
        contours = "".join(
            chemin(
                deformer(_densifier(_alleger(forme, dimension * 0.03), dimension * 0.05), reglages.alea, 0.02, 1), fin
            )
            for forme in fermes
        )
        apres.append(f"<path d='{contours}' fill='{couleur}' fill-opacity='{opacite:.2f}'/>")
    else:
        _lavis_et_encre(fermes, couleur, opacite, taille, lavis_peints, apres, reglages)


def _tracer_contour(formes, style, matrice, opacite, couleur, apres, reglages):
    """Le contour devient un trait tremblé, d'épaisseur suivant l'échelle de la transformation."""
    dimension = reglages.dimension
    epaisseur = float(style.get("stroke-width") or 1) * math.sqrt(
        abs(matrice[0] * matrice[3] - matrice[1] * matrice[2])
    )
    opacite_trait = opacite * float(style.get("stroke-opacity") or 1)
    for points, ferme in formes:
        apres.append(
            trait(
                points + ([points[0]] if ferme else []),
                reglages.alea,
                couleur=couleur,
                largeur=epaisseur,
                opacite=min(1, opacite_trait * 0.9),
                tremble=min(epaisseur * 0.25, dimension * 0.0006),
                pas=max(2, dimension * 0.004),
                double=False,
                fin=reglages.fin,
            )
        )


def _convertir(element, matrice, opacite, heritage, lavis_peints, apres, reglages):
    """Convertit un élément SVG et ses enfants : les lavis vont dans `lavis_peints`, le reste (aplats, traits,
    éléments gardés tels quels) dans `apres`."""
    balise = element.tag.split("}")[-1]
    # les styles (remplissage, trait…) viennent du groupe parent et sont surchargés par l'élément
    style = dict(heritage)
    style.update({k: element.get(k) for k in _HERITE if element.get(k) is not None})
    # la transformation de l'élément s'ajoute à celle de ses parents ; les opacités se multiplient
    matrice = _mul(matrice, _mat(element.get("transform")))
    opacite *= float(element.get("opacity", 1))
    # un groupe avec filtre, découpe ou masque est gardé tel quel ; sinon on convertit ses enfants un à un
    if balise == "g":
        if element.get("filter") or element.get("clip-path") or element.get("mask"):
            apres.append(_garder_tel_quel(element, matrice, opacite))
            return
        for enfant in element:
            _convertir(enfant, matrice, opacite, style, lavis_peints, apres, reglages)
        return
    sous_chemins = _forme_points(element, reglages.dimension * 0.012)
    if not sous_chemins:
        return
    remplissage = style.get("fill", "#000000")
    # un dégradé, un filtre ou une découpe : l'élément est gardé tel quel, sans lavis
    if (remplissage or "").startswith("url(") or element.get("filter") or element.get("clip-path"):
        apres.append(_garder_tel_quel(element, matrice, opacite))
        return
    formes = [([_app(matrice, point) for point in sous], ferme) for sous, ferme in sous_chemins]
    tous = [point for sous, _ in formes for point in sous]
    largeur_forme = max(sommet[0] for sommet in tous) - min(sommet[0] for sommet in tous)
    hauteur_forme = max(sommet[1] for sommet in tous) - min(sommet[1] for sommet in tous)
    taille = max(largeur_forme, hauteur_forme) / reglages.dimension
    couleur = _hex(remplissage) if remplissage not in (None, "none") else None
    # le remplissage devient un lavis
    if couleur and balise != "line" and any(len(sous) > 2 for sous, _ in formes):
        fermes = [sous for sous, _ in formes if len(sous) > 2]
        opacite_remplissage = opacite * float(style.get("fill-opacity") or 1)
        _remplir(fermes, couleur, opacite_remplissage, taille, len(tous), lavis_peints, apres, reglages)
    # le contour est tracé comme un trait tremblé
    couleur_trait = style.get("stroke")
    couleur_contour = _hex(couleur_trait) if couleur_trait not in (None, "none") else None
    if couleur_contour:
        _tracer_contour(formes, style, matrice, opacite, couleur_contour, apres, reglages)


def _sans_fond_degrade(elements, largeur):
    """Les éléments, moins le premier grand rectangle à dégradé (ciel ou mur), que l'image `ciel` remplace."""
    gardes = []
    for element in elements:
        est_fond = (
            element.tag.endswith("rect")
            and str(element.get("fill", "")).startswith("url(")
            and float(element.get("width", 0) or 0) >= largeur * 0.9
        )
        if not (est_fond and not gardes):
            gardes.append(element)
    return gardes


def aquarelliser(
    svg,
    viewbox,
    alea,
    *,
    paquet=8,
    cuit=True,
    prefixe="aq",
    ciel=None,
    ciel_haut=0.78,
    encre_min=0.012,
    encre_max=0.12,
    detail=0.007,
    couverture=0.74,
    fin=None,
):
    """Dessin à plat -> aquarelle. `viewbox` : « x y l h » ; `cuit` : groupes au filtre « bord » de `prefixe` (fond cuit) ;
    `ciel` : image data: qui remplace les grands fonds à dégradé (ciel, mur) ; tailles relatives à la plus grande
    dimension du dessin (`detail` : forme gardée nette en dessous ; `encre_min`/`encre_max` : sujets cernés d'encre)."""
    origine_x, origine_y, largeur, hauteur = (float(valeur) for valeur in viewbox.split())
    dimension = max(largeur, hauteur)
    fin = (dimension < 400) if fin is None else fin
    reglages = SimpleNamespace(
        alea=alea,
        dimension=dimension,
        fin=fin,
        detail=detail,
        couverture=couverture,
        encre_min=encre_min,
        encre_max=encre_max,
    )
    racine = _ET.fromstring(f'<svg xmlns="{_NS}">{svg}</svg>')
    defs = "".join(_ET.tostring(enfant, encoding="unicode") for enfant in racine if enfant.tag.endswith("defs"))
    sortie = []
    elements = [enfant for enfant in racine if not enfant.tag.endswith("defs")]
    if ciel:
        sortie.append(
            f"<image href='{ciel}' x='{origine_x:g}' y='{origine_y - hauteur * .035 * (ciel_haut < 1):g}' width='{largeur:g}' height='{hauteur * ciel_haut:g}' preserveAspectRatio='none'/>"
        )
        elements = _sans_fond_degrade(elements, largeur)
    # les éléments sont convertis par paquets d'objets voisins, dont les lavis partagent un même groupe (un seul filtre)
    for debut in range(0, len(elements), paquet):
        lavis_peints, apres = [], []
        for element in elements[debut : debut + paquet]:
            _convertir(element, _SANS_TRANSFORMATION, 1, {}, lavis_peints, apres, reglages)
        if lavis_peints:
            sortie.append(peint("".join(lavis_peints), prefixe) if cuit else "<g>" + "".join(lavis_peints) + "</g>")
        sortie += apres
    return defs + "".join(sortie)


# ---------------------------------------------------------------------------------------------------------------
TEXTURES = Path(__file__).resolve().parent / "textures"


def texture(nom):
    """Texture préparée (themes/textures, voir son LISEZ-MOI) en image data:."""
    import base64

    return "data:image/webp;base64," + base64.b64encode((TEXTURES / f"{nom}.webp").read_bytes()).decode()


def peindre_fond(svg, prefixe, ciel=None, graine=1, ciel_haut=0.78, **reglages):
    """Fond 1 600 x 900 à plat -> fond à l'aquarelle à cuire : lavis, encre, ciel ou mur en texture, grain de pigment
    et papier (textures sans sujet, themes/textures)."""
    import random

    alea = random.Random(graine)
    corps = aquarelliser(
        svg,
        "0 0 1600 900",
        alea,
        prefixe=prefixe,
        ciel=texture(ciel) if ciel else None,
        ciel_haut=ciel_haut,
        **reglages,
    )
    return (
        "<defs>"
        + filtres(prefixe, 1600, 900, graine)
        + filtre_textures(prefixe, 1600, 900, texture("pigment"), texture("papier"))
        + "</defs>"
        + f"<g filter='url(#{prefixe}-tex)'><rect width='1600' height='900' fill='{PAPIER}'/>"
        + corps
        + "</g>"
    )


def theme_aquarelle(ills, theme, prefixe, ciel=None, ciel_haut=0.78, graine=3):
    """Thème à plat (illustrations de l'atelier) -> le même thème à l'aquarelle : fond peint et cuit (textures),
    ornements en lavis et trait d'encre, sans filtre (ils restent légers sur les cartes)."""
    import random

    alea = random.Random(graine)
    out = {}
    for k, illustration in ills.items():
        if k == theme.get("fond"):
            out[k] = {
                "viewBox": illustration["viewBox"],
                "svg": peindre_fond(illustration["svg"], prefixe, ciel=ciel, graine=graine, ciel_haut=ciel_haut),
                "cuire": True,
            }
        else:
            out[k] = {
                "viewBox": illustration["viewBox"],
                "svg": aquarelliser(
                    illustration["svg"],
                    illustration["viewBox"],
                    alea,
                    cuit=False,
                    paquet=10**6,
                    detail=0.025,
                    encre_min=0.12,
                    encre_max=0.7,
                    couverture=0.82,
                ),
            }
    return out, dict(theme)
