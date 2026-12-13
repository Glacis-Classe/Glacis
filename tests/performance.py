"""Mesure de performance (critère 11 : « performance pas plus mauvaise » à chaque lot).

    python3 tests/performance.py                 mesure la page construite (dist/Glacis.html) et affiche le tableau
    python3 tests/performance.py --reference     idem, et note le résultat dans tests/performance-reference.json
    python3 tests/performance.py --comparer      mesure, puis compare à la référence (code de sortie 1 si une mesure
                                                 dépasse la référence de plus de la marge)

Méthode : Chromium sans interface, 1920 × 1080, classe de démonstration, date fixe ;
processeur normal puis ralenti × 4 (Emulation.setCPUThrottlingRate). Chaque mesure est prise 5 fois, on garde la
médiane (une machine partagée varie d'une prise à l'autre : la marge de comparaison est de 25 %).

- page prête : de la demande de la page à DOMContentLoaded (lecture et exécution du programme) ;
- accueil affiché : de la demande de la page à l'Accueil de la classe dessiné (démonstration démarrée) ;
- tas JavaScript : mémoire employée une fois l'Accueil affiché, après ramasse-miettes ;
- travail au repos : temps de calcul de la page pendant 10 s sur l'Accueil, sans y toucher (horloge, rafraîchissements) ;
- ouverture d'un tableau : de la demande à la fin du premier dessin du tableau blanc.

À lancer sur une machine au repos (aucune suite de scénarios en même temps)."""

import asyncio, json, pathlib, statistics, subprocess, sys
from playwright.async_api import async_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from commun import url, lancer

RACINE = pathlib.Path(__file__).resolve().parent.parent
REFERENCE = RACINE / "tests" / "performance-reference.json"
PRISES, MARGE = 5, 1.25
ADRESSE = lambda: url() + "?classe-demo&t=2026-11-05T10:20"


async def une_prise(navigateur, ralenti):
    """Une prise de mesure : ouvre la page neuve, relève temps d'affichage, tas, travail au repos et ouverture d'un tableau."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    page = await contexte.new_page()
    cdp = await contexte.new_cdp_session(page)
    await cdp.send("Performance.enable")
    if ralenti > 1:
        await cdp.send("Emulation.setCPUThrottlingRate", {"rate": ralenti})
    await page.goto(ADRESSE(), wait_until="domcontentloaded")
    await page.evaluate("(b => { if (b && b.offsetParent) b.click(); })(document.querySelector('#btnStart')), 0")
    await page.wait_for_function(
        "typeof demarre !== 'undefined' && demarre && !!document.querySelector('#vueJournee, #journee, main')"
    )
    prise = await page.evaluate(
        """() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => { const n = performance.getEntriesByType('navigation')[0];
        res({prete: n.domContentLoadedEventEnd, accueil: performance.now()}); })))"""
    )
    await cdp.send("HeapProfiler.collectGarbage")
    compteurs = {x["name"]: x["value"] for x in (await cdp.send("Performance.getMetrics"))["metrics"]}
    prise["tas"] = compteurs["JSHeapUsedSize"] / 1048576
    await page.wait_for_timeout(1500)
    compteurs_avant = {x["name"]: x["value"] for x in (await cdp.send("Performance.getMetrics"))["metrics"]}
    await page.wait_for_timeout(10000)
    compteurs_apres = {x["name"]: x["value"] for x in (await cdp.send("Performance.getMetrics"))["metrics"]}
    prise["repos"] = (compteurs_apres["TaskDuration"] - compteurs_avant["TaskDuration"]) * 1000
    prise["tableau"] = await page.evaluate(
        """() => new Promise(res => { const t = performance.now(); Tableau.ouvrir('blanc');
        requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t))); })"""
    )
    await contexte.close()
    return prise


async def mesurer():
    """Prend PRISES mesures (processeur normal, puis ralenti × 4), garde la médiane, ajoute le poids de la page et le commit."""
    res = {}
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        await une_prise(navigateur, 1)  # prise à blanc (caches du navigateur)
        for nom, ralenti in (("normal", 1), ("ralenti4", 4)):
            prises = [await une_prise(navigateur, ralenti) for _ in range(PRISES)]
            res[nom] = {k: round(statistics.median(x[k] for x in prises), 1) for k in prises[0]}
            res[nom + "_etendue"] = {
                k: [round(min(x[k] for x in prises), 1), round(max(x[k] for x in prises), 1)] for k in prises[0]
            }
        await navigateur.close()
    res["poids_ko"] = round((RACINE / "dist" / "Glacis.html").stat().st_size / 1024)
    res["commit"] = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"], cwd=RACINE, capture_output=True, text=True
    ).stdout.strip()
    return res


NOMS = [
    ("prete", "Page prête", "ms"),
    ("accueil", "Accueil affiché", "ms"),
    ("tas", "Tas JavaScript", "Mo"),
    ("repos", "Travail au repos (10 s)", "ms"),
    ("tableau", "Ouverture d'un tableau", "ms"),
]


def afficher(resultat, ref=None):
    """Affiche le tableau des mesures, avec la référence en regard si elle existe."""
    print(
        f"Page : {resultat['poids_ko']} Ko (commit {resultat['commit']})"
        + (f" ; référence : {ref['poids_ko']} Ko ({ref.get('poids_commit', ref['commit'])})" if ref else "")
    )
    print("| Mesure | Processeur normal | Ralenti × 4 |" + (" Référence (normal, × 4) |" if ref else ""))
    print("|---|---|---|" + ("---|" if ref else ""))
    for k, nom, unite in NOMS:
        print(
            f"| {nom} | {resultat['normal'][k]} {unite} | {resultat['ralenti4'][k]} {unite} |"
            + (f" {ref['normal'][k]} · {ref['ralenti4'][k]} {unite} |" if ref else "")
        )


if __name__ == "__main__":
    resultat = asyncio.run(mesurer())
    ref = (
        json.loads(REFERENCE.read_text(encoding="utf-8"))
        if REFERENCE.exists() and "--reference" not in sys.argv
        else None
    )
    afficher(resultat, ref)
    if "--reference" in sys.argv:
        REFERENCE.write_text(json.dumps(resultat, ensure_ascii=False, indent=1), encoding="utf-8")
        print("Référence notée :", REFERENCE.relative_to(RACINE))
    if "--comparer" in sys.argv and ref:
        pires = [
            f"{nom} ({mode}) : {resultat[mode][k]} contre {ref[mode][k]}"
            for mode in ("normal", "ralenti4")
            for k, nom, _ in NOMS
            if resultat[mode][k] > ref[mode][k] * MARGE + (5 if k != "tas" else 0.5)
        ]
        if resultat["poids_ko"] > ref["poids_ko"] * 1.02:
            pires.append(f"poids : {resultat['poids_ko']} Ko contre {ref['poids_ko']} Ko")
        print("\n".join(["Plus mauvais que la référence :"] + pires) if pires else "Pas plus mauvais que la référence.")
        sys.exit(1 if pires else 0)
