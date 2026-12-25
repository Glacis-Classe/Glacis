"""Cours double (20 novembre 2026) : une colonne par niveau dans l'emploi du temps — « + » d'une colonne, clic dans une
colonne, glisser d'une colonne à l'autre, ajouter ou retirer une colonne (configuration de la classe proposée) ; sur
l'Accueil, « En ce moment » en colonnes côte à côte et le widget Journée avec une colonne par niveau, sans déborder,
à 1920 × 1080 et 1366 × 768."""

import asyncio
from playwright.async_api import async_playwright
from commun import JOURNEE_DEBOUT, url, lancer, verifier

EDT = """() => { Code.exiger = async () => true;
  Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David','Emma','Félix'], horsTirage:[], niveaux:['CP','CE1'], niveau:{Emma:'CE1', 'Félix':'CE1'}});
  const j = l => l.map(([debut, fin, titre, type, icone, x]) => ({debut, fin, titre, type, icone, ...(x || {})}));
  const jour = j([['08:30','09:00','Accueil et rituels','rituel','calendrier'], ['09:00','10:00','Lecture : le son [ch]','francais','livre',{niveau:'CP', detail:'Découverte du son', avec:'CP'}],
    ['09:00','09:30','Fichier de maths p. 34','maths','nombres',{niveau:'CE1', detail:'Additions posées'}], ['09:30','10:00','Dictée de mots','francais','crayon',{niveau:'CE1', detail:'Mots de la semaine'}],
    ['10:00','10:15','Récréation','pause','soleil'], ['10:15','11:30','Mathématiques','maths','nombres'], ['11:30','13:30','Pause méridienne','pause','repas'],
    ['13:30','14:30','Questionner le monde','qlm','globe'], ['14:30','15:00','EPS','eps','ballon'], ['15:00','15:15','Récréation','pause','soleil'], ['15:15','16:30','Arts','arts','palette']]);
  const jeudi = structuredClone(jour).filter(s => s.titre !== 'Mathématiques');
  Store.set('edt', {jours:{lundi:jour, mardi:structuredClone(jour), jeudi, vendredi:structuredClone(jour)}}); Store.set('cj', {jours:{}, imports:{}, bilans:{}}); assurerIdsCreneaux(); }"""
JOUR_DE_L_EDT = "j => Store.get('edt').jours[j]"


async def ouvrir_les_colonnes(playwright):
    """Ouvre l'emploi du temps et vérifie une colonne par niveau et par jour."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await page.goto(url() + "?t=2026-11-17T09:40")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(EDT)
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(800)

    # ---------- les colonnes de l'emploi du temps ----------
    verifier(
        await page.locator("#egType .grilleVoie").count() == 8,
        "une colonne par niveau et par jour, chacune avec son « + »",
    )
    await page.click('#egType .grilleJourEntete[data-jour-semaine="mardi"] .grilleVoie[data-voie-niveau="CE1"]')
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        f"({JOUR_DE_L_EDT})('mardi').filter(s => s.titre === 'Nouvelle activité').map(s => [s.niveau, s.debut, s.fin])"
    )
    verifier(
        resultat == [["CE1", "16:30", "17:00"]],
        f"« + » de la colonne CE1 : une activité du CE1 à la fin du jour : {resultat}",
    )
    verifier(await page.evaluate("!!$('#panneauEdit #grilleTitre')"), "son panneau s'ouvre pour la nommer")
    await page.fill("#panneauEdit #grilleTitre", "Lecture offerte")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(400)
    await page.keyboard.press("Escape")
    # un clic dans un moment libre de la colonne CE1 (jeudi, 10 h 40)
    box = await page.evaluate(
        """(() => { const j = document.querySelector('#egType .grilleJour[data-jour-semaine="jeudi"]').getBoundingClientRect(), c = document.querySelector('#egType .grilleCorpsDuJour').getBoundingClientRect();
      return {x:j.left + j.width * .75, y:c.top + EdtGrille.L.y(minutesDepuisMinuit('10:40'))}; })()"""
    )
    await page.mouse.click(box["x"], box["y"])
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        f"({JOUR_DE_L_EDT})('jeudi').filter(s => s.titre === 'Nouvelle activité').map(s => s.niveau)"
    )
    verifier(resultat == ["CE1"], f"clic dans la colonne CE1 : une activité du CE1 : {resultat}")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    return navigateur, page, errs, resultat


async def verifier_une_carte_basse_a_trois_niveaux(page):
    """Vérifie qu'une activité courte laisse sa place aux trois titres : l'horaire (écrit sur l'axe) s'efface."""
    await page.evaluate(
        """(() => { const edt = structuredClone(Store.get('edt'));
      edt.jours.vendredi.push({id:'courte', debut:'17:00', fin:'17:15', titre:'Calcul mental', type:'maths', icone:'nombres',
        variantesParNiveau:{CE1:{titre:'Tables de multiplication'}, CE2:{titre:'Problèmes du jour'}}});
      Store.set('edt', edt); Preparer.rendre(); })()"""
    )
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        """(() => { const carte = [...document.querySelectorAll('#egType .grilleCarte')].find(c => c.title.startsWith('CP : Calcul'));
      const titres = [...carte.querySelectorAll('.grilleParagrapheDeTitres > span')];
      return { bulle: carte.title, basse: carte.matches('.carteSurUneLigne'), titres: titres.length,
        horaire: getComputedStyle(carte.querySelector('.grilleCarteHoraire')).display,
        place: titres.reduce((total, titre) => total + titre.clientWidth, 0) / carte.clientWidth }; })()"""
    )
    verifier(
        resultat["basse"] and resultat["titres"] == 3 and resultat["horaire"] == "none" and resultat["place"] > 0.75,
        f"carte basse à trois niveaux : les titres prennent la place de l'horaire : {resultat}",
    )
    verifier(
        resultat["bulle"].startswith("CP : Calcul mental · CE1 : Tables de multiplication · CE2 : Problèmes du jour"),
        "au survol : le titre entier de chaque niveau",
    )
    await page.evaluate(
        """(() => { const edt = structuredClone(Store.get('edt'));
      edt.jours.vendredi = edt.jours.vendredi.filter(activite => activite.id !== 'courte'); Store.set('edt', edt); Preparer.rendre(); })()"""
    )
    await page.wait_for_timeout(300)


async def verifier_glisser_vers_le_cp(page, resultat):
    """Vérifie qu'une activité du CE1 glissée dans la colonne du CP passe au CP."""
    # glisser l'activité du CE1 dans la colonne du CP
    mesures = await page.evaluate(
        """(() => { const c = [...document.querySelectorAll('#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte')].find(x => x.querySelector('.grilleCarteTitre')?.textContent === 'Lecture offerte').getBoundingClientRect(),
      j = document.querySelector('#egType .grilleJour[data-jour-semaine="mardi"]').getBoundingClientRect(); return {x:c.left + c.width * .4, y:c.top + 8, x1:j.left + j.width * .25}; })()"""
    )
    await page.mouse.move(mesures["x"], mesures["y"])
    await page.mouse.down()
    await page.mouse.move((mesures["x"] + mesures["x1"]) / 2, mesures["y"], steps=5)
    await page.mouse.move(mesures["x1"], mesures["y"], steps=5)
    await page.wait_for_timeout(80)
    await page.mouse.up()
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(f"({JOUR_DE_L_EDT})('mardi').find(s => s.titre === 'Lecture offerte')?.niveau")
    verifier(resultat == "CP", f"glissée dans la colonne du CP, elle passe au CP : {resultat}")
    # ajouter puis retirer une colonne
    await page.click("#egType [data-cols]")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('.grilleMenuColonnes button')].map(b => b.textContent.trim())"
    )
    verifier(
        "Ajouter la colonne CE2" in resultat and "Retirer la colonne CE1" in resultat,
        f"menu des colonnes : {resultat}",
    )
    await page.click('.grilleMenuColonnes [data-add="CE2"]')
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "!!document.querySelector('.fenetreDialogue.dialogueConfigurationClasse, .dialogueConfigurationClasse')"
        ),
        "la configuration de la classe est proposée",
    )
    await page.click(".dialogueConfigurationClasse [data-ok]")
    await page.wait_for_timeout(900)
    resultat = await page.evaluate(
        "[niveauxClasse(), document.querySelectorAll('#egType .grilleJourEntete[data-jour-semaine=\"lundi\"] .grilleVoie').length]"
    )
    verifier(resultat == [["CP", "CE1", "CE2"], 3], f"trois colonnes : {resultat}")
    await verifier_une_carte_basse_a_trois_niveaux(page)
    await page.click("#egType [data-cols]")
    await page.wait_for_timeout(300)
    await page.click('.grilleMenuColonnes [data-ret="CE2"]')
    await page.wait_for_timeout(500)
    await page.click(".dialogueConfigurationClasse [data-ok]")
    await page.wait_for_timeout(900)
    verifier(await page.evaluate("niveauxClasse()") == ["CP", "CE1"], "colonne retirée : la classe redevient CP-CE1")
    await page.screenshot(path="edt-colonnes.png")
    return resultat


async def verifier_accueil(navigateur, page, errs, resultat):
    """Vérifie l'Accueil de la journée, puis ferme la page."""
    # ---------- l'Accueil ----------
    for w, h in [(1920, 1080), (1366, 768)]:
        await page.set_viewport_size({"width": w, "height": h})
        await page.evaluate(EDT)
        await page.evaluate("afficherVue('journee'); rendreJournee(true)")
        await page.evaluate(JOURNEE_DEBOUT)
        await page.wait_for_timeout(900)
        resultat = await page.evaluate(
            """(() => { const c = [...document.querySelectorAll('#now .voiesDuMoment > .voieDuMoment')], n = document.querySelector('#now').getBoundingClientRect();
          return [document.querySelector('#nowTitre').textContent, c.map(x => x.querySelector('.titreDeVoie:not([aria-expanded=false]) b').textContent.trim()), c.length > 1 && c[0].getBoundingClientRect().top === c[1].getBoundingClientRect().top,
            c.every(x => x.getBoundingClientRect().bottom <= n.bottom), !!c[0].querySelector('.voieAvecEnseignant'), !!c[1].querySelector('[data-autonomie-du-niveau]')]; })()"""
        )
        verifier(
            resultat[0] == "CP · CE1"
            and resultat[1] == ["Lecture\u00a0: le son [ch]", "Dictée de mots"]
            and resultat[2]
            and resultat[3]
            and resultat[4]
            and resultat[5],
            f"{w} : « En ce moment » en deux colonnes côte à côte, qui avec l'enseignant, autonomie : {resultat}",
        )
        resultat = await page.evaluate(
            """(() => { const cellules = [...document.querySelectorAll('#rows .celluleDeLaJournee[data-niveau]')], rangee = cellules[0]?.closest('.rangeeDeLaJournee'),
            suivante = rangee?.nextElementSibling, siennes = cellules.filter(cellule => rangee.contains(cellule)), niveaux = [...document.querySelectorAll('#rows .nomsDesNiveaux .pastilleNiveau')];
          return [niveaux.map(({ textContent }) => textContent + ':' + siennes.filter(({ dataset }) => dataset.niveau === textContent).flatMap(cellule => [...cellule.querySelectorAll('.titreDActivite')]).length),
            rangee && suivante && rangee.getBoundingClientRect().bottom <= suivante.getBoundingClientRect().top + 1, siennes.every(cellule => cellule.getBoundingClientRect().bottom <= rangee.getBoundingClientRect().bottom + 1)]; })()"""
        )
        verifier(
            resultat[0] == ["CP:1", "CE1:2"] and resultat[1] and resultat[2],
            f"{w} : Journée, une colonne par niveau, rien ne déborde sur la ligne suivante : {resultat}",
        )
        await page.screenshot(path=f"accueil-niveaux-{w}.png")
    verifier(not errs, f"erreurs JS : {errs}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie les colonnes de l'emploi du temps : une par niveau et par jour, glisser une activité d'un niveau à l'autre, Accueil."""
    async with async_playwright() as playwright:
        navigateur, page, errs, resultat = await ouvrir_les_colonnes(playwright)
        resultat = await verifier_glisser_vers_le_cp(page, resultat)

        await verifier_accueil(navigateur, page, errs, resultat)


asyncio.run(main())
