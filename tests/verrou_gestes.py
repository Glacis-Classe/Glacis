"""Ce que deviennent les gestes en cours quand Glacis se verrouille. L'ordinateur sort de veille : le premier clic verrouille,
il ne compte pas comme une activité et n'a pas d'autre effet. Un texte pas encore enregistré n'est ni perdu ni montré : il
est rendu quand le code est donné. Un fichier choisi trop tard, une lecture finie trop tard n'ouvrent rien. Les notes du bilan
reviennent sans les redemander une à une quand le code est donné ailleurs.

Classe fictive de tests/verrou_ferme_tout.py, code 1234."""

import asyncio
from playwright.async_api import async_playwright
from commun import jusqua, verifier
from verrou_ferme_tout import BILAN_DE_FICHE, DIALOGUE, ECRANS, FERMER, MARDI, NOTE, PAVE, TOUTE_LA_PAGE
from verrou_ferme_tout import executer, ouvrir_avec_le_code, ouvrir_glacis, preparer_la_classe, taper_le_code

DEUX_MINUTES_DE_TROP = "Code.derniere = Date.now() - 32 * 60000"
RENDU = "#texteDialogueRendu"


async def le_premier_clic_apres_la_veille(page):
    """« Élèves de la classe » est resté ouvert : le clic sur « Remplacer toute la liste » ne fait que verrouiller."""
    await ouvrir_avec_le_code(page, "Élèves de la classe", ECRANS["Élèves de la classe"])
    await page.evaluate(f"document.querySelector('#classeTrierAlphabetique').scrollIntoView(); {DEUX_MINUTES_DE_TROP}")
    boite = await page.locator("#classeRemplacerListe").bounding_box()
    await page.evaluate("""() => { window.clicsDessous = 0;
      addEventListener('click', () => window.clicsDessous++); }""")
    await page.mouse.click(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await page.wait_for_timeout(300)
    etat = "[Code.ouvert, !!document.querySelector('#panneau-classe'), !!document.querySelector('.fondDeDialogue'), clicsDessous]"
    verifier(await page.evaluate(etat) == [False, False, False, 0], f"réveil : {await page.evaluate(etat)}")
    await page.mouse.click(700, 5)
    verifier(await page.evaluate("clicsDessous") == 1, "le clic suivant est un clic ordinaire")

    await taper_dans_un_ecran_du_reveil(page)


async def taper_dans_un_ecran_du_reveil(page):
    """Une touche, elle aussi, verrouille au lieu d'écrire dans le champ protégé où était resté le curseur."""
    await ouvrir_avec_le_code(page, "Rapport de la semaine", ECRANS["Rapport de la semaine"])
    await page.focus("#rapportBilan")
    await page.evaluate(DEUX_MINUTES_DE_TROP)
    await page.keyboard.press("x")
    verifier(not await page.locator("#panneau-rapport").count(), "réveil au clavier : le rapport se ferme")
    bilans = await page.evaluate("JSON.stringify(Store.get('cj').bilans)")
    verifier("familles.x" not in bilans and "Adam.x" not in bilans, f"réveil au clavier : rien d'écrit : {bilans}")


async def le_premier_clic_sur_un_bouton_de_la_classe(page):
    """Le même réveil, mais le clic vise un bouton ouvert à tous : il agit tout de suite, et rien ne revient plus tard."""
    await ouvrir_avec_le_code(page, "Rapport du jour", ECRANS["Rapport du jour"])
    await executer(page, f"{FERMER}; Cantine.ouvrir()")
    await page.locator("#cantineValider").wait_for()
    await page.evaluate(DEUX_MINUTES_DE_TROP)
    await page.click("#cantineValider")
    question = page.locator(DIALOGUE, has_text="sans aucun repas")
    await question.wait_for()
    verifier(await page.evaluate("Code.ouvert") is False, "réveil : Glacis est verrouillé")
    await question.locator("[data-annuler]").click()
    await page.evaluate("Panneaux.fermer('cantine')")
    await ouvrir_avec_le_code(page, "Rapport du jour", ECRANS["Rapport du jour"])
    await page.wait_for_timeout(300)
    verifier(not await page.locator(DIALOGUE).count(), "le code donné, aucune ancienne question ne revient")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")


async def au_doigt(navigateur):
    """Sur un tableau tactile, le doigt qui se lève presse ce qui était sous l'écran que le verrou vient de fermer."""
    contexte = await navigateur.new_context(viewport={"width": 1500, "height": 950}, has_touch=True)
    tactile = await contexte.new_page()
    await preparer_la_classe(tactile)
    await ouvrir_avec_le_code(tactile, "Élèves de la classe", ECRANS["Élèves de la classe"])
    await tactile.evaluate(
        f"document.querySelector('#classeTrierAlphabetique').scrollIntoView(); {DEUX_MINUTES_DE_TROP}"
    )
    boite = await tactile.locator("#classeRemplacerListe").bounding_box()
    await tactile.evaluate("window.clicsDessous = 0; addEventListener('click', () => window.clicsDessous++)")
    await tactile.touchscreen.tap(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await tactile.wait_for_timeout(400)
    etat = await tactile.evaluate("[Code.ouvert, !!document.querySelector('#panneau-classe'), clicsDessous]")
    verifier(etat == [False, False, 0], f"réveil au doigt : {etat}")
    await contexte.close()


async def un_texte_pas_encore_enregistre(page, nom, champ, texte):
    """Le texte tapé n'est plus dans la page après le verrou, n'est pas enregistré, et revient après le code."""
    await ouvrir_avec_le_code(page, nom, ECRANS[nom])
    await page.wait_for_timeout(100)  # le champ d'une petite fenêtre prend le curseur un instant après son ouverture
    await page.fill(champ, texte)
    await page.evaluate("Code.verrouiller()")
    verifier(texte not in await page.evaluate(TOUTE_LA_PAGE), f"{nom} : le texte tapé est encore dans la page")
    message = " | ".join(await page.locator(".toast").all_inner_texts())
    verifier(
        "vous sera rendu quand vous donnerez le code" in message, f"{nom} : ce que devient le texte est dit : {message}"
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(toast => toast.remove()); Store.vider()")
    verifier(texte not in await page.evaluate("JSON.stringify(Store.memoire)"), f"{nom} : rien n'est enregistré")
    await page.wait_for_timeout(1300)  # une seconde, le rythme auquel un texte à rendre se montre
    verifier(not await page.locator(RENDU).count(), f"{nom} : rendu sans le code")
    await ECRANS["Rapport du jour"].ouvrir(page)
    await taper_le_code(page)
    await page.locator(RENDU).wait_for()
    rendu = await page.input_value(RENDU)
    verifier(texte in rendu, f"{nom} : rendu après le code : {rendu}")
    await page.click(f"{DIALOGUE} [data-ok]")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")


async def un_champ_qui_s_enregistre_seul(page):
    """Le bilan de la semaine s'enregistre quand on quitte son champ : le verrou l'enregistre, il n'est pas à rendre."""
    await ouvrir_avec_le_code(page, "Rapport de la semaine", ECRANS["Rapport de la semaine"])
    await page.fill("#rapportBilan", "Bilan fini de justesse.")
    await page.evaluate("Code.verrouiller(false)")
    bilans = await page.evaluate("JSON.stringify(Store.get('cj').bilans)")
    verifier("fini de justesse" in bilans, f"le bilan écrit est enregistré : {bilans}")
    verifier("fini de justesse" not in await page.evaluate(TOUTE_LA_PAGE), "et n'est plus dans la page")


async def un_fichier_choisi_trop_tard(page):
    """La fenêtre où l'on choisit un fichier est au système : le verrou ne la ferme pas, mais le fichier n'est pas pris."""
    await ouvrir_avec_le_code(page, "Réglages", ECRANS["Réglages"])
    await page.evaluate("""() => { window.champDeFichier = document.querySelector('#panneau-reglages input[type=file]');
      window.fichiersPris = 0; champDeFichier.addEventListener('change', () => window.fichiersPris++); }""")
    await page.evaluate(
        "Code.verrouiller(false); champDeFichier.dispatchEvent(new Event('change', {bubbles: true})); 0"
    )
    verifier(await page.evaluate("window.fichiersPris") == 0, "un fichier choisi après le verrou n'est pas lu")


async def une_question_demandee_trop_tard(page):
    """« Effacer » cherche où l'élève est écrit ; Glacis se verrouille et un élève touche l'écran : la question ne s'ouvre pas."""
    await ouvrir_avec_le_code(page, "Élèves de la classe", ECRANS["Élèves de la classe"])
    await page.evaluate("""() => { const lister = Store.clesDesJours.bind(Store);
      Store.clesDesJours = async () => { await new Promise(resoudre => (window.finirLaListe = resoudre));
        Store.clesDesJours = lister; return lister(); }; }""")
    await page.click("[data-oub]")
    await jusqua(page, "!!window.finirLaListe")
    await page.evaluate("document.querySelectorAll('.toast').forEach(toast => toast.remove()); Code.verrouiller(false)")
    await page.mouse.click(700, 5)
    await page.evaluate("finirLaListe(); 0")
    await page.locator(".toast", has_text="Glacis s'est verrouillé avant la fin").wait_for()
    verifier(not await page.locator(DIALOGUE).count(), "la question d'un écran protégé s'ouvre sans le code")


async def un_effacement_en_cours(page):
    """L'effacement confirmé va jusqu'au bout ; ce qui le suit demande le code, et Glacis le dit sans nommer l'élève."""
    await ouvrir_avec_le_code(page, "Élèves de la classe", ECRANS["Élèves de la classe"])
    prenom = await page.get_attribute("[data-oub]", "data-oub")
    await page.click("[data-oub]")
    await page.locator(f"{DIALOGUE} [data-ok]:not([disabled])").click()
    await page.evaluate("Code.verrouiller(false)")
    message = page.locator(".toast", has_text="L'élève est effacé. Donnez le code")
    await message.wait_for()
    verifier(prenom not in await message.inner_text(), "le message nomme l'élève effacé")
    verifier(prenom not in await page.evaluate("JSON.stringify(Store.get('eleves'))"), "l'élève est effacé")
    verifier(not await page.locator("#panneau-chercherPrenom").count(), "la recherche d'un prénom attend le code")


async def une_touche_a_changer(page):
    """Une touche de raccourci attendait sa lettre : après le verrou, la frappe d'un élève ne la change pas."""
    await ouvrir_avec_le_code(page, "Réglages", ECRANS["Réglages"])
    await page.evaluate("document.querySelector('[data-rac=minuteur]').click(); Code.verrouiller(false)")
    await page.keyboard.press("w")
    verifier(
        not await page.evaluate("Store.get('prefs').raccourcis?.minuteur"), "un raccourci se change après le verrou"
    )


async def une_lecture_finie_trop_tard(page):
    """Le code donné, le jour à corriger se lit ; Glacis se verrouille avant la fin de la lecture : la fenêtre ne s'ouvre pas."""
    await page.evaluate("""() => { const lire = Store.lireCle.bind(Store);
      Store.lireCle = async cle => { await new Promise(resoudre => (window.finirLaLecture = resoudre)); return lire(cle); }; }""")
    await ECRANS["Corriger l'historique de l'appel"].ouvrir(page)
    await taper_le_code(page)
    await jusqua(page, "!!window.finirLaLecture")
    await page.evaluate("Code.verrouiller(false); finirLaLecture(); 0")
    await page.wait_for_timeout(300)
    verifier(not await page.locator("#panneau-apEd").count(), "une lecture finie après le verrou n'ouvre rien")


async def les_notes_du_bilan(page):
    """Le code donné ailleurs rend les notes du bilan déjà à l'écran, et les suivantes s'écrivent sans le redonner."""
    await page.evaluate("Code.verrouiller(false)")
    await executer(page, f"Preparer.ouvrir('jour', dateDuTexte('{MARDI}'))")
    notes = page.locator("#apresClasseBilan .journeeNote")
    if not await notes.first.is_visible():
        await page.click("#preparerBilanBascule")
    verifier(
        await notes.first.input_value() == "" and await notes.first.get_attribute("readonly") is not None, "fermée"
    )
    await ouvrir_avec_le_code(page, "Rapport du jour", ECRANS["Rapport du jour"])
    await page.evaluate("Panneaux.fermer('rapportjour')")
    await jusqua(page, "!document.querySelector('#apresClasseBilan .journeeNote').readOnly")
    verifier(await notes.first.input_value() == NOTE, f"la note revient : {await notes.first.input_value()}")
    ecrite = "jour().deroule.journal.some(entree => entree.note === '%s')"
    await notes.nth(1).fill("Page 12 à finir.")
    await page.keyboard.press("Tab")
    verifier(not await page.locator(PAVE).count(), "le code n'est pas redemandé pour chaque note")
    verifier(await jusqua(page, ecrite % "Page 12 à finir."), "la note s'enregistre")
    await notes.nth(1).fill("Page 13 finalement.")
    await page.evaluate("Code.verrouiller(false)")
    verifier(await jusqua(page, ecrite % "Page 13 finalement."), "la note en cours s'enregistre au verrou")
    verifier(not await page.locator(PAVE).count(), "verrouiller ne demande pas le code")
    verifier("Page 13" not in await page.evaluate(TOUTE_LA_PAGE), "la note enregistrée n'est plus dans la page")
    verifier(await jusqua(page, ecrite % NOTE), "les autres notes sont intactes")


async def le_bilan_d_une_fiche(page):
    """Fermé, le bilan d'une fiche ne se lit ni à l'écran ni sur la feuille, et changer un autre champ le garde. Ouvert, il se
    complète ; ce qu'on y tapait quand Glacis se verrouille est enregistré, puis se remontre."""
    champ, objectif = page.locator('[data-champ-fiche="bilan"]'), page.locator('[data-champ-fiche="objectif"]')
    bilan = "FichesPrep.trouver('fiche-essai').bilan"
    feuille = "FichesPrep.pages(FichesPrep.trouver('fiche-essai')).join('')"

    async def changer_l_objectif(texte):
        await objectif.fill(texte)
        await objectif.blur()
        verifier(await page.evaluate("FichesPrep.trouver('fiche-essai').objectif") == texte, "objectif enregistré")

    await page.evaluate("Code.verrouiller(false); FichesPrep.editer('fiche-essai')")
    await changer_l_objectif("Lire [ou]")
    verifier(await page.evaluate(bilan) == BILAN_DE_FICHE, "bilan fermé : gardé quand un autre champ change")
    await champ.click()
    await taper_le_code(page)
    await jusqua(page, "document.activeElement?.dataset.champFiche === 'bilan'")
    verifier(await champ.input_value() == BILAN_DE_FICHE, "le code donné, le bilan est dans son champ")
    verifier(BILAN_DE_FICHE in await page.evaluate(feuille), "et sur la feuille")
    await champ.press("Control+End")
    await page.keyboard.type(" Et Adam.")
    await page.evaluate("Code.verrouiller(false)")
    await page.wait_for_timeout(400)  # l'aperçu suit la frappe un quart de seconde plus tard
    verifier(await page.evaluate(bilan) == BILAN_DE_FICHE + " Et Adam.", "la frappe en cours est enregistrée")
    verifier("Bruno à revoir" not in await page.evaluate(TOUTE_LA_PAGE), "verrouillé : plus de bilan dans la page")
    imprimee = await page.evaluate(feuille)
    verifier("Bruno" not in imprimee and "Bilan écrit" in imprimee, "ni sur la feuille")
    await changer_l_objectif("Écrire [ou]")
    await champ.click()
    await taper_le_code(page)
    await jusqua(page, "document.querySelector('[data-champ-fiche=bilan]').value.endsWith(' Et Adam.')")
    await page.keyboard.press("Tab")
    verifier(await page.evaluate(bilan) == BILAN_DE_FICHE + " Et Adam.", "rouvert, puis quitté : le même bilan")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")


async def trois_fiches_de_plus(page):
    """À côté de « fiche-essai », liée à une activité du jour : une fiche sans bilan, deux autres avec."""
    await page.evaluate("""async () => {
      Code.verrouiller(false);
      const bilans = { 'fiche-sans-bilan': '', 'fiche-liste': 'Bruno à revoir', 'fiche-ouverte': 'Bruno à revoir' };
      for (const [id, bilan] of Object.entries(bilans)) FichesPrep.enregistrer(FichesPrep.nouvelle({ id, titre: id, bilan }));
      const activite = planComplet(maintenant()).find(une => une.type !== 'pause');
      const usage = { quoi: 'jour', date: texteDeLaDate(maintenant()), activite };
      await FichesPrep.lier(FichesPrep.trouver('fiche-essai'), usage);
      FichesPrep.editer('fiche-essai');
    }""")


async def cliquer_sur_supprimer(page, bouton):
    """Le bouton « Supprimer » d'une fiche, puis « Supprimer » dans la question."""
    await page.click(bouton)
    await page.locator(DIALOGUE, has_text="Supprimer la fiche").locator("[data-ok]").click()


async def supprimer_une_fiche(page):
    """Une fiche dont le bilan est écrit se supprime avec le code, depuis l'éditeur comme depuis la liste ; code refusé, elle
    reste entière, ses liens aussi. Sans bilan, ou le code déjà donné, la question suffit."""
    carte = '[data-identifiant-fiche="{}"] [data-sup]'
    fiche_et_liens = "[!!FichesPrep.trouver('fiche-essai')?.bilan, FichesPrep.usages('fiche-essai').length]"
    await trois_fiches_de_plus(page)

    # dans l'éditeur, le code refusé
    await cliquer_sur_supprimer(page, "#ficheSupprimer")
    await page.locator(PAVE).wait_for()
    await page.locator(DIALOGUE).locator("[data-annuler]").click()
    verifier(await page.evaluate(fiche_et_liens) == [True, 1], "sans le code : la fiche reste, liée à son activité")

    # dans la liste : sans bilan, avec le code, puis le code déjà donné
    await page.click("#ficheRetourListe")
    await cliquer_sur_supprimer(page, carte.format("fiche-sans-bilan"))
    await jusqua(page, "!FichesPrep.trouver('fiche-sans-bilan')")
    verifier(not await page.locator(PAVE).count(), "sans bilan : pas de code")
    await cliquer_sur_supprimer(page, carte.format("fiche-liste"))
    await taper_le_code(page)
    await jusqua(page, "!FichesPrep.trouver('fiche-liste')")
    await cliquer_sur_supprimer(page, carte.format("fiche-ouverte"))
    await jusqua(page, "!FichesPrep.trouver('fiche-ouverte')")

    # dans l'éditeur, le code donné : la fiche part, ses liens aussi
    await page.evaluate("Code.verrouiller(false); FichesPrep.editer('fiche-essai')")
    await cliquer_sur_supprimer(page, "#ficheSupprimer")
    await taper_le_code(page)
    await jusqua(page, "!FichesPrep.trouver('fiche-essai')")
    verifier(await page.evaluate(fiche_et_liens) == [False, 0], "avec le code : supprimée, liens retirés")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")


async def main():
    """Une classe, tous les gestes l'un après l'autre."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur, page = await ouvrir_glacis(playwright, erreurs)
        await le_premier_clic_apres_la_veille(page)
        await le_premier_clic_sur_un_bouton_de_la_classe(page)
        await au_doigt(navigateur)
        print("réveil : le premier geste verrouille", flush=True)
        for nom, champ in (
            ("Notes de l'enseignant", "#champTexteDialogue"),
            ("Corriger l'historique de l'appel", "#appelEditionNote"),
            ("Élèves de la classe", "#classeNouvelEleve"),
            ("Modifier le calendrier", "#editionJourTexte"),
        ):
            await un_texte_pas_encore_enregistre(page, nom, champ, "Texte tapé juste avant")
        await un_champ_qui_s_enregistre_seul(page)
        print("textes en cours : enregistrés ou rendus", flush=True)
        await un_fichier_choisi_trop_tard(page)
        await une_touche_a_changer(page)
        await une_question_demandee_trop_tard(page)
        await un_effacement_en_cours(page)
        print("travaux en cours : ni question, ni effacement, ni touche sans le code", flush=True)
        await les_notes_du_bilan(page)
        await le_bilan_d_une_fiche(page)
        await supprimer_une_fiche(page)
        await une_lecture_finie_trop_tard(page)
        verifier(await page.evaluate("JournalErreurs.liste()") == [], "journal des erreurs vide")
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


if __name__ == "__main__":
    asyncio.run(main())
