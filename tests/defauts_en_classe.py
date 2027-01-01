"""Les défauts visibles devant les élèves, trouvés dans la 6.2.0 : chaque contrôle rejoue le geste qui échouait. Barre des
Tableaux épinglée et bande de la Numération, onglets des Tableaux à l'ouverture, minuteur, Tirage, Monnaie au clavier, Lecture avec le sommaire, Journée couchée, écran bas et tablette en portrait.
Tous les contrôles se jouent, puis le scénario dit tout ce qui échoue."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import jusqua, lancer, url, verifier
from pdf_fixtures import pdf_de_texte

ELEVES = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaël", "Hugo"]
CLASSE = """([liste, niveaux]) => { Store.set('eleves', { ...Store.get('eleves'), liste, horsTirage: [], niveaux, niveau: {} }); }"""
# un cadre à l'écran : son haut, son bas
HAUT_ET_BAS = "selecteur => { const cadre = document.querySelector(selecteur).getBoundingClientRect(); return [cadre.top, cadre.bottom]; }"
ATTENTE = 700  # une fenêtre s'ouvre ou se ferme


async def ouvrir(navigateur, ecran=(1366, 768), quand="2026-11-05T09:10", niveaux=("CP",)):
    """Ouvre Glacis ce jour-là, avec des élèves inventés."""
    largeur, hauteur = ecran
    page = await (await navigateur.new_context(viewport={"width": largeur, "height": hauteur})).new_page()
    page.erreurs = []
    page.on("pageerror", lambda erreur: page.erreurs.append(str(erreur)))
    await page.goto(f"{url()}?t={quand}")
    await page.click("#btnStart")
    await page.wait_for_timeout(400)
    await page.evaluate(CLASSE, [ELEVES, list(niveaux)])
    return page


# ---------- les Tableaux ----------


async def la_bande_et_la_palette(navigateur, ecran):
    """Barre des Tableaux épinglée : la palette d'un outil ne couvre pas la bande des nombres."""
    page = await ouvrir(navigateur, ecran)
    await page.evaluate("Store.set('prefs', { ...Store.get('prefs'), dockEpingle: true })")
    await page.click('.boutonLateral[data-act="tableau"]')
    await page.click('.ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(ATTENTE)
    await page.click("#acColorier")
    await page.wait_for_timeout(ATTENTE)
    _, bas_de_la_bande = await page.evaluate(HAUT_ET_BAS, ".bande")
    haut_de_la_palette, _ = await page.evaluate(HAUT_ET_BAS, ".menuDuDock")
    verifier(
        bas_de_la_bande <= haut_de_la_palette,
        f"{ecran} : la bande finit à {bas_de_la_bande:.0f}, la palette commence à {haut_de_la_palette:.0f}",
    )
    _, bas_des_nombres = await page.evaluate(HAUT_ET_BAS, ".tableauNumerationZone")
    haut_de_la_bande, _ = await page.evaluate(HAUT_ET_BAS, ".bande")
    verifier(bas_des_nombres <= haut_de_la_bande + 1, f"{ecran} : les nombres finissent au-dessus de la bande")
    return page


# la place de chaque onglet des Tableaux, aussitôt l'écran ouvert, puis à la demande
ONGLETS = "[...document.querySelectorAll('.ongletSegmente[data-onglet-tableau]')].map(onglet => Math.round(onglet.getBoundingClientRect().left))"
OUVRIR_LES_TABLEAUX = f"""async () => {{ document.querySelector('.boutonLateral[data-act="tableau"]').click();
  for (let image = 0; image < 3; image++) await new Promise(requestAnimationFrame);
  return {ONGLETS}; }}"""


async def les_onglets_ne_bougent_plus(navigateur):
    """Pendant la classe, les onglets des Tableaux prennent leur place dès l'ouverture : un clic ne tombe pas à côté."""
    page = await ouvrir(navigateur, (1920, 1080))
    # avec un dossier de classe, le menu des séances enregistrées partage la barre avec les onglets
    await page.evaluate("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await page.evaluate(CLASSE, [ELEVES, ["CP"]])
    await page.evaluate("""() => { const plan = [
      { debut: '08:50', fin: '10:00', titre: 'Maths : grouper par dix', type: 'maths' },
      { debut: '10:00', fin: '11:30', titre: 'Questionner le monde : les aliments', type: 'qlm' } ];
      Store.set('edt', { jours: { jeudi: plan } }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux();
      rendreJournee(true); }""")
    await page.wait_for_timeout(300)
    places = await page.evaluate(OUVRIR_LES_TABLEAUX)
    await page.wait_for_timeout(1300)  # le battement de l'horloge redessine la barre chaque seconde
    ensuite = await page.evaluate(ONGLETS)
    verifier(places == ensuite, f"les onglets ont bougé après l'ouverture : {places} puis {ensuite}")
    return page


OUVRIR_LA_FICHE = """([nom, octets]) => {
  Lecture.ouvrirFichierLibre(new File([Uint8Array.from(atob(octets), lettre => lettre.charCodeAt(0))], nom));
  Lecture.ouvrirSource({ type: 'fichier', nom }); }"""
DEBORDE = "(() => { const surface = $('#surfaceDuTableau'); return surface.scrollWidth - surface.clientWidth; })()"


async def la_fiche_et_le_sommaire(navigateur):
    """Lecture, vue « Document » : le sommaire ouvert, la fiche tient dans la largeur qui reste, et le sommaire se ferme."""
    page = await ouvrir(navigateur)
    await page.evaluate("""Tableau.regler(reglages => { reglages.type = 'lecture';
      reglages.lecture = { ...(reglages.lecture || {}), affichage: 'document' }; }); Tableau.ouvrir('lecture'); 0""")
    fiche = pdf_de_texte([[(60, 740, "le lapin"), (60, 400, "le matin")], [(60, 740, "fin")]])
    await page.evaluate(OUVRIR_LA_FICHE, ["Lecture.pdf", base64.b64encode(fiche).decode()])
    await jusqua(page, "!!$('.pageDuPdf') && !!$('#lectureSommaire')")
    largeur = "Math.round($('.pageDuPdf').getBoundingClientRect().width)"
    avant = await page.evaluate(largeur)
    await page.click("#lectureSommaire")
    await page.wait_for_timeout(ATTENTE)
    deborde = await page.evaluate(DEBORDE)
    verifier(deborde <= 1, f"sommaire ouvert, la fiche dépasse de {deborde} pixels")
    await page.click("#lectureFermerSommaire", timeout=10000)
    await page.wait_for_timeout(ATTENTE)
    apres = await page.evaluate(largeur)
    verifier(apres >= avant, f"sommaire fermé, la fiche reprend sa largeur : {apres} au lieu de {avant}")
    return page


# ---------- les outils ----------


async def le_minuteur_jusqu_a_la_fin(navigateur):
    """« Jusqu'à la fin de l'activité » laisse le minuteur ouvert, qu'il le soit déjà ou non."""
    page = await ouvrir(navigateur)
    for fois in range(1, 4):
        await page.evaluate("Minuteur.jusquaFin(), 0")
        await page.wait_for_timeout(ATTENTE)
        ouvert = await page.locator("#panneau-minuteur").count()
        verifier(ouvert == 1, f"demande n° {fois} : le minuteur reste à l'écran")
        verifier(await page.evaluate("!!Minuteur.fin"), f"demande n° {fois} : il compte")
    return page


PRENOMS_PASSES = "Store.get('tirage')?.passes ?? []"
PREPARES = "[...document.querySelectorAll('#tirageEleves .prepare')].map(prenom => prenom.textContent.trim())"


async def le_tirage_au_doigt_et_au_clavier(navigateur):
    """Un appui long prépare l'élève sans le marquer « déjà passé » ; Entrée et Espace valent un clic."""
    page = await ouvrir(navigateur)
    await page.evaluate("Tirage.ouvrir('tirage'), 0")
    await page.wait_for_timeout(ATTENTE)
    prenom = page.locator("#tirageEleves .tag").nth(2)
    cadre = await prenom.bounding_box()
    await page.mouse.move(cadre["x"] + 10, cadre["y"] + 10)
    await page.mouse.down()
    await page.wait_for_timeout(900)
    await page.mouse.up()
    prepares, passes = await page.evaluate(PREPARES), await page.evaluate(PRENOMS_PASSES)
    verifier(len(prepares) == 1 and not passes, f"appui long : préparés {prepares}, déjà passés {passes}")
    await page.locator("#tirageEleves .tag").first.focus()
    await page.keyboard.press("Enter")
    passes = await page.evaluate(PRENOMS_PASSES)
    verifier(len(passes) == 1, f"Entrée marque l'élève « déjà passé » : {passes}")
    await page.keyboard.press("Space")
    passes = await page.evaluate(PRENOMS_PASSES)
    verifier(not passes, f"Espace le retire : {passes}")
    await page.keyboard.down("Enter")
    await page.keyboard.down("Enter")  # la touche gardée enfoncée se répète
    await page.keyboard.up("Enter")
    passes = await page.evaluate(PRENOMS_PASSES)
    verifier(len(passes) == 1, f"Entrée gardée enfoncée ne compte qu'une fois : {passes}")
    # clic droit : préparer, annuler, puis passer d'un élève à l'autre et revenir
    for rang, attendus in ((2, 0), (2, 1), (3, 1), (2, 1), (2, 0)):
        await page.locator("#tirageEleves .tag").nth(rang).click(button="right")
        prepares = await page.evaluate(PREPARES)
        nom = await page.locator("#tirageEleves .tag").nth(rang).text_content()
        verifier(prepares == [nom] * attendus, f"clic droit sur {nom} : préparés {prepares}")
    return page


async def la_monnaie_au_clavier(navigateur):
    """Entrée et Espace sur une pièce de la réserve la posent, une fois ; la souris aussi."""
    page = await ouvrir(navigateur)
    await page.evaluate("Monnaie.ouvrir(), 0")
    await page.wait_for_timeout(ATTENTE)
    await page.focus('.monnaieBoutonPiece[data-valeur-piece="100"]')
    await page.keyboard.press("Enter")
    await page.keyboard.press("Space")
    await page.keyboard.down("Enter")
    await page.keyboard.down("Enter")  # la touche gardée enfoncée se répète
    await page.keyboard.up("Enter")
    await page.click('.monnaieBoutonPiece[data-valeur-piece="200"]')
    pieces = await page.evaluate("Monnaie.tapis.map(piece => piece.valeur)")
    verifier(pieces == [100, 100, 100, 200], f"les pièces posées : {pieces}")
    return page


# ---------- la Journée ----------

# deux niveaux : la première activité, finie à 9 h 10, a des consignes ; la deuxième est en cours
JOURNEE = """() => {
  const consignes = { type: 'consignes', titre: 'Ma consigne', texte: '1. Sortir le cahier.\\n2. Écrire la date.' };
  const plan = [
    { debut: '08:30', fin: '08:50', titre: 'Accueil', type: 'rituel', ressources: [consignes] },
    { debut: '08:50', fin: '10:00', titre: 'Lecture', type: 'francais', variantesParNiveau: { CE1: { titre: 'Compréhension' } } },
    { debut: '10:00', fin: '11:30', titre: 'Mathématiques', type: 'maths' } ];
  Store.set('edt', { jours: { jeudi: plan } }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux();
  Widgets.dessiner(); rendreJournee(true); }"""
FENETRE = "#fenetreDActivite"


async def la_journee_couchee(navigateur):
    """Deux niveaux : un second clic ferme l'activité, même si la Journée s'est redessinée ; une activité finie ouvre encore ses
    documents."""
    page = await ouvrir(navigateur, niveaux=("CP", "CE1"))
    await page.evaluate(JOURNEE)
    await page.wait_for_timeout(300)
    bouton = page.locator('#rows [data-rang="1"][data-niveau="CE1"] .ouvrirLaCellule')
    await bouton.click()
    await page.evaluate("rendreJournee(true)")
    verifier(
        await bouton.get_attribute("aria-expanded") == "true", "redessiné, le bouton dit encore l'activité ouverte"
    )
    await bouton.click()
    await page.wait_for_timeout(300)
    verifier(
        await page.locator(FENETRE).count() == 0, "la Journée redessinée, un second clic ferme quand même l'activité"
    )
    finie = page.locator('#rows .resserree.terminee [data-rang="0"] .ouvrirLaCellule')
    await finie.click()
    await page.locator(f"{FENETRE} button", has_text="Ma consigne").click(timeout=10000)
    await page.wait_for_timeout(ATTENTE)
    verifier(await page.locator(FENETRE).count() == 0, "l'activité laisse la place à son document")
    verifier(await page.get_by_text("Sortir le cahier").is_visible(), "les consignes de l'activité finie s'ouvrent")
    return page


# ---------- les petits écrans ----------

# les textes affichés sous 13 pixels (à un cheveu près : un arrondi du navigateur), écran par écran
PETITS_TEXTES = """() => { const petits = new Set(), textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) { const porteur = textes.currentNode.parentElement;
    if (!textes.currentNode.textContent.trim() || !porteur.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const taille = parseFloat(getComputedStyle(porteur).fontSize);
    if (taille > 0 && taille < 12.95 && porteur.getClientRects().length) petits.add(`${taille} px : ${textes.currentNode.textContent.trim().slice(0, 30)}`); }
  return [...petits]; }"""
SEANCE = """() => { const plan = [
  { debut: '08:50', fin: '10:00', titre: 'Maths : grouper par dix', type: 'maths',
    contenu: '1. Découverte (40 min) : grouper.\\n2. Fichier (30 min) : page 12.' } ];
  Store.set('edt', { jours: { jeudi: plan } }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux();
  rendreJournee(true); }"""


async def les_textes_sur_un_ecran_bas(navigateur, niveaux):
    """1280 × 680 : aucun texte sous 13 pixels sur les cinq écrans ni dans l'appel, à un ou deux niveaux."""
    page = await ouvrir(navigateur, (1280, 680), niveaux=niveaux)
    await page.evaluate(SEANCE)
    for ecran in ("journee", "tab", "rit", "prep", "res", "appel"):
        await page.evaluate("ecran => { ecran === 'appel' ? Tirage.ouvrir(ecran) : afficherVue(ecran); }", ecran)
        await page.wait_for_timeout(500)
        petits = await page.evaluate(PETITS_TEXTES)
        verifier(not petits, f"écran bas, {niveaux}, {ecran} : {len(petits)} textes sous 13 px : {petits[:4]}")
    return page


async def la_tablette_en_portrait(navigateur):
    """820 × 1180 : l'horaire tient sur une ligne, la durée ne couvre pas le nom de l'étape, tous les onglets s'atteignent."""
    page = await ouvrir(navigateur, (820, 1180))
    await page.evaluate("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await page.evaluate(SEANCE)
    await page.wait_for_timeout(300)
    haut, bas = await page.evaluate(HAUT_ET_BAS, "#nowHeure")
    verifier(bas - haut < 40, f"l'horaire tient sur une ligne : {bas - haut:.0f} pixels de haut")
    couvert = await page.evaluate("""() => { const nom = document.createRange(), etape = $('.etapeDeSeance.ouverte');
      nom.selectNodeContents($('.texteDEtape b', etape)); const duree = $('.dureeDEtape', etape).getBoundingClientRect();
      return duree.width > 0 && duree.left < nom.getBoundingClientRect().right; }""")
    verifier(not couvert, "la durée ne couvre pas le nom de l'étape en cours")
    for ecran in ("tab", "rit", "prep", "res"):
        await page.evaluate("ecran => { afficherVue(ecran); }", ecran)
        await page.wait_for_timeout(500)
        caches = await page.evaluate("$('#barreGauche').scrollWidth - $('#barreGauche').clientWidth")
        verifier(caches <= 1, f"portrait, {ecran} : {caches} pixels d'onglets et de commandes hors d'atteinte")
    return page


ENSEMBLE = asyncio.Semaphore(3)  # pages ouvertes à la fois : au-delà, un ordinateur chargé fait attendre les gestes


async def jouer(controle, navigateur, *precisions):
    """Joue un contrôle dans sa propre page ; un geste impossible est noté, et les autres contrôles continuent."""
    nom = controle.__name__.replace("_", " ")
    try:
        async with ENSEMBLE:
            page = await controle(navigateur, *precisions)
            verifier(not page.erreurs, f"erreurs JS : {page.erreurs}")
            await page.context.close()
    except Exception as erreur:  # noqa: BLE001 (chaque contrôle se joue, même après un échec)
        verifier(False, f"{nom} : {str(erreur).splitlines()[0]}")


async def main():
    """Tous les contrôles, en même temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await asyncio.gather(
            *(jouer(la_bande_et_la_palette, navigateur, ecran) for ecran in ((1920, 1080), (1366, 768), (1280, 680))),
            jouer(les_onglets_ne_bougent_plus, navigateur),
            jouer(la_fiche_et_le_sommaire, navigateur),
            jouer(le_minuteur_jusqu_a_la_fin, navigateur),
            jouer(le_tirage_au_doigt_et_au_clavier, navigateur),
            jouer(la_monnaie_au_clavier, navigateur),
            jouer(la_journee_couchee, navigateur),
            *(jouer(les_textes_sur_un_ecran_bas, navigateur, niveaux) for niveaux in (("CP",), ("CP", "CE1"))),
            jouer(la_tablette_en_portrait, navigateur),
        )
        await navigateur.close()
    print("erreurs: aucune")  # celles des pages sont dites contrôle par contrôle


asyncio.run(main())
