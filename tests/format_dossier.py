"""Numéro de format du dossier de la classe (coeur/format-dossier.js, docs/reference/DONNEES.md § 5 ter).

Dossiers témoins des anciens formats (tests/dossiers-anciens/) : écrits par les vraies pages publiées de Glacis 6.0.0 et
6.0.1, comme le dossier témoin (classe de démonstration, prénoms fictifs, lundi 9 novembre 2026 à 10 h 40, hasard rejoué).
- 6.0.0 : migré au format actuel. Le fichier converti est d'abord copié dans « sauvegardes/avant-conversion-des-noms_… »
  (octet pour octet, restaurable), puis réécrit ; ses données valent celles du témoin 6.0.1 ; les autres fichiers ne
  changent pas ; « reglages/format.json » porte le numéro actuel.
- 6.0.1 : aucune conversion, aucune copie ; seul « reglages/format.json » s'ajoute.
- Dossier « du futur » (numéro plus grand) : lecture seule ; les données se lisent, rien n'est écrit (ni données, ni
  sous-dossier, ni fichier des postes, ni sauvegarde) ; une écriture directe est refusée ; message « version plus
  récente » ; la page de Glacis peut tout de même se mettre à jour (dossier d'origine accessible à la seule page).
- Deux postes de versions différentes sur le même dossier (deux fenêtres, même dossier du navigateur, comme
  deux_postes_ecritures) : une version plus récente fait passer le dossier au format suivant pendant que l'autre travaille ;
  l'autre n'écrase plus rien, garde sa modification à côté (« ….conflit-… ») et passe en lecture seule. Un poste resté en
  6.0.0 qui réécrit l'ancienne forme : relu et converti par le poste à jour.
- Code de protection : un code enregistré par une page sans SHA-256 (ancienne empreinte courte) se vérifie toujours.
"""

import asyncio, json, pathlib, sys, time
from playwright.async_api import async_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from commun import url, lancer, verifier

ANCIENS = pathlib.Path(__file__).resolve().parent / "dossiers-anciens"
HEURE = "2026-11-09T10:40"
HASARD_FIXE = "(() => { let g = 20261109; Math.random = () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()"
# fichiers qui portent l'heure réelle ou viennent d'une autre fonction (sauvegarde de la semaine, présence des postes)
# erreurs JavaScript de toutes les pages ouvertes (la suite lit « erreurs: aucune »)
ERREURS_DES_PAGES = []
IGNORES = ("sauvegardes/", "reglages/postes/", "reglages/poste-actif.json", "cahier-journal/archives/")

OUTILS = """window.__dossier = {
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
      if (h.kind === "directory") { r[c + "/"] = null; Object.assign(r, await this.lire(h, c + "/")); }
      else r[c] = await (await h.getFile()).text();
    }
    return r;
  },
  async tout(){ return this.lire(await navigator.storage.getDirectory()); }
};"""


def ancien(version):
    """Les fichiers d'un dossier témoin d'un ancien format : {chemin: texte}."""
    racine = ANCIENS / version
    return {
        str(fichier.relative_to(racine)).replace("\\", "/"): fichier.read_text(encoding="utf-8")
        for fichier in sorted(racine.rglob("*"))
        if fichier.is_file()
    }


def fichiers(tout):
    """Les seuls fichiers (pas les dossiers), sans ceux qui portent l'heure réelle."""
    return {
        chemin: texte
        for chemin, texte in tout.items()
        if texte is not None and not any(chemin.startswith(prefixe) for prefixe in IGNORES)
    }


def sans_marque(texte):
    """Les données d'un fichier, sans la marque de la conversion des noms (trace lisible, pas une donnée)."""
    donnee = json.loads(texte)
    donnee.pop("versionDesNoms", None)
    return donnee


def a_change(chemin, avant, apres):
    """Vrai si un fichier a été réécrit. Les préférences peuvent recevoir une marque, et rien d'autre : « les motifs de tous les
    jours ont été revus » (eleves/motifs-medicaux-retires.js)."""
    if chemin != "reglages/preferences.json" or apres is None:
        return apres != avant
    preferences = json.loads(apres)
    return preferences.pop("motifsSansSante", None) is not True or preferences != json.loads(avant)


async def ouvrir(contexte, depart=None):
    """Une fenêtre de Glacis ; si « depart » est donné, le dossier du navigateur est vidé puis rempli de ces fichiers."""
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on("pageerror", lambda e: ERREURS_DES_PAGES.append(str(e)))
    page.erreurs = erreurs
    await page.goto(url() + f"?t={HEURE}")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(OUTILS)
    if depart is not None:
        await page.evaluate(
            "async f => { const r = await navigator.storage.getDirectory(); await __dossier.vider(r); await __dossier.ecrire(r, f); }",
            depart,
        )
    return page


async def brancher(page):
    """Branche le dossier du navigateur comme dossier de la classe et attend la fin des écritures."""
    await page.evaluate(
        "(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); Store.REPRISES = [50, 100, 200]; })()"
    )
    await asyncio.sleep(1.5)
    await page.evaluate("Store.vider()")


async def nouveau_contexte(navigateur):
    """Un contexte à date et hasard fixés (même dossier du navigateur pour toutes ses fenêtres)."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    await contexte.add_init_script(HASARD_FIXE)
    await contexte.clock.set_fixed_time(time.time())
    return contexte


async def releve(page, temoin):
    """Les données de chaque fichier connu de Store qui diffèrent du témoin (marques de conversion et de revue mises à part)."""
    return await page.evaluate(
        """f => { const ecarts = [];
          for (const k of CLES()) { const c = Store.chemin(k); if (!(c in f)) continue;
            const relu = structuredClone(Store.get(k)); delete relu.versionDesNoms;
            if (k === 'prefs') delete relu.motifsSansSante;
            const attendu = JSON.parse(f[c]); delete attendu.versionDesNoms;
            if (JSON.stringify(relu) !== JSON.stringify(attendu)) ecarts.push(c); }
          return ecarts; }""",
        temoin,
    )


async def migration_6_0_0(navigateur):
    """Un dossier de Glacis 6.0.0 : copie restaurable du fichier converti, puis réécrit ; mêmes données qu'en 6.0.1."""
    v600, v601 = ancien("6.0.0"), ancien("6.0.1")
    contexte = await nouveau_contexte(navigateur)
    page = await ouvrir(contexte, v600)
    await brancher(page)
    verifier(await releve(page, v601) == [], f"6.0.0 relu comme 6.0.1 : écarts {await releve(page, v601)}")
    apres = await page.evaluate("__dossier.tout()")
    restes = fichiers(apres)
    changes = sorted(chemin for chemin in v600 if a_change(chemin, v600[chemin], restes.get(chemin)))
    verifier(changes == ["suivi/2026-11-09.json"], f"6.0.0 : seul le fichier à convertir est réécrit ({changes})")
    verifier(
        sans_marque(restes["suivi/2026-11-09.json"]) == json.loads(v601["suivi/2026-11-09.json"]),
        "6.0.0 : le fichier converti vaut celui de 6.0.1",
    )
    verifier(json.loads(restes["reglages/format.json"]) == {"formatVersion": 2}, "6.0.0 : numéro du format écrit")
    copies = sorted({chemin.split("/")[1] for chemin in apres if chemin.startswith("sauvegardes/avant-conversion")})
    verifier(len(copies) == 1, f"6.0.0 : une copie avant la migration ({copies})")
    if copies:
        contenu = await page.evaluate(
            f"(async () => [(await Sauvegarde.liste()).includes('{copies[0]}'), (await Sauvegarde.contenu('{copies[0]}')).map(({{chemin, contenu}}) => ({{chemin, texte: contenu}}))])()"
        )
        verifier(
            contenu[0] and contenu[1] == [{"chemin": "suivi/2026-11-09.json", "texte": v600["suivi/2026-11-09.json"]}],
            f"6.0.0 : copie restaurable, octet pour octet ({contenu[0]})",
        )
    # une seconde ouverture ne refait rien
    await page.evaluate("Dossier.recharger()")
    encore = await page.evaluate("__dossier.tout()")
    verifier(fichiers(encore) == restes, "6.0.0 : une seconde lecture ne change plus rien")
    verifier(
        len(
            [
                chemin
                for chemin in encore
                if chemin.startswith("sauvegardes/avant-conversion") and chemin.count("/") == 2 and chemin.endswith("/")
            ]
        )
        == 1,
        "6.0.0 : pas de seconde copie",
    )
    verifier(not page.erreurs, f"6.0.0 : erreurs {page.erreurs}")
    await contexte.close()


async def migration_apres_relecture(navigateur):
    """Un fichier à convertir que la synchronisation remplaçait à la première lecture : relu, puis quand même copié
    avant sa conversion."""
    v600 = ancien("6.0.0")
    contexte = await nouveau_contexte(navigateur)
    page = await ouvrir(contexte, v600)
    await page.evaluate(
        """() => { const lire = Store.lire; let fois = 0;
      Store.lire = function(chemin, strict){ if (chemin === 'suivi/2026-11-09.json' && !fois++) return Promise.resolve('{"a');
        return lire.call(this, chemin, strict); }; }"""
    )
    await brancher(page)
    apres = await page.evaluate("__dossier.tout()")
    copies = [chemin for chemin in apres if chemin.startswith("sauvegardes/avant-conversion")]
    verifier(bool(copies), "fichier relu : copie avant la migration")
    verifier(
        sans_marque(fichiers(apres)["suivi/2026-11-09.json"]) == json.loads(ancien("6.0.1")["suivi/2026-11-09.json"]),
        "fichier relu : converti et réécrit",
    )
    verifier(not page.erreurs, f"fichier relu : erreurs {page.erreurs}")
    await contexte.close()


async def migration_6_0_1(navigateur):
    """Un dossier de Glacis 6.0.1 : rien à convertir ; seuls s'ajoutent le numéro du format, la liste des graphèmes
    étudiés et le travail du remplaçant (vide), que ces versions ne créaient pas au branchement."""
    v601 = ancien("6.0.1")
    contexte = await nouveau_contexte(navigateur)
    page = await ouvrir(contexte, v601)
    await brancher(page)
    verifier(await releve(page, v601) == [], "6.0.1 relu sans écart")
    apres = await page.evaluate("__dossier.tout()")
    restes = fichiers(apres)
    ajoutes = sorted(set(restes) - set(v601))
    verifier(
        ajoutes
        == [
            "reglages/format.json",
            "reglages/graphemes-etudies.json",
            "reglages/ordre-des-prenoms.json",
            "suivi/remplacement.json",
        ],
        f"6.0.1 : le numéro, les graphèmes étudiés, l'ordre des prénoms et le travail du remplaçant s'ajoutent, rien d'autre ({ajoutes})",
    )
    reecrits = [chemin for chemin, texte in v601.items() if a_change(chemin, texte, restes.get(chemin))]
    verifier(reecrits == [], f"6.0.1 : aucun fichier réécrit ({reecrits})")
    verifier(
        not any(chemin.startswith("sauvegardes/avant-conversion") for chemin in apres),
        "6.0.1 : aucune copie de migration",
    )
    verifier(not page.erreurs, f"6.0.1 : erreurs {page.erreurs}")
    await contexte.close()


async def dossier_du_futur(navigateur):
    """Un numéro plus grand que celui de cette version : lecture seule, rien n'est écrit, message clair."""
    futur = {**ancien("6.0.1"), "reglages/format.json": json.dumps({"formatVersion": 3}, indent=2)}
    contexte = await nouveau_contexte(navigateur)
    page = await ouvrir(contexte, futur)
    avant = await page.evaluate("__dossier.tout()")
    await page.evaluate("window.__messages = []; Crochets.sur('message', m => __messages.push(String(m)))")
    await brancher(page)
    verifier(await page.evaluate("Store.lectureSeule?.numero") == 3, "futur : lecture seule")
    verifier(await releve(page, futur) == [], "futur : les données se lisent")
    messages = " | ".join(await page.evaluate("__messages"))
    verifier(
        "version plus récente de Glacis" in messages and "Mettez Glacis à jour" in messages,
        f"futur : message ({messages})",
    )
    await page.evaluate(
        "(async () => { Store.set('eleves', {...Store.get('eleves'), liste: ['Alice']}); Store.set('prefs', {...Store.get('prefs'), essai: 1}); await Store.vider(); })()"
    )
    verifier(await page.evaluate("Store.get('eleves').liste") == ["Alice"], "futur : la modification reste en mémoire")
    refus = await page.evaluate("Store.ecrire('reglages/essai.json', '{}').then(() => 'écrit', e => e.name)")
    verifier(refus == "NoModificationAllowedError", f"futur : écriture directe refusée ({refus})")
    efface = await page.evaluate(
        "Store.dir.removeEntry('reglages', {recursive: true}).then(() => 'effacé', e => e.name)"
    )
    verifier(efface == "NoModificationAllowedError", f"futur : effacement refusé ({efface})")
    await page.evaluate("Dossier.recharger()")
    apres = await page.evaluate("__dossier.tout()")
    verifier(apres == avant, f"futur : rien n'a changé dans le dossier ({sorted(set(apres) ^ set(avant))})")
    page_glacis = await page.evaluate("!!Store.dir.dossierDOrigine && Store.dir.dossierDOrigine.kind")
    verifier(page_glacis == "directory", "futur : la page de Glacis garde l'accès pour se mettre à jour")
    verifier(not page.erreurs, f"futur : erreurs {page.erreurs}")
    await contexte.close()


async def deux_postes_de_versions_differentes(navigateur):
    """Pendant qu'un poste travaille, un poste plus récent passe le dossier au format suivant ; un poste en 6.0.0
    réécrit l'ancienne forme."""
    contexte = await nouveau_contexte(navigateur)
    poste_a = await ouvrir(contexte, ancien("6.0.1"))
    await brancher(poste_a)
    poste_b = await ouvrir(contexte)
    await brancher(poste_b)
    # un poste resté en 6.0.0 réécrit le fichier du jour avec l'ancien nom : relu et converti
    await poste_b.evaluate("t => Store.ecrire('suivi/2026-11-09.json', t)", ancien("6.0.0")["suivi/2026-11-09.json"])
    await poste_a.evaluate("Store.relireModifiees()")
    jour = await poste_a.evaluate("Store.get('jour:2026-11-09')")
    verifier(
        "enCours" in jour.get("deroule", {}) and "cur" not in jour.get("deroule", {}),
        f"poste en 6.0.0 : relu avec les nouveaux noms ({list(jour.get('deroule', {}))})",
    )
    verifier(not await poste_a.evaluate("Store.lectureSeule"), "poste en 6.0.0 : le dossier reste modifiable")
    # un poste plus récent passe le dossier au format 3
    texte_b = await poste_b.evaluate(
        "(async () => { await Store.ecrire('reglages/format.json', JSON.stringify({formatVersion: 3}, null, 2));"
        " return Store.lire(Store.chemin('eleves')); })()"
    )
    # le numéro n'est relu avant une écriture que toutes les 30 s : on laisse passer ce délai
    ecrit = await poste_a.evaluate(
        "(async () => { Store.verifieLe = 0; Store.set('eleves', {...Store.get('eleves'), liste: ['Zoé']}); return await Store.vider(); })()"
    )
    verifier(ecrit is False, "poste A : rien d'écrit dans un dossier au format plus récent")
    verifier(await poste_a.evaluate("Store.lectureSeule?.numero") == 3, "poste A : passé en lecture seule")
    tout = await poste_a.evaluate("__dossier.tout()")
    verifier(tout["reglages/eleves.json"] == texte_b, "poste A : le fichier du poste récent n'est pas écrasé")
    copies = [chemin for chemin in tout if chemin.startswith("reglages/eleves.json.conflit-")]
    verifier(
        len(copies) == 1 and json.loads(tout[copies[0]])["liste"] == ["Zoé"],
        f"poste A : sa modification est gardée à côté ({copies})",
    )
    await poste_a.evaluate(
        "(async () => { Store.set('eleves', {...Store.get('eleves'), liste: ['Yanis']}); await Store.vider(); })()"
    )
    encore = await poste_a.evaluate("__dossier.tout()")
    verifier(encore == tout, "poste A : plus aucune écriture ensuite")
    verifier(not poste_a.erreurs and not poste_b.erreurs, f"deux postes : erreurs {poste_a.erreurs + poste_b.erreurs}")
    await contexte.close()


async def code_de_protection(navigateur):
    """Un code enregistré par une page sans SHA-256 (ancienne empreinte courte « f… ») se vérifie toujours ; le code
    « 1234 » a l'empreinte SHA-256 de toujours."""
    contexte = await nouveau_contexte(navigateur)
    page = await ouvrir(contexte)
    resultats = await page.evaluate(
        """(async () => [await Code.empreinte('1234'), await Code.codeJuste('1234', 'f92640000'),
          await Code.codeJuste('1235', 'f92640000'),
          await Code.codeJuste('1234', 'ecad7b39ad491a911cbc040b570bc35733d164fe876aaf68b43828fa33e0d96f')])()"""
    )
    verifier(
        resultats == ["ecad7b39ad491a911cbc040b570bc35733d164fe876aaf68b43828fa33e0d96f", True, False, True],
        f"code de protection : {resultats}",
    )
    await contexte.close()


async def main():
    """Les anciens formats, le dossier du futur, deux postes de versions différentes, le code de protection."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await migration_6_0_0(navigateur)
        await migration_apres_relecture(navigateur)
        await migration_6_0_1(navigateur)
        await dossier_du_futur(navigateur)
        await deux_postes_de_versions_differentes(navigateur)
        await code_de_protection(navigateur)
        await navigateur.close()
    print("Format du dossier : vérifié")
    print("erreurs:", ERREURS_DES_PAGES or "aucune")


asyncio.run(main())
