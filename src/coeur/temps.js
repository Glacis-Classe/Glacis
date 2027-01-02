/* Temps et textes : l'heure de Glacis (simulée par « ?t= » dans les tests et la démonstration), les dates et les
   heures écrites en français, et trois petits outils de texte (majuscule,
   typographieFrancaise, texteDeRecherche). Les outils de la page
   ($, el, esc) sont dans coeur/page.js.
   Couche : socle (coeur/). Emploie edition.js ; employé par presque tous les modules.
   Données : aucune.
   Accroches : aucune. */

import { DEMO } from "./edition.js";

/* ---------- Horloge (paramètre ?t=AAAA-MM-JJTHH:MM pour simuler une heure) ---------- */
/* la classe de démonstration s'ouvre le lundi 9 novembre 2026 à 10 h 40, jour de classe du calendrier fourni (accompagnement/demonstration.js) */
let decalage = (() => {
  const dateForcee = new URLSearchParams(location.search).get("t") || (DEMO ? "2026-11-09T10:40" : null);
  return dateForcee ? new Date(dateForcee).getTime() - Date.now() : 0;
})();
/** La date et l'heure de Glacis (décalées par « ?t= » dans les tests et la démonstration). @returns {Date} */
const maintenant = () => new Date(Date.now() + decalage);
/** Met la classe de démonstration à un autre moment ; sans effet dans une vraie classe. @param {Date} instant */
function reglerLHorloge(instant) {
  if (DEMO) decalage = instant.getTime() - Date.now();
}
/** Les noms des jours, du dimanche au samedi (index de getDay). */
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/** Les noms des mois, de janvier à décembre. */
const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
/** Le texte avec une majuscule initiale. @param {string} texte @returns {string} */
const majuscule = texte => texte.charAt(0).toUpperCase() + texte.slice(1);
/** La typographie française d'un texte à afficher : devant « : ; ? ! » et à l'intérieur des guillemets, une espace
 *  insécable ; aucun de ces signes ne commence donc une ligne. @param {string} texte @returns {string} */
const typographieFrancaise = texte => texte.replace(/« /g, "«\u00a0").replace(/ ([:;?!»])/g, "\u00a0$1");
/** Le jour du mois, écrit « 1er » le premier jour. @param {Date} date @returns {string | number} */
const jourEcrit = date => (date.getDate() === 1 ? "1er" : date.getDate());
/** Une date en toutes lettres : « lundi 9 novembre 2026 ». @param {Date} date @returns {string} */
const dateTexte = date => `${JOURS[date.getDay()]} ${jourEcrit(date)} ${MOIS[date.getMonth()]} ${date.getFullYear()}`;
/** Les noms abrégés des mois (« janv. »…). */
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
/** la date de la barre de menus : « Jeu. 5 nov. » (le jour dans sa propre balise, à la couleur du thème) */
const dateCourte = (/** @type {Date} */ date) =>
  `<span class="jourSemaineDate">${majuscule(JOURS[date.getDay()].slice(0, 3))}.</span>${jourEcrit(date)} ${MOIS_COURTS[date.getMonth()]}`;
/** Une date au format « AAAA-MM-JJ » (heure locale). @param {Date} date @returns {string} */
const texteDeLaDate = date =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/** Les minutes depuis minuit d'une heure « HH:MM ». @param {string} texte @returns {number} */
const minutesDepuisMinuit = texte => {
  const [heures, minutes] = texte.split(":").map(Number);
  return heures * 60 + minutes;
};
/** Une heure écrite « 9 h 05 ». @param {number} min minutes depuis minuit @returns {string} */
const heureTexte = min => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")}`;
/** La plage horaire d'un créneau : « 9 h 00 – 9 h 40 ». @param {{debut: string, fin: string}} creneau @returns {string} */
const plage = creneau =>
  `${heureTexte(minutesDepuisMinuit(creneau.debut))} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}`;
/** Un texte mis en forme pour comparer ou chercher : minuscules, sans accents, chaque suite de signes qui ne sont ni
 *  lettres ni chiffres devenue une espace (« Questionner le monde ! » → « questionner le monde »). Employé par la
 *  recherche, les noms d'élèves, les types d'activités…
 *  @param {unknown} texte @returns {string} */
const texteDeRecherche = texte =>
  String(texte || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
/** Des minutes depuis minuit écrites « HH:MM » (500 → « 08:20 »), comme dans l'emploi du temps. @param {number} minutes @returns {string} */
const heureVers = minutes =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** L'année de la rentrée d'une année scolaire, d'après son premier jour : 2026 pour 2026-2027. @param {Date} debut @returns {number} */
const anneeDeRentree = debut => (debut.getMonth() >= 6 ? debut.getFullYear() : debut.getFullYear() - 1);

/** La date et l'heure en « AAAA-MM-JJ-HHMMSS », pour nommer une copie gardée à côté d'un fichier. */
function horodatage(date = new Date()) {
  const deuxChiffres = (/** @type {number} */ nombre) => String(nombre).padStart(2, "0");
  const jour = [date.getFullYear(), deuxChiffres(date.getMonth() + 1), deuxChiffres(date.getDate())].join("-");
  return jour + "-" + deuxChiffres(date.getHours()) + deuxChiffres(date.getMinutes()) + deuxChiffres(date.getSeconds());
}

export {
  maintenant,
  reglerLHorloge,
  JOURS,
  MOIS,
  majuscule,
  typographieFrancaise,
  jourEcrit,
  dateTexte,
  MOIS_COURTS,
  dateCourte,
  texteDeLaDate,
  minutesDepuisMinuit,
  heureTexte,
  plage,
  texteDeRecherche,
  heureVers,
  anneeDeRentree,
  horodatage,
};
