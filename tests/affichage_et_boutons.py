"""Ce qui se voit et ce qui se clique : cantine validée sans code affiché en texte (et le détecteur de code affiché,
tests/texte_en_code.js, qui répond bien), couleurs et colonne
surlignée du tableau de numération, bouton « Fermer » des fiches de l'Atelier, prénom à apostrophe affiché tel quel dans
la fenêtre « Retirer un élève »."""

import asyncio
from playwright.async_api import async_playwright
from commun import ESSAI_DU_DETECTEUR, url, lancer, verifier, relire, textes_signales

ADRESSE = url()

# le fond des cases d'en-tête, et le contour qui marque la colonne choisie
FOND = "(s => getComputedStyle(document.querySelector(s)).backgroundColor)"
CONTOUR = "(s => getComputedStyle(document.querySelector(s)).outlineStyle)"
UNITES = '.numerationRangs th[data-rang-colonne="u"]'
DIZAINES = '.numerationRangs th[data-rang-colonne="d"]'


async def verifier_le_detecteur(page):
    """Un texte qui montre une balise est signalé : un détecteur devenu sourd laisserait tout passer."""
    await page.evaluate(f"document.body.insertAdjacentText('beforeend', '<b>{ESSAI_DU_DETECTEUR}</b>')")

    async def signales():
        return [texte for texte in textes_signales if ESSAI_DU_DETECTEUR in texte]

    verifier(await relire(signales, bool, 5000), "le détecteur de code affiché ne répond pas")
    await page.evaluate("document.body.lastChild.remove()")


async def verifier_la_cantine_validee(page):
    """Cantine validée : ses trois onglets ; dans l'historique, la coche dessinée et « validé », pas le code du dessin."""
    await page.evaluate(
        "(() => { const j = structuredClone(jour()); j.cantine = { liste: ['Bruno'], valide: true, heure: '08:45' }; "
        "Store.set(Store.cleJour(), j); Cantine.ouvrir('historique'); })()"
    )
    await page.wait_for_selector(".jourHistoriqueCantine i svg", state="attached", timeout=10000)
    textes = await page.locator(".jourHistoriqueCantine i").all_text_contents()
    verifier("validé" in textes and not any("<" in texte for texte in textes), f"cantine, historique : {textes}")
    # les autres écrans d'une cantine validée, pour le détecteur de code affiché
    await page.click(".jourHistoriqueCantine")
    for onglet in ["appel", "inscrire"]:
        await page.click(f'[data-onglet-cantine="{onglet}"]')
        await page.wait_for_timeout(300)
    await page.evaluate("Panneaux.fermer('cantine')")


async def verifier_les_couleurs_de_numeration(page):
    """Au CE2 : couleurs des rangs, teinte des classes et colonne surlignée, avec puis sans les couleurs."""
    await page.evaluate(
        "Numeration.regler(q => { q.niveau = 'CE2'; q.mode = 'chiffres'; q.couleurs = true; q.classes = { CE2: true }; }); "
        "Numeration.ouvrir()"
    )
    await page.wait_for_selector(UNITES)
    unites, dizaines = await page.evaluate(f"[{FOND}('{UNITES}'), {FOND}('{DIZAINES}')]")
    verifier(unites != dizaines, f"unités et dizaines ont chacune leur couleur : {unites} / {dizaines}")
    classes = await page.evaluate(
        "[...document.querySelectorAll('.numerationClasses th')].map(th => getComputedStyle(th).backgroundColor)"
    )
    verifier(len(set(classes)) == 2, f"la classe des mille se distingue de celle des unités : {classes}")
    await page.click(UNITES)
    contour = await page.evaluate(f"{CONTOUR}('{UNITES}')")
    verifier(contour == "solid", f"la colonne cliquée est entourée : {contour}")
    # la case à cocher et l'ouverture de la fenêtre posent la même classe : on la retire puis on la remet
    await page.evaluate("Numeration.regler(q => { q.couleurs = false; }); Numeration.construire()")
    unites, dizaines = await page.evaluate(f"[{FOND}('{UNITES}'), {FOND}('{DIZAINES}')]")
    verifier(unites != dizaines, f"sans les couleurs, seule la colonne surlignée se distingue : {unites} / {dizaines}")
    await page.click(UNITES)
    unites, dizaines = await page.evaluate(f"[{FOND}('{UNITES}'), {FOND}('{DIZAINES}')]")
    verifier(
        unites == dizaines, f"sans les couleurs ni surlignage, les colonnes sont pareilles : {unites} / {dizaines}"
    )
    await page.evaluate("Panneaux.fermer('numeration')")


async def verifier_le_retrait_d_un_eleve(page):
    """Le titre de la fenêtre montre l'apostrophe, pas son écriture en code."""
    await page.evaluate("Crochets.annoncer('classe:ouvrir')")
    await page.click('#panneau-classe [data-del="0"]')
    titre = await page.text_content(".fenetreDialogue h3")
    verifier(titre == "Retirer N'Golo de la classe", f"titre de la fenêtre de retrait : {titre}")
    await page.click(".fenetreDialogue [data-annuler]")
    await page.evaluate("Panneaux.fermer('classe')")


async def verifier_fermer_les_fiches(page):
    """Le bouton « Fermer » de la fenêtre des fiches la ferme."""
    await page.click('#side [data-act="atelier"]')
    await page.click("#atelierFiches")
    await page.click(".fenetreDialogue.atelierFichesFenetre [data-annuler]")
    ouvertes = await page.locator(".atelierFichesFenetre").count()
    verifier(ouvertes == 0, f"« Fermer » ferme la fenêtre des fiches ({ouvertes} restée ouverte)")


async def main():
    """Une classe fictive, puis les quatre écrans."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page(viewport={"width": 1366, "height": 768})
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(ADRESSE + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate("Store.set('eleves', { liste: [\"N'Golo\", 'Bruno'], horsTirage: [], niveaux: ['CE2'] })")
        await verifier_le_detecteur(page)
        await verifier_la_cantine_validee(page)
        await verifier_les_couleurs_de_numeration(page)
        await verifier_le_retrait_d_un_eleve(page)
        await verifier_fermer_les_fiches(page)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
