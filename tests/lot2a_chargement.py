"""Lot 2A : pdf.js n'est pas exécuté au démarrage, se charge à la première ouverture d'un PDF ;
la police Marelle (WOFF) est bien chargée et reprise dans les impressions. Dans les deux éditions."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer
from pdf_fixtures import pdf_pages


async def verifier(navigateur, nom, dossier):
    """Vérifie que pdf.js est rangé comme texte au démarrage (non exécuté) et que la police Marelle est bien chargée."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")

    # 1. Au démarrage : bibliothèque PDF rangée comme texte, pas exécutée
    resultat = await page.evaluate(
        "[typeof window.pdfjsLib, !!document.getElementById('bibliothequePdf'), !!document.getElementById('pdfWorker')]"
    )
    assert resultat == ["undefined", True, True], f"démarrage : {resultat}"

    # 2. Première ouverture d'un PDF : chargée, textes retirés de la page, document lisible
    await page.evaluate(
        """async b64 => {
      await FenDoc.ouvrir({type:'doc', nom:'essai.pdf', fichier:new Blob([
        Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], {type:'application/pdf'})});
      window._f = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'essai.pdf');
    }""",
        base64.b64encode(pdf_pages(3)).decode(),
    )
    await page.wait_for_function("_f.pdf && _f.pdf.numPages === 3", timeout=10000)
    resultat = await page.evaluate(
        "async () => [typeof window.pdfjsLib, !!document.getElementById('bibliothequePdf'), !!document.getElementById('pdfWorker'), Pdf.pret, await Pdf.charger(), pdfjsLib.version]"
    )
    assert resultat == ["object", False, False, True, True, "4.10.38"], f"après ouverture : {resultat}"
    # le lecteur a son propre fil (worker), même ouvert depuis le disque : pas d'erreur « importScripts … blob:null »
    resultat = await page.evaluate(
        "[!!pdfjsLib.GlobalWorkerOptions.workerPort, typeof globalThis.pdfjsWorker, JournalErreurs.liste().filter(e => /importScripts/.test(JSON.stringify(e))).length]"
    )
    assert resultat == [True, "undefined", 0], f"fil du lecteur PDF : {resultat}"

    # 2 bis. La bibliothèque qui réécrit un PDF : dormante, puis exécutée comme le fait lecture/pdf-bibliotheque.js ; la
    # politique de contenu de la page la reconnaît à son empreinte
    resultat = await page.evaluate("""async () => {
      const avant = typeof window.EcriturePdf, octets = Uint8Array.from(
        atob(document.getElementById('bibliothequeEcriturePdf').textContent), c => c.charCodeAt(0));
      const texte = await new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      const balise = document.createElement('script');
      balise.textContent = texte; document.head.append(balise); balise.remove();
      return [avant, typeof window.EcriturePdf?.PDFParser];
    }""")
    assert resultat == ["undefined", "function"], f"écriture des PDF : {resultat}"

    # 3. Police Marelle : chargée depuis le WOFF intégré, différente de la police de repli
    resultat = await page.evaluate("""async () => {
      await document.fonts.load('40px Marelle');
      const faces = [...document.fonts].filter(f => f.family.replace(/"/g, '') === 'Marelle');
      const c = document.createElement('canvas').getContext('2d'), mot = 'lune et soleil';
      c.font = '40px Marelle'; const m = c.measureText(mot).width; c.font = '40px serif'; const s = c.measureText(mot).width;
      return [faces.length, faces.map(f => f.status), document.fonts.check('40px Marelle'), Math.abs(m - s) > 1];
    }""")
    assert resultat == [1, ["loaded"], True, True], f"Marelle : {resultat}"
    resultat = await page.evaluate("A4.polices()")
    assert "Marelle" in resultat and "font/woff" in resultat, "impressions : règle de police Marelle absente"
    assert not erreurs, erreurs
    print(f"{nom} : pdf.js à la demande et Marelle en WOFF vérifiés", flush=True)
    await contexte.close()


async def main():
    """Joue le scénario du chargement et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=45)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
