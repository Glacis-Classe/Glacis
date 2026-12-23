"""Inventaire de l'harmonisation (28 novembre 2026) : l'Atelier de fiches. Barre du haut, boutons des pages,
volet « Insérer » (éléments et petites icônes), réglages de la page et ruban de mise en forme d'un texte choisi.
Chaque commande, un geste d'utilisateur ; l'état se lit dans la fiche (Atelier.doc), jamais dans la forme d'une commande :
une icône peut remplacer un mot sans changer la valeur attendue. Relevé sur l'application NON modifiée."""

from inventaire_tableaux import COMPTER_FICHIERS

# lecteur : la fiche (format, grille, nom, pages et éléments, élément choisi), le zoom, ce qui est ouvert par-dessus.
# Les réglages renommés le 4 décembre 2026 (noms entiers, docs/reference/DONNEES.md § 5 bis) sont relus sous leur
# ancien nom : on change la façon de lire l'état, jamais la valeur attendue de la référence.
ETAT_ATELIER = """(() => { const d = Atelier.doc, s = Atelier.element(Atelier.elementChoisi), q = x => document.querySelector(x);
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
 return { format: d.format, grille: !!d.grille, nom: d.nom, pages: d.pages.length, page: Atelier.pageCourante,
  elements: d.pages.map(p => p.elements.map(e => e.type + (e.i ? ':' + e.i : '')).join(',')).join(' | '),
  choisi: sans(s) || null, rangement: JSON.stringify({ niv: d.niveau, dom: d.domaine, sous: d.sous, note: d.note }),
  zoom: Math.round((Atelier.zoom || 0) * 100), fiches: (Store.get('atelier').fiches || []).length,
  etat: (q('#atelierEtatTexte')?.textContent || '').trim(), dialogue: document.querySelectorAll('dialog[open], .fenetreDialogue').length,
  palette: ({ couleur: 'c', surlignage: 'f' })[q('#atelierPalette')?.dataset.paletteRuban] || q('#atelierPalette')?.dataset.paletteRuban || null, message: (q('.toast, #toasts > *')?.textContent || '').trim().slice(0, 50),
  fichiers: window.__fic || 0 }; })()"""

# le premier texte de la fiche de départ (une consigne) choisi : le ruban s'allume
CHOISIR_TEXTE = {
    "js": "Atelier.choisir(Atelier.P().elements.find(e => e.type === 'consigne' || e.type === 'texte').id)",
    "prep": True,
    "attendre": 300,
}
PAGE_EN_PLUS = {"clic": "#atelierPageAjouter", "prep": True, "attendre": 300}
PREMIERE_PAGE = {"clic": '#atelierVignettesZone [data-page-numero="0"]', "prep": True, "attendre": 300}

ECRAN_ATELIER = {
    "titre": "Atelier de fiches",
    "ouvrir": [{"js": "afficherVue('atelier')", "attendre": 1500}],
    "zones": [
        "#vueAtelier .atelierBarre",
        "#vueAtelier .atelierPages",
        "#atelierBoiteZone",
        "#atelierIconesZone",
        "#atelierProprietes",
    ],
    "hors": [],
    "etat": ETAT_ATELIER,
    "vues": [
        {"nom": "texte choisi", "gestes": [{**CHOISIR_TEXTE, "prep": False}], "zones": ["#atelierRubanZone"]},
        {
            "nom": "deux pages",
            "gestes": [{"clic": "#atelierPageAjouter", "attendre": 300}],
            "zones": ["#vueAtelier .atelierPages"],
        },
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
    (
        "format-a4",
        "Format A4",
        [{"clic": '#atelierFormats [data-format-page="a4"]', "attendre": 400}],
        ["#atelierFormats [data-format-page]"],
    ),
    (
        "format-a5",
        "Format A5",
        [
            {"clic": '#atelierFormats [data-format-page="a4"]', "prep": True, "attendre": 400},
            {"clic": '#atelierFormats [data-format-page="a5"]'},
        ],
    ),
    ("grille", "Grille (socle en carreaux de 8 mm)", [{"clic": "#atelierGrilleBouton"}], ["#atelierGrilleBouton"]),
    (
        "nom",
        "Nom de la fiche",
        [{"saisir": {"sel": "#atelierNomFiche", "texte": "Fiche d'essai"}}],
        ["#atelierNomFiche"],
    ),
    (
        "enregistrer",
        "Enregistrer dans Mes fiches",
        [{"clic": "#atelierEnregistrer", "attendre": 400}],
        ["#atelierEnregistrer"],
    ),
    ("fiches", "Mes fiches et la banque", [{"clic": "#atelierFiches", "attendre": 500}], ["#atelierFiches"]),
    ("reduire", "Réduire (zoom)", [{"clic": "#atelierZoomMoins"}], ["#atelierZoomMoins"]),
    ("agrandir", "Agrandir (zoom)", [{"clic": "#atelierZoomPlus"}], ["#atelierZoomPlus"]),
    ("imprimer", "Imprimer · PDF", [{"clic": "#atelierImprimer", "attendre": 500}], ["#atelierImprimer"]),
    # ---- pages
    ("page-plus", "Ajouter une page", [{"clic": "#atelierPageAjouter", "attendre": 300}], ["#atelierPageAjouter"]),
    (
        "page-dupliquer",
        "Dupliquer cette page",
        [{"clic": "#atelierPageDupliquer", "attendre": 300}],
        ["#atelierPageDupliquer"],
    ),
    (
        "page-supprimer",
        "Supprimer cette page",
        [PAGE_EN_PLUS, {"clic": "#atelierPageSupprimer", "attendre": 300}],
        ["#atelierPageSupprimer"],
    ),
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
        ["#atelierVignettesZone [data-page-numero]"],
    ),
    # ---- réglages de la page (rien de choisi)
    (
        "image-choisir",
        "Choisir une image",
        [COMPTER_FICHIERS, {"clic": "#atelierImageChoisir", "attendre": 400}],
        ["#atelierImageChoisir"],
    ),
    ("image-coller", "Coller une image", [{"clic": "#atelierImageColler", "attendre": 500}], ["#atelierImageColler"]),
    (
        "niveau",
        "Ranger la fiche : niveau",
        [{"choisir": {"sel": '#atelierProprietes [data-reglage-document="niveau"]', "valeur": "CE1"}}],
    ),
    (
        "domaine",
        "Ranger la fiche : domaine",
        [{"choisir": {"sel": '#atelierProprietes [data-reglage-document="domaine"]', "valeur": "fr"}}],
    ),
    (
        "partie",
        "Ranger la fiche : partie",
        [{"choisir": {"sel": '#atelierProprietes [data-reglage-document="sous"]', "valeur": "calcul"}}],
    ),
    (
        "note",
        "Note pour l'enseignant",
        [{"saisir": {"sel": '#atelierProprietes [data-reglage-document="note"]', "texte": "Corrigé"}}],
    ),
    # ---- ruban, sur un texte choisi
    ruban("gras", "Gras", '#atelierRubanZone [data-commande-ruban="gras"]'),
    ruban("italique", "Italique", '#atelierRubanZone [data-commande-ruban="italique"]'),
    ruban("souligne", "Souligné", '#atelierRubanZone [data-commande-ruban="souligne"]'),
    ruban("plus-grand", "Plus grand", '#atelierRubanZone [data-commande-ruban="plus"]'),
    ruban("plus-petit", "Plus petit", '#atelierRubanZone [data-commande-ruban="moins"]'),
    ruban("couleur", "Couleur du texte", '#atelierRubanZone [data-commande-ruban="couleur"]'),
    ruban("couleur-choisir", "Couleur du texte : choisir", '#atelierRubanZone [data-palette-ruban="couleur"]'),
    ruban("surligner", "Surligner", '#atelierRubanZone [data-commande-ruban="surlignage"]'),
    ruban("surligner-choisir", "Surligner : choisir", '#atelierRubanZone [data-palette-ruban="surlignage"]'),
    # un texte déjà à gauche ne change pas : on le centre d'abord
    (
        "ruban-gauche",
        "Aligner à gauche",
        [
            CHOISIR_TEXTE,
            {"clic": '#atelierRubanZone [data-commande-ruban="al-centre"]', "prep": True, "attendre": 300},
            {"clic": '#atelierRubanZone [data-commande-ruban="al-gauche"]', "attendre": 300},
        ],
        ['#atelierRubanZone [data-commande-ruban="al-gauche"]'],
    ),
    ruban("centre", "Centrer", '#atelierRubanZone [data-commande-ruban="al-centre"]'),
    ruban("droite", "Aligner à droite", '#atelierRubanZone [data-commande-ruban="al-droite"]'),
    ruban("justifie", "Justifier", '#atelierRubanZone [data-commande-ruban="al-justifie"]'),
    ruban("dupliquer", "Dupliquer l'élément", '#atelierRubanZone [data-commande-ruban="dup"]'),
    ruban("devant", "Mettre devant", '#atelierRubanZone [data-commande-ruban="devant"]'),
    ruban("supprimer", "Supprimer l'élément", '#atelierRubanZone [data-commande-ruban="suppr"]'),
    (
        "ruban-police",
        "Police",
        [
            CHOISIR_TEXTE,
            {
                "choisir": {"sel": '#atelierRubanZone [data-commande-ruban="police"]', "valeur": "cursive"},
                "attendre": 300,
            },
        ],
        ['#atelierRubanZone [data-commande-ruban="police"]'],
    ),
    (
        "ruban-taille",
        "Taille en points",
        [
            CHOISIR_TEXTE,
            {"saisir": {"sel": '#atelierRubanZone [data-commande-ruban="pt"]', "texte": "20"}, "attendre": 300},
        ],
        ['#atelierRubanZone [data-commande-ruban="pt"]'],
    ),
    (
        "ruban-interligne",
        "Interligne",
        [
            CHOISIR_TEXTE,
            {"choisir": {"sel": '#atelierRubanZone [data-commande-ruban="lh"]', "valeur": "2"}, "attendre": 300},
        ],
        ['#atelierRubanZone [data-commande-ruban="lh"]'],
    ),
    (
        "ruban-numero",
        "Numéro de la consigne",
        [
            CHOISIR_TEXTE,
            {"saisir": {"sel": '#atelierRubanZone [data-commande-ruban="num"]', "texte": "7"}, "attendre": 300},
        ],
        ['#atelierRubanZone [data-commande-ruban="num"]'],
    ),
    ("suppr-clavier", "Supprimer l'élément choisi (touche Suppr)", [CHOISIR_TEXTE, {"touche": "Delete"}]),
    # ---- volet « Insérer »
    *[
        (
            f"inserer-{tuile}",
            f"Insérer : {tuile}",
            [{"clic": f'#atelierBoiteZone [data-type-element="{tuile}"]', "attendre": 300}],
            [f'#atelierBoiteZone [data-type-element="{tuile}"]'],
        )
        for tuile in TUILES
    ],
    (
        "inserer-image",
        "Insérer : image",
        [COMPTER_FICHIERS, {"clic": '#atelierBoiteZone [data-type-element="image"]', "attendre": 400}],
        ['#atelierBoiteZone [data-type-element="image"]'],
    ),
    *[
        (
            f"icone-{i}",
            f"Petite icône : {i}",
            [{"clic": f'#atelierIconesZone [data-icone-choisie="{i}"]', "attendre": 300}],
            [f'#atelierIconesZone [data-icone-choisie="{i}"]'],
        )
        for i in ICONES
    ],
]

# annuler et rétablir (boutons et clavier), le « ? » ; ajoutés après le relevé de l'ancienne interface
INSERER_TEXTE = {"clic": '#atelierBoiteZone [data-type-element="texte"]', "prep": True, "attendre": 300}
ANNULER = {"clic": "#atelierAnnuler", "prep": True, "attendre": 300}
F_ATELIER += [
    (
        "bulles",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#atelierAideBouton"}],
        ["#atelierAideBouton"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("annuler", "Annuler (Ctrl+Z)", [INSERER_TEXTE, {"clic": "#atelierAnnuler", "attendre": 300}], ["#atelierAnnuler"]),
    (
        "retablir",
        "Rétablir (Ctrl+Y)",
        [INSERER_TEXTE, ANNULER, {"clic": "#atelierRetablir", "attendre": 300}],
        ["#atelierRetablir"],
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
        [{"clic": "#atelierImprimer", "attendre": 500}, {"clic": ".atelierDialogueImprimer [data-word]"}],
        [],
        None,
        {"telechargement": True},
    ),
]

ECRANS_ATELIER = {"atelier": ECRAN_ATELIER}
FONCTIONS_ATELIER = {"atelier": F_ATELIER}
