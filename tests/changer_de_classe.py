"""Changer de dossier de classe, dans la vraie page : elle se rouvre sur la classe choisie, et rien de la première n'y passe, ni
dans le dossier, ni dans le navigateur, ni à l'écran. Les réponses possibles et les pannes sont dans
tests/logique/epreuves-autre-classe.test.js. Prénoms fictifs."""

import asyncio
from playwright.async_api import async_playwright
from commun import lancer, url

# la fenêtre de choix du système rend un dossier de l'espace du navigateur, une fois l'autre fermée
CHOIX_DU_SYSTEME = """window.showDirectoryPicker = async () =>
  (await navigator.storage.getDirectory()).getDirectoryHandle(sessionStorage.aChoisir, { create: true });"""
POSER = """async ([dossier, fichiers]) => {
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    let ici = await (await navigator.storage.getDirectory()).getDirectoryHandle(dossier, { create: true });
    const noms = chemin.split('/'), nom = noms.pop();
    for (const sousDossier of noms) ici = await ici.getDirectoryHandle(sousDossier, { create: true });
    const flux = await (await ici.getFileHandle(nom, { create: true })).createWritable();
    await flux.write(JSON.stringify(contenu));
    await flux.close();
  }
}"""
# tout ce que gardent un dossier, le navigateur et l'écran, en un seul texte
TOUT = """async dossier => {
  const textes = [document.body.innerText, JSON.stringify(localStorage)];
  async function lire(ici, chemin) {
    for await (const [nom, entree] of ici.entries())
      if (entree.kind === 'directory') await lire(entree, chemin + nom + '/');
      else textes.push(chemin + nom + ' ' + (await (await entree.getFile()).text()));
  }
  await lire(await (await navigator.storage.getDirectory()).getDirectoryHandle(dossier), '');
  for (const cle of await DossierRetenu.cles()) textes.push(cle + ' ' + JSON.stringify(await DossierRetenu.get(cle)));
  return textes.join('\\n');
}"""
NOUVELLE_FICHE = """async titre => {
  Atelier.ouvrir();
  await Atelier.preparer();
  document.querySelector('#atelierNomFiche').value = Atelier.doc.nom = titre;
  await Atelier.ecrireLeBrouillon();
}"""
PREMIERE = ("Alixane", "Balthazar", "Fiche des baleines")


async def pret(page):
    """La page est ouverte, et ce que retient ce navigateur est chargé."""
    await page.wait_for_function("!!document.querySelector('#btnStart')?.onclick && !!window.Glacis?.Store")


async def choisir_dans_les_reglages(page, dossier):
    """Réglages › Dossier : choisit ce dossier. Rend la question que pose Glacis, s'il en pose une avant de rouvrir la page."""
    await page.evaluate("dossier => { sessionStorage.aChoisir = dossier; }", dossier)
    if not await page.query_selector("#panneau-reglages"):
        await page.evaluate("ouvrirReglages()")
    await page.evaluate("document.querySelector('#reglagesDossier').click()")


async def page_rouverte(page, dossier):
    """Attend que la page se rouvre sur ce dossier, puis commence la classe."""
    await page.wait_for_function(
        "dossier => window.Glacis?.Dossier?.donneesLues && Dossier.nom === dossier && !!document.querySelector('#btnStart').onclick",
        arg=dossier,
    )
    await page.click("#btnStart")
    await page.wait_for_function("Sauvegarde.autoFaite === Store.dir")


async def aucune_trace(page, dossier, moment):
    """Rien de la première classe dans ce dossier, le navigateur ou la page."""
    await page.evaluate("Store.vider()")
    tout = await page.evaluate(TOUT, dossier)
    for mot in PREMIERE:
        lignes = [ligne[:120] for ligne in tout.split("\n") if mot in ligne]
        assert not lignes, (moment, mot, lignes)


async def premiere_classe(page):
    """Le premier dossier de l'ordinateur, choisi à l'accueil : ce qui s'est fait sans lui y entre. Puis une classe au travail : un
    appel, une fiche enregistrée dans l'Atelier, et les Résultats à l'écran."""
    await page.evaluate("Store.set('eleves', { ...Store.get('eleves'), liste: ['Alixane', 'Balthazar'] })")
    await page.evaluate("() => { sessionStorage.aChoisir = 'Première'; }")
    await page.click("#btnStartDossier")
    await page.wait_for_function("Store.dir && Sauvegarde.autoFaite === Store.dir")
    assert "Alixane" in await page.evaluate(TOUT, "Première"), "la liste faite sans dossier entre dans le premier"
    await page.evaluate(NOUVELLE_FICHE, "Fiche des baleines")
    await page.evaluate("""async () => {
      Atelier.enregistrer();
      Store.set(Store.cleJour(), { ...Store.get(Store.cleJour()), notes: 'Alixane a lu' });
      await Store.vider();
      await Resultats.ouvrir();
    }""")


async def autre_classe(page):
    """Rien n'attend : aucune question, la page se rouvre sur l'autre classe."""
    await choisir_dans_les_reglages(page, "Seconde")
    await page_rouverte(page, "Seconde")
    assert "Alixane a lu" in await page.evaluate(TOUT, "Première"), "la première classe garde tout"
    await page.evaluate("Classe.ouvrir()")
    await page.wait_for_selector("[data-del]")
    assert await page.locator("[data-del]").count() == 2, "les deux élèves de la seconde"
    await aucune_trace(page, "Seconde", "autre classe")


async def classe_neuve(page):
    """Un dossier vide ouvre une classe neuve, après l'avoir dit ; « Annuler » ne change rien."""
    await choisir_dans_les_reglages(page, "Vide")
    await page.click(".fenetreDialogue [data-reponse=annuler]")
    await page.wait_for_function("!document.querySelector('.fenetreDialogue')")
    assert await page.evaluate("[Dossier.nom, Store.get('eleves').liste[0]].join()") == "Seconde,Célestin"
    await choisir_dans_les_reglages(page, "Vide")
    await page.click(".fenetreDialogue [data-reponse=neuve]")
    await page_rouverte(page, "Vide")
    assert not await page.evaluate("Store.get('eleves').liste.length"), "aucun élève dans une classe neuve"
    await aucune_trace(page, "Vide", "classe neuve")


async def travail_en_attente(page, contexte):
    """Une fiche de l'Atelier pas enregistrée et une liste d'élèves changée sans le dossier : Glacis les nomme, puis les oublie si
    l'enseignant le dit. Une autre fenêtre de Glacis empêche le changement."""
    seconde_fenetre = await contexte.new_page()
    await seconde_fenetre.goto(url())
    await pret(seconde_fenetre)
    await seconde_fenetre.wait_for_function("Dossier.donneesLues")
    await page.evaluate("Dossier.debrancher(new DOMException('clé retirée', 'NotFoundError'))")
    await page.evaluate("Store.set('eleves', { ...Store.get('eleves'), liste: ['Alixane'] })")
    await page.evaluate(NOUVELLE_FICHE, "Fiche des baleines")
    for fermee in (False, True):
        await choisir_dans_les_reglages(page, "Seconde")
        await page.wait_for_selector("[data-reponse=oublier]")
        question = await page.inner_text(".fenetreDialogue")
        assert "des données de la classe, la fiche en cours de l'Atelier" in question, question
        await page.click("[data-reponse=oublier]")
        if fermee:
            break
        await page.wait_for_function(
            "[...document.querySelectorAll('.toast')].some(t => t.textContent.includes('autre fenêtre'))"
        )
        assert await page.evaluate("Store.get('eleves').liste[0]") == "Alixane", "rien n'a changé"
        await seconde_fenetre.close()
    await page_rouverte(page, "Seconde")
    await page.evaluate("Atelier.ouvrir()")
    await page.wait_for_function("Atelier.doc?.pages?.length")
    await aucune_trace(page, "Seconde", "travail oublié")


async def main():
    """D'une classe à l'autre, puis à une classe neuve, puis avec un travail en attente."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1500, "height": 950})
        await contexte.add_init_script(CHOIX_DU_SYSTEME)
        page, erreurs = await contexte.new_page(), []
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(url() + "?t=2026-11-10T09:00")
        await pret(page)
        await page.evaluate(POSER, ["Seconde", {"reglages/eleves.json": {"liste": ["Célestin", "Dorothée"]}}])

        await premiere_classe(page)
        print("premier dossier : ce qui s'est fait sans lui y entre", flush=True)
        await autre_classe(page)
        print("autre classe : la page se rouvre sur elle, sans rien de la première", flush=True)
        await classe_neuve(page)
        print("dossier vide : une classe neuve, après l'avoir dit", flush=True)
        await travail_en_attente(page, contexte)
        print("travail en attente : nommé, puis oublié ; pas tant qu'une autre fenêtre est ouverte", flush=True)
        await navigateur.close()
    assert not erreurs, erreurs
    print("erreurs: aucune")


asyncio.run(main())
