"""Licences des composants (audit avant publication).
Page : la police de lecture s'appelle « Glacis Lecture » (Andika réduite et renommée, comme le veut sa licence) et
plus aucune règle @font-face ne porte le nom réservé « Andika » ; Réglages › À propos crédite d3-array, la mention ODbL
de world-countries et la police dérivée ; le bloc « Licences des composants » montre, à la première ouverture, les
textes complets intégrés à la construction (GPL de Glacis, OFL des deux polices, Apache de pdf.js, décodeur OpenJPEG
qu'il contient, ISC/MIT et ODbL des cartes, OpenMoji). Application Windows (simulée) : Tauri crédité et le texte de la
commande « licences_rust » ajouté après ceux de la page. Coquille (fichiers lus, rien de compilé) : Windows et Linux
installent et intègrent chacun la liste de leur système."""

import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright
from commun import url, lancer
from appli_bureau import FAUX_TAURI, demarrer

APROPOS = """async () => { await ouvrirReglages(); await new Promise(r => setTimeout(r, 300));
  const s = [...document.querySelectorAll('#panneau-reglages section')].find(x => x.querySelector('h3')?.textContent === 'À propos');
  return s ? s.innerText : ''; }"""
OUVRIR = """async () => { const d = document.querySelector('#reglagesLicences'); const avant = d.querySelector('pre').textContent.length;
  d.open = true; await new Promise(r => setTimeout(r, 400)); return [avant, d.querySelector('pre').textContent]; }"""


async def page_seule(navigateur, erreurs):
    """Vérifie, dans la page seule, la police de lecture, les crédits de Réglages › À propos et le bloc des licences."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = await contexte.new_page()
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart')?.onclick !== null")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    # police : nom de famille, règles @font-face, chargement effectif
    resultat = await page.evaluate(
        """async () => { await document.fonts.load('16px "Glacis Lecture"'); await document.fonts.load('bold 16px "Glacis Lecture"');
      const regles = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch { return []; } }).filter(r => r.type === CSSRule.FONT_FACE_RULE).map(r => r.style.fontFamily);
      return [getComputedStyle(document.body).fontFamily.split(',')[0].replace(/"/g, ''), regles.filter(f => /Andika/i.test(f)).length,
        regles.filter(f => /Glacis Lecture/.test(f)).length, document.fonts.check('16px "Glacis Lecture"'),
        [...document.fonts].filter(f => f.family.replace(/"/g, '') === 'Glacis Lecture' && f.status === 'loaded').length]; }"""
    )
    assert resultat == ["Glacis Lecture", 0, 2, True, 2], f"police de lecture : {resultat}"
    a_propos = await page.evaluate(APROPOS)
    for mention in [
        "Glacis Lecture",
        "Andika © SIL International",
        "d3-array",
        "Open Database License (ODbL) 1.0",
        "world-countries",
        "OpenMoji",
        "pdf.js",
    ]:
        assert mention in a_propos, f"À propos sans « {mention} »"
    assert "Tauri" not in a_propos, "Tauri crédité hors de l'application"
    avant, texte = await page.evaluate(OUVRIR)
    assert avant == 0, "textes mis dans la page avant l'ouverture du bloc"
    for mention in [
        "GNU GENERAL PUBLIC LICENSE",
        'Reserved Font Names "Andika" and "SIL"',
        "SIL OPEN FONT LICENSE Version 1.1",
        "Apache License",
        "Universite catholique de Louvain",
        "OpenJPEG (Mozilla Foundation)",
        "Copyright (c) 2010-2014 Emscripten authors",
        "Copyright © 2005-2020 Rich Felker",
        "d3-array 3.2.4",
        "d3-geo 3.1.1",
        "topojson-client 3.1.0",
        "GeographicLib",
        "Mark DiMarco",
        "ODC Open Database License (ODbL)",
        "Natural Earth",
        "OpenMoji",
    ]:
        assert mention in texte, f"licences sans « {mention} »"
    assert "licences de Tauri" not in texte, "texte de l'application dans la page"
    await contexte.close()


async def application(navigateur, erreurs):
    """Vérifie, dans l'application Windows simulée, le crédit de Tauri et le texte de la commande des licences Rust."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    await contexte.add_init_script(FAUX_TAURI)
    page = await contexte.new_page()
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await demarrer(page)
    assert await page.evaluate("AppliBureau.actif") is True
    a_propos = await page.evaluate(APROPOS)
    assert (
        "Tauri (Tauri Programme within The Commons Conservancy, MIT ou Apache 2.0)" in a_propos
        and "WebView2" in a_propos
    ), "Tauri non crédité dans l'application"
    _, texte = await page.evaluate(OUVRIR)
    assert "GNU GENERAL PUBLIC LICENSE" in texte and texte.rstrip().endswith(
        "licences de Tauri et des bibliothèques Rust (essai)"
    ), "textes de l'application"
    assert await page.evaluate("__appels.includes('licences_rust')") is True
    await contexte.close()


def listes_par_systeme():
    """Vérifie que l'application de chaque système installe sa liste, sous le même nom, et l'intègre (src/lib.rs)."""
    coquille = Path(__file__).resolve().parent.parent / "tauri" / "src-tauri"
    communs, de_linux = (
        json.loads((coquille / nom).read_text(encoding="utf-8"))["bundle"]["resources"]
        for nom in ("tauri.conf.json", "tauri.linux.conf.json")
    )
    # Tauri fusionne les deux fichiers sous Linux ; une valeur « null » y retire la ligne du premier
    sous_linux = {source: nom for source, nom in {**communs, **de_linux}.items() if nom is not None}
    programme = (coquille / "src" / "lib.rs").read_text(encoding="utf-8")
    for systeme, ressources, condition, liste in (
        ("Windows", communs, 'not(target_os = "linux")', "licences/licences-rust.txt"),
        ("Linux", sous_linux, 'target_os = "linux"', "licences/licences-rust-linux.txt"),
    ):
        assert ressources == {liste: "licences/licences-rust.txt"}, f"liste installée, {systeme} : {ressources}"
        integree = f'#[cfg({condition})]\nconst LICENCES_RUST: &str = include_str!("../{liste}");'
        assert integree in programme, f"liste intégrée à l'application {systeme}"
        premiere_ligne = (coquille / liste).read_text(encoding="utf-8").split("\n", 1)[0]
        assert f"application {systeme} " in premiere_ligne, f"liste de {systeme} : {premiere_ligne}"


async def main():
    """Lance le navigateur, vérifie les licences dans la page puis dans l'application, et échoue si une erreur est rencontrée."""
    erreurs = []
    listes_par_systeme()
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await page_seule(navigateur, erreurs)
            await application(navigateur, erreurs)
        finally:
            await navigateur.close()
    print("erreurs:", "; ".join(erreurs) if erreurs else "aucune")
    if erreurs:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
