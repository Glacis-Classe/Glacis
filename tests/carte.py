"""Carte des scénarios : quels modules de src/ chaque scénario fait réellement travailler (couverture JavaScript de
Chromium, au niveau des fonctions). Actif seulement quand tests/cibles.py lance la suite avec « --carte » (variables
CARTE_SCENARIOS = dossier des relevés, CARTE_NOM = nom du scénario) ; sinon, ce module n'est même pas importé.

Relevé : dès qu'une page est créée par les navigateurs de tests/commun.py, la couverture « précise » (nombre d'appels de
chaque fonction) est mise en route ; elle est relevée avant chaque navigation (goto, reload), à la fermeture d'une page,
d'un contexte ou du navigateur. Seul le grand script de Glacis (le programme fabriqué par esbuild) compte : chaque
fonction appelée est rattachée à son module, et à sa place dans le fichier de src/, par la carte des sources
(dist/Glacis.programme.map). Rien n'est écrit sur la sortie du scénario (le
critère de réussite de tout.py y cherche « ERR ») ; les relevés vont dans CARTE_SCENARIOS/<scénario>.<pid>.json, où
tests/cibles.py les lit pour refaire la carte (tests/carte_des_fonctions.py).
"""

import atexit, bisect, json, os, pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
DOSSIER = os.environ.get("CARTE_SCENARIOS")
NOM = os.environ.get("CARTE_NOM") or pathlib.Path(os.sys.argv[0]).stem
_releve = {}  # module -> (début, fin) dans le fichier de src/, en unités UTF-16, des fonctions appelées
_bornes = None  # de quoi lire la carte des sources (voir bornes), ou False si la page n'est pas à jour


def _u16(texte):
    return len(texte.encode("utf-16-le")) // 2


_B64 = {caractere: i for i, caractere in enumerate("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/")}


def _vlq(segment):
    """Les nombres d'un segment de la carte des sources (base 64, VLQ)."""
    out, n, decal = [], 0, 0
    for caractere in segment:
        valeur = _B64[caractere]
        n += (valeur & 31) << decal
        if valeur & 32:
            decal += 5
        else:
            out.append(-(n >> 1) if n & 1 else n >> 1)
            n, decal = 0, 0
    return out


def _lignes_u16(texte):
    """Début de chaque ligne d'un texte, en unités UTF-16."""
    debuts, position = [0], 0
    for ligne in texte.splitlines(keepends=True):
        position += _u16(ligne)
        debuts.append(position)
    return debuts


def bornes():
    """Ce qu'il faut pour ramener une position du programme de dist/Glacis.html à son module de src/ : esbuild fabrique
    le programme (commentaires retirés, chaque module enveloppé) ; la carte des sources qu'il écrit à côté
    (dist/Glacis.programme.map) dit, pour chaque position, le module et la ligne d'origine."""
    global _bornes
    if _bornes is not None:
        return _bornes
    _bornes = False
    try:
        html, carte = RACINE / "dist" / "Glacis.html", RACINE / "dist" / "Glacis.programme.map"
        mods = [
            ligne_texte.strip()
            for ligne_texte in (RACINE / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()
        ]
        mods = [module for module in mods if module.endswith(".js") and not module.startswith("#")]
        if max((RACINE / "src" / module).stat().st_mtime for module in mods) > min(
            html.stat().st_mtime, carte.stat().st_mtime
        ):
            return _bornes  # page construite avant la dernière modification de src/ : pas de relevé
        page = html.read_text(encoding="utf-8")
        i = page.index("// tout le script en mode strict")  # dernière ligne de src/index.html avant le programme
        debut = page.index(">", page.rindex("<script", 0, i)) + 1
        fin = page.index("</script>", i)
        script = page[debut:fin]
        avant = script[: i - debut].count("\n") + 1  # lignes du script avant le programme (« use strict »)
        donnees_carte = json.loads(carte.read_text(encoding="utf-8"))
        sources = [x.split("src/", 1)[1] if "src/" in x else None for x in donnees_carte["sources"]]
        segments, indice_source, ligne_source, colonne_source = (
            [],
            0,
            0,
            0,
        )  # par ligne du programme : (colonne, source, ligne, colonne)
        for ligne in donnees_carte["mappings"].split(";"):
            colonne_programme, seg = 0, []
            for x in ligne.split(","):
                if not x:
                    continue
                nombres = _vlq(x)
                colonne_programme += nombres[0]
                if len(nombres) >= 4:
                    indice_source += nombres[1]
                    ligne_source += nombres[2]
                    colonne_source += nombres[3]
                    seg.append((colonne_programme, indice_source, ligne_source, colonne_source))
            segments.append(seg)
        _bornes = (_lignes_u16(script), avant, segments, sources, _u16(script), {})
    except (OSError, ValueError, KeyError, IndexError):
        pass
    return _bornes


def _origine(carte_des_sources, offset):
    """(module, position UTF-16 dans le fichier de src/) d'une position du script, ou None."""
    lignes, avant, segments, sources, _, textes = carte_des_sources
    ligne = bisect.bisect_right(lignes, offset) - 1
    col, ligne_programme = offset - lignes[ligne], ligne - avant
    while ligne_programme >= 0:
        seg = segments[ligne_programme] if ligne_programme < len(segments) else []
        k = bisect.bisect_right([x[0] for x in seg], col) - 1 if col is not None else len(seg) - 1
        if k >= 0:
            _, indice_source, ligne_source, colonne_source = seg[k]
            mod = sources[indice_source] if indice_source < len(sources) else None
            if not mod or mod == "coeur/construction.js":
                return None  # entrée d'esbuild, ou module fabriqué (valeurs réelles)
            if mod not in textes:
                textes[mod] = _lignes_u16((RACINE / "src" / mod).read_text(encoding="utf-8"))
            debuts = textes[mod]
            return (mod, debuts[min(ligne_source, len(debuts) - 1)] + colonne_source)
        ligne_programme, col = ligne_programme - 1, None  # début de ligne sans repère : le dernier de la ligne d'avant
    return None


def noter(resultat):
    """Ajoute au relevé une réponse de Profiler.takePreciseCoverage."""
    carte_des_sources = bornes()
    if not carte_des_sources:
        return
    longueur = carte_des_sources[4]
    for script in resultat.get("result", []):
        fonctions = script.get("functions") or []
        if not fonctions or fonctions[0]["ranges"][0]["endOffset"] != longueur:
            continue  # autre script (pdf.js, cartes, applis…) : hors carte
        for fonction in fonctions[1:]:
            plage = fonction["ranges"][0]
            if plage["count"] <= 0:
                continue
            debut, fin = (
                _origine(carte_des_sources, plage["startOffset"]),
                _origine(carte_des_sources, max(plage["startOffset"], plage["endOffset"] - 1)),
            )
            if debut and fin and debut[0] == fin[0] and fin[1] >= debut[1]:
                _releve.setdefault(debut[0], set()).add((debut[1], fin[1] + 1))


def fonctions_relevees():
    """Ce qui est relevé jusqu'ici : {module: {(début, fin), …}} ; vide si la page n'est pas à jour."""
    return _releve


async def _relever(page):
    """Relève la couverture de la page avant qu'elle navigue ou se ferme ; une page déjà partie n'est pas une erreur."""
    session = getattr(page, "_carte_cdp", None)
    if session is None:
        return
    try:
        noter(await session.send("Profiler.takePreciseCoverage"))
    except Exception:  # page déjà fermée, navigateur parti : on garde ce qui a été relevé
        pass


def _envelopper(page, nom):
    """Remplace la méthode « nom » de la page (goto, reload, close) par une version qui relève d'abord la couverture."""
    avant = getattr(page, nom)

    async def avec_releve(*args, **k):
        await _relever(page)
        return await avant(*args, **k)

    setattr(page, nom, avec_releve)


async def suivre(page):
    """Met la couverture en route sur une page neuve et relève avant chaque navigation ou fermeture."""
    try:
        session = await page.context.new_cdp_session(page)
        await session.send("Profiler.enable")
        await session.send("Profiler.startPreciseCoverage", {"callCount": True, "detailed": False})
        page._carte_cdp = session
    except Exception:
        return page
    for nom in ("goto", "reload", "close"):
        _envelopper(page, nom)
    return page


def suivre_contexte(contexte):
    """Pages créées par contexte.new_page() ; fermeture du contexte : relevé de ses pages d'abord."""
    ouvrir_page, fermer = contexte.new_page, contexte.close

    async def new_page(*args, **k):
        return await suivre(await ouvrir_page(*args, **k))

    async def close(*args, **k):
        for page in list(contexte.pages):
            await _relever(page)
        return await fermer(*args, **k)

    contexte.new_page, contexte.close = new_page, close
    return contexte


def suivre_navigateur(chromium):
    """Fermeture du navigateur : relevé de toutes les pages de tous ses contextes d'abord."""
    fermer = chromium.close

    async def close(*args, **k):
        """Relève les pages de chaque contexte, puis ferme le navigateur."""
        for contexte in list(chromium.contexts):
            for page in list(contexte.pages):
                await _relever(page)
        return await fermer(*args, **k)

    chromium.close = close
    return chromium


@atexit.register
def _ecrire():
    """À la fin du scénario, écrit le relevé (modules et plages de src/ appelés) dans le dossier des relevés."""
    if not DOSSIER or not _releve:
        return
    dossier = pathlib.Path(DOSSIER)
    dossier.mkdir(parents=True, exist_ok=True)
    # « inventaire:droite » : le deux-points n'est pas permis dans un nom de fichier sous Windows
    (dossier / f"{NOM.replace(':', '=')}.{os.getpid()}.json").write_text(
        json.dumps({"scenario": NOM, "modules": {module: sorted(plages) for module, plages in _releve.items()}}),
        encoding="utf-8",
    )
