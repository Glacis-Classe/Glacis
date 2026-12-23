"""Moteur des thèmes importés, défauts corrigés le 20 novembre 2026 (docs/THEMES.md § 9). Dans les deux éditions :
un identifiant de dessin (« date ») ne prend plus la place de l'élément de Glacis ; un dessin à dégradé posé deux fois,
dont une copie dans une zone masquée, garde son dégradé (pixel rouge) ; `doux` et `seyes` gardés à l'import ;
avertissement des zones qui ne s'affichent plus ; ornements de l'icône « En ce moment » reposés après un nouveau rendu ;
diaporama de scènes arrêté en mode léger ; décor masqué à l'impression et sur les cartes en projection contrastée."""

import asyncio, io
from PIL import Image
from playwright.async_api import async_playwright
from commun import url, lancer

BASE = {"bg": "#f7f4ec", "accent": "#2f4fa8", "soft": "#e6edfb", "motif": "#cfe3ff"}
DEGR = (
    "<defs><linearGradient id='ciel'><stop offset='0' stop-color='#ff0000'/><stop offset='1' stop-color='#ff0000'/></linearGradient></defs>"
    "<rect width='10' height='10' fill='url(#ciel)'/>"
)
PACK = {
    "format": "ma-classe-themes",
    "nom": "Essai moteur",
    "auteur": "Essai",
    "illustrations": {
        "degr": {"viewBox": "0 0 10 10", "svg": DEGR},
        "piege": {
            "viewBox": "0 0 10 10",
            "svg": "<defs><linearGradient id='date'><stop offset='0' stop-color='#000000'/></linearGradient></defs><rect width='10' height='10' fill='#cccccc'/>",
        },
        "carre": {"viewBox": "0 0 10 10", "svg": "<rect width='10' height='10' fill='#3cb44b'/>"},
        "rond": {"viewBox": "0 0 10 10", "svg": "<circle cx='5' cy='5' r='5' fill='#4363d8'/>"},
    },
    "themes": {
        "a": {
            **BASE,
            "nom": "A",
            "fond": "piege",
            "scene": ["carre", "rond"],
            "sceneDuree": 4,
            "style": {"doux": True, "seyes": True},
            "ornements": [
                {"ill": "degr", "zone": "top", "x": 50, "y": 50, "w": 30},
                {"ill": "degr", "zone": "start", "x": 20, "y": 50, "w": 15},
                {"ill": "carre", "zone": "nowIc", "x": 80, "y": 20, "w": 40},
                {"ill": "carre", "zone": "now", "x": 95, "y": 90, "w": 5},
            ],
        }
    },
}


# les diapositives de la scène de l'accueil : laquelle est montrée (classe « on »)
DIAPOSITIVES_ACTIVES = (
    "[...document.querySelectorAll('#startScene .diapositiveTheme')].map(x => x.classList.contains('on'))"
)


async def verifier(navigateur, nom, dossier):
    """Ouvre la page et vérifie le moteur des thèmes importés : import, identifiants, dégradé, diaporama, impression."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_timeout(1200)

    # ----- import : doux et seyes gardés ; avertissement des zones sans effet (« top »)
    resultat = await page.evaluate(
        """async p => { await Themes.importer([new File([JSON.stringify(p)], 'moteur.json')]); Themes.choisir('essai-moteur/a');
      const d = Themes.definition('essai-moteur/a');
      return [d.style.doux === true, d.style.seyes === true, document.body.classList.contains('thDoux'), document.body.classList.contains('thSeyes'),
              document.getElementById('toasts').textContent.includes('la barre du haut')]; }""",
        PACK,
    )
    assert resultat == [True, True, True, True, True], f"import (doux, seyes, avertissement) : {resultat}"

    # ----- identifiants : « date » reste l'élément de Glacis ; chaque copie a ses identifiants
    resultat = await page.evaluate(
        """(() => { const d = document.getElementById('date');
      const ids = [...document.querySelectorAll('.fondDeTheme [id], .ornementDeTheme [id]')].map(x => x.id);
      return [d.tagName, d.closest('header') ? 'barre' : 'ailleurs', ids.length >= 4, new Set(ids).size === ids.length, ids.every(i => /^thm\\d+-/.test(i))]; })()"""
    )
    assert resultat == ["DIV", "barre", True, True, True], f"identifiants des dessins : {resultat}"

    # ----- dégradé d'un dessin posé deux fois, dont une copie masquée (barre du haut) : il s'affiche
    x, y = await page.evaluate(
        "(() => { const r = document.querySelector('#start>.ornementDeTheme .ornementTheme').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()"
    )
    pixel = (
        Image.open(io.BytesIO(await page.screenshot(clip={"x": x - 2, "y": y - 2, "width": 4, "height": 4})))
        .convert("RGB")
        .getpixel((2, 2))
    )
    assert pixel[0] > 200 and pixel[1] < 60 and pixel[2] < 60, f"dégradé de la copie visible : {pixel}"

    # ----- diaporama arrêté en mode léger
    await page.evaluate("ModeLeger.regler(true)")
    avant = await page.evaluate(DIAPOSITIVES_ACTIVES)
    await page.wait_for_timeout(4600)
    apres = await page.evaluate(DIAPOSITIVES_ACTIVES)
    assert avant == apres == [True, False], f"diaporama en mode léger : {avant} -> {apres}"
    await page.evaluate("ModeLeger.regler(false)")

    # ----- Commencer, puis l'icône « En ce moment » redessinée (le module qui l'écrit l'annonce : « zone:redessinee ») : son ornement revient
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(800)
    resultat = await page.evaluate(
        """async () => { const ic = document.getElementById('iconeMaintenant'), avant = !!ic.querySelector('.ornementDeTheme');
      ic.innerHTML = svg('etoile'); Crochets.annoncer('zone:redessinee', 'nowIc'); await new Promise(f => setTimeout(f, 50)); return [avant, !!ic.querySelector('.ornementDeTheme'), !!ic.querySelector('svg.iconeSvg, svg')]; }"""
    )
    assert resultat == [True, True, True], f"ornement de l'icône reposé : {resultat}"

    # ----- projection contrastée : rien sous le texte des cartes ; impression : ni fond ni décor
    resultat = await page.evaluate(
        """(() => { const p = Store.get('prefs'); p.projectionContrastee = true; Store.set('prefs', p); appliquerTheme();
      const vu = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; };
      const res = [vu('#now>.ornementDeTheme'), vu('#iconeMaintenant>.ornementDeTheme'), vu('#start>.ornementDeTheme')];
      const q = Store.get('prefs'); q.projectionContrastee = false; Store.set('prefs', q); appliquerTheme(); return [...res, vu('#now>.ornementDeTheme')]; })()"""
    )
    assert resultat == [False, False, True, True], f"projection contrastée : {resultat}"
    await page.emulate_media(media="print")
    resultat = await page.evaluate(
        "['#themeFond', '#now>.ornementDeTheme', '#startScene'].map(s => { const e = document.querySelector(s); return e ? getComputedStyle(e).display : 'absent'; })"
    )
    assert resultat == ["none", "none", "none"], f"impression : {resultat}"
    await page.emulate_media(media="screen")

    # ----- retrait : plus de décor ni d'observateur actif
    resultat = await page.evaluate(
        "(() => { Themes.retirer('essai-moteur'); Themes.choisir('glacis'); return [document.querySelectorAll('.ornementDeTheme').length, !!document.getElementById('themeFond')]; })()"
    )
    assert resultat == [0, False], f"retour au thème Glacis : {resultat}"
    assert not erreurs, erreurs
    print(f"{nom} : moteur des thèmes vérifié", flush=True)
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie le moteur des thèmes dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
