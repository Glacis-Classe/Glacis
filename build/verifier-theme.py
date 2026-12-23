#!/usr/bin/env python3
"""Contrôle d'un fichier de thèmes avant de le diffuser (cahier des charges : docs/THEMES.md, 20 novembre 2026).

    python build/verifier-theme.py "Thème - Noël.json"            contrôle d'un fichier
    python build/verifier-theme.py "Thème - Noël.json" --rendu    + rendu du fond d'écran (rsvg-convert et Pillow)
    python build/verifier-theme.py --glacis                       le thème d'origine Glacis (doit passer sans erreur)
L'essai du contrôle lui-même (un thème bon et ses variantes abîmées) : python3 tests/garde_fou_themes.py.

Deux niveaux :
  ERREUR    le thème ne doit pas être diffusé tel quel (code de sortie 1) ;
  ATTENTION à regarder sur les captures ; un thème peut en garder une si elle est voulue et justifiée.
L'option --strict fait échouer aussi sur les ATTENTION.

Ce que le contrôle vérifie (détails et raisons dans docs/THEMES.md) :
  F  format : ce que Glacis acceptera à l'import (mêmes règles que Themes.valider), et ce qu'il ignorera sans le dire ;
  N  nettoyage des dessins : balises et attributs que Glacis retire, images matricielles, liens externes ;
  I  identifiants des dessins : collision avec la page, doublons, préfixe ;
  Z  zones des ornements : invisibles, effacées au prochain affichage, sous un texte ;
  C  couleurs : contrastes, couleurs réservées de l'interface, confusions pour un élève daltonien ;
  P  poids et lenteur : taille du fichier, nombre de formes, filtres, animations ;
  T  textes : mention de l'IA, symboles religieux, personnages protégés ;
  R  rendu du fond (option --rendu) : bande de la barre de menus, bord du dock et centre de l'écran assez calmes.
Les listes de zones, de clés de style, de formes, de balises et d'attributs sont relues dans src/themes/, pour suivre
l'application : le contrôle se lance dans le dépôt, et s'arrête s'il ne les y trouve plus.

Bibliothèque standard seulement ; --rendu a besoin de rsvg-convert et de Pillow.
"""

import argparse, json, re, shutil, subprocess, sys, tempfile, unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SRC = RACINE / "src"


# ------------------------------------------------------------------ règles relues dans l'application
def _src(chemin):
    """Le texte d'un fichier de src/ (vide s'il manque)."""
    fichier = SRC / chemin
    return fichier.read_text(encoding="utf-8") if fichier.exists() else ""


def _lu(motif, texte, quoi, element=r'"([^"]+)"'):
    """Les éléments (par défaut : les chaînes entre guillemets) du premier groupe que trouve le motif dans le moteur des
    thèmes. S'il ne trouve rien, le contrôle s'arrête : une règle de l'application qu'on ne relit plus ne doit pas le
    laisser passer à vide (docs/REGLES_DU_CODE.md § 3, « un contrôle qui lit le code »)."""
    trouvaille = re.search(motif, texte)
    if not trouvaille or not re.findall(element, trouvaille.group(1)):
        sys.exit(f"Contrôle des thèmes : {quoi} introuvable dans src/ (le moteur a-t-il changé ?)")
    return re.findall(element, trouvaille.group(1))


def _ensemble(texte_js, nom):
    """L'ensemble « nom = new Set([...]) » du moteur, lu mise en page comprise (Prettier le coupe en lignes)."""
    return set(_lu(r"\b" + nom + r"\s*[:=]\s*new Set\(\s*\[([^\]]*)\]\s*\)", texte_js, nom))


_JS = "\n".join(_src("themes/" + fichier.name) for fichier in sorted((SRC / "themes").glob("*.js")))
ZONES_APPLI = set(_lu(r"const ZONES_DES_ORNEMENTS = \{([^}]*)\}", _JS, "ZONES_DES_ORNEMENTS", r"(\w+):"))
STYLE_COUL = _lu(r"const COULEURS_DU_STYLE = \[([^\]]*)\]", _JS, "COULEURS_DU_STYLE")
STYLE_BOOL = _lu(r"for \(const option of \[([^\]]*)\]\)\s*if \(styleBrut\[option\] === true\)", _JS, "options du style")
ATTR = _ensemble(_JS, "ATTRIBUTS_DE_FORME")
ATTR2 = _ensemble(_JS, "ATTRIBUTS_DE_DEGRADE")
BALISES = _ensemble(_JS, "BALISES")
CONTENANTS = _ensemble(_JS, "CONTENANTS")
# dessin « à cuire » (aquarelle, docs/THEMES.md § 2 bis) : filtres complets, calculés une seule fois par le moteur
BALISES_CUITES = _ensemble(_JS, "BALISES_CUITES")
ATTR_CUITES = _ensemble(_JS, "ATTRIBUTS_CUITS")
MOTEUR_CUIT = bool(BALISES_CUITES) and "cuireLeDessin(" in _JS
# Corrections du moteur (20 novembre 2026, docs/THEMES.md § 9) : détectées dans le code pour régler la sévérité
MOTEUR_ISOLE = "isolerLesIdentifiants(" in _JS  # identifiants propres à chaque copie posée
MOTEUR_REPOSE = "ZONES_REDESSINEES" in _JS  # ornements de la date et des icônes reposés après un rendu
MOTEUR_DIAPO_SOBRE = "Mouv.reduit()" in _JS  # diaporama arrêté en mode léger et en mouvement réduit
FORMES_ORIGINE = set(
    _lu(r"([\s\S]*)", _src("themes/themes-de-base.js"), "formes d'origine", r"(?m)^ {2}(\w+)\s*:\s*['\"]")
)

# État des zones, relevé le 20 novembre 2026 dans Chromium (1920 × 1080 et 1366 × 768) : docs/THEMES.md § 2
ZONES_INVISIBLES = {
    "top": "la barre de menus transparente n'affiche plus d'ornements",
    "sep": "la colonne de l'ancienne navigation n'existe plus (le dock la masque)",
    "bas": "l'ancienne barre du bas a été retirée",
}
ZONES_EFFACEES = {
    "date": "la date est réécrite à chaque changement de jour : l'ornement disparaît",
    "nowIc": "l'icône « En ce moment » est redessinée à chaque activité : l'ornement disparaît",
    "nextIc": "l'icône « Ensuite » est redessinée à chaque activité : l'ornement disparaît",
}
ZONES_TEXTE = {"now", "next", "frise"}  # cartes de l'Accueil : du texte partout, seuls les coins sont libres

# Couleurs réservées de l'interface (docs/CHARTE_GRAPHIQUE.md) : l'accent d'un thème ne doit pas s'y confondre
RESERVEES = {
    "#2f6fd6": "la sélection (élément affiché, focus)",
    "#ec6a5c": "le corail des boutons « fermer »",
    "#c62828": "le rouge de la corbeille",
    "#f3b64f": "le miel de « réduire »",
    "#5fae76": "la sauge de « agrandir »",
    "#9a5b00": "le bandeau orangé des avertissements",
}
PAPIER, ENCRE, BLANC = "#fffdf8", "#1d2733", "#ffffff"

MOTS_IA = [
    "intelligence artificielle",
    "magnific",
    "chat" + "gpt",  # écrit en morceaux : garde de build/exporter-public.py
    "midjourney",
    "dall-e",
    "dall·e",
    "stable diffusion",
    "firefly",
    "genere par",
    "generee par",
    "image generee",
    "ia generative",
]
MOTS_IA_SEULS = ["ia", "ai", "gpt"]
# Le nom de la fête « Saint-Nicolas » est accepté (fête du calendrier lorrain, demandée le 20 novembre 2026) ;
# ses attributs religieux (évêque, mitre, crosse) restent refusés.
MOTS_RELIGIEUX = [
    "creche",
    "nativite",
    "jesus",
    "marie et joseph",
    "rois mages",
    "ange",
    "anges",
    "eglise",
    "chapelle",
    "croix",
    "crucifix",
    "mitre",
    "crosse",
    "eveque",
    "priere",
    "chapelet",
    "etoile de david",
    "menorah",
    "hanoucca",
    "croissant de lune",
    "ramadan",
    "aid",
    "diwali",
    "bouddha",
    "mosquee",
    "synagogue",
    "temple",
]
PERSONNAGES = [
    "rudolph",
    "olaf",
    "elsa",
    "mickey",
    "minnie",
    "pikachu",
    "pokemon",
    "grinch",
    "snoopy",
    "hello kitty",
    "peppa",
    "paw patrol",
    "pat patrouille",
    "schtroumpf",
    "tchoupi",
    "t'choupi",
    "petit prince",
    "babar",
    "barbapapa",
    "spiderman",
    "spider-man",
    "mario",
    "sonic",
    "totoro",
    "shrek",
    "minion",
    "coca-cola",
    "disney",
    "pixar",
    "marvel",
]

# Seuils (docs/THEMES.md § 4 et § 5)
POIDS_ATTENTION, POIDS_ERREUR = 300_000, 2_000_000
FORMES_ATTENTION, FORMES_ERREUR = 400, 2_000  # éléments par illustration
FORMES_TOTAL_ATTENTION = 4_000
FORMES_CUIT_ATTENTION, FORMES_CUIT_ERREUR = (
    1_500,
    4_000,
)  # dessin cuit : calculé une fois (temps de cuisson), puis simple image
FILTRES_CUIT_ATTENTION = 60  # groupes filtrés d'un dessin cuit
ORNEMENTS_ATTENTION = 12
BORD_CARTE = 15  # % : un ornement de carte doit rester dans ce bord


# ------------------------------------------------------------------ outils
def norm(texte):
    texte = unicodedata.normalize("NFD", str(texte or "").lower())
    texte = "".join(caractere for caractere in texte if not unicodedata.combining(caractere))
    return re.sub(r"[^a-z0-9]+", " ", texte).strip()


def slug(texte):
    return norm(texte).replace(" ", "-")[:30] or "t"


def hexa(couleur):
    return isinstance(couleur, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", couleur) is not None


def rvb(couleur):
    return tuple(int(couleur[i : i + 2], 16) for i in (1, 3, 5))


def lum(couleur):
    """Luminance relative d'une couleur (formule WCAG), de 0 (noir) à 1 (blanc)."""

    def lin(valeur):
        valeur /= 255
        return valeur / 12.92 if valeur <= 0.03928 else ((valeur + 0.055) / 1.055) ** 2.4

    rouge, vert, bleu = (lin(canal) for canal in (rvb(couleur) if isinstance(couleur, str) else couleur))
    return 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu


def contraste(premiere, seconde):
    h, basse = sorted((lum(premiere), lum(seconde)), reverse=True)
    return (h + 0.05) / (basse + 0.05)


def lab(couleur):
    """Convertit une couleur (#rrggbb ou triplet RVB) en (L, a, b) CIE Lab, pour mesurer l'écart entre deux couleurs."""

    def lin(valeur):
        valeur /= 255
        return valeur / 12.92 if valeur <= 0.04045 else ((valeur + 0.055) / 1.055) ** 2.4

    rouge, vert, bleu = (lin(canal) for canal in (rvb(couleur) if isinstance(couleur, str) else couleur))
    x, y, cie_z = (
        (0.4124 * rouge + 0.3576 * vert + 0.1805 * bleu) / 0.95047,
        0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu,
        (0.0193 * rouge + 0.1192 * vert + 0.9505 * bleu) / 1.08883,
    )
    courbe = lambda valeur: valeur ** (1 / 3) if valeur > 0.008856 else 7.787 * valeur + 16 / 116
    courbe_x, courbe_y, courbe_z = courbe(x), courbe(y), courbe(cie_z)
    return 116 * courbe_y - 16, 500 * (courbe_x - courbe_y), 200 * (courbe_y - courbe_z)


def ecart(premiere, seconde):
    """Écart de couleur perçu (CIE76) : sous 12, deux couleurs se confondent à l'œil au vidéoprojecteur."""
    return sum((valeur_a - valeur_b) ** 2 for valeur_a, valeur_b in zip(lab(premiere), lab(seconde))) ** 0.5


# Vision des couleurs : protanopie et deutéranopie (Viénot, Brettel et Mollon, 1999), en RVB linéaire
_SIMU = {
    "protanopie": ((0.11238, 0.88762, 0), (0.11238, 0.88762, 0), (0.00401, -0.00401, 1)),
    "deutéranopie": ((0.29275, 0.70725, 0), (0.29275, 0.70725, 0), (-0.02234, 0.02234, 1)),
}


def simuler(couleur, quoi):
    """Simule la couleur telle que la voit un œil daltonien (« quoi » : « protanopie » ou « deutéranopie ») ; renvoie un triplet RVB."""

    def lin(valeur):
        valeur /= 255
        return valeur / 12.92 if valeur <= 0.04045 else ((valeur + 0.055) / 1.055) ** 2.4

    def srgb(valeur):
        valeur = min(1, max(0, valeur))
        return 255 * (12.92 * valeur if valeur <= 0.0031308 else 1.055 * valeur ** (1 / 2.4) - 0.055)

    lineaires = [lin(canal) for canal in rvb(couleur)]
    return tuple(srgb(sum(coefficient * x for coefficient, x in zip(ligne, lineaires))) for ligne in _SIMU[quoi])


class Rapport:
    def __init__(self):
        self.lignes = []

    def erreur(self, code, texte):
        self.lignes.append(("ERREUR", code, texte))

    def attention(self, code, texte):
        self.lignes.append(("ATTENTION", code, texte))

    @property
    def erreurs(self):
        return [ligne for ligne in self.lignes if ligne[0] == "ERREUR"]

    @property
    def attentions(self):
        return [ligne for ligne in self.lignes if ligne[0] == "ATTENTION"]

    def codes(self):
        return {ligne[1] for ligne in self.lignes}


# ------------------------------------------------------------------ identifiants de la page
def ids_de_la_page():
    """Identifiants posés par Glacis : un dessin de thème ne doit jamais en reprendre un (document.getElementById
    trouverait le dessin à la place de l'élément de la page : essayé le 20 novembre 2026 avec « date »)."""
    ids = set()
    if not SRC.exists():
        return ids
    for fichier in SRC.rglob("*"):
        if fichier.suffix not in (".html", ".js"):
            continue
        texte = fichier.read_text(encoding="utf-8", errors="ignore")
        ids.update(re.findall(r'\bid="([A-Za-z][\w-]*)"', texte))
        ids.update(re.findall(r'\bid:\s*"([A-Za-z][\w-]*)"', texte))
        ids.update(re.findall(r'getElementById\(\s*"([A-Za-z][\w-]*)"', texte))
        ids.update(re.findall(r'\$\(\s*["`]#([A-Za-z][\w-]*)', texte))
    return ids


# ------------------------------------------------------------------ dessins
def lire_dessin(svg, nom, rap):
    """Analyse un dessin comme le ferait Themes.nettoyerForme ; renvoie (racine, éléments) ou (None, [])."""
    try:
        racine = ET.fromstring(
            f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">{svg}</svg>'
        )
    except ET.ParseError as e:
        rap.erreur("N1", f"{nom} : dessin illisible ({e}) ; Glacis refusera tout le fichier")
        return None, []
    tous = list(racine.iter())[1:]
    return racine, tous


def local(tag):
    return tag.split("}", 1)[-1]


class _ParcoursDuDessin:
    """Ce que le parcours d'un dessin relève : balises et attributs retirés, identifiants, images, filtres."""

    def __init__(self, nom, rap, cuit):
        """Prépare un parcours vide pour le dessin « nom » (« cuit » : dessin à cuire, plus permissif)."""
        self.nom = nom
        self.rap = rap
        self.cuit = cuit
        self.balises_retirees = set()
        self.attributs_retires = set()
        self.ids = set()
        self.images = 0
        self.filtres = 0

    def parcourir(self, noeud, garde):
        """Parcourt tout le dessin ; « garde » dit si le parent est gardé par Glacis à l'import."""
        for enfant in noeud:
            balise = local(enfant.tag)
            enfant_garde = garde and (balise in BALISES or (self.cuit and balise in BALISES_CUITES))
            if not enfant_garde and garde:
                self.balises_retirees.add(balise)
            if balise in ("image", "feImage"):
                self.images += 1
            if balise in ("filter", "feGaussianBlur", "feTurbulence", "feDisplacementMap") or "filter" in enfant.attrib:
                self.filtres += 1
            for attribut, valeur in enfant.attrib.items():
                self.controler_attribut(attribut, valeur, enfant_garde)
            self.parcourir(
                enfant,
                enfant_garde and (balise in CONTENANTS or (self.cuit and balise in ("feComponentTransfer", "feMerge"))),
            )

    def controler_attribut(self, attribut, valeur, enfant_garde):
        """Contrôle un attribut : retiré, dangereux, lien externe, identifiant ou couleur hors liste."""
        nom_attribut = local(attribut) if "}" in attribut else attribut
        if nom_attribut not in ATTR and nom_attribut not in ATTR2 and not (self.cuit and nom_attribut in ATTR_CUITES):
            if enfant_garde:
                self.attributs_retires.add(nom_attribut)
            return
        # valeur dangereuse (N2) et lien vers l'extérieur (N3) : des erreurs
        if re.search(r"javascript|expression|[<>]", valeur, re.I):
            self.rap.erreur("N2", f"{self.nom} : valeur dangereuse dans « {nom_attribut} » : {valeur[:40]}")
        if nom_attribut == "href" and not re.fullmatch(r"data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+", valeur):
            self.rap.erreur(
                "N3", f"{self.nom} : lien « {valeur[:50]} » : Glacis le retire (aucun fichier ni site externe)"
            )
        if nom_attribut == "id" and enfant_garde:
            self.ids.add(valeur)
        if (
            nom_attribut in ("fill", "stroke", "stop-color")
            and enfant_garde
            and not re.fullmatch(
                r"\s*(url\(#[A-Za-z0-9_-]{1,40}\)|#[0-9a-fA-F]{3,8}|rgba?\([\d.,\s%]+\)|none|currentColor|white|black)\s*",
                valeur,
            )
        ):
            self.attributs_retires.add(
                f'{nom_attribut}="{valeur}" (seules les couleurs #rrggbb, rgb(), none, white, black, currentColor passent)'
            )


def _signaler_retraits(parcours, svg):
    """Rend compte de ce que Glacis retirerait (N4 : balises, N5 : attributs) et des images matricielles (N6, N7)."""
    nom, rap, images = parcours.nom, parcours.rap, parcours.images
    if parcours.balises_retirees:
        rap.attention(
            "N4",
            f"{nom} : balises retirées par Glacis à l'import : {', '.join(sorted(parcours.balises_retirees))} (ce qu'elles dessinent n'apparaîtra pas)",
        )
    if parcours.attributs_retires:
        rap.attention(
            "N5",
            f"{nom} : attributs retirés par Glacis à l'import : {', '.join(sorted(parcours.attributs_retires))}",
        )
    # une image matricielle est tolérée dans un dessin cuit (N7, à justifier), refusée dans les autres (N6)
    if images and parcours.cuit:
        taille_ko = (
            sum(len(texture) for texture in re.findall(r"data:image/[a-z]+;base64,[A-Za-z0-9+/=]+", svg))
            * 3
            // 4
            // 1000
        )
        rap.attention(
            "N7",
            f"{nom} : {images} texture(s) matricielle(s) dans un dessin cuit ({taille_ko} Ko) : essai C du 21 novembre 2026, "
            "à garder seulement sur décision ; noter l'origine de chaque texture (sans sujet)",
        )
    elif images:
        rap.erreur(
            "N6",
            f"{nom} : {images} image(s) matricielle(s) (<image>) : un thème diffusé avec Glacis est entièrement "
            "dessiné en formes vectorielles (droits, poids, netteté au vidéoprojecteur)",
        )


def _signaler_identifiants(parcours, svg, ids_page, prefixe, ids_vus):
    """Contrôle les identifiants du dessin : références (I6), collisions (I1), préfixe (I2), doublons (I3)."""
    nom, rap, ids = parcours.nom, parcours.rap, parcours.ids
    # chaque url(#…) doit renvoyer à un identifiant défini dans ce même dessin (I6)
    refs = set(re.findall(r"url\(#([A-Za-z0-9_-]{1,40})\)", svg))
    for i in sorted(refs - ids):
        rap.erreur(
            "I6",
            f"{nom} : « url(#{i}) » renvoie à un identifiant absent de ce dessin : chaque dessin doit définir ses propres "
            "dégradés et masques"
            + (
                " (Glacis isole les identifiants de chaque copie : la référence ne trouvera rien)"
                if MOTEUR_ISOLE
                else ""
            ),
        )
    # identifiants : collision avec la page (I1), préfixe de la collection (I2), doublon entre dessins (I3) ; sans objet si Glacis isole ceux de chaque copie
    for i in sorted(ids if not MOTEUR_ISOLE else ()):
        if i in ids_page:
            rap.erreur(
                "I1",
                f"{nom} : l'identifiant « {i} » existe déjà dans Glacis : le dessin prendrait sa place dans la page",
            )
        elif not i.startswith(prefixe):
            rap.attention(
                "I2",
                f"{nom} : identifiant « {i} » sans le préfixe « {prefixe} » de la collection (risque de doublon avec un autre thème)",
            )
        if i in ids_vus and ids_vus[i] != nom:
            rap.erreur(
                "I3",
                f"{nom} : identifiant « {i} » déjà défini dans « {ids_vus[i]} » : le second dessin utiliserait le dégradé du premier",
            )
        ids_vus.setdefault(i, nom)


def _signaler_poids(parcours, svg, formes):
    """Contrôle le poids du dessin : éléments et groupes filtrés (P2, P6), décimales (P3)."""
    nom, rap = parcours.nom, parcours.rap
    # poids : nombre d'éléments et de groupes filtrés (P2, P6), avec des seuils propres au dessin cuit
    if parcours.cuit:
        groupes = len(re.findall(r"filter=['\"]url\(#", svg))
        if formes > FORMES_CUIT_ERREUR:
            rap.erreur(
                "P2", f"{nom} : {formes} éléments ; plus de {FORMES_CUIT_ERREUR} allonge trop la cuisson de l'aquarelle"
            )
        elif formes > FORMES_CUIT_ATTENTION:
            rap.attention(
                "P2", f"{nom} : {formes} éléments ; viser moins de {FORMES_CUIT_ATTENTION} pour un dessin cuit"
            )
        if groupes > FILTRES_CUIT_ATTENTION:
            rap.attention(
                "P6", f"{nom} : {groupes} groupes filtrés ; viser moins de {FILTRES_CUIT_ATTENTION} (temps de cuisson)"
            )
    elif formes > FORMES_ERREUR:
        rap.erreur("P2", f"{nom} : {formes} éléments ; plus de {FORMES_ERREUR} ralentit l'affichage sur un vieux PC")
    elif formes > FORMES_ATTENTION:
        rap.attention("P2", f"{nom} : {formes} éléments ; viser moins de {FORMES_ATTENTION} par dessin")
    # trop de décimales alourdissent le fichier (P3)
    decimales = len(re.findall(r"\d\.\d{3,}", svg))
    if decimales > 50:
        rap.attention(
            "P3", f"{nom} : {decimales} nombres à 3 décimales ou plus : arrondir à 1 ou 2 décimales allège le fichier"
        )


def controler_dessin(svg, nom, rap, ids_page, prefixe, ids_vus, cuit=False):
    """Contrôle un dessin SVG de la collection ; renvoie ses identifiants, son nombre de formes, de filtres et d'images."""
    # un dessin illisible n'a rien à contrôler : on rend un résultat vide
    racine, tous = lire_dessin(svg, nom, rap)
    if racine is None:
        return {"ids": set(), "formes": 0, "filtres": 0, "images": 0}
    # parcours de tout le dessin : balises, attributs et valeurs que Glacis retirerait à l'import
    parcours = _ParcoursDuDessin(nom, rap, cuit)
    parcours.parcourir(racine, True)
    # puis les comptes rendus, dans l'ordre : retraits et images, identifiants, poids
    _signaler_retraits(parcours, svg)
    _signaler_identifiants(parcours, svg, ids_page, prefixe, ids_vus)
    _signaler_poids(parcours, svg, len(tous))
    return {"ids": parcours.ids, "formes": len(tous), "filtres": parcours.filtres, "images": parcours.images}


# ------------------------------------------------------------------ textes
def chercher_mots(texte, endroit, rap):
    texte_norme = " " + norm(texte) + " "
    for mot in MOTS_IA:
        if " " + norm(mot) + " " in texte_norme:
            rap.erreur(
                "T1",
                f"{endroit} : « {mot} » : aucune mention de l'IA dans Glacis (la description s'affiche dans Réglages)",
            )
    for mot in MOTS_IA_SEULS:
        if f" {mot} " in texte_norme:
            rap.erreur("T1", f"{endroit} : « {mot.upper()} » : aucune mention de l'IA dans Glacis")
    for mot in MOTS_RELIGIEUX:
        if " " + norm(mot) + " " in texte_norme:
            rap.erreur("T2", f"{endroit} : « {mot} » : laïcité, aucun symbole religieux, même dans un thème de fête")
    for mot in PERSONNAGES:
        if " " + norm(mot) + " " in texte_norme:
            rap.erreur("T3", f"{endroit} : « {mot} » : personnage, marque ou œuvre protégés")


# ------------------------------------------------------------------ couleurs
def _controler_confusions(cle, accent, motif, rap):
    """Contrôle que l'accent ne se confond ni avec une couleur réservée (C6) ni avec le motif (C7)."""
    # l'accent ne doit pas se confondre avec une couleur réservée de l'interface (C6), ni avec le motif pour un élève daltonien (C7)
    for ref, role in RESERVEES.items():
        e = ecart(accent, ref)
        if e < 12:
            rap.attention(
                "C6",
                f"thème « {cle} » : l'accent {accent} se confond avec {role} ({ref}, écart {e:.0f} ; viser 12 ou plus)",
            )
    for quoi in _SIMU:
        accent_simule, motif_simule = simuler(accent, quoi), simuler(motif, quoi)
        if ecart(accent, motif) >= 20 and ecart(accent_simule, motif_simule) < 10:
            rap.attention(
                "C7",
                f"thème « {cle} » : accent {accent} et motif {motif} se confondent en {quoi} ; ne pas faire porter une information à leur seule différence",
            )


def _controler_style(cle, style, rap):
    """Contrôle les contrastes du style : texte de chaque zone (C8), titre (C9), papier (C10)."""
    # le texte de chaque zone du style est comparé à son fond (C8)
    paires = [
        ("texteEntete", "entete", 4.5),
        ("textePuce", "puce", 4.5),
        ("texteBouton", "boutonAccueil", 4.5),
        ("texteBarre", "barre", 4.5),
    ]
    for txt, fond, mini in paires:
        if hexa(style.get(txt)) and hexa(style.get(fond)):
            rapport_de_contraste = contraste(style[txt], style[fond])
            if rapport_de_contraste < mini:
                rap.erreur(
                    "C8",
                    f"thème « {cle} » : style {txt} {style[txt]} sur {fond} {style[fond]} : {rapport_de_contraste:.1f} : 1, il faut {mini} : 1",
                )
    # le titre de « En ce moment » est un grand texte : 3 : 1 minimum, 4,5 : 1 conseillé (C9)
    if hexa(style.get("titre")):
        rapport_de_contraste = contraste(style["titre"], style.get("papier") if hexa(style.get("papier")) else PAPIER)
        if rapport_de_contraste < 3:
            rap.erreur(
                "C9",
                f"thème « {cle} » : titre de « En ce moment » {style['titre']} sur le papier : {rapport_de_contraste:.1f} : 1, il faut au moins 3 : 1 (grand texte)",
            )
        elif rapport_de_contraste < 4.5:
            rap.attention(
                "C9",
                f"thème « {cle} » : titre de « En ce moment » {style['titre']} sur le papier : {rapport_de_contraste:.1f} : 1 (4,5 : 1 conseillé)",
            )
    # le papier doit laisser l'encre très lisible (C10)
    if hexa(style.get("papier")) and contraste(ENCRE, style["papier"]) < 7:
        rap.attention(
            "C10",
            f"thème « {cle} » : papier {style['papier']} : l'encre n'y atteint que {contraste(ENCRE, style['papier']):.1f} : 1 ; la feuille doit rester presque blanche",
        )


def controler_couleurs(cle, theme, rap):
    """Contrôle les contrastes et les confusions de couleurs d'un thème (C1 à C11)."""
    accent, fond_du_theme, teinte_douce, motif = theme["accent"], theme["bg"], theme["soft"], theme["motif"]
    style = theme.get("style") or {}
    # l'accent porte du texte blanc (C1) et se lit sur le papier (C2), toujours à 4,5 : 1 ; sur le fond, 3 : 1 suffit pour un repère (C3)
    rapport_de_contraste = contraste(accent, BLANC)
    if rapport_de_contraste < 4.5:
        rap.erreur(
            "C1",
            f"thème « {cle} » : texte blanc sur l'accent {accent} (bouton « Commencer », boutons principaux) : {rapport_de_contraste:.1f} : 1, il faut 4,5 : 1",
        )
    rapport_de_contraste = contraste(accent, PAPIER)
    if rapport_de_contraste < 4.5:
        rap.erreur(
            "C2",
            f"thème « {cle} » : accent {accent} sur le papier (titre « Glacis », titres des cartes) : {rapport_de_contraste:.1f} : 1, il faut 4,5 : 1",
        )
    rapport_de_contraste = contraste(accent, fond_du_theme)
    if rapport_de_contraste < 3:
        rap.attention(
            "C3",
            f"thème « {cle} » : accent {accent} sur le fond {fond_du_theme} : {rapport_de_contraste:.1f} : 1 ; sous 3 : 1, un repère de l'accent posé sur le fond se perd",
        )
    # un fond sombre et un motif trop foncé sont à regarder sur les captures (C4, C11)
    if lum(fond_du_theme) < 0.35:
        rap.attention(
            "C4",
            f"thème « {cle} » : fond sombre ({fond_du_theme}) : Glacis passe le texte de la barre en clair avec un voile ; "
            "regarder au vidéoprojecteur dans une salle éclairée (un fond sombre y paraît délavé)",
        )
    if lum(motif) < 0.55:
        rap.attention(
            "C11",
            f"thème « {cle} » : motif {motif} trop foncé (luminance {lum(motif):.2f}, viser 0,55 ou plus) : il colore le reflet "
            "de la feuille d'accueil et le halo du fond, qui deviennent une traînée sale (vu le 20 novembre 2026 avec un or soutenu)",
        )
    # la teinte douce sert de fond à du texte (C5)
    rapport_de_contraste = contraste(ENCRE, teinte_douce)
    if rapport_de_contraste < 4.5:
        rap.attention(
            "C5",
            f"thème « {cle} » : la teinte douce {teinte_douce} sert de fond à du texte : encre à {rapport_de_contraste:.1f} : 1 (4,5 : 1 conseillé)",
        )
    _controler_confusions(cle, accent, motif, rap)
    _controler_style(cle, style, rap)


# ------------------------------------------------------------------ le fichier
def _controler_poids_du_fichier(taille, rap):
    """Contrôle le poids du fichier de thèmes (P1) ; « taille » vaut None quand on ne le connaît pas."""
    if taille is None:
        return
    if taille > POIDS_ERREUR:
        rap.erreur(
            "P1",
            f"fichier de {taille // 1000} Ko : au-delà de {POIDS_ERREUR // 1_000_000} Mo, le démarrage s'alourdit sur tous les postes",
        )
    elif taille > POIDS_ATTENTION:
        rap.attention("P1", f"fichier de {taille // 1000} Ko : viser moins de {POIDS_ATTENTION // 1000} Ko")


def _controler_en_tete(collection, rap):
    """Contrôle le nom, l'auteur et la description de la collection (F2, F3) ; renvoie son nom."""
    nom = str(collection.get("nom") or "")
    if not nom:
        rap.attention("F2", "collection sans « nom » : elle s'appellera « Thèmes importés »")
    elif len(nom) > 40:
        rap.attention("F2", f"nom de collection coupé à 40 caractères par Glacis : « {nom[:40]} »")
    if not collection.get("auteur"):
        rap.attention("F3", "« auteur » vide : écrire « Franck VARAULT » (il s'affiche dans Réglages)")
    if len(str(collection.get("description") or "")) > 300:
        rap.attention("F2", "description coupée à 300 caractères par Glacis")
    return nom


def _controler_dessins(collection, rap, ids_page, prefixe, ids_vus):
    """Contrôle les illustrations puis les formes ; renvoie (les comptes de chaque dessin, les formes de la collection)."""
    illustrations = collection.get("illustrations") or {}
    infos = {}
    # d'abord les illustrations : nom unique, viewBox valide, cuisson, puis le dessin lui-même
    for cle, _nombre in _doublons([slug(k) for k in illustrations]):
        rap.erreur("F5", f"plusieurs illustrations deviennent « {cle} » une fois le nom simplifié")
    total_formes = 0
    for cle, illustration in illustrations.items():
        valide = isinstance(illustration, dict) and re.fullmatch(
            r"-?[\d.]+( -?[\d.]+){3}", str(illustration.get("viewBox", "")).strip()
        )
        if not valide:
            rap.erreur(
                "F6",
                f"illustration « {cle} » : viewBox absent ou invalide (« 0 0 largeur hauteur ») : Glacis refusera le fichier",
            )
            continue
        cuit = illustration.get("cuire") is True
        if cuit and not MOTEUR_CUIT:
            rap.erreur(
                "P4",
                f"illustration « {cle} » : « cuire » demandé, mais ce Glacis ne sait pas cuire un dessin : ses filtres seraient retirés",
            )
        infos[slug(cle)] = controler_dessin(
            str(illustration.get("svg") or ""),
            f"illustration « {cle} »",
            rap,
            ids_page,
            prefixe,
            ids_vus,
            cuit and MOTEUR_CUIT,
        )
        infos[slug(cle)]["cuit"] = cuit and MOTEUR_CUIT
        if not infos[slug(cle)]["cuit"]:
            total_formes += infos[slug(cle)]["formes"]
        if not str(illustration.get("svg") or "").strip():
            rap.erreur("F6", f"illustration « {cle} » vide : Glacis refusera le fichier")
    formes = collection.get("formes") or {}
    for cle, dessin in formes.items():
        infos[slug(cle)] = controler_dessin(str(dessin), f"forme « {cle} »", rap, ids_page, prefixe, ids_vus)
        total_formes += infos[slug(cle)]["formes"]
    if total_formes > FORMES_TOTAL_ATTENTION:
        rap.attention("P2", f"{total_formes} éléments dessinés en tout : viser moins de {FORMES_TOTAL_ATTENTION}")
    return infos, formes


class _ControleDuTheme:
    """Contrôle un thème de la collection ; note où chaque illustration est posée dans « usages »."""

    def __init__(self, cle, theme, illustrations, formes, usages, textes, rap):
        """Garde le thème et le contexte de la collection (illustrations, formes, usages, textes, rapport)."""
        self.cle = cle
        self.theme = theme
        self.illustrations = illustrations
        self.formes = formes
        self.usages = usages  # illustration -> [(thème, endroit)]
        self.textes = textes
        self.rap = rap

    def controler(self):
        """Contrôle le thème de bout en bout ; s'arrête dès qu'il n'est pas un objet ou qu'une couleur manque."""
        if not self.controler_identite():
            return
        self.controler_formes()
        self.controler_decor()
        self.controler_ornements()
        self.controler_style()
        controler_couleurs(self.cle, self.theme, self.rap)

    def controler_identite(self):
        """Contrôle le type, le nom et les quatre couleurs de base ; renvoie False pour arrêter le contrôle."""
        cle, theme, rap = self.cle, self.theme, self.rap
        if not isinstance(theme, dict):
            rap.erreur("F7", f"thème « {cle} » : ce n'est pas un objet")
            return False
        self.textes.append((f"nom du thème « {cle} »", f"{cle} {theme.get('nom', '')}"))
        if len(str(theme.get("nom") or cle)) > 24:
            rap.attention("F2", f"thème « {cle} » : nom coupé à 24 caractères par Glacis")
        if not all(hexa(theme.get(couleur)) for couleur in ("bg", "accent", "soft", "motif")):
            rap.erreur(
                "F7",
                f"thème « {cle} » : bg, accent, soft et motif doivent être des couleurs #rrggbb : Glacis refusera le fichier",
            )
            return False
        return True

    def controler_formes(self):
        """Contrôle que chaque forme de motif du thème existe (F8)."""
        for forme in self.theme.get("formes") or [self.theme.get("forme") or "point"]:
            if slug(forme) not in self.formes and forme not in FORMES_ORIGINE:
                self.rap.erreur("F8", f"thème « {self.cle} » : forme inconnue « {forme} » : Glacis refusera le fichier")

    def referencer(self, champ, valeur, endroit):
        """Vérifie qu'une illustration nommée existe (F8) et note l'endroit où le thème la pose."""
        nom_simplifie = slug(valeur)
        if nom_simplifie not in {slug(i) for i in self.illustrations}:
            self.rap.erreur(
                "F8",
                f"thème « {self.cle} » : {champ} « {valeur} » ne correspond à aucune illustration : Glacis refusera le fichier",
            )
        else:
            self.usages.setdefault(nom_simplifie, []).append((self.cle, endroit))

    def controler_decor(self):
        """Contrôle le fond, les scènes, la mascotte, le bandeau et la colonne du thème (F8, Z1, Z4, Z5)."""
        cle, theme, rap = self.cle, self.theme, self.rap
        if theme.get("fond"):
            self.referencer("fond", theme["fond"], "fond")
            self.usages.setdefault(slug(theme["fond"]), []).append(
                (cle, "fond (accueil)")
            )  # posé deux fois : accueil et fond de l'appli
        scenes = (
            theme.get("scene")
            if isinstance(theme.get("scene"), list)
            else ([theme["scene"]] if theme.get("scene") else [])
        )
        for scene in scenes:
            self.referencer("scène", scene, "scène de l'accueil")
        if len(scenes) > 1:
            rap.attention(
                "Z5",
                f"thème « {cle} » : {len(scenes)} scènes : diaporama en fondu permanent"
                + (
                    " (arrêté seulement en mode léger et en mouvement réduit)"
                    if MOTEUR_DIAPO_SOBRE
                    else ", même en mode léger et en mouvement réduit"
                )
                + " ; la charte proscrit les effets décoratifs continus : une seule scène conseillée",
            )
        if theme.get("scenePlace") == "droite":
            rap.attention(
                "Z5",
                f"thème « {cle} » : scène « droite » : zoom lent animé en continu ; préférer la scène en bas à droite",
            )
        if theme.get("mascotte"):
            self.referencer("mascotte", theme["mascotte"], "mascotte")
            rap.attention(
                "Z4",
                f"thème « {cle} » : la mascotte se pose en bas à droite de « En ce moment », sous le texte et les boutons ; "
                "vérifier sur une activité à texte long",
            )
        for champ in ("bandeau", "colonne"):
            if theme.get(champ):
                for illustration in theme[champ] if isinstance(theme[champ], list) else [theme[champ]]:
                    self.referencer(champ, illustration, champ)
                rap.erreur(
                    "Z1",
                    f"thème « {cle} » : « {champ} » ne s'affiche plus depuis la barre transparente et le dock : poids inutile",
                )

    def controler_ornements(self):
        """Contrôle le nombre d'ornements (Z6) puis chacun d'eux."""
        cle, rap = self.cle, self.rap
        ornements = self.theme.get("ornements") or []
        if len(ornements) > 60:
            rap.erreur("Z6", f"thème « {cle} » : {len(ornements)} ornements, Glacis n'en garde que 60")
        elif len(ornements) > ORNEMENTS_ATTENTION:
            rap.attention(
                "Z6",
                f"thème « {cle} » : {len(ornements)} ornements ; une idée forte vaut mieux que beaucoup de décor (viser {ORNEMENTS_ATTENTION} au plus)",
            )
        for numero, ornement in enumerate(ornements):
            self.controler_ornement(numero, ornement)

    def controler_ornement(self, numero, ornement):
        """Contrôle un ornement : sa zone existe (F9), s'affiche (Z1, Z2) et ne gêne pas la lecture (Z3, Z4)."""
        cle, rap = self.cle, self.rap
        if not isinstance(ornement, dict):
            rap.erreur("F9", f"thème « {cle} », ornement {numero + 1} : ce n'est pas un objet")
            return
        zone = ornement.get("zone")
        endroit = f"thème « {cle} », ornement {numero + 1} ({ornement.get('ill')} sur « {ornement.get('zone')} »)"
        if zone not in ZONES_APPLI:
            rap.erreur("F9", f"{endroit} : zone inconnue : Glacis refusera le fichier")
            return
        if ornement.get("ill"):
            self.referencer("ornement", ornement["ill"], zone)
        if zone in ZONES_INVISIBLES:
            rap.erreur("Z1", f"{endroit} : ne s'affiche pas ({ZONES_INVISIBLES[zone]})")
        elif zone in ZONES_EFFACEES:
            if MOTEUR_REPOSE:
                rap.attention(
                    "Z2",
                    f"{endroit} : zone minuscule, réécrite au fil de la journée (l'ornement est reposé) ; il passe sous le texte ou l'icône",
                )
            else:
                rap.erreur("Z2", f"{endroit} : {ZONES_EFFACEES[zone]}")
        elif zone == "side":
            rap.attention(
                "Z3",
                f"{endroit} : posé dans le dock de navigation, une capsule de 3 rem de large derrière les tuiles : à éviter",
            )
        elif zone in ZONES_TEXTE:
            self.controler_ornement_sur_carte(endroit, zone, ornement)
        elif zone == "journee" and ornement.get("dessus"):
            rap.attention(
                "Z4",
                f"{endroit} : « dessus » sur l'Accueil : l'ornement passe sur les widgets, que chacun place où il veut",
            )

    def controler_ornement_sur_carte(self, endroit, zone, ornement):
        """Contrôle un ornement posé sur une carte où l'on lit (Z4) : position, « dessus », taille et opacité."""
        rap = self.rap
        abscisse, ordonnee = float(ornement.get("x", 50)), float(ornement.get("y", 50))
        if ornement.get("dessus"):
            rap.erreur("Z4", f"{endroit} : « dessus » sur une carte : l'ornement passe sur le texte et les boutons")
        elif BORD_CARTE < abscisse < 100 - BORD_CARTE and BORD_CARTE < ordonnee < 100 - BORD_CARTE:
            rap.attention(
                "Z4",
                f"{endroit} : centre de l'ornement à ({abscisse:g} %, {ordonnee:g} %) : sous le texte de la carte ; le garder dans un coin",
            )
        if zone != "frise" and float(ornement.get("opacite", 1)) > 0.6 and (ornement.get("w", 0) or 0) > 20:
            rap.attention("Z4", f"{endroit} : grand et opaque sur une carte où l'on lit : réduire ou estomper")

    def controler_style(self):
        """Contrôle les réglages de « style » : réglages inconnus ou ignorés (F10), aquarelle et cadre (P4), texture (Z4)."""
        cle, rap = self.cle, self.rap
        style = self.theme.get("style")
        if not isinstance(style, dict):
            return
        for reglage in style:
            if reglage in STYLE_COUL:
                if not hexa(style[reglage]):
                    rap.attention(
                        "F10", f"thème « {cle} » : style « {reglage} » ignoré par Glacis (couleur #rrggbb attendue)"
                    )
            elif reglage in STYLE_BOOL or reglage in ("texture", "textureTaille"):
                pass
            else:
                rap.attention("F10", f"thème « {cle} » : style « {reglage} » inconnu, ignoré par Glacis")
        if style.get("aquarelle") or style.get("cadre"):
            rap.erreur(
                "P4",
                f"thème « {cle} » : style aquarelle ou cadre : filtre de turbulence recalculé à chaque affichage, lent sur un vieux PC",
            )
        if style.get("texture"):
            self.referencer("texture", style["texture"], "texture des cartes")
            rap.attention(
                "Z4",
                f"thème « {cle} » : texture sous le texte de toutes les cartes : elle doit rester presque invisible",
            )


def _controler_identifiants_des_usages(usages, infos, rap):
    """Contrôle les illustrations qui définissent des identifiants : zone masquée (I4), posées plusieurs fois (I5)."""
    # identifiants : un dessin qui définit des identifiants ne doit être posé qu'une fois, et jamais dans une zone masquée
    # (inutile depuis que Glacis donne à chaque copie ses propres identifiants)
    for nom, endroits in usages.items():
        if MOTEUR_ISOLE or not infos.get(nom, {}).get("ids"):
            continue
        cachees = [e for _, e in endroits if e in ZONES_INVISIBLES or e in ("bandeau", "colonne")]
        if cachees:
            rap.erreur(
                "I4",
                f"illustration « {nom} » : elle définit des identifiants et se pose dans une zone masquée ({', '.join(sorted(set(cachees)))}) : "
                "ses dégradés ou masques ne s'afficheront plus nulle part (essayé le 20 novembre 2026)",
            )
        par_theme = {}
        for theme, endroit in endroits:
            par_theme.setdefault(theme, []).append(endroit)
        for theme, posees in par_theme.items():
            if len(posees) > 1:
                rap.attention(
                    "I5",
                    f"illustration « {nom} » posée {len(posees)} fois dans le thème « {theme} » alors qu'elle définit des identifiants : "
                    "si la première copie disparaît (widget retiré, écran fermé), les suivantes perdent leurs dégradés ; "
                    "préférer des couleurs pleines ou une copie de l'illustration par endroit",
                )


def _controler_filtres_des_dessins(infos, usages, rap):
    """Contrôle les filtres des dessins : refusés hors dessin cuit (P4), dessin cuit posé ailleurs qu'en fond (P5)."""
    for nom, info in infos.items():
        if info["filtres"] and not info.get("cuit"):
            rap.erreur(
                "P4",
                f"« {nom} » : filtre (flou, turbulence) : recalculé à chaque affichage, lent sur un vieux PC ; dessiner le flou par des dégradés",
            )
        if info.get("cuit"):
            ailleurs = sorted({e for _, e in usages.get(nom, []) if e not in ("fond", "fond (accueil)")})
            if ailleurs:
                rap.attention(
                    "P5",
                    f"« {nom} » : dessin à cuire posé ailleurs qu'en fond ({', '.join(ailleurs)}) : seul le fond est cuit, ici il s'affiche à plat",
                )


def verifier(collection, taille=None, rendu=False, dossier_rendu=None):
    """Contrôle une collection de thèmes (déjà lue en JSON) et renvoie le Rapport des erreurs et attentions."""
    rap = Rapport()
    # le fichier : poids, format, en-tête
    _controler_poids_du_fichier(taille, rap)
    if not isinstance(collection, dict) or collection.get("format") != "ma-classe-themes":
        rap.erreur("F1", "« format » doit valoir « ma-classe-themes » : Glacis refusera le fichier")
        return rap
    nom = _controler_en_tete(collection, rap)
    prefixe = slug(nom or "theme") + "-"
    ids_page, ids_vus = ids_de_la_page(), {}

    # les thèmes : au moins un, sans doublon une fois le nom simplifié
    themes = collection.get("themes") or {}
    if not isinstance(themes, dict) or not themes:
        rap.erreur("F4", "aucun thème dans « themes » : Glacis refusera le fichier")
        return rap
    for cle, _nombre in _doublons([slug(k) for k in themes]):
        rap.erreur("F5", f"plusieurs thèmes deviennent « {cle} » une fois le nom simplifié : un seul sera gardé")

    # les dessins : illustrations et formes
    infos, formes = _controler_dessins(collection, rap, ids_page, prefixe, ids_vus)
    illustrations = collection.get("illustrations") or {}

    # les textes à passer au crible (T1 à T3) et chaque thème, qui note où il pose chaque illustration
    textes = [
        ("nom de la collection", nom),
        ("description", collection.get("description", "")),
        ("auteur", collection.get("auteur", "")),
    ]
    textes += [(f"nom de l'illustration « {k} »", k) for k in illustrations]
    textes += [(f"identifiant « {i} »", i.replace("-", " ").replace("_", " ")) for i in ids_vus]
    usages = {}
    for cle, theme in themes.items():
        _ControleDuTheme(cle, theme, illustrations, formes, usages, textes, rap).controler()

    # les usages des illustrations, puis les filtres des dessins
    _controler_identifiants_des_usages(usages, infos, rap)
    _controler_filtres_des_dessins(infos, usages, rap)

    for endroit, texte in textes:
        chercher_mots(texte, endroit, rap)

    if rendu:
        controler_rendu(collection, rap, dossier_rendu)
    return rap


def _doublons(liste):
    """Renvoie les (valeur, nombre) des valeurs qui apparaissent plusieurs fois dans la liste."""
    vus = {}
    for x in liste:
        vus[x] = vus.get(x, 0) + 1
    return [(k, n) for k, n in vus.items() if n > 1]


def a_plat(svg):
    """Comme Themes.aPlat : sans rectangle filtré (grain), sans tache très floue (ciel mouillé), sans filtre ailleurs."""
    espace_de_noms = "http://www.w3.org/2000/svg"
    ET.register_namespace("", espace_de_noms)
    try:
        racine = ET.fromstring(f'<svg xmlns="{espace_de_noms}">{svg}</svg>')
    except ET.ParseError:
        return svg
    flous = {
        filtre.get("id")
        for filtre in racine.iter(f"{{{espace_de_noms}}}filter")
        if any(
            float(flou.get("stdDeviation", "0").split()[0] or 0) >= 8
            for flou in filtre.iter(f"{{{espace_de_noms}}}feGaussianBlur")
        )
    }

    def nettoyer(n):
        """Retire du dessin les rectangles filtrés, les taches très floues et tous les autres filtres."""
        for enfant in list(n):
            reference = re.fullmatch(r"url\(#([A-Za-z0-9_-]+)\)", enfant.get("filter", ""))
            if enfant.get("filter") is not None and (
                local(enfant.tag) == "rect" or (reference and reference.group(1) in flous)
            ):
                n.remove(enfant)
                continue
            enfant.attrib.pop("filter", None)
            nettoyer(enfant)

    nettoyer(racine)
    return re.sub(
        r"\s?xmlns(:\w+)?=\"[^\"]*\"", "", "".join(ET.tostring(enfant, encoding="unicode") for enfant in racine)
    )


# ------------------------------------------------------------------ rendu du fond (--rendu)
def controler_rendu(collection, rap, dossier):
    if not shutil.which("rsvg-convert"):
        rap.attention("R0", "rendu non fait : rsvg-convert absent")
        return
    try:
        from PIL import Image, ImageStat
    except ImportError:
        rap.attention("R0", "rendu non fait : Pillow absent")
        return
    ills = {
        slug(k): illustration_du_fond for k, illustration_du_fond in (collection.get("illustrations") or {}).items()
    }
    for k, theme in (collection.get("themes") or {}).items():
        if not isinstance(theme, dict) or not theme.get("fond") or slug(theme["fond"]) not in ills:
            continue
        x = dict(ills[slug(theme["fond"])])
        if (
            x.get("cuire") is True
        ):  # zones calmes : le dessin à plat, comme Themes.aPlat (rsvg calcule les filtres très lentement)
            x["svg"] = a_plat(str(x.get("svg") or ""))
        for largeur, hauteur in ((1920, 1080), (1366, 768)):
            svg = (
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{largeur}" height="{hauteur}" viewBox="{x["viewBox"]}" '
                f'preserveAspectRatio="xMidYMid slice"><rect x="-1e5" y="-1e5" width="2e5" height="2e5" fill="{theme.get("bg", "#ffffff")}"/>{x["svg"]}</svg>'
            )
            with tempfile.TemporaryDirectory() as dossier_provisoire:
                chemin_svg, chemin_png = Path(dossier_provisoire) / "f.svg", Path(dossier_provisoire) / "f.png"
                chemin_svg.write_text(svg, encoding="utf-8")
                resultat = subprocess.run(
                    ["rsvg-convert", "-o", str(chemin_png), str(chemin_svg)], capture_output=True, text=True
                )
                if resultat.returncode:
                    rap.attention("R0", f"thème « {k} » : rendu du fond impossible ({resultat.stderr.strip()[:80]})")
                    break
                image = Image.open(chemin_png).convert("L")
                if dossier:
                    Image.open(chemin_png).convert("RGB").save(Path(dossier) / f"apercu-fond-{slug(k)}-{largeur}.png")

            def agitation(boite):
                return ImageStat.Stat(image.crop(boite)).stddev[0] / 255

            zones = {
                "bande de la barre de menus": (0, 0, largeur, round(hauteur * 0.05)),
                "bord droit (dock)": (round(largeur * 0.93), 0, largeur, hauteur),
                "centre de l'écran (cartes, feuille d'accueil)": (
                    round(largeur * 0.25),
                    round(hauteur * 0.2),
                    round(largeur * 0.75),
                    round(hauteur * 0.8),
                ),
            }
            for nomz, cadre in zones.items():
                agitation_mesuree = agitation(cadre)
                if agitation_mesuree > 0.12:
                    rap.attention(
                        "R1",
                        f"thème « {k} », {largeur} × {hauteur} : zone agitée, {nomz} (écart de luminosité {agitation_mesuree:.2f}, viser moins de 0,12) : "
                        "le verre posé dessus deviendra brouillon",
                    )
            moy = ImageStat.Stat(image).mean[0] / 255
            if abs(moy - lum(theme["bg"]) ** (1 / 2.2)) > 0.35:
                rap.attention(
                    "R2",
                    f"thème « {k} » : le fond dessiné (luminosité {moy:.2f}) s'écarte beaucoup de la couleur bg {theme['bg']} : "
                    "Glacis règle le texte de la barre d'après bg, il serait mal choisi",
                )


# ------------------------------------------------------------------ thème Glacis
def theme_glacis():
    texte = _src("themes/themes-de-base.js")
    trouvaille = re.search(
        r'glacis\s*:\s*\{\s*nom\s*:\s*"Glacis"\s*,\s*bg\s*:\s*"(#\w+)"\s*,\s*accent\s*:\s*"(#\w+)"\s*,\s*soft\s*:\s*"(#\w+)"\s*,\s*motif\s*:\s*"(#\w+)"',
        texte,
    )
    fond, acc, soft, motif = trouvaille.groups() if trouvaille else ("#f7f4ec", "#2f4fa8", "#e6edfb", "#cfe3ff")
    return {
        "format": "ma-classe-themes",
        "nom": "Glacis",
        "auteur": "Franck VARAULT",
        "description": "Thème d'origine.",
        "themes": {
            "glacis": {"nom": "Glacis", "bg": fond, "accent": acc, "soft": soft, "motif": motif, "forme": "point"}
        },
    }


# ------------------------------------------------------------------ ligne de commande
def afficher(rap, titre):
    print(f"== {titre}")
    for niveau, code, texte in rap.lignes:
        print(f"  {niveau:<9} {code:<4} {texte}")
    print(f"  → {len(rap.erreurs)} erreur(s), {len(rap.attentions)} point(s) d'attention")
    print(
        "  À regarder à l'œil dans tous les cas (docs/THEMES.md § 7) : captures à 1920 × 1080 et 1366 × 768, mode léger,\n"
        "  projection contrastée, édition Remplaçant, au vidéoprojecteur ; aucun personnage, logo ni symbole religieux dans les dessins."
    )


def main():
    """Ligne de commande : contrôle les fichiers de thèmes ou le thème d'origine."""
    analyseur = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    analyseur.add_argument("fichiers", nargs="*")
    analyseur.add_argument(
        "--rendu", action="store_true", help="rendre le fond d'écran et mesurer les zones calmes (rsvg-convert, Pillow)"
    )
    analyseur.add_argument("--apercus", help="dossier où ranger les rendus du fond (avec --rendu)")
    analyseur.add_argument("--strict", action="store_true", help="échouer aussi sur les points d'attention")
    analyseur.add_argument("--glacis", action="store_true", help="contrôler le thème d'origine Glacis")
    options = analyseur.parse_args()
    code = 0
    lots = [("Glacis (thème d'origine)", theme_glacis(), None)] if options.glacis else []
    for nom_de_fichier in options.fichiers:
        chemin = Path(nom_de_fichier)
        try:
            lots.append((chemin.name, json.loads(chemin.read_text(encoding="utf-8")), chemin.stat().st_size))
        except (OSError, json.JSONDecodeError) as e:
            print(f"== {chemin.name}\n  ERREUR    F0   fichier illisible : {e}")
            code = 1
    if not lots and code == 0:
        analyseur.print_help()
        return 2
    for titre, collection, taille in lots:
        rapport = verifier(collection, taille, options.rendu, options.apercus)
        afficher(rapport, titre)
        if rapport.erreurs or (options.strict and rapport.attentions):
            code = 1
    return code


if __name__ == "__main__":
    sys.exit(main())
