"""Syllabaire (Tableau › Lecture, décision du 3 décembre 2026) : choix « Texte · Syllabaire » ; sans graphème
étudié, une invitation à les cocher ; fenêtre des graphèmes (puces, « Cocher jusqu'à ») qui écrit la liste commune de
la classe (reglages/graphemes-etudies.json) ; classeur (bas d'une page : avancer, haut : revenir, onglet, flèches),
avertissement pour une syllabe pas encore lisible ; hasard qui ne tire que des syllabes lisibles, en CV et en CVC ;
défilé et son compteur ; « Une minute » : élève, chronomètre, erreurs, dernière syllabe, mesure rangée dans la
fluence (unite « syllabes ») et visible dans ses résultats ; retour au texte ; rien ne déborde à 1366 × 768."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

GRAPHEMES = "[...document.querySelectorAll('#syClasseur .syGraphe')].map(g => g.textContent).join('')"


async def ouvrir_syllabaire(navigateur):
    """Glacis au tableau Lecture, affichage Syllabaire, avec trois élèves fictifs."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url())
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate(
        "document.querySelectorAll('.toast,.dlgFond').forEach(t => t.remove()); Store.set('eleves', {...Store.get('eleves'), liste: ['Lina', 'Noé', 'Sami']}); afficherVue('tab')"
    )
    await page.evaluate("Tableau.regler(x => x.type = 'lecture'); Tableau.rendre()")
    await page.wait_for_selector("[data-lecture-affichage=syllabaire]")
    await page.click("[data-lecture-affichage=syllabaire]")
    await page.wait_for_timeout(300)
    return page, erreurs


async def graphemes_etudies(page):
    """Sans graphème coché : l'invitation ; puis la fenêtre des graphèmes écrit la liste commune."""
    verifier(await page.locator("#syChoisir").count() == 1, "sans graphème étudié : bouton « Graphèmes étudiés… »")
    verifier(await page.evaluate("Lecture.actions()") == [], "sans graphème : rien dans le dock")
    await page.click("#syChoisir")
    await page.wait_for_selector(".syDialogue")
    await page.select_option("#syJusqua", label="f")  # a, é, i, y, o, u, l, r, f
    await page.wait_for_timeout(200)
    coches = await page.evaluate("Store.get('graphemes').coches")
    verifier(coches == ["a", "é", "i", "y", "o", "u", "l", "r", "f"], f"cocher jusqu'à « f » : {coches}")
    await page.click(".syPuce[data-cle='y']")
    await page.click(".syPuce[data-cle='c']")
    await page.wait_for_timeout(200)
    coches = await page.evaluate("Store.get('graphemes').coches")
    verifier("y" not in coches and "c" in coches, f"une puce coche ou décoche : {coches}")
    verifier(await page.locator(".syPuce[data-cle='c'][aria-pressed=true]").count() == 1, "la puce cochée est allumée")
    await page.click(".syDialogue [data-annuler]")
    await page.wait_for_timeout(200)


async def classeur(page):
    """Le classeur : bas d'une page pour avancer, haut pour revenir, onglets, flèches, avertissement."""
    verifier(await page.evaluate(GRAPHEMES) == "la", f"CV au départ : {await page.evaluate(GRAPHEMES)}")
    voyelle = page.locator(".syPage[data-rang='1']")
    cadre = await voyelle.bounding_box()
    await page.mouse.click(cadre["x"] + cadre["width"] / 2, cadre["y"] + cadre["height"] * 0.8)
    await page.wait_for_timeout(200)
    verifier(await page.evaluate(GRAPHEMES) == "lé", f"bas de la page : avancer ({await page.evaluate(GRAPHEMES)})")
    await page.mouse.click(cadre["x"] + cadre["width"] / 2, cadre["y"] + cadre["height"] * 0.2)
    await page.wait_for_timeout(200)
    verifier(await page.evaluate(GRAPHEMES) == "la", "haut de la page : revenir")
    await voyelle.focus()
    await page.keyboard.press("ArrowDown")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate(GRAPHEMES) == "lé", "flèche bas sur un volet : avancer")
    await page.click(".syOnglet[data-rang='0'][data-graphe='c']")
    await page.click(".syOnglet[data-rang='1'][data-graphe='i']")
    await page.wait_for_timeout(200)
    avertissement = await page.text_content("#syAvertissement")
    verifier("se lit [s]" in avertissement, f"« ci » signalé dans le classeur : {avertissement!r}")
    verifier(
        await page.evaluate("[...document.querySelectorAll('.syGraphe')].map(g => g.className)")
        == ["syGraphe syConsonne", "syGraphe syVoyelle"],
        "consonne et voyelle en couleur",
    )
    largeur = await page.evaluate(
        "[document.querySelector('#tbFond').scrollWidth, document.querySelector('#tbFond').clientWidth]"
    )
    verifier(largeur[0] <= largeur[1] + 1, f"rien ne déborde en largeur : {largeur}")


async def hasard_et_defile(page):
    """Le dé ne tire que des syllabes lisibles (CV puis CVC) ; le défilé compte les syllabes."""
    await page.click("[data-sym=hasard]")
    await page.wait_for_timeout(300)
    for forme in ("CV", "CVC"):
        await page.click(f"[data-syf={forme}]")
        await page.wait_for_timeout(300)
        for _ in range(12):
            await page.evaluate("Syllabaire.tirer()")
            await page.wait_for_timeout(120)
            raison = await page.evaluate("Syllabaire.raison(Syllabaire.graphemesAffiches())")
            verifier(raison == "", f"{forme} tirée lisible ({await page.evaluate(GRAPHEMES)} : {raison})")
    verifier("acSyTirer" in await page.evaluate("Lecture.actions().map(a => a.id)"), "dock : « Tirer une syllabe »")
    await page.click("[data-sym=defile]")
    await page.wait_for_timeout(300)
    await page.select_option("#syTempo", "1")
    await page.evaluate("Syllabaire.basculerDefile()")
    await page.wait_for_timeout(2300)
    await page.evaluate("Syllabaire.basculerDefile()")
    compteur = await page.evaluate("Syllabaire.compteur")
    verifier(compteur >= 2, f"défilé : des syllabes comptées ({compteur})")


async def une_minute(page):
    """Une minute : élève, chronomètre, erreur, dernière syllabe, mesure rangée dans la fluence et ses résultats."""
    await page.click("[data-sym=minute]")
    await page.wait_for_selector("#syGrille .syCase")
    verifier(await page.locator("#syGrille .syCase").count() == 48, "une grille de 48 syllabes")
    await page.select_option("#syEleve", "Noé")
    await page.evaluate("Minute.commencer()")
    await page.click("#syGrille .syCase[data-rang='2']")
    await page.wait_for_timeout(1200)
    await page.evaluate("Minute.arreter()")
    await page.click("#syGrille .syCase[data-rang='9']")
    texte = await page.text_content("#syConsigne")
    verifier("10 syllabes lues, 1 erreur" in texte, f"le résultat : {texte!r}")
    verifier("acSyEnr" in await page.evaluate("Lecture.actions().map(a => a.id)"), "dock : « Enregistrer pour Noé »")
    await page.evaluate("Minute.enregistrer()")
    mesure = await page.evaluate("Store.get('fluence').mesures.at(-1)")
    verifier(
        mesure["eleve"] == "Noé" and mesure["unite"] == "syllabes" and mesure["mots"] == 10 and mesure["erreurs"] == 1,
        f"mesure rangée dans la fluence : {mesure}",
    )
    await page.evaluate("Fluence.resultats(), 0")
    await page.wait_for_selector(".fluSyl")
    verifier("syllabes" in await page.text_content(".fluSyl"), "résultats de fluence : la ligne des syllabes")
    await page.click(".fenetreDialogue [data-annuler]")


async def retour_au_texte(page):
    """Le choix « Texte » rend le tableau Lecture d'avant."""
    await page.click("[data-lecture-affichage=texte]")
    await page.wait_for_timeout(300)
    verifier(await page.locator("#syClasseur, #syGrille").count() == 0, "Texte : plus de syllabaire")
    verifier(
        await page.locator("#lectureCouleurs").count() == 1, "Texte : les options de la lecture en couleur reviennent"
    )


async def main():
    """Ouvre le syllabaire à 1366 × 768 et joue les étapes l'une après l'autre."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir_syllabaire(navigateur)
        await graphemes_etudies(page)
        await classeur(page)
        await hasard_et_defile(page)
        await une_minute(page)
        await retour_au_texte(page)
        verifier(not erreurs, f"erreurs de page : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune" if not erreurs else f"erreurs: {len(erreurs)}")


asyncio.run(main())
