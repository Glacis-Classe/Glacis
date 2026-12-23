/* Les bulles du « ? » des rituels (harmonisation du 28 novembre 2026 ; charte § 14, article 7) : une bulle
   numérotée sur les commandes qui demandent une explication, une phrase chacune, à la place des phrases grises sous l'outil.
   Les icônes de la rangée du bas disent leur nom au survol : elles n'ont pas de bulle, pour que les bulles ne se
   recouvrent pas (AideBulles ignore une commande absente de l'écran).
   Couche : fonctions (rituels/).
   Données : aucune.
   Accroches : aucune. */

// ce qui est commun aux rituels : le niveau, le palier, l'action principale
const COMMUN = [
  { sur: "[data-valeur-option]", texte: "Le niveau des élèves : les contenus du rituel s'adaptent." },
  { sur: ".rituelPalier", texte: "La différenciation : avec aide, en autonomie ou pour approfondir." },
];
const CARTES = [
  { sur: ".rituelCartesGrille", texte: "Touche une carte pour retourner sa réponse." },
  { sur: "#rcSuiv", texte: "La réponse suivante : Espace ou la flèche droite. La flèche gauche cache la dernière." },
];
/** Les bulles d'aide de chaque rituel. @type {Record<string, {sur: string, texte: string}[]>} */
const BULLES = {
  calcul: [...COMMUN, ...CARTES],
  nombre: [
    ...COMMUN,
    { sur: "#reVue", texte: "Les mêmes questions en cartes, ou à retrouver sur les pétales d'une fleur." },
    ...CARTES,
  ],
  fleur: [
    ...COMMUN,
    { sur: ".fleurPetaleBouton", texte: "Touche un pétale pour le retourner." },
    { sur: "#coeurDeLaFleurFiche", texte: "Le nombre au cœur de la fleur ; caché, il se retrouve grâce aux pétales." },
    { sur: "#flSuiv", texte: "Le pétale suivant : Espace ou la flèche droite." },
  ],
  flash: [
    ...COMMUN,
    { sur: "#flashDureeAffichage", texte: "Le temps pendant lequel la carte reste visible, avant de se cacher." },
    { sur: "#flSuiv", texte: "La carte suivante. Après la dernière, le corrigé de la série s'affiche." },
  ],
  lecture: [
    ...COMMUN,
    { sur: "#lectureFlashListe", texte: "La liste des mots à lire : tu peux la modifier." },
    {
      sur: "#lfS",
      texte:
        "Le mot suivant : il reste affiché un instant, puis se cache. La classe lit à voix haute, en chœur ou un élève.",
    },
    {
      sur: "#lectureFlashChrono",
      texte:
        "Toute la liste en lignes de couleurs, avec un minuteur : un clic sur le dernier mot lu donne le nombre de mots lus.",
    },
  ],
  mot: [
    ...COMMUN,
    { sur: "#motDuJourChamp", texte: "Le mot et la phrase du jour, à écrire ici." },
    { sur: "#motVerifier", texte: "Vérifie le mot et la phrase à partir des sons étudiés en classe." },
    {
      sur: "#motMinuteurCopie",
      texte: "Lance le minuteur de copie : le mot et la phrase restent affichés pendant ce temps.",
    },
  ],
  pb: [
    ...COMMUN,
    {
      sur: "#problemeEtapesZone",
      texte: "Dévoile les aides une à une : comprendre la situation, la représentation, puis la correction.",
    },
    { sur: "#pbSuiv", texte: "Un nouveau problème du même type." },
  ],
};

/** Les bulles d'aide de l'onglet affiché.
 *  @param {string} onglet identifiant du rituel (calcul, flash, nombre, lecture, mot, pb)
 *  @param {string} [vue] vaut « fleur » pour la fleur de l'onglet « nombre »
 *  @returns {{sur: string, texte: string}[]} */
function bullesRituel(onglet, vue) {
  return BULLES[onglet === "nombre" && vue === "fleur" ? "fleur" : onglet] || COMMUN;
}

export { bullesRituel };
