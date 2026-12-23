"""Mode présentation des PDF : bouton « Présenter » de la fenêtre et F5, une page par écran, suivante et
précédente (flèches, télécommande, clic), aller à un numéro, première et dernière page, écran noir,
miniatures, raccourcis de l'appli neutralisés, sortie par Échap avec retour à la même page.
Dans les deux éditions."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer
from pdf_fixtures import pdf_pages


async def ouvrir_la_presentation(onglet):
    """Ouvre un PDF en présentation et vérifie la navigation page par page."""
    await onglet.click("#btnStart")
    await onglet.locator("#start").wait_for(state="hidden")
    await onglet.wait_for_timeout(800)
    await onglet.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    await onglet.evaluate(
        """async b64 => {
      await FenDoc.ouvrir({type:'doc', nom:'diaporama.pdf', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})});
      window._f = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'diaporama.pdf'); }""",
        base64.b64encode(pdf_pages(5)).decode(),
    )
    await onglet.wait_for_function(
        "_f.pdf && _f.pdf.numPages === 5 && document.querySelector('[data-commande-document=\"pres\"]')", timeout=10000
    )
    vue0 = await onglet.evaluate("vue")

    # ----- ouverture par le bouton : une page, tout l'écran
    await onglet.click('[data-commande-document="pres"]')
    await onglet.wait_for_function("Presentation.actif && Presentation._dessine === 1", timeout=8000)
    resultat = await onglet.evaluate(
        """(() => { const c = document.querySelector('#prsMode .presentationToile'), d = c.getContext('2d').getImageData(c.width / 2 | 0, c.height / 2 | 0, 1, 1).data;
      return [document.activeElement.id, document.querySelector('#prsMode .presentationPageNumero').textContent, parseFloat(c.style.height) >= innerHeight - 2 || parseFloat(c.style.width) >= innerWidth - 2, d[3] > 0]; })()"""
    )
    assert resultat == ["prsMode", "1 / 5", True, True], f"ouverture : {resultat}"

    async def page(n):
        await onglet.wait_for_function(f"Presentation._dessine === {n}", timeout=5000)
        return await onglet.evaluate("document.querySelector('#prsMode .presentationPageNumero').textContent")

    await onglet.keyboard.press("ArrowRight")
    assert await page(2) == "2 / 5"
    await onglet.keyboard.press("PageDown")
    assert await page(3) == "3 / 5"  # télécommande
    await onglet.keyboard.press("PageUp")
    assert await page(2) == "2 / 5"
    await onglet.mouse.click(1000, 400)
    assert await page(3) == "3 / 5"  # clic : suivante
    await onglet.mouse.click(100, 400)
    assert await page(2) == "2 / 5"  # quart gauche : précédente
    await onglet.keyboard.press("5")
    await onglet.keyboard.press("Enter")
    assert await page(5) == "5 / 5"
    await onglet.keyboard.press("ArrowRight")
    await onglet.wait_for_timeout(200)
    assert await page(5) == "5 / 5"  # pas au-delà
    await onglet.keyboard.press("Home")
    assert await page(1) == "1 / 5"
    await onglet.keyboard.press("End")
    assert await page(5) == "5 / 5"
    return vue0, page


async def verifier_l_ecran_noir(onglet, vue0, page, erreurs, nom, contexte):
    """Vérifie l'écran noir, et que la touche B ne change pas d'onglet pendant la présentation."""
    # ----- écran noir ; B ne change pas d'onglet pendant la présentation
    await onglet.keyboard.press("b")
    resultat = await onglet.evaluate("[document.querySelector('#prsMode').classList.contains('noir'), vue]")
    assert resultat == [True, vue0], f"écran noir : {resultat}"
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate(
        "[Presentation.actif, document.querySelector('#prsMode').classList.contains('noir')]"
    )
    assert resultat == [True, False], f"Échap enlève d'abord l'écran noir : {resultat}"

    # ----- miniatures
    await onglet.keyboard.press("m")
    await onglet.wait_for_function(
        "document.querySelectorAll('#prsMode .presentationMiniatures [data-page-numero]').length === 5"
    )
    await onglet.click('#prsMode .presentationMiniatures [data-page-numero="4"]')
    assert await page(4) == "4 / 5"
    resultat = await onglet.evaluate("document.querySelector('#prsMode .presentationMiniatures').hidden")
    assert resultat is True, "miniatures refermées après le choix"

    # ----- sortie : retour à la fenêtre, à la même page
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate("[Presentation.actif, !!document.querySelector('#prsMode'), vue]")
    assert resultat == [False, False, vue0], f"sortie : {resultat}"
    await onglet.wait_for_timeout(400)
    resultat = await onglet.evaluate("(FenDoc.majPage(_f), _f.page)")
    assert resultat == 4, f"retour à la page 4 : {resultat}"

    # ----- F5 quand la fenêtre est devant
    await onglet.evaluate("Panneaux.devant(_f.panneau); document.activeElement?.blur()")
    await onglet.keyboard.press("F5")
    await onglet.wait_for_function("Presentation.actif && Presentation._dessine === 4", timeout=5000)
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate("[Presentation.actif, location.href.includes('t=2026')]")
    assert resultat == [False, True], f"F5 : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : présentation des PDF vérifiée", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Ouvre la page et vérifie la présentation d'un PDF en plein écran."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    onglet = await contexte.new_page()
    erreurs = []
    onglet.on("pageerror", lambda e: erreurs.append(str(e)))
    await onglet.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await onglet.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    vue0, page = await ouvrir_la_presentation(onglet)
    await verifier_l_ecran_noir(onglet, vue0, page, erreurs, nom, contexte)


async def main():
    """Lance le navigateur et vérifie la présentation d'un PDF dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
