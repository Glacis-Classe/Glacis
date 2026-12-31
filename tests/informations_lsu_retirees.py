"""Les informations de l'ancienne fenêtre « Livret (LSU) » (INE, accompagnements, école, noms) : Glacis prévient, puis les
efface du dossier de la classe ; le reste des résultats ne change pas. Informations inventées."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, jusqua, lancer, verifier

INE, ECOLE = "1234567890A", "0571234A"
RESULTATS = {
    "competences": [{"id": "c1", "disc": "maths", "dom": "", "lib": "Compter", "prog": "", "per": [2]}],
    "evals": {"c1": {"Alice": {"code": "A", "date": "2026-11-03"}}},
    "note": 0,
    "niveaux": None,
    "appr": {"1": {"Alice": {"generale": "Bon début.", "disciplines": {}, "positionnements": {"maths": "A"}}}},
}
# ce que la fenêtre retirée laissait dans le dossier (« dir » et « ens » : les noms d'avant le 13 décembre 2026)
SAISI = {
    "nbPer": 3,
    "uai": ECOLE,
    "idBe": "12345",
    "dir": {"civ": "MME", "nom": "Martin", "prenom": "Claire"},
    "ens": {"civ": "M", "nom": "Durand", "prenom": "Paul"},
    "eleves": {"Alice": {"ine": INE, "acc": ["PPRE"]}},
    "dates": [{"debut": "2026-09-01", "fin": "2026-12-18"}],
}
# la fenêtre ouverte puis enregistrée sans rien écrire : la civilité était choisie d'avance
RIEN_DE_SAISI = {"nombrePeriodes": 5, "uai": "", "direction": {"civ": "MME", "nom": "", "prenom": ""}, "eleves": {}}
FENETRE = ".fenetreDialogue:has-text('LSU')"

BRANCHER = """async fichiers => {
  const racine = await navigator.storage.getDirectory();
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const [dossier, nom] = chemin.split("/");
    const fichier = await (await racine.getDirectoryHandle(dossier, {create: true})).getFileHandle(nom, {create: true});
    const ecriture = await fichier.createWritable();
    await ecriture.write(JSON.stringify(contenu)); await ecriture.close();
  }
  Store.retablir({memoire: {}, connus: {}});  // comme un poste qui ouvre ce dossier pour la première fois
  await Dossier.brancher(racine);
}"""
LIRE = """async () => {
  const racine = await navigator.storage.getDirectory();
  return (await (await (await racine.getDirectoryHandle("resultats")).getFileHandle("resultats.json")).getFile()).text();
}"""


async def brancher(page, lsu, format_du_dossier=None):
    """Relie un dossier de classe dont les résultats portent ce livret."""
    fichiers = {
        "reglages/eleves.json": {"liste": ["Alice", "Bruno"]},
        "resultats/resultats.json": {**RESULTATS, "lsu": lsu},
    }
    if format_du_dossier:
        fichiers["reglages/format.json"] = {"formatVersion": format_du_dossier}
    await page.evaluate(BRANCHER, fichiers)


async def controler_sans_reponse(page):
    """Fermée par Échap, la fenêtre n'efface rien ; elle ne revient qu'à la prochaine ouverture de Glacis."""
    await brancher(page, SAISI)
    await page.click("#btnStart")
    await page.locator(FENETRE).wait_for()
    await page.keyboard.press("Escape")
    await page.evaluate("toutRafraichir()")
    await page.wait_for_timeout(1200)  # les écritures du dossier partent après 0,7 s
    verifier(await page.locator(FENETRE).count() == 0, "fermée sans réponse : elle ne revient pas tout de suite")
    verifier(INE in await page.evaluate(LIRE), "fermée sans réponse : rien n'est effacé")
    await page.reload()
    await page.wait_for_timeout(500)


async def controler_l_effacement(page):
    """Le dossier est relié sur l'écran d'accueil : la fenêtre attend « Commencer », puis efface à sa fermeture."""
    await brancher(page, SAISI)
    await page.wait_for_timeout(500)
    verifier(await page.locator(FENETRE).count() == 0, "rien ne s'ouvre avant « Commencer »")
    await page.click("#btnStart")
    await page.locator(FENETRE).wait_for()
    texte = await page.locator(FENETRE).inner_text()
    await page.screenshot(path="informations_lsu_retirees.png")
    verifier(not any(nom in texte for nom in ["Alice", "Martin", "Durand", INE]), f"aucun nom à l'écran : {texte}")
    verifier(INE in await page.evaluate(LIRE), "rien n'est effacé avant d'avoir prévenu")
    await page.click(FENETRE + " [data-ok]")
    await jusqua(page, f"({LIRE})().then(texte => !texte.includes('{INE}'))")
    lus = json.loads(await page.evaluate(LIRE))
    verifier(lus["lsu"] == {"nombrePeriodes": 3}, f"seul le découpage du livret reste : {lus['lsu']}")
    verifier({cle: lus[cle] for cle in RESULTATS} == RESULTATS, f"le reste des résultats ne change pas : {lus}")
    await page.evaluate("Dossier.recharger()")
    await page.wait_for_timeout(400)
    verifier(await page.locator(FENETRE).count() == 0, "une fois effacées, plus aucun message")


async def controler_ce_qui_ne_change_rien(page):
    """Aucun message et aucune écriture quand rien n'avait été saisi, ni dans un dossier en lecture seule."""
    await brancher(page, RIEN_DE_SAISI)
    await page.wait_for_timeout(1200)  # les écritures du dossier partent après 0,7 s
    verifier(await page.locator(FENETRE).count() == 0, "rien n'avait été saisi : aucun message")
    lus = json.loads(await page.evaluate(LIRE))
    verifier(lus["lsu"] == RIEN_DE_SAISI, f"rien n'avait été saisi : le fichier n'est pas réécrit ({lus['lsu']})")
    # un dossier d'une version plus récente s'ouvre en lecture seule
    await brancher(page, SAISI, format_du_dossier=99)
    await page.wait_for_timeout(1200)
    verifier(await page.evaluate("!!Store.lectureSeule"), "dossier d'une version plus récente : lecture seule")
    verifier(await page.locator(FENETRE).count() == 0, "lecture seule : aucun message")
    verifier(INE in await page.evaluate(LIRE), "lecture seule : rien n'est effacé")


async def main():
    """Le scénario entier, sur une page neuve."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-11-05T17:20")
        await page.wait_for_timeout(500)
        await controler_sans_reponse(page)
        await controler_l_effacement(page)
        await controler_ce_qui_ne_change_rien(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
