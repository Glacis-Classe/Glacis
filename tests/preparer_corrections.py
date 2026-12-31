"""Préparer (le jour, la semaine, l'emploi du temps) : le bilan suit ses activités quand le plan change, une journée commencée
garde son déroulé quand l'emploi du temps change, le report garde les activités en parallèle, le cahier journal Word garde
les activités en parallèle et tout ce que Glacis savait des autres (documents, lieu, intervenant, rituels…), la semaine et le jour restent accordés."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS, verifier

EDT = json.load(open(FICHIERS / "edt-exemple.json"))


async def page(navigateur, temps):
    """Ouvre la page de l'appli à l'heure donnée et clique sur « Commencer » ; rend la page et les erreurs."""
    onglet = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.goto(url() + "?t=" + temps)
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(700)
    await onglet.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await onglet.wait_for_timeout(600)
    await onglet.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé'], horsTirage:[], niveaux:['CP']})"
    )
    await onglet.evaluate(
        "e => { const x = structuredClone(Store.get('edt')); x.jours = e.jours; x.variantes = []; x.source = 'app'; Store.set('edt', x); Store.set('cj', {jours:{}, imports:{}, bilans:{}}); document.querySelectorAll('.toast').forEach(t=>t.remove()); Code.exiger = async () => true; 0 }",
        EDT,
    )
    return onglet, errs


async def retirer(onglet, carte):  # grille : un clic ouvre le panneau, « Retirer »
    """Retire une activité de la grille : un clic ouvre le panneau, « Retirer » la supprime."""
    await onglet.click(carte)
    await onglet.wait_for_timeout(250)
    await onglet.click("#panneauEdit [data-retirer-creneau]")
    await onglet.wait_for_timeout(600)


async def controler_statuts_des_activites(onglet):
    """Une activité retirée ou renommée : ses statuts la suivent."""
    await onglet.evaluate(
        "Apres.modJour(new Date(2026,10,3), de => { de.journal = [{i:2, titre:'Lecture', statut:'nonfait', note:'à reprendre'}, {i:3, titre:'Écriture', statut:'fait'}]; })"
    )
    await onglet.wait_for_timeout(200)
    await onglet.evaluate("Preparer.ouvrir('semaine', new Date(2026,10,3))")
    await onglet.wait_for_timeout(500)
    await retirer(onglet, '#egSem .grilleJour[data-date-jour="2026-11-03"] .grilleCarte[data-carte-rang="0"]')
    BIL = """(async () => { const d = new Date(2026,10,3), h = Apres.htmlBilan(d, await Apres.donneesJour(d)), x = document.createElement('div'); x.innerHTML = h;
      return Object.fromEntries([...x.querySelectorAll('.ligneJour')].map(r => [r.querySelector('b').textContent, (r.className.match(/st-(\\w+)/) || [])[1] || ''])); })()"""
    resultat = await onglet.evaluate(BIL)
    verifier(
        resultat.get("Lecture") == "nonfait"
        and resultat.get("Écriture") == "fait"
        and resultat.get("Calcul mental") == "",
        f"activité retirée : les statuts suivent leurs activités ({resultat})",
    )
    # renommer une activité : son statut la suit
    await onglet.click('#egSem .grilleJour[data-date-jour="2026-11-03"] .grilleCarte[data-carte-rang="2"]')
    await onglet.wait_for_timeout(250)
    await onglet.fill("#panneauEdit #grilleTitre", "Copie")
    await onglet.press("#panneauEdit #grilleTitre", "Enter")
    await onglet.wait_for_timeout(600)
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate(BIL)
    verifier(
        resultat.get("Copie") == "fait" and resultat.get("Lecture") == "nonfait",
        f"activité renommée : son statut la suit ({resultat})",
    )
    n = await onglet.evaluate(
        "(async () => (await Apres.donneesJour(new Date(2026,10,3))).deroule.journal.find(x => x.titre === 'Lecture').note)()"
    )
    verifier(n == "à reprendre", "la note suit son activité")
    # revenir à l'emploi du temps : les statuts reviennent sur les activités de l'emploi du temps
    await onglet.evaluate("Dialogue.confirmer = async () => true; 0")
    await onglet.evaluate("Preparer.ouvrir('jour', new Date(2026,10,3))")
    await onglet.wait_for_timeout(500)
    await onglet.click("#apresClasseRevenirAuType")
    await onglet.wait_for_timeout(600)
    resultat = await onglet.evaluate(BIL)
    verifier(
        resultat.get("Lecture") == "nonfait" and resultat.get("Écriture") == "fait",
        f"revenir à l'emploi du temps : statuts recalés ({resultat})",
    )


async def controler_report_vers_une_activite_en_parallele(onglet):
    """Report vers un jour qui a une activité en parallèle."""
    # ---------- report vers un jour qui a une activité en parallèle ----------
    await onglet.evaluate(
        """(() => { const d = new Date(2026,10,6), l = structuredClone(planComplet(d)); l.push({debut:'09:00', fin:'09:40', titre:'Atelier lecture', type:'francais', icone:'livre', parallele:true}); Apres.enregistrerPlan(d, Creneaux.normaliser(l), true); })()"""
    )
    await onglet.evaluate(
        "window._dlg = Dialogue.ouvrir; Dialogue.ouvrir = async () => ({date:new Date(2026,10,6), j:5, texte:'fin du texte'}); 0"
    )
    await onglet.evaluate("Apres.reporter(new Date(2026,10,5), 2)")
    await onglet.wait_for_timeout(500)
    await onglet.evaluate("Dialogue.ouvrir = window._dlg; 0")
    resultat = await onglet.evaluate(
        "planComplet(new Date(2026,10,6)).map(s => s.titre + (s.parallele ? ' //' : '') + (s.report ? ' ↪' : ''))"
    )
    verifier("Atelier lecture //" in resultat, f"report : l'atelier en parallèle reste ({resultat})")
    verifier("Maths ↪" in resultat, f"report : la suite est écrite dans le créneau choisi ({resultat})")
    await onglet.evaluate("Apres.annulerReport(new Date(2026,10,5), 2)")
    await onglet.wait_for_timeout(500)
    resultat = await onglet.evaluate(
        "planComplet(new Date(2026,10,6)).map(s => s.titre + (s.parallele ? ' //' : '') + (s.report ? ' ↪' : ''))"
    )
    verifier(
        "Atelier lecture //" in resultat and "Maths ↪" not in resultat,
        f"annuler le report : l'atelier reste, la suite est retirée ({resultat})",
    )

    # ---------- cahier journal Word : aller-retour ----------
    await onglet.evaluate("""(() => { const d = new Date(2026,10,9), l = structuredClone(planComplet(d));
      l[0].compte = 'maths'; l[2].contenu = 'Son [ou]'; l[2].ressources = [{type:'site', nom:'Lalilo', url:'https://lalilo.com'}]; l[3].icone = 'ardoise'; l[3].modifType = true;
      l.push({debut:'09:00', fin:'09:40', titre:'Atelier fluence', type:'francais', icone:'livre', parallele:true});
      Object.assign(l[2], {lieu:'BCD', intervenant:'La conteuse', domaine:'lecture', diff:'Texte agrandi', inventePourLeTest:{gardé:[1]}});
      Apres.enregistrerPlan(d, Creneaux.normaliser(l), true); })()""")
    resultat = await onglet.evaluate(
        """(async () => { const d = new Date(2026,10,9), avant = structuredClone(planComplet(d)), nom = CahierJournalWord.nom(lundiDe(d));
      await CahierJournal.importerEtRanger(new File([CahierJournalWord.document(lundiDe(d))], nom)); const apres = planComplet(d);
      const f = (l, t) => l.find(s => s.titre === t) || {};
      return {n:[avant.length, apres.length], atelier:!!f(apres, 'Atelier fluence').parallele, compte:f(apres, 'Accueil et rituels').compte || '', ressources:(f(apres, 'Lecture').ressources || []).length,
        contenu:f(apres, 'Lecture').contenu || '', icone:f(apres, 'Écriture').icone,
        perdus:avant.flatMap(s => Object.keys(s).filter(k => s[k] !== undefined && JSON.stringify(s[k]) !== JSON.stringify(apres.find(x => x.id === s.id)?.[k])).map(k => s.titre + ' : ' + k)), conflit:Creneaux.conflit(apres)?.titre || null, source:planDuJour(d).source}; })()"""
    )
    verifier(
        resultat["n"][0] == resultat["n"][1] and resultat["atelier"] and not resultat["conflit"],
        f"Word : l'activité en parallèle revient en parallèle ({resultat})",
    )
    verifier(
        resultat["compte"] == "maths"
        and resultat["ressources"] == 1
        and resultat["icone"] == "ardoise"
        and resultat["contenu"] == "Son [ou]",
        f"Word : rituel rattaché, document joint, icône et contenu gardés ({resultat})",
    )
    verifier(not resultat["perdus"], f"Word : aucun champ d'aucune activité n'est perdu ({resultat['perdus']})")


async def controler_semaine_et_jour(onglet):
    """Semaine et jour : le jour suit la semaine affichée ; copie de l'emploi du temps vers les jours de classe."""
    # ---------- semaine ↔ jour ; « 1er » ; copie de l'emploi du temps vers les jours de classe ----------
    await onglet.evaluate("Preparer.ouvrir('semaine', new Date(2026,10,5))")
    await onglet.wait_for_timeout(400)
    await onglet.click('.preparerSemaineEntete [data-pas-semaine="7"]')
    await onglet.wait_for_timeout(300)
    await onglet.click('.preparerSemaineEntete [data-pas-semaine="7"]')
    await onglet.wait_for_timeout(300)
    await onglet.click('[data-onglet-journee="jour"]')
    await onglet.wait_for_timeout(400)
    verifier(
        "16 novembre" in await onglet.evaluate("$('#apresClassePreparation h2').textContent"),
        "Le jour suit la semaine affichée",
    )
    await onglet.evaluate("Preparer.ouvrir('semaine'); Preparer.lundi = new Date(2026,11,21); Preparer.rendre(); 0")
    await onglet.wait_for_timeout(300)
    await onglet.click('.preparerSemaineEntete [data-pas-semaine="7"]')
    await onglet.wait_for_timeout(300)
    verifier(
        "au 1er janvier 2027" in await onglet.evaluate("$('.preparerSemaineEntete h2').textContent"),
        "« 1er » en fin de semaine",
    )
    verifier(
        await onglet.evaluate("document.querySelectorAll('#egSem .semaineCompteur').length") == 0,
        "La semaine : pas de « → matière ? »",
    )
    await onglet.evaluate("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(400)
    await onglet.click('#egType .grilleJour[data-jour-semaine="lundi"] .grilleCarte[data-carte-rang="0"]')
    await onglet.wait_for_timeout(250)
    verifier(
        await onglet.locator("#panneauEdit #grilleRituelRattache").count() == 1,
        "Emploi du temps : un rituel se rattache à une matière dans son panneau",
    )
    await onglet.keyboard.press("Escape")
    await onglet.click('#egType [data-copie-type="jeudi"]')
    await onglet.wait_for_timeout(300)
    jours = await onglet.evaluate(
        "[...document.querySelectorAll('.fenetreDialogue .semaineTotauxChoix input')].map(x => x.value)"
    )
    verifier("mercredi" not in jours and "lundi" in jours, f"copier : seulement vers les jours de classe ({jours})")
    await onglet.click(".fenetreDialogue [data-annuler]")
    await onglet.wait_for_timeout(200)


async def controler_double_creneau(onglet):
    """Double créneau : activité en parallèle, document joint, puis la Journée."""
    # ---------- double créneau : ∥+, document joint, échange par glisser-déposer, puis la Journée ----------
    await onglet.evaluate("Preparer.ouvrir('semaine', new Date(2026,10,13))")
    await onglet.wait_for_timeout(400)
    selecteur_jour = '#egSem .grilleJour[data-date-jour="2026-11-13"]'
    await onglet.click(f'{selecteur_jour} .grilleCarte[data-carte-rang="0"]')
    await onglet.wait_for_timeout(250)
    await onglet.click("#panneauEdit [data-autre-activite-b]")
    await onglet.wait_for_timeout(500)
    await onglet.keyboard.type("Atelier date")
    await onglet.keyboard.press("Enter")
    await onglet.wait_for_timeout(500)
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate(
        "planComplet(new Date(2026,10,13)).slice(0, 3).map(s => s.titre + (s.parallele ? ' //' : ''))"
    )
    verifier(
        resultat == ["Accueil et rituels", "Atelier date //", "Calcul mental"],
        f"∥+ : l'activité en parallèle est rangée à son heure ({resultat})",
    )
    k = await onglet.evaluate("planComplet(new Date(2026,10,13)).findIndex(s => s.titre === 'Atelier date')")
    await onglet.evaluate(
        f"(() => {{ const d = new Date(2026,10,13), l = structuredClone(planComplet(d)); l[{k}].ressources = [{{type:'site', nom:'Calendrier', url:'https://example.org'}}]; Apres.enregistrerPlan(d, l, true); }})()"
    )
    await onglet.wait_for_timeout(400)
    await onglet.evaluate("Preparer.rendre()")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator(f"{selecteur_jour} .grilleCarte.enParallele .grilleCarteRessources").count() == 1,
        "semaine : le document de l'activité en parallèle est signalé (📎)",
    )
    return selecteur_jour, k


async def controler_echange_par_glisser_deposer(onglet, selecteur_jour, k):
    """Glisser « Calcul mental » sur l'atelier en parallèle : ils échangent leur place."""
    # glisser « Calcul mental » (8 h 45) sur l'atelier en parallèle : ils échangent leur place
    i_cm = await onglet.evaluate("planComplet(new Date(2026,10,13)).findIndex(s => s.titre === 'Calcul mental')")
    boite_activite = await onglet.locator(f'{selecteur_jour} .grilleCarte[data-carte-rang="{i_cm}"]').bounding_box()
    x_depart, y_depart = (
        boite_activite["x"] + boite_activite["width"] * 0.4,
        boite_activite["y"] + min(8, boite_activite["height"] * 0.3),
    )
    boite_cible = await onglet.locator(f'{selecteur_jour} .grilleCarte[data-carte-rang="{k}"]').bounding_box()
    x1, y1 = boite_cible["x"] + boite_cible["width"] * 0.3, boite_cible["y"] + boite_cible["height"] / 2
    await onglet.mouse.move(x_depart, y_depart)
    await onglet.mouse.down()
    await onglet.mouse.move(x_depart + 6, y_depart - 6, steps=3)
    await onglet.mouse.move(x1, y1, steps=8)
    await onglet.wait_for_timeout(100)
    await onglet.mouse.up()
    await onglet.wait_for_timeout(600)
    resultat = await onglet.evaluate(
        "planComplet(new Date(2026,10,13)).map(s => s.debut + ' ' + s.titre + (s.parallele ? ' //' : ''))"
    )
    verifier(
        resultat[:3] == ["08:30 Accueil et rituels", "08:30 Calcul mental //", "08:45 Atelier date"],
        f"échange : la journée reste dans l'ordre des heures ({resultat[:4]})",
    )
    verifier(resultat == sorted(resultat, key=lambda x: x[:5]), f"journée entière dans l'ordre ({resultat})")
    # la Journée (aperçu) : l'atelier apparaît à 8 h 45, à sa place, et son document s'ouvre depuis la Journée
    await onglet.evaluate("Apercu.ouvrir(new Date(2026,10,13))")
    await onglet.wait_for_timeout(500)
    h = await onglet.evaluate(
        "[...document.querySelectorAll('#rows .heureDeRangee > span')].map(x => x.textContent.replace(/\\D/g, '').padStart(4, '0'))"
    )
    verifier(h == sorted(h), f"Journée : activités dans l'ordre des heures ({h})")
    verifier(
        await onglet.evaluate(
            "[...document.querySelectorAll('#rows .rangeeDeLaJournee')][1].textContent.includes('Atelier date')"
        ),
        "Journée : l'atelier est à 8 h 45",
    )
    await onglet.evaluate("Apercu.aller(1)")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator("#ressourcesMaintenant .nowRess [data-numero-ressource]").count() == 1,
        "Journée : le document de l'atelier est là quand il est l'activité en cours",
    )


async def controler_atelier_remis_en_parallele(navigateur, onglet):
    """L'atelier remis en parallèle : son document reste accessible depuis l'activité de la classe."""
    # l'atelier remis en parallèle : son document reste accessible depuis l'activité de la classe
    await onglet.evaluate(
        "(() => { const d = new Date(2026,10,13), l = structuredClone(planComplet(d)), a = l.find(s => s.titre === 'Atelier date'), c = l.find(s => s.titre === 'Calcul mental'); [a.debut, a.fin, a.parallele, c.debut, c.fin] = ['08:30', '08:45', true, '08:45', '09:00']; delete c.parallele; Apres.enregistrerPlan(d, l, true); oublierDessinJournee(); })()"
    )
    await onglet.evaluate("Apercu.aller(0)")
    await onglet.wait_for_timeout(300)
    ressources = await onglet.evaluate(
        "[...document.querySelectorAll('#ressourcesMaintenant .nowRess [data-numero-ressource]')].map(b => b.textContent)"
    )
    verifier(
        len(ressources) == 1 and "∥" in ressources[0],
        f"Journée : le document de l'activité en parallèle s'ouvre depuis l'activité de la classe ({ressources})",
    )
    await onglet.evaluate("Apercu.fermer()")
    # une journée enregistrée dans le désordre (avant la correction) est remise dans l'ordre au branchement du dossier
    await onglet.evaluate(
        "(() => { const c = structuredClone(Store.get('cj')), l = structuredClone(planComplet(new Date(2026,10,10))); l.push(l.splice(1, 1)[0]); c.jours['2026-11-10'] = {plan:l, source:'Préparé dans Glacis'}; Store.set('cj', c); })()"
    )
    n = await onglet.evaluate("CahierJournal.reordonner()")
    resultat = await onglet.evaluate("planComplet(new Date(2026,10,10)).map(s => s.debut)")
    verifier(n == 1 and resultat == sorted(resultat), f"journée en désordre remise dans l'ordre ({n}, {resultat[:4]})")
    await onglet.close()

    # ---------- emploi du temps changé pendant une journée commencée ----------
    onglet, errs2 = await page(navigateur, "2026-11-05T10:40")
    await onglet.evaluate(
        "(() => { const j = structuredClone(jour()); j.deroule = {i:5, debut:'08:30', journal:[{i:2, titre:'Lecture', statut:'fait'}]}; Store.set(Store.cleJour(), j); })()"
    )
    await onglet.evaluate(
        "Apres.modJour(new Date(2026,10,3), de => { de.journal = [{i:2, titre:'Lecture', statut:'fait'}]; })"
    )
    await onglet.wait_for_timeout(200)
    await onglet.evaluate("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(400)
    await retirer(onglet, '#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte[data-carte-rang="0"]')
    await retirer(onglet, '#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte[data-carte-rang="0"]')
    return onglet, errs2


async def controler_journee_commencee(navigateur, onglet, errs, errs2):
    """Une journée commencée garde son déroulé ; l'emploi du temps et les jeudis suivants changent."""
    # depuis le 14 novembre 2026, l'activité en cours est le pointeur deroule.enCours (journee/deroule.js), lu par etatJournee()
    resultat = await onglet.evaluate(
        "[(e => e.plan[e.i].titre)(etatJournee()), creneaux(maintenant())[2].titre, !!planDuJour(maintenant()), Store.get('edt').jours.jeudi[0].titre, creneaux(new Date(2026,10,12))[0].titre]"
    )
    verifier(
        resultat[0] == "Maths" and resultat[1] == "Lecture" and resultat[2],
        f"aujourd'hui, commencé, garde son déroulé ({resultat})",
    )
    verifier(
        resultat[3] == "Calcul mental" and resultat[4] == "Calcul mental",
        f"l'emploi du temps et les jeudis suivants changent ({resultat})",
    )
    resultat = await onglet.evaluate(
        "[!!planDuJour(new Date(2026,10,3)), creneaux(new Date(2026,10,3))[2].titre, creneaux(new Date(2026,10,10))[0].titre]"
    )
    verifier(
        resultat[0] and resultat[1] == "Lecture" and resultat[2] == "Calcul mental",
        f"un jour passé avec un bilan garde son plan ({resultat})",
    )
    print("erreurs:", (errs + errs2) or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et joue les corrections de Préparer."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])

        # ---------- le bilan suit ses activités ----------
        onglet, errs = await page(navigateur, "2026-11-05T17:30")
        await controler_statuts_des_activites(onglet)
        await controler_report_vers_une_activite_en_parallele(onglet)
        await controler_semaine_et_jour(onglet)
        selecteur_jour, k = await controler_double_creneau(onglet)
        await controler_echange_par_glisser_deposer(onglet, selecteur_jour, k)
        onglet, errs2 = await controler_atelier_remis_en_parallele(navigateur, onglet)
        await controler_journee_commencee(navigateur, onglet, errs, errs2)


asyncio.run(main())
