"""Une modification faite juste avant de fermer ou recharger la page n'est pas perdue, dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def lire_l_etat(page, prefixe):
    """Lit l'état de la cantine à quatre endroits : mémoire, copie locale, file d'attente et disque."""
    return await page.evaluate(
        """async p => ({
      mem:Store.get('cantine').marque || null,
      copie:JSON.parse(localStorage.getItem(p + ':cantine'))?.marque || null,
      attente:HorsLigne.liste(),
      disque:Store.dir ? JSON.parse(await Store.lire(Store.chemin('cantine'))).marque || null : null,
      messages:[...document.querySelectorAll('.toast')].map(x => x.textContent).slice(-3),   // pour comprendre un échec
      erreursJournal:JournalErreurs.liste().map(e => e.message).slice(-3),
    })""",
        prefixe,
    )


async def verifier_edition(navigateur, nom, dossier, prefixe):
    """Vérifie qu'une modification faite juste avant de fermer ou de recharger la page n'est pas perdue."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))

    async def recharger():
        await page.reload()
        await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")

    async def ouvrir_et_brancher():
        """Attend la page, relie un dossier, puis laisse finir la sauvegarde du démarrage."""
        await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
        await page.evaluate("async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }")
        # la sauvegarde du démarrage enregistre d'abord ce qui attend : encore en cours, elle écrirait la modification qu'on guette
        await page.wait_for_function("Sauvegarde.autoFaite === Store.dir")

    await page.goto(url(nom, dossier))
    await ouvrir_et_brancher()
    await page.evaluate("() => { Store.set('cantine', {habitudes:{}, marque:'A'}); }")
    await page.evaluate("async () => { clearTimeout(Store.minuterie); await Store.vider(); }")
    etat_final = await lire_l_etat(page, prefixe)
    assert etat_final["disque"] == "A" and etat_final["attente"] == [] and etat_final["copie"] is None, etat_final

    # 1. Modification puis rechargement immédiat (avant le délai de 700 ms) : rien n'est perdu. La minuterie est arrêtée : sur un
    #    ordinateur chargé, le rechargement tarde, l'écriture est déjà faite et il n'y a plus de copie à trouver.
    await page.evaluate("() => { Store.set('cantine', {habitudes:{}, marque:'B'}); clearTimeout(Store.minuterie); }")
    await recharger()
    etat_final = await lire_l_etat(page, prefixe)
    assert etat_final["copie"] == "B" and "cantine" in etat_final["attente"], etat_final
    await ouvrir_et_brancher()
    etat_final = await lire_l_etat(page, prefixe)
    assert etat_final["disque"] == etat_final["mem"] == "B", etat_final
    assert etat_final["attente"] == [] and etat_final["copie"] is None, etat_final
    print(f"{prefixe} : modification juste avant le rechargement conservée puis versée", flush=True)

    # 2. Écriture en cours au moment de la fermeture : la valeur est aussi recopiée.
    await page.evaluate("""() => {
      window._ecrireTest = Store.ecrire;
      Store.ecrire = async function(chemin, texte) {
        if (chemin === this.chemin('cantine')) await new Promise(() => {});   // ne finit jamais
        return window._ecrireTest.call(this, chemin, texte);
      };
      Store.set('cantine', {habitudes:{}, marque:'C'});
      clearTimeout(Store.minuterie); Store.vider();
    }""")
    await page.wait_for_function("Store.enCours.has('cantine')")
    await recharger()
    etat_final = await lire_l_etat(page, prefixe)
    assert etat_final["copie"] == "C" and "cantine" in etat_final["attente"], etat_final
    await ouvrir_et_brancher()
    etat_final = await lire_l_etat(page, prefixe)
    assert etat_final["disque"] == "C" and etat_final["attente"] == [] and etat_final["copie"] is None, etat_final
    print(f"{prefixe} : écriture interrompue par la fermeture, valeur retrouvée", flush=True)

    # 3. Les préférences aussi attendent dans le navigateur, puis rejoignent le dossier : un réglage changé juste avant de fermer reste.
    await page.evaluate(
        "() => { Store.set('prefs', { ...Store.get('prefs'), transition: 7 }); clearTimeout(Store.minuterie); }"
    )
    await recharger()
    assert "prefs" in (await lire_l_etat(page, prefixe))["attente"], (
        "les préférences changées juste avant de fermer attendent le dossier"
    )
    await ouvrir_et_brancher()
    assert (await lire_l_etat(page, prefixe))["attente"] == [], "les préférences sont versées dans le dossier"
    assert await page.evaluate("async () => JSON.parse(await Store.lire(Store.chemin('prefs'))).transition") == 7
    assert not erreurs, erreurs
    print(f"{prefixe} : fermeture rapide vérifiée")
    await contexte.close()


async def main():
    """Joue le scénario de fermeture rapide et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            await asyncio.wait_for(verifier_edition(navigateur, "Glacis.html", "", "glacis"), timeout=45)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
