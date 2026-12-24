"""Lire le fichier avant de l'écrire : une donnée du dossier que cette séance n'a pas encore lue n'est jamais remplacée
par une valeur par défaut.
- Nuit en veille : Glacis resté ouvert lit le fichier du nouveau jour avant toute autre tâche ; l'absence prévue y reste.
- Une donnée changée sans avoir été lue est réunie avec son fichier ; si la même section diffère, rien n'est écrasé.
- Un travail commencé sans le dossier est réuni avec ce que le dossier contenait, même si Glacis a été fermé entre-temps.
- Au premier dossier choisi, les journées déjà faites dans ce navigateur y sont écrites.
- Chaque donnée déclarée est lue au branchement du dossier (graphèmes étudiés compris).
Prénoms fictifs. Voir coeur/stockage-fichiers.js (lireCle), coeur/stockage-postes.js (changeAilleurs, reunirAvantDeVerser)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, relire, verifier

VENDREDI = "suivi/2026-11-06.json"
BRANCHER = "async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }"
LIRE = "async chemin => JSON.parse(await Store.lire(chemin, true))"
ENREGISTRER = "async () => { clearTimeout(Store.minuterie); await Store.vider(); }"
# un appel tel que l'écrit « Prévoir une absence » : Alice absente toute la journée, avec son motif
APPEL_PREVU = {
    "matin": {"absents": ["Alice"], "valide": None},
    "apm": None,
    "retards": {"matin": [], "apm": []},
    "motifs": {"Alice": {"motif": "Rendez-vous médical"}},
}


async def ouvrir(page, instant, relier=True):
    """Ouvre Glacis à cette date et relie le dossier privé du navigateur, sauf si « relier » est faux."""
    await page.goto(url() + "?t=" + instant)
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    if relier:
        await page.evaluate(BRANCHER)
    await page.click("#btnStart")
    await page.wait_for_timeout(600)


async def ecrire_le_jour(page, chemin, contenu):
    """Écrit le fichier d'un jour directement dans le dossier, comme l'a fait une séance précédente ou un autre poste."""
    await page.evaluate(
        "async ([chemin, contenu]) => Store.ecrire(chemin, JSON.stringify(contenu, null, 2))", [chemin, contenu]
    )


async def nuit_en_veille(page):
    """Le jeudi soir, l'ordinateur se met en veille ; le vendredi matin, l'absence prévue d'Alice est là, et l'appel de
    Bruno ne l'efface pas."""
    await ouvrir(page, "2026-11-05T16:35")
    await page.evaluate("Store.set('eleves', {liste: ['Alice', 'Bruno', 'Chloé'], horsTirage: [], niveaux: ['CP']})")
    await ecrire_le_jour(
        page,
        VENDREDI,
        {"date": "2026-11-06", "absents": ["Alice"], "appel": APPEL_PREVU, "consignes": {"1": {"CP": "Lire"}}},
    )
    await page.evaluate("PanneauAppel.ouvrir()")
    # le réveil : l'heure saute de 16 heures ; un geste peut même demander le jour avant le premier tour de l'horloge
    await page.evaluate("() => { const avant = Date.now; Date.now = () => avant() + 16 * 3600000; jour(); }")
    absents = await relire(lambda: page.evaluate("absents()"), lambda liste: liste == ["Alice"])
    verifier(absents == ["Alice"], f"au réveil, l'absence prévue est lue ({absents})")
    croix = "[...document.querySelectorAll('#appelNoms .absent')].map(bouton => bouton.textContent.trim()).join()"
    noms = await relire(lambda: page.evaluate(croix), lambda texte: "Alice" in texte)
    verifier("Alice" in noms, f"le panneau d'appel resté ouvert montre l'absence du nouveau jour ({noms})")
    await page.evaluate("basculerAbsent('Bruno', 'matin')")
    await page.evaluate(ENREGISTRER)
    fichier = await page.evaluate(LIRE, VENDREDI)
    verifier(
        sorted(fichier["appel"]["matin"]["absents"]) == ["Alice", "Bruno"]
        and fichier["appel"]["motifs"].get("Alice", {}).get("motif") == "Rendez-vous médical"
        and fichier.get("consignes") == {"1": {"CP": "Lire"}},
        f"après l'appel, le fichier garde Alice, son motif et les consignes ({fichier})",
    )
    verifier(await page.evaluate("Store.conflits.length") == 0, "aucun conflit au réveil")


async def donnee_jamais_lue(page):
    """Une section écrite dans un jour jamais lu se réunit avec le fichier ; la même section, changée des deux côtés,
    n'écrase rien ; un fichier illisible est d'abord copié à côté."""
    lundi, mardi, mercredi = ("suivi/2026-11-09.json", "suivi/2026-11-10.json", "suivi/2026-11-11.json")
    await ecrire_le_jour(page, lundi, {"date": "2026-11-09", "absents": ["Alice"], "appel": APPEL_PREVU})
    await ecrire_le_jour(page, mardi, {"date": "2026-11-10", "absents": [], "rituel": {"mot": "lune"}})
    await page.evaluate('async chemin => Store.ecrire(chemin, \'{"date": "2026-11-\')', mercredi)
    await page.evaluate("Store.REPRISES = [20, 40, 80]")
    changer = """([jour, section]) => { const cle = 'jour:' + jour;
      Store.set(cle, {...Store.get(cle, {date: jour, absents: []}), ...section}); }"""
    await page.evaluate(changer, ["2026-11-09", {"rituel": {"mot": "soleil"}}])
    await page.evaluate(changer, ["2026-11-10", {"rituel": {"mot": "soleil"}}])
    await page.evaluate(changer, ["2026-11-11", {"rituel": {"mot": "soleil"}}])
    await page.evaluate(ENREGISTRER)
    fichier = await page.evaluate(LIRE, lundi)
    verifier(
        fichier.get("absents") == ["Alice"] and fichier.get("rituel") == {"mot": "soleil"} and "appel" in fichier,
        f"jour jamais lu : les deux sections sont gardées ({fichier})",
    )
    fichier = await page.evaluate(LIRE, mardi)
    verifier(fichier.get("rituel") == {"mot": "lune"}, f"même section : le fichier n'est pas écrasé ({fichier})")
    copies = await page.evaluate(
        "async () => Promise.all(Store.conflits.map(async c => [c.cle, JSON.parse(await Store.lire(c.copie)).rituel.mot]))"
    )
    verifier(copies == [["jour:2026-11-10", "soleil"]], f"la version d'ici est gardée à côté ({copies})")
    illisibles = await page.evaluate(
        """async () => { const noms = []; for await (const nom of (await Store.sousDossier(['suivi'], false)).keys())
          if (nom.startsWith('2026-11-11.json.illisible-')) noms.push(await Store.lire('suivi/' + nom)); return noms; }"""
    )
    verifier(
        illisibles == ['{"date": "2026-11-'],
        f"fichier illisible jamais lu : copié avant d'être remplacé ({illisibles})",
    )


async def travail_sans_le_dossier(page):
    """Le dossier n'est pas joignable à l'ouverture : ce qui est fait en attendant se réunit avec ce qu'il contenait."""
    jeudi = "suivi/2026-11-12.json"
    await ecrire_le_jour(
        page, jeudi, {"date": "2026-11-12", "absents": ["Alice"], "appel": APPEL_PREVU, "rituel": {"mot": "lune"}}
    )
    await ouvrir(page, "2026-11-12T08:20", relier=False)
    verifier(not await page.evaluate("!!Store.dir"), "le dossier n'est pas encore joignable")
    await page.evaluate(
        "Store.set(Store.cleJour(), {...jour(), consignes: {'2': {CP: 'Écrire'}}, rituel: {mot: 'soleil'}})"
    )
    await page.evaluate(BRANCHER)
    fichier = await page.evaluate(LIRE, jeudi)
    copie = await page.evaluate(
        "async () => { const c = Store.conflits.at(-1); return c && [c.cle, JSON.parse(await Store.lire(c.copie)).rituel.mot]; }"
    )
    verifier(
        fichier.get("rituel") == {"mot": "soleil"}
        and fichier.get("absents") == ["Alice"]
        and copie == ["jour:2026-11-12", "lune"],
        f"même section : le travail d'ici est gardé, l'absence prévue aussi, la version du dossier est copiée à côté ({fichier}, {copie})",
    )
    vendredi = "suivi/2026-11-13.json"
    await ecrire_le_jour(page, vendredi, {"date": "2026-11-13", "absents": ["Alice"], "appel": APPEL_PREVU})
    await ouvrir(page, "2026-11-13T08:20", relier=False)
    await page.evaluate("Store.set(Store.cleJour(), {...jour(), consignes: {'2': {CP: 'Écrire'}}})")
    await page.evaluate(BRANCHER)
    fichier = await page.evaluate(LIRE, vendredi)
    verifier(
        fichier.get("absents") == ["Alice"]
        and fichier.get("consignes") == {"2": {"CP": "Écrire"}}
        and "appel" in fichier,
        f"dossier revenu : l'absence prévue et le travail d'ici sont réunis ({fichier})",
    )
    verifier(await page.evaluate("absents()") == ["Alice"], "l'absence prévue se voit dès le retour du dossier")


async def tout_est_lu_au_branchement(page):
    """Une donnée déclarée (declarerDonnee) est lue au branchement : les graphèmes étudiés reviennent à l'ouverture."""
    await ouvrir(page, "2026-11-16T08:20")
    oubliees = "Object.keys(CHEMINS).filter(cle => !(cle in Store.connus) && !(cle in Store.gestionnaires))"
    verifier(await page.evaluate(oubliees) == [], f"données déclarées jamais lues : {await page.evaluate(oubliees)}")
    await page.evaluate("Store.set('graphemes', {coches: ['a', 'l', 'i']})")
    await page.evaluate(ENREGISTRER)
    await ouvrir(page, "2026-11-17T08:20")
    coches = await page.evaluate("Store.get('graphemes').coches")
    verifier(coches == ["a", "l", "i"], f"graphèmes étudiés relus à l'ouverture ({coches})")


async def travail_puis_fermeture(page):
    """Le même travail sans le dossier, mais Glacis est fermé puis rouvert avant son retour : la version de départ a été
    gardée avec la copie, donc la réunion se fait de la même façon et rien ne reste à verser."""
    lundi = "suivi/2026-11-23.json"
    copies = """async () => Promise.all(Store.conflits.map(async conflit =>
      [conflit.cle, JSON.parse(await Store.lire(conflit.copie)).rituel?.mot]))"""
    contenu = {"date": "2026-11-23", "absents": ["Alice"], "appel": APPEL_PREVU, "rituel": {"mot": "lune"}}
    await ecrire_le_jour(page, lundi, contenu)
    await ouvrir(page, "2026-11-23T08:20", relier=False)
    await page.evaluate("Store.set(Store.cleJour(), {...jour(), consignes: {'2': {CP: 'Écrire'}}})")
    await ouvrir(page, "2026-11-23T10:20", relier=False)
    await page.evaluate("Store.set(Store.cleJour(), {...jour(), cantine: {essai: 1}})")
    await page.evaluate(BRANCHER)
    fichier = await page.evaluate(LIRE, lundi)
    verifier(
        fichier.get("absents") == ["Alice"]
        and fichier.get("rituel") == {"mot": "lune"}
        and fichier.get("consignes") == {"2": {"CP": "Écrire"}}
        and fichier.get("cantine") == {"essai": 1},
        f"Glacis rouvert avant le retour du dossier : tout est réuni ({fichier})",
    )
    verifier(await page.evaluate(copies) == [], "aucune copie à côté quand les sections diffèrent")

    # le lendemain : la même section des deux côtés
    mardi = "suivi/2026-11-24.json"
    await ecrire_le_jour(page, mardi, {**contenu, "date": "2026-11-24"})
    await ouvrir(page, "2026-11-24T08:20", relier=False)
    await page.evaluate("Store.set(Store.cleJour(), {...jour(), rituel: {mot: 'soleil'}})")
    await ouvrir(page, "2026-11-24T10:20", relier=False)
    await page.evaluate(BRANCHER)
    fichier = await page.evaluate(LIRE, mardi)
    verifier(
        fichier.get("rituel") == {"mot": "soleil"} and fichier.get("absents") == ["Alice"],
        f"même section, Glacis rouvert : le travail d'ici est gardé ({fichier})",
    )
    gardees = await page.evaluate(copies)
    verifier(gardees == [["jour:2026-11-24", "lune"]], f"la version du dossier est copiée à côté ({gardees})")
    reste = await page.evaluate("[HorsLigne.liste(), localStorage.getItem('glacis-departs')]")
    verifier(reste == [[], None], f"plus rien à verser ni version de départ dans le navigateur ({reste})")


async def grosse_donnee_puis_fermeture(page):
    """Les fiches de l'Atelier (gardées dans la base du navigateur) : si le dossier n'a pas changé, le travail fait sans
    lui le remplace sans copie inutile ; s'il a changé, sa version est copiée à côté."""
    changer = "titre => Store.set('atelier', {...Store.get('atelier'), fiches: [{id: 'f1', titre}]})"
    titre = "async () => JSON.parse(await Store.lire(Store.chemin('atelier'))).fiches[0].titre"
    await ouvrir(page, "2026-11-25T08:20")
    await page.evaluate(changer, "Départ")
    await page.evaluate(ENREGISTRER)
    await page.evaluate("Store.dir = null")  # la clé est débranchée pendant la séance
    await page.evaluate(changer, "Sans le dossier")
    await page.wait_for_timeout(300)  # la base du navigateur écrit un peu plus tard
    await ouvrir(page, "2026-11-25T10:20", relier=False)
    await page.evaluate(BRANCHER)
    resultat = [await page.evaluate(titre), await page.evaluate("Store.conflits.length")]
    verifier(resultat == ["Sans le dossier", 0], f"fiches changées ici seulement : écrites, sans copie ({resultat})")

    await page.evaluate("Store.dir = null")
    await page.evaluate(changer, "Encore sans le dossier")
    await page.wait_for_timeout(300)
    await page.evaluate(
        """async () => { Store.dir = await navigator.storage.getDirectory();
          await Store.ecrire(Store.chemin('atelier'), JSON.stringify({fiches: [{id: 'f1', titre: 'Autre poste'}]}));
          Store.dir = null; }"""
    )
    await ouvrir(page, "2026-11-25T11:20", relier=False)
    await page.evaluate(BRANCHER)
    copies = await page.evaluate(
        "async () => Promise.all(Store.conflits.map(async c => JSON.parse(await Store.lire(c.copie)).fiches[0].titre))"
    )
    resultat = [await page.evaluate(titre), copies]
    verifier(
        resultat == ["Encore sans le dossier", ["Autre poste"]],
        f"fiches changées des deux côtés : le travail d'ici, et la version du dossier à côté ({resultat})",
    )


async def premier_dossier(page):
    """Glacis sert plusieurs jours sans dossier, puis l'enseignant en choisit un : les journées passées y sont écrites,
    et un jour que ce dossier contient déjà n'est pas remplacé."""
    await ouvrir(page, "2026-11-05T10:20", relier=False)
    await page.evaluate("Store.set('eleves', {liste: ['Alice', 'Bruno'], horsTirage: [], niveaux: ['CP']})")
    await page.evaluate("basculerAbsent('Alice', 'matin')")
    await ouvrir(page, "2026-11-06T10:20", relier=False)
    await page.evaluate("basculerAbsent('Bruno', 'matin')")
    await ouvrir(page, "2026-11-09T10:20", relier=False)
    await page.evaluate(
        """async () => { const dossier = await navigator.storage.getDirectory(); Store.dir = dossier;
          await Store.ecrire('suivi/2026-11-06.json', JSON.stringify({date: '2026-11-06', absents: ['Chloé']}));
          Store.dir = null; }"""
    )
    await page.evaluate(BRANCHER)
    jeudi = await page.evaluate("async () => JSON.parse(await Store.lire('suivi/2026-11-05.json') || '{}')")
    verifier(
        jeudi.get("appel", {}).get("matin", {}).get("absents") == ["Alice"],
        f"premier dossier : l'appel des jours passés y est écrit ({jeudi})",
    )
    vendredi = await page.evaluate(LIRE, "suivi/2026-11-06.json")
    verifier(vendredi.get("absents") == ["Chloé"], f"un jour déjà dans ce dossier n'est pas remplacé ({vendredi})")
    restes = "[Object.keys(localStorage).filter(cle => cle.startsWith('glacis:jour')), HorsLigne.liste()]"
    restes = await page.evaluate(restes)
    verifier(restes == [[], []], f"le navigateur ne garde plus rien de la classe ({restes})")


async def main():
    """Joue les cas dans le même dossier, puis le premier dossier dans un navigateur neuf ; aucune erreur ne reste."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        page = await contexte.new_page()
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await nuit_en_veille(page)
        await donnee_jamais_lue(page)
        await travail_sans_le_dossier(page)
        await tout_est_lu_au_branchement(page)
        await travail_puis_fermeture(page)
        await grosse_donnee_puis_fermeture(page)
        navigateur_neuf = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        page_neuve = await navigateur_neuf.new_page()
        page_neuve.on("pageerror", lambda e: erreurs.append(str(e)))
        await premier_dossier(page_neuve)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
