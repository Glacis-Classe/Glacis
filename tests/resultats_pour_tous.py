"""Résultats, ligne « A pour tous » de la grille : elle remplit les seules cases vides d'une compétence, sans toucher aux notes ni
aux absences, et s'annule exactement.
- Une case changée après le geste, ici ou sur un autre poste, est gardée ; un élève effacé entre-temps ne revient pas.
- L'annulation disparaît quand on change de période, de discipline, d'écran, ou quand Glacis se verrouille.
- Au survol et au clavier, les cases qui vont changer s'annoncent ; le signe suit la notation choisie.
- Le classeur Excel lié reçoit les notes, puis les perd à l'annulation, et ne les ramène pas.
Prénoms fictifs. Voir resultats/resultats-pour-tous.js."""

import asyncio
from playwright.async_api import async_playwright
from classeur_excel import LIRE
from commun import url, lancer, relire, verifier

NOMS = ["Alice", "Bruno", "Chloé", "David", "Emma"]
CODES = "id => NOMS.map(nom => Store.get('resultats').evals[id]?.[nom]?.code || '-').join(' ')".replace(
    "NOMS", str(NOMS)
)
GRILLE = """j => [...document.querySelectorAll(`.resultatsCellule[data-rang-competence="${j}"]`)]
  .map(cellule => cellule.textContent || '-').join(' ')"""
PROMISES = "[...document.querySelectorAll('[data-promis]')].map(cellule => cellule.dataset.promis).join(' ')"
# un autre poste enregistre ce changement (« d » : les résultats du fichier), puis ce poste relit le dossier
AUTRE_POSTE = """async () => { const d = JSON.parse(await Store.lire('resultats/resultats.json', true)); CHANGEMENT;
  await Store.ecrire('resultats/resultats.json', JSON.stringify(d, null, 2)); await Store.relireModifiees(); }"""
ENREGISTRER = "async () => { clearTimeout(Store.minuterie); await Store.vider(); }"


def bouton(competence):
    """Le bouton de la ligne « A pour tous » pour cette compétence."""
    return f'[data-pour-tous="{competence}"]'


async def preparer(page):
    """Cinq élèves, deux compétences de français et une de maths ; la première a déjà PA, NA et une absence."""
    await page.goto(url() + "?t=2026-11-05T17:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate(f"Store.set('eleves', {{liste: {NOMS}, horsTirage: [], niveaux: ['CP']}})")
    await page.evaluate(
        """() => { const jour = '2026-10-01', note = code => ({code, date: jour});
          Store.set('resultats', {...structuredClone(DEFAUTS.resultats), lsu: {nombrePeriodes: 5},
            competences: [{id: 'c1', disc: 'francais', dom: '', lib: 'Lire des syllabes', prog: '', per: []},
              {id: 'c2', disc: 'francais', dom: '', lib: 'Écrire son prénom', prog: '', per: []},
              {id: 'c3', disc: 'maths', dom: '', lib: 'Compter', prog: '', per: []}],
            evals: {c1: {Alice: note('PA'), Chloé: note('NA'), David: note('Abs')}}}); }"""
    )
    await page.evaluate(ENREGISTRER)
    await page.evaluate("Resultats.ouvrir()")
    await page.locator(bouton("c1")).wait_for()


async def verifier_remplir_et_annuler(page):
    """Les cases vides seules reçoivent A, à la date du jour ; l'annulation rend la colonne comme elle était."""
    nom = await page.get_attribute(bouton("c1"), "aria-label")
    verifier(nom == "Mettre A aux 2 cases vides : Lire des syllabes", f"nom lu du bouton : {nom}")
    await page.hover(bouton("c1"))
    verifier(await page.evaluate(PROMISES) == "A A", "au survol, les deux cases vides s'annoncent")
    await page.click(bouton("c1"))
    verifier(await page.evaluate(CODES, "c1") == "PA A NA Abs A", "seules les cases vides sont remplies")
    verifier(await page.evaluate(GRILLE, 0) == "PA A NA Abs A", "la grille le montre")
    verifier(await page.evaluate(PROMISES) == "", "plus rien n'est annoncé après le clic")
    verifier(await page.evaluate(CODES, "c2") == "- - - - -", "la compétence voisine ne change pas")
    dates = await page.evaluate("Object.values(Store.get('resultats').evals.c1).map(note => note.date).sort().join()")
    verifier(dates.count("2026-11-05") == 2 and dates.count("2026-10-01") == 3, f"dates des notes : {dates}")
    verifier((await page.text_content('[data-reussite-synthese="1"]')).strip() == "80 %", "réussite de Bruno refaite")
    nom = await page.get_attribute(bouton("c1"), "aria-label")
    verifier(nom == "Annuler : retirer les 2 A qui viennent d'être posés : Lire des syllabes", f"retour : {nom}")
    await page.click(bouton("c1"))
    verifier(await page.evaluate(CODES, "c1") == "PA - NA Abs -", "l'annulation ne retire que les A de ce geste")
    await page.dblclick(bouton("c1"))
    verifier(await page.evaluate(CODES, "c1") == "PA A NA Abs A", "un double clic remplit, sans se défaire aussitôt")
    await page.click('.resultatsCellule[data-rang-eleve="1"][data-rang-competence="0"]')
    await page.click(bouton("c1"))
    verifier(await page.evaluate(CODES, "c1") == "PA PA NA Abs -", "une case changée après le geste est gardée")


async def verifier_le_clavier(page):
    """Au clavier : le bouton annonce, Entrée remplit, le curseur y reste et Entrée annule."""
    await page.mouse.move(5, 5)
    await page.focus('.resultatsCellule[data-rang-eleve="0"][data-rang-competence="0"]')
    await page.keyboard.press("Shift+Tab")
    while await page.evaluate("document.activeElement.dataset.pourTous") != "c2":
        await page.keyboard.press("Shift+Tab")
    verifier(await page.evaluate(PROMISES) == "A A A A A", "le curseur du clavier annonce les cases vides")
    await page.keyboard.press("Enter")
    verifier(await page.evaluate(CODES, "c2") == "A A A A A", "Entrée remplit la colonne")
    verifier(await page.evaluate("document.activeElement.dataset.pourTous") == "c2", "le curseur reste sur le bouton")
    await page.keyboard.press("Enter")
    verifier(await page.evaluate(CODES, "c2") == "- - - - -", "Entrée annule")


async def verifier_la_fin_de_l_annulation(page):
    """Changer de période, de discipline, de mode ou d'écran oublie le geste ; une colonne pleine n'a alors plus de bouton."""
    for quoi, geste in {
        "une autre période": "document.querySelector('[data-per=\"1\"]').click(); document.querySelector('[data-per=\"0\"]').click()",
        "une autre discipline": "document.querySelector('[data-disc=\"maths\"]').click(); document.querySelector('[data-disc=\"francais\"]').click()",
        "Organiser": "document.querySelector('[data-mode=\"org\"]').click(); document.querySelector('[data-mode=\"eval\"]').click()",
        "l'Accueil": "afficherVue('journee'); afficherVue('res')",
    }.items():
        await page.click(bouton("c2"))
        verifier(await page.locator(bouton("c2")).is_visible(), f"{quoi} : l'annulation est proposée avant")
        await page.evaluate("() => { GESTE }".replace("GESTE", geste))
        verifier(not await page.locator(bouton("c2")).is_visible(), f"{quoi} : plus de bouton sur la colonne pleine")
        await page.evaluate("() => { delete Resultats.donnees().evals.c2; Resultats.ecrire(); Resultats.rendre(); }")


async def verifier_l_autre_poste(page):
    """L'autre poste change une note et efface un élève : l'annulation garde la note et ne ramène personne."""
    await page.click(bouton("c2"))
    await page.evaluate(ENREGISTRER)
    changement = "d.evals.c2.Bruno = {code: 'NA', date: '2026-11-05'}; delete d.evals.c2.Emma"
    await page.evaluate(AUTRE_POSTE.replace("CHANGEMENT", changement))
    await page.evaluate(f"Store.set('eleves', {{...Store.get('eleves'), liste: {NOMS[:4]}}})")
    await page.mouse.move(5, 5)
    await page.click(".resultatsLegende")
    grille = await relire(lambda: page.evaluate(GRILLE, 1), lambda texte: texte == "A NA A A")
    verifier(grille == "A NA A A", f"la grille suit l'autre poste ({grille})")
    await page.click(bouton("c2"))
    verifier(await page.evaluate(CODES, "c2") == "- NA - - -", "la note de l'autre poste reste, les A partent")
    await page.evaluate(ENREGISTRER)
    await page.evaluate(AUTRE_POSTE.replace("CHANGEMENT", "d.competences = d.competences.filter(c => c.id !== 'c2')"))
    await page.evaluate(f"document.querySelector('{bouton('c2')}')?.click()")
    verifier(await page.locator(bouton("c2")).count() == 0, "compétence supprimée là-bas : la grille est redessinée")
    verifier(
        await page.evaluate("Store.get('resultats').competences.map(c => c.id).join()") == "c1,c3",
        "elle ne revient pas",
    )


async def verifier_le_classeur(page):
    """Le classeur Excel lié suit le geste puis l'annulation ; relu, il ne ramène pas les notes retirées."""
    await page.evaluate("ResultatsExcel.ecrire(true)")
    colonne = "async () => (await (LIRE))['Français'].slice(2).map(ligne => ligne[1] || '-').join(' ')".replace(
        "(LIRE)", f"({LIRE})"
    )
    verifier(await page.evaluate(colonne) == "PA PA NA Abs", "le classeur dit la colonne pleine")
    await page.evaluate("() => { delete Resultats.donnees().evals.c1; Resultats.ecrire(); Resultats.rendre(); }")
    await page.click(bouton("c1"))
    await page.evaluate("ResultatsExcel.synchroniser()")
    verifier(await page.evaluate(colonne) == "A A A A", "les notes posées partent dans le classeur")
    await page.click(bouton("c1"))
    await page.evaluate("ResultatsExcel.synchroniser()")
    verifier(await page.evaluate(colonne) == "- - - -", "annulées, elles quittent le classeur")
    await page.evaluate("() => { ResultatsExcel._lu = false; return ResultatsExcel.verifier(); }")
    verifier(await page.evaluate(CODES, "c1") == "- - - - -", "le classeur relu ne les ramène pas")


async def verifier_la_notation_et_la_place(page):
    """Le signe suit la notation ; chaque bouton fait 44 px au moins et reste visible quand la grille défile."""
    await page.evaluate("() => { Resultats.reg().sigles = {A: 'V'}; Resultats.ecrire(); Resultats.rendre(); }")
    texte = await page.text_content(".resultatsPourTous")
    verifier(texte.startswith("V pour tous") and "A" not in texte, f"le signe suit la notation : {texte}")
    await page.set_viewport_size({"width": 1280, "height": 680})
    prenoms = [f"Élève {rang}" for rang in range(1, 31)]
    await page.evaluate(f"Store.set('eleves', {{...Store.get('eleves'), liste: {prenoms}}})")
    await page.evaluate("Resultats.rendre()")
    cadre = await page.locator(bouton("c1")).bounding_box()
    verifier(cadre["width"] >= 44 and cadre["height"] >= 44, f"place du bouton : {cadre}")
    await page.evaluate("document.querySelector('.resultatsGrilleDefilement').scrollTop = 400")
    apres = await page.locator(bouton("c1")).bounding_box()
    verifier(abs(apres["y"] - cadre["y"]) < 1, f"la ligne reste en haut quand la grille défile : {cadre} puis {apres}")


async def main():
    """Joue les parties l'une après l'autre sur la même classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await preparer(page)
        await verifier_remplir_et_annuler(page)
        await verifier_le_clavier(page)
        await verifier_la_fin_de_l_annulation(page)
        await verifier_l_autre_poste(page)
        await verifier_le_classeur(page)
        await verifier_la_notation_et_la_place(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
