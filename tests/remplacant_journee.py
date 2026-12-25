"""Mode remplaçant : une journée entière, avec un code puis sans code. Le remplaçant entre sans code, fait l'appel, note les
activités, change la journée, laisse un message ; les données sensibles restent fermées à l'écran et dans le stockage, et le
programme de l'enseignant n'est pas touché. Glacis fermé puis rouvert reprend le remplacement. Au retour, l'enseignant (son
code, ou une question sans code) trouve « Pendant votre absence » : le message, l'appel, la journée changée qu'il garde ou
non. Classe fictive de huit élèves, mardi 10 et jeudi 12 novembre 2026."""

import asyncio, sys
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

CODE = "1234"
MARDI, JEUDI = "2026-11-10", "2026-11-12"
PREPARER_LA_CLASSE = """async avecUnCode => {
  const dossier = await navigator.storage.getDirectory();
  for await (const nom of dossier.keys()) await dossier.removeEntry(nom, {recursive: true});
  await DossierRetenu.set('dossier', dossier);
  Dossier.retablir({handle: dossier});
  await Dossier.brancher(dossier);
  const eleves = ['Alice','Bastien','Chloé','Driss','Emma','Fadel','Gina','Hugo'];
  Store.set('eleves', {...structuredClone(DEFAUTS.eleves), liste: eleves, groupes: {jamais: [['Alice','Bastien']]}});
  const creneau = (id, titre, debut, fin, type) => ({id, titre, debut, fin, type, icone: 'livre'});
  const plan = [creneau('accueil','Accueil et appel','08:30','08:40','rituel'), creneau('lecture','Lecture','08:40','10:00','francais'),
    creneau('recreation','Récréation','10:00','10:15','pause'), creneau('calcul','Calcul','10:15','11:30','maths'),
    creneau('chorale','Chorale','13:30','15:00','arts'), creneau('images','Tri d’images','15:00','16:30','monde')];
  Store.set('edt', {...structuredClone(Store.get('edt')), source: 'fichier',
    jours: Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(jour => [jour, structuredClone(plan)]))});
  CahierJournal.enregistrerPlan(new Date(2026, 10, 10), structuredClone(plan), true);
  Store.set('resultats', {...structuredClone(DEFAUTS.resultats),
    competences: [{id:'lire', disc:'francais', lib:'Lire des syllabes', per:[2], niv:'CP'}], evals: {lire: {Alice: {code:'A'}}}});
  Store.set('jour:2026-11-09', {date:'2026-11-09', absents:['Hugo'], messageRemplacant:'Message du lundi',
    appel: {matin:{absents:['Hugo'], valide:'2026-11-09T08:35:00'}, apm:null, retards:{matin:[],apm:[]}, motifs:{Hugo:{motif:'malade'}}}});
  Store.set('prefs', {...Store.get('prefs'), infosRemplacant: 'Merci de votre venue.',
    ...(avecUnCode ? {codeHash: await Code.empreinte('1234')} : {})});
  await Store.vider();
}"""
LIRE_LE_FICHIER = """async chemin => {
  let dossier = await navigator.storage.getDirectory();
  const morceaux = chemin.split('/'), fichier = morceaux.pop();
  for (const nom of morceaux) dossier = await dossier.getDirectoryHandle(nom);
  return (await (await dossier.getFileHandle(fichier)).getFile()).text();
}"""


async def ouvrir_glacis(page, instant):
    """Ouvre (ou rouvre) Glacis à cet instant et attend que le dossier de la classe soit relu."""
    await page.goto(url() + f"?t={instant}")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.wait_for_timeout(300)


async def taper_le_code(page, chiffres=CODE):
    """Tape un code sur le pavé."""
    await page.locator(".codeSecretPave").wait_for()
    for chiffre in chiffres:
        await page.click(f'.codeSecretPave [data-touche="{chiffre}"]')


async def entrer_sans_code(page, avec_un_code):
    """« Je suis remplaçant·e » : aucun code demandé, l'accueil du remplaçant s'ouvre avec ses trois repères."""
    note = await page.locator("#startRempNote").inner_text()
    verifier(("Aucun code" in note) == avec_un_code, f"écran de départ, ce qu'ouvre le bouton : {note}")
    await page.click("#btnStartRemp")
    await page.locator("#panneau-remp").wait_for()
    texte = await page.locator("#panneau-remp").inner_text()
    verifier(await page.locator(".codeSecretPave").count() == 0, "aucun code demandé au remplaçant")
    verifier(
        "PAI non indiqués" in texte and "Sortie à 16 h 30" in texte and "Merci de votre venue." in texte,
        f"accueil : trois repères et le mot de l'enseignant : {texte[:300]}",
    )
    verifier(
        await page.locator('#side .boutonLateral[data-act="reglages"]').is_hidden(),
        "les Réglages ne sont pas proposés dans le dock",
    )
    await page.evaluate("Panneaux.fermer('remp'), 0")


async def verifier_ce_qui_est_ferme(page):
    """Résultats, jours passés, cantine des autres jours et règles des groupes : fermés, et l'écran le dit."""
    verifier(
        await page.evaluate("[Store.get('resultats').evals, Store.get('jour:2026-11-09', {absents: []}).absents]")
        == [{}, []],
        "ni les résultats ni le jour passé ne sont lus",
    )
    await page.evaluate("Resultats.ouvrir(), 0")
    await page.locator(".fenetreDialogue .donneesFermees").wait_for()
    await page.click(".fenetreDialogue [data-ok]")
    await page.evaluate("afficherVue('res'), 0")  # même montré par un autre chemin, l'écran reste fermé
    await page.locator("#vueResultats .donneesFermees").wait_for()
    texte = await page.locator("#vueResultats").inner_text()
    verifier("Alice" not in texte and "Lire des syllabes" not in texte, f"résultats fermés : {texte[:200]}")
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026, 10, 9)), 0")
    await page.wait_for_timeout(300)
    texte = await page.locator("#vuePreparer").inner_text()
    verifier(
        "Message du lundi" not in texte and "Réservé à l'enseignant" in texte, f"bilan passé fermé : {texte[:300]}"
    )
    await page.evaluate("afficherVue('journee'), Cantine.ouvrir(), 0")
    await page.click("[data-onglet-cantine=historique]")
    await page.locator("#panneau-cantine .donneesFermees").wait_for()
    await page.evaluate("Panneaux.fermer('cantine'), Tirage.ouvrir('groupes'), 0")
    await page.click("#panneau-tirage .boutonReglagesPanneau")
    await page.wait_for_timeout(200)
    texte = await page.locator("#panneau-tirage").inner_text()
    verifier("Ses règles s'appliquent" in texte, f"règles des groupes réservées, mais appliquées : {texte[:300]}")
    await page.evaluate("Panneaux.fermer('tirage'), Docs.ouvrirPanneau(), 0")
    await page.locator("#documentsOuvrirSansImporter").wait_for()
    verifier(
        await page.locator("#documentsImporter").count() == 0,
        "documents de la classe : on les lit, on n'y ajoute rien",
    )
    await page.evaluate("Panneaux.fermer('documents'), 0")


async def tenir_la_journee(page):
    """L'appel, le bilan des activités, une activité remplacée par une autre, le message."""
    await page.click("#chipPresents")
    await page.click("#appelNoms [data-eleve=Driss]")
    verifier(
        await page.locator("#panneau-appel select").count() == 0,
        "l'appel se fait, les motifs d'absence restent à l'enseignant",
    )
    await page.click("#appelValider")
    await page.evaluate("Panneaux.fermer('appel'), 0")
    await page.evaluate("""(async () => { const plan = creneaux(maintenant());
      await Deroule.statut(0, plan[0], 'fait'); await Deroule.statut(1, plan[1], 'partiel'); })()""")
    await page.click("#chipRemp")
    await page.click(".menuRemplacant .ligneDeMenu:has-text('Modifier la journée')")
    titre = page.locator("#panneau-plan [data-champ=titre]").nth(4)
    await titre.fill("Chant de fête")
    await titre.press("Tab")
    await page.click("#boutonEnregistrerJournee")
    await page.wait_for_function("creneaux(maintenant()).some(creneau => creneau.titre === 'Chant de fête')")
    await page.click("#chipRemp")
    await page.click(".menuRemplacant .ligneDeMenu:has-text('Message')")
    await page.fill("#remplacantMessage", "Journée agréable. Chloé a perdu une dent.")
    await page.fill("#remplacantRelais", "Reprendre page 24 avec Alice.")
    verifier(
        "Alice" in await page.locator("#remplacantAvis").inner_text(),
        "un prénom dans le mot du prochain remplaçant est signalé",
    )
    await page.fill("#remplacantRelais", "Le vidéoprojecteur met une minute à s'allumer.")
    await page.evaluate("Panneaux.fermer('remp'), 0")
    await page.evaluate("Remplacant.infos('message'), 0")
    ecrits = [await page.input_value(champ) for champ in ("#remplacantMessage", "#remplacantRelais")]
    verifier(
        "Chloé a perdu une dent" in ecrits[0] and "une minute" in ecrits[1],
        f"panneau fermé sans « Enregistrer » : rien n'est perdu : {ecrits}",
    )
    await page.click("#boutonEnregistrerMessage")
    await page.evaluate("Store.set('prefs', {...Store.get('prefs'), theme: 'essai'}); Store.vider()")


async def verifier_le_dossier(page, cahier_avant):
    """Dans le dossier : le programme de l'enseignant est intact, le travail du remplaçant est rangé à côté."""
    await page.wait_for_timeout(300)
    lire = lambda chemin: page.evaluate(LIRE_LE_FICHIER, chemin)
    verifier(await lire("cahier-journal/journees.json") == cahier_avant, "cahier journal de l'enseignant intact")
    travail = await lire("suivi/remplacement.json")
    verifier("Chant de fête" in travail and MARDI in travail, f"journée changée rangée à part : {travail[:200]}")
    verifier('"A"' in await lire("resultats/resultats.json"), "résultats intacts")
    verifier("essai" not in await lire("reglages/preferences.json"), "un réglage du remplaçant n'est pas enregistré")
    verifier("Driss" in await lire(f"suivi/{MARDI}.json"), "l'appel du jour est enregistré")


async def reprendre_apres_une_fermeture(page):
    """Glacis fermé puis rouvert : le remplacement continue, « Commencer » ne l'ouvre pas à un remplaçant."""
    await ouvrir_glacis(page, f"{MARDI}T16:40")
    verifier(
        "en cours" in await page.locator("#startRempNote").inner_text(), "l'écran de départ dit qu'un remplacement dure"
    )
    await page.click("#btnStartRemp")
    await page.locator("#panneau-remp").wait_for()
    verifier(
        await page.evaluate(
            "[ModeRemplacant.actif(), creneaux(maintenant())[4].titre, jour().messageRemplacant, Object.keys(Store.get('resultats').evals)]"
        )
        == [True, "Chant de fête", "Journée agréable. Chloé a perdu une dent.", []],
        "le mode, la journée changée et le message sont retrouvés ; les résultats restent fermés",
    )


async def revenir_en_enseignant(page, avec_un_code):
    """L'enseignant revient : son code (un code faux ne suffit pas), ou une question s'il n'en a pas."""
    await ouvrir_glacis(page, f"{JEUDI}T08:10")
    await page.click("#btnStart")
    if avec_un_code:
        await taper_le_code(page, "0000")
        await page.locator(".fenetreDialogue", has_text="Code incorrect").wait_for()
        verifier(await page.evaluate("ModeRemplacant.actif()"), "un code faux ne rend pas la classe")
        await taper_le_code(page)
    else:
        await page.click(".fenetreDialogue .actionPrincipale")
    await page.locator("#panneau-retour").wait_for()
    verifier(
        await page.evaluate("[ModeRemplacant.actif(), Store.get('resultats').evals.lire?.Alice?.code]") == [False, "A"],
        "l'enseignant retrouve ses résultats",
    )


async def revoir_l_absence(page):
    """« Pendant votre absence » : le message, l'appel, la journée changée gardée ; « Tout est vu » vide la liste."""
    panneau = page.locator("#panneau-retour")
    texte = await panneau.inner_text()
    verifier("Driss" in texte and "Chant de fête" in texte, f"appel et journée changée : {texte[:400]}")
    if await panneau.locator("[data-lettre]").count():
        await panneau.locator("[data-lettre]").first.click()
    verifier("perdu une dent" in await panneau.inner_text(), "le message du remplaçant se lit")
    await panneau.locator("[data-programme=garder]").first.click()
    await page.wait_for_function(f"Store.get('cj').jours['{MARDI}'].plan[4].titre === 'Chant de fête'")
    await panneau.locator("[data-tout-est-vu]").click()
    await panneau.wait_for(state="detached")
    verifier(await page.evaluate("TravailRemplacant.aRevoir()") == [], "plus rien à revoir")
    verifier(await page.locator("#chipRemp").is_hidden(), "le bouton du haut disparaît")
    verifier(await page.evaluate("JournalErreurs.liste()") == [], "journal des erreurs vide")


async def jouer_la_journee(navigateur, avec_un_code, erreurs):
    """La journée entière, dans un navigateur neuf."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await ouvrir_glacis(page, f"{MARDI}T08:20")
    await page.evaluate(PREPARER_LA_CLASSE, avec_un_code)
    cahier_avant = await page.evaluate(LIRE_LE_FICHIER, "cahier-journal/journees.json")
    await ouvrir_glacis(page, f"{MARDI}T10:20")
    await entrer_sans_code(page, avec_un_code)
    await verifier_ce_qui_est_ferme(page)
    await tenir_la_journee(page)
    await verifier_le_dossier(page, cahier_avant)
    await reprendre_apres_une_fermeture(page)
    await revenir_en_enseignant(page, avec_un_code)
    await revoir_l_absence(page)
    print("journée de remplacement", "avec un code" if avec_un_code else "sans code", "vérifiée", flush=True)
    await contexte.close()


async def main():
    """Joue la journée avec un code, puis sans."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for avec_un_code in (True, False):
            await jouer_la_journee(navigateur, avec_un_code, erreurs)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")
    sys.exit(1 if erreurs else 0)


asyncio.run(main())
