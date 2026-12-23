"""Garde-fous « noms et couleurs » (G3, G4, G8, G12 du 19 décembre 2026) : chaque forme interdite a sa faute glissée, et un cas
voisin qui doit passer. Test sans navigateur, dans des dépôts minuscules où rien n'est permis :
- build/noms.mjs, mesure « nom-html-colle » (une classe ou un identifiant collé : « lnApe », « ppOut », « btnIc »), mesure
  « nom-html-moyen » (une classe de 5 ou 6 caractères qui n'est pas un mot admis : « phead »), mesure « lettre-detournee »
  (une lettre libre prise pour autre chose que son sens : « const x = new XMLSerializer() », « [x, y, bleu] ») ;
- build/cliquets.py, mesure « couleur-en-dur-js » (une couleur écrite en dur dans le JavaScript) et mesure
  « url-objet-sans-retour » (un createObjectURL sans revokeObjectURL dans le même module) ;
- une mesure posée après les autres ne bloque rien avant son semis, et bloque ensuite (« # actives : … » de la liste) ;
- un nom HTML compte dans le module qui le pose, pas dans ceux qui ne font que le lire (feuille, « querySelector ») ; un
  nom posé nulle part compte chez chacun de ses lecteurs."""

import pathlib
import shutil
import subprocess
import sys
import tempfile

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "build"))
import cliquets  # noqa: E402

erreurs = []


def verifier(condition, message):
    """Note l'erreur et l'affiche quand la condition est fausse."""
    if not condition:
        erreurs.append(message)
        print("ERR", message)


def noms(code, liste="# rien de permis\n", *options):
    """Lance build/noms.mjs --verifier sur un dépôt minuscule (un module, ou {chemin dans src/: texte}) : (code de sortie,
    sortie)."""
    depot = pathlib.Path(tempfile.mkdtemp())
    (depot / "build").mkdir()
    (depot / "src" / "z").mkdir(parents=True)
    (depot / "build" / "noms-autorises.txt").write_text(liste, encoding="utf-8")
    (depot / "build" / "noms-html-admis.txt").write_text("classe ligne\nclasse btn\n", encoding="utf-8")
    for chemin, texte in (code if isinstance(code, dict) else {"z/a.js": code}).items():
        (depot / "src" / chemin).write_text(texte, encoding="utf-8")
    execution = subprocess.run(
        ["node", "build/noms.mjs", "--verifier", "--racine", str(depot), *options],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    shutil.rmtree(depot, ignore_errors=True)
    return execution.returncode, execution.stdout + execution.stderr


def noms_actif(code):
    """Comme noms(), avec les mesures posées après les autres comptées d'office (dépôt d'essai)."""
    return noms(code, "# rien de permis\n", "--toutes-les-mesures")


def classe(nom):
    """Un module qui pose une classe dans un gabarit HTML."""
    return f'afficher(`<div class="{nom}"></div>`);\n'


# 1. Noms collés : refusés quelle que soit leur longueur ; des mots entiers passent
refus_colle = {
    "classe lnApe": classe("lnApe"),
    "classe btnIc": classe("btnIc"),
    "classe cvSegAbsent (longue)": classe("cvSegAbsent"),
    "classe t-plus": classe("t-plus"),
    "id ppOutil (getElementById)": 'afficher(document.getElementById("ppOutil"));\n',
}
for nom, code in refus_colle.items():
    sortie_code, sortie = noms_actif(code)
    verifier(
        sortie_code == 1 and "nom-html-colle" in sortie, f"« {nom} » non refusé (code {sortie_code}) : {sortie[:200]}"
    )
for nom in ("barreCalendrier", "auBas", "pageA4", "carte-eleve", "lienNom"):
    sortie_code, sortie = noms_actif(classe(nom))
    verifier(sortie_code == 0, f"« {nom} » refusé (code {sortie_code}) : {sortie[:200]}")

# 2. Noms de 5 ou 6 caractères : refusés sauf mot admis ; le seuil d'avant (4 caractères) reste refusé
sortie_code, sortie = noms_actif(classe("phead"))
verifier(sortie_code == 1 and "nom-html-moyen" in sortie, f"« phead » non refusé (code {sortie_code}) : {sortie[:200]}")
sortie_code, sortie = noms_actif(classe("tbOpts"))
verifier(
    sortie_code == 1 and "nom-html-colle" in sortie, f"« tbOpts » non refusé (code {sortie_code}) : {sortie[:200]}"
)
sortie_code, sortie = noms_actif(classe("mtG"))
verifier(sortie_code == 1 and "nom-html-court" in sortie, f"« mtG » non refusé (code {sortie_code}) : {sortie[:200]}")
sortie_code, sortie = noms_actif(classe("ligne") + classe("btn") + classe("tableau-des-eleves"))
verifier(sortie_code == 0, f"mots admis ou entiers refusés (code {sortie_code}) : {sortie[:200]}")

# 3. Lettres détournées : refusées par la forme ; une coordonnée, un nombre, une erreur gardent leur sens
refus_lettre = {
    "x = new XMLSerializer()": "const x = new XMLSerializer();\n",
    "h pour du HTML": 'let h = "";\nh = `<b>gras</b>`;\n',
    "n pour un nœud": 'const n = document.createElement("p");\n',
    "x et y pour du rouge et du vert": "const [x, y, bleu] = canaux;\n",
    "h pour des heures": "const [h, minutes] = heure.split(':');\n",
    "x pour un élève": "for (const x of eleves) {\n  x.absent = false;\n}\n",
    "e pour un élément": 'const e = document.querySelector("p");\n',
    "w pour une fenêtre ouverte": 'const w = el("div");\n',
    "affectation sans déclaration": "let x;\nx = new Map();\n",
}
for nom, code in refus_lettre.items():
    sortie_code, sortie = noms_actif(code)
    verifier(
        sortie_code == 1 and "lettre-detournee" in sortie, f"« {nom} » non refusé (code {sortie_code}) : {sortie[:200]}"
    )
sain = (
    "{ const [x, y] = point; }\n{ const [x1, y1, x2, y2] = rectangle; }\n{ const n = liste.length + 1; }\n"
    "{ const x = Math.max(1, 2); }\n{ const e = new TypeError('essai'); }\nfor (const i of liste) { i.toString(); }\n"
    "for (const [x, y] of points) { x + y; }\ntry { liste.pop(); } catch (e) { e.message; }\n"
)
sortie_code, sortie = noms_actif(sain)
verifier(
    sortie_code == 0, f"une coordonnée, un nombre ou une erreur sont refusés (code {sortie_code}) : {sortie[:300]}"
)

# 4. Une mesure posée après les autres ne bloque rien avant son semis, puis bloque
sortie_code, sortie = noms("const x = new XMLSerializer();\n" + classe("lnApe") + classe("phead"))
verifier(sortie_code == 0, f"mesures non semées bloquantes (code {sortie_code}) : {sortie[:200]}")
sortie_code, sortie = noms(
    "const x = new XMLSerializer();\n", "# rien de permis\n# actives : lettre-detournee nom-html-colle nom-html-moyen\n"
)
verifier(sortie_code == 1 and "lettre-detournee" in sortie, f"mesures semées non bloquantes (code {sortie_code})")

# 4 bis. Un nom HTML compte là où il est posé ; posé nulle part, chez chacun de ses lecteurs
pose_et_lu = {
    "z/a.js": classe("lnApe"),
    "z/b.js": 'afficher(document.querySelector(".lnApe"));\n',
    "z/c.css": ".lnApe {\n  margin: 0;\n}\n",
}
sortie_code, sortie = noms(pose_et_lu, "# actives : nom-html-colle\nz/a.js nom-html-colle 1\n")
verifier(sortie_code == 0, f"un nom posé dans un module est compté chez ses lecteurs : {sortie[:300]}")
lecteurs = {chemin: texte for chemin, texte in pose_et_lu.items() if chemin != "z/a.js"}
sortie_code, sortie = noms(lecteurs, "# actives : nom-html-colle\n")
verifier(
    sortie_code == 1 and "z/b.js" in sortie and "z/c.css" in sortie,
    f"un nom posé nulle part n'est pas compté chez ses lecteurs : {sortie[:300]}",
)

# 5. Couleurs en dur dans le JavaScript (build/cliquets.py)
couleurs = {
    "#rrggbb": 'const bordure = "1px solid #1b3a57";\n',
    "#rgb": 'cadre.style.color = "#fff";\n',
    "#rrggbbaa": 'const voile = "#00000080";\n',
    "rgba()": 'const ombre = "0 2px 4px rgba(0, 0, 0, .4)";\n',
    "hsl()": 'const fond = "hsl(210 40% 90%)";\n',
    "après un « image/* » écrit dans un texte": 'champ.accept = "image/*";\nconst fond = "#fff";\n/* fin */\n',
    "après une expression régulière": "const motif = /[\"']/;\nconst fond = \"#fff\";\nconst autre = '';\n",
}
for nom, code in couleurs.items():
    trop, _ = cliquets.verifier({"z/a.js": code}, pathlib.Path("liste-absente.txt"), toutes_les_mesures=True)
    verifier(any("couleur-en-dur-js" in phrase for phrase in trop), f"couleur « {nom} » non refusée : {trop}")
voisins = (
    '// la couleur #1b3a57 vient de la charte\nconst fond = "var(--rf-encre)";\nconst note = "le #3 et le rgb";\n'
    '/* hsl( dans un commentaire */\nconst identifiant = "carte#12";\n'
)
trop, _ = cliquets.verifier({"z/a.js": voisins}, pathlib.Path("liste-absente.txt"), toutes_les_mesures=True)
verifier(not trop, f"une variable de charte ou un commentaire sont refusés : {trop}")
trop, _ = cliquets.verifier(
    {"coeur/icones.js": 'const dessin = "#1b3a57";\n'}, pathlib.Path("liste-absente.txt"), toutes_les_mesures=True
)
verifier(not trop, f"le dessin d'un pictogramme est refusé : {trop}")

# 6. Adresses d'objet sans révocation (build/cliquets.py)
creation = "const adresse = URL.createObjectURL(blob);\n"
trop, _ = cliquets.verifier({"z/a.js": creation}, pathlib.Path("liste-absente.txt"), toutes_les_mesures=True)
verifier(any("url-objet-sans-retour" in phrase for phrase in trop), f"createObjectURL sans retour non refusé : {trop}")
trop, _ = cliquets.verifier({"z/a.js": creation + creation}, pathlib.Path("liste-absente.txt"), toutes_les_mesures=True)
verifier(
    any("2 url-objet-sans-retour" in phrase for phrase in trop), f"deux créations sans retour mal comptées : {trop}"
)
for nom, code in {
    "révoquée": creation + "URL.revokeObjectURL(adresse);\n",
    "excusée par un commentaire": "// sans revokeObjectURL : la fenêtre ouverte garde l'adresse\n" + creation,
}.items():
    trop, _ = cliquets.verifier({"z/a.js": code}, pathlib.Path("liste-absente.txt"), toutes_les_mesures=True)
    verifier(not trop, f"« {nom} » refusée : {trop}")
trop, _ = cliquets.verifier(
    {"z/a.js": creation + "// URL.revokeObjectURL(adresse) : pas fait\n"},
    pathlib.Path("liste-absente.txt"),
    toutes_les_mesures=True,
)
verifier(
    any("url-objet-sans-retour" in phrase for phrase in trop), f"une révocation en commentaire est comptée : {trop}"
)

# 7. Avant son semis, une mesure de cliquets.py ne bloque rien ; semée par abaisser(), elle bloque et ne remonte plus
with tempfile.TemporaryDirectory() as dossier:
    liste = pathlib.Path(dossier) / "cliquets-autorises.txt"
    textes = {"z/a.js": 'const fond = "#fff";\n' + creation}
    trop, _ = cliquets.verifier(textes, liste)
    verifier(not trop, f"mesures non semées bloquantes : {trop}")
    cliquets.abaisser(textes, liste)
    trop, _ = cliquets.verifier(textes, liste)
    verifier(not trop, f"état du jour refusé après le semis : {trop}")
    verifier(cliquets.lire_actives(liste) == set(cliquets.A_SEMER), "la liste ne dit pas quelles mesures sont semées")
    trop, _ = cliquets.verifier({"z/a.js": textes["z/a.js"] + 'const autre = "#000";\n'}, liste)
    verifier(
        any("couleur-en-dur-js" in phrase for phrase in trop), f"une couleur de plus passe après le semis : {trop}"
    )
    cliquets.abaisser({"z/a.js": 'const fond = "var(--rf-encre)";\n'}, liste)
    verifier(not any(mesure == "couleur-en-dur-js" for _, mesure in cliquets.lire(liste)), "plafond non abaissé")

print("erreurs:", erreurs or "aucune")
sys.exit(1 if erreurs else 0)
