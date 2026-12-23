"""Préparer › outils (graphisme, conjugaison, horloges, plan de classe) : une capture par outil ; conjugaison avec tous
les temps et le corrigé, puis table de conjugaison écrite dans conj.txt pour relire le moteur ; plan de classe : placement
automatique de 22 élèves fictifs, impression du plan et des étiquettes, plan enregistré ; bandes de graphisme en demi-page.
Échec sur une erreur de la page."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ADRESSE = url()


async def main():
    """Lance le navigateur et passe en revue les outils de Préparer, avec une capture par outil."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(ADRESSE + "?t=2026-11-05T17:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate(
            "document.querySelectorAll('.toast').forEach(t=>t.remove()); window.__sansImpression = true"
        )
        await page.click('.boutonLateral[data-act="preparer"]')
        await page.wait_for_timeout(500)
        await page.screenshot(path="0_journee.png")
        for k in ["graphisme", "conjugaison", "horloges", "plan"]:
            await page.click(f'[data-outil-preparer="{k}"]')
            await page.wait_for_timeout(1200)
            await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
            await page.screenshot(path=f"{k}.png")
        # conjugaison : tous temps + exos
        await page.click('[data-outil-preparer="conjugaison"]')
        await page.wait_for_timeout(500)
        await page.evaluate(
            "GenConjug.regler(x => { x.temps = Object.keys(CJ_TEMPS); x.verbes = ['être','avoir','aller','commencer','manger','appeler','jeter','acheter','lever','préférer','nettoyer','payer','crier','finir','faire','venir']; x.exercices = {completer:10, tableau:4, transformer:3, identifier:4}; })"
        )
        await page.wait_for_timeout(500)
        await page.click("#cgVoirC")
        await page.wait_for_timeout(500)
        await page.locator("#conjugaisonZone").screenshot(path="conj_cor.png")
        # tables de conjugaison pour vérifier le moteur
        conjugaisons = await page.evaluate(
            """() => { const out = []; for (const v of ['commencer','manger','appeler','jeter','acheter','lever','préférer','nettoyer','payer','crier','finir','aller','venir']) for (const t of ['present','imparfait','futur','pc','ps','cond','imperatif']) { const l = []; for (let p=0;p<6;p++){ const f = Conjug.forme(v,t,{personne:p,genre:p===2||p===5?'m':'?'}); if (f) l.push(f.mot + (f.alt ? '/'+f.alt : '')); } out.push(v+' '+t+': '+l.join(', ')); } return out.join('\\n'); }"""
        )
        open("conj.txt", "w").write(conjugaisons)
        # plan : placement auto
        await page.click('[data-outil-preparer="plan"]')
        await page.wait_for_timeout(600)
        await page.evaluate(
            "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David','Emma','Farid','Gaspard','Hugo','Inès','Jade','Kylian','Lina','Malo','Nora','Oscar','Paul','Rose','Samy','Théo','Ulysse','Victor','Yasmine'], horsTirage:[]}); Plan.modifier(q => { q.regles = [{type:'separer', a:'Bruno', b:'Hugo', force:'obligatoire'}, {type:'zone', a:'Lina', zone:'devant', force:'obligatoire'}, {type:'ensemble', a:'Rose', b:'Emma', force:'souhaitee'}]; })"
        )
        await page.click("#planPlacementAutomatique")
        await page.wait_for_timeout(2500)
        print(
            "placés:",
            await page.evaluate("Plan.places(Plan.courant()).filter(s=>s.nom).length"),
            "| toast:",
            await page.evaluate("[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' / ')"),
        )
        await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
        await page.screenshot(path="plan_auto.png")
        await page.evaluate("Plan.imprimer(); Plan.etiquettes()")
        print("stockage plans:", await page.evaluate("Store.get('plans').plans.length"))
        # bandes graphisme
        await page.click('[data-outil-preparer="graphisme"]')
        await page.wait_for_timeout(500)
        await page.evaluate("GenGraphisme.regler(x => { x.format = 'demi'; x.lignage='mat1.5'; })")
        await page.wait_for_timeout(500)
        await page.locator("#graphismeZone").screenshot(path="gr_bandes.png")
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
