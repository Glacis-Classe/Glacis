"""Garde-fou contre les « couches » : un module qui redéfinit une fonction d'un AUTRE module.

Exemple de couche, dans tableaux/lecture.js :   const f = Tableau.fond; Tableau.fond = function(){ f.call(this); … }
Chaque couche marche, mais elles s'empilent (jusqu'à 5 sur une même fonction) et rendent le code fragile.
Les couches existantes sont listées dans build/couches-autorisees.txt : cette liste ne doit que diminuer,
à mesure que les couches sont fondues dans leur module d'origine (étape 3 du plan d'optimisation).

Sont détectés, hors du module qui définit l'objet ou la fonction :
  - Objet.methode = function / async function / (…) => / x =>
  - Object.assign(Objet, { … })   (pour les objets dont le nom n'est pas en capitales, ex. Tableau, pas ICONES)
  - nomDeFonction = function / (…) =>   pour une fonction ou une variable globale d'un autre module
  - X.prototype.methode = …       (prototype d'un objet du navigateur)
"""

import re
from collections import OrderedDict

DEF_OBJET = re.compile(r"^(?:const|let|var|class)\s+([A-Z][A-Za-z0-9_$]*)\b", re.M)
DEF_FONCTION = re.compile(r"^(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)|^let\s+([A-Za-z_$][\w$]*)", re.M)
# début d'instruction : début de ligne (avec retrait) ou après ; { }
DEBUT = r"(?:^|(?<=[;{}]))\s*"
REDEF_METHODE = re.compile(
    DEBUT
    + r"([A-Z][A-Za-z0-9_$]*)\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)",
    re.M,
)
ASSIGN = re.compile(r"Object\.assign\(\s*([A-Z][A-Za-z0-9_$]*)\s*,\s*\{")
REDEF_GLOBALE = re.compile(DEBUT + r"([a-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>)", re.M)
PROTOTYPE = re.compile(DEBUT + r"([A-Z][A-Za-z0-9_$]*)\.prototype\.([A-Za-z_$][\w$]*)\s*=", re.M)


AVANT_REGEX = set("(,=:[!&|?{};+-*%<>~^") | {""}


MOTS_AVANT_EXPRESSION_REGULIERE = ("return", "typeof", "case", "in", "of", "new", "delete", "void", "throw")


class _Nettoyeur:
    """La lecture d'un module JavaScript caractère par caractère, pour en retirer les commentaires.

    Elle garde en mémoire où elle en est : ce qui est gardé (sortie), la place dans le texte (position), les gabarits
    ouverts (gabarits : -1 = texte brut d'un gabarit, -2 = texte brut en attente pendant un ${ … }, 0 ou plus = profondeur
    d'accolades à l'intérieur d'un ${ … }) et le dernier caractère significatif (précédent), qui sert à reconnaître une
    expression régulière."""

    def __init__(self, texte):
        """Prépare la lecture au début du texte, sans rien gardé encore."""
        self.texte = texte
        self.fin = len(texte)
        self.sortie = []
        self.position = 0
        self.gabarits = []
        self.precedent = ""

    def garder(self, caractere):
        """Garde le caractère lu tel quel et passe au suivant."""
        self.sortie.append(caractere)
        self.position += 1

    def dernier_mot(self):
        """Le dernier mot gardé avant la position (« return », « typeof »…), pour savoir si un « / » ouvre une regex."""
        sortie = self.sortie
        fin_mot = len(sortie) - 1
        while fin_mot >= 0 and sortie[fin_mot].isspace():
            fin_mot -= 1
        debut_mot = fin_mot
        while debut_mot >= 0 and (sortie[debut_mot].isalnum() or sortie[debut_mot] in "_$"):
            debut_mot -= 1
        return "".join(sortie[debut_mot + 1 : fin_mot + 1])

    def lire_texte_de_gabarit(self):
        """Dans un gabarit (hors ${ … }) : le texte est gardé tel quel jusqu'au ` ou au ${."""
        texte, position = self.texte, self.position
        caractere = texte[position]
        if caractere == "\\":
            self.sortie.append(texte[position : position + 2])
            self.position += 2
        elif caractere == "`":
            self.gabarits.pop()
            self.garder(caractere)
            self.precedent = "`"
        elif texte.startswith("${", position):
            self.gabarits[-1] = -2
            self.gabarits.append(0)
            self.sortie.append("${")
            self.position += 2
            self.precedent = "{"
        else:
            self.garder(caractere)

    def sauter_commentaire_de_bloc(self):
        """Saute un commentaire /* … */ en gardant ses sauts de ligne (les numéros de ligne restent justes)."""
        fin_commentaire = self.texte.find("*/", self.position + 2)
        fin_commentaire = self.fin if fin_commentaire < 0 else fin_commentaire + 2
        self.sortie.append("\n" * self.texte.count("\n", self.position, fin_commentaire))
        self.position = fin_commentaire

    def sauter_commentaire_de_ligne(self):
        """Saute un commentaire // … jusqu'à la fin de la ligne (le saut de ligne reste)."""
        fin_ligne = self.texte.find("\n", self.position)
        self.position = self.fin if fin_ligne < 0 else fin_ligne

    def copier_chaine(self):
        """Garde une chaîne '…' ou "…" entière : un // ou un /* à l'intérieur n'est pas un commentaire."""
        texte = self.texte
        guillemet = texte[self.position]
        fin_chaine = self.position + 1
        while fin_chaine < self.fin and texte[fin_chaine] != guillemet and texte[fin_chaine] != "\n":
            fin_chaine += 2 if texte[fin_chaine] == "\\" else 1
        self.sortie.append(texte[self.position : fin_chaine + 1])
        self.position = fin_chaine + 1
        self.precedent = guillemet

    def copier_expression_reguliere(self):
        """Garde une expression régulière /…/ entière (un « / » dans une classe […] ne la termine pas)."""
        texte = self.texte
        fin_expression, dans_classe = self.position + 1, False
        while fin_expression < self.fin and texte[fin_expression] != "\n":
            if texte[fin_expression] == "\\":
                fin_expression += 2
                continue
            if texte[fin_expression] == "[":
                dans_classe = True
            elif texte[fin_expression] == "]":
                dans_classe = False
            elif texte[fin_expression] == "/" and not dans_classe:
                break
            fin_expression += 1
        self.sortie.append(texte[self.position : fin_expression + 1])
        self.position = fin_expression + 1
        self.precedent = "/"

    def suivre_accolades(self):
        """Dans un ${ … } : compte les accolades ; la « } » qui le ferme rend la main au texte du gabarit.
        Vrai si le caractère a été gardé ici."""
        caractere = self.texte[self.position]
        if caractere == "{":
            self.gabarits[-1] += 1
        elif caractere == "}":
            if self.gabarits[-1] == 0:
                self.gabarits.pop()
                self.gabarits[-1] = -1
                self.garder(caractere)
                return True
            self.gabarits[-1] -= 1
        return False

    def avancer(self):
        """Lit le caractère à la position et avance d'un pas : un commentaire, une chaîne, un gabarit, une expression
        régulière ou un caractère ordinaire."""
        texte, position = self.texte, self.position
        caractere = texte[position]
        if self.gabarits and self.gabarits[-1] == -1:
            self.lire_texte_de_gabarit()
        elif texte.startswith("/*", position):
            self.sauter_commentaire_de_bloc()
        elif texte.startswith("//", position):
            self.sauter_commentaire_de_ligne()
        elif caractere in "'\"":
            self.copier_chaine()
        elif caractere == "`":
            self.gabarits.append(-1)
            self.garder(caractere)
        elif caractere == "/" and (
            self.precedent in AVANT_REGEX or self.dernier_mot() in MOTS_AVANT_EXPRESSION_REGULIERE
        ):
            self.copier_expression_reguliere()
        elif self.gabarits and self.gabarits[-1] >= 0 and self.suivre_accolades():
            return
        else:
            self.garder(caractere)
            if not caractere.isspace():
                self.precedent = caractere


def sans_commentaires(texte):
    """Retire les commentaires /* … */ et // … pour éviter les faux positifs, sans toucher aux chaînes ('…', "…",
    gabarits `…${…}…`) ni aux expressions régulières : une simple expression régulière prendrait le « image/* » d'un
    attribut accept="…" pour un début de commentaire et avalerait la suite du module (une couche de coeur/fenetres.js
    sur Visionneuse.ouvrirFichier passait ainsi inaperçue avant le 13 novembre 2026). Les sauts de ligne sont gardés."""
    nettoyeur = _Nettoyeur(texte)
    while nettoyeur.position < nettoyeur.fin:
        nettoyeur.avancer()
    return "".join(nettoyeur.sortie)


def couches(textes):
    """textes : OrderedDict {module: code JS}. Renvoie l'ensemble des couches « Cible <- module »."""
    objets, fonctions = {}, {}
    propres = {module: sans_commentaires(code) for module, code in textes.items()}
    for module, code in propres.items():
        for objet in DEF_OBJET.findall(code):
            objets.setdefault(objet, module)
        for nom_de_fonction, nom_de_variable in DEF_FONCTION.findall(code):
            fonctions.setdefault(nom_de_fonction or nom_de_variable, module)
    trouve = set()
    for module, code in propres.items():
        for objet, fonction in REDEF_METHODE.findall(code):
            if objet in objets and objets[objet] != module:
                trouve.add(f"{objet}.{fonction} <- {module}")
        for objet in ASSIGN.findall(code):
            if (
                objet in objets
                and objets[objet] != module
                and not objet.isupper()
                and not re.fullmatch(r"[A-Z0-9_]+", objet)
            ):
                trouve.add(f"Object.assign({objet}) <- {module}")
        for fonction in REDEF_GLOBALE.findall(code):
            if fonction in fonctions and fonctions[fonction] != module:
                trouve.add(f"{fonction} <- {module}")
        for objet, fonction in PROTOTYPE.findall(code):
            if objet not in objets:
                trouve.add(f"{objet}.prototype.{fonction} <- {module}")
    return trouve


def lire_autorisees(chemin):
    """Les couches de la liste autorisée (un ensemble de lignes) ; vide si la liste n'existe pas."""
    if not chemin.exists():
        return set()
    return {
        ligne.strip()
        for ligne in chemin.read_text(encoding="utf-8").splitlines()
        if ligne.strip() and not ligne.startswith("#")
    }


def verifier(textes, chemin_autorisees):
    """Renvoie (nouvelles, disparues) : couches absentes de la liste, et entrées de la liste qui n'existent plus."""
    actuelles, autorisees = couches(textes), lire_autorisees(chemin_autorisees)
    return sorted(actuelles - autorisees), sorted(autorisees - actuelles)


ENTETE = """# Couches autorisées : redéfinitions d'une fonction par un AUTRE module (voir build/couches.py).
# Cette liste ne doit que DIMINUER. Pour en retirer une : fondre la couche dans son module d'origine,
# puis lancer « python build/construire.py --retirer-couches-disparues ».
# N'ajouter une ligne qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""


def retirer_disparues(textes, chemin_autorisees):
    """Retire de la liste les couches qui n'existent plus (n'en ajoute jamais)."""
    actuelles, autorisees = couches(textes), lire_autorisees(chemin_autorisees)
    reste = sorted(autorisees & actuelles)
    chemin_autorisees.write_text(ENTETE + "\n".join(reste) + "\n", encoding="utf-8")
    return sorted(autorisees - actuelles)
