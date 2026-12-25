"""Syllabes en couleur dans un document Word (.docx) ou LibreOffice (.odt), et aperçu d'un .odt :
- la couleur est posée syllabe par syllabe, rien d'autre ne change : même texte, mêmes mises en forme, mêmes images et
  mêmes autres fichiers dans l'archive ; un trait de la couleur de chaque syllabe si on le demande, sans toucher à ce que
  l'enseignant a souligné ;
- un mot coupé en plusieurs passages garde ses deux syllabes ; tableaux, zones de texte, en-têtes et notes sont coloriés ;
- restent comme ils étaient : texte clair (écrit à côté, par un style, par le style du tableau ou par la forme), texte sur
  fond foncé, pictogrammes, champs, modifications suivies ;
- un document déjà colorié peut l'être encore ; un document protégé ou abîmé est refusé avec un message clair ;
- aperçu d'un .odt : titres, listes, tableaux, images, couleurs ; une valeur piégée n'y passe pas.
Les fonctions sont appelées telles quelles : aucun écran ne les emploie encore."""

import asyncio, base64, io, re, zipfile
import xml.etree.ElementTree as ET
from playwright.async_api import async_playwright
from bureautique_fixtures import FORME_ODT, STYLE_ODT, TEXTE_ODT, archive, docx, odt, paragraphe, passage, style_odt
from commun import url, lancer

ROUGE, BLEU, GRIS = "FF0000", "0000FF", "CCCCCC"
REGLAGES = {"syllabes": ["#ff0000", "#0000ff"], "muette": "#cccccc"}
WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def fichiers_de(octets):
    """Les fichiers d'une archive, dans leur ordre."""
    with zipfile.ZipFile(io.BytesIO(octets)) as entree:
        assert entree.testzip() is None
        return {nom: entree.read(nom) for nom in entree.namelist()}


def ecrits_word(octets, page="word/document.xml"):
    """Ce qu'une page de Word écrit : (texte, couleur, couleur du trait) de chaque passage qui a un texte."""
    ecrits = []
    for noeud in ET.fromstring(fichiers_de(octets)[page]).iter(WORD + "r"):
        texte = "".join(element.text or "" for element in noeud.findall(WORD + "t"))
        couleur, trait = noeud.find(f"{WORD}rPr/{WORD}color"), noeud.find(f"{WORD}rPr/{WORD}u")
        if texte:
            ecrits.append(
                (
                    texte,
                    None if couleur is None else couleur.get(WORD + "val"),
                    None if trait is None else trait.get(WORD + "color") or trait.get(WORD + "val"),
                )
            )
    return ecrits


def ecrits_odt(octets, page="content.xml"):
    """Ce qu'une page de LibreOffice écrit dans des passages « Syllabe_… » : (texte, couleur, couleur du trait)."""
    racine = ET.fromstring(fichiers_de(octets)[page])
    couleurs = {
        style.get(STYLE_ODT + "name"): style.find(STYLE_ODT + "text-properties")
        for style in racine.iter(STYLE_ODT + "style")
    }
    ecrits = []
    for noeud in racine.iter(TEXTE_ODT + "span"):
        nom = noeud.get(TEXTE_ODT + "style-name")
        if nom.startswith("Syllabe_"):
            proprietes = couleurs[nom]
            ecrits.append(
                (noeud.text, proprietes.get(FORME_ODT + "color"), proprietes.get(STYLE_ODT + "text-underline-color"))
            )
    return ecrits


async def colorier(page, sorte, octets, **reglages):
    """Colorie un document dans la page ; rend ses octets et le bilan."""
    resultat = await page.evaluate(
        """async ([sorte, b64, reglages]) => {
          const octets = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
          try {
            const { octets: neufs, bilan } = await (sorte === "docx" ? colorierWord : colorierOdt)(octets, reglages);
            let binaire = "";
            for (const octet of neufs) binaire += String.fromCharCode(octet);
            return { b64: btoa(binaire), bilan };
          } catch (erreur) { return { erreur: erreur.message }; }
        }""",
        [sorte, base64.b64encode(octets).decode(), {**REGLAGES, **reglages}],
    )
    if "erreur" in resultat:
        return None, resultat["erreur"]
    return base64.b64decode(resultat["b64"]), resultat["bilan"]


async def controler_word_ordinaire(page):
    """Le texte ordinaire : couleurs, ordre des propriétés, traits, passages coupés, en-têtes, fichiers recopiés."""
    corps = (
        paragraphe(passage("le lapin", '<w:b/><w:sz w:val="40"/><w:lang w:val="fr-FR"/>'))
        + paragraphe(passage("la"), passage("p", "<w:i/>"), passage("in !"))
        + paragraphe(passage("lapin", '<w:u w:val="wave"/>'))
        + "<w:p><w:r><w:t> lapin</w:t><w:tab/><w:t>midi</w:t><w:drawing/></w:r></w:p>"
        + "<w:p><w:del><w:r><w:delText>lapin</w:delText></w:r></w:del><w:r><w:instrText>DATE</w:instrText></w:r><w:moveFrom><w:r><w:t>midi</w:t></w:r></w:moveFrom></w:p>"
    )
    source = docx(corps, header1=paragraphe(passage("midi")), footnotes=paragraphe(passage("lapin")))
    neuf, bilan = await colorier(page, "docx", source)
    assert ecrits_word(neuf) == [
        ("le", ROUGE, None), (" ", None, None), ("la", ROUGE, None), ("pin", BLEU, None),
        ("la", ROUGE, None), ("p", BLEU, None), ("in", BLEU, None), (" !", None, None),
        ("la", ROUGE, "wave"), ("pin", BLEU, "wave"),
        ("la", ROUGE, None), ("pin", BLEU, None), ("mi", ROUGE, None), ("di", BLEU, None),
        ("midi", None, None),
    ], ecrits_word(neuf)  # fmt: skip
    assert (bilan["lettres"], bilan["coloriees"]) == (35, 35), bilan
    assert ecrits_word(neuf, "word/header1.xml") == [("mi", ROUGE, None), ("di", BLEU, None)]
    assert ecrits_word(neuf, "word/footnotes.xml")[0] == ("la", ROUGE, None)
    arbre = ET.fromstring(fichiers_de(neuf)["word/document.xml"])
    premier = [enfant.tag.replace(WORD, "") for enfant in arbre.find(f".//{WORD}rPr")]
    assert premier == ["b", "color", "sz", "lang"], premier
    assert [enfant.tag.replace(WORD, "") for enfant in arbre.findall(f".//{WORD}p")[3].iter()].count("tab") == 1
    anciens, neufs = fichiers_de(source), fichiers_de(neuf)
    assert list(anciens) == list(neufs)
    assert all(anciens[nom] == neufs[nom] for nom in ("word/styles.xml", "word/media/image1.png"))
    # les traits : un par syllabe, à leur place, jamais à la place d'un soulignement de l'enseignant
    neuf, _ = await colorier(page, "docx", source, traits=True)
    ecrits = ecrits_word(neuf)
    assert ecrits[2:4] == [("la", ROUGE, ROUGE), ("pin", BLEU, BLEU)] and ecrits[8] == ("la", ROUGE, "wave"), ecrits
    premier = [enfant.tag.replace(WORD, "") for enfant in ET.fromstring(fichiers_de(neuf)["word/document.xml"]).find(f".//{WORD}rPr")]  # fmt: skip
    assert premier == ["b", "color", "sz", "u", "lang"], premier
    # un document déjà colorié l'est encore, avec d'autres couleurs
    neuf, _ = await colorier(page, "docx", neuf, syllabes=["#00aa00"])
    assert ecrits_word(neuf)[2:4] == [("la", "00AA00", ROUGE), ("pin", "00AA00", BLEU)], ecrits_word(neuf)


async def controler_word_epargne(page):
    """Ce que Word montre en clair, sur un fond foncé ou en dessins reste comme il était."""
    titre = '<w:style w:type="paragraph" w:styleId="Base"><w:rPr><w:color w:val="FFFFFF"/></w:rPr></w:style>'
    titre += '<w:style w:type="paragraph" w:styleId="Titre"><w:basedOn w:val="Base"/></w:style>'
    tableau = '<w:style w:type="table" w:styleId="Grille"><w:tblStylePr w:type="firstRow"><w:rPr><w:color w:val="FFFFFF"/></w:rPr>'
    tableau += '<w:tcPr><w:shd w:val="clear" w:fill="1F3864"/></w:tcPr></w:tblStylePr></w:style>'
    cellule = lambda contenu, proprietes="": f"<w:tc><w:tcPr>{proprietes}</w:tcPr>{contenu}</w:tc>"
    lapin = paragraphe(passage("lapin"))
    zone = f"<w:txbxContent>{lapin}</w:txbxContent>"
    forme = (
        '<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wps:wsp><wps:spPr/>'
        '<wps:style><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:fontRef idx="minor"><a:schemeClr val="{encre}"/></a:fontRef></wps:style>'
        f'<wps:txbx>{zone}</wps:txbx></wps:wsp></w:drawing></mc:Choice><mc:Fallback><w:pict><v:rect fillcolor="#4472c4"><v:textbox>{zone}</v:textbox>'
        "</v:rect></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>"
    )
    epargnes = [
        paragraphe(passage("lapin", '<w:color w:val="FFFFFF"/>')),
        paragraphe(passage("lapin"), proprietes='<w:pStyle w:val="Titre"/>'),
        paragraphe(passage("lapin"), proprietes='<w:shd w:val="clear" w:fill="B5531A"/>'),
        paragraphe(passage("lapin", '<w:highlight w:val="black"/>')),
        paragraphe(passage("lapin", '<w:rFonts w:ascii="Wingdings"/>')),
        f"<w:tbl><w:tr>{cellule(lapin, '<w:shd w:val="clear" w:fill="222222"/>')}</w:tr></w:tbl>",
        f'<w:tbl><w:tblPr><w:tblStyle w:val="Grille"/><w:tblLook w:val="04A0"/></w:tblPr><w:tr>{cellule(lapin)}</w:tr></w:tbl>',
        forme.replace("{encre}", "lt1"),
        f'<w:p><w:r><w:pict><v:shape fillcolor="#234 [1]"><v:textbox>{zone}</v:textbox></v:shape></w:pict></w:r></w:p>',
    ]
    for corps in epargnes:
        neuf, bilan = await colorier(page, "docx", docx(corps, titre + tableau))
        assert bilan["coloriees"] == 0 and {ecrit[0] for ecrit in ecrits_word(neuf)} == {"lapin"}, (corps, bilan)
    # la seconde ligne du même tableau, un fond clair, et une forme qui écrit en noir (avec sa copie, comptée une fois)
    colories = [
        epargnes[6].replace("<w:tr>", f"<w:tr>{cellule(paragraphe())}</w:tr><w:tr>"),
        paragraphe(passage("lapin"), proprietes='<w:shd w:val="clear" w:fill="FFF2CC"/>'),
        paragraphe(passage("lapin", '<w:color w:val="auto"/>'), proprietes='<w:pStyle w:val="Titre"/>'),
        forme.replace("{encre}", "dk1"),
    ]
    for corps in colories:
        neuf, bilan = await colorier(page, "docx", docx(corps, titre + tableau))
        assert (bilan["lettres"], bilan["coloriees"]) == (5, 5), (corps, bilan)
        assert all(ecrit[1] in (ROUGE, BLEU) for ecrit in ecrits_word(neuf)), ecrits_word(neuf)


async def controler_libreoffice(page):
    """Le .odt : mêmes règles, styles hérités, noms de styles libres, sorte du document en tête de l'archive."""
    clair = '<style:text-properties fo:color="#ffffff"/>'
    propres = (
        style_odt("P1", "paragraph", '<style:text-properties fo:font-weight="bold"/>', "Blanc")
        + style_odt("T1", "text", '<style:text-properties fo:font-style="italic"/>')
        + style_odt("T2", "text", '<style:text-properties style:use-window-font-color="true"/>')
        + style_odt("T3", "text", '<style:text-properties style:font-name="Wingdings"/>')
        + style_odt("T4", "text", '<style:text-properties style:text-underline-style="solid"/>')
        + style_odt("C1", "table-cell", '<style:table-cell-properties fo:background-color="#203864"/>')
        + style_odt("G1", "graphic", '<style:graphic-properties draw:fill="solid" draw:fill-color="#112233"/>')
        + style_odt("Syllabe_1", "text", clair)
    )
    communs = style_odt("Blanc", "paragraph", clair) + style_odt("P1", "text", clair)
    ligne = lambda contenu, style="": f'<text:p text:style-name="{style}">{contenu}</text:p>'
    # le texte ordinaire, puis ce qui reste comme il était, puis un soulignement de l'enseignant
    corps = (
        ligne('le la<text:span text:style-name="T1">pin</text:span><text:s text:c="2"/>midi')
        + ligne('lapin <text:span text:style-name="T2">midi</text:span>', "P1")
        + ligne('<text:span text:style-name="T3">lapin</text:span><text:date>lapin</text:date>')
        + f'<table:table><table:table-row><table:table-cell table:style-name="C1">{ligne("lapin")}</table:table-cell></table:table-row></table:table>'
        + ligne(f'<draw:frame draw:style-name="G1"><draw:text-box>{ligne("lapin")}</draw:text-box></draw:frame>')
        + f"<text:tracked-changes><text:changed-region>{ligne('lapin')}</text:changed-region></text:tracked-changes>"
        + ligne('<text:span text:style-name="T4">midi</text:span>')
    )
    entete = (
        f'<style:master-page style:name="Standard"><style:header>{ligne("lapin")}</style:header></style:master-page>'
    )
    source = odt(corps, propres, communs, entete)
    neuf, bilan = await colorier(page, "odt", source)
    attendus = [("le", "#ff0000"), ("la", "#ff0000"), ("pin", "#0000ff")] + [("mi", "#ff0000"), ("di", "#0000ff")] * 3
    assert [ecrit[:2] for ecrit in ecrits_odt(neuf)] == attendus, ecrits_odt(neuf)
    assert [ecrit[:2] for ecrit in ecrits_odt(neuf, "styles.xml")] == attendus[1:3]
    assert bilan["coloriees"] == 24 and "lapin" in bilan["texte"], bilan
    anciens, neufs = fichiers_de(source), fichiers_de(neuf)
    assert list(neufs)[0] == "mimetype" and set(anciens) == set(neufs)
    assert neuf[30:38] == b"mimetype" and anciens["Pictures/point.png"] == neufs["Pictures/point.png"]
    texte = lambda octets: "".join(ET.fromstring(octets).itertext())
    assert texte(anciens["content.xml"]) == texte(neufs["content.xml"])
    assert neufs["content.xml"].count(b'style:name="Syllabe_1"') == 1, "le nom déjà pris est sauté"
    neuf, _ = await colorier(page, "odt", source, traits=True)
    ecrits = ecrits_odt(neuf)
    assert ecrits[1] == ("la", "#ff0000", "#ff0000") and ecrits[-1] == ("di", "#0000ff", None), ecrits


async def controler_les_refus(page):
    """Un document protégé, abîmé ou d'une autre sorte est refusé avec un message clair."""
    protege = odt("", manifeste='<manifest><encryption-data checksum="x"/></manifest>')
    for sorte, octets, message in [
        ("odt", protege, "mot de passe"),
        ("odt", archive({"content.xml": "<a>"}), "illisible"),
        ("docx", archive({"word/document.xml": "<a/>"}), "illisible"),
        ("docx", b"\xd0\xcf\x11\xe0" * 40, "mot de passe"),
        ("docx", b"rien du tout " * 40, "n'est pas un document"),
    ]:
        neuf, erreur = await colorier(page, sorte, octets)
        assert neuf is None and message in erreur, (sorte, erreur)


async def controler_apercu_odt(page):
    """L'aperçu d'un .odt : ses blocs, ses couleurs, ses images ; rien de piégé n'y passe."""
    propres = (
        style_odt("P1", "paragraph", '<style:paragraph-properties fo:text-align="center" fo:break-before="page"/>')
        + style_odt(
            "T1", "text", '<style:text-properties fo:color="#ff0000" fo:font-weight="bold" fo:font-size="24pt"/>'
        )
        + style_odt("T2", "text", '<style:text-properties fo:color="red;background:url(//x)" fo:font-size="1e9pt"/>')
        + '<text:list-style style:name="L1"><text:list-level-style-number/></text:list-style>'
    )
    corps = (
        '<text:h text:outline-level="2">Le lapin</text:h>'
        '<text:p text:style-name="P1">Il <text:span text:style-name="T1">saute</text:span>&lt;b&gt;</text:p>'
        '<text:p><text:span text:style-name="T2">piège</text:span></text:p>'
        '<text:list text:style-name="L1"><text:list-item><text:p>un</text:p></text:list-item></text:list>'
        '<table:table><table:table-row><table:table-cell table:number-columns-spanned="2"><text:p>case</text:p></table:table-cell>'
        "<table:covered-table-cell/></table:table-row></table:table>"
        '<text:p><draw:frame svg:width="3cm"><draw:image xlink:href="Pictures/point.png"/></draw:frame></text:p>'
    )
    # le HTML posé dans une boîte, puis relu
    apercu = await page.evaluate(
        """async b64 => {
          const boite = document.createElement("div");
          boite.innerHTML = await odtHtml(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
          const texte = selecteur => boite.querySelector(selecteur)?.textContent.trim();
          const image = boite.querySelector("img");
          return { titre: texte("h2"), gras: boite.querySelector("b").parentElement.getAttribute("style"),
            balise: texte("p"), centre: boite.querySelector("p").style.textAlign, numero: texte("ol > li"),
            piege: boite.querySelectorAll("p")[1].innerHTML, colonnes: boite.querySelector("td").colSpan,
            cases: boite.querySelectorAll("td").length, saut: boite.querySelector("p > i").dataset.typeSaut,
            largeur: image.style.width, image: image.getAttribute("src").slice(0, 22) };
        }""",
        base64.b64encode(odt(corps, propres)).decode(),
    )
    assert apercu == {
        "titre": "Le lapin",
        "gras": "font-size:2.00em;color:#ff0000",
        "balise": "Il saute<b>",
        "centre": "center",
        "numero": "un",
        "piege": "piège",
        "colonnes": 2,
        "cases": 1,
        "saut": "avant",
        "largeur": "3cm",
        "image": "data:image/png;base64,",
    }, apercu


async def main():
    """Ouvre la page une fois et déroule les contrôles."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page()
        erreurs = []
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(url())
        for controle in [
            controler_word_ordinaire,
            controler_word_epargne,
            controler_libreoffice,
            controler_les_refus,
            controler_apercu_odt,
        ]:
            await controle(page)
            print("ok", re.sub(r"\s+", " ", controle.__doc__), flush=True)
        assert not erreurs, erreurs
        print("erreurs: aucune")
        await navigateur.close()


asyncio.run(main())
