"""Conversion des noms (coeur/conversion-noms.js, docs/reference/DONNEES.md § 5 bis) : une donnée écrite par un essai
plus ancien, avec les anciens noms courts de ses propriétés, est relue avec les noms entiers, puis réécrite avec eux.

Formes vérifiées (une section par forme appliquée de src/coeur/noms-des-formats.js) :
- outilEncre (clé du navigateur PREFIXE_DES_CLES + « -encre ») : le réglage du stylo et du surligneur écrit avec « c » et « e » est
  relu (couleur et épaisseur retrouvées, boutons allumés dans la palette), puis réécrit avec « couleur » et « epaisseur »
  au réglage suivant, sans aucun ancien nom.
Fichiers du dossier (en attendant l'appel du stockage, posé à la vague 2) : ConversionNoms.convertirDossier, appelé
comme le fera Store.charger sur un vrai dossier, avec une forme d'essai sur reglages/metiers.json : la copie
« sauvegardes/avant-conversion-des-noms_… » contient le fichier d'origine, octet pour octet, et Glacis la reconnaît
comme une sauvegarde restaurable (Sauvegarde.liste, Sauvegarde.contenu) ; le fichier est réécrit avec le nouveau nom ;
un second passage ne fait rien.
"""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# le réglage tel qu'un essai d'avant le 4 décembre 2026 l'écrivait (surligneur vert, épaisseur fine ; stylo rouge, épaisse)
ENCRE_ANCIENNE = {"mine": "surligneur", "stylo": {"c": "#d23b3b", "e": 2}, "surligneur": {"c": "#7ee07e", "e": 0}}


async def outil_encre(navigateur):
    """Le réglage ancien des outils d'encre est relu, montré dans la palette, puis réécrit avec les nouveaux noms."""
    contexte = await navigateur.new_context(viewport={"width": 1280, "height": 800})
    await contexte.add_init_script(f"localStorage.setItem('glacis-encre', {json.dumps(json.dumps(ENCRE_ANCIENNE))})")
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + "?t=2026-11-17T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    reglage = await page.evaluate("Encre.reglage()")
    verifier(
        reglage
        == {
            "mine": "surligneur",
            "stylo": {"couleur": "#d23b3b", "epaisseur": 2},
            "surligneur": {"couleur": "#7ee07e", "epaisseur": 0},
            "gomme": 1,
        },
        f"réglage ancien relu avec les nouveaux noms : {reglage}",
    )
    palette = await page.evaluate("Encre.htmlPalette('ecrire')")
    verifier(
        'class="echantillonCouleur on" data-couleur-encre="#7ee07e"' in palette
        and 'class="enTaille on" data-epaisseur-encre="0"' in palette,
        "la palette allume la couleur et l'épaisseur relues",
    )
    await page.evaluate("Encre.regler(reglage => (reglage.gomme = 2))")
    ecrit = await page.evaluate("JSON.parse(localStorage.getItem('glacis-encre'))")
    verifier(
        ecrit["stylo"] == {"couleur": "#d23b3b", "epaisseur": 2}
        and ecrit["surligneur"] == {"couleur": "#7ee07e", "epaisseur": 0}
        and ecrit["gomme"] == 2,
        f"réécrit avec les nouveaux noms au réglage suivant : {ecrit}",
    )
    print("erreurs:", errs or "aucune")
    await contexte.close()


# une forme d'essai : le nombre d'élèves d'un métier, écrit « nb » (la vraie forme « posteMetier » n'est pas appliquée)
TABLE_ESSAI = """{ poste: { description: "essai", sources: { "dossier:metiers": ["postes[]"] },
  autrefois: { nombre: "nb" }, modules: ["eleves/metiers.js"], applique: "2026-12-04" } }"""
CONVERTIR = (
    "(async () => { const table = %s; return ConversionNoms.convertirDossier({ metiers: await Store.lire(Store.chemin('metiers')) },"
    " { chemin: k => Store.chemin(k), ecrire: (c, t) => Store.ecrire(c, t), table }); })()" % TABLE_ESSAI
)


async def dossier_ancien(navigateur):
    """Un fichier du dossier écrit avec un ancien nom : copie restaurable d'abord, puis fichier réécrit ; idempotent."""
    contexte = await navigateur.new_context(viewport={"width": 1280, "height": 800})
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + "?t=2026-11-17T10:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    ancien = json.dumps({"postes": [{"id": "date", "nom": "Date", "nb": 1, "icone": "calendrier"}]}, indent=2)
    await page.evaluate(f"Store.ecrire(Store.chemin('metiers'), {json.dumps(ancien)})")
    resultat = await page.evaluate(CONVERTIR)
    verifier(
        resultat["convertis"] == ["metiers"] and resultat["erreur"] is None, f"fichier ancien converti : {resultat}"
    )
    nom = resultat["sauvegarde"]
    copie = await page.evaluate(
        f"(async () => [(await Sauvegarde.liste()).includes('{nom}'), (await Sauvegarde.contenu('{nom}')).map(({{chemin, contenu}}) => ({{chemin, texte: contenu}}))])()"
    )
    verifier(
        copie[0] and copie[1] == [{"chemin": "reglages/metiers.json", "texte": ancien}],
        f"copie restaurable, texte d'origine : {copie}",
    )
    relu = json.loads(await page.evaluate("Store.lire(Store.chemin('metiers'))"))
    verifier(
        relu["postes"][0] == {"id": "date", "nom": "Date", "nombre": 1, "icone": "calendrier"}
        and relu["versionDesNoms"] == "2026-12-04",
        f"fichier réécrit avec le nouveau nom et la marque : {relu}",
    )
    encore = await page.evaluate(CONVERTIR)
    verifier(encore["convertis"] == [] and encore["sauvegarde"] is None, f"second passage : rien à faire ({encore})")
    print("erreurs:", errs or "aucune")
    await contexte.close()


async def main():
    """Une section par forme appliquée, dans un seul navigateur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await outil_encre(navigateur)
        await dossier_ancien(navigateur)
        await navigateur.close()


asyncio.run(main())
