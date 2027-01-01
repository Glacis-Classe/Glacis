"""Un écran dessiné avant l'effacement d'une élève, ici ou sur un autre poste : son bouton, son menu ou sa date y répondent encore.
Le geste n'enregistre rien pour elle ; le même geste, pour une camarade, est enregistré. Un écran par ligne du tableau GESTES.

L'effacement lui-même : tests/chercher_un_prenom.py. Prénoms inventés."""

import asyncio
from playwright.async_api import async_playwright
from commun import lancer, url, verifier

JOUR = "2026-11-10"
LUNDI = "2026-11-09"


def donnees(*noms):
    """Les données de cette classe : tous absents ce matin, chacun un métier, aucun à sa place, aucun réglage à son nom."""
    appel = {
        "matin": {"absents": [*noms], "valide": "2026-11-10T07:40:00.000Z"},
        "apm": None,
        "retards": {"matin": [], "apm": []},
    }
    plan = {
        "id": "p1",
        "nom": "Rangées",
        "salle": {"largeur": 900, "profondeur": 700},
        "meubles": [{"id": "m1", "type": "double", "x": 450, "y": 350, "rotation": 0, "places": [None, None]}],
        "regles": [],
        "gauchers": [],
        "police": "cursive",
    }
    return {
        "eleves": {"liste": ["Adam", "Bruno", *noms], "horsTirage": [], "niveaux": ["CP", "CE1"], "anciens": []},
        f"jour:{JOUR}": {"date": JOUR, "absents": [*noms], "appel": {**appel, "motifs": {}}},
        "plans": {"plans": [plan], "courant": "p1", "voisins": {}},
        "metiers": {
            "postes": [{"id": "distrib", "nom": "Distribuer", "places": 4}],
            "semaines": {LUNDI: {"distrib": [*noms]}},
            "exclus": [],
        },
        "tirage": {"passes": [], "n": 1},
    }


APPEL = "PanneauAppel.ouvrir()"
ELEVES_DE_LA_CLASSE = "Crochets.annoncer('classe:ouvrir')"
REGLES_DES_GROUPES = "Tirage.ouvrir('groupes'), document.querySelector('.boutonReglagesPanneau').click()"
PLAN_DE_CLASSE = "afficherVue('preparer'), Preparer.ouvrir('plan')"
CHANGER = "(element, valeur) => { element.value = valeur; element.onchange(); }"
CHOISIR = "(menu, choix) => { document.querySelector(menu).value = choix; }"
# ce que l'enseignant fait → la donnée qui le retient, l'écran qui s'ouvre, le geste. Il est préparé tant que l'écran montre encore
# l'élève, et rend ce qui reste à faire une fois l'élève effacée.
GESTES = {
    "appel, motif d'une absence": (
        f"jour:{JOUR}",
        APPEL,
        f"""const menu = document.querySelector(`[data-motif-eleve="${{prenom}}"]`);
            return () => ({CHANGER})(menu, menu.options[1].value);""",
    ),
    "appel, arrivée en retard": (
        f"jour:{JOUR}",
        APPEL,
        """const bouton = document.querySelector(`[data-ret="${prenom}"]`); return () => bouton.onclick();""",
    ),
    "appel, absence prévue": (
        "jour:2026-11-12",
        "0",
        """const fini = Appel.prevoir();
            await new Promise(suite => setTimeout(suite, 100));
            const fenetre = [...document.querySelectorAll('.appelDialoguePrevoir')].at(-1), champ = id => fenetre.querySelector(id);
            champ('#appNom').value = prenom;
            for (const id of ['#appDebut', '#appFin']) champ(id).value = '2026-11-12';
            return () => { champ('[data-ok]').onclick(); return fini; };""",
    ),
    "métiers, remplacer un absent": (
        f"jour:{JOUR}",
        "Tirage.ouvrir('metiers')",
        """const bouton = document.querySelector(`[data-eleve-a-remplacer="${prenom}"]`); return () => bouton.onclick();""",
    ),
    "groupes, élève placé à la main": (
        "prefs",
        REGLES_DES_GROUPES,
        """const bouton = document.querySelector(`[data-eleve-exclu="${prenom}"]`); return () => bouton.onclick();""",
    ),
    "groupes, deux élèves à séparer": (
        "prefs",
        REGLES_DES_GROUPES,
        f"""return () => {{ ({CHOISIR})('#groupesRegleElevePremier', prenom); ({CHOISIR})('#groupesRegleEleveSecond', 'Adam');
            document.querySelector('#groupesRegleAjouter').click(); }};""",
    ),
    "tirage, élève déjà passé": (
        "tirage",
        "Tirage.ouvrir('tirage')",
        """const bouton = [...document.querySelectorAll('#tirageEleves .tag')].find(({ textContent }) => textContent === prenom);
           return () => { Store.set(Store.cleJour(), { absents: [] }); // un absent ne se coche pas
             bouton.dispatchEvent(new PointerEvent('pointerup', { button: 0 })); };""",
    ),
    "élèves de la classe, date d'entrée": (
        "eleves",
        ELEVES_DE_LA_CLASSE,
        f"""const date = document.querySelector(`[data-date-entree="${{prenom}}"]`); return () => ({CHANGER})(date, '2026-10-01');""",
    ),
    "élèves de la classe, niveau": (
        "eleves",
        ELEVES_DE_LA_CLASSE,
        f"""const menu = document.querySelector(`[data-niveau-eleve="${{prenom}}"]`); return () => ({CHANGER})(menu, 'CE1');""",
    ),
    "élèves de la classe, hors tirage": (
        "eleves",
        ELEVES_DE_LA_CLASSE,
        """const ligne = document.querySelector(`[data-date-entree="${prenom}"]`).closest('tr'), caseACocher = ligne.querySelector('[data-tirage-exclu]');
           return () => { caseACocher.checked = false; caseACocher.onchange(); };""",
    ),
    "plan de classe, gaucher": (
        "plans",
        PLAN_DE_CLASSE,
        """const caseACocher = document.querySelector(`[data-gaucher="${prenom}"]`);
           return () => { caseACocher.checked = true; caseACocher.onchange(); };""",
    ),
    "plan de classe, règle": (
        "plans",
        PLAN_DE_CLASSE,
        f"""return () => {{ ({CHOISIR})('#planRegleType', 'separer'); ({CHOISIR})('#planRegleEleveUn', prenom);
            ({CHOISIR})('#planRegleEleveDeux', 'Adam'); document.querySelector('#planAjouterRegle').onclick(); }};""",
    ),
    "plan de classe, élève glissé vers une place": (
        "plans",
        PLAN_DE_CLASSE,
        """return () => { const {x, y, width, height} = document.querySelector('.planPlace').getBoundingClientRect(),
             geste = nom => new PointerEvent(nom, { clientX: x + width / 2, clientY: y + height / 2 });
           Plan.tirerEleve(geste('pointerdown'), prenom, null); dispatchEvent(geste('pointerup')); };""",
    ),
}


async def essayer(page, nom, cle, ouvrir, geste):
    """Prépare ce geste pour Chloé, l'efface, puis finit le geste ; le refait pour Lina : seul celui-ci s'enregistre."""
    await page.evaluate(
        "donnees => { for (const [cle, valeur] of Object.entries(donnees)) Store.set(cle, valeur); }",
        donnees("Chloé", "Lina"),
    )
    await page.evaluate(ouvrir + ", 0")
    await page.wait_for_timeout(300)
    constat = await page.evaluate(
        """async ([cle, restent]) => {
          const preparer = async prenom => { GESTE },
            pourChloe = await preparer('Chloé'),
            lire = () => JSON.stringify(Store.get(cle));
          for (const [cle, valeur] of Object.entries(restent)) Store.set(cle, valeur); // un autre poste a effacé Chloé
          const avant = lire();
          await pourChloe();
          const apresChloe = lire();
          await (await preparer('Lina'))();
          return { chloe: apresChloe === avant ? '' : apresChloe, lina: lire() !== apresChloe, dit: document.querySelector('#toasts').textContent };
        }""".replace("GESTE", geste),
        [cle, donnees("Lina")],
    )
    verifier(not constat["chloe"], f"{nom} : rien ne s'enregistre pour une élève effacée ({constat['chloe']})")
    verifier("cet élève n'est plus dans Glacis" in constat["dit"], f"{nom} : et Glacis le dit ({constat['dit']})")
    verifier(constat["lina"], f"{nom} : le même geste s'enregistre pour une élève de la classe")
    await page.evaluate("""() => { document.querySelector('#toasts').textContent = '';
      for (const { id } of document.querySelectorAll("[id^='panneau-']")) Panneaux.fermer(id.slice('panneau-'.length)); }""")


async def main():
    """Une page, un écran après l'autre."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page(viewport={"width": 1366, "height": 860})
        page.on("pageerror", lambda erreur: verifier(False, str(erreur)))
        await page.goto(f"{url()}?t={JOUR}T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(400)
        for nom, (cle, ouvrir, geste) in GESTES.items():
            await essayer(page, nom, cle, ouvrir, geste)
        await navigateur.close()
    print("erreurs: aucune")


if __name__ == "__main__":
    asyncio.run(main())
