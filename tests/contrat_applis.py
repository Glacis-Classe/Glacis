"""Contrat d'appli : sur une COPIE du dépôt, la page se construit sans une appli de l'atelier
(Explorer › Applis ne montre plus que les autres, qui s'ouvrent) ; avec une appli minimale ajoutée à l'atelier (sa fiche,
son icône, sa page et son construire.py), l'appli apparaît, s'ouvre et enregistre ses données par le pont, SANS UNE LIGNE
modifiée dans src/ (empreinte de chaque fichier comparée à celle du dépôt) ; la construction refuse un module qui cite
une appli, une fiche incomplète, une appli qui en ouvre une autre. Le dépôt lui-même n'est jamais touché."""

import asyncio, hashlib, os, pathlib, shutil, subprocess, sys, tempfile
from playwright.async_api import async_playwright
from commun import lancer, verifier, RACINE
from applis import noms

FICHE = """{
  "nom": "Essai du contrat",
  "version": "1.0.0",
  "description": "Appli minimale pour le scénario contrat_applis",
  "couleur": "#7048c2",
  "icone": "icone.svg",
  "entree": "index.html",
  "auteur": "Essai",
  "licence": "GPL-3.0-or-later",
  "donnees": ["donnees.json"]
}
"""
ICONE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#7048c2"/></svg>'
PAGE = """<!doctype html><meta charset="utf-8"><title>Essai du contrat</title>
<script src="/_ma-classe/pont.js"></script>
<body><h1>Essai du contrat</h1>
<script>
(async () => {
  if (await MaClasse.pret) {
    await MaClasse.barre({ modes: [{ id: "a", nom: "A" }], mode: "a", reglages: null, aide: null });
    window.__ok = await MaClasse.ecrireJSON("donnees.json", { a: 1 });
  }
})();
</script>
"""
DOSSIERS = ("src", "build", "vendor", "themes", "config", "atelier-applis", "classe-de-demonstration")
# le construire.py de l'appli minimale : il recopie sa page modèle là où l'atelier range les pages construites
CONSTRUIRE = """import pathlib
ICI = pathlib.Path(__file__).resolve().parent
page = (ICI / "page.html").read_text(encoding="utf-8")
(ICI.parent.parent / "essai-contrat" / "index.html").write_text(page, encoding="utf-8")
"""


def copie(dest):
    """une copie du dépôt, assez pour construire la page (node_modules : lien vers celui du dépôt)"""
    for dossier in DOSSIERS:
        shutil.copytree(RACINE / dossier, dest / dossier, ignore=shutil.ignore_patterns("__pycache__"))
    for fichier in ("LICENSE", "package.json", "pyproject.toml", ".prettierrc.json"):
        shutil.copy(RACINE / fichier, dest / fichier)
    os.symlink(RACINE / "node_modules", dest / "node_modules")


def construire(dest):
    """Construit la page à partir d'une copie du dépôt ; rend le code de sortie et ce que la construction a écrit."""
    execution = subprocess.run(
        [sys.executable, "build/construire.py"], cwd=dest, capture_output=True, text=True, encoding="utf-8"
    )
    return execution.returncode, execution.stdout + execution.stderr


def empreintes(src):
    """{chemin relatif : empreinte} de tous les fichiers de src/"""
    return {
        str(fichier.relative_to(src)): hashlib.sha256(fichier.read_bytes()).hexdigest()
        for fichier in sorted(src.rglob("*"))
        if fichier.is_file()
    }


def ajouter(dest, fiche=FICHE, page=PAGE):
    """Ajoute à l'atelier de la copie du dépôt une appli minimale (fiche, icône, page et construction) pour l'essai."""
    dossier_appli = dest / "atelier-applis/essai-contrat"
    dossier_appli.mkdir()
    (dossier_appli / "appli.json").write_text(fiche, encoding="utf-8")
    (dossier_appli / "icone.svg").write_text(ICONE, encoding="utf-8")
    sources = dest / "atelier-applis/_sources/essai-contrat"
    sources.mkdir()
    (sources / "page.html").write_text(page, encoding="utf-8")
    (sources / "construire.py").write_text(CONSTRUIRE, encoding="utf-8")


async def explorer(navigateur, dest):
    """Explorer › Applis de la page construite dans la copie : (noms des applis, page, erreurs)"""
    ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    page = await ctx.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto((dest / "dist/Glacis.html").as_uri() + "?t=2026-11-17T09:40")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.click('#side [data-act="applis"]')
    await page.wait_for_timeout(700)
    await page.click('#appliOnglets [data-onglet-applis="applis"]')
    await page.wait_for_timeout(500)
    return await noms(page), page, erreurs


async def ouvrir(page, nom):
    await page.click(f'#explorerContenu .appliTuile:has-text("{nom}")')
    await page.wait_for_timeout(2500)
    return [x for x in page.frames if x != page.main_frame][-1]


async def controler_etat_de_depart(base, navigateur, n, page):
    """État de départ : la copie du dépôt se construit avec ses quatre applis."""
    verifier(
        n == ["Échecs", "La dizaine cachée", "Labo des signes", "Les sons"],
        f"la copie montre les quatre applis intégrées : {n}",
    )
    await page.context.close()
    # ---------- retrait : on supprime une appli de l'atelier (sources et fiche), rien d'autre ----------
    copie_retrait = base / "retrait"
    copie_retrait.mkdir()
    copie(copie_retrait)
    shutil.rmtree(copie_retrait / "atelier-applis/_sources/labo-signes")
    shutil.rmtree(copie_retrait / "atelier-applis/labo-signes")
    code, sortie = construire(copie_retrait)
    verifier(code == 0, f"la page se construit sans l'appli « labo-signes » : {sortie[-300:]}")
    n, page, erreurs = await explorer(navigateur, copie_retrait)
    verifier(
        n == ["Échecs", "La dizaine cachée", "Les sons"],
        f"Explorer › Applis ne montre plus que les applis restantes : {n}",
    )
    cadre_appli = await ouvrir(page, "Échecs")
    verifier(
        await cadre_appli.evaluate("typeof MaClasse === 'object' && !!document.querySelector('#zoneEchiquier')"),
        "l'appli restante s'ouvre dans son cadre",
    )
    verifier(erreurs == [], f"aucune erreur JavaScript après le retrait : {erreurs[:2]}")
    await page.context.close()
    verifier(
        empreintes(copie_retrait / "src") == empreintes(RACINE / "src"), "le retrait ne modifie aucun fichier de src/"
    )


async def controler_ajout_d_une_appli(base, navigateur):
    """Ajout d'une appli minimale à l'atelier : aucune ligne de src/ modifiée, la page se construit avec elle."""
    # ---------- ajout : une appli minimale dans l'atelier, aucune ligne de src/ modifiée ----------
    copie_ajout = base / "ajout"
    copie_ajout.mkdir()
    copie(copie_ajout)
    ajouter(copie_ajout)
    code, sortie = construire(copie_ajout)
    verifier(code == 0, f"la page se construit avec l'appli ajoutée : {sortie[-400:]}")
    n, page, erreurs = await explorer(navigateur, copie_ajout)
    verifier(
        n == ["Échecs", "Essai du contrat", "La dizaine cachée", "Labo des signes", "Les sons"],
        f"l'appli ajoutée apparaît dans Explorer › Applis, sans autre changement : {n}",
    )
    cadre_appli = await ouvrir(page, "Essai du contrat")
    verifier(
        await cadre_appli.evaluate("window.__ok") is True, "l'appli ajoutée s'ouvre et écrit ses données par le pont"
    )
    verifier(
        await page.evaluate("localStorage.getItem('glacis-appli:essai-contrat:donnees.json')") is not None,
        "ses données sont gardées sous son identifiant (glacis-appli:essai-contrat:…)",
    )
    verifier(erreurs == [], f"aucune erreur JavaScript après l'ajout : {erreurs[:2]}")
    await page.context.close()
    verifier(empreintes(copie_ajout / "src") == empreintes(RACINE / "src"), "l'ajout ne modifie aucune ligne de src/")
    await navigateur.close()


async def main():
    """Construit trois copies du dépôt (départ, retrait, ajout) et vérifie que chaque appli suit le contrat."""
    with tempfile.TemporaryDirectory() as tmp:
        base = pathlib.Path(tmp)
        async with async_playwright() as playwright:
            navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
            # ---------- état de départ : la copie se construit, quatre applis ----------
            copie_depart = base / "depart"
            copie_depart.mkdir()
            copie(copie_depart)
            code, sortie = construire(copie_depart)
            verifier(code == 0, f"la copie du dépôt se construit : {sortie[-300:]}")
            n, page, erreurs = await explorer(navigateur, copie_depart)
            await controler_etat_de_depart(base, navigateur, n, page)
            await controler_ajout_d_une_appli(base, navigateur)

        # ---------- les gardes de construction ----------
        def essai(nom, change, attendu):
            racine_copie = base / nom
            racine_copie.mkdir()
            copie(racine_copie)
            change(racine_copie)
            code, sortie = construire(racine_copie)
            verifier(code != 0 and attendu in sortie, f"{nom} : la construction refuse ({attendu}) : {sortie[-300:]}")

        def cite(racine_copie):
            """Un module du cœur cite en dur l'identifiant d'une appli."""
            module = racine_copie / "src/coeur/version.js"
            module.write_text(
                'const appliEnDur = "labo-signes";\n' + module.read_text(encoding="utf-8"), encoding="utf-8"
            )

        def sans_auteur(racine_copie):
            ajouter(racine_copie, FICHE.replace('  "auteur": "Essai",\n', ""))

        def importe(racine_copie):
            ajouter(racine_copie, page=PAGE + '<a href="appli://echecs/index.html">Échecs</a>\n')

        def sans_entete(racine_copie):
            ajouter(racine_copie, page=PAGE.replace("MaClasse.barre", "MaClasse.rien"))

        essai("cite", cite, "cite l'appli « labo-signes »")
        essai("sans-auteur", sans_auteur, "appli.json sans « auteur »")
        essai("importe", importe, "une appli n'en importe jamais une autre")
        essai("sans-entete", sans_entete, "ne déclare pas son en-tête")
    print("erreurs: aucune")


asyncio.run(main())
