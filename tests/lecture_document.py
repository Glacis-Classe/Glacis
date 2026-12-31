"""Tableau Lecture, vue « Document » : le document lui-même, syllabes en couleur.
- PDF : les pages dessinées et coloriées, page par page ; double-clic sur un mot pour corriger son découpage ; rectangle
  tracé à la souris pour laisser une partie telle quelle, un clic le retire ;
- Word et LibreOffice : feuilles au format de la page, ponts dessinés sous les syllabes, paragraphe laissé tel quel d'un
  clic ; un texte sur fond foncé garde sa couleur ;
- couleurs choisies, employées aussi par la vue « Texte » ; liste des mots, ceux à deux lectures d'abord ;
- enregistrement : avertissement sur les ponts, vrai fichier colorié, jamais de fichier remplacé ;
- texte choisi : un mot, un glissé, un rectangle, au doigt aussi ; retirer, ↶ ↷, corbeille ; la copie relue ;
- noir et blanc : fond gris à l'écran et dans la copie d'un Word, lettres creuses pour un PDF ;
- document sans texte, abîmé ou d'une autre sorte : un message clair ; le même document en texte marche toujours."""

import asyncio, base64, io, zipfile
from playwright.async_api import async_playwright
from bureautique_fixtures import docx, odt, paragraphe, passage
from commun import jusqua, url, lancer
from pdf_fixtures import pdf_de_texte, pdf_pages

SECTIONS = "document.querySelectorAll('.lectureDocument .lectureSection').length"
PONTS = "document.querySelectorAll('.pontsDuDocument path').length"
ENCRE_ROUGE = "rgb(208, 49, 45)"
PAYSAGE = '<w:sectPr><w:pgSz w:w="16838" w:h="11906"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850"/></w:sectPr>'
TITRE_CLAIR = (
    '<w:tbl><w:tr><w:tc><w:tcPr><w:shd w:val="clear" w:fill="1F3864"/></w:tcPr>'
    + paragraphe(passage("titre blanc", '<w:color w:val="FFFFFF"/>'))
    + "</w:tc></w:tr></w:tbl>"
)


async def ouvrir(page, nom, octets):
    """Ouvre un document de l'ordinateur dans le tableau Lecture."""
    await page.evaluate(
        """([nom, b64]) => {
          const octets = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
          document.querySelector('.lectureFeuille')?.remove();
          Lecture.ouvrirFichierLibre(new File([octets], nom));
          Lecture.ouvrirSource({ type: "fichier", nom });
        }""",
        [nom, base64.b64encode(octets).decode()],
    )
    await jusqua(page, "!!document.querySelector('.lectureNavigation') || !!document.querySelector('.lectureVide')")


async def rouges(page, partie):
    """Combien de pixels rouges dans une partie (x, y, x2, y2, de 0 à 1) de la première page dessinée d'un PDF."""
    return await page.evaluate(
        """([x, y, x2, y2]) => {
          const toile = document.querySelector('.pageDuPdf canvas');
          if (!toile?.width) return -1;
          const { width, height } = toile;
          const { data } = toile.getContext('2d').getImageData(x * width, y * height, (x2 - x) * width, (y2 - y) * height);
          let combien = 0;
          for (let i = 0; i < data.length; i += 4) combien += data[i] > 180 && data[i + 1] < 90 && data[i + 2] < 90;
          return combien;
        }""",
        partie,
    )


async def attendre_les_rouges(page, partie, convient):
    """Attend que la page soit redessinée comme attendu."""
    for _ in range(100):
        combien = await rouges(page, partie)
        if combien >= 0 and convient(combien):
            return
        await page.wait_for_timeout(100)
    raise AssertionError(f"pixels rouges : {combien} dans {partie}")


async def controler_un_pdf(page):
    """Un PDF de deux pages : couleurs, navigation, mot corrigé, zone laissée telle quelle."""
    await ouvrir(
        page, "Lecture.pdf", pdf_de_texte([[(60, 740, "le lapin"), (60, 400, "le matin")], [(60, 740, "fin")]])
    )
    haut, bas = [0, 0, 1, 0.3], [0, 0.4, 1, 0.7]
    await attendre_les_rouges(page, haut, lambda combien: combien > 50)
    await attendre_les_rouges(page, bas, lambda combien: combien > 50)
    assert await page.evaluate(SECTIONS) == 2
    await page.click("#lecturePageSuivante")
    await jusqua(page, "document.querySelectorAll('.pageDuPdf canvas')[1].width > 0")
    await page.click("#lecturePagePrecedente")
    # double-clic sur « lapin » : sa correction s'ouvre
    cadre = await page.locator(".pageDuPdf").first.bounding_box()
    echelle = cadre["width"] / 595
    await page.mouse.dblclick(cadre["x"] + 110 * echelle, cadre["y"] + (842 - 746) * echelle)
    await page.wait_for_selector("#lecturePageActuelle")
    assert await page.input_value("#lecturePageActuelle") == "la-pin"
    await page.click("[data-annuler]")
    # un rectangle autour de la première ligne : elle redevient noire, la seconde reste coloriée
    await page.click("#acLZone")
    await page.wait_for_selector(".choixDesZones .pageDuPdf")
    cadre = await page.locator(".pageDuPdf").first.bounding_box()
    await page.mouse.move(cadre["x"] + 30 * echelle, cadre["y"] + 60 * echelle)
    await page.mouse.down()
    await page.mouse.move(cadre["x"] + 300 * echelle, cadre["y"] + 140 * echelle, steps=4)
    await page.mouse.up()
    await page.wait_for_selector(".zoneEpargnee")
    await attendre_les_rouges(page, haut, lambda combien: combien == 0)
    await attendre_les_rouges(page, bas, lambda combien: combien > 50)
    await page.click(".zoneEpargnee")
    await attendre_les_rouges(page, haut, lambda combien: combien > 50)
    await page.keyboard.press("Escape")
    await jusqua(page, "!document.querySelector('.choixDesZones')")


async def controler_la_fermeture(page):
    """Un PDF peut s'ouvrir pendant qu'un autre se ferme : deux gestes rapprochés le demandent."""
    combien = await page.evaluate(
        """async b64 => {
          const octets = () => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer, pages = [];
          for (let i = 0; i < 5; i++) {
            const ancien = await Pdf.ouvrir(octets());
            const suivants = [Pdf.ouvrir(octets()), Pdf.fermer(ancien), Pdf.ouvrir(octets())];
            const [avant, , apres] = await Promise.all(suivants);
            pages.push(avant.numPages, apres.numPages, (await apres.getPage(1)).pageNumber);
            Pdf.fermer(avant);
            Pdf.fermer(apres);
          }
          return pages.every(nombre => nombre === 1);
        }""",
        base64.b64encode(pdf_de_texte([[(60, 740, "fin")]])).decode(),
    )
    assert combien


async def controler_word(page):
    """Un document Word en paysage : feuille, ponts, texte clair, paragraphe laissé tel quel, agrandissement."""
    corps = (
        paragraphe(passage("le lapin"))
        + TITRE_CLAIR
        + paragraphe(passage("les fils"))
        + paragraphe(passage("une omelette de Zorglub"))
        + PAYSAGE
    )
    await ouvrir(page, "Fiche.docx", docx(corps))
    await jusqua(page, f"{SECTIONS} === 1 && {PONTS} === 14")
    largeur, hauteur = await page.evaluate(
        "(({width, height}) => [width, height])(document.querySelector('.feuilleDuDocument').getBoundingClientRect())"
    )
    assert abs(largeur / hauteur - 297 / 210) < 0.02, (largeur, hauteur)
    couleurs = "[...document.querySelectorAll('.feuilleDuDocument p')].map(p => getComputedStyle(p.querySelector('span') ?? p).color)"
    assert (await page.evaluate(couleurs))[:2] == [ENCRE_ROUGE, "rgb(255, 255, 255)"], await page.evaluate(couleurs)
    note = await page.inner_text(".lectureDocumentNote")
    assert "peut différer de celle de Word" in note, note
    await page.click("#acLZone")
    await page.wait_for_selector(".choixDesZones [data-paragraphe='0']")
    await page.click("[data-paragraphe='0']")
    await page.wait_for_selector(".paragrapheEpargne")
    await jusqua(page, f"{PONTS} === 11")
    await page.click("[data-paragraphe='0']")
    await jusqua(page, f"{PONTS} === 14")
    await page.click("#acLZone")
    await jusqua(page, "!document.querySelector('.choixDesZones') && !!document.querySelector('.lectureNavigation')")
    await page.keyboard.press("+")
    await jusqua(page, f"document.querySelector('.feuilleDuDocument').getBoundingClientRect().width > {largeur * 1.05}")
    await page.keyboard.press("-")
    # double-clic sur un mot de l'aperçu
    await page.locator("[data-paragraphe='2'] span").nth(1).dblclick()
    await page.wait_for_selector("#lecturePageActuelle")
    assert "fils" in await page.inner_text(".fenetreDialogue h3")
    await page.click("[data-annuler]")


async def controler_les_couleurs_et_les_mots(page):
    """Les couleurs choisies servent au document et au texte ; la liste des mots ouvre leur correction."""
    await page.click("#lectureTeintes")
    await page.fill("[data-teinte=premiere]", "#ffee00")
    assert "très claire" in await page.inner_text("#lectureTeintesGenes")
    await page.fill("[data-teinte=premiere]", "#7a1fa2")
    assert await page.inner_text("#lectureTeintesGenes") == ""
    await page.click("[data-ok]")
    await jusqua(
        page,
        "getComputedStyle(document.querySelector('.feuilleDuDocument p span') ?? document.body).color === 'rgb(122, 31, 162)'",
    )
    assert "deux couleurs" in await page.inner_text("#lectureCouleurs")
    await page.click("#acLMots")
    # la fenêtre s'ouvre après la lecture de la liste des mots connus
    await page.wait_for_selector("[data-mot]")
    mots = await page.evaluate("[...document.querySelectorAll('[data-mot]')].map(bouton => bouton.dataset.mot)")
    assert mots == ["fils", "zorglub", "blanc", "de", "lapin", "le", "les", "omelette", "titre", "une"], mots
    assert "deux façons" in await page.inner_text("[data-mot=fils]")
    assert "mot inconnu" in await page.inner_text("[data-mot=zorglub]")
    await page.fill("#lectureMotsRecherche", "lap")
    await page.click("[data-mot=lapin]")
    await page.fill("#lecturePageActuelle", "lap-in")
    await page.click("[data-ok]")
    await page.wait_for_selector("[data-mot=lapin]")
    assert "lap-in" in await page.inner_text("[data-mot=lapin]")
    await page.click("[data-annuler]")
    await page.click("[data-lecture-affichage=texte]")
    await jusqua(page, "document.querySelectorAll('.lectureMot').length > 3")
    syllabe = await page.evaluate("getComputedStyle(document.querySelector('.syllabeLecture.c0')).color")
    assert syllabe == "rgb(122, 31, 162)", syllabe
    await page.click("[data-lecture-affichage=document]")
    await jusqua(page, f"{PONTS} === 14")


async def controler_les_blocs(page):
    """Les blocs Lecture Piano : la fin d'« omelette » d'un seul tenant, le e final jamais gris, absents à l'oral."""
    omelette = "[...document.querySelectorAll('.lectureMot')].find(mot => mot.dataset.mot === 'omelette').innerText"
    await page.click("[data-lecture-affichage=texte]")
    syllabes = omelette.replace(".innerText", ".querySelectorAll('.syllabeLecture').length")
    await jusqua(page, f"document.querySelectorAll('.lectureMot').length > 3 && {syllabes} === 4")
    await page.locator("label:has(#lectureBlocs)").click()
    await jusqua(page, f"{syllabes} === 3 && !document.querySelector('#lectureEFinal').checked")
    await page.click("[data-lecture-affichage=document]")
    await jusqua(page, f"{PONTS} === 13")
    await page.click("#acLMots")
    assert "o-me-lette" in await page.inner_text("[data-mot=omelette]")
    await page.click("[data-annuler]")
    await page.click("[data-lecture-mode=orales]")
    assert await page.locator("#lectureBlocs").count() == 0
    await page.click("[data-lecture-mode=ecrites]")
    await page.locator("label:has(#lectureBlocs)").click()
    await jusqua(page, f"{PONTS} === 14")


def xml_du_document(octets, nom):
    """Une page d'un document enregistré."""
    with zipfile.ZipFile(io.BytesIO(octets)) as entree:
        return entree.read(nom).decode()


async def controler_l_enregistrement(page):
    """Télécharger, puis ranger deux fois dans le dossier de la classe : deux fichiers, l'original intact."""
    await page.select_option("#lecturePose", "couleurs")
    await jusqua(page, f"{PONTS} === 0")
    await page.select_option("#lecturePose", "deux")
    await jusqua(page, f"{PONTS} === 14")
    assert "Word ne sait pas les garder" in await page.inner_text("#toasts")
    # changer encore de pose sur le même document ne le redit pas : le message cacherait le texte à choisir
    await page.evaluate("document.querySelector('#toasts').replaceChildren()")
    await page.select_option("#lecturePose", "ponts")
    await page.select_option("#lecturePose", "deux")
    assert not await page.inner_text("#toasts")
    await jusqua(page, f"{PONTS} === 14")
    await page.click("#acLEnr")
    assert "trait droit de sa couleur" in await page.inner_text(".lectureAvertissements")
    async with page.expect_download() as attente:
        await page.click("#lectureTelecharger")
    fichier = await attente.value
    assert fichier.suggested_filename == "Fiche - syllabes.docx", fichier.suggested_filename
    with open(await fichier.path(), "rb") as entree:
        xml = xml_du_document(entree.read(), "word/document.xml")
    assert '<w:color w:val="7A1FA2"' in xml and "<w:u " in xml, xml
    await page.evaluate("() => { Store.dir = new DossierMemoire('classe'); }")
    for nom in ("Fiche - syllabes.docx", "Fiche - syllabes (2).docx"):
        await page.click("#acLEnr")
        await page.click("#lectureRanger")
        await page.wait_for_selector(f".fenetreDialogue:has-text('documents/{nom}')")
        await page.click("[data-ok]")
    await page.evaluate("Store.dir = null")


HAUT, BAS = [0, 0, 1, 0.3], [0, 0.32, 1, 0.7]
ENCRE_LISIBLE = "document.querySelector('.choixDuTexte .pageDuPdf canvas')?.width > 0"


async def place_dans_le_pdf(page, x, y):
    """Le point de l'écran où se trouve un point du PDF (repère du PDF : le bas de la page est à 0)."""
    cadre = await page.locator(".pageDuPdf").first.bounding_box()
    echelle = cadre["width"] / 595
    return cadre["x"] + x * echelle, cadre["y"] + (842 - y) * echelle


async def glisser(page, depart, arrivee):
    """Glisse d'un point du PDF à un autre."""
    await page.mouse.move(*await place_dans_le_pdf(page, *depart))
    await page.mouse.down()
    await page.mouse.move(*await place_dans_le_pdf(page, *arrivee), steps=5)
    await page.mouse.up()


async def telecharger_la_copie(page):
    """Enregistre le document à l'écran : son nom, ses octets et les avertissements lus."""
    await page.click("#acLEnr")
    await page.wait_for_selector("#lectureTelecharger")
    liste = page.locator(".lectureAvertissements")
    avertissements = await liste.inner_text() if await liste.count() else ""
    async with page.expect_download() as attente:
        await page.click("#lectureTelecharger")
    fichier = await attente.value
    with open(await fichier.path(), "rb") as entree:
        return fichier.suggested_filename, entree.read(), avertissements


async def attendre_le_texte_choisi(page, haut, bas):
    """Attend que la première et la deuxième ligne du PDF soient coloriées, ou non."""
    for partie, colorie in ((HAUT, haut), (BAS, bas)):
        await attendre_les_rouges(page, partie, lambda combien, colorie=colorie: (combien > 20) == colorie)


async def controler_le_texte_choisi(page):
    """Un PDF dont l'enseignant choisit le texte : un mot, un glissé, un rectangle, retirer, annuler, la copie."""
    lignes = [(60, 740, "le lapin vole"), (60, 520, "le matin"), (60, 450, "blanc", "1 1 1")]
    await page.evaluate("Lecture.regler(reglages => { delete reglages.teintes; })")
    await ouvrir(page, "Choix.pdf", pdf_de_texte([lignes, [(60, 740, "fin")]]))
    await attendre_le_texte_choisi(page, True, True)
    await page.click("[data-lecture-etendue=choix]")
    await jusqua(page, ENCRE_LISIBLE)
    await attendre_le_texte_choisi(page, False, False)
    assert await page.locator("#acLZone").count() == 0, "« Laisser tel quel » n'a de sens qu'avec « Tout »"
    await page.click("#acLEnr")
    assert "pareille à l'original" in await page.inner_text(".lectureAvertissements")
    await page.click("[data-annuler]")
    lapin, vole, matin, blanc = (110, 746), (160, 746), (120, 526), (80, 456)
    await page.mouse.click(*await place_dans_le_pdf(page, *lapin))
    await attendre_le_texte_choisi(page, True, False)
    await page.mouse.click(*await place_dans_le_pdf(page, *lapin))
    await attendre_le_texte_choisi(page, False, False)
    await page.click("#tbAnnuler")
    await attendre_le_texte_choisi(page, True, False)
    await page.click("#tbRetablir")
    await attendre_le_texte_choisi(page, False, False)
    # d'un mot de la première ligne au dernier de la seconde ; puis un rectangle sur la seconde, qui l'enlève
    await glisser(page, vole, matin)
    await attendre_le_texte_choisi(page, True, True)
    await page.click("[data-lecture-geste=rectangle]")
    await jusqua(page, "document.querySelector('.lectureDocumentNote').textContent.includes('rectangle')")
    await glisser(page, (30, 570), (300, 490))
    await attendre_le_texte_choisi(page, True, False)
    # deux gestes coup sur coup : aucun ne se perd
    await page.click("[data-lecture-geste=mots]")
    await jusqua(page, "document.querySelector('.lectureDocumentNote').textContent.includes('Touchez')")
    places = [await place_dans_le_pdf(page, *mot) for mot in (vole, matin)]
    for place in places:
        await page.mouse.click(*place)
    await attendre_le_texte_choisi(page, False, True)
    await page.mouse.click(*await place_dans_le_pdf(page, *blanc))
    await jusqua(page, "document.querySelector('#toasts').textContent.includes('écrit en clair')")
    # la corbeille enlève tout, ↶ le remet
    await page.click("#tbVider")
    await attendre_le_texte_choisi(page, False, False)
    await page.click("#tbAnnuler")
    await attendre_le_texte_choisi(page, False, True)
    # la copie, rouverte sans rien choisir, montre les mêmes couleurs ; son texte est celui de l'original
    nom, copie, _ = await telecharger_la_copie(page)
    assert nom == "Choix - syllabes.pdf", nom
    await ouvrir(page, nom, copie)
    await jusqua(page, ENCRE_LISIBLE)
    await attendre_le_texte_choisi(page, False, True)
    await page.click("[data-lecture-affichage=texte]")
    await jusqua(page, "document.querySelectorAll('.lectureMot').length > 5")
    mots = await page.evaluate("[...document.querySelectorAll('.lectureMot')].map(mot => mot.dataset.mot)")
    assert mots == ["le", "lapin", "vole", "le", "matin", "blanc", "fin"], mots
    await page.click("[data-lecture-affichage=document]")


async def controler_au_doigt(page):
    """Au doigt : toucher un mot le choisit, glisser à côté du texte fait défiler, l'outil d'encre du TBI est reposé."""
    lignes = [(60, 740, "le lapin vole"), (60, 520, "le matin")]
    await ouvrir(page, "Doigt.pdf", pdf_de_texte([lignes]))
    await jusqua(page, ENCRE_LISIBLE)
    await attendre_le_texte_choisi(page, False, False)
    doigt = await page.context.new_cdp_session(page)

    async def toucher(points):
        """Pose un doigt, le fait passer par ces points de l'écran, puis le lève."""
        for rang, (x, y) in enumerate(points):
            genre = "touchMove" if rang else "touchStart"
            await doigt.send("Input.dispatchTouchEvent", {"type": genre, "touchPoints": [{"x": x, "y": y}]})
        await doigt.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    await toucher([await place_dans_le_pdf(page, 110, 746)])
    await attendre_le_texte_choisi(page, True, False)
    x, y = await place_dans_le_pdf(page, 400, 640)
    await toucher([(x, y), (x, y - 40), (x, y - 120)])
    assert await page.evaluate("document.querySelector('#surfaceDuTableau').scrollTop") > 60
    await page.evaluate("document.querySelector('#surfaceDuTableau').scrollTop = 0")
    await attendre_le_texte_choisi(page, True, False)
    await page.click("[data-lecture-etendue=tout]")
    await attendre_le_texte_choisi(page, True, True)
    await page.evaluate("ModeTBI.regler(true); EncreTab.choisir('ecrire')")
    await page.click("[data-lecture-etendue=choix]")
    assert await page.evaluate("EncreTab.outil") is None
    await page.evaluate("ModeTBI.regler(false)")
    await attendre_le_texte_choisi(page, True, False)
    # un autre fichier du même nom : les mots choisis n'y seraient plus les mêmes
    await ouvrir(page, "Doigt.pdf", pdf_de_texte([[(60, 740, "un autre texte")] + lignes[1:]]))
    await jusqua(page, "document.querySelector('#toasts').textContent.includes('changé')")
    await attendre_le_texte_choisi(page, False, False)


async def controler_le_noir_et_blanc(page):
    """Dans un Word : les mots touchés sont ceux de la copie ; en noir et blanc, un fond gris."""
    corps = "".join(
        paragraphe(passage(texte)) for texte in ("le lapin", "la salade, la salade", "un canapé et un lapin")
    )
    await ouvrir(page, "Noir.docx", docx(corps))
    await jusqua(page, "!!document.querySelector('.choixDuTexte .feuilleDuDocument p')")
    assert await page.evaluate(PONTS) == 0
    # le second « salade » du deuxième paragraphe
    cadre = await page.evaluate(
        """() => {
          const texte = document.querySelector("[data-paragraphe='1']").firstChild.firstChild ?? document.querySelector("[data-paragraphe='1']").firstChild;
          const zone = document.createRange();
          zone.setStart(texte, 14);
          zone.setEnd(texte, 20);
          const { x, y, width, height } = zone.getBoundingClientRect();
          return [x + width / 2, y + height / 2];
        }"""
    )
    await page.mouse.click(*cadre)
    await jusqua(page, f"{PONTS} === 3")
    await page.click("[data-lecture-impression=noir]")
    await jusqua(page, "!!document.querySelector('.feuilleDuDocument [style*=\"background:#dadada\"]')")
    assert await page.locator("#lectureTeintes").count() == 0
    assert "noir, fond gris" in await page.inner_text("#lectureCouleurs")
    nom, copie, avertissements = await telecharger_la_copie(page)
    assert nom == "Noir - syllabes, noir et blanc.docx", nom
    assert "même gris" not in avertissements, avertissements
    sur_fond = xml_du_document(copie, "word/document.xml").split('w:fill="DADADA"/>')
    assert len(sur_fond) == 2 and ">la<" in sur_fond[1][:180], sur_fond
    assert "fond gris clair" in avertissements, avertissements
    await page.select_option("#lectureCouleurs", "3")
    await jusqua(page, "document.querySelector('#lectureCouleurs').value === '3'")
    _, _, avertissements = await telecharger_la_copie(page)
    assert "plus larges" in avertissements, avertissements
    await page.select_option("#lectureCouleurs", "2")
    await page.click("[data-lecture-impression=couleur]")
    await page.click("[data-lecture-etendue=tout]")
    await jusqua(page, f"{PONTS} === 18")


ZONE_DE_TEXTE = f"<w:txbxContent>{paragraphe(passage('midi dans une zone'))}</w:txbxContent>"
WORD_PIEGEUX = (
    paragraphe(passage("le la"), passage("pin", "<w:b/>"), "<w:r><w:tab/><w:t>gris</w:t><w:br/><w:t>saute</w:t></w:r>")
    + f'<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps">{ZONE_DE_TEXTE}</mc:Choice>'
    + f"<mc:Fallback>{ZONE_DE_TEXTE}</mc:Fallback></mc:AlternateContent></w:r></w:p>"
    + TITRE_CLAIR
    + paragraphe(passage("aujourd’hui, l’arc-en-ciel"))
    + paragraphe(passage(""))
    + paragraphe(passage("fin"))
)


async def controler_un_mot_absent(page):
    """Un mot que l'aperçu lit autrement que le fichier ne se choisit pas, et Glacis le dit ; ↶ arrête « Laisser tel quel »."""
    corps = "<w:p><w:r><w:t>porte</w:t><w:noBreakHyphen/><w:t>monnaie</w:t></w:r></w:p>" + paragraphe(passage("lapin"))
    await page.evaluate("document.querySelector('#toasts').replaceChildren()")
    await ouvrir(page, "Absent.docx", docx(corps))
    await jusqua(page, "!!document.querySelector('.feuilleDuDocument p')")
    await page.click("[data-lecture-etendue=choix]")
    await jusqua(page, "!!document.querySelector('.choixDuTexte .feuilleDuDocument p')")
    await page.locator("[data-paragraphe='0']").click(position={"x": 20, "y": 8})
    await jusqua(page, "document.querySelector('#toasts').textContent.includes('ne le retrouve pas')")
    assert await page.evaluate(PONTS) == 0
    await page.click("[data-lecture-etendue=tout]")
    await page.click("#acLZone")
    await page.wait_for_selector(".choixDesZones")
    await page.click("#tbAnnuler")
    await jusqua(page, "!!document.querySelector('.choixDuTexte .feuilleDuDocument p')")
    assert await page.locator(".choixDesZones").count() == 0
    await page.select_option("#lecturePose", "muettes")
    await page.click("[data-lecture-etendue=tout]")
    await page.locator("label:has(#lectureMuettes)").click()
    await page.click("#acLEnr")
    assert "pareille à l'original" in await page.inner_text(".lectureAvertissements")
    await page.click("[data-annuler]")
    await page.locator("label:has(#lectureMuettes)").click()
    await page.select_option("#lecturePose", "deux")


async def controler_les_memes_mots(page):
    """L'aperçu et le fichier comptent les mêmes mots : tout prendre d'un rectangle donne la même copie que « Tout »."""
    libre = odt("<text:h>Le lapin</text:h><text:p>mi<text:span>di</text:span><text:s/>et<text:tab/>quart</text:p>")
    for nom, octets, partie in (
        ("Piege.docx", docx(WORD_PIEGEUX), "word/document.xml"),
        ("Piege.odt", libre, "content.xml"),
    ):
        await ouvrir(page, nom, octets)
        await jusqua(page, f"{PONTS} > 3")
        ponts = await page.evaluate(PONTS)
        tout = xml_du_document((await telecharger_la_copie(page))[1], partie)
        await page.click("[data-lecture-etendue=choix]")
        await jusqua(page, f"!!document.querySelector('.choixDuTexte') && {PONTS} === 0")
        await page.click("[data-lecture-geste=rectangle]")
        await jusqua(page, "document.querySelector('.lectureDocumentNote').textContent.includes('rectangle')")
        cadre = await page.locator(".feuilleDuDocument").bounding_box()
        await page.mouse.move(cadre["x"] + 2, cadre["y"] + 2)
        await page.mouse.down()
        await page.mouse.move(cadre["x"] + cadre["width"] - 2, 800, steps=4)
        await page.mouse.up()
        await jusqua(page, f"{PONTS} === {ponts}")
        assert xml_du_document((await telecharger_la_copie(page))[1], partie) == tout, nom
        await page.click("[data-lecture-geste=mots]")
        await page.click("[data-lecture-etendue=tout]")


async def controler_les_autres_documents(page):
    """LibreOffice, sans couleur, puis les documents refusés."""
    await ouvrir(page, "Texte.odt", odt("<text:h>Le lapin</text:h><text:p>midi</text:p>"))
    await jusqua(page, f"{SECTIONS} === 1 && {PONTS} === 5")
    await page.select_option("#lecturePose", "ponts")
    await jusqua(
        page,
        f"{PONTS} === 5 && !document.querySelector('.feuilleDuDocument [style*=\"color:#\"]')",
    )
    assert await page.is_disabled("#lectureCouleurs")
    await page.select_option("#lecturePose", "deux")
    protege = pdf_pages(1).replace(b"/Root 1 0 R", b"/Root 1 0 R /Encrypt << /Filter /Standard >>")
    for nom, octets, attendu in (
        ("Image.pdf", pdf_pages(1), "ne contient pas de texte"),
        ("Protégé.pdf", protege, "ouvrez une copie sans protection"),
        ("Abîmé.pdf", b"rien", "vérifiez qu'il s'ouvre"),
        ("Abîmé.docx", b"rien", "Impossible de colorier"),
        ("Notes.txt", b"le lapin", "Choisissez un PDF"),
    ):
        await ouvrir(page, nom, octets)
        await jusqua(page, "!!document.querySelector('.lectureVide')")
        assert attendu in await page.inner_text(".lectureVide"), await page.inner_text(".lectureVide")
    # les fichiers refusés sont notés dans le journal des erreurs ; une image sans texte n'est pas une erreur
    notes = await page.evaluate(
        "JournalErreurs.liste().filter(e => e.endroit.includes('non colorié')).map(e => e.message)"
    )
    assert len(notes) == 3 and not any("ne contient pas de texte" in note for note in notes), notes


async def main():
    """Ouvre la page de la classe et suit un enseignant qui prépare ses documents."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True)
        page = await contexte.new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url())
        await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
        await page.click("#btnStart")
        await page.evaluate(
            """() => {
              afficherVue('tab');
              Tableau.regler(etat => { etat.type = 'lecture'; });
              Tableau.rendre();
            }"""
        )
        await page.click("[data-lecture-affichage=document]")
        assert "Choisissez un PDF" in await page.inner_text(".lectureVide")
        for controle in (
            controler_un_pdf,
            controler_la_fermeture,
            controler_word,
            controler_les_couleurs_et_les_mots,
            controler_les_blocs,
            controler_l_enregistrement,
            controler_le_texte_choisi,
            controler_au_doigt,
            controler_le_noir_et_blanc,
            controler_un_mot_absent,
            controler_les_memes_mots,
            controler_les_autres_documents,
        ):
            await controle(page)
            print(f"{controle.__name__} : OK", flush=True)
        assert not erreurs, erreurs
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
