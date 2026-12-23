/* Horloge, lettres : l'heure dite en toutes lettres (« midi moins le quart », « trois heures et demie »).
   Couche : fonctions (outils/). Emploie coeur/nombres-en-lettres.js ; employé par outils/horloge.js.
   Données : ne lit ni n'écrit rien : une heure en entrée, du texte en sortie.
   Accroches : aucune.
   Pourquoi ainsi : sorti de horloge.js (fenêtre, réglages, gestes) parce que c'est du texte calculé à partir de deux
     nombres, sans rien de la page. Après la demie, on dit l'heure suivante « moins » : 3 h 45 → « quatre heures moins
     le quart ». */
import { enLettres } from "../coeur/nombres-en-lettres.js";

/** Les minutes dites après l'heure : rien, « et quart », « et demi(e) » (demi après midi et minuit), ou le nombre.
 *  @param {number} minutesDites @param {boolean} midi @returns {string} */
function minutesApres(minutesDites, midi) {
  if (minutesDites === 0) return "";
  if (minutesDites === 15) return " et quart";
  if (minutesDites === 30) return midi ? " et demi" : " et demie";
  return " " + enLettres(minutesDites, true);
}

/** Le moment de la journée (« du matin », « de l'après-midi », « du soir ») ; rien à midi et à minuit.
 *  @param {number} heure de 0 à 23 @returns {string} */
function momentDeLaJournee(heure) {
  if (heure === 0 || heure === 12) return "";
  if (heure < 12) return " du matin";
  return heure < 18 ? " de l'après-midi" : " du soir";
}

/** Dit l'heure en lettres (« midi moins le quart », « trois heures et demie »).
 *  @param {number} heure de 0 à 23 @param {number} minute @returns {string} */
function heureEnLettres(heure, minute) {
  let heureDite = heure,
    minutesDites = minute,
    moins = false;
  if (minute > 30 && minute % 5 === 0) {
    heureDite = (heure + 1) % 24;
    minutesDites = 60 - minute;
    moins = true;
  }
  const midi = heureDite === 0 || heureDite === 12,
    heureSurLeCadran = heureDite % 12 || 12;
  let base = enLettres(heureSurLeCadran, true) + (heureSurLeCadran > 1 ? " heures" : " heure");
  if (heureDite === 12) base = "midi";
  if (heureDite === 0) base = "minuit";
  if (!moins) return base + minutesApres(minutesDites, midi);
  return base + (minutesDites === 15 ? " moins le quart" : " moins " + enLettres(minutesDites, true));
}

/** L'heure sur 24 heures en lettres (« treize heures cinq »). @param {number} heure @param {number} minute @returns {string} */
function h24EnLettres(heure, minute) {
  return `${heure === 0 ? "zéro" : enLettres(heure, true)} heure${heure > 1 ? "s" : ""}${minute ? " " + enLettres(minute, true) : ""}`;
}

export { momentDeLaJournee, heureEnLettres, h24EnLettres };
