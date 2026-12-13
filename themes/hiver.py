"""Thème « Hiver » de Glacis (janvier-février, sans rien de Noël) — 20 novembre 2026, docs/THEMES.md :
un matin clair au bord d'un lac gelé : ciel pâle qui rosit à l'horizon, collines et forêts dans la brume, bouleaux
enneigés à gauche, sapins et renard assis à droite, roseaux, traces dans la neige ; sur l'écran d'accueil, un rideau
de glaçons ; dans les coins des cartes, un rouge-gorge. Accent bleu pétrole.

    python themes/hiver.py [dossier de sortie]      → « Thème - Hiver.json » (par défaut dans tests/sorties/themes),
                                                     contrôlé par build/verifier-theme.py --rendu
"""

import random, sys
from pathlib import Path
from atelier import (
    n,
    chemin,
    degrade_lin,
    degrade_rad,
    sapin_neige,
    bouleau,
    renard,
    rouge_gorge,
    roseaux,
    glacons,
    scintillements,
    illustration,
    ornement,
    ecrire,
)

LARGEUR, HAUTEUR = 1600, 900
NEIGE, NEIGE_O, PETROLE = "#fbfdff", "#d7e3ef", "#245a6b"


def fond_hiver():
    """Fond du lac gelé : ciel et brume, collines, lac, rives, bouleaux, sapins, roseaux, renard et traces dans la neige."""
    alea = random.Random(2027)
    definitions = (
        "<defs>"
        + degrade_lin("hiver-ciel", [(0, "#dfe9f3", 1), (0.45, "#ebeff6", 1), (0.66, "#f6e9ea", 1), (1, "#f4e2e1", 1)])
        + degrade_rad("hiver-soleil", [(0, "#ffe6d6", 0.8), (0.5, "#ffeee4", 0.35), (1, "#fff4ee", 0)])
        + degrade_lin("hiver-lac", [(0, "#d4e3ef", 1), (0.5, "#c6d9ea", 1), (1, "#d9e6f1", 1)])
        + degrade_lin("hiver-rive", [(0, "#fdfeff", 1), (1, "#e3ebf5", 1)])
        + degrade_lin("hiver-loin", [(0, "#dde4ef", 1), (1, "#d3dcea", 1)])
        + "</defs>"
    )
    dessin = definitions + f"<rect width='{LARGEUR}' height='{HAUTEUR}' fill='url(#hiver-ciel)'/>"
    dessin += "<ellipse cx='860' cy='600' rx='560' ry='260' fill='url(#hiver-soleil)'/>"
    # collines lointaines et forêts dans la brume
    dessin += "<path d='M0 590L120 560L260 574L400 540L560 566L720 548L880 572L1040 544L1200 566L1360 538L1500 560L1600 552V900H0Z' fill='url(#hiver-loin)'/>"
    for x in list(range(20, 520, 30)) + list(range(1100, 1480, 30)):
        hauteur_cime = alea.uniform(22, 38)
        y = 586 + alea.uniform(-8, 6)
        dessin += f"<path d='M{n(x)} {n(y - hauteur_cime)}L{n(x + hauteur_cime * .3)} {n(y)}H{n(x - hauteur_cime * .3)}Z' fill='#c3cfe0'/>"
    dessin += f"<path d='{chemin([(0, 612), (240, 600), (520, 610), (800, 604), (1080, 612), (1360, 600), (1600, 610), (1600, 900), (0, 900)], ferme=False)}Z' fill='#eef2f8'/>"
    # lac gelé : reflets du ciel, stries de glace
    dessin += f"<path d='{chemin([(300, 640), (560, 626), (860, 630), (1150, 640), (1320, 664), (1180, 706), (860, 716), (520, 710), (330, 690), (250, 664)])}' fill='url(#hiver-lac)'/>"
    for x1, x2, y in (
        (420, 620, 652),
        (700, 980, 664),
        (560, 760, 684),
        (900, 1120, 686),
        (1000, 1200, 660),
        (380, 480, 674),
    ):
        dessin += (
            f"<path d='M{x1} {y}L{x2} {y - 4}' stroke='#ffffff' stroke-width='3' stroke-linecap='round' opacity='.75'/>"
        )
    # rives enneigées
    dessin += f"<path d='{chemin([(0, 650), (140, 640), (300, 652), (380, 690), (330, 730), (220, 744), (0, 748)], ferme=False)}Z' fill='url(#hiver-rive)'/>"
    dessin += f"<path d='{chemin([(1600, 646), (1440, 640), (1300, 654), (1220, 692), (1280, 730), (1420, 742), (1600, 744)], ferme=False)}Z' fill='url(#hiver-rive)'/>"
    # bouleaux à gauche, sapins à droite
    for x, base, h, larg in ((70, 700, 380, 18), (150, 690, 470, 22), (232, 706, 330, 16), (300, 716, 250, 13)):
        dessin += bouleau(x, base, h, larg, alea)
    for centre_x, base, h in ((1240, 664, 150), (1300, 660, 200), (1420, 668, 160)):
        dessin += sapin_neige(
            centre_x, base, h, "#8aa7b6", "#7b98a8", "#f4f8fd", "#c9d8ec", tronc="#6a6670", etages=3, alea=alea
        )
    for centre_x, base, h in ((1360, 704, 240), (1452, 716, 170)):
        dessin += sapin_neige(centre_x, base, h, "#2f5d52", "#264c44", NEIGE, "#c9d8ec", etages=5, alea=alea)
    # premier plan : neige, roseaux, renard et ses traces
    dessin += f"<path d='{chemin([(0, 740), (260, 728), (560, 748), (860, 760), (1160, 748), (1420, 736), (1600, 744), (1600, 900), (0, 900)], ferme=False)}Z' fill='url(#hiver-rive)'/>"
    for centre_x, centre_y, rayon_x in ((360, 820, 240), (1160, 840, 280), (1480, 800, 120)):
        dessin += f"<ellipse cx='{centre_x}' cy='{centre_y}' rx='{rayon_x}' ry='14' fill='{NEIGE_O}' opacity='.55'/>"
    dessin += roseaux(380, 718, 120, 7, alea) + roseaux(1240, 724, 110, 6, alea)
    traces = "".join(
        f"<ellipse cx='{n(1090 - k * 46 + (8 if k % 2 else -8))}' cy='{n(842 + k * 5 + (6 if k % 2 else 0))}' rx='6' ry='4' fill='#c8d6e7'/>"
        for k in range(9)
    )
    dessin += traces
    dessin += renard(1180, 846, 150)
    dessin += scintillements(
        [(alea.uniform(40, 1460), alea.uniform(780, 890), alea.uniform(0.6, 1.2)) for _ in range(12)], 7
    )
    dessin += scintillements(
        [(alea.uniform(420, 1150), alea.uniform(640, 700), alea.uniform(0.5, 0.9)) for _ in range(5)], 6
    )
    return dessin


def pack():
    """Fichier de thèmes « Hiver » (version dessinée à plat) : illustrations, palette et ornements."""
    alea = random.Random(7)
    ills = {
        "fond": illustration(f"0 0 {LARGEUR} {HAUTEUR}", fond_hiver()),
        "glacons": illustration(
            "0 -2 1000 92",
            "<defs>"
            + degrade_lin("hiver-glace", [(0, "#ffffff", 1), (0.6, "#d9ebf7", 1), (1, "#b9d6ec", 1)])
            + "</defs>"
            + glacons(1000, 26, alea, "hiver-glace"),
        ),
        "rouge-gorge": illustration("-36 -30 72 64", rouge_gorge(0, 0, 60)),
    }
    theme = {
        "nom": "Hiver",
        "bg": "#e8eef5",
        "accent": PETROLE,
        "soft": "#e1eaf1",
        "motif": "#c9dee6",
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
        "nom": "Hiver",
        "auteur": "Franck VARAULT",
        "description": "Un matin d'hiver au bord du lac gelé : bouleaux enneigés, sapins, renard dans la neige, rideau de glaçons et rouge-gorge.",
        "illustrations": ills,
        "themes": {"hiver": theme},
    }


ORDRE = 30  # place dans la liste « Thèmes de Glacis » (ordre du calendrier)


def pack_integre():
    """Version livrée avec Glacis : la scène repeinte à la main à l'aquarelle (themes/hiver_aquarelle.py : ciel, pigment
    et papier en textures sans sujet), sous le nom interne « hiver »."""
    import hiver_aquarelle
    from aquarelle import texture

    collection = hiver_aquarelle.pack(
        {
            k: texture(fichier_texture)
            for k, fichier_texture in (("ciel", "ciel-hiver"), ("pigment", "pigment"), ("papier", "papier"))
        }
    )
    theme_hiver = collection["themes"].pop("hiver-aquarelle")
    theme_hiver["nom"] = "Hiver"
    collection["nom"], collection["themes"]["hiver"] = "Hiver", theme_hiver
    collection["description"] = (
        "Le lac gelé peint à l'aquarelle : bouleaux, sapins enneigés, renard dans la neige, rideau de glaçons et rouge-gorge."
    )
    return collection


if __name__ == "__main__":
    sortie = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(__file__).resolve().parent.parent / "tests" / "sorties" / "themes"
    )
    sortie.mkdir(parents=True, exist_ok=True)
    sys.exit(ecrire(pack(), sortie / "Thème - Hiver.json", rendu=True, apercus=sortie))
