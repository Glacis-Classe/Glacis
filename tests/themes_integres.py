"""Thèmes livrés avec Glacis (20 novembre 2026, docs/THEMES.md) : dans les deux éditions, les thèmes construits depuis
themes/*.py (Automne, Saint-Nicolas, Village sous la neige, Noël au coin du feu, Hiver, dans l'ordre du calendrier) sont proposés
dans « Thèmes de Glacis » à côté de Glacis, sans collection à choisir ; peints à l'aquarelle depuis le 21 novembre 2026 :
textures écrites une fois puis remises en place, fond cuit en image pour chacun ; chacun s'applique sans erreur ; « Village sous
la neige » est vérifié en détail :
il s'applique (fond, ornements de l'écran d'accueil) ; il se masque et se réaffiche comme un thème d'origine, mais ne se
retire pas ; il n'apparaît pas dans la liste des collections importées ; l'import d'un fichier reste possible, et un
fichier qui prendrait le même nom interne garde sa place à côté sans le remplacer ; aucune erreur JavaScript."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ID_THEME = "glacis-noel/village"
LIVRES = [
    "glacis-automne/automne",
    "glacis-saint-nicolas/saint-nicolas",
    "glacis-noel/village",
    "glacis-noel/coin-du-feu",
    "glacis-hiver/hiver",
]
PERSO = {
    "format": "ma-classe-themes",
    "nom": "Glacis Noël",
    "auteur": "Essai",
    "illustrations": {"rond": {"viewBox": "0 0 10 10", "svg": "<circle cx='5' cy='5' r='5' fill='#3cb44b'/>"}},
    "themes": {
        "vert": {
            "nom": "Vert",
            "bg": "#f4f8f2",
            "accent": "#2c6a3f",
            "soft": "#e4efe2",
            "motif": "#cfe6d2",
            "ornements": [{"ill": "rond", "zone": "start", "x": 10, "y": 80, "w": 5}],
        }
    },
}


async def ouvrir_les_themes(nom, dossier, navigateur):
    """Ouvre les thèmes et vérifie les collections livrées."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-12-15T10:20")
    await page.wait_for_timeout(1200)

    # ----- livré avec Glacis : présent, validé, proposé dans « Thèmes de Glacis », pas dans les collections
    resultat = await page.evaluate(
        f"""(() => {{ const h = Themes.html(Store.get('prefs')), box = document.createElement('div'); box.innerHTML = h;
      return [Object.keys(Themes.integres()), !!Themes.def('{ID_THEME}'), Themes.integre('{ID_THEME}'), Themes.liste('base').map(x => x[0]),
              [...box.querySelectorAll('#choixCollectionThemes option')].map(o => o.value), !!box.querySelector('[data-identifiant-theme="{ID_THEME}"]'), !!box.querySelector('#rgSupT')]; }})()"""
    )
    assert (
        resultat[0] == ["glacis-automne", "glacis-saint-nicolas", "glacis-noel", "glacis-hiver"]
        and resultat[1]
        and resultat[2]
    ), f"collections livrées : {resultat[:3]}"
    assert resultat[3] == ["glacis", *LIVRES], f"liste des thèmes de Glacis : {resultat[3]}"
    # chaque thème livré s'applique : fond posé, ornements de l'écran d'accueil, accent du thème
    # peints à l'aquarelle (21 novembre 2026) : fond cuit en image, textures remises en place (écrites une fois)
    assert await page.evaluate(
        "THEMES_TEXTURES.length >= 6 && !JSON.stringify(Themes.integres()).includes('glacis-texture:')"
    ), "textures des thèmes livrés"
    for tid in LIVRES:
        resultat_theme = await page.evaluate(f"""(async () => {{ Themes.choisir('{tid}'); const d = Themes.def('{tid}');
          for (let i = 0; i < 100 && !document.querySelector('#themeFond img.thCuit'); i++) await new Promise(r => setTimeout(r, 200));
          return [themeCourant(), !!document.getElementById('themeFond'), document.querySelectorAll('#start>.thOrn .ornementTheme').length > 0,
                  getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase() === d.accent,
                  !!document.querySelector('#themeFond img.thCuit')]; }})()""")
        assert resultat_theme == [tid, True, True, True, True], f"{tid} appliqué : {resultat_theme}"
    assert (
        resultat[4] == ["base"] and resultat[5] and not resultat[6]
    ), f"Réglages : collections {resultat[4]}, vignette {resultat[5]}, bouton Retirer {resultat[6]}"

    # ----- choisi : fond et ornements de l'écran d'accueil posés ; garde le thème après rechargement
    await page.evaluate(f"Themes.choisir('{ID_THEME}')")
    resultat = await page.evaluate(
        """[themeCourant(), !!document.getElementById('themeFond'), document.querySelectorAll('#start>.thOrn .ornementTheme').length,
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()]"""
    )
    assert (
        resultat[0] == ID_THEME and resultat[1] and resultat[2] == 2 and resultat[3].lower() == "#24456e"
    ), f"thème appliqué : {resultat}"
    await page.reload()
    await page.wait_for_timeout(1200)
    assert await page.evaluate("themeCourant()") == ID_THEME, "thème gardé après rechargement"
    return contexte, page, erreurs, resultat


async def verifier_masquer_et_reafficher(nom, contexte, page, erreurs, resultat):
    """Vérifie qu'un thème d'origine se masque puis se réaffiche, et que Glacis ne se masque pas s'il reste seul."""
    # ----- masqué puis réaffiché comme un thème d'origine ; Glacis ne se masque pas s'il reste seul
    resultat = await page.evaluate(
        f"""(() => {{ const p = Store.get('prefs'); p.themesMasques = ['{ID_THEME}']; Store.set('prefs', p); appliquerTheme();
      const res = [Themes.masque('{ID_THEME}'), Themes.liste('base').map(x => x[0]), themeCourant()];
      const q = Store.get('prefs'); q.themesMasques = []; Store.set('prefs', q); appliquerTheme();
      return [...res, Themes.liste('base').length]; }})()"""
    )
    assert resultat == [
        True,
        ["glacis", *[x for x in LIVRES if x != ID_THEME]],
        "glacis",
        6,
    ], f"masquer / réafficher : {resultat}"

    # ----- import d'un fichier qui prendrait le même nom interne : il garde sa place à côté, le thème livré reste
    resultat = await page.evaluate(
        """async p => { await Themes.importer([new File([JSON.stringify(p)], 'perso.json')]);
      return [Object.keys(Themes.importes()), Object.keys(Themes.integres()), !!Themes.def('glacis-noel/village'), !!Themes.def('glacis-noel-perso/vert'), themeCourant()]; }""",
        PERSO,
    )
    assert resultat == [
        ["glacis-noel-perso"],
        ["glacis-automne", "glacis-saint-nicolas", "glacis-noel", "glacis-hiver"],
        True,
        True,
        "glacis-noel-perso/vert",
    ], f"import à côté : {resultat}"
    resultat = await page.evaluate(
        "(() => { Themes.retirer('glacis-noel-perso'); return [Object.keys(Themes.importes()), Object.keys(Themes.integres()), themeCourant()]; })()"
    )
    assert resultat == [
        [],
        ["glacis-automne", "glacis-saint-nicolas", "glacis-noel", "glacis-hiver"],
        "glacis",
    ], f"retrait de l'import : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : thèmes livrés avec Glacis vérifiés", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Vérifie les thèmes intégrés : collections livrées, masquer et réafficher un thème d'origine."""
    contexte, page, erreurs, resultat = await ouvrir_les_themes(nom, dossier, navigateur)

    await verifier_masquer_et_reafficher(nom, contexte, page, erreurs, resultat)


async def main():
    """Joue le scénario des thèmes intégrés et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
