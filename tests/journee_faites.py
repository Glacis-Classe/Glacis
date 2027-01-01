"""Journée : une case « faite » par activité, le même statut que le bilan, et le rapport du jour (et de la semaine) qui en tient compte."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


def cellule(page, rang):
    """L'activité de ce rang dans le widget Journée."""
    return page.locator(f'#rows .celluleDeLaJournee[data-rang="{rang}"]')


async def rangs_montres(page, selecteur):
    """Les rangs de la demi-journée montrée dont l'activité contient ce sélecteur."""
    return await page.evaluate(
        "selecteur => [...document.querySelectorAll('#rows .celluleDeLaJournee')].filter(cellule => cellule.querySelector(selecteur)).map(cellule => +cellule.dataset.rang)",
        selecteur,
    )


async def controler_une_case_par_activite(page):
    """Une case par activité du matin puis de l'après-midi, pas sur les récréations."""
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    creneaux = await page.evaluate("etatJournee().plan.map(s => s.type)")
    acts = [i for i, type_creneau in enumerate(creneaux) if type_creneau != "pause"]
    matin = await rangs_montres(page, ".caseDeLigneFaite")
    await page.click("#rows .autreDemiJournee")
    apres_midi = await rangs_montres(page, ".caseDeLigneFaite")
    await page.click("#rows .autreDemiJournee")
    verifier(
        matin and apres_midi and matin + apres_midi == acts,
        f"une case par activité, pas sur les récréations : {matin} puis {apres_midi}, attendu {acts}",
    )
    # cocher la 1re activité : statut « fait », comme dans le bilan
    premiere_activite, deuxieme_activite, troisieme_activite = acts[0], acts[1], acts[2]
    await cellule(page, premiere_activite).locator(".caseDeLigneFaite").click()
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(f"Deroule.entree({premiere_activite})?.statut") == "fait", "cocher = activité faite")
    verifier(await page.locator("#rows .activiteDepliee").count() == 0, "cocher ne déplie pas l'activité")
    verifier(
        await cellule(page, premiere_activite).locator(".caseDeLigneFaite input").is_checked(),
        "la case reste cochée après le rendu",
    )
    # décocher
    await cellule(page, premiere_activite).locator(".caseDeLigneFaite").click()
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(f"Deroule.entree({premiere_activite})?.statut") is None, "décocher = plus de statut")
    # statuts posés ailleurs (menu, bilan) : la case les montre
    await page.evaluate(
        f"(() => {{ const sl = etatJournee().plan; Deroule.statut({premiere_activite}, sl[{premiere_activite}], 'fait'); Deroule.statut({deuxieme_activite}, sl[{deuxieme_activite}], 'partiel'); Deroule.statut({troisieme_activite}, sl[{troisieme_activite}], 'nonfait'); }})()"
    )
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        f"[{premiere_activite},{deuxieme_activite},{troisieme_activite}].map(i => {{ const c = document.querySelector('#rows [data-rang=\"' + i + '\"] .caseDeLigneFaite'); return [c.className, c.querySelector('input').checked, c.querySelector('input').indeterminate]; }})"
    )
    verifier(
        resultat[0][1]
        and "partiel" in resultat[1][0]
        and resultat[1][2]
        and "nonfait" in resultat[2][0]
        and not resultat[2][1],
        f"cases : faite, en partie, pas faite : {resultat}",
    )
    await page.evaluate(
        f"(() => {{ const sl = etatJournee().plan; const j = structuredClone(jour()); j.deroule.journal.find(x => x.i === {troisieme_activite}).note = 'Revoir le son [ch]'; Store.set(Store.cleJour(), j); rendreJournee(true); }})()"
    )
    return acts, deuxieme_activite


async def controler_la_lecture_du_rapport(page, acts):
    """Le rapport ouvert garde la hauteur de lecture : rien ne se redessine sans changement, une case cochée non plus ne ramène en haut."""
    zone = "document.querySelector('#panneau-rapportjour .texteRapport')"
    # une fenêtre basse, pour que le rapport défile
    await page.evaluate(
        f"(() => {{ const zone = {zone}; zone.closest('.panneauEnColonne').style.height = '320px'; zone.scrollTop = 120; window.__zoneLue = zone; }})()"
    )
    verifier(await page.evaluate(f"{zone}.scrollTop") == 120, "le rapport défile")
    await page.wait_for_timeout(2600)  # l'Accueil s'annonce chaque seconde
    verifier(
        await page.evaluate(f"{zone} === window.__zoneLue && {zone}.scrollTop") == 120,
        "sans changement, le rapport ouvert n'est pas redessiné et reste où on le lit",
    )
    # la hauteur du corps est posée sur la fenêtre, qui reste quand le rapport se redessine
    await page.evaluate(
        f"(() => {{ JourneeFaites.corps.style.height = '320px'; {zone}.closest('.panneauEnColonne').style.height = ''; {zone}.scrollTop = 120; }})()"
    )
    avant = await page.evaluate(f"{zone}.scrollTop")
    await page.evaluate(f"document.querySelector('#rows [data-rang=\"{acts[3]}\"] .caseDeLigneFaite input').click()")
    await page.wait_for_timeout(1500)
    verifier(
        "1 activité faite" in await page.locator("#panneau-rapportjour .texteRapport").inner_text(),
        "le rapport suit encore la case décochée",
    )
    apres = await page.evaluate(f"{zone}.scrollTop")
    verifier(avant > 0 and apres == avant, f"redessiné, il garde la hauteur de lecture : {avant} puis {apres}")
    await page.evaluate(f"document.querySelector('#rows [data-rang=\"{acts[3]}\"] .caseDeLigneFaite input').click()")
    await page.wait_for_timeout(800)


async def controler_en_partie_puis_faite(page, acts, deuxieme_activite):
    """Une activité faite en partie : un clic la marque faite."""
    # la case d'une activité en partie : un clic la marque faite
    await cellule(page, deuxieme_activite).locator(".caseDeLigneFaite").click()
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(f"Deroule.entree({deuxieme_activite})?.statut") == "fait", "en partie → faite d'un clic"
    )
    await page.evaluate(f"Deroule.statut({deuxieme_activite}, etatJournee().plan[{deuxieme_activite}], 'partiel')")
    await page.wait_for_timeout(200)
    await page.screenshot(path="journee-cases.png")
    # rapport du jour
    verifier(await page.locator("#btnRapportJour").count() == 1, "bouton Rapport du jour")
    await page.click("#btnRapportJour")
    await page.wait_for_timeout(600)
    txt = await page.evaluate("JourneeFaites.texte(maintenant())")
    n = len(acts)
    verifier(
        f"Bilan : 1 activité faite sur {n} · 1 en partie · 1 pas faite · {n - 3} non cochée" in txt,
        f"bilan du rapport : {txt[:400]}",
    )
    verifier(
        "## Faites en partie : à reprendre" in txt
        and "## Pas faites : à reprendre" in txt
        and "Revoir le son [ch]" in txt,
        "à reprendre et notes dans le rapport",
    )
    verifier(
        await page.locator("#panneau-rapportjour .texteRapport table tr").count() == n + 1,
        "tableau des activités dans la fenêtre",
    )
    # le rapport suit les cases
    await page.evaluate(f"document.querySelector('#rows [data-rang=\"{acts[3]}\"] .caseDeLigneFaite input').click()")
    await page.wait_for_timeout(800)  # la fenêtre du rapport couvre la frise
    verifier(
        "2 activités faites" in await page.locator("#panneau-rapportjour .texteRapport").inner_text(),
        "le rapport ouvert suit la case cochée",
    )
    await page.screenshot(path="rapport-jour.png")
    await controler_la_lecture_du_rapport(page, acts)
    # rapport de la semaine : mêmes comptes
    sem = await page.evaluate("Rapport.texte(lundiDe(maintenant()))")
    verifier(
        "Activités faites :" in sem and "en partie : 1" in sem and "pas faites : 1" in sem,
        f"rapport de la semaine : {sem[-300:]}",
    )
    # aperçu d'un autre jour : pas de case
    await page.evaluate("Apercu.ouvrir(new Date(2026, 10, 6))")
    await page.wait_for_timeout(500)
    verifier(await page.locator("#rows .caseDeLigneFaite").count() == 0, "pas de case dans l'aperçu d'un autre jour")
    await page.evaluate("Apercu.fermer()")
    await page.wait_for_timeout(300)
    verifier(await page.locator("#rows .caseDeLigneFaite").count() > 0, "les cases reviennent")


async def controler_cases_apres_la_classe(navigateur, errs):
    """En fin de journée, on coche encore (bilan), aussi à 1366 × 768."""
    # fin de journée : on coche encore (bilan)
    pg2 = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
    pg2.on("pageerror", lambda e: errs.append(str(e)))
    await pg2.goto(url() + "?t=2026-11-05T17:05")
    await pg2.click("#btnStart")
    await pg2.wait_for_timeout(800)
    verifier(
        await pg2.evaluate("etatJournee().type") == "apres"
        and await pg2.locator("#rows .caseDeLigneFaite").count() > 0,
        "cases aussi après la classe (1366 × 768)",
    )
    resultat = await pg2.evaluate(
        "(() => { const c = document.querySelector('#rows .caseDeLigneFaite').getBoundingClientRect(), h = document.querySelector('#rows .celluleDeLaJournee').getBoundingClientRect(); return c.top >= h.top && c.bottom <= h.bottom && c.left >= h.left; })()"
    )
    verifier(resultat, "la case tient dans son activité")
    await pg2.screenshot(path="journee-cases-1366.png")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie les cases « faites » de la Journée et le rapport qui en tient compte."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = []
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:40")
        acts, deuxieme_activite = await controler_une_case_par_activite(page)
        await controler_en_partie_puis_faite(page, acts, deuxieme_activite)
        await controler_cases_apres_la_classe(navigateur, errs)


asyncio.run(main())
