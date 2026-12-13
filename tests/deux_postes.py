"""Deux postes ouverts en même temps (chantier du 14 novembre 2026) : chaque poste écrit son fichier
reglages/postes/<identifiant>.json ; un autre poste vu depuis moins de 3 minutes suspend les écritures automatiques
(métiers de la nouvelle semaine, actions « Automatique » de l'assistant), qui restent faisables d'un clic ; seul,
le poste reprend ses automatismes."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

ERREURS = []


def verifier(condition, message):
    if not condition:
        ERREURS.append(message)
        print("ERR", message)


async def ouvrir_le_poste_sans_verrou(playwright):
    """Ouvre le poste qui n'a pas le verrou et vérifie ce qu'il montre."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    page.on("pageerror", lambda e: ERREURS.append(str(e)))
    await page.goto(url())
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate("""async () => {
          const d = await navigator.storage.getDirectory();
          for await (const n of d.keys()) await d.removeEntry(n, {recursive:true});
          await Dossier.brancher(d);
          Store.set('eleves', {liste:['Alice', 'Bruno', 'Chloé', 'Driss', 'Emma', 'Farid']});
          const m = structuredClone(Metiers.data()); m.semaines = {}; m.exclus = [];
          if (!m.postes.length) m.postes = [{id:'p1', nom:'Facteur', nombre:2, icone:'courrier'}];
          Store.set('metiers', m);
        }""")
    # 1. le fichier de ce poste est écrit
    await page.evaluate("Dossier.ecrireVerrou()")
    await page.wait_for_timeout(300)
    moi = await page.evaluate(
        """async () => JSON.parse(await Store.lire('reglages/postes/' + Dossier.posteId() + '.json'))"""
    )
    verifier(moi and moi.get("id") and moi.get("maj"), f"fichier de ce poste : {moi}")
    verifier(await page.evaluate("Dossier.autrePoste()") is None, "autre poste vu alors qu'il n'y en a pas")

    # 2. un autre poste ouvert il y a une minute : rien n'est tiré tout seul
    await page.evaluate("""async () => {
          await Store.ecrire('reglages/postes/autre.json', JSON.stringify({poste:'PC de la maison', id:'autre', maj:new Date(Date.now() - 60000).toISOString()}));
          await Dossier.lirePostes();
        }""")
    verifier(
        (await page.evaluate("Dossier.autrePoste()") or {}).get("poste") == "PC de la maison", "autre poste non vu"
    )
    sem = await page.evaluate("Metiers.semaine()")
    auto = await page.evaluate("""async () => {
          const a = Actions.trouver('metiers'), o = {definition: a, id:'metiers', mode:'auto', cle:'metiers:' + Metiers.semaine()};
          const r = await Assistant.automatismes({dossier:true, actions:[o]});
          return [r, !!Metiers.data().semaines[Metiers.semaine()]];
        }""")
    verifier(auto == [False, False], f"action automatique faite malgré l'autre poste : {auto}")
    await page.evaluate("Tirage.ouvrir('metiers')")
    await page.wait_for_timeout(500)
    verifier(
        await page.locator("#metiersAttribuerIci").count() == 1,
        "panneau des métiers : pas de bouton « Attribuer ici »",
    )
    verifier(
        not await page.evaluate("!!Metiers.data().semaines[Metiers.semaine()]"),
        "métiers tirés à l'ouverture du panneau malgré l'autre poste",
    )
    return navigateur, page, auto


async def verifier_attribuer_les_metiers_ici(navigateur, page, auto):
    """Vérifie qu'un clic sur « Attribuer les métiers ici » attribue les métiers à ce poste."""
    # un clic les attribue ici
    await page.click("#metiersAttribuerIci")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("!!Metiers.data().semaines[Metiers.semaine()]"),
        "« Attribuer les métiers ici » sans effet",
    )

    # 3. l'autre poste fermé depuis 10 minutes : l'action automatique reprend
    await page.evaluate("""async () => {
          const m = structuredClone(Metiers.data()); delete m.semaines[Metiers.semaine()]; Store.set('metiers', m);
          await Store.ecrire('reglages/postes/autre.json', JSON.stringify({poste:'PC de la maison', id:'autre', maj:new Date(Date.now() - 600000).toISOString()}));
          await Dossier.lirePostes();
        }""")
    verifier(await page.evaluate("Dossier.autrePoste()") is None, "poste fermé depuis 10 minutes encore vu")
    auto = await page.evaluate("""async () => {
          const a = Actions.trouver('metiers'), o = {definition: a, id:'metiers', mode:'auto', cle:'metiers:' + Metiers.semaine() + ':2'};
          const r = await Assistant.automatismes({dossier:true, actions:[o]});
          return [r, !!Metiers.data().semaines[Metiers.semaine()]];
        }""")
    verifier(auto == [True, True], f"action automatique non faite, poste seul : {auto}")

    # 4. ancien poste (avant ce chantier) : seulement reglages/poste-actif.json
    await page.evaluate("""async () => {
          await Store.ecrire('reglages/poste-actif.json', JSON.stringify({poste:'Ancien PC', id:'ancien', maj:new Date().toISOString()}));
          await Dossier.lirePostes();
        }""")
    verifier(
        (await page.evaluate("Dossier.autrePoste()") or {}).get("poste") == "Ancien PC",
        "ancien fichier commun non lu",
    )
    await navigateur.close()


async def main():
    """Vérifie qu'avec deux postes sur le même dossier, le poste qui n'a pas le verrou peut attribuer les métiers ici d'un clic."""
    async with async_playwright() as playwright:
        navigateur, page, auto = await ouvrir_le_poste_sans_verrou(playwright)
        await verifier_attribuer_les_metiers_ici(navigateur, page, auto)
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
