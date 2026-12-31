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
import { ajouterJours, CAL_DEFAUT, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";

/** Les données des élèves (reglages/eleves.json) : la liste dans l'ordre de l'appel, les « hors tirage », les niveaux de la
 *  classe et de chaque élève, les dates d'entrée et de sortie, les élèves partis, les prénoms oubliés (des données d'un
 *  élève effacé, qu'on ne propose plus de rattacher à un autre).
 *  @typedef {{liste: string[], horsTirage?: string[], niveaux?: string[], niveau?: Object<string, string>,
 *    dates?: Object<string, {entree?: string, sortie?: string|null}>, anciens?: string[], oublies?: string[]}} DonneesDesEleves */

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
/** Vrai si ce prénom est celui d'un élève de la classe, ou parti ; faux une fois l'élève effacé.
 * @param {string} prenom */
const estUnEleve = prenom => eleves().includes(prenom) || anciens().includes(prenom);
/** Comme estUnEleve, et le dit quand c'est non. À demander avant d'écrire une donnée neuve pour un prénom lu à l'écran :
 *  l'élève a pu être effacé depuis que l'écran est dessiné, ici ou sur un autre poste.
 * @param {string} prenom @returns {boolean} */
function encoreUnEleve(prenom) {
  if (estUnEleve(prenom)) return true;
  toast("Rien n'est enregistré : cet élève n'est plus dans Glacis.", "warn");
  return false;
}
/** Les prénoms laissés de côté : encore écrits dans des données, ils ne sont plus à personne.
 * @returns {string[]} */
const oublies = () => Store.get("eleves").oublies || [];
/* niveaux : eleves.niveaux = ["CP"] ou ["CP","CE1"] ; eleves.niveau = {prénom: "CE1"} (par défaut : le premier niveau) */
/** Les niveaux que la classe peut accueillir, de la grande section au CM2. */
const NIVEAUX = ["GS", "CP", "CE1", "CE2", "CM1", "CM2"];
/** Les niveaux de la classe : « CP », ou plusieurs pour un cours double.
 * @returns {string[]} */
const niveauxClasse = () => {
  const niveauxReglage = Store.get("eleves").niveaux;
  return niveauxReglage?.length ? niveauxReglage : ["CP"];
};
/** La couleur de la pastille d'un niveau (classe de style à ajouter) : aucune pour le premier, une pour chacun des autres.
 * @param {string} niveau @returns {string} */
const marqueDuNiveau = niveau => ["", " n2", " n3"][niveauxClasse().indexOf(niveau)] ?? " n2";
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
const badgeDuNiveau = n => {
  if (!coursDouble()) return "";
  return html`<span class="pastilleNiveau${niveauDe(n) !== niveauxClasse()[0] ? " n2" : ""}">${niveauDe(n)}</span>`;
};
/** Garde les élèves d'un niveau.
 * @param {string[]} liste les prénoms
 * @param {?string} [niveau] un niveau ; vide ou « tous » : la liste entière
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
/** Le nom d'une demi-journée : « matin » ou « apm » (l'après-midi). @typedef {"matin"|"apm"} NomDeDemi */
/** Une demi-journée de l'appel : ses absents, et l'heure de sa validation (null tant qu'elle reste à valider).
 * @typedef {{absents: string[], valide: string|null}} DemiAppel */
/** L'appel d'un jour (section « appel » du fichier du jour) : le matin, l'après-midi s'il diffère, les retards de
 *  chaque demi-journée et le motif (et la note) de chaque absence.
 * @typedef {{matin: DemiAppel, apm?: DemiAppel|null, retards: {matin: string[], apm: string[]},
 *   motifs: Object<string, {motif: string, note?: string}>}} AppelDuJour */
/** Le fichier d'un jour (suivi/AAAA-MM-JJ.json) : sa date, puis une section par module (ecrireJour) : l'appel et les
 *  absents, le déroulé (journee/deroule.js), la cantine, les consignes du jour (journee/consignes-du-jour.js),
 *  les groupes tirés, les remplacements des métiers, le mot et la phrase des rituels, la venue d'un·e remplaçant·e et
 *  son message.
 * @typedef {{date: string, absents: string[], appel?: AppelDuJour,
 *   deroule?: import("../journee/deroule.js").SuiviDuJour, cantine?: import("./cantine.js").CantineDuJour,
 *   consignes?: import("../journee/consignes-du-jour.js").ConsignesDuJour,
 *   groupes?: import("./panneau-eleves.js").GroupesDuJour, remplacements?: Object<string, string>,
 *   rituel?: {mot?: string, phrase?: string}, remplacant?: boolean, messageRemplacant?: string}} FichierDuJour */
/** Le fichier du jour (suivi/AAAA-MM-JJ.json), avec sa liste d'absents.
 * @returns {FichierDuJour} */
function jour() {
  const k = Store.cleJour();
  const j = Store.get(k, { date: texteDeLaDate(maintenant()), absents: [] });
  if (!j.absents) j.absents = [];
  return j;
}
/** Écrit des sections du fichier d'un jour (suivi/AAAA-MM-JJ.json) ; en mode remplaçant, note que le jour a été tenu par
 *  un remplaçant (« remplacant ») dès son premier geste. Seul point d'écriture de ces fichiers. Chaque
 *  section n'est écrite que par un module, qui la nomme en clair : l'appel et les
 *  absents par eleves/appel.js, le déroulé par journee/deroule.js… (build/donnees.mjs ; liste : docs/reference/DONNEES.md).
 *  Le reste du jour est repris tel qu'il est ; pour un autre jour qu'aujourd'hui, l'appelant l'a lu avant (Store.lireCle).
 *  @param {object} sections { nom: valeur } ; une valeur undefined retire la section
 *  @param {Date} date le jour (aujourd'hui par défaut) */
function ecrireJour(sections, date = maintenant()) {
  const k = Store.cleJour(date);
  if (ModeRemplacant.actif() && k === Store.cleJour() && estDuRemplacant(sections)) marquerLeRemplacement();
  /** @type {FichierDuJour} */
  const j = structuredClone(
    texteDeLaDate(date) === texteDeLaDate(maintenant())
      ? jour()
      : Store.get(k, /** @type {FichierDuJour} */ ({ date: texteDeLaDate(date), absents: [] }))
  );
  for (const [section, valeur] of Object.entries(sections)) {
    if (valeur === undefined) delete (/** @type {Record<string, unknown>} */ (j)[section]);
    else /** @type {Record<string, unknown>} */ (j)[section] = valeur; // la section d'un autre module, recopiée
  }
  Store.set(k, j);
}
/** Le jour devient un jour de remplacement : marqué dans son fichier, et annoncé à l'enseignant pour son retour. */
function marquerLeRemplacement() {
  if (!jour().remplacant) ecrireJour({ remplacant: true });
  TravailRemplacant.noterLeJour();
}
/** Vrai si ces sections portent un geste du remplaçant (l'appel, une activité notée, son message…). Le pointeur que Glacis pose tout seul sur l'activité de l'horaire n'en est pas un.
 *  @param {Partial<FichierDuJour>} sections */
function estDuRemplacant(sections) {
  if (sections.deroule?.journal?.length) return true;
  return ["appel", "cantine", "consignes", "groupes", "messageRemplacant"].some(section => section in sections);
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
    appelDuJour = j.appel;
  if (!appelDuJour) return j.absents.filter(eleve => eleves().includes(eleve));
  // l'après-midi, l'appel de l'après-midi s'il est fait, sinon celui du matin
  const appel = demiCourante() === "apm" ? appelDuJour.apm || appelDuJour.matin : appelDuJour.matin;
  return appel.absents.filter(eleve => eleves().includes(eleve));
};
/* basculerAbsent(nom, demi) : dans eleves/appel.js (absences du matin et de l'après-midi) */

/** Une copie de l'appel du jour (`appelDe`) où l'élève passe d'absent à présent ou l'inverse pour la demi-journée
 *  « matin » ou « apm » ; sans appel de l'après-midi, il reprend celui du matin ; un absent n'est plus en retard.
 *  @param {AppelDuJour} appelJour @param {"matin"|"apm"} demi @param {string} nom le prénom @returns {AppelDuJour} */
function appelBascule(appelJour, demi, nom) {
  const suite = structuredClone(appelJour);
  if (demi === "apm" && !suite.apm) suite.apm = { absents: [...suite.matin.absents], valide: null };
  const demiJournee = /** @type {DemiAppel} */ (suite[demi]), // l'après-midi vient d'être créé s'il manquait
    rang = demiJournee.absents.indexOf(nom);
  if (rang >= 0) demiJournee.absents.splice(rang, 1);
  else {
    demiJournee.absents.push(nom);
    suite.retards[demi] = suite.retards[demi].filter(eleve => eleve !== nom);
  }
  return suite;
}
/** Le message à montrer si les dates (AAAA-MM-JJ) d'une absence prévue sont vides, passées, à l'envers ou sur plus
 *  d'un an, sinon null. @param {string} debut @param {string} fin @param {string} aujourdhui @returns {string|null} */
function erreurDesDatesPrevues(debut, fin, aujourdhui) {
  if (!debut || !fin || debut < aujourdhui || fin < debut || fin > texteDeLaDate(ajouterJours(dateDuTexte(debut), 366)))
    return "Choisissez des dates à partir d’aujourd’hui, dans l’ordre, sur un an au maximum.";
  return null;
}
/** Les jours de classe (AAAA-MM-JJ, bornes comprises) où l'élève est inscrit entre `debut` et `fin`.
 *  @param {string} nom le prénom @param {string} debut @param {string} fin @returns {string[]} */
function joursDeClasseDeLEleve(nom, debut, fin) {
  /** @type {string[]} */
  const dates = [];
  for (let date = dateDuTexte(debut); texteDeLaDate(date) <= fin; date = ajouterJours(date, 1))
    if (Calendrier.estEcole(date) && inscritLe(nom, texteDeLaDate(date))) dates.push(texteDeLaDate(date));
  return dates;
}
/** Une absence annoncée : l'élève, la demi-journée ou le jour, le motif.
 *  @typedef {{nom: string, demi: "matin"|"apm"|"jour", motif: string, note?: string}} AbsencePrevue */
/** Une copie de l'appel du jour avec l'absence prévue `{nom, demi, motif, note?}` : l'après-midi est d'abord figé
 *  (une absence du matin seul ne déborde pas), l'élève n'est plus en retard, l'appel est à valider de nouveau.
 *  @param {AppelDuJour} appelJour @param {AbsencePrevue} absence
 *  @returns {AppelDuJour} */
function appelAvecAbsencePrevue(appelJour, absence) {
  const suite = structuredClone(appelJour);
  suite.apm ||= { absents: [...suite.matin.absents], valide: null };
  /** @type {("matin"|"apm")[]} */
  const demis = absence.demi === "jour" ? ["matin", "apm"] : [absence.demi];
  for (const demiJournee of demis) {
    const demiAppel = /** @type {DemiAppel} */ (suite[demiJournee]); // l'après-midi existe : créé juste au-dessus
    if (!demiAppel.absents.includes(absence.nom)) demiAppel.absents.push(absence.nom);
    demiAppel.valide = null;
    suite.retards[demiJournee] = suite.retards[demiJournee].filter(eleve => eleve !== absence.nom);
  }
  suite.motifs[absence.nom] = {
    ...(suite.motifs[absence.nom] || {}),
    motif: absence.motif,
    ...(absence.note ? { note: absence.note } : {}),
  };
  return suite;
}
/** Le choix de départ de la fenêtre de correction pour une demi-journée : « abs », « ret » ou « ok ».
 *  @param {AppelDuJour} appelJour @param {string} nom le prénom @param {"matin"|"apm"} demiJournee
 *  @returns {"abs"|"ret"|"ok"} */
function choixDeLaDemi(appelJour, nom, demiJournee) {
  const demiAppel = demiJournee === "apm" ? appelJour.apm : appelJour.matin;
  if (demiAppel?.absents.includes(nom)) return "abs";
  return appelJour.retards[demiJournee].includes(nom) ? "ret" : "ok";
}
/** Une copie de l'appel du jour où l'élève est corrigé selon `choix` {matin, apm} (« abs », « ret », « ok ») ;
 *  l'après-midi n'est créé que si son choix change ; motif et note ne sont gardés que s'ils disent quelque chose.
 *  @param {AppelDuJour} appelJour @param {string} nom le prénom @param {{matin: string, apm: string}} choix
 *  @param {{futur?: boolean, motif: string, note?: string}} details vrai pour un jour à venir ; le motif et la note
 *  @returns {AppelDuJour} */
function appelCorrige(appelJour, nom, choix, { futur, motif, note }) {
  const suite = structuredClone(appelJour);
  for (const demiJournee of /** @type {("matin"|"apm")[]} */ (["matin", "apm"])) {
    if (demiJournee === "apm" && !suite.apm) {
      if (choix.apm === choixDeLaDemi(appelJour, nom, "apm")) continue;
      suite.apm = { absents: [...suite.matin.absents], valide: null };
    }
    const demiAppel = /** @type {DemiAppel} */ (suite[demiJournee]); // l'après-midi a été créé s'il en faut un
    if (futur) demiAppel.valide = null;
    demiAppel.absents = demiAppel.absents.filter(eleve => eleve !== nom);
    suite.retards[demiJournee] = suite.retards[demiJournee].filter(eleve => eleve !== nom);
    if (choix[demiJournee] === "abs") demiAppel.absents.push(nom);
    if (choix[demiJournee] === "ret") suite.retards[demiJournee].push(nom);
  }
  if (motif !== "Non précisé" || note) suite.motifs[nom] = { motif, ...(note ? { note } : {}) };
  else delete suite.motifs[nom];
  return suite;
}

export {
  eleves,
  horsTirage,
  rentree,
  anciens,
  estUnEleve,
  encoreUnEleve,
  oublies,
  NIVEAUX,
  niveauxClasse,
  marqueDuNiveau,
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
  appelBascule,
  erreurDesDatesPrevues,
  joursDeClasseDeLEleve,
  appelAvecAbsencePrevue,
  choixDeLaDemi,
  appelCorrige,
};
