"""Ce que Glacis écrit et que les gestes de l'élève témoin ne montrent pas (tests/eleve_temoin.py) : chaque donnée est
classée, chaque écriture d'un prénom est jouée, et chaque champ écrit est connu.

Une donnée peut gagner un champ qui garde un prénom sans qu'aucun geste ne le remplisse. tests/ecritures.mjs lit donc dans
le programme les champs que posent les fonctions qui écrivent ; tests/eleve-temoin-champs.json garde ceux qu'on a déjà regardés.
Un champ neuf fait échouer l'essai une fois : le temps de se demander s'il peut porter un prénom."""

import json, pathlib, subprocess

import carte
from carte_des_fonctions import fonction_a_cette_place, nommer_les_fonctions
from commun import RACINE, verifier
from lieux_des_prenoms import HISTORIQUE, REGLAGE, SANS_PRENOM, porte_un_prenom

CHAMPS = pathlib.Path(__file__).resolve().parent / "eleve-temoin-champs.json"
EXPLICATION = (
    "Les champs que Glacis écrit dans chaque donnée, et les fonctions qui écrivent un fichier directement. Un nom absent "
    "d'ici fait échouer tests/eleve_temoin.py : s'il peut porter un prénom, déclarer son lieu (tests/lieux_des_prenoms.py) et "
    "jouer le geste qui l'écrit ; puis « python3 tests/eleve_temoin.py --champs » l'ajoute."
)


def lire_le_programme():
    """Le relevé de tests/ecritures.mjs."""
    commande = ["node", "tests/ecritures.mjs"]
    return json.loads(
        subprocess.run(commande, cwd=RACINE, capture_output=True, text=True, encoding="utf-8", check=True).stdout
    )


def verifier_le_classement(programme):
    """Chaque donnée que Glacis écrit est rangée : elle porte un prénom (LIEUX) ou n'en a pas de raison (SANS_PRENOM)."""
    ecrites = {ecriture["donnee"] for ecriture in programme["ecritures"]} | set(programme["fichiers"])
    for donnee in sorted(ecrites - {"prefs", "jour:"}):
        verifier(
            bool(porte_un_prenom(donnee)) != (donnee in SANS_PRENOM),
            f"la donnée « {donnee} » garde-t-elle un prénom ? Le dire dans tests/lieux_des_prenoms.py",
        )
    verifier(SANS_PRENOM <= ecrites, f"données qui n'existent plus dans SANS_PRENOM : {sorted(SANS_PRENOM - ecrites)}")


def verifier_les_champs(programme):
    """Aucun champ neuf dans une donnée, aucune fonction neuve qui pose un champ au nom d'élève ou qui écrit un fichier sans
    passer par une donnée. Une ligne par donnée : elle se lit d'un coup."""
    connus = json.loads(CHAMPS.read_text(encoding="utf-8"))
    suite = "Voir docs/TESTS.md § 1 undecies, puis python3 tests/eleve_temoin.py --champs"
    for donnee, champs in programme["champs"].items():
        neufs = sorted(set(champs) - set(connus["champs"].get(donnee, "").split()))
        fonctions = ", ".join(sorted({champs[champ] for champ in neufs}))
        verifier(
            not neufs,
            f"dans « {donnee} », champs neufs : {', '.join(neufs)} ({fonctions}). Peuvent-ils porter un prénom ? {suite}",
        )
    for cle, titre in (
        ("possibles", "champ qui dit souvent un élève, posé par une nouvelle fonction :"),
        ("directes", "fichier écrit directement par"),
    ):
        neuves = sorted(set(programme[cle]) - set(connus[cle]))
        verifier(not neuves, f"{titre} {' ; '.join(neuves)}. Un prénom peut-il s'y écrire ? {suite}")


def retenir_les_champs(programme):
    """--champs : écrit la liste d'aujourd'hui, une donnée par ligne ; la différence se relit dans Git."""
    champs = {donnee: " ".join(sorted(noms)) for donnee, noms in sorted(programme["champs"].items())}
    listes = {cle: programme[cle] for cle in ("possibles", "directes")}
    contenu = {"explication": EXPLICATION, "champs": champs, **listes}
    CHAMPS.write_text(json.dumps(contenu, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def ecritures_jamais_jouees(programme):
    """Les fonctions qui écrivent une donnée où Glacis range des prénoms, et qu'aucun geste de l'essai n'a fait travailler."""
    concernees = [
        ecriture for ecriture in programme["ecritures"] if porte_un_prenom(ecriture["donnee"]) & {REGLAGE, HISTORIQUE}
    ]
    textes = {
        ecriture["module"]: (RACINE / "src" / ecriture["module"]).read_text(encoding="utf-8") for ecriture in concernees
    }
    noms, relevees, oubliees = nommer_les_fonctions(textes), carte.fonctions_relevees(), set()
    for ecriture in concernees:
        module, place = ecriture["module"], ecriture["place"]
        autour = [fonction for fonction in noms[module] if fonction[1] <= place < fonction[2]]
        jouees = {fonction_a_cette_place(noms[module], *plage) for plage in relevees.get(module, ())}
        if autour:
            nom = min(autour, key=lambda fonction: fonction[2] - fonction[1])[0]
            if nom not in jouees:
                oubliees.add(f"{module} › {nom} ({ecriture['donnee']})")
    return sorted(oubliees)
