"""Étape 1 de l'optimisation : nom de la classe (plus de « CP B » figé), journal des erreurs dans Réglages,
sites intégrés (2 gardés en arrière-plan, micro et caméra au choix ; isolés, presse-papiers lu sur demande),
vue « appli » retirée."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def controler_nom_de_la_classe(page, errs):
    """Nom de la classe : niveaux par défaut, puis nom choisi dans les Réglages."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove()); JournalErreurs.vider()")

    # 1. Nom de la classe : niveaux par défaut, puis nom choisi dans les Réglages
    verifier(await page.evaluate("nomClasse()") == "CP", "nom par défaut : CP attendu")
    await page.evaluate("const p = Store.get('prefs'); p.classe = 'CE1 A'; Store.set('prefs', p)")
    verifier(await page.evaluate("nomClasse()") == "CE1 A", "nom choisi non repris")
    rapport = await page.evaluate("Rapport.texte(lundiDe(maintenant()))")
    verifier("Classe : CE1 A" in rapport and "CP B" not in rapport, "rapport de la semaine : nom de classe figé")
    verifier(await page.evaluate("document.body.innerText.includes('CP B')") is False, "« CP B » encore affiché")

    # 2. Journal des erreurs : une exception non rattrapée et une promesse rejetée sont notées
    await page.evaluate(
        "setTimeout(() => { throw new Error('panne de test'); }, 0); Promise.reject(new Error('promesse de test')); 0"
    )
    await page.wait_for_timeout(300)
    journal = await page.evaluate("JournalErreurs.liste().map(e => [e.type, e.message])")
    verifier(
        ["erreur", "panne de test"] in journal and ["promesse", "promesse de test"] in journal, f"journal : {journal}"
    )
    await page.evaluate(
        "for (let i = 0; i < 3; i++) JournalErreurs.noter('erreur', 'répétée', 'ici'); for (let i = 0; i < 60; i++) JournalErreurs.noter('erreur', 'n' + i, '')"
    )
    journal = await page.evaluate("JournalErreurs.liste()")
    verifier(len(journal) == 50 and journal[-1]["message"] == "n59", f"journal limité à 50 : {len(journal)}")
    errs.clear()  # les deux erreurs volontaires ci-dessus
    await page.click('.boutonLateral[data-act="reglages"]')
    await page.wait_for_timeout(500)
    h = await page.evaluate("[...document.querySelectorAll('#panneau-reglages h3')].map(h => h.textContent)")
    verifier("Journal des erreurs" in h, f"section absente : {h}")
    await page.evaluate("RubriquesReglages.montrer(null, 'systeme')")
    verifier(await page.locator("#reglagesErreurs li").count() == 5, "5 dernières erreurs attendues")
    await page.click("#journalVider")
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("JournalErreurs.liste().length") == 0
        and "Aucune erreur" in await page.inner_text("#reglagesErreurs"),
        "effacement du journal",
    )
    # erreurs rattrapées qui cachent un problème de données : notées, sauf un fichier absent ; tout le script en mode strict
    resultat = await page.evaluate(
        """JournalErreurs.rattrapee({name:'NotFoundError', message:'absent'}, 'x'); JournalErreurs.rattrapee(new SyntaxError('JSON illisible'), 'fichier illisible : edt.json');
      const l = JournalErreurs.liste(); JournalErreurs.vider(); [l.length, l[0]?.type, l[0]?.endroit, [...document.scripts].some(x => /^\\s*"use strict";/.test(x.text) && x.text.length > 1e6)]"""
    )
    verifier(
        resultat == [1, "rattrapée", "fichier illisible : edt.json", True],
        f"erreur rattrapée ou mode strict : {resultat}",
    )


async def controler_micro_des_sites(page):
    """Sites : micro au choix, refusé par défaut."""
    # 3. Sites : micro au choix (refusé par défaut, anciens sites compris depuis le 13 novembre 2026), 2 sites gardés en arrière-plan
    await page.evaluate(
        "const p = Store.get('prefs'); p.liens = [{nom:'Ancien', url:'https://a.example/', barre:true}]; Store.set('prefs', p); rendreLiensBarre(); Panneaux.fermer('reglages')"
    )
    await page.click('.boutonLateral[data-act="reglages"]')
    await page.wait_for_timeout(500)
    await page.evaluate("RubriquesReglages.montrer(null, 'sites')")
    await page.fill("#lienNom", "Nouveau")
    await page.fill("#lienAdresse", "https://b.example/")
    await page.click("#lienAjouter")
    await page.wait_for_timeout(200)
    micros = await page.evaluate("Store.get('prefs').liens.map(l => Sites.micro(l))")
    verifier(micros == [False, False], f"micro par défaut : {micros}")
    await page.click('#reglagesSitesInternet [data-micro="1"]')
    await page.wait_for_timeout(150)
    verifier(await page.evaluate("Sites.micro(Store.get('prefs').liens[1])") is True, "bouton 🎤 sans effet")
    await page.click('#reglagesSitesInternet [data-micro="1"]')
    await page.wait_for_timeout(150)
    await page.click('#reglagesSitesInternet [data-micro="0"]')
    await page.wait_for_timeout(150)  # micro permis à l'ancien site seulement
    verifier(
        await page.evaluate("Store.get('prefs').liens.map(l => Sites.micro(l))") == [True, False],
        "micro permis à la main",
    )


async def controler_presse_papiers_des_sites(page):
    """Le presse-papiers n'est lu que sur demande, pour tous les sites."""
    # presse-papiers lu seulement sur demande, pour tous les sites (audit de sécurité)
    verifier(
        await page.evaluate("Store.get('prefs').liens.map(l => Sites.papier(l))") == [False, False],
        "presse-papiers lu par défaut",
    )
    await page.click('#reglagesSitesInternet [data-papier="0"]')
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("Sites.papier(Store.get('prefs').liens[0])") is True,
        "bouton du presse-papiers sans effet",
    )
    await page.click('#reglagesSitesInternet [data-papier="0"]')
    await page.wait_for_timeout(150)
    await page.evaluate("Panneaux.fermer('reglages')")
    await page.evaluate("const L = Store.get('prefs').liens; Sites.afficher(L[0]); Sites.afficher(L[1])")
    allow = await page.evaluate(
        "[...document.querySelectorAll('#siteFrames iframe')].map(f => f.getAttribute('allow'))"
    )
    verifier(len(allow) == 2 and "microphone" in allow[0] and "microphone" not in allow[1], f"permissions : {allow}")
    verifier(all("clipboard-read" not in x and "clipboard-write" in x for x in allow), f"presse-papiers : {allow}")
    bacs_a_sable = await page.evaluate(
        "[...document.querySelectorAll('#siteFrames iframe')].map(f => f.getAttribute('sandbox'))"
    )
    verifier(
        all(
            x
            and "allow-scripts" in x
            and "allow-same-origin" in x
            and "allow-forms" in x
            and "allow-popups" in x
            and "top-navigation" not in x
            for x in bacs_a_sable
        ),
        f"cadres non isolés : {bacs_a_sable}",
    )
    permissions = await page.evaluate(
        "Sites.afficher({...Store.get('prefs').liens[0], papier:true}), Sites.cadres['https://a.example/'].iframe.getAttribute('allow')"
    )
    verifier("clipboard-read" in permissions, f"presse-papiers autorisé non transmis : {permissions}")


async def controler_site_isole(navigateur, page, errs):
    """Un site isolé garde ses scripts mais ne peut pas remplacer Glacis par sa page."""
    # un site isolé garde ses scripts, mais ne peut pas remplacer Glacis par sa page
    avant = await page.evaluate("window.__garde = 1, location.href")
    # une adresse qui n'est pas celle d'un site web (data:, localhost…) n'est jamais affichée : aucun cadre créé
    refusees = await page.evaluate(
        """['data:text/html,x', 'http://tauri.localhost/', 'http://ipc.localhost/', 'javascript:1'].map(url => {
          Sites.afficher({nom:'Refusé', micro:false, url}); return !!Sites.cadres[url]; })"""
    )
    verifier(refusees == [False, False, False, False], f"adresses non web affichées : {refusees}")
    # le site piège est servi par le test (aucun réseau) : ses scripts tournent, mais il ne peut pas remplacer Glacis
    await page.route(
        "https://piege.example/**",
        lambda route: route.fulfill(
            content_type="text/html",
            body="<script>parent.postMessage('script','*');try{top.location.replace('about:blank');"
            "parent.postMessage('navigue','*')}catch(e){parent.postMessage('refuse','*')}</script>",
        ),
    )
    await page.evaluate("""window.__msg = []; addEventListener('message', e => window.__msg.push(e.data));
      Sites.afficher({nom:'Piège', micro:false, url:'https://piege.example/'})""")
    await page.wait_for_timeout(800)
    msg = await page.evaluate("window.__msg")
    reste = await page.evaluate("[window.__garde, location.href]")
    verifier(
        "script" in msg and "refuse" in msg and "navigue" not in msg and reste == [1, avant],
        f"cadre isolé : {msg} {reste}",
    )
    await page.evaluate("Sites.afficher(Store.get('prefs').liens[1])")
    await page.evaluate("Sites.afficher({nom:'Troisième', url:'https://c.example/', micro:false})")
    cadres = await page.evaluate("Object.keys(Sites.cadres)")
    verifier(
        sorted(cadres) == ["https://b.example/", "https://c.example/"]
        and await page.locator("#siteFrames iframe").count() == 2,
        f"sites gardés : {cadres}",
    )
    verifier("2 derniers sites" in await page.inner_text("#siteBar"), "texte de la barre du site")
    # changer le micro d'un site ouvert recrée son cadre avec les bonnes permissions
    await page.evaluate("const L = Store.get('prefs').liens; Sites.afficher({...L[1], micro:true})")
    permissions = await page.evaluate("Sites.cadres['https://b.example/'].iframe.getAttribute('allow')")
    verifier("microphone" in permissions, f"permissions non mises à jour : {permissions}")
    await page.click("#boutonFermerSite")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("vue") == "journee", "fermeture du site")

    # 4. Vue « appli » retirée
    verifier(
        await page.evaluate("!document.getElementById('vAppli') && typeof lancerAppli === 'undefined'"),
        "vue appli encore présente",
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie les réglages allégés : nom de la classe, sites intégrés, presse-papiers."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page(viewport={"width": 1920, "height": 1080})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T17:20")
        await controler_nom_de_la_classe(page, errs)
        await controler_micro_des_sites(page)
        await controler_presse_papiers_des_sites(page)
        await controler_site_isole(navigateur, page, errs)


asyncio.run(main())
