"""Table de multiplication : trois modes dans l'en-tête (3 décembre 2026, maquette du 2 décembre validée) :
« Table » (table de Pythagore et Flash, comme avant), « Bâton » (le bâton des nombres : dix bonds, cartes qui cachent
les multiples, pion qui avance, dé, égalité en grand) et « Tablette » (un rectangle de carrés tiré par ses poignées,
quatre apparences, quart de tour, comptage par rangées, résultat caché) ; le mode et les réglages de chaque mode sont
gardés ; la touche Espace du Flash ne sert que dans le mode Table."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, jusqua, verifier, ctr, glisser_points

OUVRIR = "OUTILS.find(o => o.id === 'multiplication').ouvrir(), 0"
REGLAGES = "Store.get('prefs').multiplication || {}"
TEXTE_EGALITE = "(sel) => document.querySelector(sel).textContent.replace(/\\s+/g, ' ').trim()"


async def ouvrir(navigateur, reduit, taille=(1400, 860)):
    """La Table de multiplication ouverte, avec ou sans animations."""
    contexte = await navigateur.new_context(
        viewport={"width": taille[0], "height": taille[1]}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    await page.evaluate(OUVRIR)
    await page.wait_for_selector("#panneau-multiplication .panneauModes")
    return page, erreurs


async def choisir_mode(page, mode):
    """Clique l'icône d'un mode dans l'en-tête de la fenêtre."""
    await page.click(f"#panneau-multiplication [data-mode='{mode}']")
    await page.wait_for_timeout(150)


async def les_trois_modes(page):
    """Trois icônes ; le mode Table existe toujours avec sa grille, ses tables et son Flash."""
    modes = await page.evaluate(
        "[...document.querySelectorAll('#panneau-multiplication [data-mode]')].map(b => b.dataset.mode)"
    )
    verifier(modes == ["table", "baton", "tablette"], f"trois modes dans l'en-tête ({modes})")
    verifier(
        await page.evaluate(
            "!!document.querySelector('#multiplicationGrille') && !!document.querySelector('#multiplicationHasard')"
        ),
        "mode Table : grille et Flash",
    )
    verifier(await page.evaluate("document.querySelectorAll('.produitTable').length") == 100, "mode Table : 100 cases")


async def le_baton(page):
    """Cartes, pion, flèches, choix de la table, tout montrer ou cacher, dé, égalité, réglages gardés."""
    # Étape 1 : le mode s'affiche à la place de la grille, pion au départ
    await choisir_mode(page, "baton")
    verifier(
        await page.evaluate("document.querySelectorAll('.multiplicationBatonCarte').length") == 11,
        "bâton : onze repères",
    )
    verifier(
        await page.evaluate("!document.querySelector('#multiplicationGrille')"),
        "bâton : la grille de la table n'est plus affichée",
    )
    egalite = await page.evaluate(TEXTE_EGALITE, "#multiplicationBatonEgaliteTexte")
    verifier(egalite == "", f"bâton : rien d'écrit tant que le pion est au départ ({egalite!r})")
    # Étape 2 : « Avancer », les flèches et « Reculer » déplacent le pion d'un bond
    await page.click("#multiplicationBatonBoutonAvancer")
    egalite = await page.evaluate(TEXTE_EGALITE, "#multiplicationBatonEgaliteTexte")
    montree = await page.evaluate(
        "document.querySelector('.multiplicationBatonCarte[data-rang=\"1\"]').classList.contains('montree')"
    )
    verifier(egalite == "3 × 1 = 3" and montree, f"bâton : « Avancer » retourne la carte du repère 1 ({egalite!r})")
    await page.keyboard.press("ArrowRight")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(TEXTE_EGALITE, "#multiplicationBatonEgaliteTexte") == "3 × 2 = 6",
        "bâton : flèche droite avance d'un bond",
    )
    await page.keyboard.press("ArrowLeft")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(TEXTE_EGALITE, "#multiplicationBatonEgaliteTexte") == "3 × 1 = 3",
        "bâton : flèche gauche recule d'un bond",
    )
    await page.click("#multiplicationBatonBoutonReculer")
    await page.click("#multiplicationBatonBoutonReculer")
    verifier(
        await page.evaluate(TEXTE_EGALITE, "#multiplicationBatonEgaliteTexte") == "",
        "bâton : le pion ne recule pas avant le départ",
    )
    # Étape 3 : autre table, cartes montrées ou cachées, dé, résultat caché, réglages gardés
    await page.click("[data-table='7']")
    cartes = await page.evaluate("document.querySelectorAll('.multiplicationBatonCarte.montree').length")
    verifier(cartes == 1, f"bâton : changer de table recache les cartes (seul le 0 reste, {cartes} montrées)")
    await page.click(".multiplicationBatonCarte[data-rang='4']")
    verifier(
        await page.evaluate(
            "document.querySelector('.multiplicationBatonCarte[data-rang=\"4\"] .multiplicationBatonAvant').textContent"
        )
        == "28",
        "bâton : la carte du repère 4 de la table de 7 porte 28",
    )
    await page.click("#multiplicationBatonBoutonMontrer")
    verifier(
        await page.evaluate("document.querySelectorAll('.multiplicationBatonCarte.montree').length") == 11,
        "bâton : tout montrer",
    )
    await page.click("#multiplicationBatonBoutonCacher")
    verifier(
        await page.evaluate("document.querySelectorAll('.multiplicationBatonCarte.montree').length") == 1,
        "bâton : tout cacher",
    )
    await page.click("#multiplicationBatonBoutonHasard")
    designe = await page.evaluate(
        "[...document.querySelectorAll('.multiplicationBatonCarte.designee')].map(c => +c.dataset.rang)"
    )
    verifier(len(designe) == 1 and designe[0] >= 1, f"bâton : le dé désigne un repère caché ({designe})")
    cache = await page.evaluate("!!document.querySelector('.multiplicationBatonResultat.cache')")
    verifier(cache, "bâton : le résultat du repère désigné reste caché")
    reglages = await page.evaluate(REGLAGES)
    verifier(
        reglages.get("mode") == "baton" and reglages.get("baton", {}).get("table") == 7,
        f"bâton : le mode et la table sont gardés ({reglages})",
    )


EGALITE_TABLETTE = "#multiplicationTabletteEgaliteTexte"  # le texte de l'égalité de la tablette
NOMBRE_DE_CARRES = "document.querySelectorAll('.multiplicationTabletteCarre').length"  # les carrés posés


async def la_tablette(page):
    """Taille de départ, poignées (souris et clavier) et bornes de la tablette."""
    await choisir_mode(page, "tablette")
    verifier(
        await page.evaluate(NOMBRE_DE_CARRES) == 15,
        "tablette : 3 × 5 = 15 carrés au départ",
    )
    egalite = await page.evaluate(TEXTE_EGALITE, EGALITE_TABLETTE)
    verifier(egalite == "3 × 5 = 15 3 rangées de 5", f"tablette : l'égalité et sa phrase ({egalite!r})")
    # poignée du coin tirée de deux carrés vers la droite et d'un vers le bas
    pas = await page.evaluate("document.querySelector('.multiplicationTabletteCarre').offsetWidth + 3")
    depart = await ctr(page, "#multiplicationTabletteGlissiereCoin")
    await glisser_points(page, depart, (depart[0] + 2 * pas, depart[1] + pas), 8)
    await page.wait_for_timeout(200)
    egalite = await page.evaluate(TEXTE_EGALITE, EGALITE_TABLETTE)
    verifier(egalite.startswith("4 × 7 = 28"), f"tablette : le coin ajoute 2 colonnes et 1 rangée ({egalite!r})")
    verifier(
        await page.evaluate(NOMBRE_DE_CARRES) == 28,
        "tablette : 28 carrés",
    )
    # clavier : flèche haut sur la poignée des rangées, flèche gauche sur celle des colonnes
    await page.focus("#multiplicationTabletteGlissiereRangees")
    await page.keyboard.press("ArrowUp")
    await page.focus("#multiplicationTabletteGlissiereColonnes")
    await page.keyboard.press("ArrowLeft")
    egalite = await page.evaluate(TEXTE_EGALITE, EGALITE_TABLETTE)
    verifier(egalite.startswith("3 × 6 = 18"), f"tablette : les flèches du clavier changent la taille ({egalite!r})")
    # les bornes : jamais moins de 1 ni plus de 10
    for _ in range(12):
        await page.keyboard.press("ArrowRight")
    verifier(
        (await page.evaluate(TEXTE_EGALITE, EGALITE_TABLETTE)).startswith("3 × 10 = 30"),
        "tablette : au plus 10 colonnes",
    )


async def la_tablette_apparences(page):
    """Apparences de la tablette, résultat caché, quart de tour, comptage par rangées, réglages gardés."""
    # apparences
    for apparence in ("cubes", "jetons", "quadrillage", "chocolat"):
        await page.click(f"[data-apparence='{apparence}']")
        pose = await page.evaluate("document.querySelector('#multiplicationTabletteZone').dataset.apparence")
        verifier(pose == apparence, f"tablette : apparence « {apparence} » posée ({pose})")
    await page.click("[data-apparence='cubes']")
    couleurs = await page.evaluate(
        "[...document.querySelectorAll('.multiplicationTabletteCarre[data-rangee]')].map(c => getComputedStyle(c).backgroundColor)"
    )
    verifier(
        len(set(couleurs)) == 3,
        f"tablette : en cubes, une couleur par rangée ({len(set(couleurs))} couleurs pour 3 rangées)",
    )
    # résultat caché
    await page.click("#multiplicationTabletteBoutonCacher")
    verifier(
        await page.evaluate("!!document.querySelector('.multiplicationTabletteResultat.cache')"),
        "tablette : le résultat peut être caché",
    )
    await page.click("#multiplicationTabletteBoutonCacher")
    verifier(
        await page.evaluate("!document.querySelector('.multiplicationTabletteResultat.cache')"),
        "tablette : le résultat revient",
    )
    # quart de tour : 3 × 10 devient 10 × 3, même nombre de carrés
    await page.click("#multiplicationTabletteBoutonQuartDeTour")
    await jusqua(
        page, "document.querySelector('#multiplicationTabletteEgaliteTexte').textContent.startsWith('10 × 3')", 8000
    )
    verifier(
        await page.evaluate(NOMBRE_DE_CARRES) == 30,
        "tablette : le quart de tour garde 30 carrés",
    )
    verifier(
        await page.evaluate("!document.querySelector('#multiplicationTabletteCadreZone').style.rotate"),
        "tablette : la rotation est retirée après le quart de tour",
    )
    # comptage par rangées : le total monte, puis tout s'éteint
    await page.click("#multiplicationTabletteBoutonRangees")
    await jusqua(page, "document.querySelectorAll('.multiplicationTabletteCarre.allume').length > 0", 5000)
    await jusqua(
        page,
        "document.querySelectorAll('.multiplicationTabletteCarre.allume').length === 0 && document.querySelector('#multiplicationTabletteEgaliteTexte').textContent.startsWith('10 × 3 = 30')",
        15000,
    )
    reglages = await page.evaluate(REGLAGES)
    gardes = reglages.get("tablette", {})
    verifier(
        reglages.get("mode") == "tablette"
        and gardes.get("rangees") == 10
        and gardes.get("colonnes") == 3
        and gardes.get("apparence") == "cubes",
        f"tablette : mode, taille et apparence gardés ({reglages})",
    )


async def retour_et_reouverture(page):
    """Retour au mode Table (Flash intact, Espace sans effet ailleurs) ; la fenêtre rouverte retrouve son mode."""
    await choisir_mode(page, "table")
    verifier(
        await page.evaluate(
            "!!document.querySelector('#multiplicationGrille') && !!document.querySelector('#multiplicationHasard')"
        ),
        "retour à la table : grille et Flash",
    )
    verifier(
        await page.evaluate(
            "!document.querySelector('.multiplicationTablette') && !document.querySelector('.multiplicationBatonRegle')"
        ),
        "retour à la table : les autres modes sont retirés",
    )
    await page.click("#multiplicationHasard")
    verifier(
        await page.evaluate("!!document.querySelector('#multiplicationFlash:not(.hidden) .multiplicationQuestion')"),
        "mode Table : Flash toujours là",
    )
    await choisir_mode(page, "baton")
    await page.keyboard.press("Space")
    await page.wait_for_timeout(100)
    await choisir_mode(page, "table")
    verifier(
        await page.evaluate("!!document.querySelector('.multiplicationQuestion b.cache')"),
        "bâton : la touche Espace n'a pas montré la réponse du Flash",
    )
    await choisir_mode(page, "tablette")
    await page.evaluate("Panneaux.fermer('multiplication')")
    await page.wait_for_timeout(500)
    await page.evaluate(OUVRIR)
    await page.wait_for_selector("#panneau-multiplication .multiplicationTablette")
    verifier(
        await page.evaluate("document.querySelectorAll('.multiplicationTabletteCarre').length") == 30,
        "fenêtre rouverte : le mode et la taille de la tablette sont retrouvés",
    )


async def main():
    """Sans animations pour les gestes, puis avec animations (aucune erreur) et deux captures regardées à la main."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir(navigateur, reduit=True)
        await les_trois_modes(page)
        await le_baton(page)
        await la_tablette(page)
        await la_tablette_apparences(page)
        await retour_et_reouverture(page)
        verifier(not erreurs, f"sans animations : aucune erreur ({erreurs})")
        await page.context.close()
        page, erreurs = await ouvrir(navigateur, reduit=False)
        await choisir_mode(page, "baton")
        for _ in range(3):
            await page.click("#multiplicationBatonBoutonAvancer")
            await page.wait_for_timeout(500)
        await choisir_mode(page, "tablette")
        await page.click("#multiplicationTabletteBoutonQuartDeTour")
        await page.wait_for_timeout(1500)
        await page.click("#multiplicationTabletteBoutonRangees")
        await page.wait_for_timeout(3000)
        verifier(not erreurs, f"avec animations : aucune erreur ({erreurs})")
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
