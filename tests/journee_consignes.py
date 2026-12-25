"""Les consignes en grand : celles qu'on écrit pour aujourd'hui restent à leur activité quand la journée change (activité
ajoutée avant elle) ; celles d'un fichier écrit avant la 6.2, rangées par rang, se lisent encore. Sans consigne écrite : celle
de la fiche de préparation, sinon les étapes de la séance, sans objectif ni durée ; tout tient à l'écran."""

import asyncio
from playwright.async_api import async_playwright
from commun import ecrire_dans_le_dialogue, lancer, url, verifier

ETAPES = "[...document.querySelectorAll('.etapesAutonomie li:not(.vide) span:last-child')].map(x => x.textContent)"
ACTIVITE_EN_COURS = "(() => { const e = etatJournee(); return { rang: e.i, id: e.plan[e.i].id }; })()"
AJOUTER_AU_DEBUT = """() => {
  const aujourdhui = maintenant(), plan = structuredClone(creneaux(aujourdhui));
  plan.unshift({ titre: "Accueil échelonné", debut: "08:20", fin: plan[0].debut, type: "rituel", icone: "etoile" });
  CahierJournal.enregistrerJours({ [texteDeLaDate(aujourdhui)]: plan }, "Préparé dans Glacis");
}"""


async def etapes_affichees(page):
    """Ouvre les consignes en grand et rend les étapes montrées."""
    await page.evaluate("Autonomie.ouvrir(null)")
    await page.wait_for_timeout(300)
    return await page.evaluate(ETAPES)


async def les_consignes_suivent_leur_activite(page):
    """Écrit des consignes, ajoute une activité au début de la journée et regarde à qui elles sont."""
    avant = await page.evaluate(ACTIVITE_EN_COURS)
    await page.evaluate(
        "rang => Store.set(Store.cleJour(), { ...jour(), consignes: { [rang]: { _: 'Ouvre ton cahier' } } })",
        avant["rang"],
    )
    verifier(await etapes_affichees(page) == ["Ouvre ton cahier"], "consignes rangées par rang : encore lues")
    await page.click("#boutonConsignesAutonomie")
    await ecrire_dans_le_dialogue(page, "Sors ton ardoise\nÉcris la date")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    consignes = await page.evaluate("jour().consignes")
    verifier(
        consignes == {avant["id"]: {"_": "Sors ton ardoise\nÉcris la date"}},
        f"une fois récrites, elles sont rangées avec l'activité : {consignes}",
    )
    await page.evaluate(AJOUTER_AU_DEBUT)
    await page.wait_for_timeout(300)
    apres = await page.evaluate(ACTIVITE_EN_COURS)
    verifier(apres == {"rang": avant["rang"] + 1, "id": avant["id"]}, f"même activité, un rang plus loin : {apres}")
    etapes = await etapes_affichees(page)
    verifier(etapes == ["Sors ton ardoise", "Écris la date"], f"les consignes ont suivi leur activité : {etapes}")
    await page.evaluate("Deroule.precedente(etatJournee().plan)")
    etapes = await etapes_affichees(page)
    verifier("Sors ton ardoise" not in etapes, f"l'activité qui a pris son rang n'en hérite pas : {etapes}")


SEANCE = """Objectif : compter jusqu'à 59.
1. Estimer la collection (5 min)
2. Grouper par dix (20 min) : à deux ; écrire le nombre
3. Fichier page 36 (9 min, autonomie)"""
PREPARER = """([seance, avecFiche]) => {
  const aujourdhui = maintenant(), rang = etatJournee().i, plan = structuredClone(creneaux(aujourdhui));
  Store.set('fiches', { fiches: [FichesPrep.nouvelle({ id: 'fiche', titre: 'Dizaines', phases: [{ id: 'a', nom: 'Manipulation', modalite: 'Binômes', duree: 60, role: '', consigne: 'Groupe par dix.' }] })] });
  Object.assign(plan[rang], { contenu: seance, detail: "Nombres jusqu'à 59", ressources: avecFiche ? [{ type: 'fiche', id: 'fiche' }] : [] });
  CahierJournal.enregistrerJours({ [texteDeLaDate(aujourdhui)]: plan }, "Préparé dans Glacis");
}"""
TOUT_TIENT = "(() => { const liste = document.querySelector('.etapesAutonomie'); return liste.scrollHeight <= liste.clientHeight + 1; })()"


async def d_ou_viennent_les_consignes(page):
    """Dans l'ordre : la consigne écrite pour aujourd'hui, celle de la fiche, les étapes de la séance."""
    await page.evaluate(PREPARER, [SEANCE, False])
    etapes = await etapes_affichees(page)
    attendu = ["Estimer la collection", "Grouper par dix\u00a0: à deux, écrire le nombre", "Fichier page 36"]
    verifier(etapes == attendu, f"les étapes de la séance, sans objectif ni durée : {etapes}")
    await page.evaluate(PREPARER, [SEANCE, True])
    etapes = await etapes_affichees(page)
    verifier(etapes == ["Groupe par dix."], f"avec une fiche, la consigne de la phase : {etapes}")
    await page.evaluate(
        "Store.set(Store.cleJour(), { ...jour(), consignes: { [etatJournee().plan[etatJournee().i].id]: { _: 'Sors 3 jetons\\n10 calculs' } } })"
    )
    etapes = await etapes_affichees(page)
    verifier(etapes == ["Sors 3 jetons", "10 calculs"], f"celle qu'on a écrite passe avant la fiche : {etapes}")
    verifier(await page.locator(".phasesDeLaSeance").count() == 0, "elle vaut pour toute l'activité : plus de phases")
    await page.click("#boutonConsignesAutonomie")
    await ecrire_dans_le_dialogue(page, "")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(ETAPES) == ["Groupe par dix."], "tout effacer fait revenir celle de la fiche")


async def une_longue_seance(page):
    """Sept étapes longues : le texte se rapetisse et tout tient à l'écran ; un objectif seul n'est pas une consigne."""
    longue = "\n".join(
        f"{rang}. Étape {rang} : lire la phrase à deux, entourer les mots de la liste, recopier la phrase préférée"
        for rang in range(1, 8)
    )
    await page.evaluate(PREPARER, [longue, False])
    verifier(len(await etapes_affichees(page)) == 7 and await page.evaluate(TOUT_TIENT), "sept longues étapes tiennent")
    await page.evaluate(PREPARER, ["Objectif : compter jusqu'à 59.", False])
    verifier(await etapes_affichees(page) == [], "ni l'objectif ni le sous-titre ne servent de consigne")


async def main():
    """Une classe d'un niveau, un jeudi à 9 h 20 : à qui sont les consignes, d'où elles viennent, et si elles tiennent."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-11-05T09:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await les_consignes_suivent_leur_activite(page)
        await d_ou_viennent_les_consignes(page)
        await une_longue_seance(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
