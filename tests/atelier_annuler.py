"""Atelier : annuler et rétablir.
- ↶ ↷ dans la barre, inactifs tant qu'il n'y a rien à annuler ou à rétablir ; Ctrl + Z, Ctrl + Y et Ctrl + Maj + Z ;
- objets : deux éléments insérés s'annulent un à un et se rétablissent ; un élément glissé revient à sa place ;
  une page ajoutée disparaît ; un zoom n'est pas un changement ;
- mise en forme : le gras du ruban s'annule ;
- frappe : un mot à la fois (Ctrl + Z pendant l'écriture), puis hors de l'écriture ;
- un nouveau changement efface « Rétablir » ; enregistrer n'est pas un changement (la fiche reste « enregistrée ») ;
- ouvrir une autre fiche repart de zéro ;
- le « ? » pose une bulle par zone de l'écran, sans qu'elles se recouvrent ; les phrases grises de l'écran sont parties.
"""

# couvre: atelier/atelier-historique.js atelier/atelier-aide.js
import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ETAT = """(() => ({ els: Atelier.P().elements.length, pages: Atelier.doc.pages.length,
  a: !document.querySelector('#atelierAnnuler').disabled, r: !document.querySelector('#atelierRetablir').disabled }))()"""
TEXTE = "Atelier.P().elements.find(x => x.type === 'texte').texte"


async def ouvrir_l_atelier_et_annuler_les_objets(playwright):
    """Ouvre l'atelier, vérifie les boutons ↶ ↷ et l'annulation des objets insérés."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + "?t=2026-11-17T09:40")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    evaluer = page.evaluate
    await evaluer("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await evaluer("afficherVue('atelier'), 0")
    await page.wait_for_timeout(1500)
    etat0 = await evaluer(ETAT)
    verifier(not etat0["a"] and not etat0["r"], f"au départ, ↶ ↷ inactifs : {etat0}")

    # ---------- objets ----------
    await page.click('#atelierBoiteZone [data-type-element="texte"]')
    await page.wait_for_timeout(250)
    await page.click('#atelierBoiteZone [data-type-element="balance"]')
    await page.wait_for_timeout(250)
    etat1 = await evaluer(ETAT)
    verifier(etat1["els"] == etat0["els"] + 2 and etat1["a"] and not etat1["r"], f"deux éléments insérés : {etat1}")
    await page.click("#atelierAnnuler")
    await page.wait_for_timeout(250)
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(250)
    etat2 = await evaluer(ETAT)
    verifier(
        etat2["els"] == etat0["els"] and not etat2["a"] and etat2["r"],
        f"↶ puis Ctrl + Z : les deux retirés : {etat2}",
    )
    await page.keyboard.press("Control+y")
    await page.wait_for_timeout(250)
    await page.keyboard.press("Control+Shift+z")
    await page.wait_for_timeout(250)
    etat3 = await evaluer(ETAT)
    verifier(etat3["els"] == etat0["els"] + 2 and not etat3["r"], f"Ctrl + Y et Ctrl + Maj + Z : rétablis : {etat3}")
    await page.click("#atelierZoomPlus")
    await page.wait_for_timeout(250)
    await page.click("#atelierAnnuler")
    await page.wait_for_timeout(250)
    verifier((await evaluer(ETAT))["els"] == etat0["els"] + 1, "un zoom n'est pas un changement : ↶ retire la balance")
    await page.click('#atelierBoiteZone [data-type-element="frise"]')
    await page.wait_for_timeout(250)
    verifier(not (await evaluer(ETAT))["r"], "un nouveau changement efface « Rétablir »")
    return navigateur, page, errs, evaluer


async def verifier_element_glisse_et_page_ajoutee(page, evaluer):
    """Vérifie qu'un élément glissé revient à sa place et qu'une page ajoutée disparaît."""
    # un élément glissé revient à sa place
    await evaluer("Atelier.elementChoisi = null, Atelier.dessiner(), 0")
    boite = await page.locator("#atelierPageEnCours .atelierElement").nth(2).bounding_box()
    avant = await evaluer("JSON.stringify(Atelier.P().elements.map(e => [e.x, e.y]))")
    x, y = boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 60, y + 40, steps=8)
    await page.mouse.up()
    await page.wait_for_timeout(300)
    bouge = await evaluer("JSON.stringify(Atelier.P().elements.map(e => [e.x, e.y]))")
    await page.click("#atelierAnnuler")
    await page.wait_for_timeout(250)
    apres = await evaluer("JSON.stringify(Atelier.P().elements.map(e => [e.x, e.y]))")
    verifier(bouge != avant and apres == avant, "un élément glissé revient à sa place")

    # une page ajoutée disparaît
    await page.click("#atelierPageAjouter")
    await page.wait_for_timeout(250)
    nombre_pages = (await evaluer(ETAT))["pages"]
    await page.click("#atelierAnnuler")
    await page.wait_for_timeout(250)
    pages_et_courante = await evaluer("[Atelier.doc.pages.length, Atelier.pageCourante]")
    verifier(
        nombre_pages == 2 and pages_et_courante == [1, 0],
        f"page ajoutée puis annulée : {nombre_pages}, {pages_et_courante}",
    )

    # ---------- mise en forme ----------
    await evaluer("Atelier.choisir(Atelier.P().elements.find(e => e.type === 'consigne').id), 0")
    await page.wait_for_timeout(250)
    gras0 = await evaluer("!!Atelier.element(Atelier.elementChoisi).gras")
    await page.click('#atelierRubanZone [data-commande-ruban="gras"]')
    await page.wait_for_timeout(250)
    gras1 = await evaluer("!!Atelier.element(Atelier.elementChoisi).gras")
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(250)
    gras2 = await evaluer("!!Atelier.P().elements.find(e => e.type === 'consigne').gras")
    verifier(gras1 != gras0 and gras2 == gras0, f"le gras s'annule : {gras0}, {gras1}, {gras2}")


async def verifier_gras_et_frappe(page, evaluer):
    """Vérifie l'annulation du gras et celle de la frappe, un mot à la fois."""
    # ---------- frappe : un mot à la fois ----------
    await evaluer(
        "(() => { const e = Atelier.P().elements.find(x => x.type === 'texte'); Atelier.choisir(e.id); Atelier.ecrire(e, e.texte.length, e.texte.length); })()"
    )
    await page.wait_for_timeout(250)
    texte0 = await evaluer(TEXTE)
    await page.keyboard.type(" un deux trois", delay=40)
    await page.wait_for_timeout(250)
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(250)
    texte1 = await evaluer(TEXTE)
    ecrit = await evaluer(
        '!!document.querySelector(\'#atelierPageEnCours .atelierElement[contenteditable="true"], #atelierPageEnCours .atelierElement[contenteditable="plaintext-only"]\')'
    )
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(250)
    texte2 = await evaluer(TEXTE)
    verifier(
        texte1 == texte0 + " un deux" and texte2 == texte0 + " un" and not ecrit,
        f"frappe annulée un mot à la fois, l'écriture se termine : {texte1!r}, {texte2!r}",
    )

    # ---------- enregistrer n'est pas un changement ; une autre fiche repart de zéro ----------
    n = await evaluer("Atelier.histo.avant.length")
    await page.click("#atelierEnregistrer")
    await page.wait_for_timeout(400)
    etat = await evaluer("[Atelier.histo.avant.length, document.querySelector('#atelierEtatTexte').textContent]")
    verifier(etat == [n, "enregistrée"], f"enregistrer ne s'annule pas : {n}, {etat}")
    await evaluer("Atelier.charger(Atelier.fiches()[0]), 0")
    await page.wait_for_timeout(300)
    etat4 = await evaluer(ETAT)
    verifier(not etat4["a"] and not etat4["r"], f"une autre fiche : ↶ ↷ inactifs : {etat4}")


async def verifier_enregistrer_et_aide(navigateur, page, errs, evaluer):
    """Vérifie qu'enregistrer n'est pas un changement, qu'une autre fiche repart de zéro et que le « ? » pose des bulles sans recouvrement."""
    # ---------- le « ? » ----------
    verifier(
        await evaluer("document.querySelectorAll('#vueAtelier .atelierVolet .atelierAide').length") == 2,
        "volet de la page : seules les phrases d'information (format, grille) restent",
    )
    await page.click("#atelierAideBouton")
    await page.wait_for_timeout(400)
    resultat = await evaluer(
        """(() => { const b = [...document.querySelectorAll('.bulleAide')].map(x => x.getBoundingClientRect());
            const croise = b.some((x, i) => b.some((y, j) => j > i && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom));
            return [b.length, croise, document.querySelector('#atelierAideBouton').getAttribute('aria-pressed')]; })()"""
    )
    verifier(
        resultat[0] >= 9 and not resultat[1] and resultat[2] == "true",
        f"« ? » : bulles posées sans se recouvrir : {resultat}",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(300)
    verifier(
        await evaluer(
            "[document.querySelectorAll('.bulleAide').length, document.querySelector('#atelierAideBouton').getAttribute('aria-pressed')]"
        )
        == [0, "false"],
        "Échap retire les bulles et relâche le « ? »",
    )
    verifier(not errs, f"erreurs JavaScript : {errs}")
    print("erreurs: aucune")
    await navigateur.close()


async def main():
    """Vérifie l'annulation et le rétablissement dans l'atelier : objets, mise en forme, frappe, enregistrement et bulles d'aide."""
    async with async_playwright() as playwright:
        navigateur, page, errs, evaluer = await ouvrir_l_atelier_et_annuler_les_objets(playwright)

        await verifier_element_glisse_et_page_ajoutee(page, evaluer)

        await verifier_gras_et_frappe(page, evaluer)

        await verifier_enregistrer_et_aide(navigateur, page, errs, evaluer)


asyncio.run(main())
