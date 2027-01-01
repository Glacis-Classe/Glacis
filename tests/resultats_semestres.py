"""Deux semestres pour une classe neuve ; passer en semestres une classe commencée garde chaque texte dans sa période : relu sous le
champ, repris d'un geste, revenu avec les cinq périodes. Prénoms fictifs."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, jusqua, lancer, verifier

CHAMP = '.resultatsAppreciationChamp[data-cle-appreciation="g"]'


async def lire(page, expression):
    """Ce que Glacis a enregistré dans les résultats."""
    return await page.evaluate(f"(donnees => {expression})(Store.get('resultats'))")


async def periodes(page, attribut):
    """Les périodes proposées dans la barre de l'écran affiché."""
    return await page.locator(f"#resultatsSousOnglets [{attribut}]").all_inner_texts()


async def changer_de_decoupage(page, nombre):
    """Le rouage, le nouveau découpage, « Enregistrer », puis la confirmation ; rend ce qu'elle dit."""
    await page.click("#resultatsReglages")
    await page.click(f'[data-nombre-periodes="{nombre}"]')
    await page.click(".fenetreDialogue [data-ok]")
    await jusqua(page, "document.querySelector('.fenetreDialogue')?.textContent.includes('Passer à')")
    texte = await page.inner_text(".fenetreDialogue")
    await page.click(".fenetreDialogue [data-ok]")
    await jusqua(page, f"Store.get('resultats').lsu.nombrePeriodes === {nombre}")
    return texte


async def controler_une_classe_neuve(page):
    """Ouvrir les Résultats n'écrit rien ; le premier enregistrement écrit les deux semestres."""
    await page.evaluate("""async () => {
      const dossier = await navigator.storage.getDirectory();
      await Dossier.brancher(await dossier.getDirectoryHandle('classe-neuve', {create: true}));
      Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno'], horsTirage: []});
      afficherVue('res');
    }""")
    verifier(await lire(page, "JSON.stringify(donnees.lsu)") == "{}", "ouvrir l'écran n'écrit rien")
    await page.evaluate("""() => {
      Resultats.donnees().competences.push({id: 'c1', disc: 'maths', lib: 'Compter', dom: '', per: []});
      Resultats.ecrire(); Resultats.rendre();
    }""")
    lues = await periodes(page, "data-per")
    verifier(lues == ["Toute l'année", "S1", "S2"], f"classe neuve : deux semestres dans la Saisie : {lues}")
    verifier(await lire(page, "donnees.lsu.nombrePeriodes") == 2, "écrits avec la première compétence")
    verifier(await lire(page, "donnees.semestresSupposes ?? null") is None, "un choix, plus une supposition")


async def controler_une_classe_commencee(page):
    """Une classe en cinq périodes passe en semestres, reprend ses textes, puis revient."""
    await page.evaluate("""() => {
      const texte = generale => ({generale, disciplines: {}, positionnements: {}});
      Store.set('resultats', {competences: [{id: 'c1', disc: 'maths', lib: 'Compter', dom: '', per: []}], evals: {}, note: 0,
        niveaux: null, lsu: {}, appr: {1: {Alice: texte('Bon début.')}, 2: {Alice: texte('Lit mieux.')}, 4: {Alice: texte('Plus tard.')}}});
      Resultats.retablir({vue: 'appr', eleve: 'Alice', perA: 1}); Resultats.rendre();
    }""")
    lues = await periodes(page, "data-periode-appreciation")
    verifier(lues == ["P1", "P2", "P3", "P4", "P5"], f"classe commencée : ses cinq périodes restent : {lues}")
    annonce = await changer_de_decoupage(page, 2)
    verifier("restent dans leur période" in annonce, f"la confirmation dit ce que deviennent les textes : {annonce}")
    verifier(await lire(page, "donnees.reglages.calquer") is True, "les semestres se montrent aussi dans la Saisie")
    verifier(await page.input_value(CHAMP + " textarea") == "", "le semestre 1 commence vide")
    resume = await page.inner_text(CHAMP + " summary")
    verifier(resume == "Déjà écrit : P1, P2", f"les textes du semestre 1 sont annoncés, pas celui de P4 : {resume}")
    await page.click(CHAMP + " summary")
    await page.screenshot(path="resultats_semestres.png")
    await page.click(CHAMP + ' [data-reprendre="toutes"]')
    ecrit = await page.input_value(CHAMP + " textarea")
    verifier(ecrit == "Bon début.\nLit mieux.", f"repris d'un geste : {ecrit!r}")
    verifier(await lire(page, "donnees.appr[1].Alice.generale") == ecrit, "et enregistrés pour le semestre 1")
    await changer_de_decoupage(page, 5)
    textes = await lire(page, "[1, 2, 4].map(periode => donnees.appr[periode].Alice.generale)")
    verifier(textes == ["Bon début.", "Lit mieux.", "Plus tard."], f"de retour aux cinq périodes : {textes}")


async def un_autre_poste_change(page, apres):
    """Un autre poste passe en semestres, où le semestre 1 a déjà son texte ; `apres` : ce qu'on finit de faire ici. Rend les deux textes."""
    await page.evaluate("""() => {
      const texte = (generale, decoupage) => ({Alice: {generale, disciplines: {}, positionnements: {}, decoupage}});
      const recus = {...structuredClone(Store.get('resultats')), appr: {P1: texte('En P1.', 'P'), 1: texte('En S1.', 'S')}};
      Store.set('resultats', {...recus, lsu: {nombrePeriodes: 2}});
    }""")
    await apres
    return await lire(page, "['P1', 1].map(periode => donnees.appr[periode].Alice.generale)")


async def controler_un_changement_sur_un_autre_poste(page):
    """Ce qu'on faisait dans la première période s'y termine ; le texte du semestre 1 reste."""
    await page.evaluate("Resultats.retablir({perA: 1}); Resultats.rendre()")
    await page.click(CHAMP + " textarea")
    await page.keyboard.press("Control+End")
    ecrits = await un_autre_poste_change(page, page.keyboard.type(" Bravo."))
    verifier(ecrits == ["Bon début. Bravo.", "En S1."], f"la fin de la phrase va dans la période affichée : {ecrits}")
    await page.evaluate("document.activeElement.blur()")
    await changer_de_decoupage(page, 5)
    await page.evaluate("Resultats.retablir({perA: 1}); Resultats.rendre()")
    await page.click("[data-supprimer-tous]")
    await jusqua(page, "document.querySelector('.fenetreDialogue')?.textContent.includes('P1')")
    ecrits = await un_autre_poste_change(page, page.click(".fenetreDialogue [data-ok]"))
    verifier(ecrits == ["", "En S1."], f"les remarques supprimées sont celles de la période affichée : {ecrits}")


async def main():
    """Le scénario entier, sur une page neuve."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await navigateur.new_page(viewport={"width": 1366, "height": 768})
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-12-10T10:00")
        await page.click("#btnStart")
        await controler_une_classe_neuve(page)
        await controler_une_classe_commencee(page)
        await controler_un_changement_sur_un_autre_poste(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
