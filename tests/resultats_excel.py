"""Résultats ↔ classeur Excel lié dans le dossier : écriture à chaque saisie, relecture des modifications faites dans Excel."""

import asyncio, os
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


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
        """(() => { const d = Resultats.donnees(); d.competences.push({id:'c1', disc:'francais', dom:'Lecture', lib:'Lire des syllabes', prog:'fr-id2', per:[1]}, {id:'c2', disc:'maths', dom:'', lib:'Compter jusqu\\'à 100', prog:'', per:[1]}); Resultats.ecrire(true); })()"""
    )
    await page.click('.boutonLateral[data-act="resultats"]')
    await page.wait_for_timeout(400)
    await page.click("#resultatsLierExcel")
    await page.wait_for_timeout(300)
    await page.click('.fenetreDialogue [data-action-classeur="creer"]')
    await page.wait_for_timeout(800)
    lire = "(async () => { const d = await navigator.storage.getDirectory(); const r = await d.getDirectoryHandle('resultats'); const f = await (await r.getFileHandle('resultats.xlsx')).getFile(); return await lireXlsx(await f.arrayBuffer()); })()"
    feuilles = await page.evaluate(lire)
    verifier(
        list(feuilles.keys()) == ["Français", "Mathématiques", "Appréciations", "Compétences", "Lisez-moi"],
        f"feuilles : {list(feuilles.keys())}",
    )
    # saisie dans l'appli → le classeur suit
    await page.evaluate("Resultats.poser('c1', 'Bruno', 'PA')")
    await page.wait_for_timeout(2800)
    feuilles = await page.evaluate(lire)
    verifier(feuilles["Français"][3][1] == "PA", f"le classeur ne suit pas la saisie : {feuilles['Français'][3]}")


async def controler_relecture_et_export(page):
    """Une modification faite dans Excel est relue au retour dans l'appli ; le fichier exporté s'ouvre dans un tableur (openpyxl)."""
    # modification « dans Excel » → relue au retour dans l'appli
    await page.wait_for_timeout(50)
    await page.evaluate(
        """(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('resultats'), h = await r.getFileHandle('resultats.xlsx');
      const f = await lireXlsx(await (await h.getFile()).arrayBuffer()); f["Mathématiques"][2][1] = "A"; f["Mathématiques"][4][1] = "D"; f["Français"][3][1] = "";
      const w = await h.createWritable(); await w.write(Xlsx.creer(Object.entries(f).map(([nom, lignes]) => ({nom, lignes:lignes.map(L => [...(L || [])].map(v => v ?? ""))})))); await w.close(); })()"""
    )
    await page.evaluate("ResultatsExcel.verifier()")
    await page.wait_for_timeout(500)
    valeurs = await page.evaluate(
        "[Resultats.codeDe('c2','Alice'), Resultats.codeDe('c2','Chloé'), Resultats.codeDe('c1','Bruno'), Store.get('resultats').evals.c2?.Alice?.code]"
    )
    verifier(valeurs == ["A", "D", "", "A"], f"modifications Excel non relues : {valeurs}")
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
    except ImportError:
        print("openpyxl absent : vérification du format sautée")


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
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
