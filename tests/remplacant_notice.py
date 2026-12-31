"""Notice du remplaçant (remplacant/notice.js, remplacant/mode-remplacant.js ; modules
jamais ou peu parcourus). Sans notice : message d'attente et mot de l'enseignant. Notice Word
importée (fichier compressé, fabriqué ici) : titres, gras, italique, listes, tableau, encadré d'une seule case ;
une section par titre de niveau 1, les deux premières ouvertes, toute section sur la santé ou les besoins particuliers
fermée et signalée « confidentiel » ; avertissement en tête. Onglets « Pour commencer », « Utiliser Glacis »,
« Message » (enregistré dans la journée, retrouvé à la réouverture). Fichier illisible : message, pas d'erreur. Importée sans dossier : rangée à son branchement.
Contenu fictif, aucun prénom d'élève."""

import asyncio, base64, io, zipfile
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

XMLNS_W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def paragraphe(texte, style=None, liste=False, gras=False, ital=False):
    """Écrit un paragraphe de document Word, avec son style et sa puce si on le demande."""
    proprietes = (f'<w:pStyle w:val="{style}"/>' if style else "") + (
        '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' if liste else ""
    )
    rpr = ("<w:b/>" if gras else "") + ("<w:i/>" if ital else "")
    return f'<w:p>{f"<w:pPr>{proprietes}</w:pPr>" if proprietes else ""}<w:r>{f"<w:rPr>{rpr}</w:rPr>" if rpr else ""}<w:t xml:space="preserve">{texte}</w:t></w:r></w:p>'


def cellule(*paragraphes):
    return "<w:tc>" + "".join(paragraphes) + "</w:tc>"


CORPS = "".join(
    [
        paragraphe("Bienvenue dans la classe."),
        paragraphe("Organisation", "Heading1"),
        '<w:p><w:r><w:t xml:space="preserve">Le matin, </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>accueil</w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t> en classe</w:t></w:r><w:r><w:t xml:space="preserve"> à 8 h 20, </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>sans bruit</w:t></w:r><w:r><w:tab/><w:t>.</w:t></w:r></w:p>',
        paragraphe("Cahier du jour", liste=True),
        paragraphe("Ardoise", liste=True),
        paragraphe("Les horaires", "Heading2"),
        "<w:tbl><w:tr>"
        + cellule(paragraphe("Récréation"))
        + cellule(paragraphe("10 h 10"))
        + "</w:tr><w:tr>"
        + cellule(paragraphe("Cantine"))
        + cellule(paragraphe("11 h 45"))
        + "</w:tr></w:tbl>",
        paragraphe("Sécurité", "Titre1"),
        "<w:tbl><w:tr>" + cellule(paragraphe("Point de rassemblement : la cour.", gras=True)) + "</w:tr></w:tbl>",
        paragraphe("Élèves à besoins particuliers", "Heading1"),
        paragraphe("Informations médicales de la classe (fictives)."),
        paragraphe("Divers", "Heading1"),
        paragraphe("Les clés sont au bureau."),
    ]
)


def docx(corps=CORPS):
    """Assemble en mémoire un document Word, en base 64 ; par défaut, la notice de ce scénario."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
        )
        archive.writestr(
            "word/document.xml",
            f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {XMLNS_W}><w:body>{corps}<w:sectPr/></w:body></w:document>',
        )
    return base64.b64encode(tampon.getvalue()).decode()


IMPORTER = """async ([b64, nom]) => { const o = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  await NoticeRangee.importer(new File([o], nom, {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})); return 0; }"""


async def ouvrir_la_notice(erreurs, playwright):
    """Ouvre Glacis et prépare la notice du remplaçant."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    evaluer = page.evaluate
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await evaluer("document.querySelectorAll('.toast,.fondDeDialogue').forEach(t => t.remove()); 0")
    await evaluer(
        "(() => { const p = Store.get('prefs'); p.infosRemplacant = 'Merci de noter les absents.\\nBonne journée !'; Store.set('prefs', p); })(), 0"
    )

    # ---------- pour commencer : le mot de l'enseignant ----------
    await evaluer("Remplacant.infos('accueil'), 0")
    await page.wait_for_selector("#panneau-remp .motEnseignantRemplacant")
    verifier(
        await evaluer("document.querySelector('#panneau-remp .motEnseignantRemplacant').innerHTML")
        == "Merci de noter les absents.<br>Bonne journée !",
        "mot de l'enseignant, retours à la ligne gardés",
    )
    # ---------- sans notice ----------
    await page.click("#panneau-remp [data-aller='notice']")
    await page.wait_for_function("!document.querySelector('#contenuRemplacant .noticeDocument')")
    verifier(
        "pas encore importé de notice" in await evaluer("document.querySelector('#contenuRemplacant').textContent"),
        "sans notice : message d'attente",
    )
    return navigateur, contexte, page, evaluer


async def verifier_notice_importee(page, evaluer):
    """Vérifie la notice importée : son nom gardé dans les réglages et ses sections."""
    # ---------- notice importée ----------
    await evaluer(IMPORTER, [docx(), "notice.docx"])
    verifier(
        (await evaluer("Store.get('prefs').notice?.nom")) == "notice.docx",
        "nom de la notice gardé dans les réglages",
    )
    await page.click("#panneau-remp [data-onglet='accueil']")
    await page.click("#panneau-remp [data-onglet='notice']")
    await page.wait_for_selector("#contenuRemplacant details.sectionNotice")
    resultat = await evaluer("""(() => { const c = document.querySelector('#contenuRemplacant');
          return {alerte:!!c.querySelector('.noteAlerte'), intro:c.querySelector('.noticeIntroduction')?.textContent,
            sections:[...c.querySelectorAll('details.sectionNotice')].map(d => [d.querySelector('summary').childNodes[0].textContent.trim(), d.open, d.classList.contains('conf'), !!d.querySelector('.noticeConfidentiel')]),
            gras:[...c.querySelectorAll('b')].map(x => x.textContent), ital:[...c.querySelectorAll('i')].map(x => x.textContent),
            liste:[...c.querySelectorAll('ul li')].map(x => x.textContent), h4:[...c.querySelectorAll('h4')].map(x => x.textContent),
            tableau:[...c.querySelectorAll('table.noteTitre tr')].map(tr => [...tr.cells].map(td => td.textContent)), encadre:c.querySelector('.noticeEncadre')?.textContent,
            para:[...c.querySelectorAll('p')].map(x => x.textContent).find(t => t.startsWith('Le matin')) }; })()""")
    verifier(resultat["alerte"], "avertissement sur les informations confidentielles en tête")
    verifier(
        resultat["intro"] == "Bienvenue dans la classe.",
        f"texte avant le premier titre : introduction ({resultat['intro']})",
    )
    verifier(
        resultat["sections"]
        == [
            ["Organisation", True, False, False],
            ["Sécurité", True, False, False],
            ["Élèves à besoins particuliers", False, True, True],
            ["Divers", False, False, False],
        ],
        f"sections : une par titre (Heading1 ou Titre1), les deux premières ouvertes, la section confidentielle fermée et signalée : {resultat['sections']}",
    )
    verifier(
        "accueil en classe" in resultat["gras"] and "Point de rassemblement : la cour." in resultat["gras"],
        f"gras, morceaux voisins réunis : {resultat['gras']}",
    )
    verifier(resultat["ital"] == ["sans bruit"], f"italique : {resultat['ital']}")
    verifier(
        resultat["para"] == "Le matin, accueil en classe à 8 h 20, sans bruit .",
        f"paragraphe recomposé (tabulation en espace) : {resultat['para']}",
    )
    verifier(
        resultat["liste"] == ["Cahier du jour", "Ardoise"] and resultat["h4"] == ["Les horaires"],
        f"liste et sous-titre : {resultat['liste']} {resultat['h4']}",
    )
    verifier(
        resultat["tableau"] == [["Récréation", "10 h 10"], ["Cantine", "11 h 45"]],
        f"tableau : {resultat['tableau']}",
    )
    verifier(
        resultat["encadre"] == "Point de rassemblement : la cour.",
        f"tableau d'une seule case : encadré ({resultat['encadre']})",
    )
    verifier(
        await evaluer("document.querySelector('#contenuRemplacant').innerHTML.includes('<script') === false"),
        "aucun script venu du document",
    )


async def verifier_utiliser_glacis(page, evaluer):
    """Vérifie les consignes « utiliser Glacis » pour le remplaçant."""
    # ---------- utiliser Glacis ----------
    await page.click("#panneau-remp [data-onglet='mode']")
    await page.wait_for_selector("#contenuRemplacant .remplacantModeEmploi", state="attached")
    verifier(
        await evaluer("document.querySelectorAll('#contenuRemplacant .remplacantModeEmploi li').length") >= 6,
        "résumé écrit de l'utilisation",
    )

    # ---------- message pour l'enseignant ----------
    await page.click("#panneau-remp [data-onglet='message']")
    await page.wait_for_selector("#remplacantMessage")
    await page.fill("#remplacantMessage", "  Dictée non faite.  ")
    await page.click("#boutonEnregistrerMessage")
    await page.wait_for_timeout(200)
    verifier(
        await evaluer("jour().messageRemplacant") == "Dictée non faite.",
        "message enregistré dans la journée, espaces retirés",
    )
    verifier(await evaluer("!document.querySelector('#panneau-remp')"), "la fenêtre se ferme après l'envoi")
    await evaluer("Remplacant.infos('message'), 0")
    await page.wait_for_selector("#remplacantMessage")
    verifier(
        await evaluer(
            "[document.querySelector('#remplacantMessage').value, document.querySelector('#remplacantEtat').textContent.includes('déjà enregistré')]"
        )
        == ["Dictée non faite.", True],
        "message retrouvé à la réouverture",
    )
    await page.wait_for_timeout(200)  # le curseur est posé 50 ms après l'affichage
    verifier(await evaluer("document.activeElement?.id") == "remplacantMessage", "le curseur est dans le message")
    await evaluer("Panneaux.fermer('remp'), 0")

    # ---------- fichier illisible ----------
    await evaluer(IMPORTER, [base64.b64encode(b"pas un docx").decode(), "abime.docx"])
    await evaluer("Remplacant.infos('notice'), 0")
    await page.wait_for_function(
        "document.querySelector('#contenuRemplacant') && !document.querySelector('#contenuRemplacant .noticeDocument')?.textContent.startsWith('Chargement')"
    )
    await page.wait_for_timeout(300)
    texte = await evaluer("document.querySelector('#contenuRemplacant').textContent")
    verifier(
        texte.startswith("Notice illisible")
        and "sectionNotice" not in await evaluer("document.querySelector('#contenuRemplacant').innerHTML"),
        f"notice illisible : un message, pas de sections ({texte[:120]})",
    )


async def verifier_rangement(page, evaluer):
    """Vérifie que la notice importée sans dossier y est rangée à son branchement, et que le navigateur n'en garde rien."""
    en_attente = "(async () => !!(await DossierRetenu.get('notice-a-ranger')))()"
    await evaluer(IMPORTER, [docx(), "notice.docx"])
    verifier(await evaluer(en_attente), "sans dossier : la notice attend dans le navigateur")
    await evaluer("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); return 0; })()")
    taille = await evaluer("""(async () => { const reglages = await Store.dir.getDirectoryHandle('reglages');
          return (await (await reglages.getFileHandle('notice-remplacant.docx')).getFile()).size; })()""")
    verifier(taille > 0, "dossier branché : la notice y est rangée")
    verifier(not await evaluer(en_attente), "dossier branché : le navigateur ne garde plus la notice")
    await evaluer("Remplacant.infos('notice'), 0")
    await page.wait_for_selector("#contenuRemplacant details.sectionNotice")


async def main():
    """Vérifie la notice du remplaçant : importation d'une notice puis utilisation dans Glacis."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur, contexte, page, evaluer = await ouvrir_la_notice(erreurs, playwright)

        await verifier_notice_importee(page, evaluer)

        await verifier_utiliser_glacis(page, evaluer)
        await verifier_rangement(page, evaluer)
        await contexte.close()
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


if __name__ == "__main__":
    asyncio.run(main())
