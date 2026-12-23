"""Outils légers (audit des outils, « vieux PC ») : Accueil au repos sans animation perpétuelle, reflet du verre
sans coût ni travail inutile, chronomètre et minuteur qui ne réécrivent que ce qui change, thermomètre qui enregistre
au relâcher, minuteur dès 30 s. Seuils généreux : on vérifie l'ordre de grandeur, pas une durée."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def metriques(cdp):
    return {x["name"]: x["value"] for x in (await cdp.send("Performance.getMetrics"))["metrics"]}


async def controler_accueil_au_repos(page, cdp):
    """Accueil au repos : plus de transition perpétuelle sur les barres de progression."""
    await page.click("#btnStart")
    await page.wait_for_timeout(1000)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")

    # 1. Accueil au repos : plus de transition perpétuelle sur les barres de progression
    #    (seul le point « pouls » de l'étiquette En ce moment, animation d'opacité sans mise en page, est toléré ; coupé en mode léger)
    await page.wait_for_timeout(1500)
    anim = await page.evaluate(
        "document.getAnimations().filter(a => a.playState === 'running' && a.animationName !== 'pouls').map(a => (a.effect?.target?.id || a.effect?.target?.className || '?') + ':' + (a.transitionProperty || a.animationName || ''))"
    )
    verifier(not anim, f"aucune animation en cours au repos : {anim}")
    avant = await metriques(cdp)
    await page.wait_for_timeout(3000)
    apres = await metriques(cdp)
    mep = (apres["LayoutCount"] - avant["LayoutCount"]) / 3
    print(
        f"repos : {mep:.1f} mises en page/s, {(apres['RecalcStyleCount'] - avant['RecalcStyleCount']) / 3:.1f} recalculs de style/s"
    )
    verifier(mep < 20, f"au repos, moins de 20 mises en page par seconde ({mep:.1f})")

    # 2. Reflet du verre : coût de style des mouvements de souris sur une fenêtre d'outil
    await page.evaluate("TableMult.ouvrir()")
    await page.wait_for_timeout(800)
    box = await page.evaluate(
        "(() => { const r = document.getElementById('panneau-multiplication').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()"
    )

    async def balayer(n=120):
        """Balaie la souris sur la page et renvoie le nombre de mouvements et la durée mesurée."""
        avant = await metriques(cdp)
        for k in range(n):
            await page.mouse.move(box[0] + 20 + (k * 7) % (box[2] - 40), box[1] + 60 + (k * 5) % (box[3] - 80))
            if k % 10 == 9:
                await page.wait_for_timeout(16)
        await page.wait_for_timeout(100)
        apres = await metriques(cdp)
        return (
            apres["RecalcStyleCount"] - avant["RecalcStyleCount"],
            (apres["RecalcStyleDuration"] - avant["RecalcStyleDuration"]) * 1000,
        )

    return balayer


async def controler_duree_des_balayages(balayer, page):
    """Une durée mesurée sur trois balayages, le meilleur étant gardé."""
    # Durcissement du 21 novembre 2026 : une durée mesurée sur une machine chargée est gonflée par l'attente du processeur
    # (490 ms relevés à charge doublée pour une limite de 450), jamais raccourcie : on garde le meilleur de trois
    # balayages. Un vrai recul (950 à 1 150 ms avant la correction du reflet) dépasse la limite aux trois.
    n, duree = await balayer()
    for _ in range(2):
        if duree < 450:
            break
        n, duree = min((n, duree), await balayer(), key=lambda x: x[1])
    print(f"reflet : {n:.0f} recalculs de style, {duree:.0f} ms pour 120 mouvements")
    verifier(
        duree < 450,
        f"120 mouvements sur une fenêtre : moins de 450 ms de style ({duree:.0f} ; 950 à 1 150 ms avant correction)",
    )
    maximum = await page.evaluate("document.getElementById('panneau-multiplication').style.getPropertyValue('--mx')")
    verifier(maximum.endswith("px"), f"le reflet suit le pointeur (--mx = {maximum!r})")
    herite = await page.evaluate(
        "getComputedStyle(document.querySelector('#panneau-multiplication .panneauCorps, #panneau-multiplication > *:nth-child(2)') || document.getElementById('panneau-multiplication')).getPropertyValue('--mx')"
    )
    verifier(herite in ("", "30%"), f"--mx ne descend pas dans le contenu de la fenêtre ({herite!r})")
    # mode léger : l'écouteur ne travaille plus
    await page.evaluate(
        "document.getElementById('panneau-multiplication').style.removeProperty('--mx'); ModeLeger.regler(true)"
    )
    await balayer(30)
    maximum = await page.evaluate("document.getElementById('panneau-multiplication').style.getPropertyValue('--mx')")
    verifier(maximum == "", f"mode léger : aucune variable posée ({maximum!r})")
    await page.evaluate("ModeLeger.regler(false); Panneaux.fermer('multiplication')")
    # animations réduites
    await page.emulate_media(reduced_motion="reduce")
    await page.evaluate("TableMult.ouvrir()")
    await page.wait_for_timeout(600)
    await balayer(30)
    maximum = await page.evaluate("document.getElementById('panneau-multiplication').style.getPropertyValue('--mx')")
    verifier(maximum == "", f"animations réduites : aucune variable posée ({maximum!r})")
    await page.evaluate("Panneaux.fermer('multiplication')")
    await page.emulate_media(reduced_motion="no-preference")
    await page.wait_for_timeout(300)


async def controler_chronometre(page):
    """Chronomètre : le texte n'est réécrit que quand il change."""
    # 3. Chronomètre : on ne réécrit que quand le texte change
    await page.evaluate("Chrono.ouvrir()")
    await page.wait_for_timeout(600)
    await page.evaluate(
        "window.__ch = 0; new MutationObserver(m => window.__ch += m.length).observe(document.getElementById('chronometreChiffres'), {childList:true, subtree:true, characterData:true})"
    )
    await page.click("#chronometreDepart")
    await page.wait_for_timeout(2000)
    n = await page.evaluate("window.__ch")
    print(f"chronomètre avec dixièmes : {n} réécritures en 2 s")
    verifier(5 <= n <= 40, f"avec dixièmes, environ 10 réécritures par seconde ({n} en 2 s)")
    temps = await page.evaluate("Chrono.ecoule()")
    verifier(1900 < temps < 2600, f"le temps reste exact ({temps:.0f} ms)")
    await page.click("#panneau-chrono .boutonReglagesPanneau")  # les dixièmes sont dans le tiroir ⚙
    await page.click("#chronometreCaseDixiemes")
    await page.click("#panneau-chrono .boutonReglagesPanneau")  # referme le tiroir
    await page.evaluate("window.__ch = 0")
    await page.wait_for_timeout(3100)
    n = await page.evaluate("window.__ch")
    print(f"chronomètre sans dixièmes : {n} réécritures en 3 s")
    verifier(1 <= n <= 8, f"sans dixièmes, environ 1 réécriture par seconde ({n} en 3 s)")
    await page.click("#chronometreDepart")
    await page.click("#chRaz")
    await page.click("#panneau-chrono .boutonReglagesPanneau")
    await page.click("#chronometreCaseDixiemes")
    await page.evaluate("Panneaux.fermer('chrono')")


async def controler_pastille_du_minuteur(page):
    """Minuteur : fenêtre fermée, la pastille de la barre n'est pas recréée à chaque tic."""
    # 4. Minuteur : fenêtre fermée, la pastille de la barre n'est pas recréée à chaque tic
    await page.evaluate("Minuteur.ouvrir()")
    await page.wait_for_timeout(600)
    await page.click("#panneau-minuteur .boutonReglagesPanneau")  # les durées sont dans le tiroir de l'écrou
    await page.click('#panneau-minuteur [data-minutes="2"]')
    await page.click("#panneau-minuteur .boutonReglagesPanneau")  # le tiroir recouvre « Démarrer » : on le referme
    await page.wait_for_timeout(300)
    await page.click("#minuteurDepart")
    await page.wait_for_timeout(300)
    await page.evaluate("Panneaux.fermer('minuteur')")
    await page.wait_for_timeout(300)
    await page.evaluate(
        """window.__bd = 0; new MutationObserver(ms => { for (const m of ms) for (const n of [...m.addedNodes, ...m.removedNodes]) if (n.classList?.contains('badge')) window.__bd++; }).observe(document.body, {childList:true, subtree:true})"""
    )
    await page.wait_for_timeout(2500)
    n = await page.evaluate("window.__bd")
    verifier(n == 0, f"minuteur en marche, fenêtre fermée : pastille de la barre inchangée ({n} mutations)")
    verifier(await page.evaluate("!!Minuteur.fin"), "le minuteur tourne toujours")
    await page.evaluate("Minuteur.ouvrir()")
    await page.wait_for_timeout(500)
    await page.evaluate(
        "Lanceur.pastille()"
    )  # le minuteur vient d'entrer dans le dock (dernier ouvert) : la pastille est sur sa tuile
    verifier(await page.locator("#side .boutonLateral .badge").count() == 1, "pastille présente pendant la marche")
    await page.click("#minuteurDepart")
    await page.wait_for_timeout(300)
    await page.evaluate("Lanceur.pastille()")
    verifier(await page.locator(".boutonLateral .badge").count() == 0, "pastille retirée à l'arrêt")


async def controler_duree_minimale_du_minuteur(page):
    """Minuteur : durée minimale de 30 secondes."""
    # 5. Minuteur : durée minimale 30 s
    await page.click("#panneau-minuteur .boutonReglagesPanneau")
    await page.wait_for_timeout(300)
    await page.click('#panneau-minuteur [data-minuteur-millisecondes="30000"]')
    await page.wait_for_timeout(100)
    await page.click(
        "#panneau-minuteur .boutonReglagesPanneau"
    )  # le tiroir recouvre une partie des commandes : on le referme
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "[Minuteur.total, Minuteur.reste, document.getElementById('minuteurDureeZone').textContent]"
    )
    verifier(resultat == [30000, 30000, "0:30"], f"bouton « 30 s » : {resultat}")
    await page.click('#panneau-minuteur [data-minuteur-minutes="-1"]')
    await page.wait_for_timeout(100)
    resultat = await page.evaluate("[Minuteur.total, Minuteur.reste]")
    verifier(resultat == [30000, 30000], f"« − 1 » ne descend pas sous 30 s : {resultat}")
    await page.click("#panneau-minuteur .boutonReglagesPanneau")
    await page.wait_for_timeout(300)
    await page.click('#panneau-minuteur [data-minutes="1"]')
    await page.click("#panneau-minuteur .boutonReglagesPanneau")
    await page.wait_for_timeout(300)
    await page.click('#panneau-minuteur [data-minuteur-minutes="-1"]')
    await page.wait_for_timeout(100)
    resultat = await page.evaluate("Minuteur.reste")
    verifier(resultat == 30000, f"1 min − 1 = 30 s : {resultat}")
    verifier(await page.evaluate("(Minuteur.regler(1000), Minuteur.reste)") == 30000, "minimum 30 s")
    await page.evaluate("Panneaux.fermer('minuteur')")


async def controler_thermometre(navigateur, errs, page):
    """Thermomètre : un seul enregistrement pour tout un glisser, valeur gardée."""
    # 6. Thermomètre : un seul enregistrement pour tout un glisser, valeur gardée
    await page.evaluate("Thermometre.ouvrir()")
    await page.wait_for_timeout(600)
    await page.evaluate(
        "window.__sp = 0; const o = Store.set.bind(Store); Store.set = (k, v) => { if (k === 'prefs') window.__sp++; return o(k, v); }"
    )
    resultat = await page.evaluate(
        "(() => { const r = document.getElementById('thermometreDessinSvg').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()"
    )
    await page.mouse.move(resultat[0] + resultat[2] / 2, resultat[1] + resultat[3] * 0.8)
    await page.mouse.down()
    for k in range(40):
        await page.mouse.move(resultat[0] + resultat[2] / 2, resultat[1] + resultat[3] * (0.8 - k * 0.01))
    await page.mouse.up()
    await page.wait_for_timeout(200)
    n = await page.evaluate("window.__sp")
    valeurs = await page.evaluate(
        "[Store.get('prefs').thermo.valeur, Thermometre.prefs().valeur, document.getElementById('thermometreNombre').textContent]"
    )
    print(f"thermomètre : {n} enregistrement(s) des préférences pour 41 mouvements")
    verifier(1 <= n <= 2, f"glisser : au plus 2 enregistrements ({n})")
    verifier(
        valeurs[0] == valeurs[1] and valeurs[2].startswith(str(valeurs[0]).replace("-", "−")),
        f"valeur enregistrée = valeur affichée : {valeurs}",
    )
    await page.evaluate("window.__sp = 0")
    for k in range(6):
        await page.mouse.move(resultat[0] + resultat[2] / 2, resultat[1] + resultat[3] / 2)
        await page.mouse.wheel(0, -100)
    await page.wait_for_timeout(900)
    n = await page.evaluate("window.__sp")
    valeurs_thermometre = await page.evaluate("[Store.get('prefs').thermo.valeur, Thermometre.prefs().valeur]")
    verifier(n <= 2, f"molette : au plus 2 enregistrements ({n})")
    verifier(
        valeurs_thermometre[0] == valeurs_thermometre[1] and valeurs_thermometre[0] > valeurs[0],
        f"molette : valeur enregistrée et montée : {valeurs} → {valeurs_thermometre}",
    )
    await page.click('#panneau-thermometre [data-thermometre-sens="1"]')
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("Store.get('prefs').thermo.valeur === Thermometre.prefs().valeur"),
        "bouton ▲ : enregistré aussitôt",
    )

    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie que les outils restent légers : accueil au repos, chronomètre, minuteur, thermomètre."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = []
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await page.context.new_cdp_session(page)
        await cdp.send("Performance.enable")
        await page.goto(url() + "?t=2026-11-05T10:20")
        balayer = await controler_accueil_au_repos(page, cdp)
        await controler_duree_des_balayages(balayer, page)
        await controler_chronometre(page)
        await controler_pastille_du_minuteur(page)
        await controler_duree_minimale_du_minuteur(page)
        await controler_thermometre(navigateur, errs, page)


asyncio.run(main())
