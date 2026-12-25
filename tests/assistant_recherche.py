"""Assistant : recherche commune (écrans, outils, réglages, actions, tutoriels), Entrée, Ctrl+K, remplacement, même règle qu'Explorer."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def chercher(page, recherche):
    await page.locator("#assistantRecherche").fill(recherche)
    return await page.evaluate("AideAssistant.acces.map(r => [r.source, r.nom])")


async def controler_moteur_de_recherche(largeur, page):
    """Le moteur de recherche : sources déclarées une fois, règle « mot par mot » partagée avec Explorer."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.locator("#btnStart").click()
    await page.wait_for_timeout(900)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(x=>x.remove())")
    await page.evaluate(
        "Store.set('eleves', {liste:['Alice','Bruno'], horsTirage:[]}); Store.set('prefs', {...Store.get('prefs'), liens:[{nom:'Site fictif', url:'https://exemple.invalid/'}]}); toutRafraichir()"
    )

    # Le moteur : sources déclarées une fois, règle « mot par mot » partagée avec Explorer.
    assert await page.evaluate("Recherche.sources.map(s=>s.id)") == ["ecrans", "outils", "sites", "actions"]
    assert await page.evaluate(
        "(() => { try { Recherche.declarer({id:'outils', elements(){ return []; }}); return false; } catch { return true; } })()"
    )
    assert await page.evaluate(
        "[Applis.rang({nom:'Jeu des sons'}, ['jeu','sons']), Applis.rang({nom:'Jeu', desc:'les sons'}, ['jeu','sons']), Applis.rang({nom:'Jeu', desc:'sons'}, ['son']), Applis.rang({nom:'Jeu'}, ['zz'])]"
    ) == [0, 1, 2, -1]
    assert await page.evaluate("Recherche.chercher('').length") == 0

    # Ctrl+K ouvre l'assistant sur la recherche, depuis un autre écran.
    await page.evaluate("Tableau.ouvrir('blanc')")
    await page.keyboard.press("Control+k")
    await page.locator("#panneau-assistant").wait_for(state="visible")
    assert (
        await page.evaluate("document.activeElement.id") == "assistantRecherche"
        and await page.locator("#assistantApprendreSection").is_visible()
    )

    # « où est le plan de classe ? » : accès direct en tête, tutoriel dessous ; Entrée ouvre l'écran.
    resultat = await chercher(page, "plan")
    assert resultat[0] == ["Écran", "Plan de classe"], resultat
    assert await page.locator("[data-as-guide=prep-plan]").count() == 1
    assert "accès direct" in await page.locator("#assistantNombreTexte").inner_text()
    assert (await chercher(page, "classe plan"))[0] == ["Écran", "Plan de classe"]  # ordre des mots libre
    await page.screenshot(path=str(SORTIES / f"assistant-recherche-{largeur}.png"))
    assert await page.locator("#panneau-assistant").evaluate(
        "e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight"
    )
    await page.keyboard.press("Enter")
    await page.wait_for_function("vue === 'prep' && Preparer.outil === 'plan'")
    assert await page.locator("#panneau-assistant").count() == 0


async def controler_recherche_outils_reglages_sites(page):
    """La recherche trouve des outils, des réglages et des sites, sans tenir compte des accents ; un clic ouvre le résultat."""
    # Outils, réglages (par leurs sections), sites, sans accents ; un clic ouvre.
    await page.keyboard.press("Control+k")
    assert ["Outil", "Minuteur"] in await chercher(page, "minuteur")
    assert ["Écran", "Réglages : Dossier et sauvegardes"] in await chercher(page, "sauvegarde")
    assert ["Écran", "Réglages : Apparence"] in await chercher(page, "theme")
    assert ["Site", "Site fictif"] in await chercher(page, "fictif")
    assert ["Écran", "Résultats : appréciations"] in await chercher(page, "livret")
    resultat = await chercher(page, "eleves")
    assert ["Écran", "Tirage au sort"] in resultat, resultat
    resultat = await chercher(page, "metiers")
    assert resultat[0] == ["Écran", "Métiers"] and ["Assistant", "Métiers de la semaine"] in resultat, resultat
    # une action du registre mène aux conseils de l'assistant
    await page.locator("[data-as-acces]", has_text="Métiers de la semaine").click()
    await page.wait_for_function("!!document.querySelector('#panneau-assistant') && Assistant.onglet === 'conseils'")
    await page.keyboard.press("Control+k")
    assert await page.evaluate("Assistant.onglet") == "apprendre"
    await chercher(page, "minuteur")
    await page.locator("[data-as-acces]", has_text="Minuteur").first.click()
    await page.locator("#panneau-minuteur").wait_for(state="visible")
    assert await page.locator("#panneau-assistant").count() == 0
    await page.evaluate("Panneaux.fermer('minuteur')")

    # Rien : le message le dit ; la recherche vidée retrouve les tutoriels de l'écran.
    await page.keyboard.press("Control+k")
    assert await chercher(page, "zzzz") == []
    assert "Rien ne correspond" in await page.locator("#assistantGuides").inner_text()
    await page.locator("#assistantRecherche").fill("")
    assert (
        await page.locator("[data-as-acces]").count() == 0
        and "pour cet écran" in await page.locator("#assistantNombreTexte").inner_text()
    )

    # Remplacement : ni Résultats, ni Réglages, ni actions de la classe ; Préparer, l'appel et les outils restent.
    await page.evaluate("ModeRemplacant.noter(true);Remplacant.montrerLeMode()")
    noms = (
        [n for _, n in await chercher(page, "bilan")]
        + [n for _, n in await chercher(page, "metiers")]
        + [n for _, n in await chercher(page, "sauvegarde")]
    )
    assert "Métiers de la semaine" not in noms and not any(n.startswith(("Résultats", "Réglages")) for n in noms), noms
    assert "Plan de classe" in [n for _, n in await chercher(page, "plan")]
    assert "Appel" in [n for _, n in await chercher(page, "absent")]
    assert ["Outil", "Minuteur"] in await chercher(page, "minuteur")


async def controler_raccourci_pendant_un_dialogue(ctx, page, erreurs):
    """Pendant un tutoriel ou un dialogue, Ctrl+K ne fait rien."""
    # Pendant un tutoriel ou un dialogue, Ctrl+K ne fait rien.
    await page.evaluate("ModeRemplacant.noter(false);Remplacant.montrerLeMode();Panneaux.fermer('assistant')")
    await page.evaluate("Dialogue.confirmer('Test', {}), 0")
    await page.keyboard.press("Control+k")
    assert await page.locator("#panneau-assistant").count() == 0
    await page.evaluate("Dialogue.fermer(null)")
    assert not erreurs, erreurs
    await ctx.close()


async def main():
    """Lance le navigateur et vérifie la recherche de l'assistant aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            ctx = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
            page = await ctx.new_page()
            erreurs = []
            page.on("pageerror", lambda e: erreurs.append(str(e)))
            # une ressource du réseau injoignable (vérification des mises à jour, hors ligne) n'est pas une erreur de la page
            page.on(
                "console",
                lambda message: (
                    erreurs.append("Console : " + message.text)
                    if message.type == "error" and "Failed to load resource" not in message.text
                    else None
                ),
            )
            await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
            await page.goto(url() + "?t=2026-11-09T10:20")
            await controler_moteur_de_recherche(largeur, page)
            await controler_recherche_outils_reglages_sites(page)
            await controler_raccourci_pendant_un_dialogue(ctx, page, erreurs)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
