"""Garde-fous des plafonds et du typage (G1, G2, G6) : chacun a ses fautes glissées, dans un dépôt minuscule. Test sans
navigateur ; chaque contrôle est lancé sur le dépôt minuscule par son option « --racine ».
- G1 plafond collant (build/plafonds.mjs, build/plafonds-collant.mjs) : un fichier modifié qui garde un plafond au-dessus
  de sa taille réelle est refusé, puis resserré ; un fichier non modifié n'est jamais touché ; une hausse reste refusée.
- G6 atelier au régime de src/ (build/plafonds.mjs --atelier) : un fichier d'atelier trop long, trop ramifié, trop
  profond ou une couleur en dur dans sa feuille est refusé ; le même fichier gelé à sa mesure du jour est accepté.
- G2 typage d'office (build/typage.mjs) : un module nouveau qui n'est pas en mode strict, et un module que jsconfig.json
  ne déclare pas, sont refusés ; un module ancien listé, ou nouveau et propre, passe.
- HTML tamponné (build/typage.mjs, contrôle 5) : un texte posé par innerHTML ou el() est refusé ; un morceau html`…` passe.
- Type vague (build/types-vagues.mjs, contrôle 6) : « * », « any », « Function » et « Object » au-delà du plafond du fichier
  sont refusés, « unknown » et « object » passent ; « --abaisser-vagues » baisse un plafond, et n'en donne un premier
  qu'avec « --semer »."""

import json
import pathlib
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


def lancer(script, depot, *options):
    """Lance un contrôle de build/ sur un dépôt minuscule : (code de sortie, sortie et erreurs)."""
    execution = subprocess.run(
        ["node", f"build/{script}", *options, "--racine", str(depot)], cwd=RACINE, capture_output=True, text=True
    )
    return execution.returncode, execution.stdout + execution.stderr


def ecrire(depot, nom, texte):
    """Écrit un fichier du dépôt minuscule (dossiers créés au besoin)."""
    chemin = depot / nom
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(texte, encoding="utf-8")


def lignes(nombre):
    """Un fichier de « nombre » lignes de code (une déclaration par ligne)."""
    return "".join(f"var ligne{rang} = {rang};\n" for rang in range(nombre))


def plafonds(depot):
    """Les plafonds enregistrés dans le dépôt minuscule."""
    return json.loads((depot / "build" / "plafonds.json").read_text(encoding="utf-8"))


def depot_de_plafonds(entrees):
    """Un dépôt minuscule avec ces plafonds enregistrés (« fichier » -> « règle » -> valeur)."""
    depot = pathlib.Path(tempfile.mkdtemp())
    ecrire(depot, "build/plafonds.json", json.dumps({"plafonds": entrees}) + "\n")
    return depot


# 1. Plafond collant (G1)
depot = depot_de_plafonds({"src/z/gros.js": {"max-lines": 600}, "src/z/ancien.js": {"max-lines": 600}})
ecrire(depot, "src/z/gros.js", lignes(450))
ecrire(depot, "src/z/ancien.js", lignes(450))
ecrire(depot, "src/z/petit.js", lignes(10))
code, sortie = lancer("plafonds.mjs", depot, "--verifier")
verifier(code == 0, f"G1 : sans fichier modifié, deux marges anciennes passent : {sortie.strip()[:200]}")
code, sortie = lancer("plafonds.mjs", depot, "--verifier", "--fichiers", "src/z/gros.js")
verifier(
    code == 1 and "src/z/gros.js : max-lines 450, plafond 600" in sortie,
    f"G1 : un fichier modifié au plafond trop haut n'est pas refusé (code {code}) : {sortie.strip()[:200]}",
)
verifier("ancien.js" not in sortie, f"G1 : un fichier non modifié est cité : {sortie.strip()[:200]}")
code, sortie = lancer("plafonds.mjs", depot, "--verifier", "--fichiers", "src/z/petit.js")
verifier(code == 0, f"G1 : un fichier modifié sans plafond est refusé à tort : {sortie.strip()[:200]}")
code, sortie = lancer("plafonds.mjs", depot, "--coller", "--fichiers", "src/z/gros.js")
resserres = plafonds(depot)["plafonds"]
verifier(
    code == 0
    and resserres["src/z/gros.js"] == {"max-lines": 450}
    and resserres["src/z/ancien.js"] == {"max-lines": 600},
    f"G1 : --coller resserre le fichier modifié seulement (code {code}) : {resserres}",
)
code, sortie = lancer("plafonds.mjs", depot, "--verifier", "--fichiers", "src/z/gros.js")
verifier(code == 0, f"G1 : après --coller, le fichier modifié passe : {sortie.strip()[:200]}")
ecrire(depot, "src/z/gros.js", lignes(10))
lancer("plafonds.mjs", depot, "--coller", "--fichiers", "src/z/gros.js")
verifier(
    "src/z/gros.js" not in plafonds(depot)["plafonds"],
    "G1 : un fichier repassé sous le seuil garde un plafond après --coller",
)
ecrire(depot, "src/z/ancien.js", lignes(700))
avant = (depot / "build" / "plafonds.json").read_text(encoding="utf-8")
code, sortie = lancer("plafonds.mjs", depot, "--coller", "--fichiers", "src/z/ancien.js")
verifier(
    code == 1 and (depot / "build" / "plafonds.json").read_text(encoding="utf-8") == avant,
    f"G1 : une hausse n'est pas refusée par --coller, ou le fichier a changé (code {code})",
)

# 1 bis. Les fichiers modifiés selon Git (--depuis) et la mise dans l'index (--indexer)
depot = depot_de_plafonds({"src/z/gros.js": {"max-lines": 600}, "src/z/ancien.js": {"max-lines": 600}})
ecrire(depot, "src/z/gros.js", lignes(450))
ecrire(depot, "src/z/ancien.js", lignes(450))
git = ["git", "-c", "user.name=essai", "-c", "user.email=essai@example.org"]
subprocess.run(["git", "init", "-q"], cwd=depot, check=True)
subprocess.run([*git, "add", "."], cwd=depot, check=True)
subprocess.run([*git, "commit", "-q", "-m", "départ"], cwd=depot, check=True)
ecrire(depot, "src/z/gros.js", lignes(449))
code, sortie = lancer("plafonds.mjs", depot, "--coller", "--indexer")
indexes = subprocess.run(["git", "diff", "--cached", "--name-only"], cwd=depot, capture_output=True, text=True).stdout
resserres = plafonds(depot)["plafonds"]
verifier(
    code == 0
    and resserres["src/z/gros.js"] == {"max-lines": 449}
    and resserres["src/z/ancien.js"] == {"max-lines": 600},
    f"G1 : --coller sans liste prend les fichiers modifiés selon Git (code {code}) : {resserres} {sortie.strip()[:200]}",
)
verifier("build/plafonds.json" in indexes, f"G1 : --indexer ne met pas build/plafonds.json dans l'index : {indexes!r}")

# 2. Atelier au régime de src/ (G6)
depot = depot_de_plafonds({})
ecrire(depot, "atelier-applis/_sources/x/x.js", lignes(450))
ecrire(depot, "atelier-applis/_sources/x/x.css", "a { color: #fff; }\n")
code, sortie = lancer("plafonds.mjs", depot, "--verifier")
verifier(code == 0, f"G6 : l'atelier n'est pas mesuré avant son gel, mais il l'est : {sortie.strip()[:200]}")
code, sortie = lancer("plafonds.mjs", depot, "--ecrire", "--atelier")
gele = plafonds(depot)
verifier(
    code == 0
    and gele.get("atelier") is True
    and gele["plafonds"].get("atelier-applis/_sources/x/x.js") == {"max-lines": 450}
    and gele["plafonds"].get("atelier-applis/_sources/x/x.css") == {"couleur-en-dur": 1},
    f"G6 : le gel de l'atelier n'écrit pas ses nombres du jour (code {code}) : {gele} {sortie.strip()[:200]}",
)
code, sortie = lancer("plafonds.mjs", depot, "--verifier")
verifier(code == 0, f"G6 : l'atelier gelé à sa mesure du jour est refusé : {sortie.strip()[:200]}")
ecrire(depot, "atelier-applis/_sources/x/x.js", lignes(460))
code, sortie = lancer("plafonds.mjs", depot, "--verifier")
verifier(code == 1 and "x.js : max-lines 460" in sortie, f"G6 : une hausse de l'atelier passe (code {code})")
ecrire(depot, "atelier-applis/_sources/x/x.js", lignes(450))
fautes = {
    "max-lines": ("atelier-applis/_sources/x/neuf.js", lignes(401)),
    "complexity": (
        "atelier-applis/_sources/x/ramifie.js",
        "function f(a) {\n"
        + "".join(f"  if (a === {rang}) return {rang};\n" for rang in range(15))
        + "  return 0;\n}\n",
    ),
    "max-depth": (
        "atelier-applis/_sources/x/profond.js",
        "function f(a) {\n" + "if (a) {\n" * 5 + "return 1;\n" + "}\n" * 5 + "return 0;\n}\n",
    ),
    "couleur-en-dur": ("atelier-applis/_sources/x/neuf.css", "a { background: rgba(0, 0, 0, 0.2); }\n"),
}
for regle, (nom, texte) in fautes.items():
    ecrire(depot, nom, texte)
    code, sortie = lancer("plafonds.mjs", depot, "--verifier")
    verifier(
        code == 1 and regle in sortie, f"G6 : {regle} dans l'atelier n'est pas refusé (code {code}) : {sortie[:200]}"
    )
    (depot / nom).unlink()
ecrire(
    depot, "atelier-applis/_sources/x/voisin.js", "function f(a) {\n  if (a) {\n    return 1;\n  }\n  return 0;\n}\n"
)
ecrire(depot, "atelier-applis/_sources/x/voisin.css", "a { color: var(--texte); border-radius: 0; z-index: 5; }\n")
code, sortie = lancer("plafonds.mjs", depot, "--verifier")
verifier(code == 0, f"G6 : un fichier d'atelier sobre est refusé : {sortie.strip()[:200]}")

# 3. Typage d'office (G2)
CONFIG = {"compilerOptions": {"allowJs": True, "checkJs": True, "noEmit": True, "strict": False, "lib": ["es2023"]}}
SANS_TYPE = "export function double(valeur) {\n  return valeur * 2;\n}\n"
AVEC_TYPE = "/** @param {number} valeur */\nexport function double(valeur) {\n  return valeur * 2;\n}\n"
depot = pathlib.Path(tempfile.mkdtemp())
ecrire(depot, "jsconfig.json", json.dumps({**CONFIG, "include": ["src/z/**/*.js"]}))
ecrire(depot, "jsconfig.strict.json", json.dumps({"extends": "./jsconfig.json", "compilerOptions": {"strict": True}}))
ecrire(depot, "build/typage-strict.txt", "src/z/strict.js\n")
ecrire(depot, "build/typage-anciens.txt", "# modules d'avant\nsrc/z/ancien.js\n")
ecrire(depot, "src/z/strict.js", AVEC_TYPE)
ecrire(depot, "src/z/ancien.js", SANS_TYPE)
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(code == 0, f"G2 : un module strict listé et un ancien non strict listé passent : {sortie.strip()[:300]}")
ecrire(depot, "src/z/nouveau.js", SANS_TYPE)
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(
    code == 1 and "nouveau.js" in sortie and "un module nouveau naît strict" in sortie,
    f"G2 : un module nouveau sans type n'est pas refusé (code {code}) : {sortie.strip()[:300]}",
)
ecrire(depot, "src/z/nouveau.js", AVEC_TYPE)
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(
    code == 1 and "nouveau.js" in sortie and "--ecrire" in sortie,
    f"G2 : un module nouveau propre mais non listé n'est pas refusé (code {code}) : {sortie.strip()[:300]}",
)
code, sortie = lancer("typage.mjs", depot, "--ecrire")
liste = (depot / "build" / "typage-strict.txt").read_text(encoding="utf-8")
verifier(
    code == 0 and "src/z/nouveau.js" in liste and "src/z/ancien.js" not in liste,
    f"G2 : --ecrire doit lister le module nouveau et propre, seulement lui (code {code}) : {liste!r}",
)
ecrire(depot, "src/z/ancien.js", AVEC_TYPE)
lancer("typage.mjs", depot, "--ecrire")
anciens = (depot / "build" / "typage-anciens.txt").read_text(encoding="utf-8")
verifier(
    "src/z/ancien.js" not in anciens.replace("# modules d'avant", ""),
    f"G2 : un ancien devenu strict reste dans la liste des anciens : {anciens!r}",
)
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(code == 0, f"G2 : après --ecrire, tout passe : {sortie.strip()[:300]}")
ecrire(depot, "src/y/hors.js", AVEC_TYPE)
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(
    code == 1 and "src/y/hors.js" in sortie and "ne le déclare pas" in sortie,
    f"G2 : un module que jsconfig.json ne déclare pas n'est pas refusé (code {code}) : {sortie.strip()[:300]}",
)

# 4. HTML tamponné (contrôle 5) : seul un MorceauHtml se pose comme HTML
PAGE = (
    "/** @param {string} balise @param {object} attributs @param {string} [contenu] */\n"
    "export const el = (balise, attributs, contenu) => ({ balise, attributs, contenu });\n"
    "/** @param {TemplateStringsArray} morceaux @returns {MorceauHtml} */\n"
    'export const html = morceaux => /** @type {MorceauHtml} */ (/** @type {unknown} */ (morceaux.join("")));\n'
)
ECRAN = (
    'import { el, html } from "../coeur/page.js";\n'
    "/** @param {{innerHTML: string}} zone @param {string} texte */\n"
    "export function poser(zone, texte) {\n  zone.innerHTML = html`<b></b>`;\n%s"
    '  return el("p", {}, html`<i></i>`);\n}\n'
)
depot = pathlib.Path(tempfile.mkdtemp())
ecrire(depot, "jsconfig.json", json.dumps({**CONFIG, "include": ["src/**/*.js", "src/**/*.d.ts"]}))
ecrire(depot, "jsconfig.strict.json", json.dumps({"extends": "./jsconfig.json", "compilerOptions": {"strict": True}}))
ecrire(depot, "build/typage-strict.txt", "src/coeur/page.js\nsrc/z/ecran.js\n")
ecrire(depot, "build/typage-anciens.txt", "# modules d'avant\n")
ecrire(depot, "src/coeur/morceau-html.d.ts", (RACINE / "src/coeur/morceau-html.d.ts").read_text(encoding="utf-8"))
ecrire(depot, "src/coeur/page.js", PAGE)
ecrire(depot, "src/z/ecran.js", ECRAN % "")
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(code == 0, f"HTML tamponné : des morceaux html`…` posés sont refusés : {sortie.strip()[:300]}")
ecrire(depot, "src/z/ecran.js", ECRAN % '  zone.innerHTML = texte;\n  el("p", {}, "<br>");\n')
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(
    code == 1 and "src/z/ecran.js:6" in sortie and "sans tampon" in sortie,
    f"HTML tamponné : un texte posé comme HTML n'est pas refusé (code {code}) : {sortie.strip()[:300]}",
)

# 5. Type vague (contrôle 6) : le même dépôt, l'écran remis au propre
ecrire(depot, "src/z/ecran.js", ECRAN % "")
PRECIS = "/** @param {unknown} valeur @param {object} [objet] @param {Object<string, number>} [nombres] */\n"
VAGUE = "/** @param {*} valeur @param {Function} [rappel] @param {Object<string, any>} [objet] */\n"
MONTRER = "%sexport function montrer(valeur, rappel, objet) {\n  return [valeur, rappel, objet];\n}\n"
ecrire(depot, "build/typage-strict.txt", "src/coeur/page.js\nsrc/z/ecran.js\nsrc/z/vague.js\n")
ecrire(depot, "src/z/vague.js", MONTRER % PRECIS.replace("[objet]", "[rappel]").replace("[nombres]", "[objet]"))
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(code == 0, f"type vague : unknown, object et Object<string, number> sont refusés : {sortie.strip()[:300]}")
ecrire(depot, "src/z/vague.js", MONTRER % VAGUE)
for option in ([], ["--abaisser-vagues"]):
    lancer("typage.mjs", depot, *option)
    code, sortie = lancer("typage.mjs", depot, "--verifier")
    verifier(
        code == 1 and "src/z/vague.js : 3 type-vague, 0 permis" in sortie,
        f"type vague : trois types vagues ne sont pas refusés (code {code}, {option}) : {sortie.strip()[:300]}",
    )
lancer("typage.mjs", depot, "--abaisser-vagues", "--semer")
code, sortie = lancer("typage.mjs", depot, "--verifier")
verifier(code == 0, f"type vague : --semer doit donner au fichier son plafond de 3 : {sortie.strip()[:300]}")
ecrire(depot, "src/z/vague.js", MONTRER % VAGUE.replace("{*}", "{number}"))
lancer("typage.mjs", depot, "--abaisser-vagues", "--semer")
liste = (depot / "build" / "typage-vague.txt").read_text(encoding="utf-8")
verifier("src/z/vague.js type-vague 2\n" in liste, f"type vague : le plafond ne baisse pas : {liste!r}")

print("erreurs:", erreurs or "aucune")
sys.exit(1 if erreurs else 0)
