"""Noter une activité depuis l'Accueil : la flèche à côté de « Valider », l'activité dépliée dans la Journée, au clic, au clavier et au doigt ;
rien ne se note en aperçu d'un autre jour ; pas de statut sur une récréation."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

FLECHE = "#nowBtns .noterAutrement"
RANG_EN_COURS = "etatJournee().i"
TITRES = "['Faite', 'Faite en partie', 'À revoir', 'Pas faite']"


async def ouvrir(navigateur, erreurs, quand, **options):
    """Ouvre Glacis à l'heure donnée et rend la page, sans message à l'écran."""
    page = await (await navigateur.new_context(**({"viewport": {"width": 1366, "height": 768}} | options))).new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=" + quand)
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    return page


async def statut_de(page, rang):
    """Le statut noté d'une activité, une fois la journée redessinée."""
    await page.wait_for_timeout(300)
    return await page.evaluate(f"Deroule.entree({rang})?.statut ?? null")


async def controler_la_fleche_de_valider(page):
    """La flèche ouvre quatre statuts ; en choisir un le note et passe à la suite ; un second clic, ou Échap, referme sans rien noter."""
    rang = await page.evaluate(RANG_EN_COURS)
    await page.click(FLECHE)
    noms = await page.evaluate(
        "[...document.querySelectorAll('.menuActivite .choixDeStatut b')].map(b => b.textContent)"
    )
    verifier(noms == await page.evaluate(TITRES), f"quatre statuts à choisir : {noms}")
    place = await page.evaluate(
        "(() => { const m = document.querySelector('.menuActivite').getBoundingClientRect(), b = document.querySelector('#nowBtns .noterAutrement').getBoundingClientRect(); return [m.left >= 0 && m.top >= 0 && m.right <= innerWidth && m.bottom <= innerHeight, m.bottom <= b.top || m.top >= b.bottom]; })()"
    )
    verifier(place == [True, True], f"menu entier dans l'écran, sans cacher la flèche : {place}")
    await page.click(FLECHE)
    await page.wait_for_timeout(200)
    verifier(await page.locator(".menuActivite").count() == 0, "un second clic sur la flèche referme le menu")
    await page.click(FLECHE)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(".menuActivite").count() == 0 and await statut_de(page, rang) is None,
        "Échap referme sans rien noter",
    )
    for statut in ("partiel", "revoir", "nonfait"):
        rang = await page.evaluate(RANG_EN_COURS)
        await page.click(FLECHE)
        await page.click(f'.menuActivite [data-statut="{statut}"]')
        verifier(await statut_de(page, rang) == statut, f"noté « {statut} »")
        verifier(await page.evaluate(RANG_EN_COURS) > rang, f"« {statut} » : la journée passe à la suite")
        # une récréation n'a rien à noter : la suite commence tout de suite
        if await page.evaluate("etatJournee().plan[etatJournee().i].type") == "pause":
            verifier(await page.locator(FLECHE).count() == 0, "pas de flèche pendant une récréation")
            await page.click("#nowBtns .btn.actionPrincipale")
            await page.wait_for_timeout(300)


async def controler_le_clavier(page):
    """Au clavier : la flèche, ↓ et Entrée notent ; le focus revient sur la flèche ; Entrée sur une ligne ouvre son menu."""
    rang = await page.evaluate(RANG_EN_COURS)
    await page.focus(FLECHE)
    await page.keyboard.press("Enter")
    for touche, attendu in (
        ("ArrowDown", "partiel"),
        ("End", "nonfait"),
        ("ArrowDown", "fait"),
        ("ArrowUp", "nonfait"),
        ("Home", "fait"),
    ):
        await page.keyboard.press(touche)
        vise = await page.evaluate("document.activeElement.dataset.statut")
        verifier(vise == attendu, f"touche {touche} : {vise}")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Enter")
    verifier(await statut_de(page, rang) == "partiel", "Entrée note le statut visé")
    verifier(
        await page.evaluate("document.activeElement.classList.contains('noterAutrement')"),
        "le focus revient sur la flèche",
    )
    await page.focus(f'#rows [data-rang="{rang}"] .ouvrirLaCellule')
    await page.keyboard.press("Enter")
    donne = await page.evaluate("$('#rows .statutAChoisir[aria-pressed=\"true\"]')?.dataset.statut")
    verifier(donne == "partiel", f"une activité dépliée : le statut déjà donné est enfoncé ({donne})")
    await page.focus('#rows .statutAChoisir[data-statut="revoir"]')
    await page.keyboard.press("Enter")
    verifier(await statut_de(page, rang) == "revoir", "un autre choix remplace le statut")
    verifier(
        await page.evaluate("document.activeElement.closest('[data-rang]')?.dataset.rang") == str(rang),
        "le focus revient sur l'activité",
    )


async def controler_une_activite_depliee(page):
    """Une activité dépliée : passée ou à venir, elle se note sans déplacer la journée ; le même choix retire son statut."""
    en_cours = await page.evaluate(RANG_EN_COURS)
    ligne = page.locator('#rows .celluleDeLaJournee[data-rang="0"]')
    await ligne.locator(".titreDActivite").click()
    await page.click('#rows .statutAChoisir[data-statut="nonfait"]')
    verifier(await statut_de(page, 0) == "nonfait", "une activité passée se note une fois dépliée")
    verifier(await page.locator("#rows .activiteDepliee").count() == 0, "l'activité notée se referme")
    verifier(await page.evaluate(RANG_EN_COURS) == en_cours, "l'activité en cours ne change pas")
    dessin = await ligne.locator(".caseDeLigneFaite i svg").count()
    verifier(dessin == 1, "le signe du statut est dessiné sur la case")
    await ligne.locator(".titreDActivite").click()
    await page.click('#rows .statutAChoisir[data-statut="nonfait"]')
    verifier(await statut_de(page, 0) is None, "toucher le choix enfoncé retire le statut")
    pause = await page.evaluate("etatJournee().plan.findIndex(creneau => creneau.type === 'pause')")
    await page.locator(f'#rows [data-rang="{pause}"] .ouvrirLaCellule').click()
    gestes = await page.locator("#rows .gestesDeLActivite button").all_inner_texts()
    verifier(
        gestes == ["C'est l'activité en cours", "Ouvrir dans Préparer"],
        f"une récréation : rien à noter, en faire l'activité en cours, ou l'ouvrir dans Préparer ({gestes})",
    )
    await page.locator('#rows [data-rang="1"] .ouvrirLaCellule').click()
    verifier(await page.locator("#rows .activiteDepliee").count() == 1, "une seule activité dépliée à la fois")
    await page.get_by_role("button", name="C'est l'activité en cours").click()
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(RANG_EN_COURS) == 1, "« C'est l'activité en cours » y ramène la journée")
    await page.evaluate("Apercu.ouvrir(new Date(2026, 10, 6))")
    await page.wait_for_timeout(300)
    verifier(await page.locator(FLECHE).count() == 0, "aperçu d'un autre jour : pas de flèche, rien ne se note")
    await page.evaluate("Apercu.fermer()")


async def controler_au_doigt(page):
    """Tablette : la flèche et les lignes du menu se touchent sans viser (au moins 44 px), et un toucher note."""
    rang = await page.evaluate(RANG_EN_COURS)
    boite = await page.locator(FLECHE).bounding_box()
    verifier(boite["height"] >= 44 and boite["width"] >= 40, f"flèche assez grande pour le doigt : {boite}")
    await page.tap(FLECHE)
    await page.wait_for_timeout(300)
    hauteurs = await page.evaluate(
        "[...document.querySelectorAll('.menuActivite .ligneDeMenu')].map(x => x.offsetHeight)"
    )
    verifier(min(hauteurs) >= 44, f"lignes assez hautes pour le doigt : {hauteurs}")
    await page.screenshot(path="journee-noter-tablette.png")
    await page.tap('.menuActivite [data-statut="revoir"]')
    verifier(await statut_de(page, rang) == "revoir", "un toucher note l'activité")


async def main():
    """Lance le navigateur et note des activités de toutes les façons proposées sur l'Accueil."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await ouvrir(navigateur, erreurs, "2026-11-05T09:20")
        await controler_la_fleche_de_valider(page)
        await controler_le_clavier(page)
        page = await ouvrir(navigateur, erreurs, "2026-11-05T11:05")
        await controler_une_activite_depliee(page)
        tablette = {"viewport": {"width": 820, "height": 1180}, "has_touch": True}
        page = await ouvrir(navigateur, erreurs, "2026-11-05T09:20", **tablette)
        await controler_au_doigt(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
