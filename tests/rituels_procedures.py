"""« Comment je fais ? » du calcul mental (procédures, 6.1) : bouton près de l'objectif, panneau en grand par-dessus les
cartes (étapes une à une, « Tout montrer », boîtes de 10, ligne « Attention »), Échap qui ferme ; en « Apprendre », le
panneau s'ouvre seul une fois par objectif ; au palier Approfondir, une autre façon ; en « Revoir », le répertoire
« Mes procédures » ; la GS a ses procédures avec les doigts ; réglage « Procédure » gardé (Cachée : le rituel marche
sans procédure) ; mode léger : pas de flou."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ADRESSE = url()
ERREURS = []
VISIBLES = "document.querySelectorAll('#procedureVoile .procedureEtape:not(.masquee)').length"


async def regler(page, reglages, palier="attendu"):
    """Règle la progression du niveau (mode, objectif, période…) et le palier, puis redessine le rituel."""
    await page.evaluate(
        "([reglages, palier]) => { RitProgression.modifier(c => Object.assign(c, reglages)); "
        "ritRegler(x => { x.palier = palier; }); Rituels.rendre(); }",
        [reglages, palier],
    )
    await page.wait_for_timeout(500)


async def ouvrir_le_calcul(playwright):
    """Ouvre le calcul mental du CP en période 3 (objectif « Passer par 10 »), pratique « S'entraîner »."""
    navigateur = await lancer(playwright)
    page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
    page.on("pageerror", lambda e: ERREURS.append(str(e)))
    await page.goto(ADRESSE + "?t=2027-01-11T09:10")
    await page.click("#btnStart")
    await page.wait_for_timeout(1200)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.evaluate(
        "ritRegler(x=>{x.onglet='calcul'; x.niveau='CP'}); RitProgression.modifier(c=>{c.calcFormat='calcul'}); afficherVue('rit')"
    )
    await page.wait_for_timeout(900)
    return navigateur, page


async def verifier_le_panneau(page):
    """Le bouton ouvre le panneau ; les étapes se montrent une à une ; Échap le ferme."""
    verifier(await page.locator("#procedureBouton").count() == 1, "un bouton « Comment je fais ? »")
    verifier(await page.locator("#procedureVoile").count() == 0, "S'entraîner : le panneau ne s'ouvre pas seul")
    verifier(await page.input_value("#procedureReglage") == "pratique", "réglage par défaut : selon la pratique")
    await page.click("#procedureBouton")
    await page.wait_for_timeout(300)
    verifier(
        await page.locator("#procedureVoile .procedureNom").inner_text() == "Passer par 10", "le nom de l'objectif"
    )
    verifier("complète d'abord à 10" in await page.locator(".procedureDire").inner_text(), "la phrase à dire")
    verifier(await page.evaluate(VISIBLES) == 1, "une seule étape montrée à l'ouverture")
    jetons = await page.evaluate(
        "[document.querySelectorAll('.procedureBoite').length, document.querySelectorAll('.jeton.depart').length,"
        " document.querySelectorAll('.jeton.ajoute').length]"
    )
    verifier(jetons == [2, 8, 5], f"boîtes de 10 : 8 + 5 sur deux boîtes ({jetons})")
    verifier("pas 5" in await page.locator(".procedureAttention").inner_text(), "l'erreur fréquente")
    await page.click('[data-procedure="suivante"]')
    verifier(await page.evaluate(VISIBLES) == 2, "Étape suivante : deux étapes")
    await page.click('[data-procedure="tout"]')
    verifier(await page.evaluate(VISIBLES) == 4, "Tout montrer : les quatre étapes")
    verifier(await page.locator('[data-procedure="suivante"]').count() == 0, "plus d'étape suivante à la fin")
    verifier(await page.locator(".procedureEtape.resultat").inner_text() != "", "le résultat montré")
    await page.keyboard.press("Escape")
    verifier(await page.locator("#procedureVoile").count() == 0, "Échap ferme le panneau")
    verifier(
        await page.locator("#zoneDuRituel .rituelCartesCarte").count() == 6, "les cartes du rituel sont toujours là"
    )


async def verifier_les_pratiques(page):
    """Apprendre : ouverture seule, une fois ; Approfondir : une autre façon ; Revoir : le répertoire."""
    await regler(page, {"mode": "apprendre", "choix": {"calcul": "passage10"}})
    verifier(await page.locator("#procedureVoile").count() == 1, "Apprendre : le panneau s'ouvre seul")
    await page.click('[data-procedure="fermer"]')
    await page.click("#rcNouv")
    await page.wait_for_timeout(500)
    verifier(await page.locator("#procedureVoile").count() == 0, "Apprendre : pas une seconde fois (nouvelle série)")
    await regler(page, {"mode": "entrainer", "periode": 5, "periodeFixe": True, "choix": {"calcul": "plus9"}}, "expert")
    await page.click("#procedureBouton")
    autre = await page.locator(".procedureAutre").inner_text()
    verifier("Passer par la dizaine" in autre, f"Approfondir : une autre façon ({autre})")
    verifier(await page.locator(".procedureDizaines .barreDizaine.ajoute").count() == 1, "une barre de dizaine ajoutée")
    await page.keyboard.press("Escape")
    await regler(page, {"mode": "entrainer"})
    verifier(await page.locator(".procedureAutre").count() == 0, "En autonomie : pas d'autre façon")
    enseignes = {"calcul:doubles": True, "calcul:passage10": True, "calcul:plus10": True}
    await regler(page, {"mode": "revoir", "enseignes": enseignes})
    verifier(await page.locator("#procedureBouton").inner_text() == "Mes procédures", "Revoir : « Mes procédures »")
    await page.click("#procedureBouton")
    verifier(await page.locator(".procedureLigne").count() == 3, "le répertoire : les trois procédures enseignées")
    await page.locator('.procedureLigne[data-objectif="plus10"]').click()
    verifier(await page.locator(".procedureNom").inner_text() == "Ajouter une dizaine", "une ligne ouvre sa procédure")
    await page.keyboard.press("Escape")


async def verifier_reglage_et_niveaux(page):
    """La GS a ses procédures ; « Cachée » retire le bouton et se garde ; le mode léger n'a pas de flou."""
    await regler(page, {"mode": "entrainer", "choix": {"calcul": "passage10"}})
    await page.select_option("#procedureReglage", "cachee")
    await page.wait_for_timeout(500)
    verifier(await page.locator("#procedureBouton").count() == 0, "Cachée : pas de bouton")
    verifier(await page.evaluate("RitProgression.config().procedure") == "cachee", "réglage gardé")
    verifier(await page.locator("#zoneDuRituel .rituelCartesCarte").count() == 6, "sans procédure : le rituel marche")
    await page.select_option("#procedureReglage", "demande")
    await page.wait_for_timeout(500)
    await page.evaluate("ritRegler(x=>{x.niveau='GS'}); Rituels.rendre()")
    await page.wait_for_timeout(500)
    await regler(page, {"mode": "entrainer", "periode": 3, "periodeFixe": True, "choix": {"calcul": "doubles"}})
    await page.click("#procedureBouton")
    verifier("doigts" in await page.locator(".procedureDire").inner_text(), "GS : les doubles avec les doigts")
    await page.evaluate("document.body.classList.add('leger')")
    flou = await page.evaluate("getComputedStyle(document.querySelector('#procedureVoile')).backdropFilter")
    verifier(flou in ("none", ""), f"mode léger : pas de flou ({flou})")


async def main():
    """Vérifie le panneau « Comment je fais ? » du calcul mental."""
    async with async_playwright() as playwright:
        navigateur, page = await ouvrir_le_calcul(playwright)
        await verifier_le_panneau(page)
        await verifier_les_pratiques(page)
        await verifier_reglage_et_niveaux(page)
        print("erreurs:", ERREURS or "aucune")
        await navigateur.close()


asyncio.run(main())
