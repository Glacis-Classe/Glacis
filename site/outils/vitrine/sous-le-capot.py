"""Les captures de « Sous le capot » : Glacis y subit de vrais essais, rien n'est dessiné.

- « signature » : la fiche de versions reçue porte une fausse signature ; Réglages › Mises à jour dit qu'elle est refusée ;
- « texte » : un prénom de la classe fictive contient du code ; il s'affiche comme un texte, sans s'exécuter ;
- « test » : quatre moments de tests/verrouillage_resultats.py, rejoués avec les mêmes clics dans la classe de
  démonstration (test-1 à test-4).

Usage : python outils/vitrine/sous-le-capot.py [noms]        (signature, texte, test)
Écrit vitrine/images/sous-le-capot/<nom>.webp.
"""

import asyncio
import io
import json
import sys

from commun import CACHE, DEMO, VITRINE, ouvrir

LARGEUR, HAUTEUR, ECHELLE = 1280, 720, 2  # taille de la fenêtre, échelle des images
IMAGES = VITRINE / "images" / "sous-le-capot"
MARGE = 14  # ce qu'on garde autour de la partie montrée

# Une fiche de la bonne forme, mais que l'auteur n'a pas signée.
FAUSSE_FICHE = json.dumps({"format": "ma-classe-versions", "contenu": "{}", "signature": "A" * 86 + "=="})
PRENOM_PIEGE = "<img src=x onerror=alert()> Zoé"


async def partie_de(page, selecteurs):
    """La partie de l'écran qui va du premier au dernier de ces éléments, avec un peu de marge."""
    boites = [await page.locator(selecteur).first.bounding_box() for selecteur in selecteurs]
    x = min(boite["x"] for boite in boites) - MARGE
    y = min(boite["y"] for boite in boites) - MARGE
    droite = max(boite["x"] + boite["width"] for boite in boites) + MARGE
    bas = max(boite["y"] + boite["height"] for boite in boites) + MARGE
    return {"x": x, "y": y, "width": droite - x, "height": bas - y}


async def encadrer(page, element):
    """Entoure de miel l'élément à regarder, une fois la fenêtre complètement ouverte."""
    await page.wait_for_timeout(1500)
    await element.evaluate(
        "e => { e.style.cssText += 'outline:3px solid #f3b64f;outline-offset:5px;border-radius:10px;width:fit-content'; }"
    )


async def essayer_signature(page):
    """Sert la fausse fiche à la place du site et demande à Glacis de chercher une mise à jour."""
    await page.route(
        "https://glacis-classe.fr/**",
        lambda route: route.fulfill(
            status=200,
            headers={"access-control-allow-origin": "*"},
            content_type="application/json",
            body=FAUSSE_FICHE,
        ),
    )
    await page.evaluate("ouvrirReglages(), 0")
    await page.click(".reglagesNavigation [data-rub='systeme']")
    await page.click("#miseAJourVerifier")
    await page.wait_for_selector(".miseAJourEtat:has-text('signature invalide')")
    await encadrer(page, page.locator(".miseAJourEtat"))
    return await partie_de(page, [".miseAJourEtat", ".miseAJourNote"])


async def essayer_texte(page):
    """Ajoute à la classe fictive un prénom qui contient du code, puis ouvre la fenêtre Élèves."""
    alertes = []
    page.on("dialog", lambda dialogue: alertes.append(dialogue.message))
    await page.evaluate(
        "piege => { Store.set('eleves', { ...Store.get('eleves'), liste: ['Alice', piege, 'Bruno', 'Chloé', 'David', 'Emma'] }); }",
        PRENOM_PIEGE,
    )
    await page.keyboard.press("t")
    await encadrer(page, page.get_by_text(PRENOM_PIEGE).first)
    assert not alertes, "le code du prénom s'est exécuté"
    return {"x": 227, "y": 80, "width": 827, "height": 330}  # le haut de la fenêtre Élèves : son titre et les prénoms


ESSAIS = {"signature": essayer_signature, "texte": essayer_texte}

# Une compétence évaluée pour chaque élève fictif, et le code de protection 1234 (comme dans le test).
PREPARER_LES_RESULTATS = """async () => {
  const codes = ['A', 'A', 'PA', 'A', 'NA', 'A', 'PA', 'A'];
  const evaluations = Object.fromEntries(Store.get('eleves').liste.map((eleve, rang) => [eleve, { code: codes[rang] }]));
  Store.set('resultats', { ...structuredClone(DEFAUTS.resultats), evals: { test: evaluations },
    competences: [{ id: 'test', disc: 'francais', lib: 'Lire des syllabes', per: [2], niv: 'CP' }] });
  Store.set('prefs', { ...Store.get('prefs'), codeHash: await Code.empreinte('1234') });
}"""
CENTRE = {"x": 190, "y": 107, "width": 900, "height": 506}  # le milieu de la fenêtre, où s'ouvrent les dialogues


async def rejouer_le_test(playwright):
    """Rejoue tests/verrouillage_resultats.py et garde l'image de quatre moments."""
    navigateur, _contexte, page = await ouvrir(playwright, LARGEUR, HAUTEUR, ECHELLE, url=DEMO)
    await page.clock.install()  # comme le test, pour avancer l'horloge de 31 minutes
    await page.goto(DEMO)
    await page.wait_for_timeout(2500)
    await page.add_style_tag(content=CACHE)
    await page.evaluate(PREPARER_LES_RESULTATS)

    async def composer(code):
        for chiffre in code:
            await page.locator(f'.codeSecretPave [data-touche="{chiffre}"]').click()

    async def garder(numero, partie):
        await page.wait_for_timeout(1500)  # la fenêtre a fini de s'ouvrir
        ranger(f"test-{numero}", await page.screenshot(clip=partie), page)

    verrou = page.locator("#vueResultats .resultatsVerrou")
    await page.evaluate("Resultats.ouvrir(), 0")
    await composer("1234")
    await page.locator("#vueResultats", has_text="Alice").wait_for()
    await garder(1, {"x": 40, "y": 0, "width": 900, "height": 506})
    await page.evaluate("AccesRapides.ouvrir()")
    await page.click("#chipVerrou")
    await verrou.wait_for()
    assert "Alice" not in await page.locator("#vueResultats").inner_text()
    await garder(2, CENTRE)
    await page.click("#resultatsEntrerCode")
    await composer("0000")
    await page.locator(".fenetreDialogue", has_text="Code incorrect").wait_for()
    await garder(3, CENTRE)
    await composer("1234")
    await verrou.wait_for(state="detached")
    await page.click('[data-vue-resultats="appr"]')
    await page.click("#resultatsInfosLivret")
    await page.fill("#livretCodeEtablissement", "0001234A")  # établissement inventé
    await garder(4, CENTRE)
    await page.clock.fast_forward(31 * 60000)
    await verrou.wait_for()
    assert not await page.locator(".fondDeDialogue").count()
    await navigateur.close()


def ranger(nom, octets, page):
    """Écrit une capture en WebP et dit si la page a signalé une erreur."""
    from PIL import Image

    image = Image.open(io.BytesIO(octets)).convert("RGB")
    IMAGES.mkdir(parents=True, exist_ok=True)
    chemin = IMAGES / f"{nom}.webp"
    image.save(chemin, quality=84, method=6)
    print(nom, image.size, f"{chemin.stat().st_size // 1024} Ko", "erreurs :", page.errs[:2])


async def photographier(playwright, nom):
    """Joue l'essai, puis range l'image de la partie qui en montre le résultat."""
    if nom == "test":
        return await rejouer_le_test(playwright)
    navigateur, _contexte, page = await ouvrir(playwright, LARGEUR, HAUTEUR, ECHELLE, url=DEMO)
    partie = await ESSAIS[nom](page)
    ranger(nom, await page.screenshot(clip=partie), page)
    await navigateur.close()


async def tout(noms):
    """Les captures demandées, ensemble."""
    from playwright.async_api import async_playwright

    async with async_playwright() as playwright:
        await asyncio.gather(*(photographier(playwright, nom) for nom in noms))


if __name__ == "__main__":
    asyncio.run(tout(sys.argv[1:] or [*ESSAIS, "test"]))
