"""Glacis se verrouille au milieu d'une suite de fenêtres, ou à côté d'un écran ouvert à tous. Un texte validé dans une première
fenêtre est rendu quand le code est donné, même si la seconde n'a pas eu de réponse ; un texte écrit ensuite dans un écran ouvert
à tous se rend sans code. Le verrou ne répond jamais « oui » à une question. Une fiche de résultats imprimée ne reste pas dans la
page, et un PDF commencé se finit. Les boutons Excel de Préparer demandent le code. Toutes les fenêtres de Glacis ouvertes sur
le poste se verrouillent ensemble, et apprennent ensemble qu'un code est choisi ou supprimé, même sur un autre ordinateur. Une sauvegarde
restaurée ne ramène pas un ancien code. Le lendemain, le verrou n'attend pas que le dossier de la classe réponde.

Classe fictive de tests/verrou_ferme_tout.py, code 1234."""

import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
from commun import jusqua, verifier
from verrou_ferme_tout import COMPETENCE, DIALOGUE, ECRANS, FERMER, MARDI, PAVE, TOUTE_LA_PAGE
from verrou_ferme_tout import executer, ouvrir_avec_le_code, ouvrir_glacis, taper_le_code
from verrou_gestes import RENDU

LISTE = ["Adam", "Bruno", "Lina", "Zébulon", "Chloé", "David"]


async def verrouiller(page):
    """Le verrou, sans les messages d'avant."""
    await page.evaluate("document.querySelectorAll('.toast').forEach(toast => toast.remove()); Code.verrouiller()")


async def rendu_apres_le_code(page, texte, quoi):
    """Glacis dit que le texte sera rendu, ne le montre pas, puis le rend une fois le code donné."""
    await page.locator(".toast", has_text="vous sera rendu quand vous donnerez le code").first.wait_for()
    await page.wait_for_timeout(1300)  # une seconde, le rythme auquel un texte à rendre se montre
    verifier(not await page.locator(DIALOGUE).count(), f"{quoi} : une fenêtre s'ouvre sans le code")
    verifier(texte not in await page.evaluate(TOUTE_LA_PAGE), f"{quoi} : encore dans la page")
    await ECRANS["Rapport du jour"].ouvrir(page)
    await taper_le_code(page)
    await page.locator(RENDU).wait_for()
    verifier(await page.input_value(RENDU) == texte, f"{quoi} : rendu : {await page.input_value(RENDU)}")
    await page.click(f"{DIALOGUE} [data-ok]")
    await page.wait_for_timeout(1300)
    verifier(not await page.locator(RENDU).count(), f"{quoi} : rendu une seule fois")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")


async def coller_une_liste(page, texte):
    """« Remplacer toute la liste (nouvelle année) », jusqu'à « Remplacer la liste »."""
    await ouvrir_avec_le_code(page, "Élèves de la classe", ECRANS["Élèves de la classe"])
    await page.click("#classeRemplacerListe")
    await page.locator("#champTexteDialogue").wait_for()
    await page.wait_for_timeout(100)  # le champ d'une petite fenêtre prend le curseur un instant après son ouverture
    await page.fill("#champTexteDialogue", texte)
    await page.click(f"{DIALOGUE} [data-ok]")


async def une_liste_collee(page):
    """« Remplacer toute la liste » est validé ; « Est-ce le même élève ? » attend encore sa réponse."""
    avant = await page.evaluate("JSON.stringify(Store.get('eleves'))")
    await coller_une_liste(page, "\n".join(LISTE))
    await page.locator(DIALOGUE, has_text="Est-ce le même élève ?").wait_for()
    await verrouiller(page)
    await rendu_apres_le_code(page, "\n".join(LISTE), "liste collée")
    verifier(await page.evaluate("JSON.stringify(Store.get('eleves'))") == avant, "la liste des élèves n'a pas changé")


async def une_liste_a_corriger(page):
    """Un prénom écrit deux fois : la fenêtre revient avec le texte déjà tapé, que rien n'a enregistré."""
    texte = "\n".join([*LISTE, "Chloé"])
    await coller_une_liste(page, texte)
    await page.locator(DIALOGUE, has_text="Écrit deux fois").wait_for()
    await verrouiller(page)
    await rendu_apres_le_code(page, texte, "liste à corriger")

    await coller_une_liste(page, texte)
    await page.locator(DIALOGUE, has_text="Écrit deux fois").wait_for()
    await page.wait_for_timeout(100)
    await page.fill("#champTexteDialogue", "\n".join(LISTE))
    await verrouiller(page)
    await rendu_apres_le_code(page, "\n".join(LISTE), "liste corrigée, pas encore validée")


async def un_nouvel_eleve(page):
    """« Ajouter » un prénom que Glacis connaît déjà pose une question."""
    await ouvrir_avec_le_code(page, "Élèves de la classe", ECRANS["Élèves de la classe"])
    await page.fill("#classeNouvelEleve", "Zebulon")
    await page.click("#classeAjouter")
    await page.locator(DIALOGUE, has_text="Est-ce le même élève ?").wait_for()
    await verrouiller(page)
    await rendu_apres_le_code(page, "Zebulon", "nouvel élève")


async def un_prenom_change(page):
    """« Lina » devient « Ysaline », un prénom déjà écrit dans les résultats : Glacis demande si c'est le même élève."""
    await page.evaluate("""() => { const resultats = structuredClone(Store.get('resultats'));
      resultats.evals.lire['Ysaline'] = {code: 'A', date: '2026-11-09'}; Store.set('resultats', resultats); }""")
    await ouvrir_avec_le_code(page, "Élèves de la classe", ECRANS["Élèves de la classe"])
    await jusqua(page, "document.querySelector('#panneau-classe').textContent.includes('Ysaline')")
    await page.locator("#panneau-classe [data-nom]").nth(2).fill("Ysaline")
    await page.keyboard.press("Tab")
    await page.locator(DIALOGUE, has_text="Est-ce le même élève que").wait_for()
    await verrouiller(page)
    await rendu_apres_le_code(page, "Ysaline", "prénom changé")
    verifier("Ysaline" not in await page.evaluate("Store.get('eleves').liste"), "aucun élève n'a changé de prénom")


async def un_libelle_de_competence(page):
    """Une compétence nouvelle, puis « Lier au programme » : elle n'est encore dans aucune liste."""
    await ouvrir_avec_le_code(page, "Résultats des élèves", ECRANS["Résultats des élèves"])
    await executer(page, "Resultats.nouvelleLibre()")
    await page.locator("#resultatsCompetenceLibelle").wait_for()
    await page.wait_for_timeout(100)
    await page.fill("#resultatsCompetenceLibelle", "Lire un texte de six lignes")
    await page.click("[data-action-competence=lier]")
    await page.locator("#resultatsBanqueListe").wait_for()
    await verrouiller(page)
    await rendu_apres_le_code(page, "Lire un texte de six lignes", "libellé")

    await ouvrir_avec_le_code(page, "Résultats des élèves", ECRANS["Résultats des élèves"])
    await executer(page, "Resultats.nouvelleLibre()")
    await page.locator("#resultatsCompetenceLibelle").wait_for()
    await page.wait_for_timeout(100)
    await page.fill("#resultatsCompetenceLibelle", "Lire un texte de dix lignes")
    await page.fill("#resultatsCompetenceDomaine", "Lecture longue")
    await page.click("[data-action-competence=lier]")
    await page.locator("#resultatsBanqueListe").wait_for()
    await page.click(f"{DIALOGUE} [data-annuler]")
    await page.locator("#resultatsCompetenceLibelle").wait_for()
    await verrouiller(page)
    await page.locator(".toast", has_text="vous sera rendu").first.wait_for()
    await ECRANS["Rapport du jour"].ouvrir(page)
    await taper_le_code(page)
    await page.locator(RENDU).wait_for()
    rendu = await page.input_value(RENDU)
    verifier(
        rendu.startswith("Nouvelle compétence : Libellé\nLire un texte de dix lignes") and "Lecture longue" in rendu,
        f"libellé et domaine, la fenêtre revenue : {rendu}",
    )
    await page.click(f"{DIALOGUE} [data-ok]")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")
    libelles = await page.evaluate("Store.get('resultats').competences.map(competence => competence.lib)")
    verifier(libelles == [COMPETENCE], f"aucune compétence ajoutée à moitié : {libelles}")


async def un_texte_ecrit_apres_le_verrou(page):
    """Préparer › Le jour s'ouvre sans code : ce qu'on y tape pour une activité qui n'existe plus est rendu tout de suite."""
    await page.evaluate("Code.ouvrir(); Code.verrouiller(false)")
    await executer(page, f"Preparer.ouvrir('jour', dateDuTexte('{MARDI}'))")
    await page.locator("#vuePreparer .journeeContenu").first.fill("Séance tapée sans le code")
    await page.evaluate("""() => { const emploiDuTemps = structuredClone(Store.get('edt'));
      window.semaineDAvant = structuredClone(emploiDuTemps);
      emploiDuTemps.jours.mardi = emploiDuTemps.jours.mardi.slice(1); Store.set('edt', emploiDuTemps);
      document.activeElement.blur(); }""")
    await page.locator(RENDU).wait_for()
    verifier(
        await page.input_value(RENDU) == "Séance tapée sans le code", "le texte écrit sans code est rendu sans code"
    )
    await page.click(f"{DIALOGUE} [data-ok]")
    await page.evaluate(f"() => {{ Store.set('edt', semaineDAvant); {FERMER}; }}")


async def un_avertissement_sans_reponse(page):
    """L'avertissement avant d'effacer d'anciennes informations du livret : le verrou le ferme, il n'y répond pas."""
    await page.evaluate("""() => { const resultats = structuredClone(Store.get('resultats'));
      resultats.lsu = {nombrePeriodes: 3, ecole: 'École fictive', eleves: {}};
      Store.set('resultats', resultats); Code.ouvrir(); toutRafraichir(); }""")
    await page.locator(DIALOGUE, has_text="J'ai compris").wait_for()
    await verrouiller(page)
    await page.evaluate("toutRafraichir()")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Store.get('resultats').lsu.ecole") == "École fictive", "rien n'est effacé sans réponse"
    )
    verifier(not await page.locator(DIALOGUE).count(), "il attend la prochaine ouverture de Glacis")


async def une_fiche_imprimee(page):
    """Le bilan d'un élève part à l'imprimante ; la page qui l'a préparé ne le garde pas après le verrou."""
    await page.evaluate("window.__sansImpression = true")
    await ouvrir_avec_le_code(page, "Résultats des élèves", ECRANS["Résultats des élèves"])
    await page.evaluate("Resultats.vue = 'bilan'; Resultats.rendre(); 0")
    await page.click("#resultatsImprimer")
    feuille = "document.querySelector('#feuilleImpressionFiche')?.contentDocument.body.textContent || ''"
    verifier(await jusqua(page, f"({feuille}).includes({COMPETENCE!r})"), "la fiche est prête à imprimer")
    await verrouiller(page)
    verifier(COMPETENCE not in await page.evaluate(TOUTE_LA_PAGE), "la fiche imprimée est encore dans la page")
    verifier(await page.evaluate("A4.dernier") is None, "ni gardée pour un PDF")
    await page.evaluate("Resultats.vue = 'saisie'")


async def un_pdf_commence(page):
    """La pochette du remplaçant s'enregistre en PDF quand Glacis se verrouille : le fichier est entier, la page oublie la suite."""
    await page.evaluate("window.showSaveFilePicker = undefined")
    await ouvrir_avec_le_code(page, "Réglages", ECRANS["Réglages"])
    await page.evaluate("document.querySelector('#reglagesPochette').click()")
    async with page.expect_download() as attendu:
        await page.click(f"{DIALOGUE} [data-pdf]")
        await jusqua(page, "!!document.querySelector('#feuilleImpressionFiche')")
        await page.evaluate("Code.verrouiller(false)")
    fichier = await attendu.value
    verifier(Path(await fichier.path()).read_bytes().startswith(b"%PDF"), "le PDF commencé se finit")
    verifier(await jusqua(page, "!document.querySelector('#feuilleImpressionFiche')"), "puis la page oublie la feuille")


async def le_code_change_ailleurs(page, autre):
    """Deux fenêtres de Glacis : le code supprimé, puis choisi, dans l'une vaut tout de suite dans l'autre, qui se ferme."""
    await page.evaluate("Code.supprimer()")
    verifier(await jusqua(autre, "!Code.defini()"), "le code supprimé l'est dans l'autre fenêtre aussi")
    await executer(autre, "Resultats.ouvrir()")
    verifier(await jusqua(autre, f"({TOUTE_LA_PAGE})().includes({COMPETENCE!r})"), "sans code, les résultats s'ouvrent")
    await page.bring_to_front()  # une fenêtre cachée répond aux clics avec lenteur
    await executer(page, "Code.definir()")
    for titre in ("Nouveau code", "Confirmez le code"):
        await page.locator(DIALOGUE, has_text=titre).wait_for()
        for chiffre in "1234":
            await page.click(f'{PAVE} [data-touche="{chiffre}"]')
    verifier(await jusqua(autre, "Code.defini() && !Code.permet()"), "le code choisi est demandé dans l'autre fenêtre")
    verifier(COMPETENCE not in await autre.evaluate(TOUTE_LA_PAGE), "l'autre fenêtre ne montre plus rien")
    reste = await page.evaluate("Object.keys(localStorage).filter(cle => /verrou|nouveau-code/.test(cle))")
    verifier(reste == [], f"aucun message ne reste dans le navigateur : {reste}")


async def le_code_vient_d_un_autre_ordinateur(page):
    """Un code choisi sur un autre ordinateur arrive par le dossier : ce qui s'était ouvert sans code se ferme ; le même code
    supprimé là-bas pendant qu'il est demandé ici ne se redemande pas."""
    await page.evaluate("Code.supprimer()")
    await executer(page, "Resultats.ouvrir()")
    verifier(await jusqua(page, f"({TOUTE_LA_PAGE})().includes({COMPETENCE!r})"), "sans code, les résultats s'ouvrent")
    changer = """async codeHash => { await Store.vider();
      const chemin = 'reglages/preferences.json', prefs = JSON.parse(await Store.lireFichier(chemin, true));
      await Store.ecrireFichier(chemin, JSON.stringify({...prefs, codeHash}, null, 2)); await Store.relireModifiees(); }"""
    empreinte = await page.evaluate("Code.empreinte('1234')")
    await page.evaluate(changer, empreinte)
    verifier(await page.evaluate("Code.defini() && !Code.permet()"), "le code venu du dossier est demandé")
    verifier(COMPETENCE not in await page.evaluate(TOUTE_LA_PAGE), "ce qui s'était ouvert sans code est fermé")
    await page.locator(".toast", has_text="Cette classe est protégée par un code").first.wait_for()
    await executer(page, "Resultats.ouvrir()")
    await page.locator(PAVE).wait_for()
    await page.evaluate(changer, "")
    await taper_le_code(page)
    verifier(await jusqua(page, f"({TOUTE_LA_PAGE})().includes({COMPETENCE!r})"), "un code supprimé ne ferme plus rien")
    await page.evaluate(changer, empreinte)
    await page.evaluate(f"() => {{ {FERMER}; }}")


async def une_sauvegarde_d_avant_ce_code(page):
    """Restaurer une sauvegarde faite sous un ancien code : celui d'aujourd'hui, qui vient d'être donné, reste."""
    changer = """async code => { Store.set('prefs', {...Store.get('prefs'), codeHash: await Code.empreinte(code)});
      Code.ouvrir(); await Store.vider(); }"""
    await page.evaluate(changer, "1234")
    await page.evaluate("Sauvegarde.faire('essai')")
    await page.evaluate(changer, "5678")
    await executer(page, "ouvrirReglages()")
    await page.evaluate("""() => { Sauvegarde.liste().then(noms =>
      Sauvegarde.restaurer(noms.find(nom => nom.includes('essai')))).then(fait => { window.restauree = fait; }); }""")
    await page.click(f"{DIALOGUE} [data-ok]")
    verifier(await jusqua(page, "window.restauree"), "la sauvegarde est restaurée")
    garde = """async () => { await Store.vider(); const fichier = await Store.lireFichier('reglages/preferences.json', true),
      empreinte = await Code.empreinte('5678');
      return [Code.permet(), Store.get('prefs').codeHash === empreinte, JSON.parse(fichier).codeHash === empreinte]; }"""
    verifier(await page.evaluate(garde) == [True, True, True], f"le code d'aujourd'hui : {await page.evaluate(garde)}")
    verifier(await page.locator("#panneau-reglages").count() == 1, "les Réglages sont restés ouverts")
    await page.evaluate(changer, "1234")
    await page.evaluate(f"() => {{ {FERMER}; Code.verrouiller(false); }}")


async def une_fenetre_deja_verrouillee(page, autre):
    """Un texte écrit sans le code reste à l'écran dans l'autre fenêtre quand celle-ci se verrouille, ou rend la classe."""
    await autre.evaluate("Code.verrouiller(false)")
    await autre.evaluate("Dialogue.saisir({titre: 'Ouvert à tous', valeur: ''}), 0")
    await autre.locator("#champTexteDialogue").wait_for()
    await autre.wait_for_timeout(100)
    await autre.fill("#champTexteDialogue", "Écrit sans le code")
    await page.evaluate("Code.ouvrir(); Code.verrouillerPartout(); Code.ouvrir(); Remplacant.demarrer(), 0")
    verifier(await jusqua(page, "ModeRemplacant.actif()"), "la classe est confiée à un remplaçant")
    await page.evaluate("Remplacant.rendreLaClasse()")
    await autre.wait_for_timeout(500)
    verifier(await autre.input_value("#champTexteDialogue") == "Écrit sans le code", "le texte est toujours à l'écran")
    await autre.keyboard.press("Escape")


async def une_autre_fenetre(page):
    """Deux fenêtres de Glacis sur le même poste : « Verrouiller » dans l'une ferme aussi l'autre ; un remplaçant aussi."""
    autre = await page.context.new_page()
    autre.set_default_timeout(8000)
    await autre.goto(page.url)
    await autre.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    await autre.click("#btnStart")
    await taper_le_code(autre)
    for geste in ("document.querySelector('#chipVerrou').click()", "Remplacant.demarrer()"):
        await executer(autre, "Resultats.ouvrir()")
        if not await autre.evaluate("Code.ouvert"):
            await taper_le_code(autre)
        await jusqua(autre, f"({TOUTE_LA_PAGE})().includes({COMPETENCE!r})")
        await page.evaluate(f"() => {{ Code.ouvrir(); {geste}; }}")
        verifier(await jusqua(autre, "!Code.ouvert"), f"l'autre fenêtre se verrouille : {geste}")
        verifier(
            COMPETENCE not in await autre.evaluate(TOUTE_LA_PAGE), f"l'autre fenêtre ne montre plus rien : {geste}"
        )
    await page.evaluate("Remplacant.rendreLaClasse()")
    await une_fenetre_deja_verrouillee(page, autre)
    await le_code_change_ailleurs(page, autre)
    await autre.close()
    await page.evaluate("Code.verrouiller(false)")


async def les_boutons_excel_de_preparer(page):
    """Préparer › Emploi du temps s'ouvre sans code ; importer et exporter le demandent, et n'écrivent rien avant."""
    await executer(page, "Preparer.ouvrir('type')")
    for bouton in ("[data-edt-imp]", "[data-edt-exp]"):
        await page.locator(bouton).first.click()
        await page.locator(PAVE).wait_for()
        await page.keyboard.press("Escape")
        await page.locator(PAVE).wait_for(state="detached")
    await page.wait_for_timeout(300)
    verifier(not await page.locator(DIALOGUE).count(), "le code refusé, rien ne s'ouvre")
    verifier(await page.evaluate("EdtXlsx.handle().then(fichier => !fichier, () => true)"), "aucun classeur écrit")


async def le_lendemain_matin(page):
    """Le rapport du jour est resté ouvert ; au réveil le jour a changé, et le dossier de la classe ne répond pas."""
    await ouvrir_avec_le_code(page, "Rapport du jour", ECRANS["Rapport du jour"])
    await page.evaluate("""() => { Store.lireCle = () => new Promise(() => {});
      const Avant = Date, nuit = 22 * 3600 * 1000;
      globalThis.Date = class extends Avant {
        constructor(...morceaux) { super(...(morceaux.length ? morceaux : [Avant.now() + nuit])); }
        static now() { return Avant.now() + nuit; } }; }""")
    verifier(await jusqua(page, "Cadence.attendLePrealable"), "le nouveau jour est en lecture")
    etat = await page.evaluate("[Code.ouvert, !!document.querySelector('#panneau-rapportjour')]")
    verifier(etat == [False, False], f"le lendemain (code donné, rapport ouvert) : {etat}")


async def main():
    """Une classe, toutes les suites l'une après l'autre ; le lendemain à la fin : la page change de date."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur, page = await ouvrir_glacis(playwright, erreurs)
        await les_boutons_excel_de_preparer(page)
        await une_liste_collee(page)
        await une_liste_a_corriger(page)
        await un_nouvel_eleve(page)
        await un_prenom_change(page)
        await un_libelle_de_competence(page)
        print("textes validés avant une question : rendus après le code", flush=True)
        await un_texte_ecrit_apres_le_verrou(page)
        await un_avertissement_sans_reponse(page)
        await une_fiche_imprimee(page)
        await un_pdf_commence(page)
        await une_autre_fenetre(page)
        await le_code_vient_d_un_autre_ordinateur(page)
        await une_sauvegarde_d_avant_ce_code(page)
        verifier(await page.evaluate("JournalErreurs.liste()") == [], "journal des erreurs vide")
        await le_lendemain_matin(page)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


if __name__ == "__main__":
    asyncio.run(main())
