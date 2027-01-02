/* Les bulles du « ? » de Résultats (harmonisation, 28 novembre 2026 ; charte § 14, article 7) : une bulle
   numérotée sur chaque réglage de la ligne d'options de la vue affichée (saisie, appréciations, bilan), une phrase chacune.
   Couche : fonctions (resultats/).
   Données : aucune.
   Accroches : aucune. */

/** Les bulles d'aide de chaque vue de Résultats. @type {Record<string, {sur: string, texte: string}[]>} */
const BULLES = {
  saisie: [
    {
      sur: ".resultatsMode",
      texte:
        "Évaluer : une grille élèves × compétences. Organiser : la liste des compétences, discipline par discipline.",
    },
    { sur: "[data-per]", texte: "La période : toute l'année, ou une seule." },
    {
      sur: ".resultatsPourTous .resultatsEnteteEleve",
      texte:
        "Le bouton sous un titre remplit les cases vides de cette compétence. Les notes déjà posées et les absences ne" +
        " changent pas. La flèche de retour annule.",
    },
    {
      sur: "[data-observee]",
      texte: "En maternelle, un clic date une observation, avec une phrase si tu veux.",
    },
    {
      sur: "[data-seance]",
      texte: "Retient la séance faite aujourd'hui avec la classe. Un second clic change la date.",
    },
    {
      sur: "#resultatsDepuisProgramme",
      texte: "Ajoute des compétences depuis les programmes officiels, de la petite section au CM2.",
    },
    { sur: "#resultatsCompetenceLibre", texte: "Ajoute une compétence avec tes propres mots." },
  ],
  appr: [
    { sur: "[data-periode-appreciation]", texte: "La période du livret dont tu écris les appréciations." },
    {
      sur: "[data-mode-appreciation]",
      texte: "Par élève : toutes ses appréciations. Par discipline : toute la classe, une discipline à la fois.",
    },
    {
      sur: "[data-copier-ou-imprimer]",
      texte: "Copie le bilan de l'élève ou les appréciations de la classe, ou les imprime.",
    },
  ],
  bilan: [
    { sur: "[data-sous-vue-resultats]", texte: "La classe entière, un seul élève, ou une compétence à la fois." },
    { sur: "#resultatsSousOnglets [data-per]", texte: "La période : toute l'année, ou une seule." },
    { sur: "[data-note]", texte: "Une note facultative, sur 10 ou sur 20, calculée d'après les réussites." },
    { sur: "#resultatsImprimer", texte: "Imprime le bilan affiché." },
  ],
};

/** Les bulles à poser sur la vue de Résultats affichée.
 *  @param {string} vue « saisie », « appr » ou « bilan » @returns {{sur: string, texte: string}[]} */
function bullesResultats(vue) {
  return BULLES[vue] || [];
}

export { bullesResultats };
