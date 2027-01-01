"""Copier une appréciation, le bilan d'un élève, les appréciations de la classe ; imprimer les bilans. Rien ne reste une fois
Glacis verrouillé. Prénoms fictifs."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

MENU = ".menuCopierOuImprimer"
CHAMP = '.resultatsAppreciationChamp[data-cle-appreciation="{}"]'
PAGES = "document.querySelector('#feuilleImpressionFiche')?.contentDocument"


async def presse_papiers(page):
    """Ce que le presse-papiers contient, par type."""
    return await page.evaluate("""async () => {
      const [element] = await navigator.clipboard.read();
      return Object.fromEntries(await Promise.all(element.types.map(async type => [type, await (await element.getType(type)).text()])));
    }""")


async def choisir(page, ligne):
    """Ouvre « Copier ou imprimer » et choisit une ligne."""
    await page.click("[data-copier-ou-imprimer]")
    await page.locator(f"{MENU} .ligneDeMenu", has_text=ligne).click()
    await page.wait_for_timeout(150)


async def poser_la_classe(page):
    """Trois élèves : une a tout, un n'a qu'une évaluation, la dernière n'a rien."""
    await page.evaluate("""() => {
      window.__sansImpression = true;
      Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé'], horsTirage: []});
      const code = valeur => ({code: valeur, date: '2026-11-05'});
      Store.set('resultats', {competences: [{id: 'lire', disc: 'francais', lib: 'Lire des syllabes', dom: '', per: []}],
        evals: {lire: {Alice: code('A'), Bruno: code('PA')}}, note: 20, niveaux: null, lsu: {nombrePeriodes: 2},
        appr: {1: {Alice: {generale: 'Un bon début.', disciplines: {francais: '- lit bien, 3 < 5'}, positionnements: {}}}}});
      Resultats.retablir({vue: 'appr', eleve: 'Alice', perA: 1, modeAppreciations: 'eleve'});
      afficherVue('res');
    }""")


async def controler_la_copie(page):
    """Un champ, le bilan d'un élève, le tableau de la classe."""
    await page.click(CHAMP.format("g") + " .resultatsCopier")
    await page.wait_for_timeout(100)
    verifier((await presse_papiers(page))["text/plain"] == "Un bon début.", "« Copier » prend le texte du champ")
    await page.click("[data-copier-ou-imprimer]")
    await page.screenshot(path="resultats_copier.png")
    await page.keyboard.press("Escape")
    await choisir(page, "Copier le bilan d'Alice")
    copie = await presse_papiers(page)
    attendu = "Bilan d'Alice\nCP · Semestre 1\n\nFrançais : atteint\n• Lire des syllabes : atteint\n- lit bien, 3 < 5\n\nAppréciation générale\nUn bon début."
    verifier(copie["text/plain"].replace("\r", "") == attendu, f"le bilan en texte : {copie['text/plain']!r}")
    verifier("<b>Appréciation générale</b>" in copie["text/html"], "et en forme, titres en gras")
    verifier("3 &lt; 5" in copie["text/html"], "ce que l'enseignant a tapé reste du texte")
    await choisir(page, "Copier les appréciations de la classe")
    copie = await presse_papiers(page)
    lignes = copie["text/plain"].replace("\r", "").split("\n")
    verifier(
        lignes[0] == "Élève\tAppréciation générale\tFrançais" and len(lignes) == 4, f"une ligne par élève : {lignes}"
    )
    verifier(copie["text/html"].count("<tr") == 4, "le même tableau pour un traitement de texte")


async def controler_l_impression(navigateur, page):
    """Le bilan d'un élève, puis ceux de la classe : un élève sans rien n'a pas de page."""
    await choisir(page, "Imprimer le bilan d'Alice")
    contenu = await page.evaluate(f"{PAGES}.documentElement.outerHTML")
    feuille = await navigateur.new_page()
    await feuille.set_content(contenu)
    await feuille.emulate_media(media="print")
    texte = await feuille.inner_text("body")
    verifier("Bilan d'Alice" in texte and "La famille" in texte and "%" not in texte, "le bilan, sans pourcentage")
    pdf = await feuille.pdf(prefer_css_page_size=True, print_background=True)
    verifier(pdf.count(b"/Type /Page") - pdf.count(b"/Type /Pages") == 1, "une seule feuille")
    entete = await feuille.locator(".pageA4Suivie > thead h1").all_inner_texts()
    verifier(entete == ["Bilan d'Alice"], "le prénom revient en tête de chaque feuille d'un bilan long")
    await feuille.close()
    await choisir(page, "Imprimer les bilans de la classe")
    titres = await page.evaluate(f"[...{PAGES}.querySelectorAll('h1')].map(titre => titre.textContent)")
    verifier(titres == ["Bilan d'Alice", "Bilan de Bruno"], f"une page par élève qui a un bilan : {titres}")
    verifier(await page.locator(".toast", has_text="Chloé").count() == 1, "et Glacis dit qui n'en a pas")


async def controler_l_ecran_par_discipline(page):
    """Toute la classe : le menu n'a que les deux lignes de la classe."""
    await page.click('[data-mode-appreciation="disc"]')
    await page.click("[data-copier-ou-imprimer]")
    lignes = await page.locator(f"{MENU} .ligneDeMenu b").all_inner_texts()
    verifier(lignes == ["Copier les appréciations de la classe", "Imprimer les bilans de la classe"], f"{lignes}")
    await page.keyboard.press("Escape")
    await page.click('[data-mode-appreciation="eleve"]')


async def controler_ce_qui_reste_ferme(page):
    """Verrouillé, menu ouvert : il se ferme, et la page imprimée s'efface."""
    await page.evaluate(
        "async () => { const p = Store.get('prefs'); "
        "p.codeHash = await Code.empreinte('1234'); Store.set('prefs', p); Code.ouvert = true; Code.derniere = Date.now(); }"
    )
    await page.click("[data-copier-ou-imprimer]")
    await page.evaluate("Code.verrouiller(false)")
    await page.wait_for_timeout(200)
    reste = await page.evaluate(f"[document.querySelectorAll('{MENU}, [data-copier-ou-imprimer]').length, !!{PAGES}]")
    verifier(reste == [0, False], f"verrouillé : ni menu, ni bouton, ni page imprimée : {reste}")


async def main():
    """Le scénario entier, sur une page neuve."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        await contexte.grant_permissions(["clipboard-read", "clipboard-write"])
        page = await contexte.new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-12-10T10:00")
        await page.click("#btnStart")
        await poser_la_classe(page)
        await controler_la_copie(page)
        await controler_l_impression(navigateur, page)
        await controler_l_ecran_par_discipline(page)
        await controler_ce_qui_reste_ferme(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
