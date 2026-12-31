"""Récréations et pause méridienne qui se déplacent : règles de Creneaux
(bornesPause, bougerPause, deplacerPause) ; emploi du temps en grille : la bande commune glissée (tous les jours à la
fois, l'activité juste avant et celle juste après suivent, jamais au-delà), un clic sur la bande (titre, horaires,
retirer de tous les jours), Annuler ; Le jour : la pause glissée entre deux lignes, sans sauter une autre pause ;
panneau d'une pause : ses horaires font suivre ses voisines. Fichiers cachés du Mac (« ._… ») ignorés dans reglages/postes.
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'lecture',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'soleil'},{debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'},
  {debut:'11:00',fin:'11:30',titre:'Anglais',type:'langue',icone:'bulle'},{debut:'11:30',fin:'13:30',titre:'Pause méridienne',type:'pause',icone:'repas'},
  {debut:'13:30',fin:'15:00',titre:'EPS',type:'eps',icone:'balle'},{debut:'15:00',fin:'15:15',titre:'Récréation',type:'pause',icone:'soleil'},
  {debut:'15:15',fin:'16:30',titre:'Arts',type:'arts',icone:'palette'}]"""
TEXTE_CRENEAUX = "(l => l.map(s => s.titre + ' ' + s.debut + '-' + s.fin).join(' | '))"
TEXTE_CRENEAUX_TRIES = (
    "(l => " + TEXTE_CRENEAUX + "([...l].sort((a, b) => minutesDepuisMinuit(a.debut) - minutesDepuisMinuit(b.debut))))"
)
JOUR = "(j => " + TEXTE_CRENEAUX + "(Store.get('edt').jours[j]))"


async def verifier_les_bornes_d_une_pause(page):
    """Vérifie les bornes d'une pause (5 minutes laissées aux voisines) et son déplacement vers le haut."""
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); Code.exiger = async () => true"
    )
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {TYPE}]))}}); Store.set('cj', {{jours:{{}}}}); assurerIdsCreneaux()"
    )

    # ---------- les règles ----------
    resultat = await page.evaluate(
        f"(() => {{ const l = {TYPE}; return [Creneaux.bornesPause(l, 2), {TEXTE_CRENEAUX}(Creneaux.bougerPause(l, 2, 615, 630) || [])]; }})()"
    )
    verifier(
        resultat[0] == {"basse": 545, "haute": 655}
        and resultat[1].startswith(
            "Rituels 08:30-09:00 | Lecture 09:00-10:15 | Récréation 10:15-10:30 | Maths 10:30-11:00"
        ),
        f"bougerPause : bornes (5 min laissées aux voisines) et voisines qui suivent : {resultat}",
    )
    resultat = await page.evaluate(
        f"[Creneaux.bougerPause({TYPE}, 2, 650, 665), Creneaux.bougerPause({TYPE}, 2, 535, 550)]"
    )
    verifier(resultat == [None, None], f"bougerPause : jamais au-delà d'une voisine : {resultat}")
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX_TRIES}(Creneaux.deplacerPause({TYPE}, 2, 1) || [])")
    verifier(
        resultat.startswith("Rituels 08:30-09:00 | Récréation 09:00-09:15 | Lecture 09:15-10:15 | Maths 10:15-11:00"),
        f"deplacerPause vers le haut : {resultat}",
    )
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX_TRIES}(Creneaux.deplacerPause({TYPE}, 2, 5) || [])")
    verifier(
        "Maths 10:00-10:45 | Anglais 10:45-11:15 | Récréation 11:15-11:30 | Pause méridienne 11:30-13:30" in resultat,
        f"deplacerPause vers le bas : {resultat}",
    )
    resultat = await page.evaluate(
        f"[Creneaux.deplacerPause({TYPE}, 2, 7), Creneaux.deplacerPause({TYPE}, 2, 2), Creneaux.deplacerPause({TYPE}, 2, 3)]"
    )
    verifier(
        resultat == [None, None, None],
        f"deplacerPause : ni par-dessus la pause méridienne, ni sur place : {resultat}",
    )


async def verifier_la_bande_glissee(page):
    """Vérifie, dans l'emploi du temps, la bande glissée : horaires affichés, voisines qui suivent."""
    # ---------- emploi du temps : la bande glissée ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#egType .grilleBande')].map(x => [x.dataset.bande, x.querySelector('b').textContent, getComputedStyle(x).pointerEvents])"
    )
    verifier(
        len(resultat) == 3 and resultat[0][1] == "Récréation" and all(x[2] == "auto" for x in resultat),
        f"bandes attrapables : {resultat}",
    )
    boite_bande = await page.locator('#egType .grilleBande[data-bande="0"]').bounding_box()
    dy = await page.evaluate(
        "EdtGrille.L.y(minutesDepuisMinuit('10:15')) - EdtGrille.L.y(minutesDepuisMinuit('10:00'))"
    )
    x, y = boite_bande["x"] + boite_bande["width"] * 0.3, boite_bande["y"] + boite_bande["height"] / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + dy / 2, steps=4)
    await page.mouse.move(x, y + dy, steps=4)
    resultat = await page.evaluate(
        "[$('#egType .grilleBande.geste span')?.textContent, document.body.classList.contains('grilleGesteSurBande')]"
    )
    await page.mouse.up()
    await page.wait_for_timeout(900)
    verifier(
        resultat[0] == "10 h 15 – 10 h 30" and resultat[1],
        f"pendant le geste : la bande suit, ses horaires affichés : {resultat}",
    )
    resultat = await page.evaluate(f"['lundi','mardi','jeudi','vendredi'].map({JOUR})")
    verifier(
        all("Lecture 09:00-10:15 | Récréation 10:15-10:30 | Maths 10:30-11:00" in x for x in resultat),
        f"bande glissée : tous les jours, voisines qui suivent : {resultat[0]}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(700)
    verifier(
        all(
            "Lecture 09:00-10:00 | Récréation 10:00-10:15 | Maths 10:15-11:00" in x
            for x in await page.evaluate(f"['lundi','mardi','jeudi','vendredi'].map({JOUR})")
        ),
        "un seul Annuler remet tous les jours",
    )


async def verifier_la_bande_trop_loin(page):
    """Vérifie que, trop loin, la bande s'arrête 5 minutes avant l'activité suivante."""
    # trop loin : la bande s'arrête 5 minutes avant la fin de Maths
    boite_bande = await page.locator('#egType .grilleBande[data-bande="0"]').bounding_box()
    x, y = boite_bande["x"] + boite_bande["width"] * 0.3, boite_bande["y"] + boite_bande["height"] / 2
    loin = await page.evaluate(
        "EdtGrille.L.y(minutesDepuisMinuit('11:20')) - EdtGrille.L.y(minutesDepuisMinuit('10:00'))"
    )
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + loin, steps=8)
    await page.mouse.up()
    await page.wait_for_timeout(900)
    resultat = await page.evaluate(f"{JOUR}('jeudi')")
    verifier(
        "Récréation 10:40-10:55 | Maths 10:55-11:00 | Anglais 11:00-11:30" in resultat,
        f"bande retenue avant l'activité suivante : {resultat}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(700)


async def verifier_le_panneau_de_la_bande(page):
    """Vérifie le panneau commun d'une bande : horaires et titre de tous les jours, refus, retrait."""
    # ---------- un clic sur la bande : le panneau commun ----------
    await page.click('#egType .grilleBande[data-bande="1"]')
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[$('#panneauEdit #grilleTitre')?.value, $('#panneauEdit .grillePanneauEntete b')?.textContent, !!$('#panneauEdit #grilleDecaler'), $('#panneauEdit [data-retirer-creneau]')?.textContent.trim()]"
    )
    await page.screenshot(path="pauses_bande.png")
    verifier(
        resultat[0] == "Pause méridienne"
        and resultat[1].startswith("Tous les jours")
        and not resultat[2]
        and resultat[3] == "Retirer de tous les jours",
        f"panneau de la bande : {resultat}",
    )
    await page.fill("#panneauEdit #grilleFin", "13:45")
    await page.press("#panneauEdit #grilleFin", "Enter")
    await page.wait_for_timeout(900)
    resultat = await page.evaluate(f"['lundi','vendredi'].map({JOUR})")
    verifier(
        all("Pause méridienne 11:30-13:45 | EPS 13:45-15:00" in x for x in resultat),
        f"horaires de la bande : tous les jours, EPS suit : {resultat}",
    )
    verifier(
        await page.evaluate("$('#panneauEdit #grilleFin')?.value") == "13:45",
        "le panneau reste ouvert sur la bande",
    )
    await page.fill("#panneauEdit #grilleTitre", "Pause longue")
    await page.dispatch_event("#panneauEdit #grilleTitre", "change")
    await page.wait_for_timeout(900)
    verifier(
        all(
            "Pause longue 11:30-13:45" in x
            for x in await page.evaluate(f"['lundi','mardi','jeudi','vendredi'].map({JOUR})")
        ),
        "titre de la bande : tous les jours",
    )
    verifier(
        await page.evaluate(
            "Object.values(Store.get('edt').jours).every(j => !('icone' in j.find(x => x.titre === 'Pause longue')))"
        ),
        "titre de la bande : l'icône devinée d'après l'ancien titre ne passe pas pour un choix",
    )
    await page.fill("#panneauEdit #grilleDebut", "11:00")
    await page.press("#panneauEdit #grilleDebut", "Enter")
    await page.wait_for_timeout(700)
    verifier(
        "Anglais 11:00-11:30 | Pause longue 11:30-13:45" in await page.evaluate(f"{JOUR}('mardi')")
        and await page.evaluate(
            "[...document.querySelectorAll('.toast')].some(t => /recouvrirait/.test(t.textContent))"
        ),
        "horaires impossibles : refus, rien ne change",
    )
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(900)
    verifier(
        all("Pause longue" not in x for x in await page.evaluate(f"['lundi','mardi','jeudi','vendredi'].map({JOUR})"))
        and not await page.evaluate("!!$('#panneauEdit')"),
        "Retirer de tous les jours",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(700)


async def verifier_la_pause_propre_a_un_jour(page):
    """Vérifie qu'une récréation propre à un jour ne change que ce jour-là."""
    verifier(
        all(
            "Pause longue 11:30-13:45" in x
            for x in await page.evaluate(f"['lundi','mardi','jeudi','vendredi'].map({JOUR})")
        ),
        "le retrait s'annule",
    )
    await page.keyboard.press("Escape")

    # ---------- une pause propre à un jour (carte) : glissée dans son jour ----------
    await page.evaluate(
        "(() => { const e = structuredClone(Store.get('edt')); e.jours.mardi = e.jours.mardi.map(s => s.titre === 'Récréation' && s.debut === '15:00' ? {...s, debut:'14:45', fin:'15:00'} : s.titre === 'EPS' ? {...s, fin:'14:45'} : s); Store.set('edt', e); Preparer.rendre(); })()"
    )
    await page.wait_for_timeout(600)
    sel = '#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte.creneauPause'
    verifier(await page.locator(sel).count() == 1, "la récréation du mardi après-midi, propre à ce jour, est une carte")
    boite = await page.locator(sel).bounding_box()
    x, y = boite["x"] + boite["width"] * 0.4, boite["y"] + min(6, boite["height"] * 0.3)
    dy = await page.evaluate(
        "EdtGrille.L.y(minutesDepuisMinuit('15:00')) - EdtGrille.L.y(minutesDepuisMinuit('14:45'))"
    )
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 300, y + dy, steps=6)
    await page.mouse.up()
    await page.wait_for_timeout(800)
    resultat = await page.evaluate(f"[{JOUR}('mardi'), {JOUR}('jeudi')]")
    verifier(
        "EPS 13:45-15:00 | Récréation 15:00-15:15 | Arts 15:15-16:30" in resultat[0]
        and "EPS 13:45-15:00 | Récréation 15:00-15:15" in resultat[1],
        f"carte de pause : son jour seulement, voisines qui suivent : {resultat}",
    )


async def verifier_la_pause_glissee_dans_le_jour(page):
    """Vérifie, dans Le jour, la pause glissée entre deux lignes."""
    # ---------- Le jour : la pause glissée entre deux lignes ----------
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026, 10, 5))")
    await page.wait_for_timeout(700)
    selecteur_pause = (
        '#apresClassePreparation .ligneJour.journeePause:has(.creneauTitre:text-is("Récréation")) [data-poi]'
    )
    boite_pause = await page.locator(selecteur_pause).first.bounding_box()
    await page.mouse.move(boite_pause["x"] + boite_pause["width"] / 2, boite_pause["y"] + boite_pause["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(
        boite_pause["x"] + boite_pause["width"] / 2 + 10, boite_pause["y"] + boite_pause["height"] / 2 - 10, steps=3
    )
    await page.wait_for_timeout(150)
    boite_insertion = await page.locator('#apresClassePreparation [data-ins="1"]').bounding_box()
    await page.mouse.move(
        boite_insertion["x"] + boite_insertion["width"] / 2,
        boite_insertion["y"] + boite_insertion["height"] / 2,
        steps=8,
    )
    await page.wait_for_timeout(80)
    await page.mouse.up()
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(planDuJour(new Date(2026, 10, 5))?.plan || [])")
    verifier(
        resultat.startswith("Rituels 08:30-09:00 | Récréation 09:00-09:15 | Lecture 09:15-10:15 | Maths 10:15-11:00"),
        f"Le jour : récréation avant la lecture : {resultat}",
    )
    verifier(
        "Récréation 10:00-10:15" in await page.evaluate(f"{JOUR}('jeudi')"),
        "Le jour ne change pas l'emploi du temps",
    )


async def verifier_le_panneau_d_une_pause(page, errs, navigateur):
    """Vérifie le panneau d'une pause : ses horaires font suivre ses voisines."""
    # panneau d'une pause (Le jour) : ses horaires font suivre ses voisines
    await page.click(
        '#apresClassePreparation .ligneJour.journeePause:has(.creneauTitre:text-is("Récréation")) .journeePauseTitre'
    )
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("[$('#panneauEdit #grilleTitre')?.value, !!$('#panneauEdit #grilleDecaler')]")
        == ["Récréation", False],
        "un clic sur la pause ouvre son panneau (sans « Décaler la suite »)",
    )
    await page.fill("#panneauEdit #grilleDebut", "09:10")
    await page.press("#panneauEdit #grilleDebut", "Enter")
    await page.wait_for_timeout(400)
    await page.fill("#panneauEdit #grilleFin", "09:25")
    await page.press("#panneauEdit #grilleFin", "Enter")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(f"{TEXTE_CRENEAUX}(planDuJour(new Date(2026, 10, 5))?.plan || [])")
    verifier(
        resultat.startswith("Rituels 08:30-09:00 | Récréation 09:10-09:25 | Lecture 09:25-10:15")
        or resultat.startswith("Rituels 08:30-09:10 | Récréation 09:10-09:25 | Lecture 09:25-10:15"),
        f"panneau de la pause : {resultat}",
    )
    await page.keyboard.press("Escape")

    # ---------- fichiers cachés du Mac dans reglages/postes ----------
    await page.evaluate("""(async () => { const d = await Store.sousDossier(['reglages', 'postes'], true);
      for (const n of ['._0d0b9c47-3ff9-48e0-8ea9-9aafb90f99df.json', '._adb57a7c-97a3-4237-b404-87b0c816e8b8.json']){
        const w = await (await d.getFileHandle(n, {create:true})).createWritable(); await w.write(new Uint8Array([0, 5, 22, 7, 0, 2, 0, 0, 77, 97, 99])); await w.close(); }
      JournalErreurs.vider(); await Dossier.lirePostes(); })()""")
    resultat = await page.evaluate("JSON.stringify(JournalErreurs.liste())")
    verifier("illisible" not in resultat, f"fichiers « ._ » du Mac ignorés : {resultat[:200]}")

    await page.screenshot(path="pauses_deplacer.png")
    verifier(not errs, f"erreurs JS : {errs}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios du déplacement des pauses."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T07:20")
        await page.click("#btnStart")
        await verifier_les_bornes_d_une_pause(page)
        await verifier_la_bande_glissee(page)
        await verifier_la_bande_trop_loin(page)
        await verifier_le_panneau_de_la_bande(page)
        await verifier_la_pause_propre_a_un_jour(page)
        await verifier_la_pause_glissee_dans_le_jour(page)
        await verifier_le_panneau_d_une_pause(page, errs, navigateur)


asyncio.run(main())
