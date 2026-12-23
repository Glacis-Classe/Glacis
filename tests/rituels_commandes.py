"""Commandes communes, languette manuelle et état du bandeau indépendant des séances."""

import asyncio
from playwright.async_api import async_playwright, expect
from commun import url, lancer, SORTIES


async def ouvrir_les_rituels(largeur, remp, navigateur):
    """Ouvre les rituels et vérifie leurs commandes de départ."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on("console", lambda e: erreurs.append(e.text) if e.type == "error" else None)
    await page.goto(
        url("Glacis - Remplaçant.html" if remp else "Glacis.html", dossier="remplacant" if remp else "")
        + "?t=2026-11-05T10:20"
    )
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.evaluate("""()=>{
      Store.memoire.eleves={liste:['Alice','Bruno'],niveaux:['CP'],horsTirage:[]};
      const p=Store.get('prefs');p.rituelsMasques=[];p.themeAuto=false;p.theme='glacis';p.rituelSeances=[{id:'exemple',nom:'Lundi · CP',couleur:PAGES_COUL[0],niveau:'CP',periode:1}];Store.set('prefs',p);appliquerTheme();
      ritRegler(r=>{r.onglet='calcul';r.niveau='CP';r.optionsRepliees=false;});afficherVue('rit');Rituels.rendre();
    }""")
    await page.wait_for_selector("#rcTout")
    # Actions en boutons-icônes du composant commun, noms accessibles, imprimer et PDF côte à côte, pictogrammes de IC.
    assert await page.locator("#rcTout").inner_text() == ""
    assert await page.locator("#rcImp").get_attribute("aria-label") == "Imprimer"
    assert await page.locator("#rcNouv").get_attribute("aria-label") == "Nouvelle série"
    assert await page.evaluate(
        "['rcTout','rcImp','rcNouv'].every(i => $('#' + i).classList.contains('boutonPictogramme'))"
    )
    assert await page.locator(".rituelPdf").get_attribute("aria-label") == "Enregistrer en PDF"
    assert await page.locator(".rituelPdf").inner_text() == ""
    assert await page.evaluate(
        "(() => { const g = n => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.innerHTML = ICONES[n]; return v.innerHTML; }; return $('#rcImp svg').innerHTML === g('imprimer') && $('.rituelPdf svg').innerHTML === g('pdf') && $('#rcNouv svg').innerHTML === g('de'); })()"
    )
    assert await page.evaluate("$('#rcImp').nextElementSibling === $('.rituelPdf')")
    await page.click("#rcTout")
    await page.wait_for_function("$('#rcTout').getAttribute('aria-label') === 'Tout cacher'")
    assert await page.evaluate(
        "(() => { const g = n => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.innerHTML = ICONES[n]; return v.innerHTML; }; return $('#rcTout svg').innerHTML === g('oeilBarre'); })() && $('#rcTout').getAttribute('aria-pressed') === 'true'"
    )
    await page.click("#rcTout")
    await page.wait_for_function("$('#rcTout').getAttribute('aria-label') === 'Tout montrer'")
    assert await page.evaluate(
        "(() => { const g = n => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.innerHTML = ICONES[n]; return v.innerHTML; }; return $('#rcTout svg').innerHTML === g('oeil'); })()"
    )
    return contexte, page, erreurs


async def verifier_carte_retournee(largeur, remp, page):
    """Vérifie qu'une carte retournée à la main met « Tout montrer » d'accord."""
    # une carte retournée à la main met aussi « Tout montrer » d'accord (sans redessiner)
    for i in range(await page.locator(".rituelCartesCarte").count()):
        await page.locator(".rituelCartesCarte").nth(i).click()
    assert await page.locator("#rcTout").get_attribute("aria-label") == "Tout cacher"
    await page.click("#rcTout")
    await page.click('[data-ver="1"]')
    await page.wait_for_selector('[data-ver="0"]')
    assert await page.evaluate(
        "(() => { const g = n => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.innerHTML = ICONES[n]; return v.innerHTML; }; return $('[data-ver] svg').innerHTML === g('verrou'); })()"
    )
    assert await page.locator("[data-ver]").get_attribute("aria-pressed") == "true"
    await expect(page.locator("#rcNouv")).to_have_count(0)
    await page.click('[data-ver="0"]')
    await page.wait_for_selector('[data-ver="1"]')
    assert await page.evaluate(
        "(() => { const g = n => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.innerHTML = ICONES[n]; return v.innerHTML; }; return $('[data-ver] svg').innerHTML === g('deverrou'); })()"
    )
    # Un clic range le bandeau ; ni survol ni sortie de souris ne changent son état.
    await page.mouse.move(10, 650)
    await page.wait_for_timeout(650)
    await expect(page.locator("#ritReglages")).to_be_visible()
    await page.click(".rituelReglagesReplier")
    await expect(page.locator("#ritReglages")).to_be_hidden()
    await page.hover(".rituelReglagesReplier")
    await page.wait_for_timeout(650)
    await expect(page.locator("#ritReglages")).to_be_hidden()
    assert await page.locator(".rituelReglagesReplier").get_attribute("aria-expanded") == "false"
    # La séance ne mémorise pas le bandeau, et une ancienne séance ne le force pas.
    assert await page.evaluate("""()=>{
      window.seance=RitSeances.donnees();if('optionsRepliees' in seance.reglages)return false;
      seance.reglages.optionsRepliees=false;RitSeances.restaurer(seance);return ritPrefs().optionsRepliees===true;
    }""")
    await page.click(".rituelReglagesReplier")
    assert await page.evaluate(
        "()=>{seance.reglages.optionsRepliees=true;RitSeances.restaurer(seance);return ritPrefs().optionsRepliees===false;}"
    )
    assert await page.evaluate("""()=>{
      const a=$('#seancesSauver').getBoundingClientRect(),b=$('#boutonMenuSeances').getBoundingClientRect(),g=$('#engrenageRituels').getBoundingClientRect();
      return b.right<a.left && a.right<=g.left && Math.abs(a.top-b.top)<8 && $('#seancesSauver').textContent.trim()==='';
    }""")
    await page.evaluate("document.querySelectorAll('.toast').forEach(x=>x.remove())")
    await page.screenshot(path=str(SORTIES / f"commandes-calcul-{largeur}-{remp}.png"))
    await page.click(".rituelReglagesReplier")
    await page.screenshot(path=str(SORTIES / f"commandes-replie-{largeur}-{remp}.png"))


async def verifier_vocabulaire_commun(largeur, remp, contexte, page, erreurs):
    """Vérifie le même vocabulaire et les mêmes états dans les autres moteurs."""
    # Même vocabulaire et mêmes états dans les autres moteurs.
    await page.click('[data-onglet-rituel="lecture"]')
    await page.evaluate("RitLecture.duree=()=>60000")
    await page.click("#lfS")
    await page.wait_for_function("$('#lfM').getAttribute('aria-pressed')==='true'")
    await page.click("#lfM")
    await page.wait_for_function("RitLecture.phase==='cache' && $('#lfM').getAttribute('aria-pressed')==='false'")
    await page.click("#lfM")
    await page.wait_for_function("RitLecture.phase==='montre'")
    await page.click('[data-onglet-rituel="nombre"]')
    await page.click(".rituelReglagesReplier")
    await page.select_option("#reVue", "fleur")
    await page.click("#flTout")
    await page.wait_for_function("$('#flTout').getAttribute('aria-pressed')==='true'")
    await page.click("#flTout")
    await page.wait_for_function("$('#flTout').getAttribute('aria-pressed')==='false'")
    await page.click('[data-onglet-rituel="flash"]')
    await page.evaluate("ritRegler(r=>r.flash.duree=0)")
    await page.click("#flSuiv")
    await page.click("#boutonReponseFlash")
    await page.wait_for_function(
        "Rituels.flash.phase==='reponse' && $('#boutonReponseFlash').getAttribute('aria-pressed')==='true'"
    )
    await page.click("#boutonReponseFlash")
    await page.wait_for_function(
        "Rituels.flash.phase==='cache' && $('#boutonReponseFlash').getAttribute('aria-pressed')==='false'"
    )
    await page.click('[data-onglet-rituel="pb"]')
    assert await page.locator("#pbSuiv").get_attribute("aria-label") == "Nouveau problème"
    assert await page.locator("#pbLire").count() == 0, (
        "plus de lecture à voix haute par la voix de l'ordinateur (décision du 20 novembre 2026)"
    )
    assert await page.evaluate("!document.documentElement.outerHTML.includes('speech'+'Synthesis')"), (
        "aucune voix de synthèse dans toute la page, applis intégrées comprises (décision du 20 novembre 2026)"
    )
    # Les séances sont regroupées dans le menu, sans étirer la barre.
    await page.evaluate(
        "()=>{RitSeances.ecrireListe(Array.from({length:9},(_,i)=>({id:'s'+i,nom:'Préparation longue de la semaine '+i,couleur:PAGES_COUL[i%8],niveau:'CP',periode:1})));RitSeances.rendre();}"
    )
    await page.click("#boutonMenuSeances")
    assert await page.evaluate(
        "$('#rsSeances').matches(':popover-open') && $('#rsSeances [data-ouvrir-seance]').parentElement && document.documentElement.scrollWidth<=innerWidth+1"
    )
    await page.keyboard.press("Escape")
    await page.click('[data-onglet-rituel="calcul"]')
    await page.evaluate("document.querySelectorAll('.toast').forEach(x=>x.remove())")
    await page.screenshot(path=str(SORTIES / f"commandes-plusieurs-{largeur}-{remp}.png"))
    assert not erreurs, erreurs
    await contexte.close()


async def parcours(navigateur, remp, largeur):
    """Vérifie les commandes des rituels : carte retournée, « Tout montrer » et vocabulaire commun aux moteurs."""
    contexte, page, erreurs = await ouvrir_les_rituels(largeur, remp, navigateur)
    await verifier_carte_retournee(largeur, remp, page)
    await verifier_vocabulaire_commun(largeur, remp, contexte, page, erreurs)


async def main():
    """Joue le scénario des commandes des rituels et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for remp in [False]:
            for largeur in [1366, 1920]:
                await parcours(navigateur, remp, largeur)
                print(f"Commandes {remp=} {largeur=}: oui", flush=True)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
