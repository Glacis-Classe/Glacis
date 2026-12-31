"""Emploi du temps (décision D3 : un seul emploi du temps pour l'année, des périodes particulières par-dessus) :
un emploi du temps sans période s'ouvre comme avant ; un cycle piscine du jeudi après-midi se crée dans l'appli, sans
Excel, en moins d'une minute (nouvelle période, clic sur l'activité de l'année en fond, titre, bord bas) ; la Journée
le suit pendant ses dates et l'oublie après ; une période terminée se range sous « Terminées » et reste modifiable ; La semaine (activité marquée,
étiquette du jour), le calendrier (étiquette) ; « toute la journée » part de la journée de l'année ; modifier, retirer
et Annuler ; une journée commencée garde son déroulé ; export Excel puis relecture : rien ne change."""

import asyncio, base64, time
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS, verifier

GRILLE = base64.b64encode(open(FICHIERS / "emploi-du-temps-grille.xlsx", "rb").read()).decode()


CRENEAUX_DU_JOUR = "d => (creneaux(d) || []).map(s => s.titre + ' ' + s.debut + '-' + s.fin)"
PER = "n => (Store.get('edt').variantes || []).find(v => v.nom === n)"


async def nouvelle(page, nom, date_debut, date_fin, jour, journee=False):
    """Crée une période dans l'emploi du temps : nom, dates, jour de la semaine (ou toute la journée)."""
    await page.click("[data-per-nv]")
    await page.wait_for_timeout(300)
    await page.fill("#periodeNomChamp", nom)
    await page.fill("#periodeDateDebut", date_debut)
    await page.fill("#periodeDateFin", date_fin)
    await page.click(f'#choixJourDePeriode [data-jour-periode="{jour}"]')
    if journee:
        await page.click('#choixPorteeDePeriode [data-portee-periode="journee"]')
    await page.click(".periodesDialogue [data-ok]")
    await page.wait_for_timeout(700)


async def controler_sans_periode(page):
    """Un emploi du temps sans période : rien ne change."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(300)
    await page.evaluate(
        """async b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); Code.exiger = async () => true;
      const {e} = EdtXlsx.rapprocher(EdtXlsx.analyser(await lireXlsx(u.buffer)), {jours:{}}); Store.set('edt', e); Store.set('cj', {jours:{}, imports:{}, bilans:{}}); assurerIdsCreneaux(); }""",
        GRILLE,
    )

    # ---------- un emploi du temps sans période : rien ne change ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#egType .grilleJour').length, [...document.querySelectorAll('.grillePeriodeParticuliere [data-per]')].map(b => b.textContent.trim()), $('.grillePeriodeParticuliere [data-per=\"\"]').classList.contains('on')]"
    )
    verifier(
        resultat == [4, ["Toute l'année"], True],
        f"sans période : la grille de l'année, la barre « Toute l'année » : {resultat}",
    )

    # ---------- un cycle piscine du jeudi après-midi, sans Excel, en moins d'une minute ----------
    heure_depart = time.time()
    await nouvelle(page, "Piscine", "2026-11-19", "2026-12-17", "jeudi")
    resultat = await page.evaluate(
        f"(v => v && [v.du, v.au, v.jour, v.portee, v.creneaux.length, !!v.id, EdtPeriodes.periodeAffichee === v.id])(({PER})('Piscine'))"
    )
    verifier(
        resultat == ["2026-11-19", "2026-12-17", "jeudi", "creneaux", 0, True, True],
        f"période créée et affichée : {resultat}",
    )
    resultat = await page.evaluate(
        "[document.querySelectorAll('#egType .grilleJour').length, !!$('#egType.activiteSeule'), document.querySelectorAll('#egType .grilleCarte.carteDeFond').length, document.querySelectorAll('#egType .grilleCarte:not(.carteDeFond)').length]"
    )
    verifier(
        resultat[0] == 1 and resultat[1] and resultat[2] > 10 and resultat[3] == 0,
        f"la grille de la période : une colonne, l'année en fond : {resultat}",
    )
    await page.screenshot(path="edt_periodes_vide.png")
    await page.click('#egType .grilleCarte.carteDeFond:has(.grilleCarteTitre:text-is("EPS — fil A"))')
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "[document.activeElement?.id, document.activeElement?.selectionEnd - document.activeElement?.selectionStart]"
        )
        == ["grilleTitre", len("EPS — fil A")],
        "activité reprise : son titre est sélectionné",
    )
    await page.keyboard.type("Piscine")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(500)
    await page.keyboard.press("Escape")
    return heure_depart


async def controler_periode_piscine(page, heure_depart):
    """La période Piscine : ses créneaux et leur place dans la grille."""
    carte = await page.locator('#egType .grilleCarte.var:has(.grilleCarteTitre:text-is("Piscine"))').bounding_box()
    dy = await page.evaluate(
        "EdtGrille.L.y(minutesDepuisMinuit('15:30')) - EdtGrille.L.y(minutesDepuisMinuit('14:45'))"
    )
    x, y = carte["x"] + carte["width"] / 2, carte["y"] + carte["height"] - 3
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + dy / 2, steps=4)
    await page.mouse.move(x, y + dy, steps=4)
    await page.mouse.up()
    await page.wait_for_timeout(600)
    duree = time.time() - heure_depart
    resultat = await page.evaluate(
        f"({PER})('Piscine').creneaux.map(s => [s.titre, s.debut, s.fin, s.type, 'icone' in s])"
    )
    verifier(
        resultat == [["Piscine", "14:00", "15:30", "eps", False]],
        f"Piscine 14 h – 15 h 30, matière devinée : {resultat}",
    )
    verifier(duree < 60, f"créé en moins d'une minute : {duree:.0f} s")
    verifier(
        await page.evaluate(f"(s => [s.detail, s.ressources])(({PER})('Piscine').creneaux[0])") == [None, None],
        "l'activité reprise ne garde ni la description ni les documents de celle qu'elle remplace",
    )
    titres = await page.evaluate(
        "[...document.querySelectorAll('#egType .grilleCarte.carteDeFond .grilleCarteTitre')].map(x => x.textContent)"
    )
    verifier(
        "Sciences et technologie" not in titres and "EPS — fil A" not in titres and "Mathématiques" in titres,
        f"en fond, l'année sans les activités remplacées : {titres}",
    )
    await page.screenshot(path="edt_periodes.png")

    # ---------- la Journée suit la période pendant ses dates, puis l'oublie ----------
    resultat = await page.evaluate(
        f"[({CRENEAUX_DU_JOUR})(new Date(2026,10,19)), ({CRENEAUX_DU_JOUR})(new Date(2026,10,12)), ({CRENEAUX_DU_JOUR})(new Date(2027,0,7)), ({CRENEAUX_DU_JOUR})(new Date(2026,10,20))]"
    )
    verifier(
        "Piscine 14:00-15:30" in resultat[0]
        and not any(x.startswith(("EPS", "Sciences")) for x in resultat[0])
        and "Mathématiques 15:40-16:05" in resultat[0],
        f"jeudi 19 novembre : piscine : {resultat[0]}",
    )
    verifier(
        "EPS — fil A 14:00-14:45" in resultat[1]
        and "EPS — fil A 14:00-14:45" in resultat[2]
        and not any("Piscine" in x for x in resultat[1] + resultat[2] + resultat[3]),
        "avant et après ses dates, et les autres jours : l'emploi du temps de l'année",
    )


async def controler_periode_terminee(page):
    """Une période terminée quitte la barre mais reste dans les données, et reste modifiable dans l'appli."""
    # une période terminée quitte la barre (elle reste dans les données)
    await page.evaluate(
        """(() => { const e = structuredClone(Store.get('edt')); e.variantes.push({id:'ancienne', nom:'Ancienne sortie', du:'2026-10-01', au:'2026-10-15', jour:'lundi', portee:'journee', creneaux:[{id:'a1', debut:'09:00', fin:'16:00', titre:'Sortie', type:'qlm', icone:'globe'}]}); Store.set('edt', e); EdtPeriodes.periodeAffichee = null; Preparer.rendre(); })()"""
    )
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[[...document.querySelectorAll('.grillePeriodeParticuliere [data-per]')].map(b => b.firstChild.textContent.trim()), (creneaux(new Date(2026,9,5)) || []).some(s => s.titre === 'Sortie'), $('[data-per-finies]')?.textContent]"
    )
    verifier(
        resultat == [["Toute l'année", "Piscine"], True, "Terminées (1)"],
        f"période terminée : rangée sous « Terminées », toujours dans les données : {resultat}",
    )
    # une période terminée reste modifiable dans l'appli
    await page.click("[data-per-finies]")
    await page.wait_for_timeout(400)
    await page.click('.grillePeriodeParticuliere [data-per].fini:has-text("Ancienne sortie")')
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[EdtPeriodes.periodeAffichee, document.querySelectorAll('#egType .grilleCarte.var').length, !!$('[data-per-mod]')]"
    )
    verifier(
        resultat == ["ancienne", 1, True], f"période terminée : elle s'ouvre dans la grille, avec Modifier : {resultat}"
    )
    await page.evaluate(
        "Apres.modJour(new Date(2026,9,12), de => { de.debut = '09:00'; de.journal = [{i:0, titre:'Sortie', statut:'fait'}]; })"
    )
    await page.wait_for_timeout(300)
    await page.click("#egType .grilleCarte.var")
    await page.wait_for_timeout(300)
    await page.fill("#panneauEdit #grilleTitre", "Sortie au parc")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(400)
    await page.keyboard.press("Escape")
    await page.click("[data-per-mod]")
    await page.wait_for_timeout(300)
    await page.fill("#periodeNomChamp", "Sortie de rentrée")
    await page.click(".periodesDialogue [data-ok]")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        f"(v => v && [v.au, v.creneaux[0].titre, (creneaux(new Date(2026,9,5)) || []).some(s => s.titre === 'Sortie au parc')])(({PER})('Sortie de rentrée'))"
    )
    verifier(
        resultat == ["2026-10-15", "Sortie au parc", True],
        f"période terminée : renommée, son activité modifiée, sans changer ses dates passées : {resultat}",
    )
    resultat = await page.evaluate(
        f"[({CRENEAUX_DU_JOUR})(new Date(2026,9,12)), !!planDuJour(new Date(2026,9,12))?.plan?.length]"
    )
    verifier(
        resultat == [["Sortie 09:00-16:00"], True],
        f"un jour passé de la période qui a un bilan garde le plan suivi : {resultat}",
    )


async def controler_semaine_et_calendrier(page):
    """La semaine et le calendrier."""
    await page.click('.grillePeriodeParticuliere [data-per=""]')
    await page.click("[data-per-finies]")
    await page.wait_for_timeout(400)

    # ---------- La semaine et le calendrier ----------
    await page.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 16))")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        """[[...document.querySelectorAll('#egSem .grilleCarte.var')].map(c => [c.closest('.grilleJour').dataset.dateJour, c.querySelector('.grilleCarteTitre').textContent, c.querySelector('.grilleVariante')?.textContent]),
      [...document.querySelectorAll('#egSem .grilleJourEntete .etiquettePeriode')].map(t => [t.closest('.grilleJourEntete').dataset.dateJour, t.textContent])]"""
    )
    verifier(
        resultat == [[["2026-11-19", "Piscine", "Piscine"]], [["2026-11-19", "Piscine"]]],
        f"La semaine : l'activité de la période marquée, l'étiquette du jeudi : {resultat}",
    )
    await page.evaluate("VueCal.ouvrir()")
    await page.wait_for_timeout(500)
    await page.evaluate("VueCal.mois = new Date(2026, 10, 1); VueCal.rendre()")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[!!document.querySelector('#calendrierVue .calendrierJour[data-date-jour=\"2026-11-19\"] .etiquettePeriode'), !!document.querySelector('#calendrierVue .calendrierJour[data-date-jour=\"2026-11-12\"] .etiquettePeriode'), !!document.querySelector('#calendrierVue .calendrierJour[data-date-jour=\"2026-11-26\"] .etiquettePeriode')]"
    )
    verifier(resultat == [True, False, True], f"calendrier : étiquette les jeudis de la période : {resultat}")
    await page.evaluate("Panneaux.fermer('calendrier')")
    await page.wait_for_timeout(200)


async def controler_toute_la_journee_et_annuler(page):
    """Une période sur toute la journée : modifier, retirer, puis Annuler."""
    # ---------- toute la journée ; modifier ; retirer et Annuler ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(500)
    await nouvelle(page, "Sortie au musée", "2026-11-24", "2026-11-24", "mardi", journee=True)
    resultat = await page.evaluate(
        f"""(() => {{ const v = ({PER})('Sortie au musée'), m = Store.get('edt').jours.mardi; return [v.portee, v.creneaux.map(s => s.titre).join() === m.map(s => s.titre).join(), v.creneaux.some(s => m.some(x => x.id === s.id)),
      document.querySelectorAll('#egType .grilleCarte.carteDeFond').length, document.querySelectorAll('#egType .grilleCarte.var').length === m.length]; }})()"""
    )
    verifier(
        resultat == ["journee", True, False, 0, True],
        f"toute la journée : la journée de l'année copiée, à modifier, rien en fond : {resultat}",
    )
    await page.click('#egType .grilleCarte.var:has(.grilleCarteTitre:text-is("EPS — fil B"))')
    await page.wait_for_timeout(300)
    await page.fill("#panneauEdit #grilleTitre", "Musée")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(400)
    await page.keyboard.press("Escape")
    resultat = await page.evaluate(
        f"[({CRENEAUX_DU_JOUR})(new Date(2026,10,24)).some(x => x.startsWith('Musée 14:00')), ({CRENEAUX_DU_JOUR})(new Date(2026,10,17)).some(x => x.startsWith('Musée'))]"
    )
    verifier(resultat == [True, False], f"la sortie du mardi 24 seulement : {resultat}")
    await page.click('.grillePeriodeParticuliere [data-per]:has-text("Piscine")')
    await page.wait_for_timeout(400)
    await page.click("[data-per-mod]")
    await page.wait_for_timeout(300)
    await page.fill("#periodeDateFin", "2027-01-28")
    await page.click(".periodesDialogue [data-ok]")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        f"[({PER})('Piscine').au, ({PER})('Piscine').creneaux.length, ({CRENEAUX_DU_JOUR})(new Date(2027,0,7)).some(x => x.startsWith('Piscine'))]"
    )
    verifier(resultat == ["2027-01-28", 1, True], f"modifier : la piscine continue jusqu'au 28 janvier : {resultat}")
    await page.click('.grillePeriodeParticuliere [data-per]:has-text("Sortie au musée")')
    await page.wait_for_timeout(400)
    await page.click("[data-per-x]")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        f"[!!({PER})('Sortie au musée'), EdtPeriodes.periodeAffichee, document.querySelectorAll('#egType .grilleJour').length]"
    )
    verifier(resultat == [False, None, 4], f"retirer : la période disparaît, retour à l'année : {resultat}")
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(600)


async def controler_journee_commencee(navigateur, page, errs):
    """Une journée commencée garde son déroulé."""
    verifier(await page.evaluate(f"!!({PER})('Sortie au musée')"), "Annuler : la période revient")

    # ---------- une journée commencée garde son déroulé ----------
    await page.evaluate(
        "(() => { const j = structuredClone(jour()); j.deroule = {i:5, debut:'08:30', journal:[{i:2, titre:'Français — le code', statut:'fait'}]}; Store.set(Store.cleJour(), j); })()"
    )
    avant = await page.evaluate(f"({CRENEAUX_DU_JOUR})(new Date(2026,10,12))")
    await nouvelle(page, "Atelier jeux", "2026-11-12", "2026-11-12", "jeudi", journee=True)
    resultat = await page.evaluate(
        f"[({CRENEAUX_DU_JOUR})(new Date(2026,10,12)), !!planDuJour(new Date(2026,10,12))?.plan?.length]"
    )
    verifier(resultat[0] == avant and resultat[1], f"aujourd'hui, commencé : garde son plan ({resultat[1]})")

    # ---------- export Excel, puis relecture : aucune différence ----------
    resultat = await page.evaluate(
        """(async () => { const b = await EdtXlsx.classeur(), res = EdtXlsx.analyser(await lireXlsx(await b.arrayBuffer())), {diff} = EdtXlsx.rapprocher(res);
      return [res.variantes.map(v => v.nom).sort(), diff.vide, diff.variantes.ajouts.length + diff.variantes.retraits.length + diff.variantes.modifs.length]; })()"""
    )
    verifier(
        resultat[0] == ["Atelier jeux", "Piscine", "Sortie au musée", "Sortie de rentrée"]
        and resultat[1]
        and resultat[2] == 0,
        f"export puis relecture : les périodes dans « Variantes », aucune différence : {resultat}",
    )
    await page.set_viewport_size({"width": 1366, "height": 768})
    await page.evaluate("Preparer.rendre()")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[document.scrollingElement.scrollWidth <= innerWidth, $('.grillePeriodeParticuliere').getBoundingClientRect().height < 90]"
    )
    verifier(resultat == [True, True], f"1366 × 768 : la barre des périodes tient : {resultat}")
    await page.screenshot(path="edt_periodes_1366.png")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et joue le scénario des périodes de l'emploi du temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-12T10:40")
        heure_depart = await controler_sans_periode(page)
        await controler_periode_piscine(page, heure_depart)
        await controler_periode_terminee(page)
        await controler_semaine_et_calendrier(page)
        await controler_toute_la_journee_et_annuler(page)
        await controler_journee_commencee(navigateur, page, errs)


asyncio.run(main())
