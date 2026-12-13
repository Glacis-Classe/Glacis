"""Renommer les noms locaux d'un script Python (variables, paramètres) en PROUVANT que le programme ne change pas.

    python3 build/renommer-python.py PLAN            applique le plan, puis vérifie la preuve
    python3 build/renommer-python.py PLAN --voir     montre ce qui changerait, sans rien écrire

Le plan est un fichier texte. Une ligne « fichier CHEMIN » choisit le script (chemin relatif au dépôt) ; dessous :

    =pg page                 dans tout le fichier : chaque fonction où « pg » est un nom local le renomme « page »
    ouvrir:pg page           seulement dans la fonction « ouvrir » (son nom qualifié : « Classe.methode » ou
                             « dehors.<locals>.dedans » pour une fonction rangée dans une autre)
    # un commentaire

Ce que l'outil touche : les noms LOCAUX d'une fonction (paramètres, variables, boucles, « with … as », « except … as »),
partout où ils sont lus, y compris dans les f-strings et les fonctions rangées à l'intérieur. Jamais : un nom du module
(il peut être importé ailleurs), un attribut (« objet.nom »), un mot dans une chaîne.

Preuve « même programme » (docs/RENOMMER_LE_PYTHON.md) : avant et après, chaque fonction est compilée par Python ; les
instructions, les constantes, les noms globaux et attributs et les numéros de ligne doivent être identiques, et chaque
nom local qui diffère doit être un renommage du plan. Un nom qui en masquerait un autre (une variable nommée comme une
fonction du module, par exemple) change les instructions : refusé. Un paramètre qu'un appel passe par son nom
(« ouvrir(pg=…) ») ne peut pas changer de nom : refusé avant toute écriture.
"""

import ast
import pathlib
import subprocess
import sys
import tokenize
import io
import warnings

RACINE = pathlib.Path(__file__).resolve().parent.parent
DOSSIERS_LUS = ("tests", "build", "themes")


class Refus(Exception):
    """Un plan que l'outil n'applique pas : le message dit pourquoi, en mots simples."""


def lire_plan(chemin_plan):
    """Lit le plan : rend une liste de (fichier, portee, ancien, nouveau), portee vide pour « tout le fichier »."""
    consignes, fichier = [], None
    for numero, ligne in enumerate(pathlib.Path(chemin_plan).read_text(encoding="utf-8").splitlines(), 1):
        ligne = ligne.split("#", 1)[0].strip()
        if not ligne:
            continue
        if ligne.startswith("fichier "):
            fichier = ligne.split(None, 1)[1]
            continue
        morceaux = ligne.split()
        if fichier is None or len(morceaux) != 2:
            raise Refus(f"plan, ligne {numero} : « {ligne} » ne se lit pas (voir l'aide en tête de l'outil)")
        gauche, nouveau = morceaux
        portee, _, ancien = gauche.lstrip("=").rpartition(":") if not gauche.startswith("=") else ("", "", gauche[1:])
        if not (ancien.isidentifier() and nouveau.isidentifier()):
            raise Refus(f"plan, ligne {numero} : « {ancien} » ou « {nouveau} » n'est pas un nom Python")
        consignes.append((fichier, portee, ancien, nouveau))
    return consignes


class Portees(ast.NodeVisitor):
    """Parcourt un module et note, pour chaque fonction, son nom qualifié, ses noms locaux et ses noms déclarés
    « global » ou « nonlocal » (ceux-là ne sont pas locaux)."""

    def __init__(self):
        self.pile, self.fonctions = [], []

    def visit_FunctionDef(self, noeud):
        """Une fonction : son nom qualifié se construit comme celui de Python (co_qualname)."""
        parent = self.pile[-1] if self.pile else None
        if parent is None:
            nom = noeud.name
        elif isinstance(parent, ast.ClassDef):
            nom = f"{self.nom_de(parent)}.{noeud.name}"
        else:
            nom = f"{self.nom_de(parent)}.<locals>.{noeud.name}"
        self.fonctions.append((nom, noeud))
        noeud.nom_qualifie = nom
        self.pile.append(noeud)
        self.generic_visit(noeud)
        self.pile.pop()

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_ClassDef(self, noeud):
        """Une classe dans le module ou dans une fonction : ses méthodes prennent son nom en préfixe."""
        parent = self.pile[-1] if self.pile else None
        noeud.nom_qualifie = noeud.name if parent is None else self.nom_de(parent) + "." + noeud.name
        if parent is not None and not isinstance(parent, ast.ClassDef):
            noeud.nom_qualifie = f"{self.nom_de(parent)}.<locals>.{noeud.name}"
        self.pile.append(noeud)
        self.generic_visit(noeud)
        self.pile.pop()

    @staticmethod
    def nom_de(noeud):
        """Le nom qualifié déjà calculé d'une fonction ou d'une classe."""
        return noeud.nom_qualifie


def noms_locaux(fonction):
    """Les noms locaux d'une fonction : paramètres et noms affectés dans son corps, sans entrer dans les fonctions,
    classes et lambdas rangées dedans, moins les noms déclarés global ou nonlocal."""
    locaux, declares = set(), set()
    arguments = fonction.args
    for argument in arguments.posonlyargs + arguments.args + arguments.kwonlyargs + [arguments.vararg, arguments.kwarg]:
        if argument is not None:
            locaux.add(argument.arg)
    a_visiter = list(fonction.body)
    while a_visiter:
        noeud = a_visiter.pop()
        if isinstance(noeud, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            locaux.add(noeud.name)
            a_visiter.extend(noeud.decorator_list)
            continue
        if isinstance(noeud, ast.Lambda):
            continue
        if isinstance(noeud, (ast.Global, ast.Nonlocal)):
            declares.update(noeud.names)
        elif isinstance(noeud, ast.Name) and isinstance(noeud.ctx, (ast.Store, ast.Del)):
            locaux.add(noeud.id)
        elif isinstance(noeud, ast.ExceptHandler) and noeud.name:
            locaux.add(noeud.name)
        elif isinstance(noeud, (ast.Import, ast.ImportFrom)):
            locaux.update((alias.asname or alias.name).split(".")[0] for alias in noeud.names)
        a_visiter.extend(ast.iter_child_nodes(noeud))
    return locaux - declares


def portee_qui_lie(chaine_de_portees, nom):
    """Parmi les portées englobantes (de la plus proche à la plus lointaine), celle où le nom est local, sinon None.
    Les classes ne comptent pas : une méthode ne voit pas les noms de sa classe."""
    for portee, locaux in reversed(chaine_de_portees):
        if nom in locaux:
            return portee
    return None


def positions_a_changer(arbre, cibles):
    """Pour chaque (fonction, ancien) de cibles, toutes les positions (ligne, colonne en octets) où ce nom désigne
    la variable de cette fonction. Rend aussi les fonctions dont un PARAMÈTRE change de nom."""
    # « parcourir » descend dans l'arbre ; « noter » retient chaque endroit qui désigne une variable ciblée
    positions, parametres_renommes = [], []

    def parcourir(noeud, chaine):
        """Descend dans l'arbre en tenant la chaîne des portées de fonctions (les compréhensions n'en créent pas ici :
        leurs variables sont les mêmes noms que Python lie dans la compréhension, renommées avec la fonction)."""
        if isinstance(noeud, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            noter(noeud.name, noeud.lineno, None, chaine, noeud=noeud)
        if isinstance(noeud, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
            for decorateur in getattr(noeud, "decorator_list", []):
                parcourir(decorateur, chaine)
            for defaut in noeud.args.defaults + [valeur for valeur in noeud.args.kw_defaults if valeur is not None]:
                parcourir(defaut, chaine)
            locaux = noms_locaux(noeud) if not isinstance(noeud, ast.Lambda) else lambda_locaux(noeud)
            chaine = chaine + [(noeud, locaux)]
            for argument in tous_les_parametres(noeud.args):
                noter(argument.arg, argument.lineno, argument.col_offset, chaine, parametre=noeud)
            corps = noeud.body if isinstance(noeud.body, list) else [noeud.body]
            for enfant in corps:
                parcourir(enfant, chaine)
            return
        if isinstance(noeud, ast.Name):
            noter(noeud.id, noeud.lineno, noeud.col_offset, chaine)
        elif isinstance(noeud, (ast.ExceptHandler, ast.Global, ast.Nonlocal, ast.alias, ast.MatchAs, ast.MatchStar)):
            for nom in noms_sans_position(noeud):
                noter(nom, noeud.lineno, None, chaine, noeud=noeud)
        for enfant in ast.iter_child_nodes(noeud):
            if not isinstance(enfant, ast.arguments):
                parcourir(enfant, chaine)

    def noter(nom, ligne, colonne, chaine, parametre=None, noeud=None):
        """Retient la position si ce nom, à cet endroit, est la variable d'une fonction ciblée."""
        portee = portee_qui_lie(chaine, nom) if not isinstance(noeud, (ast.Global, ast.Nonlocal)) else None
        if isinstance(noeud, ast.Nonlocal):
            portee = portee_qui_lie(chaine[:-1], nom)
        if portee is None or (id(portee), nom) not in cibles:
            return
        positions.append((ligne, colonne, nom, cibles[(id(portee), nom)], noeud))
        if parametre is not None and parametre is portee and not isinstance(portee, ast.Lambda):
            parametres_renommes.append((portee, nom))

    # tout le module, depuis le haut : la chaîne des portées est vide hors de toute fonction
    parcourir(arbre, [])
    return positions, parametres_renommes


def lambda_locaux(fonction):
    """Les noms locaux d'une lambda : ses paramètres seulement."""
    return {argument.arg for argument in tous_les_parametres(fonction.args)}


def tous_les_parametres(arguments):
    """Tous les paramètres d'une fonction, dans l'ordre, y compris *args et **kwargs."""
    liste = arguments.posonlyargs + arguments.args + [arguments.vararg] + arguments.kwonlyargs + [arguments.kwarg]
    return [argument for argument in liste if argument is not None]


def noms_sans_position(noeud):
    """Les noms d'un nœud dont l'arbre ne donne pas la colonne (except … as, global, import … as, match)."""
    if isinstance(noeud, (ast.Global, ast.Nonlocal)):
        return noeud.names
    if isinstance(noeud, ast.alias):
        return [noeud.asname or noeud.name.split(".")[0]]
    return [noeud.name] if getattr(noeud, "name", None) else []


def colonne_en_lettres(texte_de_ligne, colonne_en_octets):
    """L'arbre de Python compte les colonnes en octets UTF-8 ; une lettre accentuée en prend deux."""
    return len(texte_de_ligne.encode("utf-8")[:colonne_en_octets].decode("utf-8"))


def trouver_par_jetons(lignes, ligne_depart, nom):
    """Pour un nom sans colonne : la première fois qu'il apparaît comme mot (jeton NAME) à partir de sa ligne."""
    texte = "".join(lignes[ligne_depart - 1 :])
    for jeton in tokenize.generate_tokens(io.StringIO(texte).readline):
        if jeton.type == tokenize.NAME and jeton.string == nom:
            return ligne_depart + jeton.start[0] - 1, jeton.start[1]
    raise Refus(f"« {nom} » introuvable à partir de la ligne {ligne_depart}")


def appels_par_mot_cle(fichiers_lus):
    """Toutes les paires (nom de fonction appelée, mot-clé passé) des appels « f(nom=…) » du dépôt."""
    paires = set()
    # un ancien test peut contenir « \\s » hors d'une chaîne brute : Python le signale, ce n'est pas notre propos ici
    warnings.filterwarnings("ignore", category=SyntaxWarning)
    for chemin in fichiers_lus:
        try:
            arbre = ast.parse(chemin.read_text(encoding="utf-8"))
        except (SyntaxError, UnicodeDecodeError):
            continue
        for noeud in ast.walk(arbre):
            if isinstance(noeud, ast.Call):
                appelee = getattr(noeud.func, "id", None) or getattr(noeud.func, "attr", None)
                paires.update((appelee, mot.arg) for mot in noeud.keywords if mot.arg)
    return paires


def renommer_un_fichier(chemin, consignes_du_fichier, paires_par_mot_cle):
    """Applique les consignes à un fichier : rend (ancien texte, nouveau texte, nombre de changements)."""
    texte = chemin.read_text(encoding="utf-8")
    arbre = ast.parse(texte)
    lecteur = Portees()
    lecteur.visit(arbre)
    cibles = choisir_les_cibles(chemin, lecteur.fonctions, consignes_du_fichier)
    positions, parametres = positions_a_changer(arbre, cibles)
    for fonction, ancien in parametres:
        if (fonction.name, ancien) in paires_par_mot_cle:
            raise Refus(
                f"{chemin.name} : un appel passe « {ancien}= » à « {fonction.name} » ; renommer ce paramètre casserait l'appel"
            )
    lignes = texte.splitlines(keepends=True)
    remplacements = {}
    for ligne, colonne, ancien, nouveau, noeud in positions:
        if isinstance(noeud, ast.alias) and not noeud.asname:
            raise Refus(
                f"{chemin.name}, ligne {ligne} : « {ancien} » est un module importé ; écrire « import {ancien} as … »"
            )
        if colonne is None:
            ligne, colonne_lettres = trouver_nom_sans_colonne(lignes, ligne, ancien, noeud)
        else:
            colonne_lettres = colonne_en_lettres(lignes[ligne - 1], colonne)
        remplacements[(ligne, colonne_lettres)] = (ancien, nouveau)
    for (ligne, colonne), (ancien, nouveau) in sorted(remplacements.items(), reverse=True):
        texte_ligne = lignes[ligne - 1]
        if texte_ligne[colonne : colonne + len(ancien)] != ancien:
            raise Refus(f"{chemin.name}, ligne {ligne} : « {ancien} » attendu en colonne {colonne}")
        lignes[ligne - 1] = texte_ligne[:colonne] + nouveau + texte_ligne[colonne + len(ancien) :]
    return texte, "".join(lignes), len(remplacements)


def trouver_nom_sans_colonne(lignes, ligne, nom, noeud):
    """La colonne d'un nom que l'arbre ne situe pas : après « as » (except, import), sinon son premier jeton."""
    if isinstance(noeud, (ast.ExceptHandler, ast.alias)):
        return trouver_apres_as(lignes, ligne, nom)
    if isinstance(noeud, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
        return trouver_apres_as(lignes, ligne, nom, mots=("def", "class"))
    return trouver_par_jetons(lignes, ligne, nom)


def trouver_apres_as(lignes, ligne_depart, nom, mots=("as",)):
    """« except Erreur as nom: » : le nom qui suit le mot « as » (le type d'erreur peut porter le même nom) ; avec
    mots=("def", "class"), le nom qui suit « def » ou « class » (les décorateurs sont sur les lignes d'avant)."""
    texte = "".join(lignes[ligne_depart - 1 :])
    precedent = None
    for jeton in tokenize.generate_tokens(io.StringIO(texte).readline):
        if jeton.type == tokenize.NAME and jeton.string == nom and precedent in mots:
            return ligne_depart + jeton.start[0] - 1, jeton.start[1]
        precedent = jeton.string
    raise Refus(f"« {mots[0]} {nom} » introuvable à partir de la ligne {ligne_depart}")


def lit_des_noms_en_texte(fonction):
    """Vrai si la fonction appelle locals(), vars(), eval() ou exec() : ces appels lisent les noms comme du texte, la
    preuve ne les voit pas."""
    return any(
        isinstance(noeud, ast.Call) and getattr(noeud.func, "id", None) in ("locals", "vars", "eval", "exec")
        for noeud in ast.walk(fonction)
    )


def choisir_les_cibles(chemin, fonctions, consignes_du_fichier):
    """Traduit les consignes en un dictionnaire {(fonction, ancien): nouveau}. Refuse une consigne qui ne trouve rien,
    ou un nouveau nom déjà local dans la même fonction (deux variables deviendraient une)."""
    cibles = {}
    for portee, ancien, nouveau in consignes_du_fichier:
        trouvees = 0
        for nom_qualifie, fonction in fonctions:
            if portee and nom_qualifie != portee:
                continue
            locaux = noms_locaux(fonction)
            if ancien not in locaux:
                continue
            if lit_des_noms_en_texte(fonction):
                raise Refus(
                    f"{chemin.name}, {nom_qualifie} : la fonction appelle locals(), vars(), eval() ou exec(), qui lisent les noms en texte ; à renommer à la main"
                )
            if nouveau in locaux:
                raise Refus(f"{chemin.name}, {nom_qualifie} : « {nouveau} » y est déjà un nom ; choisir un autre nom")
            cibles[(id(fonction), ancien)] = nouveau
            trouvees += 1
        if not trouvees:
            raise Refus(
                f"{chemin.name} : aucune fonction{' ' + portee if portee else ''} n'a de nom local « {ancien} »"
            )
    return cibles


def codes_de(texte, chemin):
    """Toutes les fonctions compilées d'un script, dans l'ordre où Python les range (le module d'abord)."""
    liste, a_voir = [], [compile(texte, str(chemin), "exec")]
    while a_voir:
        code = a_voir.pop()
        liste.append(code)
        a_voir.extend(reversed([constante for constante in code.co_consts if hasattr(constante, "co_code")]))
    return liste


def nom_renomme(nom_qualifie, renommages):
    """Le nom qualifié qu'une fonction doit porter après le plan : chaque morceau renommé (« ouvrir.<locals>.f »
    devient « ouvrir.<locals>.faire » si le plan renomme f en faire)."""
    return ".".join(renommages.get(morceau, morceau) for morceau in nom_qualifie.split("."))


def nom_de_classe_renomme(avant, apres, renommages, classes):
    """Vrai si deux constantes sont le nom (ou le nom qualifié, « main.<locals>.H ») d'une classe que le plan renomme."""
    return type(avant) is str and avant.split(".")[-1] in classes and nom_renomme(avant, renommages) == apres


def comparer_code(avant, apres, renommages, endroit, classes=()):
    """Preuve sur une fonction compilée : mêmes instructions, mêmes constantes (hors fonctions), mêmes noms globaux et
    attributs, mêmes lignes ; noms locaux identiques ou renommés selon le plan. Seule constante qui peut changer : le
    nom d'une classe rangée dans une fonction (Python le garde en texte pour fabriquer la classe)."""
    if avant.co_code != apres.co_code:
        raise Refus(f"{endroit} : les instructions changent (un nom en masque un autre ?)")
    for champ in ("co_names", "co_argcount", "co_kwonlyargcount", "co_posonlyargcount", "co_flags"):
        if getattr(avant, champ) != getattr(apres, champ):
            raise Refus(f"{endroit} : {champ} change")
    constantes_avant = [constante for constante in avant.co_consts if not hasattr(constante, "co_code")]
    constantes_apres = [constante for constante in apres.co_consts if not hasattr(constante, "co_code")]
    if len(constantes_avant) != len(constantes_apres) or any(
        avant_c != apres_c and not nom_de_classe_renomme(avant_c, apres_c, renommages, classes)
        for avant_c, apres_c in zip(constantes_avant, constantes_apres)
    ):
        raise Refus(f"{endroit} : une constante (texte, nombre, mot-clé d'appel) change")
    if [ligne for _, ligne, _, _ in avant.co_positions()] != [ligne for _, ligne, _, _ in apres.co_positions()]:
        raise Refus(f"{endroit} : les numéros de ligne changent")
    for champ in ("co_varnames", "co_cellvars", "co_freevars"):
        for nom_avant, nom_apres in zip(getattr(avant, champ), getattr(apres, champ), strict=True):
            if nom_avant != nom_apres and renommages.get(nom_avant) != nom_apres:
                raise Refus(f"{endroit} : « {nom_avant} » devient « {nom_apres} », ce que le plan ne demande pas")


def prouver(chemin, texte_avant, texte_apres, consignes_du_fichier):
    """Compile les deux textes et compare les fonctions deux à deux, dans le même ordre : même nom qualifié, ou nom
    renommé par le plan pour une fonction rangée dans une autre."""
    renommages = {ancien: nouveau for _, ancien, nouveau in consignes_du_fichier}
    codes_avant, codes_apres = codes_de(texte_avant, chemin), codes_de(texte_apres, chemin)
    classes = {noeud.name for noeud in ast.walk(ast.parse(texte_avant)) if isinstance(noeud, ast.ClassDef)}
    if len(codes_avant) != len(codes_apres):
        raise Refus(f"{chemin.name} : le nombre de fonctions change")
    for avant, apres in zip(codes_avant, codes_apres):
        endroit = f"{chemin.name}, {avant.co_qualname}"
        if apres.co_qualname not in (avant.co_qualname, nom_renomme(avant.co_qualname, renommages)):
            raise Refus(f"{endroit} : devient « {apres.co_qualname} », ce que le plan ne demande pas")
        comparer_code(avant, apres, renommages, endroit, classes)


def fichiers_du_depot():
    """Les scripts Python de build/, tests/ et themes/ (pour chercher les appels « f(nom=…) »)."""
    return [chemin for dossier in DOSSIERS_LUS for chemin in sorted((RACINE / dossier).rglob("*.py"))]


def principal():
    """Lit le plan, renomme fichier par fichier, prouve chaque fichier, écrit (sauf --voir), met en forme avec black."""
    if len(sys.argv) < 2 or sys.argv[1].startswith("-"):
        print(__doc__)
        return 2
    voir = "--voir" in sys.argv
    consignes = lire_plan(sys.argv[1])
    paires = appels_par_mot_cle(fichiers_du_depot())
    par_fichier = {}
    for fichier, portee, ancien, nouveau in consignes:
        par_fichier.setdefault(fichier, []).append((portee, ancien, nouveau))
    resultats = []
    for fichier, consignes_du_fichier in par_fichier.items():
        chemin = RACINE / fichier
        texte_avant, texte_apres, nombre = renommer_un_fichier(chemin, consignes_du_fichier, paires)
        prouver(chemin, texte_avant, texte_apres, consignes_du_fichier)
        resultats.append((chemin, texte_apres, nombre))
        print(f"{fichier} : {nombre} endroit(s) renommé(s), même programme prouvé")
    if voir:
        print("(--voir : rien n'est écrit)")
        return 0
    for chemin, texte_apres, _ in resultats:
        chemin.write_text(texte_apres, encoding="utf-8")
    mettre_en_forme([str(chemin) for chemin, _, _ in resultats])
    return 0


def mettre_en_forme(chemins):
    """Un nom plus long peut dépasser 120 caractères : black remet en forme (il vérifie lui-même que l'arbre du
    programme ne change pas)."""
    subprocess.run(["black", "-q", *chemins], cwd=RACINE, check=True)


if __name__ == "__main__":
    try:
        sys.exit(principal())
    except Refus as refus:
        print(f"Refusé : {refus}. Rien n'est écrit.")
        sys.exit(1)
