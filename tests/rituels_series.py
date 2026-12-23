"""Socle commun des rituels en cartes (15 novembre 2026) : Fluence (nombre d'égalités, temps lancé avec la nouvelle série,
lignes de couleurs numérotées, plan, corrigé), Nombre du jour (questions choisies, couleur et numéro par question, minuteur,
plan avec la grande case « en lettres » et le nombre au-dessous, corrigé, widget de l'Accueil), Date du jour (fenêtre de la
date : questions choisies, couleurs, plan, corrigé), plans sans prénom, ancien réglage du calcul mental relu ; Flash Maths
(série finie, cartes numérotées, corrigé en fin de série, plan), Lecture flash (nombre de mots, temps d'affichage, fin de
série, lecture chronométrée, liste plastifiée), Mot et phrase du jour (réglure ciel, herbe, terre, minuteur de copie, plan
Seyès)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, decompte

ADRESSE = url()
ERREURS = []


def verifier(nom, condition, detail=""):
    print(("ok  " if condition else "ERR ") + nom + (f" : {detail}" if detail and not condition else ""))
    if not condition:
        ERREURS.append(nom)


CARTES = "[...document.querySelectorAll('#zoneDuRituel .rituelCartesCarte')].map(c=>({n:c.querySelector('.rituelCartesNumero')?.textContent,lg:c.style.getPropertyValue('--lg'),q:c.querySelector('.rituelCartesQuestion').textContent}))"


async def ouvrir_les_series(playwright):
    """Ouvre les rituels et vérifie les cartes de fluence."""
    navigateur = await lancer(playwright)
    page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
    page.on("pageerror", lambda e: ERREURS.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-09T09:10")
    await page.click("#btnStart")
    await page.wait_for_timeout(1200)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")

    # ----- ancien réglage du calcul mental : relu, puis rangé avec les autres -----
    await page.evaluate("ritRegler(x=>{x.calcul={n:9,minuteur:60}})")
    verifier("ancien réglage du calcul relu", await page.evaluate("RitCalcul.reglages()") == {"n": 9, "minuteur": 60})
    await page.evaluate("RitSerie.regler('calcul', s=>{s.n=10})")
    resultat = await page.evaluate("[ritPrefs().calcul, ritPrefs().series.calcul]")
    verifier("puis rangé dans series", resultat[0] is None and resultat[1] == {"n": 10, "minuteur": 60}, resultat)

    # ----- Fluence -----
    await page.evaluate(
        "ritRegler(x=>{x.onglet='calcul'}); RitProgression.modifier(c=>{c.calcFormat='fluence';c.fluDuree=60}); afficherVue('rit')"
    )
    await page.wait_for_timeout(700)
    cartes = await page.evaluate(CARTES)
    verifier(
        "Fluence : 24 égalités par défaut, numérotées",
        len(cartes) == 24 and [x["n"] for x in cartes] == [str(i) for i in range(1, 25)],
        len(cartes),
    )
    verifier(
        "Fluence : 6 colonnes, une couleur par ligne",
        await page.evaluate("$('#zoneDuRituel .rituelCartesGrille').style.gridTemplateColumns") == "repeat(6, 1fr)"
        and cartes[0]["lg"] == cartes[5]["lg"] != cartes[6]["lg"],
        [x["lg"] for x in cartes[:7]],
    )
    verifier(
        "Fluence : le temps n'est pas lancé à l'ouverture",
        "Top départ" in await page.locator("#rituelCartesChronoDemarrer").inner_text(),
    )
    return navigateur, page, resultat, cartes


async def verifier_fluence_et_nombre(page, resultat):
    """Vérifie la fluence et les questions du nombre du jour."""
    await page.select_option("#rituelNombreCartesChoix", "12")
    await page.wait_for_timeout(600)
    verifier("Fluence : 12 égalités", await page.locator("#zoneDuRituel .rituelCartesCarte").count() == 12)
    await page.click("#rcNouv")
    await page.wait_for_timeout(900)
    chrono = await page.evaluate(
        "[$('#rituelCartesChronoDemarrer').textContent, $('#rituelCartesChronoTemps').textContent]"
    )
    verifier("Fluence : nouvelle série, le temps part", "Arrêter" in chrono[0] and decompte(chrono[1], 60), chrono)
    verifier("Fluence : clé de série avec le nombre", await page.evaluate("RitFluence.cle().endsWith('|12')"))
    await page.evaluate(
        'document.querySelector(\'.rpPal [data-pal="etaye"], .rituelPalier [data-pal="etaye"]\').click()'
    )
    await page.wait_for_timeout(600)
    verifier("Fluence avec aide : la moitié", await page.locator("#zoneDuRituel .rituelCartesCarte").count() == 6)
    await page.evaluate("document.querySelector('.rituelPalier [data-pal=\"attendu\"]').click()")
    await page.wait_for_timeout(500)
    verifier("Fluence : bouton Plan", await page.locator("#rcPlan").count() == 1)
    # le plan imprimable de la fluence : 24 cases en 6 colonnes, sans prénom
    resultat_fluence = await page.evaluate(
        "(()=>{const f=RitSerie.planGrille('Fluence',24,false);return [(f.html.match(/class=\"planCelluleNumerotee\"/g)||[]).length, f.html.includes('--c:6'), /Prénom/.test(f.html), f.titre]})()"
    )
    verifier(
        "Fluence : plan de 24 cases en 6 colonnes, sans prénom",
        resultat_fluence == [24, True, False, "Fluence · plan à plastifier"],
        resultat_fluence,
    )
    await page.click("#rcCor")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[[...document.querySelectorAll('.seanceCorrigeCarte b')].map(b=>b.textContent), RitCartes.etatSerie ? 1 : 0]"
    )
    verifier(
        "Fluence : corrigé, le nombre manquant seul",
        len(resultat[0]) == 12 and all(x.strip().lstrip("-").isdigit() for x in resultat[0]),
        resultat,
    )
    await page.click("#seanceCorrigeBouton")
    await page.wait_for_timeout(300)
    await page.evaluate("RitProgression.modifier(c=>{c.calcFormat='calcul'})")
    return resultat, resultat_fluence


async def verifier_nombre_du_jour(page, cartes):
    """Vérifie le nombre du jour : questions de la période, une couleur chacune."""
    # ----- Nombre du jour -----
    await page.evaluate(
        "ritRegler(x=>{x.onglet='nombre';x.sourceDuNombre='choisi';x.nombreChoisi='27'}); RitMemo.oublier('nombre'); afficherVue('rit'); Rituels.rendre()"
    )
    await page.wait_for_timeout(700)
    cartes = await page.evaluate(CARTES)
    verifier(
        "Nombre : questions de la période, une couleur chacune",
        len(cartes) >= 2 and len({x["lg"] for x in cartes}) == len(cartes) and cartes[0]["n"] == "1",
        cartes,
    )
    await page.click("#rituelQuestionsBouton")
    await page.wait_for_timeout(500)
    cases = await page.evaluate(
        "[...document.querySelectorAll('[data-question-active]')].map(x=>[x.dataset.questionActive,x.checked])"
    )
    verifier(
        "Nombre : choix parmi toutes les questions du niveau",
        len(cases) >= 6 and any(not x[1] for x in cases),
        cases,
    )
    await page.evaluate(
        "document.querySelectorAll('[data-question-active]').forEach(x=>{x.checked=['lettres','avap','pm10','du'].includes(x.dataset.questionActive)})"
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(600)
    cartes = await page.evaluate(CARTES)
    verifier(
        "Nombre : questions choisies, dans l'ordre",
        [x["q"] for x in cartes]
        == ["Écris-le en lettres", "Le nombre d'avant, le nombre d'après", "Dizaines et unités", "+ 10 et − 10"],
        cartes,
    )
    verifier(
        "Nombre : choix gardé pour le niveau",
        await page.evaluate("RitSerie.reglages('nombre').questions.CP.length") == 4,
    )
    await page.evaluate("ritRegler(x=>{x.nombreChoisi='7'}); RitMemo.oublier('nombre'); Rituels.rendre()")
    await page.wait_for_timeout(500)
    cartes = await page.evaluate(CARTES)
    verifier(
        "Nombre : une question qui ne va pas (+ 10 sous 10) garde les numéros",
        [x["n"] for x in cartes] == ["1", "2", "3"],
        cartes,
    )
    return cartes


async def verifier_minuteur_du_nombre(page, cartes, resultat_fluence):
    """Vérifie le minuteur avec le nouveau nombre."""
    await page.select_option("#rituelMinuteurChoix", "30")
    await page.wait_for_timeout(200)
    await page.click("#rcNouv")
    await page.wait_for_timeout(800)
    verifier(
        "Nombre : minuteur avec le nouveau nombre",
        "Arrêter" in (await page.evaluate("$('#rituelCartesChronoDemarrer')?.textContent || ''")),
    )
    resultat_fluence = await page.evaluate(
        "(()=>{window.__sansImpression=true;const ctx=RitProgression.contexte();const e=RitNombre.questions(ctx).map(k=>({question:RitNombre.libelle(k),cases:NB_CASES[k]}));const f=RitSerie.planEncadres('Nombre du jour',e,'Le nombre du jour',false);return [(f.html.match(/class=\"planExercice\"/g)||[]).length, f.html.includes('planCentre'), f.html.includes('>avant<'), /Prénom/.test(f.html), f.page, /undefined/.test(f.html)]})()"
    )
    verifier(
        "Nombre : plan, un encadré par question, la case du nombre",
        resultat_fluence == [4, True, True, False, "A4 landscape", False],
        resultat_fluence,
    )
    # la disposition du plan imprimable : « en lettres » sur deux colonnes, le nombre du jour au-dessous
    donnees = await page.evaluate(
        "(()=>{const ctx=RitProgression.contexte();const e=RitNombre.encadres(ctx,false);const d=RitSerie.disposition(e,'Le nombre du jour');const f=RitSerie.planEncadres('Nombre du jour',e,'Le nombre du jour',false);return [d.cases.map(c=>c.type==='centre'?'centre':c.x.question).slice(0,3), f.html.includes('grid-column:span 2'), d.lignes]})()"
    )
    verifier(
        "Nombre : « en lettres » sur deux colonnes, le nombre du jour au-dessous",
        donnees[0] == ["Écris-le en lettres", "Le nombre d'avant, le nombre d'après", "centre"]
        and donnees[1]
        and donnees[2] == 2,
        donnees,
    )
    await page.click("#rcCor")
    await page.wait_for_timeout(400)
    correction = await page.evaluate(
        "[$('.seanceCorrigeCentre b')?.textContent, [...document.querySelectorAll('.seanceCorrigeEnonce')].map(e=>e.innerText.replace(/\\s+/g,' ').trim())]"
    )
    verifier(
        "Nombre : corrigé du plan au tableau, réponses seules",
        correction[0] == "7"
        and correction[1][0].startswith("1 Écris-le en lettres sept")
        and "6" in correction[1][1]
        and "8" in correction[1][1]
        and "—" in correction[1][3],
        correction,
    )
    await page.click("#seanceCorrigeBouton")
    await page.wait_for_timeout(400)
    verifier("Nombre : retour aux cartes", await page.locator("#zoneDuRituel .rituelCartesCarte").count() == 3)
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'nombre', x:1, y:1, taille:'grand'}]}; Store.set('prefs', p); afficherVue('journee'); Widgets.dessiner(); })()"
    )
    await page.wait_for_timeout(800)
    w = await page.evaluate(
        "[...document.querySelectorAll('.questionsNombre .carteQuestion')].map(q=>q.style.getPropertyValue('--lg'))"
    )
    verifier(
        "widget Nombre du jour : mêmes couleurs",
        w and w[0] == cartes[0]["lg"] and len(w) == len(cartes),
        [w, [x["lg"] for x in cartes]],
    )
    return resultat_fluence, donnees


async def verifier_date_du_jour(page, resultat, resultat_fluence, donnees):
    """Vérifie la date du jour : questions numérotées, une couleur chacune."""
    # ----- Date du jour (fenêtre de la date) -----
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.click("#date")
    await page.wait_for_timeout(600)
    donnees = await page.evaluate(
        "[...document.querySelectorAll('.rituelDateCarte')].map(c=>[c.querySelector('.rituelDateNumero').textContent, c.style.getPropertyValue('--lg')])"
    )
    verifier(
        "Date : questions numérotées, une couleur chacune",
        len(donnees) == 5
        and [x[0] for x in donnees] == ["1", "2", "3", "4", "5"]
        and len({x[1] for x in donnees}) == 5,
        donnees,
    )
    await page.click("#rituelDateQuestions")
    await page.wait_for_timeout(500)
    await page.evaluate(
        "document.querySelectorAll('[data-question-active]').forEach(x=>{x.checked=['auj','chiffres','saison'].includes(x.dataset.questionActive)})"
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(700)
    donnees = await page.evaluate("[...document.querySelectorAll('.rituelDateCarte span')].map(s=>s.textContent)")
    verifier(
        "Date : questions choisies, la fenêtre se rouvre",
        donnees == ["Aujourd'hui, nous sommes…", "Quelle saison ?", "La date en chiffres"],
        donnees,
    )
    resultat_fluence = await page.evaluate(
        "(()=>{const f=RitSerie.planEncadres('Date du jour',RitDate.questions('CP').map(k=>({question:esc(RitDate.libelle(k)),cases:DATE_CASES[k]})),null,true,'CP');return [(f.html.match(/class=\"planExercice\"/g)||[]).length, f.html.includes('>année<'), f.page, /Prénom/.test(f.html), /undefined/.test(f.html)]})()"
    )
    verifier(
        "Date : plan, un encadré par question, deux par feuille",
        resultat_fluence == [6, True, "A4 portrait", False, False],
        resultat_fluence,
    )
    verifier("Date : boutons Questions et Plan", await page.locator("#rituelDatePlan").count() == 1)
    await page.click("#rituelDateCorrige")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#rituelDateCartes .seanceCorrigeEnonce')].map(e=>e.innerText.replace(/\\s+/g,' ').trim())"
    )
    verifier(
        "Date : corrigé dans la fenêtre",
        len(resultat) == 3 and "lundi" in resultat[0] and "2026" in resultat[0] and "09" in resultat[2],
        resultat,
    )
    await page.click("#seanceCorrigeBouton")
    await page.wait_for_timeout(300)
    verifier("Date : retour aux questions", await page.locator(".rituelDateCarte").count() == 3)
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    return resultat, resultat_fluence


async def verifier_flash_maths(page, resultat, resultat_fluence):
    """Vérifie Flash Maths : série de 6, carte 2 numérotée."""
    # ----- Flash Maths -----
    await page.evaluate(
        "ritRegler(x=>{x.onglet='flash'}); afficherVue('rit'); Rituels.rendre(); document.querySelectorAll('.toast').forEach(t=>t.remove())"
    )
    await page.wait_for_timeout(500)
    verifier(
        "Flash : 8 cartes par défaut", "série de 8 cartes" in await page.locator("#emplacementCarteFlash").inner_text()
    )
    await page.select_option("#rituelNombreCartesChoix", "6")
    await page.wait_for_timeout(400)
    await page.click("#flSuiv")
    await page.click("#flSuiv")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[Rituels.flash.rangCarte, Rituels.flash.serie.length, $('#flashCompteur').textContent, $('#emplacementCarteFlash .numeroFlash').textContent, $('#emplacementCarteFlash').style.getPropertyValue('--lg')]"
    )
    verifier(
        "Flash : série de 6, carte 2 numérotée, couleur de sa ligne",
        resultat[:4] == [1, 6, "Carte 2 / 6", "2"] and resultat[4],
        resultat,
    )
    for _ in range(5):
        await page.click("#flSuiv")
        await page.wait_for_timeout(80)
    resultat = await page.evaluate(
        "[Rituels.flash.phase, [...document.querySelectorAll('#emplacementCarteFlash .seanceCorrigeCarte b')].map(b=>b.textContent), Rituels.flash.serie.map(x=>String(x.n)), $('#flSuiv').textContent]"
    )
    verifier(
        "Flash : fin de série, corrigé des 6 nombres",
        resultat[0] == "fin" and resultat[1] == resultat[2] and "Nouvelle série" in resultat[3],
        resultat,
    )
    await page.click("#flSuiv")
    await page.wait_for_timeout(200)
    verifier(
        "Flash : nouvelle série",
        await page.evaluate("[Rituels.flash.rangCarte, Rituels.flash.phase]") == [0, "montre"],
    )
    resultat_fluence = await page.evaluate(
        "(()=>{const f=RitSerie.planGrille('Flash Maths',6,false);return [(f.html.match(/class=\"planCelluleNumerotee\"/g)||[]).length, /Prénom/.test(f.html)]})()"
    )
    verifier("Flash : plan de 6 cases", resultat_fluence == [6, False], resultat_fluence)
    seances = await page.evaluate(
        "(()=>{const d=RitSeances.donnees();RitSeances.valider(JSON.parse(JSON.stringify(d)));return [d.flash.serie.length,d.flash.rangCarte]})()"
    )
    verifier("Flash : la série est gardée dans une séance enregistrée", seances == [6, 0], seances)
    return resultat, resultat_fluence


async def verifier_lecture_flash(page, resultat, resultat_fluence):
    """Vérifie la lecture flash."""
    # ----- Lecture flash -----
    await page.evaluate("ritRegler(x=>{x.onglet='lecture'}); Rituels.rendre()")
    await page.wait_for_timeout(500)
    await page.select_option("#rituelNombreCartesChoix", "6")
    await page.select_option("#lectureFlashDuree", "2")
    await page.wait_for_timeout(400)
    verifier("Lecture : temps d'affichage choisi", await page.evaluate("RitLecture.duree()") == 2000)
    for _ in range(7):
        await page.click("#lfS")
        await page.wait_for_timeout(80)
    resultat = await page.evaluate(
        "[RitLecture.phase, document.querySelectorAll('#lectureFlashCarteZone .seanceCorrigeCarte').length, $('#lectureFlashCompteur').textContent]"
    )
    verifier(
        "Lecture : série de 6 mots, puis toute la série à relire",
        resultat == ["fin", 6, "Série terminée"],
        resultat,
    )
    await page.click("#lectureFlashChrono")
    await page.wait_for_timeout(300)
    await page.click("#lectureChronoDemarrer")
    await page.wait_for_timeout(500)
    await page.click("[data-mot-lu='9']")
    await page.wait_for_timeout(150)
    resultat = await page.evaluate(
        "[$('#lectureChronoCompteMots').textContent, !!$('.rituelChronoTemps'), document.querySelectorAll('.lectureChronoLigne').length >= 10, document.querySelectorAll('.lectureChronoLigne button.lectureMotPrononce').length]"
    )
    verifier("Lecture chronométrée : minuteur, mots lus comptés", resultat == ["9 mots lus", True, True, 9], resultat)
    resultat_fluence = await page.evaluate(
        "(()=>{const f=RitSerie.planListe('Lecture de mots',RitLecture.liste(),4);return [(f.html.match(/class=\"planLigneCouleur\"/g)||[]).length, Math.ceil(RitLecture.liste().length/4), /Prénom/.test(f.html)]})()"
    )
    verifier(
        "Lecture : liste plastifiée en lignes",
        resultat_fluence[0] == resultat_fluence[1] and not resultat_fluence[2],
        resultat_fluence,
    )
    await page.click("#lectureChronoRevenir")
    await page.wait_for_timeout(300)
    return resultat, resultat_fluence


async def verifier_mot_et_phrase_du_jour(navigateur, page, resultat, resultat_fluence):
    """Vérifie le mot et la phrase du jour."""
    # ----- Mot et phrase du jour -----
    await page.evaluate(
        "ritRegler(x=>{x.onglet='mot'}); const j=structuredClone(jour()); j.rituel={mot:'le lapin', phrase:'Le lapin a vu la tortue.'}; Store.set(Store.cleJour(), j); Rituels.rendre()"
    )
    await page.wait_for_timeout(1000)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#motMot svg rect').length, [...document.querySelectorAll('#motMot svg rect')].map(x=>x.getAttribute('fill')).slice(0,3)]"
    )
    verifier(
        "Mot : réglure ciel, herbe, terre",
        resultat[0] == 3 and resultat[1] == ["#dcebff", "#dbf3e0", "#f3e4d2"],
        resultat,
    )
    await page.uncheck("#motCouleursReglure")
    await page.wait_for_timeout(700)
    verifier(
        "Mot : sans les couleurs", await page.evaluate("document.querySelectorAll('#motMot svg rect').length") == 0
    )
    await page.check("#motCouleursReglure")
    await page.wait_for_timeout(500)
    await page.select_option("#motTempsCopie", "60")
    await page.click("#motMinuteurCopie")
    await page.wait_for_timeout(500)
    verifier(
        "Mot : minuteur de copie",
        decompte(await page.evaluate("$('#motChronometreZone .rituelChronoTemps')?.textContent"), 60),
    )
    resultat_fluence = await page.evaluate(
        "(()=>{const f=RitSerie.planSeyes('Mot et phrase du jour',[['Mot du jour',1],['Phrase du jour',2]],true);return [(f.html.match(/<svg/g)||[]).length, (f.html.match(/#dbf3e0/g)||[]).length, f.page, /Prénom/.test(f.html)]})()"
    )
    verifier(
        "Mot : plan Seyès agrandi, 1 + 2 lignes en couleurs",
        resultat_fluence == [2, 3, "A4 landscape", False],
        resultat_fluence,
    )
    print("erreurs:", ERREURS or "aucune")
    await navigateur.close()


async def main():
    """Vérifie les séries des rituels : fluence, nombre du jour, date, flash maths, lecture flash, mot et phrase du jour."""
    async with async_playwright() as playwright:
        navigateur, page, resultat, cartes = await ouvrir_les_series(playwright)
        resultat, resultat_fluence = await verifier_fluence_et_nombre(page, resultat)

        cartes = await verifier_nombre_du_jour(page, cartes)
        resultat_fluence, donnees = await verifier_minuteur_du_nombre(page, cartes, resultat_fluence)

        resultat, resultat_fluence = await verifier_date_du_jour(page, resultat, resultat_fluence, donnees)

        resultat, resultat_fluence = await verifier_flash_maths(page, resultat, resultat_fluence)

        resultat, resultat_fluence = await verifier_lecture_flash(page, resultat, resultat_fluence)

        await verifier_mot_et_phrase_du_jour(navigateur, page, resultat, resultat_fluence)


asyncio.run(main())
