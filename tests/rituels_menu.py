"""Menu des séances : fichier réel, suppression directe, clavier, animation et inversion."""

import asyncio
from playwright.async_api import async_playwright, expect
from commun import url, lancer, SORTIES


async def ouvrir_le_menu_des_rituels(page, remp, reduit):
    """Ouvre le menu des Rituels et vérifie son état vide, sa fermeture par clic extérieur et par Échap."""
    await page.click("#btnStart")
    await page.wait_for_selector("#start.hidden", state="attached")
    await page.evaluate("""async()=>{
      Store.dir=await navigator.storage.getDirectory();Store.memoire.eleves={liste:['Alice','Bruno'],niveaux:['CP'],horsTirage:[]};
      const p=Store.get('prefs');p.themeAuto=false;p.theme='glacis';p.rituelSeances=[];Store.set('prefs',p);appliquerTheme();
      ritRegler(r=>{r.niveau='CP';r.onglet='calcul';r.optionsRepliees=false;});afficherVue('rit');Rituels.rendre();
      window._cartes=JSON.stringify(RitCartes.etatSerie.cartes);
    }""")
    assert await page.locator(".rituelReglagesReplier").inner_text() == ""
    assert await page.evaluate("""()=>{
      const r=['[data-onglet-rituel="pb"]','#boutonMenuSeances','#seancesSauver','#engrenageRituels'].map(s=>$(s).getBoundingClientRect());
      return Math.max(...r.map(x=>x.y+x.height/2))-Math.min(...r.map(x=>x.y+x.height/2))<3 && document.documentElement.scrollWidth<=innerWidth+1;
    }""")
    # État vide utile, fermeture par clic extérieur et touche Échap.
    await page.click("#boutonMenuSeances")
    await expect(page.locator("#rsSeances")).to_be_visible()
    assert "Aucune séance" in await page.locator("#rsSeances").inner_text()
    await page.click(".rituelReglagesCadre", position={"x": 3, "y": 3})
    await page.wait_for_function("!$('#rsSeances').matches(':popover-open')")
    await page.click("#seancesSauver")
    await page.fill("#seanceNomChamp", "Lundi · calcul mental")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("RitSeances.liste().length===1")
    await page.click("#seancesSauver")
    await page.fill("#seanceNomChamp", "Mardi · les nombres")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("RitSeances.liste().length===2")
    await page.click("#boutonMenuSeances")
    await expect(page.locator("#rsSeances [data-ouvrir-seance]")).to_have_count(2)
    assert await page.locator("#seancesSauver").inner_text() == ""
    assert await page.locator("#rsSeances [data-supprimer-seance]").count() == 2
    await page.wait_for_function("!$('#rsSeances').getAnimations().length")
    await page.evaluate("document.querySelectorAll('.toast').forEach(x=>x.remove())")
    await page.screenshot(path=str(SORTIES / f"menu-seances-{remp}-{reduit}.png"))
    await page.keyboard.press("Escape")
    await page.wait_for_function(
        "document.activeElement===$('#boutonMenuSeances') && !$('#rsSeances').matches(':popover-open')"
    )


async def verifier_le_clavier_dans_le_menu(page):
    """Vérifie que le clavier reste dans les commandes du menu, sans révéler les réponses derrière."""
    # Le clavier reste dans les commandes du menu, sans révéler les réponses derrière.
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    assert await page.evaluate("document.activeElement.hasAttribute('data-modifier-seance')")
    await page.keyboard.press("Home")
    assert await page.evaluate("document.activeElement.hasAttribute('data-ouvrir-seance')")
    await page.keyboard.press("Space")
    await page.wait_for_function(
        "!$('#rsSeances').matches(':popover-open') && !document.querySelector('.fondDeDialogue')"
    )
    await page.wait_for_function("JSON.stringify(RitCartes.etatSerie.cartes)===_cartes")
    assert await page.evaluate("RitCartes.etatSerie.vus.size===0")
    # Suppression annulée : les boutons et le fichier sont encore présents.
    await page.click("#boutonMenuSeances")
    await page.locator("[data-supprimer-seance]").first.click()
    await expect(page.locator(".fondDeDialogue")).to_be_visible()
    await page.click(".fondDeDialogue [data-annuler]")
    assert await page.evaluate("RitSeances.liste().length===2")
    assert await page.evaluate("async()=>!!await Store.lire(RitSeances.chemin(RitSeances.liste()[0].fichier))")
    # Suppression validée depuis le menu : fichier supprimé et liste actualisée.
    await page.evaluate("window._fichier=RitSeances.liste()[0].fichier")
    await page.click("#boutonMenuSeances")
    await page.locator("[data-supprimer-seance]").first.click()
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("RitSeances.liste().length===1")
    await page.wait_for_function("$('#rsSeances').matches(':popover-open')")
    assert await page.locator("#rsSeances [data-ouvrir-seance]").count() == 1
    assert await page.evaluate("async()=>await Store.lire(RitSeances.chemin(_fichier))===null")
    await page.keyboard.press("Escape")
    # Le menu reste borné même avec une grande liste ; la suppression ne masque pas l'édition.
    await page.evaluate(
        "()=>{RitSeances.ecrireListe(Array.from({length:18},(_,i)=>({id:'r'+i,nom:'Séance de révision '+i,couleur:PAGES_COUL[i%8],niveau:'CP',periode:3})));RitSeances.rendre()}"
    )
    await page.click("#boutonMenuSeances")
    assert await page.evaluate(
        "()=>{const z=$('#rsSeances'),r=z.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&z.scrollHeight>z.clientHeight;}"
    )
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("End")
    assert await page.evaluate("document.activeElement.hasAttribute('data-supprimer-seance')")
    await page.keyboard.press("Escape")


async def verifier_les_hauteurs_intermediaires(page, reduit):
    """Vérifie qu'à des hauteurs intermédiaires le repli déplace réellement le contenu."""
    # Mesurer des hauteurs intermédiaires : le repli déplace réellement le contenu.
    avant = await page.locator(".rituelReglagesCorps").evaluate("e=>e.getBoundingClientRect().height")
    if reduit:
        await page.locator(".rituelReglagesReplier").dispatch_event("click")
        await expect(page.locator("#ritReglages")).to_be_hidden()
        assert await page.locator(".rituelReglagesCorps").evaluate("e=>e.getAnimations().length") == 0
    else:
        # Mesurer à mi-parcours sans dépendre du délai de rendu du navigateur.
        inter = await page.evaluate("""()=>{
          $('.rituelReglagesReplier').click();const c=$('.rituelReglagesCorps'),a=c.getAnimations()[0];
          if(!a)throw new Error('Animation de repli absente');
          a.pause();a.currentTime=a.effect.getTiming().duration/2;
          const h=c.getBoundingClientRect().height;a.play();return h;
        }""")
        assert 0 < inter < avant, (inter, avant)
        await expect(page.locator("#ritReglages")).to_be_hidden()
    if reduit:
        await page.locator(".rituelReglagesReplier").dispatch_event("click")
    else:
        # Le dernier état animé doit avoir exactement la même géométrie que l'état naturel.
        fin = await page.evaluate("""async()=>{
          $('.rituelReglagesReplier').click();const c=$('.rituelReglagesCorps'),k=$('.rituelReglagesCadre'),b=$('#ritReglages'),a=c.getAnimations()[0];
          a.pause();a.currentTime=a.effect.getTiming().duration;
          const avant={cadre:k.getBoundingClientRect().height,barre:b.getBoundingClientRect().height,y:b.getBoundingClientRect().y};
          const fini=a.finished;a.finish();await fini;await new Promise(requestAnimationFrame);
          return {avant,apres:{cadre:k.getBoundingClientRect().height,barre:b.getBoundingClientRect().height,y:b.getBoundingClientRect().y},ombre:getComputedStyle(b).boxShadow};
        }""")
        assert max(abs(fin["avant"][k] - fin["apres"][k]) for k in ["cadre", "barre", "y"]) < 0.5, fin
        assert fin["ombre"] == "none", fin
    await expect(page.locator("#ritReglages")).to_be_visible()
    await page.wait_for_function("!document.querySelector('.rituelReglagesCorps').getAnimations().length")


async def verifier_l_inversion_rapide(page, erreurs, contexte):
    """Vérifie qu'inverser vite la direction puis terminer ouvert ne laisse aucune hauteur bloquée."""
    # Inverser rapidement la direction puis terminer ouvert ne laisse aucune hauteur bloquée.
    await page.locator(".rituelReglagesReplier").dispatch_event("click")
    await page.wait_for_timeout(45)
    await page.locator(".rituelReglagesReplier").dispatch_event("click")
    await page.wait_for_function("!document.querySelector('.rituelReglagesCorps').getAnimations().length")
    await expect(page.locator("#ritReglages")).to_be_visible()
    assert await page.evaluate("!$('#ritReglages').inert && JSON.stringify(RitCartes.etatSerie.cartes)===_cartes")
    await page.mouse.move(2, 700)
    await page.wait_for_timeout(500)
    await expect(page.locator("#ritReglages")).to_be_visible()
    assert not erreurs, erreurs
    await contexte.close()


async def parcours(navigateur, remp, reduit):
    """Ouvre la page à une taille d'écran donnée et vérifie le menu des Rituels et son animation."""
    contexte = await navigateur.new_context(
        viewport={"width": 1366 if reduit else 1920, "height": 768 if reduit else 1080},
        reduced_motion="reduce" if reduit else "no-preference",
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(
        url("Glacis - Remplaçant.html" if remp else "Glacis.html", dossier="remplacant" if remp else "")
        + "?t=2026-11-05T10:20"
    )
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await ouvrir_le_menu_des_rituels(page, remp, reduit)
    await verifier_le_clavier_dans_le_menu(page)
    await verifier_les_hauteurs_intermediaires(page, reduit)
    await verifier_l_inversion_rapide(page, erreurs, contexte)


async def main():
    """Lance le navigateur et vérifie le menu des Rituels avec et sans animation réduite."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for remp in [False]:
            for reduit in [False, True]:
                await parcours(navigateur, remp, reduit)
                print(f"Menu et animation {remp=} {reduit=}: oui", flush=True)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
