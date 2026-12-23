"""Barre de menus du haut (11 novembre 2026, à la place des languettes « Accès rapides »), navigation de droite
repliable avec son épingle, dock des tableaux. Barre toujours visible : nom de l'écran à gauche, accès rapides en
icônes, date courte et heure à droite ; nombre de présents jamais écrit en dur ; pendant les Tableaux et les Rituels,
onglets dans la barre (noms courts) avec le menu « Séances », et ↶ ↷ corbeille, enregistrement au bout de la ligne
d'options du tableau ; la barre se resserre quand la place manque (.barreResserree, .barreTresResserree) ; plein écran de travail : l'heure seule.
Navigation : souris (survol, délai de 600 ms), clic, clavier (Échap, retour du focus), aria-expanded / aria-controls /
aria-pressed, boutons cachés hors du parcours (inert) ; rien qui déborde à 1366 × 768, icônes toutes connues.
Le tableau n'est pas redessiné quand la navigation s'ouvre par-dessus. Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def ouvrir_la_navigation(dossier, nom, hauteur, navigateur, largeur):
    """Ouvre Glacis à la taille donnée et vérifie la barre de menus."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs, avert = [], []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on(
        "console",
        lambda message: message.type == "warning" and "icône inconnue" in message.text and avert.append(message.text),
    )
    await page.goto(url(nom, dossier) + "?demo&t=2026-11-05T09:20")
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.wait_for_timeout(1200)
    if await page.locator("#btnStart").is_visible():
        await page.click("#btnStart")
        await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(700)  # édition remplaçant : la fenêtre d'accueil s'ouvre après le démarrage
    await page.evaluate(
        "document.querySelectorAll('.fondDeDialogue, .remplacantBulle').forEach(d => d.remove()); Panneaux.fermer('remp'); localStorage.removeItem('glacis-nav-epinglee'); afficherVue('journee'); document.activeElement?.blur()"
    )
    # un site enregistré, comme sur un vrai poste (aucun n'est plus ajouté d'office depuis le 18 novembre 2026) : sans lui,
    # l'édition remplaçant masque le bouton « Sites » de la barre
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.liens = [{nom:'Site de la classe', url:'https://exemple.invalid/', barre:true}]; Store.set('prefs', p); rendreLiensBarre(); })()"
    )
    await page.wait_for_timeout(400)
    evaluer = lambda script: page.evaluate(script)

    # ----- barre de menus : toujours visible, jamais hors du parcours ; plus de poignée ni de témoin
    resultat = await evaluer(
        """(() => { const t = document.querySelector('#top'), b = t.getBoundingClientRect(); return [AccesRapides.ouvert, !!t.inert, !!document.querySelector('#arPoignee'),
      getComputedStyle(t).visibility, Math.round(b.top), Math.round(b.left), Math.round(b.right) === innerWidth, b.height >= 30 && b.height <= 44, getComputedStyle(t).backgroundColor,
      getComputedStyle(document.querySelector('#entRp') || document.body).display === (document.querySelector('#entRp') ? 'none' : getComputedStyle(document.body).display)]; })()"""
    )
    assert resultat == [
        True,
        False,
        False,
        "visible",
        0,
        0,
        True,
        True,
        "rgba(0, 0, 0, 0)",
        True,
    ], f"{nom} {largeur} barre de menus (fine, transparente) : {resultat}"
    return contexte, page, avert, erreurs, evaluer, resultat


async def verifier_ecran_date_heure(nom, largeur, page, evaluer, resultat):
    """Vérifie le nom de l'écran à gauche, la date courte et l'heure à droite."""
    # à gauche le nom de l'écran ; à droite la date courte (la date entière dans l'infobulle) et l'heure, dans la barre
    resultat = await evaluer(
        """[bmEcran.textContent, getComputedStyle(barreTitre).display !== 'none', document.querySelector('#date').textContent, document.querySelector('#date').title.startsWith('Jeudi 5 novembre 2026'),
      horlogeBandeau.textContent, horlogeBandeau.parentElement.id, Math.round(innerWidth - horlogeBandeau.getBoundingClientRect().right) < 24, horlogeBandeau.getBoundingClientRect().left > document.querySelector('#date').getBoundingClientRect().right - 1]"""
    )
    assert resultat == [
        "Accueil",
        True,
        "Jeu.5 nov.",
        True,
        "9 h 20",
        "top",
        True,
        True,
    ], f"{nom} {largeur} nom de l'écran, date et heure : {resultat}"
    # les présents viennent de l'appel, jamais d'un nombre écrit en dur ; l'infobulle le dit en toutes lettres
    resultat = await evaluer(
        "[document.querySelector('#chipPresents b')?.textContent.trim(), String(inscritsAuj().length - absents().filter(x => inscritLe(x, texteDeLaDate(maintenant()))).length), document.querySelector('#chipPresents').title]"
    )
    assert resultat[0] is None or (
        resultat[0] == resultat[1] and resultat[1] in resultat[2] and "présent" in resultat[2]
    ), f"{nom} {largeur} présents : {resultat}"
    # chaque bouton visible tient dans la barre, assez grand pour être visé, sans chevauchement
    resultat = await evaluer(
        """(() => { const t = document.querySelector('#top').getBoundingClientRect(), z = [...document.querySelectorAll('#top > :is(#date, #horlogeBandeau, button:not(.hidden))')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
      return [z.length >= 4, z.every(x => x.left >= 0 && x.right <= innerWidth + 1 && x.top >= t.top - 1 && x.bottom <= t.bottom + 1), z.filter((x, i) => i < z.length - 2).every(x => x.height >= 26 && x.width >= 26),
        z.every((x, i) => !i || x.left >= z[i - 1].right - 1), barreGauche.scrollWidth <= barreGauche.clientWidth + 1]; })()"""
    )
    assert resultat == [True, True, True, True, True], f"{nom} {largeur} boutons de la barre : {resultat}"
    # cibles (audit d'ergonomie) : la barre reste fine, mais chaque accès rapide se vise sur 2.2rem de large (44 px en
    # 1080p) et répond du bord haut de l'écran jusqu'à 2.2rem ; les onglets et « Séances » répondent sur toute la hauteur de la barre
    resultat = await evaluer(
        """(() => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), L = 2.2 * rem, t = document.querySelector('#top').getBoundingClientRect();
      const vise = (x, y) => { const r = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(r.left + r.width / 2, y)); };
      const acces = [...document.querySelectorAll('#top > button:not(.hidden):not(#pastilleJour)')].filter(e => e.getClientRects().length);
      const gauche = [...document.querySelectorAll('#top .rangeeDeBarre .ongletSegmente, #top .seancesBarre :is(.boutonMenuDeBarre, #seancesSauver, #sauverLaPageDuTableau, .rouageDeVue)')].filter(e => e.getClientRects().length);
      return [acces.length >= 3, acces.filter(x => !(vise(x, 1) && vise(x, L - 2))).map(x => x.id), acces.filter(x => x.getBoundingClientRect().width + (x.id === 'chipRappel' ? .56 * rem : 0) < L - 1).map(x => x.id),
        gauche.filter(x => !(vise(x, 1) && vise(x, t.bottom - 2))).map(x => x.id || x.textContent.trim().slice(0, 12))]; })()"""
    )
    assert resultat == [True, [], [], []], f"{nom} {largeur} cibles de la barre (bord haut, 2.2rem) : {resultat}"
    # clavier : un bouton de la barre prend le focus ; un clic ouvre sa fenêtre (les documents)
    await evaluer("document.querySelector('#top #chipRappel').focus()")
    assert await evaluer("document.activeElement.id") == "chipRappel", f"{nom} {largeur} : focus dans la barre"
    await page.click("#chipDocs")
    await page.wait_for_timeout(400)
    assert await evaluer("!!document.querySelector('#panneau-documents')") is True, (
        f"{nom} {largeur} : le dossier de la barre ouvre les documents"
    )
    await evaluer("Panneaux.fermer('documents'); document.activeElement?.blur()")
    await page.wait_for_timeout(200)
    return resultat


async def verifier_onglets_des_tableaux(nom, largeur, page, evaluer, resultat):
    """Vérifie les onglets des tableaux dans la barre et le menu « Séances » à la suite."""
    # ----- Tableaux : les onglets dans la barre (noms courts, nom entier pour les lecteurs d'écran), le menu « Séances » à la suite ;
    #       ↶ ↷ corbeille et enregistrement sur le tableau, au bout de la ligne d'options ; la barre ne déborde pas
    await evaluer("afficherVue('tab'); Tableau.regler(x => x.type = 'blanc'); Tableau.rendre()")
    await page.wait_for_timeout(500)
    resultat = await evaluer(
        """(() => { const o = [...document.querySelectorAll('#top #barreGauche .rangeeDeBarre .ongletSegmente[data-onglet-tableau]')], d = document.querySelector('#vueDesTableaux > .barreDOptions #tableauPageDroite'), v = document.querySelector('#vueDesTableaux').getBoundingClientRect(), dr = d?.getBoundingClientRect();
      return [o.map(b => b.textContent.trim()).slice(0, 2), o[1]?.getAttribute('aria-label'), o.filter(b => b.classList.contains('on')).map(b => b.dataset.ongletTableau), getComputedStyle(barreTitre).display,
        !!document.querySelector('#top .rangeeDeBarre #tableauPageMenu'), !document.querySelector('#vueDesTableaux .rangeeDeBarre'),
        d ? [...d.querySelectorAll('button')].map(b => b.id) : null, !!dr && v.right - dr.right < 60 && dr.top - v.top < 60, barreGauche.scrollWidth <= barreGauche.clientWidth + 1,
        [...document.querySelectorAll('#top .rangeeDeBarre #tbPgBarre > *')].map(e => e.id), [...document.querySelectorAll('#top #tableauPageActions > button')].map(e => e.id)]; })()"""
    )
    assert resultat[:6] == [
        ["Blanc", "Lignages"],
        "Tableau avec lignages",
        ["blanc"],
        "none",
        True,
        True,
    ], f"{nom} {largeur} onglets des tableaux dans la barre : {resultat}"
    assert resultat[6] == ["tbAnnuler", "tbRetablir", "tbVider"] and resultat[7] and resultat[8], (
        f"{nom} {largeur} seuls ↶ ↷ et la corbeille en haut à droite du tableau : {resultat}"
    )
    assert resultat[9][:2] == ["tableauPageMenu", "tableauPageActions"] and resultat[10] == [
        "sauverLaPageDuTableau",
        "imprimerLeTableau",
        "boutonChoixDesTableaux",
        "boutonAideDuTableau",
    ], f"{nom} {largeur} enregistrement, impression, écrou et « ? » à côté de « Séances », dans la barre : {resultat}"
    await page.click('#top .ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(400)
    assert await evaluer(
        "[Tableau.prefs().type, document.querySelector('#top .ongletSegmente.on')?.dataset.ongletTableau, !!document.querySelector('#vueDesTableaux #tbAnnuler')]"
    ) == ["maths", "maths", True], f"{nom} {largeur} : un onglet de la barre change de tableau"
    # Rituels : mêmes onglets dans la barre, avec « Séances », l'enregistrement et le choix des rituels
    await evaluer("afficherVue('rit')")
    await page.wait_for_timeout(500)
    resultat = await evaluer(
        """[document.querySelectorAll('#top .rangeeDeBarre .ongletSegmente[data-onglet-rituel]').length >= 3, !!document.querySelector('#top .rangeeDeBarre #boutonMenuSeances'), !!document.querySelector('#top .rangeeDeBarre #seancesSauver'),
      !!document.querySelector('#top .rangeeDeBarre #engrenageRituels'), !document.querySelector('#top [data-onglet-tableau]'), barreGauche.scrollWidth <= barreGauche.clientWidth + 1]"""
    )
    assert resultat == [
        True,
        True,
        True,
        True,
        True,
        True,
    ], f"{nom} {largeur} onglets des rituels dans la barre : {resultat}"
    return resultat


async def verifier_place_qui_manque(nom, largeur, page, evaluer, resultat):
    """Vérifie la barre quand la place manque : seul l'onglet affiché garde son nom."""
    # la place manque (beaucoup d'onglets, longue activité en cours… ici, une partie gauche rétrécie) : seul l'onglet affiché garde son nom,
    # rien ne déborde ; la place revient : les noms aussi
    await evaluer("barreGauche.style.maxWidth = '22rem'; AccesRapides.ajuster()")
    await page.wait_for_timeout(200)
    resultat = await evaluer(
        """(() => { const t = document.querySelector('#top'), o = [...t.querySelectorAll('.rangeeDeBarre .ongletSegmente')], vu = b => [...b.querySelectorAll('span')].some(x => x.getClientRects().length);
      return [t.classList.contains('barreResserree') && t.classList.contains('barreTresResserree'), o.filter(vu).length, vu(t.querySelector('.ongletSegmente.on')), o.every(b => b.title || b.getAttribute('aria-label')), document.documentElement.scrollWidth <= innerWidth]; })()"""
    )
    assert resultat == [True, 1, True, True, True], f"{nom} {largeur} barre resserrée : {resultat}"
    await evaluer("barreGauche.style.maxWidth = ''; AccesRapides.ajuster()")
    await page.wait_for_timeout(200)
    assert await evaluer("document.querySelector('#top').classList.contains('barreTresResserree')") is False, (
        f"{nom} {largeur} : la barre reprend ses noms"
    )
    # retour à l'Accueil : le nom de l'écran revient, les onglets s'en vont
    await evaluer("afficherVue('journee')")
    await page.wait_for_timeout(400)
    assert await evaluer(
        "[bmEcran.textContent, !!document.querySelector('#top .rangeeDeBarre'), getComputedStyle(barreTitre).display !== 'none']"
    ) == ["Accueil", False, True], f"{nom} {largeur} : retour à l'Accueil"
    # plein écran de travail : la barre disparaît, il ne reste que l'heure
    resultat = await evaluer(
        """(() => { document.body.classList.add('focus'); const c = horlogeBandeau.getBoundingClientRect(), d = document.querySelector('#date').getClientRects().length;
      document.body.classList.remove('focus'); return [c.width > 0 && Math.round(c.top) === 0, d]; })()"""
    )
    assert resultat == [True, 0], f"{nom} {largeur} plein écran de travail : {resultat}"

    # ----- navigation : un dock de verre, visible sur la Journée ; l'écran affiché a sa plaque claire et son point ; chaque tuile a son nom
    #       (infobulle du dock, lecteurs d'écran) ; le dock tient dans l'écran, centré en hauteur
    resultat = await evaluer(
        """[document.body.classList.contains('navRepliee'), document.querySelector('#side').inert,
      getComputedStyle(document.querySelector('.boutonLateral[data-act=journee]')).backgroundColor, getComputedStyle(navLang).display,
      getComputedStyle(document.querySelector('.boutonLateral[data-act=journee]'), '::after').content, [...document.querySelectorAll('#side .boutonLateral')].every(b => b.dataset.nom && b.getAttribute('aria-label') === b.dataset.nom),
      document.querySelector('.boutonLateral[data-act=journee]').dataset.nom, (() => { const s = document.querySelector('#side').getBoundingClientRect(); return s.top > 30 && s.bottom < innerHeight && s.right <= innerWidth && s.width < innerWidth * .06 && Math.abs((s.top + s.bottom) / 2 - (innerHeight + 30) / 2) < 40; })()]"""
    )
    assert resultat == [
        False,
        False,
        "color(srgb 1 1 1 / 0.72)",
        "none",
        '""',
        True,
        "Accueil",
        True,
    ], f"{nom} {largeur} dock de navigation sur la Journée : {resultat}"
    # une fenêtre ouverte (Élèves) : le point seul, pas la plaque claire
    await evaluer("document.querySelector('.boutonLateral[data-act=eleves]')?.click()")
    await page.wait_for_timeout(400)
    resultat = await evaluer(
        """(() => { const e = document.querySelector('.boutonLateral[data-act=eleves]'); return !e || !e.classList.contains('on') ? 'absent' :
      [getComputedStyle(e).backgroundColor, getComputedStyle(e, '::after').content]; })()"""
    )
    assert resultat == "absent" or (resultat[0] == "rgba(0, 0, 0, 0)" and resultat[1] == '""'), (
        f"{nom} {largeur} repère de fenêtre : {resultat}"
    )
    await evaluer("Panneaux.fermer('eleves')")
    return resultat


async def verifier_navigation_repliee(nom, hauteur, largeur, page, evaluer, resultat):
    """Vérifie la navigation repliée pendant les tableaux, avec sa languette."""
    # ----- pendant les tableaux : repliée, languette au bord droit, le tableau prend la place
    await evaluer("afficherVue('tab'); Tableau.regler(x => x.type = 'blanc'); Tableau.rendre()")
    await page.wait_for_timeout(500)
    resultat = await evaluer(
        """[document.body.classList.contains('navRepliee'), document.querySelector('#side').inert, navLang.getAttribute('aria-expanded'), navLang.getAttribute('aria-controls'),
      Math.round(innerWidth - navLang.getBoundingClientRect().right), document.querySelector('#vueDesTableaux').getBoundingClientRect().right > innerWidth - 40]"""
    )
    assert resultat == [True, True, "false", "side", 0, True], f"{nom} {largeur} repliée : {resultat}"
    await evaluer("window._rendus = 0; Crochets.sur('tableau:rendu', () => window._rendus++)")
    box = await page.locator("#navLang").bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=3)
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        "[Navigation.ouverte, document.querySelector('#side').inert, navLang.getAttribute('aria-expanded'), window._rendus]"
    )
    assert resultat == [True, False, "true", 0], f"{nom} {largeur} survol de la languette : {resultat}"
    # pas d'ouverture au survol pendant un tracé (bouton enfoncé)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    resultat = await evaluer("[Navigation.ouverte, document.activeElement.id]")
    assert resultat == [False, "navLang"], f"{nom} {largeur} : Échap ferme la navigation {resultat}"
    await page.mouse.move(largeur / 2, hauteur / 2)
    await page.mouse.down()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=4)
    await page.wait_for_timeout(300)
    assert await evaluer("Navigation.ouverte") is False, f"{nom} {largeur} : ouverte pendant un tracé"
    await page.mouse.up()
    await page.mouse.move(largeur / 2, hauteur / 2)
    await page.wait_for_timeout(700)
    # un choix dans la navigation ouverte : elle se range, le nouvel écran s'affiche
    await evaluer("Navigation.ouvrir()")
    await page.wait_for_timeout(200)
    await page.click(".boutonLateral[data-act=rituels]")
    await page.wait_for_timeout(600)
    resultat = await evaluer("[vue, Navigation.ouverte, document.body.classList.contains('navRepliee')]")
    assert resultat == ["rit", False, True], f"{nom} {largeur} choix dans la navigation : {resultat}"
    return resultat


async def verifier_epingle(nom, largeur, page, evaluer, resultat):
    """Vérifie l'épingle : garder la navigation partout."""
    # ----- l'épingle : garder la navigation partout (préférence de ce poste) ; aria-pressed
    await evaluer("Navigation.ouvrir()")
    await page.wait_for_timeout(150)
    await page.click("#navEpingle")
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        """[Navigation.epinglee() ? '1' : '0', navEpingle.getAttribute('aria-pressed'), document.body.classList.contains('navRepliee'),
      document.querySelector('#side').inert, Store.get('prefs').navEpinglee === undefined]"""
    )
    assert resultat == ["1", "true", False, False, True], f"{nom} {largeur} épingle : {resultat}"
    await evaluer("afficherVue('tab'); Tableau.rendre()")
    await page.wait_for_timeout(300)
    assert await evaluer("document.body.classList.contains('navRepliee')") is False, (
        f"{nom} {largeur} : épinglée sur les tableaux"
    )
    await evaluer("navEpingle.click()")
    await page.wait_for_timeout(300)
    assert await evaluer(
        "[document.body.classList.contains('navRepliee'), navEpingle.getAttribute('aria-pressed')]"
    ) == [
        True,
        "false",
    ]

    # ----- dock : languette du bas, outils mats sans grossissement, aria-pressed suivi
    await evaluer("document.querySelector('#languetteDuDock').click()")
    await page.wait_for_timeout(400)
    resultat = await evaluer(
        """(() => { const d = document.querySelector('#dockDesOutils.dockDesTableaux'), i = [...d.querySelectorAll('.dockOutil')];
      return [d.classList.contains('ouvert'), i.length >= 3, i.every(x => x.hasAttribute('aria-pressed')), i.every(x => getComputedStyle(x.querySelector('.dessinOutil')).boxShadow === 'none'),
        getComputedStyle(i[0]).scale]; })()"""
    )
    assert resultat[:4] == [True, True, True, True] and resultat[4] in (
        "none",
        "1",
    ), f"{nom} {largeur} dock : {resultat}"
    await page.hover("#dockDesOutils .dockOutil", force=True)
    await page.wait_for_timeout(250)
    assert await evaluer("getComputedStyle(document.querySelector('#dockDesOutils .dockOutil')).scale") in (
        "none",
        "1",
    ), f"{nom} {largeur} : grossissement au survol"
    return resultat


async def verifier_reglages_en_rubriques(nom, largeur, page, evaluer, resultat):
    """Vérifie les Réglages en rubriques : sommaire, une rubrique à la fois, flèches au clavier."""
    # ----- Réglages en rubriques (sommaire à gauche, une rubrique à la fois, ↑ ↓ au clavier) ; épingle du dock seule
    if nom == "Glacis.html":
        await evaluer("Panneaux.fermer('outils'); afficherVue('journee'); ouvrirReglages()")
        await page.wait_for_timeout(600)
        resultat = await evaluer(
            """(() => { const b = document.querySelector('#panneau-reglages'), v = [...b.querySelectorAll('.reglagesCorps > section:not([hidden]) h3')].map(h => h.textContent);
          return [b.querySelectorAll('.reglagesNavigation [role=tab]').length, b.querySelector('.reglagesRubrique.on')?.dataset.rub, v, b.querySelectorAll('.reglagesCorps > section[hidden]').length > 10]; })()"""
        )
        assert (
            resultat[0] >= 8 and resultat[1] == "apparence" and resultat[2] == ["Thème", "Affichage"] and resultat[3]
        ), f"{nom} {largeur} Réglages : {resultat}"
        await page.click("#reglagesRubrique-classe")
        await page.wait_for_timeout(150)
        resultat = await evaluer(
            "[...document.querySelectorAll('#panneau-reglages .reglagesCorps > section:not([hidden]) h3')].map(h => h.textContent)"
        )
        assert resultat[0] == "Configuration de la classe" and "Élèves de la classe" in resultat, (
            f"{nom} {largeur} rubrique La classe : {resultat}"
        )
        await page.keyboard.press("ArrowDown")
        await page.wait_for_timeout(150)
        resultat = await evaluer(
            "[document.activeElement.id, document.querySelector('#reglagesRubrique-dossier').getAttribute('aria-selected'), [...document.querySelectorAll('#panneau-reglages .reglagesCorps > section:not([hidden]) h3')].map(h => h.textContent)]"
        )
        assert resultat[0] == "reglagesRubrique-dossier" and resultat[1] == "true" and "Ce poste" in resultat[2], (
            f"{nom} {largeur} clavier : {resultat}"
        )
        await evaluer("Panneaux.fermer('reglages')")
        await page.wait_for_timeout(300)
        await evaluer("ouvrirReglages()")
        await page.wait_for_timeout(500)
        assert (
            await evaluer("document.querySelector('#panneau-reglages .reglagesRubrique.on')?.dataset.rub") == "dossier"
        ), f"{nom} {largeur} : rubrique gardée"
        await evaluer("RubriquesReglages.montrer(null, 'apparence'); Panneaux.fermer('reglages')")
        # projection contrastée + mode léger : fenêtres opaques
        await evaluer(
            "const p = Store.get('prefs'); p.projectionContrastee = true; Store.set('prefs', p); appliquerTheme(); ModeLeger.regler(true); Outils.ouvrir()"
        )
        await page.wait_for_timeout(400)
        resultat = await evaluer("getComputedStyle(document.querySelector('#panneau-outils')).backgroundColor")
        assert not resultat.startswith("rgba") or resultat.endswith(", 1)"), (
            f"{nom} {largeur} fenêtre transparente en mode léger : {resultat}"
        )
        await evaluer(
            "const p = Store.get('prefs'); p.projectionContrastee = false; Store.set('prefs', p); appliquerTheme(); ModeLeger.regler(false); Panneaux.fermer('outils')"
        )
    resultat = await evaluer(
        "afficherVue('tab'), document.querySelector('#tableauEpingle') && [document.querySelector('#tableauEpingle').textContent.trim(), document.querySelector('#tableauEpingle').getAttribute('aria-label')]"
    )
    assert resultat is None or (resultat[0] == "" and resultat[1]), f"{nom} {largeur} épingle du dock : {resultat}"


async def verifier_aucun_debordement(nom, hauteur, largeur, contexte, avert, erreurs, evaluer):
    """Vérifie que rien ne déborde et qu'aucune icône n'est inconnue."""
    # ----- rien ne déborde, aucune icône inconnue
    assert await evaluer("document.documentElement.scrollWidth <= innerWidth") is True, (
        f"{nom} {largeur} : débordement horizontal"
    )
    assert not avert, avert
    assert not erreurs, erreurs
    print(f"{nom} {largeur}×{hauteur} : barre de menus, navigation, épingle et dock vérifiés", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier, largeur, hauteur):
    """Vérifie la barre de navigation à une taille d'écran donnée : écran, date, heure, onglets, repli, épingle, Réglages."""
    contexte, page, avert, erreurs, evaluer, resultat = await ouvrir_la_navigation(
        dossier, nom, hauteur, navigateur, largeur
    )
    resultat = await verifier_ecran_date_heure(nom, largeur, page, evaluer, resultat)

    resultat = await verifier_onglets_des_tableaux(nom, largeur, page, evaluer, resultat)
    resultat = await verifier_place_qui_manque(nom, largeur, page, evaluer, resultat)

    resultat = await verifier_navigation_repliee(nom, hauteur, largeur, page, evaluer, resultat)

    resultat = await verifier_epingle(nom, largeur, page, evaluer, resultat)

    await verifier_reglages_en_rubriques(nom, largeur, page, evaluer, resultat)

    await verifier_aucun_debordement(nom, hauteur, largeur, contexte, avert, erreurs, evaluer)


async def main():
    """Joue le scénario de la navigation aux deux tailles d'écran, puis dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            for largeur, hauteur in ((1920, 1080), (1366, 768)):
                await asyncio.wait_for(verifier(navigateur, "Glacis.html", "", largeur, hauteur), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
