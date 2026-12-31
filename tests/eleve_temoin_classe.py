"""La classe fictive de l'élève témoin (tests/eleve_temoin.py) : la classe de démonstration, où Nolan devient Zoélie et où
chaque texte libre cite son prénom une fois. Rien de réel."""

import json, pathlib

from lieux_des_prenoms import LIEUX, TEXTE, convient

SOURCE = pathlib.Path(__file__).resolve().parent.parent / "classe-de-demonstration" / "dossier"
TEMOIN = "Zoélie"
ADRESSE = "https://exemple.fr"
ACTIVITE = {"id": "czoe1", "debut": "10:00", "fin": "10:30", "titre": "Aide", "type": "francais", "detail": "Relire"}


def _activite():
    """Une activité dont tous les champs sont remplis, avec une version pour le CE1."""
    par_niveau = {"CE1": {"titre": "Dictée", "detail": "Trois mots", "contenu": "Trois mots"}}
    activite = {
        **ACTIVITE,
        "contenu": "Relire",
        "materiel": "Album",
        "diff": "À deux",
        "lieu": "BCD",
        "intervenant": "RASED",
        "ressources": [
            {"type": "site", "id": "r1", "nom": "Album", "titre": "À lire", "texte": "Page 3", "url": ADRESSE}
        ],
    }
    return activite | {"variantesParNiveau": par_niveau}


def _completer_les_reglages(classe):
    """Cours double, réglages du remplaçant, textes des préférences."""
    classe["reglages/eleves.json"].update(niveaux=["CP", "CE1"], niveau={TEMOIN: "CE1"})
    classe["reglages/eleves.json"]["dates"] = {TEMOIN: {"entree": "2026-09-01"}}
    preferences = classe["reglages/preferences.json"]
    lignes = {"lignes": [{"texte": "la", "couleur": "noir"}]}
    preferences.update(
        infosRemplacant="Bonjour",
        reperesRemplacant={"sante": "Une trousse au bureau"},
        liens=[{"nom": "Bibliothèque", "url": ADRESSE, "barre": True}],
        prep={"cartes": {"titre": "Mots"}},
        notice={"nom": "Notice", "date": "2026-11-01T08:00:00"},
        outilsPerso=[
            {"id": "o1", "nom": "Affiche", "icone": "image", "desc": "Le menu", "faces": [{"id": "a", "nom": "Recto"}]}
        ],
        syllabes={TEMOIN.lower(): "zo-é-lie"},
        modeleEcriture=lignes,
        modelesEcritureSauves=[{"nom": "Modèle", "modele": lignes}],
    )
    preferences["accueil"].update(cejour={"11-10": "1907 : un fait"})
    preferences["tableau"] = classe["documents/tableaux/Texte - le vélo.tableau.json"]["prefs"]


def _completer_les_journees(classe):
    """Période particulière de l'emploi du temps, journée changée, calendrier, remplacement, jours passés."""
    activite = _activite()
    emploi_du_temps = classe["reglages/emploi-du-temps.json"]
    emploi_du_temps["variantes"] = [
        {"id": "p1", "nom": "Piscine", "du": "2026-11-16", "au": "2026-12-18", "jour": "lundi", "portee": "creneaux"}
        | {"creneaux": [activite]}
    ]
    emploi_du_temps["jours"]["jeudi"].append({**activite, "id": "czoe2", "debut": "16:00", "fin": "16:10"})
    classe["cahier-journal/journees.json"]["jours"]["2026-11-19"] = {"plan": [activite], "source": "Glacis"}
    classe["calendrier/calendrier-2026-2027.json"]["jours"]["2026-11-12"] = {
        "note": "Équipe éducative",
        "tags": [{"type": "piscine", "texte": "Sortie"}],
    }
    classe["suivi/remplacement.json"] = {
        "jours": ["2026-11-05"],
        "programmes": {"2026-11-05": {"plan": [activite], "source": "Glacis"}},
        "relais": {"texte": "Tout va bien.", "jour": "2026-11-05"},
    }
    jour = classe["suivi/2026-11-05.json"]
    jour["consignes"] = {"cjeu08300": {"_": "Sors ton cahier."}}
    jour["rituel"] = {"mot": "vélo", "phrase": "Le vélo file."}
    jour["deroule"]["journal"][0]["noteRemplacant"] = "Très calme."
    jour["remplacements"] = {"Bruno": TEMOIN}
    # un motif d'avant : Glacis le traduit en ouvrant le dossier
    appel = classe["suivi/2026-11-06.json"]["appel"]
    appel["motifs"][appel["matin"]["absents"][0]]["motif"] = "Maladie"
    classe["suivi/2026-11-10.json"] = {"date": "2026-11-10", "absents": [], "rituel": dict(jour["rituel"])}


def _completer_la_preparation(classe):
    """Structure de l'école, fiche de l'atelier, bilan d'une fiche de préparation."""
    classe["preparer/structure-ecole.json"] = {
        "scenarios": [
            {"id": "s1", "nom": "Rentrée", "seuil": 25, "niveaux": [{"n": "CP", "effectif": 24}]}
            | {"classes": [{"id": "k1", "nom": "CP", "enseignant": "Mme Martin", "repartition": {"CP": 24}}]}
        ],
        "courant": "s1",
    }
    texte = {"id": "e1", "type": "texte", "x": 10, "y": 10, "w": 80, "h": 20, "texte": "Lis."}
    classe["atelier/fiches.json"] = {
        "fiches": [{"id": "f1", "nom": "Lire", "note": "À découper", "format": "a5", "pages": [{"elements": [texte]}]}]
    }
    classe["preparer/fiches-de-preparation.json"]["fiches"][0].update(bilan="À reprendre.", seance="Séance 1")


def _completer(classe):
    """Ce que la démonstration n'a pas : sans cela, des lieux déclarés ne seraient jamais écrits."""
    _completer_les_reglages(classe)
    _completer_les_journees(classe)
    _completer_la_preparation(classe)


# des repères de Glacis, voisins d'un texte libre : on n'y écrit pas un prénom
REPERES = {".id", ".type", ".onglet"}


def _citer(valeur, modeles, faits, chemin=()):
    """La même donnée, où le premier texte de chaque lieu libre se termine par le prénom de l'élève témoin."""
    if isinstance(valeur, list):
        return [_citer(element, modeles, faits, (*chemin, "[]")) for element in valeur]
    if isinstance(valeur, dict):
        cle = lambda nom: ".{prénom}" if nom == TEMOIN else f".{nom}"
        return {nom: _citer(contenu, modeles, faits, (*chemin, cle(nom))) for nom, contenu in valeur.items()}
    modele = next((texte for texte in modeles if convient(chemin, texte)), None)
    if not isinstance(valeur, str) or not valeur or modele is None or modele in faits or chemin[-1] in REPERES:
        return valeur
    faits.add(modele)
    return f"{valeur} {TEMOIN}"


def classe_temoin():
    """Les fichiers du dossier de classe : {chemin: texte JSON}. Les documents (PDF, Word) n'en font pas partie."""
    classe = {}
    for fichier in sorted(SOURCE.rglob("*.json")):
        texte = fichier.read_text(encoding="utf-8").replace("Nolan", TEMOIN)
        classe[fichier.relative_to(SOURCE).as_posix()] = json.loads(texte)
    _completer(classe)
    for modele_de_fichier, lieux in LIEUX.items():
        libres = [chemin for chemin, nature in lieux.items() if nature == TEXTE]
        for chemin in classe:
            if pathlib.PurePosixPath(chemin).match(modele_de_fichier):
                classe[chemin] = _citer(classe[chemin], libres, set())
    # des copies que Glacis écrit à côté quand deux postes se croisent ou qu'un fichier s'abîme, et les notes d'une appli
    classe["suivi/fluence.json.conflit-2026-11-05-101500"] = classe["suivi/fluence.json"]
    classe["reglages/cantine.json.illisible-2026-11-05-1015"] = classe["reglages/cantine.json"]
    classe["Applis/jeu/donnees/scores.json"] = {"partie": [{"joueur": TEMOIN, "points": 3}]}
    return {chemin: json.dumps(contenu, ensure_ascii=False) for chemin, contenu in classe.items()}
