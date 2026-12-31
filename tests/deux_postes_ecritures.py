"""Deux fenêtres de Glacis ouvertes sur le même dossier, chacune avec sa propre mémoire, qui modifient la même donnée
(deux_postes.py ne vérifie que le fichier témoin des postes).
Avant d'écrire, Glacis relit le fichier : s'il a changé depuis sa dernière lecture, il n'écrase pas, reprend la
version de l'autre fenêtre, garde la sienne à côté (« ….conflit-… ») et prévient. Un poste qui voit l'autre ouvert
relit aussi ce que l'autre a enregistré. Les deux fenêtres partagent le même dossier (celui du navigateur, OPFS) :
c'est le cas de deux ordinateurs sur un dossier synchronisé, sans l'attente de la synchronisation. Prénoms fictifs.
Voir coeur/stockage.js (Store.changeAilleurs, Store.reprendreAilleurs, Store.relireModifiees)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ERREURS = []
TOASTS = "[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')"


def verifier(condition, message):
    """Note une erreur (la suite lit « ERR »)."""
    if not condition:
        ERREURS.append(message)
        print("ERR", message)


async def ouvrir_fenetre(contexte, vider):
    """Ouvre une fenêtre de Glacis et la branche sur le dossier commun (vidé d'abord pour la première)."""
    page = await contexte.new_page()
    page.on("pageerror", lambda e: ERREURS.append(str(e)))
    await page.goto(url())
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        """async vider => {
          const dossier = await navigator.storage.getDirectory();
          if (vider) for await (const nom of dossier.keys()) await dossier.removeEntry(nom, {recursive: true});
          await Dossier.brancher(dossier);
          Store.REPRISES = [50, 100, 200];
        }""",
        vider,
    )
    return page


async def changer_eleves(page, liste):
    """Change la liste des élèves dans cette fenêtre et attend son enregistrement."""
    return await page.evaluate(
        """async liste => { Store.set('eleves', {...Store.get('eleves'), liste}); return await Store.vider(); }""",
        liste,
    )


async def lire_fichier(page, chemin):
    """Le contenu JSON d'un fichier du dossier commun."""
    return await page.evaluate("async chemin => JSON.parse(await Store.lire(chemin))", chemin)


async def verifier_conflit(fenetre_a, fenetre_b):
    """La fenêtre B, restée sur l'ancienne liste, n'écrase pas ce que A vient d'enregistrer."""
    await changer_eleves(fenetre_a, ["Alice", "Bruno"])
    await fenetre_b.evaluate("Dossier.recharger()")
    verifier(
        await fenetre_b.evaluate("Store.get('eleves').liste") == ["Alice", "Bruno"], "B n'a pas lu la liste de départ"
    )
    # A ajoute Chloé ; B, qui ne le sait pas, ajoute Driss sur l'ancienne liste
    await changer_eleves(fenetre_a, ["Alice", "Bruno", "Chloé"])
    await changer_eleves(fenetre_b, ["Alice", "Bruno", "Driss"])
    fichier = await lire_fichier(fenetre_a, "reglages/eleves.json")
    verifier(fichier["liste"] == ["Alice", "Bruno", "Chloé"], f"la fenêtre B a écrasé la liste de A : {fichier}")
    verifier(
        await fenetre_b.evaluate("Store.get('eleves').liste") == ["Alice", "Bruno", "Chloé"],
        "B n'a pas repris la version de A",
    )
    copie = await fenetre_b.evaluate(
        """async () => { const c = Store.conflits.at(-1); return c && [c.cle, c.copie, JSON.parse(await Store.lire(c.copie)).liste]; }"""
    )
    verifier(
        copie
        and copie[0] == "eleves"
        and copie[1].startswith("reglages/eleves.json.conflit-")
        and copie[2] == ["Alice", "Bruno", "Driss"],
        f"version de B non gardée à côté : {copie}",
    )
    toasts = await fenetre_b.evaluate(TOASTS)
    verifier("modifié sur" in toasts and "gardées à côté" in toasts, f"B n'a pas été prévenue : {toasts}")
    verifier(
        await fenetre_b.evaluate("HorsLigne.liste().includes('eleves') || Store.aReprendre.has('eleves')") is False,
        "un conflit laisse la donnée « à reprendre »",
    )
    # La copie n'entre ni dans les sauvegardes ni dans la lecture du dossier
    sauvegarde = await fenetre_b.evaluate("async () => (await Sauvegarde.fichiers()).map(f => f.chemin)")
    verifier(not any("conflit" in chemin for chemin in sauvegarde), f"copie de conflit sauvegardée : {sauvegarde}")
    print("conflit : la version de l'autre fenêtre est gardée, la sienne copiée à côté, l'enseignant prévenu")


async def verifier_suite_sans_conflit(fenetre_a, fenetre_b):
    """Après le conflit, B travaille sur la bonne version : ses écritures passent sans nouvel avertissement."""
    avant = await fenetre_b.evaluate("Store.conflits.length")
    await changer_eleves(fenetre_b, ["Alice", "Bruno", "Chloé", "Driss"])
    fichier = await lire_fichier(fenetre_a, "reglages/eleves.json")
    verifier(fichier["liste"] == ["Alice", "Bruno", "Chloé", "Driss"], f"B ne peut plus écrire : {fichier}")
    verifier(await fenetre_b.evaluate("Store.conflits.length") == avant, "conflit signalé à tort après reprise")
    # Une fenêtre qui n'a rien changé n'est jamais gênée : A écrit une autre donnée sans conflit
    await fenetre_a.evaluate(
        "async () => { Store.set('cantine', {...Store.get('cantine'), habitudes: {lundi: ['Alice']}}); await Store.vider(); }"
    )
    verifier(await fenetre_a.evaluate("Store.conflits.length") == 0, "conflit signalé sur une donnée non disputée")
    print("après le conflit : chaque fenêtre écrit de nouveau sans avertissement")


async def verifier_reunion(fenetre_a, fenetre_b):
    """Deux fenêtres changent deux sections différentes du même fichier : les deux changements sont gardés, sans
    avertissement ni copie."""
    conflits = await fenetre_b.evaluate("Store.conflits.length")
    await fenetre_a.evaluate(
        """async () => {
          Store.set('cantine', {...Store.get('cantine'), habitudes: {lundi: ['Alice', 'Bruno']}}); await Store.vider(); }"""
    )
    await fenetre_b.evaluate(
        """async () => {
          Store.set('cantine', {...Store.get('cantine'), inscriptions: {'2026-12-14': ['Chloé']}}); await Store.vider(); }"""
    )
    fichier = await lire_fichier(fenetre_a, "reglages/cantine.json")
    verifier(
        fichier.get("habitudes") == {"lundi": ["Alice", "Bruno"]}
        and fichier.get("inscriptions") == {"2026-12-14": ["Chloé"]},
        f"sections différentes non réunies : {fichier}",
    )
    verifier(
        await fenetre_b.evaluate("Store.conflits.length") == conflits, "avertissement pour deux sections différentes"
    )
    verifier(await fenetre_b.evaluate("Store.reunions.includes('cantine')"), "réunion non notée")
    verifier(
        await fenetre_b.evaluate("Store.get('cantine').habitudes.lundi") == ["Alice", "Bruno"],
        "B ne voit pas la section changée par A",
    )
    print("sections différentes : les changements des deux fenêtres sont réunis, sans avertissement")


async def verifier_relecture(fenetre_a, fenetre_b):
    """Un poste qui voit l'autre ouvert relit ce que l'autre a enregistré, sans toucher à ce qu'il est en train d'écrire."""
    reprises = await fenetre_a.evaluate("Store.relireModifiees()")
    verifier("eleves" in reprises, f"A n'a pas relu la liste écrite par B : {reprises}")
    verifier(
        await fenetre_a.evaluate("Store.get('eleves').liste") == ["Alice", "Bruno", "Chloé", "Driss"],
        "A n'a pas repris la liste de B",
    )
    verifier(
        "eleves" not in (deuxieme := await fenetre_a.evaluate("Store.relireModifiees()")),
        f"relecture sans changement : {deuxieme}",
    )
    # une donnée que A est en train de changer n'est pas remplacée par la relecture
    await changer_eleves(fenetre_b, ["Alice", "Bruno", "Chloé", "Driss", "Emma"])
    resultat = await fenetre_a.evaluate("""async () => {
          Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé', 'Driss', 'Farid']});
          clearTimeout(Store.minuterie);
          const reprises = await Store.relireModifiees();
          return [reprises, Store.get('eleves').liste.at(-1)];
        }""")
    verifier(
        "eleves" not in resultat[0] and resultat[1] == "Farid",
        f"relecture pendant une modification en cours : {resultat}",
    )
    await fenetre_a.evaluate("Store.vider()")
    fichier = await lire_fichier(fenetre_a, "reglages/eleves.json")
    verifier(fichier["liste"][-1] == "Emma", f"la modification en cours de A a écrasé celle de B : {fichier}")
    print("relecture : ce que l'autre poste a enregistré est repris, rien n'est écrasé")


async def verifier_reunion_par_jour(fenetre_a, fenetre_b):
    """Dans la même minute, chaque fenêtre prépare sa journée et écrit sa fiche : tout est réuni, sans avertissement."""
    conflits = await fenetre_b.evaluate("Store.conflits.length")
    for jour, fenetre in (("2026-12-14", fenetre_a), ("2026-12-15", fenetre_b)):
        await fenetre.evaluate(
            """jour => {
              const cahier = structuredClone(Store.get('cj')), fiches = Store.get('fiches').fiches;
              cahier.jours[jour] = {plan: [{id: 'c' + jour, debut: '08:30', fin: '09:00', titre: 'Lecture', type: 'francais'}]};
              Store.set('cj', cahier);
              Store.set('fiches', {fiches: [{id: 'f' + jour, titre: 'Fiche du ' + jour, phases: []}, ...fiches]});
              clearTimeout(Store.minuterie);
            }""",
            jour,
        )
    for fenetre in (fenetre_a, fenetre_b):
        await fenetre.evaluate("Store.vider()")
    await fenetre_a.evaluate("Store.relireModifiees()")
    for nom, fenetre in (("A", fenetre_a), ("B", fenetre_b)):
        jours = await fenetre.evaluate("Object.keys(Store.get('cj').jours).sort()")
        fiches = await fenetre.evaluate("Store.get('fiches').fiches.map(fiche => fiche.id).sort()")
        verifier(jours == ["2026-12-14", "2026-12-15"], f"{nom} : journées non réunies : {jours}")
        verifier(fiches == ["f2026-12-14", "f2026-12-15"], f"{nom} : fiches non réunies : {fiches}")
    verifier(
        await fenetre_b.evaluate("Store.conflits.length") == conflits, "avertissement pour deux journées différentes"
    )
    print("journées et fiches différentes : réunies dans les deux fenêtres, sans avertissement")


async def main():
    """Deux fenêtres, chacune avec sa mémoire, modifient la même donnée du même dossier."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        fenetre_a = await ouvrir_fenetre(contexte, True)
        fenetre_b = await ouvrir_fenetre(contexte, False)
        await verifier_conflit(fenetre_a, fenetre_b)
        await verifier_suite_sans_conflit(fenetre_a, fenetre_b)
        await verifier_reunion(fenetre_a, fenetre_b)
        await verifier_relecture(fenetre_a, fenetre_b)
        await verifier_reunion_par_jour(fenetre_a, fenetre_b)
        await navigateur.close()
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
