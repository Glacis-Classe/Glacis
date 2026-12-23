"""Thèmes livrés avec Glacis : depuis le 13 décembre 2026, aucun (les cinq thèmes à l'aquarelle et leurs textures ont été
retirés, docs/THEMES.md § 2 bis et § 7 bis). Vérifie, dans la page de la classe : aucune collection livrée, aucune image
partagée ; « Thèmes de Glacis » ne propose que Glacis ; une classe qui avait choisi un thème retiré retrouve Glacis, même
après rechargement, sans erreur ; l'import d'un fichier de thèmes marche toujours (il s'applique, puis se retire) ; aucune
erreur JavaScript."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ANCIEN_THEME = "glacis-noel/village"  # thème livré jusqu'à la 6.0.0, retiré le 13 décembre 2026
PERSO = {
    "format": "ma-classe-themes",
    "nom": "Essai Vert",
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


async def verifier(navigateur, nom, dossier):
    """Aucun thème livré ; repli sur Glacis pour un thème retiré ; import toujours possible."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-12-15T10:20")
    await page.wait_for_timeout(1200)

    # ----- aucune collection livrée, aucune image partagée ; seule Glacis dans « Thèmes de Glacis »
    resultat = await page.evaluate(
        """(() => { const h = Themes.html(Store.get('prefs')), box = document.createElement('div'); box.innerHTML = h;
      return [Object.keys(Themes.integres()), THEMES_TEXTURES.length, Themes.liste('base').map(x => x[0]),
              [...box.querySelectorAll('#choixCollectionThemes option')].map(o => o.value)]; })()"""
    )
    assert resultat == [[], 0, ["glacis"], ["base"]], f"thèmes livrés : {resultat}"

    # ----- une classe qui avait choisi un thème retiré retrouve Glacis, même après rechargement
    accent_glacis = await page.evaluate("Themes.definition('glacis').accent.toLowerCase()")
    await page.evaluate(
        f"(() => {{ const p = Store.get('prefs'); p.theme = '{ANCIEN_THEME}'; Store.set('prefs', p); appliquerTheme(); }})()"
    )
    await page.reload()
    await page.wait_for_timeout(1200)
    resultat = await page.evaluate(
        "[themeCourant(), getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase()]"
    )
    assert resultat == ["glacis", accent_glacis], f"repli sur Glacis : {resultat}"

    # ----- l'import d'un fichier de thèmes marche toujours : il s'applique, puis se retire
    resultat = await page.evaluate(
        """async p => { await Themes.importer([new File([JSON.stringify(p)], 'perso.json')]);
      const ids = Object.keys(Themes.importes()), id = ids[0] + '/vert'; Themes.choisir(id);
      return [ids.length, !!Themes.definition(id), themeCourant() === id,
              getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase()]; }""",
        PERSO,
    )
    assert resultat == [1, True, True, "#2c6a3f"], f"import d'un fichier : {resultat}"
    resultat = await page.evaluate(
        "(() => { Themes.retirer(Object.keys(Themes.importes())[0]); return [Object.keys(Themes.importes()), themeCourant()]; })()"
    )
    assert resultat == [[], "glacis"], f"retrait de l'import : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : aucun thème livré, repli et import vérifiés", flush=True)
    await contexte.close()


async def main():
    """Joue le scénario et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
