"""Inventaire des fonctions : aucune fonction perdue en harmonisant.

tests/inventaire_donnees.py décrit, écran par écran, chaque fonction : le geste qui la déclenche (clic, touche, saisie… comme un
utilisateur) et ce qu'on observe ensuite (l'« état » de l'écran, lu par une expression JavaScript). Ce scénario rejoue
chaque fonction dans une page neuve (un contexte neuf : rien ne reste d'une fonction à l'autre) et compare l'état obtenu à
celui de tests/inventaire-reference.json, relevé avant le lot d'harmonisation en cours (voir « --relever » plus bas).

Ce qu'il refuse (ligne « ERR ») :
  - une fonction de la référence absente de l'inventaire ;
  - une fonction dont l'effet a changé (état différent de la référence) ou dont le geste ne trouve plus sa commande ;
  - une fonction sans effet visible (état identique avant et après son geste : l'inventaire ne la vérifierait pas) ;
  - une commande visible à l'écran qu'aucune fonction de l'inventaire ne couvre (oubli dans l'inventaire, ou commande
    nouvelle : l'ajouter à l'inventaire avec son effet).

Pendant un lot d'harmonisation, on peut changer le GESTE d'une fonction (son nouveau chemin : c'est la table de
correspondance) et la façon de LIRE l'état (les lecteurs), jamais la VALEUR attendue. Relever une nouvelle référence
(« --relever ») n'est permis qu'avant un lot, sur la branche essai, ou après une décision écrite du mainteneur.

Correspondance de représentation : les règles des groupes sont dans le tiroir ⚙ de la fenêtre Élèves ; le lecteur
« fenetres » compte ce tiroir ouvert (`.tiroirReglages.ouvert[data-tour$=".grRegles"]`) sous l'ancien identifiant de fenêtre
(« panneau-grRegles »), pour que la valeur attendue reste celle de la référence.

    python3 tests/inventaire.py                  compare à la référence
    python3 tests/inventaire.py --ajouter        relève seulement les fonctions nouvelles (jamais les existantes)
    python3 tests/inventaire.py --seul droite    un seul écran (ou plusieurs, séparés par une virgule : --seul echecs,echecs-composer)
    python3 tests/inventaire.py --relever        réécrit la référence (voir ci-dessus)
    python3 tests/inventaire.py --montrer        affiche l'état obtenu pour chaque fonction
    python3 tests/inventaire.py --partie 2/4     une partie des écrans seulement (tests/cibles.py lance ainsi les quatre
                                                 parties en même temps : PARTIES)

Tirages rejouables : chaque page démarre à la même date et à la même heure (HEURE, par « ?t= ») ; le hasard repart de
sa graine juste après le démarrage, puis encore juste avant le geste de la fonction (resemer). Sans cela, un créneau de
plus dans les données de départ (le démarrage tire un identifiant au hasard pour chacun) décalait tous les tirages
suivants : 111 « effets changés » le 13 décembre 2026 sans aucun changement des fonctions tirées (heures,
multiplications, nombres du jour…). L'horloge de l'ordinateur n'est pas simulée (clock de Playwright) : essayé le
14 décembre 2026, elle avançait les minuteurs de la page (messages retirés avant d'être lus, chronomètre en avance), et
aucun tirage mesuré ne dépendait de la vraie date.
Une fonction qui échoue est rejouée une seconde fois, seule (rejouer_et_juger) : « réussie à la relance » est écrit.
"""

import asyncio, collections, json, pathlib, sys
from playwright.async_api import async_playwright
from commun import url, lancer, jusqua, passer_le_temps, verifier
import inventaire_donnees as donnees

ICI = pathlib.Path(__file__).resolve().parent
REFERENCE = ICI / "inventaire-reference.json"
ADRESSE = url()
RELEVER = "--relever" in sys.argv
AJOUTER = "--ajouter" in sys.argv  # n'enregistre QUE les fonctions nouvelles (les références existantes ne bougent pas)
MONTRER = "--montrer" in sys.argv
SEUL = sys.argv[sys.argv.index("--seul") + 1] if "--seul" in sys.argv else None
PARTIE = (
    sys.argv[sys.argv.index("--partie") + 1] if "--partie" in sys.argv else None
)  # « 2/4 » : deuxième partie sur quatre
HEURE = "2026-11-05T10:20"  # date et heure de chaque page (un jeudi de classe)
GRAINE_DU_GESTE = 20261214  # graine du hasard juste avant le geste d'une fonction (resemer)
JOBS = 3  # fonctions rejouées en même temps
ERREURS_JS = []  # erreurs JavaScript de toutes les pages (fin du scénario : « erreurs: … », lu par la suite)

# hasard rejouable (mulberry32, graine fixe, comme tests/captures.py) ; pas de fenêtre « Enregistrer sous » (le PDF part en
# téléchargement, que le scénario observe)
# (window.__resemer(graine) remet le hasard à une graine : voir demarrer et resemer)
DEPART = """(() => { let g = 20261105; Math.random = () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.__resemer = (graine = 20261105) => { g = graine; };
  try { delete window.showSaveFilePicker; window.showSaveFilePicker = undefined; } catch {}
  window.print = () => { window.__impressions = (window.__impressions || 0) + 1; }; })()"""

# ce que toute fonction peut ouvrir, sur tous les écrans : fenêtres, dialogues, menus, document préparé pour l'impression
COMMUN = """(() => {
  const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const d = [...document.querySelectorAll('.fondDeDialogue')].filter(vis).map(x => (x.querySelector('h2,h3,b,strong')?.textContent || x.textContent).trim().replace(/\\s+/g, ' ').slice(0, 40));
  let menus = []; try { menus = [...document.querySelectorAll(':popover-open')].map(x => x.id || x.className.split(' ')[0]); } catch {}
  return { fenetres: [...[...document.querySelectorAll('.panel[id]')].filter(vis).map(x => x.id), ...[...document.querySelectorAll('.tiroirReglages.ouvert[data-tour$=".grRegles"]')].filter(vis).map(t => 'panneau-' + t.dataset.tour.split('.').pop())].sort(), dialogues: d, menus,
    impression: document.getElementById('feuilleImpressionFiche')?.contentDocument?.title || null, impressions: window.__impressions || 0,
    messages: [...document.querySelectorAll('.toast')].map(t => t.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60)) };
})()"""

# commandes visibles d'une zone (relevé pour la complétude)
COMMANDES = """([zones, couvre, hors]) => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const lib = e => (e.getAttribute('aria-label') || e.title || e.textContent || e.id || e.className).trim().replace(/\\s+/g, ' ').slice(0, 50);
  const out = [];
  for (const z of zones) for (const e of document.querySelectorAll(z.split(',').map(s => s.trim() + ' :is(button, input, select, summary)').join(', ')))
    if (vis(e) && !e.disabled && !hors.some(h => e.matches(h) || e.closest(h)) && !couvre.some(c => { try { return e.matches(c); } catch { return false; } }))
      out.push(e.tagName.toLowerCase() + ' « ' + lib(e) + ' »' + (e.id ? ' #' + e.id : ''));
  return [...new Set(out)];
}"""


def selecteurs(un_geste):
    """sélecteurs de commande touchés par un geste (pour la complétude)"""
    for k in ("clic", "dblclic", "cocher"):
        if k in un_geste:
            yield un_geste[k]
    for k in ("saisir", "choisir", "curseur"):
        if k in un_geste:
            yield un_geste[k]["sel"]


class Cadre:
    """Écran dans un cadre isolé (applis intégrées) : les gestes et la lecture d'état se font dans le cadre ; un geste
    marqué « page » (barre de menus de Glacis, écrou, onglets de l'appli) agit sur la page entière."""

    def __init__(self, page, frame, sel):
        self.page, self.frame, self.sel = page, frame, sel
        self.mouse, self.keyboard = page.mouse, page.keyboard

    async def clavier(self):
        """Attend que les frappes arrivent bien dans le cadre. Après un clic dans le cadre, la page et le cadre disent tous
        deux que le cadre a le focus, mais le navigateur peut encore, sous la charge, envoyer la touche à la page : elle
        partait alors dans la barre de Glacis. Seule une touche reçue le prouve : on frappe Maj, qui ne fait rien seule,
        et on redonne le focus au cadre (comme applis-lancement.js en ouvrant une appli) tant qu'elle n'y arrive pas."""
        await self.frame.evaluate(
            "() => { window.__toucheRecue = false; addEventListener('keydown', () => { window.__toucheRecue = true; }, { capture: true, once: true }); }"
        )
        for _ in range(20):
            await self.keyboard.press("Shift")
            if await jusqua(self.frame, "window.__toucheRecue", 500):
                return
            await self.page.evaluate(
                "selecteur => { const cadre = document.querySelector(selecteur); cadre.blur(); cadre.focus(); }",
                self.sel,
            )
        raise RuntimeError("le cadre de l'appli ne reçoit pas les touches")

    def locator(self, sel):
        return self.frame.locator(sel)

    async def evaluate(self, *arguments):
        return await self.frame.evaluate(*arguments)

    async def wait_for_timeout(self, millisecondes):
        """La pause est celle du cadre : la page ne voit pas ce qui est en retard dans une appli d'une autre origine."""
        await self.frame.wait_for_timeout(millisecondes)

    async def wait_for_function(self, expression, **options):
        await self.frame.wait_for_function(expression, **options)


async def racine(onglet, ecran):
    """la page, ou le cadre de l'appli quand l'écran en déclare un (« cadre » : sélecteur de l'iframe)"""
    if not ecran.get("cadre"):
        return onglet
    h = await onglet.locator(ecran["cadre"]).first.element_handle()
    return Cadre(onglet, await h.content_frame(), ecran["cadre"])


async def immobile(onglet, sel):
    """Place d'un élément une fois qu'il ne bouge plus (au plus 4 s). Un objet qui vient d'être posé bouge encore un
    moment (la balance penche, le jeton tombe) : saisi trop tôt, sur une machine chargée, le pointeur le manquait et le
    glisser ne partait pas (balance.deplacer, un échec sur quatre). Un utilisateur attend aussi que l'objet s'arrête."""
    avant = await onglet.locator(sel).first.bounding_box(timeout=4000)
    for _ in range(26):
        await onglet.wait_for_timeout(150)
        maintenant = await onglet.locator(sel).first.bounding_box(timeout=4000)
        if maintenant == avant:
            break
        avant = maintenant
    return avant


async def geste_entourer(onglet, un_geste):
    """Trace dans le vide un rectangle, un ovale ou une forme libre autour des éléments désignés."""
    bbs = [await element.bounding_box() for element in await onglet.locator(un_geste["entourer"]).all()]
    bbs = [boite for boite in bbs if boite][: un_geste.get("n", 99)]
    bord_gauche, bord_haut = min(boite["x"] for boite in bbs) - 10, min(boite["y"] for boite in bbs) - 10
    x1, y1 = (
        max(boite["x"] + boite["width"] for boite in bbs) + 10,
        max(boite["y"] + boite["height"] for boite in bbs) + 10,
    )
    await onglet.mouse.move(x1, y1)  # départ en bas à droite, là où il y a le moins de chances de toucher autre chose
    await onglet.mouse.down()
    # rectangle ou ovale (« forme »: « rect », par défaut) : jusqu'au coin opposé ; forme libre : un tour complet
    tour = (
        ((bord_gauche, y1), (bord_gauche, bord_haut))
        if un_geste.get("forme", "rect") == "rect"
        else ((bord_gauche, y1), (bord_gauche, bord_haut), (x1, bord_haut), (x1, y1 - 2))
    )
    for x, y in tour:
        await onglet.mouse.move(x, y, steps=8)
    await onglet.mouse.up()


async def reposer(onglet):
    """Mène au repos les simulations de Glacis (triangle qui roule, balance qui penche) : le geste suivant et la lecture
    de l'état ne tombent plus au milieu d'un mouvement que la charge de la machine a ralenti."""
    await passer_le_temps(getattr(onglet, "page", onglet))


async def geste(onglet, un_geste):
    """Un geste d'utilisateur, puis ce qui le suit : l'état attendu s'il est donné (« jusqua », une expression), la pause
    (« attendre », 350 ms par défaut) et le repos des simulations."""
    if un_geste.get("page") and isinstance(onglet, Cadre):
        onglet = onglet.page
    if "clic" in un_geste:
        await onglet.locator(un_geste["clic"]).first.click(
            modifiers=["Shift"] if un_geste.get("maj") else None,
            button="right" if un_geste.get("droit") else "left",
            timeout=4000,
        )
    elif "dblclic" in un_geste:
        await onglet.locator(un_geste["dblclic"]).first.dblclick(timeout=4000)
    elif "cocher" in un_geste:
        await onglet.locator(un_geste["cocher"]).first.click(timeout=4000)
    elif "toucher" in un_geste:  # un clic au centre de la forme (trait d'un dessin SVG, que Playwright ne « voit » pas)
        boite_cible = await onglet.locator(un_geste["toucher"]).first.bounding_box(timeout=4000)
        await onglet.mouse.click(
            boite_cible["x"] + boite_cible["width"] / 2, boite_cible["y"] + boite_cible["height"] / 2
        )
    elif "molette" in un_geste:  # un cran de molette au centre d'une forme
        boite_cible = await onglet.locator(un_geste["molette"]["sel"]).first.bounding_box(timeout=4000)
        await onglet.mouse.move(
            boite_cible["x"] + boite_cible["width"] / 2, boite_cible["y"] + boite_cible["height"] / 2
        )
        await onglet.mouse.wheel(0, un_geste["molette"].get("dy", -100))
    elif "survoler" in un_geste:
        await onglet.locator(un_geste["survoler"]).first.hover(timeout=4000)
    elif "touche" in un_geste:
        if isinstance(onglet, Cadre):
            await onglet.clavier()
        await onglet.keyboard.press(un_geste["touche"])
    elif "saisir" in un_geste:
        saisie = un_geste["saisir"]
        if isinstance(onglet, Cadre):
            await onglet.clavier()
        await onglet.locator(saisie["sel"]).first.fill(str(saisie["texte"]), timeout=4000)
        await onglet.keyboard.press(saisie.get("puis", "Tab"))
    elif "choisir" in un_geste:
        choix_voulu = un_geste["choisir"]
        liste = onglet.locator(choix_voulu["sel"]).first
        # « rang » choisit une option par sa place : utile quand sa valeur est un identifiant tiré au hasard
        if "rang" in choix_voulu:
            await liste.select_option(index=choix_voulu["rang"], timeout=4000)
        else:
            await liste.select_option(str(choix_voulu["valeur"]), timeout=4000)
    elif "curseur" in un_geste:
        await onglet.locator(un_geste["curseur"]["sel"]).first.fill(str(un_geste["curseur"]["valeur"]), timeout=4000)
    elif "deposer" in un_geste:  # glisser un élément jusque sur un autre
        saisie = un_geste["deposer"]
        depart = await immobile(onglet, saisie["de"])
        arrivee = await onglet.locator(saisie["sur"]).first.bounding_box(timeout=4000)
        await onglet.mouse.move(depart["x"] + depart["width"] / 2, depart["y"] + depart["height"] / 2)
        await onglet.mouse.down()
        await onglet.mouse.move(arrivee["x"] + arrivee["width"] / 2, arrivee["y"] + arrivee["height"] / 2, steps=14)
        await onglet.mouse.up()
    elif "glisser" in un_geste:
        saisie = un_geste["glisser"]
        boite_cible = await onglet.locator(saisie["de"]).first.bounding_box(timeout=4000)
        x, y = boite_cible["x"] + boite_cible["width"] / 2, boite_cible["y"] + boite_cible["height"] / 2
        await onglet.mouse.move(x, y)
        await onglet.mouse.down()
        await onglet.mouse.move(x + saisie["dx"], y + saisie.get("dy", 0), steps=12)
        await onglet.mouse.up()
    elif "entourer" in un_geste:  # tracé dans le vide autour des éléments (sélection de zone, paquet, coloriage)
        await geste_entourer(onglet, un_geste)
    elif "js" in un_geste:
        await onglet.evaluate(un_geste["js"])
    if "jusqua" in un_geste:
        verifier(await jusqua(onglet, un_geste["jusqua"]), f"inventaire : jamais arrivé après le geste : {un_geste}")
    if "attendre" in un_geste or "js" not in un_geste:
        await onglet.wait_for_timeout(un_geste.get("attendre", 350))
    await reposer(onglet)


async def etat(onglet, ecran):
    return {"ecran": await onglet.evaluate(ecran["etat"]), **await getattr(onglet, "page", onglet).evaluate(COMMUN)}


async def contexte_neuf(navigateur, **options):
    """Un contexte de navigateur neuf : hasard rejouable, pas de fenêtre « Enregistrer sous » ni d'impression (DEPART)."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, **options)
    await contexte.add_init_script(DEPART)
    return contexte


async def demarrer(onglet):
    """Ouvre Glacis à l'heure fixée, passe l'accueil, retire les messages, puis remet le hasard à sa graine : les
    tirages d'une fonction ne dépendent plus de ce que le démarrage a tiré (identifiants des créneaux de départ)."""
    await onglet.goto(ADRESSE + "?t=" + HEURE)
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(800)
    await onglet.evaluate(
        "document.querySelectorAll('.toast').forEach(t => t.remove()); window.__sansImpression = true; window.__resemer()"
    )


async def resemer(page, onglet):
    """Remet le hasard à sa graine juste avant le geste de la fonction, dans la page et dans le cadre de l'appli : ce que
    l'ouverture de l'écran a tiré (identifiants du matériel de la Numération, plus ou moins nombreux selon la charge
    de la machine) ne décale plus le tirage de la fonction (numeration.mystere : 76, puis 33 sous la charge). Une autre
    graine que celle du démarrage : sinon « Nouveau tirage » refaisait exactement le tirage de l'ouverture (aucun effet).
    """
    await page.evaluate("graine => window.__resemer?.(graine)", GRAINE_DU_GESTE)
    if isinstance(onglet, Cadre):
        await onglet.evaluate("graine => window.__resemer?.(graine)", GRAINE_DU_GESTE)


async def rejouer(navigateur, ecran, fonction):
    """une fonction dans une page neuve : (état avant son geste, état après, téléchargements, erreur)"""
    # une page neuve pour chaque fonction : aucune trace d'un essai à l'autre
    contexte = await contexte_neuf(navigateur, accept_downloads=True)
    onglet = await contexte.new_page()
    erreurs, telech = [], []
    onglet.on("pageerror", lambda e: erreurs.append(str(e)))
    onglet.on("download", lambda telechargement: telech.append(telechargement.suggested_filename))
    try:
        await demarrer(onglet)
        # ouvrir l'écran de la fonction testée
        for un_geste in ecran["ouvrir"]:
            await geste(onglet, un_geste)
        page, onglet = onglet, await racine(onglet, ecran)
        gestes = fonction["gestes"]
        # les gestes de préparation (« prep ») d'abord, puis l'état avant, puis le geste de la fonction
        prep = [un_geste for un_geste in gestes if un_geste.get("prep")]
        for un_geste in prep:
            await geste(onglet, un_geste)
        avant = await etat(onglet, ecran)
        await resemer(page, onglet)
        for un_geste in gestes:
            if not un_geste.get("prep"):
                await geste(onglet, un_geste)
        # si la fonction télécharge un fichier, on attend jusqu'à 15 s (60 × 250 ms)
        if fonction.get("telechargement"):
            for _ in range(60):
                if telech:
                    break
                await page.wait_for_timeout(250)
        await onglet.wait_for_timeout(250)
        # l'état après le geste, avec l'effet et le téléchargement s'ils sont demandés
        apres = await etat(onglet, ecran)
        if fonction.get("effet"):
            apres["effet"] = await onglet.evaluate(fonction["effet"])
        if fonction.get("telechargement"):
            apres["telechargement"] = telech[:1]
        return avant, apres, erreurs, None
    # une erreur du geste est rendue (première ligne, 160 caractères) au lieu d'arrêter l'inventaire
    except Exception as e:
        return None, None, erreurs, str(e).splitlines()[0][:160]
    finally:
        await contexte.close()


async def completude(navigateur, ecran, couvre):
    """commandes visibles de l'écran (et de ses vues) qu'aucune fonction ne couvre"""
    contexte = await contexte_neuf(navigateur)
    onglet = await contexte.new_page()
    manque = []
    try:
        for vue in [{"nom": "écran", "gestes": []}] + ecran.get("vues", []):
            await demarrer(onglet)
            try:
                for un_geste in ecran["ouvrir"]:
                    await geste(onglet, un_geste)
                app = await racine(onglet, ecran)
                for un_geste in vue["gestes"]:
                    await geste(app, un_geste)
            except Exception as e:
                manque.append(f"{vue['nom']} : vue impossible à ouvrir ({str(e).splitlines()[0][:120]})")
                continue
            for x in await app.evaluate(COMMANDES, [vue.get("zones", ecran["zones"]), couvre, ecran.get("hors", [])]):
                manque.append(f"{vue['nom']} : {x}")
            if ecran.get("zones_page"):  # commandes de la barre de menus de Glacis (hors du cadre)
                for x in await onglet.evaluate(COMMANDES, [ecran["zones_page"], couvre, ecran.get("hors", [])]):
                    manque.append(f"{vue['nom']} (barre de Glacis) : {x}")
    finally:
        await contexte.close()
    return manque


async def rejouer_ecran(chromium, ecran, fonctions_ecran):
    """Rejoue les fonctions d'un écran (plusieurs à la fois, sauf celles qui tapent au clavier dans un cadre) et rend leurs résultats."""
    sem = asyncio.Semaphore(JOBS)

    async def une_fonction(fonction):
        async with sem:
            return fonction, await rejouer(chromium, ecran, fonction)

    # dans un cadre isolé, le navigateur n'envoie les touches qu'à une page à la fois : rejouée en même temps que
    # d'autres, une fonction au clavier voyait parfois sa touche arriver dans la barre de Glacis (mesuré : 7 fois
    # sur 30 à trois pages, jamais sur 30 à une seule) ; ces fonctions passent donc une par une, après les autres
    seules = [
        fonction
        for fonction in fonctions_ecran
        if ecran.get("cadre") and any("touche" in un_geste or "saisir" in un_geste for un_geste in fonction["gestes"])
    ]
    resultats = await asyncio.gather(
        *(une_fonction(fonction) for fonction in fonctions_ecran if fonction not in seules)
    )
    for fonction in seules:
        resultats.append(await une_fonction(fonction))
    return resultats


def problemes_du_rejeu(fonction, resultat, ref):
    """Ce qui ne va pas dans le rejeu d'une fonction, en lignes prêtes à afficher (liste vide : tout va bien)."""
    avant, apres, _erreurs, echec = resultat
    nom = f"{fonction['id']} ({fonction['nom']})"
    if echec:
        return [f"inventaire {nom} : geste impossible ({echec})"]
    problemes = []
    if avant == apres and not fonction.get("effet"):
        problemes.append(f"inventaire {nom} : aucun effet visible (état identique avant et après)")
    if RELEVER or (AJOUTER and fonction["id"] not in ref):
        return problemes
    if fonction["id"] not in ref:
        problemes.append(f"inventaire {nom} : fonction sans référence (la relever avant le lot : --relever)")
    elif ref[fonction["id"]] != apres:
        diff = ecart_avec_la_reference(apres, ref[fonction["id"]])
        problemes.append(
            f"inventaire {nom} : effet changé (référence → maintenant) {json.dumps(diff, ensure_ascii=False)[:400]}"
        )
    return problemes


async def rejouer_et_juger(chromium, ecran, fonctions_ecran, ref):
    """Rejoue les fonctions d'un écran et les juge ; une fonction qui échoue est rejouée une seconde fois, seule, dans
    une page neuve (même règle que tests/cibles.py pour un scénario) : une fonction vraiment perdue échoue les deux fois.
    La ligne « réussie à la relance » désigne une instabilité dont la cause reste à trouver (docs/TESTS.md § 1 ter).
    Rend, dans l'ordre de l'inventaire, (fonction, résultat, problèmes)."""
    rang = {fonction["id"]: k for k, fonction in enumerate(fonctions_ecran)}
    juges = []
    for fonction, resultat in sorted(
        await rejouer_ecran(chromium, ecran, fonctions_ecran), key=lambda paire: rang[paire[0]["id"]]
    ):
        problemes = problemes_du_rejeu(fonction, resultat, ref)
        if problemes:
            resultat = await rejouer(chromium, ecran, fonction)
            problemes = problemes_du_rejeu(fonction, resultat, ref)
            if not problemes:
                print(f"inventaire {fonction['id']} : réussie à la relance, seule")
        juges.append((fonction, resultat, problemes))
    return juges


def ecart_avec_la_reference(obtenu, reference):
    """Liste, clé par clé, ce qui diffère entre l'état obtenu et l'état de référence (écran compris)."""
    diff = {
        k: [reference.get(k), obtenu.get(k)]
        for k in set(obtenu) | set(reference)
        if k != "ecran" and obtenu.get(k) != reference.get(k)
    }
    ecran_obtenu, ecran_reference = obtenu.get("ecran") or {}, reference.get("ecran") or {}
    diff.update(
        {
            k: [ecran_reference.get(k), ecran_obtenu.get(k)]
            for k in set(ecran_obtenu) | set(ecran_reference)
            if ecran_obtenu.get(k) != ecran_reference.get(k)
        }
    )
    return diff


def ecrans_de_la_partie(ecrans, fonctions, partie):
    """Les écrans de la partie « k/n » : les écrans sont répartis en n parties de durées voisines (le plus chargé
    d'abord, dans la partie la moins chargée ; un écran pèse son nombre de fonctions, plus deux pour le relevé des
    commandes), toujours de la même façon. Rend les écrans de la partie k, dans l'ordre de l'inventaire."""
    rang, nombre = (int(morceau) for morceau in partie.split("/"))
    verifier(1 <= rang <= nombre, f"--partie {partie} : il faut k/n avec 1 ≤ k ≤ n")
    poids = collections.Counter(fonction["ecran"] for fonction in fonctions)
    ordre = list(ecrans)
    charges, parties = [0] * nombre, [set() for _ in range(nombre)]
    for nom in sorted(ordre, key=lambda nom: (-poids[nom], ordre.index(nom))):
        legere = charges.index(min(charges))
        parties[legere].add(nom)
        charges[legere] += poids[nom] + 2
    return [nom for nom in ordre if nom in parties[rang - 1]]


async def main():
    """Rejoue chaque fonction de l'inventaire et compare l'état obtenu à la référence enregistrée."""
    ref = json.loads(REFERENCE.read_text(encoding="utf-8")) if REFERENCE.exists() else {}
    ecrans, fonctions, retirees = donnees.ECRANS, donnees.FONCTIONS, donnees.RETIREES
    ids = [fonction["id"] for fonction in fonctions]
    verifier(len(ids) == len(set(ids)), "identifiants de fonctions en double dans tests/inventaire_donnees.py")
    if PARTIE and (RELEVER or AJOUTER):
        sys.exit(
            "--relever et --ajouter réécrivent toute la référence : pas avec --partie (les parties s'écraseraient)."
        )
    if not SEUL and (not PARTIE or PARTIE.startswith("1/")):  # une seule partie fait ce contrôle
        for i in ref:
            verifier(
                i in ids or i in retirees,
                f"fonction perdue : « {i} » n'est plus dans l'inventaire",
            )
    for fonction in fonctions:
        verifier(fonction["ecran"] in ecrans, f"{fonction['id']} : écran inconnu {fonction['ecran']}")
        verifier(
            any(not un_geste.get("prep") and "js" not in un_geste for un_geste in fonction["gestes"]),
            f"{fonction['id']} : aucun geste d'utilisateur",
        )
    # pour chaque écran : les commandes visibles sont-elles couvertes ? puis chaque fonction est rejouée et comparée à la référence
    choisis = [e for e in ecrans if not SEUL or e in SEUL.split(",")]
    if PARTIE:
        choisis = [e for e in ecrans_de_la_partie(ecrans, fonctions, PARTIE) if e in choisis]
    nouvelle = dict(ref)
    async with async_playwright() as playwright:
        chromium = await lancer(playwright)
        for e in choisis:
            ecran, fonctions_ecran = ecrans[e], [fonction for fonction in fonctions if fonction["ecran"] == e]
            couvre = sorted(
                {
                    selecteur
                    for fonction in fonctions_ecran
                    for un_geste in fonction["gestes"]
                    if not un_geste.get("prep")
                    for selecteur in selecteurs(un_geste)
                }
                | {selecteur for fonction in fonctions_ecran for selecteur in fonction.get("couvre", [])}
            )
            for x in await completude(chromium, ecran, couvre):
                verifier(False, f"inventaire {e} : commande visible sans fonction dans l'inventaire : {x}")
            for fonction, (avant, apres, erreurs, echec), problemes in await rejouer_et_juger(
                chromium, ecran, fonctions_ecran, ref
            ):
                ERREURS_JS.extend(erreurs)
                for probleme in problemes:
                    verifier(False, probleme)
                if echec:
                    continue
                if MONTRER:
                    print(
                        f"{fonction['id']}\n   avant : {json.dumps(avant, ensure_ascii=False)}\n   après : {json.dumps(apres, ensure_ascii=False)}"
                    )
                if RELEVER or (AJOUTER and fonction["id"] not in ref):
                    nouvelle[fonction["id"]] = apres
            print(f"inventaire {e} : {len(fonctions_ecran)} fonctions rejouées, {len(couvre)} commandes couvertes")
        await chromium.close()
    print("erreurs:", ERREURS_JS[:5] or "aucune")
    if RELEVER or AJOUTER:
        REFERENCE.write_text(
            json.dumps(nouvelle, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8"
        )
        print(f"référence écrite : {len(nouvelle)} fonctions")


if __name__ == "__main__":
    asyncio.run(main())
