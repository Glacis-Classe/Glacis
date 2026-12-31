"""Préparer › Emploi du temps sur deux postes : l'heure tapée dans le panneau d'une activité pendant que l'autre poste change son
autre heure. Seule l'heure changée ici s'écrit, avec celle que l'autre poste vient de mettre ; si elles ne vont plus ensemble,
ou si l'activité entière a été déplacée là-bas, rien ne s'écrit et un message le dit ; si les deux postes ont changé la même heure, celle d'ici reste et le message donne
l'autre. Une récréation suit la même règle, sans recouvrir ses voisines. Voir brancherHeures
(preparer/edt-grille-panneau-actions.js)."""

import asyncio

from playwright.async_api import async_playwright

from commun import lancer, verifier
from deux_fenetres import (
    attendre_l_enregistrement,
    carte,
    changer_labas,
    emploi_du_temps,
    fermer_les_messages,
    ouvrir_les_deux_fenetres,
    relire_ici,
    verifier_le_message,
)

ERREURS = []
LUNDI = "lundi"
DEBUT, FIN = "#grilleDebut", "#grilleFin"


async def taper_pendant_un_changement(ici, labas, titre, champ, heure, changement, depart="e => {}"):
    """L'emploi du temps de départ (retouché par « depart »), puis : une heure tapée ici dans le panneau d'une activité, sans quitter le champ ; l'autre
    poste change le lundi ; ce poste le relit ; le champ est quitté pour la description. Rend le lundi enregistré."""
    await ici.evaluate("EdtGrille.fermer()")
    await changer_labas(
        labas, "e => { e.jours = structuredClone(window.__joursDeDepart ??= structuredClone(e.jours)); }"
    )
    await changer_labas(labas, depart)
    await relire_ici(ici)
    await ici.evaluate("Preparer.ouvrir('type')")
    await ici.click(carte(LUNDI, titre))
    await ici.wait_for_selector(f"#panneauEdit {champ}")
    await ici.wait_for_timeout(200)
    await ici.focus(f"#panneauEdit {champ}")
    await ici.keyboard.type(heure, delay=30)
    await changer_labas(labas, changement)
    await relire_ici(ici)
    await fermer_les_messages(ici)
    await ici.click("#panneauEdit #grilleDescription")
    await attendre_l_enregistrement(ici)
    return await emploi_du_temps(ici, LUNDI)


async def verifier_l_autre_heure(ici, labas):
    """Le début changé ici, la fin là-bas, puis l'inverse : les deux changements restent."""
    lundi = await taper_pendant_un_changement(
        ici, labas, "Maths", DEBUT, "1020", "e => { e.jours.lundi[3].fin = '10:50'; }"
    )
    verifier("Maths 10:20-10:50" in lundi, f"la fin changée sur l'autre poste est réécrite : {lundi}")
    annuler = await ici.evaluate(
        "[...document.querySelectorAll('.boutonHistoriqueDuTableau')].map(({title}) => title).join(' ')"
    )
    verifier("10 h 20 – 10 h 50" in annuler, f"« Annuler » ne dit pas les heures enregistrées : {annuler}")
    montrees = await ici.evaluate("[$('#grilleDebut').value, $('#grilleFin').value]")
    verifier(montrees == ["10:20", "10:50"], f"le panneau ne montre pas les heures enregistrées : {montrees}")
    lundi = await taper_pendant_un_changement(
        ici, labas, "Maths", FIN, "1055", "e => { e.jours.lundi[3].debut = '10:25'; }"
    )
    verifier("Maths 10:25-10:55" in lundi, f"le début changé sur l'autre poste est réécrit : {lundi}")
    print("une heure changée sur chaque poste : les deux restent")


async def verifier_les_heures_incompatibles(ici, labas):
    """Le début tapé ici tombe après la fin mise là-bas : rien ne s'écrit, l'écran le dit et montre les vraies heures."""
    lundi = await taper_pendant_un_changement(
        ici, labas, "Maths", DEBUT, "1045", "e => { e.jours.lundi[3].fin = '10:40'; }"
    )
    verifier(
        "Maths 10:15-10:40" in lundi,
        f"un début après la fin s'est écrit, ou la fin de l'autre poste est perdue : {lundi}",
    )
    await verifier_le_message(ici, "autre poste", "le début tapé ne va plus avec la fin")
    await verifier_le_message(ici, "10 h 15", "les heures qui restent")
    montrees = await ici.evaluate("[$('#grilleDebut').value, $('#grilleFin').value]")
    verifier(montrees == ["10:15", "10:40"], f"le panneau ne montre pas les heures enregistrées : {montrees}")
    print("heures qui ne vont plus ensemble : rien ne s'écrit, un message le dit")


async def verifier_la_meme_heure(ici, labas):
    """La fin changée des deux côtés : celle d'ici reste, et le message donne celle qu'elle remplace."""
    lundi = await taper_pendant_un_changement(
        ici, labas, "Maths", FIN, "1055", "e => { e.jours.lundi[3].fin = '10:50'; }"
    )
    verifier("Maths 10:15-10:55" in lundi, f"la fin tapée ici : {lundi}")
    await verifier_le_message(ici, "10 h 50", "l'heure de l'autre poste, remplacée")
    print("la même heure changée des deux côtés : celle d'ici reste, l'autre est dite")


async def verifier_l_activite_deplacee(ici, labas):
    """L'activité déplacée là-bas (ses deux heures ont changé) : l'heure tapée ici ne s'y mélange pas, l'écran dit où elle est."""
    deplacer = "e => {{ const jour = e.jours.lundi, [maths] = jour.splice(3, 1); [maths.debut, maths.fin] = ['{}', '{}']; jour.{}(maths); }}"
    for champ, heure, debut, fin, ajout in (
        (DEBUT, "1020", "14:30", "15:15", "push"),
        (FIN, "1110", "08:00", "08:30", "unshift"),
    ):
        lundi = await taper_pendant_un_changement(ici, labas, "Maths", champ, heure, deplacer.format(debut, fin, ajout))
        attendu = await emploi_du_temps(labas, LUNDI)
        verifier(
            f"Maths {debut}-{fin}" in lundi and lundi == attendu,
            f"déplacée à {debut} sur l'autre poste, {heure} tapé ici : {lundi}",
        )
        await verifier_le_message(ici, "n'est pas enregistrée", "l'heure tapée ne va plus avec l'activité déplacée")
        montrees = await ici.evaluate("[$('#grilleDebut').value, $('#grilleFin').value]")
        verifier(montrees == [debut, fin], f"le panneau ne montre pas les heures enregistrées : {montrees}")
    print("activité déplacée sur l'autre poste : elle y reste, un message le dit")


async def verifier_la_recreation(ici, labas):
    """Une récréation : son début changé ici, sa fin là-bas ; ses voisines la suivent, sans trou ni recouvrement."""
    lundi = await taper_pendant_un_changement(
        ici,
        labas,
        "Récréation",
        DEBUT,
        "1005",
        "e => { e.jours.lundi[2].fin = e.jours.lundi[3].debut = '10:20'; }",
        # sans récréation le mardi, celle du lundi est une activité comme une autre, pas la bande de tous les jours
        "e => { e.jours.mardi.splice(2, 1); }",
    )
    verifier(
        lundi[1:4] == ["Lecture 09:00-10:05", "Récréation 10:05-10:20", "Maths 10:20-11:00"],
        f"la récréation et ses voisines : {lundi}",
    )
    print("récréation : son autre heure, changée là-bas, reste")


async def main():
    """Deux fenêtres sur le même dossier : le panneau d'une activité ouvert ici, ses heures changées là-bas."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ici, labas = await ouvrir_les_deux_fenetres(navigateur, ERREURS)
        await ici.bring_to_front()
        for etape in (
            verifier_l_autre_heure,
            verifier_les_heures_incompatibles,
            verifier_la_meme_heure,
            verifier_l_activite_deplacee,
            verifier_la_recreation,
        ):
            await etape(ici, labas)
        await navigateur.close()
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
