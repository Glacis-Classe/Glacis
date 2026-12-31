"""« Effacer… » un élève et « Chercher un prénom », à l'écran : ce que l'enseignant lit, ce qui se passe quand l'écriture échoue,
les journées gardées pour un autre élève du même prénom, les sauvegardes, et la même chose sans dossier relié. Les fenêtres
ouvertes sur cet élève, ici et dans une autre fenêtre du navigateur ; l'écran affiché derrière elles. Puis la fenêtre qui dit, une seule fois, que Glacis ne
garde plus de motif médical.

Ce qui reste dans chaque fichier : tests/eleve_temoin.py. Prénoms inventés."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import jusqua, lancer, url, verifier
from eleve_temoin_gestes import confirmer, effacer_les_copies, fin_de_la_recherche, ouvrir_la_liste
from prenom_modifie import LIRE, POSER

BOUTON = '[data-oub="Chloé"]'
QUESTION = ".fenetreDialogue"


def jour(date, absents, motif="Motif donné", note=None):
    """Un jour où ces élèves sont absents, avec ce motif."""
    absence = {"motif": motif, **({"note": note} if note else {})}
    return {
        "date": date,
        "absents": absents,
        "appel": {
            "matin": {"absents": absents, "valide": "08:40"},
            "apm": None,
            "retards": {"matin": [], "apm": []},
            "motifs": {eleve: absence for eleve in absents},
        },
        "cantine": {"liste": ["Adam", *absents], "valide": True},
    }


# Chloé est entrée le 1er octobre ; une autre Chloé était là en septembre
ELEVES = {
    "liste": ["Adam", "Lina"],
    "horsTirage": [],
    "niveaux": ["CP"],
    "anciens": ["Chloé"],
    "dates": {"Adam": {"entree": "2026-09-01"}, "Chloé": {"entree": "2026-10-01", "sortie": "2026-10-16"}},
}
PHRASE = "Revoir la soustraction avec Chloé et Adam."


async def nouvelle_page(navigateur, fichiers=None):
    """Glacis démarré, relié à un dossier qui contient ces fichiers (aucun : sans dossier)."""
    page = await (await navigateur.new_context(viewport={"width": 1366, "height": 860})).new_page()
    page.on("pageerror", lambda erreur: verifier(False, str(erreur)))
    await page.goto(f"{url()}?t=2026-11-10T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(400)
    if fichiers:
        await page.evaluate(POSER, fichiers)
        await page.wait_for_timeout(800)
    return page


async def lire(page, selecteur):
    """Le texte d'un élément, sur une ligne."""
    return " ".join((await page.inner_text(selecteur)).split())


def attendre(texte_lu, *phrases, absentes=()):
    """Chacune de ces phrases se lit dans le texte, aucune des absentes."""
    for phrase in phrases:
        verifier(phrase in texte_lu, f"« {phrase} » attendu dans : {texte_lu[:600]}")
    for phrase in absentes:
        verifier(phrase not in texte_lu, f"« {phrase} » de trop dans : {texte_lu[:600]}")


async def question_puis_panne(page):
    """La question s'ouvre ; un double-clic n'y répond pas ; l'écriture échoue : on le lit, et rien n'est effacé."""
    await ouvrir_la_liste(page)
    await page.dblclick(BOUTON)
    await page.wait_for_selector(QUESTION)
    verifier(
        await page.is_disabled(f"{QUESTION} [data-ok]"), "« Effacer pour toujours » attend que la question soit lue"
    )
    attendre(await lire(page, QUESTION), "son prénom, ses dates", "Effacer aussi 1 journée", "avant son entrée")
    await page.evaluate("""() => { window.ecrireVraiment = Store.ecrire;
      Store.ecrire = (chemin, ...suite) => chemin.startsWith('suivi/') ? Promise.reject(new DOMException('plein', 'QuotaExceededError'))
        : ecrireVraiment.call(Store, chemin, ...suite); }""")
    await page.click(f"{QUESTION} [data-ok]")
    await jusqua(page, "document.querySelector('.fenetreDialogue [data-ok]')?.textContent === 'Recommencer'")
    attendre(await lire(page, "#effacementEtat"), "Rien n'a été effacé : tout est comme avant.")
    verifier(await page.evaluate("Store.get('eleves').anciens.includes('Chloé')"), "elle est encore parmi les anciens")


async def chercher(page, saisi):
    """Cherche ce prénom dans la fenêtre ouverte ; rend ce qu'on y lit une fois la recherche finie."""
    await page.fill("#chercherPrenomChamp", saisi)
    await page.press("#chercherPrenomChamp", "Enter")
    await page.wait_for_timeout(200)
    return await fin_de_la_recherche(page)


async def fichiers_non_lus(page):
    """Des données illisibles (une synchronisation en cours) ne se suppriment pas ; les fichiers d'un autre type sont nommés."""
    await page.evaluate(
        """async () => { const poser = async (dossiers, nom, texte) => { const dossier = await Store.sousDossier(dossiers, true, Store.dossierEntier()),
            ecriture = await (await dossier.getFileHandle(nom, { create: true })).createWritable();
          await ecriture.write(texte); await ecriture.close(); };
          await poser(['suivi'], '2026-10-06.json', '{"date":"2026-10-06","absents":["Ad');
          await poser(['suivi'], '2026-10-07.json.conflit-2026-10-07-1012', '{"absents":["Chloé"]}');
          await poser(['documents'], 'compte-rendu.doc', 'Chloé'); }"""
    )
    texte_lu = await chercher(page, "Chloé")
    attendre(
        texte_lu,
        "C'est fait, dans tout ce que Glacis arrive à lire",
        "à lire en ce moment : suivi/2026-10-06.json",
        "ce prénom y est écrit",
        "1 .doc",
    )
    verifier(await page.locator("[data-supprimer-fichier]").count() == 1, "seule la copie peut se supprimer")
    await page.screenshot(path="chercher_un_prenom_non_lus.png")
    await page.click("[data-supprimer-fichier]")
    await confirmer(page)
    await page.wait_for_timeout(200)
    attendre(await fin_de_la_recherche(page), "suivi/2026-10-06.json", absentes=["Fichiers à part"])
    await page.evaluate(
        "Store.dossierEntier().getDirectoryHandle('suivi').then(suivi => suivi.removeEntry('2026-10-06.json'))"
    )


async def fiche_en_cours_de_l_atelier(page):
    """La fiche en cours de l'Atelier n'est que dans ce navigateur : elle est trouvée, puis se vide sans revenir."""
    await page.evaluate("afficherVue('atelier')")
    await page.fill("#atelierNomFiche", "Les mots de Chloé")
    await page.press("#atelierNomFiche", "Tab")
    await jusqua(page, "DossierRetenu.get('atelier:brouillon').then(garde => garde?.doc.nom.includes('Chloé'))")
    attendre(await chercher(page, "Chloé"), "Atelier, fiche en cours (sur cet ordinateur)", "un autre navigateur")
    await page.click("[data-vider-la-fiche]")
    await confirmer(page)
    attendre(await fin_de_la_recherche(page), PHRASE, absentes=["fiche en cours (sur"])
    await page.wait_for_timeout(600)  # au-delà du délai d'écriture du brouillon
    garde = "DossierRetenu.get('atelier:brouillon').then(garde => JSON.stringify(garde ?? null))"
    verifier("Chloé" not in await page.evaluate(garde), "la fiche vidée n'est pas revenue")
    verifier("Chloé" not in await page.input_value("#atelierNomFiche"), "l'Atelier montre sa fiche de départ")


async def avec_un_dossier(navigateur):
    """Effacer sans la journée d'une autre Chloé, puis cette journée, puis les copies ; chercher sans accent."""
    fichiers = {
        "reglages/eleves.json": ELEVES,
        "suivi/2026-09-14.json": jour("2026-09-14", ["Chloé"]),
        "suivi/2026-10-05.json": jour("2026-10-05", ["Chloé"]),
        "cahier-journal/journees.json": {"bilans": {"2026-10-05": PHRASE}},
    }
    page = await nouvelle_page(navigateur, fichiers)
    await page.evaluate("Sauvegarde.faire()")
    await question_puis_panne(page)
    await page.evaluate("() => { Store.ecrire = ecrireVraiment; }")
    await page.click(f"{QUESTION} [data-ok]")
    texte_lu = await fin_de_la_recherche(page)
    attendre(texte_lu, "C'est fait", "1 journée d'avant son entrée porte encore", PHRASE, "partira vers le")
    verifier(
        await page.evaluate("Store.lire('suivi/2026-09-14.json').then(texte => texte.includes('Chloé'))"),
        "la journée d'avant son entrée est gardée",
    )
    await page.screenshot(path="chercher_un_prenom_efface.png")
    await page.click("[data-effacer-ces-donnees]")
    await page.wait_for_selector(QUESTION)
    attendre(await lire(page, QUESTION), "1 journée, le lundi 14 septembre 2026", absentes=["son prénom, ses dates"])
    await page.click(f"{QUESTION} [data-ok]")
    attendre(await fin_de_la_recherche(page), "C'est fait", PHRASE, absentes=["avant son entrée"])
    attendre(await chercher(page, "chloe"), PHRASE, "encore ses données")
    attendre(await effacer_les_copies(page), "Aucune sauvegarde ne contient")
    await page.fill("#chercherPrenomChamp", "adam")  # un élève de la classe, tapé sans majuscule
    await page.click("#chercherPrenomBouton")
    await page.wait_for_timeout(200)
    texte_lu = await fin_de_la_recherche(page)
    attendre(
        texte_lu, "« Adam » est dans la classe", "Les prochaines les prendront aussi", absentes=["partira vers le"]
    )
    await fiche_en_cours_de_l_atelier(page)
    await fichiers_non_lus(page)
    await page.evaluate("Remplacant.demarrer()")  # les fenêtres de l'enseignant sont restées ouvertes
    await page.wait_for_timeout(500)
    await page.evaluate("Crochets.annoncer('classe:ouvrir'), 0")
    await page.wait_for_selector(".fenetreDialogue .donneesFermees")
    verifier(
        not await page.query_selector("#panneau-classe, #panneau-chercherPrenom"),
        "un remplaçant ne voit ni la liste des élèves, ni la recherche d'un prénom",
    )
    await page.context.close()


async def ouvrir_des_ecrans_sur_chloe(page):
    """Ce qui montre Chloé : sa correction de l'appel avec une note en cours, une mesure de lecture, une feuille imprimée."""
    await page.evaluate("Appel.editer('2026-10-05', 'Chloé')")
    await page.fill("#appelEditionNote", "Rappeler sa famille lundi")
    await page.evaluate(
        """() => { Fluence.retablir({ eleve: 'Chloé', etat: 'res', debut: 0, fin: 0, ecoule: 60, erreurs: new Set() });
          document.body.insertAdjacentHTML('beforeend', '<iframe id="feuilleImpressionFiche"></iframe>'); }"""
    )


async def verifier_que_chloe_est_partie(page):
    """Plus rien ne la montre, et rien ne peut l'enregistrer de nouveau ; le texte en cours est rendu."""
    await page.wait_for_selector("#texteDialogueRendu")
    verifier(
        await page.input_value("#texteDialogueRendu") == "Rappeler sa famille lundi", "la note en cours est rendue"
    )
    await page.click(f"{QUESTION} [data-ok]")
    verifier(not await page.query_selector("#panneau-apEd"), "la correction de son appel est fermée")
    verifier(await page.evaluate("Fluence.eleve") == "", "la mesure de lecture n'a plus d'élève")
    verifier(not await page.query_selector("#feuilleImpressionFiche"), "la dernière feuille imprimée est retirée")
    messages = await page.evaluate(
        """async () => { const dits = []; Crochets.sur('message', texte => dits.push(String(texte)));
          await Appel.enregistrerLaCorrection('2026-10-05', 'Chloé', { matin: 'abs', apm: 'abs' }, { futur: false, motif: 'Motif donné', note: '' });
          Fluence.ajouterMesure({ eleve: 'Chloé', date: '2026-10-05', mclm: 30 });
          await Store.vider(); return dits; }"""
    )
    verifier(
        [message.split(":")[0].strip() for message in messages]
        == ["Correction non enregistrée", "Mesure non enregistrée"],
        f"ni correction ni mesure pour une élève effacée : {messages}",
    )
    restes = await page.evaluate(
        "Promise.all(['suivi/2026-10-05.json', 'suivi/fluence.json'].map(chemin => Store.lire(chemin).catch(() => '')))"
    )
    verifier("Chloé" not in "".join(texte or "" for texte in restes), f"son prénom n'est pas revenu : {restes}")


async def fenetres_ouvertes(navigateur):
    """Glacis ouvert deux fois sur cet ordinateur : il faut fermer l'autre fenêtre. Puis tout ce qui montre l'élève se ferme."""
    page = await nouvelle_page(
        navigateur, {"reglages/eleves.json": ELEVES, "suivi/2026-10-05.json": jour("2026-10-05", ["Chloé"])}
    )
    seconde = await page.context.new_page()
    await seconde.goto(f"{url()}?t=2026-11-10T10:20")
    await seconde.wait_for_function("navigator.locks.query().then(({held}) => held.length > 1)")
    await ouvrir_des_ecrans_sur_chloe(page)
    await page.evaluate("Crochets.annoncer('classe:ouvrir')")  # par-dessus, sans rien fermer
    await page.click(BOUTON)
    await page.wait_for_selector(f"{QUESTION} [data-ok]:enabled")
    attendre(await lire(page, QUESTION), "dans une autre fenêtre de cet ordinateur : fermez-la d'abord")
    await page.click(f"{QUESTION} [data-ok]")
    await jusqua(page, "document.querySelector('.fenetreDialogue [data-ok]')?.textContent === 'Recommencer'")
    attendre(await lire(page, "#effacementEtat"), "fermez-la d'abord", "Rien n'a été effacé.")
    verifier(await page.locator("#panneau-apEd").count() == 1, "rien ne s'est fermé non plus")
    await seconde.close()
    await page.click(f"{QUESTION} [data-ok]")
    await verifier_que_chloe_est_partie(page)
    attendre(await fin_de_la_recherche(page), "C'est fait")
    await page.context.close()


# les prénoms de la grille des résultats, de haut en bas
LIGNES = "[...document.querySelectorAll('[data-ligne-de-l-eleve]')].map(({ dataset }) => dataset.ligneDeLEleve).join()"


async def ecran_affiche_derriere(navigateur):
    """La grille des résultats, affichée derrière « Élèves de la classe » : elle suit le départ d'une élève, se redessine quand
    l'élève est effacée, et rien de ce qui part encore d'un écran ne la fait revenir."""
    lire = {"id": "lire", "disc": "francais", "lib": "Lire", "per": []}
    codes = {eleve: {"code": "A", "date": "2026-10-05"} for eleve in ("Adam", "Chloé")}
    fichiers = {
        "reglages/eleves.json": {**ELEVES, "liste": ["Adam", "Chloé", "Lina"], "anciens": []},
        "resultats/resultats.json": {"competences": [lire], "evals": {"lire": codes}, "appr": {}, "lsu": {}},
    }
    page = await nouvelle_page(navigateur, fichiers)
    await page.evaluate("Resultats.ouvrir()")
    verifier(await jusqua(page, f"{LIGNES} === 'Adam,Chloé,Lina'"), "la grille des résultats est affichée")
    await ouvrir_la_liste(page)
    await page.click('[data-del="1"]')
    await confirmer(page)
    verifier(await jusqua(page, f"{LIGNES} === 'Adam,Lina'"), "la ligne de l'élève part dès son retrait")
    await page.evaluate("document.querySelector('#resultatsZoneDeTravail').dataset.dessinDAvant = 'oui'")
    await page.click(BOUTON)
    await page.click(f"{QUESTION} [data-ok]")
    attendre(await fin_de_la_recherche(page), "C'est fait")
    verifier(not await page.query_selector("[data-dessin-d-avant]"), "l'écran affiché est redessiné")
    await page.evaluate(
        """() => { Resultats.poser('lire', 'Chloé', 'A'); Resultats.appr(1, 'Chloé', true).generale = 'Bien.'; Resultats.ecrire();
          basculerAbsent('Chloé'); Metiers.exclure('Chloé', true); Cantine.memoriser('mardi', ['Adam', 'Chloé']); }"""
    )
    await page.evaluate("Store.vider()")
    attendus = {"cantine", "eleves", "metiers", "resultats"}
    lus = await page.evaluate(LIRE)
    verifier(attendus <= {chemin.split("/")[-1][:-5] for chemin in lus}, f"les fichiers sont écrits : {sorted(lus)}")
    verifier([nom for nom, texte in lus.items() if "Chloé" in texte] == [], "son prénom n'est revenu dans aucun")
    await page.context.close()


async def sans_dossier(navigateur):
    """Les données ne sont que dans le navigateur : elles s'effacent et se cherchent aussi."""
    page = await nouvelle_page(navigateur)
    donnees = {"eleves": ELEVES, "jour:2026-10-05": jour("2026-10-05", ["Chloé"])}
    await page.evaluate(
        """([donnees, phrase]) => { for (const [cle, valeur] of Object.entries(donnees)) Store.set(cle, valeur);
          Store.set('cj', { ...Store.get('cj'), bilans: { '2026-10-05': phrase } }); }""",
        [donnees, PHRASE],
    )
    await ouvrir_la_liste(page)
    await page.click(BOUTON)
    await page.click(f"{QUESTION} [data-ok]")
    attendre(await fin_de_la_recherche(page), "C'est fait", PHRASE, "Sans dossier de la classe")
    reste = "JSON.stringify([Store.get('eleves'), Store.get('jour:2026-10-05')])"
    verifier("Chloé" not in await page.evaluate(reste), "effacée du navigateur")
    await page.context.close()


async def motifs_de_sante(navigateur):
    """Des absences « Maladie » : la fenêtre le dit une fois, avec le jour où une note est à relire."""
    fichiers = {
        "reglages/eleves.json": ELEVES,
        "suivi/2026-10-05.json": jour("2026-10-05", ["Adam"], "Maladie", "mot dans le cahier"),
    }
    page = await nouvelle_page(navigateur, fichiers)
    await jusqua(page, "Store.get('prefs').motifsSansSante && !!document.querySelector('.fenetreDialogue')")
    attendre(await lire(page, QUESTION), "Glacis ne garde plus de motif médical", "05/10/2026", absentes=["Adam"])
    await page.screenshot(path="chercher_un_prenom_motifs.png")
    await confirmer(page)
    await page.evaluate("Store.vider()")
    await page.evaluate("toutRafraichir()")
    verifier(not await page.query_selector(QUESTION), "une seule fois")
    ecrit = json.loads(await page.evaluate("Store.lire('suivi/2026-10-05.json')"))
    attendu = {"Adam": {"motif": "Motif donné", "note": "mot dans le cahier"}}
    verifier(ecrit["appel"]["motifs"] == attendu, f"le fichier est réécrit : {ecrit['appel']['motifs']}")
    await page.context.close()


async def main():
    """Un seul navigateur, une page par situation."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        situations = (avec_un_dossier, fenetres_ouvertes, ecran_affiche_derriere, sans_dossier, motifs_de_sante)
        await asyncio.gather(*(essai(navigateur) for essai in situations))
        await navigateur.close()
    print("erreurs: aucune")


if __name__ == "__main__":
    asyncio.run(main())
