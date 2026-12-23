"""Politique de contenu de la page (balise <meta> de src/index.html, 13 décembre 2026) : la page ouverte depuis le disque
(file://), comme la page HTML de la classe, 1366 × 768 :
- la balise est là, avec connect-src limité au site des mises à jour (et au pont « ipc » de l'application) ;
- une requête vers un site inconnu est bloquée (violation connect-src), une requête vers glacis-classe.fr part ;
- les adresses « data: » et « blob: » restent lisibles (images d'un document exporté en PDF) ;
- un PDF s'ouvre (pdf.js et son fil à part, créé depuis une adresse « blob: ») sans aucune violation.
Le reste de la page (applis intégrées, documents, impression) est couvert par la suite, qui joue la même page."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import lancer, url, verifier
from pdf_fixtures import pdf_pages

VIOLATIONS = """(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', evenement =>
  window.__csp.push(evenement.effectiveDirective + ' ' + (evenement.blockedURI || '').slice(0, 40))); })()"""


async def joindre(page, adresse):
    """Essaie de joindre une adresse par fetch et rend « ok » ou « refusé »."""
    return await page.evaluate(
        "async adresse => { try { await fetch(adresse); return 'ok'; } catch { return 'refusé'; } }", adresse
    )


async def main():
    """Ouvre la page depuis le disque et vérifie ce que la politique laisse passer ou bloque."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-11-13T10:20")
        await page.evaluate(VIOLATIONS)
        politique = await page.evaluate(
            "document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''"
        )
        verifier("connect-src 'self'" in politique and "https://glacis-classe.fr" in politique, f"balise : {politique}")
        verifier("object-src 'none'" in politique, f"object-src : {politique}")
        await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
        await page.click("#btnStart")
        await page.locator("#start").wait_for(state="hidden")
        await page.wait_for_timeout(600)

        # ----- requêtes : site inconnu bloqué, site des mises à jour joignable, data: et blob: lisibles
        verifier(await joindre(page, "https://exemple.invalid/x") == "refusé", "site inconnu : refusé")
        bloque = await page.evaluate("window.__csp.filter(v => v.startsWith('connect-src'))")
        verifier(bloque and "exemple.invalid" in bloque[0], f"violation connect-src notée : {bloque}")
        await page.evaluate("window.__csp = []")
        verifier(
            await joindre(page, "https://glacis-classe.fr/versions.json") == "ok", "site des mises à jour joignable"
        )
        verifier(await joindre(page, "data:text/plain,bonjour") == "ok", "adresse data: lisible")
        texte_lu = await page.evaluate(
            "async () => (await (await fetch(URL.createObjectURL(new Blob(['bonjour'])))).text())"
        )
        verifier(texte_lu == "bonjour", f"adresse blob: lisible : {texte_lu}")

        # ----- PDF : pdf.js et son fil à part
        pdf = base64.b64encode(pdf_pages(2)).decode()
        await page.evaluate(
            """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'deux.pdf', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})}); }""",
            pdf,
        )
        await page.wait_for_function(
            "Object.values(FenDoc.fenetres).some(f => f.documentOuvert.nom === 'deux.pdf' && !!f.panneau.querySelector('canvas'))",
            timeout=15000,
        )
        verifier(
            await page.evaluate("window.__csp") == [], f"PDF : aucune violation : {await page.evaluate('window.__csp')}"
        )
        verifier(not erreurs, f"erreurs JS : {erreurs}")
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
