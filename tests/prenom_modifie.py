"""Un prénom modifié suit dans toutes les données de la classe, et les données restées à un ancien prénom se rattachent."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

JOURS = ["2026-09-14", "2026-11-05", "2026-11-12"]  # un jour passé, aujourd'hui, un jour à venir


def fichiers_de_la_classe(prenom):
    """Les fichiers d'un dossier de classe où ce prénom est écrit partout où il peut l'être."""
    # le fichier d'un jour : appel, cantine, remplacements des métiers
    jour = {
        "absents": [prenom],
        "appel": {
            "matin": {"absents": [prenom], "valide": "08:40"},
            "apm": None,
            "retards": {"matin": [], "apm": []},
            "motifs": {prenom: {"motif": "Motif donné"}},
        },
        "cantine": {"liste": [prenom, "Bruno"]},
        "remplacements": {prenom: "Bruno"},
    }
    # un plan de classe : une place, une règle, un gaucher
    plan = {
        "id": "p1",
        "nom": "Rangées",
        "salle": {"largeur": 900, "profondeur": 700},
        "meubles": [{"id": "m1", "type": "double", "x": 450, "y": 350, "rotation": 0, "places": [prenom, "Bruno"]}],
        "regles": [{"type": "separer", "eleve": prenom, "autreEleve": "Chloé"}],
        "gauchers": [prenom],
        "police": "cursive",
    }
    # deux compétences : la première est évaluée, la seconde le sera dans Excel
    lecture = {"id": "c1", "disc": "francais", "dom": "Lecture", "lib": "Lire des syllabes", "prog": "", "per": [1]}
    compter = {"id": "c2", "disc": "maths", "dom": "", "lib": "Compter jusqu'à 100", "prog": "", "per": [1]}
    return {
        "reglages/eleves.json": {
            "liste": [prenom, "Bruno", "Chloé"],
            "horsTirage": [prenom],
            "niveaux": ["CP", "CE1"],
            "niveau": {prenom: "CE1"},
            "dates": {prenom: {"entree": "2026-09-01"}},
        },
        "resultats/resultats.json": {
            "competences": [lecture, compter],
            "evals": {"c1": {prenom: {"code": "A", "date": "2026-10-01"}}},
            "note": 20,
            "niveaux": None,
            "appr": {"1": {prenom: {"generale": "Bon début.", "disciplines": {}, "positionnements": {}}}},
            "lsu": {"nombrePeriodes": 3},
        },
        "preparer/plans-de-classe.json": {"plans": [plan], "courant": "p1", "voisins": {f"{prenom}|Bruno": 2}},
        "suivi/fluence.json": {
            "mesures": [
                {"id": "f1", "eleve": prenom, "texte": "", "premier": "", "mots": 32, "erreurs": 0, "secondes": 60}
                | {"mclm": 32, "date": "2026-10-01", "niveau": "CE1"}
            ]
        },
        **{f"suivi/{date}.json": {"date": date, **jour} for date in JOURS},
    }


POSER = """async fichiers => {
  const racine = await navigator.storage.getDirectory();
  for await (const nom of racine.keys()) await racine.removeEntry(nom, {recursive: true});
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const [dossier, nom] = chemin.split("/");
    const fichier = await (await racine.getDirectoryHandle(dossier, {create: true})).getFileHandle(nom, {create: true});
    const ecriture = await fichier.createWritable();
    await ecriture.write(JSON.stringify(contenu)); await ecriture.close();
  }
  Store.retablir({memoire: {}, connus: {}});  // une autre classe : rien de la précédente
  await Dossier.brancher(racine);
}"""
# tous les fichiers .json du dossier, tels qu'ils sont écrits, et la feuille Français du classeur Excel lié
LIRE = """async () => {
  const racine = await navigator.storage.getDirectory(), lus = {};
  const parcourir = async (dossier, chemin) => {
    for await (const [nom, entree] of dossier.entries()) {
      if (entree.kind === "directory") { if (nom !== "sauvegardes") await parcourir(entree, chemin + nom + "/"); }
      else if (nom.endsWith(".json")) lus[chemin + nom] = await (await entree.getFile()).text();
      else if (nom === "resultats.xlsx") lus.classeur = JSON.stringify(await lireXlsx(await (await entree.getFile()).arrayBuffer()));
    }
  };
  await parcourir(racine, "");
  return lus;
}"""


async def ouvrir_le_panneau(page, prenom):
    """Relie un dossier de classe qui porte ce prénom et ouvre « Élèves de la classe »."""
    await page.evaluate(POSER, fichiers_de_la_classe(prenom))
    await page.wait_for_timeout(600)
    await page.evaluate("ResultatsExcel.ecrire(true)")
    await page.evaluate("Panneaux.fermer('classe'); Crochets.annoncer('classe:ouvrir')")
    await page.wait_for_timeout(500)


async def fichiers_avec(page, prenom):
    """Les fichiers du dossier où ce prénom est encore écrit."""
    await page.wait_for_timeout(2800)  # le classeur Excel suit la dernière saisie après 1,8 s
    lus = await page.evaluate(LIRE)
    return sorted(nom for nom, texte in lus.items() if prenom in texte)


async def controler_le_changement(page):
    """Alice devient Maëlle : tous les fichiers, tous les jours et le classeur Excel suivent ; une saisie faite dans Excel
    juste avant n'est pas perdue."""
    await ouvrir_le_panneau(page, "Alice")
    porteurs = await fichiers_avec(page, "Alice")
    verifier(len(porteurs) == 8, f"le dossier d'essai porte le prénom dans 8 fichiers : {porteurs}")
    await page.evaluate(
        """(async () => { const racine = await navigator.storage.getDirectory();
      const h = await (await racine.getDirectoryHandle('resultats')).getFileHandle('resultats.xlsx');
      const feuilles = await lireXlsx(await (await h.getFile()).arrayBuffer()); feuilles["Mathématiques"][2][1] = "PA";
      const w = await h.createWritable(); await w.write(Xlsx.creer(Object.entries(feuilles).map(([nom, lignes]) => ({nom, lignes: lignes.map(ligne => [...(ligne || [])].map(v => v ?? ""))})))); await w.close(); })()"""
    )
    await page.fill('[data-nom="0"]', "Maëlle")
    await page.press('[data-nom="0"]', "Enter")
    await page.wait_for_timeout(600)
    restes = await fichiers_avec(page, "Alice")
    verifier(restes == [], f"l'ancien prénom est encore dans : {restes}")
    suivis = await fichiers_avec(page, "Maëlle")
    verifier(suivis == porteurs, f"le nouveau prénom n'est pas dans tous les fichiers : {suivis}")
    codes = await page.evaluate("[Resultats.codeDe('c1', 'Maëlle'), Resultats.codeDe('c2', 'Maëlle')]")
    verifier(codes == ["A", "PA"], f"évaluations de Maëlle (la seconde saisie dans Excel) : {codes}")
    verifier(await page.locator("#prenomsARattacher").count() == 0, "aucun prénom à rattacher après un changement")
    verifier(await page.evaluate("Store.get('eleves').niveau['Maëlle']") == "CE1", "cours double : le niveau suit")
    await page.evaluate("ResultatsExcel.verifier()")
    await page.wait_for_timeout(300)
    codes = await page.evaluate("[Resultats.codeDe('c1', 'Maëlle'), Resultats.codeDe('c2', 'Maëlle')]")
    verifier(codes == ["A", "PA"], f"le classeur relu n'efface rien : {codes}")
    print("prénom modifié :", ", ".join(suivis))


async def controler_le_rattachement(page):
    """Un élève renommé avec la 6.1 (la liste a changé, pas ses données) : le panneau le propose, un clic réunit tout ; un
    autre prénom sans élève se laisse de côté."""
    fichiers = fichiers_de_la_classe("Lea")
    fichiers["reglages/eleves.json"]["liste"][0] = "Léa"
    fichiers["resultats/resultats.json"]["evals"]["c1"]["Léa"] = {"code": "PA", "date": "2026-11-03"}
    fichiers["suivi/2026-09-14.json"]["absents"].append("Yanis")
    await page.evaluate("Panneaux.fermer('classe')")
    await page.evaluate(POSER, fichiers)
    await page.wait_for_timeout(600)
    await page.evaluate("Crochets.annoncer('classe:ouvrir')")
    await page.wait_for_timeout(800)
    verifier(await page.locator("[data-prenom-sans-eleve]").count() == 2, "deux prénoms sans élève : Lea et Yanis")
    ligne = page.locator('[data-prenom-sans-eleve="Lea"]')
    verifier(await ligne.locator("select").input_value() == "Léa", "Léa est proposée d'avance pour Lea")
    autre = page.locator('[data-prenom-sans-eleve="Yanis"]')
    verifier(await autre.locator("[data-rattacher]").is_disabled(), "Yanis ne ressemble à personne : rien de proposé")
    await page.screenshot(path="prenom_modifie_rattacher.png")
    await autre.locator("[data-laisser-de-cote]").click()
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    proposes = await page.locator("#prenomsARattacher [data-prenom-sans-eleve]").count()
    verifier(proposes == 1, "Yanis laissé de côté : plus proposé")
    verifier(
        await page.locator('#prenomsLaissesDeCote [data-prenom-sans-eleve="Yanis"] [data-effacer-les-donnees]').count()
        == 1,
        "Yanis laissé de côté : ses données s'effacent encore, d'une liste repliée",
    )
    await ligne.locator("[data-rattacher]").click()
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(600)
    restes = await fichiers_avec(page, '"Lea')
    verifier(restes == [], f"données encore à l'ancien prénom : {restes}")
    verifier(await page.locator("#prenomsARattacher").count() == 0, "tout est réglé : l'encadré disparaît")
    code = await page.evaluate("Resultats.codeDe('c1', 'Léa')")
    verifier(code == "PA", f"deux évaluations de la même compétence : la plus récente reste ({code})")
    eleves = json.loads((await page.evaluate(LIRE))["reglages/eleves.json"])
    verifier(eleves["liste"] == ["Léa", "Bruno", "Chloé"] and eleves["oublies"] == ["Yanis"], f"liste : {eleves}")
    print("rattachement : Lea rendue à Léa, Yanis laissé de côté")


async def main():
    """Ouvre Glacis avec un dossier de classe et joue les deux parcours."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 900})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(700)
        await controler_le_changement(page)
        await controler_le_rattachement(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


if __name__ == "__main__":
    asyncio.run(main())
