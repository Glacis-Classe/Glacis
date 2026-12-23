"""Réglettes Cuisenaire (17 novembre 2026), dans le menu Outils après le Triangle des opérations : boîte de 1 à 10 (ou
1 à 5), glisser-déposer à la souris sur un tapis d'unités (aimantation au bout d'une réglette, place prise décalée),
train déplacé par sa poignée, réglette rangée dans la boîte, clic sur la boîte (au bout du dernier train), Comparer
(rangées tassées à gauche, écarts, clic sur un écart), Escalier, nombres cachés (clic : le nombre un instant), unités,
quadrillage, règle graduée et projections, calculs, ↶ et Ctrl+Z, corbeille, réouverture, bouton « Écrire » en mode TBI ;
vol mené par la boucle commune (Physique.animer) ;
animé puis en mouvements réduits (tout se pose d'un coup)."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, jusqua, verifier, ctr, glisser_points

ADRESSE = url()


async def reglages(page, *choix):
    """Les réglages de l'outil sont dans le tiroir ⚙ : on l'ouvre, on touche, on le referme
    (il recouvre le bord droit du tapis)."""
    await page.click("#panneau-reglettes .boutonReglagesPanneau")
    await page.wait_for_timeout(250)
    for choix_unique in choix:
        await page.click(choix_unique)
    await page.click("#panneau-reglettes .boutonReglagesPanneau")
    await page.wait_for_timeout(250)


async def glisser(page, depart, arrivee, pas=12):
    await glisser_points(page, depart, arrivee, pas)


async def etat(page):
    return json.loads(await page.evaluate("JSON.stringify(Manipuler.lireReglages().reglettes)"))


def lignes(etat_courant):
    return sorted((reglette["y"], reglette["x"], reglette["longueur"]) for reglette in etat_courant["reglettes"])


async def prendre(page, valeur):
    """point d'écran au milieu de la première unité de la réglette v de la boîte : on la tient par son bout gauche"""
    boite = await page.locator(f".piocheDeReglettes[data-valeur='{valeur}'] .reglette").bounding_box()
    return (boite["x"] + boite["height"] / 2, boite["y"] + boite["height"] / 2)


async def case(page, x, y, dx=0.5):
    """point d'écran au milieu de la case (x, y) du tapis (dx : fraction d'unité depuis le bord gauche)"""
    return tuple(
        await page.evaluate(
            f"(() => {{ const r = Reglettes.plan().getBoundingClientRect(), G = Reglettes.geometrie; return [r.left + G.origineX + ({x} + {dx}) * G.unite, r.top + G.origineY + ({y} + .5) * G.unite]; }})()"
        )
    )


async def ouvrir_les_reglettes(reduit, navigateur):
    """Ouvre les réglettes et vérifie leur état de départ."""
    contexte = await navigateur.new_context(
        viewport={"width": 1500, "height": 900}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    attente = 120 if reduit else 1300

    async def atterri(millisecondes=attente):
        """Après un lâcher : la pause habituelle, puis tant qu'une réglette vole encore. Le vol est une simulation
        (coeur/physique.js) qui ralentit exprès quand l'ordinateur affiche moins de 20 images par seconde : sur une
        machine chargée, il dure plus longtemps que la pause."""
        await page.wait_for_timeout(millisecondes)
        verifier(
            await jusqua(page, "!Reglettes.vols.size && !document.querySelector('.reglettesCopieFlottante')", 60000),
            "une réglette vole encore après 60 s",
        )

    # ---------- menu Outils ----------
    await page.evaluate("Outils.ouvrir(), 0")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#panneau-outils [data-outil-classe]')].map(b => b.dataset.outilClasse)"
    )
    verifier(
        "reglettes" in resultat and resultat.index("reglettes") == resultat.index("triangleOps") + 1,
        f"menu Outils : après le Triangle {resultat}",
    )
    verifier(
        await page.evaluate("!!document.querySelector('#panneau-outils [data-outil-classe=reglettes] .outIllu')"),
        "tuile illustrée dans le menu",
    )
    await page.click('#panneau-outils [data-outil-classe="reglettes"]')
    await page.wait_for_timeout(600)
    verifier(
        await page.evaluate(
            "!!document.querySelector('#panneau-reglettes .planDeReglettes') && document.querySelectorAll('.piocheDeReglettes').length === 10"
        ),
        "fenêtre ouverte, boîte de 10 réglettes",
    )
    couls = await page.evaluate(
        "[...document.querySelectorAll('.piocheDeReglettes .reglette')].map(e => getComputedStyle(e).getPropertyValue('--rc').trim())"
    )
    verifier(
        couls[1] == "#d9262f" and couls[4] == "#f6cd2c" and couls[9] == "#f17a1c",
        f"couleurs du commerce (rouge, jaune, orange) {couls}",
    )
    return contexte, page, errs, atterri, resultat


async def verifier_glisser_depuis_la_boite(reduit, page, atterri, resultat):
    """Vérifie qu'une réglette glissée depuis la boîte se pose sur la case visée."""
    # ---------- glisser depuis la boîte : la case visée ----------
    # en vol : une simulation de la boucle commune (coeur/physique.js), silhouette sur la place visée
    await page.mouse.move(*(await prendre(page, 4)))
    await page.mouse.down()
    await page.mouse.move(*(await case(page, 9, 5)), steps=10)
    await page.wait_for_timeout(150)
    resultat = await page.evaluate(
        "[!!Reglettes.prise, !!Reglettes.prise && Physique.anime(Reglettes.prise.simulation), document.querySelector('.fantomeDeReglette').classList.contains('on')]"
    )
    verifier(
        resultat == [True, not reduit, True], f"en vol : simulation commune (animé seulement) et silhouette {resultat}"
    )
    await page.mouse.move(*(await ctr(page, ".boiteDeReglettes")), steps=6)
    await page.mouse.up()
    await atterri()
    verifier(
        not (await etat(page))["reglettes"]
        and not await page.evaluate("document.querySelector('.reglettesCopieFlottante') || Reglettes.vols.size"),
        "ramenée dans la boîte : rien de posé, plus rien en vol",
    )
    await glisser(page, await prendre(page, 5), await case(page, 2, 1, 0.6))
    await atterri()
    etat_courant = await etat(page)
    verifier(lignes(etat_courant) == [(1, 2, 5)], f"jaune posée sur la case visée {lignes(etat_courant)}")
    verifier(
        await page.evaluate(
            "!document.querySelector('.reglettesCopieFlottante') && !document.querySelector('.planDeReglettes .reglette.tenuEnMain')"
        ),
        "plus rien en vol, la réglette est visible",
    )
    # aimantée au bout de la jaune (lâchée à 0,6 unité de son bout)
    await glisser(page, await prendre(page, 2), await case(page, 7, 1, 0.5 + 0.6))
    await atterri()
    verifier(
        lignes(await etat(page)) == [(1, 2, 5), (1, 7, 2)],
        f"rouge aimantée au bout de la jaune {lignes(await etat(page))}",
    )
    # lâchée sur une place prise : la place libre la plus proche
    await glisser(page, await prendre(page, 3), await case(page, 3, 1, 0.5))
    await atterri()
    etat_courant = await etat(page)
    reglettes_de_3 = [reglette for reglette in etat_courant["reglettes"] if reglette["longueur"] == 3]
    verifier(
        len(reglettes_de_3) == 1
        and not any(
            reglette["y"] == reglettes_de_3[0]["y"]
            and reglette["x"] < reglettes_de_3[0]["x"] + 3
            and reglettes_de_3[0]["x"] < reglette["x"] + reglette["longueur"]
            for reglette in etat_courant["reglettes"]
            if reglette is not reglettes_de_3[0]
        ),
        f"verte posée sans chevaucher {lignes(etat_courant)}",
    )
    return resultat, etat_courant


async def verifier_rangement_dans_la_boite(page, atterri, etat_courant):
    """Vérifie le rangement d'une réglette dans la boîte."""
    # rangée dans la boîte
    await glisser(
        page, await ctr(page, ".planDeReglettes .reglette[style*='--v:3']"), await ctr(page, ".boiteDeReglettes")
    )
    await atterri()
    verifier(
        lignes(await etat(page)) == [(1, 2, 5), (1, 7, 2)], f"verte rangée dans la boîte {lignes(await etat(page))}"
    )
    # ---------- un train (5 + 2) se déplace d'un bloc par sa poignée ----------
    verifier(
        await page.evaluate("document.querySelectorAll('.poigneeDeTrain').length === 1"),
        "une poignée pour le train 5 + 2",
    )
    await glisser(page, await ctr(page, ".poigneeDeTrain"), await case(page, 0, 3, 0.1))
    await atterri()
    verifier(lignes(await etat(page)) == [(3, 0, 5), (3, 5, 2)], f"train déplacé d'un bloc {lignes(await etat(page))}")
    # ---------- clic sur la boîte : au bout du dernier train ----------
    await page.click(".piocheDeReglettes[data-valeur='1']")
    await atterri()
    verifier(
        lignes(await etat(page)) == [(3, 0, 5), (3, 5, 2), (3, 7, 1)],
        f"clic : la blanche au bout du train {lignes(await etat(page))}",
    )
    # ↶ et Ctrl+Z
    await page.click("#panneau-reglettes .manipulerAnnuler")
    await page.wait_for_timeout(200)
    verifier(lignes(await etat(page)) == [(3, 0, 5), (3, 5, 2)], f"↶ retire la blanche {lignes(await etat(page))}")
    await page.mouse.click(*(await case(page, 15, 6)))
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(700)
    verifier(
        lignes(await etat(page)) == [(1, 2, 5), (1, 7, 2)],
        f"Ctrl+Z remet le train où il était {lignes(await etat(page))}",
    )
    # ---------- Comparer : un train de 10 sous 5 + 2 ----------
    await glisser(page, await prendre(page, 10), await case(page, 6, 3, 0.5))
    await atterri()
    await page.click("#rgCmp")
    await atterri()
    etat_courant = await etat(page)
    verifier(
        etat_courant["comparer"] and lignes(etat_courant) == [(1, 0, 5), (1, 5, 2), (3, 0, 10)],
        f"Comparer : rangées tassées à gauche {lignes(etat_courant)}",
    )
    ecarts = await page.evaluate(
        "[...document.querySelectorAll('.ecartDeTrain')].map(b => [+b.dataset.colonne, +b.dataset.rangee, +b.dataset.valeur])"
    )
    verifier(ecarts == [[7, 1, 3]], f"écart de 3 au bout de 5 + 2 {ecarts}")
    await page.click(".ecartDeTrain")
    await atterri()
    etat_courant = await etat(page)
    verifier(
        (1, 7, 3) in lignes(etat_courant)
        and not await page.evaluate("document.querySelectorAll('.ecartDeTrain').length"),
        f"clic sur l'écart : la verte le comble {lignes(etat_courant)}",
    )
    return etat_courant, ecarts


async def verifier_calculs_et_regle(reduit, page, etat_courant):
    """Vérifie les calculs écrits au bout du train et la règle."""
    # ---------- calculs, règle ----------
    await page.click("#calculDeTrain")
    await reglages(page, '[data-rgo="regle"]')
    await page.wait_for_timeout(500)
    calc = await page.evaluate("[...document.querySelectorAll('.calculDeTrain')].map(e => e.textContent)")
    verifier(calc == ["5 + 2 + 3 = 10"], f"calcul écrit au bout du train {calc}")
    verifier(
        await page.evaluate(
            "document.querySelectorAll('.reglettesRegle text').length >= 21 && document.querySelectorAll('.reglettesProjection').length === 2"
        ),
        "règle graduée et deux projections (trains partis de 0)",
    )
    # ---------- nombres cachés : un clic montre le nombre ----------
    await reglages(page, '[data-rgo="afficherNombres"]')
    await page.wait_for_timeout(300)
    opacite = await page.evaluate("getComputedStyle(document.querySelector('.planDeReglettes .reglette span')).opacity")
    verifier(float(opacite) < 0.1, f"nombres cachés {opacite}")
    # Durcissement du 21 novembre 2026 : le nombre n'est montré que 1,6 s. Lu 350 ms après le clic, il avait parfois déjà
    # disparu sur une machine chargée (pause prolongée, réponse tardive) : le témoin guette son apparition.
    garde_montre = await page.evaluate("__temoin.guetter(\".planDeReglettes .reglette[style*='--v:10']\", 'montre')")
    await page.click(".planDeReglettes .reglette[style*='--v:10']")
    await page.wait_for_timeout(350)
    verifier(await jusqua(page, f"__temoin.guette({garde_montre})", 10000), "clic : le nombre apparaît")
    verifier(lignes(await etat(page)) == lignes(etat_courant), "un clic ne déplace pas la réglette")
    # ---------- unités, quadrillage, boîte 1 à 5 ----------
    await reglages(page, '[data-rgo="unites"]', '[data-rgo="quad"]', '[data-rgg="5"]')
    await page.wait_for_timeout(300)
    etat_courant = await etat(page)
    verifier(
        etat_courant["unites"]
        and not etat_courant["quad"]
        and etat_courant["gamme"] == 5
        and await page.evaluate(
            "document.querySelectorAll('.piocheDeReglettes').length === 5 && document.querySelector('.zoneDeReglettes').classList.contains('unites') && !document.querySelector('.planDeReglettes').classList.contains('regletteQuadrille')"
        ),
        "unités, sans quadrillage, boîte 1 à 5",
    )
    verifier(
        await page.evaluate(
            "getComputedStyle(document.querySelector('.planDeReglettes .reglette')).backgroundImage.includes('repeating-linear-gradient')"
        ),
        "marques d'unités dessinées",
    )
    await page.screenshot(path="reglettes-reglages" + ("-reduit" if reduit else "") + ".png")
    await reglages(page, '[data-rgg="10"]', '[data-rgo="afficherNombres"]')
    await page.wait_for_timeout(200)
    return etat_courant


async def verifier_corbeille_et_escalier(reduit, contexte, page, atterri, resultat, etat_courant, ecarts):
    """Vérifie la corbeille puis l'escalier."""
    # ---------- corbeille puis Escalier ----------
    await page.click("#panneau-reglettes .manipulerVider")
    await page.wait_for_timeout(400)
    verifier(
        not (await etat(page))["reglettes"]
        and not await page.evaluate(
            "document.querySelectorAll('.planDeReglettes .reglette:not(.reglettePartagee)').length"
        ),
        "corbeille : tapis vide",
    )
    await page.click("#rgEsc")
    await atterri(2200 if not reduit else 200)
    etat_courant = await etat(page)
    verifier(lignes(etat_courant) == [(i, 0, i + 1) for i in range(10)], f"escalier de 1 à 10 {lignes(etat_courant)}")
    verifier(
        await page.evaluate(
            "!document.querySelector('.reglettesCopieFlottante') && !document.querySelector('.planDeReglettes .reglette.tenuEnMain') && document.querySelectorAll('.planDeReglettes .reglette').length === 10"
        ),
        "escalier posé, rien en vol",
    )
    ecarts = await page.evaluate("document.querySelectorAll('.ecartDeTrain').length")
    verifier(ecarts == 9, f"Comparer toujours actif : 9 écarts à 10 {ecarts}")
    await page.screenshot(path="reglettes-escalier" + ("-reduit" if reduit else "") + ".png")
    # ---------- mode TBI : bouton « Écrire » ----------
    verifier(not await page.evaluate("!!document.querySelector('#rgEcr')"), "pas de bouton Écrire hors du mode TBI")
    await page.evaluate("ModeTBI.regler(true), 0")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("!!document.querySelector('#rgEcr')"), "mode TBI : bouton Écrire")
    await page.click("#rgEcr")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Surcouche.ouverte"), "Écrire ouvre la surcouche")
    await page.evaluate("Surcouche.fermer(), ModeTBI.regler(false), 0")
    await page.wait_for_timeout(200)
    # ---------- fermeture et réouverture : l'état est gardé ----------
    await page.evaluate("Panneaux.fermer('reglettes'), 0")
    await page.wait_for_timeout(300)
    await page.evaluate("Manipuler.ouvrir('reglettes'), 0")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "document.querySelectorAll('.planDeReglettes .reglette').length === 10 && Manipuler.lireReglages().reglettes.calc && Manipuler.lireReglages().reglettes.regle"
        ),
        "réouverture : réglettes et affichage gardés",
    )
    # données venues d'ailleurs : relues et bornées
    resultat = await page.evaluate(
        "JSON.stringify(rgPrefs({reglettes:[{longueur:3, x:0, y:0, numero:4}, {longueur:2, x:1, y:0}, {longueur:11, x:0, y:2}, {longueur:4, x:0, y:1, numero:4}, 'x'], gamme:7}))"
    )
    resultat = json.loads(resultat)
    verifier(
        [(reglette["longueur"], reglette["x"], reglette["y"]) for reglette in resultat["reglettes"]]
        == [(3, 0, 0), (4, 0, 1)]
        and len({reglette["numero"] for reglette in resultat["reglettes"]}) == 2
        and resultat["gamme"] == 10,
        f"réglages relus et bornés {resultat}",
    )
    print(f"parcours {'mouvements réduits' if reduit else 'animé'} : fait")
    await contexte.close()


async def parcours(navigateur, reduit):
    """Vérifie les réglettes : glisser depuis la boîte, rangement, calculs, règle, corbeille et escalier."""
    contexte, page, errs, atterri, resultat = await ouvrir_les_reglettes(reduit, navigateur)
    resultat, etat_courant = await verifier_glisser_depuis_la_boite(reduit, page, atterri, resultat)
    etat_courant, ecarts = await verifier_rangement_dans_la_boite(page, atterri, etat_courant)
    etat_courant = await verifier_calculs_et_regle(reduit, page, etat_courant)
    await verifier_corbeille_et_escalier(reduit, contexte, page, atterri, resultat, etat_courant, ecarts)
    return errs


async def main():
    """Joue le scénario des réglettes avec et sans animations réduites, puis dit les erreurs restantes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = await parcours(navigateur, False) + await parcours(navigateur, True)
        await navigateur.close()
    print("erreurs:", errs or "aucune")


asyncio.run(main())
