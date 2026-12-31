"""Ce que le dossier de la classe dit des autres élèves, pour vérifier que corriger, retirer ou effacer l'élève témoin n'y
change rien (tests/eleve_temoin.py ; docs/TESTS.md § 1 undecies).

Le dossier est réduit à des lignes « fichier › chemin = valeur ». Un élément de liste reste entier : une mesure de fluence dit
ensemble l'élève, la date et le score, pour qu'un score passé d'un enfant à l'autre se voie. L'ordre compte. Ce qui est à
l'élève témoin s'écarte en entier (sa mesure, sa règle de placement, sa ligne d'appréciation) : l'effacer pour de bon ne
compte pas comme un changement chez les autres."""

import json, re
from collections import Counter

from lieux_des_prenoms import est_une_copie, simplifie, texte_de

# où le rang veut dire quelque chose (une place dans la salle) : l'élève témoin laisse un vide au lieu de disparaître
PLACES = ".places"
# des élèves à ne pas mettre ensemble : sans l'un, il ne reste rien à dire
COUPLES = ".jamais"
# ce que Glacis a repris des exemplaires passés du classeur Excel : il l'oublie exprès en effaçant un élève (resultats-prenoms.js)
EXEMPLAIRES = ".suiviDuClasseur.copies"


class Lecture:
    """Lit un dossier en écartant ce qui touche à ces prénoms. Deux choses sont mises à part, parce qu'on peut les corriger
    sans toucher à un autre élève : les champs qui ne portent que son prénom (le remplaçant d'un métier) et les textes qui
    la citent (« Relire avec Zoélie »)."""

    def __init__(self, prenoms):
        """prenoms : celui de l'élève témoin, et celui qu'on lui donne ensuite."""
        self.cherches = [simplifie(prenom) for prenom in prenoms]
        self.lignes, self.siens, self.textes, self.cites = {}, set(), {}, set()

    def est_elle(self, valeur):
        """Cette valeur est-elle son prénom, seul ?"""
        return isinstance(valeur, str) and simplifie(valeur).strip() in self.cherches

    def cite(self, valeur):
        """Ce texte contient-il son prénom ?"""
        return isinstance(valeur, str) and any(cherche in simplifie(valeur) for cherche in self.cherches)

    def objet(self, valeur, chemin):
        """Un objet : ses valeurs simples forment une seule ligne, puis chacun de ses contenus."""
        simples = {}
        for cle, contenu in valeur.items():
            suite = f"{chemin}.{cle}"
            if self.cite(cle) or suite.endswith(EXEMPLAIRES):
                continue
            if isinstance(contenu, dict):
                self.objet(contenu, suite)
            elif isinstance(contenu, list):
                self.liste(contenu, suite)
            elif self.est_elle(contenu):
                self.siens.add((chemin, cle))
            else:
                simples[cle] = contenu
                self.retenir_le_texte(contenu, (chemin, cle))
        if simples:
            self.lignes[chemin] = simples

    def liste(self, valeurs, chemin):
        """Une liste : les valeurs simples ensemble, dans l'ordre ; les autres une à une, par leur identifiant ou leur rang."""
        # les valeurs simples ; la place de l'élève témoin devient un vide, ailleurs son prénom disparaît
        vide = [None] if chemin.endswith(PLACES) else []
        simples = [
            garde
            for valeur in valeurs
            if not isinstance(valeur, (dict, list))
            for garde in (vide if self.est_elle(valeur) else [valeur])
        ]
        for rang, valeur in enumerate(simples):
            self.retenir_le_texte(valeur, (chemin, rang))
        if any(valeur is not None for valeur in simples):
            self.lignes[chemin] = dict(enumerate(simples))
        # les autres, sans celles de l'élève témoin ; la suite des identifiants dit leur ordre
        ordre = []
        for element in valeurs:
            if isinstance(element, dict) and not any(self.est_elle(valeur) for valeur in element.values()):
                nom = element.get("id") or len(ordre)
                self.objet(element, f"{chemin}[{nom}]")
                ordre.append(nom)
            elif isinstance(element, list) and any(not self.est_elle(valeur) for valeur in element):
                if chemin.endswith(COUPLES) and any(self.est_elle(valeur) for valeur in element):
                    continue
                self.liste(element, f"{chemin}[{len(ordre)}]")
                ordre.append(len(ordre))
        if ordre:
            self.lignes[f"{chemin} (ordre)"] = dict(enumerate(ordre))

    def retenir_le_texte(self, valeur, place):
        """Les mots d'un texte, sans le prénom ; retient qu'il la cite."""
        if isinstance(valeur, str):
            self.textes[place] = [mot for mot in re.findall(r"\w+", simplifie(valeur)) if mot not in self.cherches]
            if self.cite(valeur):
                self.cites.add(place)

    def en_lignes(self, autre):
        """Ce qui se compare à une autre lecture : « chemin = valeur ». Un champ qui portait son prénom peut être vidé ; un
        texte qui la citait peut changer, s'il garde tous ses autres mots."""
        lignes = Counter()
        for chemin, valeurs in self.lignes.items():
            gardees = {}
            for cle, valeur in valeurs.items():
                place = (chemin, cle)
                if valeur in (None, "") and place in autre.siens:
                    continue
                if place in self.cites | autre.cites and self.garde_les_mots(autre, place):
                    valeur = "(texte qui la cite)"
                gardees[str(cle)] = valeur
            if gardees:
                lignes[f"{chemin} = {json.dumps(gardees, ensure_ascii=False, sort_keys=True)}"] += 1
        return lignes

    def garde_les_mots(self, autre, place):
        """Les deux textes ont-ils les mêmes mots, à ceux près que l'un a de plus pour remplacer le prénom ?"""
        ici, ailleurs = Counter(self.textes.get(place, [])), Counter(autre.textes.get(place, []))
        return place in self.textes and place in autre.textes and (ici <= ailleurs or ailleurs <= ici)


def lire(fichiers, prenoms):
    """La lecture des données du dossier. Les documents et les copies n'en sont pas : Glacis les refait en entier."""
    lecture = Lecture(prenoms)
    for fichier, octets in sorted(fichiers.items()):
        if fichier.endswith(".json") and not est_une_copie(fichier):
            contenu = json.loads(texte_de(fichier, octets))
            (lecture.objet if isinstance(contenu, dict) else lecture.liste)(contenu, f"{fichier} › ")
    return lecture


def changes_chez_les_autres(avant, apres, prenoms):
    """(lignes disparues, lignes apparues) entre deux états du dossier ({chemin: octets}), hors de ces prénoms."""
    lu_avant, lu_apres = lire(avant, prenoms), lire(apres, prenoms)
    dits_avant, dits_apres = lu_avant.en_lignes(lu_apres), lu_apres.en_lignes(lu_avant)
    return sorted(dits_avant - dits_apres), sorted(dits_apres - dits_avant)


def defauts_de_la_comparaison():
    """La comparaison voit-elle encore ? Un effacement juste passe, un mélange entre d'autres élèves se voit."""
    mesure = lambda eleve, score: {"eleve": eleve, "date": "2026-10-05", "score": score}
    dossier = {
        "mesures": [mesure("Zoélie", 42), mesure("Adam", 30), mesure("Bruno", 55)],
        "places": ["Adam", "Zoélie", "Bruno", None],
        "jamais": [["Zoélie", "Adam"], ["Adam", "Bruno"]],
        "liste": ["Adam", "Bruno", "Zoélie"],
        "notes": {"Zoélie": {"lecture": 3}, "Adam": {"lecture": 2}},
        "rappel": "Relire avec Zoélie",
        "remplacants": {"Bruno": "Zoélie", "Adam": "Hugo"},
        "appreciations": {"Adam": {"generale": "Très bien, aide Zoélie"}},
        "seances": [{"id": "s1", "duree": 5}, {"id": "s2", "duree": 9}],
    }
    efface = {
        "mesures": dossier["mesures"][1:],
        "places": ["Adam", None, "Bruno", None],
        "jamais": [["Adam", "Bruno"]],
        "liste": ["Adam", "Bruno"],
        "notes": {"Adam": {"lecture": 2}},
        "rappel": "Relire avec un élève",
        "remplacants": {"Adam": "Hugo"},
        "appreciations": {"Adam": {"generale": "Très bien, aide"}},
        "seances": [{"id": "s1", "duree": 5}, {"id": "s2", "duree": 9}],
    }
    # ce qu'on change à l'effacement juste, et si la comparaison doit le voir
    cas = {
        "effacement juste": ({}, False),
        "remplaçant laissé vide": ({"remplacants": {"Bruno": None, "Adam": "Hugo"}}, False),
        "remplaçant donné à un autre": ({"remplacants": {"Bruno": "Hugo", "Adam": "Hugo"}}, True),
        "appréciation perdue": ({"appreciations": {}}, True),
        "appréciation réécrite": ({"appreciations": {"Adam": {"generale": "Insuffisant"}}}, True),
        "séances dans un autre ordre": ({"seances": [{"id": "s2", "duree": 9}, {"id": "s1", "duree": 5}]}, True),
        "places échangées": ({"places": ["Bruno", None, "Adam", None]}, True),
        "place décalée": ({"places": ["Adam", "Bruno", None, None]}, True),
        "score passé à un autre": ({"mesures": [mesure("Adam", 42), mesure("Bruno", 55)]}, True),
        "ordre de la liste": ({"liste": ["Bruno", "Adam"]}, True),
        "interdit perdu": ({"jamais": []}, True),
        "note d'un autre perdue": ({"notes": {"Adam": {}}}, True),
    }
    en_fichiers = lambda contenu: {"essai.json": json.dumps(contenu).encode("utf-8")}
    return [
        titre
        for titre, (changement, doit_se_voir) in cas.items()
        if any(changes_chez_les_autres(en_fichiers(dossier), en_fichiers({**efface, **changement}), ["Zoélie"]))
        is not doit_se_voir
    ]
