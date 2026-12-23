"""Test de fumée de la page fabriquée : ce que l'action « Publier » joue juste avant de signer (docs/PUBLICATION.md).
La page s'ouvre sans erreur, l'Accueil affiche ses widgets, chaque appli intégrée se lance dans son cadre isolé et
charge sa page, un PDF et un fichier Word s'ouvrent dans leur fenêtre. Seulement des attentes d'état (« jusqua »,
« vaut », « wait_for_function », avec un délai très large) : aucune pause fixe, donc aucune dépendance à la vitesse de la
machine. La suite complète est jouée par « Vérifier » sur le même commit : ici, une preuve rapide sur l'objet publié."""

import asyncio
import base64
import io
import json
import zipfile
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, jusqua, vaut
from pdf_fixtures import pdf_pages

DELAI = 45000  # ms par attente : très large pour une machine lente, sans coût quand la page répond vite
TITRES_DES_APPLIS = {
    "echecs": "Échecs",
    "dizaine-cachee": "La dizaine cachée",
    "labo-signes": "Labo des signes",
    "les-sons": "Les sons",
}
ESPACE_DE_NOMS_WORD = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def docx_de_quatre_feuilles():
    """Un .docx minimal en base64 : un saut de page forcé entre chacun de ses quatre paragraphes (donc quatre feuilles)."""
    paragraphes = "".join(
        f"<w:p><w:r><w:t>Page {rang}.</w:t></w:r>{'<w:r><w:br w:type=' + chr(34) + 'page' + chr(34) + '/></w:r>' if rang < 4 else ''}</w:p>"
        for rang in range(1, 5)
    )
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
            f'<?xml version="1.0"?><w:document {ESPACE_DE_NOMS_WORD}><w:body>{paragraphes}</w:body></w:document>',
        )
    return base64.b64encode(tampon.getvalue()).decode()


async def ouvrir_et_afficher_l_accueil(navigateur, erreurs):
    """Ouvre la page, passe l'écran de démarrage et attend que l'Accueil montre ses widgets."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append("JavaScript : " + str(erreur)))
    page.on("console", lambda message: erreurs.append("Console : " + message.text) if message.type == "error" else None)
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null", timeout=DELAI)
    await page.click("#btnStart")
    accueil = await jusqua(
        page,
        "vue === 'journee' && document.querySelectorAll('#grilleDesWidgetsAccueil > .widgetDeGrille').length > 0",
        DELAI,
    )
    verifier(accueil, "Accueil : la grille de widgets s'affiche")
    return page


async def attendre_le_titre_du_cadre(page, titre):
    """Vrai dès qu'un cadre de la page (la page de l'appli) porte ce titre ; faux si le délai passe avant."""
    boucle = asyncio.get_running_loop()
    fin = boucle.time() + DELAI / 1000
    while boucle.time() < fin:
        for cadre in page.frames:
            if cadre != page.main_frame and await cadre.title() == titre:
                return True
        await asyncio.sleep(0.1)
    return False


async def lancer_chaque_appli(page):
    """Lance chaque appli intégrée, attend que son cadre isolé ait chargé la page de l'appli, puis la quitte."""
    identifiants = await page.evaluate("Applis.lireApplis().then(liste => liste.map(appli => appli.id))")
    verifier(
        sorted(identifiants) == sorted(TITRES_DES_APPLIS), f"applis intégrées présentes dans la page : {identifiants}"
    )
    for identifiant, titre in TITRES_DES_APPLIS.items():
        nom = json.dumps(identifiant)
        await page.evaluate(f"Applis.lancer(Applis.liste.find(appli => appli.id === {nom})).then(() => 0)")
        ouverte = await jusqua(page, f"vue === 'appli' && Applis.scene?.appli.id === {nom}", DELAI)
        verifier(ouverte, f"{titre} : l'appli s'ouvre dans la vue des applis")
        isole = await page.evaluate("!Applis.scene?.cadre.getAttribute('sandbox')?.includes('allow-same-origin')")
        verifier(isole, f"{titre} : cadre isolé, sans allow-same-origin")
        verifier(
            await attendre_le_titre_du_cadre(page, titre), f"{titre} : la page de l'appli est chargée dans son cadre"
        )
        await page.evaluate("Applis.quitterScene(true)")
        verifier(
            await jusqua(page, f"!Applis.scenes.some(scene => scene.appli.id === {nom})", DELAI),
            f"{titre} : l'appli se ferme",
        )
    retour = await vaut(page, "Applis.scenes.length", 0, DELAI)
    verifier(retour == 0, f"plus aucune appli ouverte ({retour})")


async def ouvrir_un_pdf_et_un_word(page):
    """Ouvre un PDF puis un fichier Word depuis des octets et attend l'état « document lu » de chaque fenêtre."""
    await page.evaluate("afficherVue('journee')")
    await page.evaluate(
        """async b64 => {
      await FenDoc.ouvrir({type:'doc', nom:'fumee.pdf', fichier:new Blob([
        Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})});
      window._pdf = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'fumee.pdf');
    }""",
        base64.b64encode(pdf_pages(3)).decode(),
    )
    verifier(await jusqua(page, "!!_pdf.pdf && _pdf.pdf.numPages === 3", DELAI), "PDF : trois pages lues")
    await page.evaluate(
        """async b64 => {
      await FenDoc.ouvrir({type:'doc', nom:'fumee.docx', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])});
      window._word = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'fumee.docx');
    }""",
        docx_de_quatre_feuilles(),
    )
    verifier(
        await jusqua(page, "_word.nb >= 1 && !!_word.panneau.querySelector('.fenetreDocumentPage')", DELAI),
        "Word : le document est découpé en feuilles",
    )
    nombre = await vaut(page, "_word.nb", 4, DELAI)
    verifier(nombre == 4, f"Word : quatre feuilles ({nombre})")


async def main():
    """Joue les contrôles dans une seule page : démarrage, Accueil, applis intégrées, ouverture de fichiers."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        erreurs = []
        try:
            page = await ouvrir_et_afficher_l_accueil(navigateur, erreurs)
            await lancer_chaque_appli(page)
            await ouvrir_un_pdf_et_un_word(page)
        finally:
            await navigateur.close()
        verifier(not erreurs, "erreurs de la page : " + " | ".join(erreurs))
        print("erreurs: aucune")


asyncio.run(main())
