"""Découper une grande feuille de style en morceaux, sans rien changer à l'apparence (docs/DECOUPER_UNE_FEUILLE.md).

Chaque morceau prend une suite de lignes de la feuille, dans l'ordre, et prend sa place dans build/modules.txt, juste
après la feuille d'origine : la page reçoit les mêmes règles dans le même ordre, donc la cascade ne change pas. Seul
un commentaire d'en-tête est ajouté à chaque nouveau morceau.

    python3 build/decouper-feuille.py --voir PLAN      dit ce qui serait fait, sans rien écrire
    python3 build/decouper-feuille.py PLAN             découpe, après les preuves

Le plan (« # » : commentaire) :
    feuille styles/base.css
    1     styles/base.css            (la feuille d'origine garde le début : elle doit commencer à la ligne 1)
    108   entete/entete-socle.css    En-tête : date, boutons, registre
    495   coeur/barre-laterale.css   Barre latérale
Chaque ligne : la première ligne du morceau, son chemin (relatif à src/, un fichier qui n'existe pas encore), puis sa
description (elle devient le début de son commentaire d'en-tête). Un morceau va jusqu'à la ligne avant le suivant.

Preuves, sinon rien n'est écrit :
1. chaque coupure tombe entre deux règles (hors de toute accolade et de tout commentaire) ;
2. les morceaux mis bout à bout, sans leur en-tête, redonnent la feuille d'origine, octet pour octet ;
3. les styles de toute la page (toutes les feuilles de build/modules.txt, dans l'ordre, sans les commentaires ni les
   lignes vides) sont identiques avant et après.

Les plafonds des contrôles (build/cliquets-autorises.txt, build/valeurs-autorisees.txt, build/noms-autorises.txt)
de la feuille d'origine se répartissent entre les morceaux : chacun reçoit ce qu'il contient (règle du
6 décembre 2026). La somme reste la même, sauf pour une mesure comptée une fois par fichier (les noms courts du HTML) :
l'outil dit alors de combien elle monte.
"""

import re
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SRC = RACINE / "src"
MODULES = RACINE / "build" / "modules.txt"
sys.path.insert(0, str(RACINE / "build"))
import cliquets  # noqa: E402  (les mesures des cliquets : !important, z-index, boutons)
import valeurs  # noqa: E402  (les couleurs et rayons écrits en dur)

LISTE_CLIQUETS = RACINE / "build" / "cliquets-autorises.txt"
LISTE_VALEURS = RACINE / "build" / "valeurs-autorisees.txt"
LISTE_NOMS = RACINE / "build" / "noms-autorises.txt"


def lire_plan(chemin):
    """Le plan : (la feuille à découper, [(première ligne, chemin du morceau, description)])."""
    feuille, morceaux = None, []
    for numero, brute in enumerate(Path(chemin).read_text(encoding="utf-8").splitlines(), 1):
        ligne = brute.split("#", 1)[0].strip() if not brute.lstrip().startswith("#") else ""
        if not ligne:
            continue
        if ligne.startswith("feuille "):
            feuille = ligne.split()[1]
            continue
        mots = ligne.split(None, 2)
        if len(mots) < 2 or not mots[0].isdigit():
            raise SystemExit(f"Refusé : plan, ligne {numero} : « {brute} » ne se comprend pas")
        morceaux.append((int(mots[0]), mots[1], mots[2] if len(mots) > 2 else ""))
    if not feuille or not morceaux or morceaux[0][:2] != (1, feuille):
        raise SystemExit("Refusé : le plan commence par « feuille X », puis « 1 X » (la feuille garde son début)")
    return feuille, morceaux


def coupures_sures(texte):
    """Les numéros de ligne où une coupure tombe entre deux règles : ni dans une accolade, ni dans un commentaire."""
    sures, profondeur, i, ligne = {1}, 0, 0, 1
    while i < len(texte):
        if texte.startswith("/*", i):
            fin = texte.find("*/", i + 2)
            fin = len(texte) if fin < 0 else fin + 2
            ligne += texte.count("\n", i, fin)
            i = fin
            continue
        caractere = texte[i]
        if caractere in "\"'":
            fin = texte.find(caractere, i + 1)
            i = len(texte) if fin < 0 else fin + 1
            continue
        profondeur += {"{": 1, "}": -1}.get(caractere, 0)
        if caractere == "\n":
            ligne += 1
            if profondeur == 0:
                sures.add(ligne)
        i += 1
    return sures


def en_tete(description, feuille):
    """Le commentaire d'en-tête d'un nouveau morceau : ce qu'il contient, et pourquoi il est lu à cette place."""
    return (
        f"/* {description.rstrip('.')}.\n"
        f"   Morceau de {feuille}, lu juste après elle dans build/modules.txt (tôt dans l'ordre des feuilles) : les\n"
        "   feuilles écrites plus loin le complètent. Le déplacer change la cascade : comparer les captures. */\n"
    )


def morceaux_du_texte(texte, feuille, morceaux):
    """{chemin: (texte du morceau sans en-tête, texte écrit)} : chaque morceau va jusqu'à la ligne avant le suivant."""
    lignes = texte.splitlines(keepends=True)
    sures = coupures_sures(texte)
    resultat = {}
    for rang, (debut, chemin, description) in enumerate(morceaux):
        fin = morceaux[rang + 1][0] if rang + 1 < len(morceaux) else len(lignes) + 1
        if debut not in sures:
            raise SystemExit(f"Refusé : la ligne {debut} n'est pas entre deux règles (accolade ou commentaire ouvert)")
        if fin <= debut:
            raise SystemExit(f"Refusé : les lignes du plan doivent croître ({debut}, puis {fin})")
        if chemin in resultat or (chemin != feuille and (SRC / chemin).exists()):
            raise SystemExit(f"Refusé : {chemin} existe déjà (un morceau est un fichier nouveau)")
        corps = "".join(lignes[debut - 1 : fin - 1])
        resultat[chemin] = (corps, corps if chemin == feuille else en_tete(description, feuille) + corps)
    return resultat


def ordre_des_modules(texte_modules, feuille, chemins):
    """build/modules.txt où la ligne de la feuille est suivie de ses morceaux, dans l'ordre."""
    lignes = texte_modules.splitlines()
    if lignes.count(feuille) != 1:
        raise SystemExit(f"Refusé : {feuille} doit figurer une fois dans build/modules.txt")
    rang = lignes.index(feuille)
    nouveaux = [chemin for chemin in chemins if chemin != feuille]
    return "\n".join(lignes[: rang + 1] + nouveaux + lignes[rang + 1 :]) + "\n"


def styles_de_la_page(texte_modules, textes):
    """Toutes les feuilles de la page, dans l'ordre de build/modules.txt, sans leurs commentaires ni lignes vides."""
    feuilles = [ligne.strip() for ligne in texte_modules.splitlines() if ligne.strip().endswith(".css")]
    tout = "".join(textes.get(nom) or (SRC / nom).read_text(encoding="utf-8") for nom in feuilles)
    # sans commentaires ni lignes vides : l'en-tête ajouté à un morceau ne compte pas
    return re.sub(r"\n\s*\n", "\n", re.sub(r"/\*.*?\*/", "", tout, flags=re.S))


def mesures_des_noms(chemin):
    """{mesure: nombre} des contrôles de noms et de commentaires d'une feuille (node build/noms.mjs --module)."""
    sortie = subprocess.run(
        ["node", "build/noms.mjs", "--module", chemin], cwd=RACINE, capture_output=True, text=True
    ).stdout
    return {mesure: int(nombre) for mesure, nombre in re.findall(r"^([a-z-]+) : (\d+)", sortie, re.M)}


def repartir(liste, feuille, nouvelles_lignes, nom_de_mesure):
    """Remplace, dans une liste de plafonds, les lignes de la feuille par celles des morceaux."""
    texte = liste.read_text(encoding="utf-8").splitlines()
    entete = [ligne for ligne in texte if ligne.startswith("#") or not ligne.strip()]
    gardees = [
        ligne
        for ligne in texte
        if ligne.strip()
        and not ligne.startswith("#")
        and not re.match(rf"^{re.escape(feuille)} {nom_de_mesure}", ligne)
    ]
    liste.write_text("\n".join(entete + sorted(gardees + nouvelles_lignes)) + "\n", encoding="utf-8")


def plafonds_repartis(feuille, textes):
    """Calcule, pour chaque liste de plafonds, les lignes des morceaux ; avertit si une somme dépasse l'ancien plafond."""
    anciens_cliquets = cliquets.lire(LISTE_CLIQUETS)
    anciens_valeurs = valeurs.lire(LISTE_VALEURS)
    lignes_cliquets, lignes_valeurs, sommes = [], [], {}
    for chemin, texte in textes.items():
        for mesure, nombre in sorted(cliquets.compter(chemin, texte).items()):
            sommes[mesure] = sommes.get(mesure, 0) + nombre
            if nombre:
                lignes_cliquets.append(f"{chemin} {mesure} {nombre}")
        couleurs, rayons = valeurs.compter(texte)
        sommes["couleurs"] = sommes.get("couleurs", 0) + couleurs
        sommes["rayons"] = sommes.get("rayons", 0) + rayons
        if couleurs or rayons:
            lignes_valeurs.append(f"{chemin} {couleurs} {rayons}")
    for mesure in ("important", "plan", "bouton"):
        if sommes.get(mesure, 0) > anciens_cliquets.get((feuille, mesure), 0):
            raise SystemExit(f"Refusé : {mesure} des morceaux ({sommes[mesure]}) au-delà du plafond de {feuille}")
    couleurs_permises, rayons_permis = anciens_valeurs.get(feuille, (0, 0))
    if sommes["couleurs"] > couleurs_permises or sommes["rayons"] > rayons_permis:
        raise SystemExit(f"Refusé : couleurs ou rayons des morceaux au-delà du plafond de {feuille}")
    return lignes_cliquets, lignes_valeurs


def ecrire(feuille, morceaux, textes, texte_modules):
    """Écrit les morceaux, l'ordre des modules et les plafonds répartis ; dit de combien montent les noms courts."""
    lignes_cliquets, lignes_valeurs = plafonds_repartis(
        feuille, {chemin: ecrit for chemin, (_, ecrit) in textes.items()}
    )
    avant = sum(
        int(ligne.split()[2])
        for ligne in LISTE_NOMS.read_text(encoding="utf-8").splitlines()
        if ligne.startswith(f"{feuille} nom-html-court ")
    )
    for chemin, (_, texte) in textes.items():
        (SRC / chemin).parent.mkdir(parents=True, exist_ok=True)
        (SRC / chemin).write_text(texte, encoding="utf-8")
    MODULES.write_text(texte_modules, encoding="utf-8")
    repartir(LISTE_CLIQUETS, feuille, lignes_cliquets, r"(important|plan|bouton) ")
    repartir(LISTE_VALEURS, feuille, lignes_valeurs, r"\d")
    mesures = {chemin: mesures_des_noms(chemin) for chemin in textes}
    lignes_noms = [
        f"{chemin} {mesure} {nombre}" for chemin, liste in mesures.items() for mesure, nombre in liste.items() if nombre
    ]
    repartir(LISTE_NOMS, feuille, lignes_noms, "")
    apres = sum(liste.get("nom-html-court", 0) for liste in mesures.values())
    print(f"Écrit : {len(textes)} feuilles. Noms courts du HTML : {avant} → {apres} (comptés par fichier).")
    print("Ensuite : trier les listes de plafonds (python3 build/construire.py), docs/reference/MODULES.md, captures.")


def principal():
    """Lit la commande, prouve, puis écrit (ou montre seulement)."""
    arguments = [argument for argument in sys.argv[1:] if argument != "--voir"]
    if len(arguments) != 1:
        raise SystemExit("usage : python3 build/decouper-feuille.py [--voir] PLAN")
    feuille, morceaux = lire_plan(arguments[0])
    texte = (SRC / feuille).read_text(encoding="utf-8")
    textes = morceaux_du_texte(texte, feuille, morceaux)
    # preuve 2 : les morceaux bout à bout redonnent la feuille
    if "".join(corps for corps, _ in textes.values()) != texte:
        raise SystemExit("Refusé : les morceaux ne redonnent pas la feuille d'origine")
    # preuve 3 : les styles de la page, sans commentaires, sont identiques
    texte_modules = MODULES.read_text(encoding="utf-8")
    nouvel_ordre = ordre_des_modules(texte_modules, feuille, list(textes))
    if styles_de_la_page(texte_modules, {}) != styles_de_la_page(
        nouvel_ordre, {chemin: ecrit for chemin, (_, ecrit) in textes.items()}
    ):
        raise SystemExit("Refusé : les styles de la page ne seraient plus identiques")
    for chemin, (corps, _) in textes.items():
        print(f"{chemin:45} {corps.count(chr(10)):5} lignes")
    print("Preuves : coupures entre deux règles, morceaux bout à bout identiques, styles de la page identiques.")
    if "--voir" in sys.argv:
        return print("(rien n'est écrit)")
    ecrire(feuille, morceaux, textes, nouvel_ordre)


if __name__ == "__main__":
    principal()
