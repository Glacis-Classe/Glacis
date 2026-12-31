"""Les Résultats déjà ouverts et leurs dialogues disparaissent au verrouillage."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer


async def controler_verrou_au_demarrage(page):
    """Au démarrage : écran de départ, verrou des résultats."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate("""async () => {
      Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno']});
      Store.set('resultats', {...structuredClone(DEFAUTS.resultats),
        competences:[{id:'test', disc:'francais', lib:'Lire des syllabes', per:[2], niv:'CP'}],
        evals:{test:{Alice:{code:'A'}}}});
      const p = Store.get('prefs'); p.codeHash = await Code.empreinte('1234'); Store.set('prefs', p);
    }""")
    await page.click("#btnStart")

    async def taper(chiffres):
        """Tape un code sur le pavé."""
        for chiffre in chiffres:
            await page.locator(f'.codeSecretPave [data-touche="{chiffre}"]').click()

    # « Commencer » demande le code : un remplaçant passe par l'autre bouton
    await page.locator(".codeSecretPave").wait_for()
    assert await page.locator("#start").is_visible()
    await taper("1234")
    # le code se referme 120 ms après le quatrième chiffre : une autre fenêtre ouverte avant l'annulerait
    await page.locator("#start").wait_for(state="hidden")
    await page.evaluate("Code.verrouiller(false)")  # la suite part d'une classe ouverte, résultats fermés
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")

    async def ouvrir():
        """Ouvre les Résultats et attend le pavé du code."""
        # L'édition Remplaçant masque le bouton, mais partage le code de protection.
        await page.evaluate("Resultats.ouvrir(), 0")
        await page.locator(".codeSecretPave").wait_for()
        await taper("1234")
        await page.locator("#vueResultats .resultatsVerrou").wait_for(state="detached")
        await page.wait_for_function("Code.ouvert && vue === 'res'")
        assert "Alice" in await page.locator("#vueResultats").inner_text()

    async def est_verrouille():
        """Lit l'état du verrou des résultats : code ouvert, bouton, contenu masqué."""
        resultat = await page.evaluate("""() => ({
          ouvert:Code.ouvert,
          masque:!!document.querySelector('#vueResultats .resultatsVerrou'),
          donnees:document.querySelector('#vueResultats').textContent.includes('Alice'),
          dialogue:!!document.querySelector('.fondDeDialogue'),
        })""")
        assert resultat == {"ouvert": False, "masque": True, "donnees": False, "dialogue": False}, resultat
        assert await page.evaluate("Resultats.codeDe('test', 'Alice')") == "A"

    await ouvrir()
    await page.evaluate("AccesRapides.ouvrir()")
    await page.click("#chipVerrou")
    await est_verrouille()

    # Un code incorrect puis l'annulation ne réaffichent pas les résultats.
    await page.click("#resultatsEntrerCode")
    await taper("0000")
    await page.locator(".fenetreDialogue", has_text="Code incorrect").wait_for()
    assert await page.locator("#vueResultats .resultatsVerrou").count() == 1
    await page.click(".fenetreDialogue [data-annuler]")
    await est_verrouille()
    return ouvrir, est_verrouille


async def controler_expiration_du_minuteur(ouvrir, est_verrouille, nom, contexte, page, erreurs):
    """Expiration réelle du minuteur, avec la fenêtre des réglages ouverte et une saisie en attente."""
    # Expiration réelle du minuteur : la fenêtre se ferme, ce qui y était écrit n'est pas enregistré.
    await ouvrir()
    await page.click('[data-vue-resultats="appr"]')
    avant = await page.evaluate("Resultats.reg().seuils.A")
    await page.click("#resultatsReglages")
    await page.fill("#resultatsSeuilA", str(avant + 5))
    await page.clock.fast_forward(31 * 60000)
    await est_verrouille()
    assert not await page.locator(".fondDeDialogue").count()
    assert await page.evaluate("Resultats.reg().seuils.A") == avant
    print(f"{nom} : verrouillage manuel, refus du code et expiration avec dialogue vérifiés", flush=True)

    # Une activité récente prolonge l'accès ; l'expiration constatée hors du
    # minuteur doit elle aussi masquer l'écran (par exemple depuis majVerrou).
    await ouvrir()
    await page.clock.fast_forward(29 * 60000)
    await page.click('[data-vue-resultats="saisie"]')
    await page.clock.fast_forward(2 * 60000)
    assert await page.evaluate("Code.ouvert")
    assert await page.locator("#vueResultats .resultatsVerrou").count() == 0
    await page.evaluate("Code.derniere = Date.now() - 31 * 60000; Code.actif()")
    await est_verrouille()

    # Verrouiller depuis un autre écran ne change pas cet écran.
    await ouvrir()
    await page.evaluate("afficherVue('journee')")
    await page.evaluate("AccesRapides.ouvrir()")
    await page.click("#chipVerrou")
    assert await page.evaluate("vue === 'journee' && !Code.ouvert")

    # Sans code défini, l'accès libre aux résultats reste inchangé.
    await page.evaluate("Code.supprimer(); Resultats.ouvrir(), 0")
    await page.clock.fast_forward(31 * 60000)
    assert await page.evaluate("vue === 'res' && !document.querySelector('#vueResultats .resultatsVerrou')")
    assert not erreurs, erreurs
    print(f"{nom} : activité, expiration hors minuteur et accès sans code vérifiés", flush=True)
    await contexte.close()


async def verifier_edition(navigateur, nom, dossier):
    """Vérifie le verrouillage des Résultats sur une édition de la page."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080})
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.clock.install()
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    ouvrir, est_verrouille = await controler_verrou_au_demarrage(page)
    await controler_expiration_du_minuteur(ouvrir, est_verrouille, nom, contexte, page, erreurs)


async def main():
    """Lance le navigateur et vérifie le verrouillage des résultats."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await asyncio.wait_for(verifier_edition(navigateur, "Glacis.html", ""), timeout=60)
            # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
