"""Cours double et triple sur l'Accueil : chaque niveau valide et passe à la suite sans les autres, les attend devant une récréation ou
une activité commune, y revient ; une colonne par niveau, rien ne dépasse de la carte à toutes les tailles ; « Ensuite » par niveau."""

import asyncio
from playwright.async_api import async_playwright
from commun import lancer, url, verifier

# séances inventées ; de 9 h à 10 h, les CE1 enchaînent deux activités pendant que les CP lisent
PLAN = """([niveaux, taille]) => {
  Store.set('eleves', { ...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé', 'David'], horsTirage: [], niveaux, niveau: {} });
  const etapes = 'Objectif : réussir seul\\n1. Rappel (5 min)\\n2. Exercices (25 min) : au cahier, puis avec un camarade\\n3. Correction (15 min)';
  const activite = (debut, fin, titre, type, icone, plus = {}) => ({ debut, fin, titre, type, icone, ...plus });
  const plan = [
    activite('08:30', '09:00', 'Accueil', 'rituel', 'calendrier'),
    activite('09:00', '10:00', 'Lecture', 'francais', 'livre', { niveau: 'CP', avec: 'CP', detail: 'Le son [ch]', materiel: 'Ardoises',
      contenu: 'Objectif : lire le son\\n1. Rappel (5 min)\\n2. Découverte (20 min) : écouter dix mots\\n3. Manuel p. 34 (15 min)\\n4. Étiquettes (20 min)' }),
    activite('09:00', '09:30', 'Fichier de maths', 'maths', 'nombres', { niveau: 'CE1', contenu: '1. Rappel (5 min)\\n2. Exercices (25 min)' }),
    activite('09:30', '10:00', 'Dictée', 'francais', 'crayon', { niveau: 'CE1', contenu: '1. Révision (10 min)\\n2. Dictée (20 min)' }),
    ...(niveaux.length > 2 ? [activite('09:00', '10:00', 'Grammaire', 'francais', 'livre', { niveau: 'CE2', contenu: '1. Tri (30 min)\\n2. Leçon (30 min)' })] : []),
    activite('10:00', '10:15', 'Récréation', 'pause', 'soleil'),
    activite('10:15', '11:00', 'Écriture', 'francais', 'crayon', { niveau: 'CP', contenu: etapes, materiel: 'Cahier d\\'écriture' }),
    activite('10:15', '11:00', 'Problèmes', 'maths', 'nombres', { niveau: 'CE1', contenu: etapes }),
    ...(niveaux.length > 2 ? [activite('10:15', '11:00', 'Conjugaison', 'francais', 'crayon', { niveau: 'CE2', contenu: etapes })] : []),
    activite('11:00', '11:30', 'Poésie', 'francais', 'livre'),
  ];
  const jours = {}; for (const jour of ['lundi', 'mardi', 'jeudi', 'vendredi']) jours[jour] = structuredClone(plan);
  Store.set('edt', { jours }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux();
  Widgets.enregistrer([{ type: 'maintenant', x: 1, y: 1, taille }, { type: 'ensuite', x: 1, y: 4, taille: 'moyen' }]);
  Widgets.dessiner(); rendreJournee(true); }"""
# la colonne d'un niveau en quelques mots : [titre, avance, boutons]
COLONNE = """niveau => { const c = document.querySelector(`[data-voie-du-niveau="${niveau}"]`), t = s => c.querySelector(s)?.textContent.trim() ?? '';
  return [t('.titreDeVoie b') || t('.suiteCommune b') || t('.finDeVoie'), t('.avanceDeVoie'), [...c.querySelectorAll('.piedDeVoie .btn')].map(b => b.textContent.trim() || b.ariaLabel).join(' | ')]; }"""
# ce qui sort de la carte, ou un bouton posé sur le texte d'à côté ; les colonnes cachées ne comptent pas
DEPASSE = """() => { const carte = document.querySelector('#now').getBoundingClientRect(), montrees = [...document.querySelectorAll('.voieDuMoment')].filter(c => c.getClientRects().length);
  const dedans = (r, d) => r.left >= d.left - 1 && r.right <= d.right + 1 && r.top >= d.top - 1 && r.bottom <= d.bottom + 1;
  return montrees.flatMap(c => { const cadre = c.getBoundingClientRect(), pied = c.querySelector('.piedDeVoie')?.getBoundingClientRect(), tete = c.querySelector('.teteDeVoie').getBoundingClientRect(), seance = c.querySelector('.corpsDeVoie');
    return [dedans(cadre, carte) || 'colonne', ...[...c.querySelectorAll('.piedDeVoie .btn, .teteDeVoie > *, .tempsDeVoie > *')].filter(n => n.getClientRects().length).map(n => dedans(n.getBoundingClientRect(), cadre) || n.className),
      seance.clientHeight > 30 || !seance.textContent || 'séance écrasée', !pied || pied.top >= tete.bottom - 1 || pied.left >= tete.right - 1 || 'boutons sur le titre'].filter(x => x !== true).map(x => c.dataset.voieDuNiveau + ' : ' + x); }); }"""
STATUTS = "Deroule.etat().journal.map(entree => `${entree.titre} ${entree.statut}`).sort()"


async def ouvrir(navigateur, erreurs, quand, niveaux, taille="grand", ecran=(1366, 768)):
    """Ouvre Glacis à l'heure donnée, avec cette classe et cette taille de carte."""
    largeur, hauteur = ecran
    page = await (await navigateur.new_context(viewport={"width": largeur, "height": hauteur})).new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(f"{url()}?t=2026-11-05T{quand}")
    await page.click("#btnStart")
    await page.wait_for_timeout(500)
    await page.evaluate(PLAN, [niveaux, taille])
    await page.wait_for_timeout(500)
    return page


async def valider(page, niveau):
    """« Valider CP » (ou un autre niveau), dans sa colonne."""
    await page.click(f'[data-voie-du-niveau="{niveau}"] .actionPrincipale')
    await page.wait_for_timeout(250)


async def attendre_les_autres(navigateur, erreurs):
    """Les CP finissent avant les CE1 : ils attendent devant la récréation ; les CE1 gardent leur travail et leur temps."""
    page = await ouvrir(navigateur, erreurs, "09:35", ["CP", "CE1"])
    titre, avance, boutons = await page.evaluate(COLONNE, "CP")
    verifier([titre, avance] == ["Lecture", ""] and "Valider CP" in boutons, f"les CP lisent : {titre}, {boutons}")
    verifier(await page.locator("#nowBtns .toutValider").count() == 1, "ensemble : « Tout valider » note tout le monde")
    await page.focus('[data-voie-du-niveau="CP"] .actionPrincipale')
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(250)
    attente = await page.locator('[data-voie-du-niveau="CP"]').inner_text()
    verifier("Récréation" in attente and "Les CE1 terminent" in attente, f"les CP attendent : {attente!r}")
    verifier("Lecture" in attente, "ce qu'ils ont fini reste écrit dans leur colonne")
    verifier(
        await page.locator('[data-voie-du-niveau="CP"] .actionPrincipale').count() == 0, "rien à valider en attendant"
    )
    verifier(await page.locator("#nowBtns .toutValider").count() == 0, "plus de « Tout valider » : niveaux décalés")
    verifier(
        await page.evaluate("!!document.activeElement.closest('[data-voie-du-niveau=\"CP\"]')"),
        "au clavier, on reste dans la colonne des CP",
    )
    verifier(await page.evaluate(STATUTS) == ["Lecture fait"], "seuls les CP sont notés")
    # la flèche des CE1 : leurs deux activités, « en partie » ; ils rejoignent les CP, et la classe repart ensemble
    await page.click('[data-voie-du-niveau="CE1"] .noterAutrement')
    menu = await page.locator(".menuActivite").inner_text()
    verifier("CE1" in menu, f"le menu nomme le niveau : {menu!r}")
    await page.click('.menuActivite [data-statut="partiel"]')
    await page.wait_for_timeout(250)
    statuts = await page.evaluate(STATUTS)
    verifier(statuts == ["Dictée partiel", "Fichier de maths partiel", "Lecture fait"], f"chacun sa note : {statuts}")
    verifier(await page.inner_text("#nowTitre") == "Récréation", "la récréation commence pour tous")
    await page.context.close()


async def prendre_de_l_avance(navigateur, erreurs):
    """Un niveau en avance le voit écrit et garde tout son temps ; il revient en arrière seul ; il commence une activité commune sans attendre."""
    page = await ouvrir(navigateur, erreurs, "10:40", ["CP", "CE1"])
    suite = await page.inner_text("#carteSuivante")
    verifier("Poésie" in suite and "CP" not in suite, f"« Ensuite » : une seule ligne, la même pour tous : {suite!r}")
    await valider(page, "CP")
    verifier(
        (await page.evaluate(COLONNE, "CP"))[0] == "Poésie"
        and await page.locator('[data-voie-du-niveau="CP"] .sansAttendre').count() == 1,
        "activité commune : attendre, ou commencer sans attendre",
    )
    await page.click('[data-voie-du-niveau="CP"] .sansAttendre')
    await page.wait_for_timeout(250)
    titre, avance, _ = await page.evaluate(COLONNE, "CP")
    verifier([titre, avance] == ["Poésie", "20 min d'avance"], f"commencée en avance : {titre}, {avance}")
    reste = await page.inner_text('[data-voie-du-niveau="CP"] .tempsDeVoie b')
    verifier(reste == "Encore 30 min", f"toute la durée prévue : {reste}")
    await page.click('[data-voie-du-niveau="CP"] .piedDeVoie .btn')
    await page.wait_for_timeout(250)
    titre = (await page.evaluate(COLONNE, "CP"))[0]
    verifier(titre == "Écriture", f"« Précédente » des CP, eux seuls : {titre}")
    verifier(await page.evaluate(STATUTS) == [], "revenir reprend la coche")
    await page.click("#nowBtns .toutValider")
    await page.wait_for_timeout(250)
    statuts = await page.evaluate(STATUTS)
    verifier(statuts == ["Problèmes fait", "Écriture fait"], f"« Tout valider » note chaque niveau : {statuts}")
    verifier(await page.inner_text("#nowTitre") == "Poésie", "et la classe passe à la suite")
    await page.context.close()


async def montrer_un_niveau_a_la_fois(navigateur, erreurs):
    """Cours triple en « Grand » : un onglet par niveau, une colonne à la fois ; « Ensuite » a une ligne par niveau."""
    page = await ouvrir(navigateur, erreurs, "08:50", ["CP", "CE1", "CE2"])
    lignes = await page.evaluate("[...document.querySelectorAll('.suiteDuNiveau b')].map(b => b.textContent)")
    verifier(lignes == ["Lecture", "Fichier de maths et Dictée", "Grammaire"], f"« Ensuite » par niveau : {lignes}")
    await page.click("#nowBtns .actionPrincipale")
    await page.wait_for_timeout(300)
    montrees = "[...document.querySelectorAll('.voieDuMoment')].filter(c => c.getClientRects().length).map(c => c.dataset.voieDuNiveau)"
    verifier(await page.evaluate(montrees) == ["CP"], "d'abord celui qui est avec l'enseignant")
    await page.click('[data-montrer-niveau="CE2"]')
    await page.wait_for_timeout(250)
    verifier(await page.evaluate(montrees) == ["CE2"], "un onglet touché montre son niveau")
    await valider(page, "CE2")
    onglet = await page.inner_text('[data-montrer-niveau="CE2"]')
    verifier("En attente" in onglet, f"l'onglet dit qu'il attend : {onglet!r}")
    await page.context.close()


async def tenir_dans_la_carte(navigateur, erreurs):
    """Deux et trois niveaux, à toutes les tailles, sur un iPad et deux écrans de classe, ensemble puis décalés : rien ne dépasse ni ne se recouvre."""
    places = asyncio.Semaphore(3)

    async def controler(niveaux, taille, ecran):
        """Une classe à ces niveaux, la carte à cette taille, sur cet écran : ensemble, puis décalés."""
        async with places:
            page = await ouvrir(navigateur, erreurs, "10:40", niveaux, taille, ecran)
            nom = f"{len(niveaux)} niveaux, {taille}, {ecran[0]}"
            verifier(not (reste := await page.evaluate(DEPASSE)), f"{nom} : {reste}")
            await valider(page, "CP")
            verifier(not (reste := await page.evaluate(DEPASSE)), f"{nom}, les CP attendent : {reste}")
            await page.evaluate("Deroule.commencerSansAttendre('CP')")
            await page.wait_for_timeout(250)
            verifier(not (reste := await page.evaluate(DEPASSE)), f"{nom}, les CP en avance : {reste}")
            await page.context.close()

    await asyncio.gather(
        *(
            controler(niveaux, taille, ecran)
            for ecran in ((1180, 820), (1366, 768), (1920, 1080))
            for taille in ("moyen", "grand", "large", "tresLarge")
            for niveaux in (["CP", "CE1"], ["CP", "CE1", "CE2"])
        )
    )


async def main():
    """Une classe à plusieurs niveaux avance à son rythme sur l'Accueil."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        await attendre_les_autres(navigateur, erreurs)
        await prendre_de_l_avance(navigateur, erreurs)
        await montrer_un_niveau_a_la_fois(navigateur, erreurs)
        await tenir_dans_la_carte(navigateur, erreurs)
        verifier(not erreurs, f"erreurs JS : {erreurs}")
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
