"""Version en ligne (python3 build/construire.py --en-ligne) : la page démarre seule en classe de démonstration, avec le
ruban « Glacis 6.x en ligne » et l'accueil du tutoriel vivant ; Atelier, Résultats et Documents s'ouvrent sur la classe fictive ; les fonctions réservées à la
version installée (rubriques des Réglages, sites, cahier journal Word) montrent leur aperçu au lieu de s'ouvrir ; aucun
fichier de l'ordinateur n'entre (champ « choisir un fichier », fichier lâché) ; la page ordinaire n'est pas touchée."""

import asyncio, subprocess, sys
from playwright.async_api import async_playwright
from commun import RACINE, lancer, url, verifier

PAGE_EN_LIGNE = RACINE / "dist" / "en-ligne" / "index.html"
# la page qui conduit au bon fichier, selon l'ordinateur ; l'accueil du site laissait chercher
PAGE_TELECHARGER = "https://glacis-classe.fr/telecharger"
TITRE_APERCU = "document.querySelector('.enLigneApercu h3')?.textContent || ''"


def construire_si_besoin():
    """Construit la version en ligne si elle manque ou si elle est plus ancienne que la page ordinaire."""
    page_classe = RACINE / "dist" / "Glacis.html"
    if PAGE_EN_LIGNE.exists() and page_classe.exists():
        if PAGE_EN_LIGNE.stat().st_mtime >= page_classe.stat().st_mtime:
            return
    subprocess.run([sys.executable, str(RACINE / "build" / "construire.py"), "--en-ligne"], check=True)


async def apercu_puis_fermer(page, attendu):
    """Attend l'aperçu dont le titre est donné, puis le ferme ; rend vrai s'il est venu."""
    try:
        await page.wait_for_function(f"({TITRE_APERCU}) === {attendu!r}", timeout=6000)
    except Exception:
        verifier(False, f"aperçu « {attendu} » absent (titre lu : {await page.evaluate(TITRE_APERCU)!r})")
        return False
    lien = await page.locator(".enLigneApercu a.btn").get_attribute("href")
    verifier(lien == PAGE_TELECHARGER, f"« Découvrir la version installée » mène à {lien}")
    await page.locator(".enLigneApercu [data-fermer]").click()
    await page.wait_for_function("!document.querySelector('.enLigneApercu')")
    return True


async def titre_du_ruban(page):
    """Le ruban dit la version montrée ; une version pas encore publiée se dit « en préparation »."""
    numero = await page.evaluate("VERSION_APPLI")
    attendu = "en préparation" if "-" in numero else "en ligne"
    titre = await page.locator("#demoRuban .demoTitre b").inner_text()
    verifier(
        titre.startswith(f"Glacis {numero[:3]}") and titre.endswith(attendu), f"titre du ruban : {titre} ({numero})"
    )


async def fonctions_ouvertes(page):
    """Documents, Résultats et Atelier s'ouvrent sur la classe fictive, sans aperçu et sans demander de code."""
    await page.locator("#chipDocs").click()
    await page.get_by_text("Lecture", exact=True).last.click()
    await page.get_by_text("Le vélo", exact=True).wait_for(state="visible")
    await page.locator('#side [data-act="resultats"]').click()
    await page.wait_for_function("document.querySelector('#vueResultats').innerText.includes('Zélie')")
    verifier(not await page.locator(".codeSecretPave").count(), "le code des Résultats est demandé")
    await page.locator('#side [data-act="atelier"]').click()
    await page.wait_for_function("!document.querySelector('#vueAtelier').classList.contains('hidden')")
    verifier(not await page.locator(".enLigneApercu").count(), "un aperçu cache une fonction ouverte")


async def sites_reserves(page):
    """Les sites enregistrés restent réservés à la version installée : un clic montre leur aperçu."""
    await page.locator("#chipSites").click()
    await apercu_puis_fermer(page, "Mes sites")


async def reglages(page):
    """Réglages : l'apparence s'ouvre, la rubrique du dossier montre son aperçu sans changer de rubrique."""
    await page.locator('#side [data-act="reglages"]').click()
    await page.wait_for_selector("#reglagesRubrique-dossier")
    await page.locator("#reglagesRubrique-dossier").click()
    await apercu_puis_fermer(page, "Réglages de la classe")
    verifier(
        await page.locator("#reglagesRubrique-apparence.on").count() == 1, "la rubrique Apparence n'est plus affichée"
    )
    return page


async def fichiers_dehors(page):
    """Aucun sélecteur de fichier ne s'ouvre, et un fichier lâché sur la page n'entre pas."""
    selecteurs = []
    page.on("filechooser", lambda choix: selecteurs.append(choix))
    await page.locator(
        "#boutonImporterThemes"
    ).click()  # « Importer des thèmes… » : son champ de fichier est dans la page
    await apercu_puis_fermer(page, "Ouvrir un fichier")
    await page.evaluate("""() => {
      const transfert = new DataTransfer();
      transfert.items.add(new File(["essai"], "essai.txt", { type: "text/plain" }));
      document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: transfert, bubbles: true, cancelable: true }));
    }""")
    await apercu_puis_fermer(page, "Ouvrir un fichier")
    await page.wait_for_timeout(300)
    verifier(not selecteurs, "un sélecteur de fichier s'est ouvert")


async def choix_de_la_classe(page):
    """Le choix de la classe, ouvert d'office en ligne : le CM1-CM2 s'ouvre, puis le CP revient."""
    for classe, nom in (("cm1-cm2", "CM1-CM2"), ("cp", "CP")):
        await page.locator(f"[data-classe='{classe}']").click(timeout=20000)
        await page.locator("#demoClasse").get_by_text(nom, exact=True).wait_for(timeout=20000)
        await page.locator(".tutoGeste").wait_for()
        if classe != "cp":
            await page.locator("#demoClasse").click()


async def ruban_et_dock(page):
    """Sur les tableaux, le ruban ne touche pas la languette du dock et s'efface tant que le dock est ouvert."""
    await page.locator('#side [data-act="tableau"]').click()
    await page.wait_for_selector("#languetteDuDock", state="visible")
    ruban = page.locator("#demoRuban")
    for largeur, hauteur in ((1280, 712), (1024, 768), (1920, 1080)):
        await page.set_viewport_size({"width": largeur, "height": hauteur})
        await page.wait_for_timeout(300)
        cadre_du_ruban = await ruban.bounding_box()
        cadre_de_la_languette = await page.locator("#languetteDuDock").bounding_box()
        verifier(
            cadre_du_ruban["x"] + cadre_du_ruban["width"] < cadre_de_la_languette["x"],
            f"le ruban touche la languette du dock en {largeur}×{hauteur}",
        )
    await page.locator("#languetteDuDock").click()
    await page.wait_for_selector("#dockDesOutils.ouvert")
    verifier(not await ruban.is_visible(), "le ruban recouvre le dock ouvert")


async def page_ordinaire(navigateur):
    """La page ordinaire (classe de démonstration) : pas de classe enLigne, l'Atelier s'ouvre."""
    page = await navigateur.new_page(viewport={"width": 1366, "height": 768})
    await page.goto(url() + "?classe-demo")
    await page.wait_for_selector("#demoRuban")
    verifier(not await page.evaluate("document.documentElement.classList.contains('enLigne')"), "page ordinaire grisée")
    verifier(await page.locator("#demoQuitter").count() == 1, "« Quitter » absent de la démonstration ordinaire")
    verifier(not await page.locator("#tutoVivant").is_visible(), "tutoriel ouvert dans la démonstration ordinaire")
    await page.locator('#side [data-act="atelier"]').click()
    await page.wait_for_timeout(800)
    verifier(not await page.locator(".enLigneApercu").count(), "aperçu dans la page ordinaire")
    await page.close()


async def main():
    """Construit la version en ligne au besoin, puis la parcourt ; compare avec la page ordinaire."""
    construire_si_besoin()
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await navigateur.new_page(viewport={"width": 1366, "height": 768})
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(PAGE_EN_LIGNE.as_uri())
        await page.wait_for_selector("#demoRuban")
        verifier(
            await page.evaluate("document.documentElement.classList.contains('enLigne')"), "classe enLigne absente"
        )
        await titre_du_ruban(page)
        verifier(await page.locator("#demoQuitter").count() == 0, "« Quitter » dans la version en ligne")
        installer = await page.locator("#demoInstaller").get_attribute("href")
        verifier(installer == PAGE_TELECHARGER, f"« Installer Glacis » mène à {installer}")
        await choix_de_la_classe(page)
        await page.locator("[data-tuto=replier]").click()
        await fonctions_ouvertes(page)
        await sites_reserves(page)
        await reglages(page)
        await fichiers_dehors(page)
        await ruban_et_dock(page)
        verifier(not erreurs, f"erreurs de la page : {erreurs}")
        await page_ordinaire(navigateur)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
