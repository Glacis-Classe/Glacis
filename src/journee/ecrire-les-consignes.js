/* « Consignes » : écrire celles du jour pour une activité et un niveau, ou réécrire celle d'une phase dans la fiche de préparation.
   Couche : fonctions (journee/). Emploie la fenêtre de saisie du socle, les consignes du jour et les fiches liées ; employé par
     l'écran des consignes en grand (cours-double.js) et par le volet d'autonomie (volet-d-autonomie.js).
   Données : écrit la section « consignes » des fichiers du jour (par ecrireJour : les consignes du jour, par activité et par
     niveau, consignes-du-jour.js).
   Accroches : aucune.
   Pourquoi ainsi : partout où les consignes se montrent, le même bouton ouvre la même fenêtre et écrit au même endroit. */
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { ecrireJour, jour } from "../eleves/eleves-et-appel.js";
import { avecLaConsigne } from "./consignes-du-jour.js";
import { FichesLiees } from "./seance-preparee.js";

/** Celle de la phase, réécrite dans la fiche de préparation ; sinon les consignes du jour (une par ligne).
 *  @param {import("./consignes-a-montrer.js").ConsignesMontrees} montrees ce qui est montré quand on touche le bouton : c'est
 *  l'activité qu'on écrit, même si la journée avance pendant la saisie
 *  @returns {Promise<boolean>} vrai : quelque chose a été écrit */
async function ecrireLesConsignes({ phase, activite, etapes, creneau, rang, cleDuNiveau, apercu }) {
  if (phase) return FichesLiees.ecrireLaConsigne(phase.id, phase.rang);
  if (apercu) {
    // écrites dans le jour d'aujourd'hui, elles ne se retrouveraient ni aujourd'hui ni le jour montré
    toast("Aperçu : rien n'est noté. Quittez l'aperçu pour revenir à la vraie journée.");
    return false;
  }
  const texteSaisi = await Dialogue.saisir({
    titre: `Consignes : ${activite.titre}`,
    multi: true,
    valeur: etapes.join("\n"),
    ok: "Enregistrer",
    aide: "Une consigne par ligne, pour aujourd'hui seulement. Tout effacer fait revenir celles de la séance.",
  });
  if (texteSaisi == null) return false;
  ecrireJour({ consignes: avecLaConsigne(jour().consignes, creneau, rang, cleDuNiveau, texteSaisi.trim()) });
  return true;
}

export { ecrireLesConsignes };
