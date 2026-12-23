/* Le temps de l'activité en cours : la barre de temps de la carte « En ce moment », le contenu de la pastille « en ce
   moment → ensuite », la fin d'activité annoncée et l'activité à valider.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js : tempsActivite), les sons des rappels (entete/) et le
     socle (préférences, temps).
   Données : lit la section « transition » des préférences (annonce de fin, délai de validation ; écrite par
     edt-reglages.js) ; n'écrit rien.
   Accroches : aucune ; rendu.js, action-valider.js et edt-reglages.js l'emploient.
   Pourquoi ainsi : ces calculs ne dessinent pas la journée ; la carte, la pastille, la sonde de l'emploi du temps et
     l'assistant en ont tous besoin. */
import { $, elementExige } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { heureTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { rpSynth, SONS_RAPPEL } from "../entete/rappels.js";
import { tempsActivite } from "./deroule.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** Le temps d'une activité, en minutes : prévu, écoulé depuis son début, restant (négatif : dépassé).
 *  @typedef {{prevu: number, ecoule: number, reste: number}} TempsDeLActivite */

/** Met à jour la barre de progression de l'activité. @param {EtatDeLaJournee} e */
function majProgression(e) {
  const prog = /** @type {ElementDePage} */ ($("#nowProg"));
  if (e.type !== "cours" || !e.debut) {
    prog.classList.add("hidden");
    return;
  }
  const creneau = e.plan[e.i],
    temps = tempsActivite(creneau, e.debut);
  prog.classList.remove("hidden");
  const depasse = temps.reste < 0;
  prog.classList.toggle("depasse", depasse);
  elementExige("i", prog).style.width = `${Math.min(100, (temps.ecoule / temps.prevu) * 100)}%`;
  /* fin d'activité annoncée (option, désactivée par défaut) : la barre et la carte s'allument, un son doux une fois */
  const bientot = finProche(e, temps);
  prog.classList.toggle("bientot", bientot);
  $("#now")?.classList.toggle("bientot", bientot);
  elementExige(".texteProgression", prog).textContent = texteDeProgression(temps);
}
/** Le texte de la barre de temps : le temps qui reste, ou le temps prévu dépassé. @param {TempsDeLActivite} temps */
function texteDeProgression(temps) {
  const minutesRestantes = Math.ceil(temps.reste),
    dep = Math.floor(-temps.reste);
  if (temps.reste < 0) return dep < 1 ? "Le temps prévu est écoulé" : `Temps prévu dépassé de ${dep} min`;
  if (minutesRestantes <= 1) return "Encore 1 minute";
  if (minutesRestantes >= 60) return `Encore ${heureTexte(minutesRestantes)}`;
  return `Encore ${minutesRestantes} minutes`;
}
/** FIN D'ACTIVITÉ ANNONCÉE (Réglages › Emploi du temps : prefs.transition = {actif, minutes, son}, désactivée par
   défaut) : quelques minutes avant la fin prévue de l'activité en cours, la barre de temps et la carte « En ce moment »
   (ou la pastille, sur un autre écran) s'allument doucement ; un son doux, une seule fois par activité, si on l'a choisi. */
const TRANSITION_DEFAUT = { actif: false, minutes: 3, son: false, delai: 5 };
/** Dit si la fin de l'activité est proche. @param {EtatDeLaJournee} e @param {{reste: number}} temps */
function finProche(e, temps) {
  const transition = { ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) };
  const oui =
    transition.actif &&
    !e.apercu &&
    e.type === "cours" &&
    !!e.debut &&
    temps.reste > 0 &&
    temps.reste <= transition.minutes;
  if (oui) {
    const cle = texteDeLaDate(e.jour || maintenant()) + "|" + (e.plan[e.i]?.id || e.i);
    if (/** @type {{dernier?: string}} */ (finProche).dernier !== cle) {
      /** @type {{dernier?: string}} */ (finProche).dernier = cle; // la dernière activité annoncée, gardée sur la fonction
      try {
        if (transition.son) rpSynth(SONS_RAPPEL.doux, 0.45);
      } catch {
        // sans conséquence : sans son, la fin de séance reste annoncée à l'écran
      }
    }
  }
  return oui;
}
/** L'ACTIVITÉ EST À VALIDER (journee/deroule.js) : son temps prévu, compté depuis son vrai début, est dépassé d'au moins
   prefs.transition.delai minutes (5 par défaut) ; la carte « En ce moment » met « Valider » en avant et l'assistant le
   propose (action « valider ») */
function delaiValidation() {
  const delai = +{ ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) }.delai;
  return Number.isFinite(delai) && delai >= 0 ? delai : 5;
}
/** Dit si l'activité attend une validation. @param {?EtatDeLaJournee} [e] @returns {boolean} */
function aValider(e) {
  if (!e || e.type !== "cours" || e.apercu || e.avant || !e.debut) return false;
  const creneau = e.plan[e.i];
  if (!creneau || creneau.type === "pause") return false;
  return tempsActivite(creneau, e.debut).reste <= -delaiValidation();
}

export { majProgression, TRANSITION_DEFAUT, finProche, delaiValidation, aValider };
