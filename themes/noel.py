"""Thème de Noël de Glacis — maquette du 20 novembre 2026, deux pistes (docs/THEMES.md) :
  A « Coin du feu »        : salon chaleureux, sapin décoré à gauche, cheminée et chaussettes à droite, accent vert sapin ;
  B « Village sous la neige » : collines enneigées, village aux fenêtres allumées, sapins blancs, accent bleu nuit.
Laïcité : neige, sapin, houx, guirlandes, cadeaux, feu de cheminée ; aucun symbole religieux (pas d'étoile au sommet
du sapin : un nœud). Aucun personnage.

    python themes/noel.py [dossier de sortie]      → « Thèmes - Noël (maquette).json » et la collection livrée avec Glacis
                                                     (par défaut dans tests/sorties/themes, ignoré par Git), contrôlées par
                                                     build/verifier-theme.py
La collection livrée avec Glacis (pack_integre : « Village sous la neige », retenu le 20 novembre 2026) est
insérée dans la page par build/construire.py.
"""

import sys
from pathlib import Path
import random
from atelier import (
    n,
    chemin,
    degrade_lin,
    degrade_rad,
    sapin,
    boule,
    cadeau,
    houx,
    flocon,
    guirlande,
    maison,
    sapin_neige,
    fumee,
    maison_neige,
    lampadaire,
    bonhomme,
    neige_qui_tombe,
    scintillements,
    fenetre_nuit,
    chat_endormi,
    flammes,
    illustration,
    ornement,
    ecrire,
)

LARGEUR, HAUTEUR = 1600, 900
ROUGE, ROUGE_O, DORE, DORE_O, CREME = "#c2453d", "#9e3530", "#d8a45a", "#b8853f", "#f6ecdc"
VERT, VERT_O, VERT_C = "#2f6b4a", "#24563b", "#4f8c63"


# ================================================================== A « Coin du feu »
def piece_et_fenetre(alea):
    """Mur, lambris, plancher, rideaux et fenêtre sur la nuit, tapis et lueur du feu au sol."""
    dessin = ""
    # lambris bas, plinthe, plancher
    dessin += "<rect y='612' width='1600' height='172' fill='#ead6b9' opacity='.75'/><rect y='608' width='1600' height='8' fill='#e2c9a6'/>"
    for x in range(30, 1600, 190):
        dessin += (
            f"<rect x='{x}' y='634' width='150' height='128' rx='6' fill='none' stroke='#e0c7a3' stroke-width='3'/>"
        )
    dessin += "<rect y='780' width='1600' height='120' fill='url(#noel-a-sol)'/><rect y='776' width='1600' height='10' fill='#c99f72'/>"
    for y in (812, 852):
        dessin += f"<rect y='{y}' width='1600' height='2' fill='#c49a6c' opacity='.7'/>"
    # fenêtre sur la nuit, rideaux
    dessin += fenetre_nuit(70, 140, 250, 300, "#f4ead9", "noel-a-nuit", alea=alea, rideau="#9b3b33")
    # tapis et lueur du feu au sol
    dessin += "<ellipse cx='1260' cy='846' rx='250' ry='38' fill='#a8473d'/><ellipse cx='1260' cy='846' rx='222' ry='30' fill='none' stroke='#e2a06b' stroke-width='4' stroke-dasharray='14 10'/>"
    dessin += "<ellipse cx='1290' cy='800' rx='330' ry='80' fill='url(#noel-a-feu)'/>"
    return dessin


def sapin_decore(alea, lueurs):
    """Grand sapin décoré devant la fenêtre : guirlandes lumineuses, boules, nœud au sommet, cadeaux."""
    dessin = ""
    # ---- sapin décoré, devant la fenêtre
    dessin += sapin_neige(230, 792, 560, VERT, VERT_O, None, None, tronc="#6b4a34", etages=6, alea=alea)
    for x1, y1, x2, y2, creux, nombre in (
        (184, 396, 274, 378, 14, 3),
        (146, 494, 312, 462, 20, 5),
        (118, 598, 340, 560, 24, 6),
        (96, 704, 362, 660, 28, 7),
    ):
        dessin += guirlande(x1, y1, x2, y2, creux, nombre, list(lueurs), fil="#1f4a34", lueur=lueurs, rayon=4.6)
    for centre_x, centre_y, rayon, couleur in (
        (205, 430, 12, ROUGE),
        (262, 520, 13, DORE),
        (160, 545, 13, CREME),
        (300, 610, 14, ROUGE),
        (205, 640, 15, DORE),
        (120, 650, 13, ROUGE),
        (250, 735, 15, CREME),
        (345, 720, 13, DORE),
        (110, 745, 12, DORE),
    ):
        dessin += boule(centre_x, centre_y, rayon, couleur)
    dessin += f"<path d='M230 236C210 218 194 228 203 244C212 258 225 248 230 241C235 248 248 258 257 244C266 228 250 218 230 236Z' fill='{ROUGE}'/><path d='M226 242L214 270L224 266L230 278L234 244Z' fill='{ROUGE_O}'/><circle cx='230' cy='240' r='7' fill='{ROUGE_O}'/>"
    dessin += (
        cadeau(110, 730, 84, 64, ROUGE, ROUGE_O, DORE)
        + cadeau(290, 746, 72, 48, "#3f7d8c", "#33697a", CREME)
        + cadeau(372, 722, 58, 72, DORE, DORE_O, ROUGE)
    )
    return dessin


def cheminee(alea):
    """Cheminée en pierre à droite : manteau, âtre, bûches et flammes, tablette."""
    dessin = ""
    # ---- cheminée en pierre, à droite (avant le bord du dock)
    dessin += "<rect x='1120' y='492' width='340' height='290' rx='10' fill='#e6d3b8'/>"
    for k, y in enumerate(range(508, 776, 34)):
        x = 1124 - (22 if k % 2 else 0)
        while x < 1456:
            w = alea.choice((58, 66, 74))
            debut_x, x1 = max(x, 1124), min(x + w - 6, 1456)
            if x1 - debut_x > 16:
                dessin += f"<rect x='{debut_x}' y='{y}' width='{x1 - debut_x}' height='28' rx='8' fill='{alea.choice(('#ead9c0', '#e1cbaa', '#e6d2b4'))}'/>"
            x += w
    dessin += "<path d='M1200 782V650Q1200 588 1290 588Q1380 588 1380 650V782Z' fill='#4a3226'/><path d='M1214 782V656Q1214 604 1290 604Q1366 604 1366 656V782Z' fill='#352219'/>"
    dessin += "<ellipse cx='1290' cy='740' rx='78' ry='62' fill='url(#noel-a-lueur)'/>"
    dessin += "<rect x='1238' y='764' width='106' height='16' rx='8' fill='#8a5a3b'/><rect x='1250' y='752' width='84' height='14' rx='7' fill='#a06a45'/>"
    dessin += flammes(1290, 760, 112)
    dessin += "<rect x='1100' y='470' width='380' height='28' rx='8' fill='#b88a60'/><rect x='1100' y='492' width='380' height='6' fill='#9b7150'/>"
    return dessin


def garniture_tablette():
    """Garniture de la tablette : branche de sapin, houx, bougies, chaussettes."""
    dessin = ""
    # garniture de la tablette : branche de sapin, houx, bougies
    dessin += f"<path d='M1110 474Q1190 450 1290 468Q1390 452 1470 474' fill='none' stroke='#2f6b4a' stroke-width='16' stroke-linecap='round'/>"
    dessin += f"<path d='M1110 474Q1190 450 1290 468Q1390 452 1470 474' fill='none' stroke='#4f8c63' stroke-width='5' stroke-linecap='round' stroke-dasharray='3 9'/>"
    dessin += houx(1150, 464, 22, rot=-10) + houx(1430, 462, 20, rot=190)
    for x, hauteur_bougie in ((1255, 52), (1290, 68), (1325, 44)):
        dessin += f"<circle cx='{x}' cy='{460 - hauteur_bougie - 12}' r='26' fill='url(#noel-a-lueur)'/>"
        dessin += f"<rect x='{x - 8}' y='{460 - hauteur_bougie}' width='16' height='{hauteur_bougie}' rx='4' fill='{CREME}'/><rect x='{x + 2}' y='{460 - hauteur_bougie}' width='6' height='{hauteur_bougie}' rx='3' fill='#eadbc3'/>"
        dessin += f"<path d='M{x} {460 - hauteur_bougie - 20}C{x + 6} {460 - hauteur_bougie - 11} {x + 5} {460 - hauteur_bougie - 3} {x} {460 - hauteur_bougie - 3}C{x - 5} {460 - hauteur_bougie - 3} {x - 6} {460 - hauteur_bougie - 11} {x} {460 - hauteur_bougie - 20}Z' fill='#f7b733'/>"
    for centre_x, couleur in ((1170, ROUGE), (1410, VERT)):
        dessin += f"<rect x='{centre_x - 2}' y='496' width='4' height='14' fill='#9b7150'/>"
        dessin += f"<path d='M{centre_x - 22} 522H{centre_x + 18}V590Q{centre_x + 18} 610 {centre_x + 4} 616L{centre_x - 30} 622Q{centre_x - 48} 622 {centre_x - 48} 608Q{centre_x - 48} 596 {centre_x - 34} 592L{centre_x - 22} 588Z' fill='{couleur}'/>"
        dessin += f"<rect x='{centre_x - 26}' y='508' width='48' height='20' rx='6' fill='{CREME}'/>"
    return dessin


def chat_sur_tapis():
    """Le chat endormi sur le tapis."""
    dessin = ""
    # chat endormi sur le tapis
    dessin += chat_endormi(1140, 822, 104, "#e3a35f", "#c27e3b")
    return dessin


def fond_coin_du_feu():
    """Salon un soir de décembre : fenêtre sur la nuit qui neige, grand sapin décoré à gauche (guirlande lumineuse,
    boules, nœud au sommet, cadeaux), cheminée à droite avec son feu, bougies, houx et chaussettes, chat endormi sur le
    tapis ; la lumière chaude du feu sur le mur et le plancher. Haut, centre et bord droit calmes (docs/THEMES.md)."""
    alea = random.Random(1225)
    lueurs = {"#ffd36b": "noel-a-l0", "#fff3d6": "noel-a-l1", "#ff9e6b": "noel-a-l2"}
    definitions = (
        "<defs>"
        + degrade_lin("noel-a-mur", [(0, "#f9f1e6", 1), (0.7, "#f2e3cf", 1), (1, "#ecd9c0", 1)])
        + degrade_rad("noel-a-feu", [(0, "#ffb757", 0.5), (0.55, "#ffc777", 0.16), (1, "#ffd9a0", 0)])
        + degrade_rad("noel-a-lueur", [(0, "#ffe7a3", 0.9), (1, "#ffe7a3", 0)])
        + degrade_lin("noel-a-nuit", [(0, "#22355c", 1), (1, "#4b6694", 1)])
        + degrade_lin("noel-a-sol", [(0, "#e0c096", 1), (1, "#cfa679", 1)])
        + "".join(degrade_rad(i, [(0, couleur, 0.6), (1, couleur, 0)]) for couleur, i in lueurs.items())
        + "</defs>"
    )
    dessin = definitions + f"<rect width='{LARGEUR}' height='{HAUTEUR}' fill='url(#noel-a-mur)'/>"
    dessin += "<ellipse cx='1290' cy='660' rx='560' ry='420' fill='url(#noel-a-feu)'/>"
    dessin += piece_et_fenetre(alea)
    dessin += sapin_decore(alea, lueurs)
    dessin += cheminee(alea)
    dessin += garniture_tablette()
    dessin += chat_sur_tapis()
    return dessin


def guirlande_accueil(prefixe, couleurs, fil):
    """Guirlande lumineuse de l'écran d'accueil : cinq arcs de chaînette, une lueur par couleur d'ampoule."""
    lueurs = {couleur: f"{prefixe}-l{i}" for i, couleur in enumerate(couleurs)}
    definitions = (
        "<defs>"
        + "".join(degrade_rad(i, [(0, couleur, 0.55), (1, couleur, 0)]) for couleur, i in lueurs.items())
        + "</defs>"
    )
    dessin = definitions
    pas = [(0, 6), (250, 26), (500, 10), (750, 26), (1000, 6)]
    for (x1, y1), (x2, y2) in zip(pas, pas[1:]):
        dessin += guirlande(x1, y1, x2, y2, 22, 5, couleurs, fil=fil, lueur=lueurs, rayon=7)
    return illustration("0 -4 1000 70", dessin)


# ================================================================== B « Village sous la neige »
NEIGE, NEIGE_O, NUIT = "#fbfdff", "#dbe6f2", "#24456e"


def montagnes_dans_la_brume():
    """Deux plans de montagnes dans la brume et les collines lointaines."""
    dessin = ""
    # montagnes dans la brume (deux plans), puis collines lointaines
    dessin += f"<path d='M0 600L90 566L170 584L290 532L390 572L470 552L560 590L700 548L820 578L930 540L1060 586L1190 552L1300 580L1420 546L1520 572L1600 560V900H0Z' fill='#e2e7f1'/>"
    dessin += f"<path d='M0 628L140 600L250 612L380 588L520 610L640 596L780 616L900 600L1040 618L1180 596L1320 614L1460 598L1600 612V900H0Z' fill='url(#noel-b-loin)'/>"
    dessin += f"<path d='{chemin([(0, 650), (200, 632), (420, 640), (640, 652), (860, 640), (1080, 650), (1300, 636), (1600, 648), (1600, 900), (0, 900)], ferme=False)}Z' fill='#eef2f9'/>"
    return dessin


def collines_du_village():
    """Colline du village à gauche et colline de la forêt à droite."""
    dessin = ""
    # colline du village (gauche) et colline de la forêt (droite)
    dessin += f"<path d='{chemin([(0, 690), (110, 668), (250, 656), (400, 664), (540, 686), (690, 716), (760, 760), (0, 760)], ferme=False)}Z' fill='url(#noel-b-colline)'/>"
    dessin += f"<path d='{chemin([(820, 760), (980, 712), (1140, 676), (1300, 664), (1460, 676), (1600, 690), (1600, 760)], ferme=False)}Z' fill='url(#noel-b-colline)'/>"
    return dessin


def foret_de_sapins(alea):
    """Forêt de sapins à droite : arrière pâle, avant soutenu."""
    dessin = ""
    # forêt de droite : arrière pâle, avant soutenu
    for centre_x, base, h in ((1180, 682, 120), (1238, 674, 150), (1420, 678, 140)):
        dessin += sapin_neige(
            centre_x, base, h, "#8aa7b6", "#7b98a8", "#f4f8fd", "#c9d8ec", tronc="#6a6670", etages=3, alea=alea
        )
    for centre_x, base, h in ((1300, 700, 230), (1365, 712, 180), (1222, 716, 170), (1440, 722, 150)):
        dessin += sapin_neige(centre_x, base, h, "#2f5d52", "#264c44", "#fbfdff", "#c9d8ec", etages=5, alea=alea)
    return dessin


def maisons_du_village(alea):
    """Quatre maisons (une à colombages), leurs fumées et le lampadaire."""
    dessin = ""
    # village : quatre maisons, une à colombages, fumées, lampadaire
    dessin += maison_neige(
        24, 688, 92, 82, "#c96f57", "#ad5c48", "#544a57", "#fbfdff", "#c9d8ec", "#ffd27a", "noel-b-lueur"
    )
    dessin += maison_neige(
        138,
        680,
        122,
        128,
        "#efe2ca",
        "#dccaa9",
        "#544a57",
        "#fbfdff",
        "#c9d8ec",
        "#ffd27a",
        "noel-b-lueur",
        colombages="#6b4a3c",
        etage=True,
    )
    dessin += maison_neige(
        282,
        676,
        86,
        76,
        "#8fa8c9",
        "#7891b4",
        "#4f4a5a",
        "#fbfdff",
        "#c9d8ec",
        "#ffd27a",
        "noel-b-lueur",
        cheminee=False,
    )
    dessin += maison_neige(
        382, 686, 96, 90, "#e0b25f", "#c99a4c", "#544a57", "#fbfdff", "#c9d8ec", "#ffd27a", "noel-b-lueur"
    )
    dessin += (
        fumee(225, 500, 150, 70, 7, alea=alea)
        + fumee(452, 568, 120, 60, 6, alea=alea)
        + fumee(93, 598, 110, 50, 5, alea=alea)
    )
    dessin += lampadaire(474, 702, 88, "#3e4a5e", "#ffe7a8", "noel-b-lueur")
    return dessin


def premier_plan_neige():
    """Congère douce, chemin bleuté et traînées de neige du premier plan."""
    dessin = ""
    # premier plan : congère douce, chemin bleuté qui descend du village
    dessin += f"<path d='{chemin([(0, 752), (240, 738), (520, 760), (800, 782), (1080, 768), (1340, 752), (1600, 760), (1600, 900), (0, 900)], ferme=False)}Z' fill='url(#noel-b-avant)'/>"
    dessin += f"<path d='{chemin([(500, 746), (580, 760), (650, 790), (676, 840), (650, 900), (596, 900), (622, 842), (600, 798), (540, 768), (492, 752)], ferme=False)}Z' fill='#dde6f2' opacity='.6'/>"
    for centre_x, centre_y, rayon_x in ((300, 830, 220), (1130, 850, 260), (1450, 818, 140)):
        dessin += f"<ellipse cx='{centre_x}' cy='{centre_y}' rx='{rayon_x}' ry='14' fill='#d9e3f1' opacity='.55'/>"
    return dessin


def bonhomme_et_neige(alea):
    """Bonhomme de neige, éclats sur la neige et neige qui tombe."""
    dessin = ""
    # bonhomme de neige, à droite de la feuille d'accueil
    dessin += bonhomme(1190, 846, 160, "noel-b-boule", "#cfdcec", "#d3dfee", "#c2453d", "#9e3530")
    # éclats sur la neige, neige qui tombe (côtés plus denses, centre léger, rien dans la bande du haut)
    dessin += scintillements(
        [(alea.uniform(40, 1460), alea.uniform(790, 890), alea.uniform(0.6, 1.2)) for _ in range(9)], 7
    )
    dessin += neige_qui_tombe([(0, 60, 470, 740), (1130, 60, 1480, 700)], 46, alea)
    dessin += neige_qui_tombe([(470, 60, 1130, 560)], 18, alea, rmax=3, opmax=0.7)
    return dessin


def fond_village():
    """Fin d'après-midi d'hiver : ciel pâle qui se réchauffe vers l'horizon, montagnes dans la brume, village aux fenêtres
    allumées sur sa colline à gauche, forêt de sapins et bonhomme de neige à droite, neige qui tombe doucement.
    Zones calmes (docs/THEMES.md, L9) : bande du haut, centre (seulement le ciel et l'horizon pâle), bord droit."""
    alea = random.Random(2026)
    definitions = (
        "<defs>"
        + degrade_lin("noel-b-ciel", [(0, "#dbe5f3", 1), (0.42, "#e8edf6", 1), (0.66, "#f5ebe6", 1), (1, "#f2e2da", 1)])
        + degrade_rad("noel-b-soleil", [(0, "#ffe2b4", 0.75), (0.5, "#ffe9c9", 0.3), (1, "#fff1dd", 0)])
        + degrade_rad("noel-b-lueur", [(0, "#ffcf6e", 0.8), (0.45, "#ffd98c", 0.3), (1, "#ffe2a6", 0)])
        + degrade_lin("noel-b-colline", [(0, "#fdfeff", 1), (1, "#e6edf7", 1)])
        + degrade_lin("noel-b-avant", [(0, "#ffffff", 1), (1, "#dfe8f4", 1)])
        + degrade_lin("noel-b-loin", [(0, "#e6ebf4", 1), (1, "#dde5f1", 1)])
        + degrade_rad(
            "noel-b-boule",
            [(0, "#ffffff", 1), (0.6, "#f6f9fd", 1), (1, "#d3dfee", 1)],
            centre_x=".38",
            centre_y=".34",
            rayon=".72",
        )
        + "</defs>"
    )
    dessin = definitions + f"<rect width='{LARGEUR}' height='{HAUTEUR}' fill='url(#noel-b-ciel)'/>"
    dessin += "<ellipse cx='700' cy='640' rx='620' ry='300' fill='url(#noel-b-soleil)'/>"
    dessin += montagnes_dans_la_brume()
    dessin += collines_du_village()
    dessin += foret_de_sapins(alea)
    dessin += maisons_du_village(alea)
    dessin += premier_plan_neige()
    dessin += bonhomme_et_neige(alea)
    return dessin


def mobile_flocons():
    """Mobile de flocons suspendus à des fils, à des hauteurs différentes."""
    dessin = ""
    for x, longueur, rayon, couleur in (
        (30, 70, 20, "#7f9fc6"),
        (95, 120, 26, "#a3bcda"),
        (165, 55, 16, "#7f9fc6"),
        (230, 100, 22, "#a3bcda"),
        (285, 40, 13, "#7f9fc6"),
    ):
        dessin += f"<line x1='{x}' y1='0' x2='{x}' y2='{longueur - rayon}' stroke='#a9bdd4' stroke-width='2'/>"
        for k in range(1, 3):
            dessin += f"<circle cx='{x}' cy='{n((longueur - rayon) * k / 3)}' r='3' fill='#c9d8ea'/>"
        dessin += flocon(x, longueur, rayon, couleur, epaisseur=rayon * 0.16)
        dessin += f"<circle cx='{x}' cy='{longueur}' r='{n(rayon * .18)}' fill='{couleur}'/>"
    return illustration("0 -2 315 150", dessin)


# ================================================================== la collection
def village():
    """Le thème « Village sous la neige » et ses illustrations."""
    ills = {
        "fond-village": illustration(f"0 0 {LARGEUR} {HAUTEUR}", fond_village()),
        "mobile": mobile_flocons(),
        "flocon": illustration("-22 -22 44 44", flocon(0, 0, 20, "#7f9fc6", epaisseur=2.6)),
    }
    theme = {
        "nom": "Village sous la neige",
        "bg": "#e9f0f8",
        "accent": NUIT,
        "soft": "#e2eaf4",
        "motif": "#b8cde4",
        "forme": "flocon",
        "fond": "fond-village",
        "style": {"sansFormes": True},
        "ornements": [
            ornement("mobile", "start", 11, 10, w=19),
            ornement("mobile", "start", 89, 10, w=19, miroir=True),
            ornement("flocon", "now", 94, 10, w=6, opacite=0.85),
            ornement("flocon", "next", 96, 18, w=3.4, opacite=0.8),
        ],
    }
    return ills, theme


def coin_du_feu():
    """Le thème « Noël au coin du feu » (piste A de la maquette, redessiné le 20 novembre 2026 à la demande)."""
    ills = {
        "fond-feu": illustration(f"0 0 {LARGEUR} {HAUTEUR}", fond_coin_du_feu()),
        "guirlande": guirlande_accueil("noel-g", ["#f3c64f", ROUGE, "#ffffff", "#5fae76"], "#5b4a3a"),
        "houx": illustration("-40 -40 80 80", houx(0, 0, 30, rot=-20)),
    }
    theme = {
        "nom": "Noël au coin du feu",
        "bg": "#f7efe3",
        "accent": "#1e5a43",
        "soft": "#f2e4d0",
        "motif": "#f1dcb6",
        "forme": "point",
        "fond": "fond-feu",
        "style": {"sansFormes": True, "titre": "#8f2f2a"},
        "ornements": [
            ornement("guirlande", "start", 50, 5.5, w=72),
            ornement("houx", "now", 93, 9, w=11, rot=10),
            ornement("houx", "next", 96.5, 84, w=6, rot=-25),
        ],
    }
    return ills, theme


ORDRE = 20  # place dans la liste « Thèmes de Glacis » (ordre du calendrier)


def pack_integre():
    """Collection livrée avec Glacis (build/construire.py) : « Village sous la neige » et « Noël au coin du feu », peints à
    l'aquarelle (themes/aquarelle.py) : mêmes dessins qu'en maquette, convertis en lavis et trait d'encre, fonds cuits
    avec les textures sans sujet de themes/textures."""
    from aquarelle import theme_aquarelle

    illustrations_village, theme_village = theme_aquarelle(*village(), "aqv", ciel="ciel-village", graine=3)
    illustrations_feu, theme_feu = theme_aquarelle(*coin_du_feu(), "aqf", ciel="mur-coin-du-feu", ciel_haut=1, graine=5)
    return {
        "format": "ma-classe-themes",
        "nom": "Noël",
        "auteur": "Franck VARAULT",
        "description": "Noël en deux ambiances : le village sous la neige et le salon au coin du feu.",
        "illustrations": {**illustrations_village, **illustrations_feu},
        "themes": {"village": theme_village, "coin-du-feu": theme_feu},
    }


def pack_coin_du_feu():
    """« Noël au coin du feu » seul, à importer pour l'essayer (en attendant l'accord du responsable du projet pour le livrer)."""
    ills, theme = coin_du_feu()
    return {
        "format": "ma-classe-themes",
        "nom": "Noël au coin du feu",
        "auteur": "Franck VARAULT",
        "description": "Le salon un soir de décembre : sapin décoré, cheminée et son feu, bougies, chaussettes, chat endormi sur le tapis.",
        "illustrations": ills,
        "themes": {"coin-du-feu": theme},
    }


def pack():
    """Maquette du 20 novembre 2026 : les deux pistes dans un même fichier à importer."""
    illustrations_feu, theme_feu = coin_du_feu()
    illustrations_village, theme_village = village()
    return {
        "format": "ma-classe-themes",
        "nom": "Noël (maquette)",
        "auteur": "Franck VARAULT",
        "description": "Deux ambiances de Noël dessinées pour Glacis : le coin du feu (sapin décoré, cheminée, chaussettes) et le village sous la neige (maisons aux fenêtres allumées, sapins enneigés).",
        "illustrations": {**illustrations_feu, **illustrations_village},
        "themes": {"coin-du-feu": theme_feu, "village": theme_village},
    }


if __name__ == "__main__":
    sortie = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(__file__).resolve().parent.parent / "tests" / "sorties" / "themes"
    )  # dossier ignoré par Git
    sortie.mkdir(parents=True, exist_ok=True)
    code = ecrire(pack(), sortie / "Thèmes - Noël (maquette).json", rendu=True, apercus=sortie)
    code = code or ecrire(pack_coin_du_feu(), sortie / "Thème - Noël au coin du feu.json", rendu=True, apercus=sortie)
    sys.exit(code or ecrire(pack_integre(), sortie / "Thème - Noël (livré avec Glacis).json", rendu=False))
