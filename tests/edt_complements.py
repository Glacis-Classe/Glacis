"""Emploi du temps, compléments et option semaines A / B :
horaires officiels selon le niveau et l'année (cycle 2 de 2015 et de 2026, cycle 3, maternelle), volume du fichier du
projet (maths 4 h 40, EPS 3 h, anglais 1 h 15, arts 1 h 35, 22 h + 2 h de récréations = 24 h), bande sous la grille
sans écart par défaut (D4), écart à la demande puis caché, cibles modifiables et rétablies, gardées par un import Excel,
cours double CP-CE1 (deux grilles) ; lieu et intervenant (panneau, Accueil) ;
curseur gardé d'un champ à l'autre du panneau ; impression A4 paysage en deux versions sur
une page, PDF ; fin d'activité annoncée (désactivée par défaut) ; minuteur jusqu'à la fin de l'activité ; sonde ;
semaines A / B (désactivée par défaut, Réglages, panneau, journées, La semaine, volume) ; édition remplaçant."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS, verifier

GRILLE = base64.b64encode(open(FICHIERS / "emploi-du-temps-grille.xlsx", "rb").read()).decode()
CHARGER = """async b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); Code.exiger = async () => true;
  const {e} = EdtXlsx.rapprocher(EdtXlsx.analyser(await lireXlsx(u.buffer)), {jours:{}}); Store.set('edt', e); Store.set('cj', {jours:{}, imports:{}, bilans:{}}); assurerIdsCreneaux(); }"""
TITRES_DU_JOUR = "d => (creneaux(d) || []).map(s => s.titre)"


async def page(navigateur, instant):
    """Ouvre l'emploi du temps à la date et à l'heure données et rend l'onglet et la liste des erreurs."""
    onglet = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.goto(url() + "?t=" + instant)
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(700)
    await onglet.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await onglet.wait_for_timeout(300)
    await onglet.evaluate(CHARGER, GRILLE)
    return onglet, errs


async def verifier_les_horaires_officiels(onglet):
    """Vérifie les horaires officiels selon le niveau et l'année, et le volume du fichier du projet."""
    # ---------- horaires officiels selon le niveau et l'année ----------
    resultat = await onglet.evaluate(
        "[['CP', 2025], ['CP', 2026], ['CE1', 2026], ['CE2', 2027], ['CM1', 2026], ['GS', 2026]].map(([n, a]) => EdtHoraires.grille(n, a))"
    )
    verifier(
        resultat == ["c2_2015", "c2_2026", "c2_2015", "c2_2026", "c3", None],
        f"grilles par niveau et par année : {resultat}",
    )
    resultat = await onglet.evaluate(
        "Object.fromEntries(Object.entries(EdtHoraires.GRILLES).map(([k, g]) => [k, Object.values(g.h).reduce((a, b) => a + b, 0)]))"
    )
    verifier(resultat == {"c2_2015": 1440, "c2_2026": 1440, "c3": 1440}, f"chaque grille fait 24 h : {resultat}")
    verifier(
        await onglet.evaluate("EdtHoraires.annee()") == 2026
        and await onglet.evaluate("EdtHoraires.GRILLES.c2_2026.h.sci + EdtHoraires.GRILLES.c2_2026.h.hge") == 150,
        "CP 2026-2027 : sciences 1 h 10 et histoire, géographie, EMC 1 h 20",
    )

    # ---------- le fichier du projet : volume par domaine, récréations comprises ----------
    resultat = await onglet.evaluate(
        "(c => [c.grille, c.par.ma, c.par.eps, c.par.lv, c.par.art, c.total, c.recre, Math.round(c.total + c.recre), Math.round(Object.values(c.imp).reduce((a, b) => a + b, 0) + Object.values(c.sans).reduce((a, b) => a + b, 0) * (c.total + c.recre) / c.total)])(EdtHoraires.calcul('CP', EdtHoraires.jours()))"
    )
    verifier(
        resultat == ["c2_2026", 280, 180, 75, 95, 1320, 120, 1440, 1440],
        f"maths 4 h 40, EPS 3 h, anglais 1 h 15, arts 1 h 35, 22 h + 2 h de récréations réparties = 24 h : {resultat}",
    )

    # ---------- la bande sous la grille : pas d'écart par défaut (D4), à la demande ensuite ----------
    await onglet.evaluate("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        "[!!$('#horairesBandeZone'), document.querySelectorAll('#horairesBandeZone .horairesMatiere').length > 5, document.querySelectorAll('#horairesBandeZone .horairesEcart').length, $('#semaineVolumeHoraire').textContent.includes('22 h'), !!Store.get('prefs').edtEcart]"
    )
    verifier(
        resultat == [True, True, 0, True, False],
        f"bande sous la grille : volume par matière, pas d'écart (D4) : {resultat}",
    )
    resultat = await onglet.evaluate(
        "[$('#egType').getBoundingClientRect().bottom <= $('#horairesBandeZone').getBoundingClientRect().top, $('#horairesBandeZone').getBoundingClientRect().bottom <= innerHeight]"
    )
    verifier(resultat == [True, True], f"la bande tient sous la grille, dans l'écran : {resultat}")
    await onglet.click("#horairesBandeZone [data-ecart-horaires]")
    await onglet.wait_for_timeout(600)
    resultat = await onglet.evaluate(
        "[...document.querySelectorAll('#horairesBandeZone .horairesEcart')].map(x => x.dataset.domaineHoraire + (x.classList.contains('ok') ? '=' : '!'))"
    )
    verifier(
        len(resultat) == 7 and "ma=" in resultat and "fr!" in resultat,
        f"écart à la demande : sept domaines de la grille 2026, maths juste, français en dessous : {resultat}",
    )
    await onglet.click("#semaineVolumeHoraire")
    await onglet.wait_for_timeout(500)
    verifier(
        await onglet.locator(".fenetreDialogue .horairesTableau tbody tr[data-domaine-horaire]").count() == 7,
        "fenêtre : le tableau de comparaison",
    )
    await onglet.fill('.fenetreDialogue .horairesCibleSaisie[data-domaine-horaire="fr"]', "9 h 30")
    await onglet.press('.fenetreDialogue .horairesCibleSaisie[data-domaine-horaire="fr"]', "Tab")
    await onglet.wait_for_timeout(900)
    verifier(
        await onglet.evaluate("Store.get('edt').cibles?.CP?.fr") == 570,
        "une cible modifiée (français 9 h 30)",
    )
    resultat = await onglet.evaluate(
        "(async () => { const b = await EdtXlsx.classeur(), {e} = EdtXlsx.rapprocher(EdtXlsx.analyser(await lireXlsx(await b.arrayBuffer()))); return e.cibles?.CP?.fr; })()"
    )
    verifier(resultat == 570, f"un import Excel garde les cibles : {resultat}")
    await onglet.click(".fenetreDialogue [data-ho-raz]")
    await onglet.wait_for_timeout(900)
    verifier(await onglet.evaluate("Store.get('edt').cibles === undefined"), "cibles officielles rétablies")
    await onglet.click(".fenetreDialogue [data-ho-off]")
    await onglet.wait_for_timeout(900)


async def verifier_la_bande_et_le_cours_double(onglet):
    """Vérifie la bande sous la grille, les cibles, le cours double, le lieu et l'intervenant."""
    verifier(
        await onglet.evaluate(
            "[!!Store.get('prefs').edtEcart, document.querySelectorAll('#horairesBandeZone .horairesEcart').length]"
        )
        == [False, 0],
        "écart masqué à nouveau",
    )
    await onglet.evaluate("document.querySelectorAll('.fenetreDialogue [data-annuler]').forEach(x => x.click())")
    await onglet.wait_for_timeout(300)
    # cours double CP-CE1 : deux grilles (2026 pour le CP, 2015 pour le CE1 jusqu'en 2026-2027)
    await onglet.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), niveaux:['CP','CE1']}); const p = Store.get('prefs'); p.edtEcart = true; Store.set('prefs', p); Preparer.rendre()"
    )
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        "[...document.querySelectorAll('#horairesBandeZone .horairesLigneNiveau[data-niv]')].map(l => l.dataset.niv + ':' + [...l.querySelectorAll('.horairesEcart')].map(x => x.dataset.domaineHoraire).join(','))"
    )
    verifier(
        resultat == ["CP:fr,ma,lv,eps,sci,art,hge", "CE1:fr,ma,lv,eps,art,qlm"],
        f"cours double : une ligne par niveau, chacune sa grille : {resultat}",
    )
    await onglet.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), niveaux:['CP']}); const p = Store.get('prefs'); p.edtEcart = false; Store.set('prefs', p); Preparer.rendre()"
    )
    await onglet.wait_for_timeout(500)

    # ---------- lieu et intervenant ----------
    await onglet.click(
        '#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte:has(.grilleCarteTitre:text-is("Mathématiques"))'
    )
    await onglet.wait_for_timeout(300)
    await onglet.fill("#panneauEdit #grilleLieu", "Salle info")
    await onglet.press("#panneauEdit #grilleLieu", "Tab")
    await onglet.wait_for_timeout(400)
    await onglet.fill("#panneauEdit #grilleIntervenant", "AESH")
    await onglet.press("#panneauEdit #grilleIntervenant", "Tab")
    await onglet.wait_for_timeout(400)
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate(
        "(s => [s.lieu, s.intervenant])(Store.get('edt').jours.jeudi.find(s => s.titre === 'Mathématiques' && s.debut === '10:30'))"
    )
    verifier(resultat == ["Salle info", "AESH"], f"lieu et intervenant enregistrés : {resultat}")
    await onglet.evaluate("afficherVue('journee')")
    await onglet.wait_for_timeout(700)
    resultat = await onglet.evaluate(
        "[$('#nowHeure').textContent, [...document.querySelectorAll('#rows .lieuActivite')].map(x => x.textContent)]"
    )
    verifier(
        "Salle info · AESH" in resultat[0] and "Salle info · AESH" in resultat[1],
        f"sur l'Accueil : carte « En ce moment » et liste du jour : {resultat}",
    )


CHAMPS_DU_PANNEAU = "[document.activeElement.id, $('#grilleDescription')?.value, $('#grilleLieu')?.value, $('#grilleIntervenant')?.value, !!$('#panneau-outils.tiroir')]"


async def verifier_le_curseur_dans_la_semaine(onglet):
    """La semaine : de la description au lieu, le curseur suit."""
    # La semaine se redessine à l'instant même où l'on quitte un champ : c'est là que le champ suivant disparaissait
    await onglet.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 12))")
    await onglet.wait_for_timeout(500)
    await onglet.locator('.grilleCarte:has(.grilleCarteTitre:text-is("Mathématiques"))').first.click()
    await onglet.click("#panneauEdit #grilleDescription")
    await onglet.keyboard.press("Control+A")
    await onglet.keyboard.type("Les doubles")
    await onglet.click("#panneauEdit #grilleLieu", delay=80)
    await onglet.keyboard.press("Control+A")
    await onglet.keyboard.type("oasis")
    resultat = await onglet.evaluate(CHAMPS_DU_PANNEAU)
    verifier(
        [resultat[0], *resultat[1:3], resultat[4]] == ["grilleLieu", "Les doubles", "oasis", False],
        f"La semaine : de la description au lieu, le curseur suit : {resultat}",
    )
    await onglet.keyboard.press("Tab")
    await onglet.keyboard.press("Escape")


async def verifier_le_curseur_dans_l_emploi_du_temps(onglet):
    """Emploi du temps : lieu au clic, intervenant par Tab, puis un bouton cliqué en sortant d'un champ."""
    await onglet.evaluate("Preparer.ouvrir('emploi')")
    await onglet.wait_for_timeout(500)
    await onglet.click(
        '#egType .grilleJour[data-jour-semaine="jeudi"] .grilleCarte:has(.grilleCarteTitre:text-is("Mathématiques"))'
    )
    await onglet.click("#panneauEdit #grilleDescription")
    await onglet.keyboard.press("Control+A")
    await onglet.keyboard.type("Les doubles")
    await onglet.click("#panneauEdit #grilleLieu", delay=80)
    await onglet.keyboard.press("Control+A")
    # « o » ouvre la boîte à outils quand aucun champ n'a le curseur
    await onglet.keyboard.type("oasis")
    await onglet.keyboard.press("Tab")
    await onglet.keyboard.press("Control+A")
    await onglet.keyboard.type("Zoé")
    resultat = await onglet.evaluate(CHAMPS_DU_PANNEAU)
    verifier(
        resultat == ["grilleIntervenant", "Les doubles", "oasis", "Zoé", False],
        f"description, puis lieu au clic, puis intervenant par Tab : le curseur suit : {resultat}",
    )
    await onglet.click('#panneauEdit [data-matiere="eps"]', delay=80)
    await onglet.wait_for_timeout(300)
    resultat = await onglet.evaluate(
        "(s => [s?.type, s?.detail, s?.lieu, s?.intervenant, $('#panneauEdit [data-matiere=\"eps\"]').classList.contains('on')])(Store.get('edt').jours.jeudi.find(s => s.titre === 'Mathématiques' && s.lieu === 'oasis'))"
    )
    verifier(
        resultat == ["eps", "Les doubles", "oasis", "Zoé", True],
        f"un bouton cliqué en sortant d'un champ reçoit son clic, et tout est enregistré : {resultat}",
    )


async def verifier_les_textes_remis_et_les_pauses(onglet):
    """Un texte remis comme avant, un texte validé par Entrée, une pause de tous les jours renommée."""
    # un texte remis comme avant s'enregistre aussi (le panneau relit l'activité à chaque changement)
    await onglet.fill("#panneauEdit #grilleLieu", "Cour")
    await onglet.press("#panneauEdit #grilleLieu", "Tab")
    await onglet.keyboard.press("Shift+Tab")
    await onglet.keyboard.press("Control+A")
    await onglet.keyboard.type("oasis")
    await onglet.keyboard.press("Tab")
    await onglet.wait_for_timeout(300)
    resultat = await onglet.evaluate(
        "[$('#grilleLieu')?.value, Store.get('edt').jours.jeudi.find(s => s.detail === 'Les doubles')?.lieu]"
    )
    verifier(resultat == ["oasis", "oasis"], f"lieu changé puis remis : {resultat}")
    # Entrée enregistre sans quitter le champ : le curseur y reste, au même endroit
    await onglet.fill("#panneauEdit #grilleLieu", "Gymnase")
    await onglet.press("#panneauEdit #grilleLieu", "Enter")
    await onglet.wait_for_timeout(300)
    await onglet.keyboard.type(" B")
    resultat = await onglet.evaluate("[document.activeElement.id, $('#grilleLieu')?.value]")
    verifier(resultat == ["grilleLieu", "Gymnase B"], f"Entrée dans un champ : le curseur reste : {resultat}")
    await onglet.keyboard.press("Escape")
    await onglet.locator("#egType .grilleBande").first.click()
    await onglet.fill("#panneauEdit #grilleTitre", "Pause du matin")
    await onglet.press("#panneauEdit #grilleTitre", "Tab")
    await onglet.wait_for_timeout(400)
    resultat = await onglet.evaluate("[document.activeElement.id, $('#panneauEdit #grilleTitre')?.value]")
    verifier(
        resultat == ["grilleDebut", "Pause du matin"],
        f"pause de tous les jours renommée : le curseur suit : {resultat}",
    )
    await onglet.keyboard.press("Escape")


async def verifier_le_curseur_d_un_champ_a_l_autre(onglet):
    """Passer d'un champ à l'autre du panneau (clic, Tab, bouton) garde le curseur, donc aussi les lettres tapées ensuite."""
    avant = await onglet.evaluate("JSON.stringify([Store.get('edt'), Store.get('cj')])")
    await verifier_le_curseur_dans_la_semaine(onglet)
    await verifier_le_curseur_dans_l_emploi_du_temps(onglet)
    await verifier_les_textes_remis_et_les_pauses(onglet)
    await onglet.evaluate(
        "texte => { const [edt, cj] = JSON.parse(texte); Store.set('edt', edt); Store.set('cj', cj); afficherVue('journee'); }",
        avant,
    )
    await onglet.wait_for_timeout(700)


async def verifier_la_fin_d_activite_annoncee(onglet):
    """Vérifie la fin d'activité annoncée (désactivée par défaut) et le minuteur jusqu'à la fin."""
    # ---------- fin d'activité annoncée (désactivée par défaut) ; minuteur jusqu'à la fin ; sonde ----------
    verifier(
        not await onglet.evaluate("$('#nowProg').classList.contains('bientot')"), "fin d'activité : rien par défaut"
    )
    await onglet.evaluate(
        "(() => { const p = Store.get('prefs'); p.transition = {actif:true, minutes:25, son:false}; Store.set('prefs', p); rendreJournee(true); })()"
    )
    await onglet.wait_for_timeout(400)
    verifier(
        await onglet.evaluate("[$('#nowProg').classList.contains('bientot'), $('#now').classList.contains('bientot')]")
        == [True, True],
        "fin d'activité annoncée : la barre et la carte s'allument",
    )
    await onglet.evaluate(
        "(() => { const p = Store.get('prefs'); p.transition = {actif:true, minutes:10, son:false}; Store.set('prefs', p); rendreJournee(true); })()"
    )
    await onglet.wait_for_timeout(300)
    verifier(
        not await onglet.evaluate("$('#nowProg').classList.contains('bientot')"),
        "plus de 10 minutes restantes : rien",
    )
    await onglet.click("#nowMin")
    await onglet.wait_for_timeout(500)
    resultat = await onglet.evaluate("[!!Minuteur.fin, Math.round(Minuteur.total / 60000), !!$('#panneau-minuteur')]")
    verifier(
        resultat[0] and 19 <= resultat[1] <= 21 and resultat[2],
        f"minuteur jusqu'à la fin de l'activité, lancé : {resultat}",
    )
    await onglet.evaluate("Minuteur.arreter(); Panneaux.fermer('minuteur')")
    resultat = await onglet.evaluate(
        "(x => [x.type, x.activite.titre, x.activite.matiere, x.activite.lieu, x.ensuite.titre, x.reste, x.avance, x.semaine, x.niveaux])(sondeEmploiDuTemps())"
    )
    verifier(
        resultat == ["cours", "Mathématiques", "maths", "Salle info", "Français — dictée", 20, 0, None, ["CP"]],
        f"sonde de l'emploi du temps : {resultat}",
    )


async def verifier_l_impression_a4_paysage(onglet):
    """Vérifie l'impression A4 paysage : deux versions, une page."""
    # ---------- impression A4 paysage : deux versions, une page ----------
    await onglet.evaluate("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(500)
    await onglet.click("#impressionEmploiDuTemps")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator(
            ".impressionEmploiDuTempsDialogue #impressionEmploiDuTempsVersion [data-version-impression]"
        ).count()
        == 2,
        "fenêtre d'impression : deux versions",
    )
    for version in ("classe", "detail"):
        await onglet.click(
            f'.impressionEmploiDuTempsDialogue #impressionEmploiDuTempsVersion [data-version-impression="{version}"]'
        )
        await onglet.evaluate(
            "window.__sansImpression = true; $('.impressionEmploiDuTempsDialogue [data-imp]').click(), 0"
        )
        await onglet.wait_for_timeout(500)
        resultat = await onglet.evaluate(
            "(() => { const d = A4.dernier, p = d.querySelectorAll('.pageA4'); return [p.length, p[0].scrollHeight <= p[0].clientHeight + 1, p[0].scrollWidth <= p[0].clientWidth + 1, d.querySelectorAll('.creneauImpressionEmploiDuTemps').length, d.querySelectorAll('.iconeImpressionEmploiDuTemps svg').length > 0, d.body.textContent.includes('Salle info')]; })()"
        )
        verifier(
            resultat[0] == 1
            and resultat[1]
            and resultat[2]
            and resultat[3] > 50
            and resultat[4] == (version == "classe"),
            f"impression {version} : une page A4 paysage, tout tient : {resultat}",
        )
    resultat = await onglet.evaluate(
        "(async () => { const b = await ExportPdf.depuisDocument(A4.dernier); return [b.type, b.size > 20000]; })()"
    )
    verifier(resultat == ["application/pdf", True], f"PDF de la version détaillée : {resultat}")
    await onglet.evaluate(
        "window.__sansImpression = false; document.querySelectorAll('.fenetreDialogue [data-annuler]').forEach(x => x.click())"
    )
    await onglet.wait_for_timeout(300)


async def verifier_les_semaines_a_b(onglet, errs, navigateur):
    """Vérifie les semaines A / B : désactivées par défaut, puis réglées."""
    # ---------- semaines A / B : désactivées par défaut, puis réglées ----------
    verifier(
        await onglet.evaluate("[semaineAB(new Date(2026,10,12)), !!$('#panneauEdit #grilleSemaineBActive')]")
        == [None, False],
        "semaines A / B : désactivées par défaut",
    )
    await onglet.evaluate("ouvrirReglages && ouvrirReglages()")
    await onglet.wait_for_timeout(600)
    await onglet.evaluate("RubriquesReglages.montrer(null, 'classe')")
    await onglet.wait_for_timeout(500)
    await onglet.click("#caseAlternanceSemaines")
    await onglet.wait_for_timeout(900)
    resultat = await onglet.evaluate(
        "[Store.get('edt').alternance, semaineAB(new Date(2026,10,12)), semaineAB(new Date(2026,10,17)), semaineAB(new Date(2026,9,20)), semaineAB(new Date(2026,8,8))]"
    )
    verifier(
        resultat == [{"actif": True, "debut": "2026-09-01"}, "A", "B", None, "B"],
        f"semaines comptées sans les vacances : {resultat}",
    )
    await onglet.evaluate("Panneaux.fermer('reglages')")
    await onglet.wait_for_timeout(300)
    await onglet.evaluate("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(500)
    await onglet.click(
        '#egType .grilleJour[data-jour-semaine="mardi"] .grilleCarte:has(.grilleCarteTitre:text-is("Espace et temps"))'
    )
    await onglet.wait_for_timeout(300)
    await onglet.check("#panneauEdit #grilleSemaineBActive")
    await onglet.wait_for_timeout(500)
    await onglet.fill("#panneauEdit #grilleSemaineBTitre", "Histoire")
    await onglet.press("#panneauEdit #grilleSemaineBTitre", "Enter")
    await onglet.wait_for_timeout(500)
    await onglet.select_option("#panneauEdit #grilleSemaineBMatiere", "arts")
    await onglet.wait_for_timeout(500)
    await onglet.keyboard.press("Escape")
    resultat = await onglet.evaluate(
        f"[({TITRES_DU_JOUR})(new Date(2026,10,17)).includes('Histoire'), ({TITRES_DU_JOUR})(new Date(2026,10,17)).includes('Espace et temps'), ({TITRES_DU_JOUR})(new Date(2026,10,10)).includes('Espace et temps'), Store.get('edt').jours.mardi.find(s => s.titre === 'Espace et temps').enSemaineB?.type]"
    )
    verifier(
        resultat == [True, False, True, "arts"],
        f"semaine B : l'autre activité ; semaine A : la même qu'avant : {resultat}",
    )
    verifier(
        await onglet.locator(
            '#egType .grilleCarte:has(.grilleCarteTitre:has-text("Espace et temps")) .grilleBadgeSemainesAlternees'
        ).count()
        == 1,
        "la grille marque l'activité A/B",
    )
    resultat = await onglet.evaluate(
        "(({T}) => [T['x-histoire-et-geographie'][''], T.arts['']])(EdtSemaine.totaux(EdtHoraires.jours()))"
    )
    verifier(resultat == [12.5, 57.5], f"volume : 25 min réparties pour moitié entre les deux matières : {resultat}")
    await onglet.evaluate("Preparer.ouvrir('semaine', new Date(2026,10,16))")
    await onglet.wait_for_timeout(500)
    verifier(
        await onglet.evaluate("$('.journeeSemainesAlternees')?.textContent") == "Semaine B",
        "La semaine : « Semaine B »",
    )
    resultat = await onglet.evaluate(
        "(async () => { const b = await EdtXlsx.classeur(), {e} = EdtXlsx.rapprocher(EdtXlsx.analyser(await lireXlsx(await b.arrayBuffer()))); return [e.alternance?.actif, e.jours.mardi.find(s => s.titre === 'Espace et temps')?.enSemaineB?.titre]; })()"
    )
    verifier(resultat == [True, "Histoire"], f"un import Excel garde l'option et la semaine B : {resultat}")
    print("erreurs:", errs or "aucune")
    await onglet.close()

    # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : partie retirée, code gardé dans l'historique Git
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios des compléments de l'emploi du temps."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        onglet, errs = await page(navigateur, "2026-11-12T10:40")

        await verifier_les_horaires_officiels(onglet)
        await verifier_la_bande_et_le_cours_double(onglet)
        await verifier_le_curseur_d_un_champ_a_l_autre(onglet)
        await verifier_la_fin_d_activite_annoncee(onglet)
        await verifier_l_impression_a4_paysage(onglet)
        await verifier_les_semaines_a_b(onglet, errs, navigateur)


if __name__ == "__main__":
    asyncio.run(main())
