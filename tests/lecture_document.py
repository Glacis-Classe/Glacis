"""Tableau Lecture, vue « Document » : le document lui-même, syllabes en couleur.
- PDF : les pages dessinées et coloriées, page par page ; double-clic sur un mot pour corriger son découpage ; rectangle
  tracé à la souris pour laisser une partie telle quelle, un clic le retire ;
- Word et LibreOffice : feuilles au format de la page, ponts dessinés sous les syllabes, paragraphe laissé tel quel d'un
  clic ; un texte sur fond foncé garde sa couleur ;
- couleurs choisies, employées aussi par la vue « Texte » ; liste des mots, ceux à deux lectures d'abord ;
- enregistrement : avertissement sur les ponts, vrai fichier colorié, jamais de fichier remplacé ;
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
    await page.locator("label:has(#lecturePonts)").click()
    await jusqua(page, f"{PONTS} === 0")
    await page.locator("label:has(#lecturePonts)").click()
    await jusqua(page, f"{PONTS} === 14")
    assert "Word ne sait pas les garder" in await page.inner_text("#toasts")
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


async def controler_les_autres_documents(page):
    """LibreOffice, sans couleur, puis les documents refusés."""
    await ouvrir(page, "Texte.odt", odt("<text:h>Le lapin</text:h><text:p>midi</text:p>"))
    await jusqua(page, f"{SECTIONS} === 1 && {PONTS} === 5")
    await page.select_option("#lectureCouleurs", "0")
    await jusqua(
        page,
        f"{PONTS} === 5 && !document.querySelector('.feuilleDuDocument [style*=\"color:#\"]')",
    )
    await page.select_option("#lectureCouleurs", "2")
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
            controler_word,
            controler_les_couleurs_et_les_mots,
            controler_les_blocs,
            controler_l_enregistrement,
            controler_les_autres_documents,
        ):
            await controle(page)
            print(f"{controle.__name__} : OK", flush=True)
        assert not erreurs, erreurs
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
