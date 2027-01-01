"""Outils communs aux tests (Playwright + Chromium). Voir tests/LISEZ-MOI.md."""

import asyncio, atexit, itertools, json, os, pathlib, re, urllib.parse

from playwright.async_api import (
    Error as _ErreurPlaywright,
    Frame as _Frame,
    Page as _Page,
    TimeoutError as _DelaiDepasse,
)

RACINE = pathlib.Path(__file__).resolve().parent.parent
FICHIERS = RACINE / "tests" / "fichiers"
SORTIES = RACINE / "tests" / "sorties"
SORTIES.mkdir(exist_ok=True)
os.chdir(SORTIES)  # les captures d'écran vont dans tests/sorties (ignoré par Git)
CHROME = os.environ.get("CHROME")  # chemin d'un Chromium particulier (facultatif)
# Moteur du navigateur (tests/cibles.py --moteur) : « chromium » par défaut ; « webkit » est le plus proche de WebKitGTK,
# le moteur de Glacis sous Linux (docs/TESTS.md § 1 quater).
MOTEUR = os.environ.get("MOTEUR", "chromium")

BASE = os.environ.get("MC_URL")  # suite servie en HTTP sous la politique de l'application : tests/csp_serveur.py


def url(nom="Glacis.html", dossier=""):
    if BASE:
        return BASE.rstrip("/") + "/" + "/".join(urllib.parse.quote(x) for x in [dossier, nom] if x)
    return (RACINE / "dist" / dossier / nom).as_uri()


SITE_MAJ = "https://glacis-classe.fr/**"


async def _site_absent(route):
    await route.fulfill(
        status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="{}"
    )


# Pauses élastiques (durcissement du 21 novembre 2026, docs/TESTS.md § 1 ter) : page.wait_for_timeout(N) dure N ms, puis se
# prolonge tant que la page est en retard sur ce que ces N ms lui laissaient le temps de faire (tests/repos.js : minuteur
# pas encore parti, animation d'ouverture pas finie, écriture en cours…), RALLONGE secondes au plus. Sur une machine
# libre, la page est au repos à la fin de la pause : le temps d'afficher une image. Une pause de moins de 100 ms reste
# fixe (regard volontairement jeté pendant un mouvement). PAUSES_FIXES=1 : pauses fixes (comparaison).
REPOS = None if os.environ.get("PAUSES_FIXES") == "1" else (RACINE / "tests" / "repos.js").read_text(encoding="utf-8")
TEMOIN = (RACINE / "tests" / "temoin.js").read_text(encoding="utf-8")  # animations lancées (__temoin), voir le fichier
# Vitrine : les noms de window.Glacis accessibles tels quels (Store, Tableau…), voir le fichier.
# VITRINE_RELEVE=fichier : chaque nom de la vitrine lu par un scénario y est ajouté (une ligne « scénario nom »).
RELEVE_VITRINE = os.environ.get("VITRINE_RELEVE")
VITRINE = (
    (RACINE / "tests" / "vitrine.js")
    .read_text(encoding="utf-8")
    .replace("/*RELEVE*/ false", "true" if RELEVE_VITRINE else "false")
)

# L'Accueil d'une classe à un niveau (« En ce moment », « Ensuite », la Journée en grand), pour y voir la Journée debout quand la
# classe en a plusieurs : la disposition proposée d'office la met alors en bandeau.
JOURNEE_DEBOUT = """Widgets.enregistrer([{ type: 'maintenant', x: 1, y: 1, taille: 'grand' }, { type: 'ensuite', x: 1, y: 4, taille: 'moyen' },
  { type: 'journee', x: 3, y: 1, taille: 'grand' }]); Widgets.dessiner();"""


# Texte fautif à l'écran (balise, entité, « undefined », « NaN », « [object Object] ») : une erreur du scénario, voir
# tests/texte_en_code.js
TEXTE_EN_CODE = (RACINE / "tests" / "texte_en_code.js").read_text(encoding="utf-8")
textes_signales = set()
ESSAI_DU_DETECTEUR = "essai-du-detecteur"  # le texte fautif qu'un scénario pose exprès : noté, sans erreur


def _signaler_le_texte_en_code(message):
    """Fait d'un message « texte-en-code: » de tests/texte_en_code.js une erreur du scénario, dite une seule fois."""
    if message.type == "debug" and message.text.startswith("texte-en-code:") and message.text not in textes_signales:
        textes_signales.add(message.text)
        if ESSAI_DU_DETECTEUR not in message.text:
            print("ERR texte fautif affiché :", message.text.partition(":")[2])


async def _guetter_le_texte_en_code(contexte):
    """Pose le détecteur sur les pages et les cadres à venir d'un contexte, et écoute ce qu'il dit."""
    contexte.on("console", _signaler_le_texte_en_code)
    await contexte.add_init_script(TEXTE_EN_CODE)


def _relever_vitrine(page):
    """Mode relevé de la vitrine : note les noms lus par la page de ce scénario (messages « vitrine:nom » de tests/vitrine.js)."""
    nom = pathlib.Path(os.sys.argv[0]).stem

    def noter(message):
        if message.type == "debug" and message.text.startswith("vitrine:"):
            with open(RELEVE_VITRINE, "a", encoding="utf-8") as fichier:
                fichier.write(f"{nom} {message.text[8:]}\n")

    page.on("console", noter)


RALLONGE = 8  # secondes de prolongation au plus
ELASTIQUE_DES = 100  # ms : en dessous, la pause reste fixe
_pauses_n, _mesures = itertools.count(1), []


@atexit.register
def _ecrire_mesures():
    """À la fin du scénario, écrit dans le dossier PAUSES_MESURE (s'il est donné) les pauses qui ont été prolongées."""
    # dossier : pour chaque pause prolongée, [demandé, réel, ce qui la retenait]
    dossier = os.environ.get("PAUSES_MESURE")
    if dossier and _mesures:
        pathlib.Path(dossier).mkdir(parents=True, exist_ok=True)
        (pathlib.Path(dossier) / f"{pathlib.Path(os.sys.argv[0]).stem}.{os.getpid()}.json").write_text(
            json.dumps(_mesures, ensure_ascii=False)
        )


async def _demander(page, expression, arg=None, delai=5):
    """Une question à la page, sans jamais bloquer le scénario (page fermée, rechargée, occupée par un dialogue)."""
    try:
        return await asyncio.wait_for(page.evaluate(expression, arg), delai)
    except Exception:
        return None


def _elastique(classe):
    """Remplace wait_for_timeout de la classe (Page, Frame de Playwright) par la pause élastique : une pause demandée à
    un cadre (page d'une appli intégrée, classe de démonstration) se prolonge comme celle d'une page."""
    fixe = classe.wait_for_timeout

    async def wait_for_timeout(self, timeout):
        """Pause élastique : attend la durée demandée, puis tant que la page est en retard (au plus RALLONGE secondes) ; note la cause d'une prolongation."""
        duree_ms = timeout
        boucle = asyncio.get_running_loop()
        debut = boucle.time()
        await fixe(self, duree_ms)
        if not duree_ms or duree_ms < ELASTIQUE_DES:
            return
        pause, pas, fin, cause = next(_pauses_n), 0.03, boucle.time(), None
        while True:
            retards = await _demander(
                self,
                "p => window.__repos ? window.__repos.retardsDe(p, typeof Cadence !== 'undefined' && Cadence.id ? Cadence.taches : null) : []",
                {"id": pause, "ms": duree_ms, "ecoule": (boucle.time() - debut) * 1000},
            )
            if not retards:  # au repos, sans observateur, ou page qui ne répond pas
                break
            cause = cause or retards
            if boucle.time() - fin > RALLONGE:
                cause = ["PLAFOND"] + retards
                break
            await asyncio.sleep(pas)
            pas = min(pas * 1.5, 0.25)
        if cause:
            _mesures.append([duree_ms, round((boucle.time() - debut) * 1000), cause])

    classe.wait_for_timeout = wait_for_timeout


def _attente_sous_la_politique(classe):
    """Remplace wait_for_function de la classe (Page, Frame de Playwright) : la question est posée à la page à intervalles
    réguliers. Playwright, lui, garde l'expression dans la page et la relit avec eval, que la politique de contenu de
    Glacis interdit (src/index.html) : sans ce remplacement, il faudrait essayer une page moins protégée que la vraie."""

    async def wait_for_function(self, expression, *, arg=None, timeout=30000, polling=30):
        """Attend que l'expression devienne vraie, timeout ms au plus (0 : sans limite) ; rend sa valeur. Une page qui se
        recharge pendant la question n'est pas une erreur : la question est reposée à la nouvelle."""
        boucle = asyncio.get_running_loop()
        fin = boucle.time() + timeout / 1000
        while True:
            try:
                valeur = await self.evaluate(expression, arg)
            except _ErreurPlaywright as erreur:
                if "context was destroyed" not in str(erreur) and "navigation" not in str(erreur):
                    raise
                valeur = None
            if valeur:
                return valeur
            if timeout and boucle.time() >= fin:
                raise _DelaiDepasse(f"wait_for_function : {timeout} ms dépassées : {expression[:300]}")
            await asyncio.sleep(polling / 1000)

    classe.wait_for_function = wait_for_function


for _classe in (_Page, _Frame):
    _attente_sous_la_politique(_classe)
    if REPOS:
        _elastique(_classe)


def decompte(texte, depart, retard=20):
    """Un décompte « m:ss » lu à l'écran est-il parti de « depart » secondes, à « retard » secondes près ? On ne compare
    pas à la seconde : sur une machine chargée, la lecture arrive quelques secondes après le départ."""
    correspondance = re.fullmatch(r"\s*(\d+):(\d\d)\s*", texte or "")
    return (
        bool(correspondance)
        and depart - retard <= int(correspondance.group(1)) * 60 + int(correspondance.group(2)) <= depart
    )


async def jusqua(page, expression, delai=20000, arg=None):
    """Attend que l'expression JavaScript devienne vraie, delai ms au plus ; rend True, ou False si elle ne l'est pas
    devenue. À préférer à une pause quand on sait ce qu'on attend (une fenêtre ouverte, une valeur enregistrée) :
        verifier(await jusqua(pg, "vue === 'journee'"), "retour à l'Accueil")"""
    try:
        await page.wait_for_function(expression, arg=arg, timeout=delai, polling=50)
        return True
    except Exception:
        return False


async def relire(lire, convient, delai=20000):
    """Rappelle « lire » (fonction asynchrone) jusqu'à ce que « convient(valeur) » soit vrai, delai ms au plus ; rend la
    dernière valeur lue. Pour ce qui se lit depuis Python (pixels d'un dessin, texte d'un élément) :
        P = await relire(lambda: pixels(pg, sel, pts), lambda P: P[0][3] > 50); assert P[0][3] > 50, P"""
    boucle = asyncio.get_running_loop()
    fin = boucle.time() + delai / 1000
    while True:
        # une lecture qui tombe pendant que la page se redessine (élément absent un instant) n'est pas une erreur : on relit
        try:
            valeur, erreur = await lire(), None
        except Exception as e:
            valeur, erreur = None, e
        if (erreur is None and convient(valeur)) or boucle.time() >= fin:
            if erreur:
                raise erreur
            return valeur
        await asyncio.sleep(0.05)


async def vaut(page, expression, attendu, delai=20000):
    """Relit l'expression JavaScript jusqu'à ce qu'elle vaille « attendu », delai ms au plus ; rend la dernière valeur lue
    (à comparer et à montrer dans le message) :
        r = await vaut(pg, "[Applis.ouvert, vue]", [True, "appli"]); verifier(r == [True, "appli"], f"appli ouverte : {r}")
    """
    boucle = asyncio.get_running_loop()
    fin = boucle.time() + delai / 1000
    while True:
        try:
            valeur, erreur = await page.evaluate(expression), None  # même tolérance que relire
        except Exception as e:
            valeur, erreur = None, e
        if (erreur is None and valeur == attendu) or boucle.time() >= fin:
            if erreur:
                raise erreur
            return valeur
        await asyncio.sleep(0.05)


def lancer(playwright, textes_pieges=False, **options):
    """Chromium (ou WebKit, voir MOTEUR), sans réseau vers le site des mises à jour : depuis le 19 novembre 2026, la page cherche une nouvelle
    version dès l'écran d'accueil (MiseAJour.ouverture) ; chaque contexte reçoit une réponse vide (« Vérification
    impossible », sans message ni erreur dans la console). Un scénario qui simule lui-même le site (route posée
    ensuite sur le contexte ou la page) l'emporte. Chaque page reçoit les noms de la vitrine (tests/vitrine.js), le
    témoin des animations (tests/temoin.js) et l'observateur des pauses élastiques (tests/repos.js, voir _elastique) :
    aucun ne change ce que fait la page. Elle reçoit aussi le détecteur de texte fautif
    (tests/texte_en_code.js), sauf avec textes_pieges=True : un scénario qui met du code dans les données pour vérifier
    qu'il s'affiche comme du texte."""
    carte = None
    if os.environ.get("CARTE_SCENARIOS"):  # tests/cibles.py --carte : relevé des modules utilisés (tests/carte.py)
        import carte

    async def ouvrir():
        """Lance le navigateur (Chromium, ou WebKit selon MOTEUR) et pose sur ses contextes et ses pages les réglages communs (site de mise à jour absent, vitrine, témoin, pauses élastiques, relevés)."""
        if MOTEUR == "webkit":
            options.pop("args", None)  # « --allow-file-access-from-files » n'existe que pour Chromium
            navigateur = await playwright.webkit.launch(**options)
        else:
            navigateur = await (
                playwright.chromium.launch(executable_path=CHROME, **options)
                if CHROME
                else playwright.chromium.launch(**options)
            )
        contexte, page = navigateur.new_context, navigateur.new_page

        async def new_context(*args, **k):
            """Crée un contexte comme Playwright, avec les réglages communs en plus."""
            nouveau_contexte = await contexte(*args, **k)
            await nouveau_contexte.route(SITE_MAJ, _site_absent)
            await nouveau_contexte.add_init_script(VITRINE)
            await nouveau_contexte.add_init_script(TEMOIN)
            if not textes_pieges:
                await _guetter_le_texte_en_code(nouveau_contexte)
            if RELEVE_VITRINE:
                nouveau_contexte.on("page", _relever_vitrine)
            if REPOS:
                await nouveau_contexte.add_init_script(REPOS)
            return carte.suivre_contexte(nouveau_contexte) if carte else nouveau_contexte

        async def new_page(*args, **k):
            """Crée une page comme Playwright, avec les réglages communs de son contexte en plus."""
            nouvelle_page = await page(*args, **k)
            await nouvelle_page.context.route(SITE_MAJ, _site_absent)
            await nouvelle_page.context.add_init_script(VITRINE)
            await nouvelle_page.context.add_init_script(TEMOIN)
            if not textes_pieges:
                await _guetter_le_texte_en_code(nouvelle_page.context)
            if RELEVE_VITRINE:
                _relever_vitrine(nouvelle_page)
            if REPOS:
                await nouvelle_page.context.add_init_script(REPOS)
            return await carte.suivre(nouvelle_page) if carte else nouvelle_page

        navigateur.new_context, navigateur.new_page = new_context, new_page
        return carte.suivre_navigateur(navigateur) if carte else navigateur

    return ouvrir()


async def mettre_l_ordinateur_a(page, instant):
    """Les pages ouvertes ensuite croient l'ordinateur à cette heure (« 2026-11-10T08:20 »), et le temps y passe. « ?t= » ne
    change que l'heure de Glacis : un remplaçant ne tient que la vraie journée (coeur/droits-acces.js), les deux doivent
    donc dire la même date."""
    await page.add_init_script(
        """{ const VraieDate = Date, decalage = new VraieDate('%s').getTime() - VraieDate.now();
        globalThis.Date = class extends VraieDate {
          constructor(...morceaux) { super(...(morceaux.length ? morceaux : [VraieDate.now() + decalage])); }
          static now() { return VraieDate.now() + decalage; }
        }; }"""
        % instant
    )


def verifier(cond, msg):
    """Note une erreur dans la sortie du scénario si la condition est fausse : la suite (tests/tout.py) lit « ERR »."""
    if not cond:
        print("ERR", msg)


def centre(boite):
    """Le centre (x, y) d'une boîte rendue par bounding_box()."""
    return (boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)


async def ctr(page, sel):
    """Le centre (x, y) du premier élément qui correspond au sélecteur."""
    return centre(await page.locator(sel).first.bounding_box())


async def ecrire_dans_le_dialogue(page, texte):
    """Remplace le texte du champ de la petite fenêtre de saisie (Dialogue.saisir). Le champ reçoit le focus, curseur à la
    fin, un instant après l'ouverture : on attend ce focus, sinon ce curseur peut se poser entre la sélection et la
    frappe de `fill`, et le texte s'ajoute à l'ancien au lieu de le remplacer."""
    await jusqua(page, "document.activeElement?.id === 'champTexteDialogue'")
    await page.fill("#champTexteDialogue", texte)


async def passer_le_temps(page, simulations="[...Physique._sims]", secondes=60):
    """Fait vivre aux simulations (une expression JavaScript qui rend leur liste) le temps qui les mène au repos, `secondes`
    au plus, sans attendre l'écran ; rend True si toutes se sont posées. Une image compte pour 50 ms au plus
    (Physique.DT_MAX) : sur une machine chargée, quelques secondes de simulation dureraient des minutes à l'horloge."""
    return await page.evaluate(
        """([lister, images]) => {
          const simulations = (0, eval)(lister), bougent = () => simulations.some(simulation => Physique.anime(simulation));
          for (; images > 0 && bougent(); images--) {
            const instant = performance.now();
            cancelAnimationFrame(Physique._raf);
            Physique._t0 = instant - 1000 / 60;
            Physique._image(instant);
          }
          return !bougent();
        }""",
        [simulations, secondes * 60],
    )


async def glisser_points(page, depart, arrivee, pas, avant_lacher=None):
    """Glisse la souris du point a au point b en `pas` étapes ; `avant_lacher` (facultatif) est attendu juste avant de lâcher."""
    await page.mouse.move(*depart)
    await page.mouse.down()
    await page.mouse.move(*arrivee, steps=pas)
    if avant_lacher:
        await avant_lacher()
    await page.mouse.up()
