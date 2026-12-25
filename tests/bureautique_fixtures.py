"""Petits documents Word (.docx) et LibreOffice (.odt) de test, fabriqués en mémoire, sans données de classe."""

import base64, io, zipfile

TEXTE_ODT = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"
STYLE_ODT = "{urn:oasis:names:tc:opendocument:xmlns:style:1.0}"
FORME_ODT = "{urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0}"
# un point rouge (PNG) : l'image des documents d'essai
IMAGE = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="
)
ESPACES_WORD = (
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
    'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '
    'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" '
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:v="urn:schemas-microsoft-com:vml"'
)
ESPACES_ODT = " ".join(
    f'xmlns:{prefixe}="{adresse}"'
    for prefixe, adresse in {
        "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
        "text": TEXTE_ODT[1:-1],
        "style": STYLE_ODT[1:-1],
        "fo": FORME_ODT[1:-1],
        "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
        "draw": "urn:oasis:names:tc:opendocument:xmlns:drawing:1.0",
        "svg": "urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0",
        "xlink": "http://www.w3.org/1999/xlink",
    }.items()
)


def archive(fichiers):
    """Une archive zip faite de ces fichiers (nom → texte ou octets)."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w") as sortie:
        for nom, contenu in fichiers.items():
            sortie.writestr(nom, contenu, zipfile.ZIP_STORED if nom == "mimetype" else zipfile.ZIP_DEFLATED)
    return tampon.getvalue()


def passage(texte, proprietes=""):
    """Un passage de Word (w:r)."""
    mise_en_forme = f"<w:rPr>{proprietes}</w:rPr>" if proprietes else ""
    return f'<w:r>{mise_en_forme}<w:t xml:space="preserve">{texte}</w:t></w:r>'


def paragraphe(*passages, proprietes=""):
    """Un paragraphe de Word, fait de passages déjà écrits."""
    return f"<w:p>{f'<w:pPr>{proprietes}</w:pPr>' if proprietes else ''}{''.join(passages)}</w:p>"


def docx(corps, styles="", **autres):
    """Un document Word : son corps, ses styles, d'autres pages (header1="…")."""
    pages = {f"word/{nom}.xml": f"<w:hdr {ESPACES_WORD}>{contenu}</w:hdr>" for nom, contenu in autres.items()}
    return archive(
        {
            "word/document.xml": f"<w:document {ESPACES_WORD}><w:body>{corps}</w:body></w:document>",
            "word/styles.xml": f"<w:styles {ESPACES_WORD}>{styles}</w:styles>",
            "word/media/image1.png": IMAGE,
            **pages,
        }
    )


def odt(corps, propres="", communs="", maitre="", manifeste="<manifest/>"):
    """Un document LibreOffice : son texte, ses styles propres, ses styles communs, ses en-têtes."""
    return archive(
        {
            "mimetype": "application/vnd.oasis.opendocument.text",
            "content.xml": f"<office:document-content {ESPACES_ODT}><office:automatic-styles>{propres}</office:automatic-styles>"
            f"<office:body><office:text>{corps}</office:text></office:body></office:document-content>",
            "styles.xml": f"<office:document-styles {ESPACES_ODT}><office:styles>{communs}</office:styles>"
            f"<office:master-styles>{maitre}</office:master-styles></office:document-styles>",
            "Pictures/point.png": IMAGE,
            "META-INF/manifest.xml": manifeste,
        }
    )


def style_odt(nom, famille, proprietes, parent=""):
    """Un style de LibreOffice."""
    depart = f' style:parent-style-name="{parent}"' if parent else ""
    return f'<style:style style:name="{nom}" style:family="{famille}"{depart}>{proprietes}</style:style>'
