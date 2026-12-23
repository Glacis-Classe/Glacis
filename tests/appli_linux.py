"""Application Linux (Tauri, paquet .deb ou AppImage), simulée dans Chromium avec le faux
window.__TAURI__ de appli_bureau, auquel s'ajoute la commande « systeme » (nom, architecture, format) :
· la fiche latest.json porte un paquet par système : l'application .deb prend « linux-x86_64-deb », l'AppImage
  « linux-x86_64-appimage » (ou, à défaut, « linux-x86_64 », nom donné par Tauri), jamais l'installateur Windows ;
· une fiche sans paquet Linux (Linux pas encore publié sur le canal) : rien à proposer, sans erreur ;
· une application lancée hors d'une installation (format absent) : pas de mise à jour automatique, message clair ;
· l'installation envoie le paquet Linux, sa signature et son numéro à installer_paquet ; pour le .deb, la question
  annonce le mot de passe d'administrateur ;
· Réglages › Mises à jour dit « application Linux », les crédits citent WebKitGTK (pas WebView2) ;
· coquille d'avant (sans la commande « systeme ») : c'est l'application Windows, comme avant (scénario appli_bureau).
Édition Classe seulement."""

import asyncio
import json
from playwright.async_api import async_playwright
from commun import lancer
from appli_bureau import FAUX_TAURI, demarrer
from licences import APROPOS

# la commande « systeme » répond selon window.__format (posé par le scénario) ; le reste est le faux de appli_bureau
SYSTEME = r"""
(() => {
  const avant = window.__TAURI__.core.invoke;
  window.__format = sessionStorage.getItem("format") || "deb";
  window.__TAURI__.core.invoke = async (cmd, a, o) =>
    cmd === "systeme" ? { nom: "linux", architecture: "x86_64", format: window.__format === "aucun" ? null : window.__format } : avant(cmd, a, o);
})();
"""

SITE = "https://glacis-classe.fr/appli/"


def fiche(plateformes):
    """Une fiche latest.json en 9.99.0 avec les paquets demandés (nom de plateforme → nom du fichier)."""
    return json.dumps(
        {
            "version": "9.99.0",
            "notes": "Nouveauté A",
            "pub_date": "2026-12-01T08:00:00Z",
            "platforms": {
                plateforme: {"signature": "U0lH", "url": SITE + fichier} for plateforme, fichier in plateformes.items()
            },
        }
    )


TOUTES = {
    "windows-x86_64": "Glacis_9.99.0_x64-setup.exe",
    "linux-x86_64-deb": "Glacis_9.99.0_amd64.deb",
    "linux-x86_64-appimage": "Glacis_9.99.0_amd64.AppImage",
}


async def preparer(contexte, servie):
    """Faux Tauri, commande « systeme » et faux site : la fiche servie est celle de servie["corps"]."""
    await contexte.add_init_script(FAUX_TAURI)
    await contexte.add_init_script(SYSTEME)
    await contexte.route(
        SITE + "latest.json",
        lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            headers={"Access-Control-Allow-Origin": "*"},
            body=servie["corps"],
        ),
    )
    await contexte.route(
        SITE + "Glacis_9.99.0_amd64.deb",
        lambda route: route.fulfill(status=200, body=b"!<arch>", headers={"Access-Control-Allow-Origin": "*"}),
    )


async def verifier_deb(page):
    """Paquet .deb : la fiche propose le .deb (jamais l'installateur Windows), le mot de passe est annoncé."""
    reponse = await page.evaluate(
        "MiseAJour.verifier().then(n => [n, MiseAJour.info.version, MiseAJour.info.bureau.url])"
    )
    assert reponse == [True, "9.99.0", SITE + "Glacis_9.99.0_amd64.deb"], f".deb : {reponse}"
    await page.evaluate("MiseAJour.installer(), 0")
    question = await page.locator(".fondDeDialogue").last.inner_text()
    assert "mot de passe d'administrateur" in question, f"question d'installation du .deb : {question}"
    await page.locator(".fondDeDialogue [data-ok]").click()
    await page.wait_for_timeout(800)
    reponse = await page.evaluate("window.__installe")
    assert reponse == {"taille": 7, "signature": "U0lH", "version": "9.99.0"}, f"installation du .deb : {reponse}"


async def verifier_appimage(page, servie):
    """AppImage : le nom précis d'abord, puis le nom donné par Tauri ; une fiche sans paquet Linux ne propose rien."""
    await page.evaluate("window.__format = 'appimage'; AppliBureau.demandeSysteme = null")
    reponse = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.info.bureau.url])")
    assert reponse == [True, SITE + "Glacis_9.99.0_amd64.AppImage"], f"AppImage : {reponse}"
    servie["corps"] = fiche(
        {"windows-x86_64": TOUTES["windows-x86_64"], "linux-x86_64": "Glacis_9.99.0_amd64.AppImage"}
    )
    reponse = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.info.bureau.url])")
    assert reponse == [True, SITE + "Glacis_9.99.0_amd64.AppImage"], f"AppImage sous le nom de Tauri : {reponse}"
    servie["corps"] = fiche({"windows-x86_64": TOUTES["windows-x86_64"]})
    reponse = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.info, /à jour/.test(MiseAJour.etat)])")
    assert reponse == [False, None, True], f"pas de paquet Linux publié : {reponse}"


async def verifier_sans_format(page, servie):
    """Application lancée hors d'une installation : pas de mise à jour automatique, message clair."""
    await page.evaluate("window.__format = 'aucun'; AppliBureau.demandeSysteme = null")
    servie["corps"] = fiche(TOUTES)
    reponse = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.etat])")
    assert reponse[0] is False and "ne se met pas à jour toute seule" in reponse[1], f"sans format : {reponse}"


async def verifier_textes(page):
    """Réglages : « application Linux » dans les mises à jour, WebKitGTK (pas WebView2) dans les crédits."""
    texte = await page.evaluate(
        "(() => { const zone = document.createElement('div'); zone.className = 'contenuDeReglages'; document.body.append(zone);"
        " MiseAJour.section(zone); const texte = zone.textContent; zone.remove(); MiseAJour.zone = null; return texte; })()"
    )
    assert "application Linux" in texte and "Windows" not in texte, f"Réglages › Mises à jour : {texte[:300]}"
    texte = await page.evaluate(APROPOS)
    assert "WebKitGTK" in texte and "WebView2" not in texte, "crédits de l'application Linux"


async def main():
    """Lance Glacis en « application Linux » simulée et passe les vérifications dans l'ordre."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            servie = {"corps": fiche(TOUTES)}
            await preparer(contexte, servie)
            page = await contexte.new_page()
            erreurs = []
            page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
            await demarrer(page)
            assert await page.evaluate("Dossier.choisir()") is True
            await page.wait_for_timeout(600)
            reponse = await page.evaluate("[AppliBureau.actif, AppliBureau.nomSysteme()]")
            assert reponse == [True, "Linux"], f"application Linux reconnue : {reponse}"
            await verifier_deb(page)
            await verifier_appimage(page, servie)
            await verifier_sans_format(page, servie)
            await verifier_textes(page)
            assert not erreurs, f"erreurs de la page : {erreurs}"
            print("erreurs: aucune")
        finally:
            await navigateur.close()


if __name__ == "__main__":
    asyncio.run(main())
