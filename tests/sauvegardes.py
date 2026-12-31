"""Couverture des données, restauration, copies incomplètes et refus sans copie de sécurité."""

import asyncio
import re
from playwright.async_api import async_playwright
from commun import url, lancer


async def ouvrir_les_sauvegardes(nom, dossier, navigateur):
    """Ouvre Glacis et prépare les sauvegardes à vérifier."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("""async () => {
      Store.dir = window._racine = await navigator.storage.getDirectory();
      Store.memoire.eleves = {liste:['Alice'], horsTirage:[]};
      Store.memoire.resultats = {...structuredClone(DEFAUTS.resultats), note:10};
      Store.memoire.plans = {plans:[{nom:'Plan fictif'}], courant:null, voisins:{}};
      Store.memoire.structure = {scenarios:[], courant:null};
      window._donnees = {
        [Store.chemin('prefs')]:JSON.stringify(Store.get('prefs')),
        [Store.chemin('eleves')]:JSON.stringify(Store.get('eleves')),
        [Store.chemin('resultats')]:JSON.stringify(Store.get('resultats')),
        [Store.chemin('plans')]:JSON.stringify(Store.get('plans')),
        [Store.chemin('structure')]:JSON.stringify(Store.get('structure')),
        'documents/tableaux/page.tableau.json':JSON.stringify({version:1, type:'blanc', prefs:{blanc:{elements:[]}}}),
        'rapports/note.md':'Note fictive',
      };
      for (const [p,t] of Object.entries(window._donnees)) await Store.ecrire(p,t);
      await Store.ecrire('documents/original.txt', 'Document original hors sauvegarde des données');
      window._confirmer = Dialogue.confirmer; Dialogue.confirmer = async () => true;
    }""")
    assert await page.evaluate("async () => Sauvegarde.faire('controle')")
    resultat = await page.evaluate("""async () => {
      const manquants = [];
      for (const [p,t] of Object.entries(window._donnees)) if (await Store.lire('sauvegardes/controle/' + p) !== t) manquants.push(p);
      return manquants;
    }""")
    assert resultat == [], resultat
    assert await page.evaluate("async () => Sauvegarde.faire('controle')") is False

    # Restaurer retrouve résultats, préparations et tableaux, sans toucher aux originaux.
    await page.evaluate("""async () => {
      Store.set('resultats', {...Store.get('resultats'), note:20});
      Store.set('plans', {plans:[], courant:null, voisins:{}});
      await Store.vider();
      await Store.ecrire('documents/tableaux/page.tableau.json', '{}');
    }""")
    assert await page.evaluate("async () => Sauvegarde.restaurer('controle')")
    assert await page.evaluate("[Store.get('resultats').note, Store.get('plans').plans[0].nom]") == [10, "Plan fictif"]
    assert (
        await page.evaluate("async () => JSON.parse(await Store.lire('documents/tableaux/page.tableau.json')).version")
        == 1
    )
    assert (
        await page.evaluate("async () => Store.lire('documents/original.txt')")
        == "Document original hors sauvegarde des données"
    )
    return contexte, page, erreurs


async def verifier_alteration_refusee(page):
    """Vérifie qu'une altération est refusée avant toute écriture dans les données courantes."""
    # Une altération est refusée avant toute écriture dans les données courantes.
    await page.evaluate("Store.ecrire('sauvegardes/controle/resultats/resultats.json', '{\"note\":99}')")
    avant = await page.evaluate("async () => Store.lire(Store.chemin('resultats'))")
    assert await page.evaluate("async () => Sauvegarde.restaurer('controle')") is False
    assert await page.evaluate("async () => Store.lire(Store.chemin('resultats'))") == avant

    # Erreur réelle d'énumération : la copie partielle n'est pas proposée comme valide.
    await page.evaluate("""() => {
      window._sous = Store.sousDossier;
      Store.sousDossier = async function(p, creer) {
        if (!creer && p.join('/') === 'resultats') throw new DOMException('Lecture refusée', 'NotAllowedError');
        return window._sous.call(this,p,creer);
      };
    }""")
    assert await page.evaluate("async () => Sauvegarde.faire('copie-refusee')") is False
    assert "copie-refusee" not in await page.evaluate("async () => Sauvegarde.liste()")
    await page.evaluate("Store.sousDossier = window._sous; 0")

    # Disque plein pendant la copie : pas de faux succès ni de copie partielle proposée.
    await page.evaluate("""() => {
      window._ecrire = Store.ecrire;
      Store.ecrire = async function(p,t) {
        if (p === 'sauvegardes/disque-plein/resultats/resultats.json' || p === 'sauvegardes/entree-refusee/_en-cours.json') throw new DOMException('Disque plein', 'QuotaExceededError');
        return window._ecrire.call(this,p,t);
      };
    }""")
    assert await page.evaluate("async () => Sauvegarde.faire('disque-plein')") is False
    assert "disque-plein" not in await page.evaluate("async () => Sauvegarde.liste()")
    assert await page.evaluate("async () => Sauvegarde.faire('entree-refusee')") is False
    assert "entree-refusee" not in await page.evaluate("async () => Sauvegarde.liste()")
    await page.evaluate("Store.ecrire = window._ecrire; 0")

    # Des modifications non écrites interdisent de certifier une copie à jour.
    await page.evaluate("""() => {
      window._ecrire = Store.ecrire;
      Store.ecrire = async function(p,t) { if (p === this.chemin('eleves')) throw new Error('Écriture refusée'); return window._ecrire.call(this,p,t); };
      Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno']});
      clearTimeout(Store.minuterie);
    }""")
    assert await page.evaluate("async () => Sauvegarde.faire('attente-refusee')") is False
    assert await page.evaluate("HorsLigne.liste().includes('eleves')")
    await page.evaluate("Store.ecrire = window._ecrire; 0")
    await page.evaluate("async () => Store.charger(['eleves'])")

    # La restauration s'arrête si la copie de sécurité de l'état courant échoue.
    assert await page.evaluate("async () => Sauvegarde.faire('source')")
    await page.evaluate("window._copie = Sauvegarde.copie; Sauvegarde.copie = async () => null; 0")
    assert await page.evaluate("async () => Sauvegarde.restaurer('source')") is False
    await page.evaluate("Sauvegarde.copie = window._copie; 0")

    # Les anciens dossiers sans manifeste restent lisibles.
    await page.evaluate("Store.ecrire('sauvegardes/ancienne/reglages/eleves.json', JSON.stringify({liste:['Chloé']}))")
    assert await page.evaluate("async () => Sauvegarde.restaurer('ancienne')")
    assert await page.evaluate("Store.get('eleves').liste") == ["Chloé"]


async def verifier_remplacer_un_fichier_corrompu(nom, contexte, page, erreurs):
    """Vérifie qu'un fichier courant corrompu peut être remplacé par une bonne sauvegarde."""
    # Un fichier courant corrompu peut être remplacé par une bonne sauvegarde :
    # ses octets cassés sont conservés dans une archive de sécurité non proposée.
    await page.evaluate("""async () => {
      await Store.ecrire(Store.chemin('resultats'), '{invalide');
      window._copie = Sauvegarde.copie;
      Sauvegarde.copie = async function(n, ...a) { window._avant = n; return window._copie.call(this,n,...a); };
    }""")
    assert await page.evaluate("async () => Sauvegarde.restaurer('source')")
    assert await page.evaluate("Store.get('resultats').note") == 10
    assert (
        await page.evaluate("async () => Store.lire('sauvegardes/' + window._avant + '/resultats/resultats.json')")
        == "{invalide"
    )
    assert await page.evaluate("async () => (await Sauvegarde.liste()).includes(window._avant)") is False
    await page.evaluate("Sauvegarde.copie = window._copie; 0")

    # Panne pendant la restauration : aucun faux succès, état précédent conservé en copie.
    await page.evaluate("""async () => {
      Store.set('eleves', {...Store.get('eleves'), liste:['Driss']}); // remplacé avant les résultats
      Store.set('resultats', {...Store.get('resultats'), note:20}); await Store.vider();
      window._copie = Sauvegarde.copie;
      Sauvegarde.copie = async function(n, ...a) { window._avant = n; return window._copie.call(this,n,...a); };
      window._ecrire = Store.ecrire;
      let panne = false; // le dossier ne prend plus rien à partir des résultats : ni la suite, ni le retour en arrière
      Store.ecrire = async function(p,t) {
        panne ||= p === this.chemin('resultats');
        if (panne) throw new Error('Panne de restauration');
        return window._ecrire.call(this,p,t);
      };
    }""")
    assert await page.evaluate("async () => Sauvegarde.restaurer('source')") is False
    assert await page.evaluate("Store.dir === null")
    await page.evaluate(
        "Store.ecrire = window._ecrire; Sauvegarde.copie = window._copie; Store.dir = window._racine; 0"
    )
    assert (
        await page.evaluate(
            "async () => JSON.parse(await Store.lire('sauvegardes/' + window._avant + '/resultats/resultats.json')).note"
        )
        == 20
    )
    # Glacis fermé pendant la bascule (le carnet est resté) : au branchement suivant, avant toute lecture, la
    # restauration est terminée et la préparation effacée.
    resultat = await page.evaluate("""async () => {
      const carnet = await Store.lire('sauvegardes/_restauration/_bascule.json');
      await Dossier.brancher(window._racine);
      const reste = await Store.lire('sauvegardes/_restauration/_bascule.json');
      return [!!carnet, reste, Store.get('resultats').note, JSON.parse(await Store.lire(Store.chemin('resultats'))).note,
              [...document.querySelectorAll('.toast')].some(t => /restauration interrompue .* a été terminée/.test(t.textContent))];
    }""")
    assert resultat == [True, None, 10, 10, True], f"bascule interrompue non terminée au branchement : {resultat}"
    await verifier_bascule_ratee(page)
    # Le ménage garde huit copies datées, et préserve les copies avant restauration (moins de huit semaines).
    avant_rotation = await page.evaluate("async () => (await Sauvegarde.liste()).filter(n => n.startsWith('avant'))")
    for i in range(9):
        assert await page.evaluate("async i => Sauvegarde.faire('2026-10-0' + (i + 1) + '_10h00')", i)
    liste = await page.evaluate("async () => Sauvegarde.liste()")
    datees = [n for n in liste if re.match(r"\d{4}-\d\d-\d\d_\d\d[h-]", n)]
    assert len(datees) == 8 and "2026-10-01_10h00" not in datees, liste
    assert "controle" in liste, "une copie dont le nom ne porte pas de date n'est jamais effacée"
    assert all(n in liste for n in avant_rotation), liste
    # Ancien et nouveau nom dans la même heure : la copie la plus récente reste.
    await page.evaluate("""async () => {
      const d = await Store.sousDossier(['sauvegardes'], false);
      for (const n of await Sauvegarde.liste()) if (!n.startsWith('avant')) await d.removeEntry(n, {recursive:true});
      for (let i=0; i<8; i++) await Store.ecrire('sauvegardes/2026-11-05_10h0' + i + '/reglages/eleves.json', JSON.stringify({liste:['Alice']}));
    }""")
    assert await page.evaluate("async () => Sauvegarde.faire('2026-11-05_10-20-00-000_aaaaa')")
    liste = await page.evaluate("async () => Sauvegarde.liste()")
    assert "2026-11-05_10-20-00-000_aaaaa" in liste and "2026-11-05_10h00" not in liste, liste
    assert not erreurs, erreurs
    print(f"{nom} : couverture, restauration, intégrité, erreurs et ancien format vérifiés")
    await contexte.close()


async def verifier_bascule_ratee(page):
    """Un remplacement échoue pour de bon au milieu de la bascule : les fichiers déjà remplacés reprennent leur version d'avant,
    le dossier reste relié, la préparation est effacée, aucune sauvegarde fantôme n'apparaît."""
    await page.evaluate("""async () => {
      Store.set('resultats', {...Store.get('resultats'), note: 30});
      Store.set('plans', {plans: [{nom: 'Plan modifié'}], courant: null, voisins: {}});
      await Store.vider();
      window._ecrire = Store.ecrire;
      Store.ecrire = async function(p, t) {
        if (p === this.chemin('resultats')) throw new Error('Fichier tenu par un autre logiciel');
        return window._ecrire.call(this, p, t);
      };
    }""")
    assert await page.evaluate("async () => Sauvegarde.restaurer('source')") is False
    resultat = await page.evaluate("""async () => {
      Store.ecrire = window._ecrire;
      let preparation = true;
      try { await Store.sousDossier(['sauvegardes', '_restauration'], false); } catch { preparation = false; }
      return [Store.dir !== null, Store.get('resultats').note, Store.get('plans').plans[0].nom,
              JSON.parse(await Store.lire(Store.chemin('plans'))).plans[0].nom, preparation,
              (await Sauvegarde.liste()).some(n => n.startsWith('_')),
              [...document.querySelectorAll('.toast')].some(t => /données d'avant ont été remises en place/.test(t.textContent))];
    }""")
    assert resultat == [True, 30, "Plan modifié", "Plan modifié", False, False, True], f"retour en arrière : {resultat}"


async def verifier_documents(page):
    """Case « Inclure les documents » : décochée, les documents restent hors des sauvegardes ; cochée, ils y entrent
    (octets d'une image compris) et reviennent à la restauration."""
    resultat = await page.evaluate("""async () => {
      const image = new Uint8Array(256).map((_, i) => i);
      await Store.ecrire('documents/images/dessin.png', image);
      const sans = Sauvegarde.documentsInclus();
      Sauvegarde.inclureDocuments(true); await Store.vider();
      const faite = await Sauvegarde.faire('avec-documents');
      const manifeste = JSON.parse(await Store.lire('sauvegardes/avec-documents/_sauvegarde.json'));
      await Store.ecrire('documents/images/dessin.png', new Uint8Array([1, 2, 3]));
      await Store.ecrire('documents/original.txt', 'modifié');
      const restauree = await Sauvegarde.restaurer('avec-documents');
      const dossier = await Store.sousDossier(['documents', 'images'], false);
      const relue = new Uint8Array(await (await (await dossier.getFileHandle('dessin.png')).getFile()).arrayBuffer());
      Sauvegarde.inclureDocuments(false); await Store.vider();
      return [sans, faite, manifeste.documents, manifeste.fichiers.map(fichier => fichier.chemin).filter(chemin => !/\\.(json|md)$/.test(chemin)),
              restauree, relue.length === 256 && relue.every((octet, i) => octet === i), await Store.lire('documents/original.txt')];
    }""")
    assert resultat == [
        False,
        True,
        True,
        ["documents/images/dessin.png", "documents/original.txt"],
        True,
        True,
        "Document original hors sauvegarde des données",
    ], f"documents dans les sauvegardes : {resultat}"


async def verifier_themes_et_applis(page):
    """Les thèmes et ce que les applis ont gardé : toujours sauvegardés, remis en place et repris par l'écran ; une appli
    ouverte se ferme avant, pour ne pas récrire ce qu'elle a en mémoire ; la page de l'appli n'est pas touchée."""
    await page.evaluate("""async () => {
      const theme = { nom: 'Mer', bg: '#f7f4ec', accent: '#2f4fa8', soft: '#e6edfb', motif: '#cfe3ff' };
      window._collection = nom => JSON.stringify({ format: 'ma-classe-themes', nom, themes: { mer: { ...theme, nom } } });
      await Store.ecrire('themes/mer.json', _collection('Mer calme'));
      await Store.ecrire('Applis/echecs/donnees/partie.json', '{"coups":3}');
      await Store.ecrire('Applis/echecs/index.html', 'la page du jeu');
      await Dossier.recharger();
      if (!(await Sauvegarde.faire('avec-annexes'))) throw new Error('sauvegarde refusée');
      await Store.ecrire('themes/mer.json', _collection('Mer agitée'));
      await Store.ecrire('Applis/echecs/donnees/partie.json', '{"coups":9}');
      await Store.ecrire('Applis/echecs/index.html', 'une page plus récente');
      await Dossier.recharger();
      Applis.lancer((await Applis.lireApplis()).find(appli => appli.id === 'echecs'));
    }""")
    await page.wait_for_function("Applis.scenes.length === 1")
    resultat = await page.evaluate("""async () => {
      const noms = () => Object.values(Store.get('themes').packs).map(collection => collection.nom);
      const avant = noms();
      const restauree = await Sauvegarde.restaurer('avec-annexes');
      return [avant, restauree, noms(), await Store.lire('Applis/echecs/donnees/partie.json'),
              await Store.lire('Applis/echecs/index.html'), await Store.lire('sauvegardes/avec-annexes/Applis/echecs/index.html')];
    }""")
    assert resultat == [
        ["Mer agitée"],
        True,
        ["Mer calme"],
        '{"coups":3}',
        "une page plus récente",
        None,
    ], f"thèmes et applis dans les sauvegardes : {resultat}"
    await page.wait_for_function("Applis.scenes.length === 0")


async def verifier_import(page):
    """Une sauvegarde rangée ailleurs : importée puis restaurée ; refusée sans rien laisser si elle est abîmée."""
    # une sauvegarde faite puis sortie du dossier de la classe, comme sur une clé USB, et présentée au champ des Réglages
    resultat = await page.evaluate("""async () => {
      const lireTout = async (dossier, chemin) => {
        const fichiers = [];
        for await (const [nom, entree] of dossier.entries())
          if (entree.kind === 'directory') fichiers.push(...(await lireTout(entree, chemin + nom + '/')));
          else fichiers.push({ chemin: chemin + nom, octets: await (await entree.getFile()).arrayBuffer() });
        return fichiers;
      };
      const enFichiers = (liste, racine) => liste.map(({ chemin, octets }) => {
        const fichier = new File([octets], chemin.split('/').pop());
        Object.defineProperty(fichier, 'webkitRelativePath', { value: racine + chemin });
        return fichier;
      });
      const importer = async fichiers => {
        if (!document.querySelector('#reglagesSauvegardeDossier')) await ouvrirReglages();
        const champ = document.querySelector('#reglagesSauvegardeDossier');
        // les messages des essais d'avant s'effacent d'eux-mêmes pendant l'import : on part d'une pile vide
        document.querySelector('#toasts').replaceChildren();
        Object.defineProperty(champ, 'files', { value: fichiers, configurable: true });
        Object.defineProperty(champ, 'value', { value: '', writable: true, configurable: true });
        champ.dispatchEvent(new Event('change'));
        for (let i = 0; i < 100 && !document.querySelector('#toasts > *'); i++)
          await new Promise(suite => setTimeout(suite, 50));
        return [...document.querySelectorAll('#toasts > *')].at(-1)?.textContent || '';
      };
      Store.set('resultats', {...Store.get('resultats'), note: 31}); await Store.vider();
      await Sauvegarde.faire('2026-11-04_ailleurs');
      const sauvegardes = await Store.sousDossier(['sauvegardes'], false);
      const copie = await lireTout(await sauvegardes.getDirectoryHandle('2026-11-04_ailleurs'), '');
      await sauvegardes.removeEntry('2026-11-04_ailleurs', { recursive: true });
      Store.set('resultats', {...Store.get('resultats'), note: 5}); await Store.vider();
      const abimee = copie.map(fichier => fichier.chemin.endsWith('resultats.json') ? { ...fichier, octets: new TextEncoder().encode('{}') } : fichier);
      const refus = await importer(enFichiers(abimee, 'cle/2026-11-04_ailleurs/'));
      const apresRefus = [(await Sauvegarde.liste()).includes('2026-11-04_ailleurs'), Store.get('resultats').note];
      const sansManifeste = await importer(enFichiers(copie.filter(fichier => fichier.chemin !== '_sauvegarde.json'), 'cle/'));
      await importer(enFichiers(copie, 'cle/2026-11-04_ailleurs/'));
      for (let i = 0; i < 100 && Store.get('resultats').note !== 31; i++) await new Promise(suite => setTimeout(suite, 50));
      const restaure = Store.get('resultats').note;
      await importer(enFichiers(copie, 'cle/2026-11-04_ailleurs/'));
      const deuxiemeFois = (await Sauvegarde.liste()).filter(nom => nom.startsWith('2026-11-04_ailleurs')).length;
      await Store.ecrire('sauvegardes/2026-11-04_ailleurs/_sauvegarde.json', '{"date":"autre contenu"}');
      await importer(enFichiers(copie, 'cle/2026-11-04_ailleurs/'));
      const memeNom = await Store.lire('sauvegardes/2026-11-04_ailleurs (2)/_sauvegarde.json') !== null;
      return [refus, apresRefus, sansManifeste, deuxiemeFois, memeNom, restaure];
    }""")
    # les refus : contenu abîmé, dossier sans sauvegarde
    assert "altérée" in resultat[0], f"sauvegarde abîmée : {resultat}"
    assert resultat[1] == [False, 5], f"rien ne reste d'un import refusé : {resultat}"
    assert "ne contient pas de sauvegarde" in resultat[2], f"dossier quelconque : {resultat}"
    # l'import accepté, deux fois, puis à côté d'une autre du même nom
    assert resultat[3] == 1, f"une sauvegarde déjà là n'est pas recopiée : {resultat}"
    assert resultat[4] is True, f"même nom, autre contenu : gardée à côté : {resultat}"
    assert resultat[5] == 31, f"sauvegarde importée et restaurée : {resultat}"


async def verifier_premier_dossier(navigateur):
    """Un dossier vide choisi pour la première fois, dès l'écran d'accueil : la première sauvegarde se fait, sans fausse alerte."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("""async () => {
      // un vrai disque met quelques millisecondes à écrire ; le dossier privé du navigateur, presque rien
      const creer = FileSystemFileHandle.prototype.createWritable;
      FileSystemFileHandle.prototype.createWritable = async function (...reglages) {
        await new Promise(suite => setTimeout(suite, 30));
        return creer.apply(this, reglages);
      };
      window._messages = [];
      Crochets.sur('message', texte => _messages.push(String(texte)));
      await Dossier.brancher(await navigator.storage.getDirectory());
    }""")
    await page.wait_for_function("Sauvegarde.autoFaite === Store.dir", timeout=20000)
    alertes = await page.evaluate("_messages.filter(texte => /impossible|restent à enregistrer/.test(texte))")
    assert alertes == [], alertes
    assert len(await page.evaluate("async () => Sauvegarde.liste()")) == 1
    assert erreurs == [], erreurs
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Vérifie les sauvegardes : altération refusée avant toute écriture, remplacement d'un fichier corrompu par une bonne sauvegarde."""
    contexte, page, erreurs = await ouvrir_les_sauvegardes(nom, dossier, navigateur)

    await verifier_alteration_refusee(page)

    await verifier_documents(page)

    await verifier_themes_et_applis(page)

    await verifier_import(page)

    await verifier_remplacer_un_fichier_corrompu(nom, contexte, page, erreurs)


async def main():
    """Joue le scénario des sauvegardes et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            await asyncio.wait_for(
                asyncio.gather(verifier(navigateur, "Glacis.html", ""), verifier_premier_dossier(navigateur)), 90
            )
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
