"""Les statuts d'une activité (faite, en partie, à revoir, pas faite) : le dernier choix remplace le précédent, « À revoir » compte comme
faite et reste à reprendre, dans la Journée, le bilan de Préparer, les rapports, le Word et les reports."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

JEUDI = "new Date(2026, 10, 5)"
# le titre de l'activité en cours et les statuts de la journée, activité par activité
OU_EN_EST_ON = "(() => { const e = etatJournee(); return e.plan[e.i]?.titre; })()"
STATUTS_NOTES = "Object.fromEntries((Deroule.etat().journal || []).filter(x => x.statut).map(x => [x.i, x.statut]))"


async def ouvrir(navigateur, erreurs, quand):
    """Ouvre Glacis à l'heure donnée et rend la page, sans message à l'écran."""
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=" + quand)
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    return page


async def noter(page, rang, statut):
    """Note un statut comme le font les écrans, puis laisse la journée se redessiner."""
    await page.evaluate(
        "([rang, statut]) => Deroule.statut(rang, creneaux(maintenant())[rang], statut)", [rang, statut]
    )
    await page.wait_for_timeout(300)


async def controler_le_dernier_choix(page):
    """Le dernier choix remplace le précédent ; reprendre une activité enlève « faite » et « à revoir », pas « en partie »."""
    en_cours = await page.evaluate("etatJournee().i")
    titre = await page.evaluate(OU_EN_EST_ON)
    await noter(page, en_cours, "partiel")
    verifier(await page.evaluate(OU_EN_EST_ON) != titre, "noter l'activité en cours fait passer à la suivante")
    await page.evaluate(f"Deroule.aller({en_cours})")
    await page.wait_for_timeout(300)
    statuts = await page.evaluate(STATUTS_NOTES)
    verifier(statuts == {str(en_cours): "partiel"}, f"reprise, elle reste faite en partie : {statuts}")
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(300)
    statuts = await page.evaluate(STATUTS_NOTES)
    verifier(statuts == {str(en_cours): "fait"}, f"puis validée, elle est faite : {statuts}")
    await noter(page, en_cours, "revoir")
    await page.evaluate(f"Deroule.aller({en_cours})")
    await page.wait_for_timeout(300)
    statuts = await page.evaluate(STATUTS_NOTES)
    verifier(statuts == {}, f"reprise, une activité « à revoir » n'est plus notée : {statuts}")
    # l'assistant valide une activité faite en partie ; l'annuler rend ce statut
    await page.evaluate(
        f"Deroule.modifier(suivi => Deroule.noter(suivi, {en_cours}, creneaux(maintenant())[{en_cours}], 'partiel'))"
    )
    donnees = await page.evaluate(
        "(() => { const avant = structuredClone(Deroule.etat().enCours), r = Deroule.valider(); return { date: '2026-11-05', enCours: avant, notees: r.notees }; })()"
    )
    verifier(
        [notee["statutDAvant"] for notee in donnees["notees"]] == ["partiel"],
        f"valider rend le statut d'avant : {donnees}",
    )
    await page.evaluate("donnees => Actions.liste.find(x => x.id === 'valider').annuler(donnees)", donnees)
    await page.wait_for_timeout(300)
    statuts = await page.evaluate(STATUTS_NOTES)
    verifier(
        statuts == {str(en_cours): "partiel"} and await page.evaluate(OU_EN_EST_ON) == titre,
        f"annuler la validation rend « en partie » : {statuts}",
    )


async def controler_la_case_et_les_gestes_groupes(page):
    """La case de la Journée montre « à revoir » ; un clic la marque faite ; « Tout est fait jusqu'ici » n'y touche pas."""
    await noter(page, 0, "revoir")
    etat = await page.evaluate(
        "(() => { const c = document.querySelector('#rows .celluleDeLaJournee .caseDeLigneFaite'), i = c.querySelector('i'); return [c.className, c.title, ICONES.revoir.includes(i.querySelector('svg path')?.getAttribute('d')), getComputedStyle(i).borderTopColor]; })()"
    )
    verifier(
        "revoir" in etat[0] and "à revoir" in etat[1] and etat[2] and etat[3] == "rgb(112, 72, 194)",
        f"case violette « à revoir » : {etat}",
    )
    await page.evaluate("Deroule.aller(1)")
    await noter(page, 2, "revoir")
    await page.evaluate("Deroule.rattraper()")
    await page.wait_for_timeout(300)
    statuts = await page.evaluate(STATUTS_NOTES)
    verifier(
        statuts.get("0") == "revoir" and statuts.get("2") == "revoir",
        f"« Tout est fait jusqu'ici » garde les choix déjà faits : {statuts}",
    )
    await page.locator("#rows .celluleDeLaJournee .caseDeLigneFaite").first.click()
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("Deroule.entree(0)?.statut") == "fait", "un clic sur la case : seulement faite")


async def controler_le_bilan_de_preparer(page):
    """Préparer › Le jour : quatre boutons ; le statut de l'activité en cours fait avancer la journée ; « Revoir un autre jour… »."""
    await page.evaluate(f"Preparer.montrerBilan(true); Preparer.ouvrir('jour', {JEUDI})")
    await page.wait_for_timeout(600)
    ligne = page.locator('#apresClasseBilan .ligneJour[data-rang-ligne="1"]')
    noms = await ligne.locator("[data-statut-seance]").evaluate_all("boutons => boutons.map(bouton => bouton.title)")
    verifier(noms == ["Faite", "Faite en partie", "À revoir", "Pas faite"], f"quatre boutons : {noms}")
    await page.evaluate("Deroule.aller(1)")
    await page.wait_for_timeout(400)
    suivante = await page.evaluate("creneaux(maintenant())[2].titre")
    await ligne.locator("[data-statut-seance=revoir]").click()
    await page.wait_for_timeout(500)
    en_cours = await page.evaluate(OU_EN_EST_ON)
    verifier(
        await page.evaluate("Deroule.entree(1)?.statut") == "revoir"
        and en_cours != await page.evaluate("creneaux(maintenant())[1].titre"),
        f"statut noté depuis Préparer, la journée avance ({en_cours}, après {suivante})",
    )
    couleurs = await ligne.locator("[data-statut-seance=revoir]").evaluate(
        "bouton => getComputedStyle(bouton).backgroundColor"
    )
    verifier(couleurs == "rgb(112, 72, 194)", f"bouton choisi en violet : {couleurs}")
    verifier("Revoir un autre jour" in await ligne.inner_text(), "report : « Revoir un autre jour… »")
    await page.screenshot(path="journee-statuts-bilan.png")
    await ligne.locator("[data-rep]").click()
    await page.wait_for_timeout(400)
    texte = await page.locator(".fenetreDialogue").inner_text()
    verifier(
        "La notion à revoir sera écrite" in texte and "Ce qu'il faut revoir" in texte,
        f"fenêtre du report : {texte[:160]}",
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    reporte = await page.evaluate("Deroule.entree(1).reporte")
    contenu = await page.evaluate(
        "jour => planComplet(dateDuTexte(jour)).find(creneau => creneau.report)?.contenu", reporte["date"]
    )
    verifier(contenu.startswith("↪ À revoir, vu jeudi 5 : "), f"suite écrite avec la mention « à revoir » : {contenu}")
    # retirer le statut : le report déjà placé reste, pour pouvoir l'annuler
    await page.locator('#apresClasseBilan .ligneJour[data-rang-ligne="1"] [data-statut-seance=revoir]').click()
    await page.wait_for_timeout(500)
    entree = await page.evaluate("Deroule.entree(1)")
    verifier("statut" not in entree and entree["reporte"] == reporte, f"statut retiré, report gardé : {entree}")
    await page.locator('#apresClasseBilan .ligneJour[data-rang-ligne="1"] [data-annrep]').click()
    await page.wait_for_timeout(500)
    verifier(
        not await page.evaluate(
            "jour => planComplet(dateDuTexte(jour)).some(creneau => creneau.report)", reporte["date"]
        ),
        "report annulé : le jour d'arrivée retrouve son contenu",
    )


async def controler_la_place_des_boutons(page):
    """Le bilan reste lisible de l'écran de la classe à la tablette debout : ni titre caché, ni bouton hors de sa carte."""
    await page.evaluate(f"Preparer.montrerBilan(true); Preparer.ouvrir('jour', {JEUDI})")
    for largeur, hauteur in ((1920, 1080), (1366, 768), (1180, 820), (820, 1180)):
        await page.set_viewport_size({"width": largeur, "height": hauteur})
        await page.wait_for_timeout(500)
        gene = await page.evaluate("""() => [...document.querySelectorAll("#apresClasseBilan .ligneJour")]
            .filter(ligne => {
              const carte = ligne.getBoundingClientRect(), boutons = ligne.querySelector(".journeeStatut").getBoundingClientRect(),
                titre = ligne.querySelector(".journeeTexte > b").getBoundingClientRect();
              const cache = titre.right > boutons.left + 1 && titre.bottom > boutons.top + 1 && titre.top < boutons.bottom - 1;
              return cache || boutons.right > carte.right || boutons.left < carte.left;
            }).map(ligne => ligne.querySelector("b").textContent)""")
        verifier(gene == [], f"bilan à {largeur} × {hauteur} : titres et boutons à leur place : {gene}")


async def controler_les_rapports(page):
    """Rapport du jour, rapport de la semaine et Word : comptée faite, signalée « à revoir », dans « À reprendre »."""
    for rang, statut in ((0, "fait"), (1, "revoir"), (2, "partiel")):
        await noter(page, rang, statut)
    total = await page.evaluate("creneaux(maintenant()).filter(creneau => creneau.type !== 'pause').length")
    notees = await page.evaluate(f"Object.keys({STATUTS_NOTES}).length")
    du_jour = await page.evaluate("JourneeFaites.texte(maintenant())")
    verifier(f" sur {total}, dont 1 à revoir · 1 en partie" in du_jour, f"rapport du jour : {du_jour[:300]}")
    verifier(
        "## Faites, notion à revoir" in du_jour and "| ↻ À revoir |" in du_jour, "rapport du jour : sa liste, sa ligne"
    )
    semaine = await page.evaluate("Rapport.texte(lundiDe(maintenant()))")
    titre = await page.evaluate("creneaux(maintenant())[1].titre")
    verifier(
        f"- Jeudi · {titre} (à revoir)" in semaine and ", dont 1 à revoir · en partie : 1" in semaine,
        f"rapport de la semaine : {semaine[-600:]}",
    )
    verifier(notees >= 3, f"activités notées : {notees}")
    xml = await page.evaluate(
        "(async () => { const morceaux = await ArchivesCJ.document(maintenant()); return new TextDecoder().decode(morceaux instanceof Blob ? await morceaux.arrayBuffer() : morceaux); })()"
    )
    verifier(
        "↻ À revoir" in xml and "7048C2" in xml and "dont 1 à revoir" in xml, "Word archivé : « ↻ À revoir » en violet"
    )


async def main():
    """Lance le navigateur et vérifie les statuts d'une activité d'un bout à l'autre."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await ouvrir(navigateur, erreurs, "2026-11-05T09:20")
        await controler_le_dernier_choix(page)
        page = await ouvrir(navigateur, erreurs, "2026-11-05T11:20")
        await controler_la_case_et_les_gestes_groupes(page)
        page = await ouvrir(navigateur, erreurs, "2026-11-05T11:20")
        await controler_le_bilan_de_preparer(page)
        await controler_la_place_des_boutons(page)
        page = await ouvrir(navigateur, erreurs, "2026-11-05T17:05")
        await controler_les_rapports(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
