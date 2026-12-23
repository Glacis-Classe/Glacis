"""Balance à plateaux et Monnaie « vivantes » (17 novembre 2026, plan « outils vivants »), à la souris, animé puis en
mouvements réduits. Balance : fléau en ressort amorti (penche, dépasse, se pose), plateaux suspendus qui se balancent,
objet qui tombe et rebondit (le plateau s'enfonce), plateau plein qui se secoue, dessin construit une fois (rien n'est
réécrit pendant le mouvement), égalités inchangées. Monnaie : pièce ou billet qui tombe sur le tapis, « Échanger »
(10 identiques → 1 de valeur 10 fois plus grande, les 10 filent un à un), « Casser » et double clic (l'inverse), total
inchangé pendant l'échange, refus (secousse et message), centimes. Prénoms fictifs seulement (aucun élève ici)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, jusqua, vaut, verifier, ctr, glisser_points, passer_le_temps

ADRESSE = url()


async def glisser(page, depart, arrivee, pas=8):
    await glisser_points(page, depart, arrivee, pas)


# Regarder, un instant après un geste, si un mouvement est « encore en cours » dépend de la charge de la machine : le
# regard peut arriver après la fin. On demande donc au témoin (tests/temoin.js) si une animation a été LANCÉE depuis le
# geste (repère pris avant), on relève la balance à chaque image dessinée (SUIVRE), et on lui fait vivre d'un coup le
# temps qui la mène au repos (passer_le_temps).
REPERE = "__temoin.repere()"
SEC = "((s, n) => __temoin.vu(s, n, a => a.composite === 'add'))"  # une secousse (elle s'ajoute à la transformation)
# à chaque image : l'angle du fléau, l'enfoncement et le balancement du plateau de gauche, les objets en train de tomber
SUIVRE = """(() => {
  const dessiner = Balance.dessiner, suivi = {angles: [], enfoncement: 0, balancement: 0, imagesDeChute: 0};
  Balance.dessiner = function () {
    dessiner.call(this);
    const {suspension, pendule} = this.ressortsPlateaux.gauche;
    suivi.angles.push(this.ressortFleau.x);
    suivi.enfoncement = Math.max(suivi.enfoncement, suspension.x);
    suivi.balancement = Math.max(suivi.balancement, Math.abs(pendule.x));
    if ([...this.gauche, ...this.droite].some(objet => objet.chute && objet.element?.hasAttribute('transform'))) suivi.imagesDeChute++;
  };
  window.__finirLeSuivi = () => { Balance.dessiner = dessiner; return suivi; };
})()"""


async def poser_la_balance(page):
    """La balance vit jusqu'à son repos ; le scénario note une erreur si elle bouge encore après 60 s de simulation."""
    verifier(await passer_le_temps(page, "[Balance]"), "la balance se pose (60 s de simulation au plus)")


async def controler_dessin_de_la_balance(page, reduit):
    """Le dessin de la balance est construit une fois : ses éléments restent les mêmes jusqu'à la fin."""
    anim = not reduit
    await page.evaluate(
        "Balance.gauche = []; Balance.droite = []; Balance.cote = 'gauche'; Balance.regler(x => { x.mode = 'masses'; x.totaux = true; }); Balance.ouvrir()"
    )
    await page.wait_for_timeout(600)
    boite_scene = await page.locator("#panneau-balance .balanceScene").bounding_box()
    plateau_gauche, plateau_droit = (
        (
            boite_scene["x"] + boite_scene["width"] * 0.25,
            boite_scene["y"] + boite_scene["height"] * 0.5,
        ),
        (
            boite_scene["x"] + boite_scene["width"] * 0.75,
            boite_scene["y"] + boite_scene["height"] * 0.5,
        ),
    )
    # le dessin est construit une fois : ces éléments restent les mêmes jusqu'à la fin
    await page.evaluate(
        "window.__bal = [Balance.elementsDom.fleau, Balance.elementsDom.plateaux.gauche, Balance.elementsDom.plateaux.droite, Balance.elementsDom.suspensions.gauche, Balance.elementsDom.objets.gauche, Balance.svg]"
    )
    verifier(
        await page.evaluate(
            "Balance.svg.querySelectorAll('.balanceFleauGroupe, .balancePlateauGroupe, .balanceObjets, .balanceAiguille').length"
        )
        == 6
        and await page.evaluate("Physique.anime(Balance) === false"),
        "dessin monté, rien ne bouge au repos",
    )
    # 100 g sur le plateau de gauche : il tombe, le fléau penche à gauche en dépassant un peu, se pose
    await page.evaluate(SUIVRE)
    await glisser(page, await ctr(page, '#panneau-balance .balanceJeton[data-balance-jeton="6"]'), plateau_gauche)
    verifier(await jusqua(page, "Balance.gauche.length === 1"), "objet lâché au-dessus du plateau de gauche : posé")
    await poser_la_balance(page)
    suivi = await page.evaluate("__finirLeSuivi()")
    fin = await page.evaluate(
        "[Balance.ressortFleau.x, Balance.ressortFleau.cible, Balance.ressortsPlateaux.gauche.pendule.x, Balance.ressortsPlateaux.gauche.suspension.x, Physique.anime(Balance), !!document.querySelector('.balanceObjet[transform]'), document.querySelector('.balanceFleauGroupe').getAttribute('transform')]"
    )
    verifier(
        fin[0] < -0.05 and abs(fin[0] - fin[1]) < 1e-9 and fin[2] == 0 and fin[3] == 0 and not fin[4] and not fin[5],
        f"posé : le fléau penche à gauche, tout est immobile {fin}",
    )
    if anim:
        verifier(
            min(suivi["angles"]) < fin[0] * 1.05,
            f"le fléau dépasse sa position d'équilibre {min(suivi['angles']):.3f} / {fin[0]:.3f}",
        )
        verifier(
            suivi["enfoncement"] > 1.5 and suivi["balancement"] > 1e-3 and suivi["imagesDeChute"] > 3,
            f"le plateau s'enfonce sous le choc, se balance ; l'objet est tombé puis a rebondi {suivi['enfoncement']:.2f} {suivi['balancement']:.4f} {suivi['imagesDeChute']}",
        )
    else:
        verifier(
            all(abs(angle) < 1e-9 or abs(angle - fin[0]) < 1e-9 for angle in suivi["angles"]),
            "mouvements réduits : le fléau prend sa place sans bouger",
        )
        verifier(
            suivi["enfoncement"] == 0 and suivi["imagesDeChute"] == 0, "mouvements réduits : ni enfoncement ni chute"
        )
    return anim, boite_scene, plateau_droit


async def controler_mouvement_de_la_balance(page, anim, boite_scene, plateau_droit):
    """Les plateaux bougent sans que le dessin soit réécrit (seulement des transformations)."""
    verifier(
        await page.evaluate("__bal.every(e => e.isConnected) && __bal[5] === document.querySelector('#balanceDessin')"),
        "les éléments du dessin n'ont pas été recréés",
    )
    verifier("gauche" in await page.locator("#balanceZoneMessage").inner_text(), "le plateau de gauche est plus lourd")
    # pendant le mouvement, le dessin n'est plus réécrit (seulement des transformations)
    await page.evaluate(
        "window.__m = 0; window.__o = new MutationObserver(r => { __m += r.filter(x => x.type === 'childList').length; }); __o.observe(Balance.svg, {childList:true, subtree:true})"
    )
    await glisser(page, await ctr(page, '#panneau-balance .balanceJeton[data-balance-jeton="3"]'), plateau_droit)
    await page.wait_for_timeout(700 if anim else 100)
    verifier(
        await page.evaluate("[Balance.droite.length, Balance.gauche.length]") == [1, 1], "10 g sur le plateau de droite"
    )
    mutations = await page.evaluate("__m")
    verifier(
        mutations <= 4,
        f"un seul rafraîchissement à l'ajout : objets et totaux des deux plateaux ({mutations} mutations)",
    )
    await page.evaluate(
        "__o.disconnect(); window.__m = 0; window.__o = new MutationObserver(r => { __m += r.filter(x => x.type === 'childList').length; }); __o.observe(Balance.svg, {childList:true, subtree:true})"
    )
    await page.wait_for_timeout(900 if anim else 100)
    verifier(await page.evaluate("__m") == 0, "pendant le mouvement : aucune réécriture du dessin")
    await page.evaluate("__o.disconnect()")
    # d'un plateau à l'autre : l'objet tombe sur l'autre plateau ; hors de la balance : retiré
    await page.evaluate(SUIVRE)
    await glisser(page, await ctr(page, '#panneau-balance .balanceObjet[data-cote="gauche"]'), plateau_droit)
    resultat = await vaut(page, "[Balance.gauche.length, Balance.droite.length]", [0, 2])
    await poser_la_balance(page)
    images_de_chute = (await page.evaluate("__finirLeSuivi()"))["imagesDeChute"]
    verifier(
        resultat == [0, 2] and (images_de_chute > 0) == anim,
        f"d'un plateau à l'autre, l'objet retombe {resultat} {images_de_chute}",
    )
    verifier(await page.evaluate("Balance.ressortFleau.x > .05"), "le fléau penche à droite")
    await glisser(
        page,
        await ctr(page, '#panneau-balance .balanceObjet[data-cote="droite"]'),
        (boite_scene["x"] + boite_scene["width"] / 2, boite_scene["y"] + boite_scene["height"] + 50),
    )
    await page.wait_for_timeout(100)
    verifier(await page.evaluate("Balance.droite.length") == 1, "hors de la balance : retiré")
    # clic sur la réserve, clic sur un objet posé, clavier
    await page.click('#panneau-balance .balanceJeton[data-balance-jeton="0"]')
    await page.wait_for_timeout(60)
    verifier(await page.evaluate("Balance.droite.length") == 2, "clic sur la réserve : dernier plateau utilisé")
    await page.click('#panneau-balance .balanceObjet[data-cote="droite"] rect >> nth=0', force=True)
    await page.wait_for_timeout(60)
    verifier(await page.evaluate("Balance.droite.length") == 1, "clic sur un objet posé : retiré")
    await page.locator('#panneau-balance .balanceJeton[data-balance-jeton="0"]').focus()
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(60)
    verifier(await page.evaluate("Balance.droite.length") == 2, "clavier : Entrée pose l'objet")


async def controler_plateau_plein(page, anim, plateau_droit):
    """Plateau plein : message et secousse de refus."""
    # plateau plein : message et secousse de refus
    await page.evaluate(
        "for (let i = 0; i < 12; i++) Balance.poser({type:'masse', valeur:1, etiquette:'1 g'}, 'droite')"
    )
    await page.wait_for_timeout(100)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    n = await page.evaluate(REPERE)
    await glisser(page, await ctr(page, '#panneau-balance .balanceJeton[data-balance-jeton="2"]'), plateau_droit)
    await page.wait_for_timeout(40)
    verifier(await page.evaluate("Balance.droite.length") == 14, "plateau plein : rien de plus")
    resultat = await page.evaluate(f"{SEC}('.balancePlateauGroupe[data-cote=\"droite\"] .balanceSuspension', {n})")
    verifier(resultat == anim, f"plateau plein : le plateau se secoue (animé seulement) {resultat}")
    verifier(
        "plein" in await page.evaluate("document.querySelector('.toast')?.textContent || ''"), "plateau plein : message"
    )
    # égalité : constat inchangé
    await page.evaluate(
        "Balance.regler(x => x.mode = 'nombres'); Balance.gauche = []; Balance.droite = []; Balance.construire(); Balance.poser({type:'nombre', valeur:5, etiquette:'5'}, 'gauche'); Balance.poser({type:'nombre', valeur:2, etiquette:'2'}, 'droite'); Balance.poser({type:'nombre', valeur:2, etiquette:'2'}, 'droite'); Balance.poser({type:'nombre', valeur:1, etiquette:'1'}, 'droite')"
    )
    await page.wait_for_timeout(60)
    texte = await page.locator("#balanceZoneMessage").inner_text()
    verifier(texte.startswith("Égalité : les deux côtés valent autant.") and "5 = 5" in texte, f"égalité : {texte}")
    await poser_la_balance(page)
    verifier(
        await page.evaluate("Math.abs(Balance.ressortFleau.x) < 1e-9"), "égalité : le fléau se pose à l'horizontale"
    )
    await page.evaluate(
        "Balance.regler(x => x.mode = 'masses'); Balance.gauche = []; Balance.droite = []; Panneaux.fermer('balance')"
    )
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("!Physique.anime(Balance)"), "fenêtre fermée : la boucle de la balance s'arrête")


async def balance(page, reduit):
    anim, boite_scene, plateau_droit = await controler_dessin_de_la_balance(page, reduit)
    await controler_mouvement_de_la_balance(page, anim, boite_scene, plateau_droit)
    await controler_plateau_plein(page, anim, plateau_droit)


async def controler_pieces_qui_tombent(page, reduit):
    """Une pièce lâchée sur le tapis tombe ; un clic sur la réserve la fait voler puis tomber."""
    anim = not reduit
    await page.evaluate(
        "Monnaie.regler(x => { x.centimes = false; x.grands = false; x.total = true; }); Monnaie.tapis = []; Monnaie.outil = null; Monnaie.note = ''; Monnaie.ouvrir()"
    )
    await page.wait_for_timeout(700)
    # une animation (autre qu'une secousse) a été lancée sur la pièce « id » depuis le repère n
    ANI = "((id, n) => { const e = Monnaie.elements.get(id); return !!e && __temoin.vu(e, n, a => a.composite !== 'add'); })"

    async def repere():
        return await page.evaluate(REPERE)

    TOT = "document.querySelector('#monnaieTotal').textContent.replace(/\\s/g, '')"
    # une pièce lâchée sur le tapis tombe ; un clic sur la réserve la fait voler et tomber
    boite_tapis = await page.locator("#tapisDeMonnaie").bounding_box()
    n = await repere()
    await glisser(
        page,
        await ctr(page, '.monnaieBoutonPiece[data-valeur-piece="100"]'),
        (boite_tapis["x"] + boite_tapis["width"] * 0.8, boite_tapis["y"] + boite_tapis["height"] * 0.6),
    )
    await page.wait_for_timeout(40)
    resultat = [
        await page.evaluate("Monnaie.tapis.length"),
        await page.evaluate(f"Monnaie.tapis[0] ? {ANI}(Monnaie.tapis[0].id, {n}) : null"),
    ]
    verifier(resultat == [1, anim], f"pièce lâchée : elle tombe sur le tapis (animé seulement) {resultat}")
    n = await repere()
    await page.click('.monnaieBoutonPiece[data-valeur-piece="1000"]')
    await page.wait_for_timeout(40)
    resultat = [
        await page.evaluate("Monnaie.tapis.length"),
        await page.evaluate(f"Monnaie.tapis[1] ? {ANI}(Monnaie.tapis[1].id, {n}) : null"),
    ]
    verifier(resultat == [2, anim], f"clic sur la réserve : le billet vole et tombe {resultat}")
    await page.wait_for_timeout(700 if anim else 50)
    # déplacer : la pièce retombe ; vers la réserve : retirée ; un clic : retiré
    n = await repere()
    await glisser(
        page,
        await ctr(page, "#tapisDeMonnaie .monnaiePiece >> nth=0"),
        (boite_tapis["x"] + boite_tapis["width"] * 0.5, boite_tapis["y"] + boite_tapis["height"] * 0.75),
    )
    await page.wait_for_timeout(40)
    resultat = [
        await page.evaluate(f"{ANI}(Monnaie.tapis.at(-1).id, {n})"),
        await page.evaluate("Monnaie.tapis.at(-1).valeur"),
    ]
    verifier(resultat == [anim, 100], f"pièce déplacée : elle retombe {resultat}")
    await glisser(
        page, await ctr(page, "#tapisDeMonnaie .monnaiePiece >> nth=0"), await ctr(page, "#monnaieReserveZone")
    )
    await page.wait_for_timeout(60)
    verifier(await page.evaluate("Monnaie.tapis.map(t => t.valeur).join()") == "100", "glissé vers la réserve : retiré")
    await page.evaluate("Monnaie.tapis = []; Monnaie.rendreTapis()")
    return repere, anim, TOT


async def controler_echange_de_pieces(repere, page, anim, TOT):
    """Échange : 10 pièces de 1 € contre 1 billet de 10 €, le total ne change pas."""
    # échange : 10 pièces de 1 € contre 1 billet de 10 €, le total ne change pas
    for _ in range(10):
        await page.evaluate("Monnaie.ajouter(100)")
    await page.evaluate("Monnaie.ajouter(200)")
    await page.wait_for_timeout(700 if anim else 50)
    avant = await page.evaluate(TOT)
    verifier(
        avant == "Surletapis:12€" and await page.evaluate("Monnaie.echangeables().join()") == "100",
        f"12 € sur le tapis, un échange est possible : {avant}",
    )
    verifier(
        await page.evaluate("document.querySelector('#monnaieEchanger').classList.contains('piecePrete')"),
        "le bouton Échanger se signale dès qu'il y a 10 identiques",
    )
    n = await repere()
    await page.click("#monnaieEchanger")
    await page.wait_for_timeout(60)
    # les copies qui filent : comptées par le témoin (un trajet = au moins 3 images clés sur une pièce marquée « vol »)
    resultat = await page.evaluate(
        f"[Monnaie.tapis.map(t => t.valeur).join(), new Set(__temoin.depuis({n}).filter(a => a.images >= 3 && a.el.classList.contains('monnaiePieceEnMouvement')).map(a => a.el)).size, Monnaie.total()]"
    )
    verifier(
        resultat == ["200,1000", 10 if anim else 0, 1200],
        f"échange : 10 pièces de 1 € → 1 billet de 10 €, total inchangé, 10 copies qui filent chacune avec son petit saut (animé) {resultat}",
    )
    if anim:
        for _ in range(5):
            verifier(
                await page.evaluate("Monnaie.total() === 1200") and await page.evaluate(TOT) == avant,
                "le total ne change pas pendant l'échange",
            )
            await page.wait_for_timeout(90)
        await page.wait_for_timeout(700)
    resultat = await vaut(
        page,
        "[document.querySelectorAll('#tapisDeMonnaie .monnaiePiece.monnaiePieceEnMouvement').length, document.querySelectorAll('#tapisDeMonnaie .monnaiePiece').length]",
        [0, 2],
    )
    verifier(resultat == [0, 2], f"après l'échange : 2 éléments sur le tapis {resultat}")
    texte = await page.locator("#monnaieMessageZone").inner_text()
    verifier(
        "10 pièces de 1 €" in texte and "1 billet de 10 €" in texte and "Le total ne change pas : 12 €" in texte,
        f"phrase d'échange : {texte}",
    )
    verifier(
        await page.evaluate("document.querySelector('#tapisDeMonnaie .monnaiePiece:last-child')?.style.opacity || ''")
        == "",
        "le billet est visible",
    )


async def controler_casser_un_billet(repere, page, anim):
    """Casser : le billet de 10 € redevient 10 pièces de 1 €."""
    # casser : le billet de 10 € redevient 10 pièces de 1 € (seul élément cassable : tout de suite)
    await page.click("#monnaieCasser")
    await page.wait_for_timeout(60)
    resultat = await page.evaluate("[Monnaie.tapis.map(t => t.valeur).sort((a, b) => a - b).join(), Monnaie.total()]")
    verifier(
        resultat == ["100,100,100,100,100,100,100,100,100,100,200", 1200],
        f"casse : 1 billet → 10 pièces, total inchangé {resultat}",
    )
    await page.wait_for_timeout(900 if anim else 50)
    verifier(
        await page.evaluate("document.querySelectorAll('#tapisDeMonnaie .monnaiePiece').length") == 11
        and "vaut autant" in await page.locator("#monnaieMessageZone").inner_text(),
        "casse : 11 éléments, phrase",
    )
    # refus : 7 pièces seulement
    await page.evaluate(
        "Monnaie.tapis = Monnaie.tapis.filter(t => t.valeur === 100).slice(0, 7); Monnaie.rendreTapis()"
    )
    await page.click("#monnaieEchanger")
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("Monnaie.outil") == "echange" and await page.evaluate("Monnaie.tapis.length") == 7,
        "aucun échange possible : l'outil attend",
    )
    n = await repere()
    await page.click("#tapisDeMonnaie .monnaiePiece >> nth=-1")
    await page.wait_for_timeout(40)
    texte = await page.locator("#monnaieMessageZone").inner_text()
    verifier(
        "Il faut 10 pièces de 1 € pour faire 1 billet de 10 €" in texte
        and "il y en a 7" in texte
        and await page.evaluate("Monnaie.tapis.length") == 7,
        f"refus : moins de 10 : {texte}",
    )
    verifier(
        await page.evaluate(f"{SEC}('#tapisDeMonnaie', {n})") == anim,
        "refus : les pièces se secouent (animé seulement)",
    )
    await page.click("#monnaieEchanger")
    verifier(await page.evaluate("Monnaie.outil") is None, "le bouton Échanger relâché")
    # refus : pas de valeur dix fois plus grande (10 billets de 100 €)
    await page.evaluate(
        "Monnaie.tapis = []; Monnaie.rendreTapis(); for (let i = 0; i < 10; i++) Monnaie.ajouter(10000)"
    )
    await page.wait_for_timeout(100)
    await page.click("#monnaieEchanger")
    await page.click("#tapisDeMonnaie .monnaiePiece >> nth=-1")
    await page.wait_for_timeout(40)
    texte = await page.locator("#monnaieMessageZone").inner_text()
    verifier(
        "pas de pièce ou de billet de 1000 €" in texte and await page.evaluate("Monnaie.tapis.length") == 10,
        f"refus : rien de plus grand que 100 € : {texte}",
    )
    await page.click("#monnaieEchanger")


async def controler_refus_de_casser(page, anim):
    """Refus : rien à casser pour une pièce de 1 €, puis double clic sur un billet de 10 €."""
    # refus : rien à casser (pièce de 1 € sans les centimes), puis double clic sur un billet de 10 €
    await page.evaluate("Monnaie.tapis = []; Monnaie.rendreTapis(); Monnaie.ajouter(100)")
    await page.wait_for_timeout(60)
    await page.click("#monnaieCasser")
    await page.click("#tapisDeMonnaie .monnaiePiece >> nth=0")
    await page.wait_for_timeout(40)
    texte = await page.locator("#monnaieMessageZone").inner_text()
    verifier(
        "cochez « centimes »" in texte and await page.evaluate("Monnaie.tapis.length") == 1,
        f"refus : casser 1 € demande les centimes : {texte}",
    )
    await page.click("#monnaieCasser")
    await page.evaluate("Monnaie.tapis = []; Monnaie.rendreTapis(); Monnaie.ajouter(1000)")
    await page.wait_for_timeout(700 if anim else 60)
    centre = await ctr(page, "#tapisDeMonnaie .monnaiePiece >> nth=0")
    await page.mouse.click(*centre)
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("Monnaie.tapis.length") == 0,
        "un clic sur un billet de 10 € : retiré (après l'attente d'un second clic)",
    )
    await page.evaluate("Monnaie.ajouter(1000)")
    await page.wait_for_timeout(700 if anim else 60)
    centre = await ctr(page, "#tapisDeMonnaie .monnaiePiece >> nth=0")
    # double clic envoyé d'un seul geste : deux clics séparés par une pause dépassaient, sur une machine chargée, les
    # 320 ms pendant lesquels Monnaie attend le second clic (le billet était alors retiré au lieu d'être cassé)
    await page.mouse.dblclick(*centre)
    await page.wait_for_timeout(60)
    resultat = await page.evaluate("Monnaie.tapis.map(t => t.valeur).join()")
    verifier(
        resultat == ",".join(["100"] * 10), f"double clic : le billet de 10 € se casse en 10 pièces de 1 € ({resultat})"
    )
    await page.wait_for_timeout(800 if anim else 50)


async def controler_centimes(page, anim):
    """Centimes : 10 pièces de 10 c contre 1 pièce de 1 €, total inchangé."""
    # centimes : 10 pièces de 10 c contre 1 pièce de 1 €, total inchangé
    await page.evaluate("Monnaie.tapis = []; Monnaie.rendreTapis()")
    await page.click("#panneau-monnaie .boutonReglagesPanneau")  # les centimes sont dans le tiroir ⚙
    await page.check("#monnaieCentimes")
    await page.click("#panneau-monnaie .boutonReglagesPanneau")
    await page.wait_for_timeout(200)
    for _ in range(10):
        await page.evaluate("Monnaie.ajouter(10)")
    await page.wait_for_timeout(400)
    await page.click("#monnaieEchanger")
    await page.wait_for_timeout(1000 if anim else 60)
    verifier(
        await page.evaluate("Monnaie.tapis.map(t => t.valeur).join()") == "100"
        and await page.evaluate("Monnaie.total()") == 100,
        "10 pièces de 10 c → 1 pièce de 1 €",
    )
    await page.click("#monnaieCasser")
    await page.wait_for_timeout(1000 if anim else 60)
    verifier(
        await page.evaluate("Monnaie.tapis.map(t => t.valeur).join()") == ",".join(["10"] * 10),
        "1 € cassé en 10 pièces de 10 c (centimes cochés)",
    )
    # solution : les pièces tombent l'une après l'autre
    await page.evaluate("Monnaie.prix = 4700; Monnaie.construire()")
    await page.click("#monnaieSolution")
    await page.wait_for_timeout(1400 if anim else 100)
    verifier(await page.evaluate("Monnaie.total()") == 4700, "solution : 47 € posés")


async def controler_sans_prix(page):
    """« Un prix » n'est pas une impasse : « Sans prix » revient au tapis libre."""
    # « Un prix » n'est pas une impasse : « Sans prix » revient au tapis libre, le total retrouve son affichage d'avant
    await page.evaluate(
        "Monnaie.prix = null; Monnaie.regler(x => { x.centimes = false; x.total = true; }); Monnaie.construire()"
    )
    await page.click("#monnaiePrix")
    resultat = await page.evaluate(
        "[Monnaie.prix != null, !!document.querySelector('.monnaieAPayer'), Monnaie.prefs().total, !!document.querySelector('#monnaieSortirPrix'), Monnaie.tapis.length]"
    )
    verifier(
        resultat == [True, True, False, True, 0],
        f"« Un prix » : prix posé, total caché, bouton « Sans prix » {resultat}",
    )
    await page.click('.monnaieBoutonPiece[data-valeur-piece="200"]')
    await page.click("#monnaiePrix")  # un nouveau prix garde le total d'origine
    await page.click('.monnaieBoutonPiece[data-valeur-piece="100"]')
    await page.click("#monnaieSortirPrix")
    resultat = await page.evaluate(
        "[Monnaie.prix, !!document.querySelector('.monnaieAPayer'), !!document.querySelector('#monnaieVerifier, #monnaieSolution, #monnaieSortirPrix'), Monnaie.prefs().total, Monnaie.tapis.length, document.querySelector('#monnaieVerdict').textContent]"
    )
    verifier(
        resultat == [None, False, False, True, 1, ""],
        f"« Sans prix » : plus de prix ni de boutons de prix, total comme avant, le tapis reste {resultat}",
    )
    await page.evaluate("Monnaie.prix = null; Monnaie.tapis = []; Panneaux.fermer('monnaie')")


async def monnaie(page, reduit):
    """Scénario de la monnaie : pièces qui tombent, échange, casser un billet, centimes, « Sans prix »."""
    repere, anim, TOT = await controler_pieces_qui_tombent(page, reduit)
    await controler_echange_de_pieces(repere, page, anim, TOT)
    await controler_casser_un_billet(repere, page, anim)
    await controler_refus_de_casser(page, anim)
    await controler_centimes(page, anim)
    await controler_sans_prix(page)


async def parcours(navigateur, reduit):
    """Joue la balance puis la monnaie, avec ou sans mouvements réduits, et renvoie les erreurs JavaScript."""
    contexte = await navigateur.new_context(
        viewport={"width": 1366, "height": 768}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    await balance(page, reduit)
    await monnaie(page, reduit)
    print(f"parcours {'mouvements réduits' if reduit else 'animé'} : fait")
    await contexte.close()
    return errs


async def main():
    """Lance le navigateur et joue le parcours animé puis le parcours en mouvements réduits."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = await parcours(navigateur, False) + await parcours(navigateur, True)
        await navigateur.close()
    print("erreurs:", errs or "aucune")


asyncio.run(main())
