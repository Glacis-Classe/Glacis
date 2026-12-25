"""Le widget Journée : une demi-journée en grand, l'autre sur une ligne, l'activité dépliée sur place ; une colonne par niveau ;
couché en « Bandeau » sous la carte « Très large », proposé d'office à deux ou trois niveaux. Rien ne défile, rien n'est coupé."""

import asyncio
from playwright.async_api import async_playwright
from commun import lancer, url, verifier

# journée inventée : ce que les CE1 (et les CE2) font de leur côté, puis des activités communes
CLASSE = """([niveaux, taille]) => {
  Store.set('eleves', { ...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé'], horsTirage: [], niveaux, niveau: {} });
  const activite = (debut, fin, titre, type, icone, plus = {}) => ({ debut, fin, titre, type, icone, ...plus });
  const autres = titres => niveaux.length < 2 ? {} : { variantesParNiveau: Object.fromEntries(niveaux.slice(1).map((niveau, rang) => [niveau, titres[rang]])) };
  const plan = [
    activite('08:30', '08:50', 'Accueil, appel et cantine', 'rituel', 'calendrier'),
    activite('08:50', '09:50', 'Lecture : le son [ou]', 'francais', 'livre', { materiel: 'Manuel, ardoises',
      contenu: 'Objectif : lire et écrire le son [ou].\\n1. Découverte (20 min) : chercher des mots.\\n2. Manuel page 24 (40 min) : lire à deux.',
      ...autres([{ titre: 'Compréhension', contenu: '1. Relire (30 min)\\n2. Questions (30 min)' }, { titre: 'Grammaire : le verbe et son sujet' }]) }),
    activite('09:50', '10:10', 'Écriture cursive', 'francais', 'crayon', { materiel: 'Cahier du jour' }),
    activite('10:10', '10:25', 'Récréation', 'pause', 'ballon'),
    activite('10:25', '11:10', 'Mathématiques : compléter à 10', 'maths', 'calculMental', { materiel: 'Jetons' }),
    activite('11:10', '11:45', 'Éducation physique : jeux de ballon', 'eps', 'ballon', { lieu: 'Gymnase' }),
    activite('11:45', '13:30', 'Pause de midi', 'pause', 'repas'),
    activite('13:30', '14:30', "Production d'écrits", 'francais', 'crayon'),
    activite('14:30', '15:30', 'Questionner le monde : les aliments', 'qlm', 'loupe'),
    activite('15:30', '16:30', 'Arts plastiques', 'arts', 'palette'),
  ];
  const jours = {}; for (const jour of ['lundi', 'mardi', 'jeudi', 'vendredi']) jours[jour] = structuredClone(plan);
  Store.set('edt', { jours }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux();
  if (taille) Widgets.enregistrer([{ type: 'maintenant', x: 1, y: 1, taille: 'grand' }, { type: 'journee', x: 3, y: 1, taille }]);
  Widgets.dessiner(); rendreJournee(true); }"""
# rien ne défile et rien n'est coupé : le contenu tient dans la carte, le plus petit titre en pixels (hors activités finies et pauses)
TIENT = """(() => { const carte = $('#friseJournee'), zone = $('.rangeesDeLaJournee');
  const tailles = [...zone.querySelectorAll('.celluleDeLaJournee:not(.terminee, .pause) .titreDActivite')].map(titre => parseFloat(getComputedStyle(titre).fontSize));
  return { deborde: carte.scrollHeight > carte.clientHeight + 1 || carte.scrollWidth > carte.clientWidth + 1 || zone.scrollHeight > zone.clientHeight + 1 || zone.scrollWidth > zone.clientWidth + 1,
    titre: Math.round(Math.min(...tailles)) }; })()"""
TITRES = (
    "[...document.querySelectorAll('#rows .titreDActivite')].map(titre => titre.textContent.replaceAll('\\u00a0', ' '))"
)
DISPOSITION = "Widgets.disposition().map(place => `${place.type} ${place.taille}`)"
FENETRE = "#fenetreDActivite"


async def ouvrir(navigateur, erreurs, niveaux=("CP",), taille=None, ecran=(1366, 768)):
    """Ouvre Glacis un jeudi à 9 h 10 avec cette classe et cette taille du widget (aucune : la disposition d'office)."""
    largeur, hauteur = ecran
    page = await (await navigateur.new_context(viewport={"width": largeur, "height": hauteur})).new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(f"{url()}?t=2026-11-05T09:10")
    await page.click("#btnStart")
    await page.wait_for_timeout(400)
    await page.evaluate(CLASSE, [list(niveaux), taille])
    await page.wait_for_timeout(300)
    return page


async def texte_simple(zone):
    """Le texte affiché d'un élément, ses espaces insécables (devant « : ») écrites comme les autres."""
    return (await zone.inner_text()).replace("\u00a0", " ")


def cellule(page, rang, niveau=None):
    """L'activité de ce rang dans le widget, celle d'un niveau quand chacun a la sienne."""
    precision = f'[data-niveau="{niveau}"]' if niveau else ""
    return page.locator(f'#rows .celluleDeLaJournee[data-rang="{rang}"]{precision}')


async def controler_les_demi_journees(page):
    """Le matin en grand, l'après-midi sur une ligne ; un clic les échange ; passer à la suite ramène celle du moment."""
    titres = await page.evaluate(TITRES)
    verifier(titres[0] == "Accueil, appel et cantine" and titres[-1] == "Pause de midi", f"le matin : {titres}")
    resume = await page.inner_text("#rows .autreDemiJournee")
    verifier("Après-midi" in resume and "Arts plastiques" in resume, f"l'après-midi tient sur une ligne : {resume}")
    await page.click("#rows .autreDemiJournee")
    titres = await page.evaluate(TITRES)
    verifier(titres == ["Production d'écrits", "Questionner le monde : les aliments", "Arts plastiques"], str(titres))
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(300)
    verifier("Récréation" in await page.evaluate(TITRES), "passer à la suite montre de nouveau le matin")


async def controler_ce_qui_sert_maintenant(page):
    """L'heure qu'il est, l'étape en cours, le matériel à sortir pour l'activité suivante."""
    heure = await page.inner_text("#rows .rangeeDeLaJournee.maintenant .heureActuelle")
    verifier(heure == "9 h 10", f"l'heure qu'il est, à sa rangée : {heure}")
    etape = await texte_simple(page.locator("#rows .enCours .precisionDActivite"))
    verifier(etape.startswith("Étape 1 : Découverte") or etape.startswith("Étape 2"), f"l'étape en cours : {etape}")
    materiel = await texte_simple(cellule(page, 2).locator(".precisionDActivite"))
    verifier(materiel == "À sortir : Cahier du jour", f"le matériel de l'activité suivante : {materiel}")


async def controler_l_activite_depliee(page):
    """Déplier montre la séance entière sans rien cacher ; Entrée la replie."""
    await cellule(page, 1).locator(".ouvrirLaCellule").click()
    texte = await page.inner_text("#rows .activiteDepliee")
    morceaux = ["lire et écrire le son [ou]", "Découverte", "lire à deux", "Manuel", "À revoir", "Ouvrir dans Préparer"]
    verifier(all(morceau in texte for morceau in morceaux), f"objectif, étapes, matériel et gestes : {texte}")
    verifier("C'est l'activité en cours" not in texte, "l'activité en cours n'a pas à le devenir")
    mesure = await page.evaluate(TIENT)
    verifier(not mesure["deborde"], f"une fois dépliée, tout tient encore : {mesure}")
    await page.keyboard.press("Enter")
    verifier(await page.locator("#rows .activiteDepliee").count() == 0, "Entrée sur l'activité ouverte la replie")


async def ouvrir_dans_preparer(page):
    """« Ouvrir dans Préparer » montre le jour de l'activité."""
    await cellule(page, 4).locator(".ouvrirLaCellule").click()
    await page.get_by_role("button", name="Ouvrir dans Préparer").click()
    await page.wait_for_timeout(500)
    vue = await page.evaluate("[Preparer.onglet, texteDeLaDate(Preparer.date)]")
    verifier(vue == ["jour", "2026-11-05"], f"« Ouvrir dans Préparer » montre ce jour : {vue}")


async def controler_un_niveau(navigateur, erreurs):
    """Une classe à un niveau, en « Grand »."""
    page = await ouvrir(navigateur, erreurs, taille="grand")
    mesure = await page.evaluate(TIENT)
    verifier(not mesure["deborde"] and mesure["titre"] >= 24, f"1366 × 768 : lisible, rien ne défile : {mesure}")
    await controler_ce_qui_sert_maintenant(page)
    await controler_l_activite_depliee(page)
    await controler_les_demi_journees(page)
    await ouvrir_dans_preparer(page)
    await page.context.close()
    page = await ouvrir(navigateur, erreurs, taille="grand", ecran=(1920, 1080))
    mesure = await page.evaluate(TIENT)
    verifier(not mesure["deborde"] and mesure["titre"] >= 34, f"1920 × 1080 : lisible, rien ne défile : {mesure}")
    await page.context.close()


async def controler_le_bandeau(page):
    """Couché : les niveaux nommés à gauche ; l'activité s'ouvre au-dessus, dans l'écran ; un second clic ou Échap la ferme."""
    niveaux = await page.locator("#rows .nomsDesNiveaux .pastilleNiveau").all_inner_texts()
    verifier(niveaux == ["CP", "CE1"], f"une ligne par niveau : {niveaux}")
    bouton = cellule(page, 1, "CE1").locator(".ouvrirLaCellule")
    await bouton.click()
    texte = await texte_simple(page.locator(FENETRE))
    verifier("CE1 : Compréhension" in texte and "Questions" in texte, f"l'activité des CE1 au-dessus : {texte}")
    dedans = await page.evaluate(
        f"(() => {{ const place = $('{FENETRE}').getBoundingClientRect(); return place.left >= 0 && place.top >= 0 && place.right <= innerWidth && place.bottom <= innerHeight; }})()"
    )
    verifier(dedans, "la fenêtre tient dans l'écran")
    await bouton.click()
    await page.wait_for_timeout(200)
    verifier(await page.locator(FENETRE).count() == 0, "un second clic la ferme")
    await bouton.click()
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(await page.locator(FENETRE).count() == 0, "Échap la ferme")
    await page.click("#boutonAutreDemi")
    verifier("Arts plastiques" in await page.evaluate(TITRES), "« Après-midi » est dans l'en-tête")
    await page.click("#boutonAutreDemi")


async def controler_un_niveau_a_la_fois(page):
    """Noter, puis « C'est l'activité en cours », pour les CE1 seulement : les CP restent où ils en sont."""
    await cellule(page, 1, "CE1").locator(".ouvrirLaCellule").click()
    await page.click(f'{FENETRE} .statutAChoisir[data-statut="partiel"]')
    await page.wait_for_timeout(300)
    en_cours = "Deroule.places(etatJournee()).map(place => `${place.niveau} ${place.rang}`)"
    places = await page.evaluate(en_cours)
    verifier(places == ["CP 1", "CE1 2"], f"les CE1 notés passent à la suite, seuls : {places}")
    classes = await page.evaluate(
        "['CP', 'CE1'].map(niveau => $(`#rows [data-rang=\"1\"][data-niveau=\"${niveau}\"]`).className)"
    )
    verifier("partiel" in classes[1] and "partiel" not in classes[0], f"seule la case des CE1 change : {classes}")
    await cellule(page, 1, "CE1").locator(".ouvrirLaCellule").click()
    await page.get_by_role("button", name="C'est l'activité en cours").click()
    await page.wait_for_timeout(300)
    places = await page.evaluate(en_cours)
    verifier(places == ["CP 1", "CE1 1"], f"les CE1 y reviennent, seuls : {places}")


async def controler_plusieurs_niveaux(navigateur, erreurs):
    """Deux puis trois niveaux : la disposition d'office, le bandeau, une colonne par niveau en « Grand »."""
    page = await ouvrir(navigateur, erreurs, ("CP", "CE1"))
    disposition = await page.evaluate(DISPOSITION)
    verifier(disposition == ["maintenant tresLarge", "journee bandeau"], f"proposée d'office : {disposition}")
    verifier(await page.evaluate("!Store.get('prefs').accueil?.widgets"), "proposée, pas enregistrée")
    mesure = await page.evaluate(TIENT)
    verifier(not mesure["deborde"] and mesure["titre"] >= 15, f"deux niveaux couchés : {mesure}")
    await controler_le_bandeau(page)
    await controler_un_niveau_a_la_fois(page)
    await page.context.close()
    for niveaux, taille, minimum in ((("CP", "CE1", "CE2"), None, 13), (("CP", "CE1", "CE2"), "grand", 13)):
        page = await ouvrir(navigateur, erreurs, niveaux, taille)
        mesure = await page.evaluate(TIENT)
        verifier(not mesure["deborde"] and mesure["titre"] >= minimum, f"trois niveaux, {taille} : {mesure}")
        colonnes = await page.evaluate(
            "$('#rows .enCours').closest('.rangeeDeLaJournee').querySelectorAll('.colonneDeLaRangee, .ligneDuNiveau').length"
        )
        verifier(colonnes == 3, f"une place par niveau : {colonnes}")
        await page.context.close()


async def main():
    """Un niveau, puis plusieurs, en même temps."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        await asyncio.gather(
            controler_un_niveau(navigateur, erreurs),
            controler_plusieurs_niveaux(navigateur, erreurs),
        )
        await navigateur.close()
    verifier(not erreurs, f"erreurs JS : {erreurs}")
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
