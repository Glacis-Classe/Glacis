"""Une écriture refusée reste récupérable après rechargement, dans les deux éditions ; un dossier occupé un instant
ne donne aucun message (nouveaux essais), une panne durable un seul, et la reprise se fait seule."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def preparer_la_reprise(page, prefixe):
    """Prépare un dossier branché dont l'écriture est refusée, pour tester la reprise."""
    # un dossier relié contient déjà deux fichiers vides, puis la page le perd
    await page.evaluate("""async () => {
      Store.dir = await navigator.storage.getDirectory();
      await Store.ecrire(Store.chemin('eleves'), JSON.stringify({liste:[]}));
      await Store.ecrire(Store.chemin('tirage'), JSON.stringify({passes:[], nombre:1}));
      Store.dir = null;
    }""")
    # la page croit encore à un dossier relié et enregistre deux changements en attente
    await page.evaluate("p => localStorage.setItem(p + '-dossier', '1')", prefixe)
    await page.evaluate("""() => {
      Store.set('eleves', {liste:['Alice']});
      Store.set('tirage', {passes:['Alice'], nombre:1});
    }""")

    async def refuser_et_brancher():
        """Fait refuser les écritures du dossier par la page, puis branche le dossier."""
        await page.evaluate("""async () => {
          Store.REPRISES = [10, 10, 10];   // les nouveaux essais existent (verifier_reprises) mais n'ont pas à ralentir ce scénario
          window._ecrireTest = Store.ecrire;
          Store.ecrire = async function(chemin, texte) {
            if (chemin === this.chemin('eleves')) throw new Error('écriture refusée pour le test');
            return window._ecrireTest.call(this, chemin, texte);
          };
          await Dossier.brancher(await navigator.storage.getDirectory());
        }""")

    async def etat():
        """Rend l'état des élèves en mémoire, dans la copie du navigateur et dans le fichier du dossier."""
        return await page.evaluate(
            """async p => ({
          mem:Store.get('eleves').liste,
          copie:JSON.parse(localStorage.getItem(p + ':eleves'))?.liste || null,
          attente:HorsLigne.liste(),
          disque:JSON.parse(await Store.lire(Store.chemin('eleves'))).liste,
          autreCopie:localStorage.getItem(p + ':tirage'),
          autreDisque:JSON.parse(await Store.lire(Store.chemin('tirage'))).passes,
          preferences:localStorage.getItem(p + ':prefs') !== null,
        })""",
            prefixe,
        )

    # le dossier refuse l'écriture des élèves : la copie du navigateur reste la plus récente
    await refuser_et_brancher()
    reprise = await etat()
    assert reprise["attente"] == ["eleves"] and reprise["copie"] == ["Alice"], reprise
    assert reprise["disque"] == [] and reprise["autreDisque"] == ["Alice"], reprise
    assert reprise["autreCopie"] is None and reprise["preferences"], reprise
    print(f"{prefixe} : panne partielle, copie conservée", flush=True)
    return refuser_et_brancher, etat


async def verifier_la_reprise_sans_memoire(page, refuser_et_brancher, etat, prefixe, erreurs, contexte):
    """Vérifie que, sans la mémoire de la page, la copie prime sur l'ancien fichier."""
    # Repartir sans la mémoire JS : la copie doit primer sur l'ancien fichier.
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await refuser_et_brancher()
    reprise = await etat()
    assert reprise["mem"] == reprise["copie"] == ["Alice"] and reprise["attente"] == ["eleves"], reprise
    print(f"{prefixe} : copie retrouvée après rechargement", flush=True)

    # Une nouvelle modification pendant la panne remplace la copie de secours.
    await page.evaluate("""async () => {
      Store.set('eleves', {liste:['Alice','Bruno']});
      clearTimeout(Store.minuterie);
      await Store.vider();
    }""")
    reprise = await etat()
    assert reprise["copie"] == ["Alice", "Bruno"] and reprise["attente"] == ["eleves"], reprise

    # Après un second redémarrage, l'écriture redevient possible.
    await page.reload()
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    reprise = await etat()
    assert reprise["disque"] == reprise["mem"] == ["Alice", "Bruno"], reprise
    assert reprise["attente"] == [] and reprise["copie"] is None and reprise["preferences"], reprise
    print(f"{prefixe} : écriture rétablie, copie acquittée", flush=True)

    # Une écriture ancienne qui finit après une modification ne l'acquitte pas.
    await page.evaluate("""async () => {
      Store.dir = null;
      Store.set('eleves', {liste:['Alice']});
      Store.dir = await navigator.storage.getDirectory();
      window._ecrireTest = Store.ecrire;
      Store.ecrire = async function(chemin, texte) {
        // la première écriture des élèves attend le signal du scénario ; les suivantes sont retenues jusqu'à la fin de
        // l'observation (durcissement du 21 novembre 2026 : Glacis réécrit de lui-même 700 ms après un changement ; sur
        // une machine chargée, cette réécriture passait avant la lecture de l'état et le scénario échouait à tort)
        if (chemin === this.chemin('eleves')) await new Promise(r => { if (!window._finEcritureTest) window._finEcritureTest = r; else (window._retenues ||= []).push(r); });
        return window._ecrireTest.call(this, chemin, texte);
      };
      window._versementTest = Store.charger(['eleves']);
    }""")
    await page.wait_for_function("typeof window._finEcritureTest === 'function'")
    await page.evaluate("""async () => {
      Store.set('eleves', {liste:['Alice','Chloé']});
      clearTimeout(Store.minuterie);
      window._finEcritureTest();
      await window._versementTest;
    }""")
    reprise = await etat()
    assert reprise["disque"] == ["Alice"] and reprise["mem"] == reprise["copie"] == ["Alice", "Chloé"], reprise
    assert reprise["attente"] == ["eleves"], reprise
    await page.evaluate("() => { Store.ecrire = window._ecrireTest; (window._retenues || []).forEach(r => r()); }")
    await page.evaluate("async () => Store.vider()")
    reprise = await etat()
    assert reprise["disque"] == ["Alice", "Chloé"] and reprise["attente"] == [] and reprise["copie"] is None, reprise
    assert not erreurs, erreurs
    print(f"{prefixe} : reprise, panne partielle, rechargements et modification pendant l'écriture vérifiés")
    await contexte.close()


async def verifier_edition(navigateur, nom, dossier, prefixe):
    """Ouvre l'édition et vérifie la reprise d'une écriture refusée."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    refuser_et_brancher, etat = await preparer_la_reprise(page, prefixe)
    await verifier_la_reprise_sans_memoire(page, refuser_et_brancher, etat, prefixe, erreurs, contexte)


async def verifier_reprises(navigateur):
    """Dossier momentanément occupé : nouvel essai sans message ; panne durable : un seul message, puis reprise seule."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url("Glacis.html", ""))
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    # le dossier neuf reçoit sa première sauvegarde, puis sa date : la suite compte les écritures, elle attend leur fin
    await page.wait_for_function("Sauvegarde.autoFaite && Store.get('prefs').derniereSauvegarde && !Store.attente.size")
    await page.evaluate("async () => Store.vider()")
    alertes = (
        "[...document.querySelectorAll('.toast')].filter(t => /Impossible d.enregistrer/.test(t.textContent)).length"
    )
    # 1. deux refus puis l'écriture passe : rien n'est affiché, le fichier est à jour
    resultat = await page.evaluate("""async () => {
      Store.REPRISES = [20, 20, 20]; window._e = Store.ecrire; window._n = 0;
      Store.ecrire = async function(c, t){ if (c === this.chemin('prefs') && ++window._n <= 2) throw new DOMException('occupé', 'NoModificationAllowedError'); return window._e.call(this, c, t); };
      const p = Store.get('prefs'); p.essaiReprise = 1; Store.set('prefs', p); clearTimeout(Store.minuterie);
      const ok = await Store.vider();
      return {ok, essais:window._n, disque:JSON.parse(await Store.lire(Store.chemin('prefs'))).essaiReprise, aReprendre:[...Store.aReprendre]};
    }""")
    assert resultat == {"ok": True, "essais": 3, "disque": 1, "aReprendre": []} and await page.evaluate(alertes) == 0, (
        resultat
    )
    print("occupé un instant : troisième essai réussi, aucun message", flush=True)
    # 2. panne durable : un seul message pour deux enregistrements, la cause est au journal
    resultat = await page.evaluate("""async () => {
      window._n = 0; Store.delaiReprise = 100000;
      Store.ecrire = async function(c, t){ if (c === this.chemin('prefs')){ window._n++; throw new DOMException('occupé', 'NoModificationAllowedError'); } return window._e.call(this, c, t); };
      const p = Store.get('prefs');
      p.essaiReprise = 2; Store.set('prefs', p); clearTimeout(Store.minuterie); const ok1 = await Store.vider();
      p.essaiReprise = 3; Store.set('prefs', p); clearTimeout(Store.minuterie); const ok2 = await Store.vider();
      return {ok1, ok2, essais:window._n, aReprendre:[...Store.aReprendre], journal:JournalErreurs.liste().some(e => (e.endroit || '').includes('preferences.json (NoModificationAllowedError)'))};
    }""")
    assert (
        resultat["ok1"] is False
        and resultat["ok2"] is False
        and resultat["essais"] == 8
        and resultat["aReprendre"] == ["prefs"]
        and resultat["journal"]
    ), resultat
    assert await page.evaluate(alertes) == 1, await page.evaluate(alertes)
    print("panne durable : un seul message, cause notée au journal", flush=True)
    # 3. le dossier redevient disponible : la reprise se fait seule, sans nouveau message
    await page.evaluate(
        "Store.ecrire = window._e, clearTimeout(Store.reprise), Store.reprise = null, Store.delaiReprise = 100, Store.reprendrePlusTard(), 0"
    )
    await page.wait_for_function("!Store.aReprendre.size && !Store.alertees.size", timeout=8000)
    resultat = await page.evaluate("async () => JSON.parse(await Store.lire(Store.chemin('prefs'))).essaiReprise")
    assert resultat == 3 and await page.evaluate(alertes) == 1, resultat
    print("dossier revenu : enregistré sans rien demander", flush=True)
    # 4. deux enregistrements lancés en même temps ne se croisent pas
    resultat = await page.evaluate("""async () => {
      let enCours = 0, max = 0;
      Store.ecrire = async function(c, t){ enCours++; max = Math.max(max, enCours); await new Promise(f => setTimeout(f, 60)); try { return await window._e.call(this, c, t); } finally { enCours--; } };
      const p = Store.get('prefs'); p.essaiReprise = 4; Store.set('prefs', p); clearTimeout(Store.minuterie); const a = Store.vider();
      p.essaiReprise = 5; Store.set('prefs', p); clearTimeout(Store.minuterie); const b = Store.vider();
      await Promise.all([a, b]); Store.ecrire = window._e;
      return {max, disque:JSON.parse(await Store.lire(Store.chemin('prefs'))).essaiReprise};
    }""")
    assert resultat == {"max": 1, "disque": 5}, resultat
    assert not erreurs, erreurs
    print("deux enregistrements rapprochés : l'un après l'autre")
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie la reprise d'écriture dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            await asyncio.wait_for(verifier_edition(navigateur, "Glacis.html", "", "glacis"), timeout=45)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
            await asyncio.wait_for(verifier_reprises(navigateur), timeout=45)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
