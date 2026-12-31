"""Deux gestes qui attendent une réponse dans une fenêtre, pendant que l'autre poste change la même chose. « Supprimer » un
modèle d'écriture : c'est le modèle nommé dans la question qui part, jamais celui qui a pris son rang ; retiré ou réécrit
là-bas, rien n'est supprimé et un message le dit. La consigne d'une phase, écrite depuis les consignes en grand : si la phase
ou la fiche a été retirée là-bas, le texte est rendu ; si elle y a aussi été écrite, les deux textes se voient. Voir
preparer/modeles-ecriture.js et preparer/fiches-accueil.js."""

import asyncio

from playwright.async_api import async_playwright

from commun import ecrire_dans_le_dialogue, lancer, verifier
from deux_fenetres import fermer_les_messages, ouvrir_les_deux_fenetres, relire_ici, verifier_le_message

ERREURS = []
MODELES = "Store.get('prefs').modelesEcritureSauves.map(({nom}) => nom)"
MODELE = "(nom, texte) => ({nom, modele: {...structuredClone(ModelesEcriture.reglages()), lignes: [{texte, couleur: 'noir'}]}})"
TEXTE_RENDU = (
    "[document.querySelector('.fenetreDialogue h3')?.textContent, document.querySelector('#texteDialogueRendu')?.value]"
)
CONSIGNE = "Store.get('fiches').fiches[0]?.phases.map(({consigne}) => consigne)"
FICHE_DU_MOMENT = """() => {
  const aujourdhui = maintenant(), plan = structuredClone(creneaux(aujourdhui));
  const phase = {modalite: 'Autonomie', duree: 40, role: ''};
  Store.set('fiches', { fiches: [FichesPrep.nouvelle({ id: 'fiche', titre: 'Dizaines', phases: [
    { ...phase, id: 'a', nom: 'Manipulation', consigne: 'Groupe par dix.' }, { ...phase, id: 'b', nom: 'Bilan', consigne: 'Range.' }] })] });
  Object.assign(plan[etatJournee().i], { ressources: [{ type: 'fiche', id: 'fiche' }] });
  CahierJournal.enregistrerJours({ [texteDeLaDate(aujourdhui)]: plan }, 'Préparé dans Glacis');
  return Store.vider();
}"""


async def ecrire_labas(labas, instructions):
    """L'autre poste relit le dossier, joue ces instructions et enregistre."""
    await labas.evaluate(f"async () => {{ await Store.relireModifiees(); {instructions}; await Store.vider(); }}")


async def ecrire_les_modeles_labas(labas, changement):
    """L'autre poste change ses modèles d'écriture : « changement » reçoit la liste et « modele(nom, texte) », rend la liste."""
    await ecrire_labas(
        labas,
        f"""const modele = {MODELE}, prefs = Store.get('prefs');
          Store.set('prefs', {{...prefs, modelesEcritureSauves: ({changement})(structuredClone(prefs.modelesEcritureSauves || []))}})""",
    )


async def supprimer_le_modele(ici, labas, nom, changement):
    """Trois modèles ; ici, « Supprimer » l'un d'eux ; pendant la question, l'autre poste change la liste ; ici, « Supprimer »
    est confirmé. Rend la question et les modèles qui restent."""
    await ecrire_les_modeles_labas(labas, "() => ['Un', 'Deux', 'Trois'].map(nom => modele(nom, nom))")
    await relire_ici(ici)
    await ici.evaluate("Preparer.ouvrir('ecriture')")
    await ici.wait_for_selector(".modeleSauvegarde")
    await ici.wait_for_timeout(300)
    await fermer_les_messages(ici)
    await ici.locator(f'.modeleSauvegarde:has(button:text-is("{nom}")) [data-supprimer-modele]').click()
    question = await ici.locator(".fenetreDialogue").inner_text()
    await ecrire_les_modeles_labas(labas, changement)
    await relire_ici(ici)
    await ici.click(".fenetreDialogue [data-ok]")
    await ici.wait_for_timeout(300)
    await ici.evaluate("Store.vider()")
    return question, await ici.evaluate(MODELES)


async def verifier_les_modeles(ici, labas):
    """Le modèle nommé dans la question part ; changé ou retiré là-bas, rien ne part."""
    question, restent = await supprimer_le_modele(ici, labas, "Deux", "liste => liste.slice(1)")
    verifier("Deux" in question, f"la question nomme le modèle : {question}")
    verifier(restent == ["Trois"], f"« Supprimer » a visé un rang : {restent}")
    montres = await ici.locator(".modeleSauvegarde [data-ouvrir-modele]").all_inner_texts()
    verifier(montres == ["Trois"], f"la liste ne montre pas les modèles qui restent : {montres}")
    _, restent = await supprimer_le_modele(ici, labas, "Deux", "liste => liste.filter(({nom}) => nom !== 'Deux')")
    verifier(restent == ["Un", "Trois"], f"modèle déjà supprimé là-bas : {restent}")
    await verifier_le_message(ici, "n'est plus", "modèle déjà supprimé là-bas")
    _, restent = await supprimer_le_modele(
        ici, labas, "Deux", "liste => [...liste.filter(({nom}) => nom !== 'Deux'), modele('Deux', 'Un nouveau texte')]"
    )
    verifier(restent == ["Un", "Trois", "Deux"], f"modèle réécrit là-bas, supprimé sans avoir été vu : {restent}")
    await verifier_le_message(ici, "vient de changer", "modèle réécrit là-bas")
    print("modèles d'écriture : « Supprimer » vise le modèle nommé dans la question")


async def ecrire_la_consigne(ici, labas, texte, changement):
    """La fiche de la séance en cours ; ici, la consigne de sa phase s'écrit dans la fenêtre ; l'autre poste change les fiches
    (« fiches ») ; ici, « Enregistrer »."""
    if await ici.locator(".fondDeDialogue").count():
        await ici.click(".fenetreDialogue [data-ok]")
    await relire_ici(ici)
    await ici.evaluate(FICHE_DU_MOMENT)
    await ici.evaluate("Autonomie.ouvrir(null)")
    await ici.wait_for_timeout(300)
    await ici.click("#boutonConsignesAutonomie")
    if texte is None:
        await ici.wait_for_selector("#champTexteDialogue")
    else:
        await ecrire_dans_le_dialogue(ici, texte)
    await ecrire_labas(
        labas,
        f"const {{fiches}} = structuredClone(Store.get('fiches')); ({changement})(fiches); Store.set('fiches', {{fiches}})",
    )
    await relire_ici(ici)
    await fermer_les_messages(ici)
    await ici.click(".fenetreDialogue [data-ok]")
    await ici.wait_for_timeout(300)
    await ici.evaluate("Store.vider()")


async def verifier_la_consigne(ici, labas):
    """Phase ou fiche retirée là-bas : le texte est rendu. Consigne écrite des deux côtés : les deux se voient."""
    await ecrire_la_consigne(ici, labas, "Sors ton ardoise.", "fiches => { fiches[0].phases.shift(); }")
    titre, texte = await ici.evaluate(TEXTE_RENDU)
    verifier(
        texte == "Sors ton ardoise." and "Manipulation" in (titre or ""),
        f"phase retirée là-bas : le texte tapé n'est pas rendu : {[titre, texte]}",
    )
    verifier(await ici.evaluate(CONSIGNE) == ["Range."], f"une autre phase l'a reçu : {await ici.evaluate(CONSIGNE)}")
    await ecrire_la_consigne(ici, labas, "Sors ton ardoise.", "fiches => { fiches.length = 0; }")
    titre, texte = await ici.evaluate(TEXTE_RENDU)
    verifier(
        texte == "Sors ton ardoise." and "Dizaines" in (titre or ""),
        f"fiche supprimée là-bas : le texte tapé n'est pas rendu : {[titre, texte]}",
    )
    verifier(await ici.evaluate(CONSIGNE) is None, "la fiche supprimée là-bas est revenue")
    await ecrire_la_consigne(
        ici, labas, "Sors ton ardoise.", "fiches => { fiches[0].phases[0].consigne = 'Prends dix jetons.'; }"
    )
    verifier(
        await ici.evaluate(CONSIGNE) == ["Sors ton ardoise.", "Range."],
        f"écrite des deux côtés, celle d'ici reste : {await ici.evaluate(CONSIGNE)}",
    )
    _, texte = await ici.evaluate(TEXTE_RENDU)
    verifier(texte == "Prends dix jetons.", f"la consigne de l'autre poste, remplacée, n'est pas montrée : {texte}")
    await ecrire_la_consigne(ici, labas, None, "fiches => { fiches[0].phases[0].consigne = 'Prends dix jetons.'; }")
    verifier(
        await ici.evaluate(CONSIGNE) == ["Prends dix jetons.", "Range."],
        f"« Enregistrer » sans rien changer efface la consigne de l'autre poste : {await ici.evaluate(CONSIGNE)}",
    )
    print("consigne d'une phase : jamais perdue en silence")


async def main():
    """Deux fenêtres sur le même dossier : une fenêtre de question ouverte ici, la même chose changée là-bas."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ici, labas = await ouvrir_les_deux_fenetres(navigateur, ERREURS)
        await ici.bring_to_front()
        await verifier_les_modeles(ici, labas)
        await verifier_la_consigne(ici, labas)
        await navigateur.close()
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
