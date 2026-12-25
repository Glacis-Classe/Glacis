"""Garde-fou des « couches » : un module qui redéfinit ou complète ce qu'un AUTRE module a écrit est refusé. Test sans
navigateur, en deux parties :
- build/dependances.mjs (« chacun chez soi ») refuse qu'un module écrive dans un nom, un membre ou un objet d'un autre
  module de Glacis (« Outil.f = function… », « Object.assign(Outil, {…}) », « rendre = … »), par toute chaîne partie d'un
  nom importé : « LISTE.push(…) », « LISTE.find(…).n = … », « delete LISTE.at(0).n »… ; une copie (« LISTE.slice().sort() »)
  et une lecture (« LISTE.find(…).n ») passent ; les écritures encore tolérées sont nommées dans ECRITURES_TOLEREES ;
- build/echappement.mjs refuse du HTML écrit sans gabarit html`…` (« zone.innerHTML = texte ») au-delà du plafond de
  chaque fichier de src/ et de atelier-applis/, et les champs de texte posés sans esc() dans l'atelier ;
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


def dependances_de_la_copie(copie):
    """Lance la copie de build/dependances.mjs (avec sa liste de tolérances) sur la copie du dépôt : (code, sortie)."""
    execution = subprocess.run(
        ["node", str(copie / "build/dependances.mjs"), "--verifier", "--racine", str(copie)],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    return execution.returncode, execution.stdout + execution.stderr


def depot_minuscule(suite):
    """Un dépôt de deux modules : base.js (Outil, rendre, ICONES, etat, LISTE, CARTE) et suite.js (le texte reçu, après ses import)."""
    depot = pathlib.Path(tempfile.mkdtemp())
    (depot / "build").mkdir()
    (depot / "src" / "z").mkdir(parents=True)
    (depot / "build" / "modules.txt").write_text("z/base.js\nz/suite.js\n", encoding="utf-8")
    (depot / "src" / "z" / "base.js").write_text(
        "const Outil = { f() { return 1; }, set() { return 1; }, donnees: [] };\nfunction rendre() { return 0; }\nlet etat = null;\nconst ICONES = {};\n"
        "const LISTE = [{ n: 1, sous: [] }];\nconst CARTE = new Map();\n\n"
        "export { Outil, rendre, etat, ICONES, LISTE, CARTE };\n",
        encoding="utf-8",
    )
    (depot / "src" / "z" / "suite.js").write_text(
        'import { Outil, rendre, etat, ICONES, LISTE, CARTE } from "./base.js";\n\n' + suite, encoding="utf-8"
    )
    return depot


# 1. Le code actuel passe les deux contrôles
code, sortie = dependances(RACINE)
verifier(code == 0, f"dépendances du code actuel refusées : {sortie.strip()[:300]}")

SCRIPT_ESLINT = """import { ESLint } from "eslint";
const [cas, regles, reglage] = JSON.parse(process.argv[1]);
const eslint = new ESLint({ cwd: process.cwd(), overrideConfigFile: reglage });
const rendu = [];
for (const [fichier, code] of cas) {
  const [resultat] = await eslint.lintText(code, { filePath: fichier });
  rendu.push(resultat.messages.map(m => m.ruleId).filter(regle => regles.includes(regle)));
}
console.log(JSON.stringify(rendu));
"""


REGLES_DE_PROTOTYPE = ["no-restricted-syntax", "no-extend-native"]
REGLES_DE_LA_VOIX = ["no-restricted-globals", "no-restricted-properties"]


def regles_refusees(cas, regles, reglage="eslint.config.js"):
    """Pour chaque (fichier, code) : celles de ces règles que l'ESLint du dépôt voit enfreintes, liste par cas."""
    execution = subprocess.run(
        ["node", "--input-type=module", "-e", SCRIPT_ESLINT, json.dumps([cas, regles, reglage])],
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

# 2 bis. Les écritures faites par une chaîne partie d'un nom importé sont refusées, à toute profondeur (une forme, un cas) ;
# les formes voisines qui ne font que lire ou qui modifient une copie passent
fautes_de_chaine = {
    "LISTE.push(…)": "LISTE.push({ n: 2 });\n",
    "LISTE.splice(…)": "LISTE.splice(0, 1);\n",
    "LISTE.sort() (trie la liste elle-même)": "LISTE.sort();\n",
    "CARTE.set(…) sur une Map": 'CARTE.set("a", 1);\n',
    "LISTE[0] = …": "LISTE[0] = 1;\n",
    "LISTE.find(…).n = …": "LISTE.find(element => element.n === 1).n = 2;\n",
    "LISTE.at(-1).n++": "LISTE.at(-1).n++;\n",
    "LISTE.at(0).n ??= …": "LISTE.at(0).n ??= 2;\n",
    "delete LISTE.at(0).n": "delete LISTE.at(0).n;\n",
    "LISTE.at(0).sous.push(…)": "LISTE.at(0).sous.push(1);\n",
    "LISTE.filter(…)[0].n = … (l'élément d'une copie est celui de la liste)": "LISTE.filter(element => element.n)[0].n = 2;\n",
    "Outil.donnees.push(…)": "Outil.donnees.push(1);\n",
    "[LISTE.at(0).n] = [2] (déstructuration)": "[LISTE.at(0).n] = [2];\n",
    "({ a: LISTE.at(0).n } = …)": "({ a: LISTE.at(0).n } = { a: 2 });\n",
    "for (LISTE.at(0).n of …)": "for (LISTE.at(0).n of [2]) { rendre(); }\n",
    "Object.assign(LISTE.at(0), …)": "Object.assign(LISTE.at(0), { n: 2 });\n",
    "Object.defineProperty(LISTE, …)": 'Object.defineProperty(LISTE, "x", { value: 1 });\n',
}
for nom, suite in fautes_de_chaine.items():
    depot = depot_minuscule(suite)
    code, sortie = dependances(depot)
    shutil.rmtree(depot, ignore_errors=True)
    verifier(code == 1 and "z/suite.js" in sortie, f"« {nom} » non refusé (code {code}) : {sortie.strip()[:200]}")

formes_permises = {
    "lectures de la liste": "const a = LISTE.filter(element => element.n).map(element => element.n);\nconst b = LISTE.find(element => element.n === 1).n + 1;\nconst c = LISTE.at(0)?.n === 2;\nconst d = LISTE.length + LISTE.indexOf(1);\n\nexport { a, b, c, d };\n",
    "lectures d'une Map": 'const e = CARTE.get("a") ?? CARTE.has("a");\n\nexport { e };\n',
    "copie triée ou inversée": "const f = LISTE.slice().sort();\nconst g = LISTE.filter(element => element.n).reverse();\nconst h = [...LISTE].sort();\n\nexport { f, g, h };\n",
    "appel d'une fonction du propriétaire (Outil.set, comme Store.set)": "Outil.set(1);\nconst i = Outil.donnees.filter(element => element);\n\nexport { i };\n",
    "variable locale du même nom": "const LOCAL = [];\nLOCAL.push(1);\nLOCAL.at(0).n = 2;\n\nexport { LOCAL };\n",
}
for nom, suite in formes_permises.items():
    depot = depot_minuscule(suite)
    code, sortie = dependances(depot)
    shutil.rmtree(depot, ignore_errors=True)
    verifier(code == 0, f"« {nom} » refusé à tort (code {code}) : {sortie.strip()[:200]}")

# 3. Compléter le prototype d'un objet du navigateur est refusé, sauf dans coeur/mode-leger.js
cas = [
    ("src/z/a.js", "Element.prototype.neuf = function () { return 1; };\n"),
    ("src/z/a.js", "Array.prototype.neuf = function () { return 1; };\n"),
    ("src/z/a.js", "const ancien = Element.prototype.animate;\n// Element.prototype.x = 1 : un commentaire\n"),
    ("src/coeur/mode-leger.js", "Element.prototype.neuf = function () { return 1; };\n"),
]
refus_element, refus_tableau, lecture_seule, exemption = regles_refusees(cas, REGLES_DE_PROTOTYPE)
verifier("no-restricted-syntax" in refus_element, f"Element.prototype.x = … non refusé : {refus_element}")
verifier(
    "no-restricted-syntax" in refus_tableau and "no-extend-native" in refus_tableau,
    f"Array.prototype.x = … non refusé : {refus_tableau}",
)
verifier(not lecture_seule, f"une lecture du prototype et un commentaire sont refusés : {lecture_seule}")
verifier(not exemption, f"coeur/mode-leger.js n'est plus exempté : {exemption}")

# 3 bis. La voix de synthèse est refusée dans la page (mode-leger.js compris) et dans les applis ; un enregistrement passe
voix = [
    'const phrase = new SpeechSynthesisUtterance("bonjour");\n',
    "speechSynthesis.cancel();\n",
    "window.speechSynthesis.cancel();\n",
]
for reglage, fichiers in {
    "eslint.config.js": ["src/outils/exemple.js", "src/coeur/mode-leger.js"],
    "atelier-applis/eslint.config.js": ["atelier-applis/_sources/les-sons/exemple.js"],
}.items():
    cas = [(fichier, code) for fichier in fichiers for code in voix]
    for (fichier, code), refus in zip(cas, regles_refusees(cas, REGLES_DE_LA_VOIX, reglage)):
        verifier(bool(refus), f"voix de synthèse non refusée dans {fichier} : {code.strip()}")
    permis = regles_refusees([(fichiers[0], 'new Audio("son.mp3").play();\n')], REGLES_DE_LA_VOIX, reglage)
    verifier(permis == [[]], f"un son enregistré est refusé dans {fichiers[0]} : {permis}")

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

# 5. Les écritures encore tolérées sont un cliquet : une écriture de plus est refusée, une exception qui n'a plus lieu aussi.
# L'exception est posée dans la copie de l'outil (une tolérance pour coeur/vues.js), lancée sur la copie, pour ne dépendre
# d'aucune exception réelle : la liste du vrai dépôt ne fait que se vider.


with tempfile.TemporaryDirectory() as dossier:
    copie = pathlib.Path(dossier) / "depot"
    copie.mkdir()
    for nom in ("build", "src"):
        shutil.copytree(RACINE / nom, copie / nom, ignore=shutil.ignore_patterns("node_modules", "__pycache__"))
    (copie / "node_modules").symlink_to(RACINE / "node_modules")  # les outils de la copie trouvent acorn, eslint-scope
    outil = copie / "build/dependances.mjs"
    texte_outil = outil.read_text(encoding="utf-8")
    debut_liste = "const ECRITURES_TOLEREES = ["
    assert texte_outil.count(debut_liste) == 1, (
        "dependances.mjs : la liste ECRITURES_TOLEREES a changé, mettre à jour ce test"
    )
    tolerance = '\n  { par: "coeur/vues.js", objet: "SOUS_DOSSIERS", membre: "push()", fois: 1 },'
    outil.write_text(texte_outil.replace(debut_liste, debut_liste + tolerance), encoding="utf-8")
    cible = copie / "src/coeur/vues.js"
    texte = cible.read_text(encoding="utf-8")
    assert texte.count("\n\nexport {") == 1, "vues.js : export final introuvable"
    deux_ecritures = 'SOUS_DOSSIERS.push("autre");\nSOUS_DOSSIERS.push("encore");\n'
    cible.write_text(texte.replace("\n\nexport {", "\n" + deux_ecritures + "\nexport {"), encoding="utf-8")
    code, sortie = dependances_de_la_copie(copie)
    verifier(
        code == 1 and "SOUS_DOSSIERS.push()" in sortie and "exception périmée" not in sortie,
        f"une 2e écriture dans SOUS_DOSSIERS n'est pas refusée (code {code}) : {sortie[-300:]}",
    )
    cible.write_text(texte, encoding="utf-8")
    code, sortie = dependances_de_la_copie(copie)
    verifier(
        code == 1 and "exception périmée" in sortie and "SOUS_DOSSIERS" in sortie,
        f"une exception sans écriture n'est pas refusée (code {code}) : {sortie[-300:]}",
    )


def echappement(fichiers, plafonds=""):
    """Lance build/echappement.mjs --verifier sur un dépôt minuscule : ses fichiers {chemin: texte} et sa liste de plafonds."""
    depot = pathlib.Path(tempfile.mkdtemp())
    (depot / "build").mkdir()
    (depot / "build" / "echappement-autorises.txt").write_text(plafonds, encoding="utf-8")
    for chemin, texte in fichiers.items():
        (depot / chemin).parent.mkdir(parents=True, exist_ok=True)
        (depot / chemin).write_text(texte, encoding="utf-8")
    execution = subprocess.run(
        ["node", "build/echappement.mjs", "--verifier", "--racine", str(depot)],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    shutil.rmtree(depot, ignore_errors=True)
    return execution.returncode, execution.stdout + execution.stderr


# 6. Le HTML écrit sans gabarit html`…` est refusé (une forme, un cas) ; les formes voisines sûres passent
fautes_de_html = {
    "innerHTML = texte": "zone.innerHTML = texte;\n",
    "innerHTML += gabarit ordinaire": "zone.innerHTML += `<b>${texte}</b>`;\n",
    "innerHTML = texte + texte": 'zone.innerHTML = "<p>" + texte + "</p>";\n',
    "outerHTML = texte": "zone.outerHTML = texte;\n",
    'zone["innerHTML"] = texte': 'zone["innerHTML"] = texte;\n',
    "insertAdjacentHTML(…, texte)": 'zone.insertAdjacentHTML("beforeend", texte);\n',
    "insertAdjacentHTML(…, gabarit ordinaire)": 'zone.insertAdjacentHTML("beforeend", `<i>${texte}</i>`);\n',
    "{ innerHTML: texte }": 'el("div", { innerHTML: texte });\n',
    "une réponse sur deux seulement en html`…`": "zone.innerHTML = vide ? html`<b>a</b>` : texte;\n",
}
for nom, texte in fautes_de_html.items():
    code, sortie = echappement({"src/z/a.js": texte})
    verifier(
        code == 1 and "src/z/a.js : 1 html-brut" in sortie,
        f"« {nom} » non refusé (code {code}) : {sortie.strip()[:200]}",
    )
    # le même fichier, dont le plafond est posé à son niveau : accepté ; un plafond plus bas que le nombre trouvé : refusé
    code, sortie = echappement({"src/z/a.js": texte}, "src/z/a.js html-brut 1\n")
    verifier(code == 0, f"« {nom} » refusé malgré son plafond (code {code}) : {sortie.strip()[:200]}")
formes_sures = {
    "gabarit html`…`": "zone.innerHTML = html`<b>${texte}</b>`;\nzone.innerHTML += html`<i>${texte}</i>`;\n",
    "texte vide": 'zone.innerHTML = "";\nzone.innerHTML = ``;\n',
    "insertAdjacentHTML(…, html`…`)": 'zone.insertAdjacentHTML("beforeend", html`<i>${texte}</i>`);\n',
    "condition dont toutes les réponses sont sûres": 'zone.innerHTML = vide ? "" : html`<b>${texte}</b>`;\n',
    "lecture de innerHTML": "const lu = zone.innerHTML;\nconst copie = zone.outerHTML;\n",
    "textContent": "zone.textContent = texte;\n",
}
for nom, texte in formes_sures.items():
    code, sortie = echappement({"src/z/a.js": texte})
    verifier(code == 0, f"« {nom} » refusé à tort (code {code}) : {sortie.strip()[:200]}")
# un fichier qui n'a aucun plafond n'a droit à rien ; un plafond plus haut que le nombre trouvé se baisse sans refus
code, sortie = echappement({"src/z/a.js": "zone.innerHTML = texte;\n"}, "src/z/autre.js html-brut 3\n")
verifier(code == 1, f"un plafond d'un autre fichier couvre ce fichier (code {code}) : {sortie.strip()[:200]}")
code, sortie = echappement({"src/z/a.js": "zone.innerHTML = texte;\n"}, "src/z/a.js html-brut 3\n")
verifier(
    code == 0 and "à abaisser" in sortie,
    f"un plafond trop haut n'est pas signalé (code {code}) : {sortie.strip()[:200]}",
)

# 6 bis. L'atelier des applis suit la même règle, et ses textes posés sans esc() sont comptés
code, sortie = echappement({"atelier-applis/_sources/x/x.js": "bulle.innerHTML = texte;\n"})
verifier(
    code == 1 and "atelier-applis/_sources/x/x.js : 1 html-brut" in sortie,
    f"innerHTML d'une appli de l'atelier non refusé (code {code}) : {sortie.strip()[:200]}",
)
champ_nu = (
    "const fiche = { titre: 1 };\nzone.textContent = html`<b>${fiche.titre}</b>`;\nconst a = `<b>${fiche.titre}</b>`;\n"
)
code, sortie = echappement({"atelier-applis/_sources/x/x.js": champ_nu})
verifier(
    code == 1 and "1 texte-non-echappe" in sortie,
    f"un champ de texte sans esc() dans l'atelier n'est pas refusé (code {code}) : {sortie.strip()[:200]}",
)
champ_echappe = "const fiche = { titre: 1 };\nconst a = `<b>${esc(fiche.titre)}</b>`;\nzone.textContent = a;\n"
code, sortie = echappement({"atelier-applis/_sources/x/x.js": champ_echappe})
verifier(code == 0, f"un champ passé par esc() est refusé (code {code}) : {sortie.strip()[:200]}")

# 6 ter. Dans le vrai dépôt (plafonds du jour), une écriture de plus est refusée
actuel = subprocess.run(["node", "build/echappement.mjs", "--verifier"], cwd=RACINE, capture_output=True, text=True)
verifier(actuel.returncode == 0, f"build/echappement.mjs refuse le dépôt actuel : {actuel.stderr.strip()[:300]}")
with tempfile.TemporaryDirectory() as dossier:
    copie = pathlib.Path(dossier) / "depot"
    copie.mkdir()
    for nom in ("build", "src", "atelier-applis"):
        shutil.copytree(
            RACINE / nom,
            copie / nom,
            ignore=shutil.ignore_patterns("node_modules", "__pycache__", "polices", "licences"),
        )
    cible = copie / "src/outils/chronometre.js"
    cible.write_text(cible.read_text(encoding="utf-8") + "\nzoneAjoutee.innerHTML = texteAjoute;\n", encoding="utf-8")
    execution = subprocess.run(
        ["node", "build/echappement.mjs", "--verifier", "--racine", str(copie)],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    verifier(
        execution.returncode == 1 and "src/outils/chronometre.js" in execution.stderr,
        f"innerHTML ajouté au vrai code non refusé (code {execution.returncode}) : {execution.stderr[-300:]}",
    )

print("erreurs:", erreurs or "aucune")
sys.exit(1 if erreurs else 0)
