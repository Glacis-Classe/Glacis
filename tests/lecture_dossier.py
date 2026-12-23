"""Une lecture refusée ne doit ni initialiser ni écraser un fichier existant."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def verifier(navigateur, nom, dossier, prefixe):
    """Vérifie qu'une lecture refusée du dossier ne crée ni n'écrase aucun fichier existant."""
    contexte = await navigateur.new_context()
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        """async p => {
      Store.dir = await navigator.storage.getDirectory();
      await Store.ecrire(Store.chemin('eleves'), JSON.stringify({liste:['Alice']}));
      localStorage.setItem(p + ':eleves', JSON.stringify({liste:['Bruno']}));
      window._sousDossier = Store.sousDossier;
      window._ecrire = Store.ecrire;
      window._ecritures = 0;
      Store.ecrire = async function(chemin, texte) {
        if (chemin === this.chemin('eleves')) window._ecritures++;
        return window._ecrire.call(this, chemin, texte);
      };
      Store.sousDossier = async function(parts, creer) {
        const d = await window._sousDossier.call(this, parts, creer);
        if (creer || parts.join('/') !== 'reglages') return d;
        return {getFileHandle: async (n, o) => {
          const f = await d.getFileHandle(n, o);
          return n !== 'eleves.json' ? f : {getFile: async () => {
            throw new DOMException('Lecture refusée pour le test', window._erreurLecture);
          }};
        }};
      };
    }""",
        prefixe,
    )
    for erreur in ["NotReadableError", "NotAllowedError", "TypeMismatchError"]:
        resultat = await page.evaluate(
            """async nom => {
          window._erreurLecture = nom;
          let erreur = null;
          try { await Dossier.brancher(await navigator.storage.getDirectory()); } catch (e) { erreur = e.name; }
          return {erreur, ecritures:window._ecritures, deconnecte:Store.dir === null};
        }""",
            erreur,
        )
        assert resultat == {"erreur": erreur, "ecritures": 0, "deconnecte": True}, resultat
        assert await page.evaluate("p => JSON.parse(localStorage.getItem(p + ':eleves')).liste", prefixe) == ["Bruno"]

    # Le fichier existant est intact ; la reconnexion recharge sa vraie valeur.
    await page.evaluate("Store.sousDossier = window._sousDossier; 0")
    await page.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    assert await page.evaluate("Store.get('eleves').liste") == ["Alice"]
    assert await page.evaluate("window._ecritures") == 0

    # Une panne lors d'un rechargement déconnecte elle aussi le dossier.
    await page.evaluate("""() => { window._lire = Store.lire; Store.lire = async function(chemin, ...a) {
      if (chemin === this.chemin('eleves')) throw new DOMException('Panne', 'NotReadableError');
      return window._lire.call(this, chemin, ...a);
    }; }""")
    resultat = await page.evaluate("""async () => {
      try { await Dossier.recharger(); } catch (e) { return [e.name, Store.dir === null]; }
    }""")
    assert resultat == ["NotReadableError", True], resultat
    await page.evaluate("Store.lire = window._lire; 0")

    # Un vrai NotFoundError permet toujours une première installation.
    await page.evaluate("""async () => {
      Store.dir = await navigator.storage.getDirectory();
      const d = await Store.sousDossier(['reglages'], false); await d.removeEntry('eleves.json');
      Store.memoire.eleves = {liste:['Chloé']};
      await Store.charger(['eleves']);
    }""")
    assert await page.evaluate("async () => JSON.parse(await Store.lire(Store.chemin('eleves'))).liste") == ["Chloé"]
    assert not erreurs, erreurs
    print(f"{nom} : lectures refusées sans écrasement, reconnexion et création initiale vérifiées")
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie la lecture du dossier dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", "", "glacis"), 45)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
