"""Réglages : le journal des erreurs s'enregistre en fichier texte (fenêtre « Enregistrer sous » ou Téléchargements),
et la rubrique « Contact » donne l'adresse du site avec un bouton pour la copier."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# une fausse fenêtre « Enregistrer sous » : elle garde ce qui est écrit dans window.fichierEcrit
FAUSSE_FENETRE = """window.showSaveFilePicker = async options => {
  window.nomPropose = options.suggestedName;
  return { name: options.suggestedName, createWritable: async () => ({
    write: async contenu => { window.fichierEcrit = await contenu.text(); },
    close: async () => {} }) };
}, 0"""


async def ouvrir_rubrique(page, rubrique):
    """Ouvre les Réglages sur une rubrique en cliquant dans le sommaire."""
    if not await page.locator("#p-reglages").count():
        await page.evaluate("ouvrirReglages()")
        await page.wait_for_timeout(500)
    await page.click(f'.rgNav [data-rub="{rubrique}"]')
    await page.wait_for_timeout(200)


async def verifier_le_fichier_du_journal(page):
    """Deux erreurs fictives, puis « Enregistrer en fichier… » par la fenêtre « Enregistrer sous », puis sans elle."""
    await page.evaluate(
        "JournalErreurs.vider(), JournalErreurs.noter('erreur', 'Erreur fictive', 'ligne 1:1'),"
        " JournalErreurs.noter('promesse', 'Seconde erreur fictive', '')"
    )
    await ouvrir_rubrique(page, "systeme")
    await page.evaluate(FAUSSE_FENETRE)
    await page.click("#jeEnregistrer")
    await page.wait_for_function("window.fichierEcrit !== undefined")
    texte = await page.evaluate("window.fichierEcrit")
    nom = await page.evaluate("window.nomPropose")
    verifier(nom.startswith("Glacis - journal des erreurs ") and nom.endswith(".txt"), f"nom proposé : {nom}")
    verifier("Version : " in texte and "Erreurs notées sur ce poste : 2" in texte, f"en-tête : {texte[:300]}")
    verifier("Erreur fictive · ligne 1:1" in texte and "promesse · Seconde erreur fictive" in texte, texte)
    # sans fenêtre « Enregistrer sous » (Safari, Firefox) : le fichier part dans Téléchargements
    await page.evaluate("delete window.showSaveFilePicker, 0")
    async with page.expect_download() as attente:
        await page.click("#jeEnregistrer")
    telechargement = await attente.value
    chemin = await telechargement.path()
    contenu = open(chemin, encoding="utf-8").read()
    verifier(telechargement.suggested_filename.endswith(".txt"), telechargement.suggested_filename)
    verifier("Seconde erreur fictive" in contenu, f"téléchargement : {contenu[:200]}")
    await page.evaluate("JournalErreurs.vider()")


async def verifier_la_rubrique_contact(page):
    """La rubrique « Contact » montre l'adresse du site, la copie et propose d'écrire un message (page HTML)."""
    await ouvrir_rubrique(page, "contact")
    adresse = await page.locator("#rgContactAdresse").inner_text()
    verifier(adresse == "contact@glacis-classe.fr", f"adresse : {adresse}")
    verifier(await page.locator("#rgContactAdresse").is_visible(), "adresse invisible")
    lien = await page.locator("#rgContactEcrire").get_attribute("href")
    verifier(lien.startswith("mailto:contact@glacis-classe.fr"), f"lien : {lien}")
    await page.click("#rgContactCopier")
    await page.wait_for_timeout(300)
    copie = await page.evaluate("navigator.clipboard.readText()")
    verifier(copie == "contact@glacis-classe.fr", f"copie : {copie}")
    # les autres rubriques sont cachées
    verifier(not await page.locator("#rgErr").is_visible(), "journal visible dans Contact")


async def main():
    """Lance le navigateur et déroule les deux vérifications."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1600, "height": 1000}, accept_downloads=True)
        await contexte.grant_permissions(["clipboard-read", "clipboard-write"])
        page = await contexte.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-12-11T09:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(700)
        await verifier_le_fichier_du_journal(page)
        await verifier_la_rubrique_contact(page)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
