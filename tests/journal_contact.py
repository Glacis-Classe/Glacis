"""Réglages : le journal des erreurs s'enregistre en fichier texte (fenêtre « Enregistrer sous » ou Téléchargements),
et la rubrique « Contact » donne l'adresse du site avec un bouton pour la copier. Le journal note de vraies erreurs avec
les fonctions traversées et la version, regroupe une erreur répétée, reprend les erreurs du tout début du lancement et
note celles d'une appli intégrée."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# les erreurs que le scénario provoque exprès pour les voir notées : elles ne comptent pas comme des échecs
ERREURS_PROVOQUEES = ["reading 'liste'", "promesse sonde", "erreur de l’appli"]

# une fausse fenêtre « Enregistrer sous » : elle garde ce qui est écrit dans window.fichierEcrit
FAUSSE_FENETRE = """window.showSaveFilePicker = async options => {
  window.nomPropose = options.suggestedName;
  return { name: options.suggestedName, createWritable: async () => ({
    write: async contenu => { window.fichierEcrit = await contenu.text(); },
    close: async () => {} }) };
}, 0"""


async def ouvrir_rubrique(page, rubrique):
    """Ouvre les Réglages sur une rubrique en cliquant dans le sommaire."""
    if not await page.locator("#panneau-reglages").count():
        await page.evaluate("ouvrirReglages()")
        await page.wait_for_timeout(500)
    await page.click(f'.reglagesNavigation [data-rub="{rubrique}"]')
    await page.wait_for_timeout(200)


async def verifier_le_fichier_du_journal(page):
    """Deux erreurs fictives, puis « Enregistrer en fichier… » par la fenêtre « Enregistrer sous », puis sans elle."""
    await page.evaluate(
        "JournalErreurs.vider(), JournalErreurs.noter('erreur', 'Erreur fictive', 'ligne 1:1'),"
        " JournalErreurs.noter('promesse', 'Seconde erreur fictive', '')"
    )
    await ouvrir_rubrique(page, "systeme")
    await page.evaluate(FAUSSE_FENETRE)
    await page.click("#journalEnregistrer")
    await page.wait_for_function("window.fichierEcrit !== undefined")
    texte = await page.evaluate("window.fichierEcrit")
    nom = await page.evaluate("window.nomPropose")
    verifier(nom.startswith("Glacis - journal des erreurs ") and nom.endswith(".txt"), f"nom proposé : {nom}")
    verifier("Version : " in texte and "Erreurs notées sur ce poste : 2" in texte, f"en-tête : {texte[:300]}")
    verifier("Erreur fictive · ligne 1:1" in texte and "promesse · Seconde erreur fictive" in texte, texte)
    # sans fenêtre « Enregistrer sous » (Safari, Firefox) : le fichier part dans Téléchargements
    await page.evaluate("delete window.showSaveFilePicker, 0")
    async with page.expect_download() as attente:
        await page.click("#journalEnregistrer")
    telechargement = await attente.value
    chemin = await telechargement.path()
    contenu = open(chemin, encoding="utf-8").read()
    verifier(telechargement.suggested_filename.endswith(".txt"), telechargement.suggested_filename)
    verifier("Seconde erreur fictive" in contenu, f"téléchargement : {contenu[:200]}")
    await page.evaluate("JournalErreurs.vider()")


async def verifier_les_vraies_erreurs(page):
    """Une exception de Glacis et une promesse rejetée : les fonctions traversées et la version sont notées."""
    await page.evaluate("JournalErreurs.vider(), setTimeout(() => JournalErreurs.section.call(null, {}), 0), 0")
    await page.evaluate("(function sondePromesse() { Promise.reject(new Error('promesse sonde')) })(), 0")
    await page.wait_for_timeout(300)
    liste = await page.evaluate("JournalErreurs.liste()")
    verifier(len(liste) == 2, f"deux erreurs notées : {liste}")
    exception, promesse = liste
    verifier(exception["endroit"].startswith("section (ligne "), f"endroit de l'exception : {exception}")
    verifier(exception["version"] == await page.evaluate("VERSION_APPLI"), f"version : {exception}")
    verifier(promesse["type"] == "promesse" and "sondePromesse" in promesse["endroit"], f"promesse : {promesse}")
    # une erreur rattrapée garde sa description et y ajoute les fonctions traversées
    await page.evaluate(
        "(function sondeRattrapee() { try { null.x } catch (e) { JournalErreurs.rattrapee(e, 'sonde') } })(), 0"
    )
    rattrapee = (await page.evaluate("JournalErreurs.liste()"))[-1]
    verifier(rattrapee["endroit"] == "sonde" and "sondeRattrapee" in rattrapee["pile"], f"rattrapée : {rattrapee}")
    ligne = await page.evaluate("JournalErreurs.ligne(JournalErreurs.liste().at(-1))")
    verifier(ligne.endswith("· sonde · par " + rattrapee["pile"]), f"ligne de la rattrapée : {ligne}")
    ancienne = await page.evaluate(
        "JournalErreurs.ligne({date: '2026-12-01T10:00', type: 'erreur', message: 'm', version: '5.0'})"
    )
    verifier(ancienne.endswith("· version 5.0"), f"erreur d'une autre version : {ancienne}")


async def verifier_les_erreurs_repetees(page):
    """Deux erreurs qui alternent sans fin ne chassent pas la première vraie erreur : chacune n'a qu'une ligne."""
    await page.evaluate(
        "JournalErreurs.vider(), JournalErreurs.noter('erreur', 'Première erreur', ''),"
        " Array.from({length: 30}).forEach(() => { JournalErreurs.noter('rattrapée', 'A', 'a'),"
        " JournalErreurs.noter('rattrapée', 'B', 'b') }), 0"
    )
    liste = await page.evaluate("JournalErreurs.liste()")
    verifier([erreur["message"] for erreur in liste] == ["Première erreur", "A", "B"], f"lignes : {liste}")
    verifier(liste[1]["nombre"] == 30 and liste[1]["premiere"] <= liste[1]["date"], f"compteur : {liste[1]}")
    ligne = await page.evaluate("JournalErreurs.ligne(JournalErreurs.liste()[1])")
    verifier("rattrapée (×30, depuis " in ligne, f"ligne d'une erreur répétée : {ligne}")


async def verifier_les_erreurs_du_depart(page):
    """Une erreur gardée par la sentinelle de l'accueil (avant le journal) passe dans le journal au lancement."""
    await page.evaluate(
        "JournalErreurs.vider(), localStorage.setItem('gl-erreurs-depart', JSON.stringify("
        "[{date: '2026-12-11T08:00:00.000Z', message: 'Erreur du départ', endroit: 'ligne 5:1'}])), 0"
    )
    await page.reload()
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    liste = await page.evaluate("JournalErreurs.liste()")
    reprise = [erreur for erreur in liste if erreur["message"] == "Erreur du départ"]
    verifier(len(reprise) == 1 and reprise[0]["type"] == "démarrage", f"erreur du départ reprise : {liste}")
    verifier(reprise[0]["date"].startswith("2026-12-11T08:00"), f"elle garde sa date : {reprise}")
    reste = await page.evaluate("[localStorage.getItem('gl-erreurs-depart'), window.__depart.journal]")
    verifier(reste == [None, True], f"clé effacée et sentinelle prévenue : {reste}")


async def verifier_les_erreurs_d_une_appli(page):
    """Une erreur dans une appli intégrée est notée dans le journal de Glacis, avec le nom de l'appli."""
    await page.evaluate("JournalErreurs.vider(), Applis.lireApplis().then(l => Applis.lancer(l[0])), 0")
    await page.wait_for_timeout(1800)
    cadre = [sous_cadre for sous_cadre in page.frames if sous_cadre != page.main_frame][-1]
    await cadre.evaluate("setTimeout(() => { throw new Error('erreur de l’appli') }, 0), 0")
    await cadre.evaluate("setTimeout(() => { throw new Error('erreur de l’appli') }, 0), 0")
    await page.wait_for_timeout(400)
    liste = await page.evaluate("JournalErreurs.liste()")
    nom = await page.evaluate("Applis.scene.appli.nom")
    notees = [erreur for erreur in liste if erreur["type"] == "appli"]
    verifier(len(notees) == 1 and notees[0]["message"] == "erreur de l’appli", f"erreur de l'appli : {liste}")
    verifier(notees[0]["endroit"].startswith(nom), f"nom de l'appli : {notees[0]} / {nom}")
    await page.evaluate("Applis.quitterScene(false), JournalErreurs.vider(), 0")


async def verifier_la_rubrique_contact(page):
    """La rubrique « Contact » montre l'adresse du site, la copie et propose d'écrire un message (page HTML)."""
    await ouvrir_rubrique(page, "contact")
    adresse = await page.locator("#reglagesContactAdresse").inner_text()
    verifier(adresse == "contact@glacis-classe.fr", f"adresse : {adresse}")
    verifier(await page.locator("#reglagesContactAdresse").is_visible(), "adresse invisible")
    lien = await page.locator("#reglagesContactEcrire").get_attribute("href")
    verifier(lien.startswith("mailto:contact@glacis-classe.fr"), f"lien : {lien}")
    await page.click("#reglagesContactCopier")
    await page.wait_for_timeout(300)
    copie = await page.evaluate("navigator.clipboard.readText()")
    verifier(copie == "contact@glacis-classe.fr", f"copie : {copie}")
    # les autres rubriques sont cachées
    verifier(not await page.locator("#reglagesErreurs").is_visible(), "journal visible dans Contact")


async def main():
    """Lance le navigateur et déroule les deux vérifications."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1600, "height": 1000}, accept_downloads=True)
        await contexte.grant_permissions(["clipboard-read", "clipboard-write"])
        page = await contexte.new_page()
        errs = []
        page.on(
            "pageerror",
            lambda e: None if any(prevue in str(e) for prevue in ERREURS_PROVOQUEES) else errs.append(str(e)),
        )
        await page.goto(url() + "?t=2026-12-11T09:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(700)
        await verifier_le_fichier_du_journal(page)
        await verifier_les_vraies_erreurs(page)
        await verifier_les_erreurs_repetees(page)
        await verifier_la_rubrique_contact(page)
        await verifier_les_erreurs_d_une_appli(page)
        await verifier_les_erreurs_du_depart(page)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
