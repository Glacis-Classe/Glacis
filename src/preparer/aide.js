/* Les bulles du « ? » de Préparer (harmonisation du 28 novembre 2026 ; charte § 14, article 7) : une bulle
   numérotée sur les commandes qui demandent une explication, une phrase chacune, à la place des phrases grises sous la
   barre des outils et sous l'aperçu. Les icônes disent leur nom au survol ; les bulles ne sont posées que sur ce qui
   s'explique (AideBulles ignore une commande absente de l'écran).
   Couche : fonctions (preparer/).
   Données : aucune.
   Accroches : aucune. */

// ce qui est commun aux outils qui préparent une fiche : réglages à gauche, aperçu à droite, barre de sortie
const SORTIE = [
  { sur: ".editeurFormulaire", texte: "Les réglages de la fiche : l'aperçu se met à jour à chaque changement." },
  {
    sur: ".sortieCorr",
    texte: "Le corrigé : l'œil l'affiche dans l'aperçu, l'imprimante l'imprime, le PDF l'enregistre.",
  },
];
const IMPRIMER = (texte = "Imprime la fiche.") => ({ sur: ".editeurApercu [data-imprimer].actionPrincipale", texte });
const PDF = {
  sur: ".editeurApercu .boutonSortiePdf:not(.pdfC)",
  texte: "Enregistre la fiche en PDF, dans le dossier de ton choix, sans Internet.",
};
const TAILLE_REELLE = "Imprime à taille réelle (100 %), sans « ajuster à la page » : le lignage tombe juste.";

/** @type {Object<string, {sur: string, texte: string}[]>} */
const BULLES = {
  ecriture: [
    ...SORTIE,
    { sur: ".modeleZoneDeTravail", texte: "Des modèles à imprimer, découper et coller dans les cahiers." },
    IMPRIMER(TAILLE_REELLE),
    PDF,
  ],
  graphisme: [
    ...SORTIE,
    { sur: "#grHas", texte: "Une nouvelle série de frises, tirée au hasard, pour varier d'un jour à l'autre." },
    IMPRIMER(TAILLE_REELLE),
    PDF,
  ],
  conjugaison: [
    ...SORTIE,
    { sur: "#cgTir", texte: "Un nouveau tirage : d'autres phrases, avec les mêmes réglages." },
    IMPRIMER("Imprime la fiche des élèves."),
    PDF,
  ],
  horloges: [
    ...SORTIE,
    { sur: "#hgTir", texte: "Un nouveau tirage : d'autres heures, avec les mêmes réglages." },
    IMPRIMER("Imprime la fiche des élèves."),
    PDF,
  ],
  cartes: [
    ...SORTIE,
    {
      sur: ".modeleZoneDeTravail",
      texte: "Un clic sur la carte ajoute un repère (étoile) avec le nom de ton choix ; jusqu'à 12.",
    },
    IMPRIMER("Imprime la carte des élèves ; le corrigé est la tienne."),
    PDF,
  ],
  compteurs: [
    ...SORTIE,
    { sur: ".modeleZoneDeTravail", texte: "Des compteurs à imprimer pour manipuler et compter." },
    IMPRIMER(),
    PDF,
  ],
  plan: [
    { sur: "#planChoisir", texte: "Les plans de la classe : choisis-en un, ou crée-en un autre avec l'icône plus." },
    { sur: "#planPlacementAutomatique", texte: "Place les élèves en suivant les règles ci-dessous." },
    { sur: "#plImp", texte: "Imprime le plan ; l'icône voisine l'enregistre en PDF." },
  ],
  structure: [
    {
      sur: "#structureScenario",
      texte: "Les scénarios de rentrée : compare deux organisations, par exemple 8 ou 9 classes.",
    },
    { sur: "#structureAjouterClasse", texte: "Ajoute une classe à remplir niveau par niveau." },
    { sur: "#seImp", texte: "Imprime le tableau à présenter en conseil des maîtres." },
  ],
  fiches: [
    { sur: "#preparerOnglets", texte: "Les trois niveaux de la préparation : le jour, la semaine, l'emploi du temps." },
    { sur: "#nouvelleFichePreparation", texte: "Une fiche par séance : objectif, matériel, phases et consignes." },
    { sur: "#ficheRetourListe", texte: "Revenir à la liste de toutes les fiches." },
    IMPRIMER("Imprime la fiche de préparation."),
    PDF,
  ],
};
/** @type {Object<string, string>} */
const JOURNEE = {
  jour: "Ce que je prévois pour une date : ne vaut que pour ce jour.",
  semaine: "Ce qui est prévu pour chaque jour de la semaine.",
  type: "Le cadre qui se répète chaque semaine.",
};

/** Les bulles à poser sur l'écran de Préparer.
 *  @param {string} outil l'outil affiché (« journee », « horloges »…) @param {string} onglet l'onglet de Ma journée
 *  @returns {{sur: string, texte: string}[]} */
function bullesPreparer(outil, onglet) {
  if (outil !== "journee") return BULLES[outil] || [];
  if (onglet === "fiches") return BULLES.fiches;
  return [
    { sur: "#preparerOnglets", texte: JOURNEE[onglet] || JOURNEE.jour },
    { sur: "#preparerFiches", texte: "Les fiches de préparation : les écrire, les lier à une activité, les imprimer." },
    { sur: "#preparerWord", texte: "Crée le cahier journal Word de la semaine, déjà rempli." },
    { sur: "#journeeImportBouton", texte: "Lit un cahier journal Word (.docx) écrit ailleurs." },
  ];
}

export { bullesPreparer };
