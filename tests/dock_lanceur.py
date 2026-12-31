"""Dock de navigation façon Dock du Mac (14 novembre 2026) et icônes illustrées.
Ordre : Accueil, Rituels, Tableaux · Explorer, les deux derniers ouverts, les épinglés · Plein écran, Réglages.
Derniers ouverts : un nouvel ouvert remplace le plus ancien des deux, l'autre garde sa place ; un épinglé n'y entre pas ;
retenus après rechargement. Épingler et retirer par le clic droit (dock et Explorer), gardé dans prefs.dock.epingles.
Raccourcis des fonctions retirées du dock, fonctions rangées dans l'onglet Applis d'Explorer, pastille du minuteur, tuile devant le titre
d'une fenêtre, icônes toutes différentes (fonds et dessins), deux tailles d'écran, mode léger."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

DOCK = "[...document.querySelectorAll('#side .boutonLateral:not(.hidden)')].filter(b => b.getClientRects().length).map(b => b.dataset.act)"


async def demarrer(navigateur, largeur, hauteur):
    """Ouvre Glacis à la taille d'écran donnée, appuie sur « Commencer » et rend l'onglet et la liste des erreurs."""
    page = await (
        await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    ).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    return page, errs


async def verifier_ordre_de_depart(playwright):
    """Ouvre Glacis et vérifie l'ordre de départ du dock."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    page, errs = await demarrer(navigateur, 1920, 1080)
    evaluer = page.evaluate

    # --- 1. ordre de départ : fixes, Explorer, épinglés par défaut, plein écran, réglages ---
    donnees = await evaluer(DOCK)
    verifier(
        donnees
        == [
            "journee",
            "rituels",
            "tableau",
            "applis",
            "tirage",
            "atelier",
            "preparer",
            "resultats",
            "ecran",
            "reglages",
        ],
        f"ordre de départ : {donnees}",
    )
    verifier(
        await evaluer("document.querySelectorAll('#side hr.sideTrait').length") == 2,
        "deux filets : avant Explorer et avant les épinglés",
    )
    verifier(
        await evaluer("document.querySelector('#zoneDesLanceursLateraux hr.sideTrait').nextElementSibling.dataset.act")
        == "tirage",
        "le filet des épinglés est juste avant Élèves",
    )
    verifier(
        await evaluer(
            "[...document.querySelectorAll('#side .boutonLateral')].every(b => b.querySelector('.tuileBoutonLateral') && b.dataset.nom)"
        ),
        "chaque bouton a sa tuile et son nom",
    )
    return navigateur, errs, page, evaluer, donnees


async def verifier_outils_hors_explorer(page, evaluer, donnees):
    """Vérifie qu'un outil ou une fonction ouverts ne passent plus sous Explorer."""
    # --- 2. un outil ou une fonction ouverts ne passent plus sous Explorer (20 novembre 2026) : seules les applis ouvertes ---
    await evaluer("Chrono.ouvrir()")
    await page.wait_for_timeout(200)
    await evaluer("Horloge.ouvrir()")
    await page.wait_for_timeout(200)
    donnees = await evaluer(DOCK)
    verifier(
        donnees
        == [
            "journee",
            "rituels",
            "tableau",
            "applis",
            "tirage",
            "atelier",
            "preparer",
            "resultats",
            "ecran",
            "reglages",
        ],
        f"un outil ouvert n'entre pas dans le dock : {donnees}",
    )
    await evaluer("Panneaux.fermer('chrono'); Panneaux.fermer('horloge')")
    await page.wait_for_timeout(100)
    await evaluer("Tirage.ouvrir()")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer("document.querySelector('#side [data-act=tirage]').classList.contains('on')"),
        "Élèves ouvert : son point",
    )
    await evaluer("Panneaux.fermer('tirage'); Panneaux.fermer('appel')")
    await evaluer("Outils.ouvrir()")
    await page.wait_for_timeout(300)  # la boîte à outils n'est pas une fonction du dock
    verifier("outils" not in await evaluer(DOCK), "la boîte à outils n'entre pas dans le dock")
    verifier(
        await evaluer(
            "document.querySelector('#panneau-outils .panneauEntete')?.textContent.includes('Boîte à outils')"
        ),
        "la fenêtre s'appelle « Boîte à outils »",
    )
    await evaluer("Panneaux.fermer('outils')")
    return donnees


async def verifier_appli_ouverte_sous_explorer(page, evaluer, donnees):
    """Vérifie qu'une appli ouverte reste sous Explorer tant qu'elle n'est pas quittée."""
    # --- 3. une appli ouverte reste sous Explorer tant qu'elle n'est pas quittée ---
    await evaluer("Applis.lireApplis().then(l => Applis.lancer(l.find(a => a.id === 'echecs')))")
    await page.wait_for_timeout(900)
    donnees = await evaluer(DOCK)
    verifier(
        donnees[3:5] == ["applis", "appli:echecs"] and await evaluer("vue") == "appli",
        f"l'appli ouverte est sous Explorer : {donnees}",
    )
    verifier(
        await evaluer(
            "document.querySelector('#zoneDesLanceursLateraux hr.sideTrait').previousElementSibling.dataset.act"
        )
        == "appli:echecs",
        "le filet sépare les applis ouvertes des épinglés",
    )
    await evaluer("afficherVue('tab')")
    await page.wait_for_timeout(400)
    resultat = await evaluer(
        "[Applis.scenes.length, !!document.querySelector('#appliCadre iframe'), document.querySelector('#zoneDesLanceursLateraux [data-act=\"appli:echecs\"]').classList.contains('navVivante')]"
    )
    verifier(
        resultat == [1, True, True],
        f"aux Tableaux, l'appli reste vivante et garde sa tuile (un point) : {resultat}",
    )
    await evaluer("document.querySelector('#zoneDesLanceursLateraux [data-act=\"appli:echecs\"]').click()")
    await page.wait_for_timeout(600)
    verifier(
        await evaluer("[vue, Applis.scenes.length, document.querySelectorAll('#appliCadre iframe').length]")
        == ["appli", 1, 1],
        "un clic sur la tuile y revient, sans la relancer",
    )
    await evaluer("afficherVue('journee')")
    await page.wait_for_timeout(300)
    return donnees, resultat


async def verifier_clic_droit_du_dock(page, evaluer, donnees):
    """Vérifie le clic droit : garder dans le dock, quitter l'appli, retirer un épinglé."""
    # --- 4. clic droit : garder dans le dock, quitter l'appli ; retirer un épinglé ---
    await page.click('#zoneDesLanceursLateraux [data-act="appli:echecs"]', button="right")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer("[...document.querySelectorAll('.navMenu button')].map(b => b.textContent.trim())")
        == ["Garder dans le dock", "Quitter l'appli"],
        "menu d'une appli ouverte : garder, quitter",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(80)
    verifier(await page.locator(".navMenu").count() == 0, "Échap ferme le menu")
    await page.click('#zoneDesLanceursLateraux [data-act="appli:echecs"]', button="right")
    await page.click('.navMenu [data-action-du-menu="quitter"]')
    await page.wait_for_timeout(400)
    verifier(
        await evaluer("[Applis.scenes.length, document.querySelectorAll('#appliCadre iframe').length]") == [0, 0]
        and "appli:echecs" not in await evaluer(DOCK),
        "appli quittée : elle quitte le dock",
    )
    await evaluer("Lanceur.basculerEpingle('o:chrono')")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer("Store.get('prefs').dock.epingles.join()")
        == "f:tirage,f:atelier,f:preparer,f:resultats,o:chrono",
        "épinglé, gardé avec la classe",
    )
    donnees = await evaluer(DOCK)
    verifier(
        donnees[4:] == ["tirage", "atelier", "preparer", "resultats", "chrono", "ecran", "reglages"],
        f"l'épinglé rejoint les épinglés : {donnees}",
    )
    await page.click('#zoneDesLanceursLateraux [data-act="chrono"]')
    await page.wait_for_timeout(300)
    verifier(await evaluer("!!document.getElementById('panneau-chrono')"), "la tuile d'un épinglé ouvre l'outil")
    await evaluer("Panneaux.fermer('chrono')")
    await page.click('#zoneDesLanceursLateraux [data-act="resultats"]', button="right")
    verifier(await page.locator(".navMenu button").inner_text() == "Retirer du dock", "menu : retirer du dock")
    await page.click(".navMenu button")
    await page.wait_for_timeout(150)
    verifier("resultats" not in await evaluer(DOCK), "Résultats retiré du dock")
    await page.keyboard.press("s")
    await page.wait_for_timeout(500)  # son raccourci l'ouvre toujours
    verifier(
        await evaluer("vue") == "res" or await page.locator(".fondDeDialogue").count() == 1,
        "la touche S ouvre Résultats même retiré du dock",
    )
    await evaluer("document.querySelectorAll('.fondDeDialogue').forEach(x => x.remove()); afficherVue('res')")
    await page.wait_for_timeout(200)
    verifier("resultats" not in await evaluer(DOCK), "une fonction ouverte ne revient pas d'elle-même dans le dock")
    await evaluer("afficherVue('journee')")


async def verifier_fonctions_dans_explorer(page, evaluer):
    """Vérifie que les fonctions sont rangées avec les applis dans Explorer."""
    # --- 5. Explorer : les fonctions sont rangées avec les applis (plus d'onglet Fonctions, 20 novembre 2026), épingle sur les tuiles, clic droit ---
    await page.click('#side [data-act="applis"]')
    await page.wait_for_timeout(300)
    verifier(
        await evaluer("!document.querySelector('#appliOnglets [data-onglet-applis=\"fonctions\"]')"),
        "plus d'onglet Fonctions",
    )
    await page.click('#appliOnglets [data-onglet-applis="applis"]')
    await page.wait_for_timeout(300)
    noms = await evaluer("[...document.querySelectorAll('#explorerContenu .explorerNom')].map(x => x.textContent)")
    verifier(
        noms
        == [
            "Atelier",
            "Préparer",
            "Résultats",
            "Élèves",
            "Échecs",
            "La dizaine cachée",
            "Labo des signes",
            "Les sons",
        ],
        f"onglet Applis : les Essentiels (Atelier, Préparer, Résultats, Élèves), puis les applis : {noms}",
    )
    verifier(
        await evaluer(
            "[...document.querySelectorAll('#explorerContenu .appliTuile')].map(t => !!t.querySelector('.explorerEpingle')).join()"
        )
        == "true,true,false,true,false,false,false,false",
        "épingle sur les fonctions gardées dans le dock",
    )
    await page.click("#explorerContenu .explorerCarte:nth-child(3)", button="right")
    await page.click(".navMenu button")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer("Lanceur.epingle('f:resultats')")
        and await evaluer("!!document.querySelector('#explorerContenu .explorerCarte:nth-child(3) .explorerEpingle')"),
        "Résultats de nouveau gardé, depuis Explorer",
    )
    verifier(await evaluer("!!document.querySelector('#applis.ouvert')"), "Explorer reste ouvert après le menu")
    await page.click('#appliOnglets [data-onglet-applis="outils"]')
    await page.wait_for_timeout(300)


async def verifier_aide_du_clic_droit(page, evaluer, resultat):
    """Vérifie que l'aide du clic droit est une bulle du « ? » et non une phrase sous la grille."""
    # l'aide du clic droit n'est plus une phrase sous la grille : c'est une bulle du « ? » (charte § 14, article 7)
    verifier(
        await page.locator("#explorerContenu .apAide").count() == 0, "plus de phrase d'aide sous la grille des outils"
    )
    await page.click("#explorerBoutonAide")
    await page.wait_for_timeout(200)
    verifier(
        "clic droit" in " ".join(await page.locator(".bulleAide").all_inner_texts()).lower(),
        "le « ? » d'Explorer dit le clic droit (épingler, masquer)",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    verifier(await page.locator(".bulleAide").count() == 0, "Échap retire les bulles d'aide")
    verifier(
        await evaluer("!!document.querySelector('#applis.ouvert')"),
        "Explorer reste ouvert après Échap sur les bulles",
    )
    verifier(
        await evaluer("[...document.querySelectorAll('#explorerContenu .appliTuile .outIllu')].length") >= 13,
        "tuiles illustrées dans Explorer",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(300)

    # --- 6. icônes : chaque outil a la sienne (la gamme elle-même : tests/logique/gamme-des-icones.test.js) ---
    sans_icone = await evaluer("OUTILS.filter(outil => !ICONES_ILLUSTREES[outil.id]).map(outil => outil.id)")
    verifier(not sans_icone, f"chaque outil a son icône illustrée : {sans_icone}")
    verifier(
        await evaluer(
            """(() => { const cadre = document.querySelector('#side [data-act=journee] .outIllu rect');
        const degrade = document.getElementById('degradeDuCadreDAccueil');
        return cadre.getAttribute('fill') === 'url(#degradeDuCadreDAccueil)' && getComputedStyle(degrade.closest('svg')).display !== 'none'; })()"""
        ),
        "le cadre de l'Accueil a son dégradé, dans un dessin affiché",
    )
    verifier(
        await evaluer("getComputedStyle(document.querySelector('#side .lignesFinesDuCahier')).display") == "none",
        "les lignes fines du cahier s'effacent dans le dock",
    )
    verifier(
        await evaluer(
            "[...document.querySelectorAll('#side .tuileBoutonLateral svg')].every(s => s.getAttribute('viewBox') === '0 0 64 64')"
        ),
        "le dock n'a que des tuiles illustrées",
    )

    # --- 7. pastille du minuteur : sur Explorer tant que le minuteur n'est pas dans le dock, puis sur sa tuile ---
    await evaluer("Minuteur.fin = Date.now() + 60000; Lanceur.pastille()")
    verifier(
        await evaluer("!!document.querySelector('#side [data-act=applis] .badge')"),
        "minuteur en marche hors du dock : pastille sur Explorer",
    )
    await evaluer("Minuteur.fin = 0; Lanceur.pastille()")
    verifier(await page.locator("#side .badge").count() == 0, "minuteur arrêté : plus de pastille")


async def verifier_epingles_apres_rechargement(navigateur, page, errs, evaluer):
    """Vérifie que les épinglés de la classe sont gardés après rechargement."""
    # --- 8. après rechargement : les épinglés (classe) sont gardés ---
    avant = await evaluer(DOCK)
    await page.reload()
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    apres = await evaluer(DOCK)
    verifier(apres == avant, f"dock retrouvé après rechargement : {avant} → {apres}")
    verifier(not errs, f"erreurs JS : {errs}")

    # --- 9. petit écran, dock épinglé (noms), mode léger : rien ne déborde ---
    pg2, errs2 = await demarrer(navigateur, 1366, 768)
    evaluer_poste2 = pg2.evaluate
    for cle in ["o:minuteur", "o:horloge", "o:monnaie", "o:balance", "o:fractions"]:
        await evaluer_poste2(f"Lanceur.basculerEpingle('{cle}')")
    for cle in ["o:chrono", "o:thermometre"]:
        await evaluer_poste2(f"Lanceur.basculerEpingle('{cle}')")
    await pg2.wait_for_timeout(200)
    mesures = await evaluer_poste2(
        "(() => { const s = document.querySelector('#side').getBoundingClientRect(); return {haut:s.top, bas:s.bottom, n:document.querySelectorAll('#zoneDesLanceursLateraux .boutonLateral').length, dense:document.body.classList.contains('navDense')}; })()"
    )
    verifier(
        mesures["n"] == 11 and mesures["haut"] >= 0 and mesures["bas"] <= 768,
        f"onze tuiles variables (Atelier compris) à 1366 × 768 : le dock tient ({mesures})",
    )
    await evaluer_poste2("Navigation.basculerEpingle()")
    await pg2.wait_for_timeout(300)
    mesures = await evaluer_poste2(
        "(() => { const s = document.querySelector('#side').getBoundingClientRect(); return {haut:s.top, bas:s.bottom, l:s.width}; })()"
    )
    verifier(
        mesures["haut"] >= 0 and mesures["bas"] <= 768 and mesures["l"] < 110,
        f"dock épinglé : il tient et reste étroit ({mesures})",
    )
    await evaluer_poste2("document.body.classList.add('leger')")
    await pg2.wait_for_timeout(100)
    verifier(
        await evaluer_poste2("getComputedStyle(document.querySelector('#side')).backdropFilter") in ("none", ""),
        "mode léger : pas de flou sur le dock",
    )
    verifier(not errs2, f"erreurs JS (1366) : {errs2}")
    print("erreurs: aucune" if not errs and not errs2 else "erreurs JS")
    await navigateur.close()


async def main():
    """Vérifie le dock (barre des outils et applis ouverts) : ordre, outils ouverts, applis sous Explorer, clic droit, aide, rechargement."""
    async with async_playwright() as playwright:
        navigateur, errs, page, evaluer, donnees = await verifier_ordre_de_depart(playwright)

        donnees = await verifier_outils_hors_explorer(page, evaluer, donnees)

        donnees, resultat = await verifier_appli_ouverte_sous_explorer(page, evaluer, donnees)

        await verifier_clic_droit_du_dock(page, evaluer, donnees)

        await verifier_fonctions_dans_explorer(page, evaluer)
        await verifier_aide_du_clic_droit(page, evaluer, resultat)

        await verifier_epingles_apres_rechargement(navigateur, page, errs, evaluer)


asyncio.run(main())
