"""Toutes les pages d'un long PDF sont accessibles sans garder tous les pixels en mémoire."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer
from pdf_fixtures import pdf_pages


async def verifier(navigateur, nom, dossier):
    """Vérifie que toutes les pages d'un long PDF sont accessibles sans garder tous les pixels en mémoire."""
    contexte = await navigateur.new_context(viewport={"width": 640, "height": 720}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        """async b64 => {
      await FenDoc.ouvrir({type:'doc', nom:'long.pdf', fichier:new Blob([
        Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], {type:'application/pdf'})});
      window._long = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'long.pdf');
    }""",
        base64.b64encode(pdf_pages(90)).decode(),
    )
    assert await page.locator(".fenetreDocumentPdf canvas").count() == 90

    async def page_peinte(n):
        """Attend que la page demandée soit peinte et vérifie que peu de pages le sont en même temps."""
        await page.wait_for_function(
            "n => { const c = _long.panneau.querySelector('canvas[data-page-document=\"' + n + '\"]'); return _long.page === n && c?.width > 1 && c.getContext('2d').getImageData(20,20,1,1).data[1] > 100; }",
            arg=n,
        )
        resultat = await page.evaluate("[..._long.panneau.querySelectorAll('canvas')].filter(c=>c.width>1).length")
        assert 1 <= resultat < 20, resultat

    await page_peinte(1)
    await page.evaluate(
        "() => { const c = _long.panneau.querySelector('canvas[data-page-document=\"80\"]'); _long.panneau.querySelector('.fenetreDocumentPdf').scrollTop = c.offsetTop - 16; }"
    )
    await page_peinte(80)
    await page.evaluate("_long.panneau.querySelector('[data-commande-document=ps]').click()")
    await page_peinte(81)
    await page.evaluate(
        "() => { const b = _long.panneau.querySelector('.fenetreDocumentPdf'); b.scrollTop = b.scrollHeight; }"
    )
    await page_peinte(90)
    largeur = await page.evaluate("_long.panneau.querySelector('canvas[data-page-document=\"90\"]').width")
    await page.evaluate(
        "window._avantPdf = _long.panneau.querySelector('.fenetreDocumentPdf'); FenDoc.zoomer(_long, 1)"
    )
    await page.wait_for_function("_long.panneau.querySelector('.fenetreDocumentPdf') !== window._avantPdf")
    await page_peinte(90)
    assert await page.evaluate("_long.panneau.querySelector('canvas[data-page-document=\"90\"]').width") > largeur
    await page.evaluate(
        "window._avantPdf = _long.panneau.querySelector('.fenetreDocumentPdf'); FenDoc.zoomer(_long, 1); FenDoc.zoomer(_long, -1)"
    )
    await page.wait_for_function("_long.panneau.querySelector('.fenetreDocumentPdf') !== window._avantPdf")
    await page_peinte(90)
    await page.evaluate("_long.panneau.querySelector('[data-commande-document=pp]').click()")
    await page_peinte(89)
    # Fermer pendant un changement de zoom annule le rendu en cours.
    await page.evaluate("FenDoc.zoomer(_long, 1); Panneaux.fermer(_long.id)")
    await page.wait_for_timeout(300)
    assert await page.locator(".fenetreDocumentPdf").count() == 0
    assert not erreurs, erreurs
    print(f"{nom} : pages 80, 81, 90, zoom, mémoire bornée et fermeture vérifiés")
    await contexte.close()


async def main():
    """Joue le scénario du PDF long et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), 60)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
