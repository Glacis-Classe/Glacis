"""Dossier synchronisé (Nuage, Insync, OneDrive) : un fichier momentanément absent ou à moitié écrit pendant que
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


async def copie_au_demarrage(page, apres_copie):
    """Ferme la page avec des fiches de l'Atelier pas encore écrites (une vieille copie traînant dans la base du
    navigateur), la rouvre et rend ce que le dossier contient ensuite."""
    await page.goto(url("Glacis.html", ""))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        """async plein => {
      await Dossier.brancher(await navigator.storage.getDirectory());
      Store.set('atelier', {fiches: [], essai: 'ancienne'}); await Store.vider();
      await DossierRetenu.set('store:atelier', {fiches: [], essai: 'perimee'});
      const garder = Storage.prototype.setItem;
      if (plein) Storage.prototype.setItem = function(cle, texte){
        if (cle.endsWith(':atelier')) throw new DOMException('plein', 'QuotaExceededError'); return garder.call(this, cle, texte); };
      Store.set('atelier', {fiches: [], essai: 'nouvelle'}); Store.sauverAvantFermeture(); Store.geler();
      Storage.prototype.setItem = garder; await DossierRetenu.get('store:atelier');
    }""",
        apres_copie == "base",
    )
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    return await page.evaluate(
        """async () => { await Dossier.brancher(await navigator.storage.getDirectory()); await Store.charger(['atelier']);
      return [JSON.parse(await Store.lire(Store.chemin('atelier'))).essai, HorsLigne.liste()]; }"""
    )


async def copies_de_secours(page):
    """La copie faite à la fermeture revient dans le dossier, qu'elle soit partie dans le stockage local ou, faute de
    place, dans la base du navigateur ; une clé sans aucune copie ne bloque pas la lecture de son fichier."""
    for lieu in ("stockage local", "base"):
        resultat = await copie_au_demarrage(page, lieu)
        assert resultat == ["nouvelle", []], f"copie de secours ({lieu}) : {resultat}"
    resultat = await page.evaluate(
        """async () => { HorsLigne.ajouter('eleves'); delete Store.memoire.eleves;
      localStorage.removeItem(PREFIXE_DES_CLES + ':eleves');
      await Store.ecrire(Store.chemin('eleves'), '{"liste": ["Dina"], "horsTirage": []}'); await Store.charger(['eleves']);
      return [Store.memoire.eleves.liste, HorsLigne.liste()]; }"""
    )
    assert resultat == [["Dina"], []], f"clé sans copie : {resultat}"
    print("copies de secours : la plus récente revient dans le dossier, une clé sans copie ne le masque pas")


async def poste_sans_stockage(page):
    """Navigateur plein ou stockage refusé : le poste garde un nom et un identifiant stable."""
    resultat = await page.evaluate(
        """() => { const lire = Storage.prototype.getItem, garder = Storage.prototype.setItem;
      const refuser = () => { throw new DOMException('refusé', 'SecurityError'); };
      Storage.prototype.getItem = Storage.prototype.setItem = refuser;
      try { return [!!Dossier.poste(), !!Dossier.posteId(), Dossier.posteId() === Dossier.posteId()]; }
      finally { Storage.prototype.getItem = lire; Storage.prototype.setItem = garder; } }"""
    )
    assert resultat == [True, True, True], f"poste sans stockage : {resultat}"
    print("stockage du navigateur refusé : le poste garde son nom et son identifiant")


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
            f"""async () => {{ window.reponses = ['absent', 'absent']; Store.memoire.eleves = {{liste:[], horsTirage:[]}};
          await Store.charger(['eleves', 'prefs']);
          return [Store.memoire.eleves.liste, JSON.parse(await window._lire.call(Store, Store.chemin('eleves'))).liste, {toasts}]; }}"""
        )
        assert (
            resultat[0] == ["Alice", "Bruno", "Chloé"]
            and resultat[1] == ["Alice", "Bruno", "Chloé"]
            and not any("illisible" in erreur for erreur in resultat[2])
        ), f"absent un instant : {resultat}"
        print("fichier absent un instant : relu, la classe reste intacte")

        # 2. fichier à moitié écrit un instant : relu, aucune alerte, aucune copie
        resultat = await page.evaluate(
            f"""async () => {{ window.reponses = ['{{"liste": ["Ali']; Store.memoire.eleves = {{liste:[], horsTirage:[]}};
          await Store.charger(['eleves', 'prefs']);
          const l = []; for await (const [n] of (await Store.sousDossier(['reglages'], false)).entries()) l.push(n);
          return [Store.memoire.eleves.liste, {toasts}.filter(t => /illisible/.test(t)).length, l.filter(n => /illisible/.test(n))]; }}"""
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
        assert resultat[0] == ['{"liste": ["Alice", "Bru'] and resultat[1] == 1 and resultat[2], (
            f"illisible durablement : {resultat}"
        )
        print("fichier qui reste illisible : copie gardée à côté, une alerte, noté au journal des erreurs")

        # 4. dossier neuf (fichiers jamais vus par ce poste) : création immédiate, sans attente
        resultat = await page.evaluate(
            """async () => { Store.lire = window._lire; const d = await navigator.storage.getDirectory();
          for await (const [n] of d.entries()) await d.removeEntry(n, {recursive:true}); localStorage.removeItem(PREFIXE_DES_CLES + '-fichiers-vus');
          await Dossier.brancher(d); Store.REPRISES = [3000, 3000, 3000]; const t0 = performance.now();
          await Store.charger(['eleves', 'prefs']); return [Math.round(performance.now() - t0) < 2500, (await Store.lire(Store.chemin('eleves'))) !== null]; }"""
        )
        assert resultat == [True, True], f"dossier neuf : {resultat}"
        print("dossier neuf : fichiers créés tout de suite")
        await poste_sans_stockage(page)
        await copies_de_secours(page)
        assert not erreurs, erreurs
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
