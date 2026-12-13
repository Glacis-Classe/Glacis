"""Monnaie (Tableaux › Numération) : pièces et billets visibles même quand la page refuse les images « blob: »
(21 novembre 2026, capture d'écran : images cassées, page dont la politique de sécurité ne permet que « data: »).
La page est servie par un petit serveur local, une fois sans politique (adresses « blob: » courtes, comme avant), une fois
avec « img-src 'self' data: » : Glacis repasse aux adresses « data: » et aucune image n'est plus refusée."""

import asyncio, functools, http.server, pathlib, threading
from playwright.async_api import async_playwright
from commun import lancer, verifier

DIST = pathlib.Path(__file__).resolve().parent.parent / "dist"


def serveur(csp):
    """Démarre un petit serveur local qui envoie la politique de sécurité donnée avec les pages."""

    class PagesAvecPolitique(http.server.SimpleHTTPRequestHandler):
        def end_headers(self):
            if csp:
                self.send_header("Content-Security-Policy", csp)
            super().end_headers()

        def log_message(self, *arguments):
            pass

    serveur_http = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(PagesAvecPolitique, directory=str(DIST))
    )
    threading.Thread(target=serveur_http.serve_forever, daemon=True).start()
    return serveur_http


async def essai(navigateur, csp):
    """Ouvre la monnaie avec la politique de sécurité donnée et rend ce qui est affiché, refusé ou en erreur."""
    serveur_http = serveur(csp)
    refus = []
    errs = []
    page = await (
        await navigateur.new_context(viewport={"width": 1400, "height": 800}, reduced_motion="reduce")
    ).new_page()
    page.on(
        "console",
        lambda message: (
            refus.append(message.text)
            if "Content Security Policy" in message.text
            else (errs.append("Console : " + message.text) if message.type == "error" else None)
        ),
    )
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(f"http://127.0.0.1:{serveur_http.server_address[1]}/Glacis.html?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(900)
    avant = len(refus)
    await page.evaluate(
        "Tableau.regler(x => { x.type = 'maths'; x.maths.boitesStyle = {repr:'monnaie'}; }); Tableau.ouvrir(); Tableau.poserNombre(47), 0"
    )
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        """(() => { const l = [...document.querySelectorAll('#tbFond .pieceManipulable image')].map(i => i.getAttribute('href') || ''); return [ImgMonnaie.donnees, l.length, [...new Set(l.map(h => h.slice(0, 5)))]]; })()"""
    )
    await page.screenshot(path=f"monnaie-images{'-csp' if csp else ''}.png")
    await page.close()
    serveur_http.shutdown()
    return resultat, refus[avant:], errs


async def main():
    """Joue la monnaie une fois sans politique de sécurité, une fois avec « img-src 'self' data: », et dit les erreurs restantes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        resultat, refus, errs = await essai(navigateur, "")
        verifier(
            resultat[0] is False and resultat[1] == 11 and resultat[2] == ["blob:"],
            f"sans politique : adresses « blob: » courtes : {resultat}",
        )
        verifier(not refus and not errs, f"sans politique : rien de refusé : {refus} {errs}")
        resultat, refus, errs2 = await essai(navigateur, "img-src 'self' data:")
        verifier(
            resultat[0] is True and resultat[1] == 11 and resultat[2] == ["data:"],
            f"« blob: » refusé : la monnaie passe aux adresses « data: » : {resultat}",
        )
        verifier(not refus, f"aucune image de la monnaie refusée : {refus[:2]}")
        verifier(not errs2, f"erreurs JS : {errs2}")
        print("erreurs:", (errs + errs2) or "aucune")
        await navigateur.close()


asyncio.run(main())
