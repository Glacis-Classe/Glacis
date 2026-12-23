"""Inventaire de l'harmonisation (28 novembre 2026) : les applis intégrées, Échecs et Labo des signes (et La dizaine cachée, ajoutée le 29 novembre 2026). Chaque appli
tourne dans un cadre isolé : l'écran déclare « cadre » (le moteur agit et lit dans l'iframe) ; un geste marqué « page » agit
sur la barre de menus de Glacis (modes en onglets, écrou). Chaque commande, un geste d'utilisateur ; l'état se lit dans
l'appli (préférences, position, série), jamais dans la forme d'une commande : une icône peut remplacer un mot ou un
émoji sans changer la valeur attendue. Relevé sur l'application NON modifiée."""

CADRE = "#appliCadre iframe"


def ouvrir(nom):  # Explorer › Applis, puis la tuile de l'appli
    """Les gestes qui mènent à une appli intégrée : Explorer, onglet Applis, tuile de l'appli."""
    return [
        {"clic": '#side [data-act="applis"]', "attendre": 700},
        {"clic": '#appliOnglets [data-onglet-applis="applis"]', "attendre": 400},
        {"clic": f'#explorerContenu .appliTuile:has-text("{nom}")', "attendre": 2600},
    ]


# ------------------------------------------------------------------------------------------------ Échecs
ETAT_ECHECS = """(() => { const E = Echecs, P = E.prefs(), q = x => document.querySelector(x);
 return { mode: P.mode, situation: P.perso.some(v => v.id === P.situation) ? 'perso' : P.situation, coups: !!P.coups, controle: !!P.controle, coord: !!P.coord, sens: P.sens,
  regles: JSON.stringify(P.regles), bot: JSON.stringify(E.bot()), position: E.bot().actif ? 'robot:' + E.hist.length : Moteur.notationFen(E.etat), joues: E.hist.length,
  perso: P.perso.length, etoiles: E.etoiles.size, outil: E.outil || null, annotations: E.fleches.length + ':' + E.cases.size,
  dialogue: !!document.querySelector('dialog[open]'), fin: !!E.fin,
  titre: (q('#zonePanneauLateral .titreSituation')?.textContent || '').replace(/\\s+/g, ' ').replace(/^[^\\p{L}\\p{N}]+/u, '').trim(),
  trait: (q('#zonePanneauLateral .traitDuJoueur')?.textContent || '').replace(/\\s+/g, ' ').trim() }; })()"""

ECRAN_ECHECS = {
    "titre": "Échecs : Jouer",
    "cadre": CADRE,
    "ouvrir": ouvrir("Échecs"),
    "zones": [".canevasLigneOptions", "#zonePanneauLateral"],
    "zones_page": ["#top .appliBarreRang"],
    "hors": ["#appliBarreQuitter", "#appliBarreBordABord", "#appliBarreMenuAppli"],
    "etat": ETAT_ECHECS,
    "vues": [
        {
            "nom": "robot",
            "gestes": [{"clic": '#zonePanneauLateral [data-bot="1"]', "attendre": 400}],
        },
    ],
}

CASE_E2, CASE_E4, CASE_E7, CASE_E5 = 52, 36, 12, 28
JOUER_E4 = [
    {"clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E2}"]', "prep": True, "attendre": 250},
    {"clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E4}"]', "prep": True, "attendre": 500},
]
COMPOSER = {
    "clic": '#top .appliBarreRang .ongletSegmente[data-mode="placer"]',
    "page": True,
    "prep": True,
    "attendre": 500,
}
PERSO = {  # une situation gardée (pour « Retirer »)
    "js": "Echecs.regler(x => { x.perso = [{ id: 'p1', nom: 'Essai', fen: Moteur.notationFen(Echecs.etat), etoiles: [], regles: { ...Echecs.reglesActives() } }]; }); Echecs.charger('p1'); Echecs.rendreBarre(); Echecs.rendre();",
    "prep": True,
    "attendre": 400,
}
REGLES = {"clic": "#appliBarreReglages", "page": True, "prep": True, "attendre": 700}


def regle(cle, nom, sel):  # une règle du jeu : l'écrou, la case, « Appliquer »
    """Une fonction « règle du jeu » : ouvrir les règles, changer le réglage visé, puis « Appliquer »."""
    return (
        f"regle-{cle}",
        f"Règle du jeu : {nom}",
        [REGLES, {"clic": sel, "prep": True}, {"clic": "dialog[open] [data-valider]", "attendre": 500}],
        [sel],
    )


F_ECHECS = [
    # ---- ligne d'options
    (
        "situation",
        "Situation : la tour",
        [{"choisir": {"sel": "#choixSituation", "valeur": "tour"}, "attendre": 500}],
        ["#choixSituation"],
    ),
    ("coups", "Afficher les coups possibles", [{"cocher": "#caseCoupsPossibles"}], ["#caseCoupsPossibles"]),
    ("controle", "Afficher les cases contrôlées", [{"cocher": "#caseControlees"}], ["#caseControlees"]),
    ("coordonnees", "Afficher les coordonnées", [{"cocher": "#caseCoordonnees"}], ["#caseCoordonnees"]),
    ("retourner", "Retourner l'échiquier", [{"clic": "#boutonRetourner", "attendre": 400}], ["#boutonRetourner"]),
    (
        "retirer",
        "Retirer une situation gardée",
        [PERSO, {"clic": "#boutonRetirer", "attendre": 500}],
        ["#boutonRetirer"],
    ),
    (
        "retirer-confirmer",
        "Retirer une situation gardée : confirmer",
        [
            PERSO,
            {"clic": "#boutonRetirer", "prep": True, "attendre": 500},
            {"clic": "dialog[open] [data-valider]", "attendre": 500},
        ],
        [],
    ),
    (
        "fleches",
        "Effacer les flèches et les cases colorées",
        [
            {
                "clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E4}"]',
                "droit": True,
                "prep": True,
                "attendre": 300,
            },
            {"clic": "#boutonEffacerMarques", "attendre": 300},
        ],
        ["#boutonEffacerMarques"],
    ),
    # ---- la partie
    (
        "jouer-coup",
        "Jouer un coup (pion e2 en e4)",
        [{**JOUER_E4[0], "prep": False}, {**JOUER_E4[1], "prep": False}],
        [],
    ),
    (
        "annuler",
        "Annuler le dernier coup",
        [*JOUER_E4, {"clic": "#boutonAnnuler", "attendre": 400}],
        ["#boutonAnnuler"],
    ),
    (
        "annuler-clavier",
        "Annuler le dernier coup (flèche ←)",
        [*JOUER_E4, {"touche": "ArrowLeft", "attendre": 400}],
        [],
    ),
    (
        "recommencer",
        "Recommencer la situation",
        [*JOUER_E4, {"clic": "#boutonRecommencer", "attendre": 500}],
        ["#boutonRecommencer"],
    ),
    # ---- l'adversaire
    (
        "robot",
        "Adversaire : le robot",
        [{"clic": '#zonePanneauLateral [data-bot="1"]', "attendre": 400}],
        ['#zonePanneauLateral [data-bot="1"]'],
    ),
    (
        "deux-joueurs",
        "Adversaire : deux joueurs",
        [
            {"clic": '#zonePanneauLateral [data-bot="1"]', "prep": True, "attendre": 300},
            {"clic": '#zonePanneauLateral [data-bot="0"]', "attendre": 400},
        ],
        ['#zonePanneauLateral [data-bot="0"]'],
    ),
    (
        "niveau-robot",
        "Niveau du robot : fort",
        [
            {"clic": '#zonePanneauLateral [data-bot="1"]', "prep": True, "attendre": 300},
            {"choisir": {"sel": "#choixNiveauRobot", "valeur": "4"}, "attendre": 400},
        ],
        ["#choixNiveauRobot"],
    ),
    (
        "robot-blancs",
        "Le robot joue les Blancs",
        [
            {"clic": '#zonePanneauLateral [data-bot="1"]', "prep": True, "attendre": 300},
            {"clic": '#zonePanneauLateral [data-bc2="w"]', "attendre": 1500},
        ],
        ['#zonePanneauLateral [data-bc2="w"]'],
    ),
    (
        "robot-noirs",
        "Le robot joue les Noirs",
        [
            {"clic": '#zonePanneauLateral [data-bot="1"]', "prep": True, "attendre": 300},
            {"clic": '#zonePanneauLateral [data-bc2="w"]', "prep": True, "attendre": 1500},
            {"clic": '#zonePanneauLateral [data-bc2="b"]', "attendre": 1500},
        ],
        ['#zonePanneauLateral [data-bc2="b"]'],
    ),
    # ---- règles du jeu (l'écrou de la barre de Glacis)
    (
        "regles-ouvrir",
        "Règles du jeu : ouvrir",
        [{"clic": "#appliBarreReglages", "page": True, "attendre": 700}],
        ["#appliBarreReglages"],
    ),
    (
        "regles-annuler",
        "Règles du jeu : annuler",
        [REGLES, {"clic": "#regleTourParTour", "prep": True}, {"clic": "dialog[open] [data-annuler]", "attendre": 500}],
        ["dialog[open] [data-annuler]"],
    ),
    regle("tour", "chacun son tour", "#regleTourParTour"),
    regle("pas", "le pion avance de 2 cases", "#regleDoublePas"),
    regle("passant", "prise en passant", "#regleEnPassant"),
    regle("roque", "roque", "#regleRoque"),
    (
        "regle-promotion",
        "Règle du jeu : le pion devient une dame",
        [
            REGLES,
            {"choisir": {"sel": "#reglePromotion", "valeur": "dame"}, "prep": True},
            {"clic": "dialog[open] [data-valider]", "attendre": 500},
        ],
        ["#reglePromotion"],
    ),
    # ---- « ? » (le rappel des règles de la partie, qui était une phrase grise sous les boutons)
    (
        "aide",
        "Aide : les règles de la partie",
        [{"clic": "#appliBarreAide", "page": True, "attendre": 600}],
        ["#appliBarreAide"],
        "!!document.querySelector('.canevasPanneau') && document.querySelector('.canevasPanneau').textContent.includes('chacun son tour')",
    ),
    # ---- les modes, dans la barre de Glacis
    (
        "mode-composer",
        "Mode Composer",
        [{"clic": '#top .appliBarreRang .ongletSegmente[data-mode="placer"]', "page": True, "attendre": 500}],
        [],
    ),
    (
        "mode-jouer",
        "Mode Jouer",
        [COMPOSER, {"clic": '#top .appliBarreRang .ongletSegmente[data-mode="jouer"]', "page": True, "attendre": 500}],
        [],
    ),
]

# ------------------------------------------------------------------------------------------------ Échecs : Composer
ECRAN_ECHECS_COMPOSER = {
    **ECRAN_ECHECS,
    "titre": "Échecs : Composer",
    "ouvrir": ouvrir("Échecs")
    + [{"clic": '#top .appliBarreRang .ongletSegmente[data-mode="placer"]', "page": True, "attendre": 600}],
    "zones": [".canevasLigneOptions", "#zonePanneauLateral"],
    "vues": [],
}

F_COMPOSER = [
    (
        "poser",
        "Poser un roi blanc",
        [
            {"clic": '#zonePanneauLateral [data-outil="K"]', "prep": True, "attendre": 200},
            {"clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E4}"]', "attendre": 300},
        ],
        ['#zonePanneauLateral [data-outil="K"]'],
    ),
    (
        "poser-noir",
        "Poser une dame noire",
        [
            {"clic": '#zonePanneauLateral [data-outil="q"]', "prep": True, "attendre": 200},
            {"clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E5}"]', "attendre": 300},
        ],
        ['#zonePanneauLateral [data-outil="q"]'],
    ),
    (
        "piece-tour",
        "Choisir la tour blanche",
        [{"clic": '#zonePanneauLateral [data-outil="R"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="R"]'],
    ),
    (
        "piece-fou",
        "Choisir le fou blanc",
        [{"clic": '#zonePanneauLateral [data-outil="B"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="B"]'],
    ),
    (
        "piece-cavalier",
        "Choisir le cavalier blanc",
        [{"clic": '#zonePanneauLateral [data-outil="N"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="N"]'],
    ),
    (
        "piece-pion",
        "Choisir le pion blanc",
        [
            {"clic": '#zonePanneauLateral [data-outil="K"]', "prep": True, "attendre": 200},
            {"clic": '#zonePanneauLateral [data-outil="P"]', "attendre": 300},
        ],
        ['#zonePanneauLateral [data-outil="P"]'],
    ),
    (
        "piece-roi-noir",
        "Choisir le roi noir",
        [{"clic": '#zonePanneauLateral [data-outil="k"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="k"]'],
    ),
    (
        "piece-tour-noire",
        "Choisir la tour noire",
        [{"clic": '#zonePanneauLateral [data-outil="r"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="r"]'],
    ),
    (
        "piece-fou-noir",
        "Choisir le fou noir",
        [{"clic": '#zonePanneauLateral [data-outil="b"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="b"]'],
    ),
    (
        "piece-cavalier-noir",
        "Choisir le cavalier noir",
        [{"clic": '#zonePanneauLateral [data-outil="n"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="n"]'],
    ),
    (
        "piece-pion-noir",
        "Choisir le pion noir",
        [{"clic": '#zonePanneauLateral [data-outil="p"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="p"]'],
    ),
    (
        "piece-dame",
        "Choisir la dame blanche",
        [{"clic": '#zonePanneauLateral [data-outil="Q"]', "attendre": 300}],
        ['#zonePanneauLateral [data-outil="Q"]'],
    ),
    (
        "etoile",
        "Poser une étoile",
        [
            {"clic": '#zonePanneauLateral [data-outil="*"]', "prep": True, "attendre": 200},
            {"clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E5}"]', "attendre": 300},
        ],
        ['#zonePanneauLateral [data-outil="*"]'],
    ),
    (
        "gomme",
        "Gomme : retirer une pièce",
        [
            {"clic": '#zonePanneauLateral [data-outil="x"]', "prep": True, "attendre": 200},
            {"clic": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E2}"]', "attendre": 300},
        ],
        ['#zonePanneauLateral [data-outil="x"]'],
    ),
    (
        "main",
        "Main : déplacer une pièce librement",
        [
            {"clic": '#zonePanneauLateral [data-outil="m"]', "prep": True, "attendre": 200},
            {
                "deposer": {
                    "de": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E2}"]',
                    "sur": f'#zoneEchiquier .caseEchiquier[data-case="{CASE_E5}"]',
                },
                "attendre": 400,
            },
        ],
        ['#zonePanneauLateral [data-outil="m"]'],
    ),
    (
        "trait-noirs",
        "Trait aux Noirs",
        [{"clic": '#zonePanneauLateral [data-trait="b"]', "attendre": 300}],
        ['#zonePanneauLateral [data-trait="b"]'],
    ),
    (
        "trait-blancs",
        "Trait aux Blancs",
        [
            {"clic": '#zonePanneauLateral [data-trait="b"]', "prep": True, "attendre": 300},
            {"clic": '#zonePanneauLateral [data-trait="w"]', "attendre": 300},
        ],
        ['#zonePanneauLateral [data-trait="w"]'],
    ),
    ("vider", "Vider l'échiquier", [{"clic": "#boutonViderPlateau", "attendre": 400}], ["#boutonViderPlateau"]),
    (
        "depart",
        "Position de départ",
        [{"clic": "#boutonViderPlateau", "prep": True, "attendre": 400}, {"clic": "#boutonDepart", "attendre": 400}],
        ["#boutonDepart"],
    ),
    (
        "jouer",
        "Jouer cette situation",
        [{"clic": "#boutonJouerSituation", "attendre": 600}],
        # la ligne d'options et la barre de Glacis sont celles de l'écran « Jouer » (inventoriées là)
        [
            "#boutonJouerSituation",
            "#choixSituation",
            "#caseCoupsPossibles",
            "#caseControlees",
            "#caseCoordonnees",
            "#boutonRetourner",
            "#top .appliBarreRang .ongletSegmente",
            "#appliBarreReglages",
            "#appliBarreAide",
        ],
    ),
    (
        "garder",
        "Garder cette situation",
        [
            {"clic": "#boutonGarderSituation", "prep": True, "attendre": 500},
            {"saisir": {"sel": "#texteDialogue", "texte": "Ma situation", "puis": "Tab"}, "attendre": 1500},
            {"clic": "dialog[open] [data-valider]", "attendre": 500},
            # attendre que la situation soit gardée (la fenêtre se ferme plus lentement quand la machine est chargée)
            {
                "js": "new Promise(r => { const t0 = Date.now(), k = setInterval(() => { if (Echecs.prefs().perso.length || Date.now() - t0 > 12000) { clearInterval(k); r(1); } }, 100); })",
                "attendre": 800,
            },
        ],
        ["#boutonGarderSituation"],
    ),
]

# ------------------------------------------------------------------------------------------------ Labo des signes
ETAT_LABO = """(() => { const S = window.__signes, q = x => document.querySelector(x),
  on = s => [...document.querySelectorAll(s + ' button[aria-pressed="true"]')].map(b => b.dataset.valeur).join(',');
 return { act: S.act, signe: on('#selecteurSigne'), max: on('#selecteurMaximum'), vue: on('#selecteurVue'), niveau: S.niveau, pieges: !!q('#casePieges')?.checked,
  serie: [...document.querySelectorAll('#zoneSerie i')].map(i => [i.dataset.resultat, i.classList.contains('courante') ? 'cur' : ''].filter(Boolean).join(' ') || '-').join(','), question: (q('#texteQuestion')?.textContent || '').trim(),
  consigne: (q('#texteSousQuestion')?.textContent || '').trim().slice(0, 100), message: (q('#texteMessageRetour .premiereLigne')?.textContent || '').trim(),
  choix: [...document.querySelectorAll('#zoneDesChoix .choix')].map(b => b.dataset.valeur + (b.classList.contains('on') || b.classList.contains('pris') ? '*' : '')).join(','),
  revele: !!S.revele, suivant: !q('#btnSuivant')?.hidden, panneau: !!q('.canevasPanneau') }; })()"""

ECRAN_LABO = {
    "titre": "Labo des signes",
    "cadre": CADRE,
    "ouvrir": ouvrir("Labo"),
    "zones": [".canevasLigneOptions", ".partieBasse"],
    "zones_page": ["#top .appliBarreRang"],
    "hors": ["#appliBarreQuitter", "#appliBarreBordABord", "#appliBarreMenuAppli"],
    "etat": ETAT_LABO,
    "vues": [],
}

# l'animation de la réponse est finie : l'appli rend la main
LABO_REPONDU = "__signes.revele && !__signes.enCours"
F_LABO = [
    (
        "signe-moins",
        "Signe −",
        [{"clic": '#selecteurSigne [data-valeur="-"]', "attendre": 500}],
        ['#selecteurSigne [data-valeur="-"]'],
    ),
    (
        "signe-fois",
        "Signe « fois »",
        [{"clic": '#selecteurSigne [data-valeur="x"]', "attendre": 500}],
        ['#selecteurSigne [data-valeur="x"]'],
    ),
    (
        "signe-tous",
        "Tous les signes",
        [{"clic": '#selecteurSigne [data-valeur="tout"]', "attendre": 500}],
        ['#selecteurSigne [data-valeur="tout"]'],
    ),
    (
        "signe-plus",
        "Signe +",
        [
            {"clic": '#selecteurSigne [data-valeur="-"]', "prep": True, "attendre": 400},
            {"clic": '#selecteurSigne [data-valeur="+"]', "attendre": 500},
        ],
        ['#selecteurSigne [data-valeur="+"]'],
    ),
    (
        "nombres-5",
        "Nombres jusqu'à 5",
        [{"clic": '#selecteurMaximum [data-valeur="5"]', "attendre": 500}],
        ['#selecteurMaximum [data-valeur="5"]'],
    ),
    (
        "nombres-10",
        "Nombres jusqu'à 10",
        [
            {"clic": '#selecteurMaximum [data-valeur="5"]', "prep": True, "attendre": 400},
            {"clic": '#selecteurMaximum [data-valeur="10"]', "attendre": 500},
        ],
        ['#selecteurMaximum [data-valeur="10"]'],
    ),
    (
        "vue-barres",
        "Voir avec des barres",
        [{"clic": '#selecteurVue [data-valeur="barres"]', "attendre": 500}],
        ['#selecteurVue [data-valeur="barres"]'],
    ),
    (
        "vue-nombres",
        "Voir avec des nombres",
        [{"clic": '#selecteurVue [data-valeur="nombres"]', "attendre": 500}],
        ['#selecteurVue [data-valeur="nombres"]'],
    ),
    (
        "vue-cubes",
        "Voir avec des cubes",
        [
            {"clic": '#selecteurVue [data-valeur="barres"]', "prep": True, "attendre": 400},
            {"clic": '#selecteurVue [data-valeur="cubes"]', "attendre": 500},
        ],
        ['#selecteurVue [data-valeur="cubes"]'],
    ),
    ("pieges", "Pièges", [{"cocher": "#casePieges", "attendre": 500}], ["#casePieges"]),
    (
        "choisir-1",
        "Choisir « plus grand »",
        [{"clic": '#zoneDesChoix [data-valeur="grand"]', "jusqua": LABO_REPONDU}],
        ['#zoneDesChoix [data-valeur="grand"]'],
    ),
    (
        "choisir-2",
        "Choisir « plus petit »",
        [{"clic": '#zoneDesChoix [data-valeur="petit"]', "jusqua": LABO_REPONDU}],
        ['#zoneDesChoix [data-valeur="petit"]'],
    ),
    (
        "choisir-3",
        "Choisir « pareil »",
        [{"clic": '#zoneDesChoix [data-valeur="pareil"]', "jusqua": LABO_REPONDU}],
        ['#zoneDesChoix [data-valeur="pareil"]'],
    ),
    ("voir", "Voir", [{"clic": "#btnVoir", "jusqua": LABO_REPONDU}], ["#btnVoir"]),
    (
        "suivant",
        "Question suivante",
        [{"clic": "#btnVoir", "prep": True, "jusqua": LABO_REPONDU}, {"clic": "#btnSuivant", "attendre": 700}],
        ["#btnSuivant"],
    ),
    (
        "rejouer",
        "Revoir l'animation",
        [{"clic": "#btnVoir", "prep": True, "jusqua": LABO_REPONDU}, {"clic": "#btnRejouer", "jusqua": LABO_REPONDU}],
        ["#btnRejouer"],
        "document.querySelectorAll('#zoneScene *').length",
    ),
    (
        "clavier-voir",
        "Voir (Espace)",
        [{"clic": "#texteQuestion", "prep": True}, {"touche": " ", "jusqua": LABO_REPONDU}],
        [],
    ),
    (
        "clavier-choisir",
        "Choisir au clavier (1)",
        [{"clic": "#texteQuestion", "prep": True}, {"touche": "1", "jusqua": LABO_REPONDU}],
        [],
    ),
    # ---- les modes et les réglages, dans la barre de Glacis
    (
        "mode-mystere",
        "Signe mystère",
        [{"clic": '#top .appliBarreRang .ongletSegmente[data-mode="mystere"]', "page": True, "attendre": 700}],
        [],
    ),
    (
        "mode-balance",
        "La balance",
        [{"clic": '#top .appliBarreRang .ongletSegmente[data-mode="balance"]', "page": True, "attendre": 700}],
        [],
    ),
    (
        "mode-predis",
        "Prédis",
        [
            {
                "clic": '#top .appliBarreRang .ongletSegmente[data-mode="balance"]',
                "page": True,
                "prep": True,
                "attendre": 700,
            },
            {"clic": '#top .appliBarreRang .ongletSegmente[data-mode="predis"]', "page": True, "attendre": 700},
        ],
        [],
    ),
    ("reglages", "Réglages", [{"clic": "#appliBarreReglages", "page": True, "attendre": 600}], ["#appliBarreReglages"]),
    ("aide", "Aide", [{"clic": "#appliBarreAide", "page": True, "attendre": 600}], ["#appliBarreAide"]),
    (
        "niveau-ce1",
        "Niveau CE1",
        [
            {"clic": "#appliBarreReglages", "page": True, "prep": True, "attendre": 600},
            {"clic": '#selecteurNiveau [data-valeur="CE1"]', "attendre": 700},
        ],
        ['#selecteurNiveau [data-valeur="CE1"]'],
    ),
]


# ------------------------------------------------------------------------------------------------ La dizaine cachée
ETAT_DIZAINE = """(() => { const S = window.__dizaine, q = x => document.querySelector(x), t = x => (q(x)?.textContent || '').trim().replace(/\\s+/g, ' ');
 return { mode: S.mode, max: S.max, rangement: S.rangement, materiel: S.materiel, ecrire: !!S.ecrire, flash: !!S.flash, serie: S.serie,
  idx: S.indiceQuestion, revele: !!S.revele, choisi: S.choix || null, question: t('#texteQuestion'), message: t('#texteMessageRetour .premiereLigne').slice(0, 90),
  choix: [...document.querySelectorAll('#zoneDesChoix .choix')].map(b => b.dataset.valeur + (b.classList.contains('choisi') ? '*' : '') + (b.classList.contains('juste') ? '+' : '')).join(','),
  points: [...document.querySelectorAll('#zoneSerie i')].map(i => i.dataset.resultat || '-').join(','),
  cubes: document.querySelectorAll('#zoneScene .cube').length, colles: document.querySelectorAll('#zoneScene .cube.enDizaine').length,
  vois: t('#nombreObserve'), ecris: t('#nombreEcrit'), carteEcris: !!q('#carteEcris') && !q('#carteEcris').classList.contains('masque'),
  sachets: !!q('#zoneScene.sachets'), suivant: !q('#btnSuivant')?.hidden, panneau: !!q('.canevasPanneau') }; })()"""

ECRAN_DIZAINE = {
    "titre": "La dizaine cachée",
    "cadre": CADRE,
    "ouvrir": ouvrir("La dizaine"),
    "zones": [".canevasLigneOptions", ".partieBasse"],
    "zones_page": ["#top .appliBarreRang"],
    "hors": ["#appliBarreQuitter", "#appliBarreBordABord", "#appliBarreMenuAppli"],
    "etat": ETAT_DIZAINE,
    "vues": [],
}


def mode_dizaine(mode, prep=False):  # un mode de l'appli, dans la barre de Glacis
    geste = {"clic": f'#top .appliBarreRang .ongletSegmente[data-mode="{mode}"]', "page": True, "attendre": 900}
    return {**geste, "prep": True} if prep else geste


# la révélation est finie : lassos effacés, dizaines rangées
DIZAINE_REVELEE = "__dizaine.revele && !__dizaine.enCours"
F_DIZAINE = [
    (
        "max-20",
        "Nombres jusqu'à 20",
        [{"clic": '#selecteurMaximum [data-valeur="20"]', "attendre": 700}],
        ['#selecteurMaximum [data-valeur="20"]'],
    ),
    (
        "max-99",
        "Nombres jusqu'à 99",
        [{"clic": '#selecteurMaximum [data-valeur="99"]', "attendre": 700}],
        ['#selecteurMaximum [data-valeur="99"]'],
    ),
    (
        "max-59",
        "Nombres jusqu'à 59",
        [
            {"clic": '#selecteurMaximum [data-valeur="20"]', "prep": True, "attendre": 500},
            {"clic": '#selecteurMaximum [data-valeur="59"]', "attendre": 700},
        ],
        ['#selecteurMaximum [data-valeur="59"]'],
    ),
    (
        "rangement-barres",
        "Cubes avec barres",
        [{"clic": '#selecteurRangement [data-valeur="barres"]', "attendre": 700}],
        ['#selecteurRangement [data-valeur="barres"]'],
    ),
    (
        "rangement-vrac",
        "Cubes en vrac",
        [
            {"clic": '#selecteurRangement [data-valeur="barres"]', "prep": True, "attendre": 500},
            {"clic": '#selecteurRangement [data-valeur="vrac"]', "attendre": 700},
        ],
        ['#selecteurRangement [data-valeur="vrac"]'],
    ),
    (
        "materiel-sachets",
        "Barres en sachets",
        [{"clic": '#selecteurMateriel [data-valeur="sachets"]', "attendre": 500}],
        ['#selecteurMateriel [data-valeur="sachets"]'],
    ),
    (
        "materiel-cubes",
        "Barres en cubes",
        [
            {"clic": '#selecteurMateriel [data-valeur="sachets"]', "prep": True, "attendre": 400},
            {"clic": '#selecteurMateriel [data-valeur="cubes"]', "attendre": 500},
        ],
        ['#selecteurMateriel [data-valeur="cubes"]'],
    ),
    ("flash", "Flash", [{"cocher": "#caseFlash", "attendre": 700}], ["#caseFlash"]),
    (
        "choisir-oui",
        "Choisir « oui »",
        [{"clic": '#zoneDesChoix [data-valeur="oui"]', "attendre": 400}],
        ['#zoneDesChoix [data-valeur="oui"]'],
    ),
    (
        "choisir-non",
        "Choisir « non »",
        [{"clic": '#zoneDesChoix [data-valeur="non"]', "attendre": 400}],
        ['#zoneDesChoix [data-valeur="non"]'],
    ),
    ("voir", "Voir", [{"clic": "#btnVoir", "jusqua": DIZAINE_REVELEE}], ["#btnVoir"]),
    (
        "suivant",
        "Question suivante",
        [{"clic": "#btnVoir", "prep": True, "jusqua": DIZAINE_REVELEE}, {"clic": "#btnSuivant", "attendre": 900}],
        ["#btnSuivant"],
    ),
    (
        "rejouer",
        "Revoir le rangement",
        [
            {"clic": "#btnVoir", "prep": True, "jusqua": DIZAINE_REVELEE},
            {"clic": "#btnRejouer", "jusqua": DIZAINE_REVELEE},
        ],
        ["#btnRejouer"],
        "document.querySelectorAll('#zoneScene .lasso').length + ':' + window.__dizaine.revele",
    ),
    # les touches (1, 2, Espace, Entrée, R) se vérifient dans le scénario de l'atelier (_sources/dizaine-cachee/tests/essai.py) :
    # dans Glacis, la frappe n'atteint le cadre que s'il a le focus, ce qui rendait ces fonctions instables ici
    # ---- les modes et les réglages, dans la barre de Glacis
    ("mode-manipuler", "Manipuler", [mode_dizaine("manipuler")], []),
    ("mode-combien", "Combien ?", [mode_dizaine("combien")], []),
    ("mode-pareil", "Pareil ?", [mode_dizaine("pareil")], []),
    ("mode-cachee", "Cachée ?", [mode_dizaine("pareil", True), mode_dizaine("cachee")], []),
    (
        "combien-voir",
        "Combien ? : voir",
        [mode_dizaine("combien", True), {"clic": "#btnVoir", "jusqua": DIZAINE_REVELEE}],
        [],
    ),
    (
        "pareil-choisir",
        "Pareil ? : choisir « pareil »",
        [mode_dizaine("pareil", True), {"clic": '#zoneDesChoix [data-valeur="pareil"]', "attendre": 400}],
        [],
    ),
    ("reglages", "Réglages", [{"clic": "#appliBarreReglages", "page": True, "attendre": 600}], ["#appliBarreReglages"]),
    ("aide", "Aide", [{"clic": "#appliBarreAide", "page": True, "attendre": 600}], ["#appliBarreAide"]),
    (
        "serie-6",
        "Six questions par série",
        [
            {"clic": "#appliBarreReglages", "page": True, "prep": True, "attendre": 600},
            {"clic": '#selecteurSerie [data-valeur="6"]', "attendre": 700},
        ],
        ['#selecteurSerie [data-valeur="6"]'],
    ),
]

# ------------------------------------------------------------------------------------------------ La dizaine cachée : Manipuler
ECRAN_DIZAINE_MANIPULER = {
    **ECRAN_DIZAINE,
    "titre": "La dizaine cachée : Manipuler",
    "ouvrir": ouvrir("La dizaine") + [mode_dizaine("manipuler")],
    "zones_page": [],  # la barre de Glacis (modes, réglages, aide) est couverte par l'écran « dizaine »
}

F_DIZAINE_MANIPULER = [
    ("plus-cube", "Ajouter un cube", [{"clic": "#plusCube", "attendre": 500}], ["#plusCube"]),
    ("plus-barre", "Ajouter une barre", [{"clic": "#plusBarre", "attendre": 500}], ["#plusBarre"]),
    ("grouper", "Grouper dix cubes en vrac", [{"clic": "#btnGrouper", "attendre": 2500}], ["#btnGrouper"]),
    ("ouvrir-barre", "Ouvrir une barre", [{"clic": "#zoneScene .cube.enDizaine", "attendre": 1500}], []),
    (
        "melanger",
        "Mélanger",
        [{"clic": "#melanger", "attendre": 1200}],
        ["#melanger"],
        "[...document.querySelectorAll('#zoneScene .cube:not(.enDizaine)')].map(c => c.style.transform).join('|')",
    ),
    ("vider", "Vider", [{"clic": "#boutonViderCubes", "attendre": 500}], ["#boutonViderCubes"]),
    (
        "au-hasard",
        "Une collection au hasard",
        [{"clic": "#auHasard", "attendre": 900}],
        ["#auHasard"],
    ),
    ("ecrire", "J'écris", [{"cocher": "#caseEcrire", "attendre": 500}], ["#caseEcrire"]),
    (
        "materiel-sachets",
        "Barres en sachets",
        [{"clic": '#selecteurMateriel [data-valeur="sachets"]', "attendre": 500}],
        ['#selecteurMateriel [data-valeur="sachets"]'],
    ),
    (
        "materiel-cubes",
        "Barres en cubes",
        [
            {"clic": '#selecteurMateriel [data-valeur="sachets"]', "prep": True, "attendre": 400},
            {"clic": '#selecteurMateriel [data-valeur="cubes"]', "attendre": 500},
        ],
        ['#selecteurMateriel [data-valeur="cubes"]'],
    ),
]

ECRANS_APPLIS = {
    "echecs": ECRAN_ECHECS,
    "echecs-composer": ECRAN_ECHECS_COMPOSER,
    "labo-signes": ECRAN_LABO,
    "dizaine": ECRAN_DIZAINE,
    "dizaine-manipuler": ECRAN_DIZAINE_MANIPULER,
}
FONCTIONS_APPLIS = {
    "echecs": F_ECHECS,
    "echecs-composer": F_COMPOSER,
    "labo-signes": F_LABO,
    "dizaine": F_DIZAINE,
    "dizaine-manipuler": F_DIZAINE_MANIPULER,
}
