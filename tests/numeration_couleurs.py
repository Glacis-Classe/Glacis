"""Tableaux › Numération, couleurs gardées dans les paquets : 8 unités orange et 2
rouges font une dizaine de 8 cases orange puis 2 rouges (ordre de lecture) ; « Casser » rend à chaque unité sa couleur et
refaire le paquet redonne la même dizaine ; dix dizaines de couleurs font une centaine rayée (une dizaine par rangée),
dix centaines un millier ; outil « Colorier » du dock (clic, zone tracée, couleur choisie pour une sélection, « D'origine ») ;
réglage « Un paquet garde les couleurs de ses éléments » (décoché : la couleur du rang, comme avant) ; pas d'outil pour la
monnaie ; animation du paquet sans erreur."""

import asyncio, re
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ORANGE, ROUGE, VERT, BLEU = "#e0761e", "#d23b3b", "#2a8f51", "#2f6fd6"


async def ouvrir(navigateur, reduit=True):
    """Ouvre la Numération en manipulation et rend l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(
        viewport={"width": 1600, "height": 900}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(900)
    await page.evaluate(
        "const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); Tableau.regler(x => { x.type = 'maths'; x.maths.boitesStyle = {repr:'boite', sens:'h', cinq:true}; }); Tableau.ouvrir(); 0"
    )
    await page.wait_for_timeout(600)
    return page, errs


# poser des éléments : [(r, x, y, extra)] ; renvoie leurs identifiants
POSER = """(l) => { const ids = []; Manip.ecrire(m => { m.items = l.map(([r, x, y, e], i) => { const id = 'e' + i; ids.push(id); return {id, rang: r, x, y, ...(e || {})}; }); });
  Manip.majTotal(); Tableau.rendre(); return ids; }"""
FILLS = """(id) => { const e = document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"] svg`); return e ? e.outerHTML : ''; }"""


def couleurs_jetons(svg):
    """Rend les couleurs des ronds d'un dessin, sans le blanc."""
    return [
        couleur
        for couleur in re.findall(r'<circle[^>]*fill="(#[0-9a-fA-F]{6})"', svg)
        if couleur.lower() != "#ffffff" and couleur.lower() != "#fff"
    ]


async def verifier_un_paquet_de_deux_couleurs(poser, evaluer_js, page):
    """Vérifie qu'un paquet de 10 unités (8 orange, 2 rouges) garde ses couleurs."""
    # ---------- 5 rouges et 10 orange ; on prend 8 orange (rangée du haut) et 2 rouges (rangée du dessous) ----------
    jetons = [["u", 0.03 + i * 0.04, 0.08, {"numero": i, "couleur": ORANGE}] for i in range(10)] + [
        ["u", 0.03 + i * 0.04, 0.3, {"numero": i, "couleur": ROUGE}] for i in range(5)
    ]
    ids = await poser(jetons)
    verifier(await evaluer_js("Tableau.nombre()") == 15, "15 unités posées")
    pris = ids[2:10] + ids[10:12]
    await evaluer_js("(l) => { Manip.choisis = new Set(l); Manip.choisir('paquet'); }", pris)
    await page.wait_for_timeout(300)
    elements = await evaluer_js("Manip.etat().items")
    dizaines = [i for i in elements if i["rang"] == "d"]
    verifier(
        len(dizaines) == 1 and len(elements) == 6,
        f"un paquet fait de 10 unités : {len(dizaines)} dizaine(s), {len(elements)} éléments",
    )
    verifier(
        dizaines and dizaines[0].get("couleurs") == [ORANGE] * 8 + [ROUGE] * 2,
        f"la dizaine garde 8 orange puis 2 rouges : {dizaines and dizaines[0].get('cs')}",
    )
    svg = await evaluer_js(FILLS, dizaines[0]["id"]) if dizaines else ""
    verifier(
        couleurs_jetons(svg) == [ORANGE] * 8 + [ROUGE] * 2,
        f"dessin : 8 jetons orange puis 2 rouges dans la boîte : {couleurs_jetons(svg)}",
    )
    restes = sorted((i.get("couleur") for i in elements if i["rang"] == "u"))
    verifier(restes == sorted([ORANGE, ORANGE, ROUGE, ROUGE, ROUGE]), f"il reste 2 orange et 3 rouges : {restes}")

    # ---------- Casser rend les couleurs ; refaire le paquet redonne la même dizaine ----------
    await evaluer_js(
        "(id) => { Manip.casser(Manip.etat().items.find(i => i.id === id), document.querySelector('#surfaceDuTableau .tableauNumerationZone')); }",
        dizaines[0]["id"],
    )
    await page.wait_for_timeout(300)
    elements_apres = await evaluer_js("Manip.etat().items")
    nouv = [i for i in elements_apres if i["id"] not in ids]
    verifier(
        len(nouv) == 10
        and [i.get("couleur") for i in sorted(nouv, key=lambda i: i["numero"])] == [ORANGE] * 8 + [ROUGE] * 2,
        f"Casser : chaque unité reprend sa couleur à sa place : {[(i.get('numero'), i.get('couleur')) for i in nouv]}",
    )
    await evaluer_js("(l) => { Manip.choisis = new Set(l); Manip.choisir('paquet'); }", [i["id"] for i in nouv])
    await page.wait_for_timeout(300)
    dizaines_apres = [i for i in await evaluer_js("Manip.etat().items") if i["rang"] == "d"]
    verifier(
        dizaines_apres and dizaines_apres[0].get("couleurs") == [ORANGE] * 8 + [ROUGE] * 2,
        f"refaire le paquet : la même dizaine : {dizaines_apres and dizaines_apres[0].get('cs')}",
    )


async def verifier_la_centaine_rayee(evaluer_js, poser, page):
    """Vérifie que dix dizaines de couleurs font une centaine rayée, et qu'on peut la casser."""
    # ---------- dix dizaines de couleurs → une centaine rayée ; casser la centaine ----------
    COUL = await evaluer_js("COULEURS_BOITES")
    jetons = [
        ["d", 0.05, 0.02 + i * 0.07, {"couleurs": COUL[i % 8] if i != 9 else [ORANGE] * 5 + [BLEU] * 5}]
        for i in range(10)
    ]
    ids = await poser(jetons)
    await evaluer_js("(l) => { Manip.choisis = new Set(l); Manip.choisir('paquet'); }", ids)
    await page.wait_for_timeout(300)
    centaines = [i for i in await evaluer_js("Manip.etat().items") if i["rang"] == "c"]
    attendu = [COUL[i % 8] for i in range(9)] + [[ORANGE] * 5 + [BLEU] * 5]
    verifier(
        centaines and centaines[0].get("couleurs") == attendu,
        f"la centaine garde une dizaine par rangée, de haut en bas : {centaines and centaines[0].get('cs')}",
    )
    svg = await evaluer_js(FILLS, centaines[0]["id"]) if centaines else ""
    verifier(
        all(x in svg for x in COUL[:8])
        and 'y="91" width="50" height="10" fill="#e0761e"' in svg
        and 'x="51" y="91" width="50" height="10" fill="#2f6fd6"' in svg,
        "dessin de la plaque : rangées de couleurs, dernière rangée 5 orange et 5 bleues",
    )
    await evaluer_js(
        "(id) => { Manip.casser(Manip.etat().items.find(i => i.id === id), document.querySelector('#surfaceDuTableau .tableauNumerationZone')); }",
        centaines[0]["id"],
    )
    await page.wait_for_timeout(300)
    couleurs_dizaines = [i.get("couleurs") for i in await evaluer_js("Manip.etat().items") if i["rang"] == "d"]
    verifier(
        sorted(map(str, couleurs_dizaines)) == sorted(map(str, attendu)),
        f"casser la centaine : chaque dizaine reprend ses couleurs : {couleurs_dizaines}",
    )
    return COUL


async def verifier_le_millier(evaluer_js, COUL, poser, page):
    """Vérifie que dix centaines font un millier qui garde ses couches."""
    # ---------- dix centaines → un millier ----------
    await evaluer_js(
        "Tableau.regler(x => { const p = Store.get('prefs'); p.numeration = {...reglagesNumeration(), rang:'m'}; Store.set('prefs', p); }), 0"
    )
    jetons = [["c", 0.02 + (i % 5) * 0.15, 0.05 + (i // 5) * 0.3, {"couleurs": COUL[i % 8]}] for i in range(10)]
    ids = await poser(jetons)
    await evaluer_js("(l) => { Manip.choisis = new Set(l); Manip.choisir('paquet'); }", ids)
    await page.wait_for_timeout(300)
    milliers = [i for i in await evaluer_js("Manip.etat().items") if i["rang"] == "m"]
    verifier(
        milliers and milliers[0].get("couleurs") == [COUL[i % 8] for i in range(10)],
        f"le millier garde ses couches dans l'ordre de lecture : {milliers and milliers[0].get('cs')}",
    )
    svg = await evaluer_js(FILLS, milliers[0]["id"]) if milliers else ""
    verifier(all(x in svg for x in COUL[:8]), "dessin du gros cube : les couleurs des couches")

    # ---------- outil Colorier ----------
    await evaluer_js(
        "const p = Store.get('prefs'); p.numeration = {...reglagesNumeration(), rang:'d'}; Store.set('prefs', p); 0"
    )
    ids = await poser([["u", 0.05 + i * 0.05, 0.1, {"k": i}] for i in range(10)] + [["d", 0.1, 0.5, {}]])
    await evaluer_js("Manip.choisis.clear(); Manip.choisir('colorier')")
    await page.wait_for_timeout(300)
    resultat = await evaluer_js(
        "[!!document.querySelector('#acColorier.on'), document.querySelectorAll('.paletteDuPinceau [data-pinceau-couleur]').length, document.querySelector('#surfaceDuTableau .manipulationTapis').dataset.outilManipulation === 'colorier']"
    )
    verifier(resultat == [True, 9, True], f"outil pris, palette de 8 couleurs et « D'origine » : {resultat}")
    await page.click(f'.paletteDuPinceau [data-pinceau-couleur="{VERT}"]')
    await page.wait_for_timeout(200)
    boite = await page.locator(f'#surfaceDuTableau .pieceManipulable[data-id="{ids[0]}"]').bounding_box()
    await page.mouse.click(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await page.wait_for_timeout(200)
    elements = {i["id"]: i for i in await evaluer_js("Manip.etat().items")}
    verifier(
        elements[ids[0]].get("couleur") == VERT and "couleur" not in elements[ids[1]],
        f"un clic colorie un élément : {elements[ids[0]]}",
    )
    verifier(VERT in couleurs_jetons(await evaluer_js(FILLS, ids[0])), "son dessin change tout de suite")
    return ids


async def verifier_le_coloriage_en_glissant(page, ids, evaluer_js):
    """Vérifie qu'en glissant sur trois unités chaque élément touché est colorié."""
    # glisser sur trois unités
    boite_2, boite_4 = [
        await page.locator(f'#surfaceDuTableau .pieceManipulable[data-id="{ids[k]}"]').bounding_box() for k in (2, 4)
    ]
    await page.mouse.move(boite_2["x"] + boite_2["width"] / 2, boite_2["y"] + boite_2["height"] / 2)
    await page.mouse.down()
    await page.mouse.move(boite_4["x"] + boite_4["width"] / 2, boite_4["y"] + boite_4["height"] / 2, steps=12)
    await page.mouse.up()
    await page.wait_for_timeout(200)
    elements = {i["id"]: i for i in await evaluer_js("Manip.etat().items")}
    verifier(
        [elements[ids[k]].get("couleur") for k in (2, 3, 4)] == [VERT] * 3,
        f"en glissant, chaque élément touché est colorié : {[elements[ids[k]].get('couleur') for k in (2, 3, 4)]}",
    )
    # zone tracée dans le vide autour des unités 6 à 9
    boite_6, boite_9 = [
        await page.locator(f'#surfaceDuTableau .pieceManipulable[data-id="{ids[k]}"]').bounding_box() for k in (6, 9)
    ]
    await page.click(f'.paletteDuPinceau [data-pinceau-couleur="{BLEU}"]')
    await page.wait_for_timeout(150)
    await page.mouse.move(boite_6["x"] - 6, boite_6["y"] - 30)
    await page.mouse.down()
    await page.mouse.move(boite_9["x"] + boite_9["width"] + 6, boite_9["y"] + boite_9["height"] + 8, steps=10)
    await page.mouse.up()
    await page.wait_for_timeout(200)
    elements = {i["id"]: i for i in await evaluer_js("Manip.etat().items")}
    verifier(
        [elements[ids[k]].get("couleur") for k in (6, 7, 8, 9)] == [BLEU] * 4 and "couleur" not in elements[ids[5]],
        f"une zone tracée colorie les éléments dedans : {[elements[ids[k]].get('couleur') for k in range(10)]}",
    )


async def verifier_une_dizaine_coloriee(page, ids, evaluer_js):
    """Vérifie qu'une dizaine coloriée a toutes ses cases de la même couleur."""
    # une dizaine coloriée : toutes ses cases
    boite_dizaine = await page.locator(f'#surfaceDuTableau .pieceManipulable[data-id="{ids[10]}"]').bounding_box()
    await page.mouse.click(
        boite_dizaine["x"] + boite_dizaine["width"] / 2, boite_dizaine["y"] + boite_dizaine["height"] / 2
    )
    await page.wait_for_timeout(200)
    elements = {i["id"]: i for i in await evaluer_js("Manip.etat().items")}
    verifier(
        elements[ids[10]].get("couleurs") == BLEU and couleurs_jetons(await evaluer_js(FILLS, ids[10])) == [BLEU] * 10,
        f"une dizaine coloriée : ses 10 cases : {elements[ids[10]].get('cs')}",
    )
    # « D'origine »
    await page.click('.paletteDuPinceau [data-pinceau-couleur=""]')
    await page.wait_for_timeout(150)
    await page.mouse.click(
        boite_dizaine["x"] + boite_dizaine["width"] / 2, boite_dizaine["y"] + boite_dizaine["height"] / 2
    )
    await page.wait_for_timeout(200)
    elements = {i["id"]: i for i in await evaluer_js("Manip.etat().items")}
    verifier("couleurs" not in elements[ids[10]], "« D'origine » : la dizaine reprend la couleur de son rang")
    # une sélection, puis une couleur de la palette
    await evaluer_js("Manip.choisir('colorier')")
    await page.wait_for_timeout(150)  # pose l'outil
    await evaluer_js("(l) => { Manip.choisis = new Set(l); Manip.choisir('colorier'); }", [ids[5], ids[1]])
    await page.wait_for_timeout(250)
    verifier(await evaluer_js("Manip.choisis.size") == 2, "« Colorier » garde la sélection")
    await page.click(f'.paletteDuPinceau [data-pinceau-couleur="{ROUGE}"]')
    await page.wait_for_timeout(200)
    elements = {i["id"]: i for i in await evaluer_js("Manip.etat().items")}
    verifier(
        elements[ids[5]].get("couleur") == ROUGE
        and elements[ids[1]].get("couleur") == ROUGE
        and await evaluer_js("Manip.choisis.size") == 0,
        "une couleur choisie colorie la sélection",
    )
    return boite_dizaine


async def verifier_pas_de_double_clic_qui_casse(page, boite_dizaine, evaluer_js, ids, poser):
    """Vérifie qu'un double-clic avec « Colorier » ne casse pas la dizaine."""
    # pas de double-clic qui casse pendant qu'on colorie
    await page.mouse.dblclick(
        boite_dizaine["x"] + boite_dizaine["width"] / 2, boite_dizaine["y"] + boite_dizaine["height"] / 2
    )
    await page.wait_for_timeout(250)
    verifier(
        any(i["id"] == ids[10] for i in await evaluer_js("Manip.etat().items")),
        "un double-clic avec « Colorier » ne casse pas la dizaine",
    )
    await evaluer_js("Manip.choisir('colorier')")
    await page.wait_for_timeout(150)
    verifier(
        not await evaluer_js("!!document.querySelector('.paletteDuPinceau')"), "l'outil posé, la palette disparaît"
    )

    # ---------- réglage décoché : le paquet prend la couleur de son rang ----------
    await evaluer_js("ReglagesNum.ouvrir()")
    await page.wait_for_timeout(400)
    verifier(
        await evaluer_js("!!document.querySelector('#panneau-numR [data-garder]:checked')"),
        "réglage « Un paquet garde les couleurs » coché par défaut",
    )
    await page.click("#panneau-numR [data-garder]")
    await page.wait_for_timeout(200)
    verifier(await evaluer_js("Tableau.prefs().maths.garderCouleurs") is False, "réglage décoché enregistré")
    await evaluer_js("Panneaux.fermer('numR')")
    ids = await poser([["u", 0.05 + i * 0.05, 0.1, {"numero": i, "couleur": ORANGE}] for i in range(10)])
    await evaluer_js("(l) => { Manip.choisis = new Set(l); Manip.choisir('paquet'); }", ids)
    await page.wait_for_timeout(300)
    dizaines = [i for i in await evaluer_js("Manip.etat().items") if i["rang"] == "d"]
    verifier(dizaines and "couleurs" not in dizaines[0], f"décoché : une dizaine ordinaire : {dizaines}")
    await evaluer_js("Tableau.regler(x => { x.maths.garderCouleurs = true; }), 0")


async def verifier_la_monnaie(evaluer_js, page, poser, errs, navigateur):
    """Vérifie que la monnaie n'a pas d'outil Colorier et que les erreurs JS sont vides."""
    # ---------- monnaie : pas d'outil Colorier ----------
    await evaluer_js(
        "Tableau.regler(x => { x.maths.boitesStyle = {...x.maths.boitesStyle, repr:'monnaie'}; }); Tableau.rendre(); 0"
    )
    await page.wait_for_timeout(300)
    verifier(not await evaluer_js("!!document.querySelector('#acColorier')"), "monnaie : pas d'outil Colorier")
    await evaluer_js(
        "Tableau.regler(x => { x.maths.boitesStyle = {...x.maths.boitesStyle, repr:'barre', sens:'h'}; }); Tableau.rendre(); 0"
    )
    await page.wait_for_timeout(300)
    # barre couchée : cubes de couleurs (faces une par cube)
    ids = await poser([["d", 0.1, 0.2, {"couleurs": [ORANGE] * 3 + [VERT] * 7}]])
    svg = await evaluer_js(FILLS, ids[0])
    verifier(
        svg.count(f'fill="{ORANGE}"') >= 6 and svg.count(f'fill="{VERT}"') >= 14,
        "barre de dix : chaque cube et ses faces à sa couleur",
    )
    await page.screenshot(path="numeration-couleurs.png")
    verifier(not errs, f"erreurs JS : {errs}")

    # ---------- avec l'animation : le paquet garde ses couleurs, sans erreur ----------
    pg2, errs2 = await ouvrir(navigateur, reduit=False)
    ids = await pg2.evaluate(
        POSER,
        [["u", 0.03 + i * 0.04, 0.1, {"numero": i, "couleur": ORANGE if i < 7 else ROUGE}] for i in range(10)],
    )
    await pg2.wait_for_timeout(300)
    # durcissement du 21 novembre 2026 : les copies en vol (.mnpG) ne vivent qu'un instant ; on ne les cherche plus à
    # l'écran après une pause, on demande au témoin (tests/temoin.js) si leur trajet a été lancé
    n = await pg2.evaluate("__temoin.repere()")
    await pg2.evaluate("(l) => { Manip.choisis = new Set(l); Manip.choisir('paquet'); }", ids)
    await pg2.wait_for_timeout(120)
    verifier(
        await pg2.evaluate(f"__temoin.depuis({n}).filter(a => a.el.classList.contains('manipulationFantome')).length")
        > 0,
        "les unités filent vers leurs places",
    )
    await pg2.wait_for_timeout(1200)
    dizaines = [i for i in await pg2.evaluate("Manip.etat().items") if i["rang"] == "d"]
    verifier(
        dizaines
        and dizaines[0].get("couleurs") == [ORANGE] * 7 + [ROUGE] * 3
        and await pg2.evaluate("document.querySelectorAll('.manipulationFantome').length") == 0,
        f"animation finie, dizaine aux bonnes couleurs : {dizaines}",
    )
    verifier(not errs2, f"erreurs JS (animation) : {errs2}")
    print("erreurs:", (errs + errs2) or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios des couleurs de la Numération."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, errs = await ouvrir(navigateur)
        q = page.evaluate

        async def poser(jetons):
            resultat = await q(POSER, jetons)
            await page.wait_for_timeout(300)
            return resultat

        await verifier_un_paquet_de_deux_couleurs(poser, q, page)
        COUL = await verifier_la_centaine_rayee(q, poser, page)
        ids = await verifier_le_millier(q, COUL, poser, page)
        await verifier_le_coloriage_en_glissant(page, ids, q)
        boite_dizaine = await verifier_une_dizaine_coloriee(page, ids, q)
        await verifier_pas_de_double_clic_qui_casse(page, boite_dizaine, q, ids, poser)
        await verifier_la_monnaie(q, page, poser, errs, navigateur)


asyncio.run(main())
