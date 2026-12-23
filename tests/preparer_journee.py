"""Préparer › Journée : vue, jour et bilan à l'ouverture ; le focus reste après Tab quand on écrit un contenu et le contenu est
enregistré ; source affichée ; jour passé (bilan visible) ; semaine ; type enregistré, jeudi non préparé / préparé ; aperçu,
passage à la suite, retour ; bouton « Autre jour ». Échec sur une erreur de la page."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS

ADRESSE = url()
EDT = json.load(open(FICHIERS / "edt-exemple.json"))


async def verifier_la_journee_a_preparer(page):
    """Vérifie la préparation d'une journée : on écrit un contenu et Tab passe au suivant sans perdre le focus."""
    await page.wait_for_timeout(800)
    await page.evaluate(
        "e => { const x = structuredClone(Store.get('edt')); x.jours = e.jours; Store.set('edt', x); document.querySelectorAll('.toast').forEach(t=>t.remove()); }",
        EDT,
    )
    await page.click('.boutonLateral[data-act="preparer"]')
    await page.wait_for_timeout(500)
    print(
        "vue:",
        await page.evaluate("vue"),
        "| jour:",
        await page.evaluate("$('#apresClassePreparation h2')?.textContent.trim()"),
        "| bilan:",
        await page.evaluate("!!$('#apresClasseBilan')"),
    )
    # écrire un contenu, Tab vers le suivant : le focus doit rester
    contenu = page.locator("#apresClassePreparation .ligneJour.ligneDePreparation").nth(2).locator(".journeeContenu")
    await contenu.click()
    await contenu.type("Son [ou] : album")
    await page.keyboard.press("Tab")
    await page.wait_for_timeout(300)
    print(
        "focus après Tab:",
        await page.evaluate("document.activeElement.className"),
        "| enregistré:",
        await page.evaluate("creneaux(new Date(2026,10,5))[2].contenu"),
    )
    await page.click("body", position={"x": 5, "y": 1070})
    await page.wait_for_timeout(300)
    print("source:", await page.evaluate("$('#apresClassePreparation .journeeSource')?.textContent.slice(0,40)"))
    await page.screenshot(path="jour.png")


async def verifier_un_jour_passe(page):
    """Vérifie qu'un jour passé affiche son bilan."""
    # jour passé : bilan visible
    await page.click("[data-jour-preparation='-1']")
    await page.wait_for_timeout(400)
    print(
        "jour -1:",
        await page.evaluate("$('#apresClassePreparation h2')?.textContent.trim()"),
        "| bilan:",
        await page.evaluate("!!$('#apresClasseBilan')"),
    )
    await page.click("[data-onglet-journee='semaine']")
    await page.wait_for_timeout(300)
    print(
        "semaine:",
        await page.evaluate("[...document.querySelectorAll('#egSem .grilleJourEntete b')].map(x=>x.textContent)"),
        await page.evaluate("[...document.querySelectorAll('.preparerSource')].map(x=>x.textContent)"),
    )
    await page.screenshot(path="semaine.png")
    await page.click("[data-onglet-journee='type']")
    await page.wait_for_timeout(400)
    await page.evaluate("Code.exiger = async () => true")
    await page.click('#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte[data-carte-rang="1"]')
    await page.wait_for_timeout(250)
    await page.fill("#panneauEdit #grilleTitre", "Calcul mental flash")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(300)
    await page.keyboard.press("Escape")
    await page.screenshot(path="type.png")
    print(
        "type enregistré:",
        await page.evaluate("Store.get('edt').jours.jeudi[1].titre"),
        "| jeudi 12 (non préparé):",
        await page.evaluate("creneaux(new Date(2026,10,12))[1].titre"),
        "| jeudi 5 (préparé):",
        await page.evaluate("creneaux(new Date(2026,10,5))[1].titre"),
    )


async def verifier_l_apercu(page, errs, navigateur):
    """Vérifie l'aperçu de la journée, puis qu'aucune erreur n'est apparue."""
    # aperçu
    await page.evaluate("Apercu.ouvrir(new Date(2026,10,6))")
    await page.wait_for_timeout(400)
    print(
        "aperçu:",
        await page.evaluate(
            "[vue, $('#friseTitre').textContent, $('#nowEtiq').textContent, $('#nowTitre').textContent]"
        ),
    )
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(200)
    print(
        "après suivante:",
        await page.evaluate("[$('#nowTitre').textContent, Apercu.i, JSON.stringify(jour().deroule||{})]"),
    )
    await page.screenshot(path="apercu.png")
    await page.click('[data-pas-apercu="x"]')
    await page.wait_for_timeout(300)
    print(
        "quitté:",
        await page.evaluate(
            "[$('#friseTitre').textContent, $('#nowTitre').textContent, $('#vueJournee').classList.contains('apercu')]"
        ),
    )
    print("bouton Autre jour:", await page.evaluate("!!$('#boutonApercuJournee')"))
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios de la préparation de la journée."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(ADRESSE + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await verifier_la_journee_a_preparer(page)
        await verifier_un_jour_passe(page)
        await verifier_l_apercu(page, errs, navigateur)


asyncio.run(main())
