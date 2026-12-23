"""Métiers : un dossier de la classe pas encore joignable à l'ouverture (application Windows lancée avant le client de synchronisation,
accès à redonner dans le navigateur) ne fait perdre ni les métiers de la semaine ni leur historique.
Tant que le dossier n'est pas lu, la carte « Métiers » de l'Accueil l'explique et rien n'est tiré ; dès qu'il est relié,
le dossier garde ses semaines et une nouvelle semaine est tirée avec elles. Prénoms fictifs.
"""

import asyncio
import json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ELEVES = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaby", "Hugo", "Inès", "Jules", "Kim", "Lou"]
BRANCHER = "async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }"
LIRE_LE_FICHIER = "async () => JSON.parse(await Store.lire(Store.chemin('metiers'), true)).semaines"
SEMAINES = {"2026-11-30": {"distrib": ["Alice", "Bruno"]}, "2026-12-07": {"distrib": ["Kim", "Jules"]}}
PREPARER = """s => { Store.set('eleves', {liste: s.eleves, horsTirage: [], niveaux: ['CP']});
  const preferences = structuredClone(Store.get('prefs'));
  preferences.accueil = {version: 1, widgets: [{type: 'metiers', x: 1, y: 1, taille: 'moyen'}]};
  Store.set('prefs', preferences);
  const metiers = structuredClone(Metiers.data()); metiers.semaines = s.semaines; Store.set('metiers', metiers); }"""


async def preparer_le_dossier(page):
    """Relie le dossier, y écrit la classe, la carte « Métiers » de l'Accueil et deux semaines de métiers."""
    await page.goto(url() + "?t=2026-12-10T10:00")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(BRANCHER)
    await page.evaluate(PREPARER, {"eleves": ELEVES, "semaines": SEMAINES})
    await page.evaluate("async () => { clearTimeout(Store.minuterie); await Store.vider(); }")
    verifier(await page.evaluate(LIRE_LE_FICHIER) == SEMAINES, "deux semaines de métiers écrites dans le dossier")


async def ouvrir_sans_le_dossier(page, instant):
    """Rouvre Glacis à « instant » sans que le dossier soit joignable, puis le relie ; rend les semaines du fichier."""
    await page.goto(url() + "?t=" + instant)
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(2000)
    etat = await page.evaluate(
        "({ relie: !!Store.dir, attente: Dossier.enAttente(), aVerser: HorsLigne.liste(),"
        " carte: document.querySelector('.widgetVide')?.textContent || '' })"
    )
    verifier(not etat["relie"] and etat["attente"], f"dossier pas encore lu à l'ouverture ({etat})")
    verifier("metiers" not in etat["aVerser"], f"rien n'est tiré sans le dossier ({etat['aVerser']})")
    verifier("pas encore relié" in etat["carte"], f"la carte « Métiers » l'explique ({etat['carte']})")
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(fond => fond.remove()), 0")
    await page.evaluate(BRANCHER)
    verifier(not await page.evaluate("Dossier.enAttente()"), "dossier relié : plus d'attente")
    await page.wait_for_timeout(1500)  # la carte se redessine, puis l'écriture groupée part (700 ms)
    return await page.evaluate(LIRE_LE_FICHIER)


async def main():
    """Le lendemain, puis la semaine suivante, avec un dossier encore absent à l'ouverture."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
        page = await contexte.new_page()
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await preparer_le_dossier(page)

        semaines = await ouvrir_sans_le_dossier(page, "2026-12-11T08:30")
        verifier(semaines == SEMAINES, f"le lendemain : semaines et historique gardés ({json.dumps(semaines)})")

        semaines = await ouvrir_sans_le_dossier(page, "2026-12-14T08:30")
        nouvelle = semaines.get("2026-12-14", {})
        verifier(
            {k: semaines[k] for k in SEMAINES} == SEMAINES and sum(map(len, nouvelle.values())) == 10,
            f"semaine suivante : historique gardé, dix places tirées dans le dossier relié ({json.dumps(semaines)})",
        )
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
