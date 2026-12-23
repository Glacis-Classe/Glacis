"""Tableaux › Numération, la dizaine suit l'alignement des unités (3 décembre 2026, maquette validée le 2 décembre) :
une colonne de 10 cubes donne une dizaine debout, une rangée une dizaine couchée (même si le réglage dit l'inverse), une
rangée en biais garde ses couleurs dans l'ordre de lecture, un tas garde le sens des réglages ; le paquet se pose là où
étaient les unités ; « Casser » rend une colonne pour une dizaine debout ; dix dizaines debout font une centaine en
colonnes, qui se casse en dizaines debout ; animation sans erreur."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

POSER = """(liste) => { const ids = []; Manip.ecrire(etat => { etat.items = liste.map(([rang, x, y, plus], i) => {
  const id = 'e' + i; ids.push(id); return {id, rang, x, y, ...(plus || {})}; }); });
  Manip.majTotal(); Tableau.rendre(); return ids; }"""
PAQUET = "(liste) => { Manip.choisis = new Set(liste); Manip.choisir('paquet'); }"
CASSER = "(id) => { Manip.casser(Manip.etat().items.find(i => i.id === id), document.querySelector('#surfaceDuTableau .tableauNumerationZone')); }"
TAILLE = """(id) => (r => [Math.round(r.width), Math.round(r.height)])(document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"]`).getBoundingClientRect())"""
COULEURS = [
    "#d23b3b",
    "#2f6fd6",
    "#2a8f51",
    "#e0761e",
    "#7048c2",
    "#d1497b",
    "#1d2733",
    "#f2b705",
    "#d23b3b",
    "#2f6fd6",
]


async def ouvrir(navigateur, reduit=True, sens="h"):
    """Le tableau de numération en mode Matériel, dizaines en barres de cubes, sens des réglages donné."""
    contexte = await navigateur.new_context(
        viewport={"width": 1600, "height": 900}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(900)
    await page.evaluate(
        "sens => { Tableau.regler(x => { x.type = 'maths'; x.maths.boitesStyle = {repr: 'barre', sens, cinq: true}; }); Tableau.ouvrir(); }",
        sens,
    )
    await page.wait_for_timeout(600)
    return page, erreurs


async def former(page, liste):
    """Pose les éléments, en fait un paquet, rend les éléments du tableau ensuite."""
    ids = await page.evaluate(POSER, liste)
    await page.wait_for_timeout(250)
    await page.evaluate(PAQUET, ids)
    await page.wait_for_timeout(400)
    return await page.evaluate("Manip.etat().items")


async def unites_alignees(page):
    """Colonne, rangée contre le réglage, rangée en biais avec ses couleurs, tas."""
    colonne = [["u", 0.4, 0.05 + i * 0.06, {"numero": i}] for i in range(10)]
    elements = await former(page, colonne)
    dizaine = elements[0] if len(elements) == 1 else {}
    largeur, hauteur = await page.evaluate(TAILLE, dizaine.get("id", ""))
    verifier(
        dizaine.get("sens") == "v" and hauteur > 4 * largeur,
        f"colonne → dizaine debout ({dizaine}, {largeur}×{hauteur})",
    )
    verifier(
        0.3 < dizaine.get("x", 0) < 0.45, f"la dizaine debout reste là où était la colonne (x = {dizaine.get('x')})"
    )

    rangee = [["u", 0.05 + i * 0.05, 0.3, {"numero": i}] for i in range(10)]
    await page.evaluate("Tableau.regler(x => { x.maths.boitesStyle.sens = 'v'; }), 0")
    elements = await former(page, rangee)
    verifier(elements[0].get("sens") == "h", f"rangée → dizaine couchée, même avec le réglage « debout » ({elements})")

    biais = [["u", 0.05 + i * 0.05, 0.55 - i * 0.03, {"numero": i, "couleur": COULEURS[i]}] for i in range(10)]
    elements = await former(page, biais)
    verifier(
        elements[0].get("sens") == "h" and elements[0].get("couleurs") == COULEURS,
        f"rangée en biais : couchée, couleurs dans l'ordre de lecture ({elements[0]})",
    )

    tas = [["u", 0.3 + (i % 3) * 0.03, 0.3 + (i // 3) * 0.05, {"numero": i}] for i in range(10)]
    elements = await former(page, tas)
    verifier("sens" not in elements[0], f"un tas garde le sens des réglages ({elements[0]})")
    await page.evaluate("Tableau.regler(x => { x.maths.boitesStyle.sens = 'h'; }), 0")


async def casse_et_centaine(page):
    """La casse d'une dizaine debout, dix dizaines debout, la casse de leur centaine."""
    elements = await former(page, [["u", 0.4, 0.05 + i * 0.06, {"numero": i}] for i in range(10)])
    await page.evaluate(CASSER, elements[0]["id"])
    await page.wait_for_timeout(400)
    unites = await page.evaluate("Manip.etat().items")
    etendueX = max(unite["x"] for unite in unites) - min(unite["x"] for unite in unites)
    etendueY = max(unite["y"] for unite in unites) - min(unite["y"] for unite in unites)
    verifier(
        len(unites) == 10 and etendueY > 3 * etendueX,
        f"la dizaine debout se casse en colonne ({etendueX:.2f} × {etendueY:.2f})",
    )

    dizaines = [["d", 0.05 + i * 0.06, 0.1, {"sens": "v"}] for i in range(10)]
    elements = await former(page, dizaines)
    centaine = elements[0] if len(elements) == 1 else {}
    verifier(
        centaine.get("rang") == "c" and centaine.get("sens") == "v",
        f"dix dizaines debout → centaine en colonnes ({centaine})",
    )
    await page.evaluate(CASSER, centaine.get("id", ""))
    await page.wait_for_timeout(400)
    sens = [i.get("sens") for i in await page.evaluate("Manip.etat().items")]
    verifier(sens == ["v"] * 10, f"la centaine se casse en dizaines debout ({sens})")


async def main():
    """Les gestes sans animation, puis une colonne et sa casse avec les animations."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir(navigateur)
        await unites_alignees(page)
        await casse_et_centaine(page)
        await page.screenshot(path="dizaine-alignement.png")
        verifier(not erreurs, f"aucune erreur : {erreurs}")
        await page.context.close()
        page, erreurs = await ouvrir(navigateur, reduit=False)
        elements = await former(page, [["u", 0.4, 0.05 + i * 0.06, {"numero": i}] for i in range(10)])
        await page.wait_for_timeout(900)
        await page.evaluate(CASSER, elements[0]["id"])
        await page.wait_for_timeout(1200)
        verifier(not erreurs, f"animations sans erreur : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
