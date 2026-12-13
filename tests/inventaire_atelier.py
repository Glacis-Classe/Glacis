"""Inventaire de l'harmonisation (28 novembre 2026) : l'Atelier de fiches. Barre du haut, boutons des pages,
volet « Insérer » (éléments et petites icônes), réglages de la page et ruban de mise en forme d'un texte choisi.
Chaque commande, un geste d'utilisateur ; l'état se lit dans la fiche (Atelier.doc), jamais dans la forme d'une commande :
une icône peut remplacer un mot sans changer la valeur attendue. Relevé sur l'application NON modifiée."""

from inventaire_tableaux import COMPTER_FICHIERS

# lecteur : la fiche (format, grille, nom, pages et éléments, élément choisi), le zoom, ce qui est ouvert par-dessus.
# Les réglages renommés le 4 décembre 2026 (noms entiers, docs/reference/DONNEES.md § 5 bis) sont relus sous leur
# ancien nom : on change la façon de lire l'état, jamais la valeur attendue de la référence.
ETAT_ATELIER = """(() => { const d = Atelier.doc, s = Atelier.elt(Atelier.elementChoisi), q = x => document.querySelector(x);
 const ANCIENS = { tous: { texte: 't', taille: 'pt', interligne: 'lh', alignement: 'al', morceaux: 'm', couleur: 'coul',
   italique: 'ital', souligne: 'soul', enNoirEtBlanc: 'nb' },
   operation: { operation: 'op', premier: 'a', second: 'b', tailleCase: 'c', colonnes: 'nc' },
   materiel: { centaines: 'c', dizaines: 'd', unites: 'u', cote: 's' }, balance: { gauche: 'g', droite: 'd' },
   relier: { gauche: 'g', droite: 'd', dessinsAGauche: 'gi', dessinsADroite: 'di' }, droite: { jusqua: 'a' },
   frise: { jusqua: 'a' }, fraction: { partsColoriees: 'k', unites: 'a' }, sons: { caseColoriee: 'k' } };
 const MORCEAU = { texte: 't', gras: 'g', italique: 'i', souligne: 's', couleur: 'c', surlignage: 'f', taille: 'pt', police: 'p' };
 const LIGNE = { texte: 't', style: 's' };
 const cles = (o, noms) => Object.fromEntries(Object.entries(o).map(([k, v]) => [noms[k] || k, v]));
 const ancien = o => o && cles({ ...o, ...(o.morceaux && { morceaux: o.morceaux.map(m => cles(m, MORCEAU)) }),
   ...(o.type === 'seyes' && o.lignes && { lignes: o.lignes.map(l => cles(l, LIGNE)) }) }, { ...ANCIENS.tous, ...ANCIENS[o.type] });
 const sans = o => o && JSON.stringify(ancien(o), (k, v) => (k === 'src' ? String(v).length : k === 'id' ? undefined : v));
 return { format: d.format, grille: !!d.grille, nom: d.nom, pages: d.pages.length, page: Atelier.cur,
  elements: d.pages.map(p => p.elements.map(e => e.type + (e.i ? ':' + e.i : '')).join(',')).join(' | '),
  choisi: sans(s) || null, rangement: JSON.stringify({ niv: d.niveau, dom: d.domaine, sous: d.sous, note: d.note }),
  zoom: Math.round((Atelier.zoom || 0) * 100), fiches: (Store.get('atelier').fiches || []).length,
  etat: (q('#atEtat')?.textContent || '').trim(), dialogue: document.querySelectorAll('dialog[open], .fenetreDialogue').length,
  palette: ({ couleur: 'c', surlignage: 'f' })[q('#atelierPalette')?.dataset.p] || q('#atelierPalette')?.dataset.p || null, message: (q('.toast, #toasts > *')?.textContent || '').trim().slice(0, 50),
  fichiers: window.__fic || 0 }; })()"""

# le premier texte de la fiche de départ (une consigne) choisi : le ruban s'allume
CHOISIR_TEXTE = {
    "js": "Atelier.choisir(Atelier.P().elements.find(e => e.type === 'consigne' || e.type === 'texte').id)",
    "prep": True,
    "attendre": 300,
}
PAGE_EN_PLUS = {"clic": "#atPgPlus", "prep": True, "attendre": 300}
PREMIERE_PAGE = {"clic": '#atVigs [data-p="0"]', "prep": True, "attendre": 300}

ECRAN_ATELIER = {
    "titre": "Atelier de fiches",
    "ouvrir": [{"js": "afficherVue('atelier')", "attendre": 1500}],
    "zones": ["#vAtelier .atBarre", "#vAtelier .atPages", "#atBoite", "#atIcos", "#atProps"],
    "hors": [],
    "etat": ETAT_ATELIER,
    "vues": [
        {"nom": "texte choisi", "gestes": [{**CHOISIR_TEXTE, "prep": False}], "zones": ["#atRuban"]},
        {"nom": "deux pages", "gestes": [{"clic": "#atPgPlus", "attendre": 300}], "zones": ["#vAtelier .atPages"]},
    ],
}

# les tuiles du volet « Insérer » (dans l'ordre du volet) et les petites icônes de consigne
TUILES = [
    "texte",
    "consigne",
    "seyes",
    "droite",
    "tabnombres",
    "numeration",
    "balance",
    "figure",
    "quadrillage",
    "tableau",
    "operation",
    "reponse",
    "barres",
    "materiel",
    "horloge",
    "monnaie",
    "fraction",
    "dessin",
    "relier",
    "etiquettes",
    "frise",
    "graphique",
    "sons",
]
ICONES = [
    "ecris",
    "entoure",
    "relie",
    "colorie",
    "decoupe",
    "colle",
    "lis",
    "ecoute",
    "compte",
    "regle",
    "cherche",
    "dis",
    "coche",
    "etoile",
    "fleche",
    "sourire",
]


def ruban(cle, nom, sel):
    return (f"ruban-{cle}", nom, [CHOISIR_TEXTE, {"clic": sel, "attendre": 300}], [sel])


F_ATELIER = [
    # ---- barre du haut
    ("format-a4", "Format A4", [{"clic": '#atFormats [data-f="a4"]', "attendre": 400}], ["#atFormats [data-f]"]),
    (
        "format-a5",
        "Format A5",
        [{"clic": '#atFormats [data-f="a4"]', "prep": True, "attendre": 400}, {"clic": '#atFormats [data-f="a5"]'}],
    ),
    ("grille", "Grille (socle en carreaux de 8 mm)", [{"clic": "#atGrille"}], ["#atGrille"]),
    (
        "nom",
        "Nom de la fiche",
        [{"saisir": {"sel": "#atelierNomFiche", "texte": "Fiche d'essai"}}],
        ["#atelierNomFiche"],
    ),
    ("enregistrer", "Enregistrer dans Mes fiches", [{"clic": "#atEnreg", "attendre": 400}], ["#atEnreg"]),
    ("fiches", "Mes fiches et la banque", [{"clic": "#atFiches", "attendre": 500}], ["#atFiches"]),
    ("reduire", "Réduire (zoom)", [{"clic": "#atelierZoomMoins"}], ["#atelierZoomMoins"]),
    ("agrandir", "Agrandir (zoom)", [{"clic": "#atelierZoomPlus"}], ["#atelierZoomPlus"]),
    ("imprimer", "Imprimer · PDF", [{"clic": "#atImprimer", "attendre": 500}], ["#atImprimer"]),
    # ---- pages
    ("page-plus", "Ajouter une page", [{"clic": "#atPgPlus", "attendre": 300}], ["#atPgPlus"]),
    ("page-dupliquer", "Dupliquer cette page", [{"clic": "#atPgDup", "attendre": 300}], ["#atPgDup"]),
    ("page-supprimer", "Supprimer cette page", [PAGE_EN_PLUS, {"clic": "#atPgSup", "attendre": 300}], ["#atPgSup"]),
    (
        "page-avancer",
        "Avancer cette page",
        [PAGE_EN_PLUS, {"clic": "#atelierPageAvancer", "attendre": 300}],
        ["#atelierPageAvancer"],
    ),
    (
        "page-reculer",
        "Reculer cette page",
        [PAGE_EN_PLUS, PREMIERE_PAGE, {"clic": "#atelierPageReculer", "attendre": 300}],
        ["#atelierPageReculer"],
    ),
    (
        "page-aller",
        "Aller à une page (vignette)",
        [PAGE_EN_PLUS, {**PREMIERE_PAGE, "prep": False}],
        ["#atVigs [data-p]"],
    ),
    # ---- réglages de la page (rien de choisi)
    (
        "image-choisir",
        "Choisir une image",
        [COMPTER_FICHIERS, {"clic": "#atImgChoisir", "attendre": 400}],
        ["#atImgChoisir"],
    ),
    ("image-coller", "Coller une image", [{"clic": "#atImgColler", "attendre": 500}], ["#atImgColler"]),
    ("niveau", "Ranger la fiche : niveau", [{"choisir": {"sel": '#atProps [data-cl="niveau"]', "valeur": "CE1"}}]),
    ("domaine", "Ranger la fiche : domaine", [{"choisir": {"sel": '#atProps [data-cl="domaine"]', "valeur": "fr"}}]),
    ("partie", "Ranger la fiche : partie", [{"choisir": {"sel": '#atProps [data-cl="sous"]', "valeur": "calcul"}}]),
    ("note", "Note pour l'enseignant", [{"saisir": {"sel": '#atProps [data-cl="note"]', "texte": "Corrigé"}}]),
    # ---- ruban, sur un texte choisi
    ruban("gras", "Gras", '#atRuban [data-r="gras"]'),
    ruban("italique", "Italique", '#atRuban [data-r="italique"]'),
    ruban("souligne", "Souligné", '#atRuban [data-r="souligne"]'),
    ruban("plus-grand", "Plus grand", '#atRuban [data-r="plus"]'),
    ruban("plus-petit", "Plus petit", '#atRuban [data-r="moins"]'),
    ruban("couleur", "Couleur du texte", '#atRuban [data-r="couleur"]'),
    ruban("couleur-choisir", "Couleur du texte : choisir", '#atRuban [data-p="couleur"]'),
    ruban("surligner", "Surligner", '#atRuban [data-r="surlignage"]'),
    ruban("surligner-choisir", "Surligner : choisir", '#atRuban [data-p="surlignage"]'),
    # un texte déjà à gauche ne change pas : on le centre d'abord
    (
        "ruban-gauche",
        "Aligner à gauche",
        [
            CHOISIR_TEXTE,
            {"clic": '#atRuban [data-r="al-centre"]', "prep": True, "attendre": 300},
            {"clic": '#atRuban [data-r="al-gauche"]', "attendre": 300},
        ],
        ['#atRuban [data-r="al-gauche"]'],
    ),
    ruban("centre", "Centrer", '#atRuban [data-r="al-centre"]'),
    ruban("droite", "Aligner à droite", '#atRuban [data-r="al-droite"]'),
    ruban("justifie", "Justifier", '#atRuban [data-r="al-justifie"]'),
    ruban("dupliquer", "Dupliquer l'élément", '#atRuban [data-r="dup"]'),
    ruban("devant", "Mettre devant", '#atRuban [data-r="devant"]'),
    ruban("supprimer", "Supprimer l'élément", '#atRuban [data-r="suppr"]'),
    (
        "ruban-police",
        "Police",
        [CHOISIR_TEXTE, {"choisir": {"sel": '#atRuban [data-r="police"]', "valeur": "cursive"}, "attendre": 300}],
        ['#atRuban [data-r="police"]'],
    ),
    (
        "ruban-taille",
        "Taille en points",
        [CHOISIR_TEXTE, {"saisir": {"sel": '#atRuban [data-r="pt"]', "texte": "20"}, "attendre": 300}],
        ['#atRuban [data-r="pt"]'],
    ),
    (
        "ruban-interligne",
        "Interligne",
        [CHOISIR_TEXTE, {"choisir": {"sel": '#atRuban [data-r="lh"]', "valeur": "2"}, "attendre": 300}],
        ['#atRuban [data-r="lh"]'],
    ),
    (
        "ruban-numero",
        "Numéro de la consigne",
        [CHOISIR_TEXTE, {"saisir": {"sel": '#atRuban [data-r="num"]', "texte": "7"}, "attendre": 300}],
        ['#atRuban [data-r="num"]'],
    ),
    ("suppr-clavier", "Supprimer l'élément choisi (touche Suppr)", [CHOISIR_TEXTE, {"touche": "Delete"}]),
    # ---- volet « Insérer »
    *[
        (
            f"inserer-{tuile}",
            f"Insérer : {tuile}",
            [{"clic": f'#atBoite [data-t="{tuile}"]', "attendre": 300}],
            [f'#atBoite [data-t="{tuile}"]'],
        )
        for tuile in TUILES
    ],
    (
        "inserer-image",
        "Insérer : image",
        [COMPTER_FICHIERS, {"clic": '#atBoite [data-t="image"]', "attendre": 400}],
        ['#atBoite [data-t="image"]'],
    ),
    *[
        (
            f"icone-{i}",
            f"Petite icône : {i}",
            [{"clic": f'#atIcos [data-i="{i}"]', "attendre": 300}],
            [f'#atIcos [data-i="{i}"]'],
        )
        for i in ICONES
    ],
]

# annuler et rétablir (boutons et clavier), le « ? » ; ajoutés après le relevé de l'ancienne interface
INSERER_TEXTE = {"clic": '#atBoite [data-t="texte"]', "prep": True, "attendre": 300}
ANNULER = {"clic": "#atAnnuler", "prep": True, "attendre": 300}
F_ATELIER += [
    (
        "bulles",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#atAide"}],
        ["#atAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("annuler", "Annuler (Ctrl+Z)", [INSERER_TEXTE, {"clic": "#atAnnuler", "attendre": 300}], ["#atAnnuler"]),
    (
        "retablir",
        "Rétablir (Ctrl+Y)",
        [INSERER_TEXTE, ANNULER, {"clic": "#atRetablir", "attendre": 300}],
        ["#atRetablir"],
    ),
    ("annuler-clavier", "Annuler au clavier (Ctrl+Z)", [INSERER_TEXTE, {"touche": "Control+z", "attendre": 300}]),
    (
        "retablir-clavier",
        "Rétablir au clavier (Ctrl+Y)",
        [INSERER_TEXTE, ANNULER, {"touche": "Control+y", "attendre": 300}],
    ),
]

# 29 novembre 2026 : sortie Word (le fichier part en téléchargement ; l'état lit le message qui le dit)
F_ATELIER += [
    (
        "word",
        "Enregistrer en Word (fenêtre « Imprimer · PDF »)",
        [{"clic": "#atImprimer", "attendre": 500}, {"clic": ".atDlgP [data-word]"}],
        [],
        None,
        {"telechargement": True},
    ),
]

ECRANS_ATELIER = {"atelier": ECRAN_ATELIER}
FONCTIONS_ATELIER = {"atelier": F_ATELIER}
