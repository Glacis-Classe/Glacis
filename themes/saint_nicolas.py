"""Thème « Saint-Nicolas » de Glacis — 20 novembre 2026, docs/THEMES.md :
la fête lorraine du 6 décembre, **sans symbole religieux** (ni évêque, ni mitre, ni crosse) : le marché devant les hautes
façades de pierre jaune, l'étal de pains d'épices et de clémentines, l'âne qui passe avec ses paniers, les pavés sous
la neige ; sur l'écran d'accueil, une guirlande de pains d'épices et de clémentines ; dans les coins des cartes, une
clémentine et un petit cœur. Accent brun chocolat.

    python themes/saint_nicolas.py [dossier de sortie]   → « Thème - Saint-Nicolas.json » (par défaut dans
                                                          tests/sorties/themes), contrôlé par build/verifier-theme.py --rendu
"""

import random, sys
from pathlib import Path
from atelier import (
    n,
    chemin,
    degrade_lin,
    degrade_rad,
    facade,
    ane,
    clementine,
    coeur_pain_epices,
    neige_qui_tombe,
    illustration,
    ornement,
    ecrire,
)

LARGEUR, HAUTEUR = 1600, 900
NEIGE, CHOCOLAT, ROUGE, DORE = "#fbfdff", "#6a3a24", "#b8433a", "#e9b44c"


def etal(x, base, w, h, alea):
    """Étal du marché : toit enneigé, pains d'épices suspendus, comptoir chargé de cagettes de clémentines."""
    dessin = f"<rect x='{n(x + w * .04)}' y='{n(base - h)}' width='{n(w * .92)}' height='{n(h)}' fill='#8a5a3c'/>"
    dessin += (
        f"<rect x='{n(x + w * .08)}' y='{n(base - h * .86)}' width='{n(w * .84)}' height='{n(h * .5)}' fill='#5e3b28'/>"
    )
    dessin += f"<polygon points='{x - w * .08:.1f},{base - h + 4:.1f} {x + w / 2:.1f},{base - h - w * .26:.1f} {x + w * 1.08:.1f},{base - h + 4:.1f}' fill='#7a4a32'/>"
    dessin += f"<path d='M{n(x - w * .1)} {n(base - h + 6)}L{n(x + w / 2)} {n(base - h - w * .29)}L{n(x + w * 1.1)} {n(base - h + 6)}Q{n(x + w * .8)} {n(base - h - w * .04)} {n(x + w / 2)} {n(base - h - w * .12)}Q{n(x + w * .2)} {n(base - h - w * .04)} {n(x - w * .1)} {n(base - h + 6)}Z' fill='{NEIGE}'/>"
    # bandeau festonné rouge et blanc
    for k in range(8):
        couleur = ROUGE if k % 2 == 0 else "#f6eee2"
        debut_x = x + w * k / 8
        dessin += f"<path d='M{n(debut_x)} {n(base - h)}H{n(debut_x + w / 8)}V{n(base - h + h * .08)}Q{n(debut_x + w / 16)} {n(base - h + h * .16)} {n(debut_x)} {n(base - h + h * .08)}Z' fill='{couleur}'/>"
    for k in range(5):
        pain_x = x + w * (0.16 + 0.17 * k)
        dessin += (
            f"<path d='M{n(pain_x)} {n(base - h + h * .1)}V{n(base - h + h * .2)}' stroke='#f6eee2' stroke-width='2'/>"
        )
        dessin += coeur_pain_epices(pain_x, base - h + h * 0.29, w * 0.12, rot=alea.uniform(-10, 10))
    # comptoir et cagettes
    dessin += f"<rect x='{n(x)}' y='{n(base - h * .4)}' width='{n(w)}' height='{n(h * .4)}' fill='#a06a45'/><rect x='{n(x - w * .02)}' y='{n(base - h * .42)}' width='{n(w * 1.04)}' height='{n(h * .05)}' rx='3' fill='#7a4a32'/>"
    for k in range(3):
        cx0 = x + w * (0.08 + 0.3 * k)
        dessin += (
            f"<rect x='{n(cx0)}' y='{n(base - h * .55)}' width='{n(w * .24)}' height='{n(h * .13)}' fill='#d8b07a'/>"
        )
        for rang in range(4):
            dessin += clementine(cx0 + w * (0.035 + 0.055 * rang), base - h * 0.57, w * 0.03, feuille=(rang == 1))
    dessin += f"<path d='M{n(x)} {n(base - h * .26)}H{n(x + w)}M{n(x)} {n(base - h * .13)}H{n(x + w)}' stroke='#8a5a3c' stroke-width='3'/>"
    return dessin


def fond_saint_nicolas():
    """Le marché de Saint-Nicolas : toits lointains, façades de pierre, guirlande d'ampoules, pavés sous la neige, étal et âne chargé de paniers ; haut, centre et bord droit restent calmes."""
    alea = random.Random(612)
    definitions = (
        "<defs>"
        + degrade_lin("sn-ciel", [(0, "#e6ecf4", 1), (0.5, "#f1ece8", 1), (0.72, "#f6e5d6", 1), (1, "#f3dccb", 1)])
        + degrade_rad("sn-soleil", [(0, "#ffe1bd", 0.7), (0.55, "#ffead2", 0.25), (1, "#fff3e6", 0)])
        + degrade_lin("sn-sol", [(0, "#fbf8f4", 1), (1, "#ebe4dc", 1)])
        + "</defs>"
    )
    dessin = definitions + f"<rect width='{LARGEUR}' height='{HAUTEUR}' fill='url(#sn-ciel)'/>"
    dessin += "<ellipse cx='800' cy='640' rx='560' ry='260' fill='url(#sn-soleil)'/>"
    # toits lointains de la ville, très pâles
    loin = [(0, 640)]
    x = 0
    while x < 1600:
        w = alea.choice((70, 90, 110))
        h = alea.uniform(40, 90)
        loin += [(x, 640 - h + 20), (x + w * 0.5, 640 - h - 18), (x + w, 640 - h + 20)]
        x += w
    dessin += f"<path d='M0 760L{' '.join(f'{n(point_x)} {n(point_y)}' for point_x, point_y in loin)}L1600 760Z' fill='#e7e2e4'/>"
    # façades de pierre jaune et d'enduits colorés, à gauche et à droite
    for facade_x, facade_largeur, facade_hauteur, mur, mur_o, volet in (
        (-10, 130, 420, "#e6c47a", "#d3ae63", "#5f7f6b"),
        (126, 120, 360, "#e9b9a5", "#d8a28d", "#6b5a7c"),
        (252, 136, 400, "#e8d3a2", "#d6bd86", "#7a4a32"),
        (394, 104, 320, "#b9d3c4", "#a3c0af", "#7a4a32"),
    ):
        dessin += facade(facade_x, 744, facade_largeur, facade_hauteur, mur, mur_o, "#7a5a4c", volet)
    for facade_x, facade_largeur, facade_hauteur, mur, mur_o, volet in (
        (1108, 120, 340, "#e8d3a2", "#d6bd86", "#5f7f6b"),
        (1234, 130, 410, "#e6c47a", "#d3ae63", "#7a4a32"),
        (1370, 104, 360, "#e9b9a5", "#d8a28d", "#5f7f6b"),
    ):
        dessin += facade(facade_x, 744, facade_largeur, facade_hauteur, mur, mur_o, "#7a5a4c", volet)
    # guirlande d'ampoules entre les façades de gauche
    for x1, y1, x2, y2 in ((-10, 420, 252, 440), (252, 440, 498, 470)):
        dessin += f"<path d='M{x1} {y1}Q{(x1 + x2) / 2} {max(y1, y2) + 40} {x2} {y2}' fill='none' stroke='#6b5a4c' stroke-width='2'/>"
        for k in range(1, 6):
            fraction = k / 6
            point_x = x1 + (x2 - x1) * fraction
            point_y = y1 + (y2 - y1) * fraction + 160 * fraction * (1 - fraction) * 0.5
            dessin += f"<circle cx='{n(point_x)}' cy='{n(point_y + 6)}' r='5' fill='{DORE}'/><circle cx='{n(point_x)}' cy='{n(point_y + 6)}' r='12' fill='{DORE}' opacity='.25'/>"
    # le sol : pavés sous la neige
    dessin += f"<path d='{chemin([(0, 744), (400, 736), (800, 748), (1200, 738), (1600, 746), (1600, 900), (0, 900)], ferme=False)}Z' fill='url(#sn-sol)'/>"
    for rangee in range(3):
        y = 776 + rangee * 40
        for k in range(10):
            point_x = k * 170 + (85 if rangee % 2 else 0) + alea.uniform(-10, 10)
            dessin += f"<ellipse cx='{n(point_x)}' cy='{n(y)}' rx='{n(40 + rangee * 4)}' ry='{n(7 + rangee)}' fill='#e4ddd4' opacity='.75'/>"
    # l'étal de pains d'épices et de clémentines, devant les façades de gauche
    dessin += etal(110, 800, 300, 230, alea)

    # l'âne et ses paniers, à droite de la feuille d'accueil
    def contenu(panier_gauche, x1, panier_haut):
        return (
            clementine(panier_gauche + 22, panier_haut - 8, 13, False)
            + clementine(panier_gauche + 50, panier_haut - 12, 14, True)
            + clementine(panier_gauche + 78, panier_haut - 6, 12, False)
            + coeur_pain_epices(x1 - 26, panier_haut - 16, 34, rot=12)
        )

    dessin += ane(1316, 846, 220, contenu=contenu)
    # quelques flocons sur les côtés
    dessin += neige_qui_tombe([(0, 60, 460, 380), (1140, 60, 1480, 360)], 22, alea, rmax=3.6)
    return dessin


def guirlande_epices():
    """Guirlande de l'écran d'accueil : un fil où pendent pains d'épices et clémentines."""
    dessin = ""
    pas = [(0, 6), (250, 22), (500, 8), (750, 22), (1000, 6)]
    k = 0
    for (x1, y1), (x2, y2) in zip(pas, pas[1:]):
        dessin += f"<path d='M{x1} {y1}Q{(x1 + x2) / 2} {max(y1, y2) + 30} {x2} {y2}' fill='none' stroke='#8a5a3c' stroke-width='2.5' stroke-linecap='round'/>"
        for rang in (1, 2, 3):
            fraction = rang / 4
            point_x = x1 + (x2 - x1) * fraction
            point_y = y1 + (y2 - y1) * fraction + 60 * fraction * (1 - fraction)
            dessin += f"<path d='M{n(point_x)} {n(point_y)}V{n(point_y + 12)}' stroke='{ROUGE}' stroke-width='2'/>"
            dessin += (
                coeur_pain_epices(point_x, point_y + 32, 38, rot=(-8, 6, -4)[rang - 1])
                if (k + rang) % 2
                else clementine(point_x, point_y + 30, 14)
            )
        k += 1
    return illustration("0 -4 1000 80", dessin)


def pack():
    """Fichier de thèmes « Saint-Nicolas » : illustrations dessinées, palette, ornements de l'accueil et des cartes."""
    ills = {
        "fond": illustration(f"0 0 {LARGEUR} {HAUTEUR}", fond_saint_nicolas()),
        "guirlande": guirlande_epices(),
        "clementine": illustration("-24 -40 64 64", clementine(0, 0, 20)),
        "coeur": illustration("-26 -26 52 52", coeur_pain_epices(0, 0, 44)),
    }
    theme = {
        "nom": "Saint-Nicolas",
        "bg": "#f3ece4",
        "accent": CHOCOLAT,
        "soft": "#f1e3d4",
        "motif": "#f2dcc2",
        "forme": "point",
        "fond": "fond",
        "style": {"sansFormes": True, "titre": "#9c3f26"},
        "ornements": [
            ornement("guirlande", "start", 50, 5.5, w=74),
            ornement("clementine", "now", 93.5, 11, w=6),
            ornement("coeur", "next", 96, 18, w=3.8, rot=-10),
        ],
    }
    return {
        "format": "ma-classe-themes",
        "nom": "Saint-Nicolas",
        "auteur": "Franck VARAULT",
        "description": "La fête de Saint-Nicolas en Lorraine : le marché devant les façades de pierre jaune, les pains d'épices, les clémentines et l'âne avec ses paniers.",
        "illustrations": ills,
        "themes": {"saint-nicolas": theme},
    }


ORDRE = 10  # place dans la liste « Thèmes de Glacis » (ordre du calendrier : 6 décembre)


def pack_integre():
    """Version livrée avec Glacis : le même thème peint à l'aquarelle (themes/aquarelle.py, textures sans sujet de
    themes/textures)."""
    from aquarelle import theme_aquarelle

    collection = pack()
    collection["illustrations"], collection["themes"]["saint-nicolas"] = theme_aquarelle(
        collection["illustrations"], collection["themes"]["saint-nicolas"], "aqs", ciel="ciel-saint-nicolas", graine=7
    )
    return collection


if __name__ == "__main__":
    sortie = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(__file__).resolve().parent.parent / "tests" / "sorties" / "themes"
    )
    sortie.mkdir(parents=True, exist_ok=True)
    sys.exit(ecrire(pack(), sortie / "Thème - Saint-Nicolas.json", rendu=True, apercus=sortie))
