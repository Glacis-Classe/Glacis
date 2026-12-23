"""Préparer › Plan de classe, à l'écran : le formulaire (plans, salle, disposition, meubles, élèves, règles, gauchers,
écriture), les gestes à la souris (tirer un meuble, tirer un prénom sur une place, échanger deux élèves, rendre une place),
la barre des meubles et le clavier (R, Suppr), le placement automatique, « Vider les places », les sorties (imprimer,
image PNG, étiquettes, fichier du plan exporté puis rouvert, fichier refusé), l'enregistrement après rechargement.
Prénoms fictifs. La logique pure (coût, règles, tirage, plan importé) est dans tests/logique/plan-de-classe.test.js.
Échec sur une erreur de la page."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, centre, ctr, ecrire_dans_le_dialogue, glisser_points

# couvre: preparer/plan-de-classe.js preparer/plan-de-classe-formulaire.js preparer/plan-de-classe-placement.js preparer/plan-de-classe-sorties.js
ADRESSE = url()
CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo"]


async def ouvrir_le_plan(navigateur, largeur=1920, hauteur=1080):
    """Ouvre Glacis, une classe fictive de huit élèves, et l'outil « Plan de classe » de Préparer."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": hauteur}, accept_downloads=True, reduced_motion="reduce"
    )
    onglet = await contexte.new_page()
    erreurs = []
    onglet.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await onglet.goto(ADRESSE + "?t=2026-11-05T17:20")
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(600)
    await onglet.evaluate(
        "classe => { Store.set('eleves', {...Store.get('eleves'), liste: classe, horsTirage: [], niveaux: ['CP']});"
        " window.__sansImpression = true; document.querySelectorAll('.toast').forEach(t => t.remove()); }",
        CLASSE,
    )
    await onglet.click('.boutonLateral[data-act="preparer"]')
    await onglet.wait_for_timeout(400)
    await onglet.click('[data-outil-preparer="plan"]')
    await onglet.wait_for_timeout(500)
    return contexte, onglet, erreurs


async def plan(onglet):
    """Le plan courant tel que Glacis le garde."""
    return await onglet.evaluate("Plan.courant()")


async def messages(onglet):
    """Les messages d'avertissement affichés, puis effacés (pour que le suivant soit seul)."""
    texte = await onglet.evaluate(
        "(() => { const t = [...document.querySelectorAll('.toast')].map(m => m.textContent); "
        "document.querySelectorAll('.toast').forEach(m => m.remove()); return t; })()"
    )
    return texte


async def verifier_le_formulaire(onglet):
    """Le premier plan, ses sections, la salle, la disposition (avec confirmation) et l'ajout de meubles."""
    premier = await plan(onglet)
    verifier(premier["nom"] == "Mon plan de classe", f"premier plan créé à l'ouverture : {premier['nom']}")
    sections = await onglet.evaluate(
        "[...document.querySelectorAll('#planClasseFormulaire h3')].map(t => t.textContent.replace(/\\s+/g, ' ').trim())"
    )
    verifier(sections == ["La salle", "Les élèves (8)", "Les règles"], f"sections du formulaire : {sections}")
    verifier(await onglet.input_value("#planLargeur") == "9", "salle de 9 m de large au départ")
    verifier(
        await onglet.evaluate(
            "document.querySelector('.planEnregistrementAuto').textContent.includes('Enregistré automatiquement')"
        ),
        "mention d'enregistrement automatique",
    )
    verifier(
        await onglet.evaluate(
            "document.querySelector('.planBarreOutils').textContent.includes('0 élève placés · 8 places libres')"
        ),
        "compte des places : la disposition de départ offre huit places",
    )
    # disposition : sur un plan vide de tables (4 meubles de décor), aucune confirmation
    await onglet.select_option("#planDisposition", "doubles")
    await onglet.wait_for_timeout(300)
    apres = await plan(onglet)
    verifier(
        sum(1 for meuble in apres["meubles"] if meuble["type"] == "double") == 4,
        "disposition « Rangées de tables doubles » pour 8 élèves : quatre tables doubles",
    )
    verifier(
        await onglet.evaluate("document.querySelector('.planBarreOutils .small:last-child').textContent")
        == "0 élève placés · 8 places libres",
        "compte des places : huit places libres",
    )
    # remplacer une disposition déjà posée (plus de 4 meubles) demande confirmation ; annuler ne change rien
    await onglet.select_option("#planDisposition", "ilots")
    await onglet.wait_for_timeout(200)
    verifier(await onglet.locator(".fondDeDialogue").count() == 1, "remplacer la disposition : confirmation demandée")
    await onglet.click(".fondDeDialogue [data-annuler]")
    await onglet.wait_for_timeout(200)
    verifier(
        sum(1 for meuble in (await plan(onglet))["meubles"] if meuble["type"] == "double") == 4
        and await onglet.input_value("#planDisposition") == "",
        "confirmation refusée : disposition gardée, choix remis à zéro",
    )
    await onglet.select_option("#planDisposition", "ilots")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(300)
    types = [meuble["type"] for meuble in (await plan(onglet))["meubles"]]
    verifier(types.count("ilot4") == 2 and "double" not in types, f"disposition en îlots de 4 acceptée : {types}")
    await onglet.select_option("#planDisposition", "doubles")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(300)
    # dimensions de la salle : en mètres, bornées entre 3 et 20
    await onglet.fill("#planLargeur", "12")
    await onglet.dispatch_event("#planLargeur", "change")
    await onglet.fill("#planProfondeur", "99")
    await onglet.dispatch_event("#planProfondeur", "change")
    await onglet.wait_for_timeout(200)
    salle = (await plan(onglet))["salle"]
    verifier(salle == {"largeur": 1200, "profondeur": 2000}, f"salle 12 m × (99 ramené à 20 m) : {salle}")
    await onglet.fill("#planProfondeur", "7")
    await onglet.dispatch_event("#planProfondeur", "change")
    await onglet.wait_for_timeout(200)
    # ajouter un meuble : il est choisi, le mode passe à « Déplacer les meubles »
    await onglet.click('[data-add="ronde"]')
    await onglet.wait_for_timeout(300)
    ronde = await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi)")
    verifier(
        ronde["type"] == "ronde" and ronde["x"] == 600 and ronde["y"] == 350 and ronde["places"] == [None] * 4,
        f"table ronde ajoutée au centre de la salle : {ronde}",
    )
    verifier(await onglet.evaluate("Plan.mode") == "meubles", "ajouter un meuble ouvre le mode des meubles")


async def verifier_les_meubles(onglet):
    """La barre des meubles, le glisser d'un meuble et les touches R et Suppr."""
    barre = await onglet.evaluate("document.querySelector('#planBarre').textContent.replace(/\\s+/g, ' ')")
    verifier(all(mot in barre for mot in ["Table ronde", "Tourner", "45°", "Dupliquer", "Supprimer"]), barre)
    avant = await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi)")
    await onglet.click('[data-action-meuble="rot"]')
    await onglet.click('[data-action-meuble="rot45"]')
    tourne = await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi).rotation")
    verifier(tourne == 135, f"un quart de tour puis 45° : {tourne}")
    # tirer le meuble : position arrondie à 5 cm, retenue dans la salle
    depart = await ctr(onglet, f'.planMeuble[data-meuble="{avant["id"]}"]')
    await glisser_points(onglet, depart, (depart[0] + 60, depart[1] + 40), 6)
    await onglet.wait_for_timeout(300)
    deplace = await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi)")
    verifier(
        deplace["x"] % 5 == 0 and deplace["y"] % 5 == 0 and deplace["x"] > avant["x"] and deplace["y"] > avant["y"],
        f"meuble tiré vers le bas et la droite : {avant['x'], avant['y']} → {deplace['x'], deplace['y']}",
    )
    centre_dessin = await ctr(onglet, f'.planMeuble[data-meuble="{avant["id"]}"]')
    await glisser_points(onglet, centre_dessin, (centre_dessin[0] - 3000, centre_dessin[1]), 4)
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi).x") == 0,
        "meuble tiré hors de la salle : retenu au bord (x = 0)",
    )
    # un simple clic choisit le meuble sans le bouger
    await onglet.evaluate("Plan.meubleChoisi = null; Plan.barre()")
    cible = await ctr(onglet, '.planMeuble[data-meuble="' + avant["id"] + '"]')
    await onglet.mouse.click(*cible)
    await onglet.wait_for_timeout(200)
    verifier(await onglet.evaluate("Plan.meubleChoisi") == avant["id"], "clic sur un meuble : il est choisi")
    # dupliquer : la copie est décalée de 40, choisie, sans prénom
    nombre = len((await plan(onglet))["meubles"])
    await onglet.click('[data-action-meuble="dup"]')
    copie = await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi)")
    verifier(
        len((await plan(onglet))["meubles"]) == nombre + 1 and copie["id"] != avant["id"], "meuble dupliqué et choisi"
    )
    # touche R : tourne le meuble choisi (et n'ouvre pas les Rituels, dont R est aussi le raccourci) ; Suppr le retire
    # (jamais dans un champ de saisie)
    await onglet.keyboard.press("r")
    verifier(
        await onglet.evaluate("Plan.courant().meubles.find(m => m.id === Plan.meubleChoisi).rotation")
        == (copie["rotation"] + 90) % 360,
        "touche R : un quart de tour",
    )
    verifier(await onglet.evaluate("vue") == "prep", "touche R dans le plan : on reste dans Préparer")
    await onglet.focus("#planLargeur")
    await onglet.keyboard.press("Delete")
    verifier(len((await plan(onglet))["meubles"]) == nombre + 1, "Suppr dans un champ de saisie : le meuble reste")
    await onglet.evaluate("document.activeElement.blur()")
    await onglet.keyboard.press("Delete")
    await onglet.wait_for_timeout(200)
    verifier(len((await plan(onglet))["meubles"]) == nombre, "touche Suppr : meuble retiré")
    verifier(await onglet.evaluate("Plan.meubleChoisi") is None, "aucun meuble choisi après suppression")


async def verifier_le_renommage_des_meubles(onglet):
    """Renommer un meuble sans place (le tableau), annuler, le supprimer, revenir au mode des élèves."""
    # renommer un meuble sans place (le tableau) par la fenêtre de saisie ; annuler ne change rien
    await onglet.evaluate("Plan.meubleChoisi = Plan.courant().meubles.find(m => m.type === 'tableau').id; Plan.barre()")
    await onglet.click('[data-action-meuble="nom"]')
    await ecrire_dans_le_dialogue(onglet, "Tableau blanc")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(250)
    verifier(
        await onglet.evaluate("Plan.courant().meubles.find(m => m.type === 'tableau').label") == "Tableau blanc",
        "meuble renommé",
    )
    await onglet.click('[data-action-meuble="nom"]')
    await onglet.click(".fondDeDialogue [data-annuler]")
    verifier(
        await onglet.evaluate("Plan.courant().meubles.find(m => m.type === 'tableau').label") == "Tableau blanc",
        "renommage annulé : nom gardé",
    )
    await onglet.click('[data-action-meuble="sup"]')
    verifier(
        await onglet.evaluate("Plan.courant().meubles.every(m => m.type !== 'tableau')"),
        "bouton Supprimer : le tableau est retiré",
    )
    await onglet.click('[data-mode-plan="eleves"]')
    verifier(await onglet.evaluate("Plan.mode === 'eleves' && Plan.meubleChoisi === null"), "retour au mode des élèves")
    # sans meuble choisi, une commande ne fait rien
    await onglet.evaluate("Plan.action('rot')")


async def verifier_les_eleves(onglet):
    """Tirer un prénom sur une place, échanger deux élèves, rendre une place, ne pas poser sur une place vide hors liste."""
    await onglet.evaluate("Plan.modifier(p => { p.meubles.forEach(m => { m.places = m.places.map(() => null); }); })")
    await onglet.wait_for_timeout(300)
    verifier(await onglet.locator(".planPastilleEleve").count() == 8, "huit prénoms à placer")
    premiere = onglet.locator(".planPlace").nth(0)
    seconde = onglet.locator(".planPlace").nth(1)
    # un prénom de la liste vers la première place
    prenom = onglet.locator('.planPastilleEleve[data-eleve-plan="Alice"]')
    depart = await ctr(onglet, '.planPastilleEleve[data-eleve-plan="Alice"]')
    await glisser_points(onglet, depart, centre(await premiere.bounding_box()), 5)
    await onglet.wait_for_timeout(300)
    verifier(await onglet.locator(".planFantome").count() == 0, "le prénom fantôme disparaît au lâcher")
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant())[0].nom") == "Alice"
        and await onglet.locator(".planPastilleEleve").count() == 7,
        "Alice placée, sept prénoms restent",
    )
    verifier(await prenom.count() == 0, "Alice n'est plus dans la liste")
    # un second prénom
    depart = await ctr(onglet, '.planPastilleEleve[data-eleve-plan="Bruno"]')
    await glisser_points(onglet, depart, centre(await seconde.bounding_box()), 5)
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant()).slice(0, 2).map(s => s.nom)") == ["Alice", "Bruno"],
        "Bruno placé à côté d'Alice",
    )
    # un prénom de la liste sur une place occupée : le premier occupant est remplacé (il retourne dans la liste)
    depart = await ctr(onglet, '.planPastilleEleve[data-eleve-plan="Chloé"]')
    await glisser_points(onglet, depart, centre(await premiere.bounding_box()), 5)
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant()).slice(0, 2).map(s => s.nom)") == ["Chloé", "Bruno"],
        "Chloé prend la place d'Alice",
    )
    # échanger deux élèves : tirer une place occupée sur une autre
    await glisser_points(onglet, centre(await premiere.bounding_box()), centre(await seconde.bounding_box()), 5)
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant()).slice(0, 2).map(s => s.nom)") == ["Bruno", "Chloé"],
        "les deux élèves s'échangent",
    )
    # poser un élève sur sa propre place : rien ne change
    avant = await plan(onglet)
    await glisser_points(onglet, centre(await premiere.bounding_box()), centre(await premiere.bounding_box()), 2)
    verifier((await plan(onglet))["maj"] == avant["maj"], "lâcher sur sa propre place : aucun changement")
    # rendre une place : tirer l'élève vers la liste des prénoms à placer
    liste = await ctr(onglet, "#planElevesSansPlace")
    await glisser_points(onglet, centre(await seconde.bounding_box()), liste, 5)
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant()).slice(0, 2).map(s => s.nom)") == ["Bruno", None],
        "Chloé rendue à la liste",
    )
    verifier(await onglet.locator(".planPastilleEleve").count() == 7, "sept prénoms à placer")
    # lâcher ailleurs que sur une place ou la liste : rien ne bouge ; une place vide ne se saisit pas
    avant = await plan(onglet)
    depart = await ctr(onglet, '.planPastilleEleve[data-eleve-plan="David"]')
    await glisser_points(onglet, depart, (depart[0], depart[1] + 400), 4)
    await glisser_points(onglet, centre(await seconde.bounding_box()), (depart[0] + 5, depart[1] + 400), 4)
    verifier((await plan(onglet))["maj"] == avant["maj"], "lâcher dans le vide : aucun changement")
    # en mode des meubles, un prénom de la liste ne se tire plus d'une place : l'élève reste
    await onglet.click('[data-mode-plan="meubles"]')
    avant = await plan(onglet)
    await glisser_points(onglet, centre(await premiere.bounding_box()), liste, 4)
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant())[0].nom") == "Bruno",
        "mode des meubles : une place ne livre pas son élève",
    )
    await onglet.click('[data-mode-plan="eleves"]')


async def verifier_les_gauchers(onglet):
    """Cocher et décocher des gauchers (marque « G » à l'écran), choisir l'écriture des étiquettes."""
    # gauchers et écriture
    await onglet.evaluate("document.querySelector('.planGauchers').open = true")
    await onglet.click('label.pastilleChoix:has([data-gaucher="Bruno"])')
    await onglet.wait_for_timeout(200)
    verifier((await plan(onglet))["gauchers"] == ["Bruno"], "Bruno coché gaucher")
    verifier(
        await onglet.evaluate("document.querySelector('#planClasseZone svg').innerHTML.includes('>G</text>')"),
        "la marque « G » à l'écran",
    )
    await onglet.evaluate("document.querySelector('.planGauchers').open = true")
    await onglet.click('label.pastilleChoix:has([data-gaucher="Hugo"])')
    await onglet.wait_for_timeout(200)
    await onglet.evaluate("document.querySelector('.planGauchers').open = true")
    await onglet.click('label.pastilleChoix:has([data-gaucher="Bruno"])')
    await onglet.wait_for_timeout(200)
    verifier((await plan(onglet))["gauchers"] == ["Hugo"], "Bruno décoché, Hugo coché")
    await onglet.click('[data-cle-reglage="police"][data-valeur-reglage="cursive"]')
    await onglet.wait_for_timeout(200)
    verifier((await plan(onglet))["police"] == "cursive", "écriture cursive")
    verifier(
        await onglet.evaluate("document.querySelector('#planClasseZone svg').getAttribute('font-family')") == "Marelle",
        "le dessin suit l'écriture",
    )
    await onglet.click('[data-cle-reglage="police"][data-valeur-reglage="script"]')


async def verifier_les_champs_de_regle(onglet):
    """Le champ du second prénom et celui de la zone suivent le type de règle choisi."""
    await onglet.select_option("#planRegleType", "seul")
    verifier(
        await onglet.evaluate(
            "[document.querySelector('#planRegleEleveDeux').classList.contains('hidden'), document.querySelector('#planRegleZone').classList.contains('hidden')]"
        )
        == [True, True],
        "« seul » : ni second prénom ni zone",
    )
    await onglet.select_option("#planRegleType", "zone")
    verifier(
        await onglet.evaluate("document.querySelector('#planRegleZone').classList.contains('hidden')") is False,
        "« zone » : la zone est proposée",
    )


async def verifier_les_regles(onglet):
    """Ajouter, lire et retirer des règles ; le placement automatique ; vider les places."""
    await verifier_les_champs_de_regle(onglet)
    await onglet.select_option("#planRegleType", "separer")
    # deux fois le même élève : refusé avec un message
    await onglet.select_option("#planRegleEleveUn", "Alice")
    await onglet.select_option("#planRegleEleveDeux", "Alice")
    await onglet.click("#planAjouterRegle")
    verifier(
        any("Choisissez deux élèves différents." in texte for texte in await messages(onglet)),
        "règle « séparer » entre un élève et lui-même refusée",
    )
    verifier((await plan(onglet))["regles"] == [], "aucune règle ajoutée")
    await onglet.select_option("#planRegleEleveDeux", "Bruno")
    await onglet.select_option("#planRegleForce", "obligatoire")
    await onglet.click("#planAjouterRegle")
    await onglet.wait_for_timeout(200)
    await onglet.select_option("#planRegleType", "zone")
    await onglet.select_option("#planRegleEleveUn", "Chloé")
    await onglet.select_option("#planRegleZone", "devant")
    await onglet.select_option("#planRegleForce", "souhaitee")
    await onglet.click("#planAjouterRegle")
    await onglet.wait_for_timeout(200)
    regles = (await plan(onglet))["regles"]
    verifier(
        [(regle["type"], regle["eleve"], regle["force"]) for regle in regles]
        == [("separer", "Alice", "obligatoire"), ("zone", "Chloé", "souhaitee")],
        f"deux règles ajoutées : {regles}",
    )
    phrases = await onglet.evaluate(
        "[...document.querySelectorAll('.planRegles .reglePlanDeClasse')].map(r => r.textContent.replace(/\\s+/g, ' ').trim())"
    )
    verifier(
        phrases[0].startswith("Séparer Alice et Bruno")
        and phrases[0].endswith("obligatoire")
        and phrases[1].startswith("Chloé : devant")
        and "souhaitée" in phrases[1],
        f"phrases des règles : {phrases}",
    )
    verifier(
        await onglet.locator(".planRegles .reglePlanDeClasse.regleObligatoire").count() == 1,
        "la règle obligatoire est marquée",
    )
    # « place fixe » : refusée si l'élève n'est pas encore placé, acceptée sinon
    await onglet.select_option("#planRegleType", "fixe")
    await onglet.select_option("#planRegleEleveUn", "Gaëlle")
    await onglet.click("#planAjouterRegle")
    verifier(
        any("Placez d'abord Gaëlle" in texte for texte in await messages(onglet)),
        "place fixe d'un élève non placé : message",
    )
    await onglet.select_option("#planRegleEleveUn", "Bruno")
    await onglet.click("#planAjouterRegle")
    await onglet.wait_for_timeout(200)
    fixe = (await plan(onglet))["regles"][-1]
    verifier(fixe["type"] == "fixe" and fixe["rang"] == 0 and fixe["meuble"], f"place fixe de Bruno : {fixe}")
    verifier(
        await onglet.evaluate(
            "[...document.querySelectorAll('.planRegles .reglePlanDeClasse')].at(-1).textContent.includes('garde sa place')"
        ),
        "phrase « garde sa place »",
    )
    # retirer une règle
    await onglet.click('[data-supprimer-regle="1"]')
    await onglet.wait_for_timeout(200)
    verifier(
        [regle["type"] for regle in (await plan(onglet))["regles"]] == ["separer", "fixe"],
        "règle retirée par son bouton",
    )


async def verifier_le_placement_automatique(onglet):
    """Ajouter une règle « seul », lancer le placement automatique et relire le plan, puis vider les places."""
    fixe = next(regle for regle in (await plan(onglet))["regles"] if regle["type"] == "fixe")
    # ajouter une règle « seul » (sans second prénom) pour Emma, puis lancer le placement automatique
    await onglet.select_option("#planRegleType", "seul")
    await onglet.select_option("#planRegleEleveUn", "Emma")
    await onglet.click("#planAjouterRegle")
    await onglet.wait_for_timeout(200)
    await onglet.click("#planPlacementAutomatique")
    await onglet.wait_for_timeout(2500)
    placement = await onglet.evaluate("Plan.places(Plan.courant()).map(s => s.nom)")
    verifier(
        sorted(prenom for prenom in placement if prenom) == sorted(CLASSE), f"les huit élèves sont placés : {placement}"
    )
    verifier(
        await onglet.evaluate("document.querySelector('.planBarreOutils .small:last-child').textContent")
        == "8 élèves placés · 4 places libres",
        "compte des places après le placement automatique (douze places : la table ronde reste)",
    )
    verifier(
        await onglet.evaluate(
            "document.querySelector('#planElevesSansPlace').textContent.includes('Tout le monde est placé.')"
        ),
        "« Tout le monde est placé. »",
    )
    voisins = await onglet.evaluate("Plan.courant()")
    sieges = await onglet.evaluate("Plan.places(Plan.courant())")
    alice = next(place for place in sieges if place["nom"] == "Alice")
    bruno = next(place for place in sieges if place["nom"] == "Bruno")
    verifier(alice["meuble"]["id"] != bruno["meuble"]["id"], "Alice et Bruno séparés (règle obligatoire)")
    verifier(bruno["meuble"]["id"] == fixe["meuble"] and bruno["i"] == fixe["rang"], "Bruno garde sa place fixe")
    emma = next(place for place in sieges if place["nom"] == "Emma")
    verifier(
        sum(1 for place in sieges if place["meuble"]["id"] == emma["meuble"]["id"] and place["nom"]) == 1,
        "Emma est seule à sa table (règle « seul » tenue quand les tables le permettent)",
    )
    verifier(voisins["id"] == (await plan(onglet))["id"], "le plan courant ne change pas")
    # vider les places
    await onglet.click("#planViderLesPlaces")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Plan.places(Plan.courant()).every(s => !s.nom)")
        and await onglet.locator(".planPastilleEleve").count() == 8,
        "« Vider les places » : plus personne n'est placé",
    )


async def verifier_les_regles_impossibles(onglet):
    """Une règle obligatoire qui ne peut pas être tenue est dite à l'enseignant."""
    # règles impossibles : deux élèves seuls sur une table double, obligatoirement séparés → le message le dit
    await onglet.evaluate("Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno']})")
    await onglet.evaluate(
        "Plan.modifier(p => { p.meubles = p.meubles.filter(m => m.type === 'double').slice(0, 1); p.regles = [{type:'separer', eleve:'Alice', autreEleve:'Bruno', force:'obligatoire'}]; })"
    )
    await onglet.click("#planPlacementAutomatique")
    await onglet.wait_for_timeout(2500)
    texte = " ".join(await messages(onglet))
    verifier(
        "Règles impossibles à respecter toutes ensemble : Séparer Alice et Bruno" in texte,
        f"règles impossibles dites : {texte}",
    )
    verifier("Il manque" not in texte, f"deux élèves, deux places : rien ne manque : {texte}")
    await onglet.evaluate("classe => Store.set('eleves', {...Store.get('eleves'), liste: classe})", CLASSE)


async def verifier_les_plans(onglet):
    """Plusieurs plans : nouveau (nommé ou annulé), dupliquer, changer, renommer, supprimer (confirmé ou annulé)."""
    premier = (await plan(onglet))["id"]
    # nouveau plan : annulé ne crée rien, nommé devient le plan courant ; puis copie, renommage, choix et suppression
    await onglet.click("#planNouveau")
    await onglet.click(".fondDeDialogue [data-annuler]")
    await onglet.wait_for_timeout(200)
    verifier(await onglet.evaluate("Store.get('plans').plans.length") == 1, "nouveau plan annulé : rien créé")
    await onglet.click("#planNouveau")
    await ecrire_dans_le_dialogue(onglet, "Plan en U")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(300)
    courant = await plan(onglet)
    verifier(
        courant["nom"] == "Plan en U" and await onglet.evaluate("Store.get('plans').plans.length") == 2,
        f"nouveau plan nommé, devenu le plan courant : {courant['nom']}",
    )
    await onglet.click("#planDupliquer")
    await onglet.wait_for_timeout(300)
    copie = await plan(onglet)
    verifier(copie["nom"] == "Plan en U (copie)" and copie["id"] != courant["id"], f"plan dupliqué : {copie['nom']}")
    await onglet.click("#planRenommer")
    await ecrire_dans_le_dialogue(onglet, "  ")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(200)
    verifier((await plan(onglet))["nom"] == "Plan en U (copie)", "nom vide refusé au renommage")
    await onglet.click("#planRenommer")
    await ecrire_dans_le_dialogue(onglet, "Évaluation")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(200)
    verifier((await plan(onglet))["nom"] == "Évaluation", "plan renommé")
    await onglet.select_option("#planChoisir", premier)
    await onglet.wait_for_timeout(300)
    verifier(
        (await plan(onglet))["id"] == premier and await onglet.evaluate("Plan.meubleChoisi") is None,
        "autre plan choisi",
    )
    await onglet.select_option("#planChoisir", copie["id"])
    await onglet.wait_for_timeout(300)
    await onglet.click("#planSupprimer")
    await onglet.click(".fondDeDialogue [data-annuler]")
    await onglet.wait_for_timeout(200)
    verifier(await onglet.evaluate("Store.get('plans').plans.length") == 3, "suppression annulée : trois plans")
    await onglet.click("#planSupprimer")
    await onglet.click(".fondDeDialogue [data-ok]")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Store.get('plans').plans.length") == 2 and (await plan(onglet))["id"] == premier,
        "plan supprimé après confirmation : le premier devient le plan courant",
    )


async def verifier_les_sorties(onglet, contexte):
    """Imprimer, image PNG, étiquettes, fichier du plan exporté puis rouvert, fichier refusé."""
    await onglet.evaluate(
        "Plan.modifier(p => { p.nom = 'Plan <test>'; p.meubles.forEach((m, i) => { if (m.places.length) m.places[0] = ['Alice','Bruno','Chloé','David'][i] || null; }); })"
    )
    await onglet.wait_for_timeout(300)
    # imprimer : le document préparé porte le plan et son nom échappé
    await onglet.click("#plImp")
    await onglet.wait_for_timeout(500)
    imprime = await onglet.evaluate(
        "[A4.dernier.title, A4.dernier.querySelector('.planImpression svg') !== null, A4.dernier.querySelector('h1').textContent, A4.dernier.body.innerHTML.includes('Plan <test>')]"
    )
    verifier(
        imprime[0] == "Plan de classe - Plan <test>"
        and imprime[1]
        and imprime[2].startswith("Plan <test>")
        and not imprime[3],
        f"impression : titre, plan dessiné, nom échappé : {imprime}",
    )
    await onglet.evaluate("Plan.modifier(p => { p.nom = 'Plan été'; })")
    await onglet.click("#planEtiquettes")
    await onglet.wait_for_timeout(500)
    etiquettes = await onglet.evaluate(
        "[A4.dernier.title, A4.dernier.querySelectorAll('.planEtiquette').length, [...A4.dernier.querySelectorAll('.planEtiquette span')].map(s => s.textContent).slice(0, 2)]"
    )
    verifier(
        etiquettes == ["Étiquettes prénoms", 8, ["Alice", "Alice"]],
        f"étiquettes : huit par page, chaque prénom écrit deux fois : {etiquettes}",
    )
    # image PNG puis fichier du plan : deux téléchargements nommés d'après le plan
    async with onglet.expect_download() as telechargement:
        await onglet.click("#planImagePng")
    image = await telechargement.value
    verifier(image.suggested_filename == "Plan de classe - Plan été.png", f"image PNG : {image.suggested_filename}")
    chemin = await image.path()
    verifier(chemin and open(chemin, "rb").read(8) == b"\x89PNG\r\n\x1a\n", "le fichier est un PNG")
    async with onglet.expect_download() as telechargement:
        await onglet.click("#planExporter")
    fichier = await telechargement.value
    verifier(
        fichier.suggested_filename == "Plan de classe - Plan été.json",
        f"fichier du plan : {fichier.suggested_filename}",
    )
    contenu = json.loads(open(await fichier.path(), encoding="utf-8").read())
    verifier(contenu["maClassePlan"] == 1 and contenu["plan"]["nom"] == "Plan été", "le fichier porte le plan")
    await verifier_le_fichier_du_plan(onglet, contenu)


async def verifier_le_fichier_du_plan(onglet, contenu):
    """Rouvrir le fichier exporté (nouveau plan), refuser trois fichiers qui ne sont pas des plans, étiquettes sans élève."""
    # rouvrir le fichier : un nouveau plan, aux identifiants refaits
    nombre = await onglet.evaluate("Store.get('plans').plans.length")
    await onglet.set_input_files(
        "#planImporter",
        files=[{"name": "plan.json", "mimeType": "application/json", "buffer": json.dumps(contenu).encode()}],
    )
    await onglet.wait_for_timeout(400)
    ouvert = await plan(onglet)
    verifier(
        await onglet.evaluate("Store.get('plans').plans.length") == nombre + 1
        and ouvert["nom"] == "Plan été"
        and ouvert["id"] != contenu["plan"]["id"],
        "fichier rouvert : nouveau plan courant, identifiant refait",
    )
    # un fichier qui n'est pas un plan : refusé, rien ajouté
    for mauvais in [b"pas du json", b'{"plan": {"nom": "x"}}', b'{"maClassePlan": 1, "plan": {"meubles": "non"}}']:
        await onglet.set_input_files(
            "#planImporter", files=[{"name": "x.json", "mimeType": "application/json", "buffer": mauvais}]
        )
        await onglet.wait_for_timeout(300)
        texte = " ".join(await messages(onglet))
        verifier("Ce fichier n'est pas un plan de classe." in texte, f"fichier refusé ({mauvais[:12]}) : {texte}")
    verifier(
        await onglet.evaluate("Store.get('plans').plans.length") == nombre + 1,
        "aucun plan ajouté par un mauvais fichier",
    )
    # sans élève, les étiquettes demandent d'en ajouter
    await onglet.evaluate("Store.set('eleves', {...Store.get('eleves'), liste: []}); Plan.rendreTout()")
    await onglet.click("#planEtiquettes")
    verifier(
        any("Aucun élève dans la classe." in texte for texte in await messages(onglet)),
        "étiquettes sans élève : message",
    )
    verifier(
        await onglet.evaluate(
            "document.querySelector('#planClasseFormulaire').textContent.includes('Aucun élève : ajoutez-les dans Réglages')"
        ),
        "formulaire sans élève : renvoi vers les Réglages",
    )


async def verifier_apres_rechargement(onglet):
    """Les plans sont enregistrés tout seuls : après un rechargement, ils sont encore là."""
    avant = await onglet.evaluate("Store.get('plans').plans.map(p => p.nom)")
    await onglet.reload()
    await onglet.wait_for_timeout(600)
    if await onglet.locator("#btnStart").count() and await onglet.locator("#btnStart").is_visible():
        await onglet.click("#btnStart")
        await onglet.wait_for_timeout(500)
    apres = await onglet.evaluate("Store.get('plans').plans.map(p => p.nom)")
    verifier(apres == avant and len(apres) >= 2, f"plans gardés après rechargement : {apres}")


async def main():
    """Passe en revue le Plan de classe à l'écran, à 1920 × 1080 puis à 1366 × 768 (formulaire et glisser)."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte, onglet, erreurs = await ouvrir_le_plan(navigateur)
        await verifier_le_formulaire(onglet)
        await verifier_les_meubles(onglet)
        await verifier_le_renommage_des_meubles(onglet)
        await verifier_les_eleves(onglet)
        await verifier_les_gauchers(onglet)
        await verifier_les_regles(onglet)
        await verifier_le_placement_automatique(onglet)
        await verifier_les_regles_impossibles(onglet)
        await verifier_les_plans(onglet)
        await verifier_les_sorties(onglet, contexte)
        await verifier_apres_rechargement(onglet)
        await onglet.screenshot(path="plan_de_classe.png")
        verifier(not erreurs, f"erreurs de la page : {erreurs}")
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
