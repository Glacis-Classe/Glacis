"""Garde-fou des « couches » : un module qui redéfinit ou complète ce qu'un AUTRE module a écrit est refusé. Test sans
navigateur, en deux parties :
- build/dependances.mjs (« chacun chez soi ») refuse qu'un module écrive dans un nom, un membre ou un objet d'un autre
  module de Glacis (« Outil.f = function… », « Object.assign(Outil, {…}) », « rendre = … ») ;
- eslint.config.js refuse qu'un module complète le prototype d'un objet qui n'est pas de Glacis (« Element.prototype.x = … »,
  « Array.prototype.x = … »), sauf coeur/mode-leger.js, seule exemption voulue."""

import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

RACINE = pathlib.Path(__file__).resolve().parent.parent

erreurs = []


def verifier(condition, message):
    """Note l'erreur et l'affiche quand la condition est fausse."""
    if not condition:
        erreurs.append(message)
        print("ERR", message)


def dependances(racine):
    """Lance build/dependances.mjs --verifier sur un dépôt (le vrai ou un dépôt minuscule) : (code, sortie)."""
    execution = subprocess.run(
        ["node", "build/dependances.mjs", "--verifier", "--racine", str(racine)],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    return execution.returncode, execution.stdout + execution.stderr


def depot_minuscule(suite):
    """Un dépôt de deux modules : base.js (Outil, rendre, ICONES, etat) et suite.js (le texte reçu, après ses import)."""
    depot = pathlib.Path(tempfile.mkdtemp())
    (depot / "build").mkdir()
    (depot / "src" / "z").mkdir(parents=True)
    (depot / "build" / "modules.txt").write_text("z/base.js\nz/suite.js\n", encoding="utf-8")
    (depot / "src" / "z" / "base.js").write_text(
        "const Outil = { f() { return 1; } };\nfunction rendre() { return 0; }\nlet etat = null;\nconst ICONES = {};\n\n"
        "export { Outil, rendre, etat, ICONES };\n",
        encoding="utf-8",
    )
    (depot / "src" / "z" / "suite.js").write_text(
        'import { Outil, rendre, etat, ICONES } from "./base.js";\n\n' + suite, encoding="utf-8"
    )
    return depot


# 1. Le code actuel passe les deux contrôles
code, sortie = dependances(RACINE)
verifier(code == 0, f"dépendances du code actuel refusées : {sortie.strip()[:300]}")

SCRIPT_ESLINT = """import { ESLint } from "eslint";
const eslint = new ESLint({ cwd: process.cwd() });
const cas = JSON.parse(process.argv[1]);
const rendu = [];
for (const [fichier, code] of cas) {
  const [resultat] = await eslint.lintText(code, { filePath: fichier });
  rendu.push(resultat.messages.filter(m => m.ruleId === "no-restricted-syntax" || m.ruleId === "no-extend-native").map(m => m.ruleId));
}
console.log(JSON.stringify(rendu));
"""


def regles_prototype(cas):
    """Pour chaque (fichier, code) : les règles de prototype que l'ESLint du dépôt applique, liste par cas."""
    execution = subprocess.run(
        ["node", "--input-type=module", "-e", SCRIPT_ESLINT, json.dumps(cas)],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    verifier(execution.returncode == 0, f"ESLint n'a pas répondu : {execution.stderr.strip()[:300]}")
    return json.loads(execution.stdout) if execution.returncode == 0 else [[] for _ in cas]


# 2. Les redéfinitions d'un autre module de Glacis sont refusées, un simple appel passe
fautes_de_module = {
    "Outil.f = function": "Outil.f = function () { return 2; };\n",
    "Outil.f = flèche": "Outil.f = () => 2;\n",
    "Object.assign(Outil, …)": "Object.assign(Outil, { m() { return 3; } });\n",
    "Object.assign(ICONES, …) : même une constante en capitales": "Object.assign(ICONES, { x: 1 });\n",
    "rendre = function": "rendre = function () { return 2; };\n",
    "etat = valeur": "etat = 3;\n",
}
for nom, suite in fautes_de_module.items():
    depot = depot_minuscule(suite)
    code, sortie = dependances(depot)
    shutil.rmtree(depot, ignore_errors=True)
    verifier(code == 1 and "z/suite.js" in sortie, f"« {nom} » non refusé (code {code}) : {sortie.strip()[:200]}")
depot = depot_minuscule(
    "// Outil.h = function () {} : un commentaire n'écrit rien\nconst valeur = Outil.f() + rendre();\n\nexport { valeur };\n"
)
code, sortie = dependances(depot)
shutil.rmtree(depot, ignore_errors=True)
verifier(code == 0, f"un appel et un commentaire sont refusés (code {code}) : {sortie.strip()[:200]}")

# 3. Compléter le prototype d'un objet du navigateur est refusé, sauf dans coeur/mode-leger.js
cas = [
    ("src/z/a.js", "Element.prototype.neuf = function () { return 1; };\n"),
    ("src/z/a.js", "Array.prototype.neuf = function () { return 1; };\n"),
    ("src/z/a.js", "const ancien = Element.prototype.animate;\n// Element.prototype.x = 1 : un commentaire\n"),
    ("src/coeur/mode-leger.js", "Element.prototype.neuf = function () { return 1; };\n"),
]
refus_element, refus_tableau, lecture_seule, exemption = regles_prototype(cas)
verifier("no-restricted-syntax" in refus_element, f"Element.prototype.x = … non refusé : {refus_element}")
verifier(
    "no-restricted-syntax" in refus_tableau and "no-extend-native" in refus_tableau,
    f"Array.prototype.x = … non refusé : {refus_tableau}",
)
verifier(not lecture_seule, f"une lecture du prototype et un commentaire sont refusés : {lecture_seule}")
verifier(not exemption, f"coeur/mode-leger.js n'est plus exempté : {exemption}")

# 4. Dans le vrai dépôt, une redéfinition ajoutée à un module est refusée (copie temporaire de build/ et de src/)
with tempfile.TemporaryDirectory() as dossier:
    copie = pathlib.Path(dossier) / "depot"
    copie.mkdir()
    for nom in ("build", "src"):
        shutil.copytree(RACINE / nom, copie / nom, ignore=shutil.ignore_patterns("node_modules", "__pycache__"))
    vues = copie / "src/coeur/vues.js"
    # la redéfinition s'ajoute avant l'« export { … }; » final, qui doit rester la dernière ligne du module
    texte = vues.read_text(encoding="utf-8")
    assert texte.count("\n\nexport {") == 1, "vues.js : export final introuvable"
    vues.write_text(
        texte.replace("\n\nexport {", "\nStore.vider = async function(){ return true; };\n\nexport {"), encoding="utf-8"
    )
    code, sortie = dependances(copie)
    verifier(
        code == 1 and "Store.vider" in sortie, f"redéfinition de Store non refusée (code {code}) : {sortie[-300:]}"
    )

print("erreurs:", erreurs or "aucune")
sys.exit(1 if erreurs else 0)
