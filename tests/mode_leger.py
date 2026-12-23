"""Mode léger (réglage du poste) : sans flou ni transitions, animations à leur état final, signaux conservés ;
proposé une seule fois sur un PC modeste. Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

MODESTE = "Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => 2});"


async def ouvrir_en_mode_leger(nom, dossier, prefixe, navigateur):
    """Ouvre Glacis, vérifie le mode léger actif par défaut et sa proposition."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    await contexte.add_init_script(MODESTE)
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    assert await page.evaluate("document.body.classList.contains('leger')") is False, "actif par défaut"

    # 1. PC modeste : proposition une seule fois, au démarrage, sans bandeau (10 novembre 2026) : « conseillé ici » dans les Réglages
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    toasts = await page.evaluate("[...document.querySelectorAll('.toast')].map(t => t.textContent)")
    assert not any("mode léger" in toast for toast in toasts), f"bandeau affiché : {toasts}"
    assert await page.evaluate(f"localStorage.getItem('{prefixe}-leger-propose')") == "1"

    # 2. Réglages : case « conseillé ici », activation
    if prefixe == "glremp":  # édition remplaçant : saisie des prénoms au premier démarrage
        await page.wait_for_selector("#champPrenomsRemplacant", timeout=8000)
        await page.fill("#champPrenomsRemplacant", "Alice, Bruno")
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(600)
        await page.evaluate("Panneaux.fermer('remp')")
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove()); ouvrirReglages()")
    await page.wait_for_timeout(500)
    assert "Conseillé ici" in await page.inner_text("#panneau-reglages"), "conseil absent"
    await page.check("#reglagesLeger")
    await page.wait_for_timeout(150)
    resultat = await page.evaluate(f"""() => {{
      const p = document.querySelector('#panneau-reglages'), s = getComputedStyle(p);
      const a = document.body.animate([{{opacity:1}}, {{opacity:1}}], {{duration:800, delay:300}});
      const sig = document.createElement('span'); sig.className = 'minuteurDisque alerte'; document.body.append(sig);
      const r = [document.body.classList.contains('leger'), localStorage.getItem('{prefixe}-leger'), s.backdropFilter, s.transitionDuration,
                 Mouv.reduit(), a.effect.getTiming().duration, getComputedStyle(sig).animationIterationCount];
      sig.remove(); return r; }}""")
    assert (
        resultat[0] is True
        and resultat[1] == "1"
        and resultat[2] == "none"
        and resultat[3].split(",")[0].strip() == "0s"
    ), f"mode léger : {resultat}"
    assert resultat[4] is True and resultat[5] == 0 and resultat[6] == "infinite", f"animations et signaux : {resultat}"
    # en mode léger, une animation d'une minute dure 0 ms : elle finit à la prochaine image, bien avant 3 s (une machine
    # de test chargée peut espacer ses images de plusieurs centaines de ms, surtout sous WebKit) ; sans le mode léger, elle
    # ne finirait pas à temps
    fin = await page.evaluate(
        "new Promise(res => { const a = document.body.animate([{opacity:1}, {opacity:1}], 60000); a.onfinish = () => res(true); setTimeout(() => res(false), 3000); })"
    )
    assert fin, "une animation en mode léger ne se termine pas"
    return contexte, page, erreurs, toasts, resultat


async def verifier_fermeture_et_rechargement(page, contexte, erreurs, prefixe):
    """Les Réglages se ferment normalement ; le mode léger est gardé après rechargement, n'est pas proposé une
    seconde fois, puis se désactive."""
    # une fenêtre s'ouvre et se ferme normalement
    await page.evaluate("Panneaux.fermer('reglages')")
    await page.wait_for_timeout(200)
    assert await page.locator("#panneau-reglages").count() == 0, "fermeture des Réglages"

    # 3. Gardé après rechargement, appliqué dès le chargement, puis désactivable
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    assert await page.evaluate("document.body.classList.contains('leger')"), "non gardé après rechargement"
    await page.click("#btnStart")
    await page.wait_for_timeout(500)
    toasts = await page.evaluate("[...document.querySelectorAll('.toast')].map(t => t.textContent)")
    assert not any("mode léger" in toast for toast in toasts), "proposition répétée"
    await page.evaluate("ouvrirReglages()")
    await page.wait_for_timeout(500)
    await page.uncheck("#reglagesLeger")
    await page.wait_for_timeout(150)
    resultat = await page.evaluate(
        f"[document.body.classList.contains('leger'), localStorage.getItem('{prefixe}-leger'), getComputedStyle(document.querySelector('#panneau-reglages')).backdropFilter]"
    )
    assert resultat[0] is False and resultat[1] == "0" and resultat[2] != "none", f"désactivation : {resultat}"
    assert not erreurs, erreurs
    await contexte.close()


async def verifier_pc_puissant(navigateur, nom, dossier):
    """Sur un ordinateur puissant, le mode léger n'est pas proposé."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    await contexte.add_init_script(
        "Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => 12}); Object.defineProperty(navigator, 'deviceMemory', {get: () => 8});"
    )
    page = await contexte.new_page()
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    toasts = await page.evaluate("[...document.querySelectorAll('.toast')].map(t => t.textContent)")
    assert not any("mode léger" in toast for toast in toasts), "proposé sur un PC puissant"
    await contexte.close()
    print(f"{nom} : mode léger vérifié", flush=True)


async def verifier(navigateur, nom, dossier, prefixe):
    """Vérifie le mode léger : proposé à un ordinateur lent, une seule fois, sans gêner les fenêtres."""
    contexte, page, erreurs, _, _ = await ouvrir_en_mode_leger(nom, dossier, prefixe, navigateur)
    await verifier_fermeture_et_rechargement(page, contexte, erreurs, prefixe)
    await verifier_pc_puissant(navigateur, nom, dossier)


async def main():
    """Joue le scénario du mode léger et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", "", "glacis"), timeout=60)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
