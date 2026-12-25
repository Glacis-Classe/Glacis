/* Ce qu'on note des étapes d'une séance pendant la journée : cochées, ou faites avec l'enseignant alors qu'elles étaient
   prévues en autonomie (et l'inverse). La clé sous laquelle c'est gardé, le lire, le changer, et ce que les coches disent
   de la séance (l'étape en cours, les étapes qui restent).
   Couche : fonctions (journee/). N'emploie rien : employé par le déroulé, la carte « En ce moment », le menu pour noter
     et le report de ce qui reste (preparer/apres-classe-reports.js).
   Données : aucune en propre ; les coches (etapes) et les présences changées (presences) sont dans la section « deroule »
     du fichier du jour, écrite par le déroulé (Deroule.modifier).
   Accroches : aucune.
   Pourquoi ainsi : cocher une étape est un repère, jamais un statut : les coches ne passent donc pas par le bilan. Rangées
     par identifiant d'activité, elles la suivent quand la journée change. */

/** @typedef {import("./lecture-seance.js").EtapeDeSeance} EtapeDeSeance */
/** Les étapes cochées d'une journée : pour chaque activité, leurs rangs (0 : la première), dans l'ordre.
 *  @typedef {Object<string, number[]>} EtapesDuJour */
/** Avec qui se font les étapes changées en classe, ce jour seulement : pour chaque activité, par rang (vrai : avec
 *  l'enseignant). @typedef {Object<string, Object<string, boolean>>} PresencesDuJour */

/** Où sont gardées les coches d'une activité : son identifiant (son rang si elle n'en a pas), et le niveau quand une même
 *  activité prévoit un travail à part pour lui. @param {{id?: string}} creneau @param {number} rang @param {string} [niveau] */
const cleDesEtapes = (creneau, rang, niveau) => `${creneau.id || rang}${niveau ? `/${niveau}` : ""}`;

/** Les étapes cochées d'une activité, par leur rang. @param {{etapes?: EtapesDuJour}|null|undefined} suivi le déroulé du jour
 *  @param {string} cle celle de cleDesEtapes @returns {number[]} */
const etapesCochees = (suivi, cle) => suivi?.etapes?.[cle] ?? [];

/** Coche une étape, ou la décoche. @param {{etapes?: EtapesDuJour}} suivi le déroulé du jour, modifié
 *  @param {string} cle @param {number} rangDeLEtape */
function basculerEtape(suivi, cle, rangDeLEtape) {
  const avant = etapesCochees(suivi, cle),
    apres = avant.includes(rangDeLEtape)
      ? avant.filter(rang => rang !== rangDeLEtape)
      : [...avant, rangDeLEtape].sort((premier, second) => premier - second);
  suivi.etapes = { ...suivi.etapes, [cle]: apres };
  if (!apres.length) delete suivi.etapes[cle];
}

/** Coche plusieurs étapes d'un coup ; celles qui l'étaient déjà le restent. @param {{etapes?: EtapesDuJour}} suivi le
 *  déroulé du jour, modifié @param {string} cle @param {number[]} rangs */
function cocherLesEtapes(suivi, cle, rangs) {
  for (const rang of rangs) if (!etapesCochees(suivi, cle).includes(rang)) basculerEtape(suivi, cle, rang);
}

/** Ce qu'on a changé aujourd'hui pour les étapes d'une activité. @param {{presences?: PresencesDuJour}|null|undefined} suivi
 *  @param {string} cle @returns {Object<string, boolean>} */
const presencesChangees = (suivi, cle) => suivi?.presences?.[cle] ?? {};

/** Change, pour aujourd'hui, avec qui se fait une étape ; comme prévu : rien n'est gardé.
 *  @param {{presences?: PresencesDuJour}} suivi le déroulé du jour, modifié @param {string} cle @param {number} rangDeLEtape
 *  @param {boolean|undefined} avec */
function changerLaPresence(suivi, cle, rangDeLEtape, avec) {
  const changees = { ...presencesChangees(suivi, cle) };
  if (avec === undefined) delete changees[rangDeLEtape];
  else changees[rangDeLEtape] = avec;
  suivi.presences = { ...suivi.presences, [cle]: changees };
  if (!Object.keys(changees).length) delete suivi.presences[cle];
}

/** Le rang de l'étape en cours : la première qui n'est pas cochée ; sans aucune coche, celle que prévoit l'horaire d'après
 *  les durées écrites. -1 : aucune étape, ou toutes cochées.
 *  @param {EtapeDeSeance[]} etapes @param {number[]} cochees @param {number} ecoule minutes depuis le début de l'activité */
function etapeEnCours(etapes, cochees, ecoule) {
  if (cochees.some(rang => rang < etapes.length)) return etapes.findIndex((etape, rang) => !cochees.includes(rang));
  let fin = 0;
  const prevue = etapes.findIndex(etape => {
    fin += etape.minutes;
    return ecoule < fin || !etape.minutes; // sans durée, on ne sait pas quand elle finit : on s'y arrête
  });
  return prevue < 0 ? etapes.length - 1 : prevue;
}

/** Les étapes qui restent quand la séance a été commencée ; vide sans aucune coche : on ne sait pas où elle s'est arrêtée.
 *  @param {EtapeDeSeance[]} etapes @param {number[]} cochees
 *  @returns {Array<EtapeDeSeance & {numero: number}>} avec leur numéro dans la séance */
function etapesRestantes(etapes, cochees) {
  if (!cochees.some(rang => rang < etapes.length)) return [];
  return etapes
    .map((etape, rang) => ({ ...etape, numero: rang + 1 }))
    .filter(etape => !cochees.includes(etape.numero - 1));
}

/** « étape 4 », « étapes 2, 3 et 4 » ; vide s'il n'y en a pas. @param {Array<{numero: number}>} etapes @returns {string} */
function nomsDesEtapes(etapes) {
  const numeros = etapes.map(etape => etape.numero),
    dernier = numeros.pop();
  if (!dernier) return "";
  return numeros.length ? `étapes ${numeros.join(", ")} et ${dernier}` : `étape ${dernier}`;
}

/** « Il reste l'étape 4 », « Il reste les étapes 2, 3 et 4 » ; vide s'il n'en reste pas.
 *  @param {Array<{numero: number}>} restantes @returns {string} */
function phraseDesEtapesRestantes(restantes) {
  if (!restantes.length) return "";
  return `Il reste ${restantes.length > 1 ? "les " : "l'"}${nomsDesEtapes(restantes)}`;
}

export {
  cleDesEtapes,
  etapesCochees,
  basculerEtape,
  cocherLesEtapes,
  presencesChangees,
  changerLaPresence,
  etapeEnCours,
  etapesRestantes,
  nomsDesEtapes,
  phraseDesEtapesRestantes,
};
