#!/usr/bin/env python3
"""Guide de l'enseignant de l'appli « Les sons » : une fiche très courte par son, à imprimer (PDF A4).

    python3 _sources/les-sons/guide.py [chemin_du_pdf]   # par défaut : _sources/les-sons/guide/Les sons - guide enseignant.pdf

Le guide est tiré des MÊMES données que l'appli (construire.donnees) : chaque activité y a exactement ses mots, dans le
même ordre, avec la même image et le même numéro qu'à l'écran. Chaque son garde sa couleur et son mot repère, comme
dans l'appli, pour s'y retrouver d'un coup d'œil. Polices : Poppins (adulte) et Andika (mots lus par les élèves).
"""

import pathlib
import sys
import tempfile

from PIL import Image
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    KeepTogether,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from construire import donnees  # noqa: E402

POPPINS = "/usr/share/fonts/truetype/google-fonts/Poppins-%s.ttf"
pdfmetrics.registerFont(TTFont("Andika", str(ICI / "polices" / "Andika-Regular.ttf")))
pdfmetrics.registerFont(TTFont("AndikaGras", str(ICI / "polices" / "Andika-Bold.ttf")))
for nom, graisse in (("Pop", "Regular"), ("PopM", "Medium"), ("PopB", "Bold"), ("PopI", "Italic")):
    pdfmetrics.registerFont(TTFont(nom, POPPINS % graisse))
pdfmetrics.registerFont(TTFont("Signes", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))
OUI = '<font name="Signes" color="#1E8E55">✓</font>'
NON = '<font name="Signes" color="#C62828">✗</font>'

ENCRE, DOUX, MUET = HexColor("#1F2430"), HexColor("#5B6170"), HexColor("#B4B7BE")
FAUX = "#C62828"
STYLE_ACTIVITE = ParagraphStyle("activite", fontName="PopB", fontSize=8.2, leading=10, textColor=DOUX)
STYLE_TEXTE = ParagraphStyle("texte", fontName="Andika", fontSize=10.5, leading=15, textColor=ENCRE)
STYLE_REGLE = ParagraphStyle("regle", fontName="PopM", fontSize=8.6, leading=11.5, textColor=ENCRE)
STYLE_PHRASE = ParagraphStyle("phrase", parent=STYLE_TEXTE, fontName="Andika", fontSize=10)
NOMS_ACTIVITES = {
    "phrase": "Je répète",
    "regle": "Je retiens",
    "lettres": "La lettre",
    "ecoute": "J'entends ?",
    "ou": "Où ?",
    "tri": "Quel son ?",
    "paires": "Pareil ?",
    "fusion": "Je fusionne",
    "syl": "Syllabes",
    "mots": "Mots",
    "code": "J'écris",
}


def echapper(texte):
    """Échappe le texte pour les paragraphes de ReportLab (balisage façon HTML)."""
    return texte.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def riche(morceaux, couleur):
    """Morceaux colorés de l'appli → balisage : graphème étudié en gras et en couleur, lettres muettes en gris."""
    sortie = []
    for texte, style in morceaux:
        if style == "h":
            sortie.append(f'<font name="AndikaGras" color="{couleur}">{echapper(texte)}</font>')
        elif style == "m":
            sortie.append(f'<font color="#B4B7BE">{echapper(texte)}</font>')
        else:
            sortie.append(echapper(texte))
    return "".join(sortie)


class Vignettes:
    """Les images de l'appli, converties en PNG sur fond blanc (ReportLab les pose dans les paragraphes)."""

    def __init__(self, images):
        self.images, self.dossier, self.faites = images, pathlib.Path(tempfile.mkdtemp()), {}

    def balise(self, nom, taille=13):
        """La balise <img> d'une image de l'appli, à la taille du texte."""
        if nom not in self.faites:
            source = Image.open(ICI / "images" / nom).convert("RGBA")
            fond = Image.new("RGB", source.size, "white")
            fond.paste(source, mask=source)
            chemin = self.dossier / (nom + ".png")
            fond.save(chemin)
            self.faites[nom] = chemin
        return f'<img src="{self.faites[nom]}" width="{taille}" height="{taille}" valign="-3"/>'


def ligne_ecoute(etape, vignettes):
    """J'entends ? : numéro, image, mot, puis ✓ (on entend le son) ou ✗."""
    morceaux = []
    for rang, carte in enumerate(etape["ecoute"], 1):
        marque = OUI if carte["oui"] else NON
        morceaux.append(f'{rang}. {vignettes.balise(carte["image"])} {riche(carte["mot"], etape["couleur"])} {marque}')
    return " &nbsp; ".join(morceaux)


def ligne_ou(etape, vignettes):
    """Où ? : image, mot, puis ses syllabes ; celle du son est en couleur."""
    morceaux = []
    for mot in etape["ou"]:
        syllabes = [
            (
                f'<font name="AndikaGras" color="{etape["couleur"]}">{echapper("".join(texte for texte, _ in syllabe))}</font>'
                if position == mot["rang"]
                else echapper("".join(texte for texte, _ in syllabe))
            )
            for position, syllabe in enumerate(mot["syl"])
        ]
        morceaux.append(f'{vignettes.balise(mot["image"])} {echapper(mot["mot"])} : {"·".join(syllabes)}')
    return " &nbsp;&nbsp; ".join(morceaux)


def contenu_activite(nom, etape, vignettes):
    """Le texte d'une activité dans la fiche (les mêmes éléments, dans le même ordre qu'à l'écran)."""
    couleur = etape["couleur"]
    if nom == "phrase":
        return Paragraph(riche(etape["phrase"], couleur), STYLE_PHRASE)
    if nom == "regle":
        exemples = " · ".join(
            f"{riche(gauche, couleur)} → {riche(droite, couleur)}" for gauche, droite in etape["regle"]["exemples"]
        )
        return Paragraph(f'{echapper(etape["regle"]["texte"])}<br/><font name="Andika">{exemples}</font>', STYLE_REGLE)
    if nom == "lettres":
        trouvees = sum(1 for lettre in etape["lettres"] if lettre["cible"])
        return Paragraph(
            f'{trouvees} à trouver sur 16 : {" ".join(echapper(lettre["lettre"]) for lettre in etape["lettres"])}',
            STYLE_TEXTE,
        )
    if nom == "ecoute":
        return Paragraph(ligne_ecoute(etape, vignettes), STYLE_TEXTE)
    if nom == "ou":
        return Paragraph(ligne_ou(etape, vignettes), STYLE_TEXTE)
    if nom == "tri":
        cartes = [
            f'{rang}. {vignettes.balise(carte["image"])} {echapper(carte["mot"])} → <b>{echapper(carte["son"])}</b>'
            for rang, carte in enumerate(etape["tri"]["liste"], 1)
        ]
        return Paragraph(" &nbsp; ".join(cartes), STYLE_TEXTE)
    if nom == "paires":
        paires = [
            f'{vignettes.balise(gauche["image"])} {riche(gauche["mot"], FAUX)} / {riche(droite["mot"], FAUX)} {vignettes.balise(droite["image"])}'
            for gauche, droite in etape["paires"]
        ]
        return Paragraph(" &nbsp;&nbsp; ".join(paires), STYLE_TEXTE)
    if nom == "fusion":
        return Paragraph(
            " &nbsp; ".join(
                " + ".join(echapper(part) for part, _ in ligne["parts"]) + " → " + riche(ligne["resultat"], couleur)
                for ligne in etape["fusion"]
            ),
            STYLE_TEXTE,
        )
    if nom == "syl":
        return Paragraph(
            "<br/>".join("&nbsp; ".join(riche(syllabe, couleur) for syllabe in ligne) for ligne in etape["syl"]),
            STYLE_TEXTE,
        )
    if nom == "mots":
        return Paragraph(" · ".join(riche(mot, couleur) for mot in etape["mots"]), STYLE_TEXTE)
    return Paragraph(
        " &nbsp; ".join(
            f'{rang}. {vignettes.balise(carte["image"])} {riche(carte["mot"], couleur)}'
            for rang, carte in enumerate(etape["code"], 1)
        ),
        STYLE_TEXTE,
    )


def entete(etape, numero, vignettes):
    """Le bandeau du son, à sa couleur : graphèmes, son, ce qu'on chante et le mot repère illustré."""
    couleur = HexColor(etape["couleur"])
    titre = "Révision : " + " ".join(etape["graphs"]) if etape["type"] == "rev" else etape["titre"]
    son = (
        ""
        if etape["type"] == "rev"
        else (
            "le h ne chante pas"
            if etape["son"] == "muet"
            else f'{etape["son"]} · je chante : {etape["chant"]}'.strip(" ·")
        )
    )
    repere = (
        f'{vignettes.balise(etape["repere"]["image"], 20)} <font name="AndikaGras">{"".join(texte for texte, _ in etape["repere"]["mot"])}</font>'
        if etape.get("repere")
        else ""
    )
    gauche = Paragraph(
        f'<font name="PopM" size="8" color="#FFFFFF">P{etape["per"]} · {numero}</font><br/><font name="AndikaGras" size="17" color="#FFFFFF">{echapper(titre)}</font>',
        ParagraphStyle("t", leading=19),
    )
    milieu = Paragraph(
        f'<font color="#FFFFFF">{echapper(son)}</font>', ParagraphStyle("s", fontName="PopM", fontSize=8.5, leading=11)
    )
    droite = Paragraph(
        f'<font color="#FFFFFF">{repere}</font>',
        ParagraphStyle("r", fontName="Andika", fontSize=11, leading=20, alignment=2),
    )
    bandeau = Table([[gauche, milieu, droite]], colWidths=[62 * mm, 72 * mm, 46 * mm])
    bandeau.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), couleur),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return bandeau


def fiche(etape, numero, vignettes):
    """La fiche d'un son : le bandeau, puis une ligne par activité (dans l'ordre de la séance)."""
    lignes = [
        [Paragraph(NOMS_ACTIVITES[nom], STYLE_ACTIVITE), contenu_activite(nom, etape, vignettes)]
        for nom in NOMS_ACTIVITES
        if etape.get(nom)
    ]
    tableau = Table(lignes, colWidths=[22 * mm, 158 * mm])
    tableau.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, -2), 0.4, HexColor("#E4E6EA")),
                ("LINEBEFORE", (0, 0), (0, -1), 3, HexColor(etape["couleur"])),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("LEFTPADDING", (0, 0), (0, -1), 6),
            ]
        )
    )
    return KeepTogether([entete(etape, numero, vignettes), tableau, Spacer(1, 5 * mm)])


def pied_de_page(toile, document):
    """Titre et numéro de page en bas de chaque page."""
    toile.saveState()
    toile.setFont("Pop", 7.5)
    toile.setFillColor(MUET)
    toile.drawString(
        15 * mm,
        8 * mm,
        "Les sons · guide de l'enseignant · ordre du guide « Pour enseigner la lecture et l'écriture au CP »",
    )
    toile.drawRightString(195 * mm, 8 * mm, str(document.page))
    toile.restoreState()


def main():
    """Écrit le PDF du guide : une page de titre courte, puis une fiche par son, période par période."""
    sortie = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ICI / "guide" / "Les sons - guide enseignant.pdf"
    sortie.parent.mkdir(parents=True, exist_ok=True)
    data, images = donnees()
    vignettes = Vignettes(images)
    document = BaseDocTemplate(
        str(sortie),
        pagesize=A4,
        title="Les sons – guide de l'enseignant",
        author="Franck VARAULT",
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=13 * mm,
        bottomMargin=14 * mm,
    )
    cadre = Frame(
        15 * mm, 14 * mm, 180 * mm, 270 * mm, id="cadre", leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0
    )
    document.addPageTemplates([PageTemplate(id="page", frames=[cadre], onPage=pied_de_page)])
    titre = ParagraphStyle("titre", fontName="PopB", fontSize=20, leading=24, textColor=ENCRE)
    intro = ParagraphStyle("intro", fontName="Pop", fontSize=9, leading=13, textColor=DOUX)
    histoire = [
        Paragraph("Les sons · guide de l'enseignant", titre),
        Spacer(1, 2 * mm),
        Paragraph(
            "Une fiche par son, dans l'ordre de l'appli. Chaque activité y a ses mots dans l'ordre de l'écran, avec la même image "
            "et le même numéro. "
            + OUI
            + " : on entend le son ; "
            + NON
            + " : on ne l'entend pas. En couleur : le graphème étudié ; en gris : "
            "les lettres muettes. La couleur et le mot repère de chaque son sont ceux de l'appli.",
            intro,
        ),
        Spacer(1, 5 * mm),
    ]
    periode, numero = None, 0
    for etape in data["etapes"]:
        if etape["per"] != periode:
            periode, numero = etape["per"], 0
            histoire.append(
                Paragraph(
                    data["periodes"][str(periode)] if str(periode) in data["periodes"] else data["periodes"][periode],
                    ParagraphStyle("periode", fontName="PopB", fontSize=13, leading=18, textColor=DOUX, spaceBefore=2),
                )
            )
        numero += 1
        histoire.append(fiche(etape, numero, vignettes))
    document.build(histoire)
    print(f"{sortie.name} écrit ({sortie.stat().st_size // 1024} Ko)")


if __name__ == "__main__":
    main()
