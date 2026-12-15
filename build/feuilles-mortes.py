"""Déclarations mortes des feuilles de style (docs/LISIBILITE_DEBUTANT.md).

Une déclaration est MORTE quand une autre règle, écrite plus loin dans l'ordre des feuilles (build/modules.txt),
vise exactement le même sélecteur, dans le même contexte (@media…), et donne une valeur à la même propriété avec une
importance au moins égale : la plus tardive gagne toujours, la première ne sert plus à rien. La retirer ne change
l'apparence nulle part, et elle empêche de croire qu'elle agit.

    python3 build/feuilles-mortes.py              liste les déclarations mortes (sans rien écrire)
    python3 build/feuilles-mortes.py --verifier   code de sortie 1 s'il en reste (branché sur npm run verifier:code)
    python3 build/feuilles-mortes.py --appliquer  les retire, puis prouve que, pour chaque sélecteur et chaque
                                                  propriété, la valeur qui gagne est la même qu'avant

Après --appliquer : npm run forme (Prettier remet les feuilles en forme), reconstruire, comparer les captures
(tests/captures.py --comparer).

Ce que l'outil ne touche pas : une propriété répétée dans la MÊME règle (repli volontaire pour un vieux navigateur), un
sélecteur écrit autrement (« .a.b » et « .b.a » sont deux écritures pour lui), les @keyframes et @font-face.
"""

import collections
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SRC = RACINE / "src"


def feuilles_dans_l_ordre():
    """Les feuilles de style de build/modules.txt, dans l'ordre où le navigateur les lit."""
    lignes = (RACINE / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()
    return [ligne.strip() for ligne in lignes if ligne.strip().endswith(".css") and not ligne.startswith("#")]


def separer_selecteurs(prelude):
    """« a, b:not(c, d) » -> ["a", "b:not(c, d)"] : on ne coupe pas à l'intérieur des parenthèses."""
    morceaux, profondeur, courant = [], 0, ""
    for caractere in prelude:
        if caractere in "([":
            profondeur += 1
        elif caractere in ")]":
            profondeur -= 1
        if caractere == "," and profondeur == 0:
            morceaux.append(courant)
            courant = ""
        else:
            courant += caractere
    morceaux.append(courant)
    return [" ".join(morceau.split()) for morceau in morceaux if morceau.strip()]


def sauter_texte(texte, position):
    """Si un commentaire ou une chaîne commence à « position », renvoie la position qui le suit, sinon None."""
    if texte.startswith("/*", position):
        fin = texte.find("*/", position + 2)
        return len(texte) if fin < 0 else fin + 2
    guillemet = texte[position]
    if guillemet in "\"'":
        fin = position + 1
        while fin < len(texte) and texte[fin] != guillemet:
            fin += 2 if texte[fin] == "\\" else 1
        return fin + 1
    return None


def sauter_parentheses(texte, position):
    """« position » est sur une « ( » : renvoie la position qui suit la « ) » appariée (url(data:…;…) comprise)."""
    profondeur, fin = 1, position + 1
    while fin < len(texte) and profondeur:
        apres = sauter_texte(texte, fin)
        if apres is not None:
            fin = apres
            continue
        profondeur += {"(": 1, ")": -1}.get(texte[fin], 0)
        fin += 1
    return fin


def lire_regles(texte):
    """Les règles de style d'une feuille : (contexte, sélecteurs, début du corps, fin du corps, début de la règle)."""
    regles, contexte, pile, debut, position = [], [], [], 0, 0
    # on lit la feuille caractère par caractère ; « debut » marque le début de la règle en cours
    while position < len(texte):
        caractere = texte[position]
        # commentaires et chaînes sont sautés d'un bloc : un « { » ou un « ; » écrit dedans n'est pas du CSS
        apres = sauter_texte(texte, position) if caractere in "/\"'" else None
        if apres is not None:
            position = apres
            continue
        # les parenthèses sont sautées d'un bloc aussi (un url(data:…;…) contient des « ; »)
        if caractere == "(":
            position = sauter_parentheses(texte, position)
            continue
        if caractere == ";":
            debut = position + 1
        # « } » ferme un bloc (@media, @supports…) : on sort de son contexte
        elif caractere == "}":
            if pile:
                pile.pop()
                contexte.pop()
            debut = position + 1
        # « { » ouvre soit un bloc qui contient des règles (@media…), soit une autre @-règle (sautée en entier), soit une règle ordinaire
        elif caractere == "{":
            prelude = re.sub(r"/\*.*?\*/", "", texte[debut:position], flags=re.S).strip()
            if prelude.startswith("@") and re.match(r"@(media|supports|layer|container)\b", prelude):
                contexte.append(" ".join(prelude.split()))
                pile.append(True)
                debut = position + 1
            elif prelude.startswith("@"):
                position = sauter_bloc(texte, position)
                debut = position
                continue
            else:
                # règle ordinaire : on cherche la fin de son corps, et son vrai début en passant les commentaires qui la précèdent
                fin_corps = fin_du_corps(texte, position + 1)
                debut_regle = debut
                while True:
                    while debut_regle < position and texte[debut_regle].isspace():
                        debut_regle += 1
                    if not texte.startswith("/*", debut_regle):
                        break
                    debut_regle = texte.find("*/", debut_regle + 2) + 2
                regles.append((" ".join(contexte), separer_selecteurs(prelude), position + 1, fin_corps, debut_regle))
                position = fin_corps
                debut = fin_corps + 1
        position += 1
    return regles


def sauter_bloc(texte, position):
    """« position » est sur une « { » : renvoie la position qui suit l'accolade fermante appariée."""
    profondeur, fin = 1, position + 1
    while fin < len(texte) and profondeur:
        if texte.startswith("/*", fin):
            fin = sauter_texte(texte, fin)
            continue
        profondeur += {"{": 1, "}": -1}.get(texte[fin], 0)
        fin += 1
    return fin


def fin_du_corps(texte, position):
    """Position de l'accolade qui ferme le corps d'une règle (pas de règle imbriquée dans ces feuilles)."""
    fin = position
    while fin < len(texte) and texte[fin] != "}":
        apres = sauter_texte(texte, fin) if texte[fin] in "/\"'" else None
        if apres is not None:
            fin = apres
        elif texte[fin] == "(":
            fin = sauter_parentheses(texte, fin)
        elif texte[fin] == "{":
            raise SystemExit("Une règle est imbriquée dans une autre : cet outil ne sait pas la lire.")
        else:
            fin += 1
    return fin


def lire_declarations(texte, debut, fin):
    """Les déclarations d'un corps : (début, fin, propriété, valeur, importante)."""
    declarations, depart, position, profondeur = [], debut, debut, 0

    def clore(depart_decl, fin_decl):
        """Range la déclaration comprise entre les deux positions (ignorée si ce n'est pas « propriété : valeur »)."""
        brut = re.sub(r"/\*.*?\*/", "", texte[depart_decl:fin_decl], flags=re.S).rstrip().rstrip(";")
        if ":" not in brut:
            return
        propriete, valeur = brut.split(":", 1)
        importante = bool(re.search(r"!\s*important\s*$", valeur.strip()))
        valeur = re.sub(r"\s*!\s*important\s*$", "", valeur.strip())
        declarations.append((depart_decl, fin_decl, propriete.strip().lower(), valeur, importante))

    while position < fin:
        apres = sauter_texte(texte, position) if texte[position] in "/\"'" else None
        if apres is not None:
            position = apres
            continue
        if texte[position] == "(":
            profondeur += 1
        elif texte[position] == ")":
            profondeur -= 1
        elif texte[position] == ";" and profondeur == 0:
            clore(depart, position + 1)
            depart = position + 1
        position += 1
    if texte[depart:fin].strip():
        clore(depart, fin)
    return declarations


def lire_tout():
    """Toutes les déclarations dans l'ordre de la cascade, et le texte de chaque feuille."""
    declarations, textes = [], {}
    for rang, feuille in enumerate(feuilles_dans_l_ordre()):
        texte = (SRC / feuille).read_text(encoding="utf-8")
        textes[feuille] = texte
        for numero, (contexte, selecteurs, debut, fin, _) in enumerate(lire_regles(texte)):
            for declaration in lire_declarations(texte, debut, fin):
                declarations.append((rang, numero, feuille, contexte, selecteurs, declaration))
    return declarations, textes


def gagnants(declarations):
    """Pour chaque (contexte, sélecteur, propriété) : (importance, valeur) de la déclaration qui l'emporte."""
    gagnant = {}
    for _, _, _, contexte, selecteurs, (_, _, propriete, valeur, importante) in declarations:
        for selecteur in selecteurs:
            cle = (contexte, selecteur, propriete)
            if cle not in gagnant or importante >= gagnant[cle][0]:
                gagnant[cle] = (importante, valeur)
    return gagnant


def trouver_mortes(declarations):
    """Les positions (dans « declarations ») des déclarations mortes."""
    par_cle = collections.defaultdict(list)
    for position, (_, _, _, contexte, selecteurs, declaration) in enumerate(declarations):
        for selecteur in selecteurs:
            par_cle[(contexte, selecteur, declaration[2])].append(position)
    mortes = []
    for position, (rang, numero, _, contexte, selecteurs, declaration) in enumerate(declarations):
        morte = True
        for selecteur in selecteurs:
            # les suivantes, dans une AUTRE règle (une propriété répétée dans la même règle est un repli voulu)
            suivantes = [
                autre
                for autre in par_cle[(contexte, selecteur, declaration[2])]
                if autre > position and declarations[autre][:2] != (rang, numero)
            ]
            if not any(declarations[autre][5][4] >= declaration[4] for autre in suivantes):
                morte = False
                break
        if morte:
            mortes.append(position)
    return mortes


def appliquer(declarations, textes, mortes):
    """Retire les déclarations mortes, puis les règles devenues vides ; prouve que les gagnants sont inchangés."""
    avant = gagnants(declarations)
    par_feuille = collections.defaultdict(set)
    for position in mortes:
        _, _, feuille, _, _, declaration = declarations[position]
        par_feuille[feuille].add((declaration[0], declaration[1]))
    for feuille, morceaux in par_feuille.items():
        texte = textes[feuille]
        for debut, fin in sorted(morceaux, reverse=True):
            texte = texte[:debut] + texte[fin:]
        for _, _, debut_corps, fin_corps, debut_regle in sorted(lire_regles(texte), key=lambda regle: -regle[2]):
            if not re.sub(r"/\*.*?\*/", "", texte[debut_corps:fin_corps], flags=re.S).strip():
                texte = texte[:debut_regle] + texte[fin_corps + 1 :]
        (SRC / feuille).write_text(texte, encoding="utf-8")
    apres = gagnants(lire_tout()[0])
    if apres != avant:
        raise SystemExit("PREUVE ÉCHOUÉE : un gagnant a changé. Annuler avec git checkout -- src.")
    return len(avant)


def main():
    """Liste les déclarations mortes ; avec --appliquer les retire, avec --verifier échoue s'il en reste."""
    declarations, textes = lire_tout()
    mortes = trouver_mortes(declarations)
    if "--appliquer" in sys.argv:
        total = appliquer(declarations, textes, mortes)
        print(f"{len(mortes)} déclaration(s) morte(s) retirée(s) ; {total} gagnants de la cascade identiques.")
        return 0
    for position in mortes:
        _, _, feuille, contexte, selecteurs, declaration = declarations[position]
        print(f"  {feuille} : {' '.join(filter(None, [contexte, ', '.join(selecteurs)]))[:80]} {{ {declaration[2]} }}")
    if mortes:
        print(
            f"{len(mortes)} déclaration(s) morte(s) : écrasée(s) plus loin par le même sélecteur. "
            "Les retirer : python3 build/feuilles-mortes.py --appliquer, puis npm run forme."
        )
    else:
        print("Feuilles de style : aucune déclaration morte.")
    return 1 if mortes and "--verifier" in sys.argv else 0


if __name__ == "__main__":
    sys.exit(main())
