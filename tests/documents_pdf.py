"""La télécommande vise le PDF visible au premier plan, sans agir derrière."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer
from pdf_fixtures import pdf_pages


async def verifier(navigateur, nom, dossier):
    """Ouvre deux PDF et vérifie que la télécommande vise le PDF visible au premier plan, sans agir derrière."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste:['Alice']})")
    await page.click("#btnStart")
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.evaluate(
        """async b64 => {
      const blob = new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'});
      await FenDoc.ouvrir({type:'doc', nom:'un.pdf', fichier:blob});
      await FenDoc.ouvrir({type:'doc', nom:'deux.pdf', fichier:blob});
      window._docA = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'un.pdf');
      window._docB = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'deux.pdf');
      window._jourTest = 0; window._ritTest = 0;
      Deroule.demarrer = Deroule.suivante = Deroule.precedente = () => { window._jourTest++; };
      Rituels.toucheOnglet = () => { window._ritTest++; };
      document.activeElement?.blur();
    }""",
        base64.b64encode(pdf_pages(4)).decode(),
    )

    async def touche(cle, page_a, page_b):
        """Appuie sur une touche et attend que les deux PDF soient sur les pages attendues, sans qu'un rituel ne réagisse."""
        await page.keyboard.press(cle)
        await page.wait_for_function(
            "([a,b]) => _docA.page === a && _docB.page === b", arg=[page_a, page_b], timeout=10000
        )  # attente d'un état : 10 s laissent de la marge à un poste chargé
        assert await page.evaluate("[_jourTest, _ritTest]") == [0, 0]

    await touche("PageDown", 1, 2)
    await touche("PageUp", 1, 1)
    await touche("PageUp", 1, 1)
    await page.evaluate("Panneaux.devant(_docA.panneau)")
    await touche("PageDown", 2, 1)
    await page.evaluate("afficherVue('rit')")
    await touche("PageDown", 3, 1)

    # Les champs de saisie et les modificateurs conservent leurs touches.
    await page.evaluate("""() => {
      const i = document.createElement('input'); i.id = 'saisieTest'; _docA.panneau.append(i);
      const e = document.createElement('div'); e.id = 'editionTest'; e.contentEditable = 'true'; _docA.panneau.append(e);
    }""")
    for selecteur in ["#saisieTest", "#editionTest"]:
        await page.locator(selecteur).press("PageDown")
        assert await page.evaluate("_docA.page") == 3
    resultat = await page.evaluate("""() => {
      document.activeElement?.blur(); const ev = new KeyboardEvent('keydown', {key:'PageDown', ctrlKey:true, bubbles:true, cancelable:true});
      document.body.dispatchEvent(ev); return [ev.defaultPrevented, _docA.page];
    }""")
    assert resultat == [False, 3], resultat
    await page.evaluate("Dialogue.confirmer('Test de navigation'), 0")
    await page.keyboard.press("PageDown")
    assert await page.evaluate("_docA.page") == 3
    await page.click(".fenetreDialogue [data-annuler]")
    await page.evaluate("OUTILS.find(o => o.id === 'horloge').ouvrir(); document.activeElement?.blur()")
    await page.keyboard.press("PageDown")
    assert await page.evaluate("[_docA.page, _docB.page, _ritTest]") == [3, 1, 1]
    await page.evaluate("Panneaux.fermer('horloge'); window._ritTest = 0")

    # Une fenêtre réduite n'est pas la cible ; le PDF visible prend le relais.
    await page.evaluate("Panneaux.devant(_docA.panneau); Fenetres.reduire(_docA.id); document.activeElement?.blur()")
    await touche("PageDown", 3, 2)
    await page.evaluate("Fenetres.restaurer(_docA.id); document.activeElement?.blur()")
    await page.wait_for_timeout(300)
    await touche("PageDown", 4, 2)
    # Après fermeture des PDF, le comportement des rituels reste disponible.
    await page.evaluate("Panneaux.fermer(_docA.id); Panneaux.fermer(_docB.id)")
    await page.keyboard.press("PageDown")
    assert await page.evaluate("_ritTest") == 1
    assert not erreurs, erreurs
    print(f"{nom} : cible active, saisie, dialogue, réduction et retour aux rituels vérifiés")
    await contexte.close()


async def main():
    """Lance le navigateur et vérifie la télécommande des PDF dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier(navigateur, "Glacis.html", ""), 45)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
