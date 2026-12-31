/* Élèves de la classe, les données : ce que chaque geste du panneau (classe.js) change dans la liste des élèves.
   Couche : calculs (eleves/). Emploie eleves-et-appel.js (les dates d'un élève) et prenoms-suivis.js (remplacer un prénom).
   Données : n'écrit rien ; chaque fonction change la copie qu'on lui donne, que Classe.modifier enregistre.
   Accroches : aucune.
   Pourquoi ainsi : à part, ces règles se testent sans ouvrir le panneau. */
import { inscription } from "./eleves-et-appel.js";
import { clesRemplacees, prenomSimplifie, prenomsRemplaces } from "./prenoms-suivis.js";

/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */

/** Un prénom nettoyé : espaces au début et à la fin retirés, espaces multiples ramenés à un seul.
 *  @param {string|null|undefined} texte @returns {string} */
const prenomNettoye = texte =>
  String(texte || "")
    .trim()
    .replace(/\s+/g, " ");
/** Les prénoms d'un texte collé (un par ligne, séparés aussi par « ; » ou une tabulation) : nettoyés, les lignes vides écartées ;
 *  et ceux qui y sont écrits deux fois (accents et majuscules ne comptent pas) : deux élèves, peut-être, que Glacis confondrait.
 *  @param {string} texte @returns {{prenoms: string[], doublons: string[]}} */
function prenomsDuTexteColle(texte) {
  const lus = texte
      .split(/\r?\n|;|\t/)
      .map(prenomNettoye)
      .filter(Boolean),
    /** @type {Map<string, string>} */
    parNom = new Map(),
    doublons = new Set();
  for (const nom of lus) {
    const cherche = prenomSimplifie(nom),
      deja = parNom.get(cherche);
    if (deja) doublons.add(deja);
    else parNom.set(cherche, nom);
  }
  return { prenoms: [...parNom.values()], doublons: [...doublons] };
}
/** Un nouvel élève dans les données des élèves (modifiées en place). @param {DonneesDesEleves} donnees @param {string} nom
 *  @param {string} entree AAAA-MM-JJ */
function eleveAjoute(donnees, nom, entree) {
  donnees.liste.push(nom);
  donnees.oublies = (donnees.oublies || []).filter(eleve => eleve !== nom);
  donnees.dates ||= {};
  donnees.dates[nom] = { entree };
}
/** Un ancien élève de retour dans les données des élèves (modifiées en place) : il garde sa date d'entrée.
 *  @param {DonneesDesEleves} donnees @param {string} nom */
function eleveReintegre(donnees, nom) {
  if (!donnees.liste.includes(nom)) donnees.liste.push(nom);
  donnees.anciens = (donnees.anciens || []).filter(eleve => eleve !== nom);
  donnees.dates ||= {};
  donnees.dates[nom] = { entree: inscription(nom).entree };
}
/** Un élève dont un nouveau prend le prénom, dans les données des élèves (modifiées en place) : il reçoit un nom à part. Celui de la
 *  classe devient ancien élève ; un prénom sans élève reste laissé de côté.
 *  @param {DonneesDesEleves} donnees @param {string} nom @param {string} aPart son nom à part @param {string} jour AAAA-MM-JJ */
function eleveMisAPart(donnees, nom, aPart, jour) {
  if (donnees.liste.includes(nom)) eleveRetire(donnees, nom, jour);
  if (donnees.anciens?.includes(nom)) return prenomChange(donnees, nom, aPart);
  donnees.oublies = [...new Set([...(donnees.oublies || []).filter(eleve => eleve !== nom), aPart])];
  if (donnees.dates) delete donnees.dates[nom];
  if (donnees.niveau) delete donnees.niveau[nom];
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
 *  élève qui a déjà une date ou un niveau sous son nouveau prénom les garde ; un prénom laissé de côté puis rendu à un élève
 *  n'est plus à personne.
 *  @param {DonneesDesEleves} donnees @param {string} ancien @param {string} nouveau */
function prenomChange(donnees, ancien, nouveau) {
  const remplacer = (/** @type {string} */ prenom) => (prenom === ancien ? nouveau : prenom);
  donnees.liste = prenomsRemplaces(donnees.liste, remplacer);
  donnees.horsTirage = prenomsRemplaces(donnees.horsTirage || [], remplacer);
  donnees.anciens = prenomsRemplaces(donnees.anciens || [], remplacer);
  if (donnees.oublies) donnees.oublies = donnees.oublies.filter(prenom => prenom !== ancien);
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
/** Un prénom sans élève laissé de côté dans les données des élèves (modifiées en place) : écrit dans des données, il n'est plus
 *  proposé dans les prénoms à rattacher. @param {DonneesDesEleves} donnees @param {string} nom */
function prenomLaisseDeCote(donnees, nom) {
  donnees.oublies = [...new Set([...(donnees.oublies || []), nom])];
}
/** Un élève effacé des données des élèves (modifiées en place) : elles n'en gardent rien, pas même qu'il a été effacé.
 *  @param {DonneesDesEleves} donnees @param {string} nom */
function eleveEfface(donnees, nom) {
  const sansLui = (/** @type {string[]|undefined} */ liste) => liste?.filter(eleve => eleve !== nom);
  donnees.liste = donnees.liste.filter(eleve => eleve !== nom);
  if (donnees.horsTirage) donnees.horsTirage = sansLui(donnees.horsTirage);
  if (donnees.anciens) donnees.anciens = sansLui(donnees.anciens);
  if (donnees.oublies) donnees.oublies = sansLui(donnees.oublies);
  if (donnees.dates) delete donnees.dates[nom];
  if (donnees.niveau) delete donnees.niveau[nom];
}
/** Toute la liste des élèves remplacée dans les données (modifiées en place) : ceux qui manquent à la nouvelle liste
 *  deviennent anciens élèves, sortis aujourd'hui ; les nouveaux entrent aujourd'hui ; un ancien qui revient garde sa date d'entrée.
 *  @param {DonneesDesEleves} donnees @param {string[]} nouvelleListe @param {string} aujourdhui AAAA-MM-JJ */
function listeRemplacee(donnees, nouvelleListe, aujourdhui) {
  const avant = donnees.liste;
  donnees.dates ||= {};
  for (const nom of avant.filter(eleve => !nouvelleListe.includes(eleve))) {
    donnees.anciens = [...new Set([...(donnees.anciens || []), nom])];
    donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}), sortie: aujourdhui };
  }
  for (const nom of nouvelleListe.filter(eleve => !avant.includes(eleve)))
    if (donnees.anciens?.includes(nom)) eleveReintegre(donnees, nom);
    else donnees.dates[nom] = { entree: aujourdhui };
  donnees.liste = nouvelleListe;
  donnees.oublies = (donnees.oublies || []).filter(eleve => !nouvelleListe.includes(eleve));
  donnees.horsTirage = (donnees.horsTirage || []).filter(eleve => nouvelleListe.includes(eleve));
}

export {
  prenomNettoye,
  prenomsDuTexteColle,
  eleveAjoute,
  eleveReintegre,
  eleveMisAPart,
  dateEcrite,
  prenomChange,
  eleveRetire,
  prenomLaisseDeCote,
  eleveEfface,
  listeRemplacee,
};
