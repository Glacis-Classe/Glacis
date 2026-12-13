"""Explorer : les Essentiels et les marque-pages (applis/applis-marque-pages.js ; maquette du 2 décembre 2026 validée).
Onglet Marque-pages en premier (Applis à la première ouverture tant qu'il est vide) ; rangée « Essentiels » (Atelier,
Préparer, Résultats, Élèves) en grandes cartes avant les autres applis ; ruban au survol d'une tuile, plein quand elle
est gardée ; clic sur le ruban sans ouvrir l'élément ; marque-pages mêlant applis et outils, étiquetés, rangés en
glissant, retirés par leur ruban ; clic droit ; clé qui n'existe plus ignorée ; recherche sans doublon ; réglage qui
éteint l'onglet ; liste gardée dans les préférences ; rien ne déborde à 1366 × 768."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

NOMS_DES_TUILES = (
    "[...document.querySelectorAll('#apCorps .appliTuile')].map(t => t.querySelector('.apNom').textContent)"
)
CLES_DES_TUILES = "[...document.querySelectorAll('#apCorps .appliTuile')].map(t => Applis.items[+t.dataset.i]?.cle)"
GARDES = "(Store.get('prefs').applis || {}).marquePages || []"


async def ouvrir_explorer(navigateur, largeur=1366, hauteur=768):
    """Glacis en navigateur, Explorer ouvert."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast,.dlgFond').forEach(t => t.remove()), 0")
    await page.evaluate("Applis.ouvrir(), 0")
    await page.wait_for_selector("#apCorps .appliTuile")
    return page, erreurs


async def onglets_et_essentiels(page):
    """Marque-pages en premier mais vide : Applis est affiché ; les quatre applis cœur forment la rangée « Essentiels »."""
    onglets = await page.evaluate("[...document.querySelectorAll('#appliOnglets [data-o]')].map(b => b.dataset.o)")
    verifier(onglets[0] == "marques" and "applis" in onglets, f"onglets : Marque-pages en premier ({onglets})")
    verifier(await page.evaluate("Applis.onglet") == "applis", "vide, Marque-pages n'est pas l'onglet d'ouverture")
    titres = await page.evaluate("[...document.querySelectorAll('#apCorps .apSection')].map(h => h.textContent)")
    verifier(titres == ["Essentiels", "Applis"], f"Essentiels puis Applis ({titres})")
    cartes = await page.evaluate(
        "[...document.querySelectorAll('#apCorps .apEssentiels .apCarte .apNom')].map(n => n.textContent)"
    )
    verifier(
        cartes == ["Atelier", "Préparer", "Résultats", "Élèves"], f"les quatre applis cœur, dans l'ordre ({cartes})"
    )
    ailleurs = await page.evaluate(
        "[...document.querySelectorAll('#apCorps .apGrille .appliTuile')].map(t => Applis.items[+t.dataset.i]?.cle).filter(c => String(c).startsWith('f:'))"
    )
    verifier(ailleurs == [], f"les applis cœur ne sont pas répétées dans la grille ({ailleurs})")
    verifier(
        await page.evaluate("document.querySelectorAll('#apCorps .apGrille .appliTuile').length") >= 1,
        "les applis intégrées suivent",
    )
    verifier(
        await page.evaluate(
            "document.querySelector('#apCorps').scrollWidth <= document.querySelector('#apCorps').clientWidth + 1"
        ),
        "rien ne déborde en largeur à 1366 × 768",
    )


async def garder_des_marque_pages(page):
    """Le ruban : caché, visible au survol, garde sans ouvrir l'élément ; marque-pages d'une appli et d'un outil."""
    ruban = page.locator("#apCorps .apCarte").first.locator(".apRuban")
    verifier(await ruban.evaluate("r => getComputedStyle(r).opacity") == "0", "ruban caché tant qu'on ne survole pas")
    await page.locator("#apCorps .apCarte").first.hover()
    await page.wait_for_timeout(250)
    verifier(await ruban.evaluate("r => getComputedStyle(r).opacity") == "1", "ruban visible au survol")
    await ruban.click()
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Applis.ouvert") is True, "le clic sur le ruban n'ouvre pas l'appli")
    verifier(await page.evaluate(GARDES) == ["f:atelier"], f"Atelier gardé ({await page.evaluate(GARDES)})")
    verifier(
        await page.evaluate("getComputedStyle(document.querySelector('#apCorps .apCarte .apRuban.marque')).opacity")
        == "1",
        "ruban plein, toujours visible, quand la tuile est gardée",
    )
    cle_appli = await page.evaluate("Applis.items.map(e => e.cle).find(c => String(c).startsWith('a:'))")
    await page.click("#appliOnglets [data-o='outils']")
    await page.wait_for_selector("#apCorps .appliTuile")
    tuile = page.locator("#apCorps .appliTuile", has_text="Minuteur").first
    await tuile.hover()
    await tuile.locator(".apRuban").click()
    await page.wait_for_timeout(300)
    await page.click("#appliOnglets [data-o='applis']")
    await page.wait_for_selector("#apCorps .apGrille .appliTuile")
    if cle_appli:
        await page.evaluate(f"Applis.basculerMarquePage({cle_appli!r}), Applis.rendre(), 0")
        await page.wait_for_timeout(300)
    attendu = ["f:atelier", "o:minuteur"] + ([cle_appli] if cle_appli else [])
    verifier(
        await page.evaluate(GARDES) == attendu, f"marque-pages mêlant applis et outils ({await page.evaluate(GARDES)})"
    )
    return attendu


async def onglet_marque_pages(page, attendu):
    """L'onglet Marque-pages : tuiles dans l'ordre, étiquetées ; rangées en glissant ; retirées par leur ruban."""
    await page.click("#appliOnglets [data-o='marques']")
    await page.wait_for_selector("#apCorps .appliTuile")
    verifier(
        await page.evaluate(CLES_DES_TUILES) == attendu,
        f"Marque-pages : l'ordre choisi ({await page.evaluate(CLES_DES_TUILES)})",
    )
    etiquettes = await page.evaluate(
        "[...document.querySelectorAll('#apCorps .appliTuile .appliMarquePageEtiquette')].map(e => e.textContent)"
    )
    verifier(etiquettes[:2] == ["Appli", "Outil"], f"Marque-pages : le type sur chaque tuile ({etiquettes})")
    verifier(
        await page.evaluate("document.querySelectorAll('#apCorps .appliTuile[draggable=true]').length") == len(attendu),
        "tuiles rangeables",
    )
    await page.locator("#apCorps .appliTuile").nth(1).drag_to(page.locator("#apCorps .appliTuile").nth(0))
    await page.wait_for_timeout(400)
    ordre = await page.evaluate(GARDES)
    verifier(ordre[:2] == ["o:minuteur", "f:atelier"], f"glisser une tuile sur une autre la met à sa place ({ordre})")
    verifier(await page.evaluate(CLES_DES_TUILES) == ordre, "l'onglet suit l'ordre enregistré")
    # une clé qui n'existe plus est ignorée
    await page.evaluate("Applis.basculerMarquePage('o:inexistant'), Applis.rendre(), 0")
    await page.wait_for_timeout(300)
    verifier(
        "o:inexistant" not in await page.evaluate(CLES_DES_TUILES),
        "un marque-page dont l'outil n'existe plus est ignoré",
    )
    # retrait par le ruban
    tuile = page.locator("#apCorps .appliTuile").first
    await tuile.hover()
    await tuile.locator(".apRuban").click()
    await page.wait_for_timeout(400)
    verifier("o:minuteur" not in await page.evaluate(GARDES), "le ruban retire le marque-page")


async def recherche_menu_et_reglage(page):
    """Recherche sans doublon ; clic droit ; ouverture par défaut ; onglet éteint dans les réglages."""
    await page.click("#appliOnglets [data-o='outils']")
    await page.wait_for_selector("#apCorps .appliTuile")
    tuile = page.locator("#apCorps .appliTuile", has_text="Minuteur").first
    await tuile.click(button="right")
    await page.wait_for_selector(".navMenu")
    texte = await page.inner_text(".navMenu")
    verifier("Ajouter aux marque-pages" in texte, f"clic droit : proposition du marque-page ({texte!r})")
    await page.click(".navMenu [data-m='marque']")
    await page.wait_for_timeout(400)
    verifier("o:minuteur" in await page.evaluate(GARDES), "clic droit : le marque-page est gardé")
    await page.fill("#appliRecherche", "minuteur")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(CLES_DES_TUILES) == ["o:minuteur"],
        f"recherche : un seul résultat, sans doublon avec l'onglet Marque-pages ({await page.evaluate(CLES_DES_TUILES)})",
    )
    await page.fill("#appliRecherche", "")
    await page.evaluate("Applis.requete = '', Applis.rendre(), 0")
    verifier(
        await page.evaluate("Applis.ongletParDefaut(Applis.onglets())") == "marques",
        "avec des marque-pages, Explorer s'ouvre sur Marque-pages",
    )
    await page.evaluate("Applis.regler(r => { r.marquePages = []; }), 0")
    verifier(
        await page.evaluate("Applis.ongletParDefaut(Applis.onglets())") == "applis",
        "sans marque-page, Explorer s'ouvre sur Applis",
    )
    await page.evaluate("Applis.regler(r => { r.base = {...(r.base || {}), marques: false}; }), 0")
    verifier(
        await page.evaluate("Applis.onglets().every(o => o.id !== 'marques')"),
        "l'onglet Marque-pages s'éteint dans les réglages",
    )


async def main():
    """Ouvre Explorer à 1366 × 768 et joue les étapes l'une après l'autre."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir_explorer(navigateur)
        await onglets_et_essentiels(page)
        attendu = await garder_des_marque_pages(page)
        await onglet_marque_pages(page, attendu)
        await recherche_menu_et_reglage(page)
        verifier(not erreurs, f"erreurs de page : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune" if not erreurs else f"erreurs: {len(erreurs)}")


asyncio.run(main())
