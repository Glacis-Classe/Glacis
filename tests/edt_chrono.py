"""Emploi du temps : « Questionner le monde » partagé entre sciences et histoire-géographie
(choix de l'activité, sinon son titre, sinon la moitié dans chaque domaine), « Compte en » dans le panneau, activité ∥ jamais
comptée en plus (cours double compris), ligne Total dans la comparaison ; calque de chronobiologie (désactivé par défaut) :
jauge de vigilance le long de chaque jour selon l'âge moyen de la classe, effets du jour de la semaine, légende et aide,
pastille dans « Le jour », La semaine."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

EDT = """() => { Code.exiger = async () => true;
  Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']});
  const j = l => l.map(([debut, fin, titre, type, icone, x]) => ({debut, fin, titre, type, icone, ...(x || {})}));
  const lundi = j([['08:30','09:00','Accueil','rituel','calendrier',{compte:'francais'}], ['09:00','10:00','Lecture','francais','livre'], ['10:00','10:15','Récréation','pause','soleil'],
    ['10:15','11:30','Mathématiques','maths','nombres'], ['11:30','13:30','Pause méridienne','pause','repas'], ['13:30','14:30','Questionner le monde','qlm','globe'],
    ['14:30','15:00','Météo','rituel','calendrier',{compte:'qlm'}], ['15:00','15:15','Récréation','pause','soleil'], ['15:15','16:00','Sciences : le vivant','qlm','globe'], ['16:00','16:30','Histoire','qlm','globe']]);
  const mardi = j([['08:30','09:00','Accueil','rituel','calendrier'], ['09:00','10:00','Lecture','francais','livre'], ['10:00','10:15','Récréation','pause','soleil'],
    ['10:15','11:30','Mathématiques','maths','nombres'], ['11:30','13:30','Pause méridienne','pause','repas'], ['13:30','14:30','Le monde','qlm','globe',{domaine:'hge'}],
    ['13:30','14:30','Atelier ∥','qlm','loupe',{parallele:true}], ['14:30','15:00','EPS','eps','ballon'], ['15:00','15:15','Récréation','pause','soleil'], ['15:15','16:30','Arts','arts','palette']]);
  Store.set('edt', {jours:{lundi, mardi, jeudi:structuredClone(mardi), vendredi:structuredClone(mardi)}}); Store.set('cj', {jours:{}, imports:{}, bilans:{}}); assurerIdsCreneaux(); }"""


async def ouvrir_et_verifier_les_parts(playwright):
    """Ouvre l'emploi du temps et vérifie le volume de chaque matière."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await page.goto(url() + "?t=2026-11-17T10:40")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(EDT)
    await page.wait_for_timeout(300)

    # ---------- questionner le monde, partagé (grille du CP de 2026) ----------
    resultat = await page.evaluate(
        "[['Questionner le monde','globe'], ['Sciences : le vivant','globe'], ['Histoire','globe'], ['Découverte','loupe'], ['Le temps qui passe','globe']].map(([titre, icone]) => EdtHoraires.partQlm({titre, icone}, icone))"
    )
    verifier(
        resultat == ["moitie", "sci", "hge", "sci", "hge"],
        f"le domaine deviné : titre, puis loupe, sinon moitié-moitié : {resultat}",
    )
    volumes = await page.evaluate(
        "(c => ({sci:c.par.sci, hge:c.par.hge, part:c.partages.sci, total:c.total}))(EdtHoraires.calcul('CP', EdtHoraires.jours()))"
    )
    # lundi : QLM 60 (30/30), Météo 30 (sci), Sciences 45 (sci), Histoire 30 (hge) ; mardi, jeudi, vendredi : « Le monde » 60 (hge), atelier ∥ non compté
    verifier(
        volumes["sci"] == 30 + 30 + 45 and volumes["hge"] == 30 + 30 + 3 * 60 and volumes["part"] == 30,
        f"sciences 1 h 45, histoire-géographie 4 h, dont 30 min partagées : {volumes}",
    )
    total_qlm = await page.evaluate("EdtSemaine.totaux(EdtHoraires.jours()).T.qlm?.['']")
    verifier(
        total_qlm == 60 + 30 + 45 + 30 + 3 * 60,
        f"volume par matière : l'atelier ∥ n'est pas compté en plus ({total_qlm})",
    )
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), niveaux:['CP','CE1']})")
    volumes_deux_niveaux = await page.evaluate(
        "[EdtHoraires.calcul('CP', EdtHoraires.jours()).par.sci, EdtSemaine.totaux(EdtHoraires.jours()).T.qlm?.CP]"
    )
    verifier(
        volumes_deux_niveaux == [105, 345],
        f"cours double : l'activité ∥ ne compte pas en plus non plus : {volumes_deux_niveaux}",
    )
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), niveaux:['CP']})")
    return navigateur, page, errs, resultat


async def verifier_compte_en(page, resultat):
    """Vérifie le panneau « Compte en » : selon le titre, moitié-moitié ou entièrement."""
    # ---------- le panneau : « Compte en » ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(700)
    await page.click(
        '#egType .grilleJour[data-jour-semaine="lundi"] .grilleCarte:has(.grilleCarteTitre:text-is("Questionner le monde"))'
    )
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#panneauEdit [data-dom]')].map(b => b.textContent.trim() + (b.classList.contains('on') ? '*' : ''))"
    )
    verifier(
        len(resultat) == 4 and resultat[0].endswith("*") and "Moitié" in resultat[0],
        f"« Compte en » : selon le titre (moitié-moitié) choisi : {resultat}",
    )
    await page.click('#panneauEdit [data-dom="sci"]')
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("Store.get('edt').jours.lundi.find(s => s.titre === 'Questionner le monde').domaine")
        == "sci",
        "le choix « Sciences » est gardé sur l'activité",
    )
    verifier(
        await page.evaluate("EdtHoraires.calcul('CP', EdtHoraires.jours()).par.sci") == 135,
        "et compte entièrement en sciences (60 min au lieu de 30)",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    await page.click(
        '#egType .grilleJour[data-jour-semaine="lundi"] .grilleCarte:has(.grilleCarteTitre:text-is("Lecture"))'
    )
    await page.wait_for_timeout(300)
    verifier(
        await page.locator("#panneauEdit [data-dom]").count() == 0,
        "pas de « Compte en » pour une autre matière",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    # la comparaison : une ligne Total
    await page.evaluate("const q = Store.get('prefs'); q.edtEcart = true; Store.set('prefs', q); Preparer.rendre()")
    await page.wait_for_timeout(500)
    await page.click("#semaineVolumeHoraire")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('.fenetreDialogue .horairesTotal td')].map(x => x.textContent.trim())"
    )
    verifier(
        len(resultat) == 5 and resultat[0].startswith("Total") and resultat[3] == "24 h",
        f"comparaison : ligne Total, cible 24 h : {resultat}",
    )
    await page.evaluate(
        "document.querySelectorAll('.fenetreDialogue [data-annuler]').forEach(x => x.click()); const q = Store.get('prefs'); q.edtEcart = false; Store.set('prefs', q); Preparer.rendre()"
    )
    await page.wait_for_timeout(500)
    return resultat


async def verifier_chronobiologie(page, resultat):
    """Vérifie le calque de chronobiologie, désactivé par défaut."""
    # ---------- chronobiologie ----------
    verifier(
        await page.evaluate(
            "[!!Store.get('prefs').edtChrono, document.querySelectorAll('.grilleChronobiologie').length, !!$('#chronobiologieBandeVigilance')]"
        )
        == [False, 0, False],
        "calque désactivé par défaut",
    )
    await page.click("#horairesBandeZone [data-chr]")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        "[!!Store.get('prefs').edtChrono, document.querySelectorAll('#egType .grilleJour .grilleChronobiologie').length, document.querySelectorAll('#egType .grilleJour').length, !!$('#chronobiologieBandeVigilance'), EdtChrono.cleProfil()]"
    )
    verifier(
        resultat[0] and resultat[1] == resultat[2] == 4 and resultat[3] and resultat[4] == "CP",
        f"une jauge par jour, la légende, profil CP-CE1 : {resultat}",
    )
    resultat = await page.evaluate(
        "[[600, 2], [840, 2], [570, 1], [570, 2], [570, 4], [690, 2], [930, 4], [510, 2]].map(([m, j]) => EdtChrono.niveau(m, j))"
    )
    verifier(
        resultat == [3, 1, 2, 2, 3, 1, 3, 1],
        f"vigilance : 10 h forte, 14 h faible, 9 h 30 moyenne le lundi et le mardi, forte le jeudi ; 11 h 30 faible, 15 h 30 forte, 8 h 30 faible : {resultat}",
    )
    resultat = await page.evaluate(
        """(() => { const j = document.querySelector('#egType .grilleJour[data-jour-semaine="mardi"] .grilleChronobiologie'), e = [...j.children];
      const c = document.querySelector('#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte').getBoundingClientRect(), jr = j.getBoundingClientRect();
      return [e.some(x => x.classList.contains('chronoDegre3')), e.some(x => x.classList.contains('chronoDegre1')), e.every(x => x.title.includes('vigilance')), c.left >= jr.right]; })()"""
    )
    verifier(
        resultat == [True, True, True, True],
        f"jauge : forte et faible, conseil au survol, les cartes laissent la jauge visible : {resultat}",
    )
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), niveaux:['CM2']})")
    resultat = await page.evaluate("[EdtChrono.cleProfil(), EdtChrono.niveau(840, 2)]")
    verifier(resultat == ["CM", 2], f"CM2 : le creux du début d'après-midi s'atténue : {resultat}")
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), niveaux:['GS','CP'], niveau:{Alice:'GS', Bruno:'GS', 'Chloé':'GS', David:'CP'}})"
    )
    return resultat


async def verifier_niveau_des_eleves(navigateur, page, errs, resultat):
    """Vérifie que le volume dépend du niveau de chaque élève (trois en GS, un au CP)."""
    verifier(
        await page.evaluate("EdtChrono.cleProfil()") == "GS",
        "âge moyen d'après le niveau de chaque élève (trois en GS, un au CP)",
    )
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), niveaux:['CP'], niveau:{}}); Preparer.rendre()")
    await page.wait_for_timeout(500)
    await page.click("#chronobiologieBandeVigilance [data-chr-aide]")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(
            "!!document.querySelector('.fenetreDialogue')?.textContent.includes('Académie nationale de médecine')"
        ),
        "l'aide donne les repères et leurs sources",
    )
    await page.evaluate("document.querySelectorAll('.fenetreDialogue [data-annuler]').forEach(x => x.click())")
    await page.wait_for_timeout(300)
    await page.screenshot(path="edt-chrono.png")
    # La semaine et Le jour
    await page.evaluate("Preparer.onglet = 'semaine'; Preparer.rendre()")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#egSem .grilleChronobiologie').length > 0, !!$('#chronobiologieBandeVigilance'), !!document.querySelector('#vuePreparer [data-chr].on')]"
    )
    verifier(resultat == [True, True, True], f"La semaine : jauges, légende, bouton allumé : {resultat}")
    await page.evaluate("Preparer.onglet = 'jour'; Preparer.rendre()")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#vuePreparer .ligneJour .chronoPastille').length, document.querySelectorAll('#vuePreparer .ligneJour.ligneDePreparation').length]"
    )
    verifier(
        resultat[0] > 0 and resultat[0] == resultat[1],
        f"Le jour : une pastille devant l'heure de chaque activité : {resultat}",
    )
    await page.evaluate("Preparer.onglet = 'semaine'; Preparer.rendre()")
    await page.wait_for_timeout(500)
    await page.click("#vuePreparer [data-chr]")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "[!!Store.get('prefs').edtChrono, document.querySelectorAll('.grilleChronobiologie').length]"
        )
        == [False, 0],
        "le calque se masque",
    )
    verifier(not errs, f"erreurs JS : {errs}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie le volume des matières de l'emploi du temps : « Compte en », chronobiologie et niveau de chaque élève."""
    async with async_playwright() as playwright:
        navigateur, page, errs, resultat = await ouvrir_et_verifier_les_parts(playwright)

        resultat = await verifier_compte_en(page, resultat)

        resultat = await verifier_chronobiologie(page, resultat)
        await verifier_niveau_des_eleves(navigateur, page, errs, resultat)


asyncio.run(main())
