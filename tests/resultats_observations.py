"""Résultats, maternelle et vie affective : ce qui s'observe au lieu de se noter.
- La case d'une compétence de maternelle garde une date et une phrase facultative ; la note posée avant y reste, sans pourcentage.
- Au clavier, Entrée ouvre la fenêtre et l'enregistre ; un code tapé n'y note rien ; « A pour tous » n'est que sous le CP.
- Un autre poste supprime l'élève ou la compétence pendant que la fenêtre est ouverte : rien ne revient.
- La vie affective retient la séance faite ; une note posée avant s'y relit.
- Les bilans, l'impression et le classeur Excel le disent ; le classeur relu ne change rien.
Prénoms fictifs. Voir resultats/observations.js."""

import asyncio
from playwright.async_api import async_playwright
from classeur_excel import LIRE
from commun import SORTIES, url, lancer, verifier

NOMS = ["Alice", "Bruno", "Chloé"]
EVALUATION = "([id, nom]) => JSON.stringify(Store.get('resultats').evals[id]?.[nom] ?? null)"
ENREGISTRER = "async () => { clearTimeout(Store.minuterie); await Store.vider(); }"
AUTRE_POSTE = """async () => { const d = JSON.parse(await Store.lire('resultats/resultats.json', true)); CHANGEMENT;
  await Store.ecrire('resultats/resultats.json', JSON.stringify(d, null, 2)); await Store.relireModifiees(); }"""
VUE = '{"code":"","date":"2027-01-04","observation":{"date":"2027-01-04","texte":"écrit son prénom"}}'
PHRASE, DATE = "#resultatsObservationTexte", "#resultatsObservationDate"


def case(eleve, competence):
    """La case de cet élève (son rang) pour cette compétence (sa colonne)."""
    return f'.resultatsCellule[data-rang-eleve="{eleve}"][data-rang-competence="{competence}"]'


async def preparer(page):
    """Une classe de GS et de CP : une compétence de chaque niveau, et une de vie affective ; des notes posées avant."""
    await page.goto(url() + "?t=2027-01-04T17:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate(
        f"Store.set('eleves', {{liste: {NOMS}, horsTirage: [], niveaux: ['GS', 'CP'], niveau: {{Alice: 'GS', Bruno: 'GS', Chloé: 'CP'}}}})"
    )
    await page.evaluate(
        """() => { const note = code => ({code, date: '2026-10-01'});
          Store.set('resultats', {...structuredClone(DEFAUTS.resultats), lsu: {nombrePeriodes: 2},
            competences: [{id: 'gs', disc: 'francais', dom: '', lib: 'Écrire son prénom', prog: '', niv: 'GS', per: []},
              {id: 'cp', disc: 'francais', dom: '', lib: 'Lire des syllabes', prog: '', niv: 'CP', per: []},
              {id: 'corps', disc: 'evar', dom: '', lib: 'Nommer les parties du corps', prog: '', niv: 'CP', per: []}],
            evals: {gs: {Bruno: note('A')}, corps: {Chloé: note('PA')}}}); }"""
    )
    await page.evaluate(ENREGISTRER)
    await page.evaluate("Resultats.ouvrir()")
    await page.locator(case(0, 0)).wait_for()


async def verifier_une_observation(page):
    """La souris, puis le clavier : la date du jour, la phrase, et la note d'avant qui reste."""
    await page.click(case(0, 0))
    verifier(await page.input_value(DATE) == "2027-01-04", "la fenêtre propose la date du jour")
    await page.locator(PHRASE).press_sequentially("écrit son prénom")
    await page.keyboard.press("Enter")
    verifier(await page.evaluate(EVALUATION, ["gs", "Alice"]) == VUE, "Entrée enregistre la date et la phrase")
    verifier("4 janv." in await page.text_content(case(0, 0)), "la case montre la date")
    verifier("écrit son prénom" in await page.get_attribute(case(0, 0), "title"), "la phrase se lit au survol")
    await page.focus(case(1, 0))
    await page.keyboard.press("p")
    verifier('"code":"A"' in await page.evaluate(EVALUATION, ["gs", "Bruno"]), "un code tapé au clavier ne note rien")
    await page.keyboard.press("Enter")
    await page.fill(DATE, "")
    await page.click("[data-ok]")
    verifier(await page.locator(DATE).count() == 1, "sans date, la fenêtre reste ouverte")
    await page.fill(DATE, "2026-12-01")
    await page.click("[data-ok]")
    verifier(
        await page.evaluate(EVALUATION, ["gs", "Bruno"])
        == '{"code":"A","date":"2026-10-01","observation":{"date":"2026-12-01","texte":""}}',
        "une date sans phrase ; la note d'avant reste",
    )
    texte = " ".join((await page.text_content(case(1, 0))).split())
    verifier(texte.startswith("A") and "1er déc." in texte, f"la case montre la note et la date : {texte}")
    verifier(await page.text_content('[data-total-competence="0"]') == "2 / 3", "le bas de la colonne compte")
    verifier((await page.text_content('[data-reussite-synthese="1"]')).strip() == "", "Bruno n'a pas de pourcentage")
    verifier(await page.locator("[data-pour-tous]").count() == 1, "« A pour tous » n'est que sous le CP")
    await page.click('[data-pour-tous="cp"]')
    verifier((await page.text_content('[data-reussite-synthese="1"]')).strip() == "80 %", "le CP se note comme avant")
    await page.click('[data-pour-tous="cp"]')
    await page.screenshot(path=str(SORTIES / "resultats_observations_grille.png"))


async def verifier_effacer(page):
    """Effacer retire l'observation, puis, à la seconde fois, la note posée avant."""
    for attendu in ('{"code":"A","date":"2026-10-01"}', "null"):
        await page.click(case(1, 0))
        await page.click("[data-effacer]")
        verifier(await page.evaluate(EVALUATION, ["gs", "Bruno"]) == attendu, f"après « Effacer » : {attendu}")


async def verifier_l_autre_poste(page):
    """Pendant que la fenêtre est ouverte, l'autre poste écrit dans la case, puis supprime la compétence."""
    await page.evaluate(ENREGISTRER)
    await page.click(case(1, 0))
    la_bas = "d.evals.gs.Bruno = {code: '', date: '2027-01-04', observation: {date: '2027-01-04', texte: 'trace les lettres'}}"
    await page.evaluate(AUTRE_POSTE.replace("CHANGEMENT", la_bas))
    await page.fill(PHRASE, "écrit en capitales")
    await page.click("[data-ok]")
    verifier("écrit en capitales" in await page.evaluate(EVALUATION, ["gs", "Bruno"]), "la phrase tapée ici est gardée")
    messages = await page.evaluate("document.body.innerText")
    verifier("trace les lettres" in messages, "celle de l'autre poste est montrée")
    verifier(await page.locator(case(1, 0)).count() == 1, "la grille est à jour")
    await page.evaluate(ENREGISTRER)
    await page.click(case(1, 0))
    await page.evaluate(AUTRE_POSTE.replace("CHANGEMENT", "d.competences = d.competences.filter(c => c.id !== 'gs')"))
    await page.fill(PHRASE, "phrase sans place")
    await page.click("[data-ok]")
    messages = await page.evaluate("document.body.innerText")
    verifier("supprimée sur un autre poste" in messages and "phrase sans place" in messages, "la phrase est rendue")
    verifier(
        await page.evaluate("Store.get('resultats').competences.map(c => c.id).join()") == "cp,corps",
        "elle reste partie",
    )
    await page.evaluate(
        """() => { const d = Resultats.donnees(); d.competences.unshift({id: 'gs', disc: 'francais', dom: '',
          lib: 'Écrire son prénom', prog: '', niv: 'GS', per: []}); Resultats.ecrire(); Resultats.rendre(); }"""
    )


async def verifier_la_seance(page):
    """Vie affective : un clic retient la séance, le second change la date ou l'efface ; pas de grille par élève."""
    await page.click('[data-disc="evar"]')
    verifier(await page.locator(".resultatsCellule").count() == 0, "pas de case par élève")
    verifier("Chloé" in await page.text_content(".resultatsSeances"), "la note posée avant se relit")
    await page.click('[data-seance="corps"]')
    verifier("lundi 4 janvier 2027" in await page.text_content('[data-seance="corps"]'), "la séance est faite")
    await page.click('[data-seance="corps"]')
    verifier(await page.locator(PHRASE).count() == 0, "seulement une date")
    await page.fill(DATE, "2026-12-15")
    await page.keyboard.press("Enter")
    seance = "Store.get('resultats').competences.find(({id}) => id === 'corps').seance"
    verifier(await page.evaluate(seance) == "2026-12-15", "la date changée est enregistrée")
    await page.screenshot(path=str(SORTIES / "resultats_observations_seances.png"))


async def verifier_les_bilans(page):
    """Le bilan d'un élève et « Par compétence », à l'écran et sur le papier."""
    await page.click('[data-vue-resultats="bilan"]')
    await page.screenshot(path=str(SORTIES / "resultats_observations_classe.png"))
    ligne = await page.text_content("tr:has([data-vue-eleve='Alice'])")
    verifier("1 observation" in ligne and "%" not in ligne, f"le bilan de la classe compte les observations : {ligne}")
    await page.click('[data-sous-vue-resultats="comp"]')
    texte = await page.text_content(".resultatsBilanCompetences")
    verifier("Faite le 15 décembre 2026" in texte and "Pas encore observés" in texte, f"par compétence : {texte}")
    await page.screenshot(path=str(SORTIES / "resultats_observations_competences.png"))
    await page.click('[data-sous-vue-resultats="eleve"]')
    await page.select_option("#resultatsChoixEleve", "Alice")
    verifier(
        "Observation du 4 janvier 2027 : écrit son prénom" in await page.text_content(".resultatsBilanEleve"), "l'élève"
    )
    await page.click("#resultatsImprimer")
    await page.wait_for_timeout(200)
    papier = await page.evaluate(
        "document.querySelector('#feuilleImpressionFiche').contentDocument.documentElement.outerHTML"
    )
    verifier("Observation du 4 janvier 2027" in papier and "Vie affective" not in papier, "le papier dit la même chose")


async def verifier_le_classeur(page):
    """Le classeur lié porte une feuille « Observations » ; relu, il ne change rien et n'a rien à vérifier."""
    avant = await page.evaluate("JSON.stringify(Store.get('resultats').evals)")
    await page.evaluate("ResultatsExcel.ecrire(true)")
    lignes = await page.evaluate(f"async () => (await {LIRE})['Observations'].map(ligne => ligne.join(' | '))")
    verifier(any("Alice | Français" in ligne and "écrit son prénom" in ligne for ligne in lignes), f"{lignes}")
    await page.evaluate("() => { ResultatsExcel._lu = false; return ResultatsExcel.verifier(); }")
    await page.evaluate("ResultatsExcel.synchroniser()")
    verifier(
        await page.evaluate("JSON.stringify(Store.get('resultats').evals)") == avant, "le classeur relu ne change rien"
    )
    verifier(await page.evaluate("ResultatsExcel.aVerifier.length") == 0, "rien à vérifier")


async def main():
    """Joue les parties l'une après l'autre sur la même classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await preparer(page)
        await verifier_une_observation(page)
        await verifier_effacer(page)
        await verifier_l_autre_poste(page)
        await verifier_la_seance(page)
        await verifier_les_bilans(page)
        await verifier_le_classeur(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
