"""Garde-fou de la construction : une nouvelle couche (fonction d'un module redéfinie par un autre) est refusée ;
la liste des couches autorisées ne peut que diminuer. Test sans navigateur."""

import pathlib, subprocess, sys, tempfile
from collections import OrderedDict

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "build"))
import couches

erreurs = []


def verifier(cond, msg):
    if not cond:
        erreurs.append(msg)
        print("ERR", msg)


# 1. Le code actuel passe : aucune couche hors de la liste
mods = [
    ligne.strip()
    for ligne in (RACINE / "build/modules.txt").read_text(encoding="utf-8").splitlines()
    if ligne.strip() and not ligne.startswith("#") and ligne.strip().endswith(".js")
]
textes = OrderedDict((nom, (RACINE / "src" / nom).read_text(encoding="utf-8")) for nom in mods)
nouvelles, disparues = couches.verifier(textes, RACINE / "build/couches-autorisees.txt")
verifier(not nouvelles, f"couches non autorisées dans le code actuel : {nouvelles[:5]}")
verifier(not disparues, f"liste à mettre à jour (--retirer-couches-disparues) : {disparues[:5]}")

# 2. Détection sur des modules d'exemple
exemples = OrderedDict(
    [
        (
            "a.js",
            "const Outil = {\n  f(){ return 1; },\n};\nfunction rendre(){ return 0; }\nlet etat = null;\nconst ICONES = {};\nOutil.g = function(){};\n",
        ),
        (
            "b.js",
            "const ancien = Outil.f;\nOutil.f = function(){ return ancien.call(this) + 1; };\n"
            "/* Outil.h = function(){} : dans un commentaire */\n// Outil.k = () => 0;\n"
            "Object.assign(Outil, {m(){}});\nObject.assign(ICONES, {x:'<path/>'});\n"
            "rendre = function(){ return 2; };\netat = 3;\nOutil.n = x => x;\nOutil.valeur = 4;\n",
        ),
    ]
)
couches_vues = couches.couches(exemples)
attendu = {"Outil.f <- b.js", "Object.assign(Outil) <- b.js", "rendre <- b.js", "Outil.n <- b.js"}
verifier(couches_vues == attendu, f"détection : {sorted(couches_vues)} au lieu de {sorted(attendu)}")

# 3. Une couche nouvelle est refusée ; la mise à jour ne fait que retirer
with tempfile.TemporaryDirectory() as dossier:
    liste = pathlib.Path(dossier) / "autorisees.txt"
    liste.write_text(
        "Outil.f <- b.js\nrendre <- b.js\nObject.assign(Outil) <- b.js\nAncien.x <- c.js\n", encoding="utf-8"
    )
    n, dis = couches.verifier(exemples, liste)
    verifier(n == ["Outil.n <- b.js"] and dis == ["Ancien.x <- c.js"], f"vérification : {n} / {dis}")
    retirees = couches.retirer_disparues(exemples, liste)
    reste = couches.lire_autorisees(liste)
    verifier(
        retirees == ["Ancien.x <- c.js"] and "Outil.n <- b.js" not in reste and "Outil.f <- b.js" in reste,
        f"retrait : {retirees} / {sorted(reste)}",
    )

# 4. La vraie construction échoue sur une couche ajoutée (copie temporaire du dépôt)
with tempfile.TemporaryDirectory() as dossier:
    copie = pathlib.Path(dossier) / "depot"
    subprocess.run(
        [
            "cp",
            "-r",
            str(RACINE / "build"),
            str(RACINE / "src"),
            str(RACINE / "config"),
            str(RACINE / "vendor"),
            str(dossier),
        ],
        check=True,
    )
    copie.mkdir()
    for x in ["build", "src", "config", "vendor"]:
        (pathlib.Path(dossier) / x).rename(copie / x)
    vues = copie / "src/coeur/vues.js"
    # la couche s'ajoute avant l'« export { … }; » final, qui doit rester la dernière ligne du module
    texte = vues.read_text(encoding="utf-8")
    assert texte.count("\n\nexport {") == 1, "vues.js : export final introuvable"
    vues.write_text(
        texte.replace("\n\nexport {", "\nStore.vider = async function(){ return true; };\n\nexport {"), encoding="utf-8"
    )
    construction = subprocess.run([sys.executable, str(copie / "build/construire.py")], capture_output=True, text=True)
    verifier(
        construction.returncode != 0 and "Store.vider <- coeur/vues.js" in (construction.stdout + construction.stderr),
        f"construction non refusée : {construction.returncode} {(construction.stdout + construction.stderr)[-300:]}",
    )
    verifier(not (copie / "dist/Glacis.html").exists(), "un fichier a été produit malgré le refus")

print("erreurs:", erreurs or "aucune")
