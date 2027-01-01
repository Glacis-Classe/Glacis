"""Tableau Numération : un seul nombre pour le tableau, la bande et la représentation ; niveaux CP / CE1 / CE2."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ADRESSE = url()


# les identifiants des éléments choisis sur le tapis, rangés (« abc »)
IDENTIFIANTS_CHOISIS = "[...document.querySelectorAll('#surfaceDuTableau .pieceManipulable.elementChoisi')].map(e => e.dataset.id).sort().join('')"
LIGNE = "[...document.querySelectorAll('#surfaceDuTableau .tableauNumerationNombre input')].map(i => i.value).join('|')"
CUR = "[...document.querySelectorAll('#surfaceDuTableau .bandeNumeriqueCase.bandeNombreTrouve, #surfaceDuTableau .bandeNumeriqueCase.bandeNombreEncadrant')].map(b => +b.dataset.nombreCase)"


async def verifier_les_libelles_et_les_couleurs(page):
    """Vérifie les libellés, les en-têtes et les chiffres en couleur du tableau de numération."""
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.click('.boutonLateral[data-act="tableau"]')
    await page.wait_for_timeout(400)
    await page.click('.ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(500)

    # libellés du bandeau
    lib = await page.evaluate(
        "[...document.querySelectorAll('#zoneOptionsDuTableau [data-aff], .optionsDuTableau [data-aff]')].map(b => b.textContent.trim())"
    )
    verifier(lib == ["Tableau", "Bande"], f"libellés (la représentation est toujours là, sans bouton) : {lib}")

    # le tableau de numération : colonnes nommées et colorées, chiffres en couleur
    if not await page.evaluate("Tableau.prefs().maths.numeration"):
        await page.click('[data-aff="numeration"]')
        await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#surfaceDuTableau .enTeteNumeration div')].map(d => [d.textContent, getComputedStyle(d).backgroundColor])"
    )
    verifier(
        len(resultat) >= 2 and all(x[0] and x[1] not in ("rgba(0, 0, 0, 0)", "transparent") for x in resultat),
        f"en-têtes du tableau en couleur : {resultat}",
    )
    resultat = await page.evaluate(
        "getComputedStyle(document.querySelector('#surfaceDuTableau .tableauNumerationNombre input[data-rang-champ=u]')).color"
    )
    verifier(resultat not in ("rgb(0, 0, 0)", "rgb(29, 39, 51)"), f"chiffre des unités en couleur : {resultat}")


async def verifier_le_clic_sur_la_bande(page):
    """Vérifie qu'au CP un clic sur la bande pose le nombre partout."""
    # niveau CP ; un clic sur la bande pose le nombre partout
    await page.click('[data-niv="d"]')
    await page.wait_for_timeout(300)
    await page.click('#surfaceDuTableau .bandeNumeriqueCase[data-nombre-case="14"]')
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Tableau.nombre()") == 14, "clic bande → nombre")
    verifier(await page.evaluate(LIGNE) == "1|4", f"tableau après clic bande : {await page.evaluate(LIGNE)}")
    verifier(await page.evaluate(CUR) == [14], f"case de la bande : {await page.evaluate(CUR)}")
    # la représentation (manipulable) est toujours là : le nombre y est déjà
    representation = await page.evaluate(
        "document.querySelector('#surfaceDuTableau .tableauNumerationZone .manipulationTotal')?.textContent || ''"
    )
    verifier(
        representation.startswith("14") and await page.evaluate("Manip.actif()"),
        f"représentation manipulable : {representation!r}",
    )
    verifier(await page.evaluate(LIGNE) == "1|4", "tableau perdu avec la représentation")

    # boutons + / − et clavier
    await page.click('[data-rang-numeration="d"][data-pas="1"]')
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("Tableau.nombre()") == 24, "bouton + dizaine")
    await page.keyboard.press("ArrowUp")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("Tableau.nombre()") == 34, "flèche ↑")
    # nombre hors de la bande (0-20) : la bande se décale toute seule
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(f"[Tableau.prefs().maths.debut, Tableau.prefs().maths.fin, {CUR}]")
    verifier(resultat[0] <= 34 <= resultat[1] and resultat[2] == [34], f"bande recadrée : {resultat}")


async def verifier_la_saisie_dans_le_tableau(page):
    """Vérifie la saisie dans la première ligne du tableau."""
    # taper dans la 1re ligne du tableau
    await page.evaluate(
        "const i = document.querySelectorAll('#surfaceDuTableau .tableauNumerationNombre input'); i[0].focus(); i[0].value = '5'; i[0].dispatchEvent(new Event('input')); i[1].value = '7'; i[1].dispatchEvent(new Event('input')); i[1].blur()"
    )
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Tableau.nombre()") == 57,
        f"saisie dans le tableau : {await page.evaluate('Tableau.nombre()')}",
    )
    verifier(await page.evaluate(CUR) == [57], "bande après saisie dans le tableau")
    await verifier_la_sortie_de_la_saisie(page)

    # CE1 : centaines, bande de 10 en 10, encadrement
    await page.click('[data-niv="c"]')
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[reglagesNumeration().rang, Tableau.prefs().maths.pas, document.querySelectorAll('#surfaceDuTableau .enTeteNumeration div').length, document.querySelectorAll('#surfaceDuTableau .bandeNumeriqueCase').length]"
    )
    verifier(resultat[0] == "c" and resultat[1] == 10 and resultat[2] == 3 and resultat[3] <= 41, f"CE1 : {resultat}")
    await page.evaluate("Tableau.poserNombre(347)")
    await page.wait_for_timeout(400)
    verifier(await page.evaluate(CUR) == [340, 350], f"encadrement 340-350 : {await page.evaluate(CUR)}")
    verifier(await page.evaluate(LIGNE) == "3|4|7", "tableau CE1")
    # CE2 : milliers
    await page.click('[data-niv="m"]')
    await page.wait_for_timeout(400)
    await page.evaluate("Tableau.poserNombre(4205)")
    await page.wait_for_timeout(400)
    verifier(await page.evaluate(LIGNE) == "4|2|0|5", f"tableau CE2 : {await page.evaluate(LIGNE)}")
    verifier(await page.evaluate(CUR) == [4200, 4300], f"bande CE2 : {await page.evaluate(CUR)}")


async def verifier_la_sortie_de_la_saisie(page):
    """Vérifie qu'un clic hors des cases, ou Entrée, sort de la saisie et rend la main à la représentation."""
    en_saisie = "!!document.activeElement.closest('.tableNumeration')"
    cases = page.locator("#surfaceDuTableau .tableauNumerationNombre input")
    pieces = page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=u]")
    for rang, chiffre in enumerate("23"):
        await cases.nth(rang).click()
        await cases.nth(rang).select_text()
        await page.keyboard.type(chiffre)
    verifier(await page.evaluate(en_saisie), "passer d'une case à l'autre garde la saisie")
    # un seul geste suffit : l'élément pris juste après la saisie suit la souris
    avant = await pieces.last.bounding_box()
    centre_x, centre_y = avant["x"] + avant["width"] / 2, avant["y"] + avant["height"] / 2
    await page.mouse.move(centre_x, centre_y)
    await page.mouse.down()
    await page.mouse.move(centre_x + 90, centre_y + 50, steps=5)
    await page.mouse.up()
    await page.wait_for_timeout(300)
    apres = await pieces.last.bounding_box()
    verifier(not await page.evaluate(en_saisie), "un appui sur un élément sort de la saisie")
    verifier(abs(apres["x"] - avant["x"] - 90) < 3, f"élément glissé dès le premier geste : {avant} → {apres}")
    # l'élément choisi se retire au clavier, et la ligne du tableau suit
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Tableau.nombre()") == 22, "Suppr retire l'élément choisi, pas le chiffre de la case")
    verifier(await page.evaluate(LIGNE) == "2|2", f"la ligne suit la représentation : {await page.evaluate(LIGNE)}")
    # un clic dans le vide de la représentation, puis la touche Entrée
    tapis = await page.locator("#surfaceDuTableau .tableauNumerationZone").bounding_box()
    await cases.nth(1).click()
    await page.mouse.click(tapis["x"] + tapis["width"] - 20, tapis["y"] + tapis["height"] - 10)
    verifier(not await page.evaluate(en_saisie), "un clic dans le vide sort de la saisie")
    await cases.nth(1).click()
    await cases.nth(1).select_text()
    await page.keyboard.type("6")
    await page.keyboard.press("Enter")
    verifier(not await page.evaluate(en_saisie), "Entrée sort de la saisie")
    verifier(await page.evaluate(LIGNE) == "2|6", f"le nombre écrit reste : {await page.evaluate(LIGNE)}")


async def verifier_le_nombre_mystere(page):
    """Vérifie le nombre mystère : dans la plage du niveau, caché."""
    # nombre mystère : dans la plage du niveau, caché
    await page.evaluate("Tableau.mystere()")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[Tableau.nombre(), document.querySelector('#vueDesTableaux').classList.contains('nombresCaches')]"
    )
    verifier(1001 <= resultat[0] <= 9999 and resultat[1], f"mystère CE2 : {resultat}")
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    # réglages : bande de 5 en 5
    await page.click("#boutonReglagesNumeration")
    await page.wait_for_timeout(300)
    (
        await page.click('[data-niv="d"]')
        if await page.evaluate("!!document.querySelector('.optionsDuTableau [data-niv]')")
        else None
    )
    await page.wait_for_timeout(300)
    await page.evaluate(
        "const s = document.querySelector('.reglagesNumeration [data-reglage-numeration-borne=pas]'); s.value = '5'; s.dispatchEvent(new Event('change'))"
    )
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[Tableau.prefs().maths.pas, Tableau.prefs().maths.fin - Tableau.prefs().maths.debut]"
    )
    verifier(resultat[0] == 5 and resultat[1] <= 200, f"pas 5 : {resultat}")
    # bandeau sur une seule ligne d'options
    h = await page.evaluate("document.querySelector('.optionsDuTableau').getBoundingClientRect().height")
    verifier(h < 120, f"bandeau sur plus de deux lignes : {h}")
    await page.screenshot(path="numeration.png")
    await page.evaluate("document.querySelectorAll('.panel').forEach(x => Panneaux.fermer(cleDuPanneau(x)))")
    await page.wait_for_timeout(300)


async def verifier_le_changement_de_niveau(page):
    """Vérifie le changement de niveau : la pastille glisse puis réapparaît sans clignoter."""
    # changer de niveau : la pastille glisse puis la vraie pastille réapparaît sans clignoter
    echantillons = await page.evaluate("""() => new Promise(ok => { const l = [], t0 = performance.now();
      [...document.querySelectorAll('#vueDesTableaux .boutonsSegmentes [data-niv]')].find(x => !x.classList.contains('on')).click();
      (function f(){ const on = document.querySelector('#vueDesTableaux .boutonsSegmentes [data-niv].on'), g = document.querySelector('#vueDesTableaux .boutonsSegmentes .fondGlissant');
        const a = on ? +(getComputedStyle(on).backgroundColor.match(/[\\d.]+/g)[3] ?? 1) : 1;
        l.push(g ? 1 : a); performance.now() - t0 < 700 ? requestAnimationFrame(f) : ok(l); })(); })""")
    verifier(min(echantillons) > 0.95, f"la pastille du niveau clignote (opacité mini {min(echantillons):.2f})")
    # le dock de la Numération : ses trois outils seulement ; l'enregistrement est en haut (menu « Séances »)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#dockDesOutils.dockDesTableaux .dockOutil')].map(b => b.id)"
    )
    verifier(
        resultat == ["acAdditionner", "acPaquet", "acCasser", "acColorier"],
        f"dock de la Numération (sélectionner se fait sans outil) : {resultat}",
    )
    verifier(
        await page.evaluate(
            "!document.querySelector('#tbSave') && !!document.querySelector('#top .rangeeDeBarre #tbPgBarre #sauverLaPageDuTableau') && !!document.querySelector('#top .rangeeDeBarre #tableauPageMenu') && !document.querySelector('#vueDesTableaux #sauverLaPageDuTableau')"
        ),
        "enregistrer : dans la barre de menus, à côté du menu Séances",
    )
    verifier(
        await page.evaluate(
            "!!document.querySelector('#zoneOptionsDuTableau #acCache') && !!document.querySelector('#zoneOptionsDuTableau #acMyst')"
        ),
        "Masquer et Mystère restent en haut",
    )
    # un autre tableau garde pointeur, cache, dessin (et sa palette)
    await page.click('.ongletSegmente[data-onglet-tableau="ops"]')
    await page.wait_for_timeout(400)
    await page.hover("#languetteDuDock")
    await page.wait_for_timeout(450)
    await page.click("#tbDes")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "!!document.querySelector('#dockDesOutils .dockPalette [data-outil-dessin=stylo]') && !!document.querySelector('#dockDesOutils #tableauPointeur')"
        ),
        "palette de dessin absente du dock du tableau Opérations",
    )
    await page.click("#tbDes")
    await page.wait_for_timeout(300)
    await page.click('.ongletSegmente[data-onglet-tableau="maths"]')
    await page.wait_for_timeout(500)
    await page.mouse.move(10, 10)
    await page.wait_for_timeout(800)
    verifier(
        await page.evaluate(
            "!document.querySelector('#dockDesOutils').classList.contains('ouvert') && getComputedStyle(document.querySelector('#dockDesOutils')).opacity === '0'"
        ),
        "le dock ne rentre pas dans sa lèvre",
    )
    levre_recouvre = await page.evaluate(
        "(()=>{const b=document.querySelector('#surfaceDuTableau .bande')?.getBoundingClientRect(), d=document.querySelector('#languetteDuDock').getBoundingClientRect(); return b ? (b.bottom <= d.top + 1 || [b.bottom, d.top, d.height]) : true})()"
    )
    verifier(levre_recouvre is True, f"la lèvre du dock recouvre la bande numérique {levre_recouvre}")


async def verifier_le_deplacement_et_les_unites(page):
    """Vérifie qu'on peut déplacer des unités, en poser plus de neuf, et compter les pièces."""
    # manipuler : déplacer, plus de 9 unités, faire un paquet (tracé), casser une dizaine ; le dock reste affiché (épinglé)
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); Tableau.outils(); })()"
    )
    await page.wait_for_timeout(300)
    await page.evaluate("document.querySelector('#vueDesTableaux .boutonsSegmentes [data-niv=d]').click()")
    await page.wait_for_timeout(500)
    await page.evaluate("Tableau.regler(x => x.maths.cacheNombre = false); Tableau.majCache(); Tableau.poserNombre(23)")
    await page.wait_for_timeout(500)
    compter_pieces = "[document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').length, document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').length, Tableau.nombre()]"
    verifier(await page.evaluate(compter_pieces) == [2, 3, 23], f"manipuler 23 : {await page.evaluate(compter_pieces)}")
    for _ in range(8):
        await page.evaluate("Tableau.pasRang('u', 1)")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(compter_pieces) == [2, 11, 31], f"11 unités : {await page.evaluate(compter_pieces)}")
    representation = await page.evaluate(
        "document.querySelector('#surfaceDuTableau .manipulationTotal')?.textContent || ''"
    )
    verifier("2 dizaines et 11 unités" in representation, f"total : {representation!r}")
    boite_piece = await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=u]").first.bounding_box()
    x_depart = await page.evaluate("Manip.etat().items.find(i => i.rang === 'u').x")
    await page.mouse.move(boite_piece["x"] + boite_piece["width"] / 2, boite_piece["y"] + boite_piece["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(boite_piece["x"] + 120, boite_piece["y"] + 60, steps=6)
    await page.mouse.up()
    await page.wait_for_timeout(300)
    x1 = await page.evaluate("Manip.etat().items.filter(i => i.rang === 'u').at(-1).x")
    verifier(x1 > x_depart + 0.02, f"déplacement : {x_depart} → {x1}")
    return compter_pieces


async def verifier_le_paquet_de_dix(page, compter_pieces):
    """Vérifie qu'en entourant dix unités rangées ensemble on fait un paquet."""
    # 10 unités rangées ensemble, une à part ; on les entoure
    await page.evaluate(
        """Manip.ecrire(m => { let k = 0, j = 0; m.items.forEach(i => { if (i.rang === 'u'){ if (k < 10){ i.x = .45 + (k % 5) * .045; i.y = .45 + Math.floor(k / 5) * .09; } else { i.x = .05; i.y = .85; } k++; } else { i.x = .05 + (j++ % 3) * .25; i.y = .05; } }); }); Tableau.majNombre()"""
    )
    await page.wait_for_timeout(300)
    await page.click("#acPaquet")
    await page.wait_for_timeout(300)
    boite_tapis = await page.locator("#surfaceDuTableau .manipulationTapis").bounding_box()
    import math

    centre_x, centre_y = (
        boite_tapis["x"] + boite_tapis["width"] * 0.54,
        boite_tapis["y"] + boite_tapis["height"] * 0.53,
    )
    rayon_x, rayon_y = boite_tapis["width"] * 0.17, boite_tapis["height"] * 0.2

    async def tracer(centre_x, centre_y, rayon_x, rayon_y):
        """Trace un ovale à la souris autour d'un centre donné."""
        await page.mouse.move(centre_x + rayon_x, centre_y)
        await page.mouse.down()
        for k in range(1, 37):
            await page.mouse.move(
                centre_x + rayon_x * math.cos(k * math.pi / 18), centre_y + rayon_y * math.sin(k * math.pi / 18)
            )
        await page.mouse.up()
        await page.wait_for_timeout(700)

    await tracer(centre_x, centre_y, rayon_x, rayon_y)
    verifier(
        await page.evaluate(compter_pieces) == [3, 1, 31],
        f"paquet de 10 unités : {await page.evaluate(compter_pieces)}",
    )
    verifier(
        await page.evaluate("!Manip.lasso && Manip.mode === null && !document.querySelector('#acPaquet.on')"),
        "retour au déplacement après le paquet",
    )
    return boite_tapis, tracer


async def verifier_le_trace_autour_de_rien(page, tracer, boite_tapis, compter_pieces):
    """Vérifie qu'un tracé autour de rien de bon affiche le panneau Attention."""
    # tracé autour de rien de bon (1 unité seule) : panneau Attention
    await page.click("#acPaquet")
    await page.wait_for_timeout(300)
    await tracer(
        boite_tapis["x"] + boite_tapis["width"] * 0.08,
        boite_tapis["y"] + boite_tapis["height"] * 0.88,
        boite_tapis["width"] * 0.08,
        boite_tapis["height"] * 0.1,
    )
    annonce = await page.evaluate("document.querySelector('#surfaceDuTableau .manipulationAnnonce')?.textContent || ''")
    verifier("Attention" in annonce and "10" in annonce, f"panneau attention : {annonce!r}")
    verifier(await page.evaluate(compter_pieces) == [3, 1, 31], "le tracé raté ne change rien")
    verifier(await page.evaluate("!Manip.lasso && Manip.mode === null"), "retour au déplacement après un tracé raté")
    verifier(
        await page.evaluate("!document.querySelector('#acFlash') && !document.querySelector('[data-aff=quad]')"),
        "ni Flash ni quadrillage",
    )
    # tailles lisibles selon le niveau : 10 centaines (CE1) tiennent dans la zone
    taille_case = await page.evaluate(
        "(() => { const z = document.querySelector('#surfaceDuTableau .tableauNumerationZone'); return [tailleCaseNiveau(z), z.clientWidth, z.clientHeight]; })()"
    )
    verifier(6 <= taille_case[0] <= 56, f"taille de case CP : {taille_case}")
    await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=d]").first.dblclick()
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(compter_pieces) == [2, 11, 31],
        f"dizaine cassée : {await page.evaluate(compter_pieces)}",
    )


async def verifier_l_outil_casser(page, compter_pieces):
    """Vérifie l'outil « Casser » : une dizaine se casse, une unité seule ne se casse pas."""
    # outil « Casser » : un clic sur une dizaine la casse ; une unité ne se casse pas
    await page.click("#acCasser")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Manip.mode === 'casser' && !!document.querySelector('#acCasser.on')"),
        "outil Casser allumé",
    )
    await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=d]").first.click()
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(compter_pieces) == [1, 21, 31],
        f"Casser : dizaine en 10 unités {await page.evaluate(compter_pieces)}",
    )
    verifier(await page.evaluate("Manip.mode === null"), "après Casser, retour au déplacement")
    # animation (16 novembre 2026) : les 10 copies filent à leur place, l'état est enregistré tout de suite ; tout est rangé après
    resultat = await page.evaluate(
        """(() => { const u = Manip.etat().items.filter(i => i.rang === 'u').slice(0, 10); Manip.choisis = new Set(u.map(i => i.id)); Tableau.majNombre();
      Manip.surSelection('paquet'); const d = Manip.etat().items.at(-1), e = document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${d.id}"]`);
      return [document.querySelectorAll('.manipulationFantome').length, d.rang, e?.style.opacity]; })()"""
    )
    verifier(
        resultat == [10, "d", "0"],
        f"paquet animé : 10 copies, dizaine enregistrée et cachée pendant le trajet {resultat}",
    )
    await page.wait_for_timeout(1000)
    resultat = await page.evaluate(
        "[document.querySelectorAll('.manipulationFantome').length, [...document.querySelectorAll('#surfaceDuTableau .pieceManipulable')].every(e => getComputedStyle(e).opacity === '1') ? '1' : 'cachée']"
    )
    verifier(
        await page.evaluate(compter_pieces) == [2, 11, 31] and resultat == [0, "1"],
        f"paquet animé, fin : {await page.evaluate(compter_pieces)} {resultat}",
    )
    resultat = await page.evaluate(
        """(() => { const d = Manip.etat().items.filter(i => i.rang === 'd').at(-1); Manip.choisis = new Set([d.id]); Manip.surSelection('casser');
      return [document.querySelectorAll('.manipulationFantome').length, document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').length]; })()"""
    )
    verifier(resultat == [1, 21], f"casse animée : copie de la dizaine, 10 unités posées tout de suite {resultat}")
    await page.wait_for_timeout(1000)
    verifier(
        await page.evaluate(compter_pieces) == [1, 21, 31]
        and await page.evaluate("document.querySelectorAll('.manipulationFantome').length") == 0,
        f"casse animée, fin : {await page.evaluate(compter_pieces)}",
    )
    verifier(
        await page.evaluate(
            "['boite','constellation','barre','buchettes','perles','monnaie'].every(rp => ['d','c','m'].every(s => { const P = Manip.places(s, {...styleBoites(), repr:rp, sens:'v'}); return P.pts.length === 10 && P.pts.every(([x, y]) => x > 0 && x < 1 && y > 0 && y < 1); }))"
        ),
        "places des 10 éléments dans chaque représentation",
    )


async def verifier_couleurs_forme_et_sens(page):
    """Vérifie les couleurs, la forme et le sens (debout, couché) des unités et de la dizaine."""
    # couleurs, forme et sens (16 et 17 novembre 2026) : les unités suivent « Deux couleurs : 5 + 5 », un paquet défait garde
    # la forme du paquet, unités seulement espacées (barre : ligne de 10, ou colonne debout ; boîte : 2 × 5), les dizaines suivent debout / couché
    avant = await page.evaluate("JSON.stringify(Tableau.prefs().maths)")
    FORME = """(() => { const d = Manip.etat().items.find(i => i.rang === 'd'), e = document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${d.id}"]`), bd = e.getBoundingClientRect();
      Manip.choisis = new Set([d.id]); Manip.surSelection('casser');
      const us = Manip.etat().items.filter(i => i.rang === 'u').slice(-10), rs = us.map(i => document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${i.id}"]`)), z = document.querySelector('#surfaceDuTableau .tableauNumerationZone').getBoundingClientRect();
      const pos = us.map((i, k) => [Math.round(i.x * z.width), Math.round(i.y * z.height)]), xs = new Set(pos.map(q => q[0])).size, ys = new Set(pos.map(q => q[1])).size;
      const coul = rs.map(e => (e.innerHTML.match(/fill="(#[0-9a-f]{6})"/i) || [])[1]);
      const tous = Manip.etat().items.map(i => { const D = Manip.dessin(i.rang), c = Manip.caseZ(document.querySelector('#surfaceDuTableau .tableauNumerationZone')); return [i.x * z.width, i.y * z.height, D.w * c, D.h * c]; });
      const chev = tous.some((a, i) => tous.some((b, j) => j > i && Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1));
      return {debout:bd.height > bd.width, ks:us.map(i => i.numero).join(''), xs, ys, c1:new Set(coul.slice(0, 5)).size, c2:new Set(coul.slice(5)).size, deux:coul[0] !== coul[9], chev}; })()"""
    for rep, sens, debout, attendus_x, attendus_y in (
        ("barre", "h", False, 10, 1),
        ("barre", "v", True, 1, 10),
        ("boite", "h", False, 5, 2),
        ("boite", "v", True, 2, 5),
        ("perles", "v", True, 1, 10),
        ("constellation", "h", False, 6, 3),
    ):
        await page.evaluate(
            f"Tableau.regler(t => {{ t.maths.boitesStyle = {{...styleBoites(), repr:'{rep}', sens:'{sens}', cinq:true, couleur:'#d23b3b', couleur2:'#2f6fd6', couleursDesRangs:null}}; }}); Tableau.poserNombre(0); Tableau.poserNombre(17); Tableau.majNombre()"
        )
        await page.wait_for_timeout(250)
        resultat = await page.evaluate(
            "[Manip.etat().items.filter(i => i.rang === 'u').map(i => i.numero).join(''), new Set([...document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]')].map(e => (e.innerHTML.match(/fill=\"(#[0-9a-f]{6})\"/i) || [])[1])).size]"
        )
        verifier(resultat == ["0123456", 2], f"{rep} {sens} : 7 unités rangées en deux couleurs (5 + 2) {resultat}")
        resultat = await page.evaluate(FORME)
        verifier(resultat["debout"] == debout, f"{rep} {sens} : la dizaine suit debout / couché {resultat}")
        verifier(
            resultat["ks"] == "0123456789" and resultat["c1"] == 1 and resultat["c2"] == 1 and resultat["deux"],
            f"{rep} {sens} : les unités sorties gardent les deux couleurs de la dizaine {resultat}",
        )
        verifier(
            [resultat["xs"], resultat["ys"]] == [attendus_x, attendus_y] and not resultat["chev"],
            f"{rep} {sens} : paquet défait en forme cohérente, sans chevauchement {resultat}",
        )
        await page.wait_for_timeout(700)
    return avant


async def verifier_une_seule_couleur(page, avant, compter_pieces):
    """Vérifie qu'avec une seule couleur toutes les unités ont celle des unités."""
    # une seule couleur : toutes les unités ont la couleur des unités ; une unité ajoutée prend le rang libre
    resultat = await page.evaluate(
        """(() => { Tableau.regler(t => { t.maths.boitesStyle = {...styleBoites(), repr:'barre', sens:'h', cinq:false, couleursDesRangs:{u:'#2a8f51', d:'#d23b3b'}}; }); Tableau.poserNombre(0); Tableau.poserNombre(7); Tableau.majNombre();
      const c = new Set([...document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]')].map(e => (e.innerHTML.match(/fill="(#[0-9a-f]{6})"/i) || [])[1]));
      Manip.pas('u', 1); return [[...c].join(), Manip.etat().items.at(-1).numero]; })()"""
    )
    verifier(
        resultat == ["#2a8f51", 7],
        f"une seule couleur : celle des unités ; nouvelle unité au rang libre {resultat}",
    )
    # anciennes unités (sans rang) : elles en reçoivent un au premier affichage
    resultat = await page.evaluate(
        "(() => { Manip.ecrire(m => m.items.forEach(i => { delete i.numero; })); Tableau.majNombre(); return Manip.etat().items.filter(i => i.rang === 'u').map(i => i.numero).join(''); })()"
    )
    verifier(resultat == "01234567", f"anciennes unités : rang donné au premier affichage {resultat}")
    await page.evaluate(f"Tableau.regler(t => {{ t.maths = JSON.parse({avant!r}); }}); Tableau.majNombre()")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(compter_pieces) == [1, 21, 31],
        f"état de la manipulation retrouvé {await page.evaluate(compter_pieces)}",
    )
    await page.click("#acCasser")
    await page.wait_for_timeout(300)
    await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=u]").first.click()
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(compter_pieces) == [1, 21, 31] and await page.evaluate("Manip.mode === 'casser'"),
        "Casser : une unité ne se casse pas (l'outil reste pris)",
    )
    await page.click("#acCasser")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Manip.mode === null"), "un 2e clic sur l'outil le pose")


async def verifier_la_selection_sans_outil(page):
    """Vérifie la sélection de zone sans outil : clic maintenu dans le vide."""
    # sélection sans outil (10 novembre 2026) : clic maintenu dans le vide = zone, les éléments pris se déplacent ensemble
    await page.evaluate(
        """Manip.ecrire(m => { let k = 0; m.items.forEach(i => { if (i.rang === 'u'){ i.x = k < 3 ? .1 + k * .05 : .6 + (k % 6) * .05; i.y = k < 3 ? .1 : .5 + Math.floor(k / 6) * .07; k++; } else { i.x = .85; i.y = .1; } }); }); Tableau.majNombre()"""
    )
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Manip.mode === null && Manip.formeSel() === 'rect'"),
        "sans outil, sélection de zone rectangulaire par défaut",
    )
    boite_tapis = await page.locator("#surfaceDuTableau .manipulationTapis").bounding_box()
    await page.mouse.move(
        boite_tapis["x"] + boite_tapis["width"] * 0.06, boite_tapis["y"] + boite_tapis["height"] * 0.05
    )
    await page.mouse.down()
    await page.mouse.move(
        boite_tapis["x"] + boite_tapis["width"] * 0.32, boite_tapis["y"] + boite_tapis["height"] * 0.25, steps=6
    )
    await page.mouse.up()
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("document.querySelectorAll('#surfaceDuTableau .pieceManipulable.elementChoisi').length")
        == 3,
        f"sélection de zone : {await page.evaluate("document.querySelectorAll('#surfaceDuTableau .pieceManipulable.elementChoisi').length")}",
    )
    positions_selection = (
        "Manip.etat().items.filter(i => Manip.choisis.has(i.id)).map(i => [+i.x.toFixed(3), +i.y.toFixed(3)])"
    )
    avant = await page.evaluate(positions_selection)
    boite_piece = await page.locator("#surfaceDuTableau .pieceManipulable.elementChoisi").first.bounding_box()
    await page.mouse.move(boite_piece["x"] + boite_piece["width"] / 2, boite_piece["y"] + boite_piece["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(
        boite_piece["x"] + boite_piece["width"] / 2 + 200,
        boite_piece["y"] + boite_piece["height"] / 2 + 120,
        steps=8,
    )
    await page.mouse.up()
    await page.wait_for_timeout(300)
    apres = await page.evaluate(positions_selection)
    ecarts = [
        (navigateur[0] - annonce[0], navigateur[1] - annonce[1])
        for annonce, navigateur in zip(sorted(avant), sorted(apres))
    ]
    verifier(
        len(ecarts) == 3
        and all(x > 0.05 and y > 0.05 for x, y in ecarts)
        and max(abs(x - ecarts[0][0]) for x, _ in ecarts) < 0.01,
        f"les 3 éléments sélectionnés bougent ensemble : {avant} → {apres}",
    )
    verifier(
        await page.evaluate("Tableau.nombre()") == 31 and await page.evaluate("Manip.choisis.size") == 3,
        "déplacer ne change ni le nombre ni la sélection",
    )
    await page.screenshot(path="manipulation.png")
    return boite_tapis


async def verifier_le_clic_sur_la_selection(page, boite_tapis):
    """Vérifie le clic court, Maj + clic et Suppr sur la sélection."""
    # clic court sur un élément de la sélection : il reste seul sélectionné ; Maj + clic en ajoute un autre ; clic dans le vide : plus rien
    boite_piece = await page.locator("#surfaceDuTableau .pieceManipulable.elementChoisi").first.bounding_box()
    await page.mouse.click(boite_piece["x"] + boite_piece["width"] / 2, boite_piece["y"] + boite_piece["height"] / 2)
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("Manip.choisis.size") == 1,
        f"clic court : un seul élément sélectionné ({await page.evaluate('Manip.choisis.size')})",
    )
    boite_piece = await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=d]").first.bounding_box()
    await page.keyboard.down("Shift")
    await page.mouse.click(boite_piece["x"] + boite_piece["width"] / 2, boite_piece["y"] + boite_piece["height"] / 2)
    await page.keyboard.up("Shift")
    await page.wait_for_timeout(150)
    verifier(await page.evaluate("Manip.choisis.size") == 2, "Maj + clic : ajouté à la sélection")
    # Suppr : les éléments sélectionnés quittent le tableau (le nombre suit), sans bandeau ; Ctrl+Z les remet
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("[Tableau.nombre(), Manip.total(), Manip.choisis.size]") == [20, 20, 0],
        f"Suppr retire la sélection : {await page.evaluate('[Tableau.nombre(), Manip.total()]')}",
    )
    verifier(await page.evaluate("!document.querySelector('.toast')"), "aucun message en bandeau")
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("[Tableau.nombre(), Manip.total()]") == [31, 31], "Ctrl+Z remet les éléments retirés")
    await page.mouse.click(
        boite_tapis["x"] + boite_tapis["width"] * 0.45, boite_tapis["y"] + boite_tapis["height"] * 0.3
    )
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate(
            "Manip.choisis.size === 0 && !document.querySelector('#surfaceDuTableau .pieceManipulable.elementChoisi')"
        ),
        "clic dans le vide : sélection vidée",
    )
    boite_piece = await page.locator("#surfaceDuTableau .pieceManipulable[data-rang-piece=u]").first.bounding_box()
    await page.mouse.click(boite_piece["x"] + boite_piece["width"] / 2, boite_piece["y"] + boite_piece["height"] / 2)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("Manip.choisis.size") == 0 and await page.evaluate("Tableau.nombre()") == 31,
        "Échap vide la sélection sans rien retirer",
    )


async def verifier_les_formes_de_selection(page):
    """Vérifie les formes de la sélection de zone dans les Réglages de la Numération."""
    # ----- forme de la sélection de zone (Réglages de la Numération) : rectangle par défaut, ovale, forme libre
    await page.evaluate("Tableau.regler(x => { delete x.maths.selForme; })")
    await page.evaluate(
        """Manip.ecrire(m => { m.items = [{id:'a', rang:'u', x:.14, y:.2}, {id:'b', rang:'u', x:.2, y:.2}, {id:'c', rang:'u', x:.26, y:.2}, {id:'k', rang:'u', x:.04, y:.04}, {id:'z', rang:'u', x:.6, y:.6}]; }); Manip.majTotal()"""
    )
    await page.wait_for_timeout(300)
    await page.click("#boutonReglagesNumeration")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#panneau-numR .formesDeTrace [data-forme-paquet]')].map(b => [b.dataset.formePaquet, b.classList.contains('on')])"
    )
    verifier(
        resultat == [["libre", False], ["rect", True], ["ovale", False]],
        f"Réglages : formes de la sélection de zone : {resultat}",
    )

    async def boite(i):
        return await page.locator(f"#surfaceDuTableau .pieceManipulable[data-id={i}]").bounding_box()

    async def forme(nom_forme):
        await page.click(f"#panneau-numR .formesDeTrace [data-forme-paquet={nom_forme}]")
        await page.wait_for_timeout(150)

    await page.evaluate("Panneaux.fermer('numR')")
    await page.wait_for_timeout(300)
    boite_a, boite_b, boite_k = await boite("a"), await boite("b"), await boite("k")
    centre_a_x, centre_a_y, centre_b_x, centre_b_y = (
        boite_a["x"] + boite_a["width"] / 2,
        boite_a["y"] + boite_a["height"] / 2,
        boite_b["x"] + boite_b["width"] / 2,
        boite_b["y"] + boite_b["height"] / 2,
    )
    return forme, boite_a, boite_k, centre_a_x, centre_a_y, centre_b_x, centre_b_y


async def verifier_le_cadre_partant_de_k(boite_k, centre_b_x, centre_b_y, page, forme):
    """Vérifie un cadre partant hors de k, rectangle puis ovale."""
    # cadre partant hors de k (coin haut gauche) et centré sur b : k dans le coin, a, b, c au milieu
    x_depart, y_depart = boite_k["x"] - 8, boite_k["y"] - 8
    x1, y1 = 2 * centre_b_x - x_depart, 2 * centre_b_y - y_depart

    async def tracer(points):
        """Trace à la souris un contour qui suit une suite de points."""
        await page.mouse.move(*points[0])
        await page.mouse.down()
        for point in points[1:]:
            await page.mouse.move(*point, steps=5)
        await page.mouse.up()
        await page.wait_for_timeout(250)

    # rectangle : k, a, b, c pris
    await tracer([(x_depart, y_depart), (x1, y1)])
    verifier(
        await page.evaluate(IDENTIFIANTS_CHOISIS) == "abck", f"rectangle : {await page.evaluate(IDENTIFIANTS_CHOISIS)}"
    )
    # ovale tracé dans le même rectangle : k, dans le coin, n'est plus pris
    await page.click("#boutonReglagesNumeration")
    await page.wait_for_timeout(300)
    await forme("ovale")
    verifier(
        await page.evaluate("Tableau.prefs().maths.selForme") == "ovale"
        and await page.evaluate(
            "document.querySelector('#panneau-numR .formesDeTrace [data-forme-paquet=ovale]').classList.contains('on')"
        ),
        "forme retenue : ovale",
    )
    await page.evaluate("Panneaux.fermer('numR')")
    await page.wait_for_timeout(300)
    await tracer([(x_depart, y_depart), (x1, y1)])
    verifier(
        await page.evaluate(IDENTIFIANTS_CHOISIS) == "abc",
        f"ovale : le coin reste hors de la sélection : {await page.evaluate(IDENTIFIANTS_CHOISIS)}",
    )
    return tracer


async def verifier_la_forme_libre(page, forme, boite_a, tracer, centre_a, centre_b):
    """Vérifie la forme libre : un contour autour de a et b seulement (centre_a, centre_b : leurs centres (x, y))."""
    (centre_a_x, centre_a_y), (centre_b_x, centre_b_y) = centre_a, centre_b
    # forme libre : un contour autour de a et b seulement
    await page.click("#boutonReglagesNumeration")
    await page.wait_for_timeout(300)
    await forme("libre")
    await page.evaluate("Panneaux.fermer('numR')")
    await page.wait_for_timeout(300)
    marge = boite_a["width"] / 2 + 12
    await tracer(
        [
            (centre_a_x - marge, centre_a_y - marge),
            (centre_b_x + marge, centre_b_y - marge),
            (centre_b_x + marge, centre_b_y + marge),
            (centre_a_x - marge, centre_a_y + marge),
        ]
    )
    verifier(
        await page.evaluate(IDENTIFIANTS_CHOISIS) == "ab", f"forme libre : {await page.evaluate(IDENTIFIANTS_CHOISIS)}"
    )
    verifier(
        await page.evaluate("!document.querySelector('.manipulationLibre, .manipulationCadre')"),
        "le tracé disparaît en lâchant",
    )
    await page.keyboard.press("Escape")


async def verifier_le_zoom(page):
    """Vérifie le zoom des éléments : indépendant du niveau, de 50 % à 300 %."""
    # ----- zoom des éléments : indépendant du niveau, de 50 % à 300 %
    CASE = "tailleCaseNiveau(document.querySelector('#surfaceDuTableau .tableauNumerationZone'))"
    case_avant = await page.evaluate(CASE)
    await page.click("#mnpZp")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        f"[Manip.zoom(), document.querySelector('#mnpZv').textContent.trim(), {CASE}, Tableau.nombre(), Manip.total()]"
    )
    verifier(
        resultat[0] == 1.25
        and resultat[1] == "125 %"
        and abs(resultat[2] - case_avant * 1.25) < 0.01
        and resultat[3] == resultat[4],
        f"zoom + : {resultat} (case {case_avant})",
    )
    largeur_avant = await page.evaluate(
        "document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').getBoundingClientRect().width"
    )
    await page.click("#mnpZp")
    await page.wait_for_timeout(300)
    largeur_apres = await page.evaluate(
        "document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').getBoundingClientRect().width"
    )
    verifier(
        abs(largeur_apres / largeur_avant - 1.5 / 1.25) < 0.03,
        f"les éléments grandissent avec le zoom : {largeur_avant} → {largeur_apres}",
    )
    for niv in ("c", "d"):
        await page.evaluate(f"document.querySelector('#vueDesTableaux .boutonsSegmentes [data-niv={niv}]').click()")
        await page.wait_for_timeout(400)
        verifier(await page.evaluate("Manip.zoom()") == 1.5, f"le zoom ne dépend pas du niveau ({niv})")
    await page.click("#mnpZv")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Manip.zoom()") == 1 and await page.evaluate(CASE) == case_avant,
        "clic sur le pourcentage : 100 %",
    )
    for _ in range(2):
        await page.click("#mnpZm")
        await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("[Manip.zoom(), document.querySelector('#mnpZm').disabled]") == [0.5, True],
        "50 % au plus petit, bouton − éteint",
    )
    await page.click("#mnpZv")
    await page.wait_for_timeout(300)


async def verifier_les_couleurs_de_chaque_rang(page):
    """Vérifie les couleurs de chaque rang, la deuxième couleur et le fond des boîtes."""
    # ----- couleurs de chaque rang, 2ᵉ couleur, fond des boîtes (panneau « Aspect des éléments »)
    await page.evaluate("Tableau.poserNombre(34)")
    await page.wait_for_timeout(300)
    await page.evaluate("AspectBoites.ouvrir(() => Tableau.majNombre())")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#panneau-aspect .dizainesAspectLigne .dizainesAspectNom')].map(e => e.textContent)"
    )
    verifier(
        resultat[:4] == ["Unités", "Dizaines", "Centaines", "Milliers"] and "Fond des boîtes" in resultat,
        f"rangées de couleurs : {resultat}",
    )
    await page.click("#panneau-aspect [data-rangee-couleurs=rang-u] [data-teinte='#2a8f51']")
    await page.wait_for_timeout(250)
    await page.click("#panneau-aspect [data-rangee-couleurs=rang-d] [data-teinte='#7048c2']")
    await page.wait_for_timeout(250)
    await page.click("#panneau-aspect [data-rangee-couleurs=fond] [data-teinte='#fff6d8']")
    await page.wait_for_timeout(250)
    await page.evaluate(
        "const i = document.querySelector('#panneau-aspect [data-rangee-couleurs=rang-c] [data-autre-teinte]'); i.value = '#123456'; i.dispatchEvent(new Event('change'))"
    )
    await page.wait_for_timeout(250)
    resultat = await page.evaluate("[styleBoites().couleursDesRangs, styleBoites().fond]")
    verifier(
        resultat == [{"u": "#2a8f51", "d": "#7048c2", "c": "#123456"}, "#fff6d8"], f"couleurs retenues : {resultat}"
    )
    resultat = await page.evaluate(
        "[document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').innerHTML.includes('#2a8f51'), document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').innerHTML.includes('#7048c2'), document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').innerHTML.includes('#fff6d8'), document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').innerHTML.includes('#d23b3b')]"
    )
    verifier(
        resultat == [True, True, True, False],
        f"unités et dizaines dessinées dans leur couleur, fond des boîtes : {resultat}",
    )
    verifier(
        await page.evaluate(
            "dessinCentaine(styleBoites()).svg.includes('#123456') && dessinMillier(styleBoites()).svg.includes('#d23b3b')"
        ),
        "centaine dans sa couleur, millier dans la couleur commune",
    )
    await page.click("#aspectColonnes")
    await page.wait_for_timeout(250)
    verifier(
        await page.evaluate(
            "JSON.stringify(styleBoites().couleursDesRangs) === JSON.stringify((({u, d, c, m}) => ({u, d, c, m}))(COULEURS_NUM[Tableau.prefs().couleursNum || 'classique']))"
        ),
        "comme les colonnes du tableau",
    )
    await page.click("#dizainesAspectCouleurUnique")
    await page.wait_for_timeout(250)
    verifier(
        await page.evaluate(
            "styleBoites().couleursDesRangs === null && ['u','d','c','m'].every(r => couleurDuRang(styleBoites(), r) === styleBoites().couleur)"
        ),
        "une seule couleur",
    )
    await page.evaluate(
        "Tableau.regler(t => { t.maths.boitesStyle = {...STYLE_BOITES}; }); Panneaux.fermer('aspect'); Tableau.majNombre()"
    )
    await page.wait_for_timeout(300)


async def verifier_le_bouton_formes_et_couleurs(page):
    """Vérifie le bouton « Formes et couleurs » de la barre du tableau et les six représentations."""
    # ----- bouton « Formes et couleurs » dans la barre du tableau (mis en valeur par un dégradé doux) ; nouvelles représentations
    verifier(
        await page.evaluate(
            "getComputedStyle(document.querySelector('#boutonAspectNumeration')).backgroundImage.includes('gradient') && !getComputedStyle(document.querySelector('#boutonReglagesNumeration')).backgroundImage.includes('gradient')"
        ),
        "« Formes et couleurs » mis en valeur, pas « Réglages »",
    )
    await page.click("#boutonAspectNumeration")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("!!document.querySelector('#panneau-aspect')"),
        "« Formes et couleurs » ouvre le panneau Aspect des éléments",
    )
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#panneau-aspect [data-representation]')].map(b => b.dataset.representation)"
    )
    verifier(
        resultat == ["boite", "constellation", "barre", "buchettes", "perles", "monnaie"],
        f"six représentations : {resultat}",
    )
    resultat = await page.evaluate(
        "(() => { const g = document.querySelector('#panneau-aspect .dizainesAspectRepresentations').getBoundingClientRect(); return [...document.querySelectorAll('#panneau-aspect .dizainesAspectRepresentations .btn')].every(b => b.getBoundingClientRect().right <= g.right + 1); })()"
    )
    verifier(resultat, "les aperçus tiennent dans la grille du panneau")
    await page.evaluate("Tableau.poserNombre(34)")
    await page.wait_for_timeout(200)
    for rep, sens, attendu in (
        ("buchettes", "v", "fagot debout"),
        ("perles", "h", "tige couchée"),
        ("monnaie", "h", "billet"),
    ):
        await page.click(f"#panneau-aspect [data-representation={rep}]")
        await page.wait_for_timeout(350)
        resultat = await page.evaluate(
            "[styleBoites().repr, styleBoites().sens, document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').length, document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').length, (() => { const q = document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').getBoundingClientRect(); return q.width > 0 && q.height > 0 ? +(q.width / q.height).toFixed(2) : 0; })()]"
        )
        verifier(resultat[:4] == [rep, sens, 3, 4] and resultat[4] > 0, f"{rep} : {resultat}")
        verifier((resultat[4] < 1) == (rep == "buchettes"), f"{rep} : {attendu} (largeur / hauteur {resultat[4]})")
    verifier(
        await page.evaluate(
            "document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=d] image')?.getAttribute('href')?.startsWith('blob:') && document.querySelector('#surfaceDuTableau .pieceManipulable[data-rang-piece=u] image')?.getAttribute('href') === ImgMonnaie.url('100')"
        ),
        "monnaie : images de l'outil Monnaie (adresses courtes)",
    )
    verifier(
        await page.evaluate(
            "!document.querySelector('#panneau-aspect .aspectCouleursParRang') && !document.querySelector('#panneau-aspect .groupeTroisBoutons')"
        ),
        "monnaie : vraies couleurs, pas de sens",
    )
    verifier(
        await page.evaluate(
            "dessinCentaine(styleBoites()).svg.includes(ImgMonnaie.url('10000')) && dessinMillier(styleBoites()).svg.includes('1 000 €')"
        ),
        "monnaie : billet de 100 €, liasse de 1 000 €",
    )
    await page.click("#panneau-aspect [data-representation=perles]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(
            "(() => { const s = dessinDiz(styleBoites(), 10, false).svg; return s.includes(styleBoites().couleur) && s.includes(styleBoites().couleur2) && s.includes('<line'); })()"
        ),
        "boulier : tige et perles 5 + 5",
    )
    await page.evaluate(
        "Tableau.regler(t => { t.maths.boitesStyle = {...STYLE_BOITES}; }); Panneaux.fermer('aspect'); Tableau.majNombre()"
    )
    await page.wait_for_timeout(300)


async def verifier_faire_un_paquet(page):
    """Vérifie « Faire un paquet » : palette des formes, forme libre par défaut."""
    # ----- « Faire un paquet » : palette des formes au-dessus de l'outil, forme libre par défaut ; un rectangle autour de 10 unités
    await page.evaluate("Tableau.regler(x => { delete x.maths.paquetForme; })")
    await page.evaluate(
        """Manip.ecrire(m => { m.items = Array.from({length:10}, (_, i) => ({id:'p' + i, rang:'u', x:.1 + (i % 5) * .05, y:.15 + Math.floor(i / 5) * .1})).concat([{id:'q', rang:'u', x:.7, y:.6}]); }); Manip.majTotal()"""
    )
    await page.wait_for_timeout(300)
    await page.click("#acPaquet")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('.dockDesTableaux .paletteDeManipulation [data-forme-paquet]')].map(b => [b.dataset.formePaquet, b.classList.contains('on')])"
    )
    verifier(
        resultat == [["libre", True], ["rect", False], ["ovale", False]],
        f"palette au-dessus de Faire un paquet : {resultat}",
    )
    await page.click(".dockDesTableaux .paletteDeManipulation [data-forme-paquet=rect]")
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("[Tableau.prefs().maths.paquetForme, Manip.formeSel()]") == ["rect", "libre"],
        "forme du paquet distincte de celle de la sélection de zone (restée en forme libre)",
    )
    boites = [await page.locator(f"#surfaceDuTableau .pieceManipulable[data-id=p{i}]").bounding_box() for i in (0, 9)]
    await page.mouse.move(boites[0]["x"] - 12, boites[0]["y"] - 12)
    await page.mouse.down()
    await page.mouse.move(boites[1]["x"] + boites[1]["width"] + 12, boites[1]["y"] + boites[1]["height"] + 12, steps=6)
    verifier(
        await page.evaluate(
            "(document.querySelector('#surfaceDuTableau .calqueLasso path')?.getAttribute('d') || '').split('L').length"
        )
        == 4,
        "le tracé du paquet est un rectangle (4 coins)",
    )
    await page.mouse.up()
    await page.wait_for_timeout(900)
    verifier(
        await page.evaluate("Manip.etat().items.map(i => i.rang).sort().join('')") == "du",
        f"rectangle autour de 10 unités : 1 dizaine (+1 unité restée) : {await page.evaluate('Manip.etat().items.map(i => i.rang).join()')}",
    )
    verifier(await page.evaluate("Tableau.nombre()") == 11, "le nombre ne change pas")
    if await page.evaluate("Manip.mode === 'paquet'"):
        await page.click("#acPaquet")
        await page.wait_for_timeout(200)


async def verifier_les_niveaux_ce1_et_ce2(page, errs, navigateur):
    """Vérifie qu'au CE1 et au CE2 centaines et milliers tiennent dans la zone de manipulation."""
    # CE1 et CE2 : en manipulation, centaines et milliers tiennent dans la zone
    for niv, n in (("c", 999), ("m", 9999)):
        await page.evaluate(f"document.querySelector('#vueDesTableaux .boutonsSegmentes [data-niv={niv}]').click()")
        await page.wait_for_timeout(500)
        await page.evaluate(f"Tableau.poserNombre({n})")
        await page.wait_for_timeout(200)
        resultat = await page.evaluate(
            """(() => { const z = document.querySelector('#surfaceDuTableau .tableauNumerationZone').getBoundingClientRect(); const it = [...document.querySelectorAll('#surfaceDuTableau .pieceManipulable')].map(e => e.getBoundingClientRect());
        return [it.length, it.every(b => b.right <= z.right + 4 && b.bottom <= z.bottom + 4 && b.left >= z.left - 4 && b.top >= z.top - 4)]; })()"""
        )
        verifier(resultat[0] > 0 and resultat[1], f"niveau {niv} : éléments dans la zone {resultat}")
    await page.screenshot(path="numeration-ce2.png")
    # outil Tableau de numération, mode Matériel : « 10 font 1 » et « 1 font 10 » animés (16 novembre 2026)
    await page.evaluate(
        "Numeration.regler(q => { q.niveau = 'CE1'; q.mode = 'materiel'; q.ent = {...q.ent, CE1:4}; }); Numeration.ouvrir()"
    )
    await page.wait_for_timeout(800)
    await page.evaluate("Numeration.compteurs = [0, 0, 2, 13]; Numeration.rendreMateriel()")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        """(() => { const g = document.querySelector('.numerationPile td[data-colonne-pile="3"] g[data-bloc-numero="12"]'); document.querySelector('.numerationEchange [data-groupe-dix="3"]').click();
      return [!!g, document.querySelectorAll('.numerationCopieVolante').length, Numeration.compteurs.join(','), document.querySelector('.numerationPile td[data-colonne-pile="2"] g[data-bloc-numero="2"]')?.style.opacity]; })()"""
    )
    verifier(
        resultat == [True, 10, "0,0,3,3", "0"],
        f"outil : 10 cubes qui filent vers la 3e barre, cachée pendant le trajet {resultat}",
    )
    # fin réelle de l'animation (vers 0,9 s ; plus sous charge) : attendre que les copies soient retirées, 3 s au plus
    try:
        await page.wait_for_function("!document.querySelector('.numerationCopieVolante')", timeout=3000)
    except Exception:
        pass
    await page.wait_for_timeout(250)
    resultat = await page.evaluate(
        "[document.querySelectorAll('.numerationCopieVolante').length, [...document.querySelectorAll('.numerationPile g[data-bloc-numero]')].every(g => getComputedStyle(g).opacity === '1')]"
    )
    verifier(resultat == [0, True], f"outil : fin du groupement {resultat}")
    resultat = await page.evaluate(
        """(() => { document.querySelector('.numerationEchange [data-colonne-a-casser="2"]').click(); return [document.querySelectorAll('.numerationCopieVolante').length, Numeration.compteurs.join(',')]; })()"""
    )
    verifier(resultat == [11, "0,0,2,13"], f"outil : barre cassée, sa copie et 10 cubes qui sortent {resultat}")
    try:
        await page.wait_for_function("!document.querySelector('.numerationCopieVolante')", timeout=3000)
    except Exception:
        pass
    await page.wait_for_timeout(250)
    resultat = await page.evaluate(
        "[document.querySelectorAll('.numerationCopieVolante').length, [...document.querySelectorAll('.numerationPile g[data-bloc-numero]')].every(g => getComputedStyle(g).opacity === '1')]"
    )
    verifier(resultat == [0, True], f"outil : fin de la casse {resultat}")
    resultat = await page.evaluate(
        "[1, 2, 3].every(k => { const P = Numeration.places(k); return P.pts.length === 10 && P.pts.every(([x, y]) => x > 0 && x < 1 && y > 0 && y < 1); })"
    )
    verifier(resultat, "outil : places des 10 blocs dans la barre, la plaque et le gros cube")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios de la Numération."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(ADRESSE + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await verifier_les_libelles_et_les_couleurs(page)
        await verifier_le_clic_sur_la_bande(page)
        await verifier_la_saisie_dans_le_tableau(page)
        await verifier_le_nombre_mystere(page)
        await verifier_le_changement_de_niveau(page)
        compter_pieces = await verifier_le_deplacement_et_les_unites(page)
        boite_tapis, tracer = await verifier_le_paquet_de_dix(page, compter_pieces)
        await verifier_le_trace_autour_de_rien(page, tracer, boite_tapis, compter_pieces)
        await verifier_l_outil_casser(page, compter_pieces)
        avant = await verifier_couleurs_forme_et_sens(page)
        await verifier_une_seule_couleur(page, avant, compter_pieces)
        boite_tapis = await verifier_la_selection_sans_outil(page)
        await verifier_le_clic_sur_la_selection(page, boite_tapis)
        (
            forme,
            boite_a,
            boite_k,
            centre_a_x,
            centre_a_y,
            centre_b_x,
            centre_b_y,
        ) = await verifier_les_formes_de_selection(page)
        tracer = await verifier_le_cadre_partant_de_k(boite_k, centre_b_x, centre_b_y, page, forme)
        await verifier_la_forme_libre(page, forme, boite_a, tracer, (centre_a_x, centre_a_y), (centre_b_x, centre_b_y))
        await verifier_le_zoom(page)
        await verifier_les_couleurs_de_chaque_rang(page)
        await verifier_le_bouton_formes_et_couleurs(page)
        await verifier_faire_un_paquet(page)
        await verifier_les_niveaux_ce1_et_ce2(page, errs, navigateur)


asyncio.run(main())
