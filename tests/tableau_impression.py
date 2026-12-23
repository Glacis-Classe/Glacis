"""Tableaux : « Imprimer ou enregistrer en PDF » (barre de menus, à côté de l'enregistrement) ouvre l'impression avec
seulement le tableau, à sa mise en page d'écran, sur une seule page A4 ; le dessin et les cases remplies y sont ; tout
revient comme avant après l'impression. Zone imprimée agrandie (20 novembre 2026) : seul le cadre de ce qui est posé
s'imprime, agrandi jusqu'à remplir la page (marges de 6 mm), en paysage ou en portrait selon sa forme (feuille A4 du
tableau avec lignages : portrait) ; un texte seul au milieu du tableau blanc remplit la page."""

import asyncio, re
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# zone imprimable d'une page A4 paysage avec des marges de 6 mm, en px CSS
PAGE = ((297 - 12) * 96 / 25.4, (210 - 12) * 96 / 25.4)
# ce qui s'imprime : le cadre de la page (body), et ce qui est masqué
MESURE = """(() => { const z = document.body.getBoundingClientRect(), vis = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; };
  return {l:z.width, h:z.height, x:z.left, y:z.top, side:vis('#side'), barre:vis('#top'), dock:vis('#dockDesOutils'), opts:vis('.barreDesTableaux'), cases:[...document.querySelectorAll('#surfaceDuTableau .tableauNumerationNombre input')].map(i => i.value).join(''),
    rem:getComputedStyle(document.documentElement).fontSize}; })()"""


def paysage(pdf):
    boite_page = re.search(rb"/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)", pdf)
    return bool(boite_page) and float(boite_page.group(1)) > float(boite_page.group(2))


async def ouvrir_le_tableau(playwright):
    """Ouvre le tableau et prépare l'impression à observer."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.click('.boutonLateral[data-act="tableau"]')
    await page.wait_for_timeout(500)
    await page.evaluate("Tableau.regler(x => x.type = 'maths'); Tableau.rendre()")
    await page.wait_for_timeout(500)
    await page.evaluate("Tableau.poserNombre(34)")
    await page.wait_for_timeout(300)
    rem = await page.evaluate("getComputedStyle(document.documentElement).fontSize")
    verifier(
        await page.locator("#imprimerLeTableau").count() == 1, "le bouton Imprimer ou PDF est dans la barre de menus"
    )
    verifier(
        await page.evaluate("$('#imprimerLeTableau').closest('#tableauPageActions') !== null"),
        "à côté de l'enregistrement de la séance",
    )
    return navigateur, page, errs, rem


async def verifier_impression_demandee(page, rem):
    """Vérifie que l'impression est demandée et que la page reste dans son état d'impression."""
    # l'impression : la fenêtre du système est remplacée, la page reste dans son état d'impression
    await page.evaluate("window.__imprime = 0; window.print = () => { window.__imprime++; }, 0")
    await page.click("#imprimerLeTableau")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[window.__imprime, document.documentElement.classList.contains('impressionTableau'), +getComputedStyle(document.documentElement).getPropertyValue('--impK')]"
    )
    verifier(
        resultat[0] == 1 and resultat[1] and 0 < resultat[2] <= 3,
        f"impression demandée, page préparée : {resultat}",
    )
    await page.emulate_media(media="print")
    await page.wait_for_timeout(200)
    mesures = await page.evaluate(MESURE)
    verifier(
        not mesures["side"] and not mesures["barre"] and not mesures["dock"] and not mesures["opts"],
        f"seule la zone du tableau s'imprime : {mesures}",
    )
    verifier(
        mesures["l"] <= PAGE[0] + 1
        and mesures["x"] + mesures["l"] <= PAGE[0] + 1
        and mesures["y"] + mesures["h"] <= PAGE[1] + 1,
        f"le tableau tient sur une page A4 paysage : {mesures}",
    )
    verifier(
        mesures["l"] >= PAGE[0] * 0.95 or mesures["h"] >= PAGE[1] * 0.95,
        f"le tableau remplit la page en largeur ou en hauteur : {mesures}",
    )
    verifier(mesures["rem"] == rem, f"la taille de police de l'écran ({rem}) est gardée : {mesures}")
    verifier("34" in mesures["cases"], f"les cases remplies sont imprimées : {mesures}")
    pdf = await page.pdf(path="tableau-impression.pdf", prefer_css_page_size=True, print_background=True)
    verifier(pdf.count(b"/Type /Page") - pdf.count(b"/Type /Pages") == 1, "le PDF du tableau tient sur une seule page")
    verifier(paysage(pdf), "page en paysage pour la Numération")
    await page.emulate_media(media="screen")
    await page.evaluate("dispatchEvent(new Event('afterprint'))")
    await page.wait_for_timeout(200)
    verifier(
        not await page.evaluate("document.documentElement.classList.contains('impressionTableau')"),
        "après l'impression, la page revient comme avant",
    )
    verifier(
        not await page.evaluate("!!document.querySelector('#impPage')"),
        "la règle de page de l'impression est retirée",
    )
    return resultat, mesures, pdf


async def verifier_texte_seul_du_tableau_blanc(page, resultat, mesures):
    """Vérifie qu'un texte seul au milieu du tableau blanc remplit la page."""
    # ---------- tableau blanc : un texte seul au milieu remplit la page ----------
    await page.evaluate(
        "Tableau.regler(x => x.type = 'blanc'); Tableau.rendre(); Tableau.regBlanc(l => { l.push({id:'e1', kind:'texte', police:'script', texte:'Bonjour la classe', taille:3.2, x:.35, y:.4}); }), 0"
    )
    await page.wait_for_timeout(500)
    await page.click("#imprimerLeTableau")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[Tableau._imp.cadre, document.querySelector('#tableauZone').getBoundingClientRect().width, Tableau._imp.k]"
    )
    verifier(
        resultat[0]["w"] < resultat[1] * 0.5 and resultat[2] > 1.2,
        f"seul le cadre du texte s'imprime, agrandi : {resultat}",
    )
    await page.emulate_media(media="print")
    await page.wait_for_timeout(200)
    mesures = await page.evaluate(MESURE)
    verifier(mesures["l"] >= PAGE[0] * 0.95 or mesures["h"] >= PAGE[1] * 0.95, f"le texte remplit la page : {mesures}")
    await page.emulate_media(media="screen")
    await page.evaluate("dispatchEvent(new Event('afterprint'))")
    await page.wait_for_timeout(200)
    # un trait dessiné en bas à droite agrandit le cadre jusqu'à lui
    resultat = await page.evaluate(
        """(() => { const c = Tableau.calques.blanc, x = c.getContext('2d'); x.strokeStyle = '#d23b3b'; x.lineWidth = 8;
      x.beginPath(); x.moveTo(c.width * .8, c.height * .8); x.lineTo(c.width * .85, c.height * .85); x.stroke();
      const z = document.querySelector('#tableauZone').getBoundingClientRect(), k = Tableau.cadreContenu(document.querySelector('#tableauZone'));
      return [k.x + k.w >= z.width * .84, k.y + k.h >= z.height * .84, k.x < z.width * .4]; })()"""
    )
    verifier(resultat == [True, True, True], f"le dessin compte dans le cadre imprimé : {resultat}")
    return mesures


async def verifier_lignages_sur_a4(navigateur, page, errs, mesures, pdf):
    """Vérifie le tableau avec lignages sur une feuille A4 : page en portrait, la feuille la remplit."""
    # ---------- tableau avec lignages sur une feuille A4 : page en portrait, la feuille la remplit ----------
    await page.evaluate("Tableau.regler(x => { x.type = 'lignes'; x.lignes.feuille = 'A4'; }); Tableau.rendre(), 0")
    await page.wait_for_timeout(600)
    await page.click("#imprimerLeTableau")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(
            "[Tableau._imp.portrait, /portrait/.test(document.querySelector('#impPage')?.textContent || '')]"
        )
        == [True, True],
        "feuille A4 : impression en portrait",
    )
    await page.emulate_media(media="print")
    await page.wait_for_timeout(200)
    mesures = await page.evaluate(MESURE)
    verifier(
        mesures["h"] >= PAGE[0] * 0.95 and mesures["y"] + mesures["h"] <= PAGE[0] + 1 and mesures["l"] <= PAGE[1] + 1,
        f"la feuille remplit la page en hauteur : {mesures}",
    )
    pdf = await page.pdf(path="tableau-impression-feuille.pdf", prefer_css_page_size=True, print_background=True)
    verifier(
        pdf.count(b"/Type /Page") - pdf.count(b"/Type /Pages") == 1 and not paysage(pdf),
        "le PDF de la feuille : une page en portrait",
    )
    await page.emulate_media(media="screen")
    await page.evaluate("dispatchEvent(new Event('afterprint'))")
    await page.wait_for_timeout(200)
    await page.evaluate("Tableau.regler(x => { x.lignes.feuille = ''; }), 0")
    verifier(
        await page.evaluate("getComputedStyle(document.querySelector('#side')).display") != "none",
        "la navigation est revenue",
    )
    verifier(not errs, f"erreurs JS : {errs}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie l'impression du tableau : page du système remplacée, tableau blanc, lignages sur feuille A4."""
    async with async_playwright() as playwright:
        navigateur, page, errs, rem = await ouvrir_le_tableau(playwright)
        resultat, mesures, pdf = await verifier_impression_demandee(page, rem)

        mesures = await verifier_texte_seul_du_tableau_blanc(page, resultat, mesures)

        await verifier_lignages_sur_a4(navigateur, page, errs, mesures, pdf)


asyncio.run(main())
