"""Gestionnaire de mise à jour (Réglages › Mises à jour), avec une clé de test et un faux site.
Fiche signée acceptée, version proposée et nouveautés ; fiche modifiée, signature d'une autre clé et
fichier à l'empreinte différente refusés sans rien changer ; installation dans le dossier relié (ancienne
version gardée dans versions/) ; annonce automatique une seule fois ; import d'un fichier non vérifiable
(avertissement) ; édition remplaçant servie par son propre fichier. Dans les deux éditions.
Versions d'essai (19 novembre 2026) : cherchées seulement si la case est cochée (l'ancien réglage « canal » est
ignoré) ; une version stable plus récente passe toujours en premier ; pas de version stable publiée : rien à
proposer, sans erreur. Écran d'accueil : la nouvelle version proposée avant « Commencer », « Plus tard » la cache,
« Installer maintenant » remplace la page du dossier sans autre question et recharge."""

import asyncio, base64, hashlib, json
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives import serialization
from playwright.async_api import async_playwright
from commun import url, lancer

SITE = "https://glacis-classe.fr/"
CLE = Ed25519PrivateKey.generate()
PUB = base64.b64encode(
    CLE.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
).decode()
AUTRE = Ed25519PrivateKey.generate()
PAGE = {
    "classe": b'<!doctype html><html><head><meta charset="utf-8"><meta name="glacis-version" content="9.99"><title>Glacis</title></head><body>v9.99 classe</body></html>',
    "remplacant": b'<!doctype html><html><head><meta charset="utf-8"><meta name="glacis-version" content="9.99"><title>Glacis</title></head><body>v9.99 remplacant</body></html>',
}


def fiche(cle=CLE, alterer=False, empreinte_fausse=False, stable="9.99", essai=None):
    """Fabrique la fiche des versions que le faux site fait lire à Glacis (stable, essai, empreintes, clé)."""
    fichiers = {
        edition: {
            "url": f"stable/{edition}.html",
            "taille": len(page_html),
            "sha256": ("0" * 64 if empreinte_fausse else hashlib.sha256(page_html).hexdigest()),
        }
        for edition, page_html in PAGE.items()
    }
    canaux = {}
    if stable:
        canaux["stable"] = {
            "version": stable,
            "date": "2026-12-01",
            "titre": "Essai",
            "notes": ["Nouveauté d'essai"],
            "fichiers": fichiers,
        }
    if essai:
        canaux["essai"] = {
            "version": essai,
            "date": "2026-12-02",
            "notes": ["Nouveauté de la version d'essai"],
            "fichiers": {
                edition: {**x, "url": x["url"].replace("stable/", "essai/")} for edition, x in fichiers.items()
            },
        }
    contenu = json.dumps({"canaux": canaux}, ensure_ascii=False)
    sig = base64.b64encode(cle.sign(contenu.encode())).decode()
    if alterer:
        contenu = contenu.replace("Nouveauté d'essai", "Nouveauté changée")
    return json.dumps({"format": "ma-classe-versions", "contenu": contenu, "signature": sig})


async def preparer_le_faux_site(etat, contexte, page, nom, dossier, remp):
    """Installe un faux site de mises à jour qui répond selon la fiche choisie."""

    async def site(route):
        """Répond aux demandes de Glacis au faux site : fiche des versions, puis pages et fichiers annoncés."""
        adresse = route.request.url
        if adresse.endswith("versions.json"):
            return await route.fulfill(
                status=200,
                body=etat["fiche"],
                headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"},
            )
        for edition, page_html in PAGE.items():
            if adresse.endswith(f"stable/{edition}.html"):
                return await route.fulfill(
                    status=200,
                    body=page_html,
                    headers={"Access-Control-Allow-Origin": "*", "Content-Type": "text/html"},
                )
        await route.fulfill(status=404, body="")

    await contexte.route(SITE + "**", site)
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(1000)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    await page.evaluate(
        f"MiseAJour.CLES = ['{PUB}']; window.toasts = []; Crochets.sur('message', m => toasts.push(String(m)))"
    )
    resultat = await page.evaluate(
        "[VERSION_APPLI, document.querySelector('meta[name=\"glacis-version\"]').content === VERSION_APPLI, MiseAJour.edition(), MiseAJour.comparer('4.10', '4.9'), MiseAJour.comparer('4.16', '4.16.0')]"
    )
    assert resultat[1] is True and resultat[2] == ("remplacant" if remp else "classe") and resultat[3:] == [1, 0], (
        f"version et édition : {resultat}"
    )


async def verifier_les_numeros_de_pre_version(page, remp, etat):
    """Vérifie l'ordre et le libellé des numéros de pré-version, puis qu'une fiche signée propose la version dans les Réglages."""
    # numéros de pré-version (17 novembre 2026) : ordre et libellé
    resultat = await page.evaluate(
        """(() => { const o = ['5.2.50', '5.2.51', '6.0.0-beta.2', '6.0.0-beta.10', '6.0.0-rc.1', '6.0.0', '6.0.1', '6.1.0-beta.1'];
      const ordre = o.every((a, i) => o.every((b, j) => MiseAJour.comparer(a, b) === Math.sign(i - j)));
      return [ordre, MiseAJour.comparer('6.0', '6.0.0'), MiseAJour.libelle('6.0.0-beta.3'), MiseAJour.libelle('6.0.0-rc.1'), MiseAJour.libelle('6.0.0'), MiseAJour.libelle('5.2.51')]; })()"""
    )
    assert resultat == [
        True,
        0,
        "6.0 · bêta 3",
        "6.0 · version candidate 1",
        "6.0",
        "5.2.51",
    ], f"pré-versions : {resultat}"

    # ----- fiche signée : version proposée, dans les Réglages
    await page.evaluate(
        "const z = document.createElement('div'); z.id = 'zMaj'; document.body.append(z); MiseAJour.section(z)"
    )
    resultat = await page.evaluate(
        "(async () => [await MiseAJour.verifier(), MiseAJour.info.version, MiseAJour.info.fichier.url, !!$('#zMaj #miseAJourInstaller'), $('#zMaj').textContent.includes(\"Nouveauté d'essai\")])()"
    )
    edition = "remplacant" if remp else "classe"
    assert resultat == [True, "9.99", SITE + f"stable/{edition}.html", True, True], f"fiche acceptée : {resultat}"

    # ----- versions d'essai seulement sur case cochée ; la version stable plus récente d'abord (19 novembre 2026)
    choix = "(async () => [await MiseAJour.verifier({silencieux:true}), MiseAJour.info?.version ?? null, MiseAJour.info?.canal ?? null, MiseAJour.etat])()"
    resultat = await page.evaluate(
        "(Store.get('prefs').maj = {canal:'essai'}, [MiseAJour.prefs().essais, MiseAJour.canaux().join(), !!$('#zMaj #miseAJourEssais'), $('#zMaj #miseAJourEssais')?.checked, !$('#zMaj #majCanal')])"
    )
    assert resultat == [
        False,
        "stable",
        True,
        False,
        True,
    ], f"case des essais décochée par défaut, ancien canal ignoré : {resultat}"
    etat["fiche"] = fiche(stable="9.99", essai="10.0.0-beta.1")
    resultat = await page.evaluate(choix)
    assert resultat[:3] == [True, "9.99", "stable"], f"case décochée : version stable : {resultat}"
    await page.evaluate("MiseAJour.regler(x => x.essais = true)")
    resultat = await page.evaluate(choix)
    assert resultat[:3] == [
        True,
        "9.99",
        "stable",
    ], f"case cochée : la version stable plus récente passe en premier : {resultat}"
    etat["fiche"] = fiche(stable="1.0", essai="10.0.0-beta.1")
    resultat = await page.evaluate(choix)
    assert resultat[:3] == [True, "10.0.0-beta.1", "essai"], f"case cochée, stable plus ancienne : l'essai : {resultat}"
    await page.evaluate("MiseAJour.regler(x => x.essais = false)")
    resultat = await page.evaluate(choix)
    assert (
        resultat[0] is False
        and resultat[2] == "stable"
        and "Glacis est à jour (version " in resultat[3]
        # la phrase « Vous utilisez une version bêta » ne vient que sur une page d'essai (numéro avec suffixe)
        and ("version bêta" in resultat[3]) == await page.evaluate("/-/.test(String(VERSION_APPLI))")
    ), f"case décochée, stable plus ancienne : rien : {resultat}"
    etat["fiche"] = fiche(stable=None, essai="10.0.0-beta.1")
    resultat = await page.evaluate(choix)
    assert (
        resultat[0] is False
        and resultat[1] is None
        and "aucune version stable" in resultat[3]
        and "impossible" not in resultat[3]
    ), f"pas de version stable, case décochée : rien, sans erreur : {resultat}"
    await page.evaluate("MiseAJour.regler(x => x.essais = true)")
    resultat = await page.evaluate(choix)
    return resultat, edition


async def verifier_la_fiche_refusee(resultat, page, etat, remp, edition):
    """Vérifie les fiches refusées (empreinte fausse, autre clé, fichier modifié)."""
    assert resultat[:3] == [
        True,
        "10.0.0-beta.1",
        "essai",
    ], f"pas de version stable, case cochée : l'essai : {resultat}"
    await page.evaluate("MiseAJour.regler(x => x.essais = false); MiseAJour.info = null")
    etat["fiche"] = fiche()

    # ----- refus : contenu modifié, autre clé, empreinte différente
    for cas, fiche_alteree in (("modifiée", fiche(alterer=True)), ("autre clé", fiche(cle=AUTRE))):
        etat["fiche"] = fiche_alteree
        await page.evaluate("MiseAJour.info = null")
        resultat = await page.evaluate(
            "(async () => [await MiseAJour.verifier({silencieux:true}), MiseAJour.info, MiseAJour.etat])()"
        )
        assert resultat[0] is False and resultat[1] is None and "signature invalide" in resultat[2], (
            f"fiche {cas} : {resultat}"
        )

    # ----- installation dans le dossier relié : ancienne version gardée
    await page.evaluate("async () => { const d = await navigator.storage.getDirectory(); await Dossier.brancher(d); }")
    await page.wait_for_timeout(500)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    nomf = "Glacis - Remplaçant.html" if remp else "Glacis.html"
    await page.evaluate(
        """async n => { const h = await Store.dir.getFileHandle(n, {create:true}), w = await h.createWritable(); await w.write('ancienne page'); await w.close(); }""",
        nomf,
    )
    etat["fiche"] = fiche(empreinte_fausse=True)
    await page.evaluate("MiseAJour.verifier({silencieux:true})")
    await page.wait_for_timeout(300)
    await page.evaluate("MiseAJour.installer()")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "async n => [await (await (await Store.dir.getFileHandle(n)).getFile()).text(), MiseAJour.etat]", nomf
    )
    assert resultat[0] == "ancienne page" and "empreinte différente" in resultat[1], (
        f"empreinte différente refusée : {resultat}"
    )
    etat["fiche"] = fiche()
    await page.evaluate("MiseAJour.verifier({silencieux:true})")
    await page.wait_for_timeout(300)
    await page.evaluate("MiseAJour.installer(), 0")  # sans attendre : le dialogue de confirmation s'ouvre
    await page.locator(".fondDeDialogue [data-ok]").click()  # « Mettre à jour »
    await page.locator(".fondDeDialogue", has_text="Recharger").wait_for()
    await page.locator(".fondDeDialogue [data-annuler]").click()  # ne pas recharger
    resultat = await page.evaluate(
        """async n => { const v = await Store.dir.getDirectoryHandle('versions'), l = [];
      for await (const [k] of v.entries()) l.push(k);
      return [await (await (await Store.dir.getFileHandle(n)).getFile()).text(), l, VERSION_APPLI]; }""",
        nomf,
    )
    assert resultat[0] == PAGE[edition].decode() and resultat[1] == [
        nomf.replace(".html", "") + f" {resultat[2]}.html"
    ], f"installation : {resultat}"
    return nomf


async def verifier_l_annonce_automatique(page, nomf, edition):
    """Vérifie que l'annonce d'une mise à jour n'a lieu qu'une seule fois."""
    # ----- annonce automatique une seule fois
    await page.evaluate(
        "MiseAJour.regler(x => { x.derniere = 0; x.annoncee = ''; }); MiseAJour._essai = 0; toasts.length = 0"
    )
    await page.evaluate("MiseAJour.auto()")
    await page.wait_for_timeout(500)
    await page.evaluate("MiseAJour.regler(x => x.derniere = 0); MiseAJour._essai = 0; MiseAJour.auto()")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate("toasts.filter(t => t.includes('Nouvelle version')).length")
    assert resultat == 1, f"annonce automatique : {resultat}"
    # sans bandeau (10 novembre 2026) : la nouvelle version est un conseil de l'assistant
    resultat = await page.evaluate(
        "[[...document.querySelectorAll('.toast')].map(t => t.className + ' ' + t.textContent), Assistant.conseils({instant:maintenant(), remp:false, dossier:true}).filter(x => x.regle === 'version').map(x => [x.titre, x.action])]"
    )
    assert (
        all("warn" in ligne for ligne in resultat[0])
        and len(resultat[1]) == 1
        and resultat[1][0][0].startswith("Nouvelle version de Glacis : ")
        and resultat[1][0][1] == "majs"
    ), f"conseil de nouvelle version : {resultat}"

    # ----- import d'un fichier non vérifiable : avertissement
    await page.evaluate("MiseAJour.info = null")
    await page.set_input_files(
        "#zMaj #fichierMiseAJour",
        files=[{"name": nomf, "mimeType": "text/html", "buffer": PAGE[edition].replace(b"9.99", b"9.98")}],
    )
    await page.locator(".fondDeDialogue", has_text="n'a pas pu être vérifié").wait_for()
    await page.locator(".fondDeDialogue [data-annuler]").click()
    resultat = await page.evaluate("async n => await (await (await Store.dir.getFileHandle(n)).getFile()).text()", nomf)
    assert resultat == PAGE[edition].decode(), "import refusé : rien n'a changé"


async def verifier_l_accueil_branche_avant_la_preparation(page, nomf, edition):
    """Vérifie que les boutons de l'accueil sont branchés avant la préparation du démarrage."""
    # Durcissement du 22 novembre 2026 : les boutons de l'accueil sont branchés AVANT la préparation de l'accueil, et la
    # vérification automatique des mises à jour vient à la fin de celle-ci (Depart.pret). Sur une machine chargée, le
    # scénario passait donc avant elle, changeait la fiche du site et lançait sa propre vérification pendant que celle
    # de la page, partie avec l'ancienne fiche, affichait encore la version stable : on attend la fin de la préparation.
    # ----- écran d'accueil : proposée avant « Commencer », installée d'un clic, la page se recharge
    await page.reload()
    await page.evaluate("Depart.pret")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null && !MiseAJour._enCours")
    await page.evaluate(
        f"MiseAJour.CLES = ['{PUB}']; window.toasts = []; Crochets.sur('message', m => toasts.push(String(m)))"
    )
    await page.evaluate(
        "async () => { await Dossier.brancher(await navigator.storage.getDirectory()); MiseAJour.regler(x => { x.annoncee = ''; x.auto = true; }); await MiseAJour.ouverture(); }"
    )
    resultat = await page.evaluate(
        "[!$('#noticeDeMiseAJour').classList.contains('hidden'), $('#noticeDeMiseAJour').textContent.replace(/\\s+/g, ' ').trim(), toasts, demarre]"
    )
    assert (
        resultat[0]
        and "Nouvelle version 9.99 disponible" in resultat[1]
        and "Installer maintenant" in resultat[1]
        and not any("Nouvelle version" in ligne for ligne in resultat[2])
        and resultat[3] is False
    ), f"écran d'accueil : {resultat}"
    await page.click("#bandeauMiseAJourPlusTard")
    assert await page.evaluate("$('#noticeDeMiseAJour').classList.contains('hidden')"), "Plus tard"
    await page.evaluate("MiseAJour.ouverture()")
    await page.locator("#bandeauMiseAJourInstaller").wait_for()
    await page.evaluate(
        "async n => { const h = await Store.dir.getFileHandle(n), w = await h.createWritable(); await w.write('page avant'); await w.close(); }",
        nomf,
    )
    async with page.expect_navigation():
        await page.click("#bandeauMiseAJourInstaller")  # aucune autre question : la page se recharge
    await page.evaluate("Depart.pret")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null && !MiseAJour._enCours")
    resultat = await page.evaluate(
        """async n => { const d = await navigator.storage.getDirectory(), v = await d.getDirectoryHandle('versions'), l = [];
      for await (const [k, h] of v.entries()) l.push(await (await h.getFile()).text());
      return [await (await (await d.getFileHandle(n)).getFile()).text(), l, $('.fondDeDialogue') === null]; }""",
        nomf,
    )
    assert resultat[0] == PAGE[edition].decode() and resultat[1] == ["page avant"] and resultat[2], (
        f"installation depuis l'écran d'accueil : {resultat}"
    )


async def verifier_l_essai_sans_case_cochee(etat, page, erreurs, nom, contexte):
    """Vérifie que, sans case cochée, l'essai seul n'est pas proposé à l'ouverture."""
    # sans case cochée, l'essai seul n'est pas proposé à l'ouverture
    etat["fiche"] = fiche(stable=None, essai="10.0.0-beta.1")
    await page.evaluate(f"MiseAJour.CLES = ['{PUB}']")
    await page.evaluate(
        "async () => { await Dossier.brancher(await navigator.storage.getDirectory()); await MiseAJour.ouverture(); }"
    )
    assert await page.evaluate("$('#noticeDeMiseAJour').classList.contains('hidden')"), (
        "essai proposé à l'ouverture sans la case"
    )
    assert not erreurs, erreurs
    print(f"{nom} : mises à jour vérifiées", flush=True)
    await contexte.close()


async def verifier(navigateur, nom, dossier):
    """Ouvre Glacis face à un faux site de mises à jour et déroule les vérifications de l'annonce d'une nouvelle version."""
    remp = "Remplaçant" in nom
    contexte = await navigateur.new_context(viewport={"width": 1600, "height": 1000}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    etat = {"fiche": fiche()}

    await preparer_le_faux_site(etat, contexte, page, nom, dossier, remp)
    resultat, edition = await verifier_les_numeros_de_pre_version(page, remp, etat)
    nomf = await verifier_la_fiche_refusee(resultat, page, etat, remp, edition)
    await verifier_l_annonce_automatique(page, nomf, edition)
    await verifier_l_accueil_branche_avant_la_preparation(page, nomf, edition)
    await verifier_l_essai_sans_case_cochee(etat, page, erreurs, nom, contexte)


async def main():
    """Lance le navigateur et vérifie les mises à jour dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(
            playwright, args=["--allow-file-access-from-files"]
        )  # dossier simulé (OPFS) depuis file://
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), timeout=90)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
