"""Les étapes d'une séance dans la carte « En ce moment » : on les coche par leur numéro (un repère, jamais un statut),
« En partie » rappelle celles qui restent et le report n'écrit que celles-là ; chaque niveau a les siennes en cours double ;
les tailles « Large » et « Très large » prennent toute la largeur, la journée se resserre, rien ne dépasse."""

import asyncio
from playwright.async_api import async_playwright
from commun import JOURNEE_DEBOUT, lancer, url, verifier

SEANCE = """Objectif : lire et écrire des mots avec le son ou
1. Rappel (5 min) : les cartes des sons
2. Lecture au tableau (10 min) : les syllabes, puis les mots
3. Fichier p. 34 (15 min) : exercices 1 à 3
4. Correction collective (5 min)
Réussite : lire huit mots sur dix"""
SEANCE_CE1 = "1. Technique (5 min) : une addition au tableau\n2. Fichier p. 12 (15 min)\n3. Vérification (10 min)"
SEANCE_CE2 = "1. Tri de phrases (20 min)\n2. Leçon à recopier (20 min)"
POSER_LA_JOURNEE = """([niveaux, lecture, additions, grammaire]) => {
  Store.set('eleves', { ...Store.get('eleves'), liste: ['Alice', 'Bruno'], niveaux, niveau: {} });
  const activite = (debut, fin, titre, plus) => ({ debut, fin, titre, type: 'francais', icone: 'livre', ...plus });
  const plan = [activite('08:30', '09:00', 'Accueil'),
    activite('09:00', '10:00', 'Lecture', { contenu: lecture, materiel: 'Ardoises, étiquettes', ...(niveaux.length > 1 ? { niveau: 'CP', avec: 'CP' } : {}) }),
    ...(niveaux.length > 1 ? [activite('09:00', '10:00', 'Additions', { niveau: 'CE1', contenu: additions })] : []),
    ...(niveaux.length > 2 ? [activite('09:00', '10:00', 'Grammaire', { niveau: 'CE2', contenu: grammaire })] : []),
    activite('10:00', '10:15', 'Récréation', { type: 'pause' }), activite('10:15', '11:00', 'Écriture')];
  const jours = Object.fromEntries(['lundi', 'mardi', 'jeudi', 'vendredi'].map(nom => [nom, structuredClone(plan)]));
  Store.set('edt', { jours }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux(); rendreJournee(true); }"""
ETAPES = """[...document.querySelectorAll('#now .etapeDeSeance')].filter(etape => etape.getClientRects().length).map(etape =>
  [etape.querySelector('.numeroDEtape').getAttribute('aria-checked') === 'true', etape.classList.contains('ouverte')])"""
RIEN_NE_DEPASSE = """(() => { const carte = $('#now'), dedans = carte.getBoundingClientRect();
  return [...carte.querySelectorAll('.voieDuMoment, .etapeDeSeance, #nowBtns .btn, #nowReste')].filter(e => e.getClientRects().length)
    .every(e => { const place = e.getBoundingClientRect(); return place.left >= dedans.left && place.right <= dedans.right && place.bottom <= dedans.bottom + 1; }); })()"""


async def ouvrir(navigateur, niveaux, taille=(1920, 1080)):
    """Ouvre l'Accueil pendant la séance de 9 h, avec un, deux ou trois niveaux."""
    page = await (await navigateur.new_context(viewport={"width": taille[0], "height": taille[1]})).new_page()
    page.erreurs = []
    page.on("pageerror", lambda erreur: page.erreurs.append(str(erreur)))
    await page.goto(url() + "?t=2026-11-05T09:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate(POSER_LA_JOURNEE, [niveaux, SEANCE, SEANCE_CE1, SEANCE_CE2])
    await page.wait_for_timeout(300)
    return page


async def cocher_les_etapes(page):
    """Classe simple : lire la séance, cocher par le numéro, au clavier, ouvrir une autre étape."""
    textes = await page.evaluate(
        "[$('#now .objectifDeSeance').textContent, $('#now .apresLesEtapes').textContent, $('#now .materielDuMoment').textContent]"
    )
    verifier(
        "avec le son ou" in textes[0] and "huit mots" in textes[1] and "étiquettes" in textes[2],
        f"objectif, réussite, matériel : {textes}",
    )
    etapes = await page.evaluate(ETAPES)
    attendu = [[False, False], [False, False], [False, True], [False, False]]
    verifier(etapes == attendu, f"sans coche, l'étape ouverte est celle de l'horaire (la troisième) : {etapes}")

    await page.click("#now [data-cocher-etape='0']")
    verifier(
        await page.evaluate("document.activeElement.dataset.cocherEtape") == "0", "le clavier reste sur le numéro coché"
    )
    await page.keyboard.press("Tab")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Space")
    etapes = await page.evaluate(ETAPES)
    attendu = [[True, False], [True, False], [False, True], [False, False]]
    verifier(etapes == attendu, f"deux étapes cochées, la suivante est ouverte : {etapes}")
    garde = await page.evaluate(
        "[jour().deroule.etapes[etatJournee().plan[1].id], (jour().deroule.journal || []).filter(x => x?.statut).length]"
    )
    verifier(garde == [[0, 1], 0], f"cochées avec l'activité, sans lui donner de statut : {garde}")
    await page.click("#now [data-ouvrir-etape='3']")
    verifier((await page.evaluate(ETAPES))[3] == [False, True], "toucher une étape l'ouvre, sans la cocher")
    await page.click("#now [data-ouvrir-etape='3']")
    verifier((await page.evaluate(ETAPES))[2] == [False, True], "la toucher encore revient à l'étape en cours")


async def reporter_ce_qui_reste(page):
    """« En partie » dit les étapes qui restent, et le report n'écrit que celles-là."""
    await page.click("#nowBtns .noterAutrement")
    phrase = await page.inner_text(".menuActivite [data-statut=partiel] small")
    verifier(phrase == "Il reste les étapes 3 et 4", f"« Faite en partie » rappelle ce qui reste : {phrase}")
    await page.click(".menuActivite [data-statut=partiel]")
    await page.evaluate("void Apres.reporterPlusieurs(maintenant())")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_function("creneaux(new Date(2026, 10, 6))[1].report", timeout=5000)
    contenu = await page.evaluate("creneaux(new Date(2026, 10, 6))[1].contenu")
    debut = "↪ Suite de jeudi 5 : étape 3, Fichier p. 34 : exercices 1 à 3 ; étape 4, Correction collective · puis : Objectif"
    verifier(contenu.startswith(debut), f"le report n'écrit que les étapes qui restent : {contenu[:140]}")


async def plusieurs_niveaux(navigateur, taille):
    """Cours double et triple : à chacun ses étapes ; « Large » et « Très large » ; un niveau à la fois quand c'est étroit."""
    page = await ouvrir(navigateur, ["CP", "CE1", "CE2"], taille)
    onglets = "[...document.querySelectorAll('#now .voieDuMoment')].filter(voie => voie.getClientRects().length).map(voie => voie.getAttribute('aria-label'))"
    verifier(await page.evaluate(onglets) == ["CP"], "trois niveaux en « Grand » : celui qui est avec l'enseignant")
    await page.click("#now [data-montrer-niveau=CE1]")
    verifier(await page.evaluate(onglets) == ["CE1"], "l'onglet montre un autre niveau")
    await page.click("#now .voieDuMoment.montree [data-cocher-etape='0']")
    coches = await page.evaluate("Object.values(jour().deroule.etapes)")
    verifier(coches == [[0]], f"une étape cochée pour les CE1 seulement : {coches}")
    for nom, cases in [("large", [4, 2]), ("tresLarge", [4, 3])]:
        await page.evaluate(
            "Widgets.enregistrer([{ type: 'maintenant', x: 1, y: 1, taille: 'grand' }, { type: 'ensuite', x: 1, y: 4, taille: 'moyen' }])"
        )
        await page.evaluate("nom => { Widgets.dessiner(); Widgets.taille('maintenant', nom); }", nom)
        await page.wait_for_timeout(700)
        verifier(
            await page.evaluate(onglets) == ["CP", "CE1", "CE2"], f"{taille[0]}, {nom} {cases} : les trois colonnes"
        )
        verifier(await page.evaluate(RIEN_NE_DEPASSE), f"{taille[0]}, {nom} : rien ne dépasse de la carte")
    verifier(not page.erreurs, f"erreurs JS : {page.erreurs}")
    await page.close()


async def journee_resserree(navigateur):
    """Choisir « Large » à côté d'une grande Journée : elle prend une taille plus petite au lieu de tout refuser."""
    page = await ouvrir(navigateur, ["CP", "CE1"])
    await page.evaluate(JOURNEE_DEBOUT)
    await page.evaluate("Widgets.taille('maintenant', 'large')")
    await page.wait_for_timeout(700)
    disposition = await page.evaluate("Widgets.disposition().map(({ type, taille }) => `${type} ${taille}`)")
    verifier(
        sorted(disposition) == ["ensuite moyen", "journee moyen", "maintenant large"],
        f"la Journée se resserre : {disposition}",
    )
    verifier(await page.evaluate(RIEN_NE_DEPASSE), "cours double, « Large » : rien ne dépasse")
    verifier(not page.erreurs, f"erreurs JS : {page.erreurs}")
    await page.close()


async def main():
    """Une classe simple, puis plusieurs niveaux aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await ouvrir(navigateur, ["CP"])
        await cocher_les_etapes(page)
        await reporter_ce_qui_reste(page)
        verifier(not page.erreurs, f"erreurs JS : {page.erreurs}")
        await page.close()
        for taille in [(1920, 1080), (1366, 768)]:
            await plusieurs_niveaux(navigateur, taille)
        await journee_resserree(navigateur)
        print("erreurs: aucune")
        await navigateur.close()


asyncio.run(main())
