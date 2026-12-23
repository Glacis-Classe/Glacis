"""Le cœur (Store, Dossier, vues, panneaux) passe par des points d'accroche au lieu de couches.
Accroches appelées dans l'ordre, erreur d'un abonné notée sans bloquer les autres, vue retenue puis forcée,
semaine type non enregistrée, gel des écritures, clé « themes » gérée à part. Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def verifier(navigateur, nom, dossier):
    """Vérifie les points d'accroche du cœur sur une édition de la page."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")

    # 1. Accroches attendues (« rafraichir » n'a plus d'abonné depuis la fin du bandeau de la date, novembre 2026)
    resultat = await page.evaluate("Object.fromEntries(Object.entries(Crochets.liste).map(([k, l]) => [k, l.length]))")
    for k, n in {
        "dossier:branche": 2,
        "dossier:recharge": 1,
        "vue:quitter": 1,
        "vue:affichee": 2,
        "panneau:demande": 1,
        "panneau:ouvert": 2,
        "panneau:fermeture": 2,
    }.items():
        assert resultat.get(k, 0) >= n, f"accroche {k} : {resultat.get(k)} abonné(s)"

    # 2. Ordre, erreur isolée et notée dans le journal
    resultat = await page.evaluate("""() => { JournalErreurs.vider(); const vu = [];
      Crochets.sur('essai', () => vu.push(1)); Crochets.sur('essai', () => { throw new Error('abonné en panne'); }); Crochets.sur('essai', () => vu.push(3));
      Crochets.annoncer('essai'); return [vu, JournalErreurs.liste().map(e => e.message)]; }""")
    assert resultat[0] == [1, 3] and any("abonné en panne" in message for message in resultat[1]), (
        f"accroches : {resultat}"
    )
    erreurs.clear()

    # 3. Vue retenue par un abonné, puis forcée ; animation et dock passent par vue:affichee
    resultat = await page.evaluate("""() => { Crochets.sur('vue:quitter', (de, v) => !(v === 'rit' && window._retenir));
      window._retenir = true; afficherVue('rit'); const a = vue; afficherVue('rit', {force:true}); const b = vue;
      window._retenir = false; afficherVue('tab'); const t = document.body.classList.contains('vueTab'); afficherVue('journee');
      return [a, b, t, document.body.classList.contains('vueTab')]; }""")
    assert resultat == ["journee", "rit", True, False], f"vues : {resultat}"

    # 4. Semaine type non enregistrée : on demande avant de quitter Préparer
    resultat = await page.evaluate("""async () => { afficherVue('prep'); Preparer.sale = true; let demande = 0;
      const q = Preparer.quitterType; Preparer.quitterType = async () => { demande++; return false; };
      afficherVue('journee'); await new Promise(r => setTimeout(r, 50)); const reste = vue;
      Preparer.quitterType = async () => { demande++; Preparer.sale = false; return true; };
      afficherVue('journee'); await new Promise(r => setTimeout(r, 50));
      Preparer.quitterType = q; return [demande, reste, vue]; }""")
    assert resultat == [2, "prep", "journee"], f"semaine type : {resultat}"

    # 5. Panneaux : ouverture, réduction puis réouverture qui restaure, fermeture
    await page.evaluate("OUTILS.find(o => o.id === 'horloge').ouvrir()")
    await page.wait_for_timeout(300)
    await page.evaluate("document.querySelector('#panneau-horloge .boutonReduirePanneau').click()")
    await page.wait_for_timeout(400)
    await page.evaluate("Panneaux.ouvrir('horloge', {titre:'', icone:'horloge', largeur:20, h:20}, () => {})")
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#fenetresReduites .pastilleFenetre').length, getComputedStyle(document.getElementById('panneau-horloge')).display]"
    )
    assert resultat == [0, "flex"], f"réouverture d'une fenêtre réduite : {resultat}"
    await page.evaluate("Panneaux.fermer('horloge')")
    await page.wait_for_timeout(200)
    assert await page.locator("#panneau-horloge").count() == 0, "fermeture"

    # 6. Données : gel des écritures, clé « themes » gérée à part, lecture d'une clé absente
    resultat = await page.evaluate("""async () => { await Dossier.brancher(await navigator.storage.getDirectory());
      clearTimeout(Store.minuterie); Store.attente.clear();
      Store.gele = true; Store.set('cantine', {habitudes:{}, gel:1}); const gel = [Store.attente.size, Store.get('cantine').gel];
      Store.gele = false;
      Store.set('themes', {packs:{}}); const th = Store.attente.has('themes');
      const absent = await Store.lireCle('jour:2020-01-01');
      return [gel, th, absent]; }""")
    assert resultat == [[0, 1], False, None], f"données : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : accroches du cœur vérifiées", flush=True)
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie les points d'accroche du cœur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=60)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
