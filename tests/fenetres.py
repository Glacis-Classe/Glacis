"""Fenêtres d'outils minimales et réductibles, témoin des rappels quand le bandeau est rangé, fiches de Préparer enregistrées en PDF."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

MOCK = """window._pdf = null; window.showSaveFilePicker = async o => ({name:o.suggestedName, createWritable:async () => ({write:async b => { window._pdf = b; }, close:async () => {}})}); 0"""


async def verifier_une_fenetre_d_outil(page):
    """Vérifie qu'un outil n'a ni bande de titre ni bouton vert, et qu'on peut le réduire et le fermer."""
    # ---- un outil : pas de bande de titre ni de bouton vert ; réduire / fermer
    # (le Minuteur est dans le gabarit : une vraie ligne d'en-tête avec écrou, réduire et fermer)
    await page.evaluate("OUTILS.find(o => o.id === 'minuteur').ouvrir()")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        """(() => { const p = document.getElementById('panneau-minuteur'), h = p.querySelector('.panneauEntete');
      return [p.classList.contains('mini') && p.classList.contains('gabarit'), !!h.querySelector('.boutonReduirePanneau'), !!h.querySelector('button[title^=Agrandir]'), !!h.querySelector('.boutonReglagesPanneau'), getComputedStyle(h).position]; })()"""
    )
    verifier(
        resultat == [True, True, False, True, "relative"],
        f"fenêtre d'outil du minuteur dans le gabarit : {resultat}",
    )
    await page.evaluate("Panneaux.fermer('minuteur')")
    await page.wait_for_timeout(400)
    # dans le gabarit (horloge) : une vraie ligne d'en-tête, sous forme de rangée, avec réduire et fermer
    await page.evaluate("OUTILS.find(o => o.id === 'horloge').ouvrir()")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        """(() => { const p = document.getElementById('panneau-horloge'), h = p.querySelector('.panneauEntete');
      return [p.classList.contains('mini') && p.classList.contains('gabarit'), !!h.querySelector('.boutonReduirePanneau'), !!h.querySelector('button[title^=Agrandir]'), !!h.querySelector('.boutonReglagesPanneau'), getComputedStyle(h).position]; })()"""
    )
    verifier(resultat == [True, True, False, True, "relative"], f"fenêtre d'outil dans le gabarit : {resultat}")
    await page.click("#panneau-horloge .boutonReduirePanneau")
    await page.wait_for_timeout(600)
    for vue in ["tab", "rit", "journee"]:
        await page.evaluate(f"afficherVue('{vue}')")
        await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#fenetresReduites .pastilleFenetre').length, getComputedStyle(document.getElementById('panneau-horloge')).display, document.querySelector('#fenetresReduites .pastilleTitre')?.textContent]"
    )
    verifier(
        resultat[0] == 1 and resultat[1] == "none" and resultat[2] == "Horloge",
        f"outil réduit, gardé entre les onglets : {resultat}",
    )


async def verifier_la_reouverture_d_un_outil(page):
    """Vérifie que rouvrir un outil depuis « Outils » le restaure au lieu de le fermer."""
    # rouvrir l'outil depuis « Outils » le restaure au lieu de le fermer
    await page.evaluate("OUTILS.find(o => o.id === 'horloge').ouvrir()")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#fenetresReduites .pastilleFenetre').length, getComputedStyle(document.getElementById('panneau-horloge')).display]"
    )
    verifier(resultat == [0, "flex"], f"outil rouvert : {resultat}")
    await page.click("#panneau-horloge .boutonReduirePanneau")
    await page.wait_for_timeout(600)
    await page.hover("#fenetresReduites .pastilleFenetre")
    await page.click("#fenetresReduites .pastilleFenetre .pastilleFermer")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(
            "!document.getElementById('panneau-horloge') && !document.querySelector('#fenetresReduites .pastilleFenetre')"
        ),
        "fermer depuis la pastille",
    )
    # les autres fenêtres (élèves, réglages…) gardent leur bande de titre
    await page.evaluate("Outils.ouvrir()")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("!document.getElementById('panneau-outils').classList.contains('mini')"),
        "la fenêtre « Outils » garde son titre",
    )
    await page.evaluate("Panneaux.fermer('outils')")

    # ---- rappels : une note du jour → la cloche jaune, toujours visible dans la barre de menus (plus de témoin à part)
    await page.evaluate(
        """Store.set('rappels', {liste:[{id:'n1', type:'note', texte:'Rendre les cahiers', quand:'date', date:'2026-11-05', garder:true}]}); Rappels.maj(true)"""
    )
    await page.mouse.move(900, 600)
    await page.wait_for_timeout(800)
    resultat = await page.evaluate(
        "(() => { const t = document.getElementById('chipRappel'), b = t.getBoundingClientRect(); return [!!t.closest('#top') && b.width > 0, t.className, Math.round(b.top) < 20, t.title.includes('Rendre les cahiers'), getComputedStyle(t).backgroundColor, !!document.getElementById('entRp')]; })()"
    )
    verifier(
        resultat == [True, "note", True, True, "rgb(255, 226, 122)", False],
        f"cloche jaune d'une note, dans la barre de menus : {resultat}",
    )
    await page.evaluate(
        "Store.set('rappels', {liste:[{id:'a1', type:'alarme', texte:'Sortie', quand:'date', date:'2026-11-05', heure:'10:15', avance:0, son:false}]}); Rappels.maj(true)"
    )
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[document.getElementById('chipRappel').className, getComputedStyle(document.getElementById('chipRappel')).animationName]"
    )
    verifier(resultat == ["sonne", "rpClig"], f"cloche rouge clignotante d'une alarme : {resultat}")
    await page.evaluate(
        "Store.set('rappels', {liste:[]}); AccesRapides.fermer(); Rappels.maj(true); document.getElementById('rappelAlerte')?.remove()"
    )


async def verifier_les_pdf_de_preparer(page, errs, navigateur):
    """Vérifie qu'un bouton « PDF » est à côté de chaque « Imprimer » de Préparer, et qu'il donne un vrai PDF."""
    # ---- Préparer : « PDF » à côté de chaque « Imprimer » ; un vrai PDF, page A4
    await page.click('.boutonLateral[data-act="preparer"]')
    await page.wait_for_timeout(400)
    for outil in ["ecriture", "conjugaison"]:
        await page.click(f'[data-outil-preparer="{outil}"]')
        await page.wait_for_timeout(1100)
        await page.evaluate(MOCK)
        verifier(await page.locator("#vuePreparer .boutonSortiePdf").count() >= 1, f"bouton PDF ({outil})")
        await page.locator("#vuePreparer .boutonSortiePdf").last.click()
        for _ in range(30):
            await page.wait_for_timeout(400)
            if await page.evaluate("!!window._pdf"):
                break
        resultat = await page.evaluate(
            """(async () => { const b = window._pdf; if (!b) return null; const u = new Uint8Array(await b.arrayBuffer());
        const doc = await Pdf.ouvrir(u.buffer.slice(0)), v = (await doc.getPage(1)).getViewport({scale:1});
        return [new TextDecoder().decode(u.slice(0, 5)), doc.numPages, Math.round(v.width), Math.round(v.height)]; })()"""
        )
        verifier(
            bool(resultat)
            and resultat[0] == "%PDF-"
            and resultat[1] >= 1
            and 594 <= resultat[2] <= 596
            and 841 <= resultat[3] <= 843,
            f"PDF {outil} : {resultat}",
        )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios des fenêtres d'outils."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")

        await verifier_une_fenetre_d_outil(page)
        await verifier_la_reouverture_d_un_outil(page)
        await verifier_les_pdf_de_preparer(page, errs, navigateur)


asyncio.run(main())
