/* Motifs de l'appel : ceux que l'on peut choisir, et la traduction de ceux qui parlaient de santé (« Maladie », « Rendez-vous
   médical »), devenus « Motif donné ».
   Couche : fonctions (eleves/). N'emploie rien ; employé par appel.js, appel-vues.js et motifs-medicaux-retires.js.
   Données : aucune ; reçoit les motifs d'un jour et en rend une copie.
   Accroches : aucune.
   Pourquoi ainsi : Glacis n'a pas besoin de connaître la santé d'un élève ; le motif réel va dans le cahier d'appel de
     l'école. appelDe traduit à chaque lecture : un ancien motif n'est donc jamais montré, même dans un fichier d'une version
     plus ancienne. motifs-medicaux-retires.js réécrit les fichiers. */
/** @typedef {import("./eleves-et-appel.js").AppelDuJour} AppelDuJour */

const MOTIF_DONNE = "Motif donné";
/** Les motifs d'absence proposés. @type {string[]} */
const MOTIFS_D_ABSENCE = [
  "Non précisé",
  MOTIF_DONNE,
  "Raison familiale",
  "Absence prévenue",
  "Sans nouvelles",
  "Autre",
];
/** Les motifs que Glacis proposait et ne garde plus. */
const MOTIFS_DE_SANTE = ["Maladie", "Rendez-vous médical"];

/** Vrai si l'une de ces absences porte encore un motif de santé. @param {AppelDuJour["motifs"]|undefined} motifs */
const ditLaSante = motifs => Object.values(motifs || {}).some(absence => MOTIFS_DE_SANTE.includes(absence?.motif));
/** Les motifs d'un jour, ceux de santé devenus « Motif donné » ; les notes restent.
 *  @param {AppelDuJour["motifs"]} motifs @returns {AppelDuJour["motifs"]} */
const motifsSansSante = motifs =>
  Object.fromEntries(
    Object.entries(motifs).map(([eleve, absence]) => [
      eleve,
      MOTIFS_DE_SANTE.includes(absence?.motif) ? { ...absence, motif: MOTIF_DONNE } : absence,
    ])
  );

export { MOTIFS_D_ABSENCE, ditLaSante, motifsSansSante };
