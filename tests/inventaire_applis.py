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
        {"clic": '#appliOnglets [data-o="applis"]', "attendre": 400},
        {"clic": f'#apCorps .appliTuile:has-text("{nom}")', "attendre": 2600},
    ]


# ------------------------------------------------------------------------------------------------ Échecs
ETAT_ECHECS = """(() => { const E = Echecs, P = E.prefs(), q = x => document.querySelector(x);
 return { mode: P.mode, situation: P.perso.some(v => v.id === P.situation) ? 'perso' : P.situation, coups: !!P.coups, controle: !!P.controle, coord: !!P.coord, sens: P.sens,
  regles: JSON.stringify(P.regles), bot: JSON.stringify(E.bot()), position: E.bot().actif ? 'robot:' + E.hist.length : Moteur.fen(E.s), joues: E.hist.length,
  perso: P.perso.length, etoiles: E.etoiles.size, outil: E.outil || null, annotations: E.fleches.length + ':' + E.cases.size,
  dialogue: !!document.querySelector('dialog[open]'), fin: !!E.fin,
  titre: (q('#echSide .echT')?.textContent || '').replace(/\\s+/g, ' ').replace(/^[^\\p{L}\\p{N}]+/u, '').trim(),
  trait: (q('#echSide .echTrait')?.textContent || '').replace(/\\s+/g, ' ').trim() }; })()"""

ECRAN_ECHECS = {
    "titre": "Échecs : Jouer",
    "cadre": CADRE,
    "ouvrir": ouvrir("Échecs"),
    "zones": [".cvLigne", "#echSide"],
    "zones_page": ["#top .apRang"],
    "hors": ["#appliBarreQuitter", "#apbBord", "#apbAppli"],
    "etat": ETAT_ECHECS,
    "vues": [
        {
            "nom": "robot",
            "gestes": [{"clic": '#echSide [data-bot="1"]', "attendre": 400}],
        },
    ],
}

CASE_E2, CASE_E4, CASE_E7, CASE_E5 = 52, 36, 12, 28
JOUER_E4 = [
    {"clic": f'#echB .sq[data-i="{CASE_E2}"]', "prep": True, "attendre": 250},
    {"clic": f'#echB .sq[data-i="{CASE_E4}"]', "prep": True, "attendre": 500},
]
COMPOSER = {"clic": '#top .apRang .ppOut[data-mode="placer"]', "page": True, "prep": True, "attendre": 500}
PERSO = {  # une situation gardée (pour « Retirer »)
    "js": "Echecs.regler(x => { x.perso = [{ id: 'p1', nom: 'Essai', fen: Moteur.fen(Echecs.s), etoiles: [], regles: { ...Echecs.R() } }]; }); Echecs.charger('p1'); Echecs.rendreBarre(); Echecs.rendre();",
    "prep": True,
    "attendre": 400,
}
REGLES = {"clic": "#apbReg", "page": True, "prep": True, "attendre": 700}


def regle(cle, nom, sel):  # une règle du jeu : l'écrou, la case, « Appliquer »
    """Une fonction « règle du jeu » : ouvrir les règles, changer le réglage visé, puis « Appliquer »."""
    return (
        f"regle-{cle}",
        f"Règle du jeu : {nom}",
        [REGLES, {"clic": sel, "prep": True}, {"clic": "dialog[open] [data-ok]", "attendre": 500}],
        [sel],
    )


F_ECHECS = [
    # ---- ligne d'options
    (
        "situation",
        "Situation : la tour",
        [{"choisir": {"sel": "#echSit", "valeur": "tour"}, "attendre": 500}],
        ["#echSit"],
    ),
    ("coups", "Afficher les coups possibles", [{"cocher": "#echCp"}], ["#echCp"]),
    ("controle", "Afficher les cases contrôlées", [{"cocher": "#echCt"}], ["#echCt"]),
    ("coordonnees", "Afficher les coordonnées", [{"cocher": "#echCo"}], ["#echCo"]),
    ("retourner", "Retourner l'échiquier", [{"clic": "#echRet", "attendre": 400}], ["#echRet"]),
    ("retirer", "Retirer une situation gardée", [PERSO, {"clic": "#echSup", "attendre": 500}], ["#echSup"]),
    (
        "retirer-confirmer",
        "Retirer une situation gardée : confirmer",
        [
            PERSO,
            {"clic": "#echSup", "prep": True, "attendre": 500},
            {"clic": "dialog[open] [data-ok]", "attendre": 500},
        ],
        [],
    ),
    (
        "fleches",
        "Effacer les flèches et les cases colorées",
        [
            {"clic": f'#echB .sq[data-i="{CASE_E4}"]', "droit": True, "prep": True, "attendre": 300},
            {"clic": "#echEff", "attendre": 300},
        ],
        ["#echEff"],
    ),
    # ---- la partie
    (
        "jouer-coup",
        "Jouer un coup (pion e2 en e4)",
        [{**JOUER_E4[0], "prep": False}, {**JOUER_E4[1], "prep": False}],
        [],
    ),
    ("annuler", "Annuler le dernier coup", [*JOUER_E4, {"clic": "#echAnn", "attendre": 400}], ["#echAnn"]),
    (
        "annuler-clavier",
        "Annuler le dernier coup (flèche ←)",
        [*JOUER_E4, {"touche": "ArrowLeft", "attendre": 400}],
        [],
    ),
    ("recommencer", "Recommencer la situation", [*JOUER_E4, {"clic": "#echRec", "attendre": 500}], ["#echRec"]),
    # ---- l'adversaire
    (
        "robot",
        "Adversaire : le robot",
        [{"clic": '#echSide [data-bot="1"]', "attendre": 400}],
        ['#echSide [data-bot="1"]'],
    ),
    (
        "deux-joueurs",
        "Adversaire : deux joueurs",
        [
            {"clic": '#echSide [data-bot="1"]', "prep": True, "attendre": 300},
            {"clic": '#echSide [data-bot="0"]', "attendre": 400},
        ],
        ['#echSide [data-bot="0"]'],
    ),
    (
        "niveau-robot",
        "Niveau du robot : fort",
        [
            {"clic": '#echSide [data-bot="1"]', "prep": True, "attendre": 300},
            {"choisir": {"sel": "#echNiv", "valeur": "4"}, "attendre": 400},
        ],
        ["#echNiv"],
    ),
    (
        "robot-blancs",
        "Le robot joue les Blancs",
        [
            {"clic": '#echSide [data-bot="1"]', "prep": True, "attendre": 300},
            {"clic": '#echSide [data-bc2="w"]', "attendre": 1500},
        ],
        ['#echSide [data-bc2="w"]'],
    ),
    (
        "robot-noirs",
        "Le robot joue les Noirs",
        [
            {"clic": '#echSide [data-bot="1"]', "prep": True, "attendre": 300},
            {"clic": '#echSide [data-bc2="w"]', "prep": True, "attendre": 1500},
            {"clic": '#echSide [data-bc2="b"]', "attendre": 1500},
        ],
        ['#echSide [data-bc2="b"]'],
    ),
    # ---- règles du jeu (l'écrou de la barre de Glacis)
    ("regles-ouvrir", "Règles du jeu : ouvrir", [{"clic": "#apbReg", "page": True, "attendre": 700}], ["#apbReg"]),
    (
        "regles-annuler",
        "Règles du jeu : annuler",
        [REGLES, {"clic": "#rgT", "prep": True}, {"clic": "dialog[open] [data-x]", "attendre": 500}],
        ["dialog[open] [data-x]"],
    ),
    regle("tour", "chacun son tour", "#rgT"),
    regle("pas", "le pion avance de 2 cases", "#rgD"),
    regle("passant", "prise en passant", "#rgE"),
    regle("roque", "roque", "#rgR"),
    (
        "regle-promotion",
        "Règle du jeu : le pion devient une dame",
        [
            REGLES,
            {"choisir": {"sel": "#rgP", "valeur": "dame"}, "prep": True},
            {"clic": "dialog[open] [data-ok]", "attendre": 500},
        ],
        ["#rgP"],
    ),
    # ---- « ? » (le rappel des règles de la partie, qui était une phrase grise sous les boutons)
    (
        "aide",
        "Aide : les règles de la partie",
        [{"clic": "#apbAide", "page": True, "attendre": 600}],
        ["#apbAide"],
        "!!document.querySelector('.cvPanneau') && document.querySelector('.cvPanneau').textContent.includes('chacun son tour')",
    ),
    # ---- les modes, dans la barre de Glacis
    (
        "mode-composer",
        "Mode Composer",
        [{"clic": '#top .apRang .ppOut[data-mode="placer"]', "page": True, "attendre": 500}],
        [],
    ),
    (
        "mode-jouer",
        "Mode Jouer",
        [COMPOSER, {"clic": '#top .apRang .ppOut[data-mode="jouer"]', "page": True, "attendre": 500}],
        [],
    ),
]

# ------------------------------------------------------------------------------------------------ Échecs : Composer
ECRAN_ECHECS_COMPOSER = {
    **ECRAN_ECHECS,
    "titre": "Échecs : Composer",
    "ouvrir": ouvrir("Échecs") + [{"clic": '#top .apRang .ppOut[data-mode="placer"]', "page": True, "attendre": 600}],
    "zones": [".cvLigne", "#echSide"],
    "vues": [],
}

F_COMPOSER = [
    (
        "poser",
        "Poser un roi blanc",
        [
            {"clic": '#echSide [data-o="K"]', "prep": True, "attendre": 200},
            {"clic": f'#echB .sq[data-i="{CASE_E4}"]', "attendre": 300},
        ],
        ['#echSide [data-o="K"]'],
    ),
    (
        "poser-noir",
        "Poser une dame noire",
        [
            {"clic": '#echSide [data-o="q"]', "prep": True, "attendre": 200},
            {"clic": f'#echB .sq[data-i="{CASE_E5}"]', "attendre": 300},
        ],
        ['#echSide [data-o="q"]'],
    ),
    (
        "piece-tour",
        "Choisir la tour blanche",
        [{"clic": '#echSide [data-o="R"]', "attendre": 300}],
        ['#echSide [data-o="R"]'],
    ),
    (
        "piece-fou",
        "Choisir le fou blanc",
        [{"clic": '#echSide [data-o="B"]', "attendre": 300}],
        ['#echSide [data-o="B"]'],
    ),
    (
        "piece-cavalier",
        "Choisir le cavalier blanc",
        [{"clic": '#echSide [data-o="N"]', "attendre": 300}],
        ['#echSide [data-o="N"]'],
    ),
    (
        "piece-pion",
        "Choisir le pion blanc",
        [
            {"clic": '#echSide [data-o="K"]', "prep": True, "attendre": 200},
            {"clic": '#echSide [data-o="P"]', "attendre": 300},
        ],
        ['#echSide [data-o="P"]'],
    ),
    (
        "piece-roi-noir",
        "Choisir le roi noir",
        [{"clic": '#echSide [data-o="k"]', "attendre": 300}],
        ['#echSide [data-o="k"]'],
    ),
    (
        "piece-tour-noire",
        "Choisir la tour noire",
        [{"clic": '#echSide [data-o="r"]', "attendre": 300}],
        ['#echSide [data-o="r"]'],
    ),
    (
        "piece-fou-noir",
        "Choisir le fou noir",
        [{"clic": '#echSide [data-o="b"]', "attendre": 300}],
        ['#echSide [data-o="b"]'],
    ),
    (
        "piece-cavalier-noir",
        "Choisir le cavalier noir",
        [{"clic": '#echSide [data-o="n"]', "attendre": 300}],
        ['#echSide [data-o="n"]'],
    ),
    (
        "piece-pion-noir",
        "Choisir le pion noir",
        [{"clic": '#echSide [data-o="p"]', "attendre": 300}],
        ['#echSide [data-o="p"]'],
    ),
    (
        "piece-dame",
        "Choisir la dame blanche",
        [{"clic": '#echSide [data-o="Q"]', "attendre": 300}],
        ['#echSide [data-o="Q"]'],
    ),
    (
        "etoile",
        "Poser une étoile",
        [
            {"clic": '#echSide [data-o="*"]', "prep": True, "attendre": 200},
            {"clic": f'#echB .sq[data-i="{CASE_E5}"]', "attendre": 300},
        ],
        ['#echSide [data-o="*"]'],
    ),
    (
        "gomme",
        "Gomme : retirer une pièce",
        [
            {"clic": '#echSide [data-o="x"]', "prep": True, "attendre": 200},
            {"clic": f'#echB .sq[data-i="{CASE_E2}"]', "attendre": 300},
        ],
        ['#echSide [data-o="x"]'],
    ),
    (
        "main",
        "Main : déplacer une pièce librement",
        [
            {"clic": '#echSide [data-o="m"]', "prep": True, "attendre": 200},
            {
                "deposer": {"de": f'#echB .sq[data-i="{CASE_E2}"]', "sur": f'#echB .sq[data-i="{CASE_E5}"]'},
                "attendre": 400,
            },
        ],
        ['#echSide [data-o="m"]'],
    ),
    ("trait-noirs", "Trait aux Noirs", [{"clic": '#echSide [data-t="b"]', "attendre": 300}], ['#echSide [data-t="b"]']),
    (
        "trait-blancs",
        "Trait aux Blancs",
        [
            {"clic": '#echSide [data-t="b"]', "prep": True, "attendre": 300},
            {"clic": '#echSide [data-t="w"]', "attendre": 300},
        ],
        ['#echSide [data-t="w"]'],
    ),
    ("vider", "Vider l'échiquier", [{"clic": "#echVid", "attendre": 400}], ["#echVid"]),
    (
        "depart",
        "Position de départ",
        [{"clic": "#echVid", "prep": True, "attendre": 400}, {"clic": "#echDep", "attendre": 400}],
        ["#echDep"],
    ),
    (
        "jouer",
        "Jouer cette situation",
        [{"clic": "#echJouer", "attendre": 600}],
        # la ligne d'options et la barre de Glacis sont celles de l'écran « Jouer » (inventoriées là)
        ["#echJouer", "#echSit", "#echCp", "#echCt", "#echCo", "#echRet", "#top .apRang .ppOut", "#apbReg", "#apbAide"],
    ),
    (
        "garder",
        "Garder cette situation",
        [
            {"clic": "#echGarde", "prep": True, "attendre": 500},
            {"saisir": {"sel": "#dlgTxt", "texte": "Ma situation", "puis": "Tab"}, "attendre": 1500},
            {"clic": "dialog[open] [data-ok]", "attendre": 500},
            # attendre que la situation soit gardée (la fenêtre se ferme plus lentement quand la machine est chargée)
            {
                "js": "new Promise(r => { const t0 = Date.now(), k = setInterval(() => { if (Echecs.prefs().perso.length || Date.now() - t0 > 12000) { clearInterval(k); r(1); } }, 100); })",
                "attendre": 800,
            },
        ],
        ["#echGarde"],
    ),
]

# ------------------------------------------------------------------------------------------------ Labo des signes
ETAT_LABO = """(() => { const S = window.__signes, q = x => document.querySelector(x),
  on = s => [...document.querySelectorAll(s + ' button[aria-pressed="true"]')].map(b => b.dataset.v).join(',');
 return { act: S.act, signe: on('#segSigne'), max: on('#segMax'), vue: on('#segVue'), niveau: S.niveau, pieges: !!q('#pPieges')?.checked,
  serie: [...document.querySelectorAll('#serie i')].map(i => i.className || '-').join(','), question: (q('#q')?.textContent || '').trim(),
  consigne: (q('#sq')?.textContent || '').trim().slice(0, 100), message: (q('#msg .l1')?.textContent || '').trim(),
  choix: [...document.querySelectorAll('#choix .choix')].map(b => b.dataset.v + (b.classList.contains('on') || b.classList.contains('pris') ? '*' : '')).join(','),
  revele: !!S.revele, suivant: !q('#btnSuivant')?.hidden, panneau: !!q('.cvPanneau') }; })()"""

ECRAN_LABO = {
    "titre": "Labo des signes",
    "cadre": CADRE,
    "ouvrir": ouvrir("Labo"),
    "zones": [".cvLigne", ".bas"],
    "zones_page": ["#top .apRang"],
    "hors": ["#appliBarreQuitter", "#apbBord", "#apbAppli"],
    "etat": ETAT_LABO,
    "vues": [],
}

F_LABO = [
    ("signe-moins", "Signe −", [{"clic": '#segSigne [data-v="-"]', "attendre": 500}], ['#segSigne [data-v="-"]']),
    ("signe-fois", "Signe « fois »", [{"clic": '#segSigne [data-v="x"]', "attendre": 500}], ['#segSigne [data-v="x"]']),
    (
        "signe-tous",
        "Tous les signes",
        [{"clic": '#segSigne [data-v="tout"]', "attendre": 500}],
        ['#segSigne [data-v="tout"]'],
    ),
    (
        "signe-plus",
        "Signe +",
        [
            {"clic": '#segSigne [data-v="-"]', "prep": True, "attendre": 400},
            {"clic": '#segSigne [data-v="+"]', "attendre": 500},
        ],
        ['#segSigne [data-v="+"]'],
    ),
    ("nombres-5", "Nombres jusqu'à 5", [{"clic": '#segMax [data-v="5"]', "attendre": 500}], ['#segMax [data-v="5"]']),
    (
        "nombres-10",
        "Nombres jusqu'à 10",
        [
            {"clic": '#segMax [data-v="5"]', "prep": True, "attendre": 400},
            {"clic": '#segMax [data-v="10"]', "attendre": 500},
        ],
        ['#segMax [data-v="10"]'],
    ),
    (
        "vue-barres",
        "Voir avec des barres",
        [{"clic": '#segVue [data-v="barres"]', "attendre": 500}],
        ['#segVue [data-v="barres"]'],
    ),
    (
        "vue-nombres",
        "Voir avec des nombres",
        [{"clic": '#segVue [data-v="nombres"]', "attendre": 500}],
        ['#segVue [data-v="nombres"]'],
    ),
    (
        "vue-cubes",
        "Voir avec des cubes",
        [
            {"clic": '#segVue [data-v="barres"]', "prep": True, "attendre": 400},
            {"clic": '#segVue [data-v="cubes"]', "attendre": 500},
        ],
        ['#segVue [data-v="cubes"]'],
    ),
    ("pieges", "Pièges", [{"cocher": "#pPieges", "attendre": 500}], ["#pPieges"]),
    (
        "choisir-1",
        "Choisir « plus grand »",
        [{"clic": '#choix [data-v="grand"]', "attendre": 5000}],
        ['#choix [data-v="grand"]'],
    ),
    (
        "choisir-2",
        "Choisir « plus petit »",
        [{"clic": '#choix [data-v="petit"]', "attendre": 5000}],
        ['#choix [data-v="petit"]'],
    ),
    (
        "choisir-3",
        "Choisir « pareil »",
        [{"clic": '#choix [data-v="pareil"]', "attendre": 5000}],
        ['#choix [data-v="pareil"]'],
    ),
    ("voir", "Voir", [{"clic": "#btnVoir", "attendre": 5000}], ["#btnVoir"]),
    (
        "suivant",
        "Question suivante",
        [{"clic": "#btnVoir", "prep": True, "attendre": 5000}, {"clic": "#btnSuivant", "attendre": 700}],
        ["#btnSuivant"],
    ),
    (
        "rejouer",
        "Revoir l'animation",
        [{"clic": "#btnVoir", "prep": True, "attendre": 5000}, {"clic": "#btnRejouer", "attendre": 5000}],
        ["#btnRejouer"],
        "document.querySelectorAll('#scene *').length",
    ),
    (
        "clavier-voir",
        "Voir (Espace)",
        [{"clic": "#q", "prep": True, "attendre": 3000}, {"touche": " ", "attendre": 6000}],
        [],
    ),
    (
        "clavier-choisir",
        "Choisir au clavier (1)",
        [{"clic": "#q", "prep": True, "attendre": 3000}, {"touche": "1", "attendre": 6000}],
        [],
    ),
    # ---- les modes et les réglages, dans la barre de Glacis
    (
        "mode-mystere",
        "Signe mystère",
        [{"clic": '#top .apRang .ppOut[data-mode="mystere"]', "page": True, "attendre": 700}],
        [],
    ),
    (
        "mode-balance",
        "La balance",
        [{"clic": '#top .apRang .ppOut[data-mode="balance"]', "page": True, "attendre": 700}],
        [],
    ),
    (
        "mode-predis",
        "Prédis",
        [
            {"clic": '#top .apRang .ppOut[data-mode="balance"]', "page": True, "prep": True, "attendre": 700},
            {"clic": '#top .apRang .ppOut[data-mode="predis"]', "page": True, "attendre": 700},
        ],
        [],
    ),
    ("reglages", "Réglages", [{"clic": "#apbReg", "page": True, "attendre": 600}], ["#apbReg"]),
    ("aide", "Aide", [{"clic": "#apbAide", "page": True, "attendre": 600}], ["#apbAide"]),
    (
        "niveau-ce1",
        "Niveau CE1",
        [
            {"clic": "#apbReg", "page": True, "prep": True, "attendre": 600},
            {"clic": '#segNiveau [data-v="CE1"]', "attendre": 700},
        ],
        ['#segNiveau [data-v="CE1"]'],
    ),
]


# ------------------------------------------------------------------------------------------------ La dizaine cachée
ETAT_DIZAINE = """(() => { const S = window.__dizaine, q = x => document.querySelector(x), t = x => (q(x)?.textContent || '').trim().replace(/\\s+/g, ' ');
 return { mode: S.mode, max: S.max, rangement: S.rangement, materiel: S.materiel, ecrire: !!S.ecrire, flash: !!S.flash, serie: S.serie,
  idx: S.indiceQuestion, revele: !!S.revele, choisi: S.choix || null, question: t('#q'), message: t('#msg .l1').slice(0, 90),
  choix: [...document.querySelectorAll('#choix .choix')].map(b => b.dataset.v + (b.classList.contains('choisi') ? '*' : '') + (b.classList.contains('juste') ? '+' : '')).join(','),
  points: [...document.querySelectorAll('#serie i')].map(i => i.className.replace(' cur', '') || '-').join(','),
  cubes: document.querySelectorAll('#scene .cube').length, colles: document.querySelectorAll('#scene .cube.colle').length,
  vois: t('#jeVois'), ecris: t('#jEcris'), carteEcris: !!q('#carteEcris') && !q('#carteEcris').classList.contains('masque'),
  sachets: !!q('#scene.sachets'), suivant: !q('#btnSuivant')?.hidden, panneau: !!q('.cvPanneau') }; })()"""

ECRAN_DIZAINE = {
    "titre": "La dizaine cachée",
    "cadre": CADRE,
    "ouvrir": ouvrir("La dizaine"),
    "zones": [".cvLigne", ".bas"],
    "zones_page": ["#top .apRang"],
    "hors": ["#appliBarreQuitter", "#apbBord", "#apbAppli"],
    "etat": ETAT_DIZAINE,
    "vues": [],
}


def mode_dizaine(mode, prep=False):  # un mode de l'appli, dans la barre de Glacis
    geste = {"clic": f'#top .apRang .ppOut[data-mode="{mode}"]', "page": True, "attendre": 900}
    return {**geste, "prep": True} if prep else geste


F_DIZAINE = [
    ("max-20", "Nombres jusqu'à 20", [{"clic": '#segMax [data-v="20"]', "attendre": 700}], ['#segMax [data-v="20"]']),
    ("max-99", "Nombres jusqu'à 99", [{"clic": '#segMax [data-v="99"]', "attendre": 700}], ['#segMax [data-v="99"]']),
    (
        "max-59",
        "Nombres jusqu'à 59",
        [
            {"clic": '#segMax [data-v="20"]', "prep": True, "attendre": 500},
            {"clic": '#segMax [data-v="59"]', "attendre": 700},
        ],
        ['#segMax [data-v="59"]'],
    ),
    (
        "rangement-barres",
        "Cubes avec barres",
        [{"clic": '#segRang [data-v="barres"]', "attendre": 700}],
        ['#segRang [data-v="barres"]'],
    ),
    (
        "rangement-vrac",
        "Cubes en vrac",
        [
            {"clic": '#segRang [data-v="barres"]', "prep": True, "attendre": 500},
            {"clic": '#segRang [data-v="vrac"]', "attendre": 700},
        ],
        ['#segRang [data-v="vrac"]'],
    ),
    (
        "materiel-sachets",
        "Barres en sachets",
        [{"clic": '#segMat [data-v="sachets"]', "attendre": 500}],
        ['#segMat [data-v="sachets"]'],
    ),
    (
        "materiel-cubes",
        "Barres en cubes",
        [
            {"clic": '#segMat [data-v="sachets"]', "prep": True, "attendre": 400},
            {"clic": '#segMat [data-v="cubes"]', "attendre": 500},
        ],
        ['#segMat [data-v="cubes"]'],
    ),
    ("flash", "Flash", [{"cocher": "#pFlash", "attendre": 700}], ["#pFlash"]),
    ("choisir-oui", "Choisir « oui »", [{"clic": '#choix [data-v="oui"]', "attendre": 400}], ['#choix [data-v="oui"]']),
    ("choisir-non", "Choisir « non »", [{"clic": '#choix [data-v="non"]', "attendre": 400}], ['#choix [data-v="non"]']),
    ("voir", "Voir", [{"clic": "#btnVoir", "attendre": 3500}], ["#btnVoir"]),
    (
        "suivant",
        "Question suivante",
        [{"clic": "#btnVoir", "prep": True, "attendre": 3500}, {"clic": "#btnSuivant", "attendre": 900}],
        ["#btnSuivant"],
    ),
    (
        "rejouer",
        "Revoir le rangement",
        [{"clic": "#btnVoir", "prep": True, "attendre": 3500}, {"clic": "#btnRejouer", "attendre": 3500}],
        ["#btnRejouer"],
        "document.querySelectorAll('#scene .lasso').length + ':' + window.__dizaine.revele",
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
        [mode_dizaine("combien", True), {"clic": "#btnVoir", "attendre": 3500}],
        [],
    ),
    (
        "pareil-choisir",
        "Pareil ? : choisir « pareil »",
        [mode_dizaine("pareil", True), {"clic": '#choix [data-v="pareil"]', "attendre": 400}],
        [],
    ),
    ("reglages", "Réglages", [{"clic": "#apbReg", "page": True, "attendre": 600}], ["#apbReg"]),
    ("aide", "Aide", [{"clic": "#apbAide", "page": True, "attendre": 600}], ["#apbAide"]),
    (
        "serie-6",
        "Six questions par série",
        [
            {"clic": "#apbReg", "page": True, "prep": True, "attendre": 600},
            {"clic": '#segSerie [data-v="6"]', "attendre": 700},
        ],
        ['#segSerie [data-v="6"]'],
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
    ("ouvrir-barre", "Ouvrir une barre", [{"clic": "#scene .cube.colle", "attendre": 1500}], []),
    (
        "melanger",
        "Mélanger",
        [{"clic": "#melanger", "attendre": 1200}],
        ["#melanger"],
        "[...document.querySelectorAll('#scene .cube:not(.colle)')].map(c => c.style.transform).join('|')",
    ),
    ("vider", "Vider", [{"clic": "#vider", "attendre": 500}], ["#vider"]),
    (
        "au-hasard",
        "Une collection au hasard",
        [{"clic": "#auHasard", "attendre": 900}],
        ["#auHasard"],
    ),
    ("ecrire", "J'écris", [{"cocher": "#pEcrire", "attendre": 500}], ["#pEcrire"]),
    (
        "materiel-sachets",
        "Barres en sachets",
        [{"clic": '#segMat [data-v="sachets"]', "attendre": 500}],
        ['#segMat [data-v="sachets"]'],
    ),
    (
        "materiel-cubes",
        "Barres en cubes",
        [
            {"clic": '#segMat [data-v="sachets"]', "prep": True, "attendre": 400},
            {"clic": '#segMat [data-v="cubes"]', "attendre": 500},
        ],
        ['#segMat [data-v="cubes"]'],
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
