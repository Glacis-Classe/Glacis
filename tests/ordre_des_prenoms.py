"""L'ordre des prénoms, dans la vraie page et avec un vrai dossier : chaque fonctionnalité a son choix (alphabétique,
celui des réglages, « Mon ordre »), qui ne change que ce qu'elle montre. Le tiroir ⚙ (flèches au clavier, glisser à la souris),
les colonnes selon la largeur, et surtout : un clic marque l'élève que l'on voit, dans chaque ordre. Puis le rechargement, un
remplaçant, et l'autre poste. Le calcul est éprouvé dans tests/logique/ordre-des-prenoms.test.js. Prénoms fictifs."""

import asyncio
from playwright.async_api import async_playwright
from commun import jusqua, lancer, mettre_l_ordinateur_a, relire, url, verifier

CLASSE = ["Zoé", "Élio", "Emma", "Bruno", "Marie-Antoinette", "Chloé", "Tom", "Aya", "Paul", "Lina"]
DE_A_A_Z = ["Aya", "Bruno", "Chloé", "Élio", "Emma", "Lina", "Marie-Antoinette", "Paul", "Tom", "Zoé"]
INSTANT = "2026-11-05T08:40"
LIRE_ELEVES = "Store.lire('reglages/eleves.json')"
TIROIR = "#panneau-{} .tiroirReglages"


async def ouvrir(navigateur, erreurs, vider=False):
    """Ouvre Glacis sur le dossier du navigateur ; « vider » : une classe neuve, avec deux compétences à évaluer."""
    page = await navigateur.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await mettre_l_ordinateur_a(page, INSTANT)
    await page.goto(f"{url()}?t={INSTANT}")
    await page.click("#btnStart")
    await page.evaluate(
        """async ([classe, vider]) => {
          const dossier = await navigator.storage.getDirectory();
          if (vider) for await (const nom of dossier.keys()) await dossier.removeEntry(nom, {recursive: true});
          await Dossier.brancher(dossier);
          if (!vider) return;
          Store.set('eleves', {...Store.get('eleves'), liste: classe, horsTirage: [], niveaux: ['CP']});
          Store.set('resultats', {...structuredClone(Store.get('resultats')), competences: ['Lire', 'Écrire'].map((lib, rang) =>
            ({id: 'c' + rang, disc: 'francais', lib, per: [1, 2, 3, 4, 5], dom: ''}))});
          await Store.vider();
        }""",
        [CLASSE, vider],
    )
    return page


async def textes(page, selecteur):
    """Les prénoms montrés, dans l'ordre de la page."""
    return [texte.strip() for texte in await page.locator(selecteur).all_inner_texts()]


async def choisir(page, fonctionnalite, choix):
    """Coche un ordre, ou une disposition, dans le réglage ouvert."""
    groupe = "ordreDisposition" if choix in ("lignes", "colonnes") else "ordreChoix"
    await page.locator(f'[name="{groupe}-{fonctionnalite}"][value="{choix}"]').check()


async def verifier_l_appel(page):
    """L'appel de A à Z : le tiroir reste ouvert pendant que la fenêtre se redessine, et un clic marque le prénom cliqué."""
    await page.evaluate("PanneauAppel.ouvrir()")
    verifier(await textes(page, "#appelNoms .tag") == CLASSE, "sans choix, l'appel suit l'ordre des réglages")
    await page.click("#panneau-appel .boutonReglagesPanneau")
    await choisir(page, "appel", "alphabetique")
    verifier(await textes(page, "#appelNoms .tag") == DE_A_A_Z, "appel de A à Z")
    verifier(await page.locator(TIROIR.format("appel") + ".ouvert").count() == 1, "le tiroir reste ouvert")
    await page.locator("#appelNoms .tag").nth(0).click()
    verifier(await page.locator(TIROIR.format("appel") + ".ouvert").count() == 0, "un clic à côté referme le tiroir")
    verifier(not await page.evaluate("absents()"), "ce clic-là ne marque personne")
    for rang in (3, 1):  # Élio, puis Bruno
        await page.locator("#appelNoms .tag").nth(rang).click()
    absents = await relire(lambda: page.evaluate("absents()"), lambda noms: len(noms) == 2)
    verifier(sorted(absents) == ["Bruno", "Élio"], f"les prénoms cliqués sont absents : {absents}")
    verifier(await textes(page, ".appelAbsents .appelLigneEleve b") == ["Bruno", "Élio"], "les absents, de A à Z")
    await page.evaluate("void Appel.prevoir()")
    verifier(await textes(page, "#appNom option") == DE_A_A_Z, "« Prévoir une absence », de A à Z")
    await page.click(".fenetreDialogue [data-annuler]")
    await page.click("#boutonHistoriqueAppel")
    premier = page.locator(".appelHistoriqueTableau tbody tr").first
    await premier.wait_for()
    verifier("Aya" in await premier.inner_text(), "l'historique suit l'ordre de l'appel")
    await page.evaluate("Panneaux.fermer('historiqueAppel')")


async def ranger_a_la_main(page):
    """« Mon ordre » de la cantine : les flèches au clavier, puis un prénom glissé à la souris."""
    await page.evaluate("Panneaux.fermer('appel'); Cantine.ouvrir('appel')")
    verifier(await textes(page, "#cantineEtiquettes .tag") == CLASSE, "la cantine garde son ordre à elle")
    await page.click("#panneau-cantine .boutonReglagesPanneau")
    await choisir(page, "cantine", "defini")
    verifier(await textes(page, "#cantineEtiquettes .tag") == CLASSE, "« Mon ordre » part de l'ordre affiché")
    monter = page.locator('[data-prenom-range="Emma"] [data-sens="haut"]')
    await monter.focus()
    for _ in range(3):  # deux crans, puis la flèche s'éteint : le curseur est sur l'autre
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(100)
    verifier(
        (await textes(page, "#cantineEtiquettes .tag"))[:3] == ["Zoé", "Emma", "Élio"],
        "les flèches au clavier : deux crans vers le haut, un vers le bas",
    )
    lignes = page.locator("#panneau-cantine .ordreLigne")
    await lignes.nth(4).scroll_into_view_if_needed()
    depart, arrivee = await lignes.nth(4).bounding_box(), await lignes.nth(1).bounding_box()
    await page.mouse.move(depart["x"] + 60, depart["y"] + 20)
    await page.mouse.down()
    await page.mouse.move(arrivee["x"] + 60, arrivee["y"] + 5, steps=12)
    verifier((await textes(page, "#cantineEtiquettes .tag"))[1] == "Emma", "rien n'est rangé avant qu'on lâche")
    await page.mouse.up()
    attendu = ["Zoé", "Marie-Antoinette", "Emma", "Élio", "Bruno", *CLASSE[5:]]
    verifier(await textes(page, "#cantineEtiquettes .tag") == attendu, "un prénom glissé à la souris")
    return attendu


async def nombre_de_colonnes(page):
    """Les colonnes que forment vraiment les prénoms de la cantine."""
    return await page.evaluate(
        "new Set([...document.querySelectorAll('#cantineEtiquettes .tag')].map(e => Math.round(e.getBoundingClientRect().left))).size"
    )


async def verifier_les_colonnes(page, attendu):
    """En colonnes : autant que la fenêtre en tient, aucune vide, aucun prénom coupé ; un clic marque toujours le bon."""
    await choisir(page, "cantine", "colonnes")
    await page.click("#panneau-cantine .boutonReglagesPanneau")
    larges = await nombre_de_colonnes(page)
    await page.evaluate("$('#panneau-cantine').style.width = '26rem'")
    verifier(
        await jusqua(
            page,
            f"!!$('#cantineEtiquettes') && +$('#cantineEtiquettes').style.getPropertyValue('--colonnes') < {larges}",
        ),
        f"moins de colonnes dans une fenêtre étroite (large : {larges})",
    )
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('#cantineEtiquettes .tag')].every(e => e.scrollWidth <= e.clientWidth && e.offsetHeight >= 40)"
        ),
        "aucun prénom coupé, des étiquettes assez hautes",
    )
    verifier(await textes(page, "#cantineEtiquettes .tag") == attendu, "les colonnes ne changent pas l'ordre")
    await page.locator("#cantineEtiquettes .tag").nth(1).click()
    verifier(await page.evaluate("Cantine.liste()") == ["Marie-Antoinette"], "le clic marque le prénom montré")
    verifier(await page.locator("#cantineEtiquettes.enColonnes").count() == 1, "toujours en colonnes après un clic")
    await page.click('[data-onglet-cantine="inscrire"]')
    verifier(await textes(page, "#cantineInscriptionEleves .tag") == attendu, "les inscriptions à l'avance")
    await page.click('[data-onglet-cantine="historique"]')
    await page.locator(".cantineCompteurRepas .tag").first.wait_for()
    repas = [texte.rsplit(" ", 1)[0] for texte in await textes(page, ".cantineCompteurRepas .tag")]
    verifier(repas == attendu, f"les repas du mois : {repas}")
    await page.evaluate("Panneaux.fermer('cantine')")


async def verifier_la_fenetre_des_eleves(page):
    """Tirage, groupes et métiers : l'écrou suit le mode affiché, et chacun a son ordre."""
    await page.evaluate("Tirage.ouvrir('tirage')")
    ecrou = page.locator("#panneau-tirage .boutonReglagesPanneau")
    await ecrou.click()
    await choisir(page, "tirage", "alphabetique")
    await choisir(page, "tirage", "colonnes")
    verifier(await textes(page, "#tirageEleves .tag") == DE_A_A_Z, "tirage de A à Z")
    for geste in ({}, {"delay": 800}, {"button": "right"}):  # un clic, un appui long, un clic droit
        await page.locator("#tirageEleves .tag").nth(0).click(**geste)
        passes = await page.evaluate("[Store.get('tirage').passes.length, Tirage.prepare || null]")
        verifier(passes == [0, None], f"le geste qui referme le tiroir ne marque ni ne prépare personne : {passes}")
        await ecrou.click()
    await page.locator('#ongletsDeLaClasse [data-mode="groupes"]').click()
    verifier(await page.locator(TIROIR.format("tirage") + ".ouvert").count() == 0, "changer de mode referme le tiroir")
    await ecrou.click()
    verifier(await textes(page, "[data-eleve-exclu]") == CLASSE, "les groupes gardent leur ordre")
    await choisir(page, "groupes", "alphabetique")
    verifier(await textes(page, "[data-eleve-exclu]") == DE_A_A_Z, "règles des groupes de A à Z")
    verifier(await textes(page, "#groupesRegleElevePremier option") == DE_A_A_Z, "menu « pas ensemble »")
    await page.select_option("#groupesRegleElevePremier", "Aya")  # la première du menu
    await page.select_option("#groupesRegleEleveSecond", "Tom")
    await choisir(page, "groupes", "reglages")
    paire = [await page.input_value(f"#groupesRegleEleve{rang}") for rang in ("Premier", "Second")]
    verifier(paire == ["Aya", "Tom"], f"les deux prénoms choisis pour une paire le restent : {paire}")
    await choisir(page, "groupes", "alphabetique")
    await page.locator("[data-eleve-exclu]").nth(2).click()
    exclus = await page.evaluate("Store.get('prefs').groupes?.exclus")
    verifier(exclus == ["Chloé"], f"le prénom cliqué est placé à la main : {exclus}")
    await page.locator('#ongletsDeLaClasse [data-mode="metiers"]').click()
    await page.click("#metiersElevesSansMetier")
    await page.evaluate("$('#panneau-tirage .boutonReglagesPanneau').click()")
    await page.evaluate("$('[name=\"ordreChoix-metiers\"][value=alphabetique]').click()")
    verifier(await textes(page, "#elevesSansMetier .tag") == DE_A_A_Z, "élèves sans métier : la liste ouverte suit")
    await page.evaluate("Panneaux.fermer('mtSans'); Panneaux.fermer('tirage')")


async def verifier_les_resultats(page):
    """Les résultats : l'ordre s'enregistre avec les réglages ; une note tapée au clavier va à l'élève de la ligne, même quand
    l'autre poste vient de changer la classe."""
    await page.evaluate("Resultats.ouvrir()")
    prenoms = ".resultatsGrille tbody .resultatsEnteteEleve"
    verifier(await textes(page, prenoms) == CLASSE, "la grille suit l'ordre des réglages")
    for bouton, ordre in (("[data-annuler]", CLASSE), ("[data-ok]", DE_A_A_Z)):
        await page.evaluate("void Resultats.reglerResultats()")
        await choisir(page, "resultats", "alphabetique")
        await page.click(f".fenetreDialogue {bouton}")
        verifier(await jusqua(page, "!$('.fenetreDialogue')", 3000), "la fenêtre des réglages se ferme")
        verifier(await textes(page, prenoms) == ordre, f"réglages des résultats, {bouton}")
    case = page.locator('[data-ligne-de-l-eleve="Bruno"] [data-rang-competence="0"]')
    await case.press("a")
    verifier(await page.evaluate("Resultats.codeDe('c0', 'Bruno')") == "A", "le code va à l'élève de la ligne")
    await page.locator('[data-ligne-de-l-eleve="Emma"] [data-rang-competence="1"]').focus()
    await page.evaluate("""() => {
      Store.set('eleves', {...Store.get('eleves'), liste: ['Agathe', ...Store.get('eleves').liste]});
      Resultats.donnees(); Resultats.ecranPerime = true; Resultats.suivreLeDossier();
    }""")
    ligne = await page.evaluate("document.activeElement.closest('tr')?.dataset.ligneDeLEleve")
    verifier(ligne == "Emma", f"une élève arrive au-dessus : le curseur reste sur Emma, lu {ligne}")
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste: Store.get('eleves').liste.slice(1)})")


async def verifier_la_lecture(page):
    """La fluence et la minute des syllabes : un petit écrou près du menu, l'élève déjà choisi le reste."""
    await page.evaluate("""() => { afficherVue('tab'); Tableau.choisirType?.('lecture');
      Lecture.regler(x => x.texte = 'Léo a vu la lune. Elle brille.'); Lecture.ouvrirSource({type: 'texte'}); }""")
    await jusqua(page, "document.querySelectorAll('#surfaceDuTableau .lectureMot').length > 3")
    await page.evaluate("Fluence.basculer()")
    await page.select_option("#fluenceEleve", "Tom")
    await page.click('[data-ecrou-ordre="fluence"]')
    await choisir(page, "fluence", "alphabetique")
    await page.set_viewport_size({"width": 1366, "height": 500})  # la liste défile, « Fermer » reste à l'écran
    await choisir(page, "fluence", "defini")
    await page.click('[data-prenom-range="Zoé"] [data-sens="haut"]')
    verifier(
        await page.evaluate("$('.ordreDialogue [data-ok]').getBoundingClientRect().bottom <= innerHeight"),
        "« Mon ordre » dans une fenêtre basse : le dernier prénom se déplace, « Fermer » reste à l'écran",
    )
    await choisir(page, "fluence", "alphabetique")
    await page.click(".fenetreDialogue [data-ok]")
    await page.set_viewport_size({"width": 1366, "height": 768})
    menu = await page.evaluate("[$('#fluenceEleve').value, [...$('#fluenceEleve').options].slice(1).map(o => o.text)]")
    verifier(menu == ["Tom", DE_A_A_Z], f"menu de la fluence : {menu}")


async def verifier_la_suite(navigateur, page, ordre_de_la_cantine, avant, erreurs):
    """Le dossier : la liste de la classe n'a pas bougé ; les choix reviennent après un rechargement, chez un remplaçant aussi."""
    await page.evaluate("Store.vider()")
    verifier(await page.evaluate(LIRE_ELEVES) == avant, "reglages/eleves.json est le même, à l'octet près")
    await page.close()
    page = await ouvrir(navigateur, erreurs)
    await page.evaluate("Cantine.ouvrir('appel')")
    verifier(await textes(page, "#cantineEtiquettes .tag") == ordre_de_la_cantine, "la cantine, après un rechargement")
    verifier(await page.locator("#cantineEtiquettes.enColonnes").count() == 1, "les colonnes, après un rechargement")
    await page.evaluate(
        "Panneaux.fermer('cantine'); ModeRemplacant.noter(true); Remplacant.montrerLeMode(); PanneauAppel.ouvrir()"
    )
    verifier(
        await textes(page, "#appelNoms .tag") == DE_A_A_Z, "le remplaçant voit l'appel dans l'ordre de l'enseignant"
    )
    fichier = await page.evaluate("Store.lire('reglages/ordre-des-prenoms.json')")
    await page.click("#panneau-appel .boutonReglagesPanneau")
    await choisir(page, "appel", "reglages")
    verifier(await textes(page, "#appelNoms .tag") == CLASSE, "le remplaçant range l'appel pour lui")
    await page.evaluate("Store.vider()")
    verifier(
        await page.evaluate("Store.lire('reglages/ordre-des-prenoms.json')") == fichier, "mais rien ne s'enregistre"
    )


async def main():
    """Joue le scénario dans une seule fenêtre, puis la rouvre."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        erreurs = []
        page = await ouvrir(contexte, erreurs, vider=True)
        avant = await page.evaluate(LIRE_ELEVES)
        await verifier_l_appel(page)
        attendu = await ranger_a_la_main(page)
        await verifier_les_colonnes(page, attendu)
        await verifier_la_fenetre_des_eleves(page)
        await verifier_les_resultats(page)
        await verifier_la_lecture(page)
        await verifier_la_suite(contexte, page, attendu, avant, erreurs)
        verifier(not erreurs, f"erreurs de la page : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune" if not erreurs else erreurs)


asyncio.run(main())
