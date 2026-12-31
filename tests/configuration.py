"""Configuration de la classe (Réglages) : un niveau, cours double, cours triple ; réglages proposés ; fichier Excel de l'emploi du temps adapté. Appel dans sa propre fenêtre. Contenus de départ neutres (aucun site d'office)."""

import asyncio, os
from playwright.async_api import async_playwright
from commun import JOURNEE_DEBOUT, url, lancer, verifier

LIRE = """(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('reglages'), f = await (await r.getFileHandle('emploi-du-temps.xlsx')).getFile();
  const F = await lireXlsx(await f.arrayBuffer()), S = F['Semaine type'], V = F['Variantes'], L = F['Listes'], g = L[0].findIndex(x => /^avec$/i.test(String(x).trim()));
  return {s:S[0].filter(Boolean), v:V[0].filter(Boolean), avec:L.slice(1, 7).map(l => l?.[g] ?? '').filter(x => x !== '')}; })()"""


def le_fichier_dit(condition):
    """Question à poser jusqu'à « oui » : le fichier Excel remplit-il cette condition ? Lu pendant que Glacis l'écrit, il est
    introuvable ou illisible un instant : c'est « pas encore », pas une panne."""
    return (
        f"{LIRE}.then(contenu => {condition}, "
        "erreur => { if (['NotFoundError', 'NotReadableError'].includes(erreur.name)) return false; throw erreur; })"
    )


async def verifier_les_contenus_de_depart(page):
    """Vérifie les contenus de départ neutres : aucun site ajouté d'office."""
    # contenus de départ neutres (audit avant publication, 18 novembre 2026) : aucun site d'office, aucune méthode du commerce
    verifier(await page.evaluate("(Store.get('prefs').liens || []).length") == 0, "aucun site ajouté d'office")
    verifier(
        not await page.evaluate("/Piano|Maths en CP/.test(JSON.stringify(EDT_DEFAUT))"),
        "emploi du temps de départ sans méthode du commerce",
    )
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']})"
    )
    verifier(
        await page.evaluate("(Store.get('prefs').liens || []).length") == 0,
        "dossier relié : toujours aucun site ajouté d'office",
    )
    # l'ancien site imposé est retiré une fois des réglages existants ; les autres sites restent ; un site réenregistré ensuite reste
    resultat = await page.evaluate(
        """(() => { const S = {nom:'ENT', url:'https://solaire.eduplateforme.com/front/stable/authent/#/authent/login', barre:true}, A = {nom:'Mon site', url:'https://exemple.invalid/', barre:true};
      Store.set('prefs', {...Store.get('prefs'), liens:[S, A], liensV:1}); nettoyerLiens(); const apres = Store.get('prefs').liens.map(l => l.nom);
      Store.set('prefs', {...Store.get('prefs'), liens:[S, A]}); toutRafraichir(); const ensuite = Store.get('prefs').liens.map(l => l.nom);
      Store.set('prefs', {...Store.get('prefs'), liens:[]}); rendreLiensBarre(); return [apres, ensuite, Store.get('prefs').liensV]; })()"""
    )
    verifier(
        resultat == [["Mon site"], ["ENT", "Mon site"], 2], f"ancien site imposé retiré une seule fois : {resultat}"
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")


async def verifier_la_fenetre_de_l_appel(page):
    """Vérifie l'appel dans sa propre fenêtre, ouverte par le bouton des présents."""
    # l'appel : sa propre fenêtre, ouverte par le bouton des présents ; le panneau Élèves n'a plus d'onglet Appel
    await page.evaluate("AccesRapides.ouvrir()")
    await page.click("#chipPresents")
    await page.wait_for_timeout(400)
    verifier(await page.locator("#panneau-appel #appelNoms").count() == 1, "fenêtre de l'appel")
    await page.evaluate("Tirage.ouvrir('tirage')")
    await page.wait_for_timeout(300)
    onglets = await page.evaluate(
        "[...document.querySelectorAll('#ongletsDeLaClasse [data-mode]')].map(b => b.dataset.mode)"
    )
    verifier(onglets == ["tirage", "groupes", "metiers"], f"onglets des Élèves : {onglets}")
    await page.evaluate("document.querySelector('#panneau-appel #appelNoms [data-eleve]').click()")
    await page.wait_for_timeout(300)
    verifier(len(await page.evaluate("absents()")) == 1, "absence marquée depuis la fenêtre de l'appel")
    # métiers : en créer, en supprimer, depuis l'onglet
    await page.evaluate("Tirage.ouvrir('metiers')")
    await page.wait_for_timeout(300)
    await page.click("#metiersModifier")
    await page.wait_for_timeout(200)
    await page.click("#metiersNouveau")
    await page.keyboard.type("Jardinier")
    await page.click(".metiersEditionLigne:last-child [data-changer-icone]")
    await page.click('.metiersEditionLigne:last-child [data-icone-metier="fleur"]')
    await page.click('.metiersEditionLigne[data-ligne-metier="0"] [data-sup]')
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    metiers = await page.evaluate(
        "(() => { const m = Metiers.data(), s = m.semaines[Metiers.semaine()]; return [m.postes.map(p => p.nom), m.postes.at(-1).icone, Object.keys(s).includes('distrib'), (s[m.postes.at(-1).id] || []).length]; })()"
    )
    verifier(
        metiers[0][-1] == "Jardinier"
        and "Distributeurs" not in metiers[0]
        and metiers[1] == "fleur"
        and not metiers[2],
        f"métiers : {metiers}",
    )
    verifier(await page.locator("#panneau-tirage .metierCarte").count() == len(metiers[0]), "cartes des métiers")
    await page.evaluate("Panneaux.fermer('appel'); Panneaux.fermer('tirage')")


async def verifier_les_groupes_refaits(page):
    """Un prénom choisi, puis « Refaire » : le prénom suivant est choisi à son tour, et chaque élève garde un groupe et un seul."""
    quatre_eleves = await page.evaluate("Store.get('eleves').liste")
    changer_la_liste = "liste => Store.set('eleves', {...Store.get('eleves'), liste})"
    await page.evaluate(changer_la_liste, [*quatre_eleves, "Emma", "Farid", "Gaëlle", "Hugo", "Inès", "Jules"])
    await page.evaluate("Tirage.ouvrir('groupes')")
    await page.click("#groupesLancer")
    prenoms = page.locator(".groupeCadre .groupeEleves .tag")
    await prenoms.first.click()
    for rang in (5, 0):
        await page.click("#groupesLancer")
        await prenoms.nth(rang).click()
        verifier(
            await page.locator(".groupeCadre .elementChoisi").count() == 1, "après « Refaire », un seul prénom choisi"
        )
    await page.locator("[data-groupe-tirage]").last.click()
    ecarts = await page.evaluate(
        """(() => { const montres = [...document.querySelectorAll('.groupeCadre [data-eleve]')].map(b => b.dataset.eleve),
          attendus = eleves().filter(eleve => !absents().includes(eleve));
          return [montres.length - attendus.length, attendus.filter(eleve => !montres.includes(eleve)).length]; })()"""
    )
    verifier(ecarts == [0, 0], f"chaque élève présent dans un seul groupe : [en trop, oubliés] = {ecarts}")
    await page.evaluate("Panneaux.fermer('tirage')")
    await page.evaluate(changer_la_liste, quatre_eleves)


async def verifier_le_fichier_excel_de_l_emploi_du_temps(page):
    """Vérifie le fichier Excel de l'emploi du temps pour une classe à un niveau."""
    # fichier Excel de l'emploi du temps (export), classe à un niveau : colonnes des autres niveaux mises de côté
    await page.evaluate("EdtXlsx.exporter()")
    await page.wait_for_timeout(1500)
    contenu = await page.evaluate(LIRE)
    verifier(
        "(non utilisé) Activité CE1" in contenu["s"] and "Activité CE1" not in contenu["s"],
        f"classe de CP : {contenu['s']}",
    )
    # Réglages : cours double CP-CE1, réglages proposés
    await page.evaluate("ouvrirReglages()")
    await page.wait_for_timeout(500)
    await page.evaluate("RubriquesReglages.montrer(null, 'classe')")
    await page.click('#reglagesConfiguration [data-niveau-configuration="CE1"]')
    await page.click("#boutonAppliquerConfiguration")
    await page.wait_for_timeout(400)
    k = await page.evaluate(
        "[...document.querySelectorAll('.dialogueConfigurationClasse [data-cle-propriete]')].map(i => i.dataset.clePropriete + (i.checked ? '+' : '-'))"
    )
    verifier(k == ["eleves+", "edt+", "rituels+", "resultats+", "groupes-", "nom+"], f"propositions : {k}")
    await page.click('.dialogueConfigurationClasse [data-cle-propriete="eleves"]')
    # les Résultats déjà lus : après l'application, ils doivent relire leur fichier, pas garder les anciens niveaux
    await page.evaluate("Resultats.donnees().niveaux = ['CE2']")
    await page.click(".dialogueConfigurationClasse [data-ok]")
    await page.wait_for_timeout(2000)
    resultat = await page.evaluate(
        "[Store.get('eleves').niveaux, Object.keys(Store.get('prefs').profils || {}).sort(), Store.get('resultats').niveaux, Store.get('prefs').classe, coursDouble()]"
    )
    verifier(
        resultat == [["CP", "CE1"], ["CE1", "CP", "actif"], ["CP", "CE1"], "CP-CE1", True],
        f"cours double appliqué : {resultat}",
    )
    relus = await page.evaluate("Resultats.niveaux()")
    verifier(relus == ["CP", "CE1"], f"les Résultats relisent leur fichier après la configuration : {relus}")
    contenu = await page.evaluate(LIRE)
    verifier(
        "Activité CE1" in contenu["s"]
        and "Détail CE1" in contenu["s"]
        and "Avec l'enseignant" in contenu["s"]
        and "Activité CE1" in contenu["v"]
        and contenu["avec"] == ["CP", "CE1", "les deux", "autonomie"],
        f"fichier du cours double : {contenu}",
    )
    verifier(
        "Niveau (vide : toute la classe)" in contenu["s"] and "Niveau (vide : toute la classe)" in contenu["v"],
        f"colonne Niveau : {contenu['s']}",
    )


async def verifier_le_fichier_excel_ouvert_ailleurs(page):
    """Le fichier ouvert dans Excel ne reçoit pas les niveaux : Glacis le dit et propose de réessayer, une fois fermé."""
    await page.evaluate(
        """(() => { const prototype = FileSystemFileHandle.prototype; window.ecrireVraiment = prototype.createWritable;
          prototype.createWritable = function (...choix) {
            if (this.name === 'emploi-du-temps.xlsx') throw new DOMException('ouvert ailleurs', 'NoModificationAllowedError');
            return ecrireVraiment.apply(this, choix); };
          Store.set('eleves', {...Store.get('eleves'), niveaux: ['CP']}); Crochets.annoncer('classe:niveaux'); })()"""
    )
    await page.wait_for_selector(".fenetreDialogue [data-ok]")
    verifier(
        await page.locator(".fenetreDialogue [data-ok]").inner_text() == "Réessayer",
        "le fichier ouvert ailleurs : « Réessayer »",
    )
    contenu = await page.evaluate(LIRE)
    verifier("Activité CE1" in contenu["s"], f"le fichier ouvert ailleurs reste intact : {contenu['s']}")
    # une fenêtre déjà ouverte garde sa place et ce qu'on y écrit : le message en bas de l'écran suffit
    await page.click(".fenetreDialogue [data-annuler]")
    await page.wait_for_selector(".toast:has-text('garde ses anciens niveaux')")
    await page.evaluate("document.querySelector('#toasts').replaceChildren(); void Dialogue.saisir({titre: 'Un nom'})")
    await page.fill("#champTexteDialogue", "texte long")
    await page.evaluate("Crochets.annoncer('classe:niveaux')")
    await page.wait_for_selector(".toast:has-text('garde ses anciens niveaux')")
    verifier(await page.input_value("#champTexteDialogue") == "texte long", "la fenêtre ouverte garde ce qu'on y écrit")
    await page.click(".fenetreDialogue [data-annuler]")
    await page.evaluate("document.querySelector('#toasts').replaceChildren(); Crochets.annoncer('classe:niveaux')")
    await page.wait_for_selector(".fenetreDialogue [data-ok]")
    # les niveaux changent encore pendant la question : « Réessayer » écrit ceux de maintenant
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), niveaux: ['CP', 'CE2']});"
        "FileSystemFileHandle.prototype.createWritable = ecrireVraiment; 0"
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_function(
        le_fichier_dit("contenu.s.includes('(non utilisé) Activité CE1') && contenu.s.includes('Activité CE2')")
    )
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), niveaux: ['CP', 'CE1']}); Crochets.annoncer('classe:niveaux')"
    )
    await page.wait_for_function(le_fichier_dit("contenu.s.includes('Activité CE1')"))


async def verifier_plusieurs_activites_au_meme_moment(page):
    """Vérifie plusieurs activités au même moment, avec des horaires propres à un niveau."""
    # plusieurs activités au même moment, avec des horaires propres à un niveau
    etat = await page.evaluate(
        """(() => { const T = s => ({titre:s, type:"francais", icone:"livre"});
      const f = {"Semaine type":[["Jour","Début","Fin","Activité","Niveau (vide : toute la classe)"], ["jeudi","08:30","09:00","Accueil",""], ["jeudi","09:00","10:00","Lecture","CP"],
        ["jeudi","09:00","09:30","Grammaire","CE1"], ["jeudi","09:30","10:15","Copie","CE1"], ["jeudi","10:00","10:15","Phonologie",""], ["jeudi","10:15","10:30","Récréation",""]]};
      const r = EdtXlsx.analyser(f); return [r.jours.jeudi.map(s => s.titre + ":" + (s.niveau || "")), r.alertes.map(x => x.message)]; })()"""
    )
    verifier(
        etat[0] == ["Accueil:", "Lecture:CP", "Grammaire:CE1", "Copie:CE1", "Phonologie:", "Récréation:"]
        and not etat[1],
        f"lecture du fichier avec niveaux : {etat}",
    )
    await page.evaluate(
        """(() => { const e = structuredClone(Store.get('edt')), T = (debut, fin, titre, niveau) => ({debut, fin, titre, type:"francais", icone:"livre", ...(niveau ? {niveau} : {})});
      e.jours = {...e.jours, jeudi:[T("08:30","09:00","Accueil"), T("09:00","10:00","Lecture","CP"), T("09:00","09:30","Grammaire","CE1"), {...T("09:30","10:15","Copie","CE1"), icone:"crayon"}, T("10:00","10:15","Phonologie"), T("10:15","10:30","Récréation")]};
      e.variantes = []; Store.set('edt', e); const c = structuredClone(Store.get('cj')); c.jours = {}; Store.set('cj', c); })()"""
    )
    await page.evaluate(
        "Panneaux.fermer('reglages'); Panneaux.fermer('classe'); afficherVue('journee'); rendreJournee(true)"
    )
    await page.evaluate(JOURNEE_DEBOUT)
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        """(() => { const d = maintenant(); return [creneaux(d).map(s => s.titre), pisteNiveau(d, 'CE1').map(s => s.titre), etatJournee().plan[etatJournee().i].titre,
      document.querySelector('#now .voiesDuMoment')?.textContent.replace(/\\s+/g, ' '), document.querySelector('#rows .rangeeDeLaJournee:has(.enCours) .colonnesDeLaRangee')?.textContent.replace(/\\s+/g, ' ')]; })()"""
    )
    verifier(
        resultat[0] == ["Accueil", "Lecture", "Phonologie", "Récréation"]
        and resultat[1] == ["Accueil", "Grammaire", "Copie", "Récréation"]
        and resultat[2] == "Lecture",
        f"fils de la journée : {resultat[:3]}",
    )
    verifier(
        resultat[3] and "Grammaire" in resultat[3] and "9 h 30" in resultat[3] and "Copie" in resultat[3],
        f"colonnes de « En ce moment » : {resultat[3]}",
    )
    verifier(resultat[4] and "Grammaire" in resultat[4] and "Copie" in resultat[4], f"frise : {resultat[4]}")


async def verifier_la_preparation_d_un_jour(page):
    """Vérifie qu'en préparant un jour on garde les créneaux du CE1 quand on modifie le fil principal."""
    # préparer un jour : on garde les créneaux du CE1 quand on modifie le fil principal ; l'éditeur montre les niveaux
    await page.evaluate(
        "(() => { const d = maintenant(), p = structuredClone(creneaux(d)); p[1].contenu = 'Son [ou]'; Apres.enregistrerPlan(d, p); })()"
    )
    await page.wait_for_timeout(200)
    resultat = await page.evaluate("planComplet(maintenant()).map(s => s.titre + (s.contenu ? '*' : ''))")
    verifier(
        resultat == ["Accueil", "Lecture*", "Grammaire", "Copie", "Phonologie", "Récréation"],
        f"plan après préparation : {resultat}",
    )
    await page.evaluate("EditeurPlan.ouvrir(maintenant())")
    await page.wait_for_timeout(300)
    verifier(await page.locator("#panneau-plan .editeurNiveauCreneau").count() == 6, "choix du niveau dans l'éditeur")
    await page.evaluate(
        "document.querySelectorAll('#panneau-plan .ligneCreneauEditeur')[3].querySelector('[data-champ=titre]').value = 'Lecture du poème'; document.querySelectorAll('#panneau-plan .ligneCreneauEditeur')[3].querySelector('[data-champ=titre]').dispatchEvent(new Event('change'))"
    )
    await page.click("#boutonEnregistrerJournee")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "planComplet(maintenant()).filter(s => s.niveau === 'CE1').map(s => [s.titre, s.type, s.icone ?? ''])"
    )
    verifier(
        [ligne[0] for ligne in resultat] == ["Grammaire", "Lecture du poème"] and resultat[1][1:] == ["francais", ""],
        f"éditeur : le nouveau titre, sans l'icône devinée d'après l'ancien : {resultat}",
    )
    # cahier journal Word : colonne Niveau, relu à l'identique
    resultat = await page.evaluate(
        """(async () => { const b = CahierJournalWord.document(lundiDe(maintenant())), j = reprendreLeCahier(await ouvrirLeCahier(b, 'x.docx'), { toutSuivre: true }).jours, k = texteDeLaDate(maintenant()), x = j[k];
      return [x.complet, x.plan.map(s => s.titre + ':' + (s.niveau || '') + ':' + s.debut)]; })()"""
    )
    verifier(
        resultat[0] is True
        and "Grammaire:CE1:09:00" in resultat[1]
        and "Lecture du poème:CE1:09:30" in resultat[1]
        and "Lecture:CP:09:00" in resultat[1],
        f"cahier journal Word : {resultat}",
    )


async def verifier_le_cours_triple(page):
    """Vérifie le cours triple CP, CE1 et CE2 : colonnes ajoutées au bout du tableau."""
    # cours triple CP-CE1-CE2 : colonnes ajoutées en bout de tableau, liste « Avec » allongée
    await page.evaluate("ConfigClasse.appliquer(['CP','CE1','CE2'], new Set(['edt']))")
    await page.wait_for_timeout(2000)
    contenu = await page.evaluate(LIRE)
    verifier(
        "Activité CE2" in contenu["s"]
        and "Détail CE2" in contenu["s"]
        and "Activité CE2" in contenu["v"]
        and contenu["avec"] == ["CP", "CE1", "CE2", "tous", "autonomie"],
        f"fichier du cours triple : {contenu}",
    )
    resultat = await page.evaluate("Store.get('edt').jours.jeudi.map(s => s.titre)")
    verifier(
        resultat == ["Accueil", "Lecture", "Grammaire", "Copie", "Phonologie", "Récréation"],
        f"le fichier adapté n'est pas relu : l'emploi du temps de Glacis reste le même : {resultat}",
    )
    # le fichier reste un classeur valide (openpyxl), validation « Avec » étendue
    data = await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('reglages'), f = await (await r.getFileHandle('emploi-du-temps.xlsx')).getFile(); return [...new Uint8Array(await f.arrayBuffer())]; })()"
    )
    chemin = os.path.join(os.path.dirname(__file__), "sorties", "edt-triple.xlsx")
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    open(chemin, "wb").write(bytes(data))
    try:
        import openpyxl

        classeur = openpyxl.load_workbook(chemin)
        feuille = classeur["Semaine type"]
        formules = [validation.formula1 for validation in feuille.data_validations.dataValidation]
        verifier(
            any("$G$5" in x for x in formules)
            and feuille.cell(1, feuille.max_column).value in ("Détail CE2", "Activité CE2"),
            f"classeur du cours triple : {formules} / {feuille.cell(1, feuille.max_column).value}",
        )
    except ImportError:
        print("openpyxl absent")


async def verifier_le_retour_a_une_classe_de_cp(page, errs, navigateur):
    """Vérifie qu'au retour à une classe de CP rien n'est effacé."""
    # retour à une classe de CP : rien n'est effacé, les colonnes sont mises de côté
    await page.evaluate("ConfigClasse.appliquer(['CP'], new Set(['edt']))")
    await page.wait_for_timeout(2000)
    contenu = await page.evaluate(LIRE)
    verifier(
        "(non utilisé) Activité CE2" in contenu["s"]
        and "(non utilisé) Activité CE1" in contenu["s"]
        and "Avec l'enseignant" in contenu["s"],
        f"retour à un niveau : {contenu['s']}",
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios de configuration de la classe (appel, fichier Excel, niveaux, cours triple)."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (
            await navigateur.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
        ).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T09:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(700)
        await verifier_les_contenus_de_depart(page)
        await verifier_la_fenetre_de_l_appel(page)
        await verifier_les_groupes_refaits(page)
        await verifier_le_fichier_excel_de_l_emploi_du_temps(page)
        await verifier_le_fichier_excel_ouvert_ailleurs(page)
        await verifier_plusieurs_activites_au_meme_moment(page)
        await verifier_la_preparation_d_un_jour(page)
        await verifier_le_cours_triple(page)
        await verifier_le_retour_a_une_classe_de_cp(page, errs, navigateur)


asyncio.run(main())
