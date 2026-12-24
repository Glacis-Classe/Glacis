"""Résultats et dossier de la classe : une saisie n'est jamais perdue, et l'écran suit ce que contient le fichier.
- Une saisie est gardée si l'écran est rouvert, si le dossier est rechargé ou si Glacis se ferme juste après.
- Un fichier modifié sur un autre poste se voit dans la grille ; la saisie suivante s'y ajoute au lieu de l'effacer.
- Une fenêtre, un libellé ou une appréciation en cours d'écriture à ce moment-là s'enregistre avec les données reprises.
- Une saisie faite pendant la lecture du dossier n'est pas remplacée par ce qui vient d'être lu.
Prénoms fictifs. Voir resultats/resultats.js (donnees, ecrire, suivreLeDossier) et coeur/stockage-fichiers.js (charger)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, relire, verifier

BRANCHER = "async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }"
FICHIER = "async () => JSON.parse(await Store.lire('resultats/resultats.json', true))"
CODES = """async () => { const codes = JSON.parse(await Store.lire('resultats/resultats.json', true)).evals.c1 || {};
  return Object.entries(codes).map(([eleve, evaluation]) => eleve + ' ' + evaluation.code).sort().join(', '); }"""
ENREGISTRER = "async () => { clearTimeout(Store.minuterie); await Store.vider(); }"
CASE = '.resultatsCellule[data-rang-eleve="{}"][data-rang-competence="0"]'
GRILLE = "[...document.querySelectorAll('.resultatsCellule')].map(cellule => cellule.dataset.codeResultat).join()"
# l'autre poste enregistre : il ajoute un code au fichier tel qu'il est
AUTRE_POSTE = """async ([eleve, code]) => { const donnees = JSON.parse(await Store.lire('resultats/resultats.json', true));
  donnees.evals.c1 = {...donnees.evals.c1, [eleve]: {code, date: '2026-11-05'}};
  await Store.ecrire('resultats/resultats.json', JSON.stringify(donnees, null, 2)); }"""


async def ouvrir(page, instant):
    """Ouvre Glacis à cette date et relie le dossier privé du navigateur."""
    await page.goto(url() + "?t=" + instant)
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(BRANCHER)
    await page.click("#btnStart")
    await page.wait_for_timeout(600)


async def preparer(page):
    """Trois élèves, une compétence de français, l'écran Résultats sur la grille."""
    await page.evaluate("Store.set('eleves', {liste: ['Alice', 'Bruno', 'Chloé'], horsTirage: [], niveaux: ['CP']})")
    await page.evaluate(
        """Store.set('resultats', {...structuredClone(DEFAUTS.resultats),
          competences: [{id: 'c1', disc: 'francais', dom: '', lib: 'Lire des syllabes', prog: '', per: []}]})"""
    )
    await page.evaluate(ENREGISTRER)
    await page.evaluate("Resultats.ouvrir()")
    await page.locator(CASE.format(0)).wait_for()


async def autre_poste_enregistre(page, eleve, code):
    """L'autre poste ajoute un code au fichier, puis ce poste relit le dossier (comme toutes les minutes)."""
    await page.evaluate(AUTRE_POSTE, [eleve, code])
    await page.evaluate("Store.relireModifiees()")


async def saisie_puis_reouverture(page):
    """Un clic, puis l'écran rouvert ou le dossier rechargé dans la foulée : la saisie reste et arrive dans le fichier."""
    await page.click(CASE.format(0))
    await page.evaluate("Resultats.ouvrir()")
    verifier(await page.evaluate(GRILLE) == "A,,", "écran rouvert aussitôt : la saisie est toujours là")
    await page.evaluate("() => { Resultats.poser('c1', 'Bruno', 'PA'); return Dossier.recharger(); }")
    await page.evaluate(ENREGISTRER)
    codes = await page.evaluate(CODES)
    verifier(
        codes == "Alice A, Bruno PA", f"dossier rechargé aussitôt : les deux saisies sont dans le fichier ({codes})"
    )


async def fichier_modifie_ailleurs(page):
    """L'autre poste a évalué Chloé : la grille le montre, et le clic suivant ici ne l'efface pas."""
    await autre_poste_enregistre(page, "Chloé", "NA")
    grille = await relire(lambda: page.evaluate(GRILLE), lambda texte: texte == "A,PA,NA")
    verifier(grille == "A,PA,NA", f"la grille montre la saisie de l'autre poste ({grille})")
    await page.click(CASE.format(0))
    await page.evaluate(ENREGISTRER)
    codes = await page.evaluate(CODES)
    verifier(codes == "Alice PA, Bruno PA, Chloé NA", f"la saisie suivante s'ajoute à celle de l'autre poste ({codes})")


async def libelle_et_code_de_bruno(page):
    """Ce que le fichier contient : le libellé de la compétence et le code de Bruno."""
    fichier = await page.evaluate(FICHIER)
    return [fichier["competences"][0]["lib"], fichier["evals"]["c1"]["Bruno"]["code"]]


async def fenetre_ouverte(page):
    """Le fichier change pendant que la fenêtre d'une compétence est ouverte : les deux changements sont enregistrés."""
    await page.click("[data-col='0']")
    await page.fill("#resultatsCompetenceLibelle", "Lire des mots")
    await autre_poste_enregistre(page, "Bruno", "A")
    await page.click("[data-action-competence='ok']")
    await page.evaluate(ENREGISTRER)
    resume = await libelle_et_code_de_bruno(page)
    verifier(resume == ["Lire des mots", "A"], f"fenêtre d'une compétence ouverte pendant la reprise ({resume})")


async def libelle_en_cours(page):
    """Le fichier change pendant qu'un libellé s'écrit : la frappe continue, et les deux sont enregistrés."""
    await page.click("[data-mode='org']")
    await page.fill(".resultatsLibelle", "Lire des phrases")
    await autre_poste_enregistre(page, "Bruno", "D")
    verifier(
        await page.evaluate("document.activeElement.value") == "Lire des phrases",
        "le libellé en cours d'écriture n'est pas interrompu",
    )
    await page.click("[data-mode='eval']")
    await page.evaluate(ENREGISTRER)
    resume = await libelle_et_code_de_bruno(page)
    verifier(resume == ["Lire des phrases", "D"], f"libellé écrit pendant la reprise ({resume})")
    grille = await relire(lambda: page.evaluate(GRILLE), lambda texte: texte == "PA,D,NA")
    verifier(grille == "PA,D,NA", f"une fois le champ quitté, la grille est à jour ({grille})")


async def appreciation_en_cours(page):
    """Le fichier change au milieu d'une appréciation : la phrase continue, et les deux sont enregistrés."""
    await page.click('[data-vue-resultats="appr"]')
    zone = page.locator(".resultatsAppreciationEleve textarea").first
    await zone.click()
    await page.keyboard.type("Alice progresse")
    await page.evaluate(ENREGISTRER)
    await autre_poste_enregistre(page, "Bruno", "NA")
    await page.keyboard.type(" en lecture.")
    await page.evaluate(ENREGISTRER)
    fichier = await page.evaluate(FICHIER)
    resume = [
        [appreciation["generale"] for periode in fichier["appr"].values() for appreciation in periode.values()],
        fichier["evals"]["c1"]["Bruno"]["code"],
    ]
    verifier(resume == [["Alice progresse en lecture."], "NA"], f"appréciation écrite pendant la reprise ({resume})")


async def saisie_pendant_la_lecture(page):
    """Le dossier tarde à répondre pendant « Recharger » : une saisie faite entre-temps n'est pas remplacée."""
    await page.evaluate(
        """() => { const lireVraiment = FileSystemFileHandle.prototype.getFile;
          FileSystemFileHandle.prototype.getFile = async function () { const fichier = await lireVraiment.call(this);
            const contenu = await fichier.text();
            if (this.name === 'resultats.json' && window.__lent) await new Promise(fin => setTimeout(fin, window.__lent));
            return new File([contenu], fichier.name, {lastModified: fichier.lastModified}); }; }"""
    )
    for attente in (300, 1500):  # la saisie est encore en attente, ou déjà écrite, quand la lecture se termine
        code = "A" if attente == 300 else "NA"
        await page.evaluate(
            """async ([attente, code]) => { window.__lent = attente; const rechargement = Dossier.recharger();
              await new Promise(fin => setTimeout(fin, 150)); window.__lent = 0;
              Resultats.poser('c1', 'Alice', code); await rechargement; }""",
            [attente, code],
        )
        await page.evaluate(ENREGISTRER)
        affiche = await page.evaluate("Resultats.codeDe('c1', 'Alice')")
        codes = await page.evaluate(CODES)
        verifier(
            affiche == code and f"Alice {code}" in codes,
            f"saisie pendant une lecture de {attente} ms ({affiche} ; {codes})",
        )
    verifier(await page.evaluate("Store.conflits.length") == 0, "aucune copie de conflit : personne d'autre n'écrivait")


async def saisie_puis_fermeture(page):
    """Un clic, puis Glacis fermé aussitôt : la saisie est là à la réouverture."""
    await page.evaluate("() => { Resultats.poser('c1', 'Bruno', 'Abs'); location.reload(); }")
    await page.wait_for_timeout(500)
    await ouvrir(page, "2026-11-06T10:20")
    codes = await page.evaluate(CODES)
    verifier("Bruno Abs" in codes, f"Glacis fermé juste après la saisie : elle est dans le fichier ({codes})")


async def main():
    """Joue les cas à la suite dans le même dossier ; aucune erreur ne reste."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        page = await contexte.new_page()
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await ouvrir(page, "2026-11-05T10:20")
        await preparer(page)
        await saisie_puis_reouverture(page)
        await fichier_modifie_ailleurs(page)
        await fenetre_ouverte(page)
        await libelle_en_cours(page)
        await appreciation_en_cours(page)
        await saisie_pendant_la_lecture(page)
        await saisie_puis_fermeture(page)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
