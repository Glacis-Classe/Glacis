"""La carte des scénarios (tests/carte-scenarios.json) : quelle fonction de src/ chaque scénario fait travailler.

Relevée par tests/carte.py pendant « python3 tests/cibles.py … --carte », lue par tests/choix.py pour ne lancer que les
scénarios touchés par un changement (docs/TESTS.md § 1 bis).

Une fonction est connue par son nom (« Journee.ouvrir », voir tests/fonctions.mjs), pas par sa place : le module peut
changer sans périmer ce qu'on sait de lui. Chaque scénario a son propre relevé, avec sa date : en rejouer un ne touche pas
aux autres, et un scénario qui échoue garde son relevé précédent. L'inventaire est relevé écran par écran
(« inventaire:droite »), comme il est joué."""

import json, pathlib, subprocess

RACINE = pathlib.Path(__file__).resolve().parent.parent
OUTIL = RACINE / "tests" / "fonctions.mjs"
FICHIER = RACINE / "tests" / "carte-scenarios.json"
SEUIL_COMMUN = (
    0.9  # une fonction appelée par au moins 90 % des scénarios fait partie du démarrage : elle n'en désigne aucun
)
ECART_ADMIS = 300  # unités UTF-16 entre la place relevée et celle de la fonction (un « async », un début de ligne)


def nommer_les_fonctions(textes, *options):
    """{module: texte} → {module: [[nom, début, fin], …]} ; None pour un texte que Node ne sait pas lire. Avec l'option
    « --commentaires » : {module: [[début, fin], …]}, la place des commentaires."""
    if not textes:
        return {}
    resultat = subprocess.run(
        ["node", str(OUTIL), *options],
        input=json.dumps(textes),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(resultat.stdout)


def est_un_ecran(nom):
    """« inventaire:droite » : un écran de l'inventaire, joué et relevé à part."""
    return ":" in nom


def _en_plages(rangs):
    """[0, 1, 2, 7] → « 0-2 7 » : beaucoup de fonctions sont appelées par des dizaines de scénarios de suite."""
    plages = []
    for rang in sorted(rangs):
        if plages and rang == plages[-1][1] + 1:
            plages[-1][1] = rang
        else:
            plages.append([rang, rang])
    return " ".join(f"{debut}-{fin}" if fin > debut else str(debut) for debut, fin in plages)


def _des_plages(texte):
    """L'inverse de _en_plages."""
    rangs = set()
    for plage in texte.split():
        debut, _, fin = plage.partition("-")
        rangs.update(range(int(debut), int(fin or debut) + 1))
    return rangs


class Carte:
    """scenarios : {nom: {"duree": secondes, "releve": "date commit"}} ; appelants : {module: {fonction: {scénarios}}}."""

    def __init__(self, scenarios=None, appelants=None):
        self.scenarios = scenarios or {}
        self.appelants = appelants or {}

    @classmethod
    def lire(cls, fichier=FICHIER):
        """La carte rangée dans le dépôt, ou une carte vide si elle manque ou est illisible."""
        try:
            brut = json.loads(fichier.read_text(encoding="utf-8"))
            ordre = list(brut["scenarios"])
            appelants = {}
            for module, groupes in brut["fonctions"].items():
                for plages, noms in groupes:
                    qui = {ordre[rang] for rang in _des_plages(plages)}
                    appelants.setdefault(module, {}).update((nom, set(qui)) for nom in noms.split())
            return cls(brut["scenarios"], appelants)
        except (OSError, ValueError, KeyError, IndexError, AttributeError, TypeError):
            return cls()

    @classmethod
    def lire_pour_ecrire(cls, fichier=FICHIER):
        """La carte à compléter. Un fichier présent mais illisible (une réunion en conflit) arrête tout : le remplacer
        effacerait le relevé de tous les scénarios qu'on ne rejoue pas."""
        carte = cls.lire(fichier)
        if fichier.exists() and not carte.scenarios:
            raise ValueError(
                f"{fichier.name} ne se lit pas (conflit de réunion ?) : git checkout HEAD -- tests/{fichier.name}"
            )
        return carte

    def ecrire(self, fichier=FICHIER):
        """Une ligne par scénario, une ligne par module ; les fonctions qui ont les mêmes appelants sont groupées."""
        rang = {nom: numero for numero, nom in enumerate(self.scenarios)}
        en_json = lambda valeur: json.dumps(valeur, ensure_ascii=False, separators=(",", ":"))
        modules = []
        for module, fonctions in sorted(self.appelants.items()):
            groupes = {}
            for nom, qui in sorted(fonctions.items()):
                if qui:
                    groupes.setdefault(_en_plages(rang[scenario] for scenario in qui), []).append(nom)
            if groupes:
                modules.append(
                    en_json(module) + ":" + en_json([[qui, " ".join(noms)] for qui, noms in groupes.items()])
                )
        lignes = [
            "{",
            '"lisez-moi":'
            + en_json(
                "Fabriqué par « python3 tests/cibles.py --tous --carte » (tests/carte_des_fonctions.py) : ne pas modifier "
                "à la main. scenarios : durée en secondes, date et commit du relevé ; fonctions : par module, les "
                "scénarios (leurs rangs dans la liste) et les fonctions qu'ils appellent."
            )
            + ",",
            '"scenarios":{',
            ",\n".join(en_json(nom) + ":" + en_json(fiche) for nom, fiche in self.scenarios.items()),
            '},\n"fonctions":{',
            ",\n".join(modules),
            "}}",
        ]
        fichier.write_text("\n".join(lignes) + "\n", encoding="utf-8")

    def duree(self, nom):
        """Secondes relevées pour ce scénario, 60 s s'il ne l'a jamais été."""
        return self.scenarios.get(nom, {}).get("duree", 60)

    def communes(self, module):
        """Les fonctions du démarrage : presque tous les scénarios les appellent. L'inventaire, relevé en dizaines
        d'écrans, compterait trop : il ne vote pas."""
        votants = {nom for fonctions in self.appelants.values() for qui in fonctions.values() for nom in qui} - {
            nom for nom in self.scenarios if est_un_ecran(nom)
        }
        seuil = SEUIL_COMMUN * len(votants)
        return {nom for nom, qui in self.appelants.get(module, {}).items() if len(qui & votants) >= seuil > 0}

    def absents(self, tests):
        """Les scénarios de la suite qui n'ont pas encore de relevé."""
        return [nom for nom in tests if nom not in self.scenarios]

    def oublier(self, tests):
        """Retire les scénarios et les écrans qui n'existent plus."""
        self.scenarios = {nom: fiche for nom, fiche in self.scenarios.items() if nom in tests}
        for fonctions in self.appelants.values():
            for qui in fonctions.values():
                qui.intersection_update(tests)

    def actualiser(self, releves, durees, releve_le, modules_changes=()):
        """Remplace le relevé de chaque scénario joué et réussi (« durees ») ; les autres gardent le leur.
        releves : {scénario: {module: {(début, fin), …}}} ; un scénario peut n'avoir rien relevé (il n'ouvre pas la page).
        Rend le nombre de places qui ne correspondent à aucune fonction connue, et les scénarios dont l'ancien relevé
        est gardé parce que le nouveau est vide (src/ modifié pendant la suite : la page n'est plus à jour).
        modules_changes : les modules modifiés depuis la construction de la page. Leurs places ne veulent plus rien dire :
        ce qu'on savait d'eux est gardé, et un scénario neuf qui passe par eux reste « jamais relevé »."""
        connus = {nom for fonctions in self.appelants.values() for qui in fonctions.values() for nom in qui}
        perimes = set(modules_changes)
        gardes = sorted(
            nom
            for nom in durees
            if (not releves.get(nom) and (nom in connus or perimes))
            or (nom not in self.scenarios and perimes & set(releves.get(nom, {})))
        )
        joues = set(durees) - set(gardes)
        for module, fonctions in self.appelants.items():
            for qui in fonctions.values() if module not in modules_changes else ():
                qui -= joues
        modules = {module for nom in joues for module in releves.get(nom, {})} - set(modules_changes)
        textes = {
            module: (RACINE / "src" / module).read_text(encoding="utf-8")
            for module in modules
            if (RACINE / "src" / module).exists()
        }
        places, connues, perdues = nommer_les_fonctions(textes), {}, set()
        for nom in sorted(joues):
            self.scenarios[nom] = {"duree": max(1, round(durees[nom])), "releve": releve_le}
            for module, plages in releves.get(nom, {}).items():
                for plage in plages if module in modules else ():
                    cle = (module, *plage)
                    if cle not in connues:
                        connues[cle] = fonction_a_cette_place(places.get(module), *plage)
                    if connues[cle]:
                        self.appelants.setdefault(module, {}).setdefault(connues[cle], set()).add(nom)
                    else:
                        perdues.add(cle)
        return len(perdues), gardes


def fonction_a_cette_place(fonctions, debut, fin):
    """Le nom de la fonction relevée entre ces deux places. Le navigateur et la grammaire ne placent pas tout à fait
    pareil le début d'une fonction : la plus proche convient, si elle l'est vraiment."""
    if not fonctions:
        return None
    ecart = lambda fonction: abs(fonction[1] - debut) + abs(fonction[2] - fin)
    proche = min(fonctions, key=ecart)
    return proche[0] if ecart(proche) <= ECART_ADMIS else None
