"""Dossier synchronisé (Insync, Google Drive, OneDrive) : un fichier momentanément absent ou à moitié écrit pendant que
le client de synchronisation le remplace ne doit jamais faire perdre la classe (22 novembre
2026). Glacis relit avant de conclure ; un fichier qui reste illisible est copié à côté avant tout remplacement.
Prénoms fictifs. Voir coeur/stockage.js (Store.charger)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ELEVES = '{"liste": ["Alice", "Bruno", "Chloé"], "horsTirage": []}'


async def preparer(page):
    """Une classe déjà enregistrée dans le dossier (élèves compris), puis Glacis prêt à la relire."""
    await page.goto(url("Glacis.html", ""))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        """async e => {
      await Dossier.brancher(await navigator.storage.getDirectory()); Store.REPRISES = [60, 120, 240];
      await Store.ecrire(Store.chemin('eleves'), e); await Store.vider(); await Store.charger(['eleves', 'prefs']);   // ce poste a vu les fichiers
      window.reponses = []; window._lire = Store.lire;
      // Store.lire suit ce que voit le disque ; le scénario y glisse ce que fait la synchronisation (absent, à moitié écrit)
      Store.lire = async function(c, s){ const r = window.reponses.length && c === this.chemin('eleves') ? window.reponses.shift() : undefined;
        return r === undefined ? window._lire.call(this, c, s) : (r === 'absent' ? null : r); };
    }""",
        ELEVES,
    )


async def main():
    """Vérifie qu'un fichier absent un instant ou à moitié écrit est relu et que la classe reste intacte."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        page = await ctx.new_page()
        erreurs = []
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await preparer(page)
        toasts = "[...document.querySelectorAll('.toast')].map(t => t.textContent)"

        # 1. fichier absent un instant (la synchronisation le remplace) : relu, jamais recréé vide
        resultat = await page.evaluate(
            f"""async () => {{ window.reponses = ['absent', 'absent']; Store.mem.eleves = {{liste:[], horsTirage:[]}};
          await Store.charger(['eleves', 'prefs']);
          return [Store.mem.eleves.liste, JSON.parse(await window._lire.call(Store, Store.chemin('eleves'))).liste, {toasts}]; }}"""
        )
        assert (
            resultat[0] == ["Alice", "Bruno", "Chloé"]
            and resultat[1] == ["Alice", "Bruno", "Chloé"]
            and not any("illisible" in erreur for erreur in resultat[2])
        ), f"absent un instant : {resultat}"
        print("fichier absent un instant : relu, la classe reste intacte")

        # 2. fichier à moitié écrit un instant : relu, aucune alerte, aucune copie
        resultat = await page.evaluate(
            f"""async () => {{ window.reponses = ['{{"liste": ["Ali']; Store.mem.eleves = {{liste:[], horsTirage:[]}};
          await Store.charger(['eleves', 'prefs']);
          const l = []; for await (const [n] of (await Store.sousDossier(['reglages'], false)).entries()) l.push(n);
          return [Store.mem.eleves.liste, {toasts}.filter(t => /illisible/.test(t)).length, l.filter(n => /illisible/.test(n))]; }}"""
        )
        assert resultat == [["Alice", "Bruno", "Chloé"], 0, []], f"à moitié écrit un instant : {resultat}"
        print("fichier à moitié écrit un instant : relu, ni alerte ni copie")

        # 3. fichier qui reste illisible : copie gardée à côté, une alerte, la mémoire n'est pas remplacée par le morceau
        resultat = await page.evaluate(
            f"""async () => {{ const morceau = '{{"liste": ["Alice", "Bru'; window.reponses = [morceau, morceau, morceau, morceau];
          await Store.charger(['eleves', 'prefs']);
          const d = await Store.sousDossier(['reglages'], false), copies = [];
          for await (const [n, h] of d.entries()) if (/^eleves\\.json\\.illisible-\\d{{4}}-\\d\\d-\\d\\d-\\d{{4}}$/.test(n)) copies.push(await (await h.getFile()).text());
          return [copies, {toasts}.filter(t => /Fichier illisible : reglages\\/eleves\\.json\\. Une copie a été gardée/.test(t)).length,
                  JournalErreurs.liste().some(e => /reglages\\/eleves\\.json illisible \\(copie/.test(e.endroit || ''))]; }}"""
        )
        assert (
            resultat[0] == ['{"liste": ["Alice", "Bru'] and resultat[1] == 1 and resultat[2]
        ), f"illisible durablement : {resultat}"
        print("fichier qui reste illisible : copie gardée à côté, une alerte, noté au journal des erreurs")

        # 4. dossier neuf (fichiers jamais vus par ce poste) : création immédiate, sans attente
        resultat = await page.evaluate(
            """async () => { Store.lire = window._lire; const d = await navigator.storage.getDirectory();
          for await (const [n] of d.entries()) await d.removeEntry(n, {recursive:true}); localStorage.removeItem(MC + '-fichiers-vus');
          await Dossier.brancher(d); Store.REPRISES = [3000, 3000, 3000]; const t0 = performance.now();
          await Store.charger(['eleves', 'prefs']); return [Math.round(performance.now() - t0) < 2500, (await Store.lire(Store.chemin('eleves'))) !== null]; }"""
        )
        assert resultat == [True, True], f"dossier neuf : {resultat}"
        print("dossier neuf : fichiers créés tout de suite")
        assert not erreurs, erreurs
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
