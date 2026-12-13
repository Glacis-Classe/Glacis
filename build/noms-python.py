"""Noms et commentaires du Python : les mêmes cliquets que build/noms.mjs, pour les scripts de build/, tests/ et themes/.

    python3 build/noms-python.py               affiche le résumé par dossier
    python3 build/noms-python.py --verifier    échoue (code 1) si un fichier dépasse son plafond
    python3 build/noms-python.py --abaisser    réécrit build/noms-python-autorises.txt (jamais plus haut)
    python3 build/noms-python.py --module tests/commun.py   détaille un fichier
    python3 build/noms-python.py --abaisser --semer MESURE  donne un premier plafond (le compte d'aujourd'hui) à une
                                                            mesure nouvelle, avec l'accord du responsable du projet

Mesures (règles : docs/REGLES_DU_CODE.md §§ 3 et 4) :
- nom-court : un nom créé (variable, paramètre, fonction, classe, variable de boucle) d'une ou deux lettres, compté
  une fois par fonction. Restent libres : i, j, k, x, y, dx, dy, x1, y1, x2, y2, w, h, e, n, id, _.
- fonction-muette : une fonction de 5 lignes ou plus sans docstring ni commentaire juste au-dessus.
- fonction-longue : une fonction de plus de 80 lignes (la règle de tout le code : la couper en fonctions nommées).
- fonction-sans-etapes : une fonction de 40 lignes ou plus sans aucun commentaire dans son corps (la docstring dit ce
  qu'elle fait ; un commentaire dans le corps dit ses grandes étapes ou un « pourquoi »).
- commentaire-date : un commentaire ou une docstring qui raconte l'histoire (numéro d'un lot ou d'un essai).
- lot-en-lettre : un commentaire ou une docstring qui cite un lot par une lettre capitale, sans date écrite à côté (« audit
  du 11 novembre 2026, lot A » est une source datée : permise). Mesure à part : aucun plafond de commentaire-date ne monte.

Les nombres permis sont dans build/noms-python-autorises.txt (« fichier mesure nombre ») : ils ne peuvent que DIMINUER ;
un fichier absent n'a droit à rien. Lancé par « npm run verifier:code ». N'augmenter un nombre qu'exceptionnellement,
en expliquant pourquoi dans le message du commit.
"""

import ast
import io
import pathlib
import re
import sys
import tokenize
import warnings

# un ancien test peut contenir « \s » hors d'une chaîne brute : Python le signale, mais ce n'est pas notre propos ici
warnings.filterwarnings("ignore", category=SyntaxWarning)

# « --racine DOSSIER » : un autre dépôt (les tests rapides en fabriquent un minuscule pour essayer le contrôle)
RACINE = (
    pathlib.Path(sys.argv[sys.argv.index("--racine") + 1]).resolve()
    if "--racine" in sys.argv
    else pathlib.Path(__file__).resolve().parent.parent
)
LISTE = RACINE / "build" / "noms-python-autorises.txt"
DOSSIERS = ["build", "tests", "themes"]
LIBRES = {"i", "j", "k", "x", "y", "dx", "dy", "x1", "y1", "x2", "y2", "w", "h", "e", "n", "id", "_"}
LIGNES_SANS_COMMENTAIRE = 5
LIGNES_MAXIMUM = 80
MESURES = [
    "nom-court",
    "fonction-muette",
    "fonction-longue",
    "fonction-sans-etapes",
    "commentaire-date",
    "lot-en-lettre",
]
LIGNES_SANS_ETAPES = 40
HISTOIRE = re.compile(r"\blots?\s+[A-Z]?\d+\b|\bessais?\s+(?:\d+\.)*\d+\b|\bbeta\.\d+", re.IGNORECASE)
# un lot en lettre capitale (« un lot a été » n'en est pas un) ; une date écrite en toutes lettres à côté
# (« audit du 11 novembre 2026, lot A ») en fait une source datée : permise, comme toute date
LOT_EN_LETTRE = re.compile(r"\b[Ll]ots?\s+[A-Z]\b(?!['’])")
MOIS = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre"
DATE_ECRITE = re.compile(rf"\b\d{{1,2}}(?:er)?\s+(?:{MOIS})\b|\b(?:{MOIS})\s+20\d\d\b", re.IGNORECASE)
ENTETE = """# Cliquets des noms et des commentaires du Python (voir build/noms-python.py) : « fichier mesure nombre ».
# Ces nombres ne peuvent que DIMINUER. nom-court : noms d'une ou deux lettres (sauf i, j, k, x, y, dx, dy, x1, y1, x2,
# y2, w, h, e, n, id, _) ; fonction-muette : fonction de 5 lignes ou plus sans docstring ni commentaire ;
# fonction-longue : plus de 80 lignes ; commentaire-date : commentaire qui raconte l'histoire (lot, essai) ;
# lot-en-lettre : commentaire qui cite un lot par une lettre capitale, sans date écrite à côté.
# Après un nettoyage : « python3 build/noms-python.py --abaisser ». Un fichier absent n'a droit à rien.
# N'augmenter un nombre qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""
FONCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)


def fichiers():
    """Les scripts Python mesurés, en chemins relatifs à la racine (« build/construire.py »), triés."""
    trouves = []
    for dossier in DOSSIERS:
        for chemin in (RACINE / dossier).rglob("*.py"):
            relatif = chemin.relative_to(RACINE).as_posix()
            if "/sorties/" not in relatif and "__pycache__" not in relatif:
                trouves.append(relatif)
    return sorted(trouves)


def noms_crees(noeud):
    """Les noms qu'un nœud crée dans sa fonction : variables affectées, paramètres, variables de boucle, « as »."""
    if isinstance(noeud, ast.Name) and isinstance(noeud.ctx, ast.Store):
        return [noeud.id]
    if isinstance(noeud, ast.arg):
        return [noeud.arg]
    if isinstance(noeud, (ast.ExceptHandler,)) and noeud.name:
        return [noeud.name]
    if isinstance(noeud, (*FONCTIONS, ast.ClassDef)):
        return [noeud.name]
    return []


def noms_courts(arbre):
    """Les noms d'une ou deux lettres, comptés une fois par fonction (ou par module) : [(nom, ligne)]."""
    trouves = {}

    # parcourt l'arbre ; une fonction ouvre une nouvelle portée, dont les noms se comptent à part
    def visiter(noeud, portee):
        for nom in noms_crees(noeud):
            if len(nom) <= 2 and nom not in LIBRES:
                trouves.setdefault((portee, nom), getattr(noeud, "lineno", 0))
        portee_enfants = id(noeud) if isinstance(noeud, (*FONCTIONS, ast.Lambda)) else portee
        for enfant in ast.iter_child_nodes(noeud):
            visiter(enfant, portee_enfants)

    visiter(arbre, id(arbre))
    return [(nom, ligne) for (_, nom), ligne in trouves.items()]


def commentaires(texte):
    """Les commentaires « # » du fichier : [(ligne, texte)]."""
    trouves = []
    try:
        for jeton in tokenize.generate_tokens(io.StringIO(texte).readline):
            if jeton.type == tokenize.COMMENT:
                trouves.append((jeton.start[0], jeton.string))
    except (tokenize.TokenError, SyntaxError):
        pass
    return trouves


def histoire_de(texte):
    """Ce qui, dans un commentaire ou une docstring, raconte l'histoire (numéro d'un lot ou d'un essai), ou None."""
    trouve = HISTOIRE.search(texte)
    return trouve.group(0) if trouve else None


def lot_en_lettre_de(texte):
    """Un lot cité par une lettre capitale dans un commentaire ou une docstring, ou None (une date écrite à côté en fait
    une source datée : permis)."""
    lettre = LOT_EN_LETTRE.search(texte)
    return lettre.group(0) if lettre and not DATE_ECRITE.search(texte) else None


def noter_histoire(texte, ligne, resultat):
    """Ajoute au résultat ce qu'un commentaire ou une docstring raconte de l'histoire (deux mesures)."""
    if histoire := histoire_de(texte):
        resultat["commentaire-date"].append((histoire, ligne))
    if lettre := lot_en_lettre_de(texte):
        resultat["lot-en-lettre"].append((lettre, ligne))


def mesurer(relatif):
    """Mesure un fichier : {mesure: [(nom, ligne)]} pour chaque mesure."""
    texte = (RACINE / relatif).read_text(encoding="utf-8")
    arbre = ast.parse(texte)
    resultat = {mesure: [] for mesure in MESURES}
    resultat["nom-court"] = noms_courts(arbre)
    notes = commentaires(texte)
    lignes_commentees = {ligne for ligne, _ in notes}
    for ligne, note in notes:
        noter_histoire(note, ligne, resultat)
    for noeud in ast.walk(arbre):
        if isinstance(noeud, (ast.Module, ast.ClassDef, *FONCTIONS)):
            docstring = ast.get_docstring(noeud) or ""
            noter_histoire(docstring, getattr(noeud, "lineno", 1), resultat)
        if isinstance(noeud, FONCTIONS):
            mesurer_fonction(noeud, lignes_commentees, resultat)
    return resultat


def mesurer_fonction(fonction, lignes_commentees, resultat):
    """Ajoute au résultat une fonction trop longue, de 5 lignes ou plus sans docstring ni commentaire au-dessus, ou de
    40 lignes ou plus sans commentaire dans son corps."""
    longueur = fonction.end_lineno - fonction.lineno + 1
    if longueur > LIGNES_MAXIMUM:
        resultat["fonction-longue"].append((f"{fonction.name} ({longueur} lignes)", fonction.lineno))
    debut = min([fonction.lineno] + [decorateur.lineno for decorateur in fonction.decorator_list])
    commentee = ast.get_docstring(fonction) or (debut - 1) in lignes_commentees
    if longueur >= LIGNES_SANS_COMMENTAIRE and not commentee:
        resultat["fonction-muette"].append((fonction.name, debut))
    # une fonction qui ne fait que rendre des données (une seule instruction après la docstring) n'a pas d'étapes
    instructions = fonction.body[1:] if ast.get_docstring(fonction) else fonction.body
    commentee_dedans = len(instructions) <= 1 or any(
        fonction.lineno < ligne < fonction.end_lineno for ligne in lignes_commentees
    )
    if longueur >= LIGNES_SANS_ETAPES and not commentee_dedans:
        resultat["fonction-sans-etapes"].append((fonction.name, debut))


def lire_plafonds():
    """La liste des plafonds : {« fichier mesure »: nombre}."""
    plafonds = {}
    if LISTE.exists():
        for ligne in LISTE.read_text(encoding="utf-8").splitlines():
            if ligne.strip() and not ligne.startswith("#"):
                fichier, mesure, nombre = ligne.split()
                plafonds[f"{fichier} {mesure}"] = int(nombre)
    return plafonds


def abaisser(mesures, semis=()):
    """Réécrit la liste : chaque nombre devient le plus petit entre le permis et l'actuel (tout, la première fois, et
    pour une mesure semée par « --semer »)."""
    plafonds = lire_plafonds()
    premiere = not plafonds
    lignes = []
    baisses = 0
    for fichier, resultat in mesures.items():
        for mesure in MESURES:
            actuel = len(resultat[mesure])
            permis = plafonds.get(f"{fichier} {mesure}", actuel if premiere or mesure in semis else 0)
            nouveau = min(actuel, permis)
            baisses += nouveau < permis
            if nouveau:
                lignes.append(f"{fichier} {mesure} {nouveau}")
    LISTE.write_text(ENTETE + "\n".join(lignes) + "\n", encoding="utf-8")
    print(f"build/noms-python-autorises.txt réécrit : {len(lignes)} lignes, {baisses} plafond(s) abaissé(s).")


def verifier(mesures):
    """Affiche les dépassements et rend 1 s'il y en a, sinon 0."""
    plafonds = lire_plafonds()
    trop = []
    allegeables = 0
    for fichier, resultat in mesures.items():
        for mesure in MESURES:
            actuel = len(resultat[mesure])
            permis = plafonds.get(f"{fichier} {mesure}", 0)
            if actuel > permis:
                exemples = ", ".join(f"« {nom} » ligne {ligne}" for nom, ligne in resultat[mesure][-3:])
                trop.append(f"{fichier} : {actuel} {mesure}, {permis} permis (par exemple {exemples})")
            allegeables += actuel < permis
    if trop:
        print(f"Noms et commentaires du Python : {len(trop)} dépassement(s) :", file=sys.stderr)
        for phrase in trop:
            print("  - " + phrase, file=sys.stderr)
        print(
            "Donnez un nom qui dit ce que la variable contient, une docstring à chaque fonction de 5 lignes ou plus, des "
            "fonctions de 80 lignes au plus et des commentaires au présent (voir docs/REGLES_DU_CODE.md § 3 et § 4).",
            file=sys.stderr,
        )
        return 1
    conseil = f" ; {allegeables} plafond(s) à abaisser : python3 build/noms-python.py --abaisser" if allegeables else ""
    print(f"Noms et commentaires du Python : aucun fichier au-delà de son plafond{conseil}.")
    return 0


def resumer(mesures):
    """Les totaux par dossier."""
    print(f"Noms et commentaires du Python : {len(mesures)} fichiers.")
    print(f"  {'':10}" + "".join(mesure.rjust(18) for mesure in MESURES))
    for dossier in DOSSIERS:
        dans_dossier = [resultat for fichier, resultat in mesures.items() if fichier.startswith(dossier + "/")]
        comptes = [sum(len(resultat[mesure]) for resultat in dans_dossier) for mesure in MESURES]
        print(f"  {dossier:10}" + "".join(str(compte).rjust(18) for compte in comptes))


def principal(arguments):
    """Résumé, détail d'un fichier, vérification ou abaissement des plafonds."""
    if "--module" in arguments:
        resultat = mesurer(arguments[arguments.index("--module") + 1])
        for mesure in MESURES:
            print(f"{mesure} : {len(resultat[mesure])}")
            for nom, ligne in resultat[mesure]:
                print(f"  ligne {ligne} : {nom}")
        return 0
    mesures = {fichier: mesurer(fichier) for fichier in fichiers()}
    if "--abaisser" in arguments:
        semis = [arguments[position + 1] for position, mot in enumerate(arguments) if mot == "--semer"]
        abaisser(mesures, semis)
        return 0
    if "--verifier" in arguments:
        return verifier(mesures)
    resumer(mesures)
    return 0


if __name__ == "__main__":
    sys.exit(principal(sys.argv[1:]))
