"""Dossier témoin (interface gelée n° 1 : formats des fichiers du dossier de la classe).

    python3 tests/dossier_temoin.py             vérifie : le dossier témoin est relu, puis réécrit sans aucune différence
    python3 tests/dossier_temoin.py --refaire   refait le dossier témoin avec le code actuel (seulement quand un format
                                                change VOLONTAIREMENT : la différence se relit alors dans Git)

Le dossier témoin (tests/dossier-temoin/) est un dossier de classe fictif : la classe de démonstration (prénoms fictifs),
complétée des fichiers que Glacis crée à la première ouverture (valeurs par défaut) et des métiers de la semaine. Il a été
écrit par le code de l'essai du 24 novembre 2026.

Vérification : Glacis (page de la classe, date et heure arrêtées, hasard rejoué) s'ouvre sur une copie du témoin ; chaque
donnée est relue et doit valoir le contenu de son fichier ; puis chaque donnée est réécrite telle quelle, et chaque
fichier doit être identique, octet pour octet, à celui du témoin. Un fichier ajouté ou disparu compte aussi comme une
différence. Pendant la restructuration, ce scénario prouve que les formats des fichiers ne changent pas.
Ne sont pas comparés : documents de la classe (PDF, séances : vérifiés par leurs propres scénarios), sauvegardes automatiques, verrous et fichiers de présence des postes (ils portent l'heure réelle),
archives Word du cahier journal (fichiers binaires, vérifiés par leurs propres scénarios).
"""

import asyncio, json, pathlib, sys, time
from playwright.async_api import async_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from commun import url, lancer

TEMOIN = pathlib.Path(__file__).resolve().parent / "dossier-temoin"
HEURE = "2026-11-09T10:40"  # le lundi matin de la classe de démonstration
HASARD_FIXE = "(() => { let g = 20261109; Math.random = () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()"
IGNORES = ("documents/", "sauvegardes/", "reglages/postes/", "reglages/poste-actif.json", "cahier-journal/archives/")

# fonctions communes, posées dans la page
OUTILS = """window.__temoin = {
  ignore: c => %s.some(p => c === p || c.startsWith(p)) || /verrou/.test(c),
  async vider(d){ for await (const n of d.keys()) await d.removeEntry(n, {recursive:true}); },
  async ecrire(racine, fichiers){
    for (const [chemin, texte] of Object.entries(fichiers)){
      const p = chemin.split("/"), nom = p.pop(); let d = racine;
      for (const x of p) d = await d.getDirectoryHandle(x, {create:true});
      const w = await (await d.getFileHandle(nom, {create:true})).createWritable(); await w.write(texte); await w.close();
    }
  },
  async lire(d, pre = ""){
    const r = {};
    for await (const [n, h] of d.entries()){
      const c = pre + n;
      if (h.kind === "directory") Object.assign(r, await this.lire(h, c + "/"));
      else if (!this.ignore(c)) r[c] = await (await h.getFile()).text();
    }
    return r;
  },
  /* chaque donnée du dossier, réécrite telle quelle, puis attente de la fin des écritures */
  async reecrire(){ for (const k of CLES()) Store.set(k, structuredClone(Store.get(k))); await Store.vider(); await new Promise(r => setTimeout(r, 800)); await Store.vider(); }
};""" % json.dumps(list(IGNORES))


async def ouvrir(playwright):
    """Ouvre Glacis à une date et un hasard fixés ; rend le navigateur, la page et les erreurs."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    await contexte.add_init_script(HASARD_FIXE)
    await contexte.clock.set_fixed_time(time.time())
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + f"?t={HEURE}")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(OUTILS)
    return navigateur, page, errs


async def brancher(page):
    """Branche un dossier vide du navigateur comme dossier de la classe."""
    await page.evaluate(
        "(async () => { const r = await navigator.storage.getDirectory(); await Dossier.brancher(r); })()"
    )
    await asyncio.sleep(1.5)


async def refaire():
    """Refait le dossier témoin avec le code actuel : classe de démonstration complétée, métiers attribués, puis écrite sur le disque."""
    async with async_playwright() as playwright:
        navigateur, page, errs = await ouvrir(playwright)
        await page.evaluate("""(async () => { const r = await navigator.storage.getDirectory(); await __temoin.vider(r);
          const demo = await __temoin.lire(await Demonstration.dossier()); await __temoin.ecrire(r, demo); })()""")
        await brancher(page)
        await page.evaluate("(async () => { Metiers.attribuer(); await __temoin.reecrire(); })()")
        fichiers = await page.evaluate("(async () => __temoin.lire(await navigator.storage.getDirectory()))()")
        await navigateur.close()
    if errs:
        sys.exit("Erreurs JavaScript : " + "; ".join(errs))
    import shutil

    if TEMOIN.exists():
        shutil.rmtree(TEMOIN)
    for chemin, texte in sorted(fichiers.items()):
        fichier = TEMOIN / chemin
        fichier.parent.mkdir(parents=True, exist_ok=True)
        fichier.write_text(texte, encoding="utf-8")
    print(f"Dossier témoin refait : {len(fichiers)} fichiers dans {TEMOIN.relative_to(TEMOIN.parent.parent)}")


async def verifier():
    """Ouvre le dossier témoin dans Glacis, relit chaque donnée, la réécrit telle quelle : aucune différence ne doit apparaître."""
    temoin = {
        str(fichier.relative_to(TEMOIN)).replace("\\", "/"): fichier.read_text(encoding="utf-8")
        for fichier in sorted(TEMOIN.rglob("*"))
        if fichier.is_file()
    }
    if not temoin:
        sys.exit("Dossier témoin absent : python3 tests/dossier_temoin.py --refaire")
    async with async_playwright() as playwright:
        navigateur, page, errs = await ouvrir(playwright)
        await page.evaluate(
            "(async f => { const r = await navigator.storage.getDirectory(); await __temoin.vider(r); await __temoin.ecrire(r, f); })",
            temoin,
        )
        await brancher(page)
        # 1. relu : chaque donnée vaut le contenu de son fichier
        relu = await page.evaluate(
            """(async f => { const ecarts = [];
          for (const k of CLES()){ const c = Store.chemin(k); if (!(c in f)) continue;
            if (JSON.stringify(Store.get(k)) !== JSON.stringify(JSON.parse(f[c]))) ecarts.push(c); }
          return ecarts; })""",
            temoin,
        )
        # 2. réécrit : chaque fichier identique
        await page.evaluate("__temoin.reecrire()")
        apres = await page.evaluate("(async () => __temoin.lire(await navigator.storage.getDirectory()))()")
        await navigateur.close()
    ecarts = []
    for chemin in relu:
        ecarts.append(f"relu différemment : {chemin}")
    for chemin in sorted(set(temoin) | set(apres)):
        if chemin not in apres:
            ecarts.append(f"disparu : {chemin}")
        elif chemin not in temoin:
            ecarts.append(f"ajouté : {chemin}")
        elif apres[chemin] != temoin[chemin]:
            contenu_apres, contenu_temoin = apres[chemin], temoin[chemin]
            i = next(
                (
                    k
                    for k in range(min(len(contenu_apres), len(contenu_temoin)))
                    if contenu_apres[k] != contenu_temoin[k]
                ),
                min(len(contenu_apres), len(contenu_temoin)),
            )
            ecarts.append(
                f"réécrit différemment : {chemin} (dès le caractère {i} : {contenu_temoin[max(0, i - 30) : i + 30]!r} → {contenu_apres[max(0, i - 30) : i + 30]!r})"
            )
    for e in ecarts:
        print("ERR", e)
    print(f"{len(temoin)} fichiers du dossier témoin relus et réécrits ; {len(ecarts)} différence(s)")
    print("erreurs:", errs or "aucune")


if __name__ == "__main__":
    asyncio.run(refaire() if "--refaire" in sys.argv else verifier())
