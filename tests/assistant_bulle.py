"""Tête seule, bulle au survol sans vol de focus, clic/clavier/tactile, repli et lisibilité."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def stable(page, sel):
    """Attend que l'élément ait cessé de bouger avant de le mesurer."""
    await page.wait_for_function(
        """s=>new Promise(ok=>{let n=0,d='';const f=()=>{const r=JSON.stringify(document.querySelector(s).getBoundingClientRect());if(r===d){if(++n>=10)return ok(true);}else{n=0;d=r;}requestAnimationFrame(f);};f();})""",
        arg=sel,
        timeout=15000,
    )


async def verifier_la_languette(page, w, remp, h):
    """Vérifie la languette de l'assistant rentrée et la page stable avant de mesurer."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(900)
    await page.evaluate(
        "document.querySelectorAll('.fondDeDialogue,.remplacantBulle,.toast').forEach(e=>e.remove());Panneaux.fermer('remp');Tableau.ouvrir('geometrie');document.activeElement?.blur()"
    )
    tag = f"{w}-{remp}"
    assert await page.locator("#panneau-assistant").count() == 0
    assert await page.locator("#assistantPoignee").text_content() == ""
    box = await page.locator("#assistantPoignee").bounding_box()
    # languette rentrée (14 novembre 2026) : 30 à 36 px visibles, au moins 44 px de haut
    assert box["x"] <= 0 and 30 <= box["x"] + box["width"] <= 36 and box["height"] >= 44
    # Sur une machine chargée, le repli de la navigation et l'arrivée du tableau peuvent encore bouger la page :
    # mesurer seulement quand #main n'a plus bougé pendant 10 images (au lieu de supposer que 900 ms suffisent).
    await stable(page, "#main")
    avant = await page.locator("#main").bounding_box()
    await page.screenshot(path=str(SORTIES / f"assistant-bulle-repos-{tag}.png"))
    # Le survol ne déplace pas le focus depuis une saisie de la page.
    await page.evaluate(
        "const i=document.createElement('input');i.id='temoinFocus';i.setAttribute('aria-label','Saisie fictive');i.style.cssText='position:fixed;right:200px;top:200px;opacity:0;pointer-events:none';document.body.append(i);i.focus()"
    )
    await page.locator("#assistantPoignee").hover()
    await page.wait_for_timeout(500)
    assert await page.locator("#panneau-assistant").count() == 1
    assert await page.evaluate("document.activeElement.id==='temoinFocus' && Assistant.temporaire")
    assert await page.locator("#assistantPoignee").get_attribute("aria-expanded") == "true"
    boite = await page.locator("#panneau-assistant").bounding_box()
    assert boite["y"] >= 0 and boite["y"] + boite["height"] <= h and boite["x"] + boite["width"] <= w
    assert avant == await page.locator("#main").bounding_box(), "page redimensionnée"
    return tag, boite


async def verifier_la_jonction_robot_bulle(page, boite, tag, w, h):
    """Vérifie que traverser la jonction entre le robot et la bulle ne replie pas le contenu."""
    # Traverser la jonction robot/bulle ne replie pas le contenu.
    await page.mouse.move(boite["x"] + boite["width"] / 2, boite["y"] + 50, steps=5)
    await page.wait_for_timeout(750)
    assert await page.locator("#panneau-assistant").count() == 1
    await page.screenshot(path=str(SORTIES / f"assistant-bulle-ouverte-{tag}.png"))
    await page.mouse.move(w - 200, h - 120)
    await page.wait_for_timeout(850)
    assert await page.locator("#panneau-assistant").count() == 0
    assert await page.evaluate("document.activeElement.id==='temoinFocus'")
    # Le passage suivant rouvre la bulle ; Échap ne la recrée pas sous la souris.
    await page.locator("#assistantPoignee").hover()
    await page.wait_for_timeout(450)
    assert await page.locator("#panneau-assistant").count() == 1
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(750)
    assert await page.locator("#panneau-assistant").count() == 0
    await page.mouse.move(w - 200, h - 120)
    # La copie de fermeture ne doit pas capter les cibles d'une ouverture immédiate.
    await page.evaluate("Assistant.ouvrir();Assistant.fermer(false);Assistant.ouvrir(true)")
    assert await page.locator("#panneau-assistant #assistantGuides .assistantGuide").count() > 0
    assert await page.locator("#assistantGuides").count() == 1
    await page.keyboard.press("Escape")
    await page.mouse.move(w - 200, h - 120)
    # Aucun surgissement pendant un geste de dessin.
    await page.mouse.down()
    await page.mouse.move(10, h / 2, steps=3)
    await page.wait_for_timeout(200)
    assert await page.locator("#panneau-assistant").count() == 0
    await page.mouse.up()
    await page.mouse.move(w - 200, h - 120)


async def verifier_l_approche_et_le_clic(page, w, h, tag):
    """Vérifie qu'approcher puis cliquer garde la bulle et donne le focus à la recherche."""
    # Approcher puis cliquer garde la bulle, et donne le focus à la recherche.
    await page.locator("#assistantPoignee").click()
    await page.wait_for_timeout(500)
    assert await page.evaluate("!Assistant.temporaire && document.activeElement.id==='assistantRecherche'")
    await page.mouse.move(w - 200, h - 120)
    await page.wait_for_timeout(750)
    assert await page.locator("#panneau-assistant").count() == 1
    await page.locator("[data-as-filtre=tout]").click()
    y = await page.locator("#assistantRecherche").evaluate("e=>e.getBoundingClientRect().top")
    await page.locator("#assistantGuides").evaluate("e=>e.scrollTop=1000")
    assert y == await page.locator("#assistantRecherche").evaluate("e=>e.getBoundingClientRect().top")
    assert await page.locator("#assistantGuides").evaluate("e=>e.scrollTop>0")
    # Échap depuis la bulle, puis pas de réouverture sans un nouveau passage.
    await page.keyboard.press("Escape")
    assert await page.locator("#panneau-assistant").count() == 0
    assert await page.evaluate("document.activeElement.id==='assistantPoignee'")
    await page.wait_for_timeout(700)
    assert await page.locator("#panneau-assistant").count() == 0
    # Un événement tactile ne doit pas déclencher le survol.
    await page.locator("#assistantPoignee").dispatch_event("pointerenter", {"pointerType": "touch", "buttons": 0})
    assert await page.locator("#panneau-assistant").count() == 0
    # Clavier, thème décoré fictif, mode léger, contraste et mouvements réduits.
    await page.locator("#assistantPoignee").focus()
    await page.keyboard.press("Enter")
    assert await page.evaluate("document.activeElement.id==='assistantRecherche'")
    await page.evaluate("""() => {
      const dessin={viewBox:'0 0 100 100',svg:'<rect width="100" height="100" fill="#e7d8c7"/><circle cx="60" cy="50" r="35" fill="#bf7541"/>'};
      const theme={...THEMES.automne,nom:'Automne fictif',fond:'dessin',bandeau:['dessin'],colonne:['dessin']};
      Store.set('themes',{packs:{essai:{nom:'Essai',illustrations:{dessin},themes:{automne:theme}}}});
      const p=Store.get('prefs');p.themeAuto=false;p.theme='essai/automne';Store.set('prefs',p);appliquerTheme();
    }""")
    await page.wait_for_timeout(500)  # capturer après le dépliage, et non pendant son fondu
    await page.screenshot(path=str(SORTIES / f"assistant-bulle-theme-{tag}.png"))
    await page.evaluate("ModeLeger.regler(true)")
    assert await page.locator("#panneau-assistant").evaluate("e=>getComputedStyle(e).backdropFilter==='none'")
    await page.evaluate("const p=Store.get('prefs');p.projectionContrastee=true;Store.set('prefs',p);appliquerTheme()")
    assert await page.locator("#panneau-assistant").evaluate("e=>getComputedStyle(e).borderLeftWidth==='2px'")
    await page.screenshot(path=str(SORTIES / f"assistant-bulle-contraste-{tag}.png"))
    await page.emulate_media(reduced_motion="reduce")
    await page.keyboard.press("Escape")
    await page.keyboard.press("Enter")
    assert await page.evaluate("Mouv.reduit() && document.activeElement.id==='assistantRecherche'")


async def verifier_le_clic_ailleurs(page, w, h, remp, erreurs, contexte):
    """Vérifie qu'un clic ailleurs replie même une bulle gardée ouverte."""
    # Un clic ailleurs replie même une bulle gardée ouverte.
    await page.mouse.click(w - 200, h - 120)
    assert await page.locator("#panneau-assistant").count() == 0
    if not remp:
        # Au survol d'un autre écran que la Journée : les tutoriels de cet écran, même si les conseils étaient choisis.
        await page.evaluate("Tableau.ouvrir('blanc')")
        await page.wait_for_timeout(500)
        await page.evaluate("Assistant.onglet='conseils';Assistant.filtre='tout';Assistant.recherche='minuteur'")
        await page.locator("#assistantPoignee").hover()
        await page.wait_for_timeout(500)
        assert await page.evaluate(
            "[Assistant.onglet,Assistant.filtre,Assistant.recherche,document.querySelector('#assistantRecherche').value]"
        ) == ["apprendre", "contexte", "", ""], await page.evaluate(
            "[Assistant.onglet,Assistant.filtre,Assistant.recherche]"
        )
        assert "pour cet écran" in await page.locator("#assistantNombreTexte").inner_text()
        assert await page.locator("#assistantGuides .assistantGuide").count() > 0
        await page.keyboard.press("Escape")
        await page.mouse.move(w - 200, h - 120)
        await page.wait_for_timeout(750)
        # Juste après l'action d'un conseil, la bulle revient aux conseils (conseil suivant).
        await page.evaluate("Assistant.onglet='conseils';Assistant.suiteConseils=true")
        await page.locator("#assistantPoignee").hover()
        await page.wait_for_timeout(500)
        assert await page.evaluate("[Assistant.onglet,Assistant.suiteConseils]") == ["conseils", False]
        await page.keyboard.press("Escape")
        await page.mouse.move(w - 200, h - 120)
        await page.wait_for_timeout(750)
        # Sur la Journée, le dernier onglet choisi reste.
        await page.evaluate("afficherVue('journee')")
        await page.wait_for_timeout(400)
        await page.evaluate("Assistant.onglet='conseils'")
        await page.locator("#assistantPoignee").hover()
        await page.wait_for_timeout(500)
        assert await page.evaluate("Assistant.onglet") == "conseils"
        await page.keyboard.press("Escape")
    assert not erreurs, erreurs
    await contexte.close()


async def verifier(navigateur, w, h, remp=False):
    """Ouvre la page à une taille d'écran donnée et déroule les vérifications de la bulle de l'assistant."""
    contexte = await navigateur.new_context(viewport={"width": w, "height": h})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await page.goto((url("Glacis - Remplaçant.html", "remplacant") if remp else url()) + "?t=2026-11-09T10:20")
    tag, boite = await verifier_la_languette(page, w, remp, h)
    await verifier_la_jonction_robot_bulle(page, boite, tag, w, h)
    await verifier_l_approche_et_le_clic(page, w, h, tag)
    await verifier_le_clic_ailleurs(page, w, h, remp, erreurs, contexte)


async def tactile(navigateur):
    """Vérifie le comportement de la bulle de l'assistant sur un écran tactile."""
    contexte = await navigateur.new_context(
        viewport={"width": 1366, "height": 768}, has_touch=True, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await page.goto(url())
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.locator("#btnStart").tap()
    await page.wait_for_timeout(800)
    await page.locator("#assistantPoignee").tap()
    assert await page.locator("#panneau-assistant").count() == 1
    await page.locator("#assistantReplier").tap()
    assert await page.locator("#panneau-assistant").count() == 0
    await contexte.close()


async def main():
    """Lance le navigateur, vérifie la bulle aux deux tailles d'écran puis au toucher."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for w, h in [(1366, 768), (1920, 1080)]:
            for remp in [False]:
                await verifier(navigateur, w, h, remp)
        await tactile(navigateur)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
