"""Absences anticipées par demi-journée, registre opaque, statistiques et arrivée du jour prévu."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, relire, vaut, SORTIES


async def preparer_l_appel_prevu(largeur, navigateur):
    """Ouvre Glacis, prépare un appel et vérifie le panneau d'appel du jour."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.evaluate(
        "(async()=>{await Dossier.brancher(await navigator.storage.getDirectory());Store.set('eleves',{liste:['Alice','Bruno'],horsTirage:[],niveaux:['CP']});PanneauAppel.ouvrir();})()"
    )
    await page.locator("#appelPrevoir").click()
    await page.locator("#appDebut").fill("2026-11-09")
    await page.locator("#appFin").fill("2026-11-09")
    await page.locator("#appDemi").select_option("matin")
    await page.locator("#appMotif").select_option("Rendez-vous médical")
    await page.locator("#appNote").fill("Prévenu")
    await page.locator("[data-ok]").click()
    await page.wait_for_function("Store.memoire['jour:2026-11-09']?.appel?.matin.absents.length===1")
    appel = await page.evaluate("Store.memoire['jour:2026-11-09'].appel")
    assert appel["matin"]["absents"] == ["Alice"] and not appel["apm"]["absents"] and appel["matin"]["valide"] is None
    assert await page.evaluate("absents().length") == 0
    # Pas de statistiques futures ; grille future cliquable, corrections sans changer le motif en choisissant une demi-journée.
    await page.locator("#boutonHistoriqueAppel").click()
    await page.wait_for_selector('.appelHistoriqueCase[data-date-jour="2026-11-09"][data-eleve="Alice"]')
    assert (
        await page.locator(
            '.appelHistoriqueCase[data-date-jour="2026-11-09"][data-eleve="Alice"] i[data-etat-demi=prevue]'
        ).count()
        == 1
    )
    couleur = await page.locator("#panneau-historiqueAppel").evaluate("(e)=>getComputedStyle(e).backgroundColor")
    assert couleur.startswith("rgb("), couleur
    await page.locator('.appelHistoriqueCase[data-date-jour="2026-11-09"][data-eleve="Alice"]').click()
    assert await page.locator("#appelEditionMotif").input_value() == "Rendez-vous médical"
    await page.locator("#appelEditionNote").fill("Maintenu")
    await page.locator("#panneau-apEd [data-demi-journee=apm][data-valeur-choisie=abs]").click()
    assert await page.locator("#appelEditionNote").input_value() == "Maintenu"
    await page.locator("#appelEditionEnregistrer").click()
    apres_midi = "Store.memoire['jour:2026-11-09'].appel.apm.absents"
    assert await vaut(page, apres_midi, ["Alice"]) == ["Alice"]
    jours = await page.evaluate("Appel.charger(2026,10,true)")
    assert any(x["prevu"] for x in jours)
    assert all(not x["demis"] for x in jours if x["prevu"])
    assert (
        await page.evaluate("(async()=>Appel.stats(await Appel.charger(2026,10,true),'2026-11-01','2026-11-30').abs)()")
        == 0
    )
    return contexte, page, erreurs


async def verifier_jour_ferie_refuse(largeur, contexte, page, erreurs):
    """Vérifie que la vue suivante refuse un jour férié sans classe, sans rien écrire."""
    # Vue suivante : un jour férié sans classe est refusé, aucune écriture.
    await page.evaluate("Panneaux.fermer('historiqueAppel')")
    await page.locator("#appelPrevoir").click()
    await page.locator("#appDebut").fill("2026-11-11")
    await page.locator("#appFin").fill("2026-11-11")
    await page.locator("[data-ok]").click()
    refus = await relire(page.locator("#appErreur").inner_text, lambda texte: "Aucun jour de classe" in texte)
    assert "Aucun jour de classe" in refus, refus
    await page.locator("[data-annuler]").click()
    # L'absence annoncée de Bruno, après-midi seul, préserve Alice et le reste du jour.
    await page.locator("#appelPrevoir").click()
    await page.locator("#appNom").select_option("Bruno")
    await page.locator("#appDebut").fill("2026-11-09")
    await page.locator("#appFin").fill("2026-11-10")
    await page.locator("#appDemi").select_option("apm")
    await page.locator("[data-ok]").click()
    await page.wait_for_function("Store.memoire['jour:2026-11-10']?.appel?.apm.absents.includes('Bruno')")
    assert await page.evaluate("Store.memoire['jour:2026-11-09'].appel.matin.absents") == ["Alice"]
    assert set(await page.evaluate("Store.memoire['jour:2026-11-09'].appel.apm.absents")) == {"Alice", "Bruno"}
    assert await page.evaluate("Store.memoire['jour:2026-11-10'].appel.matin.absents") == []
    # L’appli laissée ouverte charge aussi le jour futur depuis le dossier au changement de date.
    await page.evaluate("Store.vider()")
    await page.evaluate("delete Store.memoire['jour:2026-11-09']")
    from datetime import datetime, timezone

    await page.clock.set_fixed_time(
        datetime.fromtimestamp((await page.evaluate("Date.now()+4*24*3600000")) / 1000, timezone.utc)
    )
    await page.evaluate("boucle()")
    await page.wait_for_function("Store.memoire['jour:2026-11-09']?.appel")
    assert await vaut(page, "absents()", ["Alice"]) == ["Alice"]
    # Passage au jour annoncé avec le même dossier : matin, puis après-midi sans refaire l'appel.
    await page.evaluate("Store.vider()")
    await page.goto(url() + "?t=2026-11-09T10:20")
    await page.click("#btnStart")
    await page.evaluate("(async()=>Dossier.brancher(await navigator.storage.getDirectory()))()")
    await page.wait_for_function("Store.memoire['jour:2026-11-09']?.appel")
    assert await vaut(page, "absents()", ["Alice"]) == ["Alice"]
    await page.evaluate("PanneauAppel.ouvrir()")
    assert await vaut(page, "document.querySelectorAll('#appelNoms .absent').length", 1) == 1
    assert await vaut(page, "document.querySelectorAll('#appelValider').length", 1) == 1
    await page.locator("#boutonHistoriqueAppel").click()
    await page.wait_for_selector(".appelHistoriqueTableau")
    await page.screenshot(path=str(SORTIES / f"appel-prevu-{largeur}.png"))
    await page.goto(url() + "?t=2026-11-09T14:20")
    await page.click("#btnStart")
    await page.evaluate("(async()=>Dossier.brancher(await navigator.storage.getDirectory()))()")
    await page.wait_for_function("Store.memoire['jour:2026-11-09']?.appel")
    assert await vaut(page, "[...absents()].sort()", ["Alice", "Bruno"]) == ["Alice", "Bruno"]
    assert not erreurs, erreurs
    await contexte.close()


async def verifier(navigateur, largeur):
    """Vérifie l'appel prévu à l'avance : ouverture du panneau d'appel un jour de classe, puis refus d'un jour férié sans classe."""
    contexte, page, erreurs = await preparer_l_appel_prevu(largeur, navigateur)
    await verifier_jour_ferie_refuse(largeur, contexte, page, erreurs)


async def main():
    """Joue le scénario de l'appel prévu aux deux tailles d'écran et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            for largeur in [1366, 1920]:
                await verifier(navigateur, largeur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
