"""Inventaire de l'harmonisation (28 novembre 2026) : les barres d'options des Tableaux qui n'avaient pas encore
d'inventaire (Tableau blanc, Lignages, Opérations, Géométrie, Lecture ; la Numération est dans inventaire_donnees.py, sauf ses
commandes quand le tableau porte plusieurs nombres).
Chaque commande de la barre, un geste d'utilisateur ; l'état se lit dans le modèle (préférences du tableau, états des
opérations, nombre d'éléments posés), jamais dans la forme d'une commande : une icône peut remplacer un mot sans changer
la valeur attendue. Relevé sur l'application NON modifiée."""

import subprocess
from pathlib import Path


def _formes_du_tableau():
    """Les formes renommées des préférences du tableau (src/coeur/noms-des-formats.js, programme du 4 décembre 2026) :
    [chemin sous « tableau », {nouveau: ancien}], les plus profondes d'abord."""
    lire = (
        "import { NOMS_DES_FORMATS as table } from './src/coeur/noms-des-formats.js';"
        "const liste = [];"
        "for (const forme of Object.values(table)) if (forme.applique)"
        " for (const chemin of forme.sources['dossier:prefs'] || [])"
        " if (chemin.startsWith('tableau.')) liste.push([chemin.slice(8), forme.autrefois]);"
        "liste.sort((a, b) => b[0].split('.').length - a[0].split('.').length);"
        "console.log(JSON.stringify(liste));"
    )
    sortie = subprocess.run(
        ["node", "--input-type=module", "-e", lire],
        cwd=Path(__file__).resolve().parent.parent,
        capture_output=True,
        text=True,
        check=True,
    )
    return sortie.stdout.strip()


# Le lecteur relit les préférences sous leurs ANCIENS noms (programme du 4 décembre 2026 : propriétés renommées, la
# conversion des noms relit les anciens fichiers) : on change la façon de lire l'état, jamais la valeur attendue.
ANCIENS_NOMS = (
    "const anciensNoms = t => { const copie = structuredClone(t), formes = "
    + _formes_du_tableau()
    + """;
 const suivre = (valeurs, morceau) => { const liste = morceau.endsWith('[]'), nom = liste ? morceau.slice(0, -2) : morceau;
  const vus = valeurs.flatMap(v => v && typeof v === 'object' ? (nom === '*' ? Object.values(v) : nom in v ? [v[nom]] : []) : []);
  return liste ? vus.flatMap(v => (Array.isArray(v) ? v : [])) : vus; };
 for (const [chemin, autrefois] of formes)
  for (const objet of chemin.split('.').reduce(suivre, [copie]))
   if (objet && typeof objet === 'object' && !Array.isArray(objet)) {
    const avant = Object.entries(objet); for (const k of Object.keys(objet)) delete objet[k];
    for (const [k, v] of avant) objet[k in autrefois ? autrefois[k] : k] = v; }
 return copie; };"""
)

# lecteur commun : le type affiché, ses préférences, ce qui est posé sur la feuille, l'historique (annuler / rétablir)
ETAT_TAB = (
    """(() => { """
    + ANCIENS_NOMS
    + """ const t = anciensNoms(Tableau.prefs()), s = x => [...document.querySelectorAll(x)], q = x => document.querySelector(x);
 return { type: t.type, prefs: JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'pages'))).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID'), posesBlanc: s('#surfaceDuTableau .tableauBlancElement, #surfaceDuTableau .tbTxt, #surfaceDuTableau .tbEti').length,
  ops: JSON.stringify((typeof OpsTab !== 'undefined' ? OpsTab.etats : []).map(e => e && { k: e.k, s: [...e.saisies], v: [...e.verif] })),
  opsEtape: s('#vueDesTableaux .poEt.on, #vueDesTableaux .poPas.on').length, titreOps: (q('#vueDesTableaux .poInfo, #vueDesTableaux .tbInfo')?.textContent || '').trim().slice(0, 60),
  annuler: !q('#tbAnnuler')?.disabled, retablir: !q('#tbRetablir')?.disabled, geoPosees: s('#surfaceDuTableau [data-geo], #surfaceDuTableau .geoInst').length,
  geoSel: s('#surfaceDuTableau .geoSel, #surfaceDuTableau [data-sel=\"1\"]').length, texteLecture: (q('#surfaceDuTableau .lcTexte')?.textContent || '').trim().slice(0, 50),
  ecriture: JSON.stringify(Store.get('prefs').ecriture ?? null), fichiers: window.__fic || 0,
  seances: (Store.get('prefs').tableau?.pages || []).length }; })()"""
)

ZONES = [
    "#vueDesTableaux .barreDesTableaux, #vueDesTableaux .optionsDuTableau, #tbBarre, #tableauPageDroite",
    "#surfaceDuTableau",
]


def ecran(titre, type_):
    """Décrit l'écran d'un type de tableau : le geste qui l'ouvre, les zones relevées et ce qui est hors inventaire."""
    return {
        "titre": titre,
        "ouvrir": [{"js": f"Tableau.ouvrir('{type_}')", "attendre": 900}],
        "zones": ZONES,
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
        "etat": ETAT_TAB,
    }


# ---- les trois commandes d'historique, communes à tous les tableaux ----
def historique(prep, prep_vider=None):
    return [
        ("annuler", "Annuler (Ctrl+Z)", [*prep, {"clic": "#tbAnnuler"}], ["#tbAnnuler"]),
        (
            "retablir",
            "Rétablir (Ctrl+Y)",
            [*prep, {"clic": "#tbAnnuler", "prep": True}, {"clic": "#tbRetablir"}],
            ["#tbRetablir"],
        ),
        ("tout-effacer", "Tout supprimer sur ce tableau", [*(prep_vider or prep), {"clic": "#tbVider"}], ["#tbVider"]),
    ]


NIVEAU = (
    "niveau",
    "Niveau : CP, CE1 et plus",
    [{"clic": '#vueDesTableaux [data-valeur-option="ce"]'}],
    ["#vueDesTableaux [data-valeur-option]"],
)
# le sélecteur de fichier n'est pas observable : on compte les demandes de choix d'un fichier
COMPTER_FICHIERS = {
    "js": "(() => { window.__fic = 0; HTMLInputElement.prototype.click = (o => function () { if (this.type === 'file') { window.__fic++; return; } return o.apply(this, arguments); })(HTMLInputElement.prototype.click); })()",
    "prep": True,
}
IMAGE = (
    "image",
    "Image ou PDF à poser sur la feuille",
    [COMPTER_FICHIERS, {"clic": "#acImg", "attendre": 500}],
    ["#acImg"],
)
# un texte posé sur le tableau blanc (sans passer par la fenêtre de saisie)
POSER_TEXTE = {
    "js": "Tableau.regBlanc(l => l.push({ id: 'eessai', kind: 'texte', police: 'script', texte: 'Bonjour', taille: 3.2, x: 0.3, y: 0.3 }))",
    "prep": True,
    "attendre": 300,
}
# un réglage changé : de quoi annuler, rétablir, tout effacer
CHANGER_BLANC = {"choisir": {"sel": "#tableauxReglureBlanc", "valeur": "carreaux"}, "prep": True}
CHANGER_LIGNES = {"choisir": {"sel": "#tableauxReglure", "valeur": "carreaux"}, "prep": True}

# ============================================================ Tableau blanc
ECRAN_BLANC = ecran("Tableau blanc", "blanc")
F_BLANC = [
    NIVEAU,
    (
        "reglure",
        "Réglure : Seyès, lignes simples, petits carreaux, uni",
        [{"choisir": {"sel": "#tableauxReglureBlanc", "valeur": "carreaux"}}],
        ["#tableauxReglureBlanc"],
    ),
    ("texte", "Poser un texte", [{"clic": "#acTxt", "attendre": 500}], ["#acTxt"]),
    ("etiquettes", "Poser des étiquettes", [{"clic": "#acEti", "attendre": 500}], ["#acEti"]),
    IMAGE,
    *historique([CHANGER_BLANC], [POSER_TEXTE]),
]

# ============================================================ Tableau avec lignages
ECRAN_LIGNES = ecran("Tableau avec lignages", "lignes")
F_LIGNES = [
    (
        "support-a5",
        "Support : cahier A5",
        [{"clic": '#vueDesTableaux [data-support-format="A5"]'}],
        ["#vueDesTableaux [data-support-format]"],
    ),
    ("support-a4", "Support : feuille A4", [{"clic": '#vueDesTableaux [data-support-format="A4"]'}], []),
    (
        "reglure",
        "Réglure : Seyès 2 mm, 2,5 mm, 3 mm, lignes simples, carreaux, uni",
        [{"choisir": {"sel": "#tableauxReglure", "valeur": "carreaux"}}],
        ["#tableauxReglure"],
    ),
    (
        "taille",
        "Taille des lignes (2,5 à 14)",
        [{"curseur": {"sel": "#tableauxTailleLignes", "valeur": "10"}}],
        ["#tableauxTailleLignes"],
    ),
    ("marge", "Marge rouge", [{"clic": "#tableauxMarge"}], ["#tableauxMarge"]),
    NIVEAU,
    IMAGE,
    *historique([CHANGER_LIGNES]),
]

# ============================================================ Opérations
ECRAN_OPS = ecran("Opérations posées", "ops")
PREP_OPS = [{"clic": "#operationPoseePoser", "prep": True, "attendre": 400}]
F_OPS = [
    (
        "nombre-ops",
        "Nombre d'opérations affichées (1 à 4)",
        [{"clic": '#vueDesTableaux [data-nbo="2"]'}],
        ["#vueDesTableaux [data-nbo]"],
    ),
    (
        "operation",
        "Opération : addition, soustraction, multiplication, division",
        [{"choisir": {"sel": "#operationPoseeType", "valeur": "cas"}}],
        ["#operationPoseeType"],
    ),
    (
        "premier",
        "Premier nombre",
        [{"saisir": {"sel": "#operationPoseePremier", "texte": "905", "puis": "Enter"}}],
        ["#operationPoseePremier"],
    ),
    (
        "second",
        "Second nombre",
        [{"saisir": {"sel": "#operationPoseeSecond", "texte": "487", "puis": "Enter"}}],
        ["#operationPoseeSecond"],
    ),
    (
        "poser",
        "Poser l'opération",
        [
            {"saisir": {"sel": "#operationPoseePremier", "texte": "905", "puis": "Tab"}, "prep": True},
            {"clic": "#operationPoseePoser"},
        ],
        ["#operationPoseePoser"],
    ),
    (
        "chiffres-a",
        "Chiffres du premier nombre (1 à 6)",
        [{"choisir": {"sel": "#operationPoseeChiffresPremier", "valeur": "4"}}],
        ["#operationPoseeChiffresPremier"],
    ),
    (
        "chiffres-b",
        "Chiffres du second nombre (1 à 3)",
        [{"choisir": {"sel": "#operationPoseeChiffresSecond", "valeur": "3"}}],
        ["#operationPoseeChiffresSecond"],
    ),
    (
        "decimales",
        "Entiers ou décimaux (0 à 3 chiffres après la virgule)",
        [{"choisir": {"sel": "#operationPoseeDecimaux", "valeur": "2"}}],
        ["#operationPoseeDecimaux"],
    ),
    (
        "hasard",
        "Au hasard : deux nombres tirés selon les réglages",
        [{"clic": "#operationPoseeHasard", "attendre": 400}],
        ["#operationPoseeHasard"],
    ),
    (
        "explications",
        "Explications (étape par étape)",
        [{"clic": "#operationPoseeExplications"}],
        ["#operationPoseeExplications"],
    ),
    (
        "illustration",
        "Illustration (matériel)",
        [{"clic": "#operationPoseeIllustration"}],
        ["#operationPoseeIllustration"],
    ),
    (
        "taille",
        "Taille de l'opération (2,5 à 8)",
        [{"curseur": {"sel": "#operationPoseeTaille", "valeur": "7"}}],
        ["#operationPoseeTaille"],
    ),
    ("etape-suivante", "Étape suivante (Espace)", [*PREP_OPS, {"clic": "#acPoS"}], ["#acPoS"]),
    (
        "etape-precedente",
        "Étape précédente (←)",
        [*PREP_OPS, {"clic": "#acPoS", "prep": True}, {"clic": "#acPoP"}],
        ["#acPoP"],
    ),
    ("tout", "Tout : afficher toutes les étapes", [*PREP_OPS, {"clic": "#acPoT"}], ["#acPoT"]),
    ("verifier", "Vérifier les cases remplies", [*PREP_OPS, {"clic": "#acPoV"}], ["#acPoV"]),
    (
        "case",
        "Remplir une case de l'opération",
        [*PREP_OPS, {"saisir": {"sel": "#vueDesTableaux input.champOperationPosee >> nth=0", "texte": "3"}}],
        ["input.champOperationPosee"],
    ),
    *historique(
        PREP_OPS,
        [
            *PREP_OPS,
            {"saisir": {"sel": "#vueDesTableaux input.champOperationPosee >> nth=0", "texte": "3"}, "prep": True},
        ],
    ),
]

# ============================================================ Géométrie
ECRAN_GEO = ecran("Géométrie", "geometrie")
PREP_GEO = [
    {
        "js": "(() => { Geometrie.ajouterInstrument('regle', 10); Geometrie.selectionner([Geometrie.reglages().figures.at(-1).id]); })()",
        "prep": True,
        "attendre": 300,
    }
]
F_GEO = [
    ("quadrillage", "Quadrillage affiché ou non", [{"clic": "#geometrieQuadrillage"}], ["#geometrieQuadrillage"]),
    (
        "aimant",
        "Aimant : les instruments se calent sur le quadrillage",
        [{"clic": "#geometrieAimant"}],
        ["#geometrieAimant"],
    ),
    ("tourner", "Tourner l'instrument choisi", [*PREP_GEO, {"clic": "#geometrieTourner"}], ["#geometrieTourner"]),
    ("retirer", "Retirer l'instrument choisi", [*PREP_GEO, {"clic": "#geometrieSupprimer"}], ["#geometrieSupprimer"]),
    *historique(PREP_GEO),
]

# ============================================================ Lecture
ECRAN_LECTURE = ecran("Lecture", "lecture")
TEXTE_LECTURE = {
    "js": "Lecture.regler(l => { l.source = { type: 'texte' }; l.texte = 'Le chat dort sur le tapis.'; }); Tableau.ouvrir('lecture')",
    "prep": True,
    "attendre": 600,
}
EN_DOCUMENT = {"clic": '#vueDesTableaux [data-lecture-affichage="document"]', "attendre": 400, "prep": True}
# le choix du texte ne s'enregistre pas : son effet se lit sur les boutons
CHOIX_DU_TEXTE = """[...document.querySelectorAll('#vueDesTableaux :is([data-lecture-etendue], [data-lecture-geste])')]
  .map(bouton => bouton.textContent + ' : ' + bouton.getAttribute('aria-pressed'))"""
F_LECTURE = [
    (
        "affichage",
        "Affichage : texte ou syllabaire",
        [{"clic": '#vueDesTableaux [data-lecture-affichage="syllabaire"]', "attendre": 400}],
        ["#vueDesTableaux [data-lecture-affichage]"],
    ),
    (
        "affichage-document",
        "Affichage : le document lui-même",
        [{"clic": '#vueDesTableaux [data-lecture-affichage="document"]', "attendre": 400}],
        ["#vueDesTableaux [data-lecture-affichage]"],
    ),
    (
        "document-etendue",
        "Document : colorier seulement le texte choisi",
        [EN_DOCUMENT, {"clic": '#vueDesTableaux [data-lecture-etendue="choix"]', "attendre": 400}],
        ["#vueDesTableaux [data-lecture-etendue]"],
        CHOIX_DU_TEXTE,
    ),
    (
        "document-geste",
        "Document : choisir mot à mot ou d'un rectangle",
        [
            EN_DOCUMENT,
            {"clic": '#vueDesTableaux [data-lecture-etendue="choix"]', "attendre": 400, "prep": True},
            {"clic": '#vueDesTableaux [data-lecture-geste="rectangle"]', "attendre": 400},
        ],
        ["#vueDesTableaux [data-lecture-geste]"],
        CHOIX_DU_TEXTE,
    ),
    (
        "document-pose",
        "Document : poser des couleurs, des ponts, ou les deux",
        [EN_DOCUMENT, {"choisir": {"sel": "#lecturePose", "valeur": "ponts"}}],
        ["#lecturePose"],
    ),
    (
        "document-impression",
        "Document : imprimer en couleur ou en noir et blanc",
        [EN_DOCUMENT, {"clic": '#vueDesTableaux [data-lecture-impression="noir"]', "attendre": 400}],
        ["#vueDesTableaux [data-lecture-impression]"],
    ),
    (
        "syllabes-orales",
        "Syllabes orales",
        [{"clic": '#vueDesTableaux [data-lecture-mode="orales"]'}],
        ["#vueDesTableaux [data-lecture-mode]"],
    ),
    (
        "couleurs",
        "Couleurs des syllabes (2, 3 ou aucune)",
        [{"choisir": {"sel": "#lectureCouleurs", "valeur": "3"}}],
        ["#lectureCouleurs"],
    ),
    (
        "teintes",
        "Choisir les couleurs des syllabes",
        [{"clic": "#lectureTeintes", "attendre": 400}],
        ["#lectureTeintes"],
    ),
    ("points", "Points sous les lettres muettes", [{"clic": "#lecturePonts"}], ["#lecturePonts"]),
    ("muettes", "Lettres muettes en gris", [{"clic": "#lectureMuettes"}], ["#lectureMuettes"]),
    ("blocs", "Blocs Lecture Piano", [{"clic": "#lectureBlocs"}], ["#lectureBlocs"]),
    ("liaisons", "Liaisons", [{"clic": "#lectureEFinal"}], ["#lectureEFinal"]),
    (
        "police",
        "Écriture : script, cursive, capitales",
        [{"choisir": {"sel": "#lecturePolice", "valeur": "capitales"}}],
        ["#lecturePolice"],
    ),
    (
        "taille",
        "Taille du texte (1,4 à 7)",
        [{"curseur": {"sel": "#lectureTaille", "valeur": "5"}}],
        ["#lectureTaille"],
    ),
    (
        "interligne",
        "Interligne (1,5 à 3,4)",
        [{"curseur": {"sel": "#lectureInterligne", "valeur": "3"}}],
        ["#lectureInterligne"],
    ),
    ("document", "Ouvrir un document à lire", [{"clic": "#acLOuv", "attendre": 500}], ["#acLOuv"]),
    ("texte", "Taper ou coller un texte", [{"clic": "#acLTxt", "attendre": 500}], ["#acLTxt"]),
    (
        "choisir-document",
        "Choisir un document (page de départ)",
        [{"clic": "#lectureOuvrir", "attendre": 500}],
        ["#lectureOuvrir"],
    ),
    (
        "taper-texte",
        "Taper ou coller un texte (page de départ)",
        [{"clic": "#lectureTexteLibre", "attendre": 500}],
        ["#lectureTexteLibre"],
    ),
    ("corrections", "Corrections du texte", [{"clic": "#acLCor", "attendre": 500}], ["#acLCor"]),
    *historique([{"clic": "#lecturePonts", "prep": True}], [TEXTE_LECTURE]),
]

# ---- Numération avec plusieurs nombres (24 décembre 2026) ; avec un seul : « numeration », inventaire_donnees.py ----
ECRAN_NOMBRES = {
    "titre": "Numération : plusieurs nombres",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); })(); Tableau.regler(x => { x.type = 'maths'; }); Tableau.ouvrir('maths'); Tableau.poserNombre(47); Tableau.ajouterNombre(25)",
            "attendre": 900,
        }
    ],
    "zones": [".pastillesDesNombres", ".bandeauDesNombres"],
    "hors": [],
    "etat": """(() => { const m = Tableau.prefs().maths, q = x => document.querySelector(x);
 return { nombres: Tableau.nombres(), actif: Tableau.nombreActif(), action: Tableau.actionDesNombres(),
  reponse: (q('.reponseDuBandeau')?.textContent || '').replace(/\\s+/g, ' ').trim(), phrase: (q('.phraseDuBandeau')?.textContent || '').trim(),
  couloirs: [...document.querySelectorAll('.couloirDuNombre')].map(c => c.style.getPropertyValue('--couleur-du-nombre')),
  elements: Tableau.nombres().map((_, place) => Manip.elementsDuNombre(place).length), choisis: Manip.choisis.size,
  hauteurDesUnites: (hauts => Math.round(20 * (Math.max(...hauts) - Math.min(...hauts))))(Manip.etat().items.filter(b => b.rang === 'u').map(b => b.y)),
  addition: Tableau.additionMontree(), lignes: document.querySelectorAll('.ligneNumeration').length,
  formes: Tableau.nombres().map((_, place) => Manip.styleDe(Manip.elementsDuNombre(place)[0] || { nombre: place }).repr),
  differentes: !!m.representationsDifferentes, styles: m.stylesDesNombres || null }; })()""",
}
ADDITIONNER = {"clic": "[data-additionner-les-nombres]"}
COMPARER = {"clic": "[data-comparer-les-nombres]", "prep": True}
UNITES_CHOISIES = {
    "js": "Manip.choisis = new Set(Manip.etat().items.filter(b => b.rang === 'u').map(b => b.id)); Tableau.majNombre()",
    "prep": True,
}
FORMES_ET_COULEURS = {"clic": "#boutonAspectNumeration", "prep": True, "attendre": 700}
F_NOMBRES = [
    (
        "choisir",
        "Choisir le nombre à régler",
        [{"clic": "[data-choisir-nombre='0']"}],
        ["[data-choisir-nombre]"],
    ),
    (
        "glisser",
        "Déposer une dizaine sur la ligne d'un autre nombre",
        [
            {
                "deposer": {
                    "de": "#surfaceDuTableau .pieceManipulable[data-rang-piece=d] >> nth=0",
                    "sur": ".tableauNumerationNombre >> nth=1",
                }
            }
        ],
        [],
    ),
    (
        "couloir",
        "Glisser une dizaine dans le couloir d'un autre nombre",
        [
            COMPARER,
            {"glisser": {"de": "#surfaceDuTableau .pieceManipulable[data-rang-piece=d] >> nth=0", "dx": 0, "dy": 190}},
        ],
        [],
    ),
    ("retirer", "Retirer le nombre choisi", [{"clic": "[data-retirer-nombre]", "attendre": 500}], []),
    ("troisieme", "Ajouter un troisième nombre", [{"clic": "#boutonAjouterNombre", "attendre": 500}], []),
    ("additionner", "Additionner : écrit l'addition, la somme reste cachée", [ADDITIONNER], []),
    ("comparer", "Comparer : le signe reste caché", [{"clic": "[data-comparer-les-nombres]"}], []),
    ("reponse", "Montrer le signe et sa phrase", [COMPARER, {"clic": "[data-montrer-la-reponse]"}], []),
    ("reunir", "Réunir tous les nombres", [{"clic": "#acReunir", "attendre": 500}], []),
    (
        "reunir-la-selection",
        "Réunir seulement les éléments sélectionnés",
        [UNITES_CHOISIES, {"clic": "#acReunir", "attendre": 500}],
        [],
    ),
    ("somme", "Montrer la somme", [{**ADDITIONNER, "prep": True}, {"clic": "[data-montrer-la-reponse]"}], []),
    (
        "differentes",
        "Une forme différente pour chaque nombre",
        [FORMES_ET_COULEURS, {"clic": "[data-formes-differentes]"}],
        [],
    ),
    (
        "forme",
        "La forme d'un seul nombre, déjà posé",
        [
            FORMES_ET_COULEURS,
            {"clic": "[data-aspect-pour='1']", "prep": True},
            {"clic": ".dizainesAspect [data-representation=monnaie]"},
        ],
        [],
    ),
    (
        "couleur",
        "Couleur d'un nombre",
        [FORMES_ET_COULEURS, {"clic": '[data-rangee-couleurs=nombre-1] [data-teinte="#2a8f51"]'}],
        [],
    ),
]

ECRANS_TABLEAUX = {
    "tab-blanc": ECRAN_BLANC,
    "tab-lignes": ECRAN_LIGNES,
    "tab-ops": ECRAN_OPS,
    "tab-geometrie": ECRAN_GEO,
    "tab-lecture": ECRAN_LECTURE,
    "tab-nombres": ECRAN_NOMBRES,
}
FONCTIONS_TABLEAUX = {
    "tab-blanc": F_BLANC,
    "tab-lignes": F_LIGNES,
    "tab-ops": F_OPS,
    "tab-geometrie": F_GEO,
    "tab-lecture": F_LECTURE,
    "tab-nombres": F_NOMBRES,
}
# le « ? » de la barre de menus pose une bulle par commande ; la première fonction de chaque tableau
AIDE_TABLEAU = (
    "bulles",
    "Aide : une bulle par commande (« ? »)",
    [{"clic": "#boutonAideDuTableau"}],
    ["#boutonAideDuTableau"],
    "document.querySelectorAll('.bulleAide').length",
)
for _cle in FONCTIONS_TABLEAUX:
    FONCTIONS_TABLEAUX[_cle] = [AIDE_TABLEAU, *FONCTIONS_TABLEAUX[_cle]]
