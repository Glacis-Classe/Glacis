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
import { montrerLAutreTexte, rendreLeTexte } from "./texte-rendu.js";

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

/** Range la consigne qui vient d'être écrite. Pendant la saisie, un autre poste a pu retirer la phase, ou écrire sa consigne :
 *  aucun des deux textes ne se perd sans être montré. @param {import("./fiches-preparation.js").Fiche} fiche telle qu'elle
 *  était à l'ouverture @param {number} rang celui de la phase @param {string} consigne */
function rangerLaConsigne(fiche, rang, consigne) {
  const phase = fiche.phases[rang],
    actuelle = FichesPrep.trouver(fiche.id),
    phaseActuelle = actuelle?.phases.find(({ id }) => id === phase.id);
  if (!phaseActuelle) {
    const [disparue, quoi] = actuelle
      ? [{ titre: nomDeLaPhase(phase, rang) }, "Cette phase a été retirée"]
      : [fiche, "Cette fiche de préparation a été supprimée"];
    if (consigne) rendreLeTexte(disparue, "Consignes", consigne, quoi);
    return;
  }
  const dAilleurs = (phaseActuelle.consigne || "").trim();
  FichesPrep.modifier(fiche.id, copie => {
    for (const autre of copie.phases) if (autre.id === phase.id) autre.consigne = consigne;
  });
  if (dAilleurs && ![(phase.consigne || "").trim(), consigne].includes(dAilleurs))
    montrerLAutreTexte("Consignes", dAilleurs);
}

/** Réécrit la consigne d'une phase, dans sa fiche ; faux si l'on renonce. @param {string} id celui de la fiche
 *  @param {number} rang celui de la phase @returns {Promise<boolean>} */
async function ecrireLaConsigne(id, rang) {
  const fiche = FichesPrep.trouver(id),
    phase = fiche?.phases[rang];
  if (!fiche || !phase) return false;
  const consigne = phase.consigne || "",
    texte = await Dialogue.saisir({
      titre: `Consignes : ${nomDeLaPhase(phase, rang)}`,
      multi: true,
      valeur: consigne,
      ok: "Enregistrer",
      aide: "Une consigne par ligne. Elle est enregistrée dans la fiche de préparation de cette séance.",
    });
  if (texte == null) return false;
  // rien de changé ici : la consigne qu'un autre poste vient peut-être d'écrire reste
  if (texte.trim() !== consigne.trim()) rangerLaConsigne(fiche, rang, texte.trim());
  return true;
}

FichesLiees.declarer({ lire: lireLaFiche, ouvrir: id => void FichesPrep.ouvrirFenetre(id), ecrireLaConsigne });
