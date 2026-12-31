/* Rituels : le filtre des textes mis en forme. Les calculs et les énoncés sont gardés en HTML et posés tels quels à l'écran ;
   seules les balises que Glacis y écrit lui-même passent, toute autre devient du texte.
   · filtrerMiseEnForme : les séries d'une séance lue dans un fichier (seances.js) ;
   · serieFiltree : une série gardée avec les réglages (RitMemo, garder-imprimer.js), relue à chaque usage.
   Couche : fonctions (rituels/). N'emploie aucun module : celui des séances et celui des séries gardées l'emploient tous deux.
   Données : rien lu ni écrit.
   Accroches : aucune.
   Pourquoi ainsi : un fichier du dossier de la classe peut venir d'ailleurs, comme une séance reçue d'un collègue. Le filtre
     compare des textes, sans analyser le HTML : une liste fermée de balises suffit, et rien n'est à deviner. */
/** @typedef {import("./seances-controles.js").ValeurLue} ValeurLue */
/** @typedef {import("./garder-imprimer.js").SerieGardee} SerieGardee */

/** Les classes que Glacis pose sur une balise d'un calcul ou d'un énoncé, et leur nom d'aujourd'hui : une séance
 *  enregistrée par une ancienne version porte encore l'ancien nom. @type {Map<string, string>} */
const CLASSES_DE_MISE_EN_FORME = new Map([
  ["rituelEquationTrou", "rituelEquationTrou"],
  ["eqT", "rituelEquationTrou"],
  ["problemeNombreGras", "problemeNombreGras"],
  ["pbN", "problemeNombreGras"],
]);
/** Une balise que Glacis écrit (<b>, <i>, avec au plus une classe, ou leur fermeture), sinon un « < » ou un « > ». */
const BALISE_OU_CHEVRON = /<([bi])(?: class=(["'])([\w-]+)\2)?>|<\/[bi]>|[<>]/g;

/** Un texte mis en forme venu d'un fichier, sans rien qui puisse agir : les balises de Glacis restent, tout autre « < »
 *  ou « > » s'affiche comme un signe. Un texte déjà filtré ressort identique. Une série gardée n'est pas contrôlée comme
 *  une séance : une liste ou un objet, à la place d'un texte, ne s'affiche pas. @param {ValeurLue} texte @returns {string} */
const texteFiltre = texte =>
  (typeof texte === "object" ? "" : String(texte ?? "")).replace(
    BALISE_OU_CHEVRON,
    (lue, balise, guillemet, classe) => {
      if (lue === "<") return "&lt;";
      if (lue === ">") return "&gt;";
      if (!classe) return lue;
      const classeConnue = CLASSES_DE_MISE_EN_FORME.get(classe);
      return classeConnue ? `<${balise} class=${guillemet}${classeConnue}${guillemet}>` : `<${balise}>`;
    }
  );
/** Vrai si une carte a de quoi être filtrée : l'exemple d'une série peut manquer. @param {ValeurLue} carte */
const estUneCarte = carte => !!carte && typeof carte === "object";
/** Filtre la question et la réponse d'une carte (une réponse en nombre reste un nombre). L'explication d'un calcul n'est
 *  pas filtrée ici : c'est un texte ordinaire, échappé à l'affichage (ritCarteCalcul). @param {ValeurLue} carte */
const filtrerCarte = carte => {
  carte.question = texteFiltre(carte.question);
  if (typeof carte.reponse !== "number") carte.reponse = texteFiltre(carte.reponse);
};
/** Filtre une carte de fluence : tous ses textes sont posés en HTML, l'explication comprise. @param {ValeurLue} carte */
const filtrerCarteDeFluence = carte => {
  filtrerCarte(carte);
  if (carte.explication) carte.explication = texteFiltre(carte.explication);
};
/** Filtre une série de calculs : ses cartes et son exemple. @param {ValeurLue} serie */
const filtrerCalculs = serie => [...serie.cartes, serie.exemple].filter(estUneCarte).forEach(filtrerCarte);
/** Filtre une série de fluence, une liste de cartes. @param {ValeurLue[]} cartes */
const filtrerFluence = cartes => cartes.filter(estUneCarte).forEach(filtrerCarteDeFluence);
/** Filtre l'énoncé d'un problème. @param {ValeurLue} probleme */
const filtrerProbleme = probleme => (probleme.texte = texteFiltre(probleme.texte));

/** Filtre, dans les séries d'une séance, les textes que l'écran pose en HTML : les calculs, la fluence et l'énoncé du
 *  problème. Les autres textes (nom, mots, aide…) sont échappés à l'affichage : ils restent tels quels.
 *  @param {Record<string, ValeurLue>} series */
function filtrerMiseEnForme({ calcul, fluence, pb: probleme }) {
  if (calcul) filtrerCalculs(calcul);
  if (fluence) filtrerFluence(fluence);
  if (probleme) filtrerProbleme(probleme);
}
/** Une copie d'une série gardée, ses textes mis en forme filtrés ; la série d'origine ne change pas. Ce que contiennent
 *  ses données dit quoi filtrer : la clé des plus anciennes ne nomme plus leur rituel. Un nombre ou des mots n'ont rien de
 *  mis en forme. @param {SerieGardee} serie @returns {SerieGardee} */
function serieFiltree(serie) {
  const copie = structuredClone(serie),
    donnees = copie.data;
  if (Array.isArray(donnees)) filtrerFluence(donnees);
  if (Array.isArray(donnees?.cartes)) filtrerCalculs(donnees);
  if (donnees?.texte !== undefined) filtrerProbleme(donnees);
  return copie;
}

export { filtrerMiseEnForme, serieFiltree };
