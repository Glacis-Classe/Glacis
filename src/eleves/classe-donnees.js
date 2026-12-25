/* Élèves de la classe, les données : ce que chaque geste du panneau (classe.js) change dans la liste des élèves.
   Couche : calculs (eleves/). Emploie eleves-et-appel.js (les dates d'un élève) et prenoms-suivis.js (remplacer un prénom).
   Données : n'écrit rien ; chaque fonction change la copie qu'on lui donne, que Classe.modifier enregistre.
   Accroches : aucune.
   Pourquoi ainsi : à part, ces règles se testent sans ouvrir le panneau. */
import { texteDeRecherche } from "../coeur/temps.js";
import { inscription } from "./eleves-et-appel.js";
import { clesRemplacees, prenomsRemplaces } from "./prenoms-suivis.js";

/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */

/** Un prénom nettoyé : espaces au début et à la fin retirés, espaces multiples ramenés à un seul.
 *  @param {string|null|undefined} texte @returns {string} */
const prenomNettoye = texte =>
  String(texte || "")
    .trim()
    .replace(/\s+/g, " ");
/** Les prénoms d'un texte collé (un par ligne, séparés aussi par « ; » ou une tabulation) : nettoyés, sans doublon
 *  (accents et majuscules ne comptent pas), les lignes vides écartées.
 *  @param {string} texte @returns {string[]} */
function prenomsDuTexteColle(texte) {
  /** @type {Set<string>} */
  const vus = new Set();
  return texte
    .split(/\r?\n|;|\t/)
    .map(prenomNettoye)
    .filter(nom => nom && !vus.has(texteDeRecherche(nom)) && vus.add(texteDeRecherche(nom)));
}
/** Une date d'entrée ou de sortie écrite dans les données des élèves (modifiées en place) ; une sortie effacée retire la
 *  date, une entrée effacée est gardée telle quelle.
 *  @param {DonneesDesEleves} donnees les données des élèves @param {string} nom @param {"entree"|"sortie"} champ @param {string} valeur */
function dateEcrite(donnees, nom, champ, valeur) {
  donnees.dates ||= {};
  donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}) };
  if (valeur) donnees.dates[nom][champ] = valeur;
  else if (champ === "sortie") delete donnees.dates[nom].sortie;
}
/** Un prénom changé dans les données des élèves (modifiées en place) : liste, hors tirage, anciens, dates et niveau. Un
 *  élève qui a déjà une date ou un niveau sous son nouveau prénom les garde.
 *  @param {DonneesDesEleves} donnees @param {string} ancien @param {string} nouveau */
function prenomChange(donnees, ancien, nouveau) {
  const remplacer = (/** @type {string} */ prenom) => (prenom === ancien ? nouveau : prenom);
  donnees.liste = prenomsRemplaces(donnees.liste, remplacer);
  donnees.horsTirage = prenomsRemplaces(donnees.horsTirage || [], remplacer);
  donnees.anciens = prenomsRemplaces(donnees.anciens || [], remplacer);
  if (donnees.dates) donnees.dates = clesRemplacees(donnees.dates, remplacer);
  if (donnees.niveau) donnees.niveau = clesRemplacees(donnees.niveau, remplacer);
}
/** Un élève retiré de la classe dans les données des élèves (modifiées en place) : il devient « ancien élève », avec
 *  sa date de sortie.
 *  @param {DonneesDesEleves} donnees @param {string} nom @param {string} sortie dernier jour dans la classe, AAAA-MM-JJ */
function eleveRetire(donnees, nom, sortie) {
  donnees.liste = donnees.liste.filter(eleve => eleve !== nom);
  donnees.horsTirage = (donnees.horsTirage || []).filter(eleve => eleve !== nom);
  donnees.anciens = [...new Set([...(donnees.anciens || []), nom])];
  donnees.dates ||= {};
  donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}), sortie };
}
/** Un ancien élève effacé des données des élèves (modifiées en place) : son prénom, encore écrit dans les jours passés,
 *  est noté « oublié » pour ne plus être proposé dans les prénoms à rattacher.
 *  @param {DonneesDesEleves} donnees @param {string} nom */
function prenomOublie(donnees, nom) {
  donnees.anciens = (donnees.anciens || []).filter(eleve => eleve !== nom);
  donnees.oublies = [...new Set([...(donnees.oublies || []), nom])];
  if (donnees.dates) delete donnees.dates[nom];
}
/** Toute la liste des élèves remplacée dans les données (modifiées en place) : ceux qui manquent à la nouvelle liste
 *  deviennent anciens élèves, sortis aujourd'hui ; les nouveaux entrent aujourd'hui (et ne sont plus anciens).
 *  @param {DonneesDesEleves} donnees @param {string[]} nouvelleListe @param {string} aujourdhui AAAA-MM-JJ */
function listeRemplacee(donnees, nouvelleListe, aujourdhui) {
  const avant = donnees.liste;
  donnees.dates ||= {};
  for (const nom of avant.filter(eleve => !nouvelleListe.includes(eleve))) {
    donnees.anciens = [...new Set([...(donnees.anciens || []), nom])];
    donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}), sortie: aujourdhui };
  }
  for (const nom of nouvelleListe.filter(eleve => !avant.includes(eleve))) {
    donnees.anciens = (donnees.anciens || []).filter(eleve => eleve !== nom);
    donnees.dates[nom] = { entree: aujourdhui };
  }
  donnees.liste = nouvelleListe;
  donnees.oublies = (donnees.oublies || []).filter(eleve => !nouvelleListe.includes(eleve));
  donnees.horsTirage = (donnees.horsTirage || []).filter(eleve => nouvelleListe.includes(eleve));
}

export { prenomNettoye, prenomsDuTexteColle, dateEcrite, prenomChange, eleveRetire, prenomOublie, listeRemplacee };
