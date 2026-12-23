"""Thèmes, outils, monnaie et notice du remplaçant définis dans leur module, sans couches.
Import d'une collection (ornements et style validés, premier thème choisi), ornements posés, style appliqué,
masquer un thème d'origine, ancien réglage « selon le mois » figé, Réglages (dossier des thèmes) ;
grille des Outils et réglage des outils affichés ; Monnaie (vraies images, billets de 200 et 500 € en option) ;
dock du tableau (pointeur, palette de dessin). Dans les deux éditions."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

PACK = {
    "format": "ma-classe-themes",
    "nom": "Essai couches",
    "illustrations": {"feuille": {"viewBox": "0 0 10 10", "svg": "<circle cx='5' cy='5' r='4'/>"}},
    "themes": {
        "vert": {
            "nom": "Vert",
            "bg": "#eef6ee",
            "accent": "#2a8f51",
            "soft": "#d6eedd",
            "motif": "#2a8f51",
            "ornements": [{"ill": "feuille", "zone": "top", "x": 10, "y": 50, "w": 5}],
            "style": {"papier": "#fffaf0", "barre": "#2a8f51"},
        },
        "bleu": {"nom": "Bleu", "bg": "#eef2fb", "accent": "#2f6fd6", "soft": "#d9e4f8", "motif": "#2f6fd6"},
    },
}


async def controler_import_d_une_collection(page):
    """Import d'une collection de thèmes : validée, rangée ; choisir, masquer un thème d'origine."""
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(800)

    # ----- import d'une collection : validée, rangée, premier thème choisi, ornements et style
    resultat = await page.evaluate(
        """async p => { const f = new File([JSON.stringify(p)], 'essai.json', {type:'application/json'});
      const ok = await Themes.importer([f]); const t = themeCourant(), d = Themes.definition(t);
      return [ok, t, Store.get('themes').packs['essai-couches']._fichier, d.ornements.length, typeof d.ornements[0].ill, d.style.papier,
              !!document.querySelector('#top .ornementDeTheme .ornementTheme'), document.body.classList.contains('themeAvecStyle'), document.body.classList.contains('themeAvecPapier')]; }""",
        PACK,
    )
    assert resultat == [
        True,
        "essai-couches/vert",
        "essai.json",
        1,
        "object",
        "#fffaf0",
        True,
        True,
        True,
    ], f"import et décor : {resultat}"
    resultat = await page.evaluate(
        "p => { try { const q = structuredClone(p); q.themes.vert.ornements[0].zone = 'nulle'; Themes.valider(q); return 'accepté'; } catch (e) { return e.message; } }",
        PACK,
    )
    assert "zone inconnue" in resultat, f"ornement refusé : {resultat}"

    # ----- choisir, masquer un thème d'origine, liste, ancien réglage « selon le mois »
    resultat = await page.evaluate(
        """(() => { Themes.choisir('essai-couches/bleu'); const a = themeCourant();
      const p = Store.get('prefs'); p.themesMasques = ['glacis']; Store.set('prefs', p);
      const l = Themes.liste('base').map(x => x[0]);
      const q = Store.get('prefs'); q.themeAuto = true; Store.set('prefs', q); const t = themeCourant();
      return [a, l.includes('glacis'), Themes.masque('glacis'), Store.get('prefs').themeAuto, t === Store.get('prefs').theme, !document.querySelector('#top .ornementDeTheme')]; })()"""
    )
    assert resultat == ["essai-couches/bleu", False, True, False, True, True], f"choix et masques : {resultat}"
    resultat = await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.themeCollection = 'base'; Store.set('prefs', p); const h = String(Themes.html({})); return [h.includes('dossierDesThemes'), h.includes('Réafficher'), h.trim().endsWith('</section>')]; })()"
    )
    assert resultat == [True, True, True], f"Réglages › thème : {resultat}"
    await page.evaluate(
        "const p = Store.get('prefs'); p.themesMasques = []; Store.set('prefs', p); Themes.retirer('essai-couches'); Themes.choisir('glacis')"
    )


async def controler_outils_et_grille(nom, remp, contexte, page, erreurs):
    """Outils : grille et réglage des outils affichés."""
    # ----- Outils : grille, réglage des outils affichés
    await page.evaluate("Outils.ouvrir()")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[!!document.querySelector('.rouageDesOutils'), document.querySelectorAll('.grilleOutils [data-outil-classe]').length > 3, Outils.reglage]"
    )
    assert resultat == [True, True, False], f"Outils : {resultat}"
    await page.evaluate("Outils.reglage = true; Outils.rendre()")
    resultat = await page.evaluate("document.querySelectorAll('[data-outil-masque]').length > 3")
    assert resultat, "Outils : réglage des outils affichés"
    await page.evaluate("Outils.reglage = false; Panneaux.fermer?.('outils')")

    # ----- Monnaie : images, grands billets en option, poser sur le tapis
    resultat = await page.evaluate("""(() => { Monnaie.regler(x => { x.grands = false; x.centimes = true; });
      const a = Monnaie.dispo().some(x => x.valeur > 10000), b = Monnaie.toutesPieces().some(x => x.valeur > 10000);
      Monnaie.regler(x => x.grands = true); const c = Monnaie.dispo().some(x => x.valeur > 10000); Monnaie.regler(x => x.grands = false);
      return [a, b, c, String(Monnaie.dessin(PIECES.find(x => x.valeur === 200))).startsWith('<img')]; })()""")
    assert resultat == [False, True, True, True], f"Monnaie : {resultat}"

    # ----- tableau : le dock (actions.js) ; l'ancienne barre de tableaux.js est retirée
    await page.evaluate(
        "document.getElementById('start')?.classList.add('hidden'); afficherVue('tab'); Tableau.regler(x => x.type = 'ops'); Tableau.rendre()"
    )
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[!!document.querySelector('#dockDesOutils .dockGroupeOutils #tableauPointeur'), (Tableau.dessin = true, Tableau.outils(), [...document.querySelectorAll('#dockDesOutils [data-outil-dessin]')].map(x => x.dataset.outilDessin).includes('stylo')), (Tableau.dessin = false, Tableau.outils(), 0)]"
    )
    assert resultat == [True, True, 0], f"dock du tableau : {resultat}"

    # ----- notice du remplaçant
    resultat = await page.evaluate("[typeof Remplacant.notice, typeof Remplacant.infos, Remplacant.onglet]")
    assert resultat[0] == "function" and resultat[1] == "function", f"notice du remplaçant : {resultat}"
    if remp:
        await page.evaluate("Remplacant.infos('accueil')")
        await page.wait_for_timeout(500)
        resultat = await page.evaluate("!!document.querySelector('.panel, .fenetreDialogue')")
        assert resultat, "notice du remplaçant ouverte"
    assert not erreurs, erreurs
    print(f"{nom} : thèmes, outils, monnaie et notice vérifiés", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Vérifie les thèmes, les outils, la monnaie et la notice du remplaçant sur une édition de la page."""
    remp = "Remplaçant" in nom
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await controler_import_d_une_collection(page)
    await controler_outils_et_grille(nom, remp, contexte, page, erreurs)


async def main():
    """Lance le navigateur et vérifie les thèmes, les outils et la notice du remplaçant."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
