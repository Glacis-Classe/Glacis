"""Inventaire de Préparer et de Résultats (28 novembre 2026) : les commandes de SORTIE de chaque outil de Préparer
(corrigé, nouveau tirage, imprimer, PDF, fichiers), les scénarios du Plan de classe et de la Structure de l'école, et la
barre de Résultats. Les réglages de chaque fiche (lignage, police, minutes, fond de carte…) ne changent pas ici :
ils restent dans leur formulaire, hors des zones relevées ici.

Les états sont lus par identifiant de commande dans la page : une commande peut changer d'aspect (icône), jamais
d'identifiant ni d'effet. Importé par tests/inventaire_donnees.py (écrans et fonctions inscrits à la fin de ce fichier-là).
"""

import json

# lecteur commun : l'outil, l'onglet, l'aperçu de la fiche (titre, pages, début du texte) et le corrigé montré ;
# le début du texte commence par la feuille de style de la page A4 : sa classe renommée (« pageA4 », renommage du
# 5 décembre 2026) est relue sous son ancien nom « a4p », pour que la valeur attendue reste la même
ETAT_PREP = """(() => { const q = x => document.querySelector(x), s = x => [...document.querySelectorAll(x)];
 return { outil: Preparer.outil, onglet: Preparer.onglet, titre: q('.editeurApercuEntete b')?.textContent.trim() ?? null,
  pages: s('#vuePreparer .a4Zone .pageA4, #vuePreparer .a4Zone > *').length, debut: (q('#vuePreparer .a4Zone')?.textContent ?? '').replace(/\\s+/g, ' ').replace(/\\bpageA4\\b/g, 'a4p').trim().slice(0, 90),
  corrigeVu: !!q('#cgVoirC, #caVoirC, #hgVoirC')?.checked, plan: q('#planChoisir option:checked')?.textContent ?? null,
  plans: s('#planChoisir option').length, scenario: q('#structureScenario option:checked')?.textContent ?? null, scenarios: s('#structureScenario option').length,
  mode: q('#vuePreparer [data-seq].on, #vuePreparer .plMode .on')?.textContent.trim() ?? null }; })()"""


def ecran(titre, outil, zones, ouvrir_suite=()):
    """Décrit l'écran d'un outil de Préparer : les gestes pour l'ouvrir, les zones relevées et ce qui est hors inventaire."""
    return {
        "titre": titre,
        "ouvrir": [
            {"js": "afficherVue('preparer')", "attendre": 600},
            {"js": f"Preparer.ouvrir('{outil}')", "attendre": 900},
            *ouvrir_suite,
        ],
        "zones": zones,
        "hors": [
            ".ongletSegmente",
            "#preparerReglageOutils",
            "#boutonChoixDesTableaux",
            "#pastilleJour",
            "#chipRappel",
            "#chipPresents",
            "#chipCantine",
            "#chipDocs",
            "#chipProjecteur",
            "#chipSites",
        ],
        "etat": ETAT_PREP,
    }


def imprimer(nom, id_):
    return ("imprimer", nom, [{"clic": "#" + id_, "attendre": 800}], ["#" + id_])


def pdf(nom, pdf_nom="Fiche"):
    """La fonction « PDF » d'un outil de Préparer : un clic sur le bouton de sortie, un téléchargement attendu."""
    return (
        "pdf",
        nom,
        [{"clic": '.boutonSortiePdf:not([data-pdf-nom$="- corrigé"])'}],
        [".boutonSortiePdf"],
        None,
        {"telechargement": True},
    )


# ============================================================ Modèles d'écriture
ECRAN_ECRITURE = ecran("Préparer › Modèles d'écriture (sortie)", "ecriture", ["#vuePreparer .editeurApercuEntete"])
F_ECRITURE = [
    (
        "imprimer",
        "Imprimer les modèles",
        [{"clic": "#meImp", "attendre": 800}],
        ["#meImp"],
        "(ModelesEcriture.dernier ? ModelesEcriture.dernier.title + '|' + ModelesEcriture.dernier.body.children.length : null)",
    ),
    pdf("Enregistrer les modèles en PDF", "Fiche"),
]

# ============================================================ Graphisme
# l'effet des frises au hasard est l'empreinte du HTML de la planche : ses classes et attributs renommés (renommage des
# noms du HTML du 6 décembre 2026) y sont relus sous leur ancien nom, pour que la valeur attendue reste la même
ANCIENS_NOMS_GRAPHISME = {
    "caseACocher": "ck",
    "graphismeBandes": "grB",
    "graphismePlanche": "grBs",
    "graphismeConsigne": "grCo",
    "graphismeFrise": "grF",
    "graphismeFormulaireFrises": "grFs",
    "graphismeFormulaireFrise": "grFr",
    "graphismeIconeMotif": "grIc",
    "graphismeListe": "grL",
    "graphismeBandeSvg": "grS",
    "graphismeAjouterFrise": "grAdd",
    "graphismeTitre": "grT",
    "graphismeZones": "grZ",
    "data-frise": "data-i",
    "data-deplacement": "data-m",
    "data-plein": "data-p",
    "data-champ": "data-f",
    "data-reglage": "data-s",
    "pastillesTeintes": "meCs",
    "pastilleTeinte": "meC",
    "pageA4": "a4p",
    "ficheA4EnTete": "a4T",
    "ficheA4PrenomDate": "a4Ch",
    "coinDeFicheA4": "a4Cor",
    "feuilleImpressionFiche": "a4PrintF",
}
ECRAN_GRAPHISME = ecran("Préparer › Graphisme (sortie)", "graphisme", ["#vuePreparer .editeurApercuEntete"])
F_GRAPHISME = [
    (
        "frises-hasard",
        "Frises au hasard",
        [{"clic": "#grHas"}],
        ["#grHas"],
        "(() => { let html = document.querySelector('#graphismeZone').innerHTML; for (const [nouveau, ancien] of "
        + json.dumps(list(ANCIENS_NOMS_GRAPHISME.items()))
        + ") html = html.replace(new RegExp('(?<![\\\\w-])' + nouveau + '(?![\\\\w-])', 'g'), ancien);"
        + " return [...html].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7); })()",
    ),
    imprimer("Imprimer la fiche", "grImp"),
    pdf("Enregistrer la fiche en PDF", "Fiche"),
]

# ============================================================ Conjugaison
ECRAN_CONJUGAISON = ecran("Préparer › Conjugaison (sortie)", "conjugaison", ["#vuePreparer .editeurApercuEntete"])
F_CONJUGAISON = [
    ("voir-corrige", "Voir le corrigé dans l'aperçu", [{"cocher": "#cgVoirC"}], ["#cgVoirC"]),
    (
        "tirage",
        "Nouveau tirage",
        [{"clic": "#cgTir"}],
        ["#cgTir"],
        "[...(document.querySelector('#conjugaisonZone')?.innerText || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)",
    ),
    imprimer("Imprimer la fiche", "cgImp"),
    ("imprimer-corrige", "Imprimer le corrigé", [{"clic": "#cgImpC", "attendre": 800}], ["#cgImpC"]),
    pdf("Enregistrer la fiche en PDF", "Fiche"),
    (
        "pdf-corrige",
        "Enregistrer le corrigé en PDF",
        [{"clic": '.boutonSortiePdf[data-pdf-nom$="- corrigé"]'}],
        [],
        None,
        {"telechargement": True},
    ),
]

# ============================================================ Cartes
ECRAN_CARTES = ecran("Préparer › Cartes (sortie)", "cartes", ["#vuePreparer .editeurApercuEntete"])
F_CARTES = [
    ("voir-corrige", "Voir le corrigé dans l'aperçu", [{"cocher": "#caVoirC"}], ["#caVoirC"]),
    imprimer("Imprimer la carte", "caImp"),
    ("imprimer-corrige", "Imprimer le corrigé", [{"clic": "#caImpC", "attendre": 800}], ["#caImpC"]),
    pdf("Enregistrer la carte en PDF", "Fiche"),
    (
        "pdf-corrige",
        "Enregistrer le corrigé en PDF",
        [{"clic": '.boutonSortiePdf[data-pdf-nom$="- corrigé"]'}],
        [],
        None,
        {"telechargement": True},
    ),
]

# ============================================================ Compteurs
ECRAN_COMPTEURS = ecran("Préparer › Compteurs (sortie)", "compteurs", ["#vuePreparer .editeurApercuEntete"])
F_COMPTEURS = [
    imprimer("Imprimer la fiche", "cptImp"),
    pdf("Enregistrer la fiche en PDF", "Fiche"),
]

# ============================================================ Plan de classe : scénarios et sorties
ECRAN_PLAN_CLASSE = ecran(
    "Préparer › Plan de classe (plans et sorties)",
    "plan",
    ["#vuePreparer .editeurLigne:has(> #planChoisir)", "#vuePreparer .planBas"],
)
F_PLAN_CLASSE = [
    ("nouveau", "Nouveau plan", [{"clic": "#planNouveau", "attendre": 400}], ["#planNouveau"]),
    ("dupliquer", "Dupliquer le plan", [{"clic": "#planDupliquer", "attendre": 400}], ["#planDupliquer"]),
    ("renommer", "Renommer le plan", [{"clic": "#planRenommer", "attendre": 400}], ["#planRenommer"]),
    ("supprimer", "Supprimer le plan", [{"clic": "#planSupprimer", "attendre": 400}], ["#planSupprimer"]),
    imprimer("Imprimer le plan", "plImp"),
    pdf("Enregistrer le plan en PDF", "Fiche"),
    ("image", "Image du plan (PNG)", [{"clic": "#planImagePng"}], ["#planImagePng"], None, {"telechargement": True}),
    ("etiquettes", "Étiquettes des prénoms", [{"clic": "#planEtiquettes", "attendre": 800}], ["#planEtiquettes"]),
    (
        "fichier",
        "Fichier du plan (enregistrer)",
        [{"clic": "#planExporter"}],
        ["#planExporter"],
        None,
        {"telechargement": True},
    ),
    (
        "ouvrir-fichier",
        "Ouvrir un fichier de plan (demande le fichier)",
        [
            {
                "js": "document.getElementById('planImporter').addEventListener('click', e => { window.__choix = (window.__choix || 0) + 1; e.preventDefault(); }, true)",
                "prep": True,
            },
            {"clic": "#planOuvrirFichier"},
        ],
        ["#planOuvrirFichier"],
        "window.__choix || 0",
    ),
    (
        "choisir",
        "Choisir un autre plan",
        [
            {"clic": "#planDupliquer", "attendre": 400, "prep": True},
            {"choisir": {"sel": "#planChoisir", "rang": 0}, "attendre": 300},
        ],
        ["#planChoisir"],
    ),
]

# ============================================================ Structure de l'école : scénarios et sorties
ECRAN_STRUCTURE = ecran(
    "Préparer › Structure de l'école (scénarios et sorties)",
    "structure",
    ["#vuePreparer .editeurLigne:has(> #structureScenario)", "#vuePreparer .editeurApercuEntete"],
)
F_STRUCTURE = [
    ("nouveau", "Nouveau scénario", [{"clic": "#structureNouveau", "attendre": 400}], ["#structureNouveau"]),
    ("dupliquer", "Dupliquer le scénario", [{"clic": "#structureDupliquer", "attendre": 400}], ["#structureDupliquer"]),
    ("renommer", "Renommer le scénario", [{"clic": "#structureRenommer", "attendre": 400}], ["#structureRenommer"]),
    ("supprimer", "Supprimer le scénario", [{"clic": "#structureSupprimer", "attendre": 400}], ["#structureSupprimer"]),
    (
        "choisir",
        "Choisir un autre scénario",
        [
            {"clic": "#structureDupliquer", "attendre": 400, "prep": True},
            {"choisir": {"sel": "#structureScenario", "rang": 0}, "attendre": 300},
        ],
        ["#structureScenario"],
    ),
    (
        "ajouter-classe",
        "Ajouter une classe",
        [{"clic": "#structureAjouterClasse", "attendre": 300}],
        ["#structureAjouterClasse"],
        "document.querySelectorAll('#vuePreparer .structureClasses > *').length",
    ),
    imprimer("Imprimer la structure", "seImp"),
    pdf("Enregistrer la structure en PDF", "Fiche"),
]

# ============================================================ Fiches de préparation (Ma journée)
ETAT_FICHES = """(() => { const q = x => document.querySelector(x), s = x => [...document.querySelectorAll(x)];
 return { outil: Preparer.outil, onglet: Preparer.onglet, editeur: !!q('#fpImp'), titre: q('.editeurApercuEntete b')?.textContent.trim() ?? null,
  fiches: s('#vuePreparer .ficheCartePreparation, #vuePreparer [data-fiche]').length }; })()"""
ECRAN_FICHES = ecran(
    "Préparer › Fiches de préparation (sorties)",
    "fiches",
    ["#journeeFichesPreparation", "#vuePreparer .editeurApercuEntete"],
)
ECRAN_FICHES["etat"] = ETAT_FICHES
EDITEUR = {"clic": "#nouvelleFichePreparation", "attendre": 700, "prep": True}
F_FICHES = [
    (
        "nouvelle",
        "Nouvelle fiche",
        [{"clic": "#nouvelleFichePreparation", "attendre": 700}],
        ["#nouvelleFichePreparation", "#ficheEcrireLaPremiere"],
    ),
    (
        "dupliquer",
        "Dupliquer la fiche",
        [
            EDITEUR,
            {"saisir": {"sel": "#ficheTitreChamp", "texte": "Séance d'essai"}, "prep": True},
            {"clic": "#ficheDupliquer", "attendre": 500},
        ],
        ["#ficheDupliquer"],
        "FichesPrep.liste().length",
    ),
    ("supprimer", "Supprimer la fiche", [EDITEUR, {"clic": "#ficheSupprimer", "attendre": 500}], ["#ficheSupprimer"]),
    (
        "retour",
        "Revenir à la liste des fiches",
        [EDITEUR, {"clic": "#ficheRetourListe", "attendre": 500}],
        ["#ficheRetourListe"],
    ),
    ("imprimer", "Imprimer la fiche", [EDITEUR, {"clic": "#fpImp", "attendre": 800}], ["#fpImp"]),
    (
        "pdf",
        "Enregistrer la fiche en PDF",
        [EDITEUR, {"clic": ".boutonSortiePdf"}],
        [".boutonSortiePdf"],
        None,
        {"telechargement": True},
    ),
]

# ============================================================ Résultats : la ligne d'options de chaque vue
ETAT_RES = """(() => { const s = x => [...document.querySelectorAll(x)];
 return { vue: Resultats.vue, mode: Resultats.mode ?? null, periode: Resultats.per ?? null,
  actifs: s('#resultatsSousOnglets .on').map(b => b.textContent.trim()).join('|'), fenetres: s('.fondDeDialogue').length }; })()"""


def ecran_res(titre, vue):
    """Décrit un onglet de Résultats : les gestes pour l'ouvrir, les zones relevées et ce qui est hors inventaire."""
    return {
        "titre": titre,
        "ouvrir": [
            {"js": f"(async () => {{ Resultats.vue = '{vue}'; await Resultats.ouvrir(); }})()", "attendre": 900}
        ],
        "zones": ["#resultatsSousOnglets"],
        "hors": [
            ".ongletSegmente",
            "#boutonChoixDesTableaux",
            "#pastilleJour",
            "#chipRappel",
            "#chipPresents",
            "#chipCantine",
            "#chipDocs",
            "#chipProjecteur",
            "#chipSites",
        ],
        "etat": ETAT_RES,
    }


ECRAN_RES_SAISIE = ecran_res("Résultats › Saisie (ligne d'options)", "saisie")
F_RES_SAISIE = [
    ("mode", "Évaluer ou organiser", [{"clic": '[data-mode="org"]'}], ["[data-mode]", "[data-disc]"]),
    ("periode", "Période (toute l'année, P1 à P5)", [{"clic": '[data-per="2"]'}], ["[data-per]"]),
    (
        "depuis-programme",
        "Ajouter des compétences depuis le programme",
        [{"clic": "#resultatsDepuisProgramme", "attendre": 500}],
        ["#resultatsDepuisProgramme"],
    ),
    (
        "competence-libre",
        "Ajouter une compétence libre",
        [{"clic": "#resultatsCompetenceLibre", "attendre": 500}],
        ["#resultatsCompetenceLibre"],
    ),
]
ECRAN_RES_APPR = ecran_res("Résultats › Appréciations (ligne d'options)", "appr")
F_RES_APPR = [
    (
        "periode",
        "Période du livret (P1 à P5)",
        [{"clic": '[data-periode-appreciation="3"]'}],
        ["[data-periode-appreciation]"],
    ),
    (
        "regroupement",
        "Par élève ou par discipline",
        [{"clic": '[data-mode-appreciation="disc"]'}],
        ["[data-mode-appreciation]"],
    ),
    (
        "livret",
        "Livret scolaire (LSU)",
        [{"clic": "#resultatsInfosLivret", "attendre": 500}],
        ["#resultatsInfosLivret"],
    ),
]
ECRAN_RES_BILAN = ecran_res("Résultats › Bilan (ligne d'options)", "bilan")
F_RES_BILAN = [
    (
        "vue",
        "La classe, un élève, par compétence",
        [{"clic": '[data-sous-vue-resultats="eleve"]'}],
        ["[data-sous-vue-resultats]"],
    ),
    ("periode", "Période (toute l'année, P1 à P5)", [{"clic": '[data-per="2"]'}], ["[data-per]"]),
    ("note", "Note : aucune, sur 10, sur 20", [{"clic": '[data-note="10"]'}], ["[data-note]"]),
    (
        "imprimer",
        "Imprimer le bilan",
        [
            {
                "js": "(() => { Resultats.donnees().competences.push({ id: 'cmp1', disc: 'francais', lib: 'Lire des mots', per: [1, 2, 3, 4, 5] }); Resultats.ecrire(true); Resultats.rendre(); })()",
                "prep": True,
                "attendre": 500,
            },
            {"clic": "#resultatsImprimer", "attendre": 800},
        ],
        ["#resultatsImprimer"],
    ),
]

ECRANS_PREPARER = {
    "res-saisie": ECRAN_RES_SAISIE,
    "res-appr": ECRAN_RES_APPR,
    "res-bilan": ECRAN_RES_BILAN,
    "prep-fiches": ECRAN_FICHES,
    "prep-ecriture": ECRAN_ECRITURE,
    "prep-graphisme": ECRAN_GRAPHISME,
    "prep-conjugaison": ECRAN_CONJUGAISON,
    "prep-cartes": ECRAN_CARTES,
    "prep-compteurs": ECRAN_COMPTEURS,
    "prep-plan": ECRAN_PLAN_CLASSE,
    "prep-structure": ECRAN_STRUCTURE,
}
BULLES = "document.querySelectorAll('.bulleAide').length"
AIDE_PREPARER = (
    "bulles",
    "Aide : une bulle par commande (« ? »)",
    [{"clic": "#preparerAide"}],
    ["#preparerAide"],
    BULLES,
)
AIDE_RESULTATS = (
    "bulles",
    "Aide : une bulle par commande (« ? »)",
    [{"clic": "#resultatsBoutonAide"}],
    ["#resultatsBoutonAide"],
    BULLES,
)
FONCTIONS_PREPARER = {
    "res-saisie": F_RES_SAISIE,
    "res-appr": F_RES_APPR,
    "res-bilan": F_RES_BILAN,
    "prep-fiches": F_FICHES,
    "prep-ecriture": F_ECRITURE,
    "prep-graphisme": F_GRAPHISME,
    "prep-conjugaison": F_CONJUGAISON,
    "prep-cartes": F_CARTES,
    "prep-compteurs": F_COMPTEURS,
    "prep-plan": F_PLAN_CLASSE,
    "prep-structure": F_STRUCTURE,
}
for _cle in FONCTIONS_PREPARER:
    FONCTIONS_PREPARER[_cle] = [AIDE_RESULTATS if _cle.startswith("res-") else AIDE_PREPARER, *FONCTIONS_PREPARER[_cle]]
