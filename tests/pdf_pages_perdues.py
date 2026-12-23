"""Lecteur PDF en fenêtre : une page dont le dessin est perdu (carte graphique, veille) est redessinée, sans fermer le document."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, verifier
from pdf_fixtures import pdf_pages

PIX = "(() => { const c = _doc.panneau.querySelector('canvas[data-page-document=\"1\"]'); return c && c.width > 1 ? c.getContext('2d').getImageData(20, 20, 1, 1).data[3] : -1; })()"


async def verifier_edition(navigateur, nom, dossier, errs):
    """Vérifie qu'une page de PDF dont le dessin est perdu est redessinée, sans fermer le document."""
    page = await (
        await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    ).new_page()
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate(
        """async b64 => { const blob = new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'});
      await FenDoc.ouvrir({type:'doc', nom:'fiche.pdf', fichier:blob}); window._doc = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'fiche.pdf'); }""",
        base64.b64encode(pdf_pages(3)).decode(),
    )
    await page.wait_for_function(PIX + " === 255", timeout=8000)
    # dessin perdu sans prévenir : le contrôle des pages visibles le redessine
    await page.evaluate(
        "(() => { const c = _doc.panneau.querySelector('canvas[data-page-document=\"1\"]'); c.getContext('2d').clearRect(0, 0, c.width, c.height); })()"
    )
    verifier(await page.evaluate(PIX) == 0, f"{nom} : page effacée pour le test")
    verifier(await page.evaluate("FenDoc.verifierTout()") == 1, f"{nom} : perte détectée")
    await page.wait_for_function(PIX + " === 255", timeout=8000)
    # la carte graphique prévient (contextrestored) : la page est redessinée
    await page.evaluate(
        "(() => { const c = _doc.panneau.querySelector('canvas[data-page-document=\"1\"]'); c.getContext('2d').clearRect(0, 0, c.width, c.height); c.dispatchEvent(new Event('contextrestored')); })()"
    )
    await page.wait_for_function(PIX + " === 255", timeout=8000)
    # rien de perdu : aucun nouveau dessin
    verifier(await page.evaluate("FenDoc.verifierTout()") == 0, f"{nom} : pas de redessin inutile")
    await page.wait_for_timeout(1000)
    # les pages sont dessinées en mémoire ordinaire : relues par le contrôle, elles ne sont pas recopiées (pas de clignotement)
    pages_carte_graphique = await page.evaluate(
        "[...document.querySelectorAll('canvas[data-page-document]')].filter(c => c.width && !c.getContext('2d').getContextAttributes().willReadFrequently).length"
    )
    verifier(
        pages_carte_graphique == 0,
        f"{nom} : pages en mémoire ordinaire ({pages_carte_graphique} sur la carte graphique)",
    )
    verifier(
        await page.evaluate("_doc.page") == 1 and await page.evaluate("!!_doc.pdf"), f"{nom} : document toujours ouvert"
    )


async def main():
    """Joue le scénario des pages perdues et dit les erreurs restantes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = []
        await verifier_edition(navigateur, "Glacis.html", "", errs)
        # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
