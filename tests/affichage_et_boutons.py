"""Ce qui se voit et ce qui se clique : cantine validée sans code affiché en texte (et le détecteur de texte fautif,
tests/texte_en_code.js, qui répond à chaque sorte de faute), couleurs et colonne
surlignée du tableau de numération, bouton « Fermer » des fiches de l'Atelier, prénom à apostrophe affiché tel quel dans
la fenêtre « Retirer un élève », repas d'un jour passé corrigé, nom des boutons du dock devant l'emploi du temps."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import ESSAI_DU_DETECTEUR, url, lancer, verifier, relire, textes_signales

ADRESSE = url()

# le fond des cases d'en-tête, et le contour qui marque la colonne choisie
FOND = "(s => getComputedStyle(document.querySelector(s)).backgroundColor)"
CONTOUR = "(s => getComputedStyle(document.querySelector(s)).outlineStyle)"
UNITES = '.numerationRangs th[data-rang-colonne="u"]'
DIZAINES = '.numerationRangs th[data-rang-colonne="d"]'


# une faute de chaque sorte, posée exprès : ce que tests/texte_en_code.js doit signaler, et comment la page l'afficherait
POSER_UN_TEXTE = "(faute => document.body.insertAdjacentText('beforeend', faute))"
POSER_UN_CHAMP = """(faute => { const champ = document.createElement('input'); document.body.append(champ); champ.value = faute; })"""
POSER_UN_CHAMP_REMPLI = """(faute => { const champ = document.createElement('textarea'); champ.value = faute; document.body.append(champ); })"""
# un champ de nombre et une liste refusent la faute et restent vides : la marque va dans leur identifiant
POSER_UN_NOMBRE = """(faute => { const champ = document.createElement('input'), [marque, valeur] = faute.split(' ');
  champ.type = 'number'; champ.id = marque; champ.value = valeur; document.body.append(champ); })"""
POSER_UN_NOMBRE_ECRIT = """(faute => { const [marque, valeur] = faute.split(' ');
  document.body.insertAdjacentHTML('beforeend', `<input type="number" id="${marque}" value="${valeur}">`); })"""
POSER_UNE_LISTE = """(faute => { const liste = document.createElement('select'), [marque, valeur] = faute.split(' ');
  liste.id = marque; liste.append(new Option('CP')); document.body.append(liste); liste.value = valeur; })"""
POSER_UNE_BULLE = "(faute => { const bouton = document.createElement('button'); document.body.append(bouton); bouton.title = faute; })"
FAUTES_AFFICHEES = {
    "balise dans un texte": (POSER_UN_TEXTE, "<b>"),
    "undefined dans un texte": (POSER_UN_TEXTE, "undefined"),
    "NaN dans un texte": (POSER_UN_TEXTE, "NaN %"),
    "objet dans un texte": (POSER_UN_TEXTE, "[object Object]"),
    "undefined dans un champ": (POSER_UN_CHAMP, "undefined"),
    "NaN dans un champ": (POSER_UN_CHAMP, "NaN"),
    "objet dans un champ": (POSER_UN_CHAMP, "[object Object]"),
    "undefined dans un champ rempli avant d'être posé": (POSER_UN_CHAMP_REMPLI, "undefined"),
    "NaN dans un champ de nombre": (POSER_UN_NOMBRE, "NaN"),
    "NaN dans un champ de nombre écrit en HTML": (POSER_UN_NOMBRE_ECRIT, "NaN"),
    "undefined dans une liste de choix": (POSER_UNE_LISTE, "undefined"),
    "undefined dans une bulle d'aide": (POSER_UNE_BULLE, "undefined"),
}


async def verifier_le_detecteur(page):
    """Chaque sorte de faute affichée est signalée : un détecteur devenu sourd laisserait tout passer."""
    for rang, (sorte, (poser, faute)) in enumerate(FAUTES_AFFICHEES.items()):
        marque = f"{ESSAI_DU_DETECTEUR}-{rang}"
        await page.evaluate(f"{poser}({json.dumps(f'{marque} {faute}')})")

        async def signales(marque=marque):
            """Les messages du détecteur qui parlent de cette faute-là."""
            return [texte for texte in textes_signales if marque in texte]

        verifier(await relire(signales, bool, 5000), f"le détecteur de texte fautif ne voit pas : {sorte}")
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


async def verifier_un_repas_passe(page):
    """« Inscrire à l'avance » : reculer avant demain ouvre le dernier jour de classe dans l'historique, qui se corrige."""
    await page.evaluate("Cantine.retablir({ dateI: null, selectionHistorique: null }); Cantine.ouvrir('inscrire')")
    await page.click('[data-decalage-jour="-1"]')
    await page.wait_for_selector('.jourHistoriqueCantine.on[data-jour-cantine="2026-11-05"]')
    await page.click('[data-onglet-cantine="inscrire"]')
    await page.fill("#cantineDateAvance", "2026-10-13")
    await page.wait_for_selector('.jourHistoriqueCantine.on[data-jour-cantine="2026-10-13"]')
    await page.click('#cantineHistoriqueEleves [data-eleve="Bruno"]')
    await page.wait_for_selector('#cantineHistoriqueEleves .mange[data-eleve="Bruno"]')
    repas = await page.evaluate("Store.lireCle('jour:2026-10-13').then(j => j.cantine.liste)")
    verifier(repas == ["Bruno"], f"repas ajouté à un jour passé : {repas}")
    await page.evaluate("Panneaux.fermer('cantine')")


async def verifier_le_nom_des_boutons_du_dock(page):
    """Le nom affiché au survol du dock passe devant les activités de la semaine et de l'emploi du temps."""
    # le nom ne reçoit pas la souris : on la lui donne pour savoir ce qui est dessiné au-dessus à cet endroit
    await page.add_style_tag(content="#side .boutonLateral::before { pointer-events: auto !important; }")
    await page.click('#side [data-act="preparer"]')
    for onglet in ["semaine", "type"]:
        await page.click(f'[data-onglet-journee="{onglet}"]')
        await page.wait_for_selector(".grilleCarte")
        for bouton in await page.locator("#side .boutonLateral[data-act]:visible").all():
            await bouton.hover()
            devant = await bouton.evaluate(
                "b => { const r = b.getBoundingClientRect(), largeur = parseFloat(getComputedStyle(b, '::before').width); "
                "return [0.2, 0.5, 0.9].every(part => b.contains("
                "document.elementFromPoint(r.left - 16 - part * largeur, r.top + r.height / 2))); }"
            )
            nom = await bouton.get_attribute("data-nom")
            verifier(devant, f"{onglet} : le nom « {nom} » passe devant la grille")


async def main():
    """Une classe fictive, puis les écrans."""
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
        await verifier_un_repas_passe(page)
        await verifier_le_nom_des_boutons_du_dock(page)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
