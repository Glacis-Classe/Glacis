"""« Le jour » et le widget « Journée » de l'Accueil harmonisés avec la grille de Préparer : mêmes cartes (teinte et liseré de la matière, horaire à côté du titre, pauses en bandes rayées, activité en cours
entourée) ; même vocabulaire (Description, Séance du jour, Matériel, Documents joints) ; pictogrammes dessinés, plus
d'émojis ; « Le jour » se modifie par le panneau commun de la grille (titre, séance du jour, ajout, retrait, Annuler) ;
La semaine : la séance du jour dans le même panneau ; l'emploi du temps garde le rituel rattaché ; 1366 × 768 ; remplaçant.
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

DATE_JS = "new Date(2026,10,12)"
EMOJI = "x => /\\p{Extended_Pictographic}/u.test(x?.textContent || '')"


async def page(navigateur, adresse, moment, w=1920, h=1080):
    """Ouvre Glacis à l'adresse et à l'heure données et rend l'onglet et la liste des erreurs."""
    onglet = await (await navigateur.new_context(viewport={"width": w, "height": h})).new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.goto(adresse + "?t=" + moment)
    await onglet.wait_for_timeout(600)
    if await onglet.locator("#btnStart").count():
        await onglet.click("#btnStart")
        await onglet.wait_for_timeout(600)
    await onglet.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await onglet.wait_for_timeout(400)
    await onglet.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); Code.exiger = async () => true"
    )
    return onglet, errs


async def ouvrir_la_journee(playwright):
    """Ouvre la journée à 10 h 40 le 12 novembre et vérifie son état de départ."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    onglet, errs = await page(navigateur, url(), "2026-11-12T10:40")

    # ---------- Accueil : les cartes de la grille ----------
    await onglet.evaluate("afficherVue('journee'); rendreJournee(true)")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        """(() => { const cellules = [...document.querySelectorAll('#rows .celluleDeLaJournee')], style = element => getComputedStyle(element),
        estPause = cellule => cellule.classList.contains('pause'), activites = cellules.filter(cellule => !estPause(cellule)), pauses = cellules.filter(estPause), enCours = $('#rows .enCours');
      return [new Set(activites.map(cellule => style(cellule).backgroundColor)).size > 1, activites.every(cellule => cellule.style.getPropertyValue('--c')), activites.every(cellule => cellule.querySelector('.dureeDActivite').textContent.endsWith(' min')),
        enCours.querySelector('.ouvrirLaCellule').title.split(' · ')[0], pauses.length > 0 && pauses.every(cellule => style(cellule).backgroundImage.includes('repeating-linear-gradient')), style(enCours).boxShadow.includes('0px 0px 0px 3px')]; })()"""
    )
    verifier(
        resultat == [True, True, True, "10 h 30 – 11 h 00", True, True],
        f"Accueil : cartes teintées, durée au bout, pauses rayées, activité en cours entourée : {resultat}",
    )
    await onglet.screenshot(path="harmonisation_accueil.png")

    # ---------- Le jour : mêmes cartes, même vocabulaire, plus d'émojis ----------
    await onglet.evaluate(f"Preparer.ouvrir('jour', {DATE_JS})")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        f"""(() => {{ const sl = planComplet({DATE_JS}), z = $('#apresClassePreparation'), cartes = [...z.querySelectorAll('.ligneJour.ligneDePreparation')], c2 = z.querySelector('.ligneJour[data-rang-creneau="2"]');
      return [cartes.length > 10 && cartes.every(x => x.style.getPropertyValue('--c')), (c2.querySelector('.journeeDetail')?.textContent ?? '') === sl[2].detail, c2.querySelector('.creneauPlage').textContent,
        c2.querySelector('.journeeContenu').placeholder, c2.querySelector('.journeeMateriel').placeholder, ({EMOJI})(z), z.querySelector('.ressourceAjouter .small')?.textContent.trim(),
        getComputedStyle(z.querySelector('.ligneJour.journeePause')).backgroundImage.includes('repeating-linear-gradient'), ({EMOJI})($('#ppBar') || document.querySelector('.ppBarre') || $('#preparerWord').parentElement)]; }})()"""
    )
    verifier(
        resultat
        == [
            True,
            True,
            "9 h 00 – 9 h 40",
            "Séance du jour : ce que je fais ce jour-là",
            "Matériel à préparer",
            False,
            "Documents joints :",
            True,
            False,
        ],
        f"Le jour : cartes de la grille, description, Séance du jour, Matériel, Documents joints, pas de zones à part ni d'émojis : {resultat}",
    )
    await onglet.screenshot(path="harmonisation_jour.png")
    return navigateur, onglet, errs, resultat


async def verifier_panneau_commun(onglet, resultat):
    """Vérifie le panneau commun de la journée."""
    # ---------- le panneau commun ----------
    await onglet.click('#apresClassePreparation .ligneJour[data-rang-creneau="2"] .journeeTitre')
    await onglet.wait_for_timeout(400)
    resultat = await onglet.evaluate(
        "[$('#panneauEdit .grillePanneauEntete b')?.textContent, !!$('#panneauEdit #grilleSeanceDuJour'), !!$('#panneauEdit #grilleMateriel'), !!$('#panneauEdit #grilleDescription'), $('#apresClassePreparation .ligneJour.elementChoisi')?.dataset.rangCreneau]"
    )
    verifier(
        resultat == ["Jeudi 12 · 9 h 00 – 9 h 40", True, True, True, "2"],
        f"un clic sur la carte ouvre le panneau de la grille, avec la séance du jour : {resultat}",
    )
    await onglet.fill("#panneauEdit #grilleSeanceDuJour", "Son [on] : piano, combinatoire")
    await onglet.press("#panneauEdit #grilleSeanceDuJour", "Tab")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        f"[planComplet({DATE_JS})[2].contenu, $('#apresClassePreparation .ligneJour[data-rang-creneau=\"2\"] .journeeContenu').value, !!$('#panneauEdit'), $('#apresClassePreparation .ligneJour.elementChoisi')?.dataset.rangCreneau, Store.get('edt').jours.jeudi[2].contenu || null]"
    )
    verifier(
        resultat == ["Son [on] : piano, combinatoire", "Son [on] : piano, combinatoire", True, "2", None],
        f"séance du jour écrite dans le panneau : sur la carte, pas dans l'emploi du temps ; le panneau reste ouvert : {resultat}",
    )
    await onglet.click("#panneauEdit #grilleLieu")
    await onglet.keyboard.type("Cour")
    await onglet.click("#panneauEdit #grilleIntervenant", delay=80)
    await onglet.keyboard.type("Zoé")
    resultat = await onglet.evaluate(
        "[document.activeElement.id, $('#grilleLieu').value, $('#grilleIntervenant').value]"
    )
    verifier(
        resultat == ["grilleIntervenant", "Cour", "Zoé"],
        f"du lieu à l'intervenant : le curseur suit : {resultat}",
    )
    await onglet.fill("#panneauEdit #grilleTitre", "Atelier Lecture")
    await onglet.press("#panneauEdit #grilleTitre", "Enter")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        f"[planComplet({DATE_JS})[2].titre, $('#apresClassePreparation .ligneJour[data-rang-creneau=\"2\"] .creneauTitre').textContent, Store.get('edt').jours.jeudi[2].titre]"
    )
    verifier(
        resultat == ["Atelier Lecture", "Atelier Lecture", "Lecture"],
        f"titre changé pour ce jour seulement : {resultat}",
    )
    await onglet.click('#apresClassePreparation .ligneJour[data-rang-creneau="3"] .journeeContenu')
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.evaluate("$('#panneauEdit .grillePanneauEntete b')?.textContent") == "Jeudi 12 · 9 h 00 – 9 h 40",
        "un clic dans un champ n'ouvre pas une autre activité",
    )
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(200)
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.evaluate("!$('#panneauEdit') && !$('#apresClassePreparation .ligneJour.elementChoisi')"),
        "Échap ferme le panneau",
    )
    return resultat


async def verifier_ajouter_une_activite(onglet, resultat):
    """Vérifie qu'en ajoutant une activité le panneau s'ouvre sur son titre."""
    # ajouter une activité : le panneau s'ouvre sur son titre
    nombre_avant = await onglet.evaluate(f"planComplet({DATE_JS}).length")
    await onglet.click("#apresClassePreparation [data-add]")
    await onglet.wait_for_timeout(700)
    verifier(
        await onglet.evaluate("[!!$('#panneauEdit'), document.activeElement?.id]") == [True, "grilleTitre"],
        "nouvelle activité : le panneau s'ouvre sur son titre",
    )
    await onglet.keyboard.type("Chorale")
    await onglet.keyboard.press("Enter")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(f"(l => [l.length, l.at(-1).titre, l.at(-1).type])(planComplet({DATE_JS}))")
    verifier(
        resultat == [nombre_avant + 1, "Chorale", "musique"],
        f"nouvelle activité nommée, matière devinée : {resultat}",
    )
    # retirer par le panneau, puis Annuler
    await onglet.click("#panneauEdit [data-retirer-creneau]")
    await onglet.wait_for_timeout(600)
    verifier(
        await onglet.evaluate(f"[planComplet({DATE_JS}).length, !!$('#panneauEdit')]") == [nombre_avant, False],
        "retirée par le panneau",
    )
    await onglet.click("#ppAnnuler")
    await onglet.wait_for_timeout(600)
    verifier(await onglet.evaluate(f"planComplet({DATE_JS}).at(-1).titre") == "Chorale", "Annuler la remet")

    # le panneau change de jour avec Le jour ; il se ferme en changeant d'onglet
    await onglet.click('#apresClassePreparation .ligneJour[data-rang-creneau="0"] .journeeTitre')
    await onglet.wait_for_timeout(300)
    await onglet.click('#apresClassePreparation [data-jour-preparation="1"]')
    await onglet.wait_for_timeout(700)
    verifier(await onglet.evaluate("!$('#panneauEdit')"), "jour suivant : le panneau du jeudi se ferme")

    # joindre : pictogrammes dessinés
    await onglet.click('#apresClassePreparation .ligneJour[data-rang-creneau="2"] .journeeTitre')
    await onglet.wait_for_timeout(300)
    await onglet.click("#panneauEdit [data-joindre]")
    await onglet.wait_for_timeout(300)
    resultat = await onglet.evaluate(
        f"[document.querySelectorAll('.fenetreEditionCreneau [data-ressource-a-ajouter] svg').length, ({EMOJI})($('.fenetreEditionCreneau'))]"
    )
    verifier(
        resultat == [5, False],
        f"« Joindre » : pictogrammes dessinés (consignes, document, site, séance et fiche de préparation depuis le 12 novembre 2026) : {resultat}",
    )
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(150)
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(150)
    return resultat


async def verifier_la_semaine(navigateur, onglet, errs, resultat):
    """Vérifie La semaine : la séance du jour dans le même panneau et les pictogrammes."""
    # ---------- La semaine : la séance du jour dans le même panneau ; pictogrammes ----------
    await onglet.evaluate(f"Preparer.ouvrir('semaine', {DATE_JS})")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        f"[({EMOJI})($('.preparerSemaineEntete')), document.querySelectorAll('.grilleOutilsDuJour .btn svg').length >= 12, ({EMOJI})($('.grilleSemaine .grilleEnteteDesJours'))]"
    )
    verifier(resultat == [False, True, False], f"La semaine : légende et boutons des jours dessinés : {resultat}")
    await onglet.click('#egSem .grilleJour[data-date-jour="2026-11-12"] .grilleCarte[data-carte-rang="2"]')
    await onglet.wait_for_timeout(400)
    resultat = await onglet.evaluate(
        "[$('#panneauEdit #grilleSeanceDuJour')?.value, !!$('#panneauEdit .grilleContenuDocument')]"
    )
    verifier(
        resultat == ["Son [on] : piano, combinatoire", False],
        f"La semaine : « Séance du jour » à écrire dans le panneau : {resultat}",
    )
    await onglet.fill("#panneauEdit #grilleSeanceDuJour", "Son [on] : lecture de syllabes")
    await onglet.press("#panneauEdit #grilleSeanceDuJour", "Tab")
    await onglet.wait_for_timeout(700)
    verifier(
        await onglet.evaluate(f"planComplet({DATE_JS})[2].contenu") == "Son [on] : lecture de syllabes",
        "séance du jour modifiée depuis La semaine",
    )
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(200)

    # ---------- Emploi du temps : pas de séance du jour ; le rituel rattaché reste ----------
    await onglet.evaluate("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(700)
    await onglet.click('#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte[data-carte-rang="0"]')
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("[!!$('#panneauEdit #grilleSeanceDuJour'), !!$('#panneauEdit #grilleRituelRattache')]")
        == [False, True],
        "emploi du temps : pas de séance du jour, rituel rattaché",
    )
    await onglet.keyboard.press("Escape")
    print("erreurs:", errs or "aucune")
    await onglet.close()

    # ---------- 1366 × 768 ----------
    onglet, errs = await page(navigateur, url(), "2026-11-12T10:40", 1366, 768)
    await onglet.evaluate(f"Preparer.ouvrir('jour', {DATE_JS})")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        "[document.documentElement.scrollWidth <= innerWidth, (c => c.scrollWidth <= c.clientWidth + 1)($('#apresClassePreparation .ligneJour.ligneDePreparation .journeeTexte'))]"
    )
    verifier(resultat == [True, True], f"1366 × 768 : rien ne déborde : {resultat}")
    await onglet.screenshot(path="harmonisation_jour_1366.png")
    print("erreurs 1366:", errs or "aucune")
    await onglet.close()

    # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : partie retirée, code gardé dans l'historique Git
    await navigateur.close()


async def main():
    """Vérifie le panneau commun de la journée : ouverture, ajout d'une activité, et la séance du jour dans La semaine."""
    async with async_playwright() as playwright:
        navigateur, onglet, errs, resultat = await ouvrir_la_journee(playwright)

        resultat = await verifier_panneau_commun(onglet, resultat)

        resultat = await verifier_ajouter_une_activite(onglet, resultat)

        await verifier_la_semaine(navigateur, onglet, errs, resultat)


asyncio.run(main())
