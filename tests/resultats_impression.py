"""Impression du bilan des résultats : aucun élève ni aucune compétence ne manque sur le papier, quel que soit leur nombre."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

DISCIPLINES = ["francais", "maths", "qlm", "emc", "eps", "anglais", "arts"]

# Ce que le papier cacherait : les lignes et les textes qui dépassent de leur page, et les dessins sans taille.
CE_QUI_DEPASSE = """() => [...document.querySelectorAll(".pageA4")].flatMap(page => {
  const cachee = getComputedStyle(page).overflow !== "visible", bas = page.getBoundingClientRect().bottom;
  return [...page.querySelectorAll("tr, li, p, h3")]
    .filter(ligne => cachee && ligne.getBoundingClientRect().bottom > bas + 1).map(ligne => ligne.textContent.trim().slice(0, 40));
}).concat([...document.querySelectorAll("svg")].filter(dessin => dessin.getBoundingClientRect().height > 40).map(() => "un dessin sans taille"))"""


def noms_de_la_classe(nombre):
    """Des prénoms inventés, numérotés pour se compter."""
    return [f"Élève{rang:02}" for rang in range(1, nombre + 1)]


async def poser_les_resultats(page, noms, par_discipline):
    """Pose une classe et ses résultats : chaque élève est évalué sur chaque compétence."""
    await page.evaluate(
        """([noms, disciplines, combien]) => {
      const competences = disciplines.flatMap(disc => Array.from({length: combien}, (_, rang) =>
          ({id: disc + rang, disc, lib: `Compétence ${rang + 1} de ${disc}`, per: [1], prog: PROG_TOUT.find(attendu => attendu.n === "CP").id}))),
        codes = ["A", "PA", "NA", "D"];
      const evals = Object.fromEntries(competences.map((competence, i) => [competence.id,
        Object.fromEntries(noms.map((nom, j) => [nom, {code: codes[(i + j) % 4], date: "2026-10-01"}]))]));
      Store.set("eleves", {...Store.get("eleves"), liste: noms, horsTirage: []});
      Resultats.enregistrer({...Store.get("resultats"), competences, evals, note: 20});
      Resultats.rendre();
    }""",
        [noms, DISCIPLINES, par_discipline],
    )


async def imprimer(navigateur, page, sous_vue):
    """Imprime une vue du bilan ; rend le texte de chaque page de la fiche, ce qui dépasse et le format des feuilles."""
    await page.click(f'[data-sous-vue-resultats="{sous_vue}"]')
    await page.click("#resultatsImprimer")
    await page.wait_for_timeout(200)
    document = await page.evaluate(
        "document.querySelector('#feuilleImpressionFiche').contentDocument.documentElement.outerHTML"
    )
    feuille = await navigateur.new_page()
    await feuille.set_content(document)
    await feuille.emulate_media(media="print")
    textes = await feuille.evaluate("[...document.querySelectorAll('.pageA4')].map(fiche => fiche.textContent)")
    depasse = await feuille.evaluate(CE_QUI_DEPASSE)
    pdf = await feuille.pdf(prefer_css_page_size=True, print_background=True)
    await feuille.close()
    return textes, depasse, pdf.count(b"/Type /Page") - pdf.count(b"/Type /Pages")


async def verifier_une_classe(navigateur, page, nombre, par_discipline, feuilles_de_la_classe):
    """Les trois impressions d'une classe : tous les élèves y sont, rien ne dépasse, pas de feuille en trop."""
    noms = noms_de_la_classe(nombre)
    await poser_les_resultats(page, noms, par_discipline)
    textes, depasse, feuilles = await imprimer(navigateur, page, "classe")
    verifier(not depasse, f"classe de {nombre} : rien ne manque sur le papier : {depasse[:5]}")
    verifier(
        all(nom in textes[0] for nom in noms) and "Moyenne de la classe" in textes[0], "tous les élèves, la moyenne"
    )
    verifier(
        len(textes) == nombre + 1 and feuilles == nombre + feuilles_de_la_classe,
        f"classe de {nombre} : {feuilles_de_la_classe} feuille(s) puis une par élève : {feuilles} feuilles",
    )
    textes, depasse, _ = await imprimer(navigateur, page, "comp")
    verifier(not depasse, f"par compétence : rien ne manque sur le papier : {depasse[:5]}")
    attendues = [f"Compétence {par_discipline} de {disc}" for disc in DISCIPLINES]
    verifier(all(texte in textes[0] for texte in attendues), "toutes les compétences sont imprimées")
    _, depasse, feuilles = await imprimer(navigateur, page, "eleve")
    verifier(not depasse and feuilles == 1, f"un élève : une feuille, rien ne manque : {feuilles}, {depasse[:5]}")


async def main():
    """Imprime une classe ordinaire, puis une classe nombreuse avec beaucoup de compétences."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page(viewport={"width": 1366, "height": 768})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T17:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(700)
        await page.evaluate("window.__sansImpression = true")
        await page.click('.boutonLateral[data-act="resultats"]')
        await page.click('[data-vue-resultats="bilan"]')
        await verifier_une_classe(navigateur, page, 24, 3, 1)
        await verifier_une_classe(navigateur, page, 34, 6, 2)
        verifier(not errs, f"erreurs JS : {errs}")
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
