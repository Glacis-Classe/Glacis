"""Tests rapides de la logique, sans navigateur : quelques secondes.
Lance le lanceur de tests de Node (node --test, rapport de tests/logique/rapport.mjs) sur tests/logique/*.test.js :
chaque fichier importe les vrais modules de src/ (ESM), après l'environnement qu'il déclare (tests/logique/page-vide.mjs
ou page-glacis.mjs), chacun dans son propre processus. Puis vérifie que les numéros de version sont rangés et nommés de
la même façon par Glacis (MiseAJour.comparer, MiseAJour.libelle) et par les outils de publication (build/numeros.py :
cle, libelle). Même critère de réussite que les scénarios : « erreurs: aucune » en dernière ligne. Voir docs/TESTS.md
§ 1 quater."""

import json, os, pathlib, re, shutil, subprocess, sys, tempfile

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "build"))
import controles_du_code, eleve_temoin_manques, numeros  # noqa: E402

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

# un test rouge se nomme, avec ce qu'il attendait (la ligne qui suit son nom) ; un rapport coupé net se montre par sa fin
lignes_du_rapport = lancement.stdout.splitlines()
tests_rouges = [
    ligne[2:] + " : " + " ".join(lignes_du_rapport[rang + 1 : rang + 2]).strip()
    for rang, ligne in enumerate(lignes_du_rapport)
    if ligne.startswith("✗ ")
]
erreurs = [f"test de logique : {titre[:600]}" for titre in tests_rouges]
if lancement.returncode != 0 and not tests_rouges:
    erreurs.append("tests de logique interrompus : " + (lancement.stdout + lancement.stderr).strip()[-600:])

# Mise en forme (docs/REGLES_DU_CODE.md § 3) : Prettier ne doit rien avoir à changer dans src/, ni dans les scripts
# JavaScript de tests/ et de build/ (les pages des applis intégrées sont mises en forme à leur construction) ; ruff format ne doit rien avoir à changer dans le
# Python de tests/, build/ et themes/ (même liste que « npm run verifier:forme »). Sans les outils (npm install,
# pip install -r tests/requirements.txt), la vérification est sautée ici ; la validation GitHub (main) les installe
# toujours.
PRETTIER = ICI.parent / "node_modules" / "prettier" / "bin" / "prettier.cjs"
GLOBS_PRETTIER = [
    "src/**/*.{js,css}",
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
        + "mise en forme › JavaScript et CSS de src/, scripts de tests/ et de build/ identiques à ce que Prettier écrirait"
    )
else:
    print("– mise en forme non vérifiée : « npm install » une fois pour installer Prettier")

if shutil.which("ruff"):
    controle_forme = subprocess.run(
        ["ruff", "format", "--check", "--output-format", "concise", "tests", "build", "themes"],
        cwd=ICI.parent,
        capture_output=True,
        text=True,
    )
    sortie_forme = controle_forme.stdout + controle_forme.stderr
    a_refaire = [ligne.split(":")[0] for ligne in sortie_forme.splitlines() if ": unformatted:" in ligne]
    if controle_forme.returncode != 0:
        erreurs.append(
            "mise en forme Python : "
            + (", ".join(a_refaire[:5]) or sortie_forme.strip()[:200])
            + (" …" if len(a_refaire) > 5 else "")
            + " : lancer « npm run forme:python » (seul, dans son propre envoi)"
        )
    print(
        ("✓ " if controle_forme.returncode == 0 else "✗ ")
        + "mise en forme › Python de tests/, build/ et themes/ identique à ce que ruff format écrirait"
    )
else:
    print(
        "– mise en forme Python non vérifiée : « pip install -r tests/requirements.txt » une fois pour installer ruff"
    )

# Erreurs de Python (famille F de ruff, pyproject.toml) : import jamais utilisé, variable jamais lue, nom redéfini.
if shutil.which("ruff"):
    controle_erreurs = subprocess.run(
        ["ruff", "check", "--output-format", "concise", "tests", "build", "themes"],
        cwd=ICI.parent,
        capture_output=True,
        text=True,
    )
    if controle_erreurs.returncode != 0:
        erreurs.append("erreur de Python (ruff check) : " + " | ".join(controle_erreurs.stdout.splitlines()[:3]))
    print(
        ("✓ " if controle_erreurs.returncode == 0 else "✗ ")
        + "Python › aucun import ni variable inutilisé (ruff check)"
    )

# Paquets Python : les actions installent tests/exigences-ci.txt (empreintes exigées) ; il fixe les mêmes versions que
# tests/requirements.txt, qu'emploient les postes de développement.
FIXES = re.compile(r"^([A-Za-z0-9_.-]+)==([^\s\\]+)", re.M)
voulus = {
    nom.lower().replace("_", "-"): version for nom, version in FIXES.findall((ICI / "requirements.txt").read_text())
}
fixes_ci = {nom.lower(): version for nom, version in FIXES.findall((ICI / "exigences-ci.txt").read_text())}
ecarts_paquets = sorted(nom for nom, version in voulus.items() if fixes_ci.get(nom) != version)
if ecarts_paquets:
    erreurs.append("tests/exigences-ci.txt ne fixe pas la même version : " + ", ".join(ecarts_paquets))
print(("✓ " if not ecarts_paquets else "✗ ") + "Python › paquets des actions = tests/requirements.txt, avec empreintes")

# Application (Tauri) : mise en forme de cargo fmt (rustfmt.toml : largeur 120) sur tous les fichiers .rs, et tests Rust
# des modules sans dépendance à Tauri (chemins, appli, cloison, ecriture, environnement, polices_linux, rendu_linux), compilés
# seuls par rustc comme sur un poste de développement. lib.rs et installation.rs, qui dépendent de Tauri, ne se compilent pas ici : seule la validation
# GitHub de l'application les compile.
SRC_RUST = ICI.parent / "tauri" / "src-tauri" / "src"
if shutil.which("rustc") and shutil.which("rustfmt"):
    controle_forme = subprocess.run(
        ["rustfmt", "--check", "--edition", "2021", *map(str, sorted(SRC_RUST.glob("*.rs")))],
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
    for module in ("chemins", "appli", "cloison", "ecriture", "environnement", "polices_linux", "rendu_linux"):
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
# La fabrication de l'application refuse une liste de licences plus vieille que Cargo.lock : on le sait dès le commit.
licences_rust = subprocess.run(
    [sys.executable, "build/licences-rust.py", "--verifier"], cwd=ICI.parent, capture_output=True, text=True
)
if licences_rust.returncode != 0:
    erreurs.append((licences_rust.stdout + licences_rust.stderr).strip())
print(
    ("✓ " if licences_rust.returncode == 0 else "✗ ")
    + "application › licences des bibliothèques Rust à jour de Cargo.lock"
)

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

# La liste des manques de l'élève témoin ne peut que baisser (docs/TESTS.md § 1 undecies) : comparée à son histoire.
manques_en_plus, versions_comparees = eleve_temoin_manques.comparer_a_l_histoire()
if manques_en_plus:
    erreurs.append(
        "élève témoin, manque ajouté à la liste ou nature relâchée au lieu d'une correction : "
        + " ; ".join(manques_en_plus[:3])
        + (" …" if len(manques_en_plus) > 3 else "")
    )
# le contrôle voit-il encore ? une liste d'avant qui aurait un réglage de moins fait apparaître ce réglage
liste_essai = '{"manques": {"partie": {"reglages/tirage.json": [".passes[]"]}}}'
if len(eleve_temoin_manques.manques_ajoutes(liste_essai, '{"manques": {}}', set())) != 1:
    erreurs.append("élève témoin : le contrôle de la liste des manques ne voit plus un ajout")
if eleve_temoin_manques.natures_relachees({"a": "historique", "b": "réglage"}, {"a": "réglage", "b": "texte"}) != [
    "a : réglage devenu historique"
]:
    erreurs.append("élève témoin : le contrôle des natures ne voit plus un réglage déclaré « historique »")
if versions_comparees:
    signe = "✗ " if manques_en_plus else "✓ "
    print(f"{signe}élève témoin › la liste des manques n'a pas grossi (depuis {', '.join(versions_comparees)})")
else:
    print("– élève témoin › liste des manques non comparée : aucune version d'avant ne l'a")


# Applis intégrées construites à la fabrication (build/applis_atelier.py), sur une copie de l'atelier : les pages
# construites sont celles de la construction précédente (mêmes octets) ; tant que l'atelier ne change pas, rien n'est
# refait ; une source retouchée refait la page, un essai retouché non ; une appli retirée de l'atelier disparaît des
# dossiers construits ; une construction qui échoue arrête tout en nommant l'appli.
def essayer_les_applis_construites(applis_atelier, racine_temporaire):
    """Rend la liste des écarts constatés (vide : tout se passe comme prévu)."""
    ecarts = []
    attendues = {dossier.name: (dossier / "index.html").read_bytes() for dossier in applis_atelier.dossiers()}
    shutil.copytree(applis_atelier.ATELIER, racine_temporaire / "atelier", ignore=shutil.ignore_patterns("index.html"))
    applis_atelier.ATELIER = racine_temporaire / "atelier"
    applis_atelier.CONSTRUITES = racine_temporaire / "construites"
    applis_atelier.EMPREINTE = applis_atelier.CONSTRUITES / ".empreinte"
    dossiers, phrase = applis_atelier.preparer()
    if {dossier.name: (dossier / "index.html").read_bytes() for dossier in dossiers} != attendues:
        ecarts.append("une copie de l'atelier ne donne pas les mêmes pages")
    if "déjà construites" not in applis_atelier.preparer()[1]:
        ecarts.append(f"atelier inchangé, applis refaites quand même ({phrase})")
    essai = applis_atelier.ATELIER / "_sources" / "echecs" / "tests" / "essai.py"
    essai.write_text(essai.read_text(encoding="utf-8") + "\n# essai retouché\n", encoding="utf-8")
    if "déjà construites" not in applis_atelier.preparer()[1]:
        ecarts.append("un essai retouché refait les pages")
    source = applis_atelier.ATELIER / "_sources" / "labo-signes" / "labo.js"
    source.write_text(source.read_text(encoding="utf-8") + "\n// source retouchée\n", encoding="utf-8")
    shutil.rmtree(applis_atelier.ATELIER / "_sources" / "dizaine-cachee")
    dossiers = applis_atelier.preparer()[0]
    if "source retouchée" not in (applis_atelier.CONSTRUITES / "labo-signes" / "index.html").read_text("utf-8"):
        ecarts.append("une source retouchée ne refait pas la page")
    if [dossier.name for dossier in dossiers] != ["echecs", "labo-signes", "les-sons"] or (
        applis_atelier.CONSTRUITES / "dizaine-cachee"
    ).exists():
        ecarts.append("une appli retirée de l'atelier reste construite")
    (applis_atelier.ATELIER / "_sources" / "echecs" / "construire.py").write_text("raise SystemExit(3)\n")
    try:
        applis_atelier.preparer()
        ecarts.append("une construction en échec n'arrête rien")
    except RuntimeError as erreur:
        if "echecs" not in str(erreur):
            ecarts.append(f"l'échec ne nomme pas l'appli ({erreur})")
    return ecarts


if PRETTIER.exists() and (ICI.parent / "dist" / "applis").is_dir():
    sys.path.insert(0, str(ICI.parent / "build"))
    import applis_atelier  # noqa: E402

    with tempfile.TemporaryDirectory() as dossier_temp:
        ecarts_applis = essayer_les_applis_construites(applis_atelier, pathlib.Path(dossier_temp))
    if ecarts_applis:
        erreurs.append("applis intégrées construites : " + " ; ".join(ecarts_applis))
    print(
        ("✓ " if not ecarts_applis else "✗ ")
        + "applis intégrées › construites depuis l'atelier, refaites seulement quand une source change"
    )

# Tous les contrôles du code (build/controles_du_code.py, npm run verifier:code).
if (ICI.parent / "node_modules" / "eslint").exists():
    # chaque contrôle va jusqu'au bout, et la sortie de ceux en échec est montrée (sa fin, s'il y a beaucoup de fautes)
    for nom_du_controle, controle_reussi, sortie_du_controle, conseil in controles_du_code.controler():
        if not controle_reussi:
            fautes = sortie_du_controle if len(sortie_du_controle) < 3000 else "… " + sortie_du_controle[-3000:]
            erreurs.append(f"code › {nom_du_controle} :\n{fautes}\n  → {conseil}")
        print(("✓ " if controle_reussi else "✗ ") + "code › " + nom_du_controle)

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

    # Fabrication par esbuild : la liste des modules JavaScript de build/modules.txt n'est qu'un inventaire, rangé par
    # ordre alphabétique (l'ordre d'exécution vient des import). Trois dépôts minuscules : a puis b, a important b
    # (accepté : peu importe que b s'exécute d'abord) ; b puis a (refusé : la liste n'est pas rangée) ; a et b
    # s'importent l'un l'autre (une boucle), a puis b (accepté).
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

    # Propreté des feuilles de style (Stylelint, build/plafonds-css.mjs) : dans un dépôt minuscule sans aucun plafond, une
    # couleur en dur, un rayon en dur, un « !important » et un z-index en nombre sont refusés ; les mêmes écrits avec une
    # variable, 0, 50 % ou un petit z-index passent, comme un commentaire ou une image qui contiennent le même texte.
    def depot_feuille(css):
        dossier = pathlib.Path(tempfile.mkdtemp())
        (dossier / "build").mkdir()
        (dossier / "src" / "z").mkdir(parents=True)
        (dossier / "build" / "plafonds.json").write_text('{"plafonds": {}}\n', encoding="utf-8")
        (dossier / "src" / "z" / "a.css").write_text(css, encoding="utf-8")
        sortie = subprocess.run(
            ["node", "build/plafonds.mjs", "--verifier", "--racine", str(dossier)],
            cwd=ICI.parent,
            capture_output=True,
            text=True,
        )
        shutil.rmtree(dossier, ignore_errors=True)
        return sortie.returncode, sortie.stdout + sortie.stderr

    refus = {
        "couleur-en-dur": depot_feuille("a { color: #fff; }\nb { background: rgba(0, 0, 0, 0.2); }\n"),
        "rayon-en-dur": depot_feuille("a { border-radius: 8px; }\nb { border-top-left-radius: 4px; }\n"),
        "important": depot_feuille("a { color: var(--rf-texte) !important; }\n"),
        "plan-en-nombre": depot_feuille("a { z-index: 20; }\n"),
    }
    sain = depot_feuille(
        "/* #fff !important z-index: 99 */\na { color: var(--rf-texte); border-radius: var(--rf-r-m); border-radius: 0;\n"
        "  border-radius: 50%; z-index: 5; background: url(\"data:image/svg+xml;utf8,<svg fill='%23fff'/>\"); }\n"
    )
    reussi = all(code == 1 and mesure in sortie for mesure, (code, sortie) in refus.items()) and sain[0] == 0
    if not reussi:
        erreurs.append(
            "feuilles de style : "
            + ", ".join(f"{mesure} {code}" for mesure, (code, _) in refus.items())
            + f", sain {sain[0]} : {(sain[1] + ''.join(sortie for _, sortie in refus.values())).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "code › en CSS, une couleur ou un rayon en dur, un !important ou un z-index en nombre au-delà du plafond sont refusés"
    )

    ordre_accepte, ordre_refuse, ordre_boucle = (
        depot_ordre(["a", "b"]),
        depot_ordre(["b", "a"]),
        depot_ordre(["a", "b"], b_importe_a=True),
    )
    reussi = (
        ordre_refuse[0] == 1 and "alphabétique" in ordre_refuse[1] and ordre_accepte[0] == 0 and ordre_boucle[0] == 0
    )
    if not reussi:
        erreurs.append(
            f"fabrication par esbuild : ordre refusé {ordre_refuse[0]} (attendu 1), accepté {ordre_accepte[0]}, boucle {ordre_boucle[0]} (attendus 0) : {(ordre_refuse[1] + ordre_accepte[1] + ordre_boucle[1]).strip()[:300]}"
        )
    print(
        ("✓ " if reussi else "✗ ")
        + "fabrication › la liste des modules JavaScript est rangée par ordre alphabétique, sinon la fabrication est refusée"
    )
else:
    print("– code non vérifié : « npm install » une fois pour installer ESLint")


def essayer_trouver_module():
    """La page est réduite (build/fabriquer.mjs) : build/trouver-module.py retrouve par la carte des sources le module et
    la ligne d'une position de la page (ici, un texte du chronomètre, src/outils/chronometre.js). La ligne attendue est
    relevée dans le module : un commentaire ajouté au-dessus ne fait pas échouer l'essai."""
    page = ICI.parent / "dist" / "Glacis.html"
    if not page.exists():
        print("– trouver-module non vérifié : pas de page construite")
        return
    texte = page.read_text(encoding="utf-8")
    position = texte.index("Noter le temps sans arrêter")
    ligne = texte.count("\n", 0, position) + 1
    colonne = position - texte.rfind("\n", 0, position)
    sortie = subprocess.run(
        [sys.executable, str(ICI.parent / "build" / "trouver-module.py"), f"Glacis.html:{ligne}:{colonne}"],
        capture_output=True,
        text=True,
    ).stdout
    module = (ICI.parent / "src" / "outils" / "chronometre.js").read_text(encoding="utf-8")
    attendue = module.count("\n", 0, module.index("Noter le temps sans arrêter")) + 1
    reussi = f"vient de src/outils/chronometre.js, ligne {attendue} " in sortie
    if not reussi:
        erreurs.append(f"build/trouver-module.py : {sortie.strip()[:300]}")
    print(
        ("✓ " if reussi else "✗ ") + "erreurs › trouver-module.py situe une position de la page réduite dans son module"
    )


essayer_trouver_module()

versions = next((e["versions"] for e in exports if "versions" in e), None)
if not versions:
    erreurs.append("versions : rien reçu de versions.test.js")
else:
    avant = len(erreurs)
    triees_python = sorted(versions["triees"], key=numeros.cle)
    if triees_python != versions["triees"]:
        erreurs.append(f"ordre des versions différent : Glacis {versions['triees']} ; build/numeros.py {triees_python}")
    if [numeros.trois(numero) for numero in ("4.18", "6.0-beta.1", "5.2.51")] != ["4.18.0", "6.0.0-beta.1", "5.2.51"]:
        erreurs.append("build/numeros.py, trois : un numéro n'a pas ses trois nombres")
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
