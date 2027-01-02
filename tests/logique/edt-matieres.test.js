// couvre: journee/indices-des-matieres.js journee/edt-modele.js journee/reconnaitre-la-matiere.js
// couvre: journee/pictogramme-du-creneau.js journee/arbre-des-matieres.js journee/intitules-des-programmes.js
// couvre: journee/dessins-des-matieres.js journee/seance-preparee.js
/* Emploi du temps : la matière et le pictogramme d'une activité, devinés d'après son intitulé, de la maternelle au CM2. Une
   matière mal devinée fausse la comparaison aux horaires officiels. Un pictogramme choisi à la main ne se perd pas. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { ICONES } from "../../src/coeur/icones.js";
import { Store } from "../../src/coeur/stockage.js";
import { ARBRE_DES_MATIERES } from "../../src/journee/arbre-des-matieres.js";
import { DESSINS_DES_MATIERES } from "../../src/journee/dessins-des-matieres.js";
import { contenuAB, devinerType, TYPES_BASE } from "../../src/journee/edt-modele.js";
import { INTITULES_DES_PROGRAMMES } from "../../src/journee/intitules-des-programmes.js";
import {
  changerLaMatiere,
  iconeDAvant,
  pictogrammeChoisi,
  pictogrammeDuCreneau,
  poserLePictogramme,
} from "../../src/journee/pictogramme-du-creneau.js";
import { reconnaitreLaMatiere } from "../../src/journee/reconnaitre-la-matiere.js";

/** Les intitulés courants, par matière attendue. */
const INTITULES = {
  francais: [
    "Français",
    "Conjugaison",
    "Grammaire",
    "Étude de la langue",
    "Genre et nombre",
    "Les verbes du 1er groupe",
    "L'article défini",
    "Rédaction",
    "Expression écrite",
    "Production d'écrits",
    "Encodage",
    "Dictée de mots",
    "Copie",
    "Copier des mots",
    "Rédiger un texte",
    "Le futur",
    "L'imparfait",
    "Le singulier et le pluriel",
    "Les homophones",
    "Récitation",
    "Raconter une histoire",
    "Écoute d'une histoire",
    "Écouter une histoire",
    "Langue orale",
    "Vocabulaire et langue",
    "Langue : grammaire",
    "Imparfait",
    "Fusion syllabique",
    "Les sons",
    "Son [on]",
    "Le son [ch]",
    "Phonologie",
    "Lecture d'une histoire",
    "Écoute d'histoires",
    "Langage oral",
    "Vocabulaire",
    "Poésie",
    "Rappel de récit",
    "Présents, date, mot du jour",
    "Espace lecture",
    "Conscience phonologique",
    "Conscience syllabique",
    "Conscience phonémique",
    "Sélection de livres",
    "Cercle de lecture",
    "Cercle de parole",
    "Tri de mots",
    "Bilan de lecture",
    "Bilan oral",
    "Conseil lecture",
    "Sieste/lecture",
    "Repos et lecture offerte",
    "Boîte à histoires",
    "Raconte-moi une histoire",
    "Histoire du soir",
    "Histoire du jour",
    "Images séquentielles",
    "Description d'images",
    "Lecture à haute voix",
    "L'heure du conte",
    "Histoire offerte",
    "Histoire à écouter",
    "Histoire lue",
    "Petite histoire",
    "Écrire une lettre",
    "Compter les syllabes",
    "Lecture : les trois petits cochons",
    "Vocabulaire des sciences",
    "Lecture et maths",
    "Lecture : l'heure du bain",
    "Lecture : L'heure des loups",
    "Lecture : un problème chez les ours",
    "Lecture : les figures de l'ombre",
    "Vocabulaire : les figures de style",
    "Orthographe / Maths",
    "Lecture / Maths",
    "L'espace lecture",
    "Espace bibliothèque",
    "Exposé sur l'histoire de Paris",
    "Écoute d'une œuvre littéraire",
    "Présentation d'un livre",
  ],
  maths: [
    "Mathématiques",
    "Calcul mental",
    "Opérations",
    "Fractions",
    "Monnaie",
    "Numération",
    "Problèmes",
    "Tables de multiplication",
    "Géométrie",
    "Espace et géométrie",
    "Grandeurs et mesures",
    "Lire l'heure",
    "Dénombrement",
    "Compter et dénombrer",
    "Comptine numérique",
    "Bande numérique",
    "Droite numérique",
    "Révision des tables",
    "La table de 7",
    "Mesurer des longueurs",
    "Masses",
    "Angles",
    "Figures planes",
    "Techniques opératoires",
    "Les tables",
    "Rituel de maths",
    "Écriture des nombres",
    "Écriture de nombres",
    "Écrire les nombres",
    "Copier les nombres",
    "Lire les nombres",
    "Lecture de nombres",
    "Lire et écrire les nombres",
    "Lire et écrire les nombres jusqu'à 100",
    "Lecture et écriture des nombres",
    "Dictée de nombres",
    "Dictée de calculs",
    "Écriture mathématique",
    "Écrire des additions",
    "Écrire un problème",
    "Lecture d'énoncés de problèmes",
    "Production de problèmes",
    "Lecture des consignes maths",
    "Lecture de l'heure",
    "Vocabulaire mathématique",
    "Langage mathématique",
    "Vocabulaire de géométrie",
    "Temps et durées",
    "Cartes à compter",
    "Fleur des nombres",
    "Course aux nombres",
    "Symboles mathématiques",
    "Reproduction de figures",
    "Échange 10 contre 1",
    "Bilan maths",
    "Bilan de compétences maths",
    "Débat mathématique",
    "Dessin géométrique",
    "Pixel art maths",
    "Écriture en chiffres et en lettres",
    "Comparer des nombres",
    "Mesurer",
    "Reproduction sur quadrillage",
    "Déplacements sur quadrillage",
    "Lire et résoudre des problèmes",
    "Lire, écrire et comparer les nombres",
    "Lire/écrire les nombres",
    "Lecture-écriture des nombres",
    "Lire et comprendre un problème",
    "Écouter et écrire les nombres",
    "MathsEnVie",
    "Mathathlon",
    "Matheval",
    "Livre de maths",
    "Ronde des nombres",
    "Mathador",
    "Résoudre des problèmes",
  ],
  eps: [
    "EPS",
    "Éducation physique",
    "Éducation physique et sportive",
    "Piscine",
    "Piscine (longueurs)",
    "Motricité",
    "Danse",
    "E.P.S.",
    "Acrosport",
    "Jeux collectifs",
    "Course longue",
    "Activités physiques",
    "Temps EPS",
    "Trajet piscine",
    "Trajet école-gymnase",
    "Course d'orientation",
    "Déplacement piscine",
    "Déplacement au gymnase",
    "Rencontre sportive",
    "Sélection cross",
    "Parcours santé",
    "Rondes et danses",
    "Rondes et jeux dansés",
    "Bilan EPS",
    "Sortie piscine",
  ],
  anglais: [
    "Anglais",
    "Chant en anglais",
    "Allemand",
    "LVE",
    "LV1",
    "Langue vivante",
    "Langues vivantes étrangères",
    "Langues",
    "Anglais : langue orale",
    "Langue",
    "Langue et culture régionales",
  ],
  musique: [
    "Musique",
    "Éducation musicale",
    "Chorale",
    "Chant",
    "Chanter",
    "Sons et musique",
    "Conte musical",
    "Éducation musicale : les sons",
    "Paysage sonore",
    "Écoute d'une œuvre",
    "Production sonore",
    "Chant et danse",
  ],
  arts: [
    "Arts visuels",
    "Arts plastiques",
    "Histoire des arts",
    "Dessin",
    "Peinture",
    "Espace peinture",
    "Histoire de l'art",
    "Frise décorative",
    "Productions plastiques",
    "Album photo",
    "L'espace peinture",
  ],
  qlm: [
    "Questionner le monde",
    "Technologie",
    "Sciences",
    "Le vivant",
    "Histoire",
    "Préhistoire",
    "Géographie",
    "Le temps",
    "Se repérer dans le temps",
    "Espace et temps",
    "Équilibre alimentaire",
    "Exposé d'histoire",
    "Tour du monde",
    "Les enfants du monde",
    "Les maisons du monde",
    "Cuisine du monde",
    "Jeux du monde",
    "Sciences et technologie",
    "Temps",
    "Temps et espace",
    "Espace",
    "Le trajet de la maison à l'école",
    "Plan de l'école",
    "Le plan de la classe",
    "Plan du quartier",
    "Lire une carte",
    "Les cartes",
    "La carte de France",
    "Les rois de France",
    "Le roi Louis XIV",
    "Reproduction des animaux",
    "Tri des déchets",
    "Objets techniques",
    "Les objets",
    "Fabriquer un objet",
    "Le temps : la semaine et le mois",
    "Santé",
    "Bilan sciences",
    "Débat scientifique",
    "Livre de sciences",
    "Étude de carte",
    "Se repérer sur une carte",
    "Carte d'Europe",
    "Carte du département",
    "Trajet maison-école",
    "Fabrication d'un objet",
    "Étude d'un objet",
    "Fonctionnement d'un objet",
    "Objets de la vie quotidienne",
    "Le monde des objets",
    "Se repérer dans l'espace",
    "Lecture de cartes",
    "L'espace de la classe",
  ],
  emc: [
    "EMC",
    "EVAR",
    "Éducation à la vie affective et relationnelle",
    "Vie de classe",
    "Débat",
    "Vivre ensemble",
    "Code de la route",
    "Bilan",
    "Conseil des élèves",
    "Les symboles de la République",
    "La devise",
    "Élections des délégués",
    "EMC / Sciences",
    "Débat sur la laïcité",
    "Philo",
    "Débat sur les animaux",
    "Débat sur l'environnement",
  ],
  pause: [
    "Récréation",
    "Pause méridienne",
    "Cantine",
    "Temps méridien",
    "Temps cantine",
    "Temps récréation",
    "Trajet cantine",
    "Récré",
    "Repos",
    "Pause",
    "Repas",
  ],
  rituel: ["Accueil", "Rituels", "Appel", "Calendrier"],
};
/** Des intitulés sans matière : ils gardent le type de départ, au lieu d'une matière prise au milieu d'un mot. */
const SANS_MATIERE = [
  "Départ en sortie",
  "Partage",
  "Cartes mentales",
  "Quart d'heure",
  "Temps calme",
  "Le temps calme",
  "Temps libre",
  "Plan de travail",
  "Coopération",
  "Champs",
  "Transport scolaire",
  "Table d'appel",
  "Table des matières",
  "Table ronde",
  "Plan de table",
  "Mettre la table",
  "Rangement des tables",
  "Aires de jeux",
  "Division de classe",
  "Emploi du temps",
  "Lettre aux parents",
  "Photo de classe",
  "Fenêtres",
  "Séance de la période",
  "Temps APC",
  "Temps collectif",
  "Temps individuel",
  "Temps personnel",
  "Temps partagé",
  "Temps fort",
  "Temps en autonomie",
  "Temps périscolaire",
  "Premier temps",
  "Trajet",
  "Trajet bus",
  "Trajet stade",
  "Jeux de cartes",
  "Cartes flash",
  "Carte postale",
  "Carte de Noël",
  "Cartes de vœux",
  "Carte de fête des mères",
  "La carte au trésor",
  "Plan du jour",
  "Plan du cours",
  "Pleine conscience",
  "Prise de conscience",
  "Conscience corporelle",
  "Devise du jour",
  "Galette des rois",
  "Les rois mages",
  "Échange de service",
  "Échange de classe",
  "Tri",
  "Tri d'étiquettes",
  "Trier des objets",
  "Objets trouvés",
  "Fabrication des cadeaux",
  "Fabrication du pain",
  "Anniversaire de Mathis",
  "Anniversaire de Mathilde",
  "Anniversaire de Mathéo",
  "Espace jeux",
  "Prêt de livres",
  "Livre d'or",
  "Fabriquer un livre",
  "Anniversaire de Mathieu",
  "Mathis lit",
  "Espace de jeux",
];

/** Le dessin attendu pour les intitulés courants ; ceux de « etoile » ne disent aucune matière. */
const DESSINS_ATTENDUS = {
  francais: ["Français"],
  maths: ["Maths", "MHM", "Heuristique"],
  livre: ["Lecture", "Bilan de lecture"],
  plaisir: [
    "Lecture offerte",
    "Raconter une histoire",
    "Histoire du soir",
    "L'heure du conte",
    "Histoires",
    "Silence, on lit !",
  ],
  syllabe: ["Étude du son [ou]", "Le son ch", "Code", "Phonologie", "Combinatoire", "Déchiffrage"],
  fluence: ["Fluence", "Lecture à voix haute", "Lecture à haute voix"],
  comprehension: ["Compréhension", "Compréhension et vocabulaire", "Images séquentielles"],
  crayon: ["Écriture"],
  cursive: ["Écriture cursive", "Geste d'écriture", "Graphisme", "Geste graphique", "Entraînement graphique"],
  copie: ["Copie"],
  dictee: ["Dictée de mots", "Dictée et grammaire"],
  redaction: ["Production d'écrits", "Rédaction"],
  vocabulaire: ["Vocabulaire"],
  grammaire: ["Grammaire"],
  conjugaison: ["Conjugaison : le présent"],
  orthographe: ["Orthographe"],
  etudeLangue: ["Étude de la langue"],
  oral: ["Langage oral"],
  dire: ["Exposés", "Quoi de neuf ?"],
  poesie: ["Poésie"],
  bibliotheque: ["BCD", "Médiathèque"],
  calculMental: ["Calcul mental", "Tables d'addition"],
  nombres: ["Numération", "Frise numérique", "Lire et écrire les nombres", "Fleur des nombres"],
  calcul: ["Nombres et calcul", "Calcul"],
  problemes: ["Problèmes", "Résolution de problèmes", "Lecture d'énoncés de problèmes"],
  operations: ["Addition posée"],
  grandeurs: ["Grandeurs et mesures", "Mesures"],
  heure: ["Lire l'heure"],
  monnaie: ["La monnaie"],
  compas: ["Géométrie", "Maths : espace et géométrie", "Espace et géométrie"],
  solides: ["Les solides"],
  symetrie: ["Symétrie"],
  donnees: ["Lire un graphique", "Graphiques et tableaux"],
  temps: ["Le temps", "QLM le temps", "Temps qui passe"],
  espace: ["L'espace"],
  histoire: ["Histoire", "Histoire-géographie"],
  geographie: ["Géographie"],
  monde: ["Questionner le monde"],
  vie: ["Questionner le monde : le vivant", "Le vivant"],
  sciences: ["Sciences", "Sciences : l'eau", "Sciences et technologie"],
  matiere: ["La matière"],
  animaux: ["Les animaux"],
  vivant: ["Les plantes", "Sciences : les plantes et les animaux", "Jardinage"],
  corps: ["Le corps humain"],
  ordinateur: ["Informatique"],
  programmation: ["Codage"],
  emc: ["EMC"],
  debat: ["Conseil d'élèves", "Bilan de la journée"],
  ensemble: ["Vivre ensemble"],
  route: ["Code de la route"],
  evar: ["EVAR"],
  ballon: ["EPS", "Motricité"],
  natation: ["Piscine"],
  course: ["Athlétisme", "EPS : course d'endurance"],
  orientation: ["Course d'orientation"],
  danse: ["Danse"],
  equipe: ["Jeux collectifs", "Sport : handball"],
  velo: ["Vélo"],
  anglais: ["Anglais", "Chant en anglais", "Anglais et EPS"],
  allemand: ["Allemand"],
  langues: ["LVE", "Langue des signes"],
  palette: ["Arts plastiques", "Arts visuels"],
  dessin: ["Dessin"],
  note: ["Musique"],
  chant: ["Chorale", "Chant"],
  alimentation: ["Équilibre alimentaire"],
  ecoute: ["Écoute musicale", "Écoute d'une œuvre", "Paysage sonore"],
  rituels: ["Accueil et rituels", "Accueil", "Rituel : météo", "Temps d'accueil"],
  date: ["Date et calendrier"],
  toboggan: ["Récréation"],
  lune: ["Sieste"],
  repas: ["Pause de midi"],
  oeuvre: ["Histoire des arts", "Histoire de l'art"],
  theatre: ["Théâtre"],
  fractions: ["Mathématiques : les fractions"],
  frise: ["Frise chronologique"],
  france: ["La France", "La carte de France"],
  arbre: ["Écologie"],
  etoile: [
    "APC",
    "Autonomie",
    "Temps calme",
    "Devoirs",
    "Ateliers",
    "Emploi du temps",
    "Lettre aux parents",
    "Photo de classe",
  ],
};

/** Une classe de CE1 en 2026-2027 : « Questionner le monde » y est encore au programme (le CP : matieres-des-programmes.test.js). */
Store.memoire.eleves = { liste: [], niveaux: ["CE1"] };

bloc("emploi du temps : chaque intitulé courant va dans sa matière", () => {
  const erreurs = Object.entries(INTITULES).flatMap(([matiere, titres]) =>
    titres
      .map(titre => [titre, devinerType(titre)])
      .filter(([, devinee]) => devinee !== matiere)
      .map(([titre, devinee]) => `${titre} : ${devinee} au lieu de ${matiere}`)
  );
  egal(erreurs, []);
});
bloc("emploi du temps : une matière ne se devine pas au milieu d'un mot (« départ » n'est pas de l'art)", () => {
  egal(
    SANS_MATIERE.filter(titre => devinerType(titre) !== "rituel"),
    []
  );
});
bloc("emploi du temps : « Après-midi » n'est pas une pause", () => {
  egal(devinerType("Sport de l'après-midi"), "eps");
  egal(reconnaitreLaMatiere("Pause de midi"), { type: "pause", dessin: "repas" });
});
bloc("pictogramme : chaque intitulé courant a le dessin le plus précis de sa matière", () => {
  const erreurs = Object.entries(DESSINS_ATTENDUS).flatMap(([attendu, titres]) =>
    titres
      .map(titre => [titre, pictogrammeDuCreneau({ titre, type: devinerType(titre) })])
      .filter(([, obtenu]) => obtenu !== "matiere-" + attendu)
      .map(([titre, obtenu]) => `${titre} : ${obtenu} au lieu de ${attendu}`)
  );
  egal(erreurs, []);
});
bloc("pictogramme : chaque intitulé des programmes a le sien, dans sa matière", () => {
  const erreurs = Object.entries(INTITULES_DES_PROGRAMMES).flatMap(([type, dessins]) =>
    Object.entries(dessins).flatMap(([dessin, intitules]) =>
      intitules.filter(intitule => {
        const obtenu = reconnaitreLaMatiere(intitule);
        return !DESSINS_DES_MATIERES[dessin] || obtenu?.type !== type || obtenu.dessin !== dessin;
      })
    )
  );
  egal(erreurs, []);
});
bloc("pictogramme : tout nom de l'arbre et des types de base a son dessin, et aucun dessin ne sert à rien", () => {
  const cites = ARBRE_DES_MATIERES.flatMap(matiere => [
      matiere,
      ...matiere.domaines.flatMap(domaine => [domaine, ...(domaine.sousDomaines ?? [])]),
    ]).flatMap(({ dessin }) => dessin ?? []),
    dessins = Object.keys(DESSINS_DES_MATIERES);
  egal(
    cites.filter(dessin => !dessins.includes(dessin)),
    []
  );
  egal(
    dessins.filter(dessin => dessin !== "etoile" && !cites.includes(dessin)),
    []
  );
  egal(
    Object.values(TYPES_BASE).filter(({ icone, iconeDAvant: ancienne }) => !ICONES[icone] || !ICONES[ancienne]),
    []
  );
});
bloc("pictogramme : la matière choisie à la main commande, le titre n'y choisit qu'un domaine", () => {
  const picto = (titre, type, reste = {}) => pictogrammeDuCreneau({ titre, type, ...reste });
  egal(picto("Dictée", "francais"), "matiere-dictee");
  egal(picto("Dictée", "anglais"), "matiere-langues", "rien d'anglais dans ce titre : le dessin de la matière");
  egal(picto("Les plantes", "francais"), "matiere-francais");
  egal(picto("Dictée", "rituel"), "matiere-dictee", "« Rituel », faute de mieux : le dessin du titre");
  egal(picto("Dictée", "rituel", { modifType: true }), "matiere-rituels", "« Rituel » choisi à la main");
  egal(picto("Projet", "rituel"), "matiere-etoile");
  egal(pictogrammeDuCreneau(null), "matiere-etoile");
  Store.memoire.edt = {
    types: {
      "x-chorale": { nom: "Chorale", icone: "ecole" },
      "x-histoire": { nom: "Histoire et géographie", icone: "globe" },
    },
  };
  egal(picto("Chorale de l'école", "x-chorale"), "ecole", "matière créée : son icône");
  egal(picto("Dictée", "x-chorale"), "ecole");
  egal(picto("Le temps : la semaine", "x-histoire"), "matiere-temps", "le domaine que dit le titre");
  egal(
    picto("Le temps : la semaine", "x-histoire", { icone: "globe" }),
    "matiere-temps",
    "icône enregistrée autrefois"
  );
  Store.memoire.edt = { types: { maths: { nom: "Maths", icone: "cible" } } };
  egal(picto("Maths", "maths"), "cible", "l'icône d'une matière de base, changée dans le classeur Excel");
  egal(picto("Géométrie", "maths"), "matiere-compas");
  Store.memoire.edt = {};
});
bloc("pictogramme : un ancien emploi du temps profite des nouveaux, sauf là où l'icône a été choisie", () => {
  const ancien = (titre, type, icone, reste = {}) => pictogrammeDuCreneau({ titre, type, icone, ...reste });
  egal(ancien("Dictée", "francais", "ardoise"), "matiere-dictee", "icône devinée autrefois");
  egal(ancien("Dictée", "francais", "livre", { modifType: true }), "matiere-dictee", "icône générale de la matière");
  egal(ancien("Projet", "rituel", "etoile"), "matiere-etoile");
  egal(ancien("Projet", "rituel", "calendrier", { modifType: true }), "matiere-rituels");
  egal(ancien("Dictée", "francais", "coeur"), "coeur", "venue d'Excel : un choix, gardé");
  egal(ancien("Dictée", "francais", "matiere-poesie"), "matiere-poesie");
  egal(ancien("Dictée", "francais", "inconnue"), "matiere-dictee", "inconnue de cette version : l'automatique");
  /* tout ce que l'ancienne règle donnait se reconnaît, pour chaque intitulé courant */
  const pris = Object.values(INTITULES)
    .flat()
    .map(titre => ({ titre, ...iconeDAvant(titre) }))
    .filter(pictogrammeChoisi);
  egal(pris, []);
});
bloc("pictogramme choisi à la main : il reste si le titre ou la matière change, « Automatique » l'efface", () => {
  const activite = { titre: "Dictée", type: "francais", icone: "ardoise" };
  changerLaMatiere(activite, { titre: "Piscine", type: "eps" });
  egal(activite, { titre: "Piscine", type: "eps" }, "une icône devinée ne suit pas le nouveau titre");
  const choisie = { titre: "Dictée", type: "francais", icone: "ardoise" };
  changerLaMatiere(choisie, { type: "maths", modifType: true });
  egal(pictogrammeDuCreneau(choisie), "matiere-maths", "ni la nouvelle matière choisie à la main");
  poserLePictogramme(activite, "matiere-velo");
  changerLaMatiere(activite, { titre: "Mesures", type: "maths", modifType: true });
  egal(pictogrammeDuCreneau(activite), "matiere-velo");
  poserLePictogramme(activite, "");
  egal(activite, { titre: "Mesures", type: "maths", modifType: true }, "rien d'automatique ne s'enregistre");
});
bloc("pictogramme de la semaine B : le sien, jamais celui choisi pour la semaine A", () => {
  const creneau = {
    titre: "Dictée",
    type: "francais",
    icone: "matiere-poesie",
    modifType: true,
    enSemaineB: { titre: "Projet", type: "rituel" },
  };
  egal(pictogrammeDuCreneau(contenuAB(creneau, "A")), "matiere-poesie");
  egal(pictogrammeDuCreneau(contenuAB(creneau, "B")), "matiere-etoile");
  creneau.enSemaineB.icone = "bus";
  egal(pictogrammeDuCreneau(contenuAB(creneau, "B")), "bus");
});
