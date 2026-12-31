"""Réinitialisation cachée (demarrage/reinitialisation.js ). Déclenchement : 7 clics rapides sur la ligne « Version » des Réglages (6 ne suffisent pas) ;
code de protection redemandé (annuler : rien ne s'ouvre) ; « Tout effacer » grisé tant que RÉINITIALISER n'est pas
tapé (accents et majuscules indifférents) ; Annuler n'efface rien ; « Ce navigateur et le dossier » grisé sans dossier.
Ce navigateur seulement : clés de Glacis effacées (celles d'une autre page gardées), base du navigateur supprimée,
page rechargée sur l'écran d'accueil. Avec le dossier : sauvegarde complète faite AVANT, puis réglages, calendrier,
tout ce que Glacis a rangé effacé (le détail : tests/logique/dossier-a-effacer.test.js). Aucun prénom d'élève.
Limite : « le dossier reste désigné » (clé « dossier » gardée dans la base) n'est pas vérifiable ici : recharger une page
qui a gardé un dossier de test (navigator.storage) dans sa base ferme la page sous Chromium."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

CLIQUER = """n => { const p = [...document.querySelectorAll('#panneau-reglages p.small')].find(x => /^Version /.test(x.textContent.trim()));
  for (let i = 0; i < n; i++) p.click(); return 0; }"""


async def demarrer(page):
    """Ouvre Glacis, passe l'écran de départ et ferme les fenêtres qui s'ouvrent seules."""
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast,.fondDeDialogue').forEach(t => t.remove()), 0")


async def ouvrir_dialogue(page):
    """Ouvre le dialogue de réinitialisation depuis les Réglages, par six clics."""
    if not await page.evaluate("!!document.querySelector('#panneau-reglages')"):
        await page.evaluate("ouvrirReglages(), 0")
    await page.wait_for_selector("#panneau-reglages p.small")
    await page.evaluate(CLIQUER, 7)
    await page.wait_for_selector("#champMotReinitialisation")


async def verifier_le_declenchement(evaluer_js, page):
    """Vérifie le déclenchement de la réinitialisation : six clics, code redemandé, annulation."""
    # ---------- déclenchement ----------
    await evaluer_js("ouvrirReglages(), 0")
    await page.wait_for_selector("#panneau-reglages p.small")
    await evaluer_js(CLIQUER, 6)
    await page.wait_for_timeout(200)
    verifier(await evaluer_js("!document.querySelector('#champMotReinitialisation')"), "6 clics : rien")
    await evaluer_js("Reinit.clics = [], 0")
    # ---------- code de protection redemandé ----------
    await evaluer_js("(() => { const p = Store.get('prefs'); p.codeHash = 'essai'; Store.set('prefs', p); })(), 0")
    await evaluer_js(CLIQUER, 7)
    await page.wait_for_selector(".fondDeDialogue .codeSecretPave")
    await page.click(".fondDeDialogue [data-annuler]")
    await page.wait_for_timeout(200)
    verifier(
        await evaluer_js("!document.querySelector('#champMotReinitialisation')"),
        "code redemandé ; annulé : la réinitialisation ne s'ouvre pas",
    )
    await evaluer_js(
        "(() => { const p = Store.get('prefs'); delete p.codeHash; Store.set('prefs', p); Reinit.clics = []; })(), 0"
    )

    # ---------- le mot de confirmation ----------
    await evaluer_js(
        "localStorage.setItem('autre-page', 'gardée'); localStorage.setItem(PREFIXE_DES_CLES + '-essai', '1'); sessionStorage.setItem('x', '1'); Store.set('prefs', {...Store.get('prefs'), essaiReinit:true}), 0"
    )
    await evaluer_js("Store.vider().then(() => DossierRetenu.set('essai-reinit', 1))")
    await ouvrir_dialogue(page)
    verifier(
        await evaluer_js("document.querySelector('[name=rsP][value=tout]').disabled"),
        "sans dossier : « Ce navigateur et le dossier » grisé",
    )
    verifier(
        await evaluer_js("document.querySelector('.fondDeDialogue [data-ok]').disabled"),
        "« Tout effacer » grisé au départ",
    )
    await page.fill("#champMotReinitialisation", "REINITIALISE")
    verifier(
        await evaluer_js("document.querySelector('.fondDeDialogue [data-ok]').disabled"),
        "mot incomplet : toujours grisé",
    )
    await page.fill("#champMotReinitialisation", "réinitialiser")
    verifier(
        not await evaluer_js("document.querySelector('.fondDeDialogue [data-ok]').disabled"),
        "« réinitialiser » en minuscules accentuées : accepté",
    )
    await page.click(".fondDeDialogue [data-annuler]")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer_js(
            "[localStorage.getItem(PREFIXE_DES_CLES + '-essai'), sessionStorage.getItem('x'), !!document.querySelector('.fondDeDialogue')]"
        )
        == ["1", "1", False],
        "Annuler : rien n'est effacé",
    )


async def verifier_ce_navigateur_seulement(page, evaluer_js, contexte, navigateur):
    """Vérifie la réinitialisation de ce navigateur seulement."""
    # ---------- ce navigateur seulement ----------
    await ouvrir_dialogue(page)
    await page.fill("#champMotReinitialisation", "RÉINITIALISER")
    async with page.expect_navigation(timeout=15000):
        await page.press("#champMotReinitialisation", "Enter")
    await page.wait_for_selector("#btnStart")
    # au rechargement, Glacis recrée ses réglages par défaut : on vérifie que les anciennes valeurs ont disparu
    resultat = await evaluer_js(
        """async () => [localStorage.getItem('autre-page'), localStorage.getItem(PREFIXE_DES_CLES + '-essai'), sessionStorage.getItem('x'),
          !!Store.get('prefs').essaiReinit, await DossierRetenu.get('essai-reinit') ?? null]"""
    )
    verifier(
        resultat == ["gardée", None, None, False, None],
        f"navigateur : clés et réglages de Glacis effacés, clé d'une autre page gardée, session et base du navigateur vidées ({resultat})",
    )
    verifier(
        await evaluer_js("document.querySelector('#btnStart').offsetParent !== null"),
        "page rechargée sur l'écran d'accueil",
    )

    # ---------- avec le dossier : sauvegarde d'abord ----------
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await evaluer_js("document.querySelectorAll('.toast,.fondDeDialogue').forEach(t => t.remove()), 0")
    resultat = await evaluer_js("""async () => { const racine = await navigator.storage.getDirectory();
          for await (const n of racine.keys()) await racine.removeEntry(n, {recursive:true});
          await Dossier.brancher(racine); await DossierRetenu.set('essai-reinit', 1); Store.set('prefs', {...Store.get('prefs'), essaiReinit:true}); Store.set('fiches', {fiches:[]}); await Store.vider();
          const noms = []; for await (const n of racine.keys()) noms.push(n); return noms.sort(); }""")
    verifier("reglages" in resultat, f"dossier de test branché, réglages écrits : {resultat}")
    await ouvrir_dialogue(page)
    verifier(
        not await evaluer_js("document.querySelector('[name=rsP][value=tout]').disabled"),
        "avec un dossier : l'option est proposée",
    )
    await evaluer_js("document.querySelector('[name=rsP][value=tout]').checked = true, 0")
    await page.fill("#champMotReinitialisation", "RÉINITIALISER")
    async with page.expect_navigation(timeout=30000):
        await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_selector("#btnStart")
    resultat = await evaluer_js("""async () => { const racine = await navigator.storage.getDirectory(), noms = [];
          for await (const n of racine.keys()) noms.push(n);
          const sv = []; try { for await (const n of (await racine.getDirectoryHandle('sauvegardes')).keys()) sv.push(n); } catch {}
          let gardeReglages = false; for (const n of sv){ try { const d = await (await racine.getDirectoryHandle('sauvegardes')).getDirectoryHandle(n); await d.getDirectoryHandle('reglages'); gardeReglages = true; } catch {} }
          const db = await DossierRetenu.ouvrir(), cles = await new Promise(res => { const q = db.transaction('kv').objectStore('kv').getAllKeys(); q.onsuccess = () => res(q.result); });
          return {noms:noms.sort(), sv, gardeReglages, cles}; }""")
    verifier(
        resultat["noms"] == ["documents", "sauvegardes", "themes"],
        f"dossier : données de la classe effacées ({resultat['noms']})",
    )
    verifier(
        [n for n in resultat["sv"] if n.startswith("avant-reinitialisation_2026-11-05_")] and resultat["gardeReglages"],
        f"sauvegarde complète (réglages compris) faite avant d'effacer : {resultat['sv']}",
    )
    verifier("essai-reinit" not in resultat["cles"], f"base du navigateur : données effacées ({resultat['cles']})")
    await contexte.close()
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie la réinitialisation, puis écrit les erreurs rencontrées."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(
            playwright, args=["--allow-file-access-from-files"]
        )  # dossier de test (navigator.storage)
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        page = await contexte.new_page()
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        evaluer_js = page.evaluate
        await demarrer(page)

        await verifier_le_declenchement(evaluer_js, page)
        await verifier_ce_navigateur_seulement(page, evaluer_js, contexte, navigateur)
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
