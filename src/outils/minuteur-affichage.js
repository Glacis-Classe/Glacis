/* Minuteur, affichage : les durées écrites et lues, les graduations du disque et les réglages du tiroir.
   Couche : fonctions (outils/). N'emploie que coeur/coeur-couleurs.js, coeur/icones.js et coeur/page.js ; employé par outils/minuteur.js.
   Données : ne lit ni n'écrit rien : des durées en millisecondes et les réglages en entrée, du texte ou du HTML en sortie.
   Accroches : aucune.
   Pourquoi ainsi : sortis de minuteur.js (état du décompte, fenêtre, gestes) parce que chaque morceau ne dépend que de
     ses paramètres. Une durée tapée se lit de plusieurs façons (« 7 », « 7:30 », « 90 s », « 1 h 15 »). */
import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";

/** Les couleurs que l'enseignant choisit pour la part colorée du disque. */
const COULEURS_MIN = Object.freeze([
  COULEURS_COMMUNES.minuteur,
  COULEURS_COMMUNES.rouge,
  COULEURS_COMMUNES.bleu,
  COULEURS_COMMUNES.vert,
  COULEURS_COMMUNES.violet,
  "#c7486c",
]);
/** Les durées toutes faites (millisecondes, nom) ; « data-minutes » est l'attribut des boutons, comme dans le
 *  widget de l'Accueil. @type {[number, string][]} */
const MIN_DUREES = [
  [30000, "30 s"],
  ...[1, 2, 3, 5, 10, 15, 20, 30, 45].map(
    minutes => /** @type {[number, string]} */ ([minutes * 60000, `${minutes} min`])
  ),
  [3600000, "1 h"],
];

/** Une durée écrite « 4:05 » ou « 1:02:30 ». @param {number} millisecondes @returns {string} */
const minChiffres = millisecondes => {
  const totalSecondes = Math.ceil(millisecondes / 1000),
    heures = Math.floor(totalSecondes / 3600),
    minutes = Math.floor((totalSecondes % 3600) / 60),
    secondes = String(totalSecondes % 60).padStart(2, "0");
  return heures ? `${heures}:${String(minutes).padStart(2, "0")}:${secondes}` : `${minutes}:${secondes}`;
};

/** Une durée en mots : « 30 s », « 1 min 30 s », « 1 h 15 min ». @param {number} millisecondes @returns {string} */
const minDuree = millisecondes => {
  const totalSecondes = Math.round(millisecondes / 1000),
    heures = Math.floor(totalSecondes / 3600),
    minutes = Math.floor((totalSecondes % 3600) / 60),
    secondes = totalSecondes % 60;
  return (
    [heures && `${heures} h`, minutes && `${minutes} min`, secondes && `${secondes} s`].filter(Boolean).join(" ") ||
    "0 s"
  );
};

/** Lit une durée tapée : « 7 » (minutes), « 7:30 », « 7 min 30 », « 90 s », « 1 h 15 ».
 *  @param {string} saisie @returns {number | null} les millisecondes, ou null si le texte est incompréhensible */
function minLire(saisie) {
  const texte = String(saisie || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/secondes?|sec\b/g, "s")
    .replace(/minutes?|mn/g, "min")
    .replace(/heures?/g, "h");
  let correspondance;
  if ((correspondance = texte.match(/^(\d+) ?h(?: ?(\d{1,2}) ?(?:min)?)?$/)))
    return (+correspondance[1] * 60 + +(correspondance[2] || 0)) * 60000;
  if ((correspondance = texte.match(/^(\d+) ?s$/))) return +correspondance[1] * 1000;
  if ((correspondance = texte.match(/^(\d+)(?: ?min)?$/))) return +correspondance[1] * 60000;
  if ((correspondance = texte.match(/^(\d+) ?(?::|\.|,|'|min) ?(\d{1,2}) ?(?:s|")?$/)))
    return (+correspondance[1] * 60 + +correspondance[2]) * 1000;
  return null;
}

/** Un bouton de durée toute prête : en secondes sous la minute, sinon en minutes.
 *  @param {[number, string]} duree les millisecondes et le nom @returns {string} */
const boutonDeDuree = ([millisecondes, libelle]) =>
  millisecondes < 60000
    ? html`<button type="button" class="btn" data-minuteur-millisecondes="${millisecondes}">${libelle}</button>`
    : html`<button type="button" class="btn" data-minutes="${millisecondes / 60000}">${libelle}</button>`;

/** L'écrou qui ouvre les réglages (la fenêtre flottante a le sien). @returns {string} */
const ecrouDesReglages = () =>
  html`<button type="button" class="boutonPictogramme" id="minuteurBoutonReglages" title="Réglages du minuteur" aria-label="Réglages du minuteur" \
    aria-pressed="false">${svg("rouage")}</button>`;

/** Le pas des graduations du disque : toutes les minutes jusqu'à 15 min, toutes les 5 jusqu'à l'heure, sinon toutes les
 *  10. @param {number} dureeMinutes @returns {number} */
function pasDuDisque(dureeMinutes) {
  if (dureeMinutes <= 15) return 1;
  return dureeMinutes <= 60 ? 5 : 10;
}

/** Un point du disque : sa fraction du tour depuis midi et sa distance au centre.
 *  @param {number} fraction @param {number} rayon @returns {string[]} x et y, à une décimale */
function pointDuDisque(fraction, rayon) {
  const angle = fraction * 2 * Math.PI;
  return [(Math.sin(angle) * rayon).toFixed(1), (-Math.cos(angle) * rayon).toFixed(1)];
}

/** Un trait de graduation, de « rayonDebut » à « rayonFin », à la fraction « fraction » du tour.
 *  @param {number} fraction @param {number} rayonDebut @param {number} rayonFin @param {string} classe @returns {string} */
function traitDeGraduation(fraction, rayonDebut, rayonFin, classe) {
  const [debutX, debutY] = pointDuDisque(fraction, rayonDebut),
    [finX, finY] = pointDuDisque(fraction, rayonFin);
  return html`<line x1="${debutX}" y1="${debutY}" x2="${finX}" y2="${finY}" class="${classe}"/>`;
}

/** Les graduations : cadran 60 min (chiffres de 5 en 5, dans le sens des aiguilles) ; disque plein : un trait par
 *  minute, 5 ou 10 minutes selon la durée.
 *  @param {boolean} cadran vrai pour le cadran de 60 minutes @param {number} total la durée choisie, en millisecondes
 *  @returns {string} */
function graduationsHtml(cadran, total) {
  const sortie = [];
  if (cadran) {
    for (let minute = 0; minute < 60; minute++)
      sortie.push(
        traitDeGraduation(minute / 60, minute % 5 ? 92 : 88, 97, minute % 5 ? "graduationPetite" : "graduationGrande")
      );
    for (let minute = 0; minute < 60; minute += 5) {
      const [x, y] = pointDuDisque(minute / 60, 80);
      sortie.push(html`<text x="${x}" y="${y}" class="minuteurGraduationNombre">${minute}</text>`);
    }
    return html`${sortie}`;
  }
  const dureeMinutes = total / 60000,
    pas = pasDuDisque(dureeMinutes);
  for (let rang = 0; rang * pas < dureeMinutes; rang++)
    sortie.push(traitDeGraduation((rang * pas) / dureeMinutes, 89, 97, rang ? "graduationPetite" : "graduationGrande"));
  return html`${sortie}`;
}

/** Les réglages, en trois groupes nommés : durées toutes prêtes, ajustement fin, affichage et son.
 *  @param {{ cadran: string, son: boolean }} preferences @returns {string} */
function reglagesHtml(preferences) {
  return html`<div data-tour="minuteur.durees"><div class="titreDeGroupe">Durées</div><div class="minuteurPreregles">${MIN_DUREES.map(boutonDeDuree)}<button type="button" class="btn" \
    id="minuteurFinActivite"
      title="Le temps qui reste à l'activité en cours de l'emploi du temps">${svg("drapeau", "iconeSvg iconeDansTexte")}Fin de l'activité</button></div></div>
      <div data-tour="minuteur.ajuster"><div class="titreDeGroupe">Ajuster</div><div class="minuteurAjuster"><button type="button" class="btn" data-minuteur-secondes="-300">− 5 min</button><button
        type="button" class="btn" data-minuteur-secondes="-10">− 10 s</button><button type="button" class="btn" id="minuteurBoutonTaper" title="Taper la durée : 7, 7:30, 90 s, 1 h \
15…">${svg("crayon", "iconeSvg iconeDansTexte")}Taper</button><button type="button" class="btn" data-minuteur-secondes="10">+ 10 s</button><button type="button" class="btn"
  data-minuteur-secondes="300">+ 5 min</button></div></div>
      <div data-tour="minuteur.alerte"><div class="titreDeGroupe">Affichage</div><div class="minuteurOptions"><span class="boutonsSegmentes" data-tour="minuteur.cadran"><button type="button"
        class="btn${preferences.cadran !== "60" ? " on" : ""}" data-cad="plein" title="Le disque entier représente la durée choisie">Disque</button><button type="button"
          class="btn${preferences.cadran === "60" ? " on" : ""}" data-cad="60" title="Cadran de 60 minutes : la part colorée montre les minutes qui restent ; on peut la tirer pour régler">Cadran \
60 min</button></span>
        <span class="minuteurCouleurs">${COULEURS_MIN.map(
          teinte =>
            html`<button type="button" class="echantillonCouleur" data-couleur-choix="${teinte}" style="background:${teinte}" title="Couleur" aria-label="Couleur"></button>`
        )}</span>
        <label class="caseACocher"><input type="checkbox" id="minuteurChoixSonnerie"${preferences.son ? html` checked` : ""}> Son à la fin</label></div></div>`;
}

export { minChiffres, minDuree, minLire, ecrouDesReglages, graduationsHtml, reglagesHtml };
