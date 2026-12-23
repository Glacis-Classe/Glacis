"""Word (.docx) dans la fenêtre des documents : découpé en pages (sauts notés par Word, saut forcé,
« saut de page avant » ; sinon feuilles A4 remplies à la largeur affichée), numéro « n / N », page suivante
et précédente (boutons, télécommande), F5 sans effet ; bouton « Au tableau » vers Tableau › Lecture, aussi
pour un fichier ouvert hors du dossier (PDF et Word). Dans les deux éditions."""

import asyncio, base64, io, zipfile
from playwright.async_api import async_playwright
from commun import url, lancer
from pdf_fixtures import pdf_pages

ESPACE_DE_NOMS_WORD = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def docx(paras):
    """Un .docx minimal : chaque paragraphe est du XML w:p déjà écrit."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w") as archive:
        archive.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        )
        archive.writestr(
            "_rels/.rels",
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        )
        archive.writestr(
            "word/document.xml",
            f'<?xml version="1.0"?><w:document {ESPACE_DE_NOMS_WORD}><w:body>{"".join(paras)}</w:body></w:document>',
        )
    return base64.b64encode(tampon.getvalue()).decode()


paragraphe = lambda texte, avant="": f"<w:p>{avant}<w:r><w:t>{texte}</w:t></w:r></w:p>"
# 1) sauts notés par Word au dernier enregistrement, un saut forcé, un « saut de page avant »
AVEC_SAUTS = docx(
    [
        paragraphe("Le loup et l'agneau."),
        paragraphe(
            "Page deux.",
        ),
        "<w:p><w:r><w:lastRenderedPageBreak/><w:t>Suite page deux.</w:t></w:r></w:p>",
        '<w:p><w:r><w:t>Fin de la deux.</w:t></w:r><w:r><w:br w:type="page"/></w:r></w:p>',
        paragraphe("Page trois."),
        "<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:t>Page quatre.</w:t></w:r></w:p>",
    ]
)
# 2) aucun saut : 120 paragraphes, remplis en feuilles A4
SANS_SAUT = docx([paragraphe(f"Ligne {i} : Léo lit une histoire à Alice, puis Bruno la relit.") for i in range(1, 121)])


async def controler_sauts_de_word(nom, page):
    """Les sauts de Word : quatre feuilles A4 plus hautes que larges."""
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(800)
    await page.evaluate(
        "document.querySelectorAll('.fondDeDialogue, .remplacantBulle').forEach(d => d.remove()); Panneaux.fermer('remp')"
    )
    ouvrir = """async ([b64, n]) => { await FenDoc.ouvrir({type:'doc', nom:n, fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])});
      window._f = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === n); }"""

    # ----- sauts de Word : 4 feuilles
    await page.evaluate(ouvrir, [AVEC_SAUTS, "conte.docx"])
    await page.wait_for_function("_f.nb >= 1 && _f.panneau.querySelector('.fenetreDocumentPage')", timeout=8000)
    resultat = await page.evaluate(
        """[_f.nb, [..._f.panneau.querySelectorAll('.visualisationPage')].map(p => p.textContent.trim().slice(0, 12)), _f.panneau.querySelector('.fenetreDocumentPage').textContent,
      getComputedStyle(_f.panneau.querySelector('.sautDePageWord')).display]"""
    )
    assert (
        resultat[0] == 4
        and resultat[1][0].startswith("Le loup")
        and resultat[1][1].startswith("Suite")
        and resultat[1][2].startswith("Page trois")
        and resultat[1][3].startswith("Page quatre")
        and resultat[2] == "1 / 4"
        and resultat[3] == "none"
    ), f"{nom} sauts de Word : {resultat}"
    # A4 : la feuille est plus haute que large
    resultat = await page.evaluate(
        "(() => { const p = _f.panneau.querySelector('.visualisationPage').getBoundingClientRect(); return p.height / p.width; })()"
    )
    assert 1.38 < resultat < 1.45, f"{nom} format A4 : {resultat}"
    await page.click(f'#{await page.evaluate("_f.panneau.id")} [data-commande-document="ps"]')
    await page.wait_for_timeout(700)
    assert (
        await page.evaluate("(FenDoc.majPage(_f), _f.panneau.querySelector('.fenetreDocumentPage').textContent)")
        == "2 / 4"
    ), f"{nom} page suivante"
    await page.evaluate("Panneaux.devant(_f.panneau); document.activeElement?.blur()")
    await page.keyboard.press("PageDown")
    await page.wait_for_timeout(700)
    assert await page.evaluate("(FenDoc.majPage(_f), _f.page)") == 3, f"{nom} télécommande"
    await page.keyboard.press("F5")
    await page.wait_for_timeout(200)
    assert await page.evaluate("[Presentation.actif, location.href.includes('t=2026')]") == [
        False,
        True,
    ], f"{nom} F5 sur un Word"
    # zoom : les mêmes feuilles
    await page.evaluate("FenDoc.zoomer(_f, 1)")
    await page.wait_for_timeout(300)
    assert await page.evaluate("_f.panneau.querySelectorAll('.visualisationPage').length") == 4, f"{nom} zoom"
    return ouvrir


async def controler_word_au_tableau(nom, contexte, page, erreurs, ouvrir):
    """Un Word ouvert au tableau (Tableau › Lecture), et les feuilles A4 sans saut."""
    # au tableau : le texte dans Tableau › Lecture (fichier ouvert hors du dossier)
    await page.click(f'#{await page.evaluate("_f.panneau.id")} [data-commande-document="lec"]')
    await page.wait_for_timeout(1500)
    resultat = await page.evaluate(
        "[vue, Tableau.prefs().type, Tableau.prefs().lecture.source?.type, Tableau.prefs().lecture.source?.nom]"
    )
    assert resultat == ["tab", "lecture", "fichier", "conte.docx"], f"{nom} vers la lecture : {resultat}"
    await page.wait_for_function("document.querySelector('#tableauZone')?.textContent.includes('agneau')", timeout=8000)
    await page.evaluate("Panneaux.fermer(_f.id); afficherVue('journee')")

    # ----- sans saut : feuilles A4 remplies
    await page.evaluate(ouvrir, [SANS_SAUT, "lignes.docx"])
    await page.wait_for_function("_f.nb >= 1", timeout=8000)
    resultat = await page.evaluate(
        "[_f.nb, _f.wordSauts, [..._f.panneau.querySelectorAll('.visualisationPage')].reduce((n, p) => n + p.querySelectorAll('p').length, 0)]"
    )
    assert resultat[0] >= 2 and resultat[1] is False and resultat[2] == 120, f"{nom} feuilles A4 : {resultat}"
    resultat = await page.evaluate(
        "[..._f.panneau.querySelectorAll('.visualisationPage')].slice(0, -1).every(p => { const r = p.getBoundingClientRect(); return Math.abs(r.height / r.width - 297 / 210) < .02; })"
    )
    assert resultat is True, f"{nom} aucune feuille ne déborde"
    await page.evaluate("Panneaux.fermer(_f.id)")

    # ----- un PDF ouvert hors du dossier a aussi « Au tableau »
    await page.evaluate(ouvrir, [base64.b64encode(pdf_pages(2)).decode(), "fiche.pdf"])
    await page.wait_for_function("_f.pdf && _f.panneau.querySelector('[data-commande-document=lec]')", timeout=8000)
    assert not erreurs, erreurs
    print(f"{nom} : Word en pages et « Au tableau » vérifiés", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Vérifie les documents Word sur une édition de la page : sauts de page, feuilles A4, lecture au tableau."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    ouvrir = await controler_sauts_de_word(nom, page)
    await controler_word_au_tableau(nom, contexte, page, erreurs, ouvrir)


async def main():
    """Lance le navigateur et vérifie les documents Word ouverts dans la page."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
