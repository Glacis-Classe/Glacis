"""Avec l'enseignant ou en autonomie : réglé dans l'emploi du temps, changé un jour préparé (étape par étape), repris par la
carte « En ce moment » (le relais, l'icône d'une étape), par « Le jour », par le cahier journal Word et par Excel."""

import asyncio
from playwright.async_api import async_playwright
from commun import lancer, url, verifier

# séances inventées : une lecture commune, avec le travail à part des CE1, puis deux dictées des CE1 pendant l'écriture des CP
PLAN = """niveaux => {
  Store.set('eleves', { ...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé'], horsTirage: [], niveaux, niveau: {} });
  const activite = (debut, fin, titre, plus = {}) => ({ debut, fin, titre, type: 'francais', icone: 'livre', ...plus });
  const plan = [
    activite('08:30', '09:00', 'Accueil', { type: 'rituel', icone: 'calendrier' }),
    activite('09:00', '10:00', 'Lecture', { contenu: '1. Découverte (30 min)\\n2. Manuel (30 min)',
      variantesParNiveau: { CE1: { titre: 'Lecture', contenu: '1. Relire (30 min)\\n2. Questions (30 min)' } } }),
    activite('10:00', '10:40', 'Écriture', { niveau: 'CP' }),
    activite('10:00', '10:20', 'Dictée', { niveau: 'CE1' }),
    activite('10:20', '10:40', 'Copie', { niveau: 'CE1' }),
  ];
  const jours = {}; for (const jour of ['lundi', 'mardi', 'jeudi', 'vendredi']) jours[jour] = structuredClone(plan);
  Store.set('edt', { jours }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux();
  Widgets.enregistrer([{ type: 'maintenant', x: 1, y: 1, taille: 'grand' }]); Widgets.dessiner(); rendreJournee(true); }"""
# le même réglage que celui du panneau : l'enseignant commence avec les CP, le relais est à la moitié
REGLER = """titre => { const edt = structuredClone(Store.get('edt'));
  for (const jour of Object.values(edt.jours)) for (const activite of jour) if (activite.titre === titre)
    activite.enseignant = { CP: [{ avec: true, jusqua: 30 }, { avec: false }], CE1: [{ avec: false, jusqua: 30 }, { avec: true }] };
  Store.set('edt', edt); rendreJournee(true); }"""
ENSEIGNANT = """([titre, jour]) => (jour ? Store.get('cj').jours[jour]?.plan : Store.get('edt').jours.jeudi).find(activite => activite.titre === titre)?.enseignant ?? null"""
OCTETS = """async b => { const u = new Uint8Array(await b.arrayBuffer()); return u.buffer; }"""


async def ouvrir(navigateur, erreurs, quand="09:10", niveaux=("CP", "CE1")):
    """Ouvre Glacis à l'heure donnée, avec cette classe."""
    page = await (await navigateur.new_context(viewport={"width": 1366, "height": 900})).new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(f"{url()}?t=2026-11-05T{quand}")
    await page.click("#btnStart")
    await page.wait_for_timeout(500)
    await page.evaluate(PLAN, list(niveaux))
    await page.wait_for_timeout(300)
    return page


async def ouvrir_le_panneau(page, vue, titre):
    """Préparer, dans cette vue, le panneau de l'activité du jeudi."""
    await page.evaluate(f"Preparer.ouvrir('{vue}', new Date(2026, 10, 5))")
    await page.wait_for_timeout(500)
    jeudi = ':is([data-jour-semaine="jeudi"], [data-date-jour="2026-11-05"])'
    await page.click(f'.grilleJour{jeudi} .grilleCarte:has-text("{titre}")', position={"x": 40, "y": 12})
    await page.wait_for_selector("#panneauEdit .rangeeDePresence")


async def regler_dans_l_emploi_du_temps(navigateur, erreurs):
    """Un premier relais pour les CP répond aussi pour les CE1 ; il se déplace au clavier ; la grille le montre."""
    page = await ouvrir(navigateur, erreurs)
    await ouvrir_le_panneau(page, "type", "Lecture")
    await page.click('#panneauEdit [data-ajouter-relais="0"]')
    await page.wait_for_timeout(300)
    regle = await page.evaluate(ENSEIGNANT, ["Lecture", None])
    attendu = {
        "CP": [{"avec": True, "jusqua": 30}, {"avec": False}],
        "CE1": [{"avec": False, "jusqua": 30}, {"avec": True}],
    }
    verifier(regle == attendu, f"premier relais : les deux niveaux répondent : {regle}")
    await page.focus('#panneauEdit [data-relais="0|0"]')
    await page.keyboard.press("ArrowLeft")
    await page.wait_for_timeout(300)
    regle = await page.evaluate(ENSEIGNANT, ["Lecture", None])
    verifier(regle["CP"][0]["jusqua"] == 25, f"le relais se déplace de cinq minutes au clavier : {regle}")
    phrase = (await page.evaluate("$('#panneauEdit').textContent")).replace("\u00a0", " ")
    verifier(
        "Deux niveaux en même temps" in phrase or "L'enseignant est avec les CP jusqu'à 9 h 25" in phrase, phrase[-300:]
    )
    verifier(await page.evaluate("!!$('.grilleCarte .traitDeLEnseignant')"), "la grille montre où est l'enseignant")
    await page.click("#panneauEdit [data-sans-presence]")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(ENSEIGNANT, ["Lecture", None]) is None, "« Ne rien régler » efface tout")
    await page.context.close()


async def changer_un_jour(navigateur, erreurs):
    """Le jour garde ce qu'il change, étape par étape, et suit l'emploi du temps pour le reste."""
    page = await ouvrir(navigateur, erreurs)
    await page.evaluate(REGLER, "Lecture")
    await ouvrir_le_panneau(page, "semaine", "Lecture")
    await page.click('#panneauEdit [data-etape-presence="0|1"]')
    await page.wait_for_timeout(300)
    contenu = await page.evaluate("Store.get('cj').jours['2026-11-05'].plan.find(a => a.titre === 'Lecture').contenu")
    verifier("2. Manuel (30 min, avec l'enseignant)" in contenu, f"l'étape l'écrit dans la séance : {contenu}")
    propre = await page.evaluate(ENSEIGNANT, ["Lecture", "2026-11-05"])
    verifier(propre is None, f"le jour n'écrit pas ce que l'emploi du temps prévoit : {propre}")
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026, 10, 5))")
    await page.wait_for_timeout(400)
    colonnes = await page.evaluate(
        "[...document.querySelectorAll('.colonneDeCreneaux')].map(c => ['Écriture', 'Dictée', 'Copie'].filter(t => c.innerHTML.includes(t)).join())"
    )
    verifier(colonnes == ["Dictée,Copie"], f"Le jour : les CE1 enchaînent dans leur colonne : {colonnes}")
    await page.context.close()


async def passer_le_relais(navigateur, erreurs):
    """L'annonce approche, un clic coche ce qui est fini ; l'icône d'une étape change la présence pour aujourd'hui."""
    page = await ouvrir(navigateur, erreurs, "09:20")
    await page.evaluate(REGLER, "Lecture")
    await page.wait_for_timeout(400)
    annonce = await page.evaluate("$('.relaisDuMoment')?.textContent.trim()")
    verifier(annonce == "Relais vers les CE1 dans 10 min", f"le relais est annoncé : {annonce}")
    await page.click(".relaisDuMoment")
    await page.wait_for_timeout(400)
    etat = await page.evaluate(
        "[Object.values(Deroule.etat().etapes || {}), ['CP', 'CE1'].map(n => !!$(`[data-voie-du-niveau=\"${n}\"] .voieAvecEnseignant`)), !!$('.relaisDuMoment')]"
    )
    verifier(
        etat == [[[0], [0]], [False, True], False],
        f"l'enseignant est avec les CE1, les étapes finies sont cochées : {etat}",
    )
    icone = '[data-voie-du-niveau="CE1"] [data-qui-de-l-etape="1"]'
    await page.click(icone)
    await page.wait_for_timeout(300)
    changees = await page.evaluate("Object.values(Deroule.etat().presences || {})")
    verifier(changees == [{"1": False}], f"changé pour aujourd'hui seulement : {changees}")
    verifier(
        await page.evaluate("!Store.get('cj').jours['2026-11-05']"),
        "ni l'emploi du temps, ni le jour préparé ne bougent",
    )
    await page.click(icone)
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("!Object.keys(Deroule.etat().presences || {}).length"), "un second clic revient au prévu"
    )
    await page.context.close()


async def aller_et_revenir(navigateur, erreurs):
    """Le cahier journal Word et le classeur Excel écrivent le réglage en toutes lettres et le relisent."""
    page = await ouvrir(navigateur, erreurs)
    await page.evaluate(REGLER, "Lecture")
    lire_word = """async () => reprendreLeCahier(await ouvrirLeCahier(CahierJournalWord.document(new Date(2026, 10, 2)), 'Cahier journal - semaine du 2 novembre 2026.docx'), { toutSuivre: true }).jours"""
    relu = (await page.evaluate(lire_word))["2026-11-05"]["plan"]
    verifier(
        all(activite.get("enseignant") == {} for activite in relu), "Word : une colonne vide suit l'emploi du temps"
    )
    await page.evaluate(
        """() => { const jeudi = new Date(2026, 10, 5), plan = structuredClone(planComplet(jeudi));
      plan.find(a => a.titre === 'Lecture').enseignant.CE1 = [{ avec: true }]; CahierJournal.enregistrerPlan(jeudi, plan, true); }"""
    )
    relu = (await page.evaluate(lire_word))["2026-11-05"]["plan"]
    lectures = [activite for activite in relu if activite["titre"] == "Lecture"]
    presences = {activite["niveau"]: activite["enseignant"][activite["niveau"]] for activite in lectures}
    verifier(
        presences == {"CP": [{"avec": True, "jusqua": 30}, {"avec": False}], "CE1": [{"avec": True}]},
        f"Word : le jour qui diffère l'écrit et le relit : {presences}",
    )
    excel = await page.evaluate(
        f"""async () => {{ const classeur = await lireXlsx(await ({OCTETS})(await EdtXlsx.classeur())), analyse = EdtXlsx.analyser(classeur),
      semaine = classeur['Semaine type'], rang = semaine[0].findIndex(titre => titre === "Avec l'enseignant");
      return [semaine.map(ligne => ligne?.[rang]).filter(Boolean).slice(0, 2), analyse.alertes, EdtXlsx.rapprocher(analyse).diff.jours.some(jour => jour.modifs.some(({{ champs }}) => champs.includes('avec')))]; }}"""
    )
    verifier(
        excel == [["Avec l'enseignant", "CP jusqu'à 9 h 30, puis CE1"], [], False],
        f"Excel : écrit, relu, réglage inchangé : {excel}",
    )
    await page.context.close()


async def classe_a_un_niveau(navigateur, erreurs):
    """Rien de réglé, rien d'affiché ; un moment en autonomie propose les consignes en grand."""
    page = await ouvrir(navigateur, erreurs, "09:10", ["CP"])
    signes = (
        "[!!$('#now [data-qui-de-l-etape]'), !!$('#now .relaisDuMoment'), /autonomie/i.test($('#now').textContent)]"
    )
    verifier(await page.evaluate(signes) == [False, False, False], "rien de réglé, rien d'affiché")
    titres = "CahierJournalWord.table(CahierJournalWord.jours(new Date(2026, 10, 2))[0][1]).includes('Enseignant ou autonomie')"
    verifier(not await page.evaluate(titres), "Word : pas de colonne de plus")
    await page.evaluate(REGLER, "Lecture")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(signes) == [True, False, False], "un moment réglé : chaque étape dit avec qui elle se fait"
    )
    await page.click('#now [data-qui-de-l-etape="0"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(signes) == [True, False, True], "en autonomie, la carte propose les consignes en grand"
    )
    await page.context.close()


async def main():
    """Avec l'enseignant ou en autonomie, de l'emploi du temps à la carte « En ce moment »."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for etape in (
            regler_dans_l_emploi_du_temps,
            changer_un_jour,
            passer_le_relais,
            aller_et_revenir,
            classe_a_un_niveau,
        ):
            await etape(navigateur, erreurs)
        verifier(not erreurs, f"erreurs JS : {erreurs}")
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
