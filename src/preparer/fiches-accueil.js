/* LES FICHES DE PRÉPARATION, VUES DE LA JOURNÉE : ce que la carte « En ce moment », « Ensuite », le widget Journée et les
   consignes en grand lisent d'une fiche liée à une activité (son objectif, ses phases, son matériel, sa différenciation), et
   la consigne d'une phase réécrite depuis l'Accueil.
   Couche : fonctions (preparer/). Emploie les fiches (fiches-preparation.js) et les dialogues ; s'inscrit auprès de la journée
     (FichesLiees.declarer, journee/seance-preparee.js), qui n'importe pas preparer/.
   Données : aucune en propre ; lit et écrit les fiches par FichesPrep (Store « fiches »).
   Accroches : aucune.
   Pourquoi ainsi : une phase devient ici une étape comme celles du cahier journal. La journée n'a donc qu'une façon de
     montrer une séance, de la cocher et de compter ce qui reste. */
import { Dialogue } from "../coeur/dialogues.js";
import { FichesLiees } from "../journee/seance-preparee.js";
import { FichesPrep } from "./fiches-preparation.js";

/** @typedef {import("./fiches-preparation.js").PhaseDeFiche} PhaseDeFiche */
/** @typedef {import("../journee/lecture-seance.js").EtapeDeSeance} EtapeDeSeance */
/** @typedef {import("../journee/seance-preparee.js").FicheLiee} FicheLiee */

/** Le nom d'une phase ; sans nom, « Phase 2 ». @param {PhaseDeFiche} phase @param {number} rang */
const nomDeLaPhase = ({ nom }, rang) => nom || `Phase ${rang + 1}`;

/** Une phase, en étape de la séance. « Autonomie » dit aussi que l'enseignant n'est pas avec ce groupe ; les autres
 *  modalités ne disent rien de lui. @param {PhaseDeFiche} phase @param {number} rang @returns {EtapeDeSeance} */
const enEtape = (phase, rang) => ({
  titre: nomDeLaPhase(phase, rang),
  detail: phase.role || "",
  minutes: Number(phase.duree) || 0,
  modalite: phase.modalite || "",
  consigne: phase.consigne || "",
  ...(/autonomie/i.test(phase.modalite || "") ? { avec: false } : {}),
});

/** La fiche liée à une activité, telle que la journée la lit. @param {import("../journee/seance-preparee.js").ActiviteAPreparer} activite
 *  @returns {?FicheLiee} */
function lireLaFiche(activite) {
  const fiche = FichesPrep.deActivite(activite);
  if (!fiche) return null;
  return {
    id: fiche.id,
    version: fiche.modifie ?? 0,
    objectif: fiche.objectif || "",
    etapes: (fiche.phases || []).map(enEtape),
    materiel: fiche.materiel || "",
    differenciation: [
      fiche.aide && `Pour aider : ${fiche.aide}`,
      fiche.plus && `Pour aller plus loin : ${fiche.plus}`,
    ].filter(Boolean),
  };
}

/** Réécrit la consigne d'une phase, dans sa fiche ; faux si l'on renonce. @param {string} id celui de la fiche
 *  @param {number} rang celui de la phase @returns {Promise<boolean>} */
async function ecrireLaConsigne(id, rang) {
  const phase = FichesPrep.trouver(id)?.phases[rang];
  if (!phase) return false;
  const texte = await Dialogue.saisir({
    titre: `Consignes : ${nomDeLaPhase(phase, rang)}`,
    multi: true,
    valeur: phase.consigne || "",
    ok: "Enregistrer",
    aide: "Une consigne par ligne. Elle est enregistrée dans la fiche de préparation de cette séance.",
  });
  if (texte == null) return false;
  // la phase de l'ouverture, même si la fiche a changé pendant qu'on écrivait
  FichesPrep.modifier(id, fiche => {
    const ecrite = fiche.phases.find(autre => autre.id === phase.id);
    if (ecrite) ecrite.consigne = texte.trim();
  });
  return true;
}

FichesLiees.declarer({ lire: lireLaFiche, ouvrir: id => void FichesPrep.ouvrirFenetre(id), ecrireLaConsigne });
