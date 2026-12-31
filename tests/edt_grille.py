"""Emploi du temps, grille horaire (la grille seule, plus de vue en liste) :
4 a — axe commun (14 h du lundi en face de 14 h du mardi), hauteurs proportionnelles avec un minimum lisible, bandes des
pauses, jour courant et trait « maintenant », sans défilement horizontal en 1920 × 1080 et 1366 × 768, La semaine en grille,
pas de bascule ni de liste ; 4 b — glisser (pas de 5 minutes, refus en rouge sur un moment occupé, vers un autre jour),
lâcher sur une activité (échange, d'un jour à l'autre aussi ; tiers droit : en même temps), tirer le bord bas avec et sans
« Décaler la suite », panneau d'édition (titre, matière, horaires, description, rituel rattaché, ∥ En même temps, scinder,
fusionner, retirer), nouvelle matière, activité créée d'un clic dans un créneau vide ou par « + » en haut d'un jour,
cours double (voies), Échap, mode léger ; chaque geste s'annule."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS, jusqua, verifier

GRILLE = base64.b64encode(open(FICHIERS / "emploi-du-temps-grille.xlsx", "rb").read()).decode()


CARTE = lambda jour, titre: (
    f'#egType .grilleJour[data-jour-semaine="{jour}"] .grilleCarte:has(.grilleCarteTitre:text-is("{titre}"))'
)
TROUVER_CARTE = "((j, t) => [...document.querySelectorAll(`#egType .grilleJour[data-jour-semaine=\"${j}\"] .grilleCarte`)].find(c => c.querySelector('.grilleCarteTitre')?.textContent === t))"
LUNDI = "j => Store.get('edt').jours[j].map(s => s.titre + ' ' + s.debut + '-' + s.fin)"


async def glisser(page, sel, dy, dx=0, poignee=False):
    """Glisse une activité (ou sa poignée du bas) de la valeur voulue, souris appuyée, et rend la zone mesurée."""
    element = page.locator(sel + (" .grillePoigneeDeDuree" if poignee else "")).first
    boite = await element.bounding_box()
    x, y = (
        boite["x"] + boite["width"] / 2,
        boite["y"] + (boite["height"] / 2 if poignee else min(10, boite["height"] * 0.35)),
    )
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx / 2, y + dy / 2, steps=4)
    await page.mouse.move(x + dx, y + dy, steps=4)
    rouge = await page.evaluate("!!document.querySelector('.grilleCarte.geste.conflit')")
    await page.mouse.up()
    await page.wait_for_timeout(600)
    return rouge


async def pixels(page, horaire_depart, horaire_arrivee):
    """L'écart en pixels entre deux horaires sur l'axe de la grille."""
    return await page.evaluate(
        "([a, b]) => EdtGrille.L.y(minutesDepuisMinuit(b)) - EdtGrille.L.y(minutesDepuisMinuit(a))",
        [horaire_depart, horaire_arrivee],
    )


async def verifier_la_grille_seule(page):
    """Vérifie que l'emploi du temps est une grille seule : quatre jours, axe commun, bandes des pauses."""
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

    # ---------- 4 a : la grille en lecture ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        """(() => { const g = $('#egType'), top = t => document.querySelector(t)?.getBoundingClientRect().top;
      const h = t => document.querySelector(t)?.getBoundingClientRect().height;
      return {grille:!!g, liste:!!$('#ppType'), jours:[...document.querySelectorAll('#egType .grilleJour')].map(x => x.dataset.jourSemaine), bandes:[...document.querySelectorAll('#egType .grilleBande b')].map(x => x.textContent),
        auj:$('#egType .grilleJour.auj')?.dataset.jourSemaine, maint:!!$('#egType .grilleHeureActuelle'), debord:document.scrollingElement.scrollWidth > innerWidth || g.scrollWidth > g.clientWidth + 1,
        bas:g.getBoundingClientRect().bottom <= innerHeight, seg:!!$('.preparerSemaineEntete [data-eg-vue]')}; })()"""
    )
    verifier(
        resultat["grille"] and not resultat["liste"] and not resultat["seg"],
        f"Emploi du temps : la grille seule, sans bascule ({resultat})",
    )
    verifier(resultat["jours"] == ["lundi", "mardi", "jeudi", "vendredi"], f"quatre jours : {resultat['jours']}")
    verifier(
        resultat["bandes"] == ["Récréation", "Pause méridienne", "Récréation"],
        f"pauses communes en bandes : {resultat['bandes']}",
    )
    verifier(resultat["auj"] == "jeudi" and resultat["maint"], "jour courant et trait « maintenant »")
    verifier(not resultat["debord"] and resultat["bas"], "1920 × 1080 : tout tient, sans défilement horizontal")
    rectangles = await page.evaluate(
        f"""[['lundi', 'EPS — fil A'], ['mardi', 'EPS — fil B'], ['lundi', 'Accueil et rituels'], ['lundi', 'Arts plastiques']].map(([j, t]) => {{ const r = {TROUVER_CARTE}(j, t).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }})"""
    )
    verifier(
        rectangles[0][0] == rectangles[1][0],
        f"14 h du lundi en face de 14 h du mardi : {rectangles[0]} {rectangles[1]}",
    )
    verifier(
        rectangles[2][1] >= 20 and rectangles[3][1] > rectangles[2][1] * 1.5,
        f"hauteurs : 15 min lisible, 45 min plus haute : {rectangles[2]} {rectangles[3]}",
    )
    await page.screenshot(path="edt_grille.png")


async def verifier_la_semaine_en_grille(page):
    """Vérifie La semaine en grille : jours, ✎ d'un jour, chevauchement en rouge."""
    # La semaine en grille
    await page.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 9))")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        "[[...document.querySelectorAll('#egSem .grilleJourEntete b')].map(x => x.textContent), !!$('#egSem .grilleJour.auj'), document.querySelectorAll('#egSem [data-jour-preparation]').length]"
    )
    verifier(
        resultat[0][:2] == ["Lundi 9", "Mardi 10"]
        and resultat[1]
        and resultat[2] == 4
        and not await page.evaluate("!!$('#ppSem')"),
        f"La semaine en grille : {resultat}",
    )
    await page.click('#egSem [data-jour-preparation="2026-11-10"]')
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("Preparer.onglet === 'jour' && texteDeLaDate(Preparer.date) === '2026-11-10'"),
        "✎ d'un jour de la semaine : Le jour",
    )

    # ---------- 4 b : gestes ----------
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(600)
    # moment occupé : rouge pendant le geste, puis refus
    rouge = await glisser(page, CARTE("lundi", "Français — écriture"), await pixels(page, "09:40", "09:55"))
    verifier(rouge, "chevauchement en rouge pendant le geste")
    verifier(
        "Français — écriture 09:40-10:10" in await page.evaluate(LUNDI, "lundi"),
        "moment occupé : l'activité reprend sa place",
    )


async def verifier_retirer_une_activite(page):
    """Vérifie qu'on peut retirer une activité depuis le panneau, puis annuler."""
    # panneau : retirer « Français — compréhension » (lundi), puis Annuler et retirer de nouveau
    await page.click(CARTE("lundi", "Français — compréhension"))
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("$('#panneauEdit #grilleTitre')?.value") == "Français — compréhension",
        "un clic ouvre le panneau d'édition",
    )
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(500)
    verifier(
        not any("compréhension" in x for x in await page.evaluate(LUNDI, "lundi"))
        and not await page.evaluate("!!$('#panneauEdit')"),
        "Retirer",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    verifier(any("compréhension" in x for x in await page.evaluate(LUNDI, "lundi")), "Retirer s'annule")
    await page.click(CARTE("lundi", "Français — compréhension"))
    await page.wait_for_timeout(300)
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(500)
    # glisser de 10 minutes dans le créneau libéré (pas de 5 minutes)
    await glisser(page, CARTE("lundi", "Français — dictée"), await pixels(page, "11:00", "11:10"))
    lignes = await page.evaluate(LUNDI, "lundi")
    verifier(
        "Français — dictée 11:10-11:25" in lignes,
        f"glisser : 11 h 10 – 11 h 25 ({[x for x in lignes if 'dictée' in x]})",
    )
    verifier(await page.evaluate("/déplacé à 11 h 10/.test($('#ppAnnuler').title)"), "glisser : geste annulable")
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    verifier("Français — dictée 11:00-11:15" in await page.evaluate(LUNDI, "lundi"), "glisser : annulé")


async def verifier_le_glisser_vers_un_autre_jour(page):
    """Vérifie le glisser vers un autre jour, le bord bas et « Décaler la suite »."""
    # vers un autre jour : « Français — grammaire et orthographe » du mardi au lundi, même heure ; un seul Annuler
    boite_dictee = await page.locator(CARTE("lundi", "Français — dictée")).bounding_box()
    boite_grammaire = await page.locator(CARTE("mardi", "Français — grammaire et orthographe")).bounding_box()
    await glisser(
        page, CARTE("mardi", "Français — grammaire et orthographe"), 0, boite_dictee["x"] - boite_grammaire["x"]
    )
    resultat = await page.evaluate(
        "[Store.get('edt').jours.lundi.some(s => /grammaire/.test(s.titre) && s.debut === '11:15'), Store.get('edt').jours.mardi.some(s => /grammaire/.test(s.titre))]"
    )
    verifier(resultat == [True, False], f"glisser vers un autre jour : {resultat}")
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        "[Store.get('edt').jours.lundi.some(s => /grammaire/.test(s.titre)), Store.get('edt').jours.mardi.some(s => /grammaire/.test(s.titre))]"
    )
    verifier(resultat == [False, True], f"un seul Annuler pour les deux jours : {resultat}")
    # tirer le bord bas : -10 minutes, « Décaler la suite » (par défaut) puis sans
    await glisser(page, CARTE("lundi", "Français — le code"), -(await pixels(page, "09:30", "09:40")), poignee=True)
    lignes = await page.evaluate(LUNDI, "lundi")
    verifier(
        "Français — le code 09:00-09:30" in lignes and "Français — écriture 09:30-10:00" in lignes,
        f"bord bas et « Décaler la suite » : {[x for x in lignes if 'code' in x or 'écriture' in x]}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    await page.evaluate("(() => { const p = Store.get('prefs'); p.edtDecaler = false; Store.set('prefs', p); })()")
    await glisser(page, CARTE("lundi", "Français — le code"), -(await pixels(page, "09:30", "09:40")), poignee=True)
    lignes = await page.evaluate(LUNDI, "lundi")
    verifier(
        "Français — le code 09:00-09:30" in lignes and "Français — écriture 09:40-10:10" in lignes,
        f"bord bas sans décaler : {[x for x in lignes if 'code' in x or 'écriture' in x]}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    await page.evaluate("(() => { const p = Store.get('prefs'); p.edtDecaler = true; Store.set('prefs', p); })()")


async def verifier_le_lacher_sur_une_activite(page):
    """Vérifie le lâcher sur une activité : échange, d'un jour à l'autre, en même temps."""

    # lâcher sur une activité : échange (même jour) ; d'un jour à l'autre ; tiers droit : en même temps ; un seul Annuler chacun
    async def poser(depart, vers, cote=False):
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
        classes = await page.evaluate(
            "[...document.querySelectorAll('.grilleCarte.cible, .grilleCarte.cibleCote')].map(x => x.className.includes('cibleCote') ? 'cote' : 'cible')"
        )
        await page.mouse.up()
        await page.wait_for_timeout(600)
        return classes

    classes = await poser(CARTE("lundi", "Français — dictée"), CARTE("lundi", "Mathématiques"))
    lignes = await page.evaluate(LUNDI, "lundi")
    verifier(
        classes == ["cible"] and "Français — dictée 10:30-11:00" in lignes and "Mathématiques 11:00-11:15" in lignes,
        f"lâcher sur une activité : elles échangent leurs horaires ({classes}, {[x for x in lignes if 'dictée' in x or 'Mathé' in x]})",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    verifier("Français — dictée 11:00-11:15" in await page.evaluate(LUNDI, "lundi"), "échange annulé")
    await poser(CARTE("lundi", "Arts plastiques"), CARTE("mardi", "Espace et temps"))
    resultat = await page.evaluate(
        "[Store.get('edt').jours.lundi.find(s => s.titre === 'Espace et temps'), Store.get('edt').jours.mardi.find(s => s.titre === 'Arts plastiques')].map(s => s && s.debut + '-' + s.fin)"
    )
    verifier(
        resultat == ["14:45-15:30", "14:45-15:10"],
        f"d'un jour à l'autre : les deux activités échangent leur jour, chacune prend l'horaire de l'autre : {resultat}",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[Store.get('edt').jours.lundi.some(s => s.titre === 'Arts plastiques'), Store.get('edt').jours.mardi.some(s => s.titre === 'Espace et temps')]"
    )
    verifier(resultat == [True, True], f"un seul Annuler pour l'échange entre deux jours : {resultat}")
    classes = await poser(CARTE("vendredi", "Éducation musicale"), CARTE("vendredi", "Anglais — séance B"), cote=True)
    resultat = await page.evaluate(
        "Store.get('edt').jours.vendredi.filter(s => /Éducation musicale|séance B/.test(s.titre)).map(s => s.titre + ' ' + s.debut + '-' + s.fin + (s.parallele ? ' //' : ''))"
    )
    verifier(
        classes == ["cote"]
        and sorted(resultat) == ["Anglais — séance B 14:00-14:25", "Éducation musicale 14:00-14:25 //"],
        f"tiers droit : en même temps ({classes}, {resultat})",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(500)


async def verifier_le_plus_en_haut_d_un_jour(page):
    """Vérifie le « + » en haut d'un jour : une activité après la dernière, le panneau s'ouvre sur son titre."""
    # « + » en haut d'un jour : une activité après la dernière, le panneau s'ouvre sur son titre
    await page.click('#egType .grilleJourEntete[data-jour-semaine="lundi"] [data-ajout]')
    await page.wait_for_timeout(500)
    verifier(
        await jusqua(page, "document.activeElement?.id === 'grilleTitre'"),
        "« + » : le panneau s'ouvre sur le titre",
    )
    await page.keyboard.type("Rangement")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(400)
    verifier(
        "Rangement 16:30-17:00" in await page.evaluate(LUNDI, "lundi"),
        "« + » : 16 h 30 – 17 h, après la dernière activité",
    )
    await page.click("#panneauEdit [data-autre-activite-b]")
    await page.wait_for_timeout(400)
    verifier(
        await jusqua(page, "document.activeElement?.id === 'grilleTitre' && document.activeElement.value === ''"),
        "∥ En même temps : le panneau s'ouvre sur un titre vide, et le reste ; curseur et texte : "
        + str(await page.evaluate("[document.activeElement?.id, document.activeElement?.value]")),
    )
    # Durcissement du 21 novembre 2026, défaut de Glacis : Préparer se dessine parfois deux fois pour un seul geste (dessin
    # différé, puis fin de l'enregistrement quand l'écriture tarde) ; le second dessin reprenait le curseur au titre et les
    # lettres suivantes partaient en raccourcis clavier. On rejoue ce second dessin au milieu de la saisie.
    await page.keyboard.type("Ate")
    await page.evaluate("Preparer.rendre(), 0")
    resultat = await page.evaluate(
        "[document.activeElement?.id, document.activeElement?.value, document.activeElement?.selectionStart]"
    )
    verifier(
        resultat == ["grilleTitre", "Ate", 3],
        f"un second dessin pendant la saisie garde le curseur et les lettres tapées : {resultat}",
    )
    await page.keyboard.type("lier libre")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "Store.get('edt').jours.lundi.filter(s => s.debut === '16:30').map(s => s.titre + (s.parallele ? ' //' : ''))"
    )
    verifier(sorted(resultat) == ["Atelier libre //", "Rangement"], f"panneau : ∥ En même temps : {resultat}")
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(300)
    await page.click(CARTE("lundi", "Rangement"))
    await page.wait_for_timeout(300)
    await page.click("#panneauEdit [data-retirer-creneau]")
    await page.wait_for_timeout(400)
    verifier(
        not any(x.startswith(("Rangement", "Atelier libre")) for x in await page.evaluate(LUNDI, "lundi")),
        "les deux activités retirées",
    )


async def verifier_le_panneau_d_edition(page):
    """Vérifie le panneau d'édition : titre, matière, horaires, description, scinder, fusionner."""
    # ---------- panneau d'édition ----------
    await page.click(CARTE("mardi", "Mathématiques"))
    await page.wait_for_timeout(300)
    await page.fill("#panneauEdit #grilleTitre", "Nombres et calcul")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(500)
    await page.click('#panneauEdit [data-matiere="francais"]')
    await page.wait_for_timeout(500)
    await page.fill("#panneauEdit #grilleDescription", "Séance du fichier")
    await page.click("#panneauEdit .grillePanneauEntete b")
    await page.wait_for_timeout(500)
    await page.fill("#panneauEdit #grilleFin", "10:55")
    await page.press("#panneauEdit #grilleFin", "Enter")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "(() => { const m = Store.get('edt').jours.mardi; const s = m.find(x => x.titre === 'Nombres et calcul'); return [s?.type, s?.detail, s?.fin, m.find(x => /dictée/.test(x.titre))?.debut, !!$('#panneauEdit')]; })()"
    )
    verifier(
        resultat == ["francais", "Séance du fichier", "10:55", "10:55", True],
        f"panneau : titre, matière, description, fin avec la suite décalée ; il reste ouvert : {resultat}",
    )
    verifier(
        await page.evaluate("$('#panneauEdit #grilleTitre').value") == "Nombres et calcul",
        "le panneau suit l'activité après chaque changement",
    )
    await page.click("#panneauEdit [data-scinder]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "Store.get('edt').jours.mardi.filter(x => x.titre === 'Nombres et calcul').map(x => x.debut + '-' + x.fin)"
    )
    verifier(resultat == ["10:30-10:45", "10:45-10:55"], f"Scinder : {resultat}")
    await page.click("#panneauEdit [data-fusionner]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "Store.get('edt').jours.mardi.filter(x => x.titre === 'Nombres et calcul').map(x => x.debut + '-' + x.fin)"
    )
    verifier(resultat == ["10:30-10:55"], f"Fusionner avec la suivante : {resultat}")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(not await page.evaluate("!!$('#panneauEdit')"), "Échap ferme le panneau")


async def verifier_le_rituel_rattache(page):
    """Vérifie le rituel rattaché à une matière et la création d'une nouvelle matière."""
    # rituel rattaché à une matière
    await page.click(CARTE("jeudi", "Accueil et rituels"))
    await page.wait_for_timeout(300)
    await page.select_option("#panneauEdit #grilleRituelRattache", "francais")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("Store.get('edt').jours.jeudi.find(x => x.titre === 'Accueil et rituels')?.compte")
        == "francais",
        "rituel rattaché à une matière",
    )
    # nouvelle matière
    await page.click("#panneauEdit [data-mt-nv]")
    await page.wait_for_timeout(300)
    await page.fill(".grilleNouvelleMatiereDialogue #grilleMatiereNom", "Piscine")
    await page.click('.grilleNouvelleMatiereDialogue [data-teinte-matiere="#1e9bd7"]')
    await page.click('.grilleNouvelleMatiereDialogue [data-icone-matiere="matiere-natation"]')
    await page.click(".grilleNouvelleMatiereDialogue [data-ok]")
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        "[Store.get('edt').types['x-piscine'], Store.get('edt').jours.jeudi.find(x => x.titre === 'Accueil et rituels')?.type, !!$('#panneauEdit [data-matiere=\"x-piscine\"].on')]"
    )
    verifier(
        resultat == [{"nom": "Piscine", "icone": "matiere-natation", "couleur": "#1e9bd7"}, "x-piscine", True],
        f"nouvelle matière créée et choisie : {resultat}",
    )
    await page.click("#panneauEdit [data-fermer-panneau]")
    await page.wait_for_timeout(200)
    # un clic dans un créneau vide : une activité à cette heure, titre à écrire
    await page.evaluate(
        "(() => { const e = structuredClone(Store.get('edt')); e.jours.vendredi = e.jours.vendredi.filter(s => s.debut !== '14:25'); Store.set('edt', e); Preparer.rendre(); })()"
    )
    await page.wait_for_timeout(500)
    col = await page.locator('#egType .grilleJour[data-jour-semaine="vendredi"]').bounding_box()
    y = await page.evaluate("EdtGrille.L.y(minutesDepuisMinuit('14:30'))")
    zone = await page.locator("#egType .grilleCorpsDuJour").bounding_box()
    await page.mouse.click(col["x"] + col["width"] / 2, zone["y"] + y)
    await page.wait_for_timeout(600)
    verifier(
        await page.evaluate("document.activeElement?.id") == "grilleTitre",
        "nouvelle activité : le panneau s'ouvre sur son titre",
    )
    await page.keyboard.type("Chorale")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate("Store.get('edt').jours.vendredi.find(s => s.titre === 'Chorale')")
    verifier(
        resultat and resultat["debut"] == "14:25" and resultat["fin"] == "14:45" and resultat["type"] == "musique",
        f"nouvelle activité : 14 h 25 – 14 h 45, matière devinée : {resultat}",
    )
    await page.keyboard.press("Escape")


async def choisir_le_pictogramme(page, icone, partout=False):
    """Choisit un pictogramme dans la palette, ouverte depuis le panneau, et rend ceux des activités « Français — le code » (« - » : aucun)."""
    await page.click('#panneauEdit [data-changer-pictogramme=""]')
    if partout:
        await page.check("[data-pictogramme-partout]")
    await page.click(f'[data-pictogramme-choisi="{icone}"]')
    await page.wait_for_timeout(500)
    return await page.evaluate(
        "Object.values(Store.get('edt').jours).flat().filter(x => x.titre === 'Français — le code').map(x => x.icone || '-')"
    )


async def verifier_la_palette_des_pictogrammes(page):
    """Vérifie le choix d'un pictogramme : un seul jour, tous les jours, gardé si le titre change, puis « Automatique »."""
    await page.click(CARTE("lundi", "Français — le code"))
    await page.wait_for_timeout(300)
    seul = await choisir_le_pictogramme(page, "matiere-poesie")
    verifier(
        seul[0] == "matiere-poesie" and len(seul) > 1 and set(seul[1:]) == {"-"},
        f"palette : le pictogramme de cette activité seulement : {seul}",
    )
    partout = await choisir_le_pictogramme(page, "bus", partout=True)
    verifier(set(partout) == {"bus"}, f"palette : toutes les activités du même titre : {partout}")
    await page.fill("#panneauEdit #grilleTitre", "Lecture à deux")
    await page.press("#panneauEdit #grilleTitre", "Enter")
    await page.wait_for_timeout(500)
    renommee = await page.evaluate("Store.get('edt').jours.lundi.find(x => x.titre === 'Lecture à deux')?.icone")
    verifier(renommee == "bus", f"palette : le pictogramme choisi reste quand le titre change : {renommee}")
    await choisir_le_pictogramme(page, "")
    automatique = await page.evaluate("'icone' in Store.get('edt').jours.lundi.find(x => x.titre === 'Lecture à deux')")
    verifier(not automatique, "palette : « Automatique » n'enregistre rien")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)


async def verifier_le_cours_double_en_voies(page, errs, navigateur):
    """Vérifie le cours double : une voie par niveau, et le mode léger."""
    # ---------- cours double : une voie par niveau ----------
    await page.evaluate(
        """(() => { Store.set('eleves', {...Store.get('eleves'), niveaux:['CP','CE1']}); const e = structuredClone(Store.get('edt'));
      e.jours.mardi.push({id:'ce1a', debut:'09:00', fin:'09:40', titre:'Lecture CE1', type:'francais', icone:'livre', niveau:'CE1'}); Store.set('edt', e); Preparer.rendre(); })()"""
    )
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        f"""(() => {{ const j = document.querySelector('#egType .grilleJour[data-jour-semaine="mardi"]').getBoundingClientRect(), x = s => document.querySelector(s).getBoundingClientRect();
      const a = {TROUVER_CARTE}('mardi', 'Lecture CE1').getBoundingClientRect(), b = {TROUVER_CARTE}('mardi', 'Français — le code').getBoundingClientRect(), c = {TROUVER_CARTE}('mardi', 'Accueil et rituels').getBoundingClientRect();
      return [a.left > j.left + j.width * .45, b.right < j.left + j.width * .55, c.width > j.width * .9, document.querySelectorAll('#egType .grilleJourEntete .grilleVoies').length]; }})()"""
    )
    verifier(
        resultat == [True, True, True, 4],
        f"cours double : CE1 à droite, CP à gauche, toute la classe sur la largeur : {resultat}",
    )
    await page.click(CARTE("mardi", "Lecture CE1"))
    await page.wait_for_timeout(300)
    await page.click('#panneauEdit [data-niveau=""]')
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("Store.get('edt').jours.mardi.find(s => s.id === 'ce1a')?.niveau === undefined"),
        "panneau : niveau « Toute la classe »",
    )
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), niveaux:['CP']}); EdtGrille.fermer()")
    # mode léger : panneau sans flou
    await page.evaluate("document.body.classList.add('leger')")
    await page.click(CARTE("lundi", "Accueil et rituels"))
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("getComputedStyle($('#panneauEdit')).backdropFilter") in ("none", ""),
        "mode léger : panneau sans flou",
    )
    await page.evaluate("document.body.classList.remove('leger'); EdtGrille.fermer()")
    # 1366 × 768
    await page.set_viewport_size({"width": 1366, "height": 768})
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        "[document.scrollingElement.scrollWidth <= innerWidth, $('#egType').scrollWidth <= $('#egType').clientWidth + 1]"
    )
    verifier(resultat == [True, True], f"1366 × 768 : pas de défilement horizontal : {resultat}")
    await page.screenshot(path="edt_grille_1366.png")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios de la grille horaire de l'emploi du temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-12T10:40")
        await page.click("#btnStart")
        await verifier_la_grille_seule(page)
        await verifier_la_semaine_en_grille(page)
        await verifier_retirer_une_activite(page)
        await verifier_le_glisser_vers_un_autre_jour(page)
        await verifier_le_lacher_sur_une_activite(page)
        await verifier_le_plus_en_haut_d_un_jour(page)
        await verifier_le_panneau_d_edition(page)
        await verifier_le_rituel_rattache(page)
        await verifier_la_palette_des_pictogrammes(page)
        await verifier_le_cours_double_en_voies(page, errs, navigateur)


asyncio.run(main())
