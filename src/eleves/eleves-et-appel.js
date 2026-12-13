/* Élèves et appel : la liste de la classe, ses niveaux, les dates d'entrée et de sortie, et le fichier du jour
   (absents).
   Couche : fonctions (eleves/). Emploie coeur/ (stockage, préférences, temps) et calendrier/ (la rentrée) ; employé
     par tout le dossier, l'en-tête, le tirage, la cantine et les résultats.
   Données : lit eleves (reglages/eleves.json : liste, hors tirage, niveaux, dates, anciens) ; lit et écrit le fichier
     du jour (suivi/AAAA-MM-JJ.json) par ecrireJour, seul point d'écriture de ces fichiers (une section par module :
     docs/reference/DONNEES.md).
   Accroches : aucun événement ; jour() lit la clé du jour (Store.cleJour), ecrireJour la réécrit en gardant les
     autres sections.
   Pourquoi ainsi : demiCourante (le matin jusqu'à 12 h 45) est ici et non dans appel.js : ce module de base ne dépend
     pas de l'écran d'appel. */
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { CAL_DEFAUT, Calendrier } from "../calendrier/calendrier.js";

/** La liste des élèves de la classe, dans l'ordre de l'appel.
 * @returns {string[]} */
const eleves = () => Store.get("eleves").liste || [];
/** Les élèves « hors tirage » : jamais tirés au hasard.
 * @returns {string[]} */
const horsTirage = () => Store.get("eleves").horsTirage || [];
/* inscriptions datées : eleves.dates = {prénom:{entree, sortie}} (sortie = dernier jour dans la classe), eleves.anciens = élèves partis */
/** Le premier jour de l'année scolaire (celui du calendrier, sinon le 1er septembre 2026).
 * @returns {string} date AAAA-MM-JJ */
const rentree = () => {
  try {
    return Calendrier.data().debut || CAL_DEFAUT.debut;
  } catch {
    return "2026-09-01";
  }
};
/** Les élèves partis en cours d'année (leurs fichiers de suivi gardent leur prénom).
 * @returns {string[]} */
const anciens = () => Store.get("eleves").anciens || [];
/* niveaux : eleves.niveaux = ["CP"] ou ["CP","CE1"] ; eleves.niveau = {prénom: "CE1"} (par défaut : le premier niveau) */
/** Les niveaux que la classe peut accueillir, de la grande section au CM2. */
const NIVEAUX = ["GS", "CP", "CE1", "CE2", "CM1", "CM2"];
/** Les niveaux de la classe : « CP », ou plusieurs pour un cours double.
 * @returns {string[]} */
const niveauxClasse = () => {
  const niveauxReglage = Store.get("eleves").niveaux;
  return niveauxReglage?.length ? niveauxReglage : ["CP"];
};
/* nom de la classe : celui des Réglages (Configuration de la classe), sinon ses niveaux (« CP », « CP-CE1 ») */
/** Le nom de la classe : celui des Réglages, sinon ses niveaux (« CP », « CP-CE1 »).
 * @returns {string} */
const nomClasse = () => String(Prefs.lire().classe || "").trim() || niveauxClasse().join("-");
/** Vrai si la classe a plusieurs niveaux.
 * @returns {boolean} */
const coursDouble = () => niveauxClasse().length > 1;
/** Le niveau d'un élève (le premier niveau de la classe par défaut).
 * @param {string} n le prénom
 * @returns {string} */
const niveauDe = n => {
  const niveau = Store.get("eleves").niveau?.[n];
  return niveauxClasse().includes(niveau) ? niveau : niveauxClasse()[0];
};
/** La pastille du niveau d'un élève (vide hors cours double).
 * @param {string} n le prénom
 * @returns {string} HTML */
const badgeDuNiveau = n =>
  coursDouble()
    ? `<span class="pastilleNiveau${niveauDe(n) !== niveauxClasse()[0] ? " n2" : ""}">${niveauDe(n)}</span>`
    : "";
/** Garde les élèves d'un niveau.
 * @param {string[]} liste les prénoms
 * @param {string} [niv] un niveau ; vide ou « tous » : la liste entière
 * @returns {string[]} */
const duNiveau = (liste, niveau) =>
  !niveau || niveau === "tous" ? liste : liste.filter(eleve => niveauDe(eleve) === niveau);
/** Les dates d'un élève dans la classe : entrée (la rentrée par défaut) et sortie (dernier jour, ou null).
 * @param {string} n le prénom
 * @returns {{entree: string, sortie: string|null}} */
function inscription(n) {
  const x = Store.get("eleves").dates?.[n] || {};
  return { entree: x.entree || rentree(), sortie: x.sortie || null };
}
/** Vrai si l'élève est dans la classe un jour donné.
 * @param {string} n le prénom
 * @param {string} k le jour (AAAA-MM-JJ)
 * @returns {boolean} */
function inscritLe(n, k) {
  const x = inscription(n);
  return k >= x.entree && (!x.sortie || k <= x.sortie);
}
/** Les élèves inscrits aujourd'hui.
 * @returns {string[]} */
const inscritsAuj = () => eleves().filter(eleve => inscritLe(eleve, texteDeLaDate(maintenant())));
/** Les élèves de la classe à un moment d'une période, anciens compris (historique, bilans).
 * @param {string} debut AAAA-MM-JJ
 * @param {string} fin AAAA-MM-JJ
 * @returns {string[]} */
function elevesEntre(debut, fin) {
  return [...eleves(), ...anciens().filter(eleve => !eleves().includes(eleve))].filter(eleve => {
    const x = inscription(eleve);
    return x.entree <= fin && (!x.sortie || x.sortie >= debut);
  });
}
/** Le fichier du jour (suivi/AAAA-MM-JJ.json), avec sa liste d'absents.
 * @returns {object} */
function jour() {
  const k = Store.cleJour();
  const j = Store.get(k, { date: texteDeLaDate(maintenant()), absents: [] });
  if (!j.absents) j.absents = [];
  return j;
}
/** Écrit des sections du fichier d'un jour (suivi/AAAA-MM-JJ.json) : seul point d'écriture de ces fichiers. Chaque
 *  section n'est écrite que par un module, qui la nomme en clair : l'appel et les
 *  absents par eleves/appel.js, le déroulé par journee/deroule.js… (build/donnees.mjs ; liste : docs/reference/DONNEES.md).
 *  Le reste du jour est repris tel qu'il est ; pour un autre jour qu'aujourd'hui, l'appelant l'a lu avant (Store.lireCle).
 *  @param {object} sections { nom: valeur } ; une valeur undefined retire la section
 *  @param {Date} date le jour (aujourd'hui par défaut) */
function ecrireJour(sections, date = maintenant()) {
  const k = Store.cleJour(date);
  const j = structuredClone(
    texteDeLaDate(date) === texteDeLaDate(maintenant())
      ? jour()
      : Store.get(k, { date: texteDeLaDate(date), absents: [] })
  );
  for (const [section, valeur] of Object.entries(sections)) {
    if (valeur === undefined) delete j[section];
    else j[section] = valeur;
  }
  Store.set(k, j);
}
/* la demi-journée en cours : le matin jusqu'à 12 h 45, l'après-midi ensuite (ici et non dans appel.js : l'heure ne dépend pas de l'appel) */
/** La demi-journée en cours : le matin jusqu'à 12 h 45, l'après-midi ensuite.
 * @returns {"matin"|"apm"} */
const demiCourante = () => {
  const instant = maintenant();
  return instant.getHours() * 60 + instant.getMinutes() < 12 * 60 + 45 ? "matin" : "apm";
};
/** Les absents de la demi-journée en cours, parmi les élèves de la classe.
 * @returns {string[]} */
const absents = () => {
  const j = jour(),
    appelDuJour = j.appel,
    demiJournee = demiCourante();
  return (
    appelDuJour ? (demiJournee === "apm" ? appelDuJour.apm || appelDuJour.matin : appelDuJour.matin).absents : j.absents
  ).filter(eleve => eleves().includes(eleve));
};
/* basculerAbsent(nom, demi) : dans eleves/appel.js (absences du matin et de l'après-midi) */

export {
  eleves,
  horsTirage,
  rentree,
  anciens,
  NIVEAUX,
  niveauxClasse,
  nomClasse,
  coursDouble,
  niveauDe,
  badgeDuNiveau,
  duNiveau,
  inscription,
  inscritLe,
  inscritsAuj,
  elevesEntre,
  jour,
  ecrireJour,
  demiCourante,
  absents,
};
