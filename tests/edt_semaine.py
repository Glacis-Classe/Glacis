"""Emploi du temps et semaine (grilles horaires) : glisser d'un jour à l'autre (sur une activité : échange ; sur son tiers droit :
en même temps), copier une journée, rituel rattaché à une matière, volume horaire de la semaine."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'francais',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'balle'},{debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'},{debut:'11:00',fin:'11:30',titre:'Anglais',type:'anglais',icone:'bulle'}]"""
TEXTE_CRENEAUX = "(l => l.map(s => s.titre + ' ' + s.debut + '-' + s.fin + (s.parallele ? ' //' : '') + (s.niveau ? ' ' + s.niveau : '')).join(' | '))"


async def poser(page, depart, vers, cote=False):
    """grille : attraper une activité par le haut et la lâcher sur une autre (à gauche : échanger ; tiers droit : en même temps)"""
    boite_depart = await page.locator(depart).first.bounding_box()
    boite_arrivee = await page.locator(vers).first.bounding_box()
    depart_x, depart_y = (
        boite_depart["x"] + boite_depart["width"] * 0.4,
        boite_depart["y"] + min(8, boite_depart["height"] * 0.3),
    )
    x1, y1 = (
        boite_arrivee["x"] + boite_arrivee["width"] * (0.88 if cote else 0.3),
        boite_arrivee["y"] + boite_arrivee["height"] / 2,
    )
    await page.mouse.move(depart_x, depart_y)
    await page.mouse.down()
    await page.mouse.move((depart_x + x1) / 2, (depart_y + y1) / 2, steps=5)
    await page.mouse.move(x1, y1, steps=5)
    await page.wait_for_timeout(80)
    await page.mouse.up()
    await page.wait_for_timeout(450)


CARTE = lambda zone, jour, titre: f'{zone} .grilleJour[{jour}] .grilleCarte:has(.grilleCarteTitre:text-is("{titre}"))'


VENDREDI = """[{debut:'08:30',fin:'09:00',titre:'Calcul mental',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Écriture',type:'francais',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'balle'},{debut:'10:15',fin:'11:00',titre:'Sport',type:'eps',icone:'balle'}]"""


async def verifier_le_volume_horaire(page):
    """Vérifie le bouton Volume horaire et le total de la semaine."""
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']})"
    )
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:{{...Object.fromEntries(['lundi','mardi','jeudi'].map(j => [j, {TYPE}])), vendredi:{VENDREDI}}}}}); Store.set('cj', {{jours:{{}}}})"
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")

    # ---------- emploi du temps : volume horaire de la semaine ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(500)
    verifier(
        "10 h 30" in await page.locator("#semaineVolumeHoraire").text_content(),
        "bouton Volume horaire avec le total de la semaine",
    )
    await page.click("#semaineVolumeHoraire")
    await page.wait_for_timeout(300)
    lire_totaux = "Object.fromEntries([...document.querySelectorAll('#semaineTotauxZone tbody tr[data-matiere-semaine]')].map(r => [r.dataset.matiereSemaine, r.querySelectorAll('td')[1].textContent.trim()]))"
    resultat = await page.evaluate(lire_totaux)
    # 3 jours × (Rituels 30 min, Lecture 1 h, Maths 45 min, Anglais 30 min) + vendredi (rituel 30, français 1 h, EPS 45)
    verifier(
        resultat.get("rituel") == "2 h"
        and resultat.get("maths") == "2 h 15"
        and resultat.get("eps") == "45 min"
        and "pause" not in resultat,
        f"volume horaire : {resultat}",
    )
    verifier(
        await page.evaluate("document.querySelector('#semaineTotauxZone tfoot td:nth-child(2)').textContent.trim()")
        == "10 h 30",
        "total de la semaine",
    )
    await page.screenshot(path="edt-volume.png")
    await page.click(".fenetreDialogue [data-annuler]")
    await page.wait_for_timeout(200)
    return lire_totaux


async def verifier_le_rituel_rattache_a_une_matiere(page, lire_totaux):
    """Vérifie qu'on peut rattacher un rituel à une matière."""
    # ---------- rattacher un rituel à une matière ----------
    carte_vendredi = lambda titre: CARTE("#egType", 'data-jour-semaine="vendredi"', titre)
    carte_jeudi = lambda titre: CARTE("#egType", 'data-jour-semaine="jeudi"', titre)
    verifier(
        await page.locator(f"{carte_vendredi('Calcul mental')} .semaineCompteur").count() == 1
        and await page.locator(f"{carte_vendredi('Écriture')} .semaineCompteur").count() == 0,
        "puce « → matière ? » seulement sur un rituel",
    )
    await page.click(carte_vendredi("Calcul mental"))
    await page.wait_for_timeout(300)
    await page.select_option("#panneauEdit #grilleRituelRattache", "maths")
    await page.wait_for_timeout(500)
    await page.keyboard.press("Escape")
    verifier(
        await page.evaluate("Store.get('edt').jours.vendredi[0].compte") == "maths",
        "rituel rattaché aux maths (enregistré)",
    )
    verifier(
        "Maths" in await page.locator(f"{carte_vendredi('Calcul mental')} .semaineCompteur").text_content(),
        "la puce montre la matière",
    )
    await page.click("#semaineVolumeHoraire")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(lire_totaux)
    verifier(
        resultat.get("rituel") == "1 h 30" and resultat.get("maths") == "2 h 45",
        f"le rituel compte en maths : {resultat}",
    )
    verifier(
        await page.evaluate("document.querySelector('#semaineTotauxZone tfoot td:nth-child(2)').textContent.trim()")
        == "10 h 30",
        "le total ne change pas",
    )
    await page.click(".fenetreDialogue [data-annuler]")
    await page.wait_for_timeout(200)
    return carte_vendredi, carte_jeudi


async def verifier_le_glisser_d_un_jour_a_l_autre(page, carte_vendredi, carte_jeudi):
    """Vérifie le glisser d'un jour à l'autre : échange, en même temps, un seul Annuler."""
    # ---------- glisser d'un jour à l'autre (emploi du temps) ----------
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await poser(page, carte_vendredi("Sport"), carte_jeudi("Anglais"))  # Sport (vendredi) ↔ Anglais (jeudi)
    resultat = await page.evaluate(
        f"[{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi), {TEXTE_CRENEAUX}(Store.get('edt').jours.vendredi)]"
    )
    verifier(
        "Sport 11:00-11:30" in resultat[0]
        and "Anglais" not in resultat[0]
        and "Anglais 10:15-11:00" in resultat[1]
        and "Sport" not in resultat[1],
        f"échange entre deux jours : {resultat}",
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await poser(
        page, carte_vendredi("Écriture"), carte_jeudi("Rituels"), cote=True
    )  # Écriture (vendredi) → en même temps que les Rituels du jeudi
    resultat = await page.evaluate(
        f"[{TEXTE_CRENEAUX}(Store.get('edt').jours.jeudi), {TEXTE_CRENEAUX}(Store.get('edt').jours.vendredi)]"
    )
    verifier(
        "Écriture 08:30-09:00 //" in resultat[0] and "Écriture" not in resultat[1],
        f"en même temps, dans un autre jour : {resultat}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[Store.get('edt').jours.jeudi.some(s => s.titre === 'Écriture'), Store.get('edt').jours.vendredi.some(s => s.titre === 'Écriture')]"
    )
    verifier(resultat == [False, True], f"un seul Annuler pour les deux jours : {resultat}")


async def verifier_la_copie_d_une_journee(page, errs, navigateur):
    """Vérifie la copie d'une journée de l'emploi du temps, et que La semaine ne le change pas."""
    # ---------- copier une journée (emploi du temps) ----------
    await page.click('#egType [data-copie-type="lundi"]')
    await page.wait_for_timeout(300)
    await page.check('.fenetreDialogue input[value="vendredi"]')
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "JSON.stringify(Store.get('edt').jours.vendredi) === JSON.stringify(Store.get('edt').jours.lundi) && JSON.stringify(Store.get('edt').jours.mardi) !== JSON.stringify(Store.get('edt').jours.jeudi)"
    )
    verifier(resultat, "lundi copié vers vendredi seulement")
    await page.screenshot(path="edt-semaine-type.png")

    # ---------- la semaine (cahier journal) : glisser d'un jour à l'autre, copier ----------
    await page.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 2))")
    await page.wait_for_timeout(500)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await poser(
        page,
        CARTE("#egSem", 'data-date-jour="2026-11-02"', "Lecture"),
        CARTE("#egSem", 'data-date-jour="2026-11-03"', "Maths"),
    )  # Lecture (lundi) ↔ Maths (mardi)
    resultat = await page.evaluate(
        f"[{TEXTE_CRENEAUX}(planDuJour(new Date(2026, 10, 2))?.plan || []), {TEXTE_CRENEAUX}(planDuJour(new Date(2026, 10, 3))?.plan || [])]"
    )
    verifier(
        "Maths 09:00-10:00" in resultat[0] and "Lecture 10:15-11:00" in resultat[1],
        f"semaine : échange entre lundi et mardi : {resultat}",
    )
    verifier(
        await page.evaluate("Store.get('edt').jours.lundi[1].titre") == "Lecture",
        "la semaine ne change pas l'emploi du temps",
    )
    await page.click('#egSem [data-jour-copie="2026-11-02"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.locator('.fenetreDialogue input[value="2026-11-03"]').count() == 1
        and await page.locator('.fenetreDialogue input[value="2026-11-02"]').count() == 0,
        "copie : les autres jours de la semaine sont proposés",
    )
    await page.check('.fenetreDialogue input[value="2026-11-06"]')
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "JSON.stringify(planDuJour(new Date(2026, 10, 6))?.plan) === JSON.stringify(planDuJour(new Date(2026, 10, 2))?.plan)"
    )
    verifier(resultat, "journée du lundi copiée vers le vendredi")
    await page.screenshot(path="edt-semaine.png")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios de La semaine de l'emploi du temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T07:20")
        await page.click("#btnStart")
        lire_totaux = await verifier_le_volume_horaire(page)
        carte_vendredi, carte_jeudi = await verifier_le_rituel_rattache_a_une_matiere(page, lire_totaux)
        await verifier_le_glisser_d_un_jour_a_l_autre(page, carte_vendredi, carte_jeudi)
        await verifier_la_copie_d_une_journee(page, errs, navigateur)


asyncio.run(main())
