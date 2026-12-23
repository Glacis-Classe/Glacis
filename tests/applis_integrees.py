"""Applis intégrées à Glacis (20 novembre 2026 : le Store disparaît) : dans le navigateur sans dossier, Explorer › Applis
montre Échecs, La dizaine cachée, le Labo des signes et Les sons ; canevas commun (barre de l'appli, modes, réglages, aide, menu de l'appli) ; Échecs s'ouvre depuis la page (cadre isolé) avec le pont (fichiers de texte gardés dans le navigateur, relus
après rechargement) ; l'appli reste vivante quand on va aux Tableaux et revient ; « Quitter » la ferme ; « Choisir » dans
Explorer masque puis remontre une appli et un outil (aussi par le clic droit) ; boîte à outils en tiroir (poignée « Outils » : clic, tirer, repousser, toucher ailleurs) : bouton de la barre de
menus, touche O, « garder ouverte » ; « Nouvel outil » dans Explorer ; application Windows simulée : l'appli intégrée est
déposée dans « Applis/echecs » (remplacée quand sa version change, « donnees » jamais touché), deux applis ouvertes à la fois.
"""

import asyncio
import hashlib
import json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, RACINE
from applis import FAUX_TAURI, demarrer, fichiers, noms


async def cadre(page, titre):
    """Trouve la page de l'appli (cadre isolé) dont le titre est donné ; rend None s'il n'y en a pas."""
    for sous_cadre in page.frames:
        if sous_cadre != page.main_frame and await sous_cadre.title() == titre:
            return sous_cadre
    return None


async def explorer_applis_integrees(page):
    """Explorer sans dossier : les applis intégrées sont proposées avec leur icône."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    evaluer = page.evaluate
    verifier(await evaluer("typeof StoreApplis") == "undefined", "le Store n'existe plus")
    await page.click('#side [data-act="applis"]')
    await page.wait_for_timeout(700)
    await page.click('#appliOnglets [data-onglet-applis="applis"]')
    await page.wait_for_timeout(500)
    verifier(
        await noms(page) == ["Échecs", "La dizaine cachée", "Labo des signes", "Les sons"],
        f"Explorer › Applis, sans dossier : {await noms(page)}",
    )
    verifier(
        await evaluer("!!document.querySelector('#explorerContenu .appliTuile .explorerImage img')"),
        "l'icône de l'appli intégrée",
    )
    await page.click(
        "#explorerContenu .explorerGrille .appliTuile"
    )  # le premier de la grille : Échecs (les Essentiels sont au-dessus)
    await page.wait_for_timeout(2200)
    resultat = await evaluer(
        "[vue, Applis.scenes.length, document.querySelector('#bmEcran').textContent, document.querySelector('#appliCadre iframe').getAttribute('sandbox').includes('allow-same-origin')]"
    )
    verifier(
        resultat == ["appli", 1, "Échecs", False],
        f"Échecs ouverte dans son cadre isolé, son nom dans la barre de menus : {resultat}",
    )
    # permissions du cadre (audit du 3 décembre 2026, constat C3) : ni micro, ni caméra, ni lecture du presse-papiers
    permissions = await evaluer("document.querySelector('#appliCadre iframe').getAttribute('allow')")
    verifier(
        permissions == "fullscreen; autoplay; clipboard-write; screen-wake-lock",
        f"Échecs ne demande rien de plus : son cadre n'a que les permissions de base ({permissions})",
    )
    return evaluer


async def controler_barre_de_l_appli(page, evaluer):
    """Échecs ouverte dans son cadre isolé : la barre de menus devient la barre de l'appli (nom, modes, réglages, croix rouge)."""
    # canevas commun des applis (20 novembre 2026, piste A) : la barre de menus est la barre de l'appli (icône et nom avec son
    # menu, modes en onglets déclarés par l'appli, réglages, bord à bord, croix rouge) ; l'appli n'a plus d'en-tête à elle
    resultat = await evaluer(
        """[getComputedStyle(document.querySelector('#appliBar')).display, document.querySelector('#appliBarreMenuAppli')?.textContent.trim(),
      [...document.querySelectorAll('#top .appliBarreRang .ongletSegmente')].map(b => b.textContent.trim()), document.querySelector('#top .appliBarreRang .ongletSegmente.on')?.dataset.mode,
      ['appliBarreReglages', 'appliBarreBordABord', 'appliBarreQuitter'].every(i => document.querySelector('#top .appliBarreRang #' + i)), !!document.querySelector('#appliBarreAide'), !document.querySelector('#apbApplis, #apbRel'),
      getComputedStyle(document.querySelector('#appliBarreQuitter')).backgroundColor, document.querySelector('#vueApplis iframe').getBoundingClientRect().top - document.querySelector('#vueApplis').getBoundingClientRect().top]"""
    )
    verifier(
        resultat[:8] == ["none", "Échecs", ["Jouer", "Composer"], "jouer", True, True, True, "rgb(236, 106, 92)"]
        and resultat[8] < 2,
        f"barre de l'appli : nom, modes Jouer et Composer, règles, bord à bord, croix rouge ; plus d'Explorer ni de Recharger dans la barre : {resultat}",
    )
    cadre_appli = None
    for x in page.frames:
        if x != page.main_frame:
            cadre_appli = x
    verifier(
        cadre_appli is not None
        and await cadre_appli.evaluate("!!document.querySelector('body') && typeof MaClasse === 'object'"),
        "la page de l'appli est chargée, le pont glissé dedans",
    )
    resultat = await cadre_appli.evaluate(
        """(async () => { const o = {pret:await MaClasse.pret, appli:MaClasse.appli?.id};
      o.ecrit = await MaClasse.ecrireJSON('essai/note.json', {a:1}); o.lu = await MaClasse.lireJSON('essai/note.json'); o.liste = await MaClasse.lister('essai');
      o.absent = await MaClasse.lire('rien.json'); try { await MaClasse.ecrire('../x.txt', 'x'); o.sortie = 'accepté'; } catch (e) { o.sortie = 'refusé'; }
      o.supp = await MaClasse.supprimer('essai/note.json'); o.apres = await MaClasse.lire('essai/note.json'); await MaClasse.ecrireJSON('garde.json', {v:7}); return o; })()"""
    )
    verifier(
        resultat
        == {
            "pret": True,
            "appli": "echecs",
            "ecrit": True,
            "lu": {"a": 1},
            "liste": [{"nom": "note.json", "dossier": False}],
            "absent": None,
            "sortie": "refusé",
            "supp": True,
            "apres": None,
        },
        f"pont sans dossier : écrire, lire, lister, supprimer dans le navigateur : {resultat}",
    )
    verifier(
        await evaluer("localStorage.getItem('glacis-appli:echecs:garde.json')") is not None,
        "le fichier est gardé dans le navigateur (glacis-appli:echecs:…)",
    )
    resultat = await cadre_appli.evaluate(
        "[getComputedStyle(document.querySelector('.canevasEntete')).display, document.documentElement.classList.contains('canevas-dans-glacis'), !!document.querySelector('.canevasLigneOptions #choixSituation')]"
    )
    verifier(
        resultat == ["none", True, True],
        f"dans Glacis, l'appli n'a pas d'en-tête à elle ; sa ligne d'options est en haut de sa page : {resultat}",
    )
    await page.click('#top .appliBarreRang .ongletSegmente[data-mode="placer"]')
    await page.wait_for_timeout(500)
    verifier(
        await cadre_appli.evaluate("Echecs.prefs().mode") == "placer"
        and await evaluer("document.querySelector('#top .ongletSegmente.on').dataset.mode") == "placer",
        "l'onglet « Composer » de la barre change le mode de l'appli",
    )
    return cadre_appli


async def controler_pont_et_modes(page, evaluer, cadre_appli):
    """Le pont de l'appli (fichiers gardés dans le navigateur), le changement de mode et les règles du jeu."""
    await cadre_appli.evaluate("Echecs.choisirMode('jouer')")
    await page.wait_for_timeout(500)
    verifier(
        await evaluer("document.querySelector('#top .ongletSegmente.on').dataset.mode") == "jouer",
        "l'appli revient à « Jouer » d'elle-même : l'onglet de la barre suit",
    )
    await page.click("#appliBarreReglages")
    await page.wait_for_timeout(500)
    verifier(
        await cadre_appli.evaluate(
            "!!document.querySelector('dialog[open]') && document.querySelector('dialog[open] h3').textContent"
        )
        == "Règles du jeu",
        "l'écrou de la barre ouvre les règles du jeu dans l'appli",
    )
    await cadre_appli.evaluate("document.querySelector('dialog[open] [data-annuler]').click()")
    await page.wait_for_timeout(300)
    await page.click("#appliBarreMenuAppli")
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        "[...document.querySelectorAll('.appliMenu button')].map(b => b.textContent.trim()).concat(document.querySelector('.appliMenu .appliMenuPropos')?.textContent.trim())"
    )
    verifier(
        resultat[:4] == ["Règles du jeu…", "Aide", "Recharger l'appli", "Quitter Échecs"]
        and "Conçu par Franck VARAULT" in resultat[4]
        and "version 1.3.4" in resultat[4],
        f"menu de l'appli : à propos et crédit, règles, aide, recharger, quitter : {resultat}",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(await evaluer("!document.querySelector('.appliMenu')"), "Échap ferme le menu de l'appli")


async def controler_labo_des_signes(page, evaluer):
    """Le Labo des signes ouvert en même temps : ses activités, ses réglages, son aide, et le menu qui passe d'une appli à l'autre."""
    # le Labo des signes, ouvert en même temps : ses trois activités, ses réglages et son aide ; le menu passe d'une appli à l'autre
    await evaluer("Applis.lireApplis().then(l => Applis.lancer(l.find(a => a.id === 'labo-signes'))), 0")
    await page.wait_for_timeout(2400)
    lab = [x for x in page.frames if x != page.main_frame][-1]
    resultat = await evaluer(
        "[document.querySelector('#appliBarreMenuAppli').textContent.trim(), [...document.querySelectorAll('#top .appliBarreRang .ongletSegmente')].map(b => b.textContent.trim()), !!document.querySelector('#appliBarreReglages'), !!document.querySelector('#appliBarreAide')]"
    )
    verifier(
        resultat == ["Labo des signes", ["Prédis", "Signe mystère", "La balance"], True, True],
        f"Labo des signes : nom, trois activités, réglages et aide dans la barre : {resultat}",
    )
    await page.click('#top .appliBarreRang .ongletSegmente[data-mode="balance"]')
    await page.wait_for_timeout(700)
    verifier(
        await lab.evaluate("[window.__signes.act, !!document.querySelector('#zoneScene .balanceDecor')]")
        == ["balance", True],
        "l'onglet « La balance » montre la balance",
    )
    await page.click("#appliBarreReglages")
    await page.wait_for_timeout(500)
    verifier(
        await lab.evaluate("!!document.querySelector('.canevasPanneau #selecteurNiveau')"),
        "l'écrou ouvre le panneau des réglages du Labo",
    )
    await page.click("#appliBarreAide")
    await page.wait_for_timeout(300)
    await page.click("#appliBarreAide")
    await page.wait_for_timeout(500)
    verifier(
        await lab.evaluate("document.querySelector('.canevasPanneau')?.textContent.includes('Signe mystère')"),
        "« ? » ouvre l'aide du Labo",
    )
    verifier(
        await lab.evaluate("!document.documentElement.outerHTML.includes('speechSynthesis')"),
        "aucune voix de synthèse",
    )
    await page.screenshot(path="applis-canevas-labo.png")
    await page.click("#appliBarreMenuAppli")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer(
            "[...document.querySelectorAll('.appliMenu [data-action-du-menu=\"ap\"]')].map(b => b.textContent.trim())"
        )
        == ["Échecs", "Labo des signes"],
        "menu de l'appli : les deux applis ouvertes",
    )
    await page.click('.appliMenu [data-appli-ouverte="echecs"]')
    await page.wait_for_timeout(600)


async def controler_appli_qui_reste_vivante(page, evaluer, cadre_appli):
    """L'appli reste vivante quand on va aux Tableaux et qu'on revient par la tuile du dock ; « Quitter » la ferme."""
    verifier(
        await evaluer(
            "[Applis.scene.appli.id, [...document.querySelectorAll('#top .appliBarreRang .ongletSegmente')].map(b => b.textContent.trim())]"
        )
        == ["echecs", ["Jouer", "Composer"]],
        "retour à Échecs par le menu : ses modes reviennent dans la barre",
    )
    await evaluer("Applis.quitterScene(false, 'labo-signes'), 0")
    await page.wait_for_timeout(400)
    # l'appli reste vivante : Tableaux, puis retour par sa tuile du dock
    await cadre_appli.evaluate("window.__vivante = 42")
    await evaluer("afficherVue('tab')")
    await page.wait_for_timeout(500)
    resultat = await evaluer(
        "[vue, Applis.scenes.length, [...document.querySelectorAll('#zoneDesLanceursLateraux .boutonLateral')].map(b => b.dataset.act)[0], document.querySelector('#zoneDesLanceursLateraux .boutonLateral').classList.contains('navVivante')]"
    )
    verifier(
        resultat == ["tab", 1, "appli:echecs", True], f"aux Tableaux, l'appli garde sa tuile sous Explorer : {resultat}"
    )
    await evaluer("document.querySelector('#zoneDesLanceursLateraux [data-act=\"appli:echecs\"]').click()")
    await page.wait_for_timeout(700)
    verifier(
        await evaluer("vue") == "appli" and await cadre_appli.evaluate("window.__vivante") == 42,
        "retour à l'appli : rien n'est perdu (même page, pas rechargée)",
    )
    await page.click("#appliBarreQuitter")
    await page.wait_for_timeout(600)
    resultat = await evaluer(
        "[vue, Applis.scenes.length, document.querySelectorAll('#appliCadre iframe').length, document.querySelectorAll('#zoneDesLanceursLateraux [data-act^=\"appli:\"]').length]"
    )
    verifier(resultat == ["journee", 0, 0, 0], f"« Quitter » ferme l'appli, qui quitte le dock : {resultat}")
    # rechargement : ce que l'appli a écrit est relu
    await page.reload()
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await evaluer("Applis.lireApplis().then(l => Applis.lancer(l[0])), 0")
    await page.wait_for_timeout(1800)
    cadre_appli = [x for x in page.frames if x != page.main_frame][-1]
    verifier(
        await cadre_appli.evaluate("MaClasse.pret.then(() => MaClasse.lireJSON('garde.json'))") == {"v": 7},
        "après rechargement, l'appli relit son fichier",
    )
    await evaluer("Applis.quitterScene(false), 0")


async def controler_choisir_dans_explorer(page, evaluer):
    """« Choisir » dans Explorer : cocher et décocher des outils, « Nouvel outil »."""
    # ---------- « Choisir » dans Explorer ----------
    await evaluer("Applis.ouvrir(), 0")
    await page.wait_for_timeout(700)
    await page.click('#appliOnglets [data-onglet-applis="outils"]')
    await page.wait_for_timeout(400)
    nombre_outils = len(await noms(page))
    verifier("Nouvel outil" in await noms(page), "« Nouvel outil » dans l'onglet Outils d'Explorer")
    await page.click("#explorerContenu [data-choix]")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer(
            "[!!document.querySelector('.explorerGrille.choix'), document.querySelectorAll('.explorerGrille .appliMarquePageCoche').length]"
        )
        == [True, nombre_outils - 1],
        "« Choisir » : une pastille par outil",
    )
    await page.locator('#explorerContenu .appliTuile:has(.explorerNom:text-is("Chronomètre"))').click()
    await page.wait_for_timeout(300)
    verifier(
        await evaluer("Store.get('prefs').outilsMasques") == ["chrono"]
        and await evaluer("!!document.querySelector('.appliTuile.apMasque')"),
        "un clic décoche le Chronomètre (il pâlit, la liste reste ouverte)",
    )
    await page.click("#explorerContenu [data-choix]")
    await page.wait_for_timeout(300)
    resultat = await noms(page)
    verifier(
        "Chronomètre" not in resultat and len(resultat) == nombre_outils - 1,
        f"« Terminé » : le Chronomètre est masqué : {len(resultat)} sur {nombre_outils}",
    )
    verifier(
        await evaluer("document.querySelector('.explorerChoix .small')?.textContent") == "1 masqué",
        "le nombre d'outils masqués est rappelé",
    )
    await page.locator('#explorerContenu .appliTuile:has(.explorerNom:text-is("Horloge"))').click(button="right")
    await page.wait_for_timeout(200)
    verifier(
        await evaluer("[...document.querySelectorAll('.navMenu button')].map(b => b.textContent.trim())")
        == ["Garder dans le dock", "Ajouter aux marque-pages", "Masquer dans Explorer"],
        "clic droit : garder, marque-page, masquer",
    )
    await page.click('.navMenu [data-action-du-menu="masquer"]')
    await page.wait_for_timeout(300)
    verifier(
        sorted(await evaluer("Store.get('prefs').outilsMasques")) == ["chrono", "horloge"]
        and "Horloge" not in await noms(page),
        "« Masquer dans Explorer » masque l'Horloge",
    )
    await page.click("#explorerContenu [data-choix]")
    await page.wait_for_timeout(300)
    return nombre_outils


async def controler_outils_recoches(page, evaluer, nombre_outils):
    """Les outils recochés reviennent dans Explorer."""
    for n in ["Chronomètre", "Horloge"]:
        await page.locator(f'#explorerContenu .appliTuile:has(.explorerNom:text-is("{n}"))').click()
        await page.wait_for_timeout(200)
    await page.click("#explorerContenu [data-choix]")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer("Store.get('prefs').outilsMasques") == [] and len(await noms(page)) == nombre_outils,
        "recochés : les deux outils reviennent",
    )
    await page.click('#appliOnglets [data-onglet-applis="applis"]')
    await page.wait_for_timeout(400)
    await page.click("#explorerContenu [data-choix]")
    await page.wait_for_timeout(300)
    await page.click("#explorerContenu .appliTuile")
    await page.wait_for_timeout(300)
    await page.click("#explorerContenu [data-choix]")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer("Store.get('prefs').applis.masquees") == ["echecs"]
        and await noms(page) == ["La dizaine cachée", "Labo des signes", "Les sons"],
        "une appli se masque de la même façon",
    )
    verifier(
        "Choisir" in await evaluer("document.querySelector('#explorerContenu [data-choix]').textContent"),
        "« Choisir » reste proposé quand tout est masqué",
    )
    await evaluer("Applis.masquer('a:echecs', false); Applis.fermer(), 0")
    await page.wait_for_timeout(400)


async def controler_poignee_des_outils(page, evaluer):
    """La poignée « Outils » de la boîte à outils, visible depuis l'onglet Tableaux."""
    # ---------- boîte à outils ----------
    resultat = await evaluer(
        "(() => { const b = document.querySelector('#boiteOutilsPoignee').getBoundingClientRect(), a = document.querySelector('#assistantPoignee').getBoundingClientRect(); return [!!document.querySelector('#chipOutils'), b.left <= 0 && b.width >= 32 && b.height >= 44, b.top >= a.bottom, getComputedStyle(document.querySelector('#boiteOutilsPoignee')).visibility] })()"
    )
    verifier(
        resultat == [False, True, True, "visible"],
        f"boîte à outils : une languette au bord gauche, sous l'ampoule de l'assistant (plus de bouton dans la barre de menus) : {resultat}",
    )
    await evaluer("afficherVue('tab'), 0")
    await page.wait_for_timeout(500)
    verifier(
        await evaluer("getComputedStyle(document.querySelector('#boiteOutilsPoignee')).visibility") == "visible"
        and await evaluer(
            "(() => { const b = document.querySelector('#boiteOutilsPoignee').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('#boiteOutilsPoignee') !== null })()"
        ),
        "la languette est là, et cliquable, sur les Tableaux",
    )
    await evaluer("afficherVue('journee'), 0")
    await page.wait_for_timeout(400)
    await page.click("#boiteOutilsPoignee")
    await page.wait_for_timeout(600)
    verifier(
        await evaluer(
            "document.querySelector('#panneau-outils .panneauEntete')?.textContent.includes('Boîte à outils')"
        ),
        "le bouton ouvre la boîte à outils",
    )


async def controler_tiroir_des_outils(page, evaluer):
    """Le tiroir des outils : il sort du bord gauche, la poignée collée à son bord, et se replie quand on touche ailleurs."""
    # le tiroir (20 novembre 2026) : il sort du bord gauche, la poignée « Outils » collée à son bord ; toucher ailleurs le replie
    script_tiroir = "(() => { const p = document.querySelector('#panneau-outils'), h = document.querySelector('#boiteOutilsPoignee').getBoundingClientRect(); return p ? [p.classList.contains('tiroir'), Math.round(p.getBoundingClientRect().left), Math.abs(h.left - (p.getBoundingClientRect().right - 6)) < 3] : [false] })()"
    verifier(
        await evaluer(script_tiroir) == [True, 0, True],
        f"tiroir sorti du bord gauche, la poignée collée à son bord : {await evaluer(script_tiroir)}",
    )
    await page.mouse.click(1500, 600)
    await page.wait_for_timeout(500)
    verifier(await evaluer(script_tiroir) == [False], "toucher ailleurs replie le tiroir")
    h = await page.locator("#boiteOutilsPoignee").bounding_box()
    await page.mouse.move(h["x"] + 8, h["y"] + 30)
    await page.mouse.down()
    await page.mouse.move(h["x"] + 60, h["y"] + 30, steps=5)
    await page.wait_for_timeout(80)
    resultat = await evaluer(script_tiroir)
    verifier(
        resultat[0] is True and resultat[1] < -100 and resultat[2],
        f"tiré à moitié : le tiroir suit la poignée : {resultat}",
    )
    await page.mouse.move(h["x"] + 260, h["y"] + 30, steps=4)
    await page.mouse.up()
    await page.wait_for_timeout(500)
    verifier(await evaluer(script_tiroir) == [True, 0, True], "tiré d'un tiers : il finit de sortir")
    h = await page.locator("#boiteOutilsPoignee").bounding_box()
    await page.mouse.move(h["x"] + 8, h["y"] + 30)
    await page.mouse.down()
    await page.mouse.move(h["x"] - 160, h["y"] + 30, steps=6)
    await page.mouse.up()
    await page.wait_for_timeout(500)
    verifier(await evaluer(script_tiroir) == [False], "repoussé vers le bord : il rentre")
    await page.click("#boiteOutilsPoignee")
    await page.wait_for_timeout(600)
    await page.locator('#panneau-outils .carteOutil:has(b:text-is("Horloge"))').click()
    await page.wait_for_timeout(500)
    verifier(
        await evaluer("[!!document.querySelector('#panneau-horloge'), !!document.querySelector('#panneau-outils')]")
        == [True, False],
        "un outil pris : la boîte se referme",
    )
    await evaluer("Panneaux.fermer('horloge')")
    await page.keyboard.press("o")
    await page.wait_for_timeout(600)
    await page.click("#panneau-outils .outilsGarde")
    await page.wait_for_timeout(200)
    await page.locator('#panneau-outils .carteOutil:has(b:text-is("Horloge"))').click()


async def controler_garde_et_capture(navigateur, ctx, page, errs, evaluer):
    """La garde de la boîte à outils, la capture d'écran et l'absence d'erreur JavaScript."""
    await page.wait_for_timeout(500)
    verifier(
        await evaluer(
            "[!!document.querySelector('#panneau-horloge'), !!document.querySelector('#panneau-outils'), !!Store.get('prefs').boiteOutils?.gardee]"
        )
        == [True, True, True],
        "« garder la boîte ouverte » : elle reste quand on y prend un outil",
    )
    await evaluer("Panneaux.fermer('horloge'); BoiteOutils.basculerGarde(); Panneaux.fermer('outils')")
    await page.screenshot(path="applis-integrees.png")
    verifier(not errs, f"erreurs JS : {errs}")
    await ctx.close()

    # ---------- application Windows simulée : dépôt dans « Applis/echecs », deux applis ouvertes ----------
    ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    await ctx.add_init_script(FAUX_TAURI)
    page = await ctx.new_page()
    errs2 = []
    page.on("pageerror", lambda e: errs2.append(str(e)))
    evaluer = page.evaluate
    await demarrer(page, url())
    verifier(await evaluer("Dossier.choisir()") is True, "dossier choisi dans l'application simulée")
    await evaluer(
        """(async () => { const d = await Store.sousDossier(['Applis', 'jeu'], true), w = await (await d.getFileHandle('index.html', {create:true})).createWritable(); await w.write('<title>Jeu</title><h1>Jeu</h1>'); await w.close(); })()"""
    )
    liste_applis = await evaluer("Applis.lireApplis().then(l => l.map(a => a.id + (a.integree ? '*' : '')))")
    verifier(
        liste_applis == ["echecs*", "jeu", "dizaine-cachee*", "labo-signes*", "les-sons*"],
        f"l'appli intégrée et celle posée dans le dossier : {liste_applis}",
    )
    await evaluer("Applis.deposer(Applis.liste.find(a => a.id === 'echecs'))")
    await page.wait_for_timeout(300)
    fichiers_deposes = await fichiers(page)
    verifier(
        {"Applis/echecs/appli.json", "Applis/echecs/index.html", "Applis/echecs/icone.svg"} <= set(fichiers_deposes),
        f"appli intégrée déposée dans le dossier : {fichiers_deposes}",
    )
    await controler_octets_deposes(page, evaluer)
    return page, evaluer, errs2


async def controler_octets_deposes(page, evaluer):
    """Chaque appli intégrée est rangée en texte dans la page de Glacis : une fois déposée dans « Applis/<dossier> », sa page
    et son icône ont exactement les octets des fichiers construits depuis l'atelier, dans dist/applis (empreinte SHA-256
    comparée)."""
    for dossier in sorted((RACINE / "dist/applis").iterdir()):
        if not dossier.is_dir() or dossier.name.startswith(("_", ".")):
            continue
        fiche = json.loads((dossier / "appli.json").read_text(encoding="utf-8"))
        noms = [fiche.get("entree") or "index.html"] + ([fiche["icone"]] if fiche.get("icone") else [])
        await evaluer(f"Applis.deposer(Applis.liste.find(a => a.id === {json.dumps(dossier.name)}))")
        for nom in noms:
            attendu = hashlib.sha256((dossier / nom).read_bytes()).hexdigest()
            obtenu = await evaluer(
                """async ([dossier, nom]) => {
                    const cadre = await Store.sousDossier(['Applis', dossier], false);
                    const octets = await (await (await cadre.getFileHandle(nom)).getFile()).arrayBuffer();
                    const empreinte = await crypto.subtle.digest('SHA-256', octets);
                    return [...new Uint8Array(empreinte)].map(o => o.toString(16).padStart(2, '0')).join('');
                }""",
                [dossier.name, nom],
            )
            verifier(obtenu == attendu, f"« {dossier.name}/{nom} » déposé : mêmes octets que le fichier source")


async def controler_appli_deposee_dans_le_dossier(navigateur, page, errs, evaluer, errs2):
    """Une autre version de l'appli dans le dossier, avec des données : la page est remplacée et « donnees » est gardé."""
    # une autre version dans le dossier, et des données : la page est remplacée, « donnees » gardé
    await evaluer(
        """(async () => { const d = await Store.sousDossier(['Applis', 'echecs'], true), e = async (h, n, t) => { const w = await (await h.getFileHandle(n, {create:true})).createWritable(); await w.write(t); await w.close(); };
      await e(d, 'appli.json', '{"nom":"Échecs","version":"0.9.0"}'); await e(d, 'index.html', 'ancienne'); await e(await Store.sousDossier(['Applis', 'echecs', 'donnees'], true), 'echecs.json', '{"partie":1}'); })()"""
    )
    await evaluer("Applis.deposer(Applis.liste.find(a => a.id === 'echecs'))")
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        """(async () => { const d = await Store.sousDossier(['Applis', 'echecs'], false), t = async (h, n) => (await (await h.getFileHandle(n)).getFile()).text();
      return [JSON.parse(await t(d, 'appli.json')).version, (await t(d, 'index.html')).length > 50000, await t(await Store.sousDossier(['Applis', 'echecs', 'donnees'], false), 'echecs.json')]; })()"""
    )
    verifier(
        resultat == [await evaluer("APPLIS_INTEGREES.find(a => a.id === 'echecs').version"), True, '{"partie":1}'],
        f"version différente : page remplacée, données gardées : {resultat}",
    )
    await evaluer("Applis.lancer(Applis.liste.find(a => a.id === 'echecs')), 0")
    await page.wait_for_timeout(900)
    await evaluer("Applis.lancer(Applis.liste.find(a => a.id === 'jeu')), 0")
    await page.wait_for_timeout(900)
    resultat = await evaluer(
        "[Applis.scenes.map(s => s.appli.id), Applis.scene.appli.id, [...document.querySelectorAll('#appliCadre iframe')].map(c => c.classList.contains('hidden')), [...document.querySelectorAll('#zoneDesLanceursLateraux [data-act^=\"appli:\"]')].map(b => b.dataset.act)]"
    )
    verifier(
        resultat == [["echecs", "jeu"], "jeu", [True, False], ["appli:echecs", "appli:jeu"]],
        f"deux applis ouvertes : une montrée, l'autre vivante, deux tuiles : {resultat}",
    )
    await evaluer("Applis.lancer(Applis.liste.find(a => a.id === 'echecs')), 0")
    await page.wait_for_timeout(700)
    verifier(
        await evaluer(
            "[Applis.scene.appli.id, document.querySelectorAll('#appliCadre iframe').length, document.querySelector('#bmEcran').textContent]"
        )
        == ["echecs", 2, "Échecs"],
        "revenir à la première ne la relance pas",
    )
    await evaluer("Applis.quitterScene(true), 0")
    await page.wait_for_timeout(600)
    resultat = await evaluer("[Applis.scenes.map(s => s.appli.id), vue]")
    verifier(resultat == [["jeu"], "journee"], f"quitter l'une laisse l'autre ouverte : {resultat}")
    verifier(not errs2, f"erreurs JS (application) : {errs2}")
    print("erreurs:", (errs + errs2) or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et enchaîne les vérifications des applis intégrées, sans dossier puis avec un dossier branché."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        # ---------- navigateur, sans dossier ----------
        ctx = await navigateur.new_context(viewport={"width": 1920, "height": 1080})
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on(
            "console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None
        )
        await page.goto(url() + "?t=2026-11-17T09:40")
        evaluer = await explorer_applis_integrees(page)
        cadre_appli = await controler_barre_de_l_appli(page, evaluer)
        await controler_pont_et_modes(page, evaluer, cadre_appli)
        await controler_labo_des_signes(page, evaluer)
        await controler_appli_qui_reste_vivante(page, evaluer, cadre_appli)
        nombre_outils = await controler_choisir_dans_explorer(page, evaluer)
        await controler_outils_recoches(page, evaluer, nombre_outils)
        await controler_poignee_des_outils(page, evaluer)
        await controler_tiroir_des_outils(page, evaluer)
        page, evaluer, errs2 = await controler_garde_et_capture(navigateur, ctx, page, errs, evaluer)
        await controler_appli_deposee_dans_le_dossier(navigateur, page, errs, evaluer, errs2)


asyncio.run(main())
