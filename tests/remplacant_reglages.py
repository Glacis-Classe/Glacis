"""Mode remplaçant, ce que l'enseignant prépare dans Réglages › Pour le remplaçant : les trois repères et son mot (un prénom
y est signalé), la trame de notice (un document Word que Glacis relit comme une notice, partie santé fermée), la pochette à
imprimer (quatre pages). Puis « L'essentiel en 5 gestes » dans le mode remplaçant. Classe fictive de trois élèves."""

import asyncio, sys
from playwright.async_api import async_playwright
from commun import SORTIES, url, lancer, verifier

PREPARER_LA_CLASSE = """(() => {
  Store.set('eleves', {...structuredClone(DEFAUTS.eleves), liste: ['Alice', 'Bruno', 'Chloé'], niveaux: ['CP']});
  Remplacant.montrerLeMode();
})()"""


async def ouvrir_la_rubrique(page):
    """Ouvre la rubrique « Remplaçant » des Réglages."""
    await page.goto(url() + "?t=2026-11-10T08:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(PREPARER_LA_CLASSE)
    await page.click("#btnStart")
    await page.wait_for_timeout(300)
    await page.evaluate("ouvrirReglages(), 0")
    await page.click("#reglagesRubrique-remplacant")
    await page.locator("[data-repere=sante]").wait_for()


async def verifier_les_reperes(page):
    """Les repères et le mot s'enregistrent ; un prénom écrit dans l'un d'eux est signalé."""
    avis = page.locator("#reglagesPrenomsCites")
    verifier("sans prénom" in await avis.inner_text(), "le conseil d'écrire sans prénom")
    await page.fill("[data-repere=sante]", "Chloé a une trousse.")
    verifier("Chloé" in await avis.inner_text(), "un prénom est signalé pendant la frappe")
    await page.fill("[data-repere=sante]", "Deux trousses dans l'armoire bleue.")
    await page.fill("[data-repere=sortie]", "Portail bleu.")
    await page.fill("#reglagesMotRemplacant", "Merci de votre venue.")
    await page.locator("#reglagesMotRemplacant").press("Tab")
    verifier(
        await page.evaluate("[Store.get('prefs').reperesRemplacant, Store.get('prefs').infosRemplacant]")
        == [{"sante": "Deux trousses dans l'armoire bleue.", "sortie": "Portail bleu."}, "Merci de votre venue."],
        "repères et mot enregistrés",
    )


async def verifier_la_trame(page):
    """La trame téléchargée, importée telle quelle, devient une notice : une section par rubrique, la santé fermée."""
    async with page.expect_download() as attente:
        await page.click("#reglagesTrame")
    telechargement = await attente.value
    verifier(telechargement.suggested_filename == "Notice du remplaçant.docx", telechargement.suggested_filename)
    fichier = SORTIES / "trame-de-notice.docx"
    await telechargement.save_as(fichier)
    await page.set_input_files("#reglagesNoticeEntree", fichier)
    await page.locator("#reglagesNoticeApercu").click()
    await page.locator("#contenuRemplacant details.sectionNotice").first.wait_for(state="attached")
    sections = await page.evaluate(
        "[...document.querySelectorAll('#contenuRemplacant details.sectionNotice')].map(section => [section.querySelector('summary').childNodes[0].textContent.trim(), section.classList.contains('conf'), section.open])"
    )
    verifier(
        [nom for nom, _, _ in sections][:2] == ["La classe", "Horaires et services"] and len(sections) >= 5,
        f"une section par rubrique : {sections}",
    )
    sante = [section for section in sections if section[1]]
    verifier(
        len(sante) == 1 and "PAI" in sante[0][0] and not sante[0][2],
        f"une seule partie confidentielle, fermée : {sante}",
    )
    texte = await page.locator("#contenuRemplacant").inner_text()
    verifier("Nombre d'élèves : 3" in texte, "la trame reprend ce que Glacis sait déjà")
    await page.evaluate("Panneaux.fermer('apercuRemplacant'), 0")


async def verifier_la_pochette(page):
    """La pochette : quatre pages A4, avec les repères, les élèves, la semaine type et un compte rendu à remplir."""
    await page.evaluate("window.__sansImpression = true, 0")
    await page.click("#reglagesPochette")
    await page.click(".fenetreDialogue [data-imp]")
    await page.wait_for_function(
        "document.querySelector('#feuilleImpressionFiche')?.contentDocument?.body?.textContent"
    )
    pages = await page.evaluate(
        "[...document.querySelector('#feuilleImpressionFiche').contentDocument.querySelectorAll('h1')].map(titre => titre.firstChild.textContent)"
    )
    verifier(pages == ["Pour commencer", "Les élèves", "La semaine type", "Compte rendu"], f"quatre pages : {pages}")
    texte = await page.evaluate("document.querySelector('#feuilleImpressionFiche').contentDocument.body.textContent")
    verifier(
        all(morceau in texte for morceau in ["Deux trousses", "Portail bleu.", "Merci de votre venue.", "Bruno"]),
        f"la pochette reprend les repères, le mot et les élèves : {texte[:300]}",
    )
    await page.click(".fenetreDialogue [data-annuler]")
    await page.evaluate("Panneaux.fermer('reglages'), 0")


async def verifier_les_cinq_gestes(page):
    """« L'essentiel en 5 gestes » : cinq étapes qui trouvent leur repère, puis le retour au panneau du remplaçant."""
    await page.evaluate("Remplacant.demarrer(), 0")
    await page.locator("#panneau-remp").wait_for()
    await page.click("#panneau-remp [data-onglet=mode]")
    verifier(await page.locator(".remplacantGestes li").count() == 5, "les cinq gestes écrits")
    await page.click("#montrerLesGestes")
    for rang in range(1, 6):
        await page.locator("#tourBulle", has_text=f"{rang}. ").wait_for()
        await page.wait_for_timeout(200)
        bulle = await page.locator("#tourBulle").inner_text()
        verifier(f"{rang} / 5" in bulle, f"étape {rang} sur 5 : {bulle[:80]}")
        verifier(await page.evaluate("document.querySelector('#tourTrou').offsetWidth > 20"), "élément montré")
        await page.keyboard.press("ArrowRight")
    await page.locator("#panneau-remp #montrerLesGestes").wait_for()
    verifier(await page.locator("#panneau-minuteur").count() == 0, "le minuteur montré est refermé")


async def main():
    """Prépare un remplacement dans les Réglages, puis suit les cinq gestes."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        page = await contexte.new_page()
        page.set_default_timeout(10000)
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await ouvrir_la_rubrique(page)
        await verifier_les_reperes(page)
        await verifier_la_trame(page)
        await verifier_la_pochette(page)
        await verifier_les_cinq_gestes(page)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")
    sys.exit(1 if erreurs else 0)


asyncio.run(main())
