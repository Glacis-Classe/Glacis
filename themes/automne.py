"""Thème « Automne » à l'aquarelle, livré avec Glacis.

L'idée : un après-midi doré en lisière de forêt lorraine. À gauche un grand chêne aux feuilles rousses, un chemin qui
file vers les collines ; à droite des bouleaux dorés et une haie ; au premier plan un tas de feuilles, un hérisson et
des cèpes ; quelques feuilles tombent. Peint en code avec themes/aquarelle.py (lavis, trait d'encre, papier) ; le ciel
est une texture sans sujet (themes/textures/ciel-automne.webp). Ornements : guirlande de feuilles sur l'écran
d'accueil, hérisson et feuille de chêne dans les coins des cartes (lavis sans filtre).
"""

import math, random, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from aquarelle import PAPIER, lavis, reserve, peint, ellipse, trait, filtres, filtre_textures, texture
from atelier import illustration, ornement, ecrire

LARGEUR, HAUTEUR, PREFIXE = 1600, 900, "aqa"
ROUILLE = "#8a4517"
FEUILLES = ("#d9a03f", "#d9733a", "#b8452f", "#c98a2e", "#9a8a3a")


def feuille(x, y, longueur, ang, alea, coul=None, fin=False, couches=3, opacite=0.32, nervure=True):
    """Feuille en amande, pointe vers `ang` (degrés)."""
    cosinus, sinus = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    placer = lambda le_long, en_travers: (
        x + le_long * cosinus - en_travers * sinus,
        y + le_long * sinus + en_travers * cosinus,
    )
    pts = [
        placer(0, 0),
        placer(longueur * 0.3, -longueur * 0.22),
        placer(longueur * 0.7, -longueur * 0.16),
        placer(longueur, 0),
        placer(longueur * 0.7, longueur * 0.16),
        placer(longueur * 0.3, longueur * 0.22),
    ]
    dessin = lavis(pts, coul or alea.choice(FEUILLES), alea, couches, opacite, 0.05, 2, fin=fin)
    if nervure:
        dessin += trait(
            [placer(-longueur * 0.12, 0), placer(longueur * 0.85, 0)],
            alea,
            couleur="#6b3d22",
            largeur=max(0.6, longueur * 0.03),
            opacite=0.55,
            tremble=longueur * 0.01,
            pas=max(2, longueur / 6),
            double=False,
            fin=fin,
        )
    return dessin


def chene(centre_x, base, h, alea):
    """Grand chêne : tronc et branches à l'encre, houppier en taches rousses superposées."""
    tronc = lavis(
        [
            (centre_x - 26, base),
            (centre_x - 14, base - h * 0.45),
            (centre_x - 10, base - h * 0.55),
            (centre_x + 12, base - h * 0.55),
            (centre_x + 16, base - h * 0.45),
            (centre_x + 30, base),
        ],
        "#6e4b34",
        alea,
        3,
        0.34,
        0.03,
    )
    tronc += lavis(
        [(centre_x + 2, base), (centre_x + 4, base - h * 0.5), (centre_x + 14, base - h * 0.5), (centre_x + 28, base)],
        "#4f3526",
        alea,
        2,
        0.22,
        0.03,
    )
    encre = trait(
        [(centre_x - 26, base), (centre_x - 14, base - h * 0.45), (centre_x - 10, base - h * 0.55)],
        alea,
        largeur=1.4,
        opacite=0.6,
        coupures=0.05,
    )
    encre += trait(
        [(centre_x + 30, base), (centre_x + 16, base - h * 0.45), (centre_x + 12, base - h * 0.55)],
        alea,
        largeur=1.3,
        opacite=0.55,
        coupures=0.05,
    )
    for dx, dy, ecart_x in ((-12, 0.5, -150), (-4, 0.55, -60), (10, 0.52, 90), (14, 0.5, 170), (0, 0.56, 20)):
        branche_y = base - h * dy
        encre += trait(
            [
                (centre_x + dx, branche_y),
                (centre_x + dx + ecart_x * 0.5, branche_y - h * 0.16),
                (centre_x + dx + ecart_x, branche_y - h * 0.26),
            ],
            alea,
            largeur=1.5,
            opacite=0.6,
            pas=8,
        )
    # houppier : une grande masse rousse, puis des touffes plus petites par-dessus (claires en haut, sombres en bas)
    houppier = lavis(ellipse(centre_x + 10, base - h * 0.74, h * 0.4, h * 0.2, 18), "#d9933f", alea, 3, 0.2, 0.06)
    for k in range(26):
        ang = alea.uniform(0, 2 * math.pi)
        rayon = math.sqrt(alea.uniform(0, 1))
        touffe_x, touffe_y = (
            centre_x + 10 + math.cos(ang) * rayon * h * 0.36,
            base - h * 0.74 + math.sin(ang) * rayon * h * 0.17,
        )
        coul = (
            alea.choice(("#e0a845", "#d9733a"))
            if touffe_y < base - h * 0.76
            else alea.choice(("#b8452f", "#c96a32", "#9a5a2a"))
        )
        houppier += lavis(
            ellipse(touffe_x, touffe_y, alea.uniform(0.06, 0.1) * h, alea.uniform(0.045, 0.07) * h, 10),
            coul,
            alea,
            2,
            0.26,
            0.1,
        )
    sol = lavis(ellipse(centre_x + 10, base + 6, h * 0.32, 12, 14), "#a7804f", alea, 2, 0.2, 0.08)
    return peint(sol + tronc, PREFIXE) + encre + peint(houppier, PREFIXE)


def bouleau_dore(x, base, h, alea):
    """Bouleau doré : tronc clair à marques sombres et feuillage en taches jaunes."""
    tronc = lavis([(x - 6, base), (x - 4, base - h), (x + 4, base - h), (x + 6, base)], "#e9e2d6", alea, 2, 0.5, 0.02)
    encre = trait([(x - 6, base), (x - 4, base - h)], alea, largeur=1, opacite=0.55) + trait(
        [(x + 6, base), (x + 4, base - h)], alea, largeur=0.9, opacite=0.45
    )
    for _ in range(int(h / 30)):
        y = base - alea.uniform(0.08, 0.9) * h
        cote = alea.choice((-1, 1))
        encre += trait(
            [(x + cote * 6, y), (x + cote * alea.uniform(1, 3), y + 1)],
            alea,
            couleur="#3b3431",
            largeur=2.2,
            opacite=0.7,
            tremble=0.2,
            pas=3,
            double=False,
        )
    feuillage = ""
    for k in range(7):
        feuillage += lavis(
            ellipse(
                x + alea.uniform(-0.25, 0.25) * h,
                base - h * alea.uniform(0.62, 1.02),
                alea.uniform(0.12, 0.2) * h,
                alea.uniform(0.08, 0.14) * h,
                10,
            ),
            alea.choice(("#e0b342", "#d9a03f", "#e8c15a")),
            alea,
            3,
            0.22,
            0.1,
        )
    return peint(tronc, PREFIXE) + encre + peint(feuillage, PREFIXE)


def herisson(x, y, alea, echelle=1.0, fin=False):
    """Hérisson de profil, tourné vers la gauche (pattes en x, y)."""
    placer = lambda pts: [(x + decalage_x * echelle, y + decalage_y * echelle) for decalage_x, decalage_y in pts]
    dos = placer([(-34, 2), (-38, -14), (-26, -34), (0, -42), (22, -36), (36, -20), (38, 2)])
    tete = placer(
        [(-14, 0), (-24, -20), (-40, -15), (-54, -9), (-63, -2), (-50, 5), (-20, 5)]
    )  # le museau sort de sous les piquants
    dessin = lavis(placer([(-60, 6), (40, 6), (44, 12), (-56, 12)]), "#b9a98c", alea, 2, 0.2, 0.08, fin=fin)  # ombre
    dessin += lavis(tete, "#d8b98d", alea, 3, 0.34, 0.04, 2, fin=fin) + lavis(
        dos, "#6f5340", alea, 3, 0.34, 0.04, 2, fin=fin
    )
    piquants = ""
    for k in range(26):
        fraction = k / 25
        ang = math.pi * (1.0 - fraction * 1.0)
        piquant_x, piquant_y = x + (2 + 34 * math.cos(ang)) * echelle, y + (-2 - 38 * math.sin(ang) * 0.95) * echelle
        piquants += trait(
            [
                (piquant_x, piquant_y),
                (piquant_x + 9 * echelle * math.cos(ang + 0.5), piquant_y - 9 * echelle * math.sin(ang + 0.5)),
            ],
            alea,
            couleur="#3e2c22",
            largeur=1.1 * echelle,
            opacite=0.75,
            tremble=0.2,
            pas=3,
            double=False,
            fin=fin,
        )
    piquants += trait(dos, alea, largeur=1 * echelle, opacite=0.5, coupures=0.08, pas=5 * echelle, fin=fin)
    piquants += trait(
        placer([(-37, -14), (-54, -9), (-63, -2), (-50, 5), (-30, 5)]),
        alea,
        largeur=1 * echelle,
        opacite=0.6,
        pas=4 * echelle,
        fin=fin,
    )
    piquants += f"<circle cx='{x - 62 * echelle:.1f}' cy='{y - 2 * echelle:.1f}' r='{2.6 * echelle:.1f}' fill='#2a201b'/><circle cx='{x - 45 * echelle:.1f}' cy='{y - 7 * echelle:.1f}' r='{1.8 * echelle:.1f}' fill='#2a201b'/>"
    for patte_x in (-36, -20, 18, 30):
        piquants += trait(
            [(x + patte_x * echelle, y + 2 * echelle), (x + patte_x * echelle, y + 7 * echelle)],
            alea,
            couleur="#4a3a30",
            largeur=2.2 * echelle,
            opacite=0.8,
            tremble=0.1,
            pas=3,
            double=False,
            fin=fin,
        )
    return dessin + piquants


def cepe(x, y, h, alea):
    """Cèpe : pied clair et chapeau brun à contour d'encre."""
    pied = lavis(
        [(x - h * 0.18, y), (x - h * 0.22, y - h * 0.55), (x + h * 0.2, y - h * 0.55), (x + h * 0.2, y)],
        "#efe2c8",
        alea,
        2,
        0.6,
        0.03,
    )
    chap = lavis(
        [
            (x - h * 0.48, y - h * 0.5),
            (x - h * 0.4, y - h * 0.82),
            (x, y - h),
            (x + h * 0.42, y - h * 0.84),
            (x + h * 0.5, y - h * 0.5),
        ],
        "#8a4f2a",
        alea,
        3,
        0.34,
        0.04,
    )
    return peint(pied + chap, PREFIXE) + trait(
        [
            (x - h * 0.48, y - h * 0.5),
            (x - h * 0.4, y - h * 0.82),
            (x, y - h),
            (x + h * 0.42, y - h * 0.84),
            (x + h * 0.5, y - h * 0.5),
            (x - h * 0.48, y - h * 0.5),
        ],
        alea,
        largeur=1,
        opacite=0.5,
        pas=5,
    )


def collines_et_haies(alea):
    """Collines lointaines (olive, ocre) et haies."""
    dessin = ""
    # collines lointaines (olive, ocre) et haies
    dessin += peint(
        lavis(
            [
                (-20, 560),
                (200, 536),
                (420, 552),
                (640, 528),
                (880, 548),
                (1120, 530),
                (1380, 552),
                (1620, 538),
                (1620, 640),
                (-20, 640),
            ],
            "#b9b48a",
            alea,
            3,
            0.2,
            0.015,
        ),
        PREFIXE,
    )
    dessin += peint(
        lavis(
            [(-20, 600), (300, 584), (700, 598), (1100, 580), (1620, 596), (1620, 660), (-20, 660)],
            "#d2b277",
            alea,
            3,
            0.2,
            0.015,
        ),
        PREFIXE,
    )
    haie = ""
    for x in list(range(380, 640, 22)) + list(range(960, 1180, 22)):
        haie += lavis(
            ellipse(x, 590 + alea.uniform(-6, 4), alea.uniform(14, 22), alea.uniform(9, 14), 9),
            alea.choice(("#a68a45", "#b9733f", "#8f8a4a")),
            alea,
            2,
            0.28,
            0.1,
        )
    dessin += peint(haie, PREFIXE)
    return dessin


def prairie_et_chemin(alea):
    """Prairie et chemin qui file vers les collines."""
    dessin = ""
    # prairie et chemin
    dessin += peint(
        lavis(
            [(-20, 640), (400, 628), (800, 640), (1200, 626), (1620, 640), (1620, 920), (-20, 920)],
            "#cdbf86",
            alea,
            3,
            0.18,
            0.02,
        ),
        PREFIXE,
    )
    dessin += peint(
        lavis(
            [
                (806, 640),
                (816, 640),
                (840, 680),
                (900, 740),
                (930, 800),
                (960, 860),
                (1000, 910),
                (760, 910),
                (800, 850),
                (830, 790),
                (826, 730),
                (812, 680),
            ],
            "#e6cf9c",
            alea,
            3,
            0.3,
            0.02,
        ),
        PREFIXE,
    )
    return dessin


def herbe_et_buissons(alea):
    """Touffes d'herbe, feuilles tombées et buissons du premier plan."""
    dessin = ""
    # touffes d'herbe, feuilles tombées, buissons
    herbe = ""
    for _ in range(46):
        x, y = alea.uniform(20, 1580), alea.uniform(680, 890)
        if 740 < x < 1020 and y > 700:
            continue
        for k in range(4):
            herbe += trait(
                [(x + k * 3, y), (x + k * 3 + alea.uniform(-6, 6), y - alea.uniform(8, 18))],
                alea,
                couleur=alea.choice(("#8f8a4a", "#a68a45", "#7d7a3a")),
                largeur=1.2,
                opacite=0.6,
                tremble=0.2,
                pas=4,
                double=False,
            )
    dessin += herbe
    sol = ""
    for _ in range(30):
        x, y = alea.uniform(40, 1560), alea.uniform(700, 890)
        if not (740 < x < 1020):
            sol += feuille(
                x, y, alea.uniform(10, 16), alea.uniform(0, 360), alea, nervure=False, couches=2, opacite=0.42
            )
    for x, y in ((1120, 700), (1530, 712), (90, 700)):
        for dx, dy, rayon, couleur in ((-22, 4, 24, "#a6763c"), (14, 0, 28, "#c27a35"), (-2, -16, 22, "#8f8a4a")):
            sol += lavis(ellipse(x + dx, y + dy, rayon, rayon * 0.75, 11), couleur, alea, 2, 0.28, 0.1)
    dessin += peint(sol, PREFIXE)
    return dessin


def arbres(alea):
    """Grand chêne à gauche, bouleaux dorés à droite."""
    dessin = ""
    # grand chêne à gauche, bouleaux dorés à droite
    dessin += chene(250, 760, 520, alea)
    for x, base, h in ((1310, 690, 230), (1380, 700, 280), (1460, 694, 210)):
        dessin += bouleau_dore(x, base, h, alea)
    return dessin


def tas_de_feuilles_herisson_cepes(alea):
    """Tas de feuilles, hérisson et cèpes."""
    dessin = ""
    # tas de feuilles, hérisson, cèpes
    tas = lavis(
        [(140, 860), (230, 820), (360, 812), (470, 836), (520, 870), (120, 880)], "#c9793a", alea, 3, 0.22, 0.08
    )
    for _ in range(26):
        tas += feuille(
            alea.uniform(150, 500),
            alea.uniform(818, 870),
            alea.uniform(16, 26),
            alea.uniform(0, 360),
            alea,
            nervure=False,
            couches=2,
            opacite=0.4,
        )
    dessin += peint(tas, PREFIXE)
    dessin += herisson(610, 866, alea, 1.45)
    dessin += cepe(1180, 852, 64, alea) + cepe(1236, 858, 44, alea)
    return dessin


def feuilles_qui_tombent(alea):
    """Quelques feuilles qui tombent, sur les côtés, jamais au centre."""
    dessin = ""
    # feuilles qui tombent (sur les côtés, jamais au centre)
    for _ in range(9):
        x = alea.choice((alea.uniform(60, 420), alea.uniform(1180, 1520)))
        dessin += feuille(x, alea.uniform(300, 640), alea.uniform(14, 22), alea.uniform(0, 360), alea)
    return dessin


def fond():
    """Fond de l'après-midi doré : collines, prairie, chêne, bouleaux, tas de feuilles, hérisson et cèpes, le tout cuit avec les textures."""
    alea = random.Random(2031)
    defs = filtres(PREFIXE, LARGEUR, HAUTEUR) + filtre_textures(
        PREFIXE, LARGEUR, HAUTEUR, texture("pigment"), texture("papier")
    )
    dessin = f"<rect width='{LARGEUR}' height='{HAUTEUR}' fill='{PAPIER}'/>"
    dessin += f"<image href='{texture('ciel-automne')}' x='0' y='-30' width='{LARGEUR}' height='700' preserveAspectRatio='none'/>"
    dessin += collines_et_haies(alea)
    dessin += prairie_et_chemin(alea)
    dessin += herbe_et_buissons(alea)
    dessin += arbres(alea)
    dessin += tas_de_feuilles_herisson_cepes(alea)
    dessin += feuilles_qui_tombent(alea)
    return "<defs>" + defs + "</defs>" + f"<g filter='url(#{PREFIXE}-tex)'>" + dessin + "</g>"


def guirlande(alea):
    """Guirlande de feuilles de l'écran d'accueil : un fil d'encre et vingt-deux feuilles."""
    dessin = trait(
        [(0, 6), (250, 16), (500, 8), (750, 18), (1000, 6)],
        alea,
        couleur="#6b4a33",
        largeur=1.8,
        opacite=0.8,
        tremble=0.6,
        pas=8,
        fin=True,
    )
    for k in range(22):
        x = (k + 0.5) * 1000 / 22
        y = 6 + 10 * math.sin(math.pi * (x % 250) / 250) + 4
        dessin += feuille(x, y, alea.uniform(28, 40), alea.uniform(60, 120), alea, fin=True, couches=3, opacite=0.42)
    return dessin


def pack():
    """Fichier de thèmes « Automne » : illustrations, palette et ornements."""
    alea = random.Random(5)
    ills = {
        "fond": {**illustration(f"0 0 {LARGEUR} {HAUTEUR}", fond()), "cuire": True},
        "guirlande": illustration("0 -6 1000 70", guirlande(alea)),
        "herisson": illustration("-70 -50 120 66", herisson(0, 0, alea, 1.0, fin=True)),
        "feuille": illustration(
            "-6 -24 52 48", feuille(0, 0, 44, -15, alea, "#c9612f", fin=True, couches=3, opacite=0.45)
        ),
    }
    theme = {
        "nom": "Automne",
        "bg": "#f5efe6",
        "accent": ROUILLE,
        "soft": "#f3e6d6",
        "motif": "#f3d9b8",
        "forme": "point",
        "fond": "fond",
        "style": {"sansFormes": True, "titre": "#a14a1c"},
        "ornements": [
            ornement("guirlande", "start", 50, 4.5, w=100),
            ornement("herisson", "now", 92, 12, w=9),
            ornement("feuille", "next", 96, 18, w=3.6, rot=-12),
        ],
    }
    return {
        "format": "ma-classe-themes",
        "nom": "Automne",
        "auteur": "Franck VARAULT",
        "description": "Un après-midi doré en lisière de forêt, peint à l'aquarelle : grand chêne roux, bouleaux dorés, tas de feuilles, hérisson et cèpes.",
        "illustrations": ills,
        "themes": {"automne": theme},
    }


ORDRE = 5  # place dans la liste « Thèmes de Glacis » (ordre du calendrier : avant Saint-Nicolas)


def pack_integre():
    """Version livrée avec Glacis : le thème tel quel."""
    return pack()


if __name__ == "__main__":
    sortie = Path(sys.argv[1]) if len(sys.argv) > 1 else ICI.parent / "tests" / "sorties" / "themes"
    sortie.mkdir(parents=True, exist_ok=True)
    sys.exit(ecrire(pack(), sortie / "Thème - Automne.json", rendu=True, apercus=sortie))
