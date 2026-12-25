"""Journée, à trois moments : 10 h 40 (boutons de la frise, menu d'une activité, passage à la suivante), 17 h 05 (journée
terminée : bilan et préparation du soir dans Préparer, report d'une activité partielle, « tout fait ») et un samedi
(journée sans classe). Relève l'état affiché ; échec seulement sur une erreur de la page (« erreurs: aucune »)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ADRESSE = url()


async def ouvrir(navigateur, temps):
    """Ouvre la page de l'appli à l'heure donnée et clique sur « Commencer » ; rend la page et les erreurs."""
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=" + temps)
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    return page, errs


async def main():
    """Lance le navigateur et vérifie la Journée avant et après la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        toutes_erreurs = []
        page, errs = await ouvrir(navigateur, "2026-11-05T10:40")
        toutes_erreurs += errs
        print(
            "boutons frise visibles:",
            await page.evaluate(
                "[...document.querySelectorAll('#friseJournee .friseBas button')].filter(bouton => bouton.offsetParent).map(bouton => bouton.ariaLabel || bouton.textContent)"
            ),
        )
        await page.locator("#rows .ouvrirLaCellule").nth(2).click()
        await page.wait_for_timeout(200)
        print("activité dépliée:", await page.evaluate("$('#rows .activiteDepliee').innerText.replace(/\\n/g,' | ')"))
        await page.locator("#rows .ouvrirLaCellule").nth(2).click()
        await page.mouse.click(5, 1070)
        await page.click("#nowBtns .btn.actionPrincipale")
        await page.wait_for_timeout(300)
        print("suivante:", await page.evaluate("(({i,ih,force})=>({i,ih,force}))(etatJournee())"))
        page, errs = await ouvrir(navigateur, "2026-11-05T17:05")
        toutes_erreurs += errs
        print(
            "17:05 journée:",
            await page.evaluate(
                "[etatJournee().type, $('#vueJournee').classList.contains('modeApres'), $('#friseTitre').textContent, $('#nowTitre').textContent, $('#nowHint').textContent]"
            ),
        )
        await page.screenshot(path="apres_journee.png")
        await page.click('.boutonLateral[data-act="preparer"]')
        await page.wait_for_timeout(600)
        print(
            "préparer:",
            await page.evaluate(
                "[$('#apresClasseBilan h2')?.textContent, $('#apresClassePreparation h2')?.textContent.trim()]"
            ),
        )
        await page.click("#preparerBilanBascule")
        ligne_du_bilan = page.locator("#apresClasseBilan .ligneJour").nth(2)
        await ligne_du_bilan.locator("[data-statut-seance=partiel]").click()
        await page.wait_for_timeout(400)
        ligne_du_bilan = page.locator("#apresClasseBilan .ligneJour").nth(2)
        await ligne_du_bilan.locator("[data-rep]").click()
        await page.wait_for_timeout(300)
        print(
            "report proposé:",
            await page.evaluate("[$('#jourReport').value, $('#reportJourneeCreneau').selectedOptions[0]?.textContent]"),
        )
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(500)
        print(
            "après report:", await page.locator("#apresClasseBilan .journeeReport").count(), await page.evaluate("vue")
        )
        await page.click("#apresClasseToutRenseigner")
        await page.wait_for_timeout(400)
        print("tout fait:", await page.inner_text("#apresClasseBilan .journeeEntete .small"))
        await page.screenshot(path="apres_prep.png")
        page, errs = await ouvrir(navigateur, "2026-11-07T10:00")
        toutes_erreurs += errs
        print("samedi journée:", await page.evaluate("[etatJournee().type, $('#friseTitre').textContent]"))
        await page.click('.boutonLateral[data-act="preparer"]')
        await page.wait_for_timeout(600)
        print(
            "samedi préparer:",
            await page.evaluate(
                "[$('#apresClasseBilan h2')?.textContent, $('#apresClassePreparation h2')?.textContent.trim()]"
            ),
        )
        print("erreurs:", toutes_erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
