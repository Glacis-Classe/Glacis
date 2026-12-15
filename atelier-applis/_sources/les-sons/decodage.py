"""Contrôle de décodabilité pour l'appli « Les sons » : un élève peut-il lire ce mot avec les sons déjà étudiés ?

    python3 _sources/les-sons/decodage.py     # liste les problèmes de toutes les étapes (syllabes, mots, mots à écrire)

Utilisé par construire.py, qui refuse de construire la page au moindre problème. Le mot est découpé en graphemes
(« ch », « ou », « an »…), puis chaque grapheme est comparé au répertoire de la classe (graphemes et règles étudiés
jusqu'à l'étape). Conventions d'écriture : {x} lettre muette (grise), [x] grapheme mis en couleur.
"""

import re

from donnees_sons import ETAPES

VOYELLES = set("aeiouyéèêœàâôùîïë")
CONSONNES = set("bcdfghjklmnpqrstvwxzç")
NASALES = ["ain", "aim", "ein", "oin", "an", "am", "en", "em", "on", "om", "in", "im", "un", "um", "yn", "ym"]
DIGRAMMES = ["eau", "ill", "œu", "ou", "oi", "au", "ai", "ei", "eu", "ch", "gn", "ph", "qu"]
DOUBLES = ["ss", "ll", "tt", "nn", "mm", "rr", "ff", "pp", "cc", "zz", "bb", "dd"]
FINALES_E = ("er", "ez", "es", "et")
DEVANT_E_I = ("e", "i", "y", "é", "è", "ê")
# accents rares : la règle du répertoire qui les rend lisibles
ACCENTS = {"à": "â", "â": "â", "ô": "ô", "ù": "ô", "î": "ô", "û": "ô", "ï": "ï", "ë": "ë"}
# voyelle + ill (abeille, paille, grenouille, feuille) : la voyelle, puis ill
AVANT_ILL = ("ou", "eu", "a", "e")


def repertoire_jusqua(rang):
    """Les graphemes et les règles étudiés jusqu'à l'étape de ce rang (comprise)."""
    repertoire = set()
    for etape in ETAPES[: rang + 1]:
        repertoire.update(etape["ajoute"])
    return repertoire


def decouper(son_lu):
    """Découpe la partie qui se prononce d'un mot en graphemes, du plus long au plus court."""
    morceaux, position, longueur = [], 0, len(son_lu)
    while position < longueur:
        reste = son_lu[position:]
        apres = lambda taille: son_lu[position + taille] if position + taille < longueur else ""
        voyelle_ill = next((voyelle for voyelle in AVANT_ILL if reste.startswith(voyelle + "ill")), None)
        if voyelle_ill:
            morceaux += [voyelle_ill, "ill"]
            position += len(voyelle_ill) + 3
            continue
        if reste in ("ail", "eil"):
            morceaux.append(reste)
            break
        if reste.startswith("gu") and apres(2) in DEVANT_E_I:
            morceaux.append("gu")
            position += 2
            continue
        trouve = next(
            (
                nasale
                for nasale in NASALES
                if reste.startswith(nasale) and apres(len(nasale)) not in VOYELLES | {"n", "m"}
            ),
            None,
        )
        trouve = trouve or next((groupe for groupe in DIGRAMMES + DOUBLES if reste.startswith(groupe)), None)
        if trouve is None and reste in FINALES_E and longueur > 2:
            trouve = reste
        if trouve is None and reste == "es" and longueur == 2:
            trouve = "es"
        trouve = trouve or son_lu[position]
        morceaux.append(trouve)
        position += len(trouve)
    return morceaux


def probleme_grapheme(grapheme, precedent, repertoire):
    """Un grapheme de plusieurs lettres (nasale, digramme, consonne doublée, finale en e) est-il étudié ?"""
    if grapheme in ("ail", "eil"):
        return None if "il_yod" in repertoire else "fin en " + grapheme + " non étudiée"
    if grapheme == "gu":
        return None if "gu" in repertoire else "graphème non étudié : gu"
    if grapheme in NASALES:
        attendu = {"aim": "ain"}.get(grapheme, grapheme)
        if precedent == "i" and grapheme in ("on", "an", "en", "in"):
            attendu = {"on": "on", "an": "an", "en": "ien", "in": "in"}[grapheme]
        return None if attendu in repertoire else "nasale non étudiée : " + grapheme
    if grapheme in DIGRAMMES:
        return None if grapheme in repertoire else "graphème non étudié : " + grapheme
    if grapheme in DOUBLES:
        if grapheme == "ss":
            return None if {"ss", "dbl"} & repertoire else "ss non étudié"
        if "dbl" in repertoire or (precedent == "e" and "e+double" in repertoire):
            return None
        return "consonne doublée : " + grapheme
    if grapheme in FINALES_E:
        etudie = grapheme in repertoire or ("e=è" in repertoire and grapheme in ("er", "es"))
        return None if etudie else "fin en " + grapheme + " non étudiée"
    return None


def problemes_lettre(lettre, precedent, suivant, apres_suivant, repertoire):
    """Une lettre seule : étudiée ? Et sa valeur selon ses voisines (c et g devant e/i, s entre voyelles, e fermé…)."""
    problemes = []
    if lettre == "ç":
        if "c=s" not in repertoire:
            problemes.append("ç non étudié")
    elif lettre in ACCENTS:
        pass  # contrôlé avec l'accent, dans problemes_de_lecture
    elif lettre not in ("h", "œ") and lettre not in repertoire:
        problemes.append("lettre non étudiée : " + lettre)
    if lettre == "c" and suivant[:1] in DEVANT_E_I and "c=s" not in repertoire:
        problemes.append("c devant e/i = [s]")
    if lettre == "g" and suivant[:1] in DEVANT_E_I and "g=j" not in repertoire:
        problemes.append("g devant e/i = [j]")
    entre_voyelles = precedent and suivant and precedent[-1] in VOYELLES and suivant[:1] in VOYELLES
    if lettre == "s" and entre_voyelles and "s=z" not in repertoire:
        problemes.append("s entre voyelles = [z]")
    if lettre == "y" and entre_voyelles and "y=ii" not in repertoire:
        problemes.append("y entre voyelles")
    if lettre in "bcdfgptv" and suivant == "r" and "ccv_r" not in repertoire:
        problemes.append("consonne + r (CCV) non étudiée")
    if lettre in "bcfgp" and suivant == "l" and "ccv_l" not in repertoire:
        problemes.append("consonne + l (CCV) non étudiée")
    if lettre == "t" and suivant == "i" and apres_suivant == "on" and "ti" not in repertoire:
        problemes.append("ti = [si]")
    if lettre == "e" and e_ferme(suivant, apres_suivant) and "e=è" not in repertoire:
        if not (suivant in DOUBLES and "dbl" in repertoire):
            problemes.append("e fermé = [è]")
    return problemes


def e_ferme(suivant, apres_suivant):
    """Un e suivi d'une consonne puis d'une autre consonne (pas une attaque comme « pr ») ou de la fin du mot chante [è]."""
    if not suivant or not (suivant in CONSONNES or suivant in ("ch", "gn", "ph", "qu") or suivant in DOUBLES):
        return False
    if suivant in DOUBLES or not apres_suivant:
        return True
    return apres_suivant[:1] in CONSONNES and not (suivant[:1] in "bcdfgptv" and apres_suivant in ("r", "l"))


def problemes_de_lecture(mot, repertoire):
    """Tous les problèmes de lecture d'un mot (liste vide : le mot est décodable avec ce répertoire)."""
    problemes = []
    ecrit = mot.lower().replace("[", "").replace("]", "")
    for accent in sorted(set(ecrit) & set(ACCENTS)):
        if ACCENTS[accent] not in repertoire:
            problemes.append("accent non étudié : " + accent)
    son_lu = re.sub(r"\{[^}]*\}", "", ecrit)
    if re.search(r"(?<!q)(?<!g)[aiouéèêy]e$", son_lu):
        problemes.append("e muet final non grisé")
    if "h" in re.sub(r"[cp]h", "", son_lu):
        problemes.append("h non grisé")
    morceaux = decouper(son_lu)
    for rang, morceau in enumerate(morceaux):
        precedent = morceaux[rang - 1] if rang else ""
        suivant = morceaux[rang + 1] if rang + 1 < len(morceaux) else ""
        apres_suivant = morceaux[rang + 2] if rang + 2 < len(morceaux) else ""
        if len(morceau) > 1:
            probleme = probleme_grapheme(morceau, precedent, repertoire)
            if probleme:
                problemes.append(probleme)
        else:
            problemes += problemes_lettre(morceau, precedent, suivant, apres_suivant, repertoire)
    return problemes


def textes_a_lire(etape):
    """Ce que les élèves lisent dans une étape : syllabes, mots, mots à écrire (avec leur sorte)."""
    textes = [("syllabe", syllabe) for ligne in (etape.get("syl") or []) for syllabe in ligne.split()]
    textes += [("mot", mot) for mot in (etape.get("mots") or [])]
    textes += [("à écrire", mot) for mot in (etape.get("code") or [])]
    return textes


def main():
    """Affiche les problèmes de toutes les étapes (les syllabes générées sont contrôlées par construire.py)."""
    total = 0
    for rang, etape in enumerate(ETAPES):
        if etape["kind"] == "exc":
            continue  # cas particuliers : des mots qui ne suivent pas les règles, appris comme tels
        repertoire = repertoire_jusqua(rang)
        for sorte, texte in textes_a_lire(etape):
            for mot in texte.split():
                problemes = problemes_de_lecture(mot, repertoire)
                if problemes:
                    total += 1
                    print(f"{etape['id']:<10} {sorte:<9} {mot:<16} {', '.join(sorted(set(problemes)))}")
    print("TOTAL", total)


if __name__ == "__main__":
    main()
