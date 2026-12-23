"""Outil « Tableau des nombres » : limites 59/79/99/100, début 0 ou 1, cacher, colorier, lignes, colonnes, mystère."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

VIS = "[...document.querySelectorAll('#tableauNombresGrille .tableauNombresCase[data-nombre-case]')].map(c => c.textContent)"


async def ouvrir_le_tableau_des_nombres(navigateur, errs, largeur, hauteur):
    """Ouvre le tableau des nombres et vérifie ses tailles."""
    page = await (await navigateur.new_context(viewport={"width": largeur, "height": hauteur})).new_page()
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    # dans la grille des Outils
    await page.evaluate("Outils.ouvrir()")
    await page.wait_for_timeout(500)
    verifier(
        await page.locator('#panneau-outils [data-outil-classe="tabnombres"]').count() == 1, "outil proposé dans Outils"
    )
    await page.click('#panneau-outils [data-outil-classe="tabnombres"]')
    await page.wait_for_timeout(700)
    verifier(
        await page.evaluate("document.getElementById('panneau-tabnombres')?.classList.contains('mini')"),
        "fenêtre minimale réductible",
    )
    await page.click("#panneau-tabnombres .boutonReglagesPanneau")  # le tiroir ⚙ porte la limite et le premier nombre
    await page.wait_for_timeout(300)
    for maximum, n, prem, dern in ((59, 60, "0", "59"), (79, 80, "0", "79"), (99, 100, "0", "99")):
        await page.click(f'#panneau-tabnombres [data-max="{maximum}"]')
        await page.wait_for_timeout(200)
        visibles = await page.evaluate(VIS)
        verifier(
            len(visibles) == n and visibles[0] == prem and visibles[-1] == dern,
            f"jusqu'à {maximum} : {len(visibles)} nombres, {visibles[:1]}…{visibles[-1:]}",
        )
    await page.click('#panneau-tabnombres [data-max="100"]')
    await page.wait_for_timeout(200)
    visibles = await page.evaluate(VIS)
    verifier(
        len(visibles) == 101 and visibles[0] == "0" and visibles[-1] == "100",
        f"jusqu'à 100 dès 0 : {len(visibles)} nombres, {visibles[:1]}…{visibles[-1:]}",
    )
    await page.click('#panneau-tabnombres [data-deb="1"]')
    await page.wait_for_timeout(200)
    visibles = await page.evaluate(VIS)
    verifier(
        len(visibles) == 100 and visibles[0] == "1" and visibles[-1] == "100",
        f"jusqu'à 100 dès 1 : {len(visibles)} nombres, {visibles[:1]}…{visibles[-1:]}",
    )
    await page.screenshot(path=f"tableau-nombres-100-{largeur}.png")
    await page.click('#panneau-tabnombres [data-deb="0"]')
    await page.wait_for_timeout(200)
    await page.click('#panneau-tabnombres [data-max="99"]')
    await page.click('#panneau-tabnombres [data-deb="1"]')
    await page.wait_for_timeout(200)
    visibles = await page.evaluate(VIS)
    verifier(
        visibles[0] == "1" and visibles[-1] == "99" and len(visibles) == 99,
        f"dès 1 jusqu'à 99 : {visibles[:2]}…{visibles[-1:]}",
    )
    await page.click('#panneau-tabnombres [data-deb="0"]')
    await page.click("#panneau-tabnombres .boutonReglagesPanneau")  # referme le tiroir : il couvre la droite du tableau
    await page.wait_for_timeout(300)
    return page


async def verifier_cacher_et_montrer(page):
    """Vérifie qu'on cache et montre un nombre, une ligne, une colonne."""
    # cacher / montrer un nombre, une ligne, une colonne
    await page.click('#tableauNombresGrille [data-nombre-case="37"]')
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("document.querySelector('#tableauNombresGrille [data-nombre-case=\"37\"]').textContent")
        == "",
        "37 caché",
    )
    await page.click('#tableauNombresGrille [data-nombre-case="37"]')
    verifier(
        await page.evaluate("document.querySelector('#tableauNombresGrille [data-nombre-case=\"37\"]').textContent")
        == "37",
        "37 montré",
    )
    await page.click('#tableauNombresGrille [data-lig="4"]')
    await page.wait_for_timeout(100)
    resultat = await page.evaluate(
        '[40,41,49,50].map(n => document.querySelector(`#tableauNombresGrille [data-nombre-case="${n}"]`).textContent)'
    )
    verifier(resultat == ["", "", "", "50"], f"ligne des 40 cachée : {resultat}")
    await page.click('#tableauNombresGrille [data-col="7"]')
    await page.wait_for_timeout(100)
    resultat = await page.evaluate(
        '[7,17,97,8].map(n => document.querySelector(`#tableauNombresGrille [data-nombre-case="${n}"]`).textContent)'
    )
    verifier(resultat == ["", "", "", "8"], f"colonne des 7 cachée : {resultat}")
    await page.click("#tableauNombresToutMontrer")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.cache').length") == 0,
        "tout montrer",
    )
    return resultat


async def verifier_colorier(largeur, page, resultat):
    """Vérifie le coloriage et le nombre mystère."""
    # colorier
    await page.click('#panneau-tabnombres [data-mode="colorier"]')
    await page.click('#panneau-tabnombres [data-coul="#8fd9a0"]')
    await page.click('#tableauNombresGrille [data-nombre-case="25"]')
    await page.wait_for_timeout(100)
    verifier(
        "8fd9a0"
        in await page.evaluate(
            "document.querySelector('#tableauNombresGrille [data-nombre-case=\"25\"]').getAttribute('style')"
        ),
        "25 colorié en vert",
    )
    # nombre mystère, cacher au hasard
    await page.click("#tableauNombresMystere")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(
            "document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.myst').length === 1 && document.querySelector('#tableauNombresGrille .tableauNombresCase.myst').textContent === '?'"
        ),
        "nombre mystère",
    )
    await page.click("#tableauNombresHasard")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.cache').length")
        == 10,
        "dix nombres cachés au hasard",
    )
    # tout tient dans la fenêtre
    resultat = await page.evaluate(
        "(() => { const p = document.getElementById('panneau-tabnombres').getBoundingClientRect(), c = [...document.querySelectorAll('#tableauNombresGrille .tableauNombresCase')].at(-1).getBoundingClientRect(); return c.bottom <= p.bottom + 1 && c.right <= p.right + 1; })()"
    )
    verifier(resultat, f"grille entière visible à {largeur} px")
    await page.screenshot(path=f"tableau-nombres-{largeur}.png")
    await page.context.close()


async def main():
    """Vérifie le tableau des nombres : cacher et montrer un nombre, une ligne, une colonne, et colorier."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = []
        for largeur, hauteur in ((1920, 1080), (1366, 768)):
            page = await ouvrir_le_tableau_des_nombres(navigateur, errs, largeur, hauteur)
            resultat = await verifier_cacher_et_montrer(page)
            await verifier_colorier(largeur, page, resultat)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
