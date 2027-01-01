"""Inventaire des fonctions de Glacis, écran par écran (lu par tests/inventaire.py ; charte, docs/CHARTE_GRAPHIQUE.md § 14).

Pour chaque écran (ECRANS) :
  - ouvrir : les gestes qui y mènent, dans un état connu (une page neuve à chaque fonction) ;
  - zones, hors, vues : où relever les commandes visibles (toute commande doit être couverte par une fonction) ;
  - etat : une expression JavaScript qui lit ce que l'enseignant voit (valeurs, pas apparence).
Pour chaque fonction (FONCTIONS) : id, écran, nom, gestes (comme un utilisateur ; « prep » : mise en place avant la
fonction, « js » seulement en mise en place, « jusqua » : l'état qui dit que le geste a fini son effet), couvre (sélecteurs de commandes qu'elle couvre en plus de ses gestes),
effet (expression lue en plus de l'état), telechargement (un PDF est attendu).

Règle des lots d'harmonisation : on peut changer un GESTE (nouveau chemin : c'est la table de correspondance) et la
façon de LIRE l'état ; jamais la valeur attendue (tests/inventaire-reference.json). Une fonction ne s'enlève que dans
RETIREES, avec une décision écrite du mainteneur.

Écrans inventoriés d'abord (27 novembre 2026) : Tableau de numération, Droite graduée, Préparer › Horloges, rituel
Calcul. Chaque lot ajoute l'inventaire des écrans qu'il touche AVANT de les toucher.
S'y ajoutent ensuite les fenêtres Réglages et Représentation de la Numération, le plan à plastifier du rituel Calcul et l'éditeur d'un jour du Calendrier.
Reste à inventorier : A_INVENTORIER.
"""

# ======================================================== Tableau de numération
ETAT_NUM = """(() => { const m = Tableau.prefs().maths, s = x => [...document.querySelectorAll(x)], it = (m.manip && m.manip.items) || [];
 return { niveau: reglagesNumeration().rang, tableau: !!m.numeration, bande: !!m.bande, nombre: Tableau.nombre(), cache: !!m.cacheNombre,
  bandeDe: m.debut, bandeA: m.fin, dizaines: s('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').length, unites: s('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').length,
  choisis: Manip.choisis.size, outil: Manip.mode || 'deplacer', taille: m.zoom || 1, formePaquet: m.paquetForme || 'libre', pinceau: m.pinceau || null,
  colories: it.filter(i => i.couleur || i.couleurs).length,
  lignesLibres: s('#surfaceDuTableau .ligneNumeration:not(.tableauNumerationNombre) input').map(i => i.value).join(''),
  epingle: !!Store.get('prefs').dockEpingle,
  encre: document.querySelector('#tbEncreEcrire.on') ? 'ecrire' : document.querySelector('#tbEncreGomme.on') ? 'effacer' : null,
  seances: (Store.get('prefs').tableau?.pages || []).length }; })()"""
PIECE_UNITE = "#surfaceDuTableau .pieceManipulable[data-rang-piece=u]"
PIECE_DIZAINE = "#surfaceDuTableau .pieceManipulable[data-rang-piece=d]"
ECRAN_NUM = {
    "titre": "Tableau de numération",
    "ouvrir": [
        {"clic": '.boutonLateral[data-act="tableau"]', "attendre": 400},
        {"clic": '.ongletSegmente[data-onglet-tableau="maths"]', "attendre": 500},
        {
            "js": "(() => { const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); Tableau.regler(x => { x.maths.cacheNombre = false; }); Tableau.poserNombre(13); Tableau.outils(); })()",
            "attendre": 500,
        },
    ],
    "zones": ["#vueDesTableaux", "#dockDesOutils", "#top .rangeeDeBarre"],
    "hors": [".ongletSegmente", "#boutonChoixDesTableaux"],
    "etat": ETAT_NUM,
    "vues": [
        {"nom": "palette du paquet", "gestes": [{"clic": "#acPaquet"}], "zones": ["body .menuDuDock"]},
        {"nom": "palette de Colorier", "gestes": [{"clic": "#acColorier"}], "zones": ["body .menuDuDock"]},
        {
            "nom": "mode TBI",
            "gestes": [{"js": "ModeTBI.regler(true); Tableau.outils()", "attendre": 400}],
            "zones": ["#dockDesOutils"],
        },
    ],
}
PREP12 = {
    "js": "Tableau.poserNombre(0); for (let i = 0; i < 12; i++) Tableau.pasRang('u', 1)",
    "prep": True,
    "attendre": 400,
}


def choisir_dix():
    return [{"clic": f"{PIECE_UNITE} >> nth={i}", "maj": i > 0, "attendre": 60} for i in range(10)]


AIDE_NUM = (
    "bulles",
    "Aide : une bulle par commande (« ? »)",
    [{"clic": "#boutonAideDuTableau"}],
    ["#boutonAideDuTableau"],
    "document.querySelectorAll('.bulleAide').length",
)
F_NUM = [
    ("niveau", "Niveau CP, CE1, CE2", [{"clic": '[data-niv="c"]'}], ["[data-niv]"]),
    ("tableau", "Afficher ou cacher le tableau de numération", [{"clic": '[data-aff="numeration"]'}], ["[data-aff]"]),
    ("bande", "Afficher ou cacher la bande numérique", [{"clic": '[data-aff="bande"]'}], []),
    (
        "rang-plus",
        "Une dizaine (un rang) de plus",
        [{"clic": '[data-rang-numeration="d"][data-pas="1"]'}],
        ["[data-rang-numeration]"],
    ),
    ("rang-moins", "Une unité (un rang) de moins", [{"clic": '[data-rang-numeration="u"][data-pas="-1"]'}], []),
    ("reglages", "Réglages : bande, sélection, retour d'outil, clavier", [{"clic": "#boutonReglagesNumeration"}], []),
    ("aspect", "Représentation, formes et couleurs", [{"clic": "#boutonAspectNumeration"}], []),
    ("ajouter-nombre", "Un deuxième nombre dans le tableau", [{"clic": "#boutonAjouterNombre", "attendre": 500}], []),
    (
        "ajouter-ligne",
        "Faire un deuxième nombre d'une ligne libre",
        [
            {
                "saisir": {
                    "sel": "#surfaceDuTableau .ligneNumeration:not(.tableauNumerationNombre) input",
                    "texte": "4",
                },
                "prep": True,
            },
            {"clic": "[data-ajouter-nombre]", "attendre": 500},
        ],
        ["[data-ajouter-nombre]"],
    ),
    ("masquer", "Masquer ou montrer le nombre", [{"clic": "#acCache"}], []),
    ("mystere", "Mystère : un nombre au hasard, caché", [{"clic": "#acMyst"}], []),
    (
        "saisie",
        "Écrire le nombre dans le tableau",
        [{"saisir": {"sel": '#surfaceDuTableau .tableauNumerationNombre input[data-rang-champ="u"]', "texte": "7"}}],
        ["#surfaceDuTableau .tableauNumerationNombre input"],
    ),
    (
        "lignes-libres",
        "Écrire dans les lignes libres du tableau",
        [{"saisir": {"sel": "#surfaceDuTableau .ligneNumeration:not(.tableauNumerationNombre) input", "texte": "4"}}],
        ["#surfaceDuTableau .ligneNumeration input"],
    ),
    (
        "bande-case",
        "Choisir le nombre sur la bande",
        [{"clic": '#surfaceDuTableau .bandeNumeriqueCase[data-nombre-case="17"]'}],
        ["#surfaceDuTableau .bandeNumeriqueCase"],
    ),
    (
        "bande-droite",
        "Décaler la bande vers la droite (+10)",
        [{"clic": "#surfaceDuTableau .bandeNavigation >> nth=1"}],
        ["#surfaceDuTableau .bandeNavigation"],
    ),
    (
        "bande-gauche",
        "Décaler la bande vers la gauche (−10)",
        [
            {"js": "Tableau.poserNombre(33)", "prep": True, "attendre": 400},
            {"clic": "#surfaceDuTableau .bandeNavigation >> nth=0"},
        ],
        [],
    ),
    (
        "choisir",
        "Choisir des éléments (clic, Maj + clic)",
        [{"clic": PIECE_UNITE}, {"clic": f"{PIECE_UNITE} >> nth=1", "maj": True}],
        [PIECE_UNITE],
    ),
    ("choisir-zone", "Choisir par une zone tracée dans le vide", [{"entourer": PIECE_UNITE}], []),
    (
        "deplacer",
        "Déplacer un élément à la main",
        # 81 pixels, 90 avant la 6.2.1 : la bande passe au-dessus de la palette, la zone est moins haute, et l'état se lit en
        # centièmes de sa hauteur
        [{"glisser": {"de": f"{PIECE_UNITE} >> nth=0", "dx": 0, "dy": 81}}],
        [],
        "Tableau.prefs().maths.manip.items.filter(i => i.rang === 'u').map(i => Math.round(i.y * 100)).sort().join()",
    ),
    ("retirer", "Retirer les éléments choisis (Suppr)", [{"clic": PIECE_UNITE}, {"touche": "Delete"}], []),
    ("echap", "Vider la sélection (Échap)", [{"clic": PIECE_UNITE, "prep": True}, {"touche": "Escape"}], []),
    ("clavier-chiffre", "Clavier : un chiffre pose le nombre d'unités", [{"touche": "5"}], []),
    ("clavier-haut", "Clavier : flèche ↑ (un de plus)", [{"touche": "ArrowUp"}], []),
    ("clavier-droite", "Clavier : flèche → (un de plus)", [{"touche": "ArrowRight"}], []),
    (
        "paquet",
        "Faire un paquet avec dix éléments choisis",
        [PREP12] + choisir_dix() + [{"clic": "#acPaquet", "attendre": 900}],
        ["#acPaquet"],
    ),
    (
        "paquet-outil",
        "Faire un paquet en entourant dix éléments",
        [
            PREP12,
            {"clic": "#acPaquet"},
            {"clic": '[data-forme-paquet="rect"]'},
            {"entourer": PIECE_UNITE, "n": 10, "attendre": 900},
        ],
        ["[data-forme-paquet]"],
    ),
    (
        "additionner-gris",
        "Un seul nombre : « Additionner » dit qu'il en faut un deuxième",
        [{"toucher": "#acAdditionner"}],
        ["#acAdditionner"],
    ),
    ("forme-paquet", "Forme du tracé du paquet", [{"clic": "#acPaquet"}, {"clic": '[data-forme-paquet="ovale"]'}], []),
    (
        "casser",
        "Casser un paquet (outil)",
        [{"clic": "#acCasser"}, {"clic": PIECE_DIZAINE, "attendre": 900}],
        ["#acCasser"],
    ),
    ("casser-double", "Casser un paquet (double-clic)", [{"dblclic": PIECE_DIZAINE, "attendre": 900}], [PIECE_DIZAINE]),
    (
        "colorier",
        "Colorier des éléments",
        [{"clic": "#acColorier"}, {"clic": '[data-pinceau-couleur="#d23b3b"]'}, {"clic": PIECE_UNITE}],
        ["#acColorier", "[data-pinceau-couleur]"],
    ),
    (
        "couleur-origine",
        "Rendre aux éléments la couleur de leur rang",
        [
            {"clic": "#acColorier"},
            {"clic": '[data-pinceau-couleur="#d23b3b"]'},
            {"clic": PIECE_UNITE},
            {"clic": '[data-pinceau-couleur=""]'},
            {"clic": PIECE_UNITE},
        ],
        [],
        "document.querySelector('[data-pinceau-couleur=\"\"]')?.classList.contains('on') || false",
    ),
    ("taille-plus", "Agrandir les éléments", [{"clic": "#mnpZp"}], ["#mnpZp", "#mnpZm", "#mnpZv"]),
    ("taille-moins", "Rapetisser les éléments", [{"clic": "#mnpZm"}], []),
    ("taille-100", "Revenir à 100 %", [{"clic": "#mnpZp", "prep": True}, {"clic": "#mnpZv"}], []),
    ("epingle", "Garder le dock visible", [{"clic": "#tableauEpingle"}], []),
    (
        "annuler",
        "Annuler",
        [{"clic": '[data-rang-numeration="d"][data-pas="1"]', "prep": True}, {"clic": "#tbAnnuler"}],
        ["#tbAnnuler"],
    ),
    (
        "retablir",
        "Rétablir",
        [
            {"clic": '[data-rang-numeration="d"][data-pas="1"]', "prep": True},
            {"clic": "#tbAnnuler", "prep": True},
            {"clic": "#tbRetablir"},
        ],
        ["#tbRetablir"],
    ),
    ("tout-effacer", "Tout effacer", [{"clic": "#tbVider"}], ["#tbVider"]),
    ("seances", "Menu des séances enregistrées", [{"clic": "#tableauPageMenu"}], []),
    ("enregistrer", "Enregistrer la séance", [{"clic": "#sauverLaPageDuTableau", "attendre": 600}], []),
    ("imprimer", "Imprimer ou enregistrer en PDF", [{"clic": "#imprimerLeTableau", "attendre": 800}], []),
    (
        "encre-ecrire",
        "Écrire à l'encre (mode TBI)",
        [{"js": "ModeTBI.regler(true); Tableau.outils()", "prep": True, "attendre": 400}, {"clic": "#tbEncreEcrire"}],
        ["#tbEncreEcrire"],
    ),
    (
        "encre-effacer",
        "Effacer l'encre (mode TBI)",
        [{"js": "ModeTBI.regler(true); Tableau.outils()", "prep": True, "attendre": 400}, {"clic": "#tbEncreGomme"}],
        ["#tbEncreGomme"],
    ),
    (
        "projecteur",
        "Éclairer une partie de l'écran (mode TBI)",
        [
            {"js": "ModeTBI.regler(true); Tableau.outils()", "prep": True, "attendre": 400},
            {"clic": "#tableauProjecteur"},
        ],
        ["#tableauProjecteur"],
        "Projecteur.allume",
    ),
]


# ======================================================== Droite graduée (outil de la boîte à outils)
ETAT_DROITE = """(() => { const p = Store.get('prefs').droite || {};
 return { debut: p.debut, pas: p.pas, graduations: p.graduations, nombres: p.nombres, mode: p.mode, zoom: Droite.pile.length,
  caches: Droite.bascules.size, points: Droite.points.length, bonds: Droite.bonds.length, mystere: Droite.mystere != null,
  pion: Droite.pion, nombreDuPion: !!Droite.voirPion, etiquettes: document.querySelectorAll('#panneau-droite .droiteEtiquette').length }; })()"""
GRADUATION = lambda i: f'.droiteGraduation[data-graduation="{i}"] .traitGraduation'
MODE = lambda mode: {"clic": f'[data-outil-mode="{mode}"]', "prep": True}
ECRAN_DROITE = {
    "titre": "Droite graduée",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.droite = {debut: 0, pas: 1, graduations: 20, nombres: 'tous', mode: 'nombres'}; Store.set('prefs', p); Droite.ouvrir(); })()",
            "attendre": 600,
        }
    ],
    "zones": ["#panneau-droite"],
    "etat": ETAT_DROITE,
    "vues": [
        {"nom": "mode pion", "gestes": [{"clic": '[data-outil-mode="pion"]'}]},
        {"nom": "mode étiquettes", "gestes": [{"clic": '[data-outil-mode="etiq"]'}, {"toucher": GRADUATION(4)}]},
        {"nom": "après un zoom", "gestes": [{"clic": '[data-outil-mode="zoom"]'}, {"toucher": GRADUATION(2)}]},
    ],
}
TIROIR_DR = {
    "clic": "#panneau-droite .boutonReglagesPanneau",
    "prep": True,
}  # les réglages de la droite sont dans le tiroir ⚙
F_DROITE = [
    ("debut", "Début de la droite", [TIROIR_DR, {"saisir": {"sel": "#droiteDebut", "texte": "10"}}]),
    ("pas", "Pas entre deux graduations", [TIROIR_DR, {"choisir": {"sel": "#droitePas", "valeur": "2"}}]),
    (
        "graduations",
        "Nombre de graduations (5 à 40)",
        [TIROIR_DR, {"curseur": {"sel": "#droiteGraduationsCurseur", "valeur": "30"}}],
    ),
    (
        "nombres-ecrits",
        "Nombres écrits (tous, de 5 en 5, de 10 en 10, début et fin, aucun)",
        [TIROIR_DR, {"choisir": {"sel": "#droiteNombresEcrits", "valeur": "bornes"}}],
    ),
    (
        "reglages",
        "Ouvrir les réglages de la droite (⚙)",
        [{"clic": "#panneau-droite .boutonReglagesPanneau"}],
        ["#panneau-droite .boutonReglagesPanneau"],
        "Number(document.querySelector('#panneau-droite .tiroirReglages.ouvert #droiteDebut')?.value ?? -1)",
    ),
    (
        "debut-touche",
        "Début : le toucher sur la droite et l'écrire",
        [
            {"clic": "#droiteDebutValeur", "prep": True},
            {"saisir": {"sel": ".droiteDebutSaisie", "texte": "10", "puis": "Enter"}},
        ],
        ["#droiteDebutValeur"],
    ),
    ("pas-plus", "Pas plus grand (pas-à-pas sur la droite)", [{"clic": "#droitePasPlus"}], ["#droitePasPlus"]),
    ("pas-moins", "Pas plus petit (pas-à-pas sur la droite)", [{"clic": "#droitePasMoins"}], ["#droitePasMoins"]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-droite .panneauAide"}],
        ["#panneau-droite .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("mode-points", "Mode Points", [{"clic": '[data-outil-mode="points"]'}], ["[data-outil-mode]"]),
    ("mode-bonds", "Mode Bonds", [{"clic": '[data-outil-mode="bonds"]'}]),
    ("mode-zoom", "Mode Zoom", [{"clic": '[data-outil-mode="zoom"]'}]),
    ("mode-pion", "Mode Pion", [{"clic": '[data-outil-mode="pion"]'}]),
    ("mode-etiquettes", "Mode Étiquettes", [{"clic": '[data-outil-mode="etiq"]'}]),
    ("mode-nombres", "Mode Nombres", [MODE("points"), {"clic": '[data-outil-mode="nombres"]'}]),
    ("cacher-nombre", "Nombres : cacher ou montrer le nombre d'une graduation", [{"toucher": GRADUATION(5)}]),
    ("point", "Points : placer un point sur une graduation", [MODE("points"), {"toucher": GRADUATION(6)}]),
    (
        "bond",
        "Bonds : un bond d'une graduation à une autre",
        [MODE("bonds"), {"toucher": GRADUATION(3)}, {"toucher": GRADUATION(7)}],
    ),
    ("zoomer", "Zoom : agrandir l'intervalle qui suit une graduation", [MODE("zoom"), {"toucher": GRADUATION(2)}]),
    ("dezoomer", "Dézoomer", [MODE("zoom"), {"toucher": GRADUATION(2), "prep": True}, {"clic": "#drDz"}], ["#drDz"]),
    (
        "pion-glisser",
        "Pion : le glisser le long de la droite",
        [
            MODE("pion"),
            {"deposer": {"de": ".droitePionZoneDeClic", "sur": GRADUATION(4)}},
        ],  # la graduation visée, pas 150 px (la droite est plus large)
    ),
    ("pion-clic", "Pion : un clic sur une graduation le fait sauter", [MODE("pion"), {"toucher": GRADUATION(9)}]),
    (
        "nombre-du-pion",
        "Écrire ou cacher le nombre du pion",
        [MODE("pion"), {"clic": "#droiteVoirPion"}],
        ["#droiteVoirPion"],
    ),
    (
        "etiquette-cacher",
        "Étiquettes : cacher un nombre (une étiquette apparaît)",
        [MODE("etiq"), {"toucher": GRADUATION(4)}],
    ),
    ("cacher-5", "Cacher 5 nombres au hasard", [MODE("etiq"), {"clic": "#drH"}], ["#drH"]),
    (
        "etiquette-placer",
        "Étiquettes : glisser une étiquette à sa place",
        [
            MODE("etiq"),
            {"toucher": GRADUATION(4), "prep": True},
            {"deposer": {"de": '.droiteEtiquette[data-nombre-etiquette="4"]', "sur": GRADUATION(4)}},
        ],
        [".droiteEtiquette"],
    ),
    ("mystere", "Nombre mystère", [{"clic": "#droiteLancerMystere"}]),
    ("decaler-droite", "Décaler vers la droite", [{"clic": "#drDr"}]),
    (
        "decaler-gauche",
        "Décaler vers la gauche",
        [
            TIROIR_DR,
            {"saisir": {"sel": "#droiteDebut", "texte": "10"}, "prep": True},
            {"touche": "Escape", "prep": True},
            {"clic": "#drG"},
        ],
    ),
    (
        "tout-effacer",
        "Tout effacer",
        [MODE("points"), {"toucher": GRADUATION(6), "prep": True}, {"clic": "#droiteEffacer"}],
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-droite .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-droite button[title="Fermer"]'}]),
]

# ======================================================== Balance à plateaux (outil)
ETAT_BALANCE = """(() => { const p = Store.get('prefs').balance || {}, l = c => Balance[c].map(x => x.etiquette).join(',');
 return { mode: p.mode || 'masses', totaux: p.totaux !== false, voir: !!Balance.voir, gauche: l('gauche'), droite: l('droite'),
  message: (document.querySelector('#balanceZoneMessage')?.textContent || '').trim().slice(0, 60) }; })()"""
ECRAN_BALANCE = {
    "titre": "Balance à plateaux",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.balance = {mode: 'masses', totaux: true}; Store.set('prefs', p); Balance.gauche = []; Balance.droite = []; Balance.voir = false; Balance.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-balance"],
    "etat": ETAT_BALANCE,
    "vues": [{"nom": "mode Égalités", "gestes": [{"clic": '[data-balance-mode="nombres"]'}]}],
}
POSER = {"clic": '[data-balance-jeton="2"]', "prep": True, "attendre": 900}
PLATEAU_D = '.balancePlateauGroupe[data-cote="droite"] .balancePlateau'
F_BALANCE = [
    (
        "mode-egalites",
        "Mode Égalités (nombres et « ? »)",
        [{"clic": '[data-balance-mode="nombres"]'}],
        ["[data-balance-mode]"],
    ),
    (
        "mode-masses",
        "Mode Masses (masses marquées et objets)",
        [{"clic": '[data-balance-mode="nombres"]', "prep": True}, {"clic": '[data-balance-mode="masses"]'}],
    ),
    (
        "totaux",
        "Afficher ou cacher les totaux des plateaux",
        [{"clic": "#balanceBasculeTotaux"}],
        ["#balanceBasculeTotaux"],
    ),
    (
        "masses-objets",
        "Masses : montrer la masse de chaque objet",
        [{"clic": "#balanceBasculeValeurs"}],
        ["#balanceBasculeValeurs"],
    ),
    (
        "valeur-mystere",
        "Égalités : montrer la valeur du « ? »",
        [{"clic": '[data-balance-mode="nombres"]', "prep": True}, {"clic": "#balanceBasculeValeurs"}],
    ),
    (
        "poser-clic",
        "Poser un jeton d'un clic (dernier plateau utilisé)",
        [{"clic": '[data-balance-jeton="2"]', "attendre": 900}],
        ["[data-balance-jeton]"],
    ),
    (
        "poser-glisser",
        "Glisser un jeton sur un plateau",
        [{"deposer": {"de": '[data-balance-jeton="4"]', "sur": PLATEAU_D}, "attendre": 900}],
    ),
    ("objet", "Poser un objet (pomme, banane…)", [{"clic": '[data-balance-jeton="10"]', "attendre": 900}]),
    (
        "nombre",
        "Égalités : poser un nombre",
        [
            {"clic": '[data-balance-mode="nombres"]', "prep": True},
            {"clic": '[data-balance-jeton="3"]', "attendre": 900},
        ],
    ),
    ("retirer-clic", "Retirer un jeton posé d'un clic", [POSER, {"toucher": ".balanceObjet", "attendre": 600}]),
    (
        "deplacer",
        "Glisser un jeton posé vers l'autre plateau",
        [POSER, {"deposer": {"de": ".balanceObjet", "sur": PLATEAU_D}, "attendre": 900}],
    ),
    ("vider", "Vider les deux plateaux", [POSER, {"clic": "#balanceVider"}], ["#balanceVider"]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-balance .panneauAide"}],
        ["#panneau-balance .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-balance .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-balance button[title="Fermer"]'}]),
]

# ======================================================== Tableau de numération (outil)
ETAT_NUMOUT = """(() => { const p = Store.get('prefs').numeration || {}, N = Numeration, s = x => [...document.querySelectorAll(x)];
 return { niveau: N.niveau(), mode: N.mode(), colonnes: N.ent(), decimales: N.dec(), classes: N.classes(), couleurs: p.couleurs !== false,
  lignes: (N.lignes || []).map(l => l.join('') || '-').join('|'), active: N.act, surlignee: N.colonneSurlignee, aides: [...N.aides].sort().join(),
  resultat: (document.querySelector('#numerationResultat')?.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 80),
  materiel: (N.compteurs || []).join(','), voir: !!N.voir }; })()"""
ECRAN_NUMOUT = {
    "titre": "Tableau de numération (outil)",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.numeration = {niveau: 'CP', mode: 'chiffres', couleurs: true, ent: {}, dec: {}, classes: {}}; Store.set('prefs', p); Numeration.lignes = null; Numeration.compteurs = null; Numeration.aides = new Set(); Numeration.colonneSurlignee = null; Numeration.voir = false; Numeration.cle = ''; Numeration.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-numeration"],
    "etat": ETAT_NUMOUT,
    "vues": [
        {
            "nom": "un nombre placé, une aide",
            "gestes": [
                {"saisir": {"sel": "#numerationChampNombre", "texte": "35", "puis": "Enter"}},
                {"clic": '[data-aide="lire"]'},
            ],
        },
        {"nom": "mode Matériel", "gestes": [{"clic": '#panneau-numeration [data-mode="materiel"]'}]},
        {
            "nom": "Matériel, 13 unités",
            "gestes": [
                {"clic": '#panneau-numeration [data-mode="materiel"]'},
                {"saisir": {"sel": "#numerationChampNombre", "texte": "13", "puis": "Enter"}},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
                {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900},
            ],
        },
    ],
}
PLACER = lambda n: {"saisir": {"sel": "#numerationChampNombre", "texte": n, "puis": "Enter"}, "prep": True}
MAT = {"clic": '#panneau-numeration [data-mode="materiel"]', "prep": True}
TIROIR_NM = {
    "clic": "#panneau-numeration .boutonReglagesPanneau",
    "prep": True,
}  # niveau, colonnes, décimales, classes, couleurs
F_NUMOUT = [
    (
        "niveau",
        "Niveau (GS à CM2) : colonnes et réglages du niveau",
        [TIROIR_NM, {"clic": '[data-niv="CE2"]'}],
        ["[data-niv]"],
    ),
    (
        "mode-materiel",
        "Mode Matériel (cubes, barres, plaques)",
        [{"clic": '#panneau-numeration [data-mode="materiel"]'}],
        ["#panneau-numeration [data-mode]"],
    ),
    ("mode-chiffres", "Mode Chiffres", [MAT, {"clic": '#panneau-numeration [data-mode="chiffres"]'}]),
    (
        "colonnes-plus",
        "Une colonne de plus avant la virgule",
        [TIROIR_NM, {"clic": '[data-pas="ent,1"]'}],
        ["[data-pas]"],
    ),
    ("colonnes-moins", "Une colonne de moins avant la virgule", [TIROIR_NM, {"clic": '[data-pas="ent,-1"]'}]),
    ("decimales-plus", "Une colonne après la virgule", [TIROIR_NM, {"clic": '[data-pas="dec,1"]'}]),
    (
        "decimales-moins",
        "Une colonne de moins après la virgule",
        [TIROIR_NM, {"clic": '[data-pas="dec,1"]', "prep": True}, {"clic": '[data-pas="dec,-1"]'}],
    ),
    (
        "classes",
        "Montrer les classes (unités, mille, millions)",
        [TIROIR_NM, {"cocher": "#numerationCaseClasses"}],
        ["#numerationCaseClasses"],
    ),
    (
        "couleurs",
        "Couleurs des colonnes",
        [TIROIR_NM, {"cocher": "#numerationCaseCouleurs"}],
        ["#numerationCaseCouleurs"],
    ),
    (
        "placer-entree",
        "Écrire un nombre puis Entrée : il se place",
        [{"saisir": {"sel": "#numerationChampNombre", "texte": "47", "puis": "Enter"}}],
        ["#numerationChampNombre"],
    ),
    (
        "placer",
        "Placer le nombre écrit",
        [{"saisir": {"sel": "#numerationChampNombre", "texte": "58"}, "prep": True}, {"clic": "#numerationPlacer"}],
        ["#numerationPlacer"],
    ),
    ("hasard", "Un nombre au hasard", [{"clic": "#numerationHasard"}], ["#numerationHasard"]),
    ("ligne-plus", "Ajouter une ligne (comparer, ranger)", [{"clic": "#numerationAjouter"}], ["#numerationAjouter"]),
    (
        "ligne-moins",
        "Supprimer la ligne choisie",
        [{"clic": "#numerationAjouter", "prep": True}, {"clic": "#numerationSupprimer"}],
        ["#numerationSupprimer"],
    ),
    ("vider", "Vider le tableau", [PLACER("35"), {"clic": "#numerationVider"}], ["#numerationVider"]),
    ("surligner", "Surligner une colonne (clic sur son titre)", [{"clic": 'th[data-col="0"]'}], ["th[data-col]"]),
    (
        "case",
        "Écrire un chiffre dans une case",
        [
            {"clic": '.numerationChiffre[data-rangee-chiffre="0"][data-colonne-chiffre="1"]', "prep": True},
            {"touche": "7"},
        ],
        [".numerationChiffre"],
    ),
]
for _cle, _nom in (
    ("lire", "Lecture"),
    ("unites", "Unités de numération"),
    ("decomp", "Décomposition"),
    ("combien", "Combien de… ?"),
    ("materiel", "Matériel"),
    ("monnaie", "Monnaie"),
    ("droite", "Droite graduée"),
    ("doigts", "Doigts et dés"),
):
    F_NUMOUT.append(
        (f"aide-{_cle}", f"Révéler : {_nom}", [PLACER("35"), {"clic": f'[data-aide="{_cle}"]'}], ["[data-aide]"])
    )
F_NUMOUT += [
    (
        "mat-plus",
        "Matériel : un bloc de plus dans une colonne (+)",
        [MAT, {"clic": '[data-blocs-a-ajouter="1,1"]', "attendre": 900}],
        ["[data-blocs-a-ajouter]"],
    ),
    ("mat-moins", "Matériel : un bloc de moins (−)", [MAT, PLACER("23"), {"clic": '[data-blocs-a-ajouter="1,-1"]'}]),
    (
        "mat-placer",
        "Matériel : écrire un nombre, il se construit",
        [MAT, {"saisir": {"sel": "#numerationChampNombre", "texte": "34", "puis": "Enter"}}],
    ),
    ("mat-hasard", "Matériel : un nombre au hasard, bien rangé", [MAT, {"clic": "#numerationHasard"}]),
    ("mat-vrac", "Matériel : une collection en vrac", [MAT, {"clic": "#nmVr"}], ["#nmVr"]),
    ("mat-vider", "Matériel : vider", [MAT, PLACER("23"), {"clic": "#numerationVider"}]),
    (
        "mat-voir",
        "Matériel : « Quel nombre ? »",
        [MAT, PLACER("23"), {"clic": "#numerationBoutonVoir"}],
        ["#numerationBoutonVoir"],
    ),
    (
        "mat-reserve",
        "Matériel : prendre un bloc dans la réserve (un clic : un de plus)",
        [MAT, {"clic": ".numerationPileReserve >> nth=0", "attendre": 900}],
        [".numerationPileReserve"],
    ),
    (
        "mat-glisser",
        "Matériel : glisser un bloc de la réserve dans une colonne",
        [
            MAT,
            {
                "deposer": {
                    "de": ".numerationPileReserve >> nth=1",
                    "sur": '.numerationPile td[data-colonne-pile="1"]',
                },
                "attendre": 900,
            },
        ],
    ),
    (
        "mat-casser",
        "Matériel : casser une dizaine en dix unités",
        [MAT, PLACER("23"), {"clic": "[data-colonne-a-casser]", "attendre": 1600}],
        ["[data-colonne-a-casser]"],
    ),
    (
        "mat-grouper",
        "Matériel : grouper dix unités en une dizaine (« 10 font 1 »)",
        [
            MAT,
            {"js": "Numeration.compteurs = [1, 12]; Numeration.rendreMateriel()", "prep": True},
            {"clic": '[data-groupe-dix="1"]', "attendre": 1800},
        ],
        ["[data-groupe-dix]"],
    ),
    (
        "mat-tout-grouper",
        "Matériel : tout grouper, un groupe après l'autre",
        [
            MAT,
            {"js": "Numeration.compteurs = [1, 23]; Numeration.rendreMateriel()", "prep": True},
            {"clic": "#nmTg", "attendre": 3500},
        ],
        ["#nmTg"],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-numeration .panneauAide"}],
        ["#panneau-numeration .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir les réglages du tableau (⚙)",
        [{"clic": "#panneau-numeration .boutonReglagesPanneau"}],
        ["#panneau-numeration .boutonReglagesPanneau"],
        "document.querySelectorAll('#panneau-numeration .tiroirReglages.ouvert [data-niv]').length",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-numeration .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-numeration button[title="Fermer"]'}]),
]

# ======================================================== Préparer › Horloges
# Les heures tirées s'écrivent {h, minutes, sens} depuis le 4 décembre 2026 : le lecteur les relit sous leurs anciens noms
# {h, m, s}, pour comparer à la même valeur attendue.
ETAT_HORLOGES = """(() => { const m = GenHorloges.modele();
 return { sens: m.sens, moment: m.moment, minutes: Object.keys(m.min || {}).filter(k => m.min[k]).sort().join(), taille: m.taille,
  nombre: m.nombreHorloges, aiguilles: [m.couleurHeures, m.couleurMinutes], chiffres: !!m.chiffres, heures: (m.heures || []).map(h => JSON.stringify(Object.fromEntries(Object.entries(h).map(([k, v]) => [{ minutes: 'm', sens: 's' }[k] || k, v])))).join(' '),
  corrigeVu: !!document.querySelector('#hgVoirC')?.checked }; })()"""
ECRAN_HORLOGES = {
    "titre": "Préparer › Horloges",
    "ouvrir": [
        {"js": "afficherVue('preparer')", "attendre": 600},
        {"js": "Preparer.ouvrir('horloges')", "attendre": 900},
    ],
    "zones": ["#vuePreparer"],
    "etat": ETAT_HORLOGES,
}
F_HORLOGES = [
    (
        "bulles",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#preparerAide"}],
        ["#preparerAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "sens",
        "Sens : lire l'heure, placer les aiguilles, les deux",
        [{"clic": '[data-cle-reglage="sens"][data-valeur-reglage="placer"]'}],
        ['[data-cle-reglage="sens"]'],
    ),
    (
        "moment",
        "Moment : matin, après-midi et soir, journée",
        [{"clic": '[data-cle-reglage="moment"][data-valeur-reglage="apm"]'}],
        ['[data-cle-reglage="moment"]'],
    ),
    (
        "minutes",
        "Minutes (heures pleines, demies, quarts, de 5 en 5, toutes)",
        [{"cocher": '[data-min="quart"]'}],
        ["[data-min]"],
    ),
    (
        "taille",
        "Taille des horloges",
        [{"clic": '[data-cle-reglage="taille"][data-valeur-reglage="grande"]'}],
        ['[data-cle-reglage="taille"]'],
    ),
    ("nombre", "Nombre d'horloges (jusqu'à 60)", [{"saisir": {"sel": "#horlogeNombre", "texte": "20"}}]),
    (
        "aiguille-heures",
        "Couleur de l'aiguille des heures",
        [{"curseur": {"sel": '[data-col="couleurHeures"]', "valeur": "#1f8a4c"}}],
        ["[data-col]"],
    ),
    (
        "aiguille-minutes",
        "Couleur de l'aiguille des minutes",
        [{"curseur": {"sel": '[data-col="couleurMinutes"]', "valeur": "#8f5cd6"}}],
    ),
    ("noir", "Noir pour les deux aiguilles", [{"clic": "#horlogeNoirPourLesDeux"}]),
    ("chiffres", "Chiffres de 1 à 12 sur le cadran", [{"cocher": "#horlogeChiffres"}]),
    ("voir-corrige", "Voir le corrigé dans l'aperçu", [{"cocher": "#hgVoirC"}]),
    ("tirage", "Nouveau tirage", [{"clic": "#hgTir"}]),
    ("imprimer-fiche", "Imprimer la fiche", [{"clic": "#hgImp", "attendre": 800}]),
    ("imprimer-corrige", "Imprimer le corrigé", [{"clic": "#hgImpC", "attendre": 800}]),
    (
        "pdf-fiche",
        "Enregistrer la fiche en PDF",
        [{"clic": ".boutonSortiePdf:not(.pdfC)"}],
        [],
        None,
        {"telechargement": True},
    ),
    (
        "pdf-corrige",
        "Enregistrer le corrigé en PDF",
        [{"clic": ".boutonSortiePdf.pdfC"}],
        [],
        None,
        {"telechargement": True},
    ),
]

# ======================================================== Rituel Calcul
ETAT_RITUEL = """(() => { const q = x => document.querySelector(x), v = x => q(x)?.value ?? null, s = x => [...document.querySelectorAll(x)];
 return { niveau: q('#vueRituels [data-valeur-option].on')?.dataset.valeurOption ?? null, palier: q('#vueRituels [data-pal].on')?.dataset.pal ?? null,
  jusqua: v('#progressionLimite'), pratique: v('#progressionMode'), activite: v('#rcFormat'), objectif: v('#progressionObjectif'), calculs: v('#rituelNombreCartesChoix'),
  minuteur: v('#rituelMinuteurChoix'), reglagesReplies: (q('.rituelReglagesReplier')?.title || '').startsWith('Afficher'),
  ouverts: s('#vueRituels details').filter(d => d.open).map(d => d.querySelector('summary').textContent.trim().slice(0, 14)),
  cartes: s('#vueRituels .rituelCartesCarte').length, montrees: s('#vueRituels .rituelCartesCarte.vu').length,
  serie: s('#vueRituels .rituelCartesCarte').map(c => c.textContent.trim().slice(0, 12)).join('|'),
  gardee: q('#vueRituels [data-ver]')?.getAttribute('aria-label') ?? null, corrigeDuPlan: !!q('#rcCor.on'),
  bilan: s('[data-bilan].on').map(b => b.dataset.bilan).join(), enseignees: s('[data-enseigne]').map(i => i.checked ? 1 : 0).join(''),
  tables: s('[data-table]').map(i => i.checked ? 1 : 0).join('') }; })()"""
PROG = {"clic": "#vueRituels details >> nth=1 >> summary", "prep": True}
ECRAN_RITUEL = {
    "titre": "Rituel Calcul",
    "ouvrir": [{"js": "Rituels.ouvrir('calcul')", "attendre": 900}],
    "zones": ["#vueRituels", "#top"],
    "hors": [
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
    ],
    "etat": ETAT_RITUEL,
    "vues": [{"nom": "progression ouverte", "gestes": [{"clic": "#vueRituels details >> nth=1 >> summary"}]}],
}
F_RITUEL = [
    (
        "bulles",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#aideDuRituel"}],
        ["#aideDuRituel"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "niveau",
        "Niveau GS à CM2",
        [{"clic": '#vueRituels [data-valeur-option="CE1"]'}],
        ["#vueRituels [data-valeur-option]"],
    ),
    ("palier", "Palier : avec aide, en autonomie, approfondir", [{"clic": '[data-pal="etaye"]'}], ["[data-pal]"]),
    ("jusqua", "Nombres jusqu'à", [{"saisir": {"sel": "#progressionLimite", "texte": "30"}}]),
    (
        "pratique",
        "Pratique : apprendre, s'entraîner, revoir",
        [{"choisir": {"sel": "#progressionMode", "valeur": "revoir"}}],
    ),
    ("activite", "Activité : calcul réfléchi, fluence", [{"choisir": {"sel": "#rcFormat", "valeur": "fluence"}}]),
    ("objectif", "Objectif de la séance", [{"choisir": {"sel": "#progressionObjectif", "valeur": "doubles"}}]),
    (
        "procedure-bouton",
        "Comment je fais ? : la procédure de l'objectif, en grand",
        [{"clic": "#procedureBouton"}],
        ["#procedureBouton"],
        "!!document.getElementById('procedureVoile')",
    ),
    (
        "procedure-reglage",
        "Procédure : selon la pratique, sur demande, cachée",
        [{"choisir": {"sel": "#procedureReglage", "valeur": "cachee"}}],
        ["#procedureReglage"],
        "!document.getElementById('procedureBouton')",
    ),
    ("calculs", "Nombre de calculs", [{"choisir": {"sel": "#rituelNombreCartesChoix", "valeur": "8"}}]),
    ("minuteur", "Minuteur", [{"choisir": {"sel": "#rituelMinuteurChoix", "valeur": "60"}}]),
    ("replier", "Replier les réglages", [{"clic": ".rituelReglagesReplier"}]),
    (
        "exemple",
        "Un exemple pour aider",
        [{"clic": "#vueRituels details >> nth=0 >> summary"}],
        ["#vueRituels summary"],
    ),
    (
        "progression",
        "Progression, conseils de la période, fiche pédagogique",
        [{"clic": "#vueRituels details >> nth=1 >> summary"}],
    ),
    (
        "enseignee",
        "Progression : technique enseignée",
        [PROG, {"cocher": '[data-enseigne="doubles"]'}],
        ["[data-enseigne]"],
    ),
    ("table", "Progression : table travaillée", [PROG, {"cocher": '[data-table="3"]'}], ["[data-table]"]),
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
    ("garder", "Garder cette série", [{"clic": "#vueRituels [data-ver]"}]),
    ("imprimer", "Imprimer (fenêtre du choix de la fiche)", [{"clic": "#rcImp", "attendre": 800}]),
    ("pdf", "Enregistrer en PDF (fenêtre du choix de la fiche)", [{"clic": ".rituelPdf"}]),
    ("plan", "Imprimer le plan à plastifier", [{"clic": "#rcPlan", "attendre": 600}]),
    ("corrige-plan", "Corrigé du plan", [{"clic": "#rcCor"}]),
    ("bilan", "Bilan : à reprendre, à consolider, à l'aise", [{"clic": '[data-bilan="aise"]'}], ["[data-bilan]"]),
    ("seances", "Menu des séances des rituels", [{"clic": "#boutonMenuSeances"}]),
    ("sauvegarder", "Sauvegarder les rituels", [{"clic": "#seancesSauver"}]),
]


# ======================================================== Les fenêtres (cadre commun, Élèves, Explorer, Réglages)
# Cadre commun des fenêtres : relevé sur la fenêtre des Réglages (toutes les fenêtres ordinaires ont le même cadre).
ETAT_CADRE = """(() => { const p = document.getElementById('panneau-reglages'), r = p ? p.getBoundingClientRect() : null;
 return { ouverte: !!p, agrandie: !!p?.classList.contains('grand'), gauche: r ? Math.round(r.left / 20) : null,
  haut: r ? Math.round(r.top / 20) : null, largeur: r ? Math.round(r.width / 20) : null, hauteur: r ? Math.round(r.height / 20) : null,
  retenue: !!localStorage.getItem('gl-panneaux') || !!localStorage.getItem('gldemo-panneaux') }; })()"""
ECRAN_CADRE = {
    "titre": "Cadre commun des fenêtres (relevé sur les Réglages)",
    "ouvrir": [{"js": "Glacis.ouvrirReglages()", "attendre": 700}],
    "zones": ["#panneau-reglages .panneauEntete"],
    "etat": ETAT_CADRE,
}
F_CADRE = [
    (
        "aide",
        "Aide : une bulle par rubrique et pour les réglages affichés (« ? »)",
        [{"clic": "#panneau-reglages .panneauAide"}],
        ["#panneau-reglages .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "fermer",
        "Fermer la fenêtre",
        [{"clic": '#panneau-reglages .panneauEntete [title="Fermer"]'}],
        ['.panneauEntete [title="Fermer"]'],
    ),
    (
        "agrandir",
        "Agrandir ou rendre sa taille à la fenêtre",
        [{"clic": '#panneau-reglages .panneauEntete [title^="Agrandir"]'}],
        ['.panneauEntete [title^="Agrandir"]'],
    ),
    (
        "deplacer",
        "Déplacer la fenêtre en tirant son en-tête",
        [{"glisser": {"de": "#panneau-reglages .panneauEntete", "dx": 140, "dy": 60}}],
    ),
    (
        "redimensionner",
        "Changer la taille en tirant le coin",
        [{"glisser": {"de": "#panneau-reglages .poigneeDeTaille", "dx": -120, "dy": -80}}],
    ),
    (
        "origine",
        "Rendre sa taille et sa place d'origine (double-clic sur l'en-tête)",
        [
            {"glisser": {"de": "#panneau-reglages .panneauEntete", "dx": 140, "dy": 60}, "prep": True},
            {"dblclic": "#panneau-reglages .panneauEntete .titreDuPanneau"},
        ],
    ),
]

# Élèves : tirage au sort, groupes, métiers (la fenêtre « Élèves » du dock ; l'appel a la sienne)
ETAT_ELEVES = """(() => { const t = Store.get('tirage') || {}, pg = Store.get('prefs').groupes || {}, g = jour().groupes || null,
 mt = (() => { try { const d = Metiers.data(); return JSON.stringify(d.semaines[Metiers.semaine()] || null) + '|' + d.postes.map(p => p.nom).join(); } catch { return null; } })();
 return { onglet: Glacis.ongletEleves, nombre: t.nombre || null, passes: (t.passes || []).join(), prepare: Tirage.prepare || null,
  resultat: (document.querySelector('#tirageResultatsZone')?.textContent || '').trim().slice(0, 40),
  taille: pg.taille || null, exclus: (pg.exclus || []).join(), jamais: JSON.stringify(pg.jamais || []),
  groupes: g ? JSON.stringify([g.groupes, g.aPlacer]) : null, metiers: mt }; })()"""
ECRAN_ELEVES = {
    "titre": "Fenêtre Élèves",
    "ouvrir": [
        {
            "js": "Store.set('eleves', { liste: ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid', 'Gaby', 'Hugo', 'Inès', 'Jules', 'Kim', 'Lou'], horsTirage: [], niveaux: ['CP'] })",
            "attendre": 100,
        },
        {"js": "Tirage.ouvrir('tirage')", "attendre": 600},
    ],
    "zones": ["#panneau-tirage .panneauCorps", "#panneau-tirage .panneauEntete"],
    "hors": ['.panneauEntete [title="Fermer"]', '.panneauEntete [title^="Agrandir"]'],
    "etat": ETAT_ELEVES,
    "vues": [
        {
            "nom": "Groupes",
            "gestes": [{"clic": '#ongletsDeLaClasse [data-mode="groupes"]'}],
            "zones": ["#panneau-tirage .panneauCorps"],
        },
        {
            "nom": "Groupes faits",
            "gestes": [{"clic": '#ongletsDeLaClasse [data-mode="groupes"]'}, {"clic": "#groupesLancer"}],
            "zones": ["#panneau-tirage .panneauCorps"],
        },
        {
            "nom": "Métiers",
            "gestes": [{"clic": '#ongletsDeLaClasse [data-mode="metiers"]'}],
            "zones": ["#panneau-tirage .panneauCorps"],
        },
    ],
}
GROUPES = {"clic": '#ongletsDeLaClasse [data-mode="groupes"]', "prep": True}
FAIRE = {"clic": "#groupesLancer", "prep": True}
RESEMER = {"js": "window.__resemer?.(20261105)", "prep": True}  # le tirage ne dépend ni de la charge ni du moteur
F_ELEVES = [
    ("tirer", "Tirer un élève au sort", [{"clic": "#btnTirer", "attendre": 2600}], ["#btnTirer"]),
    ("combien", "Combien d'élèves tirer (1 à 4)", [{"clic": '[data-nombre-tires="3"]'}], ["[data-nombre-tires]"]),
    (
        "tirer-plusieurs",
        "Tirer plusieurs élèves à la fois",
        [{"clic": '[data-nombre-tires="3"]', "prep": True}, {"clic": "#btnTirer", "attendre": 3600}],
    ),
    (
        "passe",
        "Marquer un élève « déjà passé » d'un clic sur son prénom",
        [{"clic": "#tirageEleves .tag >> nth=2"}],
        ["#tirageEleves .tag"],
    ),
    (
        "prepare",
        "Préparer le prochain élève tiré (clic droit sur son prénom)",
        [{"clic": "#tirageEleves .tag >> nth=1", "droit": True}],
    ),
    (
        "nouveau-tour",
        "Nouveau tour : tout le monde peut repasser",
        [{"clic": "#tirageEleves .tag >> nth=2", "prep": True}, {"clic": "#tirageNouveauTour"}],
        ["#tirageNouveauTour"],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": '#panneau-tirage [title^="Aide"]'}],
        ['#panneau-tirage [title^="Aide"]'],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "onglet-groupes",
        "Passer aux groupes",
        [{"clic": '#ongletsDeLaClasse [data-mode="groupes"]'}],
        ["#ongletsDeLaClasse [data-mode]"],
    ),
    ("onglet-metiers", "Passer aux métiers", [{"clic": '#ongletsDeLaClasse [data-mode="metiers"]'}]),
    (
        "groupes-taille",
        "Taille des groupes (2 à 6)",
        [GROUPES, {"clic": '[data-taille-groupe="4"]'}],
        ["[data-taille-groupe]"],
    ),
    ("groupes-faire", "Faire les groupes", [GROUPES, RESEMER, {"clic": "#groupesLancer"}], ["#groupesLancer"]),
    (
        "groupes-refaire",
        "Refaire les groupes",
        [GROUPES, RESEMER, FAIRE, {"clic": "#groupesLancer"}],
    ),
    (
        "groupes-echanger",
        "Échanger deux élèves de groupe (deux clics sur des prénoms)",
        [
            GROUPES,
            RESEMER,
            FAIRE,
            {"clic": ".groupeCadre .groupeEleves .tag >> nth=0"},
            {"clic": ".groupeCadre .groupeEleves .tag >> nth=5"},
        ],
        [".groupeCadre .groupeEleves .tag"],
    ),
    (
        "groupes-deplacer",
        "Déplacer un élève dans un autre groupe (prénom puis titre du groupe)",
        [
            GROUPES,
            RESEMER,
            FAIRE,
            {"clic": ".groupeCadre .groupeEleves .tag >> nth=0"},
            {"clic": '[data-groupe-tirage="2"]'},
        ],
        ["[data-groupe-tirage]"],
    ),
    (
        "groupes-regles",
        "Ouvrir les règles des groupes",
        [GROUPES, {"clic": "#panneau-tirage .boutonReglagesPanneau"}],
        ["#panneau-tirage .boutonReglagesPanneau"],
    ),
    (
        "regle-main",
        "Placer un élève à la main (exclu du tirage des groupes)",
        [
            GROUPES,
            {"clic": "#panneau-tirage .boutonReglagesPanneau"},
            {"clic": "#panneau-tirage .tiroirReglages [data-eleve-exclu]"},
        ],
        ["#panneau-tirage .tiroirReglages [data-eleve-exclu]"],
    ),
    (
        "regle-jamais",
        "Ne jamais mettre deux élèves ensemble",
        [
            GROUPES,
            {"clic": "#panneau-tirage .boutonReglagesPanneau"},
            {"choisir": {"sel": "#groupesRegleEleveSecond", "valeur": "Bruno"}},
            {"clic": "#groupesRegleAjouter"},
        ],
        ["#groupesRegleAjouter", "#groupesRegleElevePremier", "#groupesRegleEleveSecond"],
    ),
    (
        "regle-retirer",
        "Retirer une règle « jamais ensemble »",
        [
            GROUPES,
            {"clic": "#panneau-tirage .boutonReglagesPanneau", "prep": True},
            {"choisir": {"sel": "#groupesRegleEleveSecond", "valeur": "Bruno"}, "prep": True},
            {"clic": "#groupesRegleAjouter", "prep": True},
            {"clic": '#panneau-tirage .tiroirReglages [data-rang-regle="0"]'},
        ],
        ["#panneau-tirage .tiroirReglages [data-rang-regle]"],
    ),
    (
        "metiers-liste",
        "Les métiers de la classe (créer, renommer, supprimer)",
        [{"clic": '#ongletsDeLaClasse [data-mode="metiers"]', "prep": True}, {"clic": "#metiersModifier"}],
        ["#metiersModifier"],
    ),
    (
        "metiers-historique",
        "Historique des métiers",
        [{"clic": '#ongletsDeLaClasse [data-mode="metiers"]', "prep": True}, {"clic": "#metiersHistorique"}],
        ["#metiersHistorique"],
    ),
    (
        "metiers-sans",
        "Élèves sans métier",
        [{"clic": '#ongletsDeLaClasse [data-mode="metiers"]', "prep": True}, {"clic": "#metiersElevesSansMetier"}],
        ["#metiersElevesSansMetier"],
    ),
    (
        "metiers-tirage",
        "Nouveau tirage des métiers",
        [
            {"clic": '#ongletsDeLaClasse [data-mode="metiers"]', "prep": True},
            {"clic": "#metiersRefaireTirage"},
            {"clic": ".fondDeDialogue [data-ok]", "attendre": 500},
        ],
        ["#metiersRefaireTirage"],
    ),
    (
        "metiers-changer",
        "Changer l'élève d'un métier (clic sur son prénom)",
        [{"clic": '#ongletsDeLaClasse [data-mode="metiers"]', "prep": True}, {"clic": ".metiersGrille .tag >> nth=0"}],
        [".metiersGrille .tag"],
    ),
]

# Explorer : applis, outils, sites web, documents
ETAT_EXPLORER = """(() => ({ ouvert: !!Applis.ouvert, onglet: Applis.onglet || null, requete: Applis.requete || '', reglage: !!Applis.reglage,
 choix: !!Applis.choix, tuiles: document.querySelectorAll('#explorerContenu .appliTuile').length,
 premieres: [...document.querySelectorAll('#explorerContenu .appliTuile')].slice(0, 4).map(t => t.textContent.trim().slice(0, 16)).join('|'),
 chemin: (Applis.chemin || []).join('/'),
 onglets: Applis.config().base.map(b => b.id + (b.actif ? '+' : '-')).join(), masquees: (Applis.config().masquees || []).join(),
 epingles: ((Store.get('prefs').dock || {}).epingles || []).join() }))()"""
ECRAN_EXPLORER = {
    "titre": "Explorer",
    "ouvrir": [{"js": "Applis.ouvrir()", "attendre": 900}],
    "zones": ["#applis"],
    "hors": ["#applis .appliTuile"],
    "etat": ETAT_EXPLORER,
    "vues": [
        {"nom": "Réglages d'Explorer", "gestes": [{"clic": "#explorerBoutonReglages"}], "zones": ["#applis"]},
        {"nom": "Choisir", "gestes": [{"clic": "[data-choix]"}], "zones": ["#applis"]},
    ],
}
F_EXPLORER = [
    (
        "onglet-outils",
        "Onglet Outils",
        [{"clic": '#appliOnglets [data-onglet-applis="outils"]'}],
        ["#appliOnglets [data-onglet-applis]"],
    ),
    ("onglet-sites", "Onglet Sites web", [{"clic": '#appliOnglets [data-onglet-applis="sites"]'}]),
    ("onglet-documents", "Onglet Documents", [{"clic": '#appliOnglets [data-onglet-applis="documents"]'}]),
    (
        "chercher",
        "Rechercher dans tous les onglets",
        [{"saisir": {"sel": "#appliRecherche", "texte": "min"}}],
        ["#appliRecherche"],
    ),
    (
        "reglages",
        "Choisir les onglets affichés (rouage)",
        [{"clic": "#explorerBoutonReglages"}],
        ["#explorerBoutonReglages"],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#explorerBoutonAide"}],
        ["#explorerBoutonAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("choisir", "Choisir les applis ou outils à afficher", [{"clic": "[data-choix]"}], ["[data-choix]"]),
    (
        "ouvrir-outil",
        "Ouvrir un outil depuis Explorer",
        [
            {"clic": '#appliOnglets [data-onglet-applis="outils"]', "prep": True},
            {"clic": "#explorerContenu .appliTuile >> nth=0", "attendre": 700},
        ],
        ["#explorerContenu .appliTuile"],
    ),
    (
        "epingler",
        "Garder un outil dans le dock (clic droit)",
        [
            {"clic": '#appliOnglets [data-onglet-applis="outils"]', "prep": True},
            {"clic": "#explorerContenu .appliTuile >> nth=0", "droit": True},
            {"clic": '.navMenu [data-action-du-menu="epingle"]'},
        ],
        ['.navMenu [data-action-du-menu="epingle"]'],
    ),
    (
        "reglage-onglet",
        "Allumer ou éteindre un onglet",
        [
            {"clic": "#explorerBoutonReglages", "prep": True},
            {"clic": "#applis .explorerLigne:has([data-base]) >> nth=1"},
        ],
        ["#applis .explorerInterrupteur"],
    ),
    (
        "reglage-appli",
        "Afficher ou masquer une appli",
        [
            {"clic": "#explorerBoutonReglages", "prep": True},
            {"clic": "#applis .explorerLigne:has([data-app]) >> nth=0"},
        ],
    ),
    (
        "reglage-termine",
        "Quitter les réglages d'Explorer (Terminé)",
        [{"clic": "#explorerBoutonReglages", "prep": True}, {"clic": "#explorerReglagesTermine"}],
        ["#explorerReglagesTermine"],
    ),
    ("fermer", "Fermer Explorer", [{"clic": "#appliFermer"}], ["#appliFermer"]),
    ("echap", "Fermer Explorer (Échap)", [{"touche": "Escape"}]),
]

# Réglages : les rubriques du sommaire (le contenu de chaque rubrique ne change pas dans ce lot)
ETAT_REGLAGES = """(() => ({ ouverts: !!document.getElementById('panneau-reglages'),
 rubrique: document.querySelector('#panneau-reglages .reglagesNavigation [aria-selected=true]')?.dataset.rub || null,
 sections: [...document.querySelectorAll('#panneau-reglages .reglagesCorps > section')].filter(s => !s.hidden).map(s => s.querySelector('h3')?.textContent.trim().slice(0, 24)).join('|') }))()"""
ECRAN_REGLAGES = {
    "titre": "Réglages (sommaire des rubriques)",
    "ouvrir": [{"js": "Glacis.ouvrirReglages()", "attendre": 700}],
    "zones": ["#panneau-reglages .reglagesNavigation"],
    "etat": ETAT_REGLAGES,
}
F_REGLAGES = [
    (
        "rubrique-apparence",
        "Rubrique « Apparence »",
        [{"clic": "#reglagesRubrique-classe", "prep": True}, {"clic": "#reglagesRubrique-apparence"}],
    )
] + [
    (
        f"rubrique-{rubrique}",
        f"Rubrique « {n} »",
        [{"clic": f"#reglagesRubrique-{rubrique}"}],
        ["#panneau-reglages .reglagesNavigation [data-rub]"] if rubrique == "classe" else [],
    )
    for rubrique, n in (
        ("classe", "La classe"),
        ("dossier", "Dossier et sauvegardes"),
        ("sites", "Sites internet"),
        ("remplacant", "Remplaçant"),
        ("code", "Code de protection"),
        ("aide", "Aide et raccourcis"),
        ("systeme", "Mises à jour, à propos"),
    )
]

# ======================================================== Chronomètre
ETAT_CHRONO = """(() => { const c = Chrono, p = c.prefs();
 return { marche: !!c.marche, ecoule: c.ecoule() > 0, tours: c.tours.length, dixiemes: p.dixiemes, etiquette: c.lab || '',
  bouton: (document.querySelector('#chronometreDepart')?.textContent || '').trim() }; })()"""
ECRAN_CHRONO = {
    "titre": "Chronomètre",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.chrono = {dixiemes: true}; Store.set('prefs', p); Chrono.raz(); Chrono.lab = ''; Chrono.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-chrono"],
    "etat": ETAT_CHRONO,
}
CH_GO = {"clic": "#chronometreDepart", "prep": True, "attendre": 350}
TIROIR_CH = {"clic": "#panneau-chrono .boutonReglagesPanneau", "prep": True}  # les dixièmes sont dans le tiroir ⚙
F_CHRONO = [
    ("demarrer", "Démarrer le chronomètre", [{"clic": "#chronometreDepart", "attendre": 350}], ["#chronometreDepart"]),
    ("arreter", "Arrêter (pause)", [CH_GO, {"clic": "#chronometreDepart"}]),
    (
        "reprendre",
        "Reprendre après une pause",
        [CH_GO, {"clic": "#chronometreDepart", "prep": True}, {"clic": "#chronometreDepart", "attendre": 200}],
    ),
    ("tour", "Noter un tour sans arrêter", [CH_GO, {"clic": "#chronometreTour"}], ["#chronometreTour"]),
    ("zero", "Remettre à zéro", [CH_GO, {"clic": "#chronometreDepart", "prep": True}, {"clic": "#chRaz"}], ["#chRaz"]),
    (
        "dixiemes",
        "Afficher ou cacher les dixièmes de seconde",
        [TIROIR_CH, {"clic": "#chronometreCaseDixiemes"}],
        ["#chronometreCaseDixiemes"],
    ),
    (
        "libelle",
        "Écrire ce qu'on chronomètre",
        [{"saisir": {"sel": "#chronometreEtiquette", "texte": "Course"}}],
        ["#chronometreEtiquette"],
    ),
    ("espace", "Espace : départ et arrêt", [{"touche": "Space", "attendre": 350}]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-chrono .panneauAide"}],
        ["#panneau-chrono .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir le tiroir des réglages (⚙)",
        [{"clic": "#panneau-chrono .boutonReglagesPanneau"}],
        ["#panneau-chrono .boutonReglagesPanneau"],
        "!!document.querySelector('#panneau-chrono .tiroirReglages.ouvert')",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-chrono .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-chrono button[title="Fermer"]'}]),
]

# ======================================================== Horloge (outil)
ETAT_HORLOGE = """(() => { const H = Horloge, p = H.prefs();
 return { presentation: p.pres, demiHeures: p.demi, heureEcrite: p.reponse, heure: H.h + ':' + H.minute,
  aPlacer: H.cible ? H.cible.h + ':' + H.cible.minute : null, verdict: H.verdict, enMarche: !!H.marche, depart: H.depart,
  texte: ((document.querySelector('#horlogeTexte')?.textContent || '') + (H.cible && !H.verdict && /Vérifier/.test(document.querySelector('#horlogePlacer')?.textContent || '') ? 'Vérifier' : '')).trim().replace(/\\s+/g, ' ').slice(0, 90) }; })()"""
ECRAN_HORLOGE = {
    "titre": "Horloge",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.horloge = {pres: 'cp', demi: false, reponse: true}; Store.set('prefs', p); Horloge.arreterMarche(); Object.assign(Horloge, {h: 9, m: 0, cible: null, verdict: null, depart: null}); Horloge.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-horloge"],
    "etat": ETAT_HORLOGE,
}
TIROIR_HZ = {
    "clic": "#panneau-horloge .boutonReglagesPanneau",
    "prep": True,
}  # présentation et demi-heures sont dans le tiroir ⚙
PRES = lambda k: [
    TIROIR_HZ,
    {"choisir": {"sel": "#horlogePresentation", "valeur": k}, "prep": True},
    TIROIR_HZ,
]  # ouvre le tiroir, choisit, le referme
F_HORLOGE = [
    (
        "pres-ce1",
        "Présentation CE1 (quarts d'heure, 24 heures)",
        [TIROIR_HZ, {"choisir": {"sel": "#horlogePresentation", "valeur": "ce1"}}],
        ["#horlogePresentation"],
    ),
    (
        "pres-ce2",
        "Présentation CE2 (à la minute, durées)",
        [TIROIR_HZ, {"choisir": {"sel": "#horlogePresentation", "valeur": "ce2"}}],
    ),
    (
        "pres-cm",
        "Présentation CM (heures et durées)",
        [TIROIR_HZ, {"choisir": {"sel": "#horlogePresentation", "valeur": "cm"}}],
    ),
    (
        "demi-heures",
        "CP : ajouter les demi-heures",
        [TIROIR_HZ, {"cocher": "#horlogeDemiHeure"}],
        ["#horlogeDemiHeure"],
    ),
    ("heure-ecrite", "Montrer ou cacher l'heure écrite", [{"clic": "#horlogeReponse"}], ["#horlogeReponse"]),
    ("moins-heure", "Une heure de moins", [{"clic": '[data-horloge-heure="-1"]'}], ['[data-horloge-heure="-1"]']),
    ("plus-heure", "Une heure de plus", [{"clic": '[data-horloge-heure="1"]'}], ['[data-horloge-heure="1"]']),
    (
        "moins-minutes",
        "Reculer la grande aiguille",
        [*PRES("ce2"), {"clic": '[data-outil-mode="-1"]'}],
        ['[data-outil-mode="-1"]'],
    ),
    (
        "plus-minutes",
        "Avancer la grande aiguille",
        [*PRES("ce2"), {"clic": '[data-outil-mode="1"]'}],
        ['[data-outil-mode="1"]'],
    ),
    (
        "glisser-aiguille",
        "Tourner la petite aiguille en la glissant",
        [
            {
                "deposer": {
                    "de": '#horlogeDessinSvg text.chiffreHorloge:has-text("1")',
                    "sur": '#horlogeDessinSvg text.chiffreHorloge:has-text("6")',
                },
                "attendre": 400,
            }
        ],
    ),
    ("hasard", "Une heure au hasard, pour la lire", [{"clic": "#hzAlea"}], ["#hzAlea"]),
    (
        "a-placer",
        "Une heure écrite est donnée : placer les aiguilles",
        [{"clic": "#horlogePlacer"}],
        ["#horlogePlacer"],
    ),
    ("verifier", "Vérifier l'heure placée", [{"clic": "#horlogePlacer", "prep": True}, {"clic": "#horlogePlacer"}]),
    (
        "une-autre",
        "Une autre heure à placer, après la vérification",
        [
            {"clic": "#horlogePlacer", "prep": True},
            {"clic": "#horlogePlacer", "prep": True},
            {"clic": "#horlogePlacer"},
        ],
    ),
    ("maintenant", "L'heure qu'il est", [{"clic": "#hzNow"}], ["#hzNow"]),
    ("en-marche", "L'horloge suit l'heure réelle", [{"clic": "#hzMar"}], ["#hzMar"]),
    ("arreter-marche", "Arrêter la marche", [{"clic": "#hzMar", "prep": True}, {"clic": "#hzMar"}]),
    ("depart", "Durée : garder l'heure comme départ", [*PRES("ce2"), {"clic": "#hzDep"}], ["#hzDep"]),
    (
        "effacer-duree",
        "Durée : effacer le départ",
        [*PRES("ce2"), {"clic": "#hzDep", "prep": True}, {"clic": "#hzDep"}],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-horloge .panneauAide"}],
        ["#panneau-horloge .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir le tiroir des réglages (⚙)",
        [{"clic": "#panneau-horloge .boutonReglagesPanneau"}],
        ["#panneau-horloge .boutonReglagesPanneau"],
        "!!document.querySelector('#panneau-horloge .tiroirReglages.ouvert')",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-horloge .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-horloge button[title="Fermer"]'}]),
]

# ======================================================== Thermomètre
ETAT_THERMO = """(() => { const p = Thermometre.prefs();
 return { plage: p.preset, de: p.min, a: p.max, graduations: p.pas, valeur: p.valeur, valeurCachee: p.cacher, reperes: p.reperes,
  affiche: (document.querySelector('#thermometreNombre')?.textContent || '').trim() }; })()"""
ECRAN_THERMO = {
    "titre": "Thermomètre",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.thermo = {preset: 'meteo', min: -20, max: 40, pas: 1, valeur: 18, cacher: false, reperes: true}; Store.set('prefs', p); Thermometre.valeurProvisoire = null; Thermometre.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-thermometre"],
    "etat": ETAT_THERMO,
}
TIROIR_TH = {
    "clic": "#panneau-thermometre .boutonReglagesPanneau",
    "prep": True,
}  # plage, bornes et repères sont dans le tiroir ⚙
PERSO = [TIROIR_TH, {"choisir": {"sel": "#thermometrePlage", "valeur": "perso"}, "prep": True}]
F_THERMO = [
    (
        "plage-classe",
        "Plage de 0 à 40 °C",
        [TIROIR_TH, {"choisir": {"sel": "#thermometrePlage", "valeur": "classe"}}],
        ["#thermometrePlage"],
    ),
    (
        "plage-eau",
        "Plage de −10 à 110 °C (l'eau)",
        [TIROIR_TH, {"choisir": {"sel": "#thermometrePlage", "valeur": "eau"}}],
    ),
    (
        "plage-corps",
        "Plage de 35 à 42 °C (le corps)",
        [TIROIR_TH, {"choisir": {"sel": "#thermometrePlage", "valeur": "corps"}}],
    ),
    ("plage-perso", "Plage personnalisée", [TIROIR_TH, {"choisir": {"sel": "#thermometrePlage", "valeur": "perso"}}]),
    (
        "borne-min",
        "Personnalisé : début de l'échelle",
        [*PERSO, {"saisir": {"sel": "#thermometreMinimum", "texte": "-10"}}],
        ["#thermometreMinimum"],
    ),
    (
        "borne-max",
        "Personnalisé : fin de l'échelle",
        [*PERSO, {"saisir": {"sel": "#thermometreMaximum", "texte": "60"}}],
        ["#thermometreMaximum"],
    ),
    (
        "graduations",
        "Personnalisé : écart entre deux graduations",
        [*PERSO, {"choisir": {"sel": "#thermometrePas", "valeur": "5"}}],
        ["#thermometrePas"],
    ),
    (
        "baisser",
        "Baisser d'une graduation",
        [{"clic": '[data-thermometre-sens="-1"]'}],
        ['[data-thermometre-sens="-1"]'],
    ),
    ("monter", "Monter d'une graduation", [{"clic": '[data-thermometre-sens="1"]'}], ['[data-thermometre-sens="1"]']),
    (
        "hasard",
        "Une température au hasard, valeur cachée",
        [{"clic": "#thermometreBoutonHasard"}],
        ["#thermometreBoutonHasard"],
    ),
    ("valeur", "Montrer ou cacher la valeur", [{"clic": "#thermometreCacher"}], ["#thermometreCacher"]),
    (
        "reperes",
        "Montrer ou cacher les repères (eau, corps)",
        [TIROIR_TH, {"cocher": "#thermometreReperes"}],
        ["#thermometreReperes"],
    ),
    (
        "glisser",
        "Glisser sur le thermomètre pour régler la température",
        [{"glisser": {"de": "#thermometreDessinSvg", "dx": 0, "dy": -120}, "attendre": 500}],
    ),
    (
        "molette",
        "Molette : une graduation par cran",
        [{"molette": {"sel": "#thermometreDessinSvg", "dy": -100}, "attendre": 700}],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-thermometre .panneauAide"}],
        ["#panneau-thermometre .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir le tiroir des réglages (⚙)",
        [{"clic": "#panneau-thermometre .boutonReglagesPanneau"}],
        ["#panneau-thermometre .boutonReglagesPanneau"],
        "!!document.querySelector('#panneau-thermometre .tiroirReglages.ouvert')",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-thermometre .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-thermometre button[title="Fermer"]'}]),
]

# ======================================================== Tableau de conversion
ETAT_CONV = """(() => { const C = Conversion;
 return { famille: C.prefs().fam, lignes: (C.lignes || []).map(l => l.chiffres.join('.') + '|' + l.virgule + '|' + l.unite).join(' / '),
  resultat: (document.querySelector('#conversionResultat')?.textContent || '').trim().slice(0, 80), de: C.rangDepartChoisi ?? null, vers: C.rangArriveeChoisi ?? null,
  nombre: document.querySelector('#conversionNombre')?.value ?? '' }; })()"""
ECRAN_CONV = {
    "titre": "Tableau de conversion",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.conversion = {fam: 'long'}; Store.set('prefs', p); Conversion.lignes = null; Conversion.rangDepartChoisi = Conversion.rangArriveeChoisi = null; Conversion.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-conversion"],
    "etat": ETAT_CONV,
}
PLACER_CV = {"saisir": {"sel": "#conversionNombre", "texte": "3,25", "puis": "Enter"}, "prep": True}
F_CONV = [
    ("masses", "Famille : masses", [{"clic": '[data-fam="masse"]'}], ["[data-fam]"]),
    ("contenances", "Famille : contenances", [{"clic": '[data-fam="cont"]'}]),
    ("tout", "Famille : les trois", [{"clic": '[data-fam="tout"]'}]),
    ("longueurs", "Famille : longueurs", [{"clic": '[data-fam="masse"]', "prep": True}, {"clic": '[data-fam="long"]'}]),
    (
        "chiffre",
        "Écrire un chiffre dans une case (clic puis clavier)",
        [{"clic": '.conversionCase[data-rangee-chiffre="0"][data-colonne-chiffre="3"]', "prep": True}, {"touche": "5"}],
        [".conversionCase"],
    ),
    (
        "virgule-clavier",
        "Virgule après la case (touche « , »)",
        [{"clic": '.conversionCase[data-rangee-chiffre="0"][data-colonne-chiffre="3"]', "prep": True}, {"touche": ","}],
    ),
    (
        "virgule-double-clic",
        "Virgule ici (double-clic sur la case)",
        [{"dblclic": '.conversionCase[data-rangee-chiffre="0"][data-colonne-chiffre="3"]'}],
    ),
    (
        "effacer-case",
        "Effacer le chiffre d'une case",
        [
            {"clic": '.conversionCase[data-rangee-chiffre="0"][data-colonne-chiffre="3"]', "prep": True},
            {"touche": "7", "prep": True},
            {"clic": '.conversionCase[data-rangee-chiffre="0"][data-colonne-chiffre="3"]', "prep": True},
            {"touche": "Delete"},
        ],
    ),
    (
        "unite-depart",
        "Choisir l'unité de départ",
        [{"choisir": {"sel": "#conversionUniteDepart", "valeur": "1"}}],
        ["#conversionUniteDepart"],
    ),
    (
        "unite-arrivee",
        "Choisir l'unité d'arrivée",
        [{"choisir": {"sel": "#conversionUniteArrivee", "valeur": "1"}}],
        ["#conversionUniteArrivee"],
    ),
    (
        "placer",
        "Placer le nombre dans le tableau",
        [{"saisir": {"sel": "#conversionNombre", "texte": "3,25"}}, {"clic": "#conversionPlacer"}],
        ["#conversionPlacer", "#conversionNombre"],
    ),
    (
        "placer-entree",
        "Placer le nombre (touche Entrée)",
        [{"saisir": {"sel": "#conversionNombre", "texte": "3,25", "puis": "Enter"}}],
    ),
    (
        "convertir",
        "Convertir : déplacer la virgule et compléter avec des zéros",
        [PLACER_CV, {"clic": "#conversionConvertir"}],
        ["#conversionConvertir"],
    ),
    ("vider", "Vider le tableau", [PLACER_CV, {"clic": "#cvVid"}], ["#cvVid"]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-conversion .panneauAide"}],
        ["#panneau-conversion .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-conversion .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-conversion button[title="Fermer"]'}]),
]

# ======================================================== Table de multiplication
ETAT_MULT = """(() => { const T = TableMult, p = T.prefs();
 return { jusqua: p.n, tables: p.tables.join(','), cachees: T.caches.size, surlignee: T.surl, flash: T.question ? T.question.premier + 'x' + T.question.second : null,
  reponse: !!T.montre, affiche: (document.querySelector('#multiplicationFlash')?.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60) }; })()"""
ECRAN_MULT = {
    "titre": "Table de multiplication",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.multiplication = {n: 10, tables: [2, 3, 4, 5, 6, 7, 8, 9, 10]}; Store.set('prefs', p); TableMult.caches.clear(); TableMult.question = null; TableMult.surl = null; TableMult.montre = false; TableMult.ouvrir(); })()",
            "attendre": 700,
        }
    ],
    "zones": ["#panneau-multiplication"],
    "etat": ETAT_MULT,
}
FLASH = {"clic": "#multiplicationHasard", "prep": True}
TIROIR_TM = {
    "clic": "#panneau-multiplication .boutonReglagesPanneau",
    "prep": True,
}  # « Jusqu'à » est dans le tiroir ⚙
F_MULT = [
    (
        "jusqua-5",
        "Jusqu'à 5",
        [TIROIR_TM, {"choisir": {"sel": "#multiplicationChoixTableMaximale", "valeur": "5"}}],
        ["#multiplicationChoixTableMaximale"],
    ),
    ("jusqua-12", "Jusqu'à 12", [TIROIR_TM, {"choisir": {"sel": "#multiplicationChoixTableMaximale", "valeur": "12"}}]),
    ("tout-cacher", "Tout cacher", [{"clic": "#multiplicationBoutonRien"}], ["#multiplicationBoutonRien"]),
    (
        "tout-montrer",
        "Tout montrer",
        [{"clic": "#multiplicationBoutonRien", "prep": True}, {"clic": "#multiplicationBoutonTout"}],
        ["#multiplicationBoutonTout"],
    ),
    ("trous", "Des trous : cacher une case sur trois", [{"clic": "#tableTrous"}], ["#tableTrous"]),
    (
        "table",
        "Choisir ou retirer une table (2, 3… )",
        [{"clic": '[data-multiplication-table="2"]'}],
        ["[data-multiplication-table]"],
    ),
    (
        "case",
        "Cacher ou montrer une case",
        [{"clic": '[data-multiplication-case="3x4"]'}],
        ["[data-multiplication-case]"],
    ),
    (
        "surligner",
        "Surligner une table (clic sur un nombre de la première ligne)",
        [{"clic": '[data-multiplication-entete="3"]'}],
        ["[data-multiplication-entete]"],
    ),
    ("flash", "Flash : une multiplication au hasard", [{"clic": "#multiplicationHasard"}], ["#multiplicationHasard"]),
    ("reponse", "Flash : montrer la réponse", [FLASH, {"clic": "#multiplicationRevele"}], ["#multiplicationRevele"]),
    (
        "suivante",
        "Flash : la suivante",
        [FLASH, {"clic": "#multiplicationRevele", "prep": True}, {"clic": "#multiplicationRevele"}],
    ),
    ("espace", "Flash : espace montre la réponse puis passe à la suivante", [FLASH, {"touche": "Space"}]),
    (
        "fermer-flash",
        "Fermer le flash",
        [FLASH, {"clic": ".multiplicationFermerFlash"}],
        [".multiplicationFermerFlash"],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-multiplication .panneauAide"}],
        ["#panneau-multiplication .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir le tiroir des réglages (⚙)",
        [{"clic": "#panneau-multiplication .boutonReglagesPanneau"}],
        ["#panneau-multiplication .boutonReglagesPanneau"],
        "!!document.querySelector('#panneau-multiplication .tiroirReglages.ouvert')",
    ),
    (
        "mode-table",
        "Mode Table de Pythagore et Flash",
        [
            {"clic": '#panneau-multiplication [data-mode="baton"]', "prep": True},
            {"clic": '#panneau-multiplication [data-mode="table"]'},
        ],
        ['#panneau-multiplication [data-mode="table"]'],
        "TableMult.prefs().mode",
    ),
    (
        "mode-baton",
        "Mode Bâton des nombres",
        [{"clic": '#panneau-multiplication [data-mode="baton"]'}],
        ['#panneau-multiplication [data-mode="baton"]'],
        "TableMult.prefs().mode",
    ),
    (
        "mode-tablette",
        "Mode Tablette",
        [{"clic": '#panneau-multiplication [data-mode="tablette"]'}],
        ['#panneau-multiplication [data-mode="tablette"]'],
        "TableMult.prefs().mode",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-multiplication .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-multiplication button[title="Fermer"]'}]),
]

# ======================================================== Calendrier (outil)
ETAT_CAL = """(() => { const V = VueCal, m = V.mois;
 return { mois: m ? m.getFullYear() + '-' + (m.getMonth() + 1) : null, modification: !!V.edition,
  joursCoches: Object.values((Calendrier.data().jours) || {}).filter(j => j.coche).length, impressions: window.__impressions || 0,
  titre: (document.querySelector('#calendrierVue .calendrierTitreDuMois')?.textContent || '').trim() }; })()"""
ECRAN_CAL = {
    "titre": "Calendrier",
    "ouvrir": [{"js": "(() => { VueCal.mois = null; VueCal.edition = false; VueCal.ouvrir(); })()", "attendre": 700}],
    "zones": ["#panneau-calendrier"],
    "etat": ETAT_CAL,
}
MOIS_SUIV = {"clic": "#calSuiv", "prep": True}
F_CAL = [
    ("mois-precedent", "Mois précédent", [{"clic": "#calPrec"}], ["#calPrec"]),
    ("mois-suivant", "Mois suivant", [{"clic": "#calSuiv"}], ["#calSuiv"]),
    (
        "aujourdhui",
        "Revenir au mois d'aujourd'hui",
        [MOIS_SUIV, {"clic": "#calendrierAujourdhui"}],
        ["#calendrierAujourdhui"],
    ),
    ("cocher-hier", "Cocher tous les jours passés du mois", [{"clic": "#calCocher"}], ["#calCocher"]),
    (
        "cocher-jour",
        "Cocher ou décocher un jour (clic sur le jour)",
        [{"clic": '.calendrierJour[data-date-jour="2026-11-03"]'}],
    ),
    ("imprimer", "Imprimer le mois (A4 paysage)", [{"clic": "#calPrint"}], ["#calPrint"]),
    ("modifier", "Mode modification du calendrier", [{"clic": "#calEdit"}], ["#calEdit"]),
    ("terminer", "Terminer la modification", [{"clic": "#calEdit", "prep": True}, {"clic": "#calEdit"}]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-calendrier .panneauAide"}],
        ["#panneau-calendrier .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-calendrier .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-calendrier button[title="Fermer"]'}]),
]

# ======================================================== Fractions
ETAT_FRAC = """(() => { const p = { forme: 'bande', den: 4, num: 3, comparer: false, den2: 3, num2: 2, signe: false, ...(Store.get('prefs').fractions || {}) };
 return { forme: p.forme, parts: p.den, coloriees: p.num, comparer: p.comparer, parts2: p.den2, coloriees2: p.num2, signe: p.signe,
  ecrit: (document.querySelector('#fractionsZone')?.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 70) }; })()"""
ECRAN_FRAC = {
    "titre": "Fractions",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.fractions = {forme: 'bande', den: 4, num: 3, comparer: false, den2: 3, num2: 2, signe: false}; Store.set('prefs', p); Outils.ouvrir(); })()",
            "attendre": 500,
        },
        {"clic": '[data-outil-classe="fractions"]', "attendre": 700},
    ],
    "zones": ["#panneau-fractions"],
    "etat": ETAT_FRAC,
}
CMP = {"clic": "#fractionComparer", "prep": True}
BTN_GRILLE = '[data-fraction-mode="grille"]'
GRILLE = {"clic": BTN_GRILLE, "prep": True}
F_FRAC = [
    ("disque", "Forme : disque", [{"clic": '[data-fraction-mode="disque"]'}], ["[data-fraction-mode]"]),
    ("droite", "Forme : droite", [{"clic": '[data-fraction-mode="droite"]'}]),
    ("grille", "Forme : grille (fractions décimales)", [{"clic": BTN_GRILLE}], [BTN_GRILLE]),
    (
        "bande",
        "Forme : bande",
        [{"clic": '[data-fraction-mode="disque"]', "prep": True}, {"clic": '[data-fraction-mode="bande"]'}],
    ),
    ("comparer", "Comparer deux fractions", [{"clic": "#fractionComparer"}], ["#fractionComparer"]),
    (
        "parts",
        "Nombre de parts de la 1re fraction",
        [{"choisir": {"sel": '[data-fraction-denominateur="den"]', "valeur": "8"}}],
        ['[data-fraction-denominateur="den"]'],
    ),
    (
        "coloriees-moins",
        "Une part coloriée de moins (1re fraction)",
        [{"clic": '[data-fraction-champ="num"][data-fraction-pas="-1"]'}],
        ['[data-fraction-champ="num"][data-fraction-pas="-1"]'],
    ),
    (
        "coloriees-plus",
        "Une part coloriée de plus (1re fraction)",
        [{"clic": '[data-fraction-champ="num"][data-fraction-pas="1"]'}],
        ['[data-fraction-champ="num"][data-fraction-pas="1"]'],
    ),
    (
        "part-clic",
        "Colorier en cliquant sur une part",
        [{"toucher": '.fractionPart[data-fraction="num"][data-fraction-part-numero="0"]'}],
    ),
    (
        "parts-2",
        "Nombre de parts de la 2e fraction",
        [CMP, {"choisir": {"sel": '[data-fraction-denominateur="den2"]', "valeur": "6"}}],
        ['[data-fraction-denominateur="den2"]'],
    ),
    (
        "coloriees-2-moins",
        "Une part coloriée de moins (2e fraction)",
        [CMP, {"clic": '[data-fraction-champ="num2"][data-fraction-pas="-1"]'}],
        ['[data-fraction-champ="num2"][data-fraction-pas="-1"]'],
    ),
    (
        "coloriees-2-plus",
        "Une part coloriée de plus (2e fraction)",
        [CMP, {"clic": '[data-fraction-champ="num2"][data-fraction-pas="1"]'}],
        ['[data-fraction-champ="num2"][data-fraction-pas="1"]'],
    ),
    ("comparer-signe", "Comparer : <, > ou = ?", [CMP, {"clic": "#fractionBoutonVoir"}], ["#fractionBoutonVoir"]),
    (
        "grille-plus-10",
        "Grille : 10 parts de plus",
        [GRILLE, {"clic": 'button[title="+ 10"]'}],
        ['button[title="+ 10"]'],
    ),
    (
        "grille-moins-10",
        "Grille : 10 parts de moins",
        [GRILLE, {"clic": 'button[title="− 10"]'}],
        ['button[title="− 10"]'],
    ),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-fractions .panneauAide"}],
        ["#panneau-fractions .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-fractions .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-fractions button[title="Fermer"]'}]),
]

# ======================================================== Tableau des nombres
ETAT_TABN = """(() => { const t = TabNombres, p = t.prefs();
 return { jusqua: p.max, debut: p.debut, clic: t.mode, couleur: t.couleur, caches: t.caches.size, colories: t.couleurs.size,
  mystere: t.mystere != null, croix: t.mode === 'croix' ? t.croixN() : null, croixVoir: t.croixVoir, croixLevee: t.croixLevee,
  etiquettes: t.tuiles.length, info: (document.querySelector('#tableauNombresInformationZone')?.textContent || '').trim().slice(0, 90) }; })()"""
ECRAN_TABN = {
    "titre": "Tableau des nombres",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.tabNombres = {max: 99, debut: 0}; Store.set('prefs', p); const t = TabNombres; t.caches.clear(); t.couleurs.clear(); t.mode = 'cacher'; t.mystere = null; t.croix = null; t.croixVoir = false; t.croixLevee = false; t.tuiles = []; Outils.ouvrir(); })()",
            "attendre": 500,
        },
        {"clic": '[data-outil-classe="tabnombres"]', "attendre": 700},
    ],
    "zones": ["#panneau-tabnombres"],
    "etat": ETAT_TABN,
}
TIR_TN = [
    {"clic": "#panneau-tabnombres .boutonReglagesPanneau", "prep": True}
]  # la limite et le premier nombre : dans le tiroir ⚙
M_TN = lambda mode: {"clic": f'#panneau-tabnombres [data-mode="{mode}"]', "prep": True}
CASE_TN = lambda n: f'#tableauNombresGrille [data-nombre-case="{n}"]'
F_TABN = [
    ("jusqua-59", "Nombres jusqu'à 59", TIR_TN + [{"clic": '[data-max="59"]'}], ["[data-max]"]),
    ("jusqua-79", "Nombres jusqu'à 79", TIR_TN + [{"clic": '[data-max="79"]'}]),
    (
        "jusqua-99",
        "Nombres jusqu'à 99",
        [{**geste, "prep": True} for geste in TIR_TN]
        + [{"clic": '[data-max="59"]', "prep": True}, {"clic": '[data-max="99"]'}],
    ),
    ("jusqua-100", "Nombres jusqu'à 100", TIR_TN + [{"clic": '[data-max="100"]'}]),
    ("des-1", "La première ligne commence à 1", TIR_TN + [{"clic": '[data-deb="1"]'}], ["[data-deb]"]),
    (
        "des-0",
        "La première ligne commence à 0",
        [{**geste, "prep": True} for geste in TIR_TN]
        + [{"clic": '[data-deb="1"]', "prep": True}, {"clic": '[data-deb="0"]'}],
    ),
    ("mode-colorier", "Un clic colorie", [{"clic": '[data-mode="colorier"]'}], ["[data-mode]"]),
    ("mode-puzzle", "Puzzle : des étiquettes à glisser", [{"clic": '[data-mode="puzzle"]'}]),
    ("mode-croix", "Croix de cinq cases", [{"clic": '[data-mode="croix"]'}]),
    ("mode-cacher", "Un clic cache ou montre", [M_TN("colorier"), {"clic": '[data-mode="cacher"]'}]),
    ("couleur", "Choisir une couleur", [M_TN("colorier"), {"clic": "[data-coul] >> nth=2"}], ["[data-coul]"]),
    (
        "cacher-case",
        "Cacher ou montrer un nombre (clic)",
        [{"clic": CASE_TN(12)}],
        ["#tableauNombresGrille [data-nombre-case]"],
    ),
    ("colorier-case", "Colorier un nombre (clic)", [M_TN("colorier"), {"clic": CASE_TN(12)}]),
    ("ligne", "Cacher ou montrer une ligne", [{"clic": '[data-lig="2"]'}], ["[data-lig]"]),
    ("colonne", "Cacher ou montrer une colonne", [{"clic": '[data-col="3"]'}], ["[data-col]"]),
    (
        "coin",
        "Tout montrer (coin du tableau)",
        [{"clic": "#tableauNombresToutCacher", "prep": True}, {"clic": "[data-tout]"}],
        ["[data-tout]"],
    ),
    ("mystere", "Nombre mystère", [{"clic": "#tableauNombresMystere"}], ["#tableauNombresMystere"]),
    (
        "mystere-reveler",
        "Montrer le nombre mystère (clic sur « ? »)",
        [{"clic": "#tableauNombresMystere", "prep": True}, {"clic": ".tableauNombresCase.myst"}],
    ),
    ("hasard", "Cacher dix nombres au hasard", [{"clic": "#tableauNombresHasard"}], ["#tableauNombresHasard"]),
    ("tout-cacher", "Tout cacher", [{"clic": "#tableauNombresToutCacher"}], ["#tableauNombresToutCacher"]),
    (
        "tout-montrer",
        "Tout montrer",
        [{"clic": "#tableauNombresToutCacher", "prep": True}, {"clic": "#tableauNombresToutMontrer"}],
        ["#tableauNombresToutMontrer"],
    ),
    (
        "effacer-couleurs",
        "Effacer les couleurs",
        [M_TN("colorier"), {"clic": CASE_TN(12), "prep": True}, {"clic": "#tnEff"}],
        ["#tnEff"],
    ),
    (
        "etiquette-juste",
        "Puzzle : une étiquette à sa place",
        [
            {"clic": CASE_TN(12), "prep": True},
            M_TN("puzzle"),
            {"deposer": {"de": '.tableauNombresEtiquette[data-nombre-etiquette="12"]', "sur": CASE_TN(12)}},
        ],
        [".tableauNombresEtiquette"],
    ),
    ("croix-case", "Croix : l'amener sur un nombre (clic)", [M_TN("croix"), {"clic": CASE_TN(55)}]),
    (
        "croix-glisser",
        "Croix : la promener",
        [M_TN("croix"), {"glisser": {"de": ".tableauNombresCroixBras >> nth=2", "dx": 120, "dy": 60}}],
    ),
    (
        "croix-voir",
        "Croix : ne voir que la croix",
        [M_TN("croix"), {"clic": "#tableauNombresBoutonCroix"}],
        ["#tableauNombresBoutonCroix"],
    ),
    (
        "croix-cacher",
        "Croix : cacher ses cinq nombres",
        [M_TN("croix"), {"clic": "#tableauNombresBoutonCroix", "prep": True}, {"clic": "#tableauNombresBoutonCroix"}],
    ),
    (
        "croix-soulever",
        "Croix : la soulever",
        [M_TN("croix"), {"clic": "#tableauNombresLever"}],
        ["#tableauNombresLever"],
    ),
    ("croix-appui", "Croix : un appui la soulève", [M_TN("croix"), {"toucher": ".tableauNombresCroixBras >> nth=2"}]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-tabnombres .panneauAide"}],
        ["#panneau-tabnombres .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir le tiroir des réglages (⚙)",
        [{"clic": "#panneau-tabnombres .boutonReglagesPanneau"}],
        ["#panneau-tabnombres .boutonReglagesPanneau"],
        "document.querySelector('#panneau-tabnombres .tiroirReglages.ouvert') ? 1 : 0",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-tabnombres .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-tabnombres button[title="Fermer"]'}]),
]

# ======================================================== Monnaie
ETAT_MONNAIE = """(() => { const m = Monnaie, p = m.prefs(), t = id => (document.querySelector(id)?.textContent || '').replace(/\\s+/g, ' ').trim();
 return { centimes: p.centimes, grands: !!p.grands, totalAffiche: p.total, pieces: m.tapis.length, total: t('#monnaieTotal'),
  valeurs: m.tapis.map(x => x.valeur).sort((a, b) => a - b).join(','), prix: m.prix != null, reserve: document.querySelectorAll('#monnaieReserveZone .monnaieBoutonPiece').length,
  verdict: document.querySelector('#monnaieVerdict .ok') ? 'juste' : document.querySelector('#monnaieVerdict .verdictFaux') ? 'faux' : '', note: t('#monnaieMessageZone').slice(0, 90),
  outil: m.outil || null }; })()"""
ECRAN_MONNAIE = {
    "titre": "Monnaie",
    "ouvrir": [
        {
            "js": "(() => { Math.random = () => 0.37; const p = Store.get('prefs'); p.monnaie = {centimes: false, total: true, grands: false}; Store.set('prefs', p); Outils.ouvrir(); })()",
            "attendre": 500,
        },
        {"clic": '[data-outil-classe="monnaie"]', "attendre": 800},
    ],
    "zones": ["#panneau-monnaie"],
    "etat": ETAT_MONNAIE,
}
TIR_MN = [
    {"clic": "#panneau-monnaie .boutonReglagesPanneau", "prep": True}
]  # centimes et gros billets : dans le tiroir ⚙
AJOUTER_MONNAIE = lambda valeur, n=1: {
    "js": f"for (let i = 0; i < {n}; i++) Monnaie.ajouter({valeur})",
    "prep": True,
    "attendre": 900,
}
PRIX = {"clic": "#monnaiePrix", "prep": True}
F_MONNAIE = [
    ("centimes", "Afficher les centimes", TIR_MN + [{"cocher": "#monnaieCentimes"}], ["#monnaieCentimes"]),
    ("grands", "Billets de 200 € et 500 €", TIR_MN + [{"cocher": "#monnaieGrandsBillets"}], ["#monnaieGrandsBillets"]),
    ("total-cacher", "Cacher le total", [{"clic": "#monnaieBasculeTotal"}], ["#monnaieBasculeTotal"]),
    (
        "total-montrer",
        "Montrer le total",
        [{"clic": "#monnaieBasculeTotal", "prep": True}, {"clic": "#monnaieBasculeTotal"}],
    ),
    (
        "ajouter",
        "Ajouter une pièce (clic sur la réserve)",
        [{"clic": '.monnaieBoutonPiece[data-valeur-piece="100"]', "attendre": 900}],
        [".monnaieBoutonPiece"],
    ),
    (
        "ajouter-billet",
        "Ajouter un billet (clic sur la réserve)",
        [{"clic": '.monnaieBoutonPiece[data-valeur-piece="1000"]', "attendre": 900}],
    ),
    (
        "reserve-glisser",
        "Glisser un billet de la réserve sur le tapis",
        [
            {
                "deposer": {"de": '.monnaieBoutonPiece[data-valeur-piece="500"]', "sur": "#tapisDeMonnaie"},
                "attendre": 900,
            }
        ],
    ),
    (
        "deplacer",
        "Déplacer une pièce sur le tapis",
        [AJOUTER_MONNAIE(100), {"glisser": {"de": "#tapisDeMonnaie .monnaiePiece >> nth=0", "dx": 160, "dy": 40}}],
        [],
        "Monnaie.tapis[0] ? Monnaie.tapis[0].x > 60 : null",
    ),
    (
        "retirer-clic",
        "Retirer une pièce (clic)",
        [AJOUTER_MONNAIE(100), {"clic": "#tapisDeMonnaie .monnaiePiece >> nth=0", "attendre": 900}],
    ),
    (
        "retirer-glisser",
        "Retirer une pièce (la glisser vers la réserve)",
        [
            AJOUTER_MONNAIE(100),
            {
                "deposer": {"de": "#tapisDeMonnaie .monnaiePiece >> nth=0", "sur": "#monnaieReserveZone"},
                "attendre": 900,
            },
        ],
    ),
    (
        "casser-double",
        "Casser un billet (double clic)",
        [AJOUTER_MONNAIE(1000), {"dblclic": "#tapisDeMonnaie .monnaiePiece >> nth=0", "attendre": 1500}],
    ),
    (
        "echanger",
        "Échanger 10 pièces contre 1 billet",
        [AJOUTER_MONNAIE(100, 10), {"clic": "#monnaieEchanger", "attendre": 1800}],
        ["#monnaieEchanger"],
    ),
    (
        "echanger-choix",
        "Échanger : toucher la pile choisie",
        [
            AJOUTER_MONNAIE(100, 10),
            AJOUTER_MONNAIE(200, 10),
            {"clic": "#monnaieEchanger", "prep": True},
            {"toucher": "#tapisDeMonnaie .monnaiePiece >> nth=-1", "attendre": 1800},
        ],
    ),
    ("echanger-refus", "Échanger : pas assez de pièces", [AJOUTER_MONNAIE(100, 3), {"clic": "#monnaieEchanger"}]),
    (
        "casser",
        "Casser un billet contre 10 pièces",
        [AJOUTER_MONNAIE(1000), {"clic": "#monnaieCasser", "attendre": 1800}],
        ["#monnaieCasser"],
    ),
    (
        "casser-choix",
        "Casser : toucher l'élément choisi",
        [
            AJOUTER_MONNAIE(1000),
            AJOUTER_MONNAIE(2000),
            {"clic": "#monnaieCasser", "prep": True},
            {"clic": "#tapisDeMonnaie .monnaiePiece >> nth=0", "attendre": 1800},
        ],
    ),
    (
        "ranger",
        "Ranger le tapis",
        [AJOUTER_MONNAIE(100), AJOUTER_MONNAIE(1000), {"clic": "#monnaieRanger", "attendre": 900}],
        ["#monnaieRanger"],
        "(() => { const a = Monnaie.tapis.find(t => t.valeur === 100), b = Monnaie.tapis.find(t => t.valeur === 1000); return a && b ? a.y > b.y : null; })()",
    ),
    ("vider", "Vider le tapis", [AJOUTER_MONNAIE(100, 3), {"clic": "#mnVid"}], ["#mnVid"]),
    (
        "annuler",
        "Annuler le dernier geste (↶) : le tapis vidé revient",
        [AJOUTER_MONNAIE(100, 3), {"clic": "#mnVid", "prep": True}, {"clic": "#monnaieAnnuler", "attendre": 900}],
        ["#monnaieAnnuler"],
    ),
    ("prix", "Un prix à payer", [{"clic": "#monnaiePrix"}], ["#monnaiePrix"]),
    ("prix-autre", "Un autre prix (le tapis est vidé)", [PRIX, AJOUTER_MONNAIE(100), {"clic": "#monnaiePrix"}]),
    ("sans-prix", "Quitter le prix", [PRIX, {"clic": "#monnaieSortirPrix"}], ["#monnaieSortirPrix"]),
    (
        "verifier",
        "Vérifier le paiement",
        [PRIX, AJOUTER_MONNAIE(100), {"clic": "#monnaieVerifier"}],
        ["#monnaieVerifier"],
    ),
    ("solution", "Montrer la solution", [PRIX, {"clic": "#monnaieSolution", "attendre": 1500}], ["#monnaieSolution"]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-monnaie .panneauAide"}],
        ["#panneau-monnaie .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages",
        "Ouvrir le tiroir des réglages (⚙)",
        [{"clic": "#panneau-monnaie .boutonReglagesPanneau"}],
        ["#panneau-monnaie .boutonReglagesPanneau"],
        "document.querySelector('#panneau-monnaie .tiroirReglages.ouvert') ? 1 : 0",
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-monnaie .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-monnaie button[title="Fermer"]'}]),
]


# ======================================================== Outils à manipuler : boîtes de 10, balance des nombres, triangle, réglettes
def _ouvrir_mp(outil):
    return [
        {"js": "(() => { Math.random = () => 0.37; Outils.ouvrir(); })()", "attendre": 500},
        {"clic": f'[data-outil-classe="{outil}"]', "attendre": 800},
    ]


def TIR_MP(fenetre):  # les réglages de l'outil : dans le tiroir ⚙
    return [{"clic": f"#panneau-{fenetre} .boutonReglagesPanneau", "prep": True}]


ETAT_BOITES = """(() => { const m = Manipuler.lireReglages().boites, q = s => document.querySelector('#panneau-boitesDix ' + s), a = q('.manipulerAnnuler');
 return { boites: m.n, forme: m.forme, couleurs: m.couleurs.join(','), places: m.cases.map(c => c.map(x => x == null ? '.' : x).join('')).join('|'), jetons: m.cases.flat().filter(c => c != null).length, libres: m.libres.length,
  nombreAffiche: m.voir, phrase: (q('.manipulerTotal')?.textContent || '').trim(), annulable: !!a && !a.disabled }; })()"""
ECRAN_BOITES = {
    "titre": "Boîtes de 10",
    "ouvrir": _ouvrir_mp("boitesDix"),
    "zones": ["#panneau-boitesDix"],
    "etat": ETAT_BOITES,
}
POSER_JETON_BOITES = {"clic": ".manipulerPile >> nth=0", "prep": True, "attendre": 900}
CASE_B = lambda boite, k: (
    f'#panneau-boitesDix .manipulerBoite[data-boite-numero="{boite}"] .manipulerCase[data-case-numero="{k}"]'
)
F_BOITES = [
    (
        "boite-moins",
        "Une boîte de moins",
        TIR_MP("boitesDix") + [{"clic": "#manipulerBoiteMoins"}],
        ["#manipulerBoiteMoins"],
    ),
    (
        "boite-plus",
        "Une boîte de plus",
        TIR_MP("boitesDix") + [{"clic": "#manipulerBoitePlus"}],
        ["#manipulerBoitePlus"],
    ),
    (
        "forme-colonnes",
        "Deux colonnes de 5 cases",
        TIR_MP("boitesDix") + [{"clic": '[data-mpf="colonnes"]'}],
        ["[data-mpf]"],
    ),
    (
        "forme-ligne",
        "Une ligne de 10 cases",
        [{**geste, "prep": True} for geste in TIR_MP("boitesDix")]
        + [{"clic": '[data-mpf="colonnes"]', "prep": True}, {"clic": '[data-mpf="ligne"]'}],
    ),
    (
        "couleur-ajouter",
        "Ajouter une couleur de jetons",
        TIR_MP("boitesDix") + [{"clic": '[data-mpc="2"]'}],
        ["[data-mpc]"],
    ),
    (
        "couleur-retirer",
        "Retirer une couleur de jetons",
        [{**geste, "prep": True} for geste in TIR_MP("boitesDix")]
        + [{"clic": '[data-mpc="2"]', "prep": True}, {"clic": '[data-mpc="2"]'}],
    ),
    ("nombre", "Cacher ou montrer le nombre de jetons", [{"clic": "#mpVoir"}], ["#mpVoir"]),
    (
        "pile-clic",
        "Un jeton (clic sur la réserve)",
        [{"clic": ".manipulerPile >> nth=0", "attendre": 1200}],
        [".manipulerPile"],
    ),
    (
        "pile-glisser",
        "Glisser un jeton dans une case",
        [{"deposer": {"de": ".manipulerPile >> nth=0", "sur": CASE_B(0, 3)}, "attendre": 900}],
    ),
    (
        "jeton-deplacer",
        "Déplacer un jeton vers une autre case",
        [
            POSER_JETON_BOITES,
            {"deposer": {"de": CASE_B(0, 0) + " .manipulerJeton", "sur": CASE_B(0, 5)}, "attendre": 900},
        ],
        [".manipulerCase"],
    ),
    (
        "jeton-retirer",
        "Remettre un jeton dans la réserve",
        [
            POSER_JETON_BOITES,
            {"deposer": {"de": CASE_B(0, 0) + " .manipulerJeton", "sur": ".manipulerReserve"}, "attendre": 900},
        ],
    ),
    (
        "annuler",
        "Annuler (↶)",
        [POSER_JETON_BOITES, {"clic": "#panneau-boitesDix .manipulerAnnuler"}],
        ["#panneau-boitesDix .manipulerAnnuler"],
    ),
    (
        "tout-enlever",
        "Tout enlever (corbeille)",
        [POSER_JETON_BOITES, {"clic": "#panneau-boitesDix .manipulerVider"}],
        ["#panneau-boitesDix .manipulerVider"],
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-boitesDix .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-boitesDix button[title="Fermer"]'}]),
]

ETAT_BALNB = """(() => { const m = Manipuler.lireReglages().balance, q = s => document.querySelector('#panneau-balanceNb ' + s), a = q('.manipulerAnnuler');
 return { gauche: m.gauche.join(','), droite: m.droite.join(','), fleauCale: m.cale, egaliteAffichee: m.voir, egalite: (q('.balanceEgalite')?.textContent || '').trim(),
  annulable: !!a && !a.disabled }; })()"""
ECRAN_BALNB = {
    "titre": "Balance des nombres",
    "ouvrir": _ouvrir_mp("balanceNb"),
    "zones": ["#panneau-balanceNb"],
    "etat": ETAT_BALNB,
}
CROCHET_BALANCE = lambda n: f'#panneau-balanceNb .balanceCrochet[data-balance-crochet="{n}"]'
POSER_POIDS_BALANCE = {"clic": CROCHET_BALANCE(3), "prep": True, "attendre": 900}
F_BALNB = [
    (
        "accrocher-clic",
        "Accrocher un poids (clic sur un crochet)",
        [{"clic": CROCHET_BALANCE(3), "attendre": 1200}],
        [".balanceCrochet"],
    ),
    (
        "accrocher-glisser",
        "Glisser un poids de la réserve sur un crochet",
        [{"deposer": {"de": "#panneau-balanceNb .balancePoidsReserve", "sur": CROCHET_BALANCE(5)}, "attendre": 1200}],
        [".balancePoidsReserve"],
    ),
    (
        "decrocher",
        "Décrocher un poids (le lâcher ailleurs)",
        [
            POSER_POIDS_BALANCE,
            {
                "deposer": {
                    "de": "#panneau-balanceNb .balancePoidsMasse",
                    "sur": "#panneau-balanceNb .balancePoidsReserve",
                },
                "attendre": 1200,
            },
        ],
    ),
    ("caler", "Caler le fléau", [{"clic": "#blCale"}], ["#blCale"]),
    ("lacher", "Lâcher le fléau", [{"clic": "#blCale", "prep": True}, {"clic": "#blCale"}]),
    ("egalite", "Cacher l'égalité", [{"clic": "#blVoir"}], ["#blVoir"]),
    ("egalite-montrer", "Écrire l'égalité", [{"clic": "#blVoir", "prep": True}, {"clic": "#blVoir"}]),
    (
        "annuler",
        "Annuler (↶)",
        [POSER_POIDS_BALANCE, {"clic": "#panneau-balanceNb .manipulerAnnuler"}],
        ["#panneau-balanceNb .manipulerAnnuler"],
    ),
    (
        "tout-enlever",
        "Tout enlever (corbeille)",
        [POSER_POIDS_BALANCE, {"clic": "#panneau-balanceNb .manipulerVider"}],
        ["#panneau-balanceNb .manipulerVider"],
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-balanceNb .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-balanceNb button[title="Fermer"]'}]),
]

ETAT_TRI = """(() => { const m = Manipuler.lireReglages().triangle, q = s => document.querySelector('#panneau-triangleOps ' + s), a = q('.manipulerAnnuler');
 return { operations: m.ops, nombres: m.valeurs.join(','), tourne: m.rotation, retourne: m.estRetourne, autre: m.autre, cache: Manipuler.outilInscrit('triangle').cache ?? null, sommetChoisi: Manipuler.outilInscrit('triangle').sommetChoisi ?? null,
  annulable: !!a && !a.disabled }; })()"""
ECRAN_TRI = {
    "titre": "Triangle des opérations",
    "ouvrir": _ouvrir_mp("triangleOps"),
    "zones": ["#panneau-triangleOps"],
    "etat": ETAT_TRI,
}
HAS = {"clic": "#trH", "prep": True}
SOM = lambda sommet: f'#panneau-triangleOps .triangleSommet[data-sommet-numero="{sommet}"]'
F_TRI = [
    (
        "operations-mul",
        "Multiplication et division",
        TIR_MP("triangleOps") + [{"clic": '[data-tro="mul"]'}],
        ["[data-tro]"],
    ),
    (
        "operations-add",
        "Addition et soustraction",
        [{**geste, "prep": True} for geste in TIR_MP("triangleOps")]
        + [{"clic": '[data-tro="mul"]', "prep": True}, {"clic": '[data-tro="add"]'}],
    ),
    (
        "autre-nombre",
        "Un autre nombre (dernière tuile)",
        TIR_MP("triangleOps") + [{"saisir": {"sel": "#triangleAutreChamp", "texte": "42"}}],
        ["#triangleAutreChamp"],
    ),
    ("hasard", "Trois nombres qui vont ensemble", [{"clic": "#trH", "attendre": 900}], ["#trH"]),
    ("cacher", "Cacher un nombre", [HAS, {"clic": "#trC"}], ["#trC"]),
    ("rouler-gauche", "Rouler à gauche", [HAS, {"clic": "#trG"}], ["#trG"]),
    ("rouler-droite", "Rouler à droite", [HAS, {"clic": "#trD"}], ["#trD"]),
    ("retourner", "Retourner le triangle", [HAS, {"clic": "#trF"}], ["#trF"]),
    (
        "tuile-glisser",
        "Glisser un nombre sur un sommet",
        [{"deposer": {"de": '.triangleTuile[data-valeur-tuile="3"]', "sur": SOM(1)}, "attendre": 900}],
        [".triangleTuile"],
    ),
    ("sommet-choisir", "Choisir un sommet vide (clic)", [{"toucher": SOM(2)}], [".triangleSommet"]),
    (
        "sommet-saisie",
        "Écrire un nombre au clavier sur le sommet choisi",
        [{"toucher": SOM(2), "prep": True}, {"touche": "7"}],
    ),
    (
        "sommet-deplacer",
        "Déplacer un nombre vers un autre sommet",
        [
            {"deposer": {"de": '.triangleTuile[data-valeur-tuile="3"]', "sur": SOM(1)}, "prep": True, "attendre": 900},
            {"deposer": {"de": SOM(1), "sur": SOM(2)}, "attendre": 900},
        ],
    ),
    ("fleche-gauche", "Flèche gauche : le triangle roule", [HAS, {"touche": "ArrowLeft"}]),
    (
        "glisser-triangle",
        "Glisser le triangle de côté",
        [HAS, {"glisser": {"de": "#panneau-triangleOps .triangleFond", "dx": 120, "dy": 0}}],
    ),
    (
        "annuler",
        "Annuler (↶)",
        [HAS, {"clic": "#panneau-triangleOps .manipulerAnnuler"}],
        ["#panneau-triangleOps .manipulerAnnuler"],
    ),
    (
        "tout-enlever",
        "Tout enlever (corbeille)",
        [HAS, {"clic": "#panneau-triangleOps .manipulerVider"}],
        ["#panneau-triangleOps .manipulerVider"],
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-triangleOps .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-triangleOps button[title="Fermer"]'}]),
]

ETAT_REG = """(() => { const m = Manipuler.lireReglages().reglettes, q = s => document.querySelector('#panneau-reglettes ' + s), a = q('.manipulerAnnuler');
 return { boite: m.gamme, nombres: m.afficherNombres, unites: m.unites, quadrillage: m.quad, regle: m.regle, calculs: m.calc, comparer: m.comparer,
  posees: m.reglettes.length, valeurs: m.reglettes.map(o => o.longueur).sort((x, y) => x - y).join(','), annulable: !!a && !a.disabled }; })()"""
ECRAN_REG = {
    "titre": "Réglettes Cuisenaire",
    "ouvrir": _ouvrir_mp("reglettes"),
    "zones": ["#panneau-reglettes"],
    "etat": ETAT_REG,
}
PIOCHER_REGLETTE = lambda valeur: {
    "clic": f'#panneau-reglettes .piocheDeReglettes[data-valeur="{valeur}"]',
    "prep": True,
    "attendre": 900,
}
F_REG = [
    ("boite-5", "La boîte : réglettes de 1 à 5", TIR_MP("reglettes") + [{"clic": '[data-rgg="5"]'}], ["[data-rgg]"]),
    (
        "boite-10",
        "La boîte : réglettes de 1 à 10",
        [{**geste, "prep": True} for geste in TIR_MP("reglettes")]
        + [{"clic": '[data-rgg="5"]', "prep": True}, {"clic": '[data-rgg="10"]'}],
    ),
    (
        "voir-nombres",
        "Cacher les nombres sur les réglettes",
        TIR_MP("reglettes") + [{"clic": '[data-rgo="afficherNombres"]'}],
        ["[data-rgo]"],
    ),
    ("voir-unites", "Marquer les unités", TIR_MP("reglettes") + [{"clic": '[data-rgo="unites"]'}]),
    ("voir-quadrillage", "Cacher le quadrillage", TIR_MP("reglettes") + [{"clic": '[data-rgo="quad"]'}]),
    ("voir-regle", "Montrer la règle graduée", TIR_MP("reglettes") + [{"clic": '[data-rgo="regle"]'}]),
    (
        "pioche-clic",
        "Une réglette (clic sur la boîte)",
        [{"clic": '.piocheDeReglettes[data-valeur="3"]', "attendre": 1200}],
        [".piocheDeReglettes"],
    ),
    (
        "pioche-glisser",
        "Glisser une réglette sur le tapis",
        [{"deposer": {"de": '.piocheDeReglettes[data-valeur="4"]', "sur": ".planDeReglettes"}, "attendre": 1200}],
    ),
    (
        "deplacer",
        "Déplacer une réglette sur le tapis",
        [
            {**PIOCHER_REGLETTE(3), "attendre": 1800},
            {
                "glisser": {"de": "#panneau-reglettes .reglette[data-numero] >> nth=0", "dx": 160, "dy": 80},
                "attendre": 1200,
            },
        ],
        [".reglette"],
        "(() => { const o = Manipuler.lireReglages().reglettes.reglettes[0]; return o ? o.x > 0 || o.y > 0 : null; })()",
    ),
    ("escalier", "L'escalier", [{"clic": "#rgEsc", "attendre": 1500}], ["#rgEsc"]),
    (
        "comparer",
        "Comparer : montrer les écarts",
        [PIOCHER_REGLETTE(3), PIOCHER_REGLETTE(5), {"clic": "#rgCmp", "attendre": 1200}],
        ["#rgCmp"],
    ),
    (
        "calculs",
        "Écrire les calculs",
        [PIOCHER_REGLETTE(3), PIOCHER_REGLETTE(2), {"clic": "#calculDeTrain", "attendre": 900}],
        ["#calculDeTrain"],
    ),
    (
        "annuler",
        "Annuler (↶)",
        [PIOCHER_REGLETTE(3), {"clic": "#panneau-reglettes .manipulerAnnuler"}],
        ["#panneau-reglettes .manipulerAnnuler"],
    ),
    (
        "tout-enlever",
        "Tout enlever (corbeille)",
        [PIOCHER_REGLETTE(3), {"clic": "#panneau-reglettes .manipulerVider"}],
        ["#panneau-reglettes .manipulerVider"],
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-reglettes .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-reglettes button[title="Fermer"]'}]),
]

for _liste, _fenetre, _tiroir in (
    (F_BOITES, "boitesDix", True),
    (F_BALNB, "balanceNb", False),
    (F_TRI, "triangleOps", True),
    (F_REG, "reglettes", True),
):
    _liste[-2:-2] = [
        (
            "aide",
            "Aide : une bulle par commande (« ? »)",
            [{"clic": f"#panneau-{_fenetre} .panneauAide"}],
            [f"#panneau-{_fenetre} .panneauAide"],
            "document.querySelectorAll('.bulleAide').length",
        )
    ] + (
        [
            (
                "reglages",
                "Ouvrir le tiroir des réglages (⚙)",
                [{"clic": f"#panneau-{_fenetre} .boutonReglagesPanneau"}],
                [f"#panneau-{_fenetre} .boutonReglagesPanneau"],
                f"document.querySelector('#panneau-{_fenetre} .tiroirReglages.ouvert') ? 1 : 0",
            )
        ]
        if _tiroir
        else []
    )


# ======================================================== Minuteur : la fenêtre et le widget de l'Accueil (la fenêtre flottante « détacher » n'est pas testable : API du navigateur)
# L'heure de Glacis avance avec la vraie horloge depuis l'ouverture de la page (?t=…T10:20) : sur une machine chargée, la
# page met plus longtemps à s'ouvrir et « jusqu'à la fin de l'activité » trouvait 590 s au lieu des 595 s de la référence
# (échec d'une passe sur trois ou quatre). On arrête donc l'horloge de la page à 10 h 20 min 5 s avant le geste.
HEURE_FIXE = {
    "js": "(() => { const fixe = new Date('2026-11-05T10:20:05').getTime() - (maintenant() - Date.now()); Date.now = () => fixe; })()",
    "prep": True,
    "attendre": 100,
}


# Même cause pour « Mettre en pause » : entre le départ et la pause, plus d'une seconde passait parfois (« 4:59 » au lieu
# du « 5:00 » de la référence). L'horloge de la page est arrêtée avant le départ, puis avancée de 400 ms (le temps que
# le geste laissait passer) juste avant la pause : le décompte a tourné 400 ms, ni plus ni moins.
HORLOGE_ARRETEE = {
    "js": "(() => { window.__t0 = Date.now(); Date.now = () => window.__t0; })()",
    "prep": True,
    "attendre": 100,
}
HORLOGE_400 = {"js": "window.__t0 += 400", "prep": True, "attendre": 100}


def TIR_MINUTEUR():  # les réglages (durées, ajustement fin, affichage) : dans le tiroir ⚙
    return [{"clic": "#panneau-minuteur .boutonReglagesPanneau", "prep": True}]


ETAT_MINUTEUR = """(() => { const M = Minuteur, p = M.prefs(), t = id => (document.querySelector(id)?.textContent || '').replace(/\\s+/g, ' ').trim(),
 ti = document.querySelector('#panneau-minuteur .tiroirReglages');
 return { total: Math.round(M.total / 5000) * 5, reste: M.fin ? 'en marche' : Math.round(M.reste / 5000) * 5, marche: !!M.fin, chiffres: M.fin ? '' : t('#minuteurDureeZone').slice(0, -1),
  bouton: t('#minuteurDepart'), cadran: p.cadran, couleur: p.couleur, son: p.son, saisie: M.saisie, activite: document.querySelector('#minuteurActivite')?.value, ensuite: document.querySelector('#minuteurEnsuiteChamp')?.value,
  reglagesVisibles: ti ? (ti.classList.contains('ouvert') || (!M.fin && window.__mnT !== 'ferme')) : !document.querySelector('#panneau-minuteur .minuteurEnsemble.replie'), disque: [...(document.querySelector('#disqueDuMinuteur')?.classList || [])].filter(c => c != 'minuteurDisque').map(c => (c == 'minuteurLong' ? 'long' : c)).sort().join(' ') }; })()"""
ECRAN_MINUTEUR = {
    "titre": "Minuteur",
    "ouvrir": [
        {
            "js": "(() => { Math.random = () => 0.37; window.__mnT = null; document.addEventListener('click', e => { if (e.target.closest('#panneau-minuteur .boutonReglagesPanneau')) window.__mnT = document.querySelector('#panneau-minuteur .tiroirReglages')?.classList.contains('ouvert') ? 'ferme' : 'ouvert'; }, true); Outils.ouvrir(); })()",
            "attendre": 500,
        },
        {"clic": '[data-outil-classe="minuteur"]', "attendre": 800},
    ],
    "zones": ["#panneau-minuteur"],
    "etat": ETAT_MINUTEUR,
}
DEMARRE = {"clic": "#minuteurDepart", "prep": True, "attendre": 400}
POSE = lambda duree_ms: {
    "js": f"(() => {{ Minuteur.reste = {duree_ms}; Minuteur.rendre(); }})()",
    "prep": True,
    "attendre": 300,
}
F_MINUTEUR = [
    ("demarrer", "Démarrer le décompte", [{"clic": "#minuteurDepart", "attendre": 600}], ["#minuteurDepart"]),
    ("pause", "Mettre en pause", [HORLOGE_ARRETEE, DEMARRE, HORLOGE_400, {"clic": "#minuteurDepart", "attendre": 600}]),
    (
        "reprendre",
        "Reprendre après une pause",
        [DEMARRE, {"clic": "#minuteurDepart", "prep": True}, {"clic": "#minuteurDepart", "attendre": 600}],
    ),
    (
        "moins-minute",
        "Retirer une minute",
        [{"clic": '[data-minuteur-minutes="-1"]'}],
        ['[data-minuteur-minutes="-1"]'],
    ),
    ("plus-minute", "Ajouter une minute", [{"clic": '[data-minuteur-minutes="1"]'}], ['[data-minuteur-minutes="1"]']),
    (
        "recommencer",
        "Recommencer (revenir à la durée choisie)",
        [POSE(120000), {"clic": "#minuteurRecommencer"}],
        ["#minuteurRecommencer"],
    ),
    (
        "duree-30s",
        "Durée : 30 secondes",
        TIR_MINUTEUR() + [{"clic": '[data-minuteur-millisecondes="30000"]'}],
        ['[data-minuteur-millisecondes="30000"]'],
    ),
    ("duree-1min", "Durée : 1 minute", TIR_MINUTEUR() + [{"clic": '[data-minutes="1"]'}], ['[data-minutes="1"]']),
    ("duree-2min", "Durée : 2 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="2"]'}], ['[data-minutes="2"]']),
    ("duree-3min", "Durée : 3 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="3"]'}], ['[data-minutes="3"]']),
    ("duree-10min", "Durée : 10 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="10"]'}], ['[data-minutes="10"]']),
    ("duree-15min", "Durée : 15 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="15"]'}], ['[data-minutes="15"]']),
    ("duree-20min", "Durée : 20 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="20"]'}], ['[data-minutes="20"]']),
    ("duree-30min", "Durée : 30 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="30"]'}], ['[data-minutes="30"]']),
    ("duree-45min", "Durée : 45 minutes", TIR_MINUTEUR() + [{"clic": '[data-minutes="45"]'}], ['[data-minutes="45"]']),
    ("duree-1h", "Durée : 1 heure", TIR_MINUTEUR() + [{"clic": '[data-minutes="60"]'}], ['[data-minutes="60"]']),
    (
        "fin-activite",
        "Durée : jusqu'à la fin de l'activité en cours",
        TIR_MINUTEUR() + [HEURE_FIXE, {"clic": "#minuteurFinActivite"}],
        ["#minuteurFinActivite"],
    ),
    (
        "moins-5min",
        "Retirer 5 minutes",
        TIR_MINUTEUR() + [{"clic": '[data-minuteur-secondes="-300"]'}],
        ['[data-minuteur-secondes="-300"]'],
    ),
    (
        "moins-10s",
        "Retirer 10 secondes",
        TIR_MINUTEUR() + [{"clic": '[data-minuteur-secondes="-10"]'}],
        ['[data-minuteur-secondes="-10"]'],
    ),
    (
        "plus-10s",
        "Ajouter 10 secondes",
        TIR_MINUTEUR() + [{"clic": '[data-minuteur-secondes="10"]'}],
        ['[data-minuteur-secondes="10"]'],
    ),
    (
        "plus-5min",
        "Ajouter 5 minutes",
        TIR_MINUTEUR() + [{"clic": '[data-minuteur-secondes="300"]'}],
        ['[data-minuteur-secondes="300"]'],
    ),
    (
        "taper-bouton",
        "Taper la durée (bouton)",
        TIR_MINUTEUR() + [{"clic": "#minuteurBoutonTaper"}],
        ["#minuteurBoutonTaper"],
    ),
    ("taper-chiffres", "Taper la durée (clic sur les chiffres)", [{"clic": "#minuteurDureeZone"}]),
    (
        "taper-valider",
        "Taper 7:30 puis valider",
        [
            {"clic": "#minuteurDureeZone", "prep": True},
            {"saisir": {"sel": ".minuteurChampDuree", "texte": "7:30", "puis": "Enter"}},
        ],
    ),
    ("cadran-60", "Cadran de 60 minutes", TIR_MINUTEUR() + [{"clic": '[data-cad="60"]'}], ['[data-cad="60"]']),
    (
        "cadran-disque",
        "Revenir au disque plein",
        TIR_MINUTEUR() + [{"clic": '[data-cad="60"]', "prep": True}, {"clic": '[data-cad="plein"]'}],
        ['[data-cad="plein"]'],
    ),
    (
        "cadran-tirer",
        "Cadran de 60 minutes : toucher le cadran règle la durée",
        [
            {
                "js": "(() => { Minuteur.pref(m => { m.cadran = '60'; }); Minuteur.rendre(); })()",
                "prep": True,
                "attendre": 300,
            },  # le tiroir recouvrirait le cadran
            {"toucher": "#minuteurCadran .minuteurGraduationNombre >> nth=3"},
        ],
    ),
    (
        "couleur",
        "Changer la couleur du disque",
        TIR_MINUTEUR() + [{"clic": '#panneau-minuteur [data-couleur-choix="#2f6fd6"]'}],
        ['.minuteurEnsemble [data-couleur-choix="#2f6fd6"]'],
    ),
    (
        "son",
        "Son à la fin : désactiver",
        TIR_MINUTEUR() + [{"cocher": "#minuteurChoixSonnerie"}],
        ["#minuteurChoixSonnerie"],
    ),
    (
        "activite",
        "Écrire l'activité (champ du haut)",
        [{"saisir": {"sel": "#minuteurActivite", "texte": "Lecture", "puis": "Tab"}}],
        ["#minuteurActivite"],
    ),
    (
        "ensuite",
        "Écrire « Ensuite… » (champ du bas)",
        [{"saisir": {"sel": "#minuteurEnsuiteChamp", "texte": "Récréation", "puis": "Tab"}}],
        ["#minuteurEnsuiteChamp"],
    ),
    (
        "duree-5min",
        "Durée : 5 minutes",
        TIR_MINUTEUR() + [{"clic": '[data-minutes="10"]', "prep": True}, {"clic": '[data-minutes="5"]'}],
        ['[data-minutes="5"]'],
    ),
    (
        "couleur-verte",
        "Couleur du disque : vert",
        TIR_MINUTEUR() + [{"clic": '#panneau-minuteur [data-couleur-choix="#2a8f51"]'}],
        ["#panneau-minuteur .echantillonCouleur"],
    ),
    (
        "detacher",
        "Détacher : garder le minuteur au-dessus de toutes les fenêtres",
        [{"clic": "#panneau-minuteur .boutonEnTetePanneau"}],
        ["#panneau-minuteur .boutonEnTetePanneau"],
    ),
    ("reduire", "Réduire la fenêtre", [{"clic": "#panneau-minuteur .boutonReduirePanneau"}]),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-minuteur button[title="Fermer"]'}]),
    (
        "aide",
        "Aide : une bulle par commande (« ? »)",
        [{"clic": "#panneau-minuteur .panneauAide"}],
        ["#panneau-minuteur .panneauAide"],
        "document.querySelectorAll('.bulleAide').length",
    ),
    (
        "reglages-masquer",
        "Masquer les réglages (durées, ajustement, affichage)",
        [
            {"clic": "#panneau-minuteur .boutonReglagesPanneau", "prep": True},
            {"clic": "#panneau-minuteur .boutonReglagesPanneau"},
        ],  # l'écrou ⚙ ouvre puis ferme le tiroir
        ["#panneau-minuteur .boutonReglagesPanneau"],
    ),
]


ETAT_WGMIN = """(() => { const M = Minuteur, q = s => (document.querySelector('[data-type-widget=minuteur] ' + s)?.textContent || '').replace(/\\s+/g, ' ').trim(), c = document.querySelector('[data-type-widget=minuteur]');
 return { total: Math.round(M.total / 5000) * 5, reste: M.fin ? 'en marche' : Math.round(M.reste / 5000) * 5, marche: !!M.fin, chiffres: M.fin ? '' : q('.chiffresMinuteur'), bouton: q('.lancerMinuteur'),
  etat: [...(c?.classList || [])].filter(x => ['marche', 'fini', 'alerte'].includes(x)).sort().join(' '), fenetre: !!document.getElementById('panneau-minuteur'),
  durees: [...document.querySelectorAll('[data-type-widget=minuteur] [data-minutes]')].map(b => b.dataset.minutes).join(',') }; })()"""
ECRAN_WGMIN = {
    "titre": "Accueil : widget Minuteur",
    "ouvrir": [
        {
            "js": "(() => { const p = Store.get('prefs'); p.accueil = {version: 1, widgets: [{type:'minuteur', x: 1, y: 1, taille: 'moyen'}]}; Store.set('prefs', p); Widgets.dessiner(); })()",
            "attendre": 900,
        }
    ],
    "zones": ["[data-type-widget=minuteur]"],
    "etat": ETAT_WGMIN,
}
F_WGMIN = [
    (
        "demarrer",
        "Démarrer le décompte",
        [{"clic": "[data-type-widget=minuteur] .lancerMinuteur", "attendre": 600}],
        [".lancerMinuteur"],
    ),
    (
        "pause",
        "Mettre en pause",
        [
            HORLOGE_ARRETEE,
            {"clic": "[data-type-widget=minuteur] .lancerMinuteur", "prep": True},
            HORLOGE_400,
            {"clic": "[data-type-widget=minuteur] .lancerMinuteur", "attendre": 600},
        ],
    ),
    (
        "recommencer",
        "Recommencer",
        [
            {"js": "(() => { Minuteur.reste = 120000; Widgets.types.minuteur.maj(true); })()", "prep": True},
            {"clic": "[data-type-widget=minuteur] .recommencerMinuteur"},
        ],
        [".recommencerMinuteur"],
    ),
    (
        "duree-1min",
        "Durée : 1 minute",
        [{"clic": '[data-type-widget=minuteur] [data-minutes="1"]'}],
        ['[data-type-widget=minuteur] [data-minutes="1"]'],
    ),
    (
        "duree-3min",
        "Durée : 3 minutes",
        [{"clic": '[data-type-widget=minuteur] [data-minutes="3"]'}],
        ['[data-type-widget=minuteur] [data-minutes="3"]'],
    ),
    (
        "duree-5min",
        "Durée : 5 minutes",
        [
            {"clic": '[data-type-widget=minuteur] [data-minutes="10"]', "prep": True},
            {"clic": '[data-type-widget=minuteur] [data-minutes="5"]'},
        ],
        ['[data-type-widget=minuteur] [data-minutes="5"]'],
    ),
    (
        "duree-10min",
        "Durée : 10 minutes",
        [{"clic": '[data-type-widget=minuteur] [data-minutes="10"]'}],
        ['[data-type-widget=minuteur] [data-minutes="10"]'],
    ),
    (
        "fin-activite",
        "Durée : jusqu'à la fin de l'activité en cours",
        [HEURE_FIXE, {"clic": "[data-type-widget=minuteur] [data-fin]"}],
        ["[data-type-widget=minuteur] [data-fin]"],
    ),
    (
        "ouvrir-fenetre",
        "Ouvrir la fenêtre du minuteur (clic sur le disque)",
        [{"clic": "[data-type-widget=minuteur] .disqueMinuteur", "attendre": 800}],
        [".disqueMinuteur"],
    ),
]


def fonctions(ecran, liste):
    """Complète chaque ligne d'une table de fonctions (id, nom, gestes, ce qu'elle couvre, effet…) en un descriptif d'écran."""
    out = []
    for entree in liste:
        fonction = {
            "id": f"{ecran}.{entree[0]}",
            "ecran": ecran,
            "nom": entree[1],
            "gestes": entree[2],
            "couvre": entree[3] if len(entree) > 3 else [],
        }
        if len(entree) > 4 and entree[4]:
            fonction["effet"] = entree[4]
        if len(entree) > 5:
            fonction.update(entree[5])
        out.append(fonction)
    return out


# ======================================================== Numération : fenêtres Réglages et Représentation
ETAT_NUMR = """(() => { const m = Tableau.prefs().maths, n = reglagesNumeration();
 return { niveau: n.rang, debut: m.debut, fin: m.fin, pas: m.pas || 1, couleurs: Tableau.prefs().couleursNum || 'classique',
  garder: m.garderCouleurs !== false, formeSelection: m.selForme || null, retourPaquet: m.retourOutils?.paquet !== false,
  retourCasser: m.retourOutils?.casser !== false, touchesChiffres: n.chiffres, touchesHB: n.flechesHautBas, touchesGD: n.flechesGaucheDroite,
  aspectOuvert: !!document.getElementById('panneau-aspect') }; })()"""
ECRAN_NUMR = {
    "titre": "Numération : fenêtre Réglages",
    "ouvrir": ECRAN_NUM["ouvrir"] + [{"clic": "#boutonReglagesNumeration", "attendre": 700}],
    "zones": ["#panneau-numR"],
    "hors": [],
    "etat": ETAT_NUMR,
}
F_NUMR = [
    (
        "niveau",
        "Niveau : CP, CE1, CE2 et plus",
        [{"choisir": {"sel": "#panneau-numR [data-niv]", "valeur": "m"}}],
        ["#panneau-numR [data-niv]"],
    ),
    (
        "bande-debut",
        "Début de la bande numérique",
        [{"saisir": {"sel": '[data-reglage-numeration-borne="debut"]', "texte": "10"}}],
        ['[data-reglage-numeration-borne="debut"]'],
    ),
    (
        "bande-fin",
        "Fin de la bande numérique",
        [{"saisir": {"sel": '[data-reglage-numeration-borne="fin"]', "texte": "40"}}],
        ['[data-reglage-numeration-borne="fin"]'],
    ),
    (
        "bande-pas",
        "Pas de la bande (de … en …)",
        [{"choisir": {"sel": '[data-reglage-numeration-borne="pas"]', "valeur": "5"}}],
        ['[data-reglage-numeration-borne="pas"]'],
    ),
    ("aspect", "Aspect et couleurs des éléments (ouvre la fenêtre)", [{"clic": "[data-asp]"}], ["[data-asp]"]),
    (
        "couleurs",
        "Couleurs des unités et dizaines : U vert, D bleu",
        [{"clic": '[data-reglage-numeration-couleurs="montessori"]'}],
        ["[data-reglage-numeration-couleurs]"],
    ),
    ("garder", "Un paquet garde les couleurs de ses éléments", [{"cocher": "[data-garder]"}], ["[data-garder]"]),
    (
        "selection-ovale",
        "Forme de la sélection de zone : ovale",
        [{"clic": '.formesDeTrace [data-forme-paquet="ovale"]'}],
        [".formesDeTrace [data-forme-paquet]"],
    ),
    (
        "retour-additionner",
        "Après « Additionner », garder l'outil",
        [{"cocher": '[data-retour-outils="additionner"]'}],
        ['[data-retour-outils="additionner"]'],
        "Tableau.prefs().maths.retourOutils?.additionner !== false",
    ),
    (
        "retour-paquet",
        "Revenir au déplacement après « Faire un paquet »",
        [{"cocher": '[data-retour-outils="paquet"]'}],
        ['[data-retour-outils="paquet"]'],
    ),
    (
        "retour-casser",
        "Revenir au déplacement après « Casser »",
        [{"cocher": '[data-retour-outils="casser"]'}],
        ['[data-retour-outils="casser"]'],
    ),
    (
        "touches-chiffres",
        "Touches 0 à 9 : nombre d'unités",
        [{"choisir": {"sel": '[data-reglage-numeration-touches="chiffres"]', "valeur": "u"}}],
        ['[data-reglage-numeration-touches="chiffres"]'],
    ),
    (
        "touches-haut-bas",
        "Flèches ↑ ↓ : une unité de plus ou de moins",
        [{"choisir": {"sel": '[data-reglage-numeration-touches="flechesHautBas"]', "valeur": "u"}}],
        ['[data-reglage-numeration-touches="flechesHautBas"]'],
    ),
    (
        "touches-gauche-droite",
        "Flèches ← → : une dizaine de plus ou de moins",
        [{"choisir": {"sel": '[data-reglage-numeration-touches="flechesGaucheDroite"]', "valeur": "d"}}],
        ['[data-reglage-numeration-touches="flechesGaucheDroite"]'],
    ),
    (
        "agrandir",
        "Agrandir ou rendre sa taille à la fenêtre",
        [{"clic": "#panneau-numR .boutonAgrandirPanneau"}],
        [],
        "document.getElementById('panneau-numR').classList.contains('grand')",
    ),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-numR button[title="Fermer"]'}]),
]
ETAT_ASP = """(() => { const s = styleBoites();
 return { representation: s.repr, forme: s.forme, coulR: s.couleursDesRangs || null, cinq: !!s.cinq, couleur2: s.couleur2 || null,
  fond: s.fond || null, sens: s.sens || 'h', total: !!s.total }; })()"""
ECRAN_ASP = {
    "titre": "Numération : fenêtre Représentation",
    "ouvrir": ECRAN_NUM["ouvrir"] + [{"clic": "#boutonAspectNumeration", "attendre": 700}],
    "zones": ["#panneau-aspect"],
    "hors": [],
    "etat": ETAT_ASP,
}
# ce qu'on a choisi pour un nombre en particulier
FORMES_DES_NOMBRES = (
    "JSON.stringify([Tableau.prefs().maths.stylesDesNombres, Tableau.prefs().maths.representationsDifferentes])"
)
F_ASP = [
    (
        "repr-constellation",
        "Représentation : double constellation (5 + 5)",
        [{"clic": '[data-representation="constellation"]'}],
        ["[data-representation]"],
    ),
    ("repr-barre", "Représentation : barre de dix", [{"clic": '[data-representation="barre"]'}], []),
    ("repr-buchettes", "Représentation : bûchettes en fagots", [{"clic": '[data-representation="buchettes"]'}], []),
    ("repr-perles", "Représentation : boulier (perles)", [{"clic": '[data-representation="perles"]'}], []),
    ("repr-monnaie", "Représentation : monnaie (1 €, 10 €, 100 €)", [{"clic": '[data-representation="monnaie"]'}], []),
    ("jetons-point", "Jetons : points", [{"clic": '[data-forme-jeton="point"]'}], ["[data-forme-jeton]"]),
    ("jetons-carre", "Jetons : carrés", [{"clic": '[data-forme-jeton="carre"]'}], []),
    ("jetons-cube", "Jetons : cubes", [{"clic": '[data-forme-jeton="cube"]'}], []),
    ("jetons-etoile", "Jetons : étoiles", [{"clic": '[data-forme-jeton="etoile"]'}], []),
    ("jetons-coeur", "Jetons : cœurs", [{"clic": '[data-forme-jeton="coeur"]'}], []),
    ("jetons-vides", "Jetons : ronds vides", [{"clic": '[data-forme-jeton="doigt"]'}], []),
    (
        "couleur-unites",
        "Couleur des unités",
        [{"clic": '[data-rangee-couleurs=rang-u] [data-teinte="#2f6fd6"]'}],
        ["[data-rangee-couleurs=rang-u] [data-teinte]"],
    ),
    (
        "couleur-dizaines",
        "Couleur des dizaines",
        [{"clic": '[data-rangee-couleurs=rang-d] [data-teinte="#2a8f51"]'}],
        ["[data-rangee-couleurs=rang-d] [data-teinte]"],
    ),
    (
        "couleur-centaines",
        "Couleur des centaines",
        [{"clic": '[data-rangee-couleurs=rang-c] [data-teinte="#e0761e"]'}],
        ["[data-rangee-couleurs=rang-c] [data-teinte]"],
    ),
    (
        "couleur-milliers",
        "Couleur des milliers",
        [{"clic": '[data-rangee-couleurs=rang-m] [data-teinte="#7048c2"]'}],
        ["[data-rangee-couleurs=rang-m] [data-teinte]"],
    ),
    (
        "couleur-autre",
        "Autre couleur (sélecteur) pour les unités",
        [{"saisir": {"sel": "[data-rangee-couleurs=rang-u] [data-autre-teinte]", "texte": "#123456"}}],
        [
            "[data-rangee-couleurs=rang-u] [data-autre-teinte]",
            "[data-rangee-couleurs=rang-d] [data-autre-teinte]",
            "[data-rangee-couleurs=rang-c] [data-autre-teinte]",
            "[data-rangee-couleurs=rang-m] [data-autre-teinte]",
            "[data-rangee-couleurs=couleur-deux] [data-autre-teinte]",
            "[data-rangee-couleurs=fond] [data-autre-teinte]",
        ],
    ),
    (
        "couleur-cinq",
        "Couleur des 5 suivantes",
        [{"clic": '[data-rangee-couleurs=couleur-deux] [data-teinte="#e0761e"]'}],
        ["[data-rangee-couleurs=couleur-deux] [data-teinte]"],
    ),
    ("deux-couleurs", "Deux couleurs : 5 + 5", [{"cocher": "#aspectCinq"}], []),
    (
        "fond",
        "Fond des boîtes",
        [{"clic": '[data-rangee-couleurs=fond] [data-teinte="#fff6d8"]'}],
        ["[data-rangee-couleurs=fond] [data-teinte]"],
    ),
    ("comme-colonnes", "Couleurs comme les colonnes du tableau", [{"clic": "#aspectColonnes"}], []),
    (
        "une-couleur",
        "Une seule couleur",
        [
            {"clic": '[data-rangee-couleurs=rang-d] [data-teinte="#2a8f51"]', "prep": True},
            {"clic": "#dizainesAspectCouleurUnique"},
        ],
        [],
    ),
    ("sens-debout", "Éléments debout", [{"clic": '[data-sens="v"]'}], ["[data-sens]"]),
    ("total", "Afficher le nombre sous les dizaines", [{"cocher": "#dizainesAspectTotal"}], []),
    (
        "un-nombre",
        "La forme d'un nombre pas encore posé",
        [
            {"clic": "[data-aspect-pour='1']", "prep": True},
            {"clic": ".dizainesAspect [data-representation=monnaie]"},
        ],
        ["[data-aspect-pour]"],
        FORMES_DES_NOMBRES,
    ),
    (
        "formes-differentes",
        "Une forme différente pour chaque nombre",
        [{"clic": "[data-formes-differentes]"}],
        [],
        FORMES_DES_NOMBRES,
    ),
    (
        "agrandir",
        "Agrandir ou rendre sa taille à la fenêtre",
        [{"clic": "#panneau-aspect .boutonAgrandirPanneau"}],
        [],
        "document.getElementById('panneau-aspect').classList.contains('grand')",
    ),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-aspect button[title="Fermer"]'}]),
]


# ======================================================== Rituel Calcul : fenêtre du plan à plastifier
ECRAN_PLAN = {
    "titre": "Rituel Calcul : plan à plastifier",
    "ouvrir": ECRAN_RITUEL["ouvrir"] + [{"clic": "#rcPlan", "attendre": 700}],
    "zones": [".fenetreDialogue"],
    "hors": [],
    "etat": """(() => ({ dialogue: !!document.querySelector('.fenetreDialogue'), cases: document.querySelector('#planNombreCases')?.value ?? null,
  deux: document.querySelector('#impressionDeuxPlans')?.checked ?? null, fiche: !!document.querySelector('.fenetreDialogue .boutonsDialogue') }))()""",
}
F_PLAN = [
    (
        "nombre-cases",
        "Nombre de cases du plan",
        [{"choisir": {"sel": "#planNombreCases", "valeur": "8"}}],
        ["#planNombreCases"],
    ),
    (
        "deux-par-feuille",
        "Deux plans par feuille (format A5, à couper)",
        [{"cocher": "#impressionDeuxPlans"}],
        ["#impressionDeuxPlans"],
    ),
    ("annuler", "Annuler", [{"clic": ".fenetreDialogue [data-annuler]"}], [".fenetreDialogue [data-annuler]"]),
    (
        "imprimer",
        "Imprimer le plan",
        [
            {"js": "window.__sansImpression = true", "prep": True},
            {"clic": ".fenetreDialogue [data-ok]", "attendre": 900},
        ],
        [".fenetreDialogue [data-ok]"],
    ),
]


# ======================================================== Calendrier : éditeur d'un jour
ETAT_JOUR = """(() => { const d = dateDuTexte('2026-11-03'), j = Calendrier.jour(d), e = document.getElementById('editionJourNote');
 return { fenetre: !!document.getElementById('panneau-jour'), ecole: Calendrier.estEcole(d), forcee: typeof j.ecole === 'boolean',
  etiquettes: (j.tags || []).map(t => t.type + ':' + (t.texte || '')).join('|'), note: j.note || '', typeChoisi: document.querySelector('#panneau-jour .boutonTypeEvenement.on')?.dataset.genreEvenement ?? null,
  texte: document.getElementById('editionJourTexte')?.value ?? null, retablir: !!document.querySelector('#panneau-jour [data-choix-ecole="r"]') }; })()"""
ECRAN_JOUR = {
    "titre": "Calendrier : éditeur d'un jour",
    "ouvrir": ECRAN_CAL["ouvrir"]
    + [{"clic": "#calEdit"}, {"clic": '.calendrierJour[data-date-jour="2026-11-03"]', "attendre": 700}],
    "zones": ["#panneau-jour"],
    "hors": [],
    "etat": ETAT_JOUR,
}
F_JOUR = [
    (
        "pas-ecole",
        "Ce jour-là : pas d'école",
        [{"clic": '#panneau-jour [data-choix-ecole="0"]'}],
        ['#panneau-jour [data-choix-ecole="0"]', '#panneau-jour [data-choix-ecole="1"]'],
    ),
    (
        "ecole",
        "Ce jour-là : école",
        [
            {"clic": '#panneau-jour [data-choix-ecole="0"]', "prep": True},
            {"clic": '#panneau-jour [data-choix-ecole="1"]'},
        ],
    ),
    (
        "calendrier-officiel",
        "Revenir au calendrier officiel",
        [
            {"clic": '#panneau-jour [data-choix-ecole="0"]', "prep": True},
            {"clic": '#panneau-jour [data-choix-ecole="r"]'},
        ],
        ['#panneau-jour [data-choix-ecole="r"]'],
    ),
    (
        "type",
        "Choisir le type d'étiquette",
        [{"clic": '#panneau-jour [data-genre-evenement="sport"]'}],
        ["#panneau-jour [data-genre-evenement]"],
    ),
    (
        "ajouter",
        "Ajouter une étiquette (texte facultatif)",
        [{"saisir": {"sel": "#editionJourTexte", "texte": "Match"}}, {"clic": "#editionJourAjouter"}],
        ["#editionJourTexte", "#editionJourAjouter"],
    ),
    (
        "retirer",
        "Retirer une étiquette",
        [{"clic": "#editionJourAjouter", "prep": True}, {"clic": "#panneau-jour [data-retirer]"}],
        ["#panneau-jour [data-retirer]"],
    ),
    (
        "note",
        "Note personnelle",
        [{"saisir": {"sel": "#editionJourNote", "texte": "Penser au carnet"}}],
        ["#editionJourNote"],
    ),
    (
        "agrandir",
        "Agrandir ou rendre sa taille à la fenêtre",
        [{"clic": "#panneau-jour .boutonAgrandirPanneau"}],
        [],
        "document.getElementById('panneau-jour').classList.contains('grand')",
    ),
    ("fermer", "Fermer la fenêtre", [{"clic": '#panneau-jour button[title="Fermer"]'}]),
]


ECRANS = {
    "numeration": ECRAN_NUM,
    "numeration-reglages": ECRAN_NUMR,
    "numeration-aspect": ECRAN_ASP,
    "droite": ECRAN_DROITE,
    "balance": ECRAN_BALANCE,
    "chrono": ECRAN_CHRONO,
    "horloge-outil": ECRAN_HORLOGE,
    "thermometre": ECRAN_THERMO,
    "conversion": ECRAN_CONV,
    "multiplication": ECRAN_MULT,
    "calendrier": ECRAN_CAL,
    "calendrier-jour": ECRAN_JOUR,
    "fractions": ECRAN_FRAC,
    "tabnombres": ECRAN_TABN,
    "monnaie-outil": ECRAN_MONNAIE,
    "minuteur-outil": ECRAN_MINUTEUR,
    "accueil-minuteur": ECRAN_WGMIN,
    "boites-dix": ECRAN_BOITES,
    "balance-nombres": ECRAN_BALNB,
    "triangle-ops": ECRAN_TRI,
    "reglettes-outil": ECRAN_REG,
    "numeration-outil": ECRAN_NUMOUT,
    "horloges": ECRAN_HORLOGES,
    "rituel-calcul": ECRAN_RITUEL,
    "rituel-calcul-plan": ECRAN_PLAN,
    "cadre": ECRAN_CADRE,
    "eleves": ECRAN_ELEVES,
    "explorer": ECRAN_EXPLORER,
    "reglages": ECRAN_REGLAGES,
}
FONCTIONS = (
    fonctions("numeration", [AIDE_NUM, *F_NUM])
    + fonctions("numeration-reglages", F_NUMR)
    + fonctions("numeration-aspect", F_ASP)
    + fonctions("droite", F_DROITE)
    + fonctions("balance", F_BALANCE)
    + fonctions("chrono", F_CHRONO)
    + fonctions("horloge-outil", F_HORLOGE)
    + fonctions("thermometre", F_THERMO)
    + fonctions("conversion", F_CONV)
    + fonctions("multiplication", F_MULT)
    + fonctions("calendrier", F_CAL)
    + fonctions("calendrier-jour", F_JOUR)
    + fonctions("fractions", F_FRAC)
    + fonctions("tabnombres", F_TABN)
    + fonctions("monnaie-outil", F_MONNAIE)
    + fonctions("minuteur-outil", F_MINUTEUR)
    + fonctions("accueil-minuteur", F_WGMIN)
    + fonctions("boites-dix", F_BOITES)
    + fonctions("balance-nombres", F_BALNB)
    + fonctions("triangle-ops", F_TRI)
    + fonctions("reglettes-outil", F_REG)
    + fonctions("numeration-outil", F_NUMOUT)
    + fonctions("horloges", F_HORLOGES)
    + fonctions("rituel-calcul", F_RITUEL)
    + fonctions("rituel-calcul-plan", F_PLAN)
    + fonctions("cadre", F_CADRE)
    + fonctions("eleves", F_ELEVES)
    + fonctions("explorer", F_EXPLORER)
    + fonctions("reglages", F_REGLAGES)
)
# Les autres rituels (tests/inventaire_rituels.py)
from inventaire_rituels import ECRANS_RITUELS, FONCTIONS_RITUELS

ECRANS.update(ECRANS_RITUELS)
FONCTIONS += [fonction for e, liste in FONCTIONS_RITUELS.items() for fonction in fonctions(e, liste)]
# Préparer (sorties des outils) et Résultats (tests/inventaire_preparer.py)
from inventaire_preparer import ECRANS_PREPARER, FONCTIONS_PREPARER

ECRANS.update(ECRANS_PREPARER)
FONCTIONS += [fonction for e, liste in FONCTIONS_PREPARER.items() for fonction in fonctions(e, liste)]
# Tableaux (barres d'options ; tests/inventaire_tableaux.py)
from inventaire_tableaux import ECRANS_TABLEAUX, FONCTIONS_TABLEAUX

ECRANS.update(ECRANS_TABLEAUX)
FONCTIONS += [fonction for e, liste in FONCTIONS_TABLEAUX.items() for fonction in fonctions(e, liste)]
# La journée : les consignes en grand (tests/inventaire_journee.py)
from inventaire_journee import ECRANS_JOURNEE, FONCTIONS_JOURNEE

ECRANS.update(ECRANS_JOURNEE)
FONCTIONS += [fonction for e, liste in FONCTIONS_JOURNEE.items() for fonction in fonctions(e, liste)]
# L'Atelier (tests/inventaire_atelier.py)
from inventaire_atelier import ECRANS_ATELIER, FONCTIONS_ATELIER

ECRANS.update(ECRANS_ATELIER)
FONCTIONS += [fonction for e, liste in FONCTIONS_ATELIER.items() for fonction in fonctions(e, liste)]
RETIREES = {}  # « id » : « décision (date, citation) »
A_INVENTORIER = [
    "Table de multiplication : les commandes propres au Bâton des nombres et à la Tablette (seuls leurs boutons de mode sont inventoriés)",
    "Projecteur (faisceau et réglages) : seule l'icône de la barre de menus existe ; l'outil n'a pas encore son inventaire",
    "Rituel Calcul : menu des séances sauvegardées (ouvrir, modifier, supprimer : demande un dossier connecté, donc un harnais qui le branche)",
]

from inventaire_applis import ECRANS_APPLIS, FONCTIONS_APPLIS

ECRANS.update(ECRANS_APPLIS)
FONCTIONS += [fonction for e, liste in FONCTIONS_APPLIS.items() for fonction in fonctions(e, liste)]
