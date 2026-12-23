"""Regroupement, migration, même nombre et date indépendante du rituel courant."""

import asyncio
from playwright.async_api import async_playwright, expect
from commun import url, lancer, SORTIES


async def check(page, expression, message):
    assert await page.evaluate(expression), message


async def controler_masques_des_rituels(page):
    """Ancienne entrée et masques : la partie auparavant visible du regroupement est conservée."""
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.wait_for_selector("#start.hidden", state="attached")
    # Ancienne entrée et masques : conserver la partie auparavant visible du regroupement.
    await page.evaluate("""() => {
      const p=Store.get('prefs');p.rituelsMasques=['calcul','nombre'];Store.set('prefs',p);
      ritRegler(r=>{delete r.regroupementV1;r.onglet='fluence';r.niveau='CP';});
      afficherVue('rit');Rituels.rendre();
    }""")
    await check(
        page,
        "RITUELS.map(x=>x.id).join(',')==='calcul,flash,nombre,lecture,mot,pb'",
        "six entrées (Mon rituel de Maths et de Français retirés)",
    )
    await check(
        page,
        "ritPrefs().onglet==='calcul' && $('#rcFormat').value==='fluence' && !$('#progressionMode')",
        "migration fluence et contrôles adaptés",
    )
    await check(
        page,
        "!Store.get('prefs').rituelsMasques.includes('calcul') && !Store.get('prefs').rituelsMasques.includes('nombre')",
        "migration masques partiels",
    )
    await page.evaluate(
        "const pm=Store.get('prefs');pm.rituelsMasques=['calcul','fluence','nombre','fleur'];Store.set('prefs',pm);ritRegler(r=>delete r.regroupementV1);RitOrganisation.migrer();"
    )
    await check(
        page,
        "Store.get('prefs').rituelsMasques.includes('calcul') && Store.get('prefs').rituelsMasques.includes('nombre')",
        "groupes entièrement masqués conservés",
    )
    await page.evaluate("const pr=Store.get('prefs');pr.rituelsMasques=[];Store.set('prefs',pr);Rituels.rendre();")
    assert (
        await page.locator(
            '.ongletSegmente[data-onglet-rituel="fluence"],.ongletSegmente[data-onglet-rituel="fleur"],.ongletSegmente[data-onglet-rituel="date"]'
        ).count()
        == 0
    )
    # Retrouver exactement la série entre les deux activités de Calcul mental.
    await page.evaluate("RitMemo.verrouiller('fluence',true);window.flu=JSON.stringify(RitCartes.etatSerie.cartes)")
    await page.select_option("#rcFormat", "calcul")
    await check(page, "!!$('#progressionMode') && !!$('.progressionFiche')", "calcul réfléchi disponible")
    await page.select_option("#rcFormat", "fluence")
    await check(
        page, "JSON.stringify(RitCartes.etatSerie.cartes)===window.flu && !!RitMemo.verrou('fluence')", "fluence gardée"
    )


async def controler_rituel_de_la_date(remp, largeur, page):
    """Date : même série, même chronomètre, mêmes réponses ; clavier et niveau locaux au dialogue."""
    # Date : même série/chronomètre/réponses derrière ; clavier et niveau locaux au dialogue.
    await page.select_option("#rituelFluenceDuree", "60")
    await page.click("#rituelCartesChronoDemarrer")
    await page.evaluate("window.serie=RitCartes.etatSerie;window.fin=RitCartes.etatSerie.chrono.fin;")
    await page.evaluate("AccesRapides.ouvrir()")
    await page.click("#date")
    await expect(page.locator(".rituelDateActivites")).to_be_visible()
    await page.keyboard.press("PageDown")
    await check(
        page,
        "document.querySelectorAll('.rituelDateCarte.carteVue').length===1 && RitCartes.etatSerie===window.serie && RitCartes.etatSerie.chrono.fin===window.fin && RitCartes.etatSerie.vus.size===0",
        "date indépendante du rituel",
    )
    await page.select_option("#rituelDateNiveau", "CM1")
    await check(
        page,
        "ritNiveau()==='CP' && document.querySelectorAll('.rituelDateCarte').length>0",
        "niveau de date indépendant",
    )
    await page.screenshot(path=str(SORTIES / f"organisation-date-{largeur}-{remp}.png"))
    await page.keyboard.press("Escape")
    await expect(page.locator(".rituelDateActivites")).to_have_count(0)
    await check(page, "$('#date').getAttribute('aria-expanded')==='false'", "fermeture date")
    await page.evaluate("AccesRapides.ouvrir()")
    await page.locator("#date").focus()
    await page.keyboard.press("Enter")
    await page.click("#rituelDateCalendrier")
    await expect(page.locator("#panneau-calendrier")).to_be_visible()
    await check(
        page,
        "!document.querySelector('.fondDeDialogue') && RitCartes.etatSerie===window.serie",
        "calendrier depuis les activités de date",
    )
    await page.evaluate("Panneaux.fermer('calendrier')")
    await page.click("#rituelCartesChronoDemarrer")


async def controler_migration_de_la_fleur(page):
    """Migration de l'ancienne fleur : deux présentations d'un même nombre."""
    # Migration de l'ancienne fleur, deux présentations d'un même nombre.
    await page.evaluate("ritRegler(r=>r.onglet='fleur');Rituels.rendre();")
    await check(page, "ritPrefs().onglet==='nombre' && $('#reVue').value==='fleur'", "migration fleur")
    await page.evaluate("window.nombre=RitFleur.x.n")
    await page.select_option("#reVue", "cartes")
    await check(page, "RitNombre.n===window.nombre", "même nombre en cartes")
    await page.evaluate("RitMemo.verrouiller('nombre',true)")
    await page.select_option("#reVue", "fleur")
    await check(page, "RitFleur.x.n===window.nombre && !!RitMemo.verrou('fleur')", "verrou commun aux vues")
    await page.keyboard.press("PageDown")
    await check(page, "RitFleur.vus.size===1", "télécommande sur la fleur")
    # Déverrouiller, choisir un nombre et conserver les réglages Vue/Période après rechargement.
    await page.evaluate("RitMemo.verrouiller('fleur',false);Rituels.rendre();")
    await page.select_option("#fleurSource", "choisi")
    await page.fill("#fleurValeur", "8")
    await page.locator("#fleurValeur").press("Tab")
    await check(
        page,
        "!!$('#reVue') && !$('#rpPeriode') && RitFleur.x.n===8",
        "réglages de fleur restent dans Explorer (sans choix de période)",
    )
    await page.select_option("#reVue", "cartes")
    await check(page, "RitNombre.n===8 && $('#nombreValeur').value==='8'", "nombre choisi partagé")
    await page.select_option("#nombreSource", "jours")
    await check(page, "RitNombre.n===Calendrier.rang(maintenant())", "jours d’école en cartes")
    await page.select_option("#reVue", "fleur")
    await check(
        page,
        "$('#fleurSource').value==='jours' && RitFleur.x.n===Calendrier.rang(maintenant())",
        "jours d’école en fleur",
    )
    await page.select_option("#reVue", "cartes")
    await page.select_option("#nombreSource", "choisi")
    await page.fill("#nombreValeur", "8")
    await page.locator("#nombreValeur").press("Tab")
    await page.evaluate("window.__sansImpression=true")
    await page.click("#rcImp")
    await page.click(".fondDeDialogue [data-ok]")
    await check(page, "ritImprimer.dernier.body.textContent.includes('8')", "impression cartes")
    await page.select_option("#reVue", "fleur")
    await page.click("#flImp")
    await page.click(".fondDeDialogue [data-ok]")
    await check(page, "!!ritImprimer.dernier.querySelector('.fleurImprimee')", "impression fleur")


async def controler_rechargement_d_explorer(remp, largeur, contexte, page, erreurs):
    """Rechargement d'Explorer ; Flash n'est pas imposé au CM mais son activation est mémorisée."""
    await page.reload()
    await page.click("#btnStart")
    await page.wait_for_selector("#start.hidden", state="attached")
    await page.evaluate("afficherVue('rit');Rituels.rendre();")
    await check(page, "$('#reVue').value==='fleur' && RitFleur.x.n===8", "rechargement Explorer")
    # Flash n'est pas imposé au CM, mais son activation est mémorisée pour ce niveau.
    await page.evaluate("Rituels.changerNiveau('CM1')")
    await check(page, "!document.querySelector('.ongletSegmente[data-onglet-rituel=flash]')", "Flash facultatif au CM")
    await page.click("#engrenageRituels")
    await page.check('[data-rituel-visible="flash"]')
    await page.click(".fondDeDialogue [data-ok]")
    await check(page, "!!document.querySelector('.ongletSegmente[data-onglet-rituel=flash]')", "activation Flash au CM")
    await page.evaluate("Rituels.changerNiveau('CP')")
    await check(page, "!!document.querySelector('.ongletSegmente[data-onglet-rituel=flash]')", "Flash conservé au CP")
    await page.evaluate(
        "document.querySelectorAll('.toast').forEach(x=>x.remove());const p=Store.get('prefs');p.themeAuto=false;p.theme='glacis';Store.set('prefs',p);appliquerTheme();"
    )
    await page.screenshot(path=str(SORTIES / f"organisation-explorer-{largeur}-{remp}.png"))
    await check(page, "document.documentElement.scrollWidth<=innerWidth+1", "largeur globale")
    assert not erreurs, erreurs
    await contexte.close()


async def parcours(navigateur, remp, largeur):
    """Vérifie l'organisation des rituels pour une largeur d'écran (édition remplaçant au choix)."""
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
    await controler_masques_des_rituels(page)
    await controler_rituel_de_la_date(remp, largeur, page)
    await controler_migration_de_la_fleur(page)
    await controler_rechargement_d_explorer(remp, largeur, contexte, page, erreurs)


async def main():
    """Lance le navigateur et vérifie l'organisation des rituels."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for remp in [False]:
            for largeur in [1366, 1920]:
                await parcours(navigateur, remp, largeur)
                print(f"organisation {remp=} {largeur=} : oui", flush=True)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
