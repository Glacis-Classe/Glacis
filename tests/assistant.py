"""Assistant : faits fiables, vrais boutons, report volontaire, confidentialité, dossier, éditions et clavier."""

import asyncio
from datetime import datetime, timezone
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES

PLAN = [
    {"debut": "08:30", "fin": "09:30", "titre": "Lecture", "type": "francais", "icone": "livre"},
    {"debut": "09:30", "fin": "11:30", "titre": "Nombres", "type": "maths", "icone": "nombres"},
    {"debut": "13:30", "fin": "16:30", "titre": "Écriture", "type": "francais", "icone": "crayon"},
]


async def ouvrir(page):
    """Ouvre l'assistant sur l'onglet des conseils et attend que la liste soit prête."""
    await page.evaluate("Assistant.onglet='conseils'")
    await page.locator("#assistantPoignee").click()
    # au survol d'un autre écran que la Journée, la bulle montre les tutoriels de cet écran : revenir aux conseils comme un utilisateur
    if await page.evaluate("Assistant.onglet") != "conseils":
        await page.locator("[data-as-onglet=conseils]").click()
    await page.wait_for_function("document.querySelector('#assistantConseils')?.getAttribute('aria-busy') === 'false'")


async def verifier_sans_dossier_puis_prochain_jour(page):
    """Vérifie qu'aucune conclusion n'est tirée sans dossier, puis que le prochain jour respecte le calendrier (mercredi et 11 novembre exclus)."""
    # Sans dossier : aucune conclusion tirée des données par défaut.
    assert await page.locator("[data-regle-conseil=dossier]").count() == 1
    assert await page.locator(".assistantCarte").count() == 1
    await page.keyboard.press("Escape")
    assert await page.evaluate("document.activeElement.id") == "assistantPoignee"
    await page.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    await page.evaluate(
        """plan => {
      Store.set('eleves', {liste:['Alice','Bruno'], horsTirage:[]});
      Store.set('edt', {jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j=>[j,structuredClone(plan)]))});
      Store.set('cj', {jours:{},imports:{},bilans:{}});
      Store.set(Store.cleJour(), {date:texteDeLaDate(maintenant()),absents:[],deroule:{journal:[]}});
      Store.set('rappels', {liste:[]}); toutRafraichir();
    }""",
        PLAN,
    )
    await ouvrir(page)
    assert await page.locator("[data-regle-conseil=appel]").count() == 1
    assert await page.locator("[data-regle-conseil=bilan],[data-regle-conseil=reprises]").count() == 0
    assert await page.locator("[data-regle-conseil=preparation]").count() == 1
    # Le prochain jour respecte le calendrier (mercredi et 11 novembre exclus).
    assert await page.evaluate("Assistant.liste.find(x=>x.regle==='preparation').date") == "2026-11-10"
    await page.locator("[data-regle-conseil=appel] summary").click()
    assert "validation" in await page.locator("[data-regle-conseil=appel] details").inner_text()
    # Vrai parcours vers l'appel : pas de validation automatique.
    await page.evaluate("PanneauAppel.ouvrir(); Panneaux.devant(document.querySelector('#panneau-assistant'))")
    await page.locator("[data-regle-conseil=appel] .assistantAction").click()
    assert await page.locator("#panneau-assistant").count() == 0
    assert await page.evaluate("Appel.demi") is None
    await page.locator("#appelValider").click()
    await page.evaluate("Panneaux.fermer('appel')")
    await ouvrir(page)
    assert await page.locator("[data-regle-conseil=appel]").count() == 0
    # Reprise : uniquement un statut explicite correspondant encore à l'activité.
    await page.evaluate("""() => {
      const j=structuredClone(jour()); j.deroule.journal=[
        {i:0,titre:'Lecture',statut:'partiel',note:'Texte confidentiel Alice'},
        {i:1,titre:'Ancienne activité',statut:'nonfait'},
        {i:-1,titre:'Retirée',statut:'nonfait'}]; Store.set(Store.cleJour(),j);
    }""")
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("Assistant.liste.some(x=>x.regle==='reprises')")
    assert (await page.locator("[data-regle-conseil=reprises] h3").inner_text()).startswith("1 activité")
    texte = await page.locator("#panneau-assistant").inner_text()
    assert "Alice" not in texte and "confidentiel" not in texte
    await page.locator("[data-regle-conseil=reprises] [data-as-tard]").click()
    assert await page.locator("[data-regle-conseil=reprises]").count() == 0
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("document.querySelector('#assistantConseils').getAttribute('aria-busy')==='false'")
    assert await page.locator("[data-regle-conseil=reprises]").count() == 0
    await page.locator("#assistantRetablir").click()


async def verifier_conseil_repropose_et_report(page):
    """Vérifie que le délai expiré repropose le conseil sans attendre quinze minutes, et que « Reporter la suite… » montre d'abord où irait chaque reprise."""
    # Le délai expiré repropose le conseil, sans attendre quinze minutes réelles.
    await page.locator("[data-regle-conseil=reprises] [data-as-tard]").click()
    await page.evaluate(
        "Assistant.retenir(a=>{for(const k of Object.keys(a.plusTard)) a.plusTard[k]=maintenant().getTime()-1})"
    )
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("!!document.querySelector('[data-regle-conseil=reprises]')")
    await page.locator("[data-regle-conseil=reprises] [data-as-masque]").click()
    await page.keyboard.press("Escape")
    await ouvrir(page)
    assert await page.locator("[data-regle-conseil=reprises]").count() == 0
    await page.locator("#assistantRetablir").click()
    # Avec le registre d'actions : « Reporter la suite… » montre d'abord où irait chaque reprise ; refermée sans
    # accord, la fenêtre n'écrit rien. « Voir le bilan » ouvre le bilan existant, sans faire ni reporter une activité.
    avant = await page.evaluate("JSON.stringify([Store.get('cj').jours,jour().deroule.journal])")
    await page.locator("[data-regle-conseil=reprises] .assistantAction").click()
    await page.locator(".reportsGroupe").wait_for(state="visible")
    await page.locator(".fondDeDialogue [data-annuler]").click()
    await page.wait_for_function(
        "!Assistant._enCours && document.querySelector('#assistantConseils')?.getAttribute('aria-busy') === 'false'"
    )
    assert await page.evaluate("JSON.stringify([Store.get('cj').jours,jour().deroule.journal])") == avant
    await page.locator("[data-regle-conseil=reprises] [data-as-geste]").click()
    await page.locator("#apresClasseBilan").wait_for(state="visible")
    apres = await page.evaluate("JSON.stringify([Store.get('cj').jours,jour().deroule.journal])")
    assert apres == avant, (avant, apres)
    await ouvrir(page)
    # Activité déjà reportée : elle disparaît des reprises.
    await page.evaluate(
        "const j=structuredClone(jour()); j.deroule.journal[0].reporte={date:'2026-11-10',titre:'Lecture'};Store.set(Store.cleJour(),j)"
    )
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("!Assistant.liste.some(x=>x.regle==='reprises')")
    # Pièce jointe inexistante : vraie lecture du dossier, sans afficher son nom.
    await page.evaluate(
        """plan => {const p=structuredClone(plan);p[0].ressources=[{type:'doc',nom:'Document privé.pdf',chemin:'documents/journee/absent.pdf'}];CahierJournal.enregistrerJours({'2026-11-10':{plan:p,complet:true}},'Préparé dans Glacis')}""",
        PLAN,
    )
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("Assistant.liste.some(x=>x.regle==='documents')")
    await page.locator("[data-regle-conseil=documents] summary").click()
    assert "1 document introuvable" in await page.locator("[data-regle-conseil=documents]").inner_text()
    assert "privé" not in await page.locator("#panneau-assistant").inner_text()
    await page.evaluate(
        """async () => {const d=await Store.sousDossier(['documents','journee'],true);const h=await d.getFileHandle('absent.pdf',{create:true});const w=await h.createWritable();await w.write('test');await w.close()}"""
    )
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("!Assistant.liste.some(x=>x.regle==='documents')")


async def verifier_piece_jointe_du_jour(largeur, ctx, page, erreurs):
    """Vérifie la pièce jointe d'aujourd'hui, classe en cours : elle est vérifiée aussi et proposée avant le prochain jour."""
    # Pièce jointe d'aujourd'hui, classe en cours : vérifiée aussi, et proposée avant le prochain jour.
    await page.evaluate(
        """plan => {const p=structuredClone(plan);p[1].ressources=[{type:'doc',nom:'Support du jour.pdf',chemin:'documents/journee/manque-aujourdhui.pdf'}];CahierJournal.enregistrerJours({'2026-11-09':{plan:p,complet:true}},'Préparé dans Glacis')}""",
        PLAN,
    )
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("Assistant.liste.some(x=>x.regle==='documents' && x.date==='2026-11-09')")
    assert "aujourd’hui" in await page.locator("[data-regle-conseil=documents] h3").inner_text()
    await page.locator("[data-regle-conseil=documents] summary").click()
    assert "1 document introuvable" in await page.locator("[data-regle-conseil=documents]").inner_text()
    assert "Support" not in await page.locator("#panneau-assistant").inner_text()
    # Fin de journée : absence de bilan distincte des activités non faites.
    await page.clock.set_fixed_time(
        datetime.fromtimestamp((await page.evaluate("Date.now()+8*3600000")) / 1000, timezone.utc)
    )
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("Assistant.liste.some(x=>x.regle==='bilan')")
    assert (await page.locator("[data-regle-conseil=bilan] h3").inner_text()).startswith("2 activités")
    await page.locator("[data-regle-conseil=bilan] summary").click()
    assert "ne signifie pas" in await page.locator("[data-regle-conseil=bilan]").inner_text()
    # Classe finie : les pièces jointes d'aujourd'hui ne sont plus signalées.
    assert not await page.evaluate("Assistant.liste.some(x=>x.regle==='documents' && x.date==='2026-11-09')")
    assert await page.locator(".assistantCarte").count() <= 3
    # Tailles, thème décoré, mode léger, contraste, clavier, raccourcis inchangés.
    await page.evaluate(
        "document.body.classList.add('leger','projectionContrastee'); Store.set('prefs',{...Store.get('prefs'),theme:'novembre',themeAuto:false}); appliquerTheme()"
    )
    assert await page.locator("#panneau-assistant").evaluate(
        "p=>p.getBoundingClientRect().right <= innerWidth && p.getBoundingClientRect().bottom <= innerHeight"
    )
    assert await page.locator(".assistantCorps").evaluate("p=>p.scrollWidth <= p.clientWidth+1")
    await page.screenshot(path=str(SORTIES / f"assistant-{largeur}.png"))
    await page.keyboard.press("Escape")
    assert await page.evaluate("document.activeElement.id") == "assistantPoignee"
    await ouvrir(page)
    await page.evaluate("afficherVue('rit')")
    assert await page.locator("#panneau-assistant").count() == 1
    await page.evaluate("Panneaux.fermer('assistant')")
    await ouvrir(page)
    await page.evaluate("Remplacant.actif=true;document.body.classList.add('modeRemp')")
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("Assistant.liste.every(x=>x.regle==='rappels')")
    assert await page.locator("[data-regle-conseil=preparation],[data-regle-conseil=reprises]").count() == 0
    assert not erreurs, erreurs
    await ctx.close()


async def verifier(navigateur, nom, dossier, largeur):
    """Vérifie l'assistant : sans dossier de classe (aucune conclusion tirée des données par défaut), puis avec une classe : prochain jour, conseils, report de la suite et pièce jointe d'aujourd'hui."""
    ctx = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await ctx.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await page.goto(url(nom, dossier) + "?t=2026-11-09T09:00")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.locator("#btnStart").click()
    await page.wait_for_timeout(900)
    await page.evaluate(
        "document.querySelectorAll('.fondDeDialogue,.remplacantBulle').forEach(x=>x.remove()); Panneaux.fermer('remp')"
    )
    await ouvrir(page)
    if dossier:
        assert (
            await page.locator(
                "[data-regle-conseil=appel],[data-regle-conseil=reprises],[data-regle-conseil=bilan],[data-regle-conseil=preparation]"
            ).count()
            == 0
        )
        assert "remplacement" in await page.locator("#assistantConseils").inner_text()
        await page.keyboard.press("Escape")
        assert await page.locator("#panneau-assistant").count() == 0
        await ctx.close()
        return

    await verifier_sans_dossier_puis_prochain_jour(page)
    await verifier_conseil_repropose_et_report(page)
    await verifier_piece_jointe_du_jour(largeur, ctx, page, erreurs)


async def main():
    """Joue le scénario de l'assistant aux deux largeurs d'écran et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for largeur in [1366, 1920]:
            for nom, dossier in [
                ("Glacis.html", "")
            ]:  # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
                await verifier(navigateur, nom, dossier, largeur)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
