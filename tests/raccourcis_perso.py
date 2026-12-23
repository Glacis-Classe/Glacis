"""Raccourcis clavier modifiables : Réglages › Aide et raccourcis, un clic sur une
touche puis la nouvelle lettre ; la lettre déjà prise est échangée ; Suppr retire la touche ; Échap annule (la fenêtre
des Réglages reste ouverte) ; un chiffre est refusé ; la touche change aussi dans la navigation (data-touche,
aria-keyshortcuts, infobulle) ; « A » de la boîte à outils ne vaut plus quand sa touche change ; « Revenir aux touches
d'origine » ; les touches choisies sont gardées dans les réglages (prefs.raccourcis)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def preparer_les_touches(page):
    """Ouvre les raccourcis et vérifie les treize touches modifiables et les six fixes."""
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(900)
    q = page.evaluate

    async def touche(k, attente=450):
        await q("document.activeElement?.blur(), 0")
        await page.keyboard.press(k)
        await page.wait_for_timeout(attente)

    async def ouvrir_aide():
        """Ouvre l'aide de Réglages si elle n'est pas déjà affichée."""
        if not await q("!!document.querySelector('#panneau-reglages')"):
            await q("ouvrirReglages(), 0")
            await page.wait_for_timeout(500)
        await q("RubriquesReglages.montrer(null, 'aide')")
        await page.wait_for_timeout(200)

    async def changer(id, k):
        """Clique sur la touche d'une action puis appuie sur la nouvelle lettre."""
        await page.click(f'#panneau-reglages [data-rac="{id}"]')
        await page.wait_for_timeout(150)
        await page.keyboard.press(k)
        await page.wait_for_timeout(250)

    await ouvrir_aide()
    resultat = await q(
        """(() => { const g = document.querySelector('#panneau-reglages .reglagesTouches'); return [g.querySelectorAll('[data-rac]').length, [...g.querySelectorAll('kbd')].length, !!document.querySelector('#reglagesRaccourcisInitiaux[disabled]')]; })()"""
    )
    verifier(resultat == [13, 19, True], f"treize touches modifiables, six fixes, rien à remettre : {resultat}")
    return q, touche, ouvrir_aide, changer


async def verifier_tableaux_de_b_a_k(page, evaluer_js):
    """Vérifie qu'on peut changer la touche des Tableaux de B en K."""
    # Tableaux : B → K
    await page.click('#panneau-reglages [data-rac="tableau"]')
    await page.wait_for_timeout(150)
    verifier(
        await evaluer_js("document.querySelector('[data-rac=\"tableau\"]').classList.contains('ecoute')"),
        "la touche attend la nouvelle lettre",
    )
    await page.keyboard.press("5")
    await page.wait_for_timeout(200)
    verifier(
        await evaluer_js("Raccourcis.touche(Raccourcis.LISTE[2])") == "B"
        and await evaluer_js("!!document.querySelector('.ecoute')"),
        "un chiffre est refusé, la touche attend toujours",
    )
    await page.keyboard.press("k")
    await page.wait_for_timeout(250)
    resultat = await evaluer_js(
        """(() => { const b = document.querySelector('#side .boutonLateral[data-act="tableau"]'); return [Raccourcis.touche(Raccourcis.LISTE[2]), b.dataset.touche, b.getAttribute('aria-keyshortcuts'), Store.get('prefs').raccourcis, !!document.querySelector('#panneau-reglages'), document.querySelector('[data-rac="tableau"] kbd').textContent]; })()"""
    )
    verifier(
        resultat[:4] == ["K", "K", "K", {"tableau": "K"}] and resultat[4] and resultat[5] == "K",
        f"Tableaux sur K, dans la navigation et les réglages : {resultat}",
    )

    # Échap pendant l'attente : rien ne change, les Réglages restent ouverts
    await page.click('#panneau-reglages [data-rac="minuteur"]')
    await page.wait_for_timeout(150)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer_js(
            "[Raccourcis.touche(Raccourcis.LISTE[10]), !!document.querySelector('#panneau-reglages'), !!document.querySelector('.reglagesTouche.ecoute')]"
        )
        == ["M", True, False],
        "Échap annule sans fermer les Réglages",
    )


async def verifier_le_clic_sur_une_autre_touche(page, evaluer_js, changer):
    """Vérifie qu'un clic sur une autre touche pendant l'attente la met en attente, et l'échange de lettres."""
    # un clic sur une autre touche pendant l'attente : c'est elle qui attend, d'un seul clic
    await page.click('#panneau-reglages [data-rac="minuteur"]')
    await page.wait_for_timeout(150)
    await page.click('#panneau-reglages [data-rac="documents"]')
    await page.wait_for_timeout(150)
    resultat = await evaluer_js(
        "[[...document.querySelectorAll('.reglagesTouche.ecoute')].map(b => b.dataset.rac), document.querySelector('[data-rac=\"minuteur\"] kbd').textContent]"
    )
    verifier(resultat == [["documents"], "M"], f"un clic sur une autre touche la met en attente : {resultat}")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    # échange : Rituels prend J, l'Accueil reçoit R
    await changer("rituels", "j")
    resultat = await evaluer_js(
        "[Raccourcis.touche(Raccourcis.LISTE[0]), Raccourcis.touche(Raccourcis.LISTE[1]), document.querySelector('#side .boutonLateral[data-act=\"journee\"]').dataset.touche]"
    )
    verifier(resultat == ["R", "J", "R"], f"lettre déjà prise : échangée avec l'autre action : {resultat}")
    # Suppr : le calendrier n'a plus de touche
    await changer("calendrier", "Delete")
    verifier(
        await evaluer_js(
            "[Raccourcis.touche(Raccourcis.LISTE[9]), document.querySelector('[data-rac=\"calendrier\"] kbd').textContent]"
        )
        == ["", "—"],
        "Suppr : aucune touche",
    )
    # Boîte à outils sur P : A ne l'ouvre plus
    await changer("outils", "p")
    resultat = await evaluer_js("[Raccourcis.touche(Raccourcis.LISTE[3]), Raccourcis.autre(Raccourcis.LISTE[3])]")
    verifier(resultat == ["P", ""], f"outils sur P, plus de A : {resultat}")
    verifier(
        "(touche P)" in await evaluer_js("document.querySelector('#boiteOutilsPoignee')?.title || '(touche P)'"),
        "l'infobulle de la boîte à outils suit sa touche",
    )
    await evaluer_js("Panneaux.fermer('reglages')")
    await page.wait_for_timeout(300)


async def verifier_les_nouvelles_touches(touche, evaluer_js, page, ouvrir_aide, errs, navigateur):
    """Vérifie que les nouvelles touches agissent et que les anciennes ne font plus rien."""
    # les nouvelles touches agissent, les anciennes plus
    await touche("k", 600)
    verifier(await evaluer_js("vue") == "tab", "K ouvre les Tableaux")
    await touche("r", 600)
    verifier(await evaluer_js("vue") == "journee", "R revient à l'Accueil")
    await touche("j", 600)
    verifier(await evaluer_js("vue") == "rit", "J ouvre les Rituels")
    await evaluer_js("afficherVue('journee')")
    await page.wait_for_timeout(300)
    await touche("b", 400)
    verifier(await evaluer_js("vue") == "journee", "B ne fait plus rien")
    await touche("c", 400)
    verifier(not await evaluer_js("!!document.querySelector('#panneau-calendrier')"), "C ne fait plus rien")
    await touche("a", 400)
    verifier(not await evaluer_js("!!document.querySelector('#panneau-outils')"), "A n'ouvre plus la boîte à outils")
    await touche("p", 500)
    verifier(await evaluer_js("!!document.querySelector('#panneau-outils')"), "P ouvre la boîte à outils")
    await touche("Escape", 300)

    # la navigation redessinée garde les touches choisies
    await evaluer_js("Lanceur._sig = null; Lanceur.rendre(), 0")
    await page.wait_for_timeout(200)
    verifier(
        await evaluer_js("document.querySelector('#side .boutonLateral[data-act=\"tableau\"]').dataset.touche") == "K",
        "navigation redessinée : touche choisie",
    )

    # revenir aux touches d'origine
    await ouvrir_aide()
    await page.click("#reglagesRaccourcisInitiaux")
    await page.wait_for_timeout(300)
    resultat = await evaluer_js(
        "[Store.get('prefs').raccourcis, Raccourcis.LISTE.map(x => Raccourcis.touche(x)).join(''), Raccourcis.autre(Raccourcis.LISTE[3]), document.querySelector('#side .boutonLateral[data-act=\"tableau\"]').dataset.touche, !!document.querySelector('#reglagesRaccourcisInitiaux[disabled]')]"
    )
    verifier(resultat == [None, "JRBOTESGDCMFP", "A", "B", True], f"touches d'origine remises : {resultat}")
    await evaluer_js("Panneaux.fermer('reglages')")
    await page.wait_for_timeout(300)
    await touche("a", 400)
    verifier(await evaluer_js("!!document.querySelector('#panneau-outils')"), "A ouvre de nouveau la boîte à outils")
    await page.screenshot(path="raccourcis-perso.png")
    verifier(not errs, f"erreurs JS : {errs}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et déroule les scénarios des raccourcis clavier personnalisés."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context(viewport={"width": 1600, "height": 900}, reduced_motion="reduce")
        page = await contexte.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on(
            "console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None
        )
        evaluer_js, touche, ouvrir_aide, changer = await preparer_les_touches(page)
        await verifier_tableaux_de_b_a_k(page, evaluer_js)
        await verifier_le_clic_sur_une_autre_touche(page, evaluer_js, changer)
        await verifier_les_nouvelles_touches(touche, evaluer_js, page, ouvrir_aide, errs, navigateur)


asyncio.run(main())
