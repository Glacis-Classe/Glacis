"""Sites et documents gardés dans le dock ; « Nouveau site » ; ouverture dans le navigateur (14 novembre 2026).
Menu « Sites » toujours présent pour l'enseignant, avec « Nouveau site » ; fenêtre de création (adresse complétée en
https://, adresse refusée, doublon refusé, « S'ouvre » réglé sur le navigateur, cases menu et dock) ; tuile du site dans le
dock, qui l'ouvre dans le navigateur (window.open, pas la vue « site ») ; Réglages › Sites internet : le bouton de mode
passe de ↗ navigateur à ▣ ici, ⧉ fenêtre puis ↗ navigateur, ancien réglage « fenetre » repris ; site supprimé : il quitte le
dock. Explorer : tuile « Nouveau site », hors de la recherche ; clic droit sur un document : « Garder dans le dock » (clé
« e:chemin »), tuile PDF, ouverture par la visionneuse, document disparu signalé. Ampoule de l'assistant rentrée (30 à
36 px). Édition remplaçant : pas de « Nouveau site », menu « Sites » caché sans site."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def demarrer(navigateur, remp=False):
    """Ouvre la page de l'appli sur un dossier neuf et referme l'éventuelle fenêtre d'accueil ; rend la page et les erreurs."""
    page = await (
        await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    ).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    await page.goto((url("Glacis - Remplaçant.html", "remplacant") if remp else url()) + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    fenetre_refermee = await page.evaluate(
        "(() => { const d = document.querySelector('.fondDeDialogue'); const t = d ? d.innerText.slice(0, 80) : ''; if (d) Dialogue.fermer?.(null); return t; })()"
    )
    if fenetre_refermee:
        print("fenêtre refermée au démarrage :", fenetre_refermee.replace("\n", " "))
    return page, errs


async def controler_menu_sites_vide(page):
    """Le menu « Sites », même sans site, propose « Nouveau site »."""
    evaluer = page.evaluate
    await evaluer("async () => Dossier.brancher(await navigator.storage.getDirectory())")
    await page.wait_for_timeout(600)
    # un dossier neuf peut ouvrir une fenêtre d'accueil (machine chargée) : on la referme sans rien choisir
    fenetre_refermee = await evaluer(
        "(() => { const d = document.querySelector('.fondDeDialogue'); const t = d ? d.innerText.slice(0, 80) : ''; if (d) Dialogue.fermer?.(null); return t; })()"
    )
    if fenetre_refermee:
        print("fenêtre refermée après le branchement :", fenetre_refermee.replace("\n", " "))
    await page.wait_for_timeout(200)
    await evaluer(
        "(() => { const p = Store.get('prefs'); p.liens = []; Store.set('prefs', p); rendreLiensBarre(); Lanceur.rendre(); })()"
    )
    await evaluer(
        "(() => { window.__ouvert = []; window.open = (u, c, f) => { window.__ouvert.push([u, c, f]); return null; }; })()"
    )

    # --- 1. le menu « Sites », même sans site, propose « Nouveau site » ---
    verifier(
        await evaluer("!document.getElementById('chipSites').classList.contains('hidden')"),
        "menu « Sites » caché sans site",
    )
    await page.click("#chipSites")
    await page.wait_for_timeout(250)
    verifier(
        await page.locator("#sideLiens .sitesInternetNouveau").count() == 1, "« Nouveau site » absent du menu « Sites »"
    )
    await page.click("#sideLiens .sitesInternetNouveau")
    await page.wait_for_timeout(250)
    verifier(await page.locator("#adresseSiteAjoute").count() == 1, "fenêtre « Nouveau site » non ouverte")
    verifier(
        await evaluer("document.querySelector('.fenetreDialogue [data-ouv=navigateur]').classList.contains('on')"),
        "« Dans le navigateur » n'est pas le choix de départ",
    )
    return evaluer


async def controler_creation_d_un_site(page, evaluer):
    """Une adresse refusée, puis un site créé (https:// ajouté, gardé dans le dock)."""
    # --- 2. adresse refusée, puis site créé (https:// ajouté, gardé dans le dock) ---
    await page.fill("#adresseSiteAjoute", "pas une adresse")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(200)
    verifier(await page.locator("#adresseSiteAjoute").count() == 1, "une adresse invalide ferme la fenêtre")
    await page.fill("#adresseSiteAjoute", "exemple.org/maths")
    await page.fill("#nomSiteAjoute", "Maths en ligne")
    await page.check("#nouveauSiteDock")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    liens = await evaluer("Store.get('prefs').liens")
    verifier(
        len(liens) == 1
        and liens[0]["url"] == "https://exemple.org/maths"
        and liens[0]["ouverture"] == "navigateur"
        and liens[0]["barre"] is True
        and liens[0]["nom"] == "Maths en ligne",
        f"site créé : {liens}",
    )
    verifier("s:https://exemple.org/maths" in await evaluer("Lanceur.epingles()"), "site non gardé dans le dock")
    tuile = '#zoneDesLanceursLateraux [data-cle="s:https://exemple.org/maths"]'
    verifier(await page.locator(tuile + " .navSite").count() == 1, "tuile du site absente du dock")

    # --- 3. la tuile ouvre le site dans le navigateur, pas dans Glacis ---
    await page.click(tuile)
    await page.wait_for_timeout(300)
    ouvert = await evaluer("window.__ouvert")
    verifier(
        ouvert
        and ouvert[-1][0] == "https://exemple.org/maths"
        and ouvert[-1][1] == "_blank"
        and "noopener" in ouvert[-1][2],
        f"ouverture dans le navigateur : {ouvert}",
    )
    verifier(await evaluer("vue") != "site", "le site s'affiche dans Glacis")
    await evaluer("document.querySelectorAll('.toast').forEach(t => t.remove())")

    # --- 4. doublon refusé ---
    await evaluer("creerSite(), 0")
    await page.wait_for_timeout(200)
    await page.fill("#adresseSiteAjoute", "https://exemple.org/maths")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator("#adresseSiteAjoute").count() == 1 and len(await evaluer("Store.get('prefs').liens")) == 1,
        "un site déjà enregistré est accepté deux fois",
    )
    await page.click(".fenetreDialogue [data-annuler]")
    await page.wait_for_timeout(150)
    return tuile


async def controler_reglages_des_sites(page, evaluer, tuile):
    """Réglages › Sites internet : le mode tourne, l'ancien mode « fenetre » est repris."""
    # --- 5. Réglages › Sites internet : le mode tourne ; ancien « fenetre » repris ---
    await evaluer(
        "(() => { const p = Store.get('prefs'); p.liens.push({nom:'Ancien', url:'https://ancien.example/', barre:true, fenetre:true}); Store.set('prefs', p); })()"
    )
    await page.click('.boutonLateral[data-act="reglages"]')
    await page.wait_for_timeout(500)
    await evaluer("RubriquesReglages.montrer(null, 'sites')")
    await page.wait_for_timeout(200)
    modes = await evaluer(
        "[...document.querySelectorAll('#reglagesSitesInternet [data-mode]')].map(b => b.textContent)"
    )
    verifier(modes == ["↗ navigateur", "⧉ fenêtre"], f"boutons de mode : {modes}")
    suite = []
    for _ in range(3):
        await page.click('#reglagesSitesInternet [data-mode="0"]')
        await page.wait_for_timeout(150)
        suite.append(await evaluer("modeLien(Store.get('prefs').liens[0])"))
    verifier(suite == ["ici", "fenetre", "navigateur"], f"le mode tourne : {suite}")
    await page.click('#reglagesSitesInternet [data-mode="1"]')
    await page.wait_for_timeout(150)
    lien = await evaluer("Store.get('prefs').liens[1]")
    verifier(lien.get("ouverture") == "navigateur" and "fenetre" not in lien, f"ancien réglage « fenetre » : {lien}")
    # site ajouté depuis les Réglages : navigateur aussi
    await page.fill("#lienNom", "Troisième")
    await page.fill("#lienAdresse", "https://trois.example/")
    await page.click("#lienAjouter")
    await page.wait_for_timeout(200)
    verifier(
        await evaluer("modeLien(Store.get('prefs').liens[2])") == "navigateur",
        "site ajouté dans les Réglages : pas dans le navigateur",
    )
    # supprimé : il quitte le dock
    await page.click('#reglagesSitesInternet [data-del="0"]')
    await page.wait_for_timeout(250)
    if await page.locator(".fenetreDialogue [data-ok]").count():
        await page.click(".fenetreDialogue [data-ok]")
        await page.wait_for_timeout(250)
    verifier(await page.locator(tuile).count() == 0, "site supprimé encore dans le dock")
    await evaluer("Panneaux.fermer('reglages')")
    await page.wait_for_timeout(200)


async def controler_nouveau_site_dans_explorer(page, evaluer):
    """Explorer : « Nouveau site » dans Sites web, hors de la recherche ; garder un site par le clic droit."""
    # --- 6. Explorer : « Nouveau site » dans Sites web, hors de la recherche ; garder un site par le clic droit ---
    await evaluer("Applis.ouvrir()")
    await page.wait_for_timeout(400)
    await evaluer("Applis.choisirOnglet('sites')")
    await page.wait_for_timeout(400)
    noms = await evaluer(
        "[...document.querySelectorAll('#explorerContenu .appliTuile .explorerNom')].map(n => n.textContent)"
    )
    verifier(
        noms[-1:] == ["Nouveau site"] and await page.locator("#explorerContenu .explorerNouveau").count() == 1,
        f"tuile « Nouveau site » : {noms}",
    )
    await page.click("#explorerContenu .appliTuile:has(.iconeDeSite) >> nth=0", button="right")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(".navMenu").inner_text() == "Garder dans le dock\nAjouter aux marque-pages",
        "menu du clic droit sur un site d'Explorer",
    )
    await page.click(".navMenu button")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator('#zoneDesLanceursLateraux [data-cle="s:https://ancien.example/"]').count() == 1,
        "site d'Explorer non gardé dans le dock",
    )
    verifier(
        await page.locator("#explorerContenu .appliTuile:has(.iconeDeSite) >> nth=0")
        .locator(".explorerEpingle")
        .count()
        == 1,
        "épingle absente sur le site gardé",
    )
    await page.fill("#appliRecherche", "nouveau")
    await page.wait_for_timeout(400)
    verifier(
        await page.locator("#explorerContenu .explorerNouveau").count() == 0, "« Nouveau site » trouvé par la recherche"
    )
    await page.fill("#appliRecherche", "")
    await page.wait_for_timeout(300)


async def controler_document_garde_dans_le_dock(page, evaluer):
    """Un document gardé dans le dock."""
    # --- 7. un document gardé dans le dock ---
    await evaluer(
        """async () => { const d = await Store.sousDossier(['documents', 'fiches'], true); const h = await d.getFileHandle('Lecture du jour.pdf', {create:true});
      const w = await h.createWritable(); await w.write('%PDF-1.4 essai'); await w.close(); }"""
    )
    await evaluer("Applis.choisirOnglet('documents')")
    await page.wait_for_timeout(400)
    await page.click("#explorerContenu .appliTuile:has(.explorerDossier) >> text=fiches")
    await page.wait_for_timeout(400)
    await page.click("#explorerContenu .appliTuile:has(.explorerDocument.pdf)", button="right")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(".navMenu").inner_text() == "Garder dans le dock\nAjouter aux marque-pages",
        "menu du clic droit sur un document",
    )
    await page.click(".navMenu button")
    await page.wait_for_timeout(250)
    doc = '#zoneDesLanceursLateraux [data-cle="e:fiches/Lecture du jour.pdf"]'
    verifier(
        await page.locator(doc + " .navigationDocument.pdf").count() == 1
        and await page.locator(doc).get_attribute("data-nom") == "Lecture du jour",
        "tuile du document absente du dock",
    )
    await evaluer("Applis.fermer()")
    await page.wait_for_timeout(400)
    await evaluer(
        "(() => { window.__vu = null; window._ovf = Visionneuse.ouvrirFichier; Visionneuse.ouvrirFichier = (f, l, n) => { window.__vu = [n, f.size, (l || []).length, Visionneuse.dossier]; }; })()"
    )
    await page.click(doc)
    await page.wait_for_timeout(400)
    ouverture = await evaluer("window.__vu")
    verifier(
        ouverture
        and ouverture[0] == "Lecture du jour.pdf"
        and ouverture[1] > 0
        and ouverture[2] == 1
        and ouverture[3] == ["fiches"],
        f"document du dock non ouvert : {ouverture}",
    )
    await evaluer(
        "async () => { const d = await Store.sousDossier(['documents', 'fiches'], false); await d.removeEntry('Lecture du jour.pdf'); window.__vu = null; }"
    )
    await page.click(doc)
    await page.wait_for_timeout(400)
    messages = await evaluer("[...document.querySelectorAll('.toast')].map(x => x.textContent).join(' ')")
    verifier(
        await evaluer("window.__vu") is None and "n'est plus dans documents" in messages,
        f"document disparu non signalé : {messages}",
    )
    await evaluer("(() => { Visionneuse.ouvrirFichier = window._ovf; })()")
    return doc


async def controler_retrait_du_dock(page, errs, evaluer, doc):
    """Retirer du dock par le clic droit sur la tuile."""
    # retirer du dock par le clic droit sur la tuile
    await page.click(doc, button="right")
    await page.wait_for_timeout(200)
    verifier(await page.locator(".navMenu").inner_text() == "Retirer du dock", "menu de la tuile d'un document")
    await page.click(".navMenu button")
    await page.wait_for_timeout(250)
    verifier(await page.locator(doc).count() == 0, "document non retiré du dock")

    # --- 8. l'ampoule de l'assistant, rentrée ---
    resultat = await evaluer(
        "(() => { const b = document.getElementById('assistantPoignee').getBoundingClientRect(); return [b.x, b.right, b.height]; })()"
    )
    verifier(resultat[0] <= 0 and 30 <= resultat[1] <= 36 and resultat[2] >= 44, f"ampoule : {resultat}")
    verifier(
        {"dock", "sites"} <= set(await evaluer("AideAssistant.guides.map(g => g.id)")),
        "tutoriels du dock et des sites absents",
    )
    print("classe :", errs or "aucune erreur")


async def classe(navigateur):
    """Enchaîne les vérifications du dock des sites et renvoie les erreurs JavaScript."""
    page, errs = await demarrer(navigateur)
    evaluer = await controler_menu_sites_vide(page)
    tuile = await controler_creation_d_un_site(page, evaluer)
    await controler_reglages_des_sites(page, evaluer, tuile)
    await controler_nouveau_site_dans_explorer(page, evaluer)
    doc = await controler_document_garde_dans_le_dock(page, evaluer)
    await controler_retrait_du_dock(page, errs, evaluer, doc)
    return errs


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Lance le navigateur et joue le scénario du dock des sites."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        e = await classe(navigateur)
        print("erreurs:", e or "aucune")
        await navigateur.close()


asyncio.run(main())
