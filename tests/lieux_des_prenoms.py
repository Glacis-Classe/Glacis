"""Où un prénom d'élève s'écrit dans le dossier de la classe : la liste déclarée, et de quoi la comparer aux fichiers.

Employé par tests/eleve_temoin.py (docs/TESTS.md § 1 undecies). Un lieu est un fichier et un chemin dans ce fichier :
« suivi/*.json » et « .appel.motifs.{prénom}.note ». Dans un chemin, « [] » est un élément de liste, « * » une clé
quelconque (une date, un identifiant), « {prénom} » une clé qui porte le prénom.

Une fonction neuve garde un prénom ? Déclarer son lieu dans LIEUX, avec sa nature : c'est elle qui dit ce qu'on attend quand
l'élève part ou qu'on l'efface. Une donnée neuve n'en garde pas ? Le dire dans SANS_PRENOM."""

import fnmatch, io, json, re, unicodedata, urllib.parse, zipfile
from collections import Counter

# Ce que devient chaque lieu :
REGLAGE = "réglage"  # sert aux jours à venir : ne doit plus porter l'élève une fois parti
HISTORIQUE = "historique"  # gardé tant que l'élève est dans « Anciens élèves »
TEXTE = "texte"  # écrit librement par l'enseignant ou son remplaçant
FABRIQUE = "fabriqué"  # un document que Glacis refait à partir du reste

MOTS_DECOUPES = ".syllabes.{prénom}"  # les mots que l'enseignant découpe en syllabes, un prénom comme un autre mot
ACTIVITE = ("titre", "detail", "contenu", "materiel", "diff", "lieu", "intervenant")  # les textes d'une activité


def _activites(racine):
    """Les textes des activités rangées sous ce chemin, et ceux de leurs travaux par niveau."""
    champs = [f"{racine}[].{champ}" for champ in ACTIVITE]
    return dict.fromkeys(
        champs
        + [f"{racine}[].variantesParNiveau.*.{champ}" for champ in ("titre", "detail", "contenu")]
        + [f"{racine}[].ressources[].{champ}" for champ in ("nom", "titre", "texte")],
        TEXTE,
    )


LIEUX = {
    "reglages/eleves.json": {
        ".liste[]": REGLAGE,
        ".horsTirage[]": REGLAGE,
        ".niveau.{prénom}": HISTORIQUE,
        ".dates.{prénom}": HISTORIQUE,
        ".anciens[]": HISTORIQUE,
        ".oublies[]": HISTORIQUE,
    },
    "reglages/tirage.json": {".passes[]": REGLAGE},
    "reglages/cantine.json": {".habitudes.*[]": REGLAGE, ".inscriptions.*[]": REGLAGE},
    "reglages/metiers.json": {".exclus[]": REGLAGE, ".semaines.*.*[]": HISTORIQUE, ".postes[].nom": TEXTE},
    # « Mon ordre » garde la place d'un ancien élève sans le montrer : il la retrouve s'il revient
    "reglages/ordre-des-prenoms.json": {".*.liste[]": HISTORIQUE},
    "reglages/preferences.json": {
        ".groupes.exclus[]": REGLAGE,
        ".groupes.jamais[][]": REGLAGE,
        ".accueil.devoirs.*": TEXTE,
        ".accueil.jaifini": TEXTE,
        ".accueil.cejour.*": TEXTE,
        ".classe": TEXTE,
        ".infosRemplacant": TEXTE,
        ".reperesRemplacant.*": TEXTE,
        ".liens[].nom": TEXTE,
        ".notice.nom": TEXTE,
        ".prep.**": TEXTE,
        ".outilsPerso[].nom": TEXTE,
        ".outilsPerso[].desc": TEXTE,
        ".outilsPerso[].faces[].nom": TEXTE,
        MOTS_DECOUPES: TEXTE,
        ".modeleEcriture.lignes[].texte": TEXTE,
        ".modelesEcritureSauves[].nom": TEXTE,
        ".modelesEcritureSauves[].modele.lignes[].texte": TEXTE,
        ".tableauPages[].nom": TEXTE,
        ".tableau.lecture.texte": TEXTE,
        ".rituelSeances[].nom": TEXTE,
        ".rituels.motsOutils": TEXTE,
        ".rituels.verrous.*.data.**": TEXTE,
    },
    "reglages/rappels.json": {".liste[].titre": TEXTE, ".liste[].texte": TEXTE, ".liste[].items[].texte": TEXTE},
    "reglages/emploi-du-temps.json": {
        **_activites(".jours.*"),
        **_activites(".variantes[].creneaux"),
        ".variantes[].nom": TEXTE,
    },
    "cahier-journal/journees.json": {**_activites(".jours.*.plan"), ".bilans.*": TEXTE},
    "calendrier/calendrier-*.json": {".jours.*.note": TEXTE, ".jours.*.tags[].texte": TEXTE},
    "preparer/plans-de-classe.json": {
        ".plans[].meubles[].places[]": REGLAGE,
        ".plans[].regles[].eleve": REGLAGE,
        ".plans[].regles[].autreEleve": REGLAGE,
        ".plans[].gauchers[]": REGLAGE,
        ".voisins.{prénom}": REGLAGE,
        ".plans[].nom": TEXTE,
        ".plans[].meubles[].label": TEXTE,
    },
    "preparer/fiches-de-preparation.json": {
        **{
            f".fiches[].{champ}": TEXTE
            for champ in ("titre", "seance", "objectif", "competence", "materiel", "aide", "plus", "bilan")
        },
        ".fiches[].phases[].nom": TEXTE,
        ".fiches[].phases[].role": TEXTE,
        ".fiches[].phases[].consigne": TEXTE,
    },
    "preparer/structure-ecole.json": {
        ".scenarios[].nom": TEXTE,
        ".scenarios[].classes[].nom": TEXTE,
        ".scenarios[].classes[].enseignant": TEXTE,
    },
    # un élément porte des textes de toutes sortes : phrase, étiquettes, cases d'un tableau, opération, frise…
    "atelier/fiches.json": {".fiches[].nom": TEXTE, ".fiches[].note": TEXTE, ".fiches[].pages[].elements[].**": TEXTE},
    "resultats/resultats.json": {
        ".evals.*.{prénom}": HISTORIQUE,
        ".appr.*.{prénom}": HISTORIQUE,
        ".appr.*.{prénom}.generale": TEXTE,
        ".appr.*.{prénom}.disciplines.*": TEXTE,
        ".competences[].lib": TEXTE,
        ".competences[].dom": TEXTE,
        ".suiviDuClasseur.aVerifier[].eleve": HISTORIQUE,
        ".suiviDuClasseur.aVerifier[].lieu": TEXTE,  # le libellé d'une compétence
        ".suiviDuClasseur.aVerifier[].excel": TEXTE,
        ".suiviDuClasseur.aVerifier[].glacis": TEXTE,
    },
    "resultats/*.xlsx": {"contenu": FABRIQUE},
    "suivi/fluence.json": {".mesures[].eleve": HISTORIQUE, ".mesures[].texte": TEXTE, ".mesures[].premier": TEXTE},
    "suivi/remplacement.json": {".relais.texte": TEXTE, **_activites(".programmes.*.plan")},
    "suivi/????-??-??.json": {
        ".absents[]": HISTORIQUE,
        ".appel.matin.absents[]": HISTORIQUE,
        ".appel.apm.absents[]": HISTORIQUE,
        ".appel.retards.matin[]": HISTORIQUE,
        ".appel.retards.apm[]": HISTORIQUE,
        ".appel.motifs.{prénom}": HISTORIQUE,
        ".appel.motifs.{prénom}.note": TEXTE,
        ".cantine.liste[]": HISTORIQUE,
        ".groupes.groupes[][]": HISTORIQUE,
        ".groupes.aPlacer[]": HISTORIQUE,
        ".remplacements.{prénom}": HISTORIQUE,
        ".remplacements.*": HISTORIQUE,
        ".consignes.*.*": TEXTE,
        ".deroule.journal[].titre": TEXTE,
        ".deroule.journal[].note": TEXTE,
        ".deroule.journal[].noteRemplacant": TEXTE,
        ".messageRemplacant": TEXTE,
        ".rituel.mot": TEXTE,
        ".rituel.phrase": TEXTE,
    },
    "documents/rituels/*.rituels.json": {
        ".nom": TEXTE,
        ".series.**": TEXTE,
        ".verrous.**": TEXTE,
        ".mot.*": TEXTE,
        ".reglages.**": TEXTE,
    },
    "documents/tableaux/*.tableau.json": {".prefs.**": TEXTE},
    "rapports/*.md": {"contenu": FABRIQUE},
    "cahier-journal/archives/*.docx": {"contenu": FABRIQUE},
    "reglages/*.xlsx": {"contenu": FABRIQUE},
    # ce qu'une appli intégrée enregistre pour elle : Glacis n'en connaît pas la forme
    "Applis/*/donnees/*": {"contenu": TEXTE},
    # des copies du dossier : sauvegarde, version d'un autre poste, fichier abîmé
    "sauvegardes/*": {"copie": FABRIQUE},
    "*.conflit-*": {"copie": FABRIQUE},
    "*.illisible-*": {"copie": FABRIQUE},
}

# Le fichier de chaque donnée écrite par Glacis (les clés de Store ; « prefs » et « jour: » sont comptés par section).
FICHIERS_DES_DONNEES = {
    "atelier": "atelier/fiches.json",
    "cal": "calendrier/calendrier-*.json",
    "cantine": "reglages/cantine.json",
    "cj": "cahier-journal/journees.json",
    "edt": "reglages/emploi-du-temps.json",
    "eleves": "reglages/eleves.json",
    "fiches": "preparer/fiches-de-preparation.json",
    "fluence": "suivi/fluence.json",
    "metiers": "reglages/metiers.json",
    "ordreDesPrenoms": "reglages/ordre-des-prenoms.json",
    "plans": "preparer/plans-de-classe.json",
    "rappels": "reglages/rappels.json",
    "remplacement": "suivi/remplacement.json",
    "resultats": "resultats/resultats.json",
    "structure": "preparer/structure-ecole.json",
    "tirage": "reglages/tirage.json",
}
SECTIONS = {"prefs": "reglages/preferences.json", "jour": "suivi/????-??-??.json"}

# Les données où aucun prénom n'a de raison d'être. Une donnée ou une section neuve se range ici ou dans LIEUX.
SANS_PRENOM = {
    # des graphèmes cochés, des couleurs, des sons, une collection de thèmes
    *("graphemes", "sons", "themes", "prefs.theme", "prefs.themeAuto", "prefs.themeCollection", "prefs.themesDossier"),
    *("prefs.themesMasques", "prefs.projectionContrastee"),
    # les réglages des outils et des tableaux : nombres, couleurs, modes
    *("prefs.balance", "prefs.boiteOutils", "prefs.chrono", "prefs.comparer", "prefs.conversion", "prefs.droite"),
    *("prefs.fractions", "prefs.horloge", "prefs.manipuler", "prefs.minuteur", "prefs.monnaie", "prefs.multiplication"),
    *("prefs.numeration", "prefs.projecteur", "prefs.tabNombres", "prefs.thermo", "prefs.ecriture", "prefs.profils"),
    # ce qui est affiché, masqué, épinglé ; les choix de l'écran
    *("prefs.actions", "prefs.applis", "prefs.assistant", "prefs.dock", "prefs.dockEpingle", "prefs.docZoom"),
    *("prefs.edtChrono", "prefs.edtDecaler", "prefs.edtEcart", "prefs.liensV", "prefs.outilsMasques"),
    *("prefs.preparerBilanOuvert", "prefs.preparerMasques", "prefs.priseEnMain", "prefs.raccourcis"),
    *("prefs.rappelsOnglet", "prefs.rappelsVolume", "prefs.rituelsMasques", "prefs.tableauxMasques"),
    *("prefs.rituelsMasquesAvantRegroupement", "prefs.transition"),
    # le volet d'autonomie : les niveaux ont changé de côté (vrai ou faux)
    "prefs.voletDAutonomie",
    # le code de protection, les mises à jour, les sauvegardes ; un jour tenu par un remplaçant (vrai ou faux)
    *(
        "prefs.codeHash",
        "prefs.derniereSauvegarde",
        "prefs.maj",
        "prefs.motifsADire",
        "prefs.motifsSansSante",
        "prefs.sauvegardeDocuments",
        "jour.remplacant",
    ),
}


def simplifie(texte):
    """Sans accents ni majuscules : un prénom gardé pour une recherche (« zoelie ») se trouve aussi."""
    decompose = unicodedata.normalize("NFD", urllib.parse.unquote(texte))
    return "".join(lettre for lettre in decompose if not unicodedata.combining(lettre)).casefold()


def chemins_du_prenom(valeur, prenom, chemin=()):
    """Les chemins d'un JSON où le prénom est écrit, comme clé ou dans un texte (un tuple de morceaux par trace)."""
    if isinstance(valeur, str):
        if prenom in simplifie(valeur):
            yield chemin
    elif isinstance(valeur, list):
        for element in valeur:
            yield from chemins_du_prenom(element, prenom, (*chemin, "[]"))
    elif isinstance(valeur, dict):
        for cle, contenu in valeur.items():
            porte = prenom in simplifie(cle)
            if porte:
                yield (*chemin, ".{prénom}")
            yield from chemins_du_prenom(contenu, prenom, (*chemin, ".{prénom}" if porte else f".{cle}"))


def _morceaux(modele):
    """« .appel.motifs.{prénom}[] » → [".appel", ".motifs", ".{prénom}", "[]"]."""
    return re.findall(r"\[\]|\.[^.\[]+|^[^.\[]+$", modele)


def convient(chemin, modele):
    """Un chemin relevé suit-il ce modèle ? « * » vaut une clé, « ** » tout ce qui reste. Au milieu d'un chemin, « {prénom} »
    vaut aussi un autre élève : l'appréciation de l'un peut nommer l'autre."""
    morceaux = _morceaux(modele)
    if morceaux[-1:] == [".**"]:
        morceaux, chemin = morceaux[:-1], chemin[: len(morceaux) - 1]
    return len(chemin) == len(morceaux) and all(
        attendu == releve
        or (attendu == ".*" and releve != ".{prénom}" and releve.startswith("."))
        or (attendu == ".{prénom}" and rang < len(morceaux) - 1 and releve.startswith("."))
        for rang, (attendu, releve) in enumerate(zip(morceaux, chemin))
    )


def lieu_declare(fichier, chemin):
    """(modèle de fichier, modèle de chemin) du lieu déclaré qui convient, ou None."""
    for modele, chemins in LIEUX.items():
        if fnmatch.fnmatchcase(fichier, modele) and modele.count("/") <= fichier.count("/"):
            for texte in chemins:
                if convient(chemin, texte):
                    return modele, texte
    return None


def nature(lieu):
    """La nature d'un lieu écrit « fichier › chemin »."""
    fichier, chemin = lieu.split(" › ", 1)
    return LIEUX[fichier][chemin]


def nature_actuelle(lieu):
    """La nature que LIEUX donne aujourd'hui à un lieu d'une autre version, même déclaré par un modèle plus large ; None : il
    n'est plus déclaré, et l'essai refusera un prénom écrit là."""
    fichier, chemin = lieu.split(" › ", 1)
    trouve = lieu_declare(fichier, tuple(_morceaux(chemin)))
    return LIEUX[trouve[0]][trouve[1]] if trouve else None


def tous_les_lieux():
    """Tous les lieux déclarés, écrits « fichier › chemin »."""
    return {f"{fichier} › {chemin}" for fichier, chemins in LIEUX.items() for chemin in chemins}


def est_une_copie(fichier):
    """Une copie d'un fichier du dossier, que Glacis ne relit pas de lui-même : elle garde le prénom d'alors."""
    return fichier.startswith("sauvegardes/") or ".conflit-" in fichier or ".illisible-" in fichier


def texte_de(chemin, octets):
    """Le texte d'un fichier ; celui d'un classeur ou d'un document Word est tiré de l'archive. None : illisible."""
    if chemin.endswith((".xlsx", ".docx")):
        with zipfile.ZipFile(io.BytesIO(octets)) as archive:
            return "\n".join(archive.read(nom).decode("utf-8", "ignore") for nom in archive.namelist())
    if chemin.endswith((".json", ".md", ".txt", ".csv")) or est_une_copie(chemin):
        return octets.decode("utf-8")
    return None


def traces(fichiers, prenom):
    """Les lieux du dossier où le prénom est écrit : (Counter des lieux déclarés, Counter des autres).
    fichiers : {chemin: octets}. Un prénom dans le nom d'un fichier compte comme un lieu non déclaré."""
    declares, autres, cherche = Counter(), Counter(), simplifie(prenom)
    for fichier, octets in fichiers.items():
        if cherche in simplifie(fichier):
            autres[f"{fichier} › (nom du fichier)"] += 1
        texte = texte_de(fichier, octets)
        if texte is None or cherche not in simplifie(texte):
            continue
        if est_une_copie(fichier):
            chemins = [("copie",)]
        elif fichier.endswith(".json") and not fichier.startswith("Applis/"):
            chemins = chemins_du_prenom(json.loads(texte), cherche)
        else:
            chemins = [("contenu",)]
        for chemin in chemins:
            lieu = lieu_declare(fichier, chemin)
            if lieu:
                declares[" › ".join(lieu)] += 1
            else:
                autres[f"{fichier} › {''.join(chemin)}"] += 1
    return declares, autres


def faux_textes(fichiers, prenom):
    """Les lieux déclarés « texte » où le prénom est écrit seul, comme valeur ou comme clé : ce n'est pas une phrase de
    l'enseignant, mais un élève que Glacis désigne, donc un réglage ou un historique."""
    cherche, trouves = simplifie(prenom), set()

    def regarder(fichier, texte, chemin):
        """Retient ce lieu s'il est dit « texte » et que le texte est le prénom seul."""
        lieu = lieu_declare(fichier, chemin) if simplifie(texte).strip() == cherche else None
        if lieu and LIEUX[lieu[0]][lieu[1]] == TEXTE and lieu[1] != MOTS_DECOUPES:
            trouves.add(" › ".join(lieu))

    def parcourir(fichier, valeur, chemin):
        """Descend dans un contenu JSON."""
        if isinstance(valeur, dict):
            for cle, contenu in valeur.items():
                suite = (*chemin, ".{prénom}" if cherche in simplifie(cle) else f".{cle}")
                regarder(fichier, cle, suite)
                parcourir(fichier, contenu, suite)
        elif isinstance(valeur, list):
            for element in valeur:
                parcourir(fichier, element, (*chemin, "[]"))
        elif isinstance(valeur, str):
            regarder(fichier, valeur, chemin)

    for fichier, octets in fichiers.items():
        if fichier.endswith(".json") and not fichier.startswith("Applis/") and not est_une_copie(fichier):
            parcourir(fichier, json.loads(octets), ())
    return trouves


def porte_un_prenom(donnee):
    """Les natures des lieux d'une donnée (« cantine », « prefs.groupes », « jour.appel »), telles que LIEUX les déclare."""
    fichier, _, section = donnee.partition(".")
    if section:
        lieux = LIEUX[SECTIONS[fichier]]
        return {genre for chemin, genre in lieux.items() if _morceaux(chemin)[0] == f".{section}"}
    return set(LIEUX.get(FICHIERS_DES_DONNEES.get(donnee), {}).values())
