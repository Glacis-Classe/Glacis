"""Assistant : sonde unique, pastille du robot, point du jour, conseils tous masquables et tous visibles, écrans reconnus."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES

PLAN = [
    {"debut": "08:30", "fin": "09:30", "titre": "Lecture", "type": "francais", "icone": "livre"},
    {"debut": "09:30", "fin": "11:30", "titre": "Nombres", "type": "maths", "icone": "nombres"},
    {
        "debut": "13:30",
        "fin": "16:30",
        "titre": "Sport",
        "type": "eps",
        "icone": "eps",
        "lieu": "Gymnase",
        "intervenant": "Animateur sportif",
    },
]


async def heure(page, annee, mois, j, h, minute):
    """« maintenant() » suit l'horloge de la page à partir de ?t= : on avance l'horloge de l'écart voulu."""
    millisecondes = await page.evaluate(
        f"Date.now() + (new Date({annee},{mois},{j},{h},{minute}).getTime() - maintenant().getTime())"
    )
    await page.clock.set_fixed_time(millisecondes / 1000)
    assert await page.evaluate("texteDeLaDate(maintenant())") == f"{annee}-{mois + 1:02d}-{j:02d}"


async def conseils(page):
    """Ouvre l'onglet Conseils de l'assistant (s'il ne l'est pas) et l'actualise."""
    if not await page.locator("#panneau-assistant").count():
        await page.evaluate("Assistant.onglet='conseils'; Assistant.ouvrir()")
    if await page.evaluate("Assistant.onglet") != "conseils":
        await page.locator("[data-as-onglet=conseils]").click()
    await page.locator("#assistantActualiser").click()
    await page.wait_for_function("document.querySelector('#assistantConseils')?.getAttribute('aria-busy') === 'false'")


async def controler_pastille_sans_dossier(page):
    """Sans dossier, la pastille signale le dossier à relier ; le robot reste sans texte."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.locator("#btnStart").click()
    await page.wait_for_timeout(900)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(x=>x.remove())")
    # Sans dossier : la pastille signale le dossier à relier ; le robot reste sans texte.
    await page.evaluate("Assistant.signaler()")
    await page.wait_for_function("document.querySelector('#assistantPoignee').dataset.signal === '1'")
    assert await page.locator("#assistantPoignee").text_content() == ""
    assert "1 conseil" in await page.locator("#assistantPoignee").get_attribute("aria-label")
    await page.evaluate("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    await page.evaluate(
        """plan => {
              Store.set('eleves', {liste:['Alice','Bruno','Chloé'], horsTirage:[]});
              Store.set('edt', {jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j=>[j,structuredClone(plan)])), source:'xlsx'});
              Store.set('cj', {jours:{},imports:{},bilans:{}});
              Store.set('cantine', {habitudes:{lundi:['Alice','Bruno']}, inscriptions:{}});
              Store.set(Store.cleJour(), {date:texteDeLaDate(maintenant()),absents:[],deroule:{journal:[]}});
              Store.set('rappels', {liste:[]}); toutRafraichir();
            }""",
        PLAN,
    )

    # Sonde : écran, moment, classe et état du jour, sans prénom.
    sonde = await page.evaluate("Assistant.sonde()")
    assert sonde["ecran"]["cle"] == "journee" and sonde["moment"] == "classe", sonde
    assert sonde["edt"]["activite"]["titre"] == "Lecture" and sonde["edt"]["ensuite"]["titre"] == "Nombres", sonde
    assert sonde["etat"]["inscrits"] == 3 and sonde["etat"]["appel"]["matin"] == {"valide": False, "absents": 0}, sonde
    assert sonde["jour"]["ailleurs"] == [
        {"titre": "Sport", "debut": "13:30", "lieu": "Gymnase", "intervenant": "Animateur sportif"}
    ], sonde
    await page.evaluate("basculerAbsent('Alice')")
    assert await page.evaluate("Assistant.sonde().etat.appel.matin.absents") == 1
    assert "Alice" not in await page.evaluate("JSON.stringify(Assistant.sonde())")


async def controler_point_du_jour_et_conseils(largeur, page):
    """Le point du jour est en tête des conseils : trois conseils visibles, puis tous."""
    # Point du jour en tête des conseils ; quatre conseils (dont une nouvelle version) : trois visibles, puis tous.
    await page.evaluate("MiseAJour.info={version:'99.0.0'}")
    await conseils(page)
    point = await page.locator("#assistantPointSection").inner_text()
    for attendu in [
        "Le point du jour",
        "En ce moment : Lecture",
        "Ensuite : Nombres",
        "Gymnase · Animateur sportif",
        "Appel : matin à valider, 1 absence déjà notée",
        "Cantine : pas encore faite",
    ]:
        assert attendu in point, (attendu, point)
    assert "Alice" not in await page.locator("#panneau-assistant").inner_text()
    regles = await page.evaluate("Assistant.liste.map(x=>x.regle)")
    assert set(regles) >= {"appel", "version", "edt-excel", "preparation"}, regles
    assert await page.locator(".assistantCarte").count() == 3
    await page.locator("#assistantTout").click()
    assert await page.locator(".assistantCarte").count() == len(regles)
    # Pastille : appel (90) et nouvelle version (55) ; ni l'Excel ni la préparation.
    assert await page.evaluate("document.querySelector('#assistantPoignee').dataset.signal") == "2"

    # « Masquer ce conseil » tient aussi pour la version et l'emploi du temps Excel.
    for regle in ["version", "edt-excel"]:
        await page.locator(f"[data-regle-conseil={regle}] [data-as-masque]").click()
        await page.locator("#assistantActualiser").click()
        await page.wait_for_function("document.querySelector('#assistantConseils').getAttribute('aria-busy')==='false'")
        assert await page.locator(f"[data-regle-conseil={regle}]").count() == 0, regle
    assert await page.evaluate("document.querySelector('#assistantPoignee').dataset.signal") == "1"
    await page.screenshot(path=str(SORTIES / f"assistant-sonde-{largeur}.png"))
    assert await page.locator("#panneau-assistant").evaluate(
        "p=>p.getBoundingClientRect().bottom <= innerHeight && p.getBoundingClientRect().right <= innerWidth"
    )

    # Appel validé : la pastille s'éteint, panneau fermé, par le calcul d'arrière-plan.
    await page.evaluate("Panneaux.fermer('assistant')")
    await page.evaluate(
        "const j=structuredClone(jour()), a=appelDe(j); a.matin.valide=new Date().toISOString(); ecrireAppel(maintenant(), a)"
    )
    await page.evaluate("Assistant.signaler()")
    # L'appel validé, c'est la cantine (liste habituelle du lundi) qui reste à valider.
    await page.wait_for_function("document.querySelector('#assistantPoignee').dataset.signal === '1'")
    assert await page.evaluate(
        "async () => Assistant.disponibles(Assistant.conseils(await Assistant.contexte(false))).filter(x=>x.priorite>=55).map(x=>x.regle)"
    ) == ["cantine"]
    await page.evaluate("Cantine.ecrire(Cantine.liste(), true); Assistant.signaler()")
    await page.wait_for_function("!('signal' in document.querySelector('#assistantPoignee').dataset)")
    assert await page.locator("#assistantPoignee").get_attribute("aria-label") == "Ouvrir l’assistant"


async def controler_pastille_allumee(page):
    """Pastille allumée : l'assistant s'ouvre sur l'onglet choisi et « Conseils » porte le nombre."""
    # Pastille allumée : l'assistant s'ouvre sur l'onglet choisi (aucune bascule), « Conseils » porte le nombre.
    await page.evaluate("basculerAbsent('Bruno')")
    await page.evaluate(
        "const j=structuredClone(jour()), a=appelDe(j); a.matin.valide=null; ecrireAppel(maintenant(), a); Assistant.signaler()"
    )
    await page.wait_for_function("document.querySelector('#assistantPoignee').dataset.signal === '1'")
    await page.evaluate("Assistant.onglet='apprendre'")
    await page.locator("#assistantPoignee").hover()
    await page.wait_for_timeout(500)
    assert await page.evaluate("Assistant.onglet") == "apprendre"
    assert await page.locator("[data-as-onglet=conseils]").inner_text() == "Conseils1"
    assert await page.locator("[data-as-onglet=conseils]").get_attribute("aria-label") == "Conseils, 1 à voir"
    await page.evaluate("Panneaux.fermer('assistant')")
    await page.mouse.move(900, 400)

    # Écrans reconnus (outil de Préparer, autonomie, site intégré).
    await page.evaluate("Preparer.ouvrir('graphisme')")
    contexte_aide = await page.evaluate("AideAssistant.contexte()")
    assert contexte_aide == {"cle": "preparer:graphisme", "nom": "Graphisme"}, contexte_aide
    # l'outil a son propre tutoriel (et plus ceux de « Ma journée »)
    assert await page.evaluate("AideAssistant.pourEcran().map(g=>g.id)") == ["prep-graphisme"]
    await page.evaluate("Preparer.ouvrir('jour')")
    assert await page.evaluate("AideAssistant.contexte().cle") == "preparer"
    await page.evaluate("afficherVue('auto')")
    assert await page.evaluate("AideAssistant.contexte().cle") == "auto"
    await page.evaluate("Sites.courant={nom:'Exemple',url:'https://exemple.invalid/'}; afficherVue('site')")
    assert await page.evaluate("AideAssistant.contexte()") == {"cle": "site", "nom": "Exemple"}
    await page.evaluate("Assistant.onglet='apprendre'; Assistant.filtre='contexte'; Assistant.ouvrir()")
    # depuis le 14 novembre 2026, un site affiché propose le tutoriel des sites
    assert await page.evaluate("AideAssistant.pourEcran().map(g=>g.id)") == ["sites"]
    assert "Créer un site" in await page.locator("#assistantGuides").inner_text()
    await page.evaluate("Panneaux.fermer('assistant'); Sites.courant=null; afficherVue('journee')")

    # Après la classe, puis un jour sans classe : le point du jour suit le moment.
    await heure(page, 2026, 10, 9, 17, 0)
    assert await page.evaluate("Assistant.sonde().moment") == "apres"
    await heure(page, 2026, 10, 11, 10, 0)
    sonde = await page.evaluate("Assistant.sonde()")
    assert sonde["moment"] == "sansClasse" and sonde["jour"]["date"] == "2026-11-12" and "etat" not in sonde, sonde
    await conseils(page)
    assert "Prochain jour de classe : jeudi 12 novembre" in await page.locator("#assistantPointSection").inner_text()
    await page.evaluate("Panneaux.fermer('assistant')")


async def controler_remplacement_sans_appel(ctx, page, erreurs):
    """En remplacement, ni l'appel ni la cantine n'apparaissent dans la sonde ni dans le point du jour."""
    # Remplacement : ni appel ni cantine dans la sonde ni dans le point du jour.
    await heure(page, 2026, 10, 9, 10, 0)
    await page.evaluate("Remplacant.actif=true;document.body.classList.add('modeRemp')")
    assert "etat" not in await page.evaluate("Assistant.sonde()")
    await conseils(page)
    point = await page.locator("#assistantPointSection").inner_text()
    # depuis le 14 novembre 2026, la journée n'avance qu'à la validation : la lecture, vue à 9 h, est encore en cours
    assert (
        "En ce moment : Lecture" in point
        and "1 activité de retard" in point
        and "Appel" not in point
        and "Cantine" not in point
    ), point
    assert (
        "Valider « Lecture » ?" not in await page.locator("#assistantConseils").inner_text()
    )  # en remplacement : pas de carte du registre
    await page.evaluate("Deroule.valider()")
    await conseils(page)
    assert "En ce moment : Nombres" in await page.locator("#assistantPointSection").inner_text()
    assert not erreurs, erreurs
    await ctx.close()


async def main():
    """Lance le navigateur et joue la sonde de l'assistant aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for largeur, hauteur in [(1366, 768), (1920, 1080)]:
            ctx = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
            page = await ctx.new_page()
            erreurs = []
            page.on("pageerror", lambda e: erreurs.append(str(e)))
            page.on(
                "console",
                lambda message: (
                    erreurs.append("Console : " + message.text)
                    if message.type == "error" and "Failed to load resource" not in message.text
                    else None
                ),
            )
            await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
            await page.goto(url() + "?t=2026-11-09T09:00")
            await controler_pastille_sans_dossier(page)
            await controler_point_du_jour_et_conseils(largeur, page)
            await controler_pastille_allumee(page)
            await controler_remplacement_sans_appel(ctx, page, erreurs)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
