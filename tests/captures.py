"""Captures de référence (critère 11 : « apparence inchangée » pendant la restructuration).

    python3 tests/captures.py                       captures de la page construite (dist/Glacis.html)
                                                    → dist/captures/<commit>/<taille>/<thème>/<écran>.png + index.json
    python3 tests/captures.py --reference           idem, et note la liste dans tests/captures-reference.json
    python3 tests/captures.py --rapide              une taille, le thème d'origine seulement
    python3 tests/captures.py --rapide --seul appli-   seulement les écrans dont le nom commence ainsi
    python3 tests/captures.py --comparer A B        compare deux séries (dossiers) : écrans changés, nombre de pixels
    python3 tests/captures.py --rapide --styles     garde aussi, pour chaque écran, l'empreinte du texte et du style CALCULÉ
                                                    de chaque élément (et de ses ::before / ::after) : --comparer dit alors
                                                    combien d'éléments ont changé, même invisibles à l'image (le contenu des
                                                    applis, dans leur cadre, n'est comparé que par l'image)
    python3 tests/captures.py --rapide --styles --detail --seul ECRAN
                                                    garde chaque propriété (pour lire ce qui a changé sur un écran)

Les images ne sont PAS gardées dans le dépôt (plusieurs dizaines de Mo) : une série se refait à volonté à partir de
son commit (git switch --detach <commit>, construire, capturer). La série de référence de la restructuration est celle du
commit noté dans tests/captures-reference.json.

Ce qui est capturé, dans la classe de démonstration (prénoms fictifs, ?classe-demo), à une date et une heure fixes,
mouvements réduits (rien ne bouge pendant la prise), hasard rejoué à l'identique (Math.random à graine fixe), heure
arrêtée (la date affichée ne bouge pas pendant la série) :
- les écrans : Accueil, chaque rituel, chaque tableau, Atelier, Préparer (et ses outils), Résultats, Élèves, Explorer
  (chaque onglet), Réglages, l'assistant ;
- chaque outil de la boîte à outils, ouvert seul ;
- chaque appli intégrée (Échecs, Labo des signes) ;
en 1366 × 768 et 1920 × 1080, avec le thème d'origine et, s'il y en a, deux thèmes intégrés (écrans principaux seulement).
Un écran qui ne s'ouvre pas est noté dans index.json (« echecs ») sans arrêter la série ; la commande finit alors en erreur.
"""

import asyncio, concurrent.futures, datetime, hashlib, json, os, pathlib, shutil, subprocess, sys
from playwright.async_api import async_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from commun import url, lancer

RACINE = pathlib.Path(__file__).resolve().parent.parent
HEURE = "2026-11-05T10:20"
TAILLES = [(1366, 768), (1920, 1080)]
# Une série se prend en quatre parts à la fois. Ce nombre ne suit pas la machine : un écran garde la trace de ceux ouverts
# avant lui (tirages au sort), donc deux séries ne se comparent que si elles sont découpées de la même façon.
PARTS = 4
# Entre deux prises du même écran, le navigateur fait bouger de quelques pixels le bord d'un arrondi : jusqu'à 51 niveaux
# sur 255 (mesuré sur six séries). Au-delà, un seul pixel suffit à dire l'écran changé. Une couleur à peine modifiée
# ou un texte pâle, c'est le relevé (--styles) qui les voit.
TREMBLEMENT = 64
ESSAIS_D_IMAGE = 10  # une horloge ou un chronomètre en marche ne se pose jamais : la dernière prise est gardée
BAVARD = "--bavard" in sys.argv  # affiche chaque écran au moment de le prendre
SEUL = (
    sys.argv[sys.argv.index("--seul") + 1] if "--seul" in sys.argv else ""
)  # --seul appli- : écrans dont le nom commence ainsi
STYLES = "--styles" in sys.argv  # empreinte du style calculé de chaque élément (refonte des feuilles de style)
DETAIL = "--detail" in sys.argv  # avec --styles : chaque propriété, pas seulement l'empreinte (un écran à la fois)
# Le style calculé de chaque élément de la page : la clé est son chemin (balise et rang dans son parent, depuis <body>),
# la valeur l'empreinte de toutes ses propriétés calculées et de celles de ses ::before et ::after (ou, avec
# --detail, les propriétés elles-mêmes). Un changement des feuilles de style qui ne change rien donne les mêmes valeurs.
STYLES_CALCULES = """(detail => {
  // triées : Chrome liste les variables (--…) dans un ordre qui change d'une construction à l'autre
  const proprietes = Array.from(getComputedStyle(document.body)).sort();
  const chemin = element => {
    const etapes = [];
    for (let courant = element; courant && courant !== document.body; courant = courant.parentElement) {
      let rang = 0;
      for (let frere = courant.previousElementSibling; frere; frere = frere.previousElementSibling) rang++;
      etapes.push(courant.tagName.toLowerCase() + rang);
    }
    return etapes.reverse().join('>') || 'body';
  };
  // une même valeur (« 0px », « none ») revient des milliers de fois : son empreinte n'est calculée qu'une fois
  const connues = new Map();
  const empreinteDe = texte => {
    let empreinte = connues.get(texte);
    if (empreinte === undefined) {
      empreinte = 7;
      for (let rang = 0; rang < texte.length; rang++) empreinte = (empreinte * 31 + texte.charCodeAt(rang)) | 0;
      connues.set(texte, empreinte);
    }
    return empreinte;
  };
  const releve = {};
  const elements = [document.documentElement, document.body, ...document.body.querySelectorAll(':not(script, style)')];
  for (const element of elements) {
    const ecrit = Array.from(element.childNodes, noeud => noeud.nodeType === Node.TEXT_NODE ? noeud.nodeValue : '').join('');
    const lus = ['title', 'placeholder', 'aria-label'].map(attribut => element.getAttribute(attribut) ?? '');
    const valeurs = { texte: [ecrit, element.value ?? '', ...lus].join(' · ') };
    let empreinte = empreinteDe(valeurs.texte);
    for (const quoi of [null, '::before', '::after']) {
      const style = getComputedStyle(element, quoi);
      const absent = quoi && ['none', 'normal'].includes(style.getPropertyValue('content'));
      empreinte = (empreinte * 31 + (absent ? 1 : 2)) | 0;
      if (absent) continue; // rien n'est dessiné avant ou après cet élément
      for (const propriete of proprietes) {
        const valeur = style.getPropertyValue(propriete);
        if (detail) valeurs[(quoi || '') + propriete] = valeur;
        else empreinte = (empreinte * 31 + empreinteDe(valeur)) | 0;
      }
    }
    releve[chemin(element)] = detail ? valeurs : empreinte;
  }
  return releve;
})"""
PRINCIPAUX = {"accueil", "tableau-blanc", "atelier", "preparer", "explorer-applis", "reglages"}

# hasard rejouable (mulberry32, graine fixe) : problèmes, cartes de calcul, verbes, horloges… identiques d'une prise à l'autre
HASARD_FIXE = "(() => { let g = 20261105; Math.random = () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()"
NETTOYER = "try { Assistant.fermer(false); } catch {} try { Projecteur.eteindre(); } catch {} document.querySelectorAll('.toast,.fondDeDialogue,.remplacantBulle,#tourBulle').forEach(e => e.remove()); [...document.querySelectorAll('.panel[id^=panneau-]')].forEach(p => { try { Panneaux.fermer(cleDuPanneau(p)); } catch {} }); try { if (Applis.ouvert) Applis.fermer(); } catch {} 0"


async def ecrans(page):
    """Liste des écrans : (nom, code qui l'ouvre)."""
    evaluer = page.evaluate
    liste = [("accueil", "afficherVue('journee')")]
    for identifiant in await evaluer("Rituels.liste().map(x => x.id)"):
        liste.append((f"rituels-{identifiant}", f"Rituels.ouvrir('{identifiant}')"))
    for type_tableau in await evaluer("Object.keys(TYPES_TAB)"):
        liste.append((f"tableau-{type_tableau}", f"Tableau.ouvrir('{type_tableau}')"))
    liste += [("atelier", "afficherVue('atelier')"), ("preparer", "Preparer.ouvrir()")]
    for identifiant in await evaluer("Object.keys(Preparer.OUTILS).filter(k => k !== 'journee')"):
        liste.append((f"preparer-{identifiant}", f"Preparer.ouvrir('{identifiant}')"))
    liste += [("resultats", "afficherVue('res')"), ("eleves", "afficherVue('journee'); Tirage.ouvrir()")]
    for identifiant in await evaluer("Applis.onglets().map(o => o.id)"):
        liste.append(
            (
                f"explorer-{identifiant}",
                f"afficherVue('journee'); Applis.ouvrir(); Applis.choisirOnglet('{identifiant}')",
            )
        )
    liste += [
        ("reglages", "afficherVue('journee'); ouvrirReglages()"),
        ("assistant", "afficherVue('journee'); Assistant.ouvrir()"),
    ]
    for identifiant in await evaluer("OUTILS.filter(o => typeof o.ouvrir === 'function').map(o => o.id)"):
        liste.append(
            (f"outil-{identifiant}", f"afficherVue('journee'); OUTILS.find(x => x.id === '{identifiant}').ouvrir()")
        )
    for appli in await evaluer("Applis.integrees().map(a => a.id)"):
        liste.append(
            (
                f"appli-{appli}",
                # rechargée une fois ouverte : « La dizaine cachée » pose ses cubes d'après la largeur du cadre, qui bouge
                # encore pendant la première ouverture
                f"const a = Applis.integrees().find(x => x.id === '{appli}'); await Applis.lancer(a);"
                f" await new Promise(suite => setTimeout(suite, 500)); Applis.scene.cadre.src += ''",
            )
        )
    return liste


async def ouvrir_la_demonstration(navigateur, largeur, hauteur, theme, echecs):
    """Ouvre la classe de démonstration, démarrée, dans la taille et le thème demandés ; rend son contexte et sa page."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    await contexte.add_init_script(HASARD_FIXE)  # pages et applis intégrées : le même tirage à chaque prise
    # heure arrêtée (Date seulement, les minuteries tournent) : sinon l'heure avance pendant la série et un écran pris
    # tard peut montrer la capsule « Récréation › Maths ». Toujours la même, pour que deux séries prises à des jours
    # différents se comparent. Avec cette horloge, page.wait_for_timeout devient très lent : attendre par asyncio.sleep
    await contexte.clock.set_fixed_time(datetime.datetime.fromisoformat(HEURE))
    page = await contexte.new_page()
    page.on("pageerror", lambda e: echecs.append(["erreur JavaScript", str(e)[:200]]))
    await page.goto(url() + f"?classe-demo&t={HEURE}")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        "(b => { if (b && b.offsetParent) b.click(); })(document.querySelector('#btnStart')), 0"
    )  # la démonstration démarre parfois seule
    await page.wait_for_function("typeof demarre !== 'undefined' && demarre")
    await asyncio.sleep(0.9)
    if theme != "origine":
        await page.evaluate(f"Themes.choisir('{theme}'), 0")
        await asyncio.sleep(0.6)
    return contexte, page


async def image_stable(page, fichier):
    """Écrit l'image de la page quand deux prises de suite sont les mêmes : un fondu ou un flou pas fini ne compte pas."""
    precedente = None
    for _ in range(ESSAIS_D_IMAGE):
        image = await page.screenshot(animations="disabled")
        if image == precedente:
            break
        precedente = image
        await asyncio.sleep(0.1)
    fichier.write_bytes(image)


async def photographier(page, code, fichier):
    """Ouvre un écran par son code, puis écrit son image et, avec --styles, le relevé de ses styles calculés."""
    await page.evaluate(NETTOYER)
    await asyncio.sleep(0.15)
    await page.evaluate(f"(async () => {{ {code}; }})()")
    await asyncio.sleep(0.7)
    await page.evaluate(
        "document.querySelectorAll('.toast').forEach(e => e.remove()); document.activeElement?.blur?.(); 0"
    )
    fichier.parent.mkdir(parents=True, exist_ok=True)
    await image_stable(page, fichier)
    if STYLES:
        releve = await page.evaluate(f"{STYLES_CALCULES}({'true' if DETAIL else 'false'})")
        fichier.with_suffix(".styles.json").write_text(json.dumps(releve), encoding="utf-8")


async def part_de_serie(navigateur, largeur, hauteur, theme, dossier, part):
    """Prend une part des écrans d'une série (un sur PARTS, à partir du rang donné) ; rend les écrans pris et les échecs."""
    pris, echecs = [], []
    contexte, page = await ouvrir_la_demonstration(navigateur, largeur, hauteur, theme, echecs)
    for nom, code in (await ecrans(page))[part::PARTS]:
        if theme != "origine" and nom not in PRINCIPAUX:
            continue  # autres thèmes : écrans principaux seulement
        if SEUL and not nom.startswith(SEUL):
            continue
        if BAVARD:
            print("  ", nom, flush=True)
        try:
            await photographier(page, code, dossier / f"{nom}.png")
            pris.append(nom)
        except Exception as e:
            echecs.append([nom, str(e).split("\n")[0][:200]])
    await contexte.close()
    return pris, echecs


async def serie(playwright, largeur, hauteur, theme, dossier):
    """Prend une série de captures (une par écran) dans une taille et un thème donnés ; rend les écrans pris et les échecs."""

    async def dans_son_navigateur(part):
        """Prend une part dans un navigateur à elle : une part lente ne retarde pas les images des autres."""
        navigateur = await lancer(playwright)
        resultat = await part_de_serie(navigateur, largeur, hauteur, theme, dossier, part)
        await navigateur.close()
        return resultat

    parts = await asyncio.gather(*(dans_son_navigateur(part) for part in range(PARTS)))
    return [nom for pris, _ in parts for nom in pris], [echec for _, echecs in parts for echec in echecs]


async def capturer(rapide):
    """Prend toutes les séries (tailles et thèmes) de la page construite et écrit dist/captures/<commit>/index.json ; rend 1 si un écran manque."""
    commit = (
        subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"], cwd=RACINE, capture_output=True, text=True
        ).stdout.strip()
        or "local"
    )
    base = RACINE / "dist" / "captures" / commit
    shutil.rmtree(base, ignore_errors=True)  # une image d'une prise précédente passerait pour neuve
    page_construite = (RACINE / "dist" / "Glacis.html").read_bytes()
    index = {
        "commit": commit,
        # quelle page a été prise : dist/ n'est pas dans le dépôt, le commit ne suffit pas à le dire
        "page": hashlib.sha256(page_construite).hexdigest()[:12],
        "heure": HEURE,
        "styles": STYLES,
        "series": {},
    }
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context()
        page = await contexte.new_page()
        await page.goto(url() + f"?classe-demo&t={HEURE}")
        await asyncio.sleep(1.5)
        integres = await page.evaluate(
            "(typeof THEMES_INTEGRES !== 'undefined' ? THEMES_INTEGRES : []).flatMap(p => Object.keys(p.themes || {})).slice(0, 2)"
        )
        await navigateur.close()
        themes = ["origine"] + ([] if rapide else integres)
        for largeur, hauteur in TAILLES[:1] if rapide else TAILLES:
            for theme in themes:
                dossier = base / f"{largeur}x{hauteur}" / theme
                pris, echecs = await serie(playwright, largeur, hauteur, theme, dossier)
                index["series"][f"{largeur}x{hauteur}/{theme}"] = {"ecrans": pris, "echecs": echecs}
                print(f"{largeur}×{hauteur}, thème {theme} : {len(pris)} écrans, {len(echecs)} échec(s)", flush=True)
    (base / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    if (
        "--reference" in sys.argv and not rapide
    ):  # liste de la série de référence, gardée dans le dépôt (pas les images)
        (RACINE / "tests" / "captures-reference.json").write_text(
            json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8"
        )
    print("Captures :", base.relative_to(RACINE))
    rates = echecs_de(index)
    for nom, raison in rates:
        print(f"ERR {nom} : {raison}")
    return 1 if rates else 0


def echecs_de(index):
    """Les échecs notés dans l'index d'une série : [écran, raison]."""
    return [echec for une_serie in index["series"].values() for echec in une_serie["echecs"]]


def series_comparables(avant, apres):
    """Dit quelles pages sont comparées ; faux si une série est incomplète, ou si une seule a relevé les styles."""
    index = []
    for serie_lue in (avant, apres):
        fichier = serie_lue / "index.json"
        if not fichier.exists():
            print(f"ERR {serie_lue} : pas d'index.json, la série n'est pas finie.")
            return False
        index.append(json.loads(fichier.read_text(encoding="utf-8")))
    for serie_lue, son_index in zip((avant, apres), index):
        print(f"{serie_lue} : commit {son_index['commit']}, page {son_index.get('page', 'inconnue')}")
        for nom, raison in echecs_de(son_index):
            print(f"ERR {nom} n'a pas été pris : {raison}")
    if index[0].get("page") == index[1].get("page"):
        print("C'est la même page des deux côtés, à l'octet près.")
    memes_releves = index[0].get("styles") == index[1].get("styles")
    if not memes_releves:
        print("ERR une seule des deux séries a été prise avec --styles.")
    elif not index[0].get("styles"):
        print("Séries prises sans --styles : ni les textes ni les styles ne sont comparés, seulement les images.")
    return memes_releves and not any(echecs_de(un_index) for un_index in index)


def pixels_changes(chemin_avant, chemin_apres):
    """Nombre de pixels nettement différents entre deux images, ou None si leurs tailles diffèrent."""
    from PIL import Image, ImageChops

    image_avant, image_apres = Image.open(chemin_avant).convert("RGB"), Image.open(chemin_apres).convert("RGB")
    if image_avant.size != image_apres.size:
        return None
    ecart = ImageChops.difference(image_avant, image_apres)
    bandes = [bande.point(lambda valeur: 255 if valeur > TREMBLEMENT else 0) for bande in ecart.split()]
    return ImageChops.lighter(ImageChops.lighter(bandes[0], bandes[1]), bandes[2]).histogram()[255]


def comparer(avant, apres):
    """Compare deux séries de captures image par image ; affiche les écrans changés ou pris d'un seul côté, rend 1 s'il y en a."""
    ici = pathlib.Path(os.environ.get("PWD", "."))  # tests/commun.py change de dossier en se chargeant
    avant, apres = [x if x.is_absolute() else ici / x for x in (pathlib.Path(avant), pathlib.Path(apres))]
    ecrans_avant, ecrans_apres = [
        {str(image.relative_to(serie)) for image in serie.rglob("*.png")} for serie in (avant, apres)
    ]
    communs = sorted(ecrans_avant & ecrans_apres)
    if not communs:  # un dossier mal écrit ne doit pas passer pour « rien n'a changé »
        print(f"Aucun écran en commun entre {avant} et {apres}.")
        return 1
    with concurrent.futures.ThreadPoolExecutor() as equipe:
        comptes = list(equipe.map(lambda ecran: pixels_changes(avant / ecran, apres / ecran), communs))
    changes = [(ecran, compte) for ecran, compte in zip(communs, comptes) if compte != 0]
    for ecran, compte in changes:
        print(f"changé  {'autre taille' if compte is None else f'{compte} pixel(s)':>16}  {ecran}")
    seuls = sorted(ecrans_avant ^ ecrans_apres)
    for ecran in seuls:
        print(f"{'seulement avant' if ecran in ecrans_avant else 'seulement après':>24}  {ecran}")
    comparables = series_comparables(avant, apres)
    styles_changes = comparer_styles(avant, apres)
    print(f"{len(communs)} écran(s) comparé(s) : {len(changes)} changé(s), {len(seuls)} pris d'un seul côté.")
    return 1 if changes or seuls or styles_changes or not comparables else 0


def comparer_styles(serie_avant, serie_apres):
    """Compare les relevés (--styles) de deux séries : par écran, les éléments dont le texte ou le style a changé.
    Avec --detail, dit aussi quelles propriétés ont changé. Renvoie le nombre d'écrans touchés."""
    touches = 0
    releves_avant, releves_apres = [
        {releve.relative_to(serie) for releve in serie.rglob("*.styles.json")} for serie in (serie_avant, serie_apres)
    ]
    print(f"{len(releves_avant & releves_apres)} relevé(s) de textes et de styles comparé(s).")
    for releve in sorted(releves_avant ^ releves_apres):
        touches += 1
        print(f"style   relevé d'un seul côté  {releve}")
    for releve in sorted(releves_avant & releves_apres):
        releve_a, releve_b = serie_avant / releve, serie_apres / releve
        avant, apres = (
            json.loads(releve_a.read_text(encoding="utf-8")),
            json.loads(releve_b.read_text(encoding="utf-8")),
        )
        differents = [cle for cle in avant.keys() | apres.keys() if avant.get(cle) != apres.get(cle)]
        if not differents:
            continue
        touches += 1
        print(f"style   {len(differents):5} élément(s)  {releve_a.relative_to(serie_avant)}")
        for cle in sorted(differents)[:5]:
            if isinstance(avant.get(cle), dict) and isinstance(apres.get(cle), dict):
                proprietes = [nom for nom in avant[cle] if avant[cle].get(nom) != apres[cle].get(nom)][:6]
                print(
                    f"         {cle} : "
                    + ", ".join(f"{nom} {avant[cle][nom]!r} → {apres[cle].get(nom)!r}" for nom in proprietes)
                )
            else:
                print(f"         {cle}")
    if touches:
        print(f"{touches} écran(s) dont des éléments ont changé de texte ou de style calculé.")
    return touches


if __name__ == "__main__":
    if "--comparer" in sys.argv:
        i = sys.argv.index("--comparer")
        sys.exit(comparer(sys.argv[i + 1], sys.argv[i + 2]))
    sys.exit(asyncio.run(capturer("--rapide" in sys.argv)))
