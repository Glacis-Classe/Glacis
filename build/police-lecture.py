"""Fabrique la police de lecture de Ma classe, « Glacis Lecture », à partir d'Andika 6.101 (SIL International) :

    python build/police-lecture.py <Andika-6.101.zip>

Archive officielle de SIL (non gardée dans le dépôt) :
https://github.com/silnrsi/font-andika/releases/download/v6.101/Andika-6.101.zip

Pourquoi : Andika est sous SIL Open Font License 1.1 avec les noms réservés « Andika » et « SIL ». Une version modifiée,
par exemple réduite aux seuls caractères latins comme ici (on garde 40 Ko au lieu de 500 Ko dans la page), ne peut pas
porter ces noms. Avant le 18 novembre 2026, la page intégrait le sous-ensemble « latin » de Google Fonts (redistribué par
Fontsource) sous le nom « Andika » : l'autorisation d'employer ce nom réservé est donnée à Google pour les polices
servies par Google Fonts, pas aux copies redistribuées ailleurs.

Ce que fait le script (paquet fontTools, et brotli pour le WOFF2) :
1. vérifie les empreintes des deux fichiers d'origine (Andika-Regular.ttf, Andika-Bold.ttf de la version 6.101) ;
2. garde exactement les caractères et les fonctions typographiques du sous-ensemble utilisé jusque-là (mêmes tracés,
   mêmes chasses, mêmes métriques : rendu inchangé) ;
3. renomme la famille « Glacis Lecture » (aucun nom réservé), garde la mention de droits de SIL et la licence ;
4. écrit vendor/polices/glacis-lecture-400.woff2 et glacis-lecture-700.woff2.
Le résultat est le même à chaque lancement (mêmes octets) : la construction de la page n'a pas besoin de ce script.
"""

import hashlib, io, sys, zipfile
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "vendor" / "polices"
FAMILLE = "Glacis Lecture"
NOM_POSTSCRIPT = "GlacisLecture"
ORIGINES = {  # fichier de l'archive 6.101 -> (graisse, style, empreinte SHA-256)
    "Andika-6.101/Andika-Regular.ttf": (
        400,
        "Regular",
        "202b96b1f174a4a43baefe885b40dacacb81786755efd08ed4b7704e79c45515",
    ),
    "Andika-6.101/Andika-Bold.ttf": (700, "Bold", "4361126189a2d0e0da66999352db58aaf1b4ca940faf8a8239d725f8303d890d"),
}
# caractères du sous-ensemble « latin » utilisé jusqu'au 18 novembre 2026 (232 caractères)
CARACTERES = (
    "U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-0301,U+0303-0304,"
    "U+0308-0309,U+0323,U+0329,U+2002,U+2009,U+200B,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,"
    "U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2191,U+2193,U+2212,U+FEFF,U+FFFD"
)
FONCTIONS = [
    "ccmp",
    "liga",
    "mark",
    "mkmk",
]  # celles du sous-ensemble précédent (les variantes cvXX/ssXX ne servent pas)
LICENCE = "This Font Software is licensed under the SIL Open Font License, Version 1.1."
URL_LICENCE = "https://openfontlicense.org"


def renommer(police, style):
    """Nouveau nom partout où il se voit ; mention de droits de SIL gardée ; pas de marque ni de nom réservé."""
    nom = police["name"]
    copyright_sil = nom.getDebugName(0)
    version = nom.getDebugName(5)
    nom.names = []
    lignes = {
        0: copyright_sil,
        1: FAMILLE,
        2: style,
        3: f"{FAMILLE} {style}: {version}",
        4: f"{FAMILLE} {style}" if style != "Regular" else FAMILLE,
        5: f"{version}; sous-ensemble latin renommé (Ma classe, 2026)",
        6: f"{NOM_POSTSCRIPT}-{style}",
        10: "Version modifiée d'Andika (SIL International) : sous-ensemble latin, renommée selon la SIL Open Font License 1.1.",
        13: LICENCE,
        14: URL_LICENCE,
    }
    for i, texte in lignes.items():
        nom.setName(texte, i, 3, 1, 0x409)
    police["OS/2"].achVendID = "NONE"  # le code fabricant « SIL » désigne la version d'origine


def fabriquer(octets, graisse, style):
    """Réduit la police d'origine aux caractères gardés, la renomme et écrit le fichier WOFF2 ; rend (fichier, nombre de glyphes)."""
    police = TTFont(
        io.BytesIO(octets), recalcTimestamp=False
    )  # date d'origine gardée : mêmes octets à chaque lancement
    opts = subset.Options()
    opts.layout_features = FONCTIONS
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    opts.glyph_names = True  # noms des glyphes gardés, comme dans le sous-ensemble précédent
    opts.drop_tables += ["Silt"]  # table propre aux outils de SIL (TypeTuner)
    opts.flavor = "woff2"
    sousEnsemble = subset.Subsetter(opts)
    sousEnsemble.populate(unicodes=subset.parse_unicodes(CARACTERES))
    sousEnsemble.subset(police)
    renommer(police, style)
    police.flavor = "woff2"
    sortie = SORTIE / f"glacis-lecture-{graisse}.woff2"
    tampon = io.BytesIO()
    police.save(tampon, reorderTables=False)
    sortie.write_bytes(tampon.getvalue())
    return sortie, len(police.getGlyphOrder())


def main():
    """Vérifie les deux polices de l'archive Andika 6.101 donnée en argument, puis fabrique « Glacis Lecture » en 400 et 700."""
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    with zipfile.ZipFile(sys.argv[1]) as archive:
        for chemin, (graisse, style, attendu) in ORIGINES.items():
            octets = archive.read(chemin)
            emp = hashlib.sha256(octets).hexdigest()
            if emp != attendu:
                sys.exit(f"{chemin} : empreinte inattendue ({emp}) — ce n'est pas l'Andika 6.101 de SIL")
            sortie, n = fabriquer(octets, graisse, style)
            print(
                f"{sortie.relative_to(RACINE)} : {sortie.stat().st_size // 1024} Ko, {n} glyphes (origine {chemin.split('/')[-1]}, sha256 {emp[:16]}…)"
            )


if __name__ == "__main__":
    main()
