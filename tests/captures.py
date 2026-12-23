"""Captures de référence (critère 11 : « apparence inchangée » pendant la restructuration).

    python3 tests/captures.py                       captures de la page construite (dist/Glacis.html)
                                                    → dist/captures/<commit>/<taille>/<thème>/<écran>.png + index.json
    python3 tests/captures.py --reference           idem, et note la liste dans tests/captures-reference.json
    python3 tests/captures.py --rapide              une taille, le thème d'origine seulement
    python3 tests/captures.py --rapide --seul appli-   seulement les écrans dont le nom commence ainsi
    python3 tests/captures.py --comparer A B        compare deux séries (dossiers) : écrans changés, part des pixels
    python3 tests/captures.py --rapide --styles     garde aussi, pour chaque écran, l'empreinte du style CALCULÉ de chaque
                                                    élément (et de ses ::before / ::after) : --comparer dit alors combien
                                                    d'éléments ont changé de style, même invisibles à l'image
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
en 1366 × 768 et 1920 × 1080, avec le thème d'origine et deux thèmes intégrés (écrans principaux seulement).
Un écran qui ne s'ouvre pas est noté dans index.json (« echecs ») sans arrêter la série.
"""

import asyncio, json, pathlib, subprocess, sys, time
from playwright.async_api import async_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from commun import url, lancer

RACINE = pathlib.Path(__file__).resolve().parent.parent
HEURE = "2026-11-05T10:20"
TAILLES = [(1366, 768), (1920, 1080)]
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
    return etapes.reverse().join('>');
  };
  const releve = {};
  for (const element of document.body.querySelectorAll('*')) {
    const valeurs = {};
    for (const quoi of [null, '::before', '::after']) {
      const style = getComputedStyle(element, quoi);
      for (const propriete of proprietes) valeurs[(quoi || '') + propriete] = style.getPropertyValue(propriete);
    }
    if (detail) { releve[chemin(element)] = valeurs; continue; }
    let empreinte = 7;
    for (const texte of Object.values(valeurs))
      for (let rang = 0; rang <= texte.length; rang++) empreinte = (empreinte * 31 + (texte.charCodeAt(rang) || 59)) | 0;
    releve[chemin(element)] = empreinte;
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
                f"(async () => {{ const a = Applis.integrees().find(x => x.id === '{appli}'); await Applis.lancer(a); }})()",
            )
        )
    return liste


async def serie(navigateur, largeur, hauteur, theme, dossier, rapide):
    """Prend une série de captures (une par écran) dans une taille et un thème donnés ; rend les écrans pris et les échecs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    await contexte.add_init_script(HASARD_FIXE)  # pages et applis intégrées : le même tirage à chaque prise
    # heure arrêtée (Date seulement, les minuteries tournent) : sinon l'heure avance pendant la série et un écran pris
    # tard peut montrer la capsule « Récréation › Maths » (capture d'Échecs instable, audit du 24 novembre 2026)
    # attention : avec cette horloge, page.wait_for_timeout devient très lent ; attendre par asyncio.sleep
    await contexte.clock.set_fixed_time(time.time())
    page = await contexte.new_page()
    echecs = []
    pris = []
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
    for nom, code in await ecrans(page):
        if theme != "origine" and nom not in PRINCIPAUX:
            continue  # autres thèmes : écrans principaux seulement
        if SEUL and not nom.startswith(SEUL):
            continue
        if BAVARD:
            print("  ", nom, flush=True)
        try:
            await page.evaluate(NETTOYER)
            await asyncio.sleep(0.15)
            await page.evaluate(f"(async () => {{ {code}; }})()")
            await asyncio.sleep(0.7)
            await page.evaluate(
                "document.querySelectorAll('.toast').forEach(e => e.remove()); document.activeElement?.blur?.(); 0"
            )
            fichier = dossier / f"{nom}.png"
            fichier.parent.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(fichier))
            if STYLES:
                releve = await page.evaluate(f"{STYLES_CALCULES}({'true' if DETAIL else 'false'})")
                fichier.with_suffix(".styles.json").write_text(json.dumps(releve), encoding="utf-8")
            pris.append(nom)
        except Exception as e:
            echecs.append([nom, str(e).split("\n")[0][:200]])
    await contexte.close()
    return pris, echecs


async def capturer(rapide):
    """Prend toutes les séries (tailles et thèmes) de la page construite et écrit dist/captures/<commit>/index.json."""
    commit = (
        subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"], cwd=RACINE, capture_output=True, text=True
        ).stdout.strip()
        or "local"
    )
    base = RACINE / "dist" / "captures" / commit
    index = {"commit": commit, "heure": HEURE, "series": {}}
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context()
        page = await contexte.new_page()
        await page.goto(url() + f"?classe-demo&t={HEURE}")
        await asyncio.sleep(1.5)
        integres = await page.evaluate(
            "(typeof THEMES_INTEGRES !== 'undefined' ? THEMES_INTEGRES : []).flatMap(p => Object.keys(p.themes || {})).slice(0, 2)"
        )
        await contexte.close()
        themes = ["origine"] + ([] if rapide else integres)
        for largeur, hauteur in TAILLES[:1] if rapide else TAILLES:
            for theme in themes:
                dossier = base / f"{largeur}x{hauteur}" / theme
                pris, echecs = await serie(navigateur, largeur, hauteur, theme, dossier, rapide)
                index["series"][f"{largeur}x{hauteur}/{theme}"] = {"ecrans": pris, "echecs": echecs}
                print(f"{largeur}×{hauteur}, thème {theme} : {len(pris)} écrans, {len(echecs)} échec(s)", flush=True)
        await navigateur.close()
    (base / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    if (
        "--reference" in sys.argv and not rapide
    ):  # liste de la série de référence, gardée dans le dépôt (pas les images)
        (RACINE / "tests" / "captures-reference.json").write_text(
            json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8"
        )
    print("Captures :", base.relative_to(RACINE))


def comparer(avant, apres):
    """Compare deux séries de captures image par image ; affiche les écrans changés ou absents, rend 1 s'il y en a."""
    from PIL import Image, ImageChops
    import os

    ici = pathlib.Path(os.environ.get("PWD", "."))  # tests/commun.py change de dossier en se chargeant
    avant, apres = [x if x.is_absolute() else ici / x for x in (pathlib.Path(avant), pathlib.Path(apres))]
    changes, absents = [], []
    for chemin_avant in sorted(avant.rglob("*.png")):
        rel = chemin_avant.relative_to(avant)
        chemin_apres = apres / rel
        if not chemin_apres.exists():
            absents.append(str(rel))
            continue
        image_avant, image_apres = Image.open(chemin_avant).convert("RGB"), Image.open(chemin_apres).convert("RGB")
        if image_avant.size != image_apres.size:
            changes.append((str(rel), 100.0))
            continue
        diff = (
            ImageChops.difference(image_avant, image_apres).convert("L").point(lambda pixel: 255 if pixel > 24 else 0)
        )
        part = 100 * sum(diff.histogram()[255:]) / (image_avant.size[0] * image_avant.size[1])
        if part > 0.05:
            changes.append((str(rel), round(part, 2)))
    for rel, part in sorted(changes, key=lambda x: -x[1]):
        print(f"changé  {part:6.2f} %  {rel}")
    styles_changes = comparer_styles(avant, apres)
    for rel in absents:
        print(f"absent           {rel}")
    print(f"{len(changes)} écran(s) changé(s), {len(absents)} absent(s) dans {apres}.")
    return 1 if changes or absents or styles_changes else 0


def comparer_styles(serie_avant, serie_apres):
    """Compare les styles calculés (--styles) de deux séries : par écran, les éléments dont le style a changé.
    Avec --detail, dit aussi quelles propriétés ont changé. Renvoie le nombre d'écrans touchés."""
    touches = 0
    for releve_a in sorted(serie_avant.rglob("*.styles.json")):
        releve_b = serie_apres / releve_a.relative_to(serie_avant)
        if not releve_b.exists():
            continue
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
        print(f"{touches} écran(s) dont des éléments ont changé de style calculé.")
    return touches


if __name__ == "__main__":
    if "--comparer" in sys.argv:
        i = sys.argv.index("--comparer")
        sys.exit(comparer(sys.argv[i + 1], sys.argv[i + 2]))
    asyncio.run(capturer("--rapide" in sys.argv))
