"""Inventaire des rituels (28 novembre 2026) : Flash Maths, Explorer un nombre (cartes et fleur), Lecture flash,
Mot et phrase du jour, Problèmes. Le rituel Calcul mental est décrit dans tests/inventaire_donnees.py.

Les états sont lus dans le modèle des rituels (`ritPrefs()`, `Rituels.flash`, `RitLecture`, `Probleme`…) et dans les valeurs des
commandes par leur identifiant : la commande peut changer de place (tiroir, capsule), jamais d'identifiant ni d'effet.
Importé par tests/inventaire_donnees.py (écrans et fonctions inscrits à la fin de ce fichier-là)."""

# lecteur commun (le bouton « Arrêter » de la copie est lu sous son ancien texte « ■ Arrêter » : le ■ est devenu un pictogramme) : l'onglet, le niveau, le palier, les réglages repliés, la série gardée, les parties dépliées
_DEBUT = """(() => { const q = x => document.querySelector(x), v = x => q(x)?.value ?? null, s = x => [...document.querySelectorAll(x)];
 const base = { onglet: ritPrefs().onglet, niveau: q('#vueRituels [data-valeur-option].on')?.dataset.valeurOption ?? null, palier: q('#vueRituels [data-pal].on')?.dataset.pal ?? null,
  reglagesReplies: (q('.rituelReglagesReplier')?.title || '').startsWith('Afficher'), gardee: q('#vueRituels [data-ver]')?.getAttribute('aria-label') ?? null,
  ouverts: s('#vueRituels details').filter(d => d.open).map(d => d.querySelector('summary').textContent.trim().slice(0, 14)) };
 return { ...base, ...("""
_FIN = ") }; })()"


def lecteur(extra):
    return _DEBUT + extra + _FIN


# le même départ pour tous : ouvrir l'onglet du rituel, sans les barres de l'accueil
HORS = [
    ".ongletSegmente",
    "#engrenageRituels",
    "#boutonChoixDesTableaux",
    "#pastilleJour",
    "#chipRappel",
    "#chipPresents",
    "#chipCantine",
    "#chipDocs",
    "#chipProjecteur",
    "#chipSites",
]


def ecran(titre, ouvrir_js, extra, gestes_suite=()):
    """Décrit l'écran d'un rituel : le script qui l'ouvre, les zones relevées, ce qui est hors inventaire et le lecteur d'état."""
    return {
        "titre": titre,
        "ouvrir": [{"js": ouvrir_js, "attendre": 900}, *gestes_suite],
        "zones": ["#vueRituels", "#top"],
        "hors": HORS,
        "etat": lecteur(extra),
    }


# fonctions communes à tous les rituels
NIVEAU = (
    "niveau",
    "Niveau GS à CM2",
    [{"clic": '#vueRituels [data-valeur-option="CE1"]'}],
    ["#vueRituels [data-valeur-option]"],
)
PALIER = ("palier", "Palier : avec aide, en autonomie, approfondir", [{"clic": '[data-pal="etaye"]'}], ["[data-pal]"])
JUSQUA = ("jusqua", "Nombres jusqu'à", [{"saisir": {"sel": "#progressionLimite", "texte": "30"}}])
REPLIER = ("replier", "Replier les réglages", [{"clic": ".rituelReglagesReplier"}])
SEANCES = ("seances", "Menu des séances des rituels", [{"clic": "#boutonMenuSeances"}])
SAUVER = ("sauvegarder", "Sauvegarder les rituels", [{"clic": "#seancesSauver"}])
AIDE = (
    "bulles",
    "Aide : une bulle par commande (« ? »)",
    [{"clic": "#aideDuRituel"}],
    ["#aideDuRituel"],
    "document.querySelectorAll('.bulleAide').length",
)
GARDER = ("garder", "Garder cette série", [{"clic": "#vueRituels [data-ver]"}])


def imprimer(id_):
    return ("imprimer", "Imprimer (fenêtre du choix de la fiche)", [{"clic": "#" + id_, "attendre": 800}])


PDF = ("pdf", "Enregistrer en PDF (fenêtre du choix de la fiche)", [{"clic": ".rituelPdf"}])

# ============================================================ Flash Maths
ECRAN_FLASH = ecran(
    "Rituel Flash Maths",
    "Rituels.ouvrir('flash')",
    """{ min: v('#flashNombreMinimum'), max: v('#flashNombreMaximum'), reps: s('[data-representation-montree]').map(i => i.checked ? 1 : 0).join(''), duree: v('#flashDureeAffichage'),
  cartes: v('#rituelNombreCartesChoix'), phase: Rituels.flash.phase, nb: Rituels.flash.cartesMontrees, n: Rituels.flash.n, compteur: q('#flashCompteur')?.textContent ?? '',
  reponse: q('#boutonReponseFlash')?.getAttribute('aria-label') ?? null }""",
)
# l'affichage « sans limite » : la carte ne se cache pas toute seule pendant le geste
SANS_LIMITE = {"choisir": {"sel": "#flashDureeAffichage", "valeur": "0"}, "prep": True}
CARTE = {"clic": "#flSuiv", "prep": True}
F_FLASH = [
    AIDE,
    (
        "niveau",
        "Niveau GS à CM2",
        [{"clic": '#vueRituels [data-valeur-option="GS"]'}],
        ["#vueRituels [data-valeur-option]"],
    ),
    ("plage-min", "Nombres de… (début de la plage)", [{"saisir": {"sel": "#flashNombreMinimum", "texte": "3"}}]),
    ("plage-max", "… à (fin de la plage)", [{"saisir": {"sel": "#flashNombreMaximum", "texte": "12"}}]),
    (
        "representation",
        "Représentations montrées (dé, doigts, dizaines…)",
        [{"cocher": '[data-representation-montree="de"]'}],
        ["[data-representation-montree]"],
    ),
    ("duree", "Durée d'affichage de la carte", [{"choisir": {"sel": "#flashDureeAffichage", "valeur": "5"}}]),
    ("cartes", "Nombre de cartes de la série", [{"choisir": {"sel": "#rituelNombreCartesChoix", "valeur": "10"}}]),
    (
        "conseil",
        "Plage et représentations conseillées pour le niveau",
        [{"saisir": {"sel": "#flashNombreMaximum", "texte": "99"}, "prep": True}, {"clic": "#boutonPlageFlash"}],
    ),
    REPLIER,
    ("suivant", "Carte suivante", [SANS_LIMITE, {"clic": "#flSuiv"}]),
    ("reponse", "Montrer ou cacher la réponse", [SANS_LIMITE, CARTE, {"clic": "#boutonReponseFlash"}]),
    ("plan", "Imprimer le plan à plastifier", [{"clic": "#flPlan", "attendre": 600}]),
    ("corrige", "Corrigé de la série", [SANS_LIMITE, CARTE, {"clic": "#flCor"}]),
    SEANCES,
    SAUVER,
]

# ============================================================ Explorer un nombre : les cartes
ECRAN_NOMBRE = ecran(
    "Rituel Explorer un nombre (cartes)",
    "Rituels.ouvrir('nombre')",
    """{ vue: v('#reVue'), source: v('#nombreSource'), minuteur: v('#rituelMinuteurChoix'), cartes: s('#vueRituels .rituelCartesCarte').length, montrees: s('#vueRituels .rituelCartesCarte.vu').length,
  serie: s('#vueRituels .rituelCartesCarte').map(c => c.textContent.trim().slice(0, 70)).join('|'), corrigeDuPlan: !!q('#rcCor.on') }""",
)
F_NOMBRE = [
    AIDE,
    NIVEAU,
    PALIER,
    JUSQUA,
    ("vue", "Vue : cartes ou fleur", [{"choisir": {"sel": "#reVue", "valeur": "fleur"}}]),
    ("source", "D'où vient le nombre", [{"choisir": {"sel": "#nombreSource", "valeur": "jours"}}]),
    ("questions", "Choisir les questions affichées", [{"clic": "#rituelQuestionsBouton", "attendre": 500}]),
    ("minuteur", "Minuteur", [{"choisir": {"sel": "#rituelMinuteurChoix", "valeur": "60"}}]),
    REPLIER,
    ("suivant", "Réponse suivante", [{"clic": "#rcSuiv"}]),
    (
        "precedent",
        "Cacher la dernière réponse",
        [{"clic": "#rcSuiv", "prep": True}, {"clic": "#rcSuiv", "prep": True}, {"clic": "#rcPrec"}],
    ),
    ("tout", "Tout montrer", [{"clic": "#rcTout"}]),
    (
        "carte",
        "Montrer la réponse d'une carte",
        [{"clic": '.rituelCartesCarte[data-carte-numero="2"]'}],
        [".rituelCartesCarte"],
    ),
    ("nouvelle-serie", "Nouvelle série", [{"clic": "#rcNouv"}]),
    GARDER,
    imprimer("rcImp"),
    PDF,
    ("plan", "Imprimer le plan à plastifier", [{"clic": "#rcPlan", "attendre": 600}]),
    ("corrige-plan", "Corrigé du plan", [{"clic": "#rcCor"}]),
    SEANCES,
    SAUVER,
]

# ============================================================ Explorer un nombre : la fleur
ECRAN_FLEUR = ecran(
    "Rituel Explorer un nombre (fleur)",
    "Rituels.ouvrir('nombre')",
    """{ vue: v('#reVue'), source: v('#fleurSource'), coeur: v('#coeurCache'), petales: s('[data-pet]').map(b => b.classList.contains('on') ? 1 : 0).join(''),
  montres: RitFleur.vus.size, ids: (RitFleur.ids || []).length, tout: q('#flTout')?.getAttribute('aria-label') ?? null,
  coeurDuJour: q('#coeurDeLaFleurFiche')?.textContent.trim().slice(0, 20) ?? null }""",
    [{"choisir": {"sel": "#reVue", "valeur": "fleur"}, "attendre": 900}],
)
F_FLEUR = [
    AIDE,
    NIVEAU,
    PALIER,
    JUSQUA,
    ("vue", "Vue : cartes ou fleur", [{"choisir": {"sel": "#reVue", "valeur": "cartes"}}]),
    ("source", "D'où vient le nombre", [{"choisir": {"sel": "#fleurSource", "valeur": "jours"}}]),
    ("coeur", "Cacher le nombre au cœur de la fleur", [{"cocher": "#coeurCache"}]),
    ("petales", "Pétales à travailler", [{"clic": "#vueRituels details >> summary"}], ["#vueRituels summary"]),
    (
        "petale",
        "Allumer ou éteindre un pétale",
        [{"clic": "#vueRituels details >> summary", "prep": True}, {"clic": '[data-pet="lettres"]'}],
        ["[data-pet]"],
    ),
    REPLIER,
    ("petale-carte", "Montrer la réponse d'un pétale", [{"clic": ".fleurPetaleBouton"}], [".fleurPetaleBouton"]),
    (
        "coeur-bouton",
        "Révéler le nombre caché au cœur",
        [{"cocher": "#coeurCache", "prep": True}, {"clic": "#coeurDeLaFleurFiche"}],
    ),
    ("suivant", "Réponse suivante", [{"clic": "#flSuiv"}]),
    (
        "precedent",
        "Cacher la dernière réponse",
        [{"clic": "#flSuiv", "prep": True}, {"clic": "#flSuiv", "prep": True}, {"clic": "#flPrec"}],
    ),
    ("tout", "Tout montrer", [{"clic": "#flTout"}]),
    ("nouvelle-serie", "Nouvelle série", [{"clic": "#flNouv"}]),
    GARDER,
    imprimer("flImp"),
    PDF,
    SEANCES,
    SAUVER,
]

# ============================================================ Lecture flash
ECRAN_LECTURE = ecran(
    "Rituel Lecture flash",
    "Rituels.ouvrir('lecture')",
    """{ duree: v('#lectureFlashDuree'), nombre: v('#rituelNombreCartesChoix'), liste: q('#lectureFlashListe')?.textContent.trim() ?? null, phase: RitLecture.phase, i: RitLecture.i,
  mots: RitLecture.mots.length, mot: q('#lfM')?.getAttribute('aria-label') ?? null }""",
)
F_LECTURE = [
    AIDE,
    NIVEAU,
    PALIER,
    ("liste", "Modifier la liste de mots", [{"clic": "#lectureFlashListe", "attendre": 500}]),
    ("duree", "Durée d'affichage du mot", [{"choisir": {"sel": "#lectureFlashDuree", "valeur": "3"}}]),
    ("nombre", "Nombre de mots de la série", [{"choisir": {"sel": "#rituelNombreCartesChoix", "valeur": "8"}}]),
    REPLIER,
    (
        "suivant",
        "Mot suivant",
        # le mot se cache seul au bout d'une seconde : sur une machine chargée, l'état était parfois lu après (« cache »
        # au lieu de « montre ») ; aussitôt le clic fait, on arrête donc ce délai, et le mot reste montré pour la lecture
        [{"clic": "#lfS", "attendre": 0}, {"js": "clearTimeout(RitLecture.minut)", "attendre": 350}],
    ),
    (
        "remontrer",
        "Cacher ou remontrer le mot",
        [
            {"clic": "#lfS", "prep": True},
            # le mot se cache seul au bout d'une seconde : sur une machine chargée, il était parfois déjà caché quand le
            # clic arrivait, et l'œil le remontrait au lieu de le cacher ; on garde donc le mot montré jusqu'au clic
            {
                "js": "(() => { if (RitLecture.phase !== 'montre') RitLecture.montrer(); clearTimeout(RitLecture.minut); })()",
                "prep": True,
                "attendre": 100,
            },
            {"clic": "#lfM"},
        ],
    ),
    ("chrono", "Lecture chronométrée", [{"clic": "#lectureFlashChrono", "attendre": 500}]),
    (
        "plan",
        "Imprimer la liste plastifiée",
        [{"clic": "#lfPlan", "attendre": 800}],
        [],
        "document.getElementById('cadreImpressionRituel')?.contentDocument?.title ?? null",
    ),
    GARDER,
    imprimer("lfImp"),
    PDF,
    SEANCES,
    SAUVER,
]

# ============================================================ Mot et phrase du jour
ECRAN_MOT = ecran(
    "Rituel Mot et phrase du jour",
    "Rituels.ouvrir('mot')",
    """{ mot: v('#motDuJourChamp'), phrase: v('#phraseDuJourChamp'), verifier: !!q('#motVerifier')?.checked, seyes: !!q('#motCouleursReglure')?.checked, temps: v('#motTempsCopie'),
  affiches: s('#motMot, #motPhraseBloc').map(x => x.textContent.trim().slice(0, 24)).join('|'), copie: q('#motChronometreZone')?.textContent.trim().replace(/\\s+Arrêter/, '■ Arrêter').slice(0, 14) ?? null }""",
)
F_MOT = [
    AIDE,
    NIVEAU,
    ("mot", "Le mot du jour", [{"saisir": {"sel": "#motDuJourChamp", "texte": "chapeau"}}]),
    ("phrase", "La phrase du jour", [{"saisir": {"sel": "#phraseDuJourChamp", "texte": "Le chat dort."}}]),
    ("verifier", "Vérifier : montrer le mot et la phrase corrigés", [{"cocher": "#motVerifier"}]),
    ("sons", "Sons étudiés", [{"clic": "#motSonsEtudies", "attendre": 500}]),
    ("couleurs", "Couleurs de la réglure", [{"cocher": "#motCouleursReglure"}]),
    ("temps", "Durée de la copie", [{"choisir": {"sel": "#motTempsCopie", "valeur": "180"}}]),
    ("copie", "Lancer le minuteur de copie", [{"clic": "#motMinuteurCopie", "attendre": 600}]),
    (
        "plan",
        "Imprimer le plan à plastifier",
        [{"clic": "#mtPlan", "attendre": 800}],
        [],
        "document.getElementById('cadreImpressionRituel')?.contentDocument?.title ?? null",
    ),
    REPLIER,
    SEANCES,
    SAUVER,
]

# ============================================================ Problèmes
ECRAN_PB = ecran(
    "Rituel Problèmes",
    "Rituels.ouvrir('pb')",
    """{ limite: v('#progressionLimite'), mode: v('#progressionMode'), objectif: v('#progressionObjectif'), phase: Probleme.phase, nb: Probleme.nombreTires,
  aides: s('[data-aide].on').map(b => b.dataset.aide).join(), manipuler: q('#boutonManipulationProbleme')?.getAttribute('aria-pressed') ?? null,
  illustrer: q('#boutonIllustrationProbleme')?.getAttribute('aria-pressed') ?? null, enonce: (q('#vueRituels .pbEnonce, #vueRituels .enonce')?.textContent || '').trim().slice(0, 30),
  bilan: s('[data-bilan].on').map(b => b.dataset.bilan).join(), enseignees: s('[data-enseigne]').map(i => i.checked ? 1 : 0).join('') }""",
)
F_PB = [
    AIDE,
    NIVEAU,
    JUSQUA,
    (
        "pratique",
        "Pratique : apprendre, s'entraîner, revoir",
        [{"choisir": {"sel": "#progressionMode", "valeur": "revoir"}}],
    ),
    ("objectif", "Objectif : le type de problème", [{"choisir": {"sel": "#progressionObjectif", "valeur": "retrait"}}]),
    REPLIER,
    ("aide", "Aide : comprendre", [{"clic": '[data-aide="comprendre"]'}], ["[data-aide]"]),
    ("representation", "Représentation : le schéma", [{"clic": '[data-aide="schema"]'}]),
    ("dessiner", "Dessiner les objets de l'énoncé", [{"clic": "#boutonIllustrationProbleme", "attendre": 500}]),
    ("manipuler", "Manipuler les objets de l'énoncé", [{"clic": "#boutonManipulationProbleme", "attendre": 500}]),
    ("correction", "Correction", [{"clic": '[data-aide="correction"]'}]),
    ("nouveau", "Nouveau problème", [{"clic": "#pbSuiv"}]),
    GARDER,
    imprimer("pbImprimer"),
    PDF,
    (
        "progression",
        "Progression, conseils de la période",
        [{"clic": "#vueRituels details >> nth=0 >> summary"}],
        ["#vueRituels summary"],
    ),
    (
        "enseigne",
        "Progression : type enseigné",
        [{"clic": "#vueRituels details >> nth=0 >> summary", "prep": True}, {"cocher": '[data-enseigne="ajout"]'}],
        ["[data-enseigne]"],
    ),
    (
        "bilan",
        "Bilan : à reprendre, à consolider, à l'aise",
        [{"clic": "#vueRituels details >> nth=0 >> summary", "prep": True}, {"clic": '[data-bilan="aise"]'}],
        ["[data-bilan]"],
    ),
    SEANCES,
    SAUVER,
]

ECRANS_RITUELS = {
    "rituel-flash": ECRAN_FLASH,
    "rituel-nombre": ECRAN_NOMBRE,
    "rituel-fleur": ECRAN_FLEUR,
    "rituel-lecture": ECRAN_LECTURE,
    "rituel-mot": ECRAN_MOT,
    "rituel-pb": ECRAN_PB,
}
FONCTIONS_RITUELS = {
    "rituel-flash": F_FLASH,
    "rituel-nombre": F_NOMBRE,
    "rituel-fleur": F_FLEUR,
    "rituel-lecture": F_LECTURE,
    "rituel-mot": F_MOT,
    "rituel-pb": F_PB,
}
