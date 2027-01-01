"""Inventaire de la journée : l'écran des consignes en grand (vue « auto », journee/cours-double.js), dans une classe de CP
et de CE1. Les autres commandes de l'Accueil ont leurs scénarios (journee_*.py).

L'état se lit dans ce que l'écran montre aux élèves (pastille, temps, titre, consignes, activité suivante), jamais dans la place
d'une commande. Une activité dure jusqu'à une heure ronde de minutes : « Encore 40 min » reste vrai pendant toute la lecture.
Importé par tests/inventaire_donnees.py (écrans et fonctions inscrits à la fin de ce fichier-là)."""

# séances inventées, un jeudi à 10 h 20 : les CP suivent une fiche de trois phases, les CE1 copient ; puis tout le monde lit
PLAN = """(() => {
  Store.set('eleves', { ...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé', 'David'], horsTirage: [], niveaux: ['CP', 'CE1'], niveau: {} });
  const phase = (nom, consigne, modalite = '') => ({ id: nom, nom, modalite, duree: 15, role: '', consigne });
  Store.set('fiches', { fiches: [FichesPrep.nouvelle({ id: 'dizaines', titre: 'Les dizaines', phases: [
    phase('Recherche', 'Groupe par dix.\\nCompte les paquets.', 'Binômes'), phase('Mise en commun', ''), phase('Entraînement', 'Fais le fichier page 24.')] })] });
  const activite = (debut, fin, titre, plus = {}) => ({ debut, fin, titre, type: 'francais', icone: 'livre', ...plus });
  const plan = [
    activite('08:30', '10:20', 'Accueil', { type: 'rituel', icone: 'calendrier' }),
    activite('10:20', '11:00', 'Les dizaines', { niveau: 'CP', type: 'maths', icone: 'nombres', ressources: [{ type: 'fiche', id: 'dizaines' }] }),
    activite('10:20', '11:00', 'Copie', { niveau: 'CE1', icone: 'crayon',
      contenu: 'Objectif : copier sans erreur\\n1. Sors ton cahier (2 min)\\n2. Copie la phrase (20 min)\\n3. Relis et corrige (18 min)' }),
    activite('11:00', '11:20', 'Fichier de maths', { niveau: 'CP' }),
    activite('11:00', '11:20', 'Grammaire', { niveau: 'CE1' }),
    activite('11:20', '11:40', 'Lecture offerte'),
  ];
  const jours = {}; for (const jour of ['lundi', 'mardi', 'jeudi', 'vendredi']) jours[jour] = structuredClone(plan);
  Store.set('edt', { jours }); Store.set('cj', { jours: {}, imports: {}, bilans: {} }); assurerIdsCreneaux(); rendreJournee(true); })()"""
# change les activités du jour ({titre : ce qui change}) sans rien redessiner : le clic sur le niveau le fait
CHANGER = """((changements) => { const edt = structuredClone(Store.get('edt'));
  for (const jour of Object.values(edt.jours)) for (const activite of jour) Object.assign(activite, changements[activite.titre]);
  Store.set('edt', edt); })"""
REDESSINER = {"clic": '#vueAutonomie [data-niveau-autonomie="CE1"]', "attendre": 500}
UN_SEUL_NIVEAU = """Store.set('eleves', { ...Store.get('eleves'), niveaux: ['CP'] });
  Widgets.enregistrer([{ type: 'maintenant', x: 1, y: 1, taille: 'grand' }]); Widgets.dessiner(); afficherVue('journee'); rendreJournee(true);"""
EN_RETARD = """Deroule.ancrer(); Deroule.modifier(suivi => {
  suivi.enCours.depuis = new Date(2026, 10, 5, 9, 30).toISOString(); });"""
LONGUE = "\\n".join(
    f"{rang}. Étape {rang} : lire la phrase à deux, entourer les mots de la liste, recopier la phrase préférée au propre"
    for rang in range(1, 8)
)


def lecteur(racine):
    """Ce que montrent des consignes dessinées dans « racine » (l'écran en grand, le volet). Correspondance : la phrase nomme le
    bouton « Consignes » sans le signe « ✎ », que le bouton ne montre pas ; le lecteur remet l'ancienne écriture."""
    return (
        """(() => { const racine = document.querySelector('%s'), visible = !!racine?.getClientRects().length;
 const texte = selecteur => racine.querySelector(selecteur)?.textContent.trim().replace(/\\s+/g, ' ') ?? null, tous = selecteur => [...racine.querySelectorAll(selecteur)];
 const ecran = document.querySelector('#main > .view:not(.hidden)').id;
 if (!visible) return { ecran, visible };
 const liste = racine.querySelector('.etapesAutonomie');
 return { ecran, visible, pastille: texte('.pastilleNiveau'), mention: texte('.autonomieMention'), temps: texte('.tempsAutonomie'),
  alerte: !!racine.querySelector('.tempsAutonomie.depasse'), titre: racine.querySelector('.titreActiviteChoisie')?.firstChild.textContent ?? texte('.auTitre'), phase: texte('.autonomiePhase'),
  pictogramme: !!racine.querySelector('.autonomiePictogramme svg'), consignes: tous('.etapesAutonomie li').map(ligne => ligne.textContent.trim().replace('« Consignes »', '« ✎ Consignes »')),
  pictogrammes: tous('.pictoEtapeAutonomie svg').length, tient: !liste || liste.scrollHeight <= liste.clientHeight + 1,
  taille: liste?.style.getPropertyValue('--taille-consigne') ?? null, ensuite: texte('.auBas > span'),
  niveaux: tous('[data-niveau-autonomie]').map(bouton => bouton.textContent + (bouton.classList.contains('on') ? ' (montré)' : '')),
  phases: texte('.phasesDeLaSeance b'), saisie: document.querySelector('.fenetreDialogue textarea')?.value ?? null }; })()"""
        % racine
    )


ECRAN_CONSIGNES = {
    "titre": "Consignes en grand (autonomie)",
    "ouvrir": [{"js": PLAN, "attendre": 400}, {"js": "Autonomie.ouvrir('CE1')", "attendre": 500}],
    "zones": ["#vueAutonomie"],
    "etat": lecteur("#vueAutonomie"),
    "vues": [{"nom": "une fiche en phases", "gestes": [{"js": "Autonomie.ouvrir('CP')", "attendre": 400}]}],
}
VERS_LES_CP = {"clic": '#vueAutonomie [data-niveau-autonomie="CP"]', "prep": True}
ECRIRE = {"clic": "#boutonConsignesAutonomie", "prep": True}
SAISIR = {"saisir": {"sel": ".fenetreDialogue textarea", "texte": "Sors ton ardoise\nÉcris la date"}, "prep": True}
ENREGISTRER = {"clic": ".fenetreDialogue [data-ok]", "attendre": 500}


def avec(changements):
    """Mise en place : les activités du jour changent."""
    return {"js": f"{CHANGER}({changements})", "prep": True}


F_CONSIGNES = [
    (
        "niveau",
        "Passer d'un niveau à l'autre (pastille, titre, phase de la fiche, « Ensuite »)",
        [{"clic": '#vueAutonomie [data-niveau-autonomie="CP"]'}],
        ["#vueAutonomie [data-niveau-autonomie]"],
    ),
    (
        "toute-la-classe",
        "Classe à un niveau : ouvrir les consignes depuis « En ce moment »",
        [
            {"js": UN_SEUL_NIVEAU, "prep": True, "attendre": 500},
            {"clic": '#now [aria-label="Consignes en grand"]', "attendre": 500},
        ],
    ),
    (
        "phase-suivante",
        "Phase suivante de la fiche, sans consigne écrite",
        [VERS_LES_CP, {"clic": '#vueAutonomie [aria-label="Phase suivante"]'}],
    ),
    (
        "phase-precedente",
        "Phase précédente de la fiche",
        [
            VERS_LES_CP,
            {"clic": '#vueAutonomie [aria-label="Phase suivante"]', "prep": True},
            {"clic": '#vueAutonomie [aria-label="Phase précédente"]'},
        ],
    ),
    (
        "consignes",
        "« Consignes » : la fenêtre s'ouvre sur celles de la séance",
        [{"clic": "#boutonConsignesAutonomie", "attendre": 500}],
    ),
    ("consignes-enregistrer", "Enregistrer les consignes du jour", [ECRIRE, SAISIR, ENREGISTRER]),
    (
        "consignes-de-la-phase",
        "« Consignes » sur une phase : la consigne de la fiche est réécrite",
        [VERS_LES_CP, ECRIRE, SAISIR, ENREGISTRER],
    ),
    (
        "sans-consigne",
        "Une activité sans consigne : comment en écrire",
        [avec("{ Copie: { contenu: '' } }"), REDESSINER],
    ),
    (
        "longues",
        "Sept longues consignes : la taille s'adapte",
        [avec(f"{{ Copie: {{ contenu: '{LONGUE}' }} }}"), REDESSINER],
    ),
    ("temps-ecoule", "Temps écoulé, en alerte", [{"js": EN_RETARD, "prep": True}, REDESSINER]),
    (
        "sans-activite",
        "Pas d'activité en cours",
        [
            {"js": "Store.set('edt', { jours: { ...Store.get('edt').jours, jeudi: [] } })", "prep": True},
            REDESSINER,
        ],
    ),
    ("retour", "Retour à la journée", [{"clic": "#boutonRetourJournee"}]),
    (
        "a-cote",
        "« À côté » : les mêmes consignes dans le volet, à côté des Tableaux",
        [{"clic": "#boutonConsignesACote", "attendre": 500}],
    ),
]

# les CE1 travaillent seuls, l'enseignant est avec les CP : la languette se propose sur les Tableaux
AUTONOMIE = f"""{CHANGER}({{ 'Les dizaines': {{ enseignant: {{ CP: [{{ avec: true }}] }} }}, Copie: {{ enseignant: {{ CE1: [{{ avec: false }}] }} }} }}); rendreJournee(true);"""
ECRAN_VOLET = {
    "titre": "Consignes dans le volet, à côté des Tableaux",
    "ouvrir": [
        {"js": PLAN + ";" + AUTONOMIE, "attendre": 400},
        {"js": "Tableau.ouvrir()", "attendre": 400},
        {"clic": "#languetteDuVolet", "attendre": 500},
    ],
    "zones": ["#volet"],
    "etat": f"""({{ ...{lecteur("#volet")}, cote: ['voletAGauche', 'voletADroite'].find(cote => document.body.classList.contains(cote)) ?? null,
 languette: document.querySelector('#languetteDuVolet:not(.hidden)')?.textContent ?? null }})""",
    "vues": [{"nom": "une fiche en phases", "gestes": [{"clic": '#volet [data-niveau-autonomie="CP"]'}]}],
}


def commande(nom):
    """Toucher une commande du volet (ses pictogrammes)."""
    return {"clic": f'#volet [data-commande-du-volet="{nom}"]', "attendre": 500}


CP_DANS_LE_VOLET = {"clic": '#volet [data-niveau-autonomie="CP"]', "prep": True}
SUITE_DANS_LE_VOLET = {"clic": '#volet [aria-label="Phase suivante"]'}
ECRIRE_DANS_LE_VOLET = {"clic": "#volet [data-ecrire-les-consignes]", "attendre": 500}
F_VOLET = [
    (
        "niveau",
        "Passer à l'autre niveau : ses consignes, de son côté",
        [{"clic": '#volet [data-niveau-autonomie="CP"]', "attendre": 500}],
        ["#volet [data-niveau-autonomie]"],
    ),
    ("phase-suivante", "Phase suivante de la fiche", [CP_DANS_LE_VOLET, SUITE_DANS_LE_VOLET]),
    (
        "phase-precedente",
        "Phase précédente de la fiche",
        [CP_DANS_LE_VOLET, {**SUITE_DANS_LE_VOLET, "prep": True}, {"clic": '#volet [aria-label="Phase précédente"]'}],
    ),
    ("consignes", "« Consignes » : la même fenêtre qu'en grand", [ECRIRE_DANS_LE_VOLET]),
    (
        "consignes-enregistrer",
        "Enregistrer les consignes du jour",
        [{**ECRIRE_DANS_LE_VOLET, "prep": True}, SAISIR, ENREGISTRER],
    ),
    ("autre-cote", "Mettre le volet de l'autre côté", [commande("cote")]),
    ("masquer", "Masquer : il reste en languette au bord", [commande("masquer")]),
    (
        "remontrer",
        "Toucher la languette : le volet revient",
        [{**commande("masquer"), "prep": True}, {"clic": "#languetteDuVolet", "attendre": 500}],
    ),
    ("agrandir", "Agrandir : les mêmes consignes en grand", [commande("agrandir")]),
    ("fermer", "Fermer : ni volet, ni languette", [commande("fermer")]),
]

ECRANS_JOURNEE = {"consignes-en-grand": ECRAN_CONSIGNES, "consignes-dans-le-volet": ECRAN_VOLET}
FONCTIONS_JOURNEE = {"consignes-en-grand": F_CONSIGNES, "consignes-dans-le-volet": F_VOLET}
