"""Thème « Hiver » à l'aquarelle.

Même scène que themes/hiver.py (matin clair au bord du lac gelé, bouleaux, sapins, renard, roseaux), repeinte à
l'aquarelle avec themes/aquarelle.py : beaucoup de papier blanc, couleurs pâles, trait d'encre sépia. Le fond est
« cuit » (calculé une fois par le moteur) ; les ornements (glaçons de l'accueil, rouge-gorge) n'ont aucun filtre.
Rien de l'univers d'un livre connu : le renard est un renard roux des neiges, assis, vu de profil.
"""

import math, random, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from aquarelle import (
    PAPIER,
    ENCRE,
    lavis,
    reserve,
    peint,
    mouille,
    ellipse,
    trait,
    filtres,
    filtre_textures,
    papier,
    chemin,
    deformer,
)
from atelier import illustration, ornement, ecrire, degrade_lin

LARGEUR, HAUTEUR, PREFIXE = 1600, 900, "hiva"
PETROLE = "#245a6b"


def bouleau(x, base, h, larg, alea):
    """Bouleau : tronc en lavis gris clair, marques sombres et branches fines à l'encre."""
    # le tronc en lavis gris clair, puis une tache bleutée posée au pied
    lav = lavis(
        [(x, base), (x + 1, base - h * 0.97), (x + larg * 0.34, base - h), (x + larg * 0.5, base)],
        "#cdc6bd",
        alea,
        3,
        0.13,
        0.02,
    )
    lav += lavis(
        [
            (x - larg * 0.7, base + 2),
            (x + larg * 1.4, base - 3),
            (x + larg * 1.8, base + 6),
            (x - larg * 0.3, base + 9),
        ],
        "#b7c3dd",
        alea,
        2,
        0.22,
        0.1,
    )
    # à l'encre : les deux bords du tronc
    encre = trait([(x - larg / 2, base), (x - larg * 0.35, base - h)], alea, largeur=1.2, coupures=0.05)
    encre += trait([(x + larg / 2, base), (x + larg * 0.35, base - h)], alea, largeur=1.1, opacite=0.6, coupures=0.08)
    # de petits traits sombres en travers du tronc, environ un par 38 px de hauteur, d'un côté ou de l'autre au hasard
    for _ in range(int(h / 38)):
        y = base - alea.uniform(0.06, 0.94) * h
        cote = alea.choice((-1, 1))
        longueur = larg * alea.uniform(0.18, 0.38)
        bord = x + cote * larg * (0.5 - 0.15 * (base - y) / h)
        bout_x = bord - cote * longueur
        encre += trait(
            [(bord, y), (bout_x, y + alea.uniform(-1.5, 1.5))],
            alea,
            couleur="#3b3431",
            largeur=alea.uniform(1.8, 2.8),
            opacite=0.7,
            tremble=0.3,
            pas=3,
            double=False,
        )
    # une branche environ tous les 60 px de hauteur, en alternant gauche et droite, avec deux brindilles chacune
    for k in range(int(h / 60)):
        y = base - h * (0.38 + 0.6 * k / max(1, int(h / 60))) - alea.uniform(0, 14)
        cote = 1 if k % 2 else -1
        longueur = alea.uniform(55, 115) * (1 - 0.4 * (base - y) / h)
        depart_x = x + cote * larg * 0.3
        bout = (depart_x + cote * longueur, y - longueur * alea.uniform(0.35, 0.65))
        encre += trait(
            [(depart_x, y), ((depart_x + bout[0]) / 2 + alea.uniform(-4, 4), (y + bout[1]) / 2 + 4), bout],
            alea,
            largeur=1.3,
            opacite=0.72,
            pas=6,
        )
        for fraction in (0.45, 0.75):
            brindille_x, brindille_y = depart_x + (bout[0] - depart_x) * fraction, y + (bout[1] - y) * fraction
            encre += trait(
                [
                    (brindille_x, brindille_y),
                    (brindille_x + cote * alea.uniform(12, 26), brindille_y - alea.uniform(14, 26)),
                ],
                alea,
                largeur=0.9,
                opacite=0.6,
                pas=5,
                double=False,
            )
    # le lavis est peint d'abord, l'encre se pose par-dessus
    return peint(lav, PREFIXE) + encre


def tronc_de_sapin(centre_x, base, h, alea):
    """Le tronc brun du sapin, en lavis, au pied de l'arbre."""
    return lavis(
        [
            (centre_x - 4, base + 2),
            (centre_x - 3, base - h * 0.12),
            (centre_x + 4, base - h * 0.12),
            (centre_x + 5, base + 2),
        ],
        "#7a5a45",
        alea,
        2,
        0.45,
        0.04,
    )


def sapin(centre_x, base, h, coul, ombre, alea, etages=4, encre=True):
    """Sapin enneigé : étages festonnés en lavis, ombre et neige en réserve, trait d'encre en option."""
    # le tronc en lavis brun ; les réserves (res) et l'encre (ink) se remplissent étage par étage
    lav, res, ink = tronc_de_sapin(centre_x, base, h, alea), "", ""
    # les étages, du bas vers le haut : chacun est un triangle festonné, plus étroit en montant
    for k in range(etages):
        fraction_bas, fraction_haut = k / etages, (k + 1.35) / etages
        bas_y, haut_y = (
            base - h * 0.1 - (h * 0.9) * fraction_bas * 0.92,
            base - h * 0.1 - (h * 0.9) * min(1, fraction_haut) * 0.92,
        )
        w = h * 0.36 * (1 - fraction_bas * 0.78)
        tier = [
            (centre_x, haut_y),
            (centre_x - w * 0.5, bas_y - (bas_y - haut_y) * 0.45),
            (centre_x - w, bas_y),
            (centre_x - w * 0.35, bas_y - (bas_y - haut_y) * 0.1),
            (centre_x + w * 0.35, bas_y - (bas_y - haut_y) * 0.1),
            (centre_x + w, bas_y),
            (centre_x + w * 0.5, bas_y - (bas_y - haut_y) * 0.45),
        ]
        # le lavis de l'étage, puis une ombre sur son côté droit
        lav += lavis(tier, coul, alea, 3, 0.26, 0.06, 3)
        lav += lavis(
            [
                (centre_x + 2, haut_y + 4),
                (centre_x + w * 0.95, bas_y - 1),
                (centre_x + w * 0.3, bas_y - (bas_y - haut_y) * 0.1),
            ],
            ombre,
            alea,
            2,
            0.2,
            0.05,
        )
        hauteur_neige = (bas_y - haut_y) * 0.22
        # une « réserve » (reserve()) : une forme opaque couleur papier, peinte par-dessus le lavis, qui imite la neige
        res += reserve(
            [
                (centre_x, haut_y - 1),
                (centre_x - w * 0.52, bas_y - (bas_y - haut_y) * 0.42),
                (centre_x - w * 0.9, bas_y - 2),
                (centre_x - w * 0.55, bas_y - hauteur_neige * 0.6),
                (centre_x - w * 0.2, haut_y + hauteur_neige * 2.2),
                (centre_x + w * 0.3, haut_y + hauteur_neige * 2.6),
                (centre_x + w * 0.62, bas_y - hauteur_neige * 1.4),
                (centre_x + w * 0.45, bas_y - (bas_y - haut_y) * 0.5),
            ],
            alea,
            0.06,
        )
        # le trait d'encre suit le bord gauche de l'étage, sauf si encre est faux
        if encre:
            ink += trait(
                [
                    (centre_x - w * 0.9, bas_y),
                    (centre_x - w * 0.5, bas_y - (bas_y - haut_y) * 0.45),
                    (centre_x, haut_y),
                ],
                alea,
                largeur=1,
                opacite=0.45,
                coupures=0.12,
            )
    # le lavis d'abord, puis les réserves, puis l'encre
    return peint(lav, PREFIXE) + res + ink


def renard(x, y, alea, echelle=1.0):
    """Renard roux assis, de profil, tourné vers la gauche (pieds en x, y)."""
    placer = lambda pts: [(x + decalage_x * echelle, y + decalage_y * echelle) for decalage_x, decalage_y in pts]
    corps = placer([(-18, 0), (-24, -20), (-21, -44), (-9, -58), (8, -57), (18, -40), (22, -18), (17, 0)])
    tete = placer([(-37, -64), (-24, -72), (-13, -81), (0, -79), (6, -69), (1, -58), (-14, -55), (-29, -59)])
    oreilles = [placer([(-15, -78), (-13, -97), (-5, -80)]), placer([(-3, -79), (4, -95), (8, -76)])]
    queue = placer([(15, -8), (33, -22), (46, -15), (42, 3), (20, 9), (-10, 9), (-27, 5), (-20, 0), (4, 1)])
    # le lavis : queue, corps, tête, ombres, oreilles, pattes, avec des réserves de papier pour le poitrail
    lav = lavis(queue, "#d47a3a", alea, 4, 0.3, 0.045, 3, fin=True)
    lav += lavis(corps, "#d9823f", alea, 4, 0.3, 0.045, 3, fin=True) + lavis(
        tete, "#d9823f", alea, 4, 0.3, 0.04, 3, fin=True
    )
    lav += lavis(placer([(4, -50), (17, -38), (20, -16), (12, -4)]), "#b4602b", alea, 2, 0.22, 0.05, fin=True)
    for oreille in oreilles:
        lav += lavis(oreille, "#c46a32", alea, 3, 0.32, 0.04, fin=True)
    lav += lavis(placer([(-12, -80), (-11, -91), (-7, -81)]), "#5b3a2a", alea, 2, 0.35, 0.04, fin=True)
    lav += reserve(placer([(-17, -6), (-20, -28), (-13, -50), (-5, -40), (-7, -16)]), alea, 0.05, fin=True)
    lav += reserve(placer([(-36, -63), (-25, -58), (-13, -57), (-21, -64)]), alea, 0.04, fin=True)
    lav += reserve(placer([(-28, 5), (-17, 0), (-12, 9)]), alea, 0.04, fin=True)
    lav += lavis(placer([(-15, -14), (-11, -14), (-10, 1), (-15, 1)]), "#5b3a2a", alea, 2, 0.45, 0.03, fin=True)
    lav += lavis(placer([(-6, -12), (-2, -12), (-1, 1), (-6, 1)]), "#5b3a2a", alea, 2, 0.4, 0.03, fin=True)
    # l'ombre bleutée au sol, puis l'encre : contours, oreilles, œil et sourcil
    ombre = lavis(
        ellipse(x + 6 * echelle, y + 6 * echelle, 52 * echelle, 7 * echelle, 12), "#b3c0dd", alea, 3, 0.22, 0.06
    )
    encre = trait(corps[1:5] + [tete[2], tete[1], tete[0]], alea, largeur=1.1, opacite=0.6, coupures=0.06, pas=5)
    encre += trait([tete[0], tete[7], tete[6], corps[0]], alea, largeur=1, opacite=0.55, pas=5)
    encre += trait(corps[4:8] + queue[1:7], alea, largeur=1.1, opacite=0.6, coupures=0.06, pas=5)
    for oreille in oreilles:
        encre += trait(oreille, alea, largeur=1, opacite=0.6, pas=4, double=False)
    encre += f"<circle cx='{x - 37 * echelle:.1f}' cy='{y - 64 * echelle:.1f}' r='{2.4 * echelle:.1f}' fill='#2e2622'/>"
    encre += trait(
        [
            (x - 22 * echelle, y - 70 * echelle),
            (x - 19 * echelle, y - 68.5 * echelle),
            (x - 16 * echelle, y - 70 * echelle),
        ],
        alea,
        largeur=1.2,
        opacite=0.85,
        pas=2,
        tremble=0.1,
        double=False,
    )
    return peint(ombre, PREFIXE) + peint(lav, PREFIXE) + encre


def roseaux(x, base, alea, nombre=5, sens=1):
    """Touffe de roseaux : tiges d'encre courbées et épis bruns."""
    tetes, tiges = "", ""
    for k in range(nombre):
        tige_x = x + k * 7 + alea.uniform(-3, 3)
        tige_hauteur = alea.uniform(70, 120)
        pen = sens * alea.uniform(4, 16)
        haut = (tige_x + pen, base - tige_hauteur)
        tiges += trait(
            [(tige_x, base), (tige_x + pen * 0.4, base - tige_hauteur * 0.5), haut],
            alea,
            couleur="#8a6c4a",
            largeur=1.3,
            opacite=0.8,
            pas=6,
        )
        if k % 2 == 0 or k == nombre - 1:
            tetes += lavis(ellipse(haut[0], haut[1] + 9, 3.2, 10, 8), "#6e4a30", alea, 2, 0.5, 0.05, fin=True)
    return tiges + peint(tetes, PREFIXE)


def ciel_mouille(alea, tex):
    """Ciel mouillé dans le mouillé : bleu en haut, rose et pêche vers l'horizon, du papier blanc entre les deux."""
    dessin = ""
    # ciel mouillé dans le mouillé : bleu en haut, rose et pêche vers l'horizon, du papier blanc entre les deux
    ciel = lavis(
        [(-120, -120), (1720, -120), (1720, 230), (1300, 290), (900, 210), (420, 300), (-120, 250)],
        "#c4d7ea",
        alea,
        2,
        0.42,
        0.05,
    )
    ciel += lavis(ellipse(830, 545, 600, 105, 12), "#f3d4c4", alea, 2, 0.5, 0.05)
    ciel += lavis([(180, 420), (620, 400), (700, 440), (240, 460)], "#ecd2d6", alea, 2, 0.4, 0.08)
    ciel += lavis([(980, 430), (1420, 410), (1460, 450), (1010, 466)], "#ecd2d6", alea, 2, 0.35, 0.08)
    ciel += lavis([(-100, 300), (260, 330), (300, 420), (-100, 440)], "#d3e0ee", alea, 2, 0.45, 0.08)
    if not tex:
        dessin += mouille(ciel, PREFIXE)
    return dessin


def collines_et_forets(alea):
    """Collines lointaines et forêts dans la brume."""
    dessin = ""
    # collines lointaines et forêts dans la brume
    dessin += peint(
        lavis(
            [
                (-20, 566),
                (140, 548),
                (300, 560),
                (460, 532),
                (640, 556),
                (820, 542),
                (980, 560),
                (1160, 536),
                (1340, 556),
                (1500, 540),
                (1620, 550),
                (1620, 616),
                (-20, 616),
            ],
            "#b4c0d8",
            alea,
            3,
            0.2,
            0.015,
        ),
        PREFIXE,
    )
    foret = ""
    for x in list(range(24, 520, 26)) + list(range(1100, 1480, 26)):
        hauteur_cime = alea.uniform(22, 40)
        pied_y = 590 + alea.uniform(-8, 6)
        foret += lavis(
            [(x, pied_y - hauteur_cime), (x + hauteur_cime * 0.32, pied_y), (x - hauteur_cime * 0.32, pied_y)],
            "#93a6c0",
            alea,
            2,
            0.3,
            0.06,
        )
    dessin += peint(foret, PREFIXE)
    dessin += peint(
        lavis(
            [(-20, 606), (400, 600), (800, 606), (1200, 598), (1620, 604), (1620, 624), (-20, 626)],
            "#c9d4e6",
            alea,
            2,
            0.18,
            0.02,
        ),
        PREFIXE,
    )
    return dessin


def lac_gele(alea):
    """Lac gelé : lavis bleu plus profond au milieu, stries de glace gardées en blanc."""
    dessin = ""
    # lac gelé : lavis bleu, plus profond au milieu, stries de glace gardées en blanc
    lac = [
        (300, 640),
        (560, 626),
        (860, 630),
        (1150, 640),
        (1320, 664),
        (1180, 706),
        (860, 716),
        (520, 710),
        (330, 690),
        (250, 664),
    ]
    eau = lavis(lac, "#a2bfd9", alea, 4, 0.22, 0.02)
    eau += lavis([(470, 668), (860, 660), (1120, 672), (980, 700), (620, 702)], "#86a7c8", alea, 3, 0.16, 0.04)
    stries = ""
    for x1, x2, y in (
        (420, 620, 652),
        (700, 980, 664),
        (560, 760, 684),
        (900, 1120, 686),
        (1000, 1200, 660),
        (380, 480, 674),
    ):
        stries += reserve(
            [(x1, y), ((x1 + x2) / 2, y - 3), (x2, y - 4), (x2 - 8, y - 1.5), ((x1 + x2) / 2, y + 1), (x1 + 6, y + 2)],
            alea,
            0.008,
        )
    dessin += peint(eau, PREFIXE) + stries
    return dessin


def rives_enneigees(alea):
    """Rives : la neige est le papier, seules les ombres bleu violet sont peintes."""
    dessin = ""
    # rives : la neige est le papier ; seules les ombres bleu violet sont peintes
    rives = lavis(
        [
            (250, 668),
            (330, 694),
            (520, 714),
            (860, 720),
            (1180, 710),
            (1320, 668),
            (1340, 690),
            (1200, 730),
            (860, 742),
            (500, 736),
            (280, 716),
        ],
        "#bac6df",
        alea,
        3,
        0.16,
        0.04,
    )
    rives += lavis([(0, 744), (220, 738), (330, 732), (300, 752), (0, 760)], "#bac6df", alea, 2, 0.16, 0.06)
    rives += lavis([(1600, 740), (1420, 734), (1290, 730), (1330, 752), (1600, 756)], "#bac6df", alea, 2, 0.16, 0.06)
    dessin += peint(rives, PREFIXE)
    return dessin


def bouleaux_et_sapins(alea):
    """Bouleaux à gauche, sapins à droite (les plus pâles derrière)."""
    dessin = ""
    # bouleaux à gauche, sapins à droite (les plus pâles derrière)
    for x, base, h, larg in ((70, 700, 380, 18), (150, 690, 470, 22), (232, 706, 330, 16), (300, 716, 250, 13)):
        dessin += bouleau(x, base, h, larg, alea)
    for centre_x, base, h in ((1240, 664, 150), (1300, 660, 200), (1420, 668, 160)):
        dessin += sapin(centre_x, base, h, "#93acb8", "#7d97a6", alea, 3, encre=False)
    for centre_x, base, h in ((1360, 704, 240), (1452, 716, 170)):
        dessin += sapin(centre_x, base, h, "#4c7a6b", "#365e52", alea, 5)
    dessin += roseaux(355, 706, alea, 5) + roseaux(1205, 668, alea, 4, -1)
    return dessin


def premier_plan(alea):
    """Premier plan : ondulations de la neige, traces et renard."""
    dessin = ""
    # premier plan : ondulations de la neige (ombres), traces et renard
    sol = lavis(
        [(-20, 790), (300, 770), (620, 792), (520, 812), (180, 816), (-20, 820)], "#bcc8e2", alea, 2, 0.095, 0.06
    )
    sol += lavis(
        [(700, 840), (1000, 826), (1300, 838), (1620, 820), (1620, 852), (1200, 862), (760, 862)],
        "#bcc8e2",
        alea,
        2,
        0.09,
        0.06,
    )
    sol += lavis([(60, 872), (420, 860), (640, 880), (300, 892), (40, 890)], "#c4cfe6", alea, 2, 0.1, 0.06)
    for k in range(9):
        fraction = k / 8
        trace_x = 1130 - fraction * 420 + alea.uniform(-6, 6)
        trace_y = 852 + fraction * 22 + (k % 2) * 8
        sol += lavis(ellipse(trace_x, trace_y, 5.5, 3, 7), "#93a3c4", alea, 2, 0.35, 0.08)
    dessin += peint(sol, PREFIXE)
    dessin += renard(1180, 842, alea, 1.05)
    return dessin


def fond(tex=None):
    """Fond cuit du lac gelé. tex : {"ciel", "pigment", "papier"} en images data: ; sans tex, tout est peint en code."""
    alea = random.Random(2027)
    debut, grain = papier(PREFIXE, LARGEUR, HAUTEUR)
    defs = filtres(PREFIXE, LARGEUR, HAUTEUR) + degrade_lin(
        f"{PREFIXE}-ciel", [(0, "#d3e1ee", 1), (0.34, "#edf1f4", 1), (0.58, "#f5e5dc", 1), (0.72, PAPIER, 1)]
    )
    dessin = debut
    if tex:
        defs += filtre_textures(PREFIXE, LARGEUR, HAUTEUR, tex["pigment"], tex["papier"])
        dessin += (
            f"<image href='{tex['ciel']}' x='0' y='-30' width='{LARGEUR}' height='700' preserveAspectRatio='none'/>"
        )
    else:
        dessin += f"<rect width='{LARGEUR}' height='640' fill='url(#{PREFIXE}-ciel)'/>"  # ciel de base : reste seul à plat (mode léger)
    dessin += ciel_mouille(alea, tex)
    dessin += collines_et_forets(alea)
    dessin += lac_gele(alea)
    dessin += rives_enneigees(alea)
    dessin += bouleaux_et_sapins(alea)
    dessin += premier_plan(alea)
    if tex:
        return "<defs>" + defs + "</defs>" + f"<g filter='url(#{PREFIXE}-tex)'>" + dessin + "</g>"
    return "<defs>" + defs + "</defs>" + dessin + grain


def glacons(alea):
    """Rideau de glaçons de l'écran d'accueil, peint en lavis sans filtre."""
    # la bordure de neige en lavis pâle, avec sa réserve de papier
    dessin = lavis(
        [(0, 0), (1000, 0), (1000, 12), (760, 15), (500, 11), (250, 16), (0, 12)],
        "#c5d6ea",
        alea,
        2,
        0.3,
        0.01,
        fin=True,
    )
    dessin += reserve([(0, -2), (1000, -2), (1000, 8), (740, 11), (500, 7), (250, 12), (0, 8)], alea, 0.01, fin=True)
    # vingt-six glaçons de longueurs variées : lavis, bord d'encre et reflet gardé en blanc
    for k in range(26):
        x = (k + 0.5) * 1000 / 26 + alea.uniform(-9, 9)
        longueur = alea.choice((0.35, 0.55, 0.8, 1, 0.45, 0.65)) * 70
        w = alea.uniform(5, 9)
        pic = [
            (x - w, 9),
            (x - w * 0.3, 9 + longueur * 0.55),
            (x, 9 + longueur),
            (x + w * 0.3, 9 + longueur * 0.55),
            (x + w, 9),
        ]
        dessin += lavis(pic, "#9fc0dd", alea, 3, 0.26, 0.03, 1, fin=True)
        dessin += trait(
            [(x - w, 10), (x - w * 0.3, 9 + longueur * 0.55), (x, 9 + longueur)],
            alea,
            couleur="#5e7891",
            largeur=0.9,
            opacite=0.55,
            tremble=0.3,
            pas=4,
            double=False,
            fin=True,
        )
        dessin += reserve(
            [
                (x - w * 0.5, 12),
                (x - w * 0.15, 9 + longueur * 0.5),
                (x - w * 0.05, 9 + longueur * 0.45),
                (x - w * 0.3, 12),
            ],
            alea,
            0.02,
            fin=True,
        )
    dessin += trait(
        [(0, 9), (250, 13), (500, 8), (760, 12), (1000, 9)],
        alea,
        couleur="#6f86a0",
        largeur=1,
        opacite=0.5,
        tremble=0.4,
        pas=8,
        fin=True,
    )
    return dessin


def rouge_gorge(alea):
    """Rouge-gorge de profil des coins de cartes, peint en lavis sans filtre."""
    dos = [
        (-22, -2),
        (-14, -16),
        (0, -22),
        (14, -18),
        (22, -8),
        (30, -4),
        (34, 0),
        (24, 2),
        (14, 12),
        (-4, 16),
        (-18, 10),
    ]
    # le lavis : dos gris, poitrine orange, aile, réserve du ventre clair
    dessin = lavis(dos, "#a08a78", alea, 3, 0.32, 0.03, fin=True)
    dessin += lavis(
        [(-22, -2), (-14, -15), (-2, -18), (4, -8), (2, 6), (-8, 13), (-18, 9)],
        "#dd6a43",
        alea,
        3,
        0.32,
        0.03,
        fin=True,
    )
    dessin += lavis([(2, -10), (16, -14), (26, -4), (14, 4), (4, 2)], "#7e6a5c", alea, 2, 0.32, 0.04, fin=True)
    dessin += reserve([(-6, 12), (2, 4), (12, 8), (6, 15)], alea, 0.03, fin=True)
    # l'encre : contour, bec et œil, pattes et branche
    dessin += trait(dos + [dos[0]], alea, largeur=1, opacite=0.6, tremble=0.25, pas=3, coupures=0.05, fin=True)
    dessin += f"<path d='M-22 -6L-30 -3L-22 0Z' fill='#3b302a'/><circle cx='-14' cy='-9' r='1.9' fill='#231c18'/>"
    dessin += trait([(-4, 15), (-6, 26)], alea, largeur=1, opacite=0.7, tremble=0.1, pas=3, double=False, fin=True)
    dessin += trait([(4, 14), (4, 26)], alea, largeur=1, opacite=0.7, tremble=0.1, pas=3, double=False, fin=True)
    dessin += trait(
        [(-16, 27), (16, 26)],
        alea,
        couleur="#7a5a45",
        largeur=2.2,
        opacite=0.65,
        tremble=0.3,
        pas=5,
        double=False,
        fin=True,
    )
    return dessin


def pack(tex=None):
    """Fichier de thèmes « Hiver » à l'aquarelle ; tex : textures en images data: pour le fond cuit (sinon, fond peint en code)."""
    alea = random.Random(11)
    fnd = illustration(f"0 0 {LARGEUR} {HAUTEUR}", fond(tex))
    fnd["cuire"] = True
    ills = {
        "fond": fnd,
        "glacons": illustration("0 -2 1000 92", glacons(alea)),
        "rouge-gorge": illustration("-36 -30 72 64", rouge_gorge(alea)),
    }
    theme = {
        "nom": "Hiver à l'aquarelle",
        "bg": "#eef0f2",
        "accent": PETROLE,
        "soft": "#e6ebee",
        "motif": "#cfe0e6",
        "forme": "flocon",
        "fond": "fond",
        "style": {"sansFormes": True},
        "ornements": [
            ornement("glacons", "start", 50, 4.5, w=100),
            ornement("rouge-gorge", "now", 93, 10, w=7),
            ornement("rouge-gorge", "next", 96, 20, w=4, miroir=True),
        ],
    }
    return {
        "format": "ma-classe-themes",
        "nom": "Hiver à l'aquarelle",
        "auteur": "Franck VARAULT",
        "description": "Le lac gelé peint à l'aquarelle : bouleaux, sapins, renard dans la neige, rideau de glaçons et rouge-gorge.",
        "illustrations": ills,
        "themes": {"hiver-aquarelle": theme},
    }


if __name__ == "__main__":
    # python themes/hiver_aquarelle.py [sortie] [--textures DOSSIER]  (DOSSIER : ciel.webp, pigment.webp, papier.webp)
    import json, base64

    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    sortie = Path(args[0]) if args else ICI.parent / "tests" / "sorties" / "themes"
    sortie.mkdir(parents=True, exist_ok=True)
    tex = None
    if "--textures" in sys.argv:
        dossier_textures = Path(sys.argv[sys.argv.index("--textures") + 1])
        tex = {
            k: "data:image/webp;base64," + base64.b64encode((dossier_textures / f"{k}.webp").read_bytes()).decode()
            for k in ("ciel", "pigment", "papier")
        }
    collection = pack(tex)
    if tex:
        collection["nom"] = "Hiver à l'aquarelle (textures)"
        collection["themes"]["hiver-aquarelle"]["nom"] = "Hiver aquarelle (C)"
    nom = "Thème - Hiver à l'aquarelle" + (" (textures)" if tex else "") + ".json"
    (sortie / nom).write_text(json.dumps(collection, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for k, illustration in collection["illustrations"].items():
        print(k, len(illustration["svg"]) // 1000, "Ko", illustration["svg"].count("<path"), "chemins")
