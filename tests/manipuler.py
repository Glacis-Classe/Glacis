"""Outils à manipuler (17 novembre 2026), rangés dans le menu Outils : boîtes de 10 jetons, balance des nombres,
triangle des opérations, chacun dans sa fenêtre, tous à glisser-déposer à la souris ; ↶ (bouton et Ctrl+Z) et
« Tout enlever » ; mouvements réduits (tout se fait d'un coup)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, jusqua, verifier, ctr, glisser_points, passer_le_temps

ADRESSE = url()
# Une secousse se constate par le témoin (une animation ajoutée à la transformation a été LANCÉE depuis le repère), pas
# en regardant si elle est « encore en cours » ; une simulation vit jusqu'à son repos par passer_le_temps (commun.py).
REPERE = "__temoin.repere()"
SEC = "((s, n) => __temoin.vu(s, n, a => a.composite === 'add'))"


async def glisser(page, depart, arrivee, pas=10):
    await glisser_points(page, depart, arrivee, pas)


async def ouvrir_les_manipulations(reduit, navigateur):
    """Ouvre Glacis et prépare la manipulation."""
    contexte = await navigateur.new_context(
        viewport={"width": 1400, "height": 860}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    verifier(
        await page.evaluate(
            "!('manipuler' in TYPES_TAB) && ['boitesDix', 'balanceNb', 'triangleOps'].every(i => OUTILS.some(o => o.id === i))"
        ),
        "les trois outils sont dans Outils, pas dans les tableaux",
    )
    await page.evaluate("Outils.ouvrir(), 0")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#panneau-outils [data-outil-classe]')].map(b => b.dataset.outilClasse)"
    )
    verifier(
        resultat[resultat.index("numeration") + 1 : resultat.index("numeration") + 4]
        == ["boitesDix", "balanceNb", "triangleOps"],
        f"menu Outils : après le Tableau de numération {resultat}",
    )
    verifier(
        await page.evaluate("!!document.querySelector('#panneau-outils [data-outil-classe=boitesDix] .outIllu')"),
        "tuile illustrée dans le menu",
    )
    await page.click('#panneau-outils [data-outil-classe="boitesDix"]')
    await page.wait_for_timeout(500)
    attente = 80 if reduit else 650
    return contexte, page, errs, resultat, attente


async def verifier_boites_de_10(page, resultat, attente):
    """Vérifie les deux boîtes de 10 cases."""
    # ---------- Boîtes de 10 ----------
    verifier(
        await page.evaluate(
            "!!document.querySelector('#panneau-boitesDix #mpF-boites') && document.querySelectorAll('.manipulerBoite').length === 2 && document.querySelectorAll('.manipulerBoite')[0].querySelectorAll('.manipulerCase').length === 10"
        ),
        "deux boîtes de 10 cases",
    )
    pile = await ctr(page, ".manipulerPile[data-pile-couleur='0']")
    await glisser(
        page, pile, await ctr(page, ".manipulerBoite[data-boite-numero='0'] .manipulerCase[data-case-numero='4']")
    )
    await page.wait_for_timeout(attente)
    await glisser(
        page, pile, await ctr(page, ".manipulerBoite[data-boite-numero='0'] .manipulerCase[data-case-numero='4']")
    )
    await page.wait_for_timeout(attente)
    resultat = await page.evaluate("Manipuler.lireReglages().boites.cases[0].map(v => v ?? '.').join('')")
    verifier(
        resultat in ("...00.....", "....00...."),
        f"jeton tombé dans la case visée, le 2e dans la case libre la plus proche : {resultat}",
    )
    for _ in range(3):
        await page.click(".manipulerPile[data-pile-couleur='1']")
        await page.wait_for_timeout(120)
    await page.wait_for_timeout(attente)
    resultat = await page.evaluate("Manipuler.lireReglages().boites.cases[0].map(v => v ?? '.').join('')")
    verifier(
        resultat.count("1") == 3 and resultat.startswith("111"),
        f"un clic sur une pile remplit la case libre suivante : {resultat}",
    )
    return resultat, pile


async def verifier_jeton_hors_des_boites(page, resultat, attente, pile):
    """Vérifie qu'un jeton lâché hors des boîtes reste sur le tableau et qu'il disparaît remis dans la réserve."""
    # un jeton lâché hors des boîtes reste sur le tableau ; remis dans la réserve, il disparaît
    scene = await page.locator(".manipulerScene").bounding_box()
    await glisser(page, pile, (scene["x"] + scene["width"] * 0.5, scene["y"] + scene["height"] - 30))
    await page.wait_for_timeout(attente)
    verifier(
        await page.evaluate(
            "Manipuler.lireReglages().boites.libres.length === 1 && !!document.querySelector('.manipulerJeton.libre')"
        ),
        "jeton posé hors des boîtes",
    )
    await glisser(
        page,
        await ctr(page, ".manipulerBoite[data-boite-numero='0'] .manipulerCase .manipulerJeton"),
        await ctr(page, ".manipulerReserve .manipulerReserveNom"),
    )
    await page.wait_for_timeout(attente)
    verifier(
        await page.evaluate("Boites10.compte().reduce((s, v) => s + v, 0)") == 5, "jeton remis dans la réserve : retiré"
    )
    await page.click("#mpVoir")
    await page.wait_for_timeout(200)
    texte = await page.evaluate("document.querySelector('.manipulerTotal').textContent")
    verifier(
        "5jetons" in texte.replace(" ", "") and "hors des boîtes" in texte and "rouge" in texte and "bleu" in texte,
        f"Montrer le nombre : {texte}",
    )
    await page.click("#panneau-boitesDix .boutonReglagesPanneau")
    await page.wait_for_timeout(250)
    await page.click("[data-mpf=colonnes]")
    await page.click("#manipulerBoitePlus")
    await page.click("[data-mpc='2']")
    await page.click("#panneau-boitesDix .boutonReglagesPanneau")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[document.querySelectorAll('.manipulerRangeeDeBoites.colonnes .manipulerBoite').length, getComputedStyle(document.querySelector('.manipulerBoite')).gridTemplateRows.split(' ').length, document.querySelectorAll('.manipulerPile').length, Boites10.compte().reduce((s, v) => s + v, 0)]"
    )
    verifier(resultat == [3, 5, 3, 5], f"double colonne de 5, 3 boîtes, 3 couleurs, jetons gardés {resultat}")
    return resultat


async def verifier_jetons_dans_leurs_cases(reduit, page, resultat, attente, pile):
    """Vérifie que les cases restent dans la zone et que les jetons sont dans leurs cases."""
    # les cases restent dans la zone, les jetons sont dans leurs cases
    resultat = await page.evaluate(
        """(() => { const z = document.querySelector('#mpF-boites').getBoundingClientRect();
      return [...document.querySelectorAll('.manipulerCase')].every(c => { const b = c.getBoundingClientRect(); return b.left >= z.left && b.right <= z.right && b.top >= z.top && b.bottom <= z.bottom; }); })()"""
    )
    verifier(resultat, "toutes les cases dans la fenêtre")
    await page.click("#panneau-boitesDix .manipulerVider")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Boites10.compte().reduce((s, v) => s + v, 0)") == 0, "« Tout enlever » : boîtes vidées"
    )
    await page.click("#panneau-boitesDix .manipulerAnnuler")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Boites10.compte().reduce((s, v) => s + v, 0)") == 5, "↶ : les jetons reviennent")
    await glisser(
        page, pile, await ctr(page, ".manipulerBoite[data-boite-numero='1'] .manipulerCase[data-case-numero='0']")
    )
    await page.wait_for_timeout(attente)
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Boites10.compte().reduce((s, v) => s + v, 0)") == 5,
        "Ctrl+Z dans la fenêtre : le dernier jeton repart",
    )
    # refus : une boîte pleine se secoue (Physique.secouer), toutes pleines : les boîtes se secouent ensemble
    await page.evaluate("Boites10.regler(m => { m.cases = m.cases.map(() => Array(10).fill(1)); }); Boites10.apres()")
    avant = await page.evaluate("JSON.stringify(Manipuler.lireReglages().boites)")
    n = await page.evaluate(REPERE)
    pile = await ctr(
        page, ".manipulerPile[data-pile-couleur='0']"
    )  # la réserve a changé (trois couleurs) : repère relevé de nouveau
    await glisser(
        page, pile, await ctr(page, ".manipulerBoite[data-boite-numero='0'] .manipulerCase[data-case-numero='3']")
    )
    await page.wait_for_timeout(60)
    resultat = await page.evaluate(f"{SEC}('.manipulerBoite[data-boite-numero=\"0\"]', {n})")
    verifier(
        await page.evaluate("JSON.stringify(Manipuler.lireReglages().boites)") == avant and resultat == (not reduit),
        f"boîte pleine : jeton refusé, la boîte se secoue (animé seulement) {resultat}",
    )
    n = await page.evaluate(REPERE)
    await page.click(".manipulerPile[data-pile-couleur='0']")
    await page.wait_for_timeout(60)
    resultat = await page.evaluate(f"{SEC}('.manipulerRangeeDeBoites', {n})")
    verifier(
        await page.evaluate("JSON.stringify(Manipuler.lireReglages().boites)") == avant and resultat == (not reduit),
        f"toutes pleines : clic refusé, les boîtes se secouent {resultat}",
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove()); Manipuler.annuler('boites')")
    verifier(
        await page.evaluate("Boites10.compte().reduce((s, v) => s + v, 0)") == 5,
        "↶ après le refus : les 5 jetons d'avant",
    )
    await page.evaluate("Panneaux.fermer('boitesDix')")
    return resultat, n


async def verifier_balance(reduit, page):
    """Vérifie la balance : le fléau penche, les poids sont accrochés."""
    # ---------- Balance ----------
    await page.evaluate("OUTILS.find(o => o.id === 'balanceNb').ouvrir()")
    await page.wait_for_timeout(500)
    res = await ctr(page, ".balancePoidsReserve")

    async def crochet(k):
        """Donne la position à l'écran du crochet de la balance dont le numéro est donné."""
        return tuple(
            await page.evaluate(
                f"(() => {{ const [x, y] = BalanceNb.crochet({k}), p = new DOMPoint(x, y + 40).matrixTransform(BalanceNb.svg.getScreenCTM()); return [p.x, p.y]; }})()"
            )
        )

    await glisser(page, res, await crochet(-3))
    await page.wait_for_timeout(100)
    await glisser(page, res, await crochet(-5))
    await page.wait_for_timeout(300)
    if not reduit:
        verifier(
            await page.evaluate("!!Physique.anime(BalanceNb) && BalanceNb.angleFleau < -.02"),
            "le fléau penche à gauche, en mouvement",
        )
    await glisser(page, res, await crochet(8))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(
            "JSON.stringify([Manipuler.lireReglages().balance.gauche, Manipuler.lireReglages().balance.droite])"
        )
        == "[[3,5],[8]]",
        "poids accrochés aux crochets 3 et 5 à gauche, 8 à droite",
    )
    verifier(
        await page.evaluate("document.querySelector('.balanceEgalite').textContent.replace(/\\s/g, '')") == "3+5=8",
        "égalité écrite : 3 + 5 = 8",
    )
    verifier(await passer_le_temps(page, "[BalanceNb]"), "la balance des nombres se pose (60 s de simulation au plus)")
    return res, crochet


async def verifier_balance_calee(reduit, page, resultat, n, res, crochet):
    """Vérifie la balance calée et les égalités et inégalités."""
    verifier(
        await page.evaluate(
            "!Physique.anime(BalanceNb) && Math.abs(BalanceNb.angleFleau) < 1e-6 && [...BalanceNb.piles.values()].every(P => P.x === 0)"
        ),
        f"équilibre : le fléau se pose horizontal et la boucle s'arrête {await page.evaluate('[BalanceNb.angleFleau, Physique.anime(BalanceNb)]')}",
    )
    await page.click("#blCale")
    await glisser(page, res, await crochet(2))
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(
            "Math.abs(BalanceNb.angleFleau) < .01 && document.querySelector('.balancePoidsDessin').classList.contains('balanceCale')"
        ),
        "calé : le fléau reste horizontal malgré le poids en plus",
    )
    verifier(
        await page.evaluate("document.querySelector('.balanceEgalite').textContent.replace(/\\s/g, '')") == "3+5<8+2",
        "égalité : 3 + 5 < 8 + 2",
    )
    await page.click("#blCale")
    verifier(await passer_le_temps(page, "[BalanceNb]"), "la balance des nombres se pose (60 s de simulation au plus)")
    verifier(await page.evaluate("BalanceNb.angleFleau > .05"), "lâché : le fléau penche à droite")
    # décrocher un poids en le faisant glisser hors de la balance
    w = await ctr(page, ".balancePoidsMasse[data-valeur-poids='2']")
    await glisser(page, w, (w[0], w[1] - 250))
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("JSON.stringify(Manipuler.lireReglages().balance.droite)") == "[8]", "poids décroché")
    n = await page.evaluate(REPERE)
    for _ in range(7):
        await page.evaluate("BalanceNb.accrocher(1, 0)")
    verifier(
        await page.evaluate("Manipuler.lireReglages().balance.droite.filter(n => n === 1).length") == 6,
        "6 poids au plus par crochet",
    )
    resultat = await page.evaluate(f"{SEC}('.balancePoidsPile[data-valeur-poids=\"1\"]', {n})")
    verifier(resultat == (not reduit), f"crochet plein : la pile se secoue (animé seulement) {resultat}")
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    await page.evaluate("Panneaux.fermer('balanceNb')")
    verifier(await page.evaluate("!Physique.anime(BalanceNb)"), "fenêtre fermée : la boucle de la balance s'arrête")
    return resultat


async def verifier_triangle_des_operations(page):
    """Vérifie le triangle des opérations : symboles et égalité."""
    # ---------- Triangle des opérations ----------
    await page.evaluate("OUTILS.find(o => o.id === 'triangleOps').ouvrir()")
    # attendre les tuiles dessinées et posées
    await jusqua(
        page,
        "document.querySelectorAll('.triangleTuile').length >= 9 && ![...document.querySelectorAll('.triangleTuile')].some(e => e.getAnimations().some(a => a.playState === 'running'))",
        30000,
    )
    await page.wait_for_timeout(200)
    EGALITE_TRIANGLE = "document.querySelector('.triangleEgalite').textContent.replace(/\\s/g, '')"
    for valeur, sommet in (("3", 1), ("5", 2), ("8", 0)):
        await glisser(
            page,
            await ctr(page, f".triangleTuile[data-valeur-tuile='{valeur}']"),
            await ctr(page, f".triangleSommet[data-sommet-numero='{sommet}'] .triangleRond"),
        )
        await page.wait_for_timeout(150)
    verifier(
        await page.evaluate(EGALITE_TRIANGLE) == "3+5=8",
        f"triangle : 3 + 5 = 8 ({await page.evaluate(EGALITE_TRIANGLE)})",
    )
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('.triangleSigneOperation text')].map(t => t.textContent).join('')"
        )
        == "+=",
        "symboles sur les côtés : + puis =",
    )
    # le triangle roule et se retourne au ressort commun : on attend qu'il soit posé (un geste en cours refuse le suivant)
    lectures = []
    for _ in range(3):
        await page.click("#trD")
        await passer_le_temps(page)
        lectures.append(await page.evaluate(EGALITE_TRIANGLE))
    verifier(lectures == ["5=8−3", "8−3=5", "3+5=8"], f"rouler à droite : le signe = change de place {lectures}")
    await page.keyboard.press("ArrowLeft")
    await passer_le_temps(page)
    verifier(
        await page.evaluate(EGALITE_TRIANGLE) == "8−3=5",
        f"flèche ← : rouler à gauche ({await page.evaluate(EGALITE_TRIANGLE)})",
    )
    await page.click("#trF")
    await passer_le_temps(page)
    verifier(
        await page.evaluate(EGALITE_TRIANGLE) == "3=8−5",
        f"retourner (miroir de 8 − 3 = 5) : les deux parties échangent ({await page.evaluate(EGALITE_TRIANGLE)})",
    )
    return EGALITE_TRIANGLE, valeur


async def verifier_echange_de_sommets(page, resultat, EGALITE_TRIANGLE):
    """Vérifie qu'un nombre glissé sur un autre sommet échange, puis que l'égalité devient fausse (≠)."""
    # nombre déplacé d'un sommet à l'autre (échange), puis faux : ≠
    await glisser(
        page,
        await ctr(page, ".triangleSommet[data-sommet-numero='1'] .triangleRond"),
        await ctr(page, ".triangleSommet[data-sommet-numero='2'] .triangleRond"),
    )
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("JSON.stringify(Manipuler.lireReglages().triangle.valeurs)") == "[8,5,3]",
        "nombre glissé sur un autre sommet : échange",
    )
    await glisser(
        page,
        await ctr(page, ".triangleTuile[data-valeur-tuile='9']"),
        await ctr(page, ".triangleSommet[data-sommet-numero='0'] .triangleRond"),
    )
    await page.wait_for_timeout(200)
    verifier(
        "≠" in await page.evaluate(EGALITE_TRIANGLE)
        and await page.evaluate("!!document.querySelector('.triangleSigneOperation.faux')"),
        f"9 au lieu de 8 : ≠ ({await page.evaluate(EGALITE_TRIANGLE)})",
    )
    # clavier : un sommet choisi s'écrit au clavier
    await page.evaluate("TriangleOps.choisir(0)")
    await page.keyboard.press("Backspace")
    await page.keyboard.press("8")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("Manipuler.lireReglages().triangle.valeurs[0]") == 8
        and "≠" not in await page.evaluate(EGALITE_TRIANGLE),
        "sommet choisi : 8 tapé au clavier",
    )
    await page.click("#panneau-triangleOps .boutonReglagesPanneau")
    await page.wait_for_timeout(250)
    await page.click("[data-tro=mul]")
    await page.click("#panneau-triangleOps .boutonReglagesPanneau")
    await page.click("#trH")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate("Manipuler.lireReglages().triangle.valeurs")
    verifier(
        resultat[1] * resultat[2] == resultat[0]
        and "×"
        in "".join(
            await page.evaluate(
                "[...document.querySelectorAll('.triangleSigneOperation text')].map(t => t.textContent)"
            )
        )
        + await page.evaluate(EGALITE_TRIANGLE)
        or "÷" in await page.evaluate(EGALITE_TRIANGLE),
        f"× et ÷ au hasard : {resultat} {await page.evaluate(EGALITE_TRIANGLE)}",
    )
    await page.click("#trC")
    await page.wait_for_timeout(100)
    verifier(
        (await page.evaluate(EGALITE_TRIANGLE)).count("?") == 1,
        f"Cacher un nombre : un « ? » ({await page.evaluate(EGALITE_TRIANGLE)})",
    )
    return resultat


async def verifier_nombre_retire_du_triangle(page, valeur):
    """Vérifie qu'un nombre lâché hors du triangle est retiré."""
    # nombre retiré en le lâchant hors du triangle
    await glisser(
        page,
        await ctr(page, ".triangleSommet[data-sommet-numero='1'] .triangleRond"),
        await ctr(page, ".triangleReserve"),
    )
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("Manipuler.lireReglages().triangle.valeurs[1]") is None, "nombre retiré du triangle")
    await page.click("#panneau-triangleOps .manipulerAnnuler")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Manipuler.lireReglages().triangle.valeurs[1]") is not None, "↶ : le nombre revient")
    # fermée puis rouverte, la fenêtre garde ses nombres et ses réglages
    valeur = await page.evaluate("JSON.stringify(Manipuler.lireReglages().triangle.valeurs)")
    await page.evaluate("Panneaux.fermer('triangleOps')")
    await page.wait_for_timeout(600)
    await page.evaluate("OUTILS.find(o => o.id === 'triangleOps').ouvrir()")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("JSON.stringify(Manipuler.lireReglages().triangle.valeurs)") == valeur
        and await page.evaluate(
            "!!document.querySelector('#panneau-triangleOps .triangleDessin') && Manipuler.lireReglages().triangle.ops === 'mul'"
        ),
        "triangle rouvert : nombres et × ÷ gardés",
    )
    # les trois fenêtres peuvent être ouvertes ensemble
    await page.evaluate(
        "OUTILS.find(o => o.id === 'boitesDix').ouvrir(); OUTILS.find(o => o.id === 'balanceNb').ouvrir()"
    )
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(
            "['boites', 'balance', 'triangle'].every(o => Manipuler.ouvert(o)) && Boites10.compte().reduce((s, v) => s + v, 0) === 5"
        ),
        "trois fenêtres ouvertes ensemble, jetons gardés",
    )


async def verifier_module_physique(reduit, contexte, page, resultat):
    """Vérifie le module commun coeur/physique.js : secousse, oscillation et place finale."""
    # ---------- module commun coeur/physique.js ----------
    resultat = await page.evaluate("""(() => { const c = Physique.courbe({k:44, zeta:.2, vitesse:1, duree:420}); let n = 0;
      for (let i = 1; i < c.length; i++) if (Math.sign(c[i]) !== Math.sign(c[i - 1]) && c[i] && c[i - 1]) n++;
      return [c.at(-1), n, Math.max(...c.map(Math.abs)) < 1]; })()""")
    verifier(
        resultat[0] == 0 and resultat[1] >= 4 and resultat[2],
        f"courbe d'une secousse : oscille et finit à sa place {resultat}",
    )
    resultat = await page.evaluate(
        """(() => { const d = document.body.appendChild(document.createElement('div')), a = Physique.aimanter(d, 100, 0);
      const k = a?.effect.getKeyframes().map(f => +/translate\\((-?[\\d.]+)px/.exec(f.transform)[1]); d.remove();
      return a ? [k[0], Math.min(...k) < -5, k.at(-1), a.effect.composite] : null; })()"""
    )
    verifier(
        (
            resultat is None
            if reduit
            else (resultat[0] == 100 and resultat[1] and resultat[2] == 0 and resultat[3] == "add")
        ),
        f"aimanter : part de 100 px, dépasse sa place, s'y pose (animé seulement) {resultat}",
    )
    resultat = await page.evaluate(
        """(() => { const sim = (k, x) => ({o:Physique.oscillateur({k, zeta:.6, x}), pas(d){ this.o.pas(d); }, repos(){ return this.o.repos(1e-3, 1e-3); }, figer(){ this.o.figer(); }});
      window.__a = sim(100, 1); window.__b = sim(160, -2); window.__c = {pas(){ throw new Error("essai"); }};
      window.__m = {vivant(){ return false; }, pas(){ throw new Error("jamais"); }};
      return [Physique.animer(__a), Physique.animer(__b), Physique.animer(__c), Physique.animer(__m), Physique.animer(__a), __a.o.x, __b.o.x]; })()"""
    )
    if reduit:
        verifier(
            resultat == [False, False, False, False, False, 0, 0],
            f"mouvements réduits : rien n'est lancé, chaque simulation est posée tout de suite {resultat}",
        )
    else:
        verifier(
            resultat[:5] == [True] * 5 and await page.evaluate("Physique._raf !== 0"),
            f"plusieurs simulations dans la même boucle {resultat}",
        )
        await passer_le_temps(page)  # aussi la balance rouverte, si elle bouge encore
        verifier(
            await page.evaluate(
                "[__a.o.x, __a.o.vitesse, __b.o.x, Physique.anime(__c), Physique.anime(__m), Physique._raf]"
            )
            == [0, 0, 0, False, False, 0],
            f"ressorts posés sur leur cible, simulation en erreur et fenêtre fermée retirées, boucle arrêtée {await page.evaluate("[__a.o.x, __a.o.vitesse, __b.o.x, Physique.anime(__c), Physique.anime(__m), Physique._raf, [...Physique._sims].map(s => s === BalanceNb ? 'balance' : Object.keys(s).join())]")}",
        )
    print(f"parcours {'mouvements réduits' if reduit else 'animé'} : fait")
    await contexte.close()


async def parcours(navigateur, reduit):
    """Vérifie les manipulations : boîtes de 10, balance, triangle des opérations et module commun de physique."""
    contexte, page, errs, resultat, attente = await ouvrir_les_manipulations(reduit, navigateur)
    resultat, pile = await verifier_boites_de_10(page, resultat, attente)
    resultat = await verifier_jeton_hors_des_boites(page, resultat, attente, pile)
    resultat, n = await verifier_jetons_dans_leurs_cases(reduit, page, resultat, attente, pile)
    res, crochet = await verifier_balance(reduit, page)
    resultat = await verifier_balance_calee(reduit, page, resultat, n, res, crochet)
    EGALITE_TRIANGLE, valeur = await verifier_triangle_des_operations(page)
    resultat = await verifier_echange_de_sommets(page, resultat, EGALITE_TRIANGLE)
    await verifier_nombre_retire_du_triangle(page, valeur)
    await verifier_module_physique(reduit, contexte, page, resultat)
    return errs


async def main():
    """Joue le scénario des manipulations avec et sans animations réduites, puis dit les erreurs restantes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = await parcours(navigateur, False) + await parcours(navigateur, True)
        await navigateur.close()
    print("erreurs:", errs or "aucune")


asyncio.run(main())
