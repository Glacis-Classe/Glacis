#!/usr/bin/env python3
"""Mesures de lisibilité (feuille de route 6.0, étape 3 : « mesure de départ de chaque critère du § 4, par un script »).

    python3 build/lisibilite.py               écrit docs/LISIBILITE_MESURES.md et build/lisibilite-mesures.json
    python3 build/lisibilite.py --json        n'écrit que le JSON (pour comparer deux états)

Le script MESURE, il ne juge pas et ne change rien au code. Chaque chiffre est une valeur de départ : à l'étape 4,
un critère restructuré devient un cliquet (comme build/cliquets.py) qui interdit de revenir en arrière.

Méthode : les modules de src/ sont lus dans l'ordre de build/modules.txt. Les commentaires sont retirés par
couches.sans_commentaires ; le texte des chaînes et des gabarits est ensuite blanchi (le code des ${ … } est gardé),
pour que les accolades et les noms comptés soient du code. Sans analyseur JavaScript complet, les fonctions et les
noms sont repérés par motifs : les chiffres sont des ordres de grandeur fiables, pas des valeurs exactes à l'unité.
"""

import json, pathlib, re, subprocess, sys
from collections import Counter, defaultdict

RACINE = pathlib.Path(__file__).resolve().parent.parent
SRC = RACINE / "src"
sys.path.insert(0, str(RACINE / "build"))
import couches  # noqa: E402  (sans_commentaires, couches, lire_autorisees)

MODULES = [
    ligne.strip()
    for ligne in (RACINE / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()
    if ligne.strip() and not ligne.strip().startswith("#")
]
MODULES_JS = [nom_module for nom_module in MODULES if nom_module.endswith(".js")]
MODULES_CSS = [nom_module for nom_module in MODULES if nom_module.endswith(".css")]
lire = lambda chemin: chemin.read_text(encoding="utf-8", errors="replace")


# ---------------------------------------------------------------- texte du code seul
def blanchir(texte):
    """Texte sans commentaires (couches.sans_commentaires) dont le contenu des chaînes, des gabarits et des
    expressions régulières est remplacé par des espaces ; le code des ${ … } reste. Longueur et sauts de ligne gardés.
    """
    texte = couches.sans_commentaires(texte)
    out, i, n, pile, precedent = [], 0, len(texte), [], ""
    while i < n:
        caractere = texte[i]
        if pile and pile[-1] == -1:  # dans le texte d'un gabarit
            if caractere == "\\":
                out.append("  ")
                i += 2
                continue
            if caractere == "`":
                pile.pop()
                out.append(caractere)
                i += 1
                precedent = "`"
                continue
            if texte.startswith("${", i):
                pile[-1] = -2
                pile.append(0)
                out.append("${")
                i += 2
                precedent = "{"
                continue
            out.append("\n" if caractere == "\n" else " ")
            i += 1
            continue
        if caractere in "'\"":
            j = i + 1
            while j < n and texte[j] != caractere and texte[j] != "\n":
                j += 2 if texte[j] == "\\" else 1
            out.append(caractere + " " * (min(j, n) - i - 1) + (caractere if j < n and texte[j] == caractere else ""))
            i = j + 1 if j < n and texte[j] == caractere else j
            precedent = caractere
            continue
        if caractere == "`":
            pile.append(-1)
            out.append(caractere)
            i += 1
            continue
        if caractere == "/" and precedent in couches.AVANT_REGEX:
            j, classe = i + 1, False
            while j < n and texte[j] != "\n":
                if texte[j] == "\\":
                    j += 2
                    continue
                if texte[j] == "[":
                    classe = True
                elif texte[j] == "]":
                    classe = False
                elif texte[j] == "/" and not classe:
                    break
                j += 1
            if j < n and texte[j] == "/":
                out.append("/" + " " * (j - i - 1) + "/")
                i = j + 1
                precedent = "/"
                continue
        if caractere == "{" and pile and pile[-1] >= 0:
            pile[-1] += 1
        if caractere == "}" and pile and pile[-1] >= 0:
            if pile[-1] == 0:
                pile.pop()
                if pile and pile[-1] == -2:
                    pile[-1] = -1
                out.append(caractere)
                i += 1
                precedent = "}"
                continue
            pile[-1] -= 1
        out.append(caractere)
        i += 1
        if not caractere.isspace():
            precedent = caractere
    return "".join(out)


TEXTES = {nom_module: lire(SRC / nom_module) for nom_module in MODULES}
CODE = {nom_module: blanchir(TEXTES[nom_module]) for nom_module in MODULES_JS}


# ---------------------------------------------------------------- périmètre
def perimetre():
    """Les zones du dépôt (modules, feuilles, tests, build…) : nombre de fichiers, de lignes et taille en Ko."""
    zones = [
        ("Page : modules JavaScript (src/)", [SRC / nom_module for nom_module in MODULES_JS]),
        ("Page : feuilles de style (src/)", [SRC / nom_module for nom_module in MODULES_CSS]),
        ("Page : squelette (src/index.html)", [SRC / "index.html"]),
        (
            "Applis intégrées (src/applis/integrees/)",
            sorted(
                chemin_d_appli
                for chemin_d_appli in (SRC / "applis" / "integrees").rglob("*")
                if chemin_d_appli.is_file() and chemin_d_appli.suffix in (".html", ".js", ".css", ".json")
            ),
        ),
        ("Tests : scénarios (tests/*.py)", sorted((RACINE / "tests").glob("*.py"))),
        ("Tests : logique (tests/logique/)", sorted((RACINE / "tests" / "logique").glob("*"))),
        ("Construction (build/*.py)", sorted((RACINE / "build").glob("*.py"))),
        (
            "Générateurs de thèmes (themes/)",
            (
                sorted(chemin_d_appli for chemin_d_appli in (RACINE / "themes").rglob("*.py"))
                if (RACINE / "themes").exists()
                else []
            ),
        ),
        ("Application Windows (tauri/src-tauri/src/)", sorted((RACINE / "tauri" / "src-tauri" / "src").glob("*.rs"))),
    ]
    zones_mesurees = []
    for nom, fichiers in zones:
        lignes = octets = 0
        for fichier in fichiers:
            octets_lus = fichier.read_bytes()
            octets += len(octets_lus)
            lignes += octets_lus.count(b"\n")
        zones_mesurees.append({"zone": nom, "fichiers": len(fichiers), "lignes": lignes, "ko": round(octets / 1024)})
    return zones_mesurees


# ---------------------------------------------------------------- 1. dépendances visibles
DECL = re.compile(r"^(?:async\s+)?(?:const|let|var|class|function\*?)\s+([A-Za-z_$][\w$]*)", re.M)
DECL_MULTI = re.compile(r"^(?:const|let|var)\s+([^=;]+?)\s*=", re.M)
MOT = re.compile(r"(?<![\w$.])([A-Za-z_$][\w$]*)\b(?!\s*:(?!:))")


def globales():
    """Noms déclarés au premier niveau de chaque module (colonne 0), tous visibles de tous les autres modules."""
    declarations = {}
    for nom_module in MODULES_JS:
        noms = set(DECL.findall(CODE[nom_module]))
        for groupe in DECL_MULTI.findall(CODE[nom_module]):  # const a = 1, b = 2 / const {x, y} = …
            if groupe.startswith("{") or groupe.startswith("["):
                noms |= set(re.findall(r"[A-Za-z_$][\w$]*", groupe.split("=")[0]))
        declarations[nom_module] = noms
    return declarations


def dependances():
    """Critère 1 : les liens entre modules (quel module emploie les noms de quel autre)."""
    declarations = globales()
    proprietaire = {}
    for nom_module in MODULES_JS:
        for n in declarations[nom_module]:
            proprietaire.setdefault(n, nom_module)
    utilise = defaultdict(set)  # module → modules dont il emploie un nom
    usages = Counter()  # nom → nombre de modules qui l'emploient (hors le sien)
    for nom_module in MODULES_JS:
        mots = set(MOT.findall(CODE[nom_module]))
        for n in mots:
            autre_module = proprietaire.get(n)
            if autre_module and autre_module != nom_module:
                utilise[nom_module].add(autre_module)
                usages[n] += 1
    liens = sum(len(modules_utilises) for modules_utilises in utilise.values())
    offerts = Counter()
    for nom_module, modules_utilises in utilise.items():
        for autre_module in modules_utilises:
            offerts[autre_module] += 1
    return {
        "noms_globaux": sum(len(modules_utilises) for modules_utilises in declarations.values()),
        "modules": len(MODULES_JS),
        "liens_entre_modules": liens,
        "moyenne_modules_utilises": round(liens / len(MODULES_JS), 1),
        "modules_les_plus_dependants": [
            [nom_module, len(utilise[nom_module])]
            for nom_module in sorted(MODULES_JS, key=lambda nom_module: -len(utilise[nom_module]))[:12]
        ],
        "modules_les_plus_utilises": offerts.most_common(12),
        "noms_les_plus_partages": usages.most_common(15),
        # chaque module dit ce qu'il emprunte (import) et ce qu'il offre (export) : on compte ceux qui ont l'une de ces
        # deux déclarations
        "modules_qui_declarent_ce_quils_utilisent": sum(
            1
            for nom_module in MODULES_JS
            if re.search(r"^\s*(?:import\s[^;]*\sfrom\s|export\s)", TEXTES[nom_module], re.M)
        ),
    }


# ---------------------------------------------------------------- 2. aucun module ne modifie un autre
def modifications():
    """Critère 2 : les couches, les Object.assign hors de leur module et les observateurs de mutations."""
    autorisees = couches.lire_autorisees(RACINE / "build" / "couches-autorisees.txt")
    textes = {nom_module: TEXTES[nom_module] for nom_module in MODULES_JS}
    trouvees = couches.couches(textes)
    assign = defaultdict(list)  # Object.assign(Objet, {…}) hors du module qui crée l'objet
    createur = {}
    for nom_module in MODULES_JS:
        for objet in re.findall(r"^(?:const|let|var|class)\s+([A-Z][\w$]*)", CODE[nom_module], re.M):
            createur.setdefault(objet, nom_module)
    for nom_module in MODULES_JS:
        for objet in re.findall(r"Object\.assign\(\s*([A-Z][\w$]*)\s*,", CODE[nom_module]):
            if createur.get(objet) and createur[objet] != nom_module:
                assign[objet].append(nom_module)
    observateurs = {
        nom_module: len(re.findall(r"new\s+MutationObserver\b", CODE[nom_module])) for nom_module in MODULES_JS
    }
    return {
        "couches_detectees": len(trouvees) if hasattr(trouvees, "__len__") else None,
        "couches_autorisees": len(autorisees),
        "extensions_object_assign_hors_module": sum(
            len(modules_qui_completent) for modules_qui_completent in assign.values()
        ),
        "objets_etendus_ailleurs": sorted(
            [[objet, sorted(set(modules_qui_completent))] for objet, modules_qui_completent in assign.items()],
            key=lambda x: -len(x[1]),
        )[:15],
        "observateurs_de_mutations": sum(observateurs.values()),
        "modules_avec_observateurs": sorted(
            [[nom_module, k] for nom_module, k in observateurs.items() if k], key=lambda x: -x[1]
        ),
    }


# ---------------------------------------------------------------- 3. un seul propriétaire par donnée
def proprietaires():
    """Critère 3 : les clés du Store lues ou écrites par leur nom, et celles écrites par plusieurs modules."""
    lit, ecrit = defaultdict(set), defaultdict(set)
    for nom_module in MODULES_JS:
        texte = TEXTES[nom_module]
        for k in re.findall(r"Store\.get\(\s*[\"']([\w:-]+)[\"']", texte):
            lit[k].add(nom_module)
        for k in re.findall(r"Store\.set\(\s*[\"']([\w:-]+)[\"']", texte):
            ecrit[k].add(nom_module)
        for k in re.findall(r"Store\.(?:lireCle|ecrireCle)\(\s*[\"']([\w:-]+)[\"']", texte):
            lit[k].add(nom_module)
    cles = sorted(set(lit) | set(ecrit))
    multi = sorted([[k, sorted(ecrit[k])] for k in cles if len(ecrit[k]) > 1], key=lambda x: -len(x[1]))
    lecteurs = sorted([[k, len(lit[k] | ecrit[k])] for k in cles], key=lambda x: -x[1])
    return {
        "cles_du_store": len(cles),
        "cles_ecrites_par_plusieurs_modules": len(multi),
        "detail_ecritures_multiples": multi[:20],
        "cles_les_plus_partagees": lecteurs[:12],
        "acces_dynamiques": sum(
            len(re.findall(r"Store\.(?:get|set)\(\s*[^\"'\s]", TEXTES[nom_module])) for nom_module in MODULES_JS
        ),
        "note": "clés écrites en toutes lettres seulement ; les accès par une variable sont comptés à part (acces_dynamiques)",
    }


# ---------------------------------------------------------------- 4. édition remplaçant sans remplacement de texte
def edition():
    """Critère 4 : les remplacements de texte et les tests selon l'édition (classe ou remplaçant)."""
    texte_de_construire = lire(RACINE / "build" / "construire.py")
    tests_de_l_edition = {
        nom_module: len(re.findall(r"EDITION\s*[!=]==|Remplacant\.actif|\.modeRemp|modeRemp", CODE[nom_module]))
        for nom_module in MODULES_JS
    }
    return {
        "remplacements_de_texte_selon_l_edition": len(
            re.findall(
                r"^\s*if\s+remplacant\b[^\n]*\.replace\(|\.replace\([^\n]*\bif\s+remplacant\b",
                texte_de_construire,
                re.M,
            )
        ),
        "config_selon_l_edition": "config(remplacant)" in texte_de_construire,
        "tests_de_l_edition_dans_le_code": sum(tests_de_l_edition.values()),
        "modules_qui_testent_l_edition": sum(1 for nombre in tests_de_l_edition.values() if nombre),
        "detail": sorted([[nom_module, k] for nom_module, k in tests_de_l_edition.items() if k], key=lambda x: -x[1])[
            :12
        ],
    }


# ---------------------------------------------------------------- 5. mise en forme et lignes
def lignes():
    """Critère 5 : le nombre de lignes trop longues (120, 160, 300 caractères) en JavaScript et en CSS."""

    def stats(fichiers):
        """Les nombres de lignes, et de lignes trop longues, de ces modules mis bout à bout."""
        # toutes_les_lignes : toutes les lignes des fichiers mises bout à bout ; on compte les trop longues (120, 160, 300 caractères)
        toutes_les_lignes = [ligne for nom_module in fichiers for ligne in TEXTES[nom_module].split("\n")]
        return {
            "lignes": len(toutes_les_lignes),
            "plus_de_120": sum(len(ligne) > 120 for ligne in toutes_les_lignes),
            "plus_de_160": sum(len(ligne) > 160 for ligne in toutes_les_lignes),
            "plus_de_300": sum(len(ligne) > 300 for ligne in toutes_les_lignes),
            "plus_longue": max(map(len, toutes_les_lignes)),
        }

    modules_tries = sorted(
        MODULES_JS + MODULES_CSS,
        key=lambda nom_module: -sum(len(ligne) > 160 for ligne in TEXTES[nom_module].split("\n")),
    )
    return {
        "js": stats(MODULES_JS),
        "css": stats(MODULES_CSS),
        "outil_de_mise_en_forme": any(
            (RACINE / nom_de_fichier).exists()
            for nom_de_fichier in [".prettierrc", ".prettierrc.json", ".editorconfig", "biome.json"]
        ),
        "modules_aux_lignes_les_plus_longues": [
            [nom_module, sum(len(ligne) > 160 for ligne in TEXTES[nom_module].split("\n"))]
            for nom_module in modules_tries[:12]
        ],
    }


# ---------------------------------------------------------------- 6. fonctions courtes
MOTS_CLES = {
    "if",
    "for",
    "while",
    "switch",
    "catch",
    "with",
    "return",
    "function",
    "typeof",
    "await",
    "new",
    "else",
    "do",
}
FN_MOT = re.compile(r"\bfunction\b\*?\s*([\w$]*)\s*\(")
FN_METHODE = re.compile(r"(?:^|(?<=[,{;]))\s*(?:async\s+|static\s+|get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\(", re.M)
FN_FLECHE = re.compile(r"=>\s*\{")
NOM_FLECHE = re.compile(r"([A-Za-z_$][\w$]*)\s*[:=]\s*(?:async\s+)?(?:\([^()\n]*\)|[A-Za-z_$][\w$]*)\s*$")


def fermer(texte, i, ouvrante, fermante):
    """indice du caractère f qui ferme le o ouvert en c[i] (ou -1)"""
    profondeur = 0
    for j in range(i, len(texte)):
        if texte[j] == ouvrante:
            profondeur += 1
        elif texte[j] == fermante:
            profondeur -= 1
            if profondeur == 0:
                return j
    return -1


def fonctions():
    """Critère 6 : les fonctions JavaScript repérées par motifs, et leur longueur en lignes et en caractères."""
    mesures_des_fonctions, enveloppes = [], []  # enveloppe : const X = (() => { … })() qui contient tout un module
    for nom_module in MODULES_JS:
        code = CODE[nom_module]
        debuts = {}  # indice de l'accolade ouvrante → (nom, début)
        for trouvaille in FN_MOT.finditer(code):
            fin_parentheses = fermer(code, trouvaille.end() - 1, "(", ")")
            k = fin_parentheses + 1
            while 0 < k < len(code) and code[k].isspace():
                k += 1
            if fin_parentheses > 0 and k < len(code) and code[k] == "{":
                debuts[k] = (trouvaille.group(1) or "(anonyme)", trouvaille.start())
        for trouvaille in FN_METHODE.finditer(code):
            if trouvaille.group(1) in MOTS_CLES:
                continue
            fin_parentheses = fermer(code, trouvaille.end() - 1, "(", ")")
            k = fin_parentheses + 1
            while 0 < k < len(code) and code[k].isspace():
                k += 1
            if fin_parentheses > 0 and k < len(code) and code[k] == "{" and k not in debuts:
                debuts[k] = (trouvaille.group(1), trouvaille.start())
        for trouvaille in FN_FLECHE.finditer(code):
            k = trouvaille.end() - 1
            if k in debuts:
                continue
            avant = code[max(0, trouvaille.start() - 200) : trouvaille.start()].split("\n")[-1]
            nom_trouve = NOM_FLECHE.search(avant)
            debuts[k] = (
                nom_trouve.group(1) if nom_trouve else "(flèche)",
                trouvaille.start() - len(avant) + (nom_trouve.start() if nom_trouve else len(avant)),
            )
        for k, (nom, debut) in debuts.items():
            j = fermer(code, k, "{", "}")
            if j < 0:
                continue
            ligne = code[code.rfind("\n", 0, k) + 1 : k]
            if re.match(r"^(?:const|let|var)\s+[\w$]+\s*=\s*\(\s*(?:async\s*)?\(\s*\)\s*=>\s*$", ligne) or re.match(
                r"^\(\s*\(\s*\)\s*=>\s*$", ligne
            ):
                enveloppes.append([nom_module, code.count("\n", 0, k) + 1])
                continue
            mesures_des_fonctions.append(
                {
                    "module": nom_module,
                    "nom": nom,
                    "lignes": code.count("\n", debut, j) + 1,
                    "caracteres": j - debut,
                    "ligne": code.count("\n", 0, debut) + 1,
                }
            )
    longues = lambda k, seuil: sum(1 for mesure in mesures_des_fonctions if mesure[k] > seuil)
    return {
        "fonctions": len(mesures_des_fonctions),
        "enveloppes_de_module": len(enveloppes),
        "plus_de_30_lignes": longues("lignes", 30),
        "plus_de_60_lignes": longues("lignes", 60),
        "plus_de_120_lignes": longues("lignes", 120),
        "plus_de_2000_caracteres": longues("caracteres", 2000),
        "plus_de_5000_caracteres": longues("caracteres", 5000),
        "les_plus_longues": [
            [mesure["module"], mesure["nom"], mesure["ligne"], mesure["lignes"], mesure["caracteres"]]
            for mesure in sorted(mesures_des_fonctions, key=lambda mesure: -mesure["caracteres"])[:20]
        ],
        "note": "fonctions imbriquées comptées chacune (une fonction longue contient souvent les plus courtes) ; longueur en caractères donnée aussi, les lignes étant parfois très longues",
    }


# ---------------------------------------------------------------- 7. en-tête de chaque module
def entetes():
    """Critère 7 : les modules sans en-tête, avec un en-tête court ou avec un en-tête qui dit rôle et données."""
    sans, court, complet = [], [], []
    for nom_module in MODULES_JS + MODULES_CSS:
        texte = TEXTES[nom_module].lstrip()
        if not texte.startswith("/*"):
            sans.append(nom_module)
            continue
        entete = texte[: texte.find("*/") + 2] if "*/" in texte else texte[:400]
        donnees = bool(re.search(r"donn[ée]es?|lit|écrit|Store|dossier|fichier", entete, re.I))
        (complet if len(entete) > 300 and donnees else court).append(nom_module)
    return {
        "modules": len(MODULES_JS) + len(MODULES_CSS),
        "sans_en_tete": len(sans),
        "en_tete_court": len(court),
        "en_tete_avec_role_et_donnees": len(complet),
        "liste_sans_en_tete": sans[:40],
        "note": "« avec rôle et données » : en-tête de plus de 300 caractères qui parle de données, de fichiers ou du Store (approché)",
    }


# ---------------------------------------------------------------- 8. feuilles de style
def styles():
    """Critère 8 : les règles CSS, les !important, les sélecteurs définis dans plusieurs feuilles."""
    selecteurs = defaultdict(set)
    important = {}
    regles = 0
    for nom_module in MODULES_CSS:
        css = re.sub(r"/\*.*?\*/", "", TEXTES[nom_module], flags=re.S)
        important[nom_module] = css.count("!important")
        for bloc in re.finditer(r"([^{}@]+)\{[^{}]*\}", css):
            regles += 1
            for selecteur in bloc.group(1).split(","):
                selecteur = " ".join(selecteur.split())
                if selecteur and not selecteur.startswith(("from", "to")) and not re.fullmatch(r"[\d.]+%", selecteur):
                    selecteurs[selecteur].add(nom_module)
    redef = sorted(
        [[selecteur, sorted(feuilles)] for selecteur, feuilles in selecteurs.items() if len(feuilles) > 1],
        key=lambda x: -len(x[1]),
    )
    styles_js = sum(
        len(re.findall(r"style=\\?[\"'`]|\.style\.\w+\s*=|Object\.assign\([^,]+\.style", TEXTES[nom_module]))
        for nom_module in MODULES_JS
    )
    return {
        "feuilles": len(MODULES_CSS),
        "regles": regles,
        "important": sum(important.values()),
        "selecteurs_definis_dans_plusieurs_feuilles": len(redef),
        "exemples_redefinis": redef[:15],
        "styles_ecrits_dans_le_javascript": styles_js,
        "feuilles_les_plus_important": sorted(
            [[nom_module, k] for nom_module, k in important.items() if k], key=lambda x: -x[1]
        )[:10],
    }


def styles_en_toutes_lettres():
    """Les règles CSS en position fixe (par feuille) et les valeurs de style écrites en toutes lettres : couleurs,
    arrondis, ombres, tailles de texte et durées, chacune avec son nombre d'emplois (var(--…) n'est pas comptée)."""
    fixes = defaultdict(set)
    valeurs = {k: Counter() for k in ["couleurs", "arrondis", "ombres", "tailles_de_texte", "durees"]}
    for nom_module in MODULES_CSS:
        texte = re.sub(r"/\*.*?\*/", "", TEXTES[nom_module], flags=re.S)
        for bloc in re.finditer(r"([^{}@]+)\{([^{}]*)\}", texte):
            selecteur, corps = bloc.group(1).strip(), bloc.group(2)
            if re.search(r"position\s*:\s*fixed", corps):
                fixes[nom_module].add(" ".join(selecteur.split())[:60])
            for prop, valeur in re.findall(r"([\w-]+)\s*:\s*([^;]+)", corps):
                valeur = valeur.strip()
                if "var(" in valeur and not re.search(r"#[0-9a-f]{3,8}\b|rgba?\(", valeur, re.I):
                    continue
                if (
                    prop
                    in ("color", "background", "background-color", "border-color", "fill", "stroke", "outline-color")
                    or prop.startswith("border")
                    and re.search(r"#|rgb", valeur)
                ):
                    for couleur in re.findall(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)", valeur):
                        valeurs["couleurs"][couleur.lower().replace(" ", "")] += 1
                elif prop == "border-radius":
                    valeurs["arrondis"][valeur] += 1
                elif prop == "box-shadow" and not valeur.startswith("none"):
                    valeurs["ombres"][valeur.replace("!important", "").strip()] += 1
                elif prop == "font-size":
                    valeurs["tailles_de_texte"][valeur] += 1
                elif prop in ("transition", "animation", "transition-duration", "animation-duration"):
                    for duree in re.findall(r"(?<![\w.])\d*\.?\d+m?s\b", valeur):
                        valeurs["durees"][duree] += 1
    return fixes, valeurs


# ---------------------------------------------------------------- 9. tests rapides, 10. prise en main, 11. inchangé
# ---------------------------------------------------------------- 12. un seul modèle par composant
def composants():
    """Combien de façons différentes de faire un même composant : classes posées sur les boutons, les curseurs et les
    cases à cocher (dans le JavaScript et la page) ; fenêtres et voiles placés en position fixe ; valeurs de style écrites
    en toutes lettres dans les feuilles (couleurs, arrondis, ombres, tailles de texte, durées). Une valeur passée par une
    variable (var(--…)) n'est pas comptée : elle vient du modèle commun."""
    textes = {nom_module: TEXTES[nom_module] for nom_module in MODULES_JS}
    textes["index.html"] = lire(SRC / "index.html")

    def classes(motifs):
        """Les classes citées par ces motifs : combien de fois, et dans quels modules."""
        compteur = Counter()
        modules_par_classe = defaultdict(set)
        for nom_module, texte in textes.items():
            for motif in motifs:
                for trouve in re.findall(motif, texte):
                    k = trouve.split()[0] if trouve.split() else "(sans classe)"
                    if "${" in k:
                        k = "(calculée)"
                    compteur[k] += 1
                    modules_par_classe[k].add(nom_module)
        return compteur, modules_par_classe

    boutons, boutons_modules = classes(  # les boutons, puis les curseurs et les cases à cocher
        [
            r"<button\b[^>]*?\bclass=\\?[\"']([^\"'\\]*)",
            r"el\(\s*[\"']button[\"']\s*,\s*\{[^}]*?\bclass\s*:\s*[\"'`]([^\"'`]*)",
        ]
    )
    boutons_sans_classe = sum(len(re.findall(r"<button\b(?![^>]*\bclass=)[^>]*>", texte)) for texte in textes.values())
    curseurs, _ = classes(
        [
            r"<input\b[^>]*type=\\?[\"']range[^>]*?\bclass=\\?[\"']([^\"'\\]*)",
            r"<input\b[^>]*?\bclass=\\?[\"']([^\"'\\]*)[^>]*type=\\?[\"']range",
        ]
    )
    curseurs_sans_classe = sum(
        len(re.findall(r"<input\b(?![^>]*\bclass=)[^>]*type=\\?[\"']range", texte)) for texte in textes.values()
    )
    cases, _ = classes([r"<label\b[^>]*?\bclass=\\?[\"']([^\"'\\]*)[^>]*>\s*<input\b[^>]*type=\\?[\"']checkbox"])
    # les règles en position fixe, puis les valeurs de style écrites en toutes lettres (var(--…) n'est pas comptée)
    fixes, valeurs = styles_en_toutes_lettres()
    return {
        "classes_de_boutons": len(boutons),
        "boutons_sans_classe": boutons_sans_classe,
        "boutons_les_plus_courants": [[k, n, len(boutons_modules[k])] for k, n in boutons.most_common(15)],
        "classes_de_curseurs": len(curseurs),
        "curseurs_sans_classe": curseurs_sans_classe,
        "classes_de_cases_a_cocher": len(cases),
        "cases_a_cocher_courantes": cases.most_common(8),
        "elements_en_position_fixe": sum(len(selecteurs) for selecteurs in fixes.values()),
        "feuilles_avec_position_fixe": len(fixes),
        "valeurs_distinctes": {genre: len(compteur) for genre, compteur in valeurs.items()},
        "valeurs_les_plus_employees": {genre: compteur.most_common(6) for genre, compteur in valeurs.items()},
        "note": "repérage par motifs dans le texte (classes écrites en toutes lettres) ; un même modèle peut porter plusieurs noms, et une classe calculée n'est pas lue",
    }


def tests():
    """Critère 9 : les fichiers et blocs de tests rapides, les scénarios et la couverture mesurée."""
    blocs = sum(
        len(re.findall(r"^bloc\(", lire(fichier), re.M)) for fichier in (RACINE / "tests" / "logique").glob("*.test.js")
    )
    tout = lire(RACINE / "tests" / "tout.py")
    # black écrit les noms des scénarios entre guillemets doubles : les deux formes sont comptées
    nombre_de_scenarios = len(re.findall(r"""['"]([\w]+)['"]""", tout.split("TESTS = ", 1)[1].split("]", 1)[0]))
    texte_couverture = lire(RACINE / "docs" / "COUVERTURE.md") if (RACINE / "docs" / "COUVERTURE.md").exists() else ""
    couverture_trouvee = re.search(
        r"\*\*(\d+)\*\* modules de code jamais parcourus, \*\*(\d+)\*\* parcourus seulement au démarrage commun, \*\*(\d+)\*\*",
        texte_couverture,
    )
    return {
        "fichiers_logique": len(list((RACINE / "tests" / "logique").glob("*.test.js"))),
        "blocs_logique": blocs,
        "scenarios": nombre_de_scenarios,
        "couverture": (
            dict(zip(["jamais", "demarrage", "un_ou_deux"], map(int, couverture_trouvee.groups())))
            if couverture_trouvee
            else None
        ),
    }


def poids():
    """La taille de la page construite en Ko (elle est construite d'abord si elle manque)."""
    page = RACINE / "dist" / "Glacis.html"
    if not page.exists():
        subprocess.run([sys.executable, str(RACINE / "build" / "construire.py")], check=True, capture_output=True)
    return {"page_ko": round(page.stat().st_size / 1024)}


def tout():
    """Toutes les mesures, rangées par critère."""
    return {
        "perimetre": perimetre(),
        "1_dependances": dependances(),
        "2_modifications": modifications(),
        "3_proprietaires": proprietaires(),
        "4_edition": edition(),
        "5_lignes": lignes(),
        "6_fonctions": fonctions(),
        "7_entetes": entetes(),
        "8_styles": styles(),
        "9_tests": tests(),
        "12_composants": composants(),
        "10_prise_en_main": "non mesurable par script : essai chronométré à partir du README (étape 5)",
        "11_inchange": {**poids(), "captures_de_reference": reference(), "performance": performance()},
    }


def performance():
    fichier = RACINE / "tests" / "performance-reference.json"
    return json.loads(fichier.read_text(encoding="utf-8")) if fichier.exists() else None


def reference():
    """Le résumé des captures de référence (commit, séries, images, échecs), ou None si elles n'existent pas."""
    fichier = RACINE / "tests" / "captures-reference.json"
    if not fichier.exists():
        return None
    captures = json.loads(fichier.read_text(encoding="utf-8"))
    return {
        "commit": captures["commit"],
        "series": len(captures["series"]),
        "images": sum(len(serie["ecrans"]) for serie in captures["series"].values()),
        "echecs": sum(len(serie["echecs"]) for serie in captures["series"].values()),
    }


# ---------------------------------------------------------------- rapport
def section_perimetre(zones):
    """L'en-tête du rapport et le tableau du périmètre : une ligne par zone (fichiers, lignes, taille)."""
    lignes = [
        "# Mesures de lisibilité : état de départ",
        "",
        "Fabriqué par `python3 build/lisibilite.py` (feuille de route 6.0, étape 3) : ne pas modifier à la main. Les "
        "chiffres décrivent le code tel qu'il est ; ils ne jugent rien. Ils servent de point de départ au plan de "
        "restructuration, puis de cliquets à l'étape 4. Données complètes : `build/lisibilite-mesures.json`.",
        "",
        "Les fonctions et les noms sont repérés par motifs (pas d'analyseur JavaScript complet) : ordres de grandeur fiables, "
        "pas des valeurs exactes à l'unité.",
        "",
        "## Périmètre",
        "",
        "| Zone | Fichiers | Lignes | Taille |",
        "|---|---|---|---|",
    ]
    lignes += [
        f"| {zone['zone']} | {zone['fichiers']} | {zone['lignes']:,} | {zone['ko']:,} Ko |".replace(",", " ")
        for zone in zones
    ]
    return lignes


def section_dependances(mesures):
    """Section 1 : les dépendances visibles entre modules."""
    lignes = [
        "",
        "## 1. Dépendances visibles",
        "",
        f"- **{mesures['noms_globaux']} noms** déclarés au premier niveau de {mesures['modules']} modules ; chaque module ne voit que ce qu'il importe (une portée par module depuis le lot 13).",
        f"- **{mesures['liens_entre_modules']} liens** d'un module vers un autre (un module emploie au moins un nom d'un autre) : "
        f"{mesures['moyenne_modules_utilises']} modules utilisés en moyenne par module.",
        f"- Modules qui déclarent ce qu'ils utilisent : **{mesures['modules_qui_declarent_ce_quils_utilisent']}**.",
        "",
        "| Modules qui dépendent du plus d'autres | | Modules les plus utilisés | |",
        "|---|---|---|---|",
    ]
    lignes += [
        f"| `{dependant[0]}` | {dependant[1]} | `{utilise[0]}` | {utilise[1]} |"
        for dependant, utilise in zip(mesures["modules_les_plus_dependants"], mesures["modules_les_plus_utilises"])
    ]
    lignes += [
        "",
        "Noms les plus partagés (nombre d'autres modules qui les emploient) : "
        + ", ".join(f"`{nom}` ({nombre})" for nom, nombre in mesures["noms_les_plus_partages"])
        + ".",
    ]
    return lignes


def section_modifications(mesures):
    """Section 2 : aucun module ne modifie un autre (couches, Object.assign, observateurs)."""
    lignes = [
        "",
        "## 2. Aucun module ne modifie un autre",
        "",
        f"- Couches (fonction d'un autre module redéfinie) : **{mesures['couches_autorisees']}** encore autorisées (`build/couches-autorisees.txt`).",
        f"- Objets complétés hors de leur module par `Object.assign` : **{mesures['extensions_object_assign_hors_module']}** extensions.",
        f"- Observateurs de mutations (`MutationObserver`) : **{mesures['observateurs_de_mutations']}**.",
        "",
        "| Objet | Complété dans |",
        "|---|---|",
    ]
    lignes += [
        f"| `{objet}` | {', '.join(f'`{module}`' for module in modules)} |"
        for objet, modules in mesures["objets_etendus_ailleurs"]
    ]
    lignes += [
        "",
        "Observateurs de mutations : "
        + ", ".join(f"`{module}` ({nombre})" for module, nombre in mesures["modules_avec_observateurs"])
        + ".",
    ]
    return lignes


def section_proprietaires(mesures):
    """Section 3 : un seul propriétaire par donnée (clés du Store écrites par plusieurs modules)."""
    lignes = [
        "",
        "## 3. Un seul propriétaire par donnée",
        "",
        f"- **{mesures['cles_du_store']}** clés lues ou écrites par leur nom (`Store.get`, `Store.set`…), plus **{mesures['acces_dynamiques']}** accès par une variable.",
        f"- **{mesures['cles_ecrites_par_plusieurs_modules']}** clés écrites par plusieurs modules.",
        "",
        "| Clé | Écrite par |",
        "|---|---|",
    ]
    lignes += [
        f"| `{cle}` | {len(modules)} modules : {', '.join(f'`{module}`' for module in modules[:6])}{' …' if len(modules) > 6 else ''} |"
        for cle, modules in mesures["detail_ecritures_multiples"]
    ]
    return lignes


def section_edition(mesures):
    """Section 4 : l'édition Remplaçant sans remplacement de texte."""
    return [
        "",
        "## 4. Édition Remplaçant sans remplacement de texte",
        "",
        f"- Remplacements de texte selon l'édition dans `build/construire.py` : **{mesures['remplacements_de_texte_selon_l_edition']}** "
        f"(seule la configuration de la classe diffère : {'oui' if mesures['config_selon_l_edition'] else 'non'}).",
        f"- Tests de l'édition dans le code : **{mesures['tests_de_l_edition_dans_le_code']}**, dans {mesures['modules_qui_testent_l_edition']} modules "
        "(" + ", ".join(f"`{module}` {nombre}" for module, nombre in mesures["detail"][:6]) + "…).",
    ]


def section_lignes(mesures):
    """Section 5 : code mis en forme, lignes courtes."""
    return [
        "",
        "## 5. Code mis en forme, lignes courtes",
        "",
        "| | Lignes | > 120 car. | > 160 car. | > 300 car. | Plus longue |",
        "|---|---|---|---|---|---|",
        f"| JavaScript | {mesures['js']['lignes']} | {mesures['js']['plus_de_120']} | {mesures['js']['plus_de_160']} | {mesures['js']['plus_de_300']} | {mesures['js']['plus_longue']} |",
        f"| CSS | {mesures['css']['lignes']} | {mesures['css']['plus_de_120']} | {mesures['css']['plus_de_160']} | {mesures['css']['plus_de_300']} | {mesures['css']['plus_longue']} |",
        "",
        f"- Outil de mise en forme automatique : **{'oui' if mesures['outil_de_mise_en_forme'] else 'aucun'}**.",
        "- Modules aux lignes les plus longues (lignes de plus de 160 caractères) : "
        + ", ".join(f"`{module}` ({nombre})" for module, nombre in mesures["modules_aux_lignes_les_plus_longues"])
        + ".",
    ]


def section_fonctions(mesures):
    """Section 6 : les fonctions courtes (nombre de fonctions longues, les vingt plus longues)."""
    lignes = [
        "",
        "## 6. Fonctions courtes",
        "",
        f"- **{mesures['fonctions']}** fonctions repérées (plus {mesures['enveloppes_de_module']} enveloppes de module `const X = (() => {{ … }})()`, mises à part) ; plus de 30 lignes : **{mesures['plus_de_30_lignes']}** ; plus de 60 : **{mesures['plus_de_60_lignes']}** ; plus de 120 : **{mesures['plus_de_120_lignes']}**.",
        f"- Plus de 2 000 caractères : **{mesures['plus_de_2000_caracteres']}** ; plus de 5 000 : **{mesures['plus_de_5000_caracteres']}** (les lignes étant longues, les caractères disent mieux la taille).",
        f"- {mesures['note'][0].upper() + mesures['note'][1:]}.",
        "",
        "| Module | Fonction | Ligne | Lignes | Caractères |",
        "|---|---|---|---|---|",
    ]
    lignes += [
        f"| `{module}` | `{nom}` | {ligne} | {nombre_de_lignes} | {nombre_de_caracteres} |"
        for module, nom, ligne, nombre_de_lignes, nombre_de_caracteres in mesures["les_plus_longues"]
    ]
    return lignes


def section_entetes(mesures):
    """Section 7 : l'en-tête de chaque module."""
    return [
        "",
        "## 7. En-tête de chaque module",
        "",
        f"- {mesures['modules']} modules (JavaScript et CSS) : **{mesures['sans_en_tete']}** sans en-tête, **{mesures['en_tete_court']}** avec un en-tête court, "
        f"**{mesures['en_tete_avec_role_et_donnees']}** avec un en-tête qui décrit rôle et données ({mesures['note'].split(' : ', 1)[1]}).",
        "- Sans en-tête : " + (", ".join(f"`{module}`" for module in mesures["liste_sans_en_tete"]) or "aucun") + ".",
    ]


def section_styles(mesures):
    """Section 8 : les feuilles de style rangées."""
    return [
        "",
        "## 8. Feuilles de style rangées",
        "",
        f"- {mesures['feuilles']} feuilles, **{mesures['regles']}** règles ; **{mesures['important']}** `!important` ; "
        f"**{mesures['selecteurs_definis_dans_plusieurs_feuilles']}** sélecteurs définis dans plusieurs feuilles ; "
        f"**{mesures['styles_ecrits_dans_le_javascript']}** styles écrits dans le JavaScript.",
        "- Sélecteurs redéfinis (exemples) : "
        + ", ".join(
            f"`{selecteur}` ({len(feuilles)} feuilles)" for selecteur, feuilles in mesures["exemples_redefinis"][:10]
        )
        + ".",
        "- `!important` par feuille : "
        + ", ".join(f"`{module}` ({nombre})" for module, nombre in mesures["feuilles_les_plus_important"])
        + ".",
    ]


def section_tests(mesures):
    """Section 9 : les tests rapides de la logique, et la couverture si elle a été mesurée."""
    lignes = [
        "",
        "## 9. Tests rapides de la logique",
        "",
        f"- {mesures['fichiers_logique']} fichiers, **{mesures['blocs_logique']} blocs** ; {mesures['scenarios']} scénarios dans la suite.",
    ]
    # la couverture n'est citée que si elle a été mesurée
    if mesures["couverture"]:
        couverture = mesures["couverture"]
        lignes += [
            f"- Couverture (`docs/COUVERTURE.md`) : {couverture['jamais']} module de code jamais parcouru, {couverture['demarrage']} vu seulement au démarrage, {couverture['un_ou_deux']} par un ou deux tests."
        ]
    return lignes


def section_composants(mesures):
    """Section 12 : un seul modèle par composant (écrite avant les sections 10 et 11)."""
    valeurs_distinctes = mesures["valeurs_distinctes"]
    lignes = [
        "",
        "## 12. Un seul modèle par composant (étape 4 bis)",
        "",
        f"- **Boutons** : {mesures['classes_de_boutons']} classes différentes (premier nom de classe), plus {mesures['boutons_sans_classe']} boutons sans classe.",
        f"- **Curseurs** : {mesures['classes_de_curseurs']} classes, plus {mesures['curseurs_sans_classe']} sans classe ; **cases à cocher** : {mesures['classes_de_cases_a_cocher']} façons de les envelopper.",
        f"- **Fenêtres, voiles et éléments posés en position fixe** : {mesures['elements_en_position_fixe']} règles, dans {mesures['feuilles_avec_position_fixe']} feuilles.",
        f"- **Valeurs écrites en toutes lettres** (hors variables) : {valeurs_distinctes['couleurs']} couleurs, {valeurs_distinctes['arrondis']} arrondis, {valeurs_distinctes['ombres']} ombres, "
        f"{valeurs_distinctes['tailles_de_texte']} tailles de texte, {valeurs_distinctes['durees']} durées d'animation différentes.",
        f"- {mesures['note'][0].upper() + mesures['note'][1:]}.",
        "",
        "| Classe de bouton | Emplois | Modules |",
        "|---|---|---|",
    ]
    lignes += [
        f"| `{classe}` | {emplois} | {modules} |" for classe, emplois, modules in mesures["boutons_les_plus_courants"]
    ]
    lignes += [
        "",
        "Valeurs les plus employées : "
        + " ; ".join(
            f"{genre.replace('_', ' ')} : " + ", ".join(f"`{valeur}` ({nombre})" for valeur, nombre in employees[:4])
            for genre, employees in mesures["valeurs_les_plus_employees"].items()
        )
        + ".",
    ]
    return lignes


def ligne_performance(performance):
    """La ligne du rapport sur la performance de référence, ou celle qui dit de la mesurer."""
    if not performance:
        return "- Mesure de performance de départ : à faire (`python3 tests/performance.py --reference`)."
    return (
        f"- **Performance de référence** (commit `{performance['commit']}`, médiane de 5 prises, processeur normal puis ralenti × 4) : page prête "
        f"{performance['normal']['prete']:.0f} et {performance['ralenti4']['prete']:.0f} ms ; Accueil affiché {performance['normal']['accueil']:.0f} et {performance['ralenti4']['accueil']:.0f} ms ; "
        f"tas {performance['normal']['tas']} Mo ; travail au repos (10 s) {performance['normal']['repos']:.0f} et {performance['ralenti4']['repos']:.0f} ms ; ouverture d'un tableau "
        f"{performance['normal']['tableau']:.0f} et {performance['ralenti4']['tableau']:.0f} ms (`python3 tests/performance.py --comparer`)."
    )


def ligne_captures(captures):
    """La ligne du rapport sur les captures de référence, ou celle qui dit de les prendre."""
    if not captures:
        return "- Captures de référence : à faire (`python3 tests/captures.py`)."
    return (
        f"- **Captures de référence** : commit `{captures['commit']}`, {captures['images']} images "
        f"en {captures['series']} séries (tailles et thèmes), {captures['echecs']} échec ; "
        "liste dans `tests/captures-reference.json`, images refaites à volonté par `python3 tests/captures.py` (non gardées dans le dépôt), "
        "comparées par `python3 tests/captures.py --comparer A B` (deux prises du même code : identiques)."
    )


def sections_prise_en_main_et_inchange(mesures):
    """Sections 10 (prise en main) et 11 (comportement, apparence et performance inchangés)."""
    return [
        "",
        "## 10. Prise en main vérifiée",
        "",
        "Non mesurable par script : essai chronométré à partir du README (étape 5).",
        "",
        "## 11. Comportement, apparence et performance inchangés",
        "",
        f"- Poids de la page construite : **{mesures['page_ko']} Ko**.",
        "- Suite de scénarios : voir § 9 (verte au moment de la mesure : voir le journal).",
        ligne_captures(mesures["captures_de_reference"]),
        ligne_performance(mesures["performance"]),
        "- Liens exacts entre modules, boucles et couches : `node build/dependances.mjs` (`build/dependances-mesures.json`) ; analyse et plan : "
        "[`AUDIT_LISIBILITE.md`](AUDIT_LISIBILITE.md).",
        "",
    ]


def rapport(resultats):
    """Le texte de docs/LISIBILITE_MESURES.md : une section par famille de mesures, dans l'ordre du rapport."""
    lignes = section_perimetre(resultats["perimetre"])
    lignes += section_dependances(resultats["1_dependances"])
    lignes += section_modifications(resultats["2_modifications"])
    lignes += section_proprietaires(resultats["3_proprietaires"])
    lignes += section_edition(resultats["4_edition"])
    lignes += section_lignes(resultats["5_lignes"])
    lignes += section_fonctions(resultats["6_fonctions"])
    lignes += section_entetes(resultats["7_entetes"])
    lignes += section_styles(resultats["8_styles"])
    lignes += section_tests(resultats["9_tests"])
    lignes += section_composants(resultats["12_composants"])
    lignes += sections_prise_en_main_et_inchange(resultats["11_inchange"])
    return "\n".join(lignes)


if __name__ == "__main__":
    resultats = tout()
    (RACINE / "build" / "lisibilite-mesures.json").write_text(
        json.dumps(resultats, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    if "--json" not in sys.argv:
        (RACINE / "docs" / "LISIBILITE_MESURES.md").write_text(rapport(resultats), encoding="utf-8")
    print("Mesures écrites : docs/LISIBILITE_MESURES.md, build/lisibilite-mesures.json")
