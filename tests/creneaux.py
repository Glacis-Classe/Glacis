"""Glisser et modifier les créneaux : emploi du temps et la semaine (grille horaire : lâcher sur une activité = échanger,
sur son tiers droit = en même temps, glisser dans un moment libre, panneau d'édition, « + » d'un jour), le jour (liste :
glisser entre deux lignes) ; règles de Creneaux ; cours double."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'lecture',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'balle'},{debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'},{debut:'11:00',fin:'11:30',titre:'Anglais',type:'langue',icone:'bulle'}]"""
TEXTE_CRENEAUX = "(l => l.map(s => s.titre + ' ' + s.debut + '-' + s.fin + (s.parallele ? ' //' : '') + (s.niveau ? ' ' + s.niveau : '')).join(' | '))"


async def glisser(page, depart, vers, dx=0):
    """Glisse un créneau de la grille sur un autre, souris appuyée, en laissant aux zones de dépôt le temps de s'ouvrir."""
    boite_depart = await page.locator(depart).first.bounding_box()
    boite_arrivee = await page.locator(vers).first.bounding_box()
    await page.mouse.move(boite_depart["x"] + boite_depart["width"] / 2, boite_depart["y"] + boite_depart["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(
        boite_depart["x"] + boite_depart["width"] / 2 + 10, boite_depart["y"] + boite_depart["height"] / 2 + 10, steps=3
    )
    await page.wait_for_timeout(150)  # les zones de dépôt s'ouvrent
    boite_arrivee = await page.locator(vers).first.bounding_box()
    await page.mouse.move(
        boite_arrivee["x"] + (boite_arrivee["width"] / 2 if dx == 0 else dx),
        boite_arrivee["y"] + boite_arrivee["height"] / 2,
        steps=8,
    )
    await page.wait_for_timeout(80)
    await page.mouse.up()
    await page.wait_for_timeout(350)


async def poser(page, depart, vers=None, cote=False, dy=0):
    """grille : attraper une activité par le haut ; la lâcher sur une autre (à gauche : échanger ; tiers droit : en même temps), ou dy pixels plus bas"""
    boite_depart = await page.locator(depart).first.bounding_box()
    depart_x, depart_y = (
        boite_depart["x"] + boite_depart["width"] * 0.4,
        boite_depart["y"] + min(8, boite_depart["height"] * 0.3),
    )
    if vers:
        boite_arrivee = await page.locator(vers).first.bounding_box()
        x1, y1 = (
            boite_arrivee["x"] + boite_arrivee["width"] * (0.88 if cote else 0.3),
            boite_arrivee["y"] + boite_arrivee["height"] / 2,
        )
    else:
        x1, y1 = depart_x, depart_y + dy
    await page.mouse.move(depart_x, depart_y)
    await page.mouse.down()
    await page.mouse.move((depart_x + x1) / 2, (depart_y + y1) / 2, steps=5)
    await page.mouse.move(x1, y1, steps=5)
    await page.wait_for_timeout(80)
    await page.mouse.up()
    await page.wait_for_timeout(450)


CARTE = lambda zone, jour, titre: f'{zone} .grilleJour[{jour}] .grilleCarte:has(.grilleCarteTitre:text-is("{titre}"))'


async def verifier_les_deplacements_de_creneaux(page):
    """Vérifie les créneaux glissés entre deux lignes, échangés ou placés à côté."""
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']})"
    )
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {TYPE}]))}}); Store.set('cj', {{jours:{{}}}})"
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")

    # les règles, sur une liste
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(Creneaux.deplacer({TYPE}, 4, 1))")
    verifier(
        resultat
        == "Rituels 08:30-09:00 | Lecture 10:15-11:00 | Récréation 10:00-10:15 | Maths 11:00-11:30 | Anglais 09:00-10:00",
        f"glisser entre deux lignes : {resultat}",
    )
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(Creneaux.echanger({TYPE}, 0, 3))")
    verifier(resultat.startswith("Rituels 10:15-11:00") and "Maths 08:30-09:00" in resultat, f"échanger : {resultat}")
    resultat = await page.evaluate(
        f"(() => {{ const l = Creneaux.aCote({TYPE}, 4, Creneaux.rangees({TYPE})[1]); return [{TEXTE_CRENEAUX}(l), Creneaux.rangees(l).map(x => x.libre ? 'libre ' + x.debut + '-' + x.fin : x.k.length).join(','), filPrincipal(l).length]; }})()"
    )
    verifier(
        resultat[0].endswith("Anglais 09:00-10:00 //") and resultat[1] == "1,2,1,1" and resultat[2] == 4,
        f"à côté (un niveau) : {resultat}",
    )
    resultat = await page.evaluate(
        f"(() => {{ const l = Creneaux.aCote({TYPE}, 3, Creneaux.rangees({TYPE})[1]); return Creneaux.rangees(l).map(x => x.libre ? 'libre ' + x.debut + '-' + x.fin : x.k.length).join(','); }})()"
    )
    verifier(resultat == "1,2,1,libre 10:15-11:00,1", f"créneau libre laissé par une activité mise à côté : {resultat}")


async def verifier_l_emploi_du_temps_en_grille(page):
    """Vérifie l'emploi du temps en grille : jours, onglet renommé, échange d'activités."""
    # emploi du temps (ex-semaine type) : les jours en grille ; lâcher sur une activité ; enregistré tout de suite
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(500)
    carte_jeudi = lambda titre: CARTE("#egType", 'data-jour-semaine="jeudi"', titre)
    verifier(
        await page.locator("#egType .grilleJour").count() == 4
        and await page.locator('#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte:not(.creneauPause)').count()
        == 4
        and not await page.locator("#ppType").count(),
        "emploi du temps en grille (sans vue en liste)",
    )
    verifier(
        await page.evaluate("document.querySelector('#preparerOnglets [data-onglet-journee=type]').textContent")
        == "Emploi du temps",
        "onglet renommé",
    )
    await poser(page, carte_jeudi("Anglais"), carte_jeudi("Lecture"))
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi)")
    verifier(
        "Anglais 09:00-10:00" in resultat and "Lecture 11:00-11:30" in resultat,
        f"emploi du temps, échange : {resultat}",
    )
    await poser(page, carte_jeudi("Maths"), carte_jeudi("Rituels"), cote=True)
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi)")
    verifier("Maths 08:30-09:00 //" in resultat, f"emploi du temps, en même temps (tiers droit) : {resultat}")
    resultat = await page.evaluate(
        """(() => { const c = [...document.querySelectorAll('#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte')], b = t => c.find(x => x.querySelector('.grilleCarteTitre')?.textContent === t).getBoundingClientRect();
      return [c.filter(x => x.classList.contains('enParallele')).length, Math.abs(b('Maths').top - b('Rituels').top) < 2 && b('Maths').left > b('Rituels').left]; })()"""
    )
    verifier(resultat == [1, True], f"deux activités côte à côte à 8 h 30 : {resultat}")
    await page.screenshot(path="creneaux-type.png")
    await poser(
        page,
        carte_jeudi("Maths"),
        dy=await page.evaluate(
            "EdtGrille.L.y(minutesDepuisMinuit('10:15')) - EdtGrille.L.y(minutesDepuisMinuit('08:30'))"
        ),
    )
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi)")
    verifier(
        "Maths 10:15-10:45" in resultat and "//" not in resultat,
        f"glissée dans le moment libre, elle garde sa durée : {resultat}",
    )
    return carte_jeudi


async def verifier_le_panneau_d_edition(page, carte_jeudi):
    """Vérifie le panneau d'édition d'une activité : horaire, matière, titre, description, « En même temps »."""
    # panneau d'édition : horaire, matière, titre, description, ∥ En même temps, « + » du jour, Retirer
    jeudi_par_titre = "t => Store.get('edt').jours.jeudi.find(s => s.titre === t)"
    await page.click(carte_jeudi("Rituels"))
    await page.wait_for_timeout(300)
    await page.fill("#panneauEdit #grilleDebut", "08:20")
    await page.wait_for_timeout(300)
    await page.fill("#panneauEdit #grilleFin", "08:55")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(f"(s => s.debut + '-' + s.fin)(({jeudi_par_titre})('Rituels'))") == "08:30-09:00",
        "rien d'enregistré tant qu'on tape dans les champs Début et Fin",
    )
    await page.press("#panneauEdit #grilleFin", "Enter")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(f"(s => s.debut + '-' + s.fin)(({jeudi_par_titre})('Rituels'))") == "08:20-08:55",
        "horaire changé dans le panneau (Entrée)",
    )
    # l'heure tapée chiffre après chiffre (signalé coupé après le 4) : la saisie n'est pas coupée
    await page.click("#panneauEdit #grilleFin")
    await page.keyboard.press("ArrowLeft")
    await page.keyboard.press("ArrowLeft")
    await page.keyboard.press("ArrowLeft")
    for k in "0910":
        await page.keyboard.press(k)
        await page.wait_for_timeout(120)
    verifier(
        await page.evaluate("[document.activeElement?.id, $('#panneauEdit #grilleFin').value]")
        == ["grilleFin", "09:10"],
        "chiffre après chiffre, le champ garde la main",
    )
    await page.click("#panneauEdit .grillePanneauEntete b")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(f"(s => s.debut + '-' + s.fin)(({jeudi_par_titre})('Rituels'))") == "08:20-09:10",
        "l'heure tapée s'enregistre en quittant le champ",
    )
    await page.fill("#panneauEdit #grilleFin", "08:55")
    await page.press("#panneauEdit #grilleFin", "Enter")
    await page.wait_for_timeout(400)
    await page.click('#panneauEdit [data-matiere="musique"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(f"({jeudi_par_titre})('Rituels').type") == "musique", "matière changée dans le panneau"
    )
    await page.fill("#panneauEdit #grilleTitre", "Chant du matin")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(f"!!({jeudi_par_titre})('Chant du matin')"), "titre changé dans le panneau")
    await page.fill("#panneauEdit #grilleDescription", "Bonjour, date, chant")
    await page.click("#panneauEdit .grillePanneauEntete b")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(f"({jeudi_par_titre})('Chant du matin').detail") == "Bonjour, date, chant",
        "description écrite dans le panneau",
    )
    nb_avant = await page.evaluate("Store.get('edt').jours.jeudi.length")
    await page.click("#panneauEdit [data-autre-activite-b]")
    await page.wait_for_timeout(400)
    await page.keyboard.type("Atelier écoute")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi)")
    verifier("Atelier écoute 08:20-08:55 //" in resultat, f"∥ En même temps : une activité au même moment : {resultat}")
    await page.click('#egType .grilleJourEntete[data-jour-semaine="jeudi"] [data-ajout]')
    await page.wait_for_timeout(400)
    await page.keyboard.type("Bilan")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    return nb_avant


async def verifier_ajouter_et_retirer_une_activite(page, nb_avant):
    """Vérifie le « + » du jour et le retrait d'une activité."""
    verifier(
        "Bilan 11:30-12:00" in await page.evaluate(f"{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi)"),
        "« + » du jour : une activité après la dernière",
    )
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Store.get('edt').jours.jeudi.length") == nb_avant + 1, "Retirer")

    await page.evaluate(
        f"(() => {{ const e = structuredClone(Store.get('edt')), l = {TYPE}; [l[1].debut, l[4].debut, l[1].fin, l[4].fin] = [l[4].debut, l[1].debut, l[4].fin, l[1].fin]; [l[1], l[4]] = [l[4], l[1]]; e.jours.jeudi = l; Store.set('edt', e); }})()"
    )
    # le jour : glisser entre deux lignes (la poignée est l'heure)
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026, 10, 5))")
    await page.wait_for_timeout(600)
    await glisser(
        page, '#apresClassePreparation [data-rang-creneau="1"] .heureDeLigne', '#apresClassePreparation [data-ins="0"]'
    )
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(planDuJour(new Date(2026, 10, 5))?.plan || [])")
    verifier(
        resultat
        == "Anglais 08:30-09:00 | Rituels 09:00-10:00 | Récréation 10:00-10:15 | Maths 10:15-11:00 | Lecture 11:00-11:30",
        f"le jour : {resultat}",
    )  # rangé dans l'ordre des heures
    verifier(
        await page.evaluate("Store.get('edt').jours.jeudi[1].titre") == "Anglais",
        "le jour ne change pas l'emploi du temps",
    )

    # la semaine (grille) : lâchée sur le tiers droit d'une activité = en même temps
    await page.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 2))")
    await page.wait_for_timeout(500)
    carte_semaine = lambda titre: CARTE("#egSem", 'data-date-jour="2026-11-02"', titre)
    await poser(page, carte_semaine("Anglais"), carte_semaine("Lecture"), cote=True)
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(planDuJour(new Date(2026, 10, 2))?.plan || [])")
    verifier("Anglais 09:00-10:00 //" in resultat, f"la semaine, en même temps : {resultat}")
    verifier(
        await page.locator('#egSem .grilleJour[data-date-jour="2026-11-02"] .grilleCarte.enParallele').count() == 1,
        "deux activités côte à côte (semaine)",
    )
    verifier(
        await page.evaluate("creneaux(new Date(2026, 10, 2)).map(s => s.titre).join(',')")
        == "Rituels,Lecture,Récréation,Maths",
        "le fil de la Journée ignore l'activité en parallèle",
    )
    await page.screenshot(path="creneaux-semaine.png")


async def verifier_le_cours_double_a_cote(page, errs, navigateur):
    """Vérifie qu'un cours double « à côté » donne un niveau à chacun."""
    # cours double : à côté = un niveau chacun
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), niveaux:['CP','CE1']})")
    resultat = await page.evaluate(
        f"(() => {{ const l = Creneaux.aCote({TYPE}, 3, Creneaux.rangees({TYPE})[1]); return [{TEXTE_CRENEAUX}(l), filPrincipal(l).map(s => s.titre).join(',')]; }})()"
    )
    verifier(
        "Maths 09:00-10:00 CE1" in resultat[0]
        and "Lecture 09:00-10:00 |" in resultat[0]
        and "Maths" not in resultat[1],
        f"cours double, à côté : {resultat}",
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios des créneaux de l'emploi du temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T07:20")
        await page.click("#btnStart")
        await verifier_les_deplacements_de_creneaux(page)
        carte_jeudi = await verifier_l_emploi_du_temps_en_grille(page)
        nb_avant = await verifier_le_panneau_d_edition(page, carte_jeudi)
        await verifier_ajouter_et_retirer_une_activite(page, nb_avant)
        await verifier_le_cours_double_a_cote(page, errs, navigateur)


asyncio.run(main())
