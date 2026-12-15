"""Tests rapides de la logique, sans navigateur : quelques secondes.
Lance le lanceur de tests de Node (node --test, rapport de tests/logique/rapport.mjs) sur tests/logique/*.test.js :
chaque fichier importe les vrais modules de src/ (ESM), après l'environnement qu'il déclare (tests/logique/page-vide.mjs
ou page-glacis.mjs), chacun dans son propre processus. Puis vérifie que les numéros de version sont rangés et nommés de
la même façon par Glacis (MiseAJour.comparer, MiseAJour.libelle) et par les outils de publication (build/numeros.py :
cle, libelle). Même critère de réussite que les scénarios : « erreurs: aucune » en dernière ligne. Voir docs/TESTS.md
§ 1 quater."""

import json, os, pathlib, shutil, subprocess, sys, tempfile

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "build"))
import numeros  # noqa: E402

# la même commande que « npm run test:logique » (package.json) : un bloc a 10 secondes au plus. Un fichier finit quand
# plus rien n'attend : un bloc qui laisse une minuterie (un avertissement reste 4,5 s à l'écran) la simule
# (test.mock.timers), pour que la suite reste rapide.
LANCEMENT_DES_TESTS = [
    "node",
    "--test",
    "--test-timeout=10000",
    "--test-reporter=./tests/logique/rapport.mjs",
    "tests/logique/*.test.js",
]
with tempfile.TemporaryDirectory() as dossier_temp:
    export = pathlib.Path(dossier_temp) / "export.jsonl"
    lancement = subprocess.run(
        LANCEMENT_DES_TESTS,
        cwd=ICI.parent,
        capture_output=True,
        text=True,
        env={**os.environ, "LOGIQUE_EXPORT": str(export)},
    )
    print(lancement.stdout.rstrip())
    print(lancement.stderr.rstrip(), file=sys.stderr) if lancement.stderr.strip() else None
    exports = [json.loads(ligne) for ligne in export.read_text().splitlines()] if export.exists() else []

erreurs = [] if lancement.returncode == 0 else ["tests de logique en échec"]

# Mise en forme (docs/REGLES_DU_CODE.md § 3) : Prettier ne doit rien avoir
# à changer dans src/, dans les applis intégrées, ni dans les scripts JavaScript de tests/ et de build/ ; black ne doit
# rien avoir à changer dans le Python de tests/, build/ et themes/ (même liste que « npm run verifier:forme »).
# Sans les outils (npm install, pip install -r tests/requirements.txt), la vérification est sautée ici ; la validation
# GitHub (main) les installe toujours.
PRETTIER = ICI.parent / "node_modules" / "prettier" / "bin" / "prettier.cjs"
GLOBS_PRETTIER = [
    "src/**/*.{js,css}",
    "src/applis/integrees/**/*.html",
    "tests/**/*.{js,mjs}",
    "build/**/*.{js,mjs}",
]
if PRETTIER.exists():
    controle_forme = subprocess.run(
        ["node", str(PRETTIER), "--check", *GLOBS_PRETTIER], cwd=ICI.parent, capture_output=True, text=True
    )
    a_refaire = [
        ligne[7:] for ligne in controle_forme.stderr.splitlines() if ligne.startswith("[warn] ") and "/" in ligne
    ]
    if controle_forme.returncode != 0:
        erreurs.append(
            "mise en forme : "
            + (", ".join(a_refaire[:5]) or controle_forme.stderr.strip()[:200])
            + (" …" if len(a_refaire) > 5 else "")
            + " : lancer « npm run forme » (seul, dans son propre envoi)"
        )
    print(
        ("✓ " if controle_forme.returncode == 0 else "✗ ")
        + "mise en forme › JavaScript, CSS et pages des applis intégrées identiques à ce que Prettier écrirait"
    )
else:
    print("– mise en forme non vérifiée : « npm install » une fois pour installer Prettier")

if shutil.which("black"):
    controle_forme = subprocess.run(
        ["black", "--check", "--quiet", "tests", "build", "themes"], cwd=ICI.parent, capture_output=True, text=True
    )
    a_refaire = [
        ligne.split(" ")[2] for ligne in controle_forme.stderr.splitlines() if ligne.startswith("would reformat ")
    ]
    if controle_forme.returncode != 0:
        erreurs.append(
            "mise en forme Python : "
            + (", ".join(a_refaire[:5]) or controle_forme.stderr.strip()[:200])
            + (" …" if len(a_refaire) > 5 else "")
            + " : lancer « npm run forme:python » (seul, dans son propre envoi)"
        )
    print(
        ("✓ " if controle_forme.returncode == 0 else "✗ ")
        + "mise en forme › Python de tests/, build/ et themes/ identique à ce que black écrirait"
    )
else:
    print(
        "– mise en forme Python non vérifiée : « pip install -r tests/requirements.txt » une fois pour installer black"
    )

# Application (Tauri) : mise en forme de cargo fmt (rustfmt.toml : largeur 120) et tests Rust des modules sans
# dépendance à Tauri (chemins.rs, appli.rs), compilés seuls par rustc comme sur un poste de développement. lib.rs, qui dépend
# de Tauri, ne se compile pas ici : seule la validation GitHub de l'application (Windows) le compile.
SRC_RUST = ICI.parent / "tauri" / "src-tauri" / "src"
if shutil.which("rustc") and shutil.which("rustfmt"):
    controle_forme = subprocess.run(
        ["rustfmt", "--check", "--edition", "2021", str(SRC_RUST / "lib.rs"), str(SRC_RUST / "main.rs")],
        cwd=SRC_RUST.parent,
        capture_output=True,
        text=True,
    )
    if controle_forme.returncode != 0:
        erreurs.append("mise en forme Rust : lancer « cargo fmt » dans tauri/src-tauri (seul, dans son propre envoi)")
    print(
        ("✓ " if controle_forme.returncode == 0 else "✗ ")
        + "mise en forme › Rust de l'application identique à ce que cargo fmt écrirait"
    )
    for module in ("chemins", "appli"):
        with tempfile.TemporaryDirectory() as dossier_temp:
            binaire = pathlib.Path(dossier_temp) / module
            compilation = subprocess.run(
                ["rustc", "--edition", "2021", "--test", str(SRC_RUST / (module + ".rs")), "-o", str(binaire)],
                capture_output=True,
                text=True,
            )
            essai_rust = (
                subprocess.run([str(binaire)], capture_output=True, text=True)
                if compilation.returncode == 0
                else compilation
            )
            resume = next((ligne for ligne in essai_rust.stdout.splitlines() if ligne.startswith("test result:")), "")
            if compilation.returncode != 0 or essai_rust.returncode != 0:
                erreurs.append(
                    f"tests Rust de {module}.rs en échec : {(essai_rust.stdout + essai_rust.stderr).strip()[-300:]}"
                )
            print(
                ("✓ " if compilation.returncode == 0 and essai_rust.returncode == 0 else "✗ ")
                + f"application › tests Rust de {module}.rs : {resume or 'non compilé'}"
            )
else:
    print("– application non vérifiée : rustc et rustfmt absents (rustup)")

# En-têtes (docs/REGLES_DU_CODE.md § 4, pour les tests, build/ et themes/) : chaque script commence par ce
# qu'il fait ou vérifie (docstring en Python, commentaire en JavaScript), pour qu'un lecteur sache quoi attendre avant d'ouvrir le code.
sans_entete = []
for dossier, motifs in (
    ("tests", ("*.py", "*.js", "*.mjs")),
    ("build", ("*.py", "*.js", "*.mjs")),
    ("themes", ("*.py",)),
):
    for motif in motifs:
        for script in sorted((ICI.parent / dossier).rglob(motif)):
            if "node_modules" in script.parts:
                continue
            debut = script.read_text(encoding="utf-8").lstrip()
            reussi = (
                debut.startswith(("//", "/*")) if script.suffix in (".js", ".mjs") else debut.startswith(('"""', "#"))
            )
            if not reussi:
                sans_entete.append(str(script.relative_to(ICI.parent)))
if sans_entete:
    erreurs.append("en-tête manquant : " + ", ".join(sans_entete[:5]) + (" …" if len(sans_entete) > 5 else ""))
print(
    ("✓ " if not sans_entete else "✗ ") + "en-têtes › tests, build et themes : chaque script dit ce qu'il fait en tête"
)

# Modules standard : le retrait des import / export donne le même texte en Python (construction) et en
# JavaScript (contrôles et analyse de build/), pour chaque module ; puis ESLint et l'exactitude des import (npm run verifier:code).
sys.path.insert(0, str(ICI.parent / "build"))
from modules_standard import sans_import_export  # noqa: E402
import hashlib  # noqa: E402

MODS = [
    ligne.strip()
    for ligne in (ICI.parent / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()
    if ligne.strip().endswith(".js") and not ligne.strip().startswith("#")
]
SCRIPT_EMPREINTES = """import fs from "node:fs"; import crypto from "node:crypto"; import { sansImportExport } from "./build/modules-standard.mjs";
const out = {}; for (const m of process.argv.slice(1)) { let t; try { t = sansImportExport(fs.readFileSync("src/" + m, "utf8"), m); } catch (e) { t = "ERREUR " + e.message; }
out[m] = crypto.createHash("sha256").update(t, "utf8").digest("hex"); } console.log(JSON.stringify(out));"""
j = subprocess.run(
    ["node", "--input-type=module", "-e", SCRIPT_EMPREINTES, *MODS], cwd=ICI.parent, capture_output=True, text=True
)
try:
    hjs = json.loads(j.stdout)
except ValueError:
    hjs = {}
ecarts = []
for module in MODS:
    try:
        hpy = hashlib.sha256(
            sans_import_export((ICI.parent / "src" / module).read_text(encoding="utf-8"), module).encode("utf-8")
        ).hexdigest()
    except ValueError as e:
        hpy = "ERREUR " + str(e)
    if hjs.get(module) != hpy:
        ecarts.append(module)
if ecarts:
    erreurs.append("retrait des import / export différent entre Python et JavaScript : " + ", ".join(ecarts[:5]))
print(
    ("✓ " if not ecarts else "✗ ")
    + f"modules standard › même texte sans import / export en Python et en JavaScript ({len(MODS)} modules)"
)
if (ICI.parent / "node_modules" / "eslint").exists():
    verification_code = subprocess.run(
        ["npm", "run", "-s", "verifier:code"], cwd=ICI.parent, capture_output=True, text=True
    )
    if verification_code.returncode != 0:
        detail = [
            ligne.strip()
            for ligne in (verification_code.stdout + verification_code.stderr).splitlines()
            if ligne.strip() and not ligne.strip().startswith(">")
        ]
        erreurs.append("code : " + " | ".join(detail[-6:])[:600] + " (npm run verifier:code pour le détail)")
    print(
        ("✓ " if verification_code.returncode == 0 else "✗ ")
        + "code › ESLint, import / export exacts, trois couches, ordre de chargement, plus grande boucle"
    )

    # Contrôleur « chacun chez soi » (26 novembre 2026) : l'exemption des parties d'un même objet ne vaut que pour l'Atelier
    # (OBJETS_A_ETAT_PARTAGE dans build/dependances.mjs). Deux dépôts minuscules : une partie de « Atelier » qui écrit un membre
    # est acceptée ; la même chose pour un autre objet est refusée.
    def depot_minuscule(objet):
        depot = pathlib.Path(tempfile.mkdtemp())
        (depot / "build").mkdir()
        (depot / "src" / "z").mkdir(parents=True)
        (depot / "build" / "modules.txt").write_text("z/base.js\nz/suite.js\n", encoding="utf-8")
        (depot / "src" / "z" / "base.js").write_text(
            f"const {objet} = {{ n: 0, declarerPartie(o) {{ Object.assign(this, o); }} }};\n", encoding="utf-8"
        )
        (depot / "src" / "z" / "suite.js").write_text(
            f"{objet}.declarerPartie({{ f() {{ return 1; }} }});\n{objet}.n = 2;\n", encoding="utf-8"
        )
        return depot

    verdicts = {}
    for objet in ("Atelier", "Truc"):
        depot_essai = depot_minuscule(objet)
        verification = subprocess.run(
            ["node", "build/dependances.mjs", "--verifier", "--racine", str(depot_essai)],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
        )
        verdicts[objet] = (verification.returncode, verification.stdout)
        shutil.rmtree(depot_essai, ignore_errors=True)
    reussi = verdicts["Atelier"][0] == 0 and verdicts["Truc"][0] == 1 and "Truc.n" in verdicts["Truc"][1]
    if not reussi:
        erreurs.append(
            f"exemption declarerPartie : Atelier {verdicts['Atelier'][0]} (attendu 0), autre objet {verdicts['Truc'][0]} (attendu 1) : {verdicts['Truc'][1].strip()[:200]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › l'exemption des parties d'un même objet ne vaut que pour l'Atelier (un autre objet est refusé)"
    )

    # Fabrication par esbuild : l'ordre réel d'exécution doit être celui de build/modules.txt. Trois dépôts
    # minuscules : a importe b mais b est placé après (refusé : esbuild exécuterait b d'abord) ; b avant a (accepté) ;
    # a et b s'importent l'un l'autre (une boucle), b placé avant (accepté : esbuild entre par a, le dernier de la boucle).
    def depot_ordre(liste, a_importe_b=True, b_importe_a=False):
        depot = pathlib.Path(tempfile.mkdtemp())
        (depot / "build").mkdir()
        (depot / "src" / "z").mkdir(parents=True)
        (depot / "build" / "modules.txt").write_text("".join(f"z/{module}.js\n" for module in liste), encoding="utf-8")
        (depot / "src" / "z" / "a.js").write_text(
            ('import { B } from "./b.js";\n\n' if a_importe_b else "") + "const A = () => B;\n\nexport { A };\n",
            encoding="utf-8",
        )
        (depot / "src" / "z" / "b.js").write_text(
            ('import { A } from "./a.js";\n\n' if b_importe_a else "") + "const B = () => 1;\n\nexport { B };\n",
            encoding="utf-8",
        )
        execution = subprocess.run(
            ["node", "build/fabriquer.mjs", "--verifier", "--racine", str(depot)],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
        )
        shutil.rmtree(depot, ignore_errors=True)
        return execution.returncode, execution.stdout + execution.stderr

    # Noms et commentaires (build/noms.mjs) : dans un dépôt minuscule où rien n'est permis, un
    # nom d'une lettre, puis une fonction de 5 lignes sans commentaire, sont refusés ; les mêmes, nommés et commentés,
    # passent ; « i » et « e » restent libres.
    def depot_noms(code):
        depot = pathlib.Path(tempfile.mkdtemp())
        (depot / "build").mkdir()
        (depot / "src" / "z").mkdir(parents=True)
        (depot / "build" / "noms-autorises.txt").write_text("# rien de permis\n", encoding="utf-8")
        (depot / "build" / "abreviations.txt").write_text("txt texte\n", encoding="utf-8")
        (depot / "src" / "z" / "a.js").write_text(code, encoding="utf-8")
        execution = subprocess.run(
            ["node", "build/noms.mjs", "--verifier", "--racine", str(depot)],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
        )
        shutil.rmtree(depot, ignore_errors=True)
        return execution.returncode, execution.stdout + execution.stderr

    muette = "function total(liste) {\n  let somme = 0;\n  for (const i of liste) somme += i;\n  return somme;\n}\n"
    essai_nom_court = depot_noms("const t = 1;\n")
    essai_fonction_muette = depot_noms(muette)
    essai_nomme_commente = depot_noms(
        "const temps = 1;\n// la somme des nombres de la liste\n" + muette + "try { total([]); } catch (e) {}\n"
    )
    reussi = (
        essai_nom_court[0] == 1
        and "« t »" in essai_nom_court[1]
        and essai_fonction_muette[0] == 1
        and "fonction-muette" in essai_fonction_muette[1]
        and essai_nomme_commente[0] == 0
    )
    if not reussi:
        erreurs.append(
            f"noms et commentaires : nom court {essai_nom_court[0]} (attendu 1), fonction muette {essai_fonction_muette[0]} (attendu 1), nommé et commenté {essai_nomme_commente[0]} (attendu 0) : {(essai_nom_court[1] + essai_fonction_muette[1] + essai_nomme_commente[1]).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › un nom d'une lettre ou une fonction de 5 lignes sans commentaire au-delà du plafond est refusé"
    )

    # Noms et commentaires, quatre autres mesures (build/noms.mjs) : une lettre libre prise pour un élément de liste, une
    # propriété d'une lettre, une abréviation de build/abreviations.txt et un commentaire qui raconte l'histoire sont
    # refusés ; « eleve => », « { couleur: 1 } », « texte » et un commentaire au présent passent.
    refus = {
        "lettre-fourre-tout": depot_noms("const eleves = [];\neleves.filter(x => x);\n"),
        "propriete-courte": depot_noms("const reglage = { c: 1 };\n"),
        "abreviation": depot_noms("const txtAide = 1;\n"),
        "commentaire-date": depot_noms("// lot 11 : ce module importait la journée\nconst total = 1;\n"),
    }
    sain = depot_noms(
        "// compte les élèves absents\nconst eleves = [];\neleves.filter(eleve => eleve.absent);\n"
        "const reglage = { couleur: 1, ok: true, CP: 2 };\nconst texteAide = 1;\n"
    )
    reussi = all(code == 1 and mesure in sortie for mesure, (code, sortie) in refus.items()) and sain[0] == 0
    if not reussi:
        erreurs.append(
            "noms et commentaires (nouvelles mesures) : "
            + ", ".join(f"{mesure} {code}" for mesure, (code, _) in refus.items())
            + f", sain {sain[0]} : {sain[1].strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › lettre fourre-tout, propriété courte, abréviation ou commentaire daté au-delà du plafond sont refusés"
    )

    # Noms et densité (build/noms.mjs, build/densite.mjs, build/echappement.mjs) : une propriété abrégée, une ligne de
    # plus de 200 caractères, une condition en une ligne dans une autre, une fonction de 15 embranchements et un titre
    # posé dans du HTML sans esc() sont refusés ; la même chose écrite proprement passe, et un module de données garde
    # ses longues lignes.
    phrase_longue = '"' + "a" * 210 + '"'
    quinze_chemins = "".join(f"  if (nombre === {rang}) return {rang};\n" for rang in range(14))
    refus = {
        "propriete-abregee": depot_noms("const reglage = { txtAide: 1 };\n"),
        "ligne-longue": depot_noms(f"const phrase = {phrase_longue};\n"),
        "condition-imbriquee": depot_noms("const forme = 1;\nconst cote = forme ? 1 : forme === 2 ? 2 : 3;\n"),
        "fonction-ramifiee": depot_noms(f"// le rang d'un nombre\nfunction rang(nombre) {{\n{quinze_chemins}}}\n"),
        "texte-non-echappe": depot_noms("const creneau = { titre: 1 };\nconst zone = `<b>${creneau.titre}</b>`;\n"),
    }
    sain = depot_noms(
        "const reglage = { texteAide: 1 };\nconst forme = 1;\nconst cote = forme ? 1 : 3;\n"
        f"// le rang d'un petit nombre\nfunction rang(nombre) {{\n{quinze_chemins[: quinze_chemins.rindex('  if')]}}}\n"
        "const esc = texte => texte;\nconst creneau = { titre: 1 };\nconst zone = `<b>${esc(creneau.titre)}</b>`;\n"
    )
    donnees = depot_noms(
        "/* Une banque.\n   Couche : fonctions, données.\n   Données : aucune.\n   Accroches : aucune. */\n"
        f"const phrase = {phrase_longue};\n"
    )
    reussi = (
        all(code == 1 and mesure in sortie for mesure, (code, sortie) in refus.items())
        and sain[0] == 0
        and donnees[0] == 0
    )
    if not reussi:
        erreurs.append(
            "noms et densité : "
            + ", ".join(f"{mesure} {code}" for mesure, (code, _) in refus.items())
            + f", sain {sain[0]}, données {donnees[0]} : {(sain[1] + donnees[1]).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › propriété abrégée, ligne longue, « ? : » imbriqués, fonction ramifiée, texte sans esc() sont refusés"
    )

    # Noms et commentaires du Python (build/noms-python.py) : dans un dépôt minuscule où rien n'est permis, un nom d'une
    # lettre et une fonction sans docstring sont refusés ; les mêmes, nommés et décrits, passent.
    def depot_python(code):
        dossier = pathlib.Path(tempfile.mkdtemp())
        (dossier / "build").mkdir()
        (dossier / "build" / "noms-python-autorises.txt").write_text("# rien de permis\n", encoding="utf-8")
        (dossier / "build" / "essai.py").write_text(code, encoding="utf-8")
        sortie = subprocess.run(
            [sys.executable, "build/noms-python.py", "--verifier", "--racine", str(dossier)],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
        )
        shutil.rmtree(dossier, ignore_errors=True)
        return sortie.returncode, sortie.stdout + sortie.stderr

    fonction = "def total(liste):\n    somme = 0\n    for i in liste:\n        somme += i\n    return somme\n"
    refuse_nom = depot_python("t = 1\n")
    refuse_muette = depot_python(fonction)
    accepte = depot_python('"""Essai."""\n\ntemps = 1\n\n\n# la somme des nombres de la liste\n' + fonction)
    reussi = refuse_nom[0] == 1 and "nom-court" in refuse_nom[1] and refuse_muette[0] == 1 and accepte[0] == 0
    if not reussi:
        erreurs.append(
            f"noms du Python : nom court {refuse_nom[0]}, fonction muette {refuse_muette[0]}, sain {accepte[0]} : "
            + (refuse_nom[1] + refuse_muette[1] + accepte[1]).strip()[:300]
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › en Python aussi, un nom d'une lettre ou une fonction sans docstring est refusé"
    )

    # Renommage prouvé (build/renommer.mjs) : dans un dépôt minuscule, un plan sain est appliqué (le nom
    # change partout, « { t } » garde sa propriété) ; un plan dont le nouveau nom serait capturé par une variable
    # intérieure est refusé et le fichier reste tel quel.
    def depot_renommer(plan):
        depot = pathlib.Path(tempfile.mkdtemp())
        (depot / "build").mkdir()
        (depot / "src" / "z").mkdir(parents=True)
        code = "function f(t) {\n  const g = () => {\n    const pas = 2;\n    return t * pas;\n  };\n  return { t, v: g() };\n}\nf(1);\n"
        (depot / "src" / "z" / "a.js").write_text(code, encoding="utf-8")
        execution = subprocess.run(
            ["node", "build/renommer.mjs", "--racine", str(depot), "z/a.js", "-"],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
            input=plan,
        )
        apres = (depot / "src" / "z" / "a.js").read_text(encoding="utf-8")
        shutil.rmtree(depot, ignore_errors=True)
        return execution.returncode, execution.stdout + execution.stderr, apres, code

    renommage_sain = depot_renommer("1:11 temps\n1 # Le double du temps.\n")
    renommage_capture = depot_renommer("1:11 pas\n")
    reussi = (
        renommage_sain[0] == 0
        and "function f(temps)" in renommage_sain[2]
        and "{ t: temps," in renommage_sain[2]
        and "/** Le double du temps. */" in renommage_sain[2]
        and renommage_capture[0] == 1
        and "liaisons" in renommage_capture[1]
        and renommage_capture[2] == renommage_capture[3]
    )
    if not reussi:
        erreurs.append(
            f"renommage prouvé : plan sain {renommage_sain[0]} (attendu 0), capture {renommage_capture[0]} (attendu 1) : {(renommage_sain[1] + renommage_capture[1]).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › un renommage garde les liaisons et les propriétés ; un nom capturé par une autre variable est refusé"
    )

    # Renommage prouvé des propriétés (build/renommer-proprietes.mjs) : dans un dépôt minuscule, un plan sain renomme
    # l'accès, la clé, le raccourci (« { c } » → « { couleur: c } ») et la déstructuration ; un plan qui écrirait deux
    # fois la même propriété dans un objet, ou une position qui ne porte pas l'ancien nom, est refusé sans rien écrire.
    def depot_proprietes(plan):
        """Applique un plan de renommage des propriétés dans un dépôt minuscule ; rend le code de sortie, les messages, le
        fichier après et le fichier avant."""
        depot = pathlib.Path(tempfile.mkdtemp())
        (depot / "build").mkdir()
        (depot / "src" / "z").mkdir(parents=True)
        code = "const c = 1;\nconst o = { c, d: 2 };\nconst { c: valeur } = o;\nconst q = { c: 1, couleur: 2 };\nf(o.c, valeur, q);\n"
        (depot / "src" / "z" / "a.js").write_text(code, encoding="utf-8")
        resultat = subprocess.run(
            ["node", "build/renommer-proprietes.mjs", "--racine", str(depot), "-"],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
            input=plan,
        )
        apres = (depot / "src" / "z" / "a.js").read_text(encoding="utf-8")
        shutil.rmtree(depot, ignore_errors=True)
        return resultat.returncode, resultat.stdout + resultat.stderr, apres, code

    sain = depot_proprietes("src/z/a.js 2:12 c couleur\nsrc/z/a.js 3:8 c couleur\nsrc/z/a.js 5:4 c couleur\n")
    double = depot_proprietes("src/z/a.js 4:12 c couleur\n")
    ailleurs = depot_proprietes("src/z/a.js 1:6 c couleur\n")
    reussi = (
        sain[0] == 0
        and "{ couleur: c, d: 2 }" in sain[2]
        and "const { couleur: valeur } = o;" in sain[2]
        and "f(o.couleur, valeur, q)" in sain[2]
        and "const q = { c: 1, couleur: 2 }" in sain[2]
        and double[0] == 1
        and "deux fois" in double[1]
        and double[2] == double[3]
        and ailleurs[0] == 1
        and ailleurs[2] == ailleurs[3]
    )
    if not reussi:
        erreurs.append(
            f"renommage des propriétés : plan sain {sain[0]} (attendu 0), doublon {double[0]}, position fausse {ailleurs[0]} (attendus 1) : {(sain[1] + double[1] + ailleurs[1]).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › un renommage de propriétés ne change que les noms prévus ; un doublon ou une position fausse est refusé"
    )

    # Preuve sur le programme minifié (décision du 4 décembre 2026) : le nom local d'un import ou d'un export
    # peut être raccourci autrement par esbuild, mais le nom importé ou exporté, une valeur, une liaison ou une propriété
    # non prévue restent refusés ; sans minifier, le nom local doit rester le même.
    essai_preuve = """
import { comparerArbres, lireArbre } from "./build/renommer-proprietes.mjs";
const avant = 'import{esc as f}from"./t.js";export{f as Esc};g(f(1),f.c)';
const cas = [
  [true, 'import{esc as b}from"./t.js";export{b as Esc};g(b(1),b.c)'],
  [true, 'import{esc as b}from"./t.js";export{b as Esc};g(b(1),b.couleur)'],
  [false, 'import{autre as b}from"./t.js";export{b as Esc};g(b(1),b.c)'],
  [false, 'import{esc as b}from"./t.js";export{b as Autre};g(b(1),b.c)'],
  [false, 'import{esc as b}from"./t.js";export{b as Esc};g(b(2),b.c)'],
  [false, 'import{esc as b}from"./t.js";export{b as Esc};g(b(1),h.c)'],
  [false, 'import{esc as b}from"./t.js";export{b as Esc};g(b(1),b.d)'],
];
const accepte = (apres, variables) => {
  try { comparerArbres(lireArbre(avant), lireArbre(apres), (a, n) => a === "c" && n === "couleur", variables); return true; }
  catch { return false; }
};
const ecarts = cas.filter(([attendu, apres]) => accepte(apres, [new Map(), new Map()]) !== attendu).length
  + (accepte(cas[0][1], null) ? 1 : 0);
console.log("ecarts=" + ecarts);
"""
    preuve = subprocess.run(
        ["node", "--input-type=module", "-e", essai_preuve], cwd=ICI.parent, capture_output=True, text=True
    )
    reussi = preuve.returncode == 0 and "ecarts=0" in preuve.stdout
    if not reussi:
        erreurs.append(f"preuve des renommages : {(preuve.stdout + preuve.stderr).strip()[:300]}")
    print(
        ("✓ " if reussi else "✗ ")
        + "code › la preuve minifiée admet un autre nom local d'import, refuse tout autre écart"
    )

    # Renommage prouvé des noms du HTML (build/renommer-html.mjs) : une classe est trouvée dans un gabarit (même collée à
    # un « ${ … } » qui commence par une espace), un sélecteur, une liste de classes et une feuille de style ; une
    # propriété du JavaScript, un commentaire ou un mot isolé ne sont pas renommés d'office ; un nom fabriqué par
    # morceaux est signalé ; les preuves refusent une variable changée ou un écart hors des noms prévus.
    essai_html = r"""
import { emploisDuJavaScript, emploisDeLaFeuille, nomsFabriques, prouverInverse, prouverMemeProgramme } from "./build/renommer-html.mjs";
const js = 'const x = `<b class="btn prim${on ? " on" : ""}">`; $(".btn.prim"); objet.prim; f({ classe: "prim" }); g("prim"); h("voir x.prim");';
const trouve = emploisDuJavaScript(js, "classe", "prim");
const css = ".btn.prim { color: red } /* .prim */ a { fill: url(#prim) }";
const fabriques = nomsFabriques("a.js", "const a = `pr${x}`; const b = \"pr\" + y; const c = `x ${y}`;", "prim");
const refuse = f => { try { f(); return false; } catch { return true; } };
const ecarts = [
  trouve.emplois.length === 3,
  trouve.aRelire.length === 2,
  emploisDeLaFeuille(css, "classe", "prim").length === 1,
  emploisDeLaFeuille(css, "id", "prim").length === 1,
  fabriques.length === 2,
  !refuse(() => prouverMemeProgramme('f("prim")', 'f("nomDEssaiRenomme")')),
  refuse(() => prouverMemeProgramme("const prim = 1", "const nomDEssaiRenomme = 1")),
  !refuse(() => prouverInverse(".prim{}", ".nomDEssaiRenomme{}", { genre: "classe", ancien: "prim", nouveau: "nomDEssaiRenomme" })),
  refuse(() => prouverInverse(".prim{}", ".nomDEssaiRenomme{ }", { genre: "classe", ancien: "prim", nouveau: "nomDEssaiRenomme" })),
].filter(bon => !bon).length;
console.log("ecarts=" + ecarts);
"""
    html = subprocess.run(
        ["node", "--input-type=module", "-e", essai_html], cwd=ICI.parent, capture_output=True, text=True
    )
    reussi = html.returncode == 0 and "ecarts=0" in html.stdout
    if not reussi:
        erreurs.append(f"renommage des noms du HTML : {(html.stdout + html.stderr).strip()[:300]}")
    print(
        ("✓ " if reussi else "✗ ")
        + "code › un renommage de nom du HTML trouve gabarits, sélecteurs et styles, signale le reste, refuse tout autre écart"
    )

    ordre_refuse, ordre_accepte, ordre_boucle = (
        depot_ordre(["a", "b"]),
        depot_ordre(["b", "a"]),
        depot_ordre(["b", "a"], b_importe_a=True),
    )
    reussi = ordre_refuse[0] == 1 and "ordre" in ordre_refuse[1] and ordre_accepte[0] == 0 and ordre_boucle[0] == 0
    if not reussi:
        erreurs.append(
            f"fabrication par esbuild : ordre refusé {ordre_refuse[0]} (attendu 1), accepté {ordre_accepte[0]}, boucle {ordre_boucle[0]} (attendus 0) : {(ordre_refuse[1] + ordre_accepte[1] + ordre_boucle[1]).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "fabrication › esbuild exécute les modules dans l'ordre de la liste, sinon la fabrication est refusée"
    )
else:
    print("– code non vérifié : « npm install » une fois pour installer ESLint")


# Renommage prouvé des noms locaux du Python (build/renommer-python.py) : un nom local, une fonction rangée dedans et une
# classe locale se renomment ; un nom qui en masquerait un autre, un paramètre passé par son nom, un module importé et
# une fonction qui appelle eval() sont refusés.
def _essayer_renommer_python():
    """Rend la liste des cas qui ne donnent pas le résultat attendu (vide si tout va bien)."""
    import importlib.util

    chargeur = importlib.util.spec_from_file_location("renommer_python", ICI.parent / "build" / "renommer-python.py")
    outil = importlib.util.module_from_spec(chargeur)
    chargeur.loader.exec_module(outil)
    source = (
        "def lancer():\n    return 1\n\n\n"
        "def ouvrir(pg, p):\n    import os\n\n    class H:\n        pass\n\n"
        '    def f():\n        return pg + lancer()\n\n    return f(), H, os, f"{pg}"\n\n\n'
        "def lire(texte):\n    return eval(texte)\n"
    )
    cas = [
        ([("", "pg", "page"), ("", "f", "faire"), ("", "H", "Gestionnaire")], True),
        ([("", "pg", "lancer")], False),
        ([("", "p", "valeur")], False),
        ([("", "os", "systeme")], False),
        ([("", "texte", "phrase")], False),
    ]
    rates = []
    with tempfile.TemporaryDirectory() as dossier:
        chemin = pathlib.Path(dossier) / "essai.py"
        chemin.write_text(source, encoding="utf-8")
        for consignes, accepte in cas:
            try:
                avant, apres, _ = outil.renommer_un_fichier(chemin, consignes, {("ouvrir", "p")})
                outil.prouver(chemin, avant, apres, consignes)
                reussi = True
            except outil.Refus:
                reussi = False
            if reussi != accepte:
                rates.append(f"{consignes[0][1]} → {consignes[0][2]} : {'accepté' if reussi else 'refusé'}")
    return rates


rates_python = _essayer_renommer_python()
if rates_python:
    erreurs.append("renommage du Python : " + " ; ".join(rates_python))
print(
    ("✓ " if not rates_python else "✗ ")
    + "code › un renommage du Python garde le même programme, refuse un masquage, un paramètre passé par son nom, un module et eval()"
)
versions = next((e["versions"] for e in exports if "versions" in e), None)
if not versions:
    erreurs.append("versions : rien reçu de versions.test.js")
else:
    avant = len(erreurs)
    triees_python = sorted(versions["triees"], key=numeros.cle)
    if triees_python != versions["triees"]:
        erreurs.append(f"ordre des versions différent : Glacis {versions['triees']} ; build/numeros.py {triees_python}")
    for k, lib in versions["libelles"].items():
        if numeros.libelle(k) != lib:
            erreurs.append(f"libellé de {k} : Glacis « {lib} » ; build/numeros.py « {numeros.libelle(k)} »")
    print(
        ("✓ " if len(erreurs) == avant else "✗ ")
        + f"versions › même ordre et mêmes libellés dans Glacis et build/numeros.py ({len(versions['triees'])} numéros)"
    )
for e in erreurs:
    print("ERR", e)
print("erreurs: aucune" if not erreurs else f"erreurs: {len(erreurs)}")
sys.exit(1 if erreurs else 0)
