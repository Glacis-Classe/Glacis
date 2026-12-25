/* Le temps de l'activité en cours : la barre de temps de la carte « En ce moment », le contenu de la pastille « en ce
   moment → ensuite », la fin d'activité annoncée et l'activité à valider.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js : tempsActivite), les sons des rappels (entete/) et le
     socle (préférences, temps).
   Données : lit la section « transition » des préférences (annonce de fin, délai de validation ; écrite par
     edt-reglages.js) ; n'écrit rien.
   Accroches : aucune ; rendu.js, action-valider.js et edt-reglages.js l'emploient.
   Pourquoi ainsi : ces calculs ne dessinent pas la journée ; la carte, la pastille, la sonde de l'emploi du temps et
     l'assistant en ont tous besoin. */
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { heureTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { rpSynth, SONS_RAPPEL } from "../entete/rappels.js";
import { activiteDuMoment } from "./avance-par-niveau.js";
import { tempsActivite } from "./deroule.js";
import { seanceDeLActivite } from "./seance-preparee.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** Le temps d'une activité, en minutes : prévu, écoulé depuis son début, restant (négatif : dépassé).
 *  @typedef {{prevu: number, ecoule: number, reste: number}} TempsDeLActivite */

/** Met à jour la barre de progression de l'activité. @param {EtatDeLaJournee} e */
function majProgression(e) {
  const prog = /** @type {ElementDePage} */ ($("#nowProg")),
    texteDuReste = elementExige("#nowReste");
  if (e.type !== "cours" || !e.debut) {
    prog.classList.add("hidden");
    texteDuReste.textContent = "";
    return;
  }
  const creneau = activiteDuMoment(e),
    temps = tempsActivite(creneau, e.debut);
  prog.classList.remove("hidden");
  const depasse = temps.reste < 0;
  prog.classList.toggle("depasse", depasse);
  texteDuReste.classList.toggle("depasse", depasse);
  const barre = /** @type {ElementDePage & {_html?: string}} */ (elementExige(".barre", prog)),
    enColonnes = !!$("#now")?.classList.contains("momentDouble"),
    segments = segmentsHtml(enColonnes ? [temps.prevu] : decoupeDuTemps(creneau, temps.prevu), temps.ecoule);
  if (barre._html !== String(segments)) {
    barre._html = String(segments);
    barre.innerHTML = html`${segments}`;
  }
  /* fin d'activité annoncée (option, désactivée par défaut) : la barre et la carte s'allument, un son doux une fois */
  const bientot = finProche(e, temps);
  prog.classList.toggle("bientot", bientot);
  $("#now")?.classList.toggle("bientot", bientot);
  texteDuReste.textContent = texteDuTempsQuiReste(temps);
}
/** La barre de temps coupée selon les étapes de la séance, quand chacune dit sa durée ; ce que les étapes ne remplissent
 *  pas fait un dernier morceau. En colonnes, chaque niveau a la sienne : celle de la carte reste d'un seul tenant.
 *  @param {ActiviteDuJour} creneau @param {number} prevu minutes prévues pour l'activité @returns {number[]} minutes */
function decoupeDuTemps(creneau, prevu) {
  const durees = seanceDeLActivite(creneau).etapes.map(etape => etape.minutes),
    total = durees.reduce((somme, minutes) => somme + minutes, 0);
  if (!durees.length || durees.includes(0) || total > prevu) return [prevu];
  return total < prevu ? [...durees, prevu - total] : durees;
}
/** Les morceaux de la barre, chacun rempli selon le temps écoulé (au centième, pour ne redessiner que ce qui se voit).
 *  @param {number[]} durees @param {number} ecoule */
function segmentsHtml(durees, ecoule) {
  let debut = 0;
  return durees.map(minutes => {
    const rempli = Math.round(Math.max(0, Math.min(1, (ecoule - debut) / minutes)) * 100);
    debut += minutes;
    return html`<i class="morceauDeTemps" style="flex-grow:${minutes}"><i style="width:${rempli}%"></i></i>`;
  });
}
/** Le temps qui reste à l'activité, ou le temps prévu dépassé, en haut de la carte. @param {TempsDeLActivite} temps */
function texteDuTempsQuiReste(temps) {
  const minutesRestantes = Math.ceil(temps.reste),
    minutesEnTrop = Math.floor(-temps.reste);
  if (temps.reste < 0) return minutesEnTrop < 1 ? "Temps écoulé" : `Dépassé de ${minutesEnTrop} min`;
  if (minutesRestantes >= 60) return `Encore ${heureTexte(minutesRestantes)}`;
  return `Encore ${Math.max(1, minutesRestantes)} min`;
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
    const cle = texteDeLaDate(e.jour || maintenant()) + "|" + (activiteDuMoment(e)?.id || e.i);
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
/** Le temps prévu est-il dépassé d'assez longtemps pour demander de valider ? @param {{reste: number}} temps */
const attendSaValidation = temps => temps.reste <= -delaiValidation();
/** Dit si l'activité attend une validation. @param {?EtatDeLaJournee} [e] @returns {boolean} */
function aValider(e) {
  if (!e || e.type !== "cours" || e.apercu || e.avant || !e.debut) return false;
  const creneau = activiteDuMoment(e);
  if (!creneau || creneau.type === "pause") return false;
  return attendSaValidation(tempsActivite(creneau, e.debut));
}

export {
  majProgression,
  decoupeDuTemps,
  segmentsHtml,
  texteDuTempsQuiReste,
  TRANSITION_DEFAUT,
  finProche,
  delaiValidation,
  attendSaValidation,
  aValider,
};
