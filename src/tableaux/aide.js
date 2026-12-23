/* Les bulles du « ? » des Tableaux (harmonisation du 28 novembre 2026 ; charte § 14, article 7) : une bulle
   numérotée sur chaque commande de la ligne d'options du tableau affiché, sur ↶ ↷ et la corbeille, et sur la languette
   du dock, une phrase chacune. Les commandes sont cherchées dans toute la page (le dock vit hors de la vue) ;
   AideBulles ignore une commande absente de l'écran.
   Couche : fonctions (tableaux/).
   Données : aucune.
   Accroches : aucune. */

const COMMUN_BAS = [
  ["#tableauPageDroite", "↶ ↷ annulent ou rétablissent le dernier geste ; la corbeille efface tout ce tableau."],
  ["#languetteDuDock", "Les outils du tableau : tire la languette pour les ouvrir."],
];

/** @type {Record<string, [string, string][]>} */
const BULLES = {
  blanc: [
    [
      "#vueDesTableaux [data-valeur-option]",
      "Le niveau des élèves : les textes et les bulles s'écrivent en bâtons au CP, en cursive ensuite.",
    ],
    ["#tableauxReglureBlanc", "Les lignes du fond : Seyès, lignes simples, petits carreaux ou uni."],
    ["#acTxt", "Écrire un texte au clavier, en écriture scolaire."],
    ["#acEti", "Créer des étiquettes à déplacer : mots, syllabes, nombres."],
    ["#acImg", "Poser une image, ou une page de PDF, sur le tableau."],
  ],
  lignes: [
    [
      "#vueDesTableaux [data-support-format]",
      "Le support : le tableau entier, une page de cahier A5 ou une feuille A4.",
    ],
    ["#tableauxReglure", "La réglure : Seyès (trois interlignes au choix), lignes simples, carreaux ou uni."],
    ["#tableauxTailleLignes", "La taille des lignes sur le tableau."],
    ["#tableauxMarge", "La marge rouge, à gauche."],
    ["#vueDesTableaux [data-valeur-option]", "Le niveau des élèves : bâtons au CP, cursive ensuite."],
    ["#acImg", "Poser une image, ou une page de PDF, sur les lignes."],
  ],
  maths: [
    ["#vueDesTableaux [data-niv]", "Le niveau (CP, CE1, CE2) règle le nombre de rangs affichés."],
    ["#vueDesTableaux [data-aff]", "Ce qui s'affiche : le tableau de numération, la bande numérique, ou les deux."],
    ["#boutonReglagesNumeration", "Les réglages de la bande, de la sélection, du retour d'outil et du clavier."],
    ["#boutonAspectNumeration", "La représentation : formes et couleurs du matériel."],
    ["#vueDesTableaux [data-rang-numeration]", "Le nombre : touche + ou − sur chaque rang, ou tape-le au clavier."],
    ["#acCache", "Masque le nombre pour que les élèves le cherchent d'abord ; un second clic le montre."],
    ["#acMyst", "Mystère : un nombre au hasard, caché, à trouver."],
  ],
  ops: [
    ["#vueDesTableaux [data-nbo]", "Le nombre d'opérations posées en même temps (1 à 4)."],
    ["#operationPoseeType", "Le type d'opération : addition, soustraction, multiplication ou division."],
    ["#operationPoseePoser", "Pose l'opération avec les deux nombres écrits."],
    ["#operationPoseeHasard", "Au hasard : deux nombres tirés selon les chiffres et les décimales choisis."],
    ["#operationPoseeExplications", "Les explications : la méthode, étape par étape."],
    [
      "#acPoS",
      "Étape suivante (Espace) : la flèche précédente revient en arrière ; « Tout » montre l'opération entière.",
    ],
    ["#acPoV", "Vérifie les cases remplies par les élèves."],
  ],
  geometrie: [
    ["#geometrieQuadrillage", "Montre ou cache le quadrillage."],
    [
      "#geometrieAimant",
      "Les instruments se calent sur le quadrillage ; l'équerre se colle aussi contre la règle, ou contre une droite" +
        " ou un segment tracé, et glisse le long. Un instrument se prend n'importe où pour le déplacer ; un clic le" +
        " sélectionne ; glisser dans le vide sélectionne une zone.",
    ],
    [
      "#geometrieTourner",
      "Tourne l'instrument choisi, par pas de 15 degrés. À la main : un rond de côté, même crayon en main.",
    ],
    ["#geometrieSupprimer", "Retire l'instrument choisi (ou la touche Suppr)."],
  ],
  lecture: [
    ["#vueDesTableaux [data-lecture-mode]", "Syllabes écrites, ou syllabes orales (celles que l'on entend)."],
    ["#lectureCouleurs", "Les couleurs des syllabes : deux, trois, ou aucune."],
    ["#lecturePolice", "L'écriture du texte : script, cursive ou capitales."],
    ["#lectureTaille", "La taille du texte et l'interligne."],
    ["#acLOuv", "Ouvrir un document Word, LibreOffice, PDF ou texte."],
    ["#acLTxt", "Taper ou coller un texte."],
    ["#acLCor", "La liste des mots dont tu as corrigé le découpage (double-clic sur un mot pour le corriger)."],
  ],
};

/** Les bulles à poser sur le tableau affiché.
 *  @param {string} type « blanc », « lignes », « maths », « ops », « geometrie » ou « lecture »
 *  @returns {{sur: HTMLElement, texte: string}[]} */
function bullesTableau(type) {
  return [...(BULLES[type] || []), ...COMMUN_BAS].flatMap(([selection, texte]) => {
    const sur = document.querySelector(selection);
    return sur ? [{ sur, texte }] : [];
  });
}

export { bullesTableau };
