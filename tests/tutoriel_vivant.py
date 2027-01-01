"""Tutoriel vivant de la classe de démonstration : chaque geste de classe-de-demonstration/tutoriel-vivant.json se fait en
suivant seulement le halo, jusqu'à son tampon. Les jours s'enchainent dans la même page, comme pour un visiteur : ce que laisse
l'un ne doit pas gêner le suivant. Chaque classe y passe, le CP puis le CM1-CM2. C'est ce scénario qui dit, à chaque nouvelle version de
Glacis, quel geste de la liste ne correspond plus à la page. Puis la prise en main, qui y mène depuis la vraie classe, la bulle
elle-même (choisir un geste, chercher sans aide, replier, la classe inventée), et le passage d'une classe à l'autre : chacune
se retrouve comme on l'a laissée, et se remet à neuf sans toucher à l'autre. Le travail en autonomie se fait aussi sur une page 4:3."""

import asyncio, json, re
from playwright.async_api import async_playwright
from commun import RACINE, lancer, url, verifier

LISTE = json.loads((RACINE / "classe-de-demonstration" / "tutoriel-vivant.json").read_text(encoding="utf-8"))


def parcours_de(classe):
    """La semaine d'une classe : ses jours, et ses gestes complétés par ceux du CP qu'ils reprennent."""
    if classe == LISTE["classe"]:
        return LISTE
    du_cp = {geste["id"]: geste for geste in LISTE["gestes"]}
    autre = next(autre for autre in LISTE["autresClasses"] if autre["classe"] == classe)
    return {**autre, "gestes": [{**du_cp.get(geste.get("reprend"), {}), **geste} for geste in autre["gestes"]]}


SEMAINE_DU_CP, SEMAINE_DU_CM = parcours_de("cp"), parcours_de("cm1-cm2")
# La séance à créer, par classe : les pièces qu'elle doit montrer.
SEANCE_A_CREER = {"cp": {"d": 4, "u": 5}, "cm1-cm2": {"m": 2, "c": 3}}
TOUCHES_AU_PLUS = 14  # par geste : au-delà, le halo tourne en rond
HALO = """() => { const halo = document.querySelector('.tutoHalo'); if (!halo?.isConnected) return null;
  const { left, top, width, height } = halo.getBoundingClientRect(); return [left + width / 2, top + height / 2]; }"""
# Un trait autour de dix pièces qui se suivent, rangée par rangée : il longe les rangées entières, puis coupe la dernière après
# la dixième pièce. Les pièces d'une même rangée se chevauchent en hauteur.
TRAIT_AUTOUR_DE_DIX = """() => {
  const tapis = document.querySelector('.manipulationTapis').getBoundingClientRect(),
    [haut, bas, gauche, droite] = [tapis.top + 6, tapis.bottom - 6, tapis.left + 6, tapis.right - 6],
    pieces = [...document.querySelectorAll('.pieceManipulable')].map(piece => piece.getBoundingClientRect()),
    rang = Math.max(...pieces.map(({ height }) => height)) < 60 ? 'u' : 'c',
    rangees = [];
  for (const piece of pieces.sort((a, b) => a.top - b.top)) {
    const rangee = rangees.at(-1);
    if (rangee && piece.top < rangee[0].bottom - rangee[0].height / 2) rangee.push(piece); else rangees.push([piece]);
  }
  const milieu = ({ left, width }) => left + width / 2;
  if (rangees.length === 1 || rang === 'u') {
    const centres = pieces.map(milieu).sort((a, b) => b - a), coupe = (centres[9] + centres[10]) / 2;
    return [[coupe, haut], [coupe, bas], [droite, bas], [droite, haut], [coupe + 4, haut]];
  }
  const [premiere, seconde] = rangees, centres = seconde.map(milieu).sort((a, b) => a - b), reste = 10 - premiere.length,
    coupe = (centres[reste - 1] + centres[reste]) / 2,
    entre = (Math.max(...premiere.map(p => p.top + p.height / 2)) + Math.min(...seconde.map(p => p.top + p.height / 2))) / 2;
  return [[gauche, haut], [droite, haut], [droite, entre], [coupe, entre], [coupe, bas], [gauche, bas], [gauche, haut + 4]]; }"""


# Où est la bulle, à chaque nouveau passage du guidage (un redimensionnement en demande un). Entre deux passages, le temps que
# finisse l'animation d'arrivée de la bulle : mesurée pendant ce temps, elle se croyait ailleurs, et sautait d'un bord à l'autre.
PLACES_DE_LA_BULLE = """async () => {
  const bulle = document.querySelector('#tutoVivant'), places = [];
  for (let passage = 0; passage < 3; passage++) {
    dispatchEvent(new Event('resize'));
    places.push(Math.round(bulle.getBoundingClientRect().left));
    await new Promise(fini => setTimeout(fini, 320));
  }
  return places; }"""
# L'espace entre la bulle, à sa place de gauche et sans animation, et le bouton montré au-dessus d'elle ; rien s'il est ailleurs.
ESPACE_SOUS_LE_BOUTON = """() => {
  const bulle = document.querySelector('#tutoVivant'), { className } = bulle, { bottom } = bulle.style, marge = 12,
    bouton = document.querySelector('.tutoHalo').getBoundingClientRect();
  bulle.classList.remove('bulleDroite');
  Object.assign(bulle.style, { bottom: '', animation: 'none' });
  const place = bulle.getBoundingClientRect();
  bulle.className = className;
  Object.assign(bulle.style, { bottom, animation: '' });
  const auDessus = bouton.left < place.right + marge && bouton.right > place.left - marge && bouton.top < place.top;
  return auDessus ? Math.round(place.top - bouton.bottom + 7) : null; }"""
ESPACE_LIMITE = 5  # la bulle cache tout juste le bouton : quelques pixels plus bas, elle ne le cacherait plus
FENETRES_LIMITES = []  # les étapes où cette hauteur existe
HAUTEURS = range(560, 1201)


async def changer_de_fenetre(page, largeur, hauteur):
    """Redimensionne la fenêtre et laisse l'écran se poser."""
    await page.set_viewport_size({"width": largeur, "height": hauteur})
    await page.wait_for_timeout(350)


async def trouver_la_fenetre_limite(page, largeur, hauteur):
    """Cherche la hauteur de fenêtre où la bulle touche presque le bouton ; rend None si ce bouton n'est pas au-dessus d'elle."""
    for _ in range(4):
        espace = await page.evaluate(ESPACE_SOUS_LE_BOUTON)
        if espace is None:
            return None
        if abs(espace - ESPACE_LIMITE) <= 4:
            return hauteur
        hauteur -= espace - ESPACE_LIMITE
        if hauteur not in HAUTEURS:
            return None
        await changer_de_fenetre(page, largeur, hauteur)
    return None


async def verifier_que_la_bulle_ne_saute_pas(page, consigne, premiere):
    """La bulle garde sa place quand rien ne change, à la hauteur où elle hésiterait ; et, à la première étape d'un geste,
    dans cette fenêtre et dans une fenêtre large et basse."""
    if not await page.locator(".tutoHalo").count():
        return
    depart = page.viewport_size
    largeur, hauteur = depart["width"], depart["height"]

    async def verifier_ici():
        places = await page.evaluate(PLACES_DE_LA_BULLE)
        verifier(len(set(places)) == 1, f"« {consigne} », {page.viewport_size} : la bulle saute ({places})")

    if premiere:
        await verifier_ici()
        await changer_de_fenetre(page, 1845, 560)
        await verifier_ici()
        await changer_de_fenetre(page, largeur, hauteur)
    if await trouver_la_fenetre_limite(page, largeur, hauteur):
        FENETRES_LIMITES.append(consigne)
        await verifier_ici()
    if page.viewport_size != depart:
        await changer_de_fenetre(page, largeur, hauteur)


async def entourer_dix_pieces(page):
    """Le seul geste qui n'est pas un clic : entourer dix pièces d'un trait."""
    trait = await page.evaluate(TRAIT_AUTOUR_DE_DIX)
    await page.mouse.move(*trait[0])
    await page.mouse.down()
    for x, y in trait[1:]:
        await page.mouse.move(x, y, steps=6)
    await page.mouse.up()


async def suivre_le_halo(page, consigne, periodes):
    """Fait ce que la bulle demande, là où le halo le montre. periodes : le découpage de l'année à choisir."""
    if "Entourez" in consigne:
        return await entourer_dix_pieces(page)
    if "Entrée" in consigne:
        await page.locator("#grilleFin").fill("14:20")
        return await page.locator("#grilleFin").press("Enter")
    if mot := re.search("Écrivez « (.+?) »", consigne):
        return await page.locator("#assistantRecherche").fill(mot[1])
    if (
        "Amorces" in consigne
    ):  # une liste déroulante du navigateur, hors de la page : la première phrase de la première liste vide
        return await page.locator("[data-eleve].vide .resultatsAmorceChoix").first.select_option(index=1)
    if "découpage" in consigne:  # le halo entoure les trois choix
        return await page.locator(f"[data-nombre-periodes='{periodes}']").click()
    await page.mouse.click(*await page.evaluate(HALO))


async def faire_le_geste(page, parcours, periodes):
    """Suit le halo jusqu'au tampon ; rend les phrases lues en chemin. La place de la bulle se mesure dans une seule classe : le
    calcul est le même dans l'autre."""
    chemin = []
    for _ in range(TOUCHES_AU_PLUS):
        try:
            await page.wait_for_function(
                "document.querySelector('.tutoGeste.fait') || document.querySelector('.tutoHalo')?.isConnected",
                timeout=5000,
            )
        except Exception:
            return [*chemin, "plus aucun bouton montré"]
        if await page.locator(".tutoGeste.fait").count():
            return chemin
        chemin.append((await page.locator(".tutoAide").inner_text()).replace("\u00a0", " "))
        if parcours is SEMAINE_DU_CP:
            await verifier_que_la_bulle_ne_saute_pas(page, chemin[-1], len(chemin) == 1)
        await suivre_le_halo(page, chemin[-1], periodes)
        await page.wait_for_timeout(1100)  # l'ouverture de l'écran, puis le dernier passage du halo
    return chemin


async def ouvrir_la_demonstration(contexte, erreurs):
    """La classe de démonstration seule dans son onglet, sur le choix de la classe."""
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?classe-demo&tuto=vivant")
    await page.locator("[data-classe=cp]").wait_for(state="visible", timeout=60000)
    return page


async def choisir_la_classe(page, parcours):
    """Touche une classe ; celle qui n'est pas ouverte rouvre la page."""
    await page.locator(f"[data-classe='{parcours['classe']}']").click()
    await classe_ouverte(page, parcours)


async def classe_ouverte(page, parcours):
    """Attend qu'une classe soit ouverte, sur un de ses gestes."""
    await page.locator("#demoClasse").get_by_text(parcours["nom"], exact=True).wait_for(timeout=60000)
    await page.locator(".tutoGeste").wait_for(state="visible")


async def verifier_le_resultat(page, parcours, geste):
    """Deux gestes que les jours d'avant pouvaient fausser : la séance montre le bon nombre, le bilan est bien celui du jour."""
    if geste["id"] == "seance":
        verifier(not await page.locator("#volet").is_visible(), "le volet d'autonomie du lundi est resté ouvert jeudi")
        attendues = SEANCE_A_CREER[parcours["classe"]]
        pieces = {
            rang: await page.locator(f".pieceManipulable[data-rang-piece={rang}]").count()
            for rang in ("m", "c", "d", "u")
        }
        verifier(
            {rang: nombre for rang, nombre in pieces.items() if nombre} == attendues,
            f"la séance enregistrée montre {pieces}",
        )
    if geste["id"] == "aRevoir":
        statut = await page.evaluate(
            "Store.get('jour:2026-11-13').deroule.journal.find(entree => entree.titre.startsWith('Dictée'))?.statut"
        )
        verifier(statut == "revoir", f"vendredi, la dictée n'est pas « à revoir » mais « {statut} »")


async def jouer_un_jour(page, parcours, jour, periodes):
    """Tous les gestes d'un jour, à la suite."""
    gestes = [geste for geste in parcours["gestes"] if geste["jour"] == jour["date"]]
    if jour != parcours["jours"][0]:
        # au clavier ou à la souris, le bouton se touche depuis l'Accueil ; un tableau resté ouvert ne le montre pas
        await page.locator(f"#demoRuban [data-jour='{jour['date']}']").evaluate("bouton => bouton.click()")
    for rang, geste in enumerate(gestes):
        await page.wait_for_function(
            "titre => !document.querySelector('.demoPied').inert && document.querySelector('.tutoGeste h3')?.textContent === titre",
            arg=geste["titre"],
        )
        await page.wait_for_timeout(600)
        chemin = await faire_le_geste(page, parcours, periodes)
        fait = await page.locator(".tutoGeste.fait").count() == 1
        verifier(fait, f"{jour['nom']}, « {geste['titre']} » n'est pas reconnu : {' / '.join(chemin)}")
        if not fait:
            await page.screenshot(path=f"tutoriel-vivant-{geste['id']}.png")
            return False
        await verifier_le_resultat(page, parcours, geste)
        print(f"{jour['nom']}, {geste['titre']} : {' / '.join(chemin)}")
        if rang < len(gestes) - 1:
            await page.locator(".tutoGeste [data-tuto=suivant]").click()
    crans = await page.locator(f"#demoRuban [data-jour='{jour['date']}'] .tutoCrans .fait").count()
    verifier(crans == len(gestes), f"{jour['nom']} : {crans} cran(s) plein(s) dans le ruban sur {len(gestes)}")
    return True


async def jouer_des_jours(contexte, parcours, rangs, periodes, erreurs):
    """Plusieurs jours de la semaine, l'un après l'autre dans la même page."""
    page = await ouvrir_la_demonstration(contexte, erreurs)
    await choisir_la_classe(page, parcours)
    for rang in rangs:
        if not await jouer_un_jour(page, parcours, parcours["jours"][rang], periodes):
            return


async def autonomie_sur_une_page_etroite(contexte, parcours, erreurs):
    """Le volet ne tient pas sur une page 4:3 : le même geste passe par les consignes en grand."""
    page = await ouvrir_la_demonstration(contexte, erreurs)
    await choisir_la_classe(page, parcours)
    jour = next(geste["jour"] for geste in parcours["gestes"] if geste["id"] == "autonomie")
    await page.locator(f"#demoRuban [data-jour='{jour}']").evaluate("bouton => bouton.click()")
    await page.wait_for_timeout(1500)
    await page.locator("[data-tuto=liste]").click()
    await page.locator("#tutoListe [data-geste=autonomie]").click()
    await page.wait_for_timeout(1100)
    chemin = await faire_le_geste(page, parcours, 2)
    verifier(
        await page.locator(".tutoGeste.fait").count() == 1 and await page.locator("#vueAutonomie").is_visible(),
        f"{parcours['nom']}, en 1024 x 768, le travail en autonomie ne s'affiche pas : {' / '.join(chemin)}",
    )
    print(f"{parcours['nom']}, en 1024 x 768 : {' / '.join(chemin)}")
    await page.close()


async def bulle(contexte, erreurs):
    """La classe inventée, un geste choisi dans la liste d'un jour, l'aide éteinte puis rallumée, la bulle repliée."""
    page = await ouvrir_la_demonstration(contexte, erreurs)
    accueil = await page.locator("#tutoVivant").inner_text()
    verifier("Une classe inventée" in accueil and "au hasard" in accueil, f"accueil du tutoriel : {accueil!r}")
    verifier(not await page.locator("[data-classe][aria-pressed=true]").count(), "une classe est choisie d'avance")
    await page.locator("[data-tuto=replier]").click()
    verifier(not await page.locator("#tutoVivant").is_visible(), "la visite libre garde la bulle ouverte")
    await page.locator("#demoInventee").click()
    verifier("n’existent pas" in await page.locator("#tutoVivant").inner_text(), "la classe inventée ne se rouvre pas")
    await page.locator("[data-tuto=reprendre]").click()
    await page.locator("[data-tuto=liste]").click()
    await page.locator("#tutoListe [data-geste=dizaine]").click()
    await page.locator(".tutoHalo").wait_for(state="visible")
    await page.locator("[data-tuto=guider]").click()
    verifier(not await page.locator(".tutoHalo").count(), "« Chercher sans aide » laisse le halo")
    # sans aide, le geste est reconnu quand même ; un autre geste réussi au passage reçoit aussi son tampon
    await page.locator(".celluleDeLaJournee[data-cellule='/09:00'] .boutonPiecesJointes").click()
    await page.locator("#listePiecesJointes").get_by_text("Lire v").click()
    await page.wait_for_function("document.querySelector('#demoTutoriel').textContent.startsWith('1 sur')")
    await page.close()


async def appel_est_valide(page):
    """Vrai si l'appel de lundi matin est validé dans la classe ouverte."""
    return await page.evaluate("!!Store.get('jour:2026-11-09')?.appel?.matin?.valide")


async def valider_l_appel(page):
    """Le premier geste de chaque classe, sans suivre le halo."""
    await page.locator("#chipPresents").click()
    await page.locator("#appelValider").click()
    await page.wait_for_function("document.querySelector('#demoTutoriel').textContent.startsWith('1 sur')")


async def changer_pour(page, parcours):
    """Le bouton de la classe dans le ruban, puis l'autre classe ; celle d'où l'on vient se voit choisie."""
    await page.locator("#demoClasse").click()
    choisies = await page.locator("[data-classe][aria-pressed=true]").evaluate_all(
        "liste => liste.map(b => b.dataset.classe)"
    )
    verifier(
        len(choisies) == 1 and choisies != [parcours["classe"]],
        f"classe montrée choisie avant {parcours['nom']} : {choisies}",
    )
    await choisir_la_classe(page, parcours)


async def d_une_classe_a_l_autre(contexte, erreurs):
    """CP, CM1-CM2, CP : ce qui est changé dans chacune se retrouve ; « à neuf » n'en touche qu'une ; un navigateur qui ne
    peut rien garder le dit avant de changer."""
    page = await ouvrir_la_demonstration(contexte, erreurs)

    async def verifier_l_etat(moment, appel_valide, faits):
        """L'appel de cette classe et ses gestes faits."""
        verifier(await appel_est_valide(page) == appel_valide, f"{moment} : appel validé, attendu {appel_valide}")
        compte = await page.locator("#demoTutoriel").inner_text()
        verifier(
            compte.strip().startswith(f"{faits} sur"), f"{moment} : « {compte} » au lieu de {faits} geste(s) fait(s)"
        )

    await choisir_la_classe(page, SEMAINE_DU_CP)
    await valider_l_appel(page)
    await changer_pour(page, SEMAINE_DU_CM)
    await verifier_l_etat("le CM1-CM2 à sa première ouverture", False, 0)
    await valider_l_appel(page)
    await changer_pour(page, SEMAINE_DU_CP)
    await verifier_l_etat("de retour au CP", True, 1)
    async with page.expect_navigation():
        await page.locator("#demoNeuf").click()
    await classe_ouverte(page, SEMAINE_DU_CP)
    await verifier_l_etat("le CP remis à neuf", False, 0)
    await changer_pour(page, SEMAINE_DU_CM)
    await verifier_l_etat("le CM1-CM2, après la remise à neuf du CP", True, 1)
    # un onglet qui refuse de garder : la question d'abord, et la classe reste si l'on renonce
    await page.evaluate(
        "() => { Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); }; }"
    )
    await page.locator("#demoClasse").click()
    await page.locator("[data-classe=cp]").click()
    await page.locator(".fenetreDialogue [data-annuler]").click()
    await verifier_l_etat("le CM1-CM2, après avoir renoncé à le quitter", True, 1)
    await page.close()


async def prise_en_main(contexte, erreurs):
    """Depuis la vraie classe : la prise en main propose le tutoriel vivant, qui s'ouvre par-dessus sans rien y changer."""
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url())
    await page.locator("#btnStartGuide").click()
    await page.locator("#priseEnMainVivant").wait_for(state="visible")
    verifier(await page.locator(".priseEnMainEtape").count() >= 5, "les étapes de la prise en main manquent")
    await page.locator("#priseEnMainVivant").click()
    demonstration = page.frame_locator("#demoCadre")
    await demonstration.locator("[data-classe=cp]").click(timeout=60000)
    verifier(
        await demonstration.locator(".tutoGeste h3").inner_text() == LISTE["gestes"][0]["titre"], "premier geste absent"
    )
    await demonstration.locator("#demoQuitter").click()
    await page.wait_for_function("!document.querySelector('#demoFond')")
    await page.close()


async def main():
    """La semaine de chaque classe, en plusieurs suites jouées en même temps ; puis la bulle et la prise en main."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        erreurs = []

        async def dans_son_contexte(partie, *arguments, largeur=1366, hauteur=768):
            """Joue une partie du scénario dans un contexte neuf."""
            contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur})
            await partie(contexte, *arguments, erreurs)
            await contexte.close()

        # au CP : lundi, jeudi, vendredi ; mardi, mercredi, CP-CE1 ; puis mercredi pour une école en cinq périodes
        await asyncio.gather(
            dans_son_contexte(jouer_des_jours, SEMAINE_DU_CP, [0, 3, 4], 2),
            dans_son_contexte(jouer_des_jours, SEMAINE_DU_CP, [1, 2, 5], 2, largeur=1920, hauteur=1080),
            dans_son_contexte(jouer_des_jours, SEMAINE_DU_CP, [2], 5),
        )
        await asyncio.gather(
            dans_son_contexte(jouer_des_jours, SEMAINE_DU_CM, [0, 3, 4], 2),
            dans_son_contexte(jouer_des_jours, SEMAINE_DU_CM, [1, 2], 2, largeur=1920, hauteur=1080),
            dans_son_contexte(d_une_classe_a_l_autre),
        )
        await asyncio.gather(
            dans_son_contexte(bulle),
            dans_son_contexte(prise_en_main),
            dans_son_contexte(autonomie_sur_une_page_etroite, SEMAINE_DU_CP, largeur=1024),
            dans_son_contexte(autonomie_sur_une_page_etroite, SEMAINE_DU_CM, largeur=1024),
        )
        verifier(
            FENETRES_LIMITES, "aucune étape n'a mis la bulle au bord d'un bouton : l'essai de sa place ne prouve rien"
        )
        verifier(not erreurs, f"erreurs de la page : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
