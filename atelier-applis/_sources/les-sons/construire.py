#!/usr/bin/env python3
"""Construit l'appli « Les sons » : une seule page les-sons/index.html, autonome (canevas commun des applis, styles,
script, données, images et polices intégrés), pour qu'elle marche aussi bien dans Glacis que copiée seule.

    python3 _sources/les-sons/construire.py            # écrit les-sons/index.html et les-sons/licences/
    python3 _sources/les-sons/construire.py --verifier # échoue si la page n'est pas à jour

Ce que fait la construction :
  1. lit les étapes de donnees_sons.py (une étape = un son, dans l'ordre de la progression de la classe) ;
  2. complète les syllabes des consonnes simples (générées à partir des sons déjà vus) ;
  3. CONTRÔLE la décodabilité de tout ce que les élèves lisent (syllabes, mots, mots à écrire) avec decodage.py :
     la construction s'arrête au moindre mot non décodable ;
  4. prépare chaque texte en morceaux colorés (graphème étudié, lettres muettes) pour que le script n'ait qu'à afficher ;
  5. range le tout dans la page avec les images (WebP du dossier images/) et les polices.
La construction est reproductible : mêmes sources, même page.
"""

import base64
import difflib
import json
import pathlib
import random
import re
import sys

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
APPLI = RACINE / "les-sons"
CANEVAS = RACINE / "_canevas"
sys.path.insert(0, str(ICI))
from donnees_sons import ETAPES, PERIODES  # noqa: E402
from decodage import problemes_de_lecture, repertoire_jusqua  # noqa: E402
from images import nom_fichier  # noqa: E402
from images_mots import IMAGES  # noqa: E402


def lire(chemin):
    return chemin.read_text(encoding="utf-8")


# ---------------------------------------------------------------- écriture des sons pour les élèves
# Les signes de l'alphabet phonétique ne sont pas dans la police de lecture : on écrit les sons comme en classe.
SON_ECRIT = {
    "a": "a",
    "i": "i",
    "o": "o",
    "y": "u",
    "ə": "e",
    "e": "é",
    "ɛ": "è",
    "l": "l",
    "f": "f",
    "ʃ": "ch",
    "s": "s",
    "m": "m",
    "ʁ": "r",
    "n": "n",
    "v": "v",
    "ʒ": "j",
    "z": "z",
    "p": "p",
    "t": "t",
    "k": "k",
    "b": "b",
    "d": "d",
    "g": "g",
    "u": "ou",
    "ɔ̃": "on",
    "wa": "oi",
    "ɑ̃": "an",
    "ɛ̃": "in",
    "wɛ̃": "oin",
    "ø": "eu",
    "œ": "eu",
    "ɲ": "gn",
    "ɥi": "ui",
    "jɛ̃": "ien",
    "j": "ill",
    "si": "si",
    "ks": "ks",
    "gz": "gz",
    "w": "ou",
    "œ̃": "un",
}


def son_ecrit(api):
    """« [ʃ] » → « [ch] » ; « [ø] [œ] » → « [eu] » (sans doublon)."""
    vus = []
    for signe in re.findall(r"\[([^\]]+)\]", api or ""):
        ecrit = SON_ECRIT[signe]
        if ecrit not in vus:
            vus.append(ecrit)
    return " ".join(f"[{ecrit}]" for ecrit in vus)


# ---------------------------------------------------------------- morceaux colorés
def morceaux(mot, motif):
    """« cha{t} » → [["ch","h"],["a","n"],["t","m"]] : h = graphème étudié, m = lettre muette, n = normal.
    [x] force le graphème coloré ; sinon le motif de l'étape colore ce qu'il trouve (hors lettres muettes)."""
    lettres, marques, marque = [], [], ""
    for caractere in mot:
        if caractere in "{}[]":
            marque = {"{": "m", "[": "f"}.get(caractere, "")
            continue
        lettres.append(caractere)
        marques.append(marque)
    texte = "".join(lettres)
    styles = ["m" if marque == "m" else "n" for marque in marques]
    if "f" in marques:
        styles = ["h" if marque == "f" else style for marque, style in zip(marques, styles)]
    elif motif:
        for trouve in re.finditer(motif, texte.lower()):
            for i in range(trouve.start(), trouve.end()):
                if styles[i] == "n":
                    styles[i] = "h"
    sortie = []
    for lettre, style in zip(texte, styles):
        if sortie and sortie[-1][1] == style:
            sortie[-1][0] += lettre
        else:
            sortie.append([lettre, style])
    return sortie


def sans_marques(mot):
    """Le mot sans ses marques d'écriture ({ } et [ ])."""
    return re.sub(r"[\[\]{}]", "", mot)


# ---------------------------------------------------------------- syllabes générées (consonnes simples)
VOYELLES = ["a", "i", "o", "u", "é", "e", "è"]
ORDRE_CONSONNES = ["l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g"]


def voyelles_apres(consonne, repertoire):
    """Les voyelles déjà étudiées qui gardent le son de la consonne (c et g restent durs devant a, o, u seulement)."""
    dures = lambda voyelle: not (consonne in ("c", "g") and voyelle in ("i", "e", "é", "è"))
    return [voyelle for voyelle in VOYELLES if voyelle in repertoire and dures(voyelle)]


def mots_inventes(consonne, connues, repertoire, hasard):
    """Cinq mots inventés à deux syllabes, la consonne du jour avec une consonne déjà vue, tous décodables."""
    inventes, essais = [], 0
    while len(inventes) < 5 and essais < 500 and connues:
        essais += 1
        autre = hasard.choice(connues)
        premiere, seconde = (consonne, autre) if len(inventes) % 2 == 0 else (autre, consonne)
        if seconde == "s":
            continue
        mot = premiere + hasard.choice(voyelles_apres(premiere, repertoire))
        mot += seconde + hasard.choice(voyelles_apres(seconde, repertoire))
        if mot not in inventes and not problemes_de_lecture(mot, repertoire):
            inventes.append(mot)
    return inventes


def syllabes_auto(rang):
    """Trois lignes : consonne + voyelle, voyelle + consonne (ou syllabes à deux voyelles), puis mots inventés à deux
    syllabes avec une consonne déjà vue. Tout est contrôlé décodable."""
    etape = ETAPES[rang]
    consonne, repertoire = etape["graphs"][0], repertoire_jusqua(rang)
    hasard = random.Random("syl" + etape["id"])
    connues = [autre for autre in ORDRE_CONSONNES if autre in repertoire and autre != consonne]
    directes = [consonne + voyelle for voyelle in voyelles_apres(consonne, repertoire)]
    hasard.shuffle(directes)
    if consonne not in ("m", "n", "j", "h"):
        inverses = [voyelle + consonne for voyelle in ["a", "i", "o", "u", "é", "è"] if voyelle in repertoire]
        hasard.shuffle(inverses)
    else:
        inverses = [consonne + voyelle for voyelle in voyelles_apres(consonne, repertoire)]
        hasard.shuffle(inverses)
        inverses = inverses[:4] + [avant + consonne + apres for avant, apres in (("a", "i"), ("o", "a"), ("i", "u"))]
    inventes = mots_inventes(consonne, connues, repertoire, hasard)
    return ["  ".join(directes), "  ".join(inverses)] + (["  ".join(inventes)] if inventes else [])


# ---------------------------------------------------------------- découpage en graphèmes (« je fusionne »)
GRAPHEMES = [
    "eau",
    "ain",
    "ein",
    "oin",
    "ill",
    "œu",
    "ou",
    "oi",
    "au",
    "ai",
    "ei",
    "eu",
    "ch",
    "gn",
    "ph",
    "qu",
    "an",
    "am",
    "en",
    "em",
    "on",
    "om",
    "in",
    "im",
    "un",
    "um",
    "yn",
    "ym",
]
NASALES = ("an", "am", "en", "em", "on", "om", "in", "im", "un", "um")


def graphemes_de(syllabe):
    """Découpe une syllabe en graphèmes (« chou » → ch + ou) ; une nasale suivie d'une voyelle ne compte pas (« ami »)."""
    sortie, position = [], 0
    while position < len(syllabe):
        for grapheme in GRAPHEMES:
            fin = position + len(grapheme)
            if not syllabe.startswith(grapheme, position):
                continue
            if grapheme not in NASALES or fin == len(syllabe) or syllabe[fin] not in "aeiouyéèê":
                sortie.append(grapheme)
                position = fin
                break
        else:
            sortie.append(syllabe[position])
            position += 1
    return sortie


def ecarts(premier, second):
    """Deux mots presque pareils : la partie qui change est notée [ ] dans chacun (« pain », « bain » → [p]ain, [b]ain)."""
    marque_premier, marque_second = "", ""
    comparaison = difflib.SequenceMatcher(None, premier, second).get_opcodes()
    for operation, debut1, fin1, debut2, fin2 in comparaison:
        if operation == "equal":
            marque_premier += premier[debut1:fin1]
            marque_second += second[debut2:fin2]
        else:
            marque_premier += f"[{premier[debut1:fin1]}]" if fin1 > debut1 else ""
            marque_second += f"[{second[debut2:fin2]}]" if fin2 > debut2 else ""
    return marque_premier, marque_second


SANS_FUSION = ("ti", "y", "x", "ss", "el", "ette")


# ---------------------------------------------------------------- couleur et image de chaque son
# Une couleur par son, lisible en texte sur le papier de l'appli comme sur l'imprimante (contraste ≥ 4,5) ; deux sons
# voisins n'ont jamais la même. Les révisions sont toutes en miel foncé.
COULEURS = [
    "#2f6db5",
    "#c0392b",
    "#1e8051",
    "#7b4bb7",
    "#a85400",
    "#0e7383",
    "#b0306a",
    "#56701a",
    "#8a4a2b",
    "#3a4fc4",
]
COULEUR_REVISION = "#946200"


def couleur_du_son(rang):
    """La couleur de l'étape de ce rang : la suivante de la palette pour un son, le miel pour une révision."""
    if ETAPES[rang]["kind"] == "rev":
        return COULEUR_REVISION
    sons_avant = sum(1 for etape in ETAPES[:rang] if etape["kind"] != "rev")
    return COULEURS[sons_avant % len(COULEURS)]


def illustre(etape, mot):
    """Vérifie qu'un mot à illustrer a une image validée (images_mots.py) ; arrête la construction sinon."""
    if mot not in IMAGES:
        sys.exit(f"{etape['id']} : pas d'image validée pour « {mot} » (images_mots.py)")
    return mot


# ---------------------------------------------------------------- une étape prête à afficher
def controler(etape, sorte, textes, repertoire):
    """Arrête la construction si un texte à lire n'est pas décodable avec les sons déjà étudiés (sauf l'étape des cas
    particuliers, dont les mots ne suivent justement pas les règles)."""
    if etape["kind"] == "exc":
        return
    for texte in textes:
        for mot in texte.split():
            problemes = problemes_de_lecture(mot, repertoire)
            if problemes:
                sys.exit(f"{etape['id']} : {sorte} « {mot} » non décodable ({', '.join(problemes)})")


def activites_ecoute(etape, motif, image):
    """J'entends ?, Où est le son ?, Quel son ?, Pareil ou pas pareil ? (mots dits par l'adulte : pas de contrôle)."""
    preparees = {}
    if etape.get("ecoute"):
        preparees["ecoute"] = [
            {"mot": morceaux(mot, motif if oui else None), "image": image(mot), "oui": bool(oui)}
            for mot, oui in etape["ecoute"]
        ]
    if etape.get("ou"):
        preparees["ou"] = [
            {
                "mot": mot,
                "image": image(mot),
                "syl": [morceaux(syllabe, motif) for syllabe in syllabes.split()],
                "rang": rang,
            }
            for mot, syllabes, rang in etape["ou"]
        ]
    if etape.get("tri"):
        etiquettes, liste = etape["tri"]
        preparees["tri"] = {
            "etiquettes": etiquettes,
            "liste": [{"mot": mot, "image": image(mot), "son": son} for mot, son in liste],
        }
    if etape.get("paires"):
        preparees["paires"] = []
        for premier, second in etape["paires"]:
            marque1, marque2 = ecarts(premier, second)
            preparees["paires"].append(
                [
                    {"mot": morceaux(marque1, None), "image": image(premier)},
                    {"mot": morceaux(marque2, None), "image": image(second)},
                ]
            )
    return preparees


def activites_decouverte(etape, motif):
    """Je retiens (règle et exemples) et La lettre (suite de lettres où chercher celles du jour)."""
    preparees = {}
    if etape.get("regle"):
        texte, exemples = etape["regle"]
        lecture = lambda droite: [[son_ecrit(droite), "n"]] if droite.startswith("[") else morceaux(droite, None)
        preparees["regle"] = {
            "texte": texte,
            "exemples": [[morceaux(gauche, motif), lecture(droite)] for gauche, droite in exemples],
        }
    if etape.get("lettres"):
        minuscules, capitales, autres = etape["lettres"]
        hasard, cibles = random.Random(etape["id"]), list(minuscules) + list(capitales)
        suite = [hasard.choice(cibles) for _ in range(6)] + [hasard.choice(autres) for _ in range(10)]
        hasard.shuffle(suite)
        preparees["lettres"] = [{"lettre": lettre, "cible": lettre in cibles} for lettre in suite]
    return preparees


def activites_lecture(etape, rang, motif, image):
    """Je fusionne, syllabes, mots, mots à écrire : tout est contrôlé décodable avant d'être rangé dans la page."""
    preparees, repertoire = {}, repertoire_jusqua(rang)
    lignes = etape.get("syl")
    if lignes is None and etape["kind"] == "cons":
        lignes = syllabes_auto(rang)
    if lignes:
        controler(etape, "syllabe", lignes, repertoire)
        preparees["syl"] = [[morceaux(syllabe, motif) for syllabe in ligne.split()] for ligne in lignes]
        if etape["kind"] not in ("voy", "muet", "rev") and etape["id"] not in SANS_FUSION:
            jetons = [syllabe for syllabe in lignes[0].split() if len(graphemes_de(sans_marques(syllabe))) >= 2][:4]
            if len(jetons) >= 2:
                preparees["fusion"] = [
                    {
                        "parts": [
                            [part, bool(motif and re.fullmatch(motif, part))]
                            for part in graphemes_de(sans_marques(jeton))
                        ],
                        "resultat": morceaux(jeton, motif),
                    }
                    for jeton in jetons
                ]
    if etape.get("mots"):
        controler(etape, "mot", etape["mots"], repertoire)
        preparees["mots"] = [morceaux(mot, motif) for mot in etape["mots"]]
    if etape.get("code") and len(etape["code"]) >= 2:
        controler(etape, "mot à écrire", etape["code"], repertoire)
        preparees["code"] = [{"mot": morceaux(mot, None), "image": image(sans_marques(mot))} for mot in etape["code"]]
    return preparees


def preparer(rang, images):
    """Une étape telle que le script l'affiche : champs fixes, puis chaque activité, textes déjà colorés."""
    etape = ETAPES[rang]
    motif = None if etape["kind"] == "rev" or etape["motif"] == r"(?!)" else etape["motif"]
    image = lambda mot: images.setdefault(IMAGES[illustre(etape, mot)], nom_fichier(IMAGES[mot]))
    son = "muet" if etape["son"] == "muet" else son_ecrit(etape["son"])
    preparee = {
        "id": etape["id"],
        "per": etape["per"],
        "titre": etape["titre"],
        "graphs": etape["graphs"],
        "type": etape["kind"],
        "son": son,
        "chant": etape["chant"],
        "cible": son_ecrit(etape.get("cible")) or son,
        "couleur": couleur_du_son(rang),
    }
    if etape.get("repere"):
        preparee["repere"] = {"mot": morceaux(etape["repere"], motif), "image": image(etape["repere"])}
    if etape.get("phrase"):
        preparee["phrase"] = morceaux(etape["phrase"], motif)
    preparee.update(activites_decouverte(etape, motif))
    preparee.update(activites_ecoute(etape, motif, image))
    preparee.update(activites_lecture(etape, rang, motif, image))
    return preparee


def donnees():
    """Toutes les étapes préparées, et les images qu'elles citent (WebP en base64)."""
    images = {}
    etapes = [preparer(rang, images) for rang in range(len(ETAPES))]
    fichiers = {}
    for nom in sorted(images.values()):
        chemin = ICI / "images" / nom
        if not chemin.exists():
            sys.exit(f"image manquante : {nom} (lancer images.py)")
        fichiers[nom] = "data:image/webp;base64," + base64.b64encode(chemin.read_bytes()).decode("ascii")
    return {"periodes": PERIODES, "etapes": etapes}, fichiers


def images_en_lignes(images):
    """Les illustrations sous forme d'un objet JavaScript dont chaque adresse « data: » est coupée en lignes de 100
    caractères : aucune ligne de la page n'est démesurée, donc lisible dans un éditeur. Les retours à la ligne sont ôtés
    par le script de l'appli (sons.js) avant de poser l'image."""
    lignes = []
    for nom, adresse in sorted(images.items()):
        morceaux = [adresse[i : i + 100] for i in range(0, len(adresse), 100)]
        lignes.append(f'{json.dumps(nom)}: `' + "\n".join(morceaux) + "`")
    return "{\n" + ",\n".join(lignes) + "\n}"


# les fichiers du script de l'appli, dans l'ordre où ils sont posés dans la page : ils forment UN seul script
PARTIES = ["sons.js", "sons-rendus.js", "sons-affichage.js", "sons-commandes.js"]


def script_de_appli():
    """Le script de l'appli : ses fichiers, mis bout à bout dans une fonction immédiate (un nom écrit dans l'un est connu
    des autres, et rien ne sort de la page)."""
    corps = "\n".join(lire(ICI / nom).strip() for nom in PARTIES)
    return '(() => {\n"use strict";\n' + corps + "\n})();"


def construire():
    """La page entière : modèle page.html rempli avec le canevas, les styles, le script, les données et les polices."""
    fiche = json.loads(lire(APPLI / "appli.json"))
    css = lire(ICI / "sons.css")
    for poids in ("400", "700"):
        css = css.replace(
            f"@@LECTURE{poids}@@",
            base64.b64encode((CANEVAS / "polices" / f"glacis-lecture-{poids}.woff2").read_bytes()).decode("ascii"),
        )
    css = css.replace(
        "@@MARELLE@@", base64.b64encode((ICI / "polices" / "Marelle-Regular.woff").read_bytes()).decode("ascii")
    )
    icone = (
        lire(APPLI / "icone.svg")
        .strip()
        .replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg aria-hidden="true"', 1)
    )
    data, images = donnees()
    morceaux_page = {
        "VERSION": fiche["version"],
        "CANEVASCSS": lire(CANEVAS / "canevas.css").strip(),
        "CSS": css.strip(),
        "ICONE": icone,
        "CANEVASJS": lire(CANEVAS / "canevas.js").strip(),
        "APPLI": script_de_appli(),
        "DONNEES": json.dumps(data, ensure_ascii=False, separators=(",", ":")),
        "IMAGES": images_en_lignes(images),
    }
    for cle in ("CANEVASJS", "APPLI", "DONNEES", "IMAGES"):
        if re.search(r"</script", morceaux_page[cle], re.I):
            sys.exit(f"{cle} contient « </script » : la page serait coupée.")
    page = re.sub(r"@@([A-Z0-9]+)@@", lambda marqueur: morceaux_page[marqueur.group(1)], lire(ICI / "page.html"))
    if re.findall(r"@@[A-Z0-9]+@@", page):
        sys.exit("Marqueurs non remplacés")
    if re.search(r"speechSynthesis", page):
        sys.exit("Aucune voix de synthèse dans les applis.")
    return page


LICENCES = {
    "GPL-3.0.txt": RACINE / "_sources" / "echecs" / "licences" / "GPL-3.0.txt",
    "Glacis-Lecture-OFL.txt": CANEVAS / "polices" / "LICENCE-Glacis-Lecture.txt",
    "Glacis-Lecture-FONTLOG.txt": CANEVAS / "polices" / "FONTLOG-Glacis-Lecture.txt",
    "Marelle-OFL.txt": ICI / "polices" / "LICENCE-Marelle.txt",
    "Noto-Emoji-Apache-2.0.txt": ICI / "licences" / "Noto-Emoji-Apache-2.0.txt",
    "Noto-Emoji-LISEZ-MOI.txt": ICI / "licences" / "Noto-Emoji-LISEZ-MOI.txt",
}


def main():
    """Écrit la page et ses licences, ou vérifie qu'elles sont à jour (--verifier)."""
    page = construire()
    cible, dossier = APPLI / "index.html", APPLI / "licences"
    licences = {nom: lire(source) for nom, source in LICENCES.items()}
    if "--verifier" in sys.argv:
        a_jour = (
            cible.exists()
            and lire(cible) == page
            and dossier.is_dir()
            and sorted(fichier.name for fichier in dossier.iterdir()) == sorted(licences)
        )
        a_jour = a_jour and all(lire(dossier / nom) == texte for nom, texte in licences.items())
        print(
            "les-sons/index.html à jour" if a_jour else "les-sons/index.html n'est PAS à jour : relancer construire.py"
        )
        sys.exit(0 if a_jour else 1)
    cible.write_text(page, encoding="utf-8", newline="\n")
    dossier.mkdir(exist_ok=True)
    for vieux in dossier.iterdir():
        if vieux.name not in licences:
            vieux.unlink()
    for nom, texte in licences.items():
        (dossier / nom).write_text(texte, encoding="utf-8", newline="\n")
    print(
        f"les-sons/index.html écrit ({len(page.encode('utf-8')) // 1024} Ko, version {json.loads(lire(APPLI / 'appli.json'))['version']}, "
        f"{len(ETAPES)} étapes, décodabilité contrôlée)"
    )


if __name__ == "__main__":
    main()
