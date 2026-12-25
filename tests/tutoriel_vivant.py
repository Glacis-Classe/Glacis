"""Tutoriel vivant de la classe de démonstration : chaque geste de classe-de-demonstration/tutoriel-vivant.json se fait en
suivant seulement le halo, jour par jour, jusqu'à son tampon. C'est ce scénario qui dit, à chaque nouvelle version de
Glacis, quel geste de la liste ne correspond plus à la page. Puis la prise en main, qui y mène depuis la vraie classe, et la
bulle elle-même (choisir un geste, chercher sans aide, replier, la classe inventée)."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import RACINE, lancer, url, verifier

LISTE = json.loads((RACINE / "classe-de-demonstration" / "tutoriel-vivant.json").read_text(encoding="utf-8"))
TOUCHES_AU_PLUS = 10  # par geste : au-delà, le halo tourne en rond
HALO = """() => { const halo = document.querySelector('.tutoHalo'); if (!halo?.isConnected) return null;
  const { left, top, width, height } = halo.getBoundingClientRect(); return [left + width / 2, top + height / 2]; }"""
# Un trait autour des dix cubes les plus à droite : il descend entre le dixième et le onzième, puis suit le bord du tapis.
TRAIT_AUTOUR_DE_DIX = """() => {
  const tapis = document.querySelector('.manipulationTapis').getBoundingClientRect(),
    centres = [...document.querySelectorAll('.pieceManipulable[data-rang-piece=u]')].map(cube => {
      const { left, width } = cube.getBoundingClientRect(); return left + width / 2; }).sort((a, b) => b - a),
    gauche = (centres[9] + centres[10]) / 2, [haut, bas, droite] = [tapis.top + 6, tapis.bottom - 6, tapis.right - 6];
  return [[gauche, haut], [gauche, bas], [droite, bas], [droite, haut], [gauche + 4, haut]]; }"""


async def entourer_dix_cubes(page):
    """Le seul geste qui n'est pas un clic : entourer dix cubes d'un trait."""
    trait = await page.evaluate(TRAIT_AUTOUR_DE_DIX)
    await page.mouse.move(*trait[0])
    await page.mouse.down()
    for x, y in trait[1:]:
        await page.mouse.move(x, y, steps=6)
    await page.mouse.up()


async def suivre_le_halo(page, consigne):
    """Fait ce que la bulle demande, là où le halo le montre."""
    if "Entourez" in consigne:
        return await entourer_dix_cubes(page)
    if "Entrée" in consigne:
        await page.locator("#grilleFin").fill("14:20")
        return await page.locator("#grilleFin").press("Enter")
    if "venez d’enregistrer" in consigne:  # le halo entoure la liste : la séance créée est la dernière
        return await page.locator("[data-numero-seance]", has_text="novembre").last.click()
    await page.mouse.click(*await page.evaluate(HALO))


async def faire_le_geste(page, geste):
    """Suit le halo jusqu'au tampon ; rend les phrases lues en chemin."""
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
        chemin.append(await page.locator(".tutoAide").inner_text())
        await suivre_le_halo(page, chemin[-1])
        await page.wait_for_timeout(900)  # l'ouverture de l'écran, puis le dernier passage du halo
    return chemin


async def ouvrir_la_demonstration(contexte, erreurs):
    """La classe de démonstration seule dans son onglet, sur l'accueil du tutoriel vivant."""
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?classe-demo&tuto=vivant")
    await page.locator("[data-tuto=commencer]").wait_for(state="visible", timeout=60000)
    return page


async def jouer_un_jour(contexte, jour, erreurs):
    """Tous les gestes d'un jour, à la suite."""
    page = await ouvrir_la_demonstration(contexte, erreurs)
    await page.locator("[data-tuto=commencer]").click()
    gestes = [geste for geste in LISTE["gestes"] if geste["jour"] == jour["date"]]
    if jour != LISTE["jours"][0]:
        await page.locator(f"#demoRuban [data-jour='{jour['date']}']").click()
    for geste in gestes:
        await page.wait_for_function(
            "titre => !document.querySelector('.demoPied').inert && document.querySelector('.tutoGeste h3')?.textContent === titre",
            arg=geste["titre"],
        )
        await page.wait_for_timeout(600)
        chemin = await faire_le_geste(page, geste)
        fait = await page.locator(".tutoGeste.fait").count() == 1
        verifier(fait, f"{jour['nom']}, « {geste['titre']} » n'est pas reconnu : {' / '.join(chemin)}")
        if not fait:
            await page.screenshot(path=f"tutoriel-vivant-{geste['id']}.png")
            return
        print(f"{jour['nom']}, {geste['titre']} : {' / '.join(chemin)}")
        await page.locator(".tutoGeste [data-tuto=suivant]").click()
    crans = await page.locator(f"#demoRuban [data-jour='{jour['date']}'] .tutoCrans .fait").count()
    verifier(crans == len(gestes), f"{jour['nom']} : {crans} cran(s) plein(s) dans le ruban sur {len(gestes)}")


async def bulle(contexte, erreurs):
    """La classe inventée, un geste choisi dans la liste d'un jour, l'aide éteinte puis rallumée, la bulle repliée."""
    page = await ouvrir_la_demonstration(contexte, erreurs)
    accueil = await page.locator("#tutoVivant").inner_text()
    verifier("Une classe inventée" in accueil and "au hasard" in accueil, f"accueil du tutoriel : {accueil!r}")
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
    await demonstration.locator("[data-tuto=commencer]").click(timeout=60000)
    verifier(
        await demonstration.locator(".tutoGeste h3").inner_text() == LISTE["gestes"][0]["titre"], "premier geste absent"
    )
    await demonstration.locator("#demoQuitter").click()
    await page.wait_for_function("!document.querySelector('#demoFond')")
    await page.close()


async def main():
    """Les quatre jours en même temps, chacun dans son onglet ; puis la bulle et la prise en main."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        erreurs = []

        async def dans_son_contexte(partie, *arguments, largeur=1366, hauteur=768):
            """Joue une partie du scénario dans un contexte neuf."""
            contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur})
            await partie(contexte, *arguments, erreurs)
            await contexte.close()

        tailles = [(1366, 768), (1920, 1080), (1366, 768), (1920, 1080)]
        await asyncio.gather(
            *(
                dans_son_contexte(jouer_un_jour, jour, largeur=largeur, hauteur=hauteur)
                for jour, (largeur, hauteur) in zip(LISTE["jours"], tailles)
            )
        )
        await asyncio.gather(dans_son_contexte(bulle), dans_son_contexte(prise_en_main))
        verifier(not erreurs, f"erreurs de la page : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
