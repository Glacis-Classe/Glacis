"""Résultats ↔ classeur Excel lié dans le dossier : écriture à chaque saisie, relecture des modifications faites dans Excel,
classeur illisible jamais écrasé, case vidée ou changée des deux côtés (la note de Glacis reste, celle d'Excel est à vérifier)."""

import asyncio, os
from playwright.async_api import async_playwright
from classeur_excel import LIRE, dans_excel
from commun import url, lancer, verifier

FEUILLES = ["Français", "Mathématiques", "Appréciations", "Compétences", "Lisez-moi", "Suivi Glacis"]
MESSAGES = "[...document.querySelectorAll('.toast')].map(message => message.textContent)"


async def controler_saisie_dans_le_classeur(page):
    """Lier le classeur Excel dans le dossier : ses feuilles, puis une saisie dans l'appli que le classeur suit."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé'], horsTirage:[]})")
    await page.evaluate(
        """(() => { const d = Resultats.donnees(); d.competences.push({id:'c1', disc:'francais', dom:'Lecture', lib:'Lire des syllabes', prog:'fr-id2', per:[1]}, {id:'c2', disc:'maths', dom:'', lib:'Compter jusqu\\'à 100', prog:'', per:[1]}); Resultats.ecrire(); })()"""
    )
    await page.click('.boutonLateral[data-act="resultats"]')
    await page.wait_for_timeout(400)
    await page.click("#resultatsLierExcel")
    await page.wait_for_timeout(300)
    await page.click('.fenetreDialogue [data-action-classeur="creer"]')
    await page.wait_for_timeout(800)
    feuilles = await page.evaluate(LIRE)
    verifier(list(feuilles.keys()) == FEUILLES, f"feuilles : {list(feuilles.keys())}")
    # saisie dans l'appli → le classeur suit
    await page.evaluate("Resultats.poser('c1', 'Bruno', 'PA')")
    await page.wait_for_timeout(2800)
    feuilles = await page.evaluate(LIRE)
    verifier(feuilles["Français"][3][1] == "PA", f"le classeur ne suit pas la saisie : {feuilles['Français'][3]}")


async def controler_relecture_et_export(page):
    """Une modification faite dans Excel est relue au retour dans l'appli ; le fichier exporté s'ouvre dans un tableur (openpyxl)."""
    # modification « dans Excel » → relue au retour dans l'appli ; la case vidée de Bruno garde la note de Glacis
    await page.wait_for_timeout(50)
    geste = (
        'feuilles["Mathématiques"][2][1] = "A"; feuilles["Mathématiques"][4][1] = "D"; feuilles["Français"][3][1] = ""'
    )
    await page.evaluate(dans_excel(geste))
    await page.evaluate("ResultatsExcel.verifier()")
    valeurs = await page.evaluate(
        "[Resultats.codeDe('c2','Alice'), Resultats.codeDe('c2','Chloé'), Resultats.codeDe('c1','Bruno'), Store.get('resultats').evals.c2?.Alice?.code]"
    )
    verifier(valeurs == ["A", "D", "PA", "A"], f"modifications Excel non relues : {valeurs}")
    messages = await page.evaluate(MESSAGES)
    verifier(
        any("vidée" in message and "faites-le dans Glacis" in message for message in messages),
        f"la case vidée n'est pas dite : {messages}",
    )
    feuilles = await page.evaluate(LIRE)
    verifier(
        feuilles["Français"][3][1] == "PA", f"la note n'est pas revenue dans le classeur : {feuilles['Français'][3]}"
    )
    # le fichier produit s'ouvre dans un tableur (vérifié avec openpyxl)
    async with page.expect_download() as telechargement:
        await page.click("#resultatsLierExcel")
        await page.wait_for_timeout(300)
        await page.click('.fenetreDialogue [data-action-classeur="exporter"]')
    chemin = os.path.join(os.path.dirname(__file__), "sorties", "resultats-test.xlsx")
    await (await telechargement.value).save_as(chemin)
    try:
        import openpyxl

        classeur = openpyxl.load_workbook(chemin)
        feuille_maths = classeur["Mathématiques"]
        verifier(
            feuille_maths["B3"].value == "A"
            and feuille_maths.freeze_panes == "B3"
            and len(feuille_maths.data_validations.dataValidation) == 1,
            "classeur mal formé pour un tableur",
        )
        feuille_appreciations = classeur["Appréciations"]
        verifier(
            feuille_appreciations["C1"].value == "Appréciation générale"
            and feuille_appreciations["A2"].value == "Alice"
            and feuille_appreciations["B2"].value in ("P1", "P2"),
            "feuille Appréciations mal formée",
        )
        verifier(
            classeur["Suivi Glacis"].sheet_state == "hidden" and classeur["Français"].sheet_state == "visible",
            "la feuille de suivi doit être masquée, et elle seule",
        )
    except ImportError:
        print("openpyxl absent : vérification du format sautée")


async def controler_classeur_illisible(page):
    """Classeur abîmé : il n'est pas écrasé, la fenêtre le dit, et la saisie faite entre-temps l'attend."""
    await page.evaluate(
        """(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('resultats'), h = await r.getFileHandle('resultats.xlsx');
      window.__bonClasseur = await (await h.getFile()).arrayBuffer(); const w = await h.createWritable(); await w.write("abîmé"); await w.close(); })()"""
    )
    await page.evaluate("Resultats.poser('c1', 'Alice', 'A')")
    await page.evaluate("ResultatsExcel.synchroniser()")
    contenu = "(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('resultats'); return (await (await r.getFileHandle('resultats.xlsx')).getFile()).text(); })()"
    verifier(await page.evaluate(contenu) == "abîmé", "un classeur illisible a été écrasé")
    await page.click("#resultatsLierExcel")
    alerte = await page.text_content(".fenetreDialogue .resultatsExcelAlerte")
    verifier("ne se lit pas" in alerte, f"la fenêtre ne dit pas que le classeur est illisible : {alerte}")
    await page.keyboard.press("Escape")
    await page.evaluate(
        """(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('resultats'), h = await r.getFileHandle('resultats.xlsx');
      const w = await h.createWritable(); await w.write(window.__bonClasseur); await w.close(); })()"""
    )
    await page.evaluate("ResultatsExcel.verifier()")
    feuilles = await page.evaluate(LIRE)
    verifier(
        [feuilles["Français"][2][1], feuilles["Français"][3][1]] == ["A", "PA"],
        f"classeur revenu : la saisie faite entre-temps n'y est pas : {feuilles['Français'][2:4]}",
    )


async def controler_saisies_a_verifier(page):
    """La même case changée des deux côtés : Glacis garde la sienne, montre l'autre, et la retire une fois traitée."""
    await page.evaluate("Resultats.poser('c1', 'Bruno', 'A')")
    await page.evaluate(dans_excel('feuilles["Français"][3][1] = "NA"'))
    await page.evaluate("ResultatsExcel.synchroniser()")
    verifier(await page.evaluate("Resultats.codeDe('c1', 'Bruno')") == "A", "la note de Glacis a été remplacée")
    await page.click("#resultatsLierExcel")
    await page.wait_for_selector(".fenetreDialogue .resultatsExcelAVerifier")
    lignes = await page.evaluate(
        "[...document.querySelectorAll('.fenetreDialogue .resultatsExcelAVerifier tbody tr')].map(ligne => [...ligne.cells].map(cellule => cellule.textContent.trim()))"
    )
    verifier(
        len(lignes) == 1 and lignes[0][0] == "Bruno" and "NA" in lignes[0] and "A" in lignes[0],
        f"saisie à vérifier absente de la fenêtre : {lignes}",
    )
    feuilles = await page.evaluate(LIRE)
    verifier("À vérifier" in feuilles and feuilles["À vérifier"][1][0] == "Bruno", "feuille « À vérifier » absente")
    await page.click('.fenetreDialogue [data-action-classeur="verifie"]')
    await page.wait_for_timeout(100)
    await page.evaluate("ResultatsExcel.synchroniser()")
    feuilles = await page.evaluate(LIRE)
    verifier(list(feuilles.keys()) == FEUILLES, f"la feuille « À vérifier » reste après coup : {list(feuilles.keys())}")


async def main():
    """Lance le navigateur et vérifie le classeur Excel lié aux Résultats : écriture à chaque saisie, relecture des modifications."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (
            await navigateur.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
        ).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T17:20")
        await controler_saisie_dans_le_classeur(page)
        await controler_relecture_et_export(page)
        await controler_classeur_illisible(page)
        await controler_saisies_a_verifier(page)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
