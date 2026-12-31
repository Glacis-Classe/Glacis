"""Préparer › Emploi du temps et La semaine sur deux postes : quand l'autre poste change l'emploi du temps, la grille affichée
suit, et un geste vise toujours l'activité que l'on voit (retrouvée par son identifiant, pas par son rang). Une activité
retirée ou déplacée là-bas pendant le geste : rien ne s'écrit, un message le dit. Une phrase commencée dans le panneau n'est ni
coupée, ni perdue, ni écrite dans une autre activité. Voir journee/activite-affichee.js, preparer/edt-grille-ecriture.js et Preparer.plusTard."""

import asyncio

from playwright.async_api import async_playwright

from commun import jusqua, lancer, verifier
from deux_fenetres import (
    POESIE,
    TOASTS,
    appuyer_et_bouger,
    attendre_l_enregistrement,
    carte,
    centre_de,
    changer_labas,
    emploi_du_temps,
    fermer_les_messages,
    lacher_a,
    ouvrir_les_deux_fenetres,
    relire_ici,
    verifier_le_message,
)

ERREURS = []
LUNDI = "lundi"
JOURS = ["lundi", "mardi", "jeudi", "vendredi"]
DEPART = [
    "Rituels 08:30-09:00",
    "Lecture 09:00-10:00",
    "Récréation 10:00-10:15",
    "Maths 10:15-11:00",
    "Anglais 11:00-11:30",
    "Sport 13:30-14:30",
]
AVEC_POESIE = ["Poésie 08:00-08:30", *DEPART]
AJOUTER_POESIE = f"e => e.jours.lundi.unshift({POESIE})"


async def repartir(ici, labas, onglet="type"):
    """Remet l'emploi du temps de départ dans les deux fenêtres et rouvre Préparer ici."""
    await ici.evaluate("EdtGrille.fermer()")
    await changer_labas(
        labas,
        """e => { const depart = window.__joursDeDepart ??= structuredClone(e.jours); e.jours = structuredClone(depart); e.variantes = []; }""",
    )
    await labas.evaluate("Store.set('cj', {jours: {}, imports: {}, bilans: {}}); Store.vider()")
    await relire_ici(ici)
    await ici.evaluate("onglet => Preparer.ouvrir(onglet, new Date(2026, 10, 10))", onglet)
    await ici.wait_for_timeout(300)
    await fermer_les_messages(ici)
    verifier(await emploi_du_temps(ici, LUNDI) == DEPART, "emploi du temps de départ")


async def verifier_que_l_ecran_suit(ici, labas):
    """L'autre poste ajoute une activité : la grille ouverte ici la montre, sans que l'on touche à rien."""
    await repartir(ici, labas)
    await changer_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    verifier(
        await jusqua(
            ici,
            "[...document.querySelectorAll('.grilleCarteTitre')].some(titre => titre.textContent === 'Poésie')",
            3000,
        ),
        "l'activité ajoutée sur l'autre poste n'apparaît pas dans l'emploi du temps ouvert ici",
    )
    # « Recharger » (dossier relu en entier) passe par le même chemin
    await changer_labas(labas, "e => { e.jours.lundi[0].titre = 'Comptine'; }")
    await ici.evaluate("Dossier.recharger()")
    verifier(
        await jusqua(
            ici,
            "[...document.querySelectorAll('.grilleCarteTitre')].some(titre => titre.textContent === 'Comptine')",
            3000,
        ),
        "« Recharger » ne redessine pas l'emploi du temps ouvert",
    )
    print("l'écran suit : une activité ajoutée sur l'autre poste apparaît dans la grille ouverte")


async def verifier_le_glisser(ici, labas):
    """L'emploi du temps change là-bas pendant qu'on glisse « Maths » : c'est « Maths » qui se déplace."""
    await repartir(ici, labas)
    prise = await appuyer_et_bouger(ici, carte(LUNDI, "Maths"))
    await changer_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.wait_for_timeout(250)
    await lacher_a(ici, prise, LUNDI, "10:15", "14:45")
    lundi = await emploi_du_temps(ici, LUNDI)
    verifier(
        lundi == ["Poésie 08:00-08:30", *[x for x in DEPART if "Maths" not in x], "Maths 14:45-15:30"],
        f"glisser pendant une relecture : une autre activité a bougé : {lundi}",
    )
    print("glisser : l'activité tenue est la bonne, même si la liste a changé pendant le geste")


async def verifier_l_activite_disparue(ici, labas):
    """L'activité tenue est retirée, ou déplacée, sur l'autre poste avant qu'on la lâche : rien ne s'écrit, un message le dit."""
    for changement, attendu, morceau in (
        (
            "e => { e.jours.lundi = e.jours.lundi.filter(({titre}) => titre !== 'Maths'); }",
            [x for x in DEPART if "Maths" not in x],
            "n'est plus",
        ),
        (
            "e => { Object.assign(e.jours.lundi[3], {debut: '15:00', fin: '15:45'}); e.jours.lundi.push(e.jours.lundi.splice(3, 1)[0]); }",
            [*[x for x in DEPART if "Maths" not in x], "Maths 15:00-15:45"],
            "a changé",
        ),
    ):
        await repartir(ici, labas)
        prise = await appuyer_et_bouger(ici, carte(LUNDI, "Maths"))
        await changer_labas(labas, changement)
        await relire_ici(ici)
        await ici.wait_for_timeout(250)
        await lacher_a(ici, prise, LUNDI, "10:15", "14:30")
        lundi = await emploi_du_temps(ici, LUNDI)
        verifier(lundi == attendu, f"activité retirée ou déplacée là-bas pendant le geste : {lundi}")
        await verifier_le_message(ici, morceau, "geste sur une activité changée là-bas")
        verifier(
            await jusqua(
                ici,
                "!document.querySelector('.grilleCarte.geste') && !document.body.classList.contains('grilleGesteEnCours')",
                2000,
            ),
            "la carte tenue reste à l'écran après le geste annulé",
        )
    print("activité retirée ou déplacée là-bas : le geste ne fait rien, et le dit")


async def verifier_l_echange(ici, labas):
    """« Maths » lâchée sur « Lecture » : ce sont ces deux activités qui échangent leurs horaires."""
    await repartir(ici, labas)
    await appuyer_et_bouger(ici, carte(LUNDI, "Maths"))
    await changer_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.wait_for_timeout(250)
    x, y = await centre_de(ici, carte(LUNDI, "Lecture"))
    await ici.mouse.move(x, y + 8, steps=8)
    await ici.mouse.up()
    await attendre_l_enregistrement(ici)
    lundi = await emploi_du_temps(ici, LUNDI)
    verifier(
        "Maths 09:00-10:00" in lundi and "Lecture 10:15-11:00" in lundi and "Poésie 08:00-08:30" in lundi,
        f"échange pendant une relecture : {lundi}",
    )
    print("échange : les deux activités visées à l'écran")


async def verifier_la_bande(ici, labas):
    """La récréation commune glissée d'un geste : si un jour ne l'a plus à cette heure, rien ne bouge et un message le dit."""
    await repartir(ici, labas)
    x, y = await centre_de(ici, ".grilleBande")
    await ici.mouse.move(x, y)
    await ici.mouse.down()
    await ici.mouse.move(x, y + 12, steps=3)
    await changer_labas(labas, "e => { e.jours.mardi[1].fin = e.jours.mardi[2].debut = '10:05'; }")
    await relire_ici(ici)
    await ici.wait_for_timeout(250)
    await ici.mouse.move(x, y + 40, steps=4)
    await ici.mouse.up()
    await attendre_l_enregistrement(ici)
    recreations = [(await emploi_du_temps(ici, jour))[2] for jour in JOURS]
    verifier(
        recreations == ["Récréation 10:00-10:15", "Récréation 10:05-10:15", *["Récréation 10:00-10:15"] * 2],
        f"bande changée là-bas pendant le geste : {recreations}",
    )
    await verifier_le_message(ici, "a changé", "bande changée là-bas")
    print("bande commune : changée là-bas pendant le geste, elle ne bouge pas à moitié")


async def ecrire_une_description(ici, titre="Maths"):
    """Ouvre le panneau d'une activité et commence une description, sans quitter le champ."""
    await ici.click(carte(LUNDI, titre))
    await ici.wait_for_selector("#panneauEdit #grilleDescription")
    await ici.wait_for_timeout(200)
    await ici.click("#panneauEdit #grilleDescription")
    await ici.keyboard.type("Compter les billes")


async def verifier_la_phrase_commencee(ici, labas):
    """Une phrase commencée dans le panneau pendant que la liste change là-bas : ni coupée, ni écrite ailleurs."""
    await repartir(ici, labas)
    await ecrire_une_description(ici)
    await changer_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.wait_for_timeout(400)
    await ici.keyboard.type(" par dix")
    verifier(
        await ici.evaluate("document.activeElement?.id + ' ' + document.activeElement?.value")
        == "grilleDescription Compter les billes par dix",
        "la phrase commencée est coupée par la relecture",
    )
    await ici.keyboard.press("Tab")
    await attendre_l_enregistrement(ici)
    details = await ici.evaluate(
        "Store.get('edt').jours.lundi.filter(({detail}) => detail).map(({titre, detail}) => `${titre} : ${detail}`)"
    )
    verifier(
        details == ["Maths : Compter les billes par dix"], f"description écrite dans la mauvaise activité : {details}"
    )
    verifier(await emploi_du_temps(ici, LUNDI) == AVEC_POESIE, "la phrase a effacé l'ajout de l'autre poste")
    print("panneau : la phrase commencée continue et s'enregistre dans son activité")


async def verifier_la_phrase_ecrite_deux_fois(ici, labas):
    """La même description écrite des deux côtés : celle d'ici est enregistrée, celle de l'autre poste est montrée."""
    await repartir(ici, labas)
    await ecrire_une_description(ici)
    await changer_labas(labas, "e => { e.jours.lundi.find(({titre}) => titre === 'Maths').detail = 'Les doubles'; }")
    await relire_ici(ici)
    await ici.keyboard.press("Tab")
    verifier(
        await jusqua(ici, "document.querySelector('.fenetreDialogue textarea')?.value === 'Les doubles'", 3000),
        "la description écrite là-bas est remplacée sans être montrée",
    )
    await ici.click(".fenetreDialogue [data-ok]")
    await attendre_l_enregistrement(ici)
    details = await ici.evaluate("Object.values(Store.get('edt').jours).flat().flatMap(({detail}) => detail || [])")
    verifier(details == ["Compter les billes"], f"la description d'ici n'est pas enregistrée : {details}")
    print("panneau : la même description écrite des deux côtés, aucune ne disparaît en silence")


async def verifier_la_phrase_sans_activite(ici, labas):
    """L'activité est retirée là-bas pendant qu'on la décrit : la phrase est rendue, jamais écrite ailleurs."""
    await repartir(ici, labas)
    await ecrire_une_description(ici)
    await changer_labas(labas, "e => { e.jours.lundi = e.jours.lundi.filter(({titre}) => titre !== 'Maths'); }")
    await relire_ici(ici)
    await ici.wait_for_timeout(400)
    await ici.keyboard.type(" par dix")
    await ici.keyboard.press("Tab")
    verifier(
        await jusqua(
            ici, "document.querySelector('.fenetreDialogue textarea')?.value === 'Compter les billes par dix'", 3000
        ),
        "la phrase d'une activité retirée là-bas est perdue sans être rendue",
    )
    details = await ici.evaluate("Object.values(Store.get('edt').jours).flat().filter(({detail}) => detail)")
    verifier(details == [], f"la phrase est partie dans une autre activité : {details}")
    verifier(
        await ici.evaluate("!document.querySelector('#panneauEdit')"), "le panneau d'une activité retirée reste ouvert"
    )
    await ici.keyboard.press("Escape")
    print("panneau : l'activité retirée là-bas, la phrase est rendue dans une fenêtre")


async def verifier_les_boutons_du_panneau(ici, labas):
    """« Retirer » dans un panneau resté ouvert : la bonne activité, ou rien si elle n'est plus là."""
    await repartir(ici, labas)
    await ici.click(carte(LUNDI, "Maths"))
    await ici.wait_for_selector("#panneauEdit [data-retirer-creneau]")
    await ici.evaluate("window.__bouton = document.querySelector('#panneauEdit [data-retirer-creneau]')")
    await changer_labas(labas, "e => { e.jours.lundi = e.jours.lundi.filter(({titre}) => titre !== 'Maths'); }")
    await ici.evaluate("async () => { await Store.relireModifiees(); window.__bouton.click(); }")
    await attendre_l_enregistrement(ici)
    lundi = await emploi_du_temps(ici, LUNDI)
    verifier(lundi == [x for x in DEPART if "Maths" not in x], f"« Retirer » a retiré une autre activité : {lundi}")
    await verifier_le_message(ici, "n'est plus", "« Retirer » une activité déjà retirée")
    print("panneau : « Retirer » ne retire jamais une autre activité")


async def verifier_un_niveau_retire(ici, labas):
    """Une activité d'un niveau que la classe n'a plus est gardée sans être montrée : elle ne décale pas les gestes."""
    await repartir(ici, labas)
    await changer_labas(labas, f"e => e.jours.lundi.unshift({{...{POESIE}, niveau: 'CE1'}})")
    await relire_ici(ici)
    await ici.wait_for_timeout(300)
    await ici.click(carte(LUNDI, "Maths"))
    await ici.wait_for_selector("#panneauEdit #grilleTitre")
    titre = await ici.input_value("#panneauEdit #grilleTitre")
    verifier(
        titre == "Maths", f"clic sur « Maths » avec une activité cachée d'un autre niveau : panneau de « {titre} »"
    )
    print("niveau retiré de la classe : le clic ouvre l'activité que l'on voit")


async def verifier_les_identifiants_en_double(ici, labas):
    """Un seul poste : deux activités au même identifiant (fichier écrit hors de Glacis). Le geste vise celle que l'on voit."""
    await repartir(ici, labas)
    await changer_labas(
        labas, "e => e.jours.lundi.filter(({titre}) => titre === 'Anglais').forEach(a => { a.id = 'lundi-maths'; })"
    )
    await relire_ici(ici)
    await ici.wait_for_timeout(300)
    await ecrire_une_description(ici, "Anglais")
    await ici.keyboard.press("Tab")
    await attendre_l_enregistrement(ici)
    decrites = await ici.evaluate("Store.get('edt').jours.lundi.filter(({detail}) => detail).map(({titre}) => titre)")
    verifier(decrites == ["Anglais"], f"même identifiant : la description d'Anglais est allée à {decrites}")
    await ici.keyboard.press("Escape")
    prise = await appuyer_et_bouger(ici, carte(LUNDI, "Anglais"))
    await lacher_a(ici, prise, LUNDI, "11:00", "14:30")
    lundi = await emploi_du_temps(ici, LUNDI)
    verifier(
        "Maths 10:15-11:00" in lundi and "Anglais 14:30-15:00" in lundi,
        f"même identifiant : glisser Anglais a déplacé une autre activité : {lundi}",
    )
    print("deux activités au même identifiant : le geste vise celle que l'on voit")


async def changer_une_heure_puis_cliquer(ici, labas, champ, heure, bouton):
    """Une heure tapée dans le panneau de « Maths », puis un clic qui quitte ce champ : le panneau s'écrit pendant l'appui."""
    await repartir(ici, labas)
    await ici.click(carte(LUNDI, "Maths"))
    await ici.wait_for_selector(f"#panneauEdit {champ}")
    await ici.wait_for_timeout(200)
    await ici.focus(f"#panneauEdit {champ}")
    await ici.keyboard.type(heure, delay=30)
    await fermer_les_messages(ici)
    cible = ici.locator(f"#panneauEdit {bouton}")
    await cible.scroll_into_view_if_needed()
    boite = await cible.bounding_box()
    await ici.mouse.move(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await ici.mouse.down()
    await ici.wait_for_timeout(120)
    await ici.mouse.up()
    await attendre_l_enregistrement(ici)
    messages = await ici.evaluate(TOASTS)
    verifier("autre poste" not in messages, f"{bouton} après une heure changée ici accuse un autre poste : {messages}")
    return await emploi_du_temps(ici, LUNDI)


async def verifier_mes_propres_changements(ici, labas):
    """Un seul poste : ce que l'on vient de changer dans le panneau ne passe jamais pour le geste d'un autre poste."""
    lundi = await changer_une_heure_puis_cliquer(ici, labas, "#grilleFin", "1045", "[data-scinder]")
    verifier(
        [x for x in lundi if "Maths" in x] == ["Maths 10:15-10:30", "Maths 10:30-10:45"],
        f"fin changée puis « Scinder » : {lundi}",
    )
    lundi = await changer_une_heure_puis_cliquer(ici, labas, "#grilleDebut", "1025", "[data-fusionner]")
    verifier("Maths 10:25-11:30" in lundi, f"début changé puis « Réunir » : {lundi}")

    # une description reprise avant que le panneau se redessine : les deux changements partent d'un même élan
    await repartir(ici, labas)
    await ici.click(carte(LUNDI, "Maths"))
    await ici.wait_for_selector("#panneauEdit #grilleDescription")
    await ici.evaluate(
        """() => { const champ = document.querySelector('#panneauEdit #grilleDescription');
          for (const texte of ['Compter', 'Compter les billes']) {
            champ.value = texte; champ.dispatchEvent(new Event('change', {bubbles: true})); } }"""
    )
    await ici.wait_for_timeout(500)
    fenetres = await ici.locator(".fenetreDialogue").count()
    verifier(fenetres == 0, "ma propre description, reprise aussitôt, est montrée comme celle d'un autre poste")
    print("un seul poste : heure ou texte changés coup sur coup, jamais pris pour un autre poste")


async def verifier_la_semaine(ici, labas):
    """La semaine : le même geste d'un jour à l'autre pendant que l'autre poste prépare ce jour."""
    await repartir(ici, labas, "semaine")
    prise = await appuyer_et_bouger(ici, carte("2026-11-10", "Maths"))
    await labas.evaluate(
        f"""async () => {{ await Store.relireModifiees(); const mardi = new Date(2026, 10, 10);
          CahierJournal.enregistrerPlan(mardi, [{POESIE}, ...structuredClone(planComplet(mardi))], true); await Store.vider(); }}"""
    )
    await relire_ici(ici)
    await ici.wait_for_timeout(250)
    await lacher_a(ici, prise, "2026-11-12", "10:15", "14:45")
    jours = await ici.evaluate(
        "[10, 12].map(jour => planComplet(new Date(2026, 10, jour)).map(({titre}) => titre).join(' '))"
    )
    verifier(
        jours
        == ["Poésie Rituels Lecture Récréation Anglais Sport", "Rituels Lecture Récréation Maths Anglais Sport Maths"],
        f"d'un jour à l'autre dans La semaine : {jours}",
    )
    print("La semaine : l'activité tenue passe au jour voulu, l'ajout de l'autre poste reste")


async def main():
    """Deux fenêtres sur le même dossier : la grille de Préparer ouverte ici, l'emploi du temps changé là-bas."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ici, labas = await ouvrir_les_deux_fenetres(navigateur, ERREURS)
        await ici.bring_to_front()
        for etape in (
            verifier_que_l_ecran_suit,
            verifier_le_glisser,
            verifier_l_activite_disparue,
            verifier_l_echange,
            verifier_la_bande,
            verifier_la_phrase_commencee,
            verifier_la_phrase_ecrite_deux_fois,
            verifier_la_phrase_sans_activite,
            verifier_les_boutons_du_panneau,
            verifier_un_niveau_retire,
            verifier_les_identifiants_en_double,
            verifier_mes_propres_changements,
            verifier_la_semaine,
        ):
            await etape(ici, labas)
        await navigateur.close()
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
