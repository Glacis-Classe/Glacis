"""Emploi du temps, fiabilité : identifiants des créneaux et bilan rattaché à son activité (deux activités
de même titre), anciens suivis sans identifiants, activité choisie à la main gardée après un changement, Annuler
(bouton du haut et Ctrl+Z, sans message en bandeau) ; le fichier Excel ne remplace plus rien tout seul."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

JOUR = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'francais',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'soleil'},{debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'},
  {debut:'11:00',fin:'11:30',titre:'Anglais',type:'anglais',icone:'bulle'},{debut:'13:30',fin:'14:30',titre:'Maths',type:'maths',icone:'nombres'},
  {debut:'14:30',fin:'15:30',titre:'EPS',type:'eps',icone:'ballon'}]"""
AUJOURDHUI = "new Date(2026,10,5)"  # jeudi 5 novembre 2026 (aujourd'hui dans le test)
MARDI = "new Date(2026,10,3)"  # mardi 3 novembre 2026 (jour passé)


async def glisser(page, depart, vers):
    """Glisse une activité de la grille sur une autre, souris appuyée."""
    boite_depart = await page.locator(depart).first.bounding_box()
    await page.mouse.move(boite_depart["x"] + boite_depart["width"] / 2, boite_depart["y"] + boite_depart["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(
        boite_depart["x"] + boite_depart["width"] / 2 + 10, boite_depart["y"] + boite_depart["height"] / 2 + 10, steps=3
    )
    await page.wait_for_timeout(150)
    boite_arrivee = await page.locator(vers).first.bounding_box()
    await page.mouse.move(
        boite_arrivee["x"] + boite_arrivee["width"] / 2, boite_arrivee["y"] + boite_arrivee["height"] / 2, steps=8
    )
    await page.wait_for_timeout(80)
    await page.mouse.up()
    await page.wait_for_timeout(450)


async def retirer(page, carte):
    """Retire une activité de la journée en ouvrant son panneau d'un clic sur la carte."""
    if carte.startswith("#egType"):  # grille : un clic ouvre le panneau, « Retirer »
        await page.click(carte)
        await page.wait_for_timeout(250)
        await page.click("#panneauEdit [data-retirer-creneau]")
        await page.wait_for_timeout(400)
        return
    # « Le jour » (depuis le 11 novembre 2026) : le même panneau que la grille, ouvert d'un clic sur la carte (son titre)
    await page.click(carte + " .journeeTitre")
    await page.wait_for_timeout(250)
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(400)


async def verifier_les_identifiants_des_creneaux(page):
    """Vérifie les identifiants donnés aux créneaux enregistrés sans identifiant."""
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(400)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); Code.exiger = async () => true"
    )

    # ---------- anciennes données : emploi du temps et suivi sans identifiants ----------
    await page.evaluate(
        f"""Store.set('edt', {{version:1, source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {JOUR}]))}});
      Store.set('cj', {{jours:{{}}, imports:{{}}, bilans:{{}}}});
      Store.set('jour:2026-11-03', {{date:'2026-11-03', absents:[], deroule:{{i:0, debut:null, journal:[
        {{i:3, titre:'Maths', prevu:'10 h 15 – 11 h', statut:'fait', note:'Fichier 12 terminé'}}, {{i:5, titre:'Maths', prevu:'13 h 30 – 14 h 30', statut:'nonfait'}}]}}}})"""
    )
    n = await page.evaluate("assurerIdsCreneaux()")
    ids = await page.evaluate("Object.values(Store.get('edt').jours).flat().map(s => s.id)")
    verifier(
        n == 1 and all(ids) and len(set(ids[:7])) == 7,
        f"identifiants donnés aux créneaux enregistrés sans : {n} {ids[:7]}",
    )
    verifier(await page.evaluate("assurerIdsCreneaux()") == 0, "une seule fois")
    resultat = await page.evaluate(
        f"(async () => {{ const sl = creneaux({MARDI}), jr = (await Store.lireCle('jour:2026-11-03')).deroule.journal; return [3, 5].map(i => entreeBilan(jr, sl[i], i)?.statut); }})()"
    )
    verifier(resultat == ["fait", "nonfait"], f"ancien suivi relu (rang et titre) : {resultat}")
    texte = await page.evaluate(f"JourneeFaites.texte({MARDI})")
    verifier(
        "Fichier 12 terminé" in texte and texte.index("✓ Faite") < texte.index("✕ Pas faite"),
        "rapport du jour d'un ancien suivi",
    )


async def verifier_deux_activites_maths(page):
    """Vérifie que le bilan suit son activité quand deux activités « Maths » échangent leur place."""
    # ---------- deux activités « Maths » : le bilan suit son activité quand elles échangent leurs horaires ----------
    await page.evaluate(
        f"(() => {{ const d = {AUJOURDHUI}, p = structuredClone(planComplet(d)); p[3].contenu = 'Séance 1 : dizaines'; p[5].contenu = 'Séance 2 : problèmes'; Apres.enregistrerPlan(d, p, true); }})()"
    )
    await page.evaluate(
        f"Apres.modJour({AUJOURDHUI}, de => noterBilan(de.journal, creneaux({AUJOURDHUI})[3], 3, x => {{ x.statut = 'partiel'; x.note = 'Reprendre les dizaines'; }}))"
    )
    await page.evaluate(f"Preparer.ouvrir('jour', {AUJOURDHUI})")
    await page.wait_for_timeout(500)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.evaluate("$('#apresClassePreparation [data-rang-creneau=\"3\"]').scrollIntoView({block:'start'})")
    await page.wait_for_timeout(100)
    await glisser(
        page,
        '#apresClassePreparation [data-rang-creneau="3"] .heureDeLigne',
        '#apresClassePreparation [data-rang-creneau="5"] .creneauTitre',
    )
    planning = await page.evaluate(f"creneaux({AUJOURDHUI}).map(s => s.debut + ' ' + (s.contenu || s.titre))")
    verifier(
        planning[3] == "10:15 Séance 2 : problèmes" and planning[5] == "13:30 Séance 1 : dizaines",
        f"échange des deux Maths : {planning}",
    )
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        f"(() => {{ const sl = creneaux({AUJOURDHUI}), jr = jour().deroule.journal; return [entreeBilan(jr, sl[3], 3)?.statut || null, entreeBilan(jr, sl[5], 5)?.statut || null, entreeBilan(jr, sl[5], 5)?.note]; }})()"
    )
    verifier(
        resultat == [None, "partiel", "Reprendre les dizaines"],
        f"la coche et la note suivent « Séance 1 » : {resultat}",
    )
    texte = await page.evaluate(f"JourneeFaites.texte({AUJOURDHUI})")
    verifier(
        "Séance 1 : dizaines | ½" in texte and "Séance 2 : problèmes | ? non cochée" in texte,
        "rapport du jour après l'échange",
    )
    verifier(
        await page.evaluate("!$('.toast') && !$('#ppAnnuler').disabled"),
        "pas de bandeau après l'échange ; « Annuler » en haut est prêt",
    )


async def verifier_l_activite_choisie_a_la_main(page):
    """Vérifie que l'activité choisie à la main reste choisie quand une activité d'avant est retirée."""
    # ---------- l'activité choisie à la main reste choisie quand une activité d'avant est retirée ----------
    await page.evaluate("Deroule.aller(4)")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("etatJournee().plan[etatJournee().i].titre") == "Anglais", "Anglais choisi à la main")
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026,10,5))")
    await page.wait_for_timeout(400)
    await retirer(page, '#apresClassePreparation [data-rang-creneau="0"]')
    resultat = await page.evaluate(
        "[creneaux(new Date(2026,10,5))[0].titre, etatJournee().plan[etatJournee().i].titre]"
    )
    verifier(resultat == ["Lecture", "Anglais"], f"Rituels retiré, Anglais reste l'activité en cours : {resultat}")

    # ---------- Annuler : bouton en haut de Préparer ----------
    verifier(
        await page.evaluate("!$('#ppAnnuler').disabled && /Rituels/.test($('#ppAnnuler').title)"),
        "bouton Annuler actif, avec le dernier geste",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[creneaux(new Date(2026,10,5)).map(s => s.titre).join(','), etatJournee().plan[etatJournee().i].titre]"
    )
    verifier(
        resultat == ["Rituels,Lecture,Récréation,Maths,Anglais,Maths,EPS", "Anglais"],
        f"retrait annulé, Anglais toujours en cours : {resultat}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        f"(() => {{ const sl = creneaux({AUJOURDHUI}), jr = jour().deroule.journal; return [sl[3].contenu, sl[5].contenu, entreeBilan(jr, sl[3], 3)?.statut]; }})()"
    )
    verifier(
        resultat == ["Séance 1 : dizaines", "Séance 2 : problèmes", "partiel"],
        f"échange annulé, la coche revient avec « Séance 1 » : {resultat}",
    )


async def verifier_le_retrait_d_une_seance(page):
    """Vérifie qu'en retirant « Séance 1 » sa coche ne passe pas à l'autre « Maths », et qu'Annuler la lui rend."""
    # retirer « Séance 1 » : sa coche ne passe pas à l'autre « Maths » ; Annuler la lui rend
    await retirer(page, '#apresClassePreparation [data-rang-creneau="3"]')
    resultat = await page.evaluate(
        f"(() => {{ const sl = creneaux({AUJOURDHUI}), k = sl.findIndex(s => s.contenu === 'Séance 2 : problèmes'); return [sl.some(s => s.contenu === 'Séance 1 : dizaines'), entreeBilan(jour().deroule.journal, sl[k], k)?.statut || null]; }})()"
    )
    verifier(resultat == [False, None], f"« Séance 1 » retirée : l'autre « Maths » ne reçoit pas sa coche : {resultat}")
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        f"(() => {{ const sl = creneaux({AUJOURDHUI}); return [sl[3].contenu, entreeBilan(jour().deroule.journal, sl[3], 3)?.statut, entreeBilan(jour().deroule.journal, sl[5], 5)?.statut || null]; }})()"
    )
    verifier(
        resultat == ["Séance 1 : dizaines", "partiel", None],
        f"retrait annulé : la coche revient à « Séance 1 » : {resultat}",
    )

    # ---------- Annuler dans l'emploi du temps : le bouton du haut, puis Ctrl+Z (plus de message en bandeau) ----------
    await page.evaluate(
        """(() => { const e = structuredClone(Store.get('edt')), l = e.jours.mardi[1]; l.detail = 'Code, jour 2'; l.ressources = [{type:'consignes', titre:'Consignes', texte:'Lire le texte'}]; Store.set('edt', e); })()"""
    )
    id_lecture = await page.evaluate("Store.get('edt').jours.mardi[1].id")
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(500)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await retirer(page, '#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte[data-carte-rang="1"]')
    verifier(
        "Lecture" not in await page.evaluate("Store.get('edt').jours.mardi.map(s => s.titre).join()"),
        "Lecture retirée du mardi",
    )
    verifier(await page.evaluate("!document.querySelector('.toast')"), "pas de bandeau après le retrait")
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "(l => [l.titre, l.detail, l.ressources?.length, l.id])(Store.get('edt').jours.mardi[1])"
    )
    verifier(
        resultat == ["Lecture", "Code, jour 2", 1, id_lecture],
        f"« Annuler » du haut : Lecture revient avec sa description et sa consigne : {resultat}",
    )
    await retirer(page, '#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte[data-carte-rang="1"]')
    await page.click("body", position={"x": 5, "y": 1070})
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(400)
    verifier(await page.evaluate("Store.get('edt').jours.mardi[1].titre") == "Lecture", "Ctrl+Z remet Lecture")
    await page.evaluate("Annuler.vider()")
    await page.evaluate("Preparer.rendre()")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("$('#ppAnnuler').disabled"), "bouton Annuler grisé quand il n'y a rien à annuler")


async def verifier_le_fichier_excel_sans_remplacement(page, errs, navigateur):
    """Vérifie que le fichier Excel ne remplace plus rien tout seul."""
    # ---------- le fichier Excel ne remplace plus rien tout seul ----------
    await page.click('#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte[data-carte-rang="0"]')
    await page.wait_for_timeout(250)
    await page.fill("#panneauEdit #grilleTitre", "Rituels du matin")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(400)
    await page.keyboard.press("Escape")
    verifier(
        await page.evaluate("Store.get('edt').jours.mardi[0].titre") == "Rituels du matin", "renommage dans Glacis"
    )
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('reglages', {create:true}), h = await r.getFileHandle('emploi-du-temps.xlsx', {create:true}), w = await h.createWritable(); await w.write(EdtXlsx.modele()); await w.close(); })()"
    )
    await page.evaluate("window.dispatchEvent(new Event('focus'))")
    await page.wait_for_timeout(800)
    await page.evaluate("Dossier.recharger(), 0")
    await page.wait_for_timeout(900)
    resultat = await page.evaluate(
        "[Store.get('edt').jours.mardi[0].titre, Store.get('edt').source, !!document.querySelector('.fenetreDialogue')]"
    )
    verifier(
        resultat == ["Rituels du matin", "app", False],
        f"fichier Excel enregistré dans le dossier : rien n'est remplacé, rien n'est demandé : {resultat}",
    )
    await page.screenshot(path="edt_fiabilite.png")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios de fiabilité de l'emploi du temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:40")
        await page.click("#btnStart")
        await verifier_les_identifiants_des_creneaux(page)
        await verifier_deux_activites_maths(page)
        await verifier_l_activite_choisie_a_la_main(page)
        await verifier_le_retrait_d_une_seance(page)
        await verifier_le_fichier_excel_sans_remplacement(page, errs, navigateur)


asyncio.run(main())
