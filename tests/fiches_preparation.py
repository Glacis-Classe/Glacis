"""Fiches de préparation simplifiées : sous-onglet « Fiches de préparation » de
Préparer › Ma journée, à part des trois niveaux ; fiche écrite dans l'éditeur (titre, objectif, les quatre phases, durées,
consignes), enregistrée dans preparer/fiches-de-preparation.json et relue après rechargement ; aperçu A4, impression et
mise en pages d'une fiche longue ; fiche liée à une activité (« Lier à une activité », « Joindre › Fiche ») ; « En ce
moment » : objectif, bande des phases, phase d'après le temps écoulé ou choisie d'un clic, bouton de la fiche entière ;
écran « Consignes » : consigne de la phase en cours, changement de phase, consigne réécrite dans la fiche ; sans fiche,
fonctionnement d'avant ; « Ensuite » : matériel de l'activité suivante ; suppression (liens retirés) ; 1366 × 768."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, ecrire_dans_le_dialogue


async def page(navigateur, moment, w=1920, h=1080, vider=True):
    """Ouvre Glacis à l'heure voulue et rend le contexte, l'onglet, les erreurs et l'état du dossier."""
    contexte = await navigateur.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce")
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    return contexte, onglet, errs, await ouvrir(onglet, moment, vider)


async def ouvrir(onglet, moment, vider=True):
    """Ouvre Glacis à l'heure voulue, appuie sur « Commencer » et vide le dossier si on le demande."""
    await onglet.goto(url() + "?t=" + moment)
    await onglet.wait_for_timeout(600)
    if await onglet.locator("#btnStart").count() and await onglet.locator("#btnStart").is_visible():
        await onglet.click("#btnStart")
        await onglet.wait_for_timeout(600)
    await onglet.evaluate(
        """async vider => { const d = await navigator.storage.getDirectory(); if (vider) for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); }""",
        vider,
    )
    await onglet.wait_for_timeout(500)
    await onglet.evaluate(
        "Code.exiger = async () => true; if (!Store.get('eleves').liste?.length) Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); window.__sansImpression = true; document.querySelectorAll('.fondDeDialogue,.toast').forEach(e => e.remove()), 0"
    )
    await onglet.wait_for_timeout(300)


FICHES = "Store.get('fiches').fiches"


async def ouvrir_les_fiches(h, w, navigateur):
    """Ouvre Glacis à l'heure voulue et vérifie que la clé « fiches » est lue dans le dossier de la classe."""
    nom = f"{w}×{h}"
    contexte, onglet, errs, _ = await page(navigateur, "2026-11-12T10:40", w, h)
    evaluer = onglet.evaluate
    verifier(
        await evaluer("CLES().includes('fiches') && Store.chemin('fiches') === 'preparer/fiches-de-preparation.json'"),
        f"{nom} la clé « fiches » est lue dans le dossier de la classe",
    )

    # ---------- le sous-onglet, à part des trois niveaux ----------
    await evaluer("Preparer.ouvrir('jour'), 0")
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(
        """[document.querySelectorAll('#preparerOnglets [data-onglet-journee]').length, !!document.querySelector('.preparerSousOnglets > #preparerFiches[data-onglet-journee=fiches]'), !document.querySelector('#preparerOnglets #preparerFiches'),
      document.querySelector('#preparerFiches').textContent.trim(), document.querySelector('.preparerSousOnglets').getBoundingClientRect().height < 80]"""
    )
    verifier(
        resultat == [3, True, True, "Fiches de préparation", True],
        f"{nom} trois niveaux et le bouton « Fiches de préparation » à part, sur une ligne : {resultat}",
    )
    await onglet.click("#preparerFiches")
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(
        """[Preparer.onglet, !!document.querySelector('.ficheListeVide'), !document.querySelector('#ppAnnuler'), !document.querySelector('#preparerWord'), document.querySelector('#preparerFiches').getAttribute('aria-pressed'),
      !document.querySelector('#preparerOnglets .on')]"""
    )
    verifier(
        resultat == ["fiches", True, True, True, "true", True],
        f"{nom} liste vide : explication, pas de boutons du cahier journal, bouton allumé : {resultat}",
    )
    return nom, onglet, errs, contexte, evaluer, resultat


async def verifier_ecrire_une_fiche(nom, onglet, evaluer, resultat):
    """Vérifie l'éditeur et l'aperçu A4 d'une nouvelle fiche."""
    # ---------- écrire une fiche ----------
    await onglet.click("#ficheEcrireLaPremiere")
    await onglet.wait_for_timeout(500)
    verifier(
        await evaluer(
            f"{FICHES}.length === 1 && FichesPrep.courante === {FICHES}[0].id && !!document.querySelector('#ficheFormulaire') && !!document.querySelector('#ficheApercu .pageA4')"
        ),
        f"{nom} nouvelle fiche : éditeur et aperçu A4",
    )
    await onglet.fill("#ficheTitreChamp", "Les compléments à 10")
    await onglet.select_option('#ficheFormulaire [data-champ-fiche="type"]', "maths")
    await onglet.fill('#ficheFormulaire [data-champ-fiche="objectif"]', "Connaître les compléments à 10.")
    await onglet.fill('#ficheFormulaire [data-champ-fiche="materiel"]', "Cartes à points, ardoises")
    await onglet.click("#ficheQuatrePhases")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        f"[{FICHES}[0].titre, {FICHES}[0].type, {FICHES}[0].objectif, {FICHES}[0].phases.map(p => p.nom).join('|'), !document.querySelector('#ficheQuatrePhases')]"
    )
    verifier(
        resultat
        == [
            "Les compléments à 10",
            "maths",
            "Connaître les compléments à 10.",
            "Découverte|Manipulation|Institutionnalisation|Entraînement",
            True,
        ],
        f"{nom} champs enregistrés, quatre phases proposées : {resultat}",
    )
    for i, (duree, cons) in enumerate(
        [
            (5, "Regarde les cartes"),
            (10, "Cherche avec ton voisin\nÉcris sur ton ardoise"),
            (5, "Écoute et répète"),
            (10, "Ouvre ton fichier\nRange ton fichier"),
        ]
    ):
        await onglet.fill(f'.fichePhase:nth-child({i + 1}) [data-champ-phase="duree"]', str(duree))
        await onglet.fill(f'.fichePhase:nth-child({i + 1}) [data-champ-phase="consigne"]', cons)
    return resultat, i


async def verifier_phases_de_la_fiche(w, nom, onglet, evaluer, resultat):
    """Remplit les phases de la fiche (durée, consigne, rôle)."""
    await onglet.fill('.fichePhase:nth-child(2) [data-champ-phase="role"]', "Passer dans les binômes.")
    await onglet.locator("#ficheTitreChamp").focus()
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(
        f"""[{FICHES}[0].phases.map(p => p.duree).join(), {FICHES}[0].phases[1].consigne, {FICHES}[0].phases[1].role, FichesPrep.total({FICHES}[0]), document.querySelector('#ficheDureeTotale').textContent,
      document.querySelectorAll('#ficheApercu .fichePreparationTableau tbody tr').length, document.querySelector('#ficheInformation').textContent, document.querySelector('#ficheApercu .ficheTete h1').textContent.includes('Les compléments à 10')]"""
    )
    verifier(
        resultat
        == [
            "5,10,5,10",
            "Cherche avec ton voisin\nÉcris sur ton ardoise",
            "Passer dans les binômes.",
            30,
            "30 min en tout",
            4,
            "4 phases · 30 min · 1 page",
            True,
        ],
        f"{nom} phases, durées, consignes et aperçu : {resultat}",
    )
    # monter, descendre, ajouter, retirer une phase
    await onglet.click('.fichePhase:nth-child(2) [data-deplacer-phase="-1"]')
    await onglet.wait_for_timeout(250)
    verifier(await evaluer(f"{FICHES}[0].phases[0].nom") == "Manipulation", f"{nom} monter une phase")
    await onglet.click('.fichePhase:nth-child(1) [data-deplacer-phase="1"]')
    await onglet.click("#ficheAjouterPhase")
    await onglet.wait_for_timeout(250)
    verifier(
        await evaluer(f"{FICHES}[0].phases.length === 5 && {FICHES}[0].phases[1].nom === 'Manipulation'"),
        f"{nom} descendre et ajouter une phase",
    )
    await onglet.click(".fichePhase:nth-child(5) [data-supprimer-phase]")
    await onglet.wait_for_timeout(250)
    verifier(await evaluer(f"{FICHES}[0].phases.length") == 4, f"{nom} retirer une phase")
    await onglet.screenshot(path=f"fiches_editeur_{w}.png")
    return resultat


async def verifier_impression_des_fiches(w, nom, onglet, evaluer, resultat):
    """Vérifie l'impression : document préparé sans partir à l'imprimante, une fiche longue sur plusieurs pages."""
    # ---------- impression (document préparé sans partir à l'imprimante) ; une fiche longue passe sur plusieurs pages ----------
    await onglet.click("#fpImp")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        "[A4.dernier.querySelectorAll('.pageA4').length, A4.dernier.title, !!document.querySelector('#fpImp + .boutonSortiePdf')]"
    )
    verifier(
        resultat[0] == 1 and resultat[1] == "Les compléments à 10" and resultat[2],
        f"{nom} impression : une page A4, titre du document : {resultat}",
    )
    resultat = await evaluer(
        f"""(() => {{ const f = structuredClone({FICHES}[0]); f.phases = Array.from({{length:14}}, (_, i) => ({{id:'x' + i, nom:'Phase ' + (i + 1), duree:5, modalite:'Collectif', role:'Mot '.repeat(60), consigne:'Consigne '.repeat(20)}}));
      const p = FichesPrep.pages(f), z = document.createElement('div'); z.style.cssText = 'position:absolute;left:-9999px;top:0'; z.innerHTML = `<style>${{A4.CSS}}${{FichesPrep.CSS}}</style>` + p.join(''); document.body.append(z);
      const ok = [...z.querySelectorAll('.pageA4')].every(x => x.scrollHeight <= x.clientHeight + 2), n = z.querySelectorAll('.fichePreparationTableau tbody tr').length, tetes = z.querySelectorAll('.fichePreparationTableau thead').length; z.remove(); return [p.length > 1, ok, n, tetes === p.filter(x => x.includes('fichePreparationTableau')).length, p.at(-1).includes('page ' + p.length + ' sur ' + p.length)]; }})()"""
    )
    verifier(
        resultat == [True, True, 14, True, True],
        f"{nom} fiche longue : plusieurs pages, rien ne déborde, toutes les phases, en-tête de tableau répété : {resultat}",
    )

    # ---------- lier à une activité (Maths, 10 h 30 – 11 h 00, en cours) ----------
    await onglet.click("#ficheBoutonLier")
    await onglet.wait_for_timeout(300)
    resultat = await evaluer(
        "[document.querySelector('#ficheLierJour').value, planComplet(maintenant())[+document.querySelector('#ficheLierActivite').value]?.type, document.querySelectorAll('#ficheLierActivite option').length > 5]"
    )
    verifier(
        resultat == ["2026-11-12", "maths", True],
        f"{nom} lier : aujourd'hui et une activité de la même matière proposés : {resultat}",
    )
    await evaluer(
        "(() => { const s = document.querySelector('#ficheLierActivite'); s.value = [...s.options].find(o => o.textContent.includes('10 h 30')).value; })()"
    )
    await onglet.click(".fenetreDialogue [data-ok]")
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(
        f"""(() => {{ const s = creneaux(maintenant()).find(x => x.debut === '10:30'), u = FichesPrep.usages({FICHES}[0].id);
      return [s.ressources?.filter(x => x.type === 'fiche').length, s.ressources?.[0]?.id === {FICHES}[0].id, u.length, document.querySelectorAll('#ficheFormulaire .ficheLienActivite').length, document.querySelector('#ficheFormulaire .ficheLienActivite')?.textContent.includes('Maths')]; }})()"""
    )
    verifier(
        resultat == [1, True, 1, 1, True], f"{nom} fiche liée à l'activité, lien affiché dans la fiche : {resultat}"
    )
    await onglet.click("#ficheRetourListe")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        "[document.querySelectorAll('.ficheCartePreparation').length, document.querySelector('.ficheCartePreparation small.lie')?.textContent.includes('Maths'), document.querySelector('.ficheCartePreparation .ficheCarteTitre span').textContent]"
    )
    verifier(
        resultat[0] == 1 and resultat[1] and "4 phases" in resultat[2] and "30 min" in resultat[2],
        f"{nom} liste : la carte de la fiche, son lien, ses phases : {resultat}",
    )
    await onglet.screenshot(path=f"fiches_liste_{w}.png")
    return resultat


async def verifier_en_ce_moment(w, nom, onglet, evaluer, resultat):
    """Vérifie que « En ce moment » lit la fiche."""
    # ---------- « En ce moment » lit la fiche ----------
    await evaluer("afficherVue('journee'); rendreJournee(true), 0")
    await onglet.wait_for_timeout(1300)
    resultat = await evaluer(
        """(() => { const z = document.querySelector('#nowFiche'); if (!z) return null; const c = document.querySelector('#now .nowCorps').getBoundingClientRect(), p = z.querySelector('.accueilPhase').getBoundingClientRect();
      return [z.querySelector('.accueilObjectif span').textContent, z.querySelectorAll('.ficheMaintenantPhase').length, z.querySelector('.ficheMaintenantPhase.on span').textContent, z.querySelector('.ficheMaintenantPhaseTitre b').textContent, z.querySelector('.accueilTempsRestant').textContent,
        z.querySelector('.accueilConsigne span').innerText, z.querySelector('.accueilRole').textContent, !!document.querySelector('#nowBtns #nowFicheB'), !z.querySelector('.accueilSuivreHoraire'), p.top >= c.top - 1 && p.bottom <= c.bottom + 1,
        document.querySelector('#nowBtns').getBoundingClientRect().height < 100, !document.querySelector('.nowRess [data-type-ressource=fiche]')]; })()"""
    )
    verifier(
        resultat
        == [
            "Connaître les compléments à 10.",
            4,
            "Manipulation",
            "Manipulation",
            "encore 5 min",
            "Cherche avec ton voisin\nÉcris sur ton ardoise",
            "Passer dans les binômes.",
            True,
            True,
            True,
            True,
            True,
        ],
        f"{nom} En ce moment : objectif, quatre phases, phase d'après l'heure (10 min écoulées), consigne, rôle, bouton de la fiche, phase visible sans défiler, boutons sur une ligne : {resultat}",
    )
    await onglet.screenshot(path=f"fiches_accueil_{w}.png")
    await onglet.click('#nowFiche .ficheMaintenantPhase[data-aller-phase="3"]')
    await onglet.wait_for_timeout(300)
    resultat = await evaluer(
        "[document.querySelector('#nowFiche .ficheMaintenantPhase.on span').textContent, document.querySelector('#nowFiche .accueilConsigne span').innerText, !!document.querySelector('#nowFiche .accueilSuivreHoraire'), !document.querySelector('#nowFiche .accueilTempsRestant')]"
    )
    verifier(
        resultat == ["Entraînement", "Ouvre ton fichier\nRange ton fichier", True, True],
        f"{nom} phase choisie d'un clic, « Suivre l'horaire » proposé : {resultat}",
    )
    await onglet.wait_for_timeout(1300)
    verifier(
        await evaluer("document.querySelector('#nowFiche .ficheMaintenantPhase.on span').textContent")
        == "Entraînement",
        f"{nom} la phase choisie tient quand l'Accueil se redessine",
    )
    # la fiche entière en fenêtre
    await onglet.click("#nowFicheB")
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(
        "[!!document.querySelector('#panneau-fiche .pageA4'), document.querySelector('#panneau-fiche .ficheTete h1').textContent.includes('Les compléments à 10'), !!document.querySelector('#panneau-fiche .boutonEnTetePanneau')]"
    )
    verifier(
        resultat == [True, True, True], f"{nom} bouton de la fiche : fenêtre avec la fiche et « Modifier » : {resultat}"
    )
    await evaluer("Panneaux.fermer('fiche'), 0")
    return resultat


async def verifier_ecran_consignes(w, nom, onglet, evaluer, resultat):
    """Vérifie que l'écran « Consignes » lit la même fiche."""
    # ---------- l'écran « Consignes » lit la même fiche ----------
    await onglet.click('#nowBtns [aria-label="Consignes en grand"]')
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(
        "[vue, document.querySelector('.autonomiePhase')?.textContent, [...document.querySelectorAll('.etapesAutonomie li span:last-child')].map(x => x.textContent).join('|'), document.querySelector('.phasesDeLaSeance b')?.textContent]"
    )
    verifier(
        resultat == ["auto", "Entraînement · Individuel", "Ouvre ton fichier|Range ton fichier", "Phase 4 sur 4"],
        f"{nom} Consignes : la phase choisie dans En ce moment, sa consigne ligne par ligne : {resultat}",
    )
    await onglet.click('.phasesDeLaSeance [data-aph="2"]')
    await onglet.wait_for_timeout(300)
    resultat = await evaluer(
        "[document.querySelector('.autonomiePhase').textContent, document.querySelectorAll('.etapesAutonomie li:not(.vide)').length]"
    )
    verifier(resultat == ["Institutionnalisation · Collectif", 1], f"{nom} Consignes : phase précédente : {resultat}")
    await onglet.screenshot(path=f"fiches_consignes_{w}.png")
    await onglet.click("#boutonConsignesAutonomie")
    await onglet.wait_for_timeout(300)
    verifier(
        await evaluer("document.querySelector('#champTexteDialogue').value") == "Écoute et répète",
        f"{nom} ✎ Consignes : la consigne de la phase de la fiche",
    )
    await ecrire_dans_le_dialogue(onglet, "Écoute\nRépète avec moi")
    await onglet.click(".fenetreDialogue [data-ok]")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        f"[{FICHES}[0].phases[2].consigne, document.querySelectorAll('.etapesAutonomie li:not(.vide)').length, jour().consignes === undefined]"
    )
    verifier(
        resultat == ["Écoute\nRépète avec moi", 2, True],
        f"{nom} la consigne réécrite va dans la fiche (plus dans les consignes du jour) : {resultat}",
    )
    await evaluer("montrerJournee(), 0")
    await onglet.wait_for_timeout(1200)
    verifier(
        await evaluer("document.querySelector('#nowFiche .ficheMaintenantPhase.on span').textContent")
        == "Institutionnalisation",
        f"{nom} En ce moment suit la phase choisie dans Consignes",
    )
    await onglet.click("#nowFiche .accueilSuivreHoraire")
    await onglet.wait_for_timeout(300)
    verifier(
        await evaluer("document.querySelector('#nowFiche .ficheMaintenantPhase.on span').textContent")
        == "Manipulation",
        f"{nom} « Suivre l'horaire » : retour à la phase prévue",
    )
    # minuteur de la phase : réglé sur ce qui reste (5 min), lancé
    await onglet.click("#nowFiche .accueilMinuteur")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer("[Math.round(Minuteur.total / 60000), !!Minuteur.fin, Minuteur.act]")
    verifier(resultat == [5, True, "Manipulation"], f"{nom} minuteur de la phase : {resultat}")
    await evaluer("Minuteur.arreter(); Panneaux.fermer('minuteur'), 0")
    return resultat


async def verifier_joindre_une_fiche(nom, onglet, evaluer, resultat, i):
    """Vérifie « Joindre › Fiche » depuis Le jour : fiche neuve préremplie, liée, ouverte dans l'éditeur."""
    # ---------- « Joindre › Fiche » depuis Le jour : fiche neuve préremplie, liée, ouverte dans l'éditeur ----------
    await evaluer("Preparer.ouvrir('jour', maintenant()), 0")
    await onglet.wait_for_timeout(700)
    i = await evaluer("planComplet(maintenant()).findIndex(s => s.debut === '11:00')")
    verifier(
        await evaluer(
            f"""!!document.querySelector('.ligneJour[data-rang-ligne="{i}"] [data-ressource-joindre="fiche"]')"""
        ),
        f"{nom} Le jour : bouton « Fiche » dans les documents joints",
    )
    await onglet.click(f'.ligneJour[data-rang-ligne="{i}"] [data-ressource-joindre="fiche"]')
    await onglet.wait_for_timeout(300)
    verifier(
        await evaluer("document.querySelectorAll('.fenetreDialogue .ficheChoixListe .seanceLieeChoix').length") == 1,
        f"{nom} joindre : la fiche déjà écrite est proposée",
    )
    await onglet.click('.fenetreDialogue [data-fiche-choisie="nouvelle"]')
    await onglet.wait_for_timeout(800)
    resultat = await evaluer(
        f"""(() => {{ const s = planComplet(maintenant()).find(x => x.debut === '11:00'), f = {FICHES}.find(x => x.id === FichesPrep.courante);
      return [{FICHES}.length, Preparer.onglet, f?.titre === s.titre, s.ressources?.some(x => x.type === 'fiche' && x.id === f?.id), document.querySelector('#ficheTitreChamp')?.value === s.titre]; }})()"""
    )
    verifier(
        resultat == [2, "fiches", True, True, True],
        f"{nom} fiche neuve au nom de l'activité, liée, ouverte dans l'éditeur : {resultat}",
    )
    await onglet.fill('#ficheFormulaire [data-champ-fiche="materiel"]', "Ardoises et feutres")
    await onglet.locator("#ficheTitreChamp").focus()
    await onglet.wait_for_timeout(300)
    return resultat


async def verifier_ensuite(nom, onglet, evaluer, resultat):
    """Vérifie « Ensuite » : le matériel de l'activité suivante ; sans phases, « Consignes » garde son fonctionnement."""
    # ---------- « Ensuite » : le matériel de l'activité suivante ; sans phases, « Consignes » garde son fonctionnement ----------
    await evaluer("afficherVue('journee'); rendreJournee(true), 0")
    await onglet.wait_for_timeout(1300)
    verifier(
        await evaluer("document.querySelector('#accueilMaterielSuivant')?.textContent")
        == "À sortir : Ardoises et feutres",
        f"{nom} Ensuite : matériel de la fiche de l'activité suivante : {await evaluer('document.querySelector(`#accueilMaterielSuivant`)?.textContent')}",
    )
    await evaluer("Deroule.suivante(etatJournee().plan), 0")
    await onglet.wait_for_timeout(1300)
    resultat = await evaluer(
        "[document.querySelector('#nowTitre').textContent, !!document.querySelector('#nowFiche'), document.querySelectorAll('#nowFiche .ficheMaintenantPhase').length, document.querySelector('#nowFiche .accueilMaterielDeLaPhase')?.textContent]"
    )
    verifier(
        resultat[1] and resultat[2] == 0 and resultat[3] == "Matériel : Ardoises et feutres",
        f"{nom} activité suivante : fiche sans phases, son matériel : {resultat}",
    )
    await evaluer("Autonomie.ouvrir(null), 0")
    await onglet.wait_for_timeout(400)
    verifier(
        await evaluer(
            "!document.querySelector('.autonomiePhase') && !document.querySelector('.phasesDeLaSeance') && document.querySelectorAll('.etapesAutonomie li').length > 0"
        ),
        f"{nom} Consignes sans phase écrite : fonctionnement d'avant",
    )
    await evaluer("montrerJournee(); Deroule.suivante(etatJournee().plan), 0")
    await onglet.wait_for_timeout(1300)
    # l'emploi du temps de départ n'a plus de détail écrit (11 décembre 2026) : on vérifie la zone, pas son texte
    verifier(
        await evaluer(
            "!document.querySelector('#nowFiche') && !document.querySelector('#nowFicheB') && !document.querySelector('#now.avecFiche') && !!document.querySelector('#nowDetail')"
        ),
        f"{nom} activité sans fiche : En ce moment comme avant",
    )
    await evaluer("Deroule.horaire?.(), 0")

    # ---------- le fichier du dossier, relu après rechargement ----------
    await evaluer("Store.vider()")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        "(async () => { const d = await navigator.storage.getDirectory(), f = await (await (await d.getDirectoryHandle('preparer')).getFileHandle('fiches-de-preparation.json')).getFile(); return JSON.parse(await f.text()).fiches.map(x => x.titre); })()"
    )
    verifier(
        resultat[0] == "Les compléments à 10" and len(resultat) == 2,
        f"{nom} fiches écrites dans preparer/fiches-de-preparation.json : {resultat}",
    )
    await ouvrir(onglet, "2026-11-12T10:40", vider=False)
    await evaluer("afficherVue('journee'); rendreJournee(true), 0")
    await onglet.wait_for_timeout(1300)
    resultat = await evaluer(
        f"[{FICHES}.length, document.querySelector('#nowFiche .ficheMaintenantPhase.on span')?.textContent]"
    )
    verifier(
        resultat == [2, "Manipulation"],
        f"{nom} après rechargement : fiches relues, En ce moment les affiche : {resultat}",
    )
    return resultat


async def verifier_dupliquer_chercher_supprimer(nom, onglet, errs, contexte, evaluer, resultat):
    """Vérifie la duplication, la recherche et la suppression d'une fiche (les liens sont retirés)."""
    # ---------- dupliquer, chercher, supprimer (les liens sont retirés) ----------
    await evaluer("FichesPrep.courante = null; Preparer.ouvrir('fiches'), 0")
    await onglet.wait_for_timeout(500)
    await onglet.click(".ficheCartePreparation:has-text('compléments') [data-dup]")
    await onglet.wait_for_timeout(400)
    verifier(
        await evaluer(
            f"{FICHES}.length === 3 && {FICHES}[2].titre === 'Les compléments à 10 (copie)' && FichesPrep.usages({FICHES}[2].id).length === 0"
        ),
        f"{nom} dupliquer : une copie, sans lien",
    )
    await onglet.fill("#ficheRecherche", "copie")
    await onglet.wait_for_timeout(250)
    verifier(
        await evaluer("document.querySelectorAll('.ficheCartePreparation').length") == 1, f"{nom} chercher une fiche"
    )
    await onglet.fill("#ficheRecherche", "")
    await onglet.wait_for_timeout(250)
    id0 = await evaluer(f"{FICHES}[0].id")
    await onglet.click(f'.ficheCartePreparation[data-identifiant-fiche="{id0}"] [data-sup]')
    await onglet.wait_for_timeout(300)
    verifier(
        "liée à 1 activité" in await evaluer("document.querySelector('.fenetreDialogue').textContent"),
        f"{nom} supprimer : le lien est annoncé",
    )
    await onglet.click(".fenetreDialogue [data-ok]")
    await onglet.wait_for_timeout(700)
    resultat = await evaluer(
        f"[{FICHES}.length, {FICHES}.some(f => f.id === '{id0}'), (creneaux(maintenant()).find(x => x.debut === '10:30').ressources || []).length, document.querySelectorAll('.ficheCartePreparation').length]"
    )
    verifier(resultat == [2, False, 0, 2], f"{nom} fiche supprimée, lien retiré de l'activité : {resultat}")
    await evaluer("afficherVue('journee'); rendreJournee(true), 0")
    await onglet.wait_for_timeout(1300)
    verifier(
        await evaluer("!document.querySelector('#nowFiche') && !document.querySelector('#nowFicheB')"),
        f"{nom} En ce moment : plus de fiche après la suppression",
    )
    print(nom, "erreurs:", errs or "aucune")
    if errs:
        print("ERR", nom, errs)
    await contexte.close()


async def scenario(navigateur, w, h):
    """Vérifie les fiches de préparation : écriture, impression, « En ce moment », Consignes, jointure depuis Le jour, « Ensuite », duplication et suppression."""
    nom, onglet, errs, contexte, evaluer, resultat = await ouvrir_les_fiches(h, w, navigateur)

    resultat, i = await verifier_ecrire_une_fiche(nom, onglet, evaluer, resultat)
    resultat = await verifier_phases_de_la_fiche(w, nom, onglet, evaluer, resultat)

    resultat = await verifier_impression_des_fiches(w, nom, onglet, evaluer, resultat)

    resultat = await verifier_en_ce_moment(w, nom, onglet, evaluer, resultat)

    resultat = await verifier_ecran_consignes(w, nom, onglet, evaluer, resultat)

    resultat = await verifier_joindre_une_fiche(nom, onglet, evaluer, resultat, i)

    resultat = await verifier_ensuite(nom, onglet, evaluer, resultat)

    await verifier_dupliquer_chercher_supprimer(nom, onglet, errs, contexte, evaluer, resultat)


async def main():
    """Joue le scénario des fiches aux deux tailles d'écran et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await scenario(navigateur, 1920, 1080)
        await scenario(navigateur, 1366, 768)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
