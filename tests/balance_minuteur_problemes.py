"""Balance en glisser-déposer, minuteur affiné, option « Illustrer » des schémas de problèmes, à 1366 × 768 et 1920 × 1080.
Balance : réserve → plateau de gauche, de droite (moitié de la scène), d'un plateau à l'autre, hors de la balance =
retiré, réserve lâchée hors de la balance = rien ; clic sur un jeton de la réserve = dernier plateau utilisé ; clic sur un
jeton posé = retiré ; plateau plein. Minuteur : tout tient dans la fenêtre (constat E1 de l'audit), ± 10 s et ± 5 min,
durée tapée (7:30, 90 s, 1 h 15, Échap, texte incompris), chiffres au-delà d'une heure, graduations, cadran 60 min réglé
en tirant la part colorée, réglages repliés pendant le décompte et dépliables. Problèmes : « Illustrer » montre la
représentation, autant d'objets que les quantités connues (parties-tout, groupes, comparaison terme à terme, pièces de
1 € pour les prix), option gardée d'un problème à l'autre, rien sans l'option, bouton désactivé sans schéma.
Demandes du 14 novembre 2026, 17 h 06 : cadran du minuteur numéroté dans le sens des aiguilles ; correction qui complète
le schéma illustré ; barquettes de 10 au-delà de 20 ; « Manipuler » (tapis, sélection de zone, paquet, casser, Suppr,
déplacer, Remettre, monnaie : 10 pièces → 1 billet de 10 €)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def page(navigateur, w, h, errs):
    """Ouvre la page de l'appli à la taille d'écran voulue et clique sur « Commencer » ; les erreurs vont dans la liste donnée."""
    onglet = await (await navigateur.new_context(viewport={"width": w, "height": h})).new_page()
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.goto(url() + "?t=2026-11-05T10:20")
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(1000)
    await onglet.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    return onglet


async def chute(onglet):
    """un objet lâché sur un plateau tombe et rebondit (balance vivante, 17 novembre 2026) : on attend qu'il soit posé avant de le reprendre"""
    try:
        await onglet.wait_for_function(
            "[...Balance.gauche, ...Balance.droite].every(x => !x.chute)", timeout=30000
        )  # attente d'un état : l'objet se pose en quelques images sur une machine libre, bien plus lentement sur une machine chargée
    except Exception as e:
        print("ERR objet encore en chute", e)


async def glisser(onglet, src, x, y):
    """Glisse une pièce de la balance vers un point de l'écran et renvoie ce que la page montre en plein glissé."""
    await chute(onglet)
    boite = await onglet.locator(src).first.bounding_box()
    x_depart, y_depart = boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2
    await onglet.mouse.move(x_depart, y_depart)
    await onglet.mouse.down()
    for k in range(1, 9):
        await onglet.mouse.move(x_depart + (x - x_depart) * k / 8, y_depart + (y - y_depart) * k / 8)
    await onglet.wait_for_timeout(40)
    pendant_le_glisse = await onglet.evaluate(
        "[document.querySelector('#panneau-balance .balanceEnsemble').classList.contains('glisse'), [...document.querySelectorAll('.balanceZone.cible')].map(z => z.dataset.cote).join(), !!document.querySelector('.balancePalette.cible'), !!document.querySelector('.balanceFantome')]"
    )
    await onglet.mouse.up()
    await onglet.wait_for_timeout(120)
    return pendant_le_glisse


async def balance(onglet):
    """Scénario de la balance : poser des jetons, les déplacer d'un plateau à l'autre, plateau plein."""
    # état de départ : plateaux vides, mode « masses »
    await onglet.evaluate(
        "Balance.gauche = []; Balance.droite = []; Balance.cote = 'gauche'; Balance.regler(x => x.mode = 'masses'); Balance.ouvrir()"
    )
    await onglet.wait_for_timeout(600)
    verifier(
        await onglet.locator("#panneau-balance [data-bc]").count() == 0,
        "plus de choix « plateau de gauche / de droite »",
    )
    boite_scene = await onglet.locator("#panneau-balance .balanceScene").bounding_box()
    # les points visés : le plateau de gauche, le plateau de droite, et un point hors de la balance (H)
    plateau_gauche, plateau_droit, hors_balance = (
        (boite_scene["x"] + boite_scene["width"] * 0.25, boite_scene["y"] + boite_scene["height"] * 0.6),
        (boite_scene["x"] + boite_scene["width"] * 0.75, boite_scene["y"] + boite_scene["height"] * 0.6),
        (boite_scene["x"] + boite_scene["width"] * 0.5, boite_scene["y"] + boite_scene["height"] + 50),
    )
    etat = "JSON.stringify([Balance.gauche.map(x => x.etiquette), Balance.droite.map(x => x.etiquette)])"
    # glisser-déposer depuis la réserve vers chaque plateau, puis d'un plateau à l'autre
    pendant_le_glisse = await glisser(onglet, '#panneau-balance .balanceJeton[data-balance-jeton="6"]', *plateau_gauche)
    verifier(
        pendant_le_glisse == [True, "gauche", False, True],
        f"pendant le glisser : moitié gauche visée, fantôme : {pendant_le_glisse}",
    )
    verifier(await onglet.evaluate(etat) == '[["100 g"],[]]', "réserve → plateau de gauche")
    await glisser(onglet, '#panneau-balance .balanceJeton[data-balance-jeton="3"]', *plateau_droit)
    verifier(await onglet.evaluate(etat) == '[["100 g"],["10 g"]]', "réserve → plateau de droite")
    verifier(
        "gauche" in await onglet.locator("#balanceZoneMessage").inner_text(), "le plateau de gauche est plus lourd"
    )
    pendant_le_glisse = await glisser(onglet, '#panneau-balance .balanceObjet[data-cote="gauche"]', *plateau_droit)
    verifier(pendant_le_glisse[1] == "droite", f"jeton posé tiré vers la droite : {pendant_le_glisse}")
    verifier(await onglet.evaluate(etat) == '[[],["10 g","100 g"]]', "d'un plateau à l'autre")
    # lâcher hors de la balance : le jeton retourne à la réserve
    pendant_le_glisse = await glisser(onglet, '#panneau-balance .balanceObjet[data-cote="droite"]', *hors_balance)
    verifier(pendant_le_glisse[2], "hors de la balance : la réserve est la cible")
    verifier(await onglet.evaluate(etat) == '[[],["100 g"]]', "lâché hors de la balance : retiré")
    await glisser(
        onglet, '#panneau-balance .balanceJeton[data-balance-jeton="1"]', boite_scene["x"] - 30, boite_scene["y"] - 30
    )
    verifier(await onglet.evaluate(etat) == '[[],["100 g"]]', "jeton de la réserve lâché hors de la balance : rien")
    # un clic sur la réserve pose le jeton sur le dernier plateau utilisé, un clic sur un jeton posé le retire ; Entrée pose aussi
    await onglet.click('#panneau-balance .balanceJeton[data-balance-jeton="0"]')
    await onglet.wait_for_timeout(100)
    verifier(
        await onglet.evaluate(etat) == '[[],["100 g","1 g"]]', "clic sur la réserve : dernier plateau utilisé (droite)"
    )
    await chute(onglet)
    await onglet.click('#panneau-balance .balanceObjet[data-cote="droite"] rect', force=True)
    await onglet.wait_for_timeout(100)
    verifier(await onglet.evaluate(etat) == '[[],["1 g"]]', "clic sur un jeton posé : retiré")
    await onglet.locator('#panneau-balance .balanceJeton[data-balance-jeton="0"]').focus()
    await onglet.keyboard.press("Enter")
    await onglet.wait_for_timeout(100)
    verifier(await onglet.evaluate("Balance.droite.length") == 2, "clavier : Entrée pose le jeton")
    # un plateau plein n'accepte plus de jeton
    await onglet.evaluate(
        "for (let i = 0; i < 12; i++) Balance.poser({type:'masse', valeur:1, etiquette:'1 g'}, 'droite')"
    )
    await glisser(onglet, '#panneau-balance .balanceJeton[data-balance-jeton="2"]', *plateau_droit)
    verifier(await onglet.evaluate("Balance.droite.length") == 14, "plateau plein : rien de plus")
    verifier(
        await onglet.locator(".balanceFantome").count() == 0
        and not await onglet.evaluate(
            "document.querySelector('#panneau-balance .balanceEnsemble').classList.contains('glisse')"
        ),
        "fantôme et cibles retirés",
    )
    await onglet.evaluate("Balance.gauche = []; Balance.droite = []; Panneaux.fermer('balance')")


async def controler_reglage_de_la_duree(onglet):
    """Réglage de la durée par les boutons (+ 10 s, − 5 min) et en tapant (7:30, 90 s, 1 h 15, texte incompris)."""
    await onglet.click(
        "#panneau-minuteur .boutonReglagesPanneau"
    )  # durées, ajustement et affichage sont dans le tiroir de l'écrou
    await onglet.wait_for_timeout(300)
    lecture_minuteur = "[Minuteur.total, Minuteur.reste, document.getElementById('minuteurDureeZone').textContent, document.getElementById('minuteurDepassement').textContent]"
    await onglet.click('#panneau-minuteur [data-minutes="5"]')
    await onglet.click('#panneau-minuteur [data-minuteur-secondes="10"]')
    await onglet.click('#panneau-minuteur [data-minuteur-secondes="10"]')
    verifier(
        await onglet.evaluate(lecture_minuteur) == [320000, 320000, "5:20", "sur 5 min 20 s"],
        f"+ 10 s deux fois : {await onglet.evaluate(lecture_minuteur)}",
    )
    await onglet.click('#panneau-minuteur [data-minuteur-secondes="-300"]')
    verifier(await onglet.evaluate("Minuteur.total") == 30000, "− 5 min : pas sous 30 s")
    await onglet.click('#panneau-minuteur [data-minuteur-secondes="300"]')
    await onglet.click('#panneau-minuteur [data-minuteur-secondes="-10"]')
    verifier(await onglet.evaluate("Minuteur.total") == 320000, "+ 5 min puis − 10 s")
    verifier(
        await onglet.locator("#minuteurCadran .graduationPetite, #minuteurCadran .graduationGrande").count() == 6,
        f"graduations : un trait par minute ({await onglet.locator('#minuteurCadran line').count()})",
    )

    async def taper(txt, touche="Enter"):
        """Tape une durée dans le minuteur (tiroir des réglages ouvert si besoin) et renvoie la durée enregistrée."""
        if await onglet.locator("#panneau-minuteur .tiroirReglages.ouvert").count() == 0:
            await onglet.click("#panneau-minuteur .boutonReglagesPanneau")
            await onglet.wait_for_timeout(300)
        await onglet.click("#minuteurBoutonTaper")
        await onglet.wait_for_timeout(50)
        verifier(
            await onglet.locator("#minuteurDureeZone input").count() == 1, "« Taper » : champ à la place des chiffres"
        )
        await onglet.fill("#minuteurDureeZone input", txt)
        await onglet.keyboard.press(touche)
        await onglet.wait_for_timeout(80)
        return await onglet.evaluate("Minuteur.total")

    verifier(await taper("7:30") == 450000, "durée tapée 7:30")
    verifier(await taper("90 s") == 90000, "durée tapée 90 s")
    verifier(await taper("1 h 15") == 75 * 60000, "durée tapée 1 h 15")
    verifier(
        await onglet.evaluate("document.getElementById('minuteurDureeZone').textContent") == "1:15:00",
        "chiffres au-delà d'une heure",
    )
    verifier(await taper("12", "Escape") == 75 * 60000, "Échap : durée inchangée")
    verifier(await taper("bonjour") == 75 * 60000, "texte incompris : durée inchangée")
    verifier(await onglet.locator(".toast").count() >= 1, "texte incompris : message")
    await onglet.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await onglet.click("#minuteurDureeZone")
    await onglet.fill("#minuteurDureeZone input", "3")
    await onglet.keyboard.press("Enter")
    await onglet.wait_for_timeout(80)
    verifier(await onglet.evaluate("Minuteur.total") == 180000, "clic sur les chiffres : saisie")


async def controler_minuteur_en_marche(onglet):
    """Au départ du décompte, le tiroir des réglages se referme ; « + 1 min » reste visible."""
    # décompte : le tiroir des réglages se referme, il se rouvre d'un clic sur l'écrou ; « + 1 min » reste
    await onglet.click("#minuteurDepart")
    await onglet.wait_for_timeout(250)
    verifier(
        await onglet.locator("#panneau-minuteur .tiroirReglages.ouvert").count() == 0
        and await onglet.locator('#panneau-minuteur [data-minuteur-minutes="1"]').is_visible(),
        "en marche : réglages refermés, « + 1 min » visible",
    )
    await onglet.click("#panneau-minuteur .boutonReglagesPanneau")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator("#panneau-minuteur .tiroirReglages.ouvert").count() == 1,
        "en marche : l'écrou rouvre les réglages",
    )
    await onglet.click("#panneau-minuteur .boutonReglagesPanneau")
    await onglet.wait_for_timeout(300)
    # on compare la fin du décompte avant et après le clic : l'écart est exactement une minute, quelle que soit la lenteur
    # de la machine (la durée écoulée depuis le départ ne compte plus)
    fin_avant = await onglet.evaluate("Minuteur.fin")
    await onglet.click('#panneau-minuteur [data-minuteur-minutes="-1"]')
    await onglet.wait_for_function("(fin) => Minuteur.fin !== fin", arg=fin_avant, timeout=30000)
    fin_apres = await onglet.evaluate("Minuteur.fin")
    verifier(fin_avant - fin_apres == 60000, f"en marche : − 1 min (la fin recule de {fin_avant - fin_apres} ms)")
    reste = await onglet.evaluate("Minuteur.fin - Date.now()")
    verifier(0 < reste < 180000, f"en marche : il reste du temps au décompte ({reste})")
    await onglet.click("#minuteurDepart")
    await onglet.wait_for_timeout(80)
    verifier("Reprendre" in await onglet.locator("#minuteurDepart").inner_text(), "pause : Reprendre")
    await onglet.click("#panneau-minuteur .boutonReglagesPanneau")
    await onglet.wait_for_timeout(300)
    await onglet.click("#panneau-minuteur .boutonReglagesPanneau")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator("#panneau-minuteur .tiroirReglages.ouvert").count() == 0, "l'écrou referme les réglages"
    )
    await onglet.evaluate("Minuteur.deplier()")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator("#panneau-minuteur .tiroirReglages.ouvert").count() == 1, "Minuteur.deplier() (tutoriels)"
    )
    # cadran 60 min : graduations, part colorée, réglage en tirant
    await onglet.click('[data-cad="60"]')
    await onglet.click(
        "#panneau-minuteur .boutonReglagesPanneau"
    )  # le tiroir recouvre le cadran : on le referme avant de le tirer
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate(
            "[document.getElementById('disqueDuMinuteur').classList.contains('cadran'), document.querySelectorAll('#minuteurCadran line').length, document.querySelectorAll('#minuteurCadran .minuteurGraduationNombre').length]"
        )
        == [True, 60, 12],
        "cadran : 60 traits, 12 nombres",
    )
    boite = await onglet.locator("#disqueDuMinuteur").bounding_box()
    centre_x, centre_y, rayon = boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2, boite["width"] * 0.4
    return rayon, centre_x, centre_y


async def controler_cadran_60_minutes(onglet, rayon, centre_x, centre_y):
    """Cadran de 60 minutes : graduations, part colorée, réglage en tirant, minutes dans le sens des aiguilles d'une montre."""
    # minutes dans le sens des aiguilles d'une montre (demande du 14 novembre 2026) : 15 à 3 h, 45 à 9 h
    pos = await onglet.evaluate(
        "Object.fromEntries([...document.querySelectorAll('#minuteurCadran .minuteurGraduationNombre')].map(t => [t.textContent, [Math.round(+t.getAttribute('x')), Math.round(+t.getAttribute('y'))]]))"
    )
    verifier(
        pos["15"] == [80, 0] and pos["45"] == [-80, 0] and pos["5"][0] > 0 and pos["30"] == [0, 80],
        f"cadran : nombres dans le sens des aiguilles ({pos})",
    )
    await onglet.mouse.move(centre_x, centre_y - rayon)
    await onglet.mouse.down()
    await onglet.mouse.move(centre_x + rayon * 0.7, centre_y - rayon * 0.7)
    await onglet.mouse.move(centre_x + rayon, centre_y)
    await onglet.mouse.up()
    await onglet.wait_for_timeout(80)
    verifier(
        await onglet.evaluate("Minuteur.total") == 15 * 60000,
        f"cadran tiré jusqu'à 3 h : 15 min ({await onglet.evaluate('Minuteur.total')})",
    )
    verifier(
        abs(
            await onglet.evaluate(
                "+getComputedStyle(document.getElementById('disqueDuMinuteur')).getPropertyValue('--p')"
            )
            - 0.25
        )
        < 0.001,
        "cadran : la part colorée vaut un quart",
    )
    await onglet.mouse.move(centre_x, centre_y - rayon)
    await onglet.mouse.down()
    await onglet.mouse.move(centre_x + rayon * 0.5, centre_y - rayon * 0.9)
    await onglet.mouse.up()
    verifier(
        await onglet.evaluate("Minuteur.total") == 5 * 60000,
        f"cadran tiré jusqu'à 5 : 5 min ({await onglet.evaluate('Minuteur.total')})",
    )
    await onglet.click("#minuteurDepart")
    await onglet.wait_for_timeout(200)
    await onglet.mouse.move(centre_x, centre_y - rayon)
    await onglet.mouse.down()
    await onglet.mouse.move(centre_x, centre_y + rayon)
    await onglet.mouse.up()
    verifier(
        await onglet.evaluate("!!Minuteur.fin && Minuteur.total === 300000"), "en marche, le cadran ne se règle pas"
    )
    await onglet.click("#minuteurDepart")
    await onglet.click("#panneau-minuteur .boutonReglagesPanneau")
    await onglet.wait_for_timeout(300)
    await onglet.click('[data-cad="plein"]')


async def controler_retour_au_disque(onglet):
    """Retour au disque, puis remise à zéro du minuteur."""
    verifier(
        await onglet.evaluate(
            "!document.getElementById('disqueDuMinuteur').classList.contains('cadran') && Minuteur.prefs().cadran === 'plein'"
        ),
        "retour au disque",
    )
    await onglet.evaluate("Minuteur.arreter(); Minuteur.regler(300000); Panneaux.fermer('minuteur')")
    # place retenue à l'ancienne taille d'origine (24 × 40 rem) : la nouvelle taille la remplace ; une autre taille est gardée
    resultat = await onglet.evaluate(
        """(() => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), m = Panneaux.memoire();
      m.minuteur = {w:24 * rem, h:40 * rem, x:800, y:80}; localStorage.setItem(Panneaux.CLE, JSON.stringify(m)); Minuteur.ouvrir();
      const a = document.getElementById('panneau-minuteur').offsetWidth / rem; Panneaux.fermer('minuteur');
      const n = Panneaux.memoire(); n.minuteur = {w:20 * rem, h:30 * rem, x:800, y:80}; localStorage.setItem(Panneaux.CLE, JSON.stringify(n)); Minuteur.ouvrir();
      const b = document.getElementById('panneau-minuteur').offsetWidth / rem; Panneaux.fermer('minuteur'); return [Math.round(a), Math.round(b)]; })()"""
    )
    verifier(resultat == [30, 20], f"ancienne taille d'origine agrandie, taille choisie gardée : {resultat}")


async def minuteur(onglet, w, h):
    """Scénario du minuteur, pour une taille d'écran : tout tient dans la fenêtre, réglage de la durée, cadran."""
    await onglet.evaluate(
        "Panneaux.fermer('minuteur'); Panneaux.oublier?.('minuteur'); Minuteur.pref(m => { m.cadran = 'plein'; }); Minuteur.ouvrir()"
    )
    await onglet.wait_for_timeout(600)
    dehors = await onglet.evaluate(
        """(() => { const p = document.getElementById('panneau-minuteur').getBoundingClientRect();
      return [...document.querySelectorAll('#panneau-minuteur .minuteurEnsemble button, #panneau-minuteur .minuteurEnsemble input, #panneau-minuteur .minuteurEnsemble label, #panneau-minuteur .capsule button')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > p.bottom + 1 || r.right > p.right + 1 || r.left < p.left - 1 || r.bottom > innerHeight; }).map(e => e.textContent.trim() || e.id); })()"""
    )
    verifier(not dehors, f"{w} × {h} : tout le minuteur tient dans la fenêtre ({dehors})")
    taille = await onglet.evaluate("document.getElementById('disqueDuMinuteur').getBoundingClientRect().width")
    verifier(taille >= 150, f"{w} × {h} : disque d'au moins 150 px ({taille:.0f})")
    if w != 1366:
        return
    await controler_reglage_de_la_duree(onglet)
    rayon, centre_x, centre_y = await controler_minuteur_en_marche(onglet)
    await controler_cadran_60_minutes(onglet, rayon, centre_x, centre_y)
    await controler_retour_au_disque(onglet)


async def controler_enonce_et_illustrer(onglet):
    """Un problème : l'énoncé seul, puis « Illustrer » disponible."""
    await onglet.evaluate("Rituels.ouvrir()")
    await onglet.wait_for_timeout(800)
    await onglet.evaluate(
        "Rituels.changerNiveau('CP'); RitProgression.modifier(c => { c.periode = 3; c.mode = 'entrainer'; c.objectifs = {}; }); ritRegler(r => { r.onglet = 'pb'; r.problemes = {...(r.problemes || {}), illustrer:false}; }); Rituels.rendre();"
    )
    await onglet.wait_for_timeout(400)
    objets = "document.querySelectorAll('#emplacementCarteProbleme .problemeDessinTexte, #emplacementCarteProbleme .problemePiece').length"
    await onglet.evaluate("Probleme.fabriquer('tout', 12); Probleme.aides = {}; Probleme.afficher()")
    verifier(
        await onglet.evaluate(
            "!document.querySelector('.problemeSchemas') && !document.getElementById('boutonIllustrationProbleme').disabled"
        ),
        "énoncé seul ; « Illustrer » disponible",
    )
    # « Illustrer » : un objet dessiné par unité connue
    await onglet.click("#boutonIllustrationProbleme")
    await onglet.wait_for_timeout(80)
    resultat = await onglet.evaluate(
        f"[!!document.querySelector('.problemeSchemas .cadreSchemaProbleme.illu'), {objets}, Probleme.problemeCourant.schemas[0].parties.reduce((t, o) => t + o.valeur, 0), Probleme.prefs().illustrer, document.getElementById('boutonIllustrationProbleme').getAttribute('aria-pressed'), document.querySelector('[data-aide=schema]').getAttribute('aria-pressed')]"
    )
    verifier(
        resultat[0] and resultat[1] == resultat[2] and resultat[3] and resultat[4] == "true" and resultat[5] == "true",
        f"« Illustrer » : représentation montrée, un objet par unité connue : {resultat}",
    )
    # groupes égaux, comparaison et prix : les objets suivent le schéma
    await onglet.evaluate("Probleme.fabriquer('groupes', 12); Probleme.aides = {schema:true}; Probleme.afficher()")
    resultat = await onglet.evaluate(
        f"[{objets}, Probleme.problemeCourant.schemas[0].n * Probleme.problemeCourant.schemas[0].part.valeur]"
    )
    verifier(resultat[0] == resultat[1], f"option gardée : groupes égaux, n × k objets : {resultat}")
    await onglet.evaluate("Probleme.fabriquer('compEcart', 12); Probleme.aides = {schema:true}; Probleme.afficher()")
    resultat = await onglet.evaluate(
        f"""[{objets}, Probleme.problemeCourant.resultat + 2 * Math.min(...Probleme.problemeCourant.schemas[0].comparees.map(o => o.valeur)),
      (() => {{ const y = [...document.querySelectorAll('#emplacementCarteProbleme .problemeDessinTexte')].map(t => +t.getAttribute('x')); const a = Probleme.problemeCourant.schemas[0].comparees[0].valeur; return y.slice(0, a).every((x, i) => Math.abs(x - y[a + i]) < .2); }})()]"""
    )
    verifier(
        resultat[0] == resultat[1] and resultat[2],
        f"comparaison : objets des deux rangées alignés terme à terme : {resultat}",
    )
    await onglet.evaluate("Probleme.fabriquer('prixReste', 12); Probleme.aides = {schema:true}; Probleme.afficher()")
    resultat = await onglet.evaluate(
        "[document.querySelectorAll('#emplacementCarteProbleme .problemePiece').length, Probleme.problemeCourant.schemas[0].parties.filter(o => !o.inconnue).reduce((t, o) => t + o.valeur, 0), Probleme.problemeCourant.pictogramme]"
    )
    verifier(resultat[0] == resultat[1] and resultat[2] == "€", f"prix : pièces de 1 € : {resultat}")
    await onglet.evaluate(
        "Probleme.problemeCourant = {...Probleme.problemeCourant, pictogramme:undefined}; Probleme.afficher()"
    )
    verifier(
        await onglet.evaluate("document.querySelectorAll('#emplacementCarteProbleme .problemePiece').length") > 0,
        "problème gardé sans objet noté : les euros de l'énoncé",
    )
    await onglet.evaluate(
        "Probleme.problemeCourant = {...Probleme.problemeCourant, schemas:[], pictogramme:'🍎'}; Probleme.afficher()"
    )
    return objets


async def controler_probleme_sans_schema(onglet, objets):
    """Sans schéma, « Illustrer » est désactivé ; avec un schéma, il est retiré."""
    verifier(
        await onglet.evaluate(
            "document.getElementById('boutonIllustrationProbleme').disabled && document.getElementById('boutonIllustrationProbleme').getAttribute('aria-pressed') === 'false'"
        ),
        "sans schéma : « Illustrer » désactivé",
    )
    await onglet.evaluate("Probleme.fabriquer('tout', 12); Probleme.aides = {schema:true}; Probleme.afficher()")
    await onglet.click("#boutonIllustrationProbleme")
    await onglet.wait_for_timeout(80)
    verifier(
        await onglet.evaluate(
            f"!Probleme.prefs().illustrer && {objets} === 0 && !!document.querySelector('.problemeSchemas .cadreSchemaProbleme:not(.illu)')"
        ),
        "« Illustrer » retiré : schéma d'origine",
    )
    # 200 tirages : chaque problème du CP note son objet, et le schéma illustré se dessine sans erreur
    resultat = await onglet.evaluate(
        """(() => { const err = []; for (const t of Object.keys(PB_NOMS_TYPES)) for (const m of [20, 100]) for (let i = 0; i < 12; i++){ Probleme.fabriquer(t, m); const p = Probleme.problemeCourant;
        if (!p.pictogramme) err.push(t + ' : objet'); const svg = p.schemas.map(s => Probleme.schema(s, Probleme.illu(p)) + Probleme.schema(s, Probleme.illu(p), true)).join('');
        if (/NaN|undefined/.test(svg)) err.push(t + ' : ' + svg.match(/.{20}(NaN|undefined).{10}/)?.[0]);
        const g = PbManip.groupes(p); if (!g.length || g.some(x => !(x.valeur >= 1))) err.push(t + ' : groupes ' + JSON.stringify(g)); } return [...new Set(err)]; })()"""
    )
    verifier(
        not resultat,
        f"tous les types (nombres jusqu'à 20 et 100) : objet noté, schémas illustrés et corrigés sans NaN, quantités à manipuler : {resultat}",
    )

    # correction : le schéma est complété (quantité cherchée écrite en vert et, illustrée, dessinée) ; montré illustré même sans « Représentation »
    await onglet.evaluate(
        "ritRegler(r => r.problemes = {...r.problemes, illustrer:true}); Probleme.fabriquer('tout', 12); Probleme.aides = {schema:true, correction:true}; Probleme.afficher()"
    )
    resultat = await onglet.evaluate(
        f"[{objets}, Probleme.problemeCourant.schemas[0].tout.valeur, document.querySelector('.cadreSchemaProbleme .pbSol')?.textContent, [...document.querySelectorAll('.cadreSchemaProbleme .etiquetteSchemaProbleme')].some(x => x.textContent === '?')]"
    )
    verifier(
        resultat[0] == resultat[1] and resultat[2] == str(resultat[1]) and not resultat[3],
        f"correction : schéma complété, plus de « ? » : {resultat}",
    )
    await onglet.evaluate("Probleme.fabriquer('partie', 12); Probleme.aides = {schema:true}; Probleme.afficher()")
    avant = await onglet.evaluate(objets)
    await onglet.click('[data-aide="correction"]')
    await onglet.wait_for_timeout(80)
    resultat = await onglet.evaluate(
        f"[{objets}, Probleme.problemeCourant.schemas[0].tout.valeur, !!document.querySelector('.cadreSchemaProbleme.sol')]"
    )
    verifier(
        avant < resultat[0] == resultat[1] and resultat[2],
        f"partie cherchée : dessinée à la correction ({avant} → {resultat})",
    )
    await onglet.evaluate("Probleme.aides = {correction:true}; Probleme.afficher()")
    verifier(
        await onglet.evaluate("!!document.querySelector('.problemeSchemas .cadreSchemaProbleme.illu.sol')"),
        "correction seule, « Illustrer » choisi : l'illustration complète est montrée",
    )
    await onglet.evaluate("ritRegler(r => r.problemes = {...r.problemes, illustrer:false}); Probleme.afficher()")
    verifier(
        await onglet.evaluate("!document.querySelector('.problemeSchemas')"),
        "correction seule, sans « Illustrer » : pas de schéma (aides indépendantes)",
    )


async def controler_barquettes_de_dix(onglet, objets):
    """Au-delà de 20, l'illustration groupe les objets en barquettes de 10 ; « Manipuler » pose les quantités sur un tapis."""
    # au-delà de 20 : barquettes de 10 (dizaines) dans l'illustration
    await onglet.evaluate(
        "ritRegler(r => r.problemes = {...r.problemes, illustrer:true}); Probleme.fabriquer('tout', 12); Probleme.problemeCourant = {...Probleme.problemeCourant, schemas:[{k:'pt', tout:{valeur:41, inconnue:true}, parties:[{valeur:21}, {valeur:20}]}]}; Probleme.aides = {schema:true}; Probleme.afficher()"
    )
    resultat = await onglet.evaluate(
        f"[{objets}, document.querySelectorAll('.cadreSchemaProbleme .problemeObjet rect[rx=\"4\"]').length]"
    )
    verifier(resultat == [41, 4], f"21 et 20 : 4 barquettes de 10 et 1 objet seul (41 dessins) : {resultat}")

    # « Manipuler » : les quantités de l'énoncé sur un tapis, gestes du tableau de numération
    await onglet.evaluate(
        "Probleme.problemeCourant = {...Probleme.problemeCourant, schemas:[{k:'pt', tout:{valeur:13, inconnue:true}, parties:[{valeur:8}, {valeur:5}]}]}; Probleme.aides = {}; Probleme.afficher()"
    )
    await onglet.click("#boutonManipulationProbleme")
    await onglet.wait_for_timeout(200)
    script_rangs = "PbManip.etat.items.map(i => i.rang).sort().join('')"
    verifier(
        await onglet.evaluate(script_rangs) == "u" * 13
        and await onglet.locator("#zoneDeManipulation .pieceManipulable").count() == 13,
        "Manipuler : 8 + 5 = 13 objets sur le tapis",
    )
    verifier(
        await onglet.evaluate("new Set(PbManip.etat.items.map(i => i.numeroGroupe)).size") == 2,
        "deux groupes, chacun dans sa couleur",
    )
    boite_zone = await onglet.locator("#zoneDeManipulation").bounding_box()
    await onglet.mouse.move(boite_zone["x"] + 24, boite_zone["y"] + 24)
    await onglet.mouse.down()
    await onglet.mouse.move(
        boite_zone["x"] + boite_zone["width"] - 24, boite_zone["y"] + boite_zone["height"] - 24, steps=6
    )
    await onglet.mouse.up()
    await onglet.wait_for_timeout(80)
    verifier(
        await onglet.evaluate("PbManip.choisis.size") == 13
        and "13" in await onglet.locator("#compteurManipulation").inner_text(),
        "maintenir dans le vide : sélection de zone, « Sélection : 13 »",
    )
    await onglet.click("#manipulationPaquet")
    await onglet.wait_for_timeout(500)
    verifier(
        await onglet.locator("#zoneDeManipulation .manipulationAnnonce").count() == 1
        and await onglet.evaluate(script_rangs) == "u" * 13,
        "paquet de 13 : panneau « Attention », rien ne change",
    )
    await onglet.keyboard.press("Escape")
    ids = await onglet.evaluate("PbManip.etat.items.slice(0, 10).map(i => i.id)")
    await onglet.locator(f'.pieceManipulable[data-id="{ids[0]}"]').click()
    for i in ids[1:]:
        await onglet.locator(f'.pieceManipulable[data-id="{i}"]').click(modifiers=["Shift"])
    await onglet.click("#manipulationPaquet")
    await onglet.wait_for_timeout(600)
    verifier(
        await onglet.evaluate(script_rangs) == "duuu",
        f"10 objets sélectionnés : 1 barquette de 10 et 3 objets ({await onglet.evaluate(script_rangs)})",
    )
    return script_rangs, boite_zone


async def controler_gestes_sur_le_tapis(onglet, script_rangs, boite_zone):
    """Les gestes sur le tapis : double-clic sur une barquette, outil « Casser »."""
    await onglet.locator("#zoneDeManipulation .pieceManipulable[data-rang-piece=d]").dblclick()
    await onglet.wait_for_timeout(150)
    verifier(await onglet.evaluate(script_rangs) == "u" * 13, "double-clic sur la barquette : 10 objets")
    await onglet.click("#manipulationCasser")
    await onglet.wait_for_timeout(50)
    verifier(await onglet.evaluate("PbManip.mode") == "casser", "outil « Casser » pris (aucune barquette sélectionnée)")
    await onglet.click("#manipulationCasser")
    premier_id = await onglet.evaluate("PbManip.etat.items[0].id")
    await onglet.locator(f'.pieceManipulable[data-id="{premier_id}"]').click()
    await onglet.keyboard.press("Delete")
    await onglet.wait_for_timeout(80)
    verifier(await onglet.evaluate("PbManip.etat.items.length") == 12, "Suppr : l'objet sélectionné est retiré")
    boite = await onglet.locator(".pieceManipulable").first.bounding_box()
    id_lu = await onglet.locator(".pieceManipulable").first.get_attribute("data-id")
    dx = (
        -200 if boite["x"] > boite_zone["x"] + boite_zone["width"] / 2 else 200
    )  # vers le milieu du tapis (un objet ne sort pas du tapis)
    await onglet.mouse.move(boite["x"] + 6, boite["y"] + 6)
    await onglet.mouse.down()
    await onglet.mouse.move(boite["x"] + 6 + dx, boite["y"] + 46, steps=5)
    await onglet.mouse.up()
    await onglet.wait_for_timeout(80)
    bb2 = await onglet.locator(f'.pieceManipulable[data-id="{id_lu}"]').bounding_box()
    verifier(
        abs(bb2["x"] - boite["x"] - dx) < 3 and abs(bb2["y"] - boite["y"] - 40) < 3,
        f"maintenir sur un objet : il se déplace ({bb2['x'] - boite['x']:.0f}, {bb2['y'] - boite['y']:.0f})",
    )
    await onglet.click("#manipulationRemise")
    verifier(await onglet.evaluate("PbManip.etat.items.length") == 13, "« Remettre » : les objets de départ")
    await onglet.click('[data-aide="comprendre"]')
    await onglet.wait_for_timeout(80)
    verifier(
        await onglet.evaluate("PbManip.etat.items.length") == 13
        and await onglet.locator("#zoneDeManipulation .pieceManipulable").count() == 13,
        "une autre aide montrée : le tapis garde ses objets",
    )


async def controler_monnaie_du_probleme(onglet, script_rangs):
    """La monnaie : 10 pièces de 1 € donnent 1 billet de 10 €."""
    # monnaie : 10 pièces de 1 € → 1 billet de 10 € ; une grande quantité arrive déjà en barquettes
    await onglet.evaluate(
        "Probleme.fabriquer('prixReste', 12); Probleme.problemeCourant = {...Probleme.problemeCourant, schemas:[{k:'pt', tout:{valeur:12}, parties:[{valeur:3, barre:true}, {valeur:9, inconnue:true}]}]}; Probleme.aides = {manipuler:true}; Probleme.afficher()"
    )
    await onglet.wait_for_timeout(150)
    verifier(
        await onglet.locator("#zoneDeManipulation .problemePiece").count() == 12,
        "prix : 12 pièces de 1 € (le tout donné)",
    )
    await onglet.evaluate("PbManip.etat.items.slice(0, 10).forEach(i => PbManip.choisis.add(i.id))")
    await onglet.click("#manipulationPaquet")
    await onglet.wait_for_timeout(600)
    verifier(
        await onglet.locator("#zoneDeManipulation .pbBillet").count() == 1
        and await onglet.locator("#zoneDeManipulation .problemePiece").count() == 2,
        "10 pièces de 1 € : 1 billet de 10 €",
    )
    await onglet.evaluate(
        "Probleme.fabriquer('tout', 12); Probleme.problemeCourant = {...Probleme.problemeCourant, schemas:[{k:'pt', tout:{valeur:47, inconnue:true}, parties:[{valeur:35}, {valeur:12}]}]}; Probleme.aides = {manipuler:true}; Probleme.afficher()"
    )
    await onglet.wait_for_timeout(150)
    verifier(
        await onglet.evaluate(script_rangs) == "dddd" + "u" * 7,
        f"35 et 12 : 3 + 1 barquettes et 5 + 2 objets ({await onglet.evaluate(script_rangs)})",
    )
    await onglet.evaluate(
        "Probleme.problemeCourant = {...Probleme.problemeCourant, schemas:[]}; Probleme.aides = {}; Probleme.afficher()"
    )
    verifier(
        await onglet.evaluate("document.getElementById('boutonManipulationProbleme').disabled"),
        "sans schéma : « Manipuler » désactivé",
    )


async def problemes(onglet):
    """Scénario des problèmes illustrés : énoncé, schéma, barquettes de dix, manipulation, monnaie."""
    objets = await controler_enonce_et_illustrer(onglet)
    await controler_probleme_sans_schema(onglet, objets)
    script_rangs, boite_zone = await controler_barquettes_de_dix(onglet, objets)
    await controler_gestes_sur_le_tapis(onglet, script_rangs, boite_zone)
    await controler_monnaie_du_probleme(onglet, script_rangs)


async def main():
    """Lance le navigateur et joue la balance, le minuteur aux deux tailles d'écran, puis les problèmes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = []
        onglet = await page(navigateur, 1366, 768, errs)
        await balance(onglet)
        await minuteur(onglet, 1366, 768)
        await problemes(onglet)
        pg2 = await page(navigateur, 1920, 1080, errs)
        await minuteur(pg2, 1920, 1080)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
