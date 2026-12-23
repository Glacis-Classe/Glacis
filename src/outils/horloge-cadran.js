/* Horloge, cadran : le dessin du cadran (bord, graduations, nombres, secteur de durée, aiguilles) en SVG.
   Couche : fonctions (outils/). N'emploie que coeur/page.js ; employé par outils/horloge.js.
   Données : ne lit ni n'écrit rien : une présentation et une heure en entrée, du dessin SVG en sortie.
   Accroches : aucune.
   Pourquoi ainsi : sorti de horloge.js (fenêtre, réglages, gestes) parce que le dessin ne dépend que de l'heure
     montrée et de la présentation choisie ; les aiguilles fantômes montrent le départ d'une durée (« fant ») ou la
     bonne réponse (« juste »). */
import { html } from "../coeur/page.js";

/** Ce que le cadran montre : l'heure affichée, l'heure de départ d'une durée, l'heure à placer et le verdict.
 *  @typedef {{ heure: number, minute: number, depart: number | null, cible: { h: number, minute: number } | null,
 *    verdict: string | null }} EtatDuCadran */
/** Ce que la présentation choisie montre : les minutes au bord, les heures de 13 à 24, les durées.
 *  @typedef {{ minutes: boolean, h24: boolean, duree?: boolean }} PresentationDuCadran */

/** Le rayon du cadran dans son dessin. */
const RAYON_DU_CADRAN = 100;

/** Un point du cadran : son angle en degrés depuis le haut et sa distance au centre.
 *  @param {number} angle @param {number} distance @returns {string[]} x et y, à deux décimales */
const pointDuCadran = (angle, distance) =>
  [Math.sin((angle * Math.PI) / 180) * distance, -Math.cos((angle * Math.PI) / 180) * distance].map(coordonnee =>
    coordonnee.toFixed(2)
  );

/** Les deux aiguilles d'une heure (« classe » : fantôme du départ, bonne réponse, ou les vraies).
 *  @param {number} heure @param {number} minute @param {string} classe @param {number} rayon @returns {string} */
function aiguillesHtml(heure, minute, classe, rayon) {
  const angleMinutes = minute * 6,
    angleHeures = (heure % 12) * 30 + minute * 0.5,
    [heureX, heureY] = pointDuCadran(angleHeures, rayon * 0.52),
    [minuteX, minuteY] = pointDuCadran(angleMinutes, rayon * 0.84);
  return html`<line x1="0" y1="0" x2="${heureX}" y2="${heureY}" class="aiguilleHeures ${classe}"/><line x1="0" y1="0" x2="${minuteX}" y2="${minuteY}" class="aiguilleMinutes ${classe}"/>`;
}

/** Le secteur parcouru par la grande aiguille depuis le départ (plein au-delà d'une heure).
 *  @param {number} rayon @param {number} heure @param {number} minute @param {number} depart en minutes depuis minuit
 *  @returns {string} */
function secteurDeDuree(rayon, heure, minute, depart) {
  const ecoule = (((heure * 60 + minute - depart) % 1440) + 1440) % 1440,
    angleDepart = (depart % 60) * 6,
    angleFin = angleDepart + (ecoule % 60) * 6,
    trace = [];
  if (ecoule >= 60) trace.push(html`<circle r="${rayon - 2}" class="horlogeSecteur plein"/>`);
  if (ecoule % 60) {
    const [departX, departY] = pointDuCadran(angleDepart, rayon - 2),
      [arriveeX, arriveeY] = pointDuCadran(angleFin, rayon - 2);
    trace.push(
      html`<path class="horlogeSecteur" d="M0 0L${departX} ${departY}A${rayon - 2} ${rayon - 2} 0 ${angleFin - angleDepart > 180 ? 1 : 0} 1 ${arriveeX} ${arriveeY}Z"/>`
    );
  }
  return html`${trace}`;
}

/** Les graduations : toutes les 5 minutes, et chaque minute si la présentation les montre.
 *  @param {PresentationDuCadran} presentation @param {number} rayon @returns {string} */
function graduations(presentation, rayon) {
  const trace = [];
  for (let minute = 0; minute < 60; minute++) {
    const cinqMinutes = minute % 5 === 0;
    if (!presentation.minutes && !cinqMinutes) continue;
    const [interieurX, interieurY] = pointDuCadran(minute * 6, rayon - (cinqMinutes ? 9 : 5)),
      [exterieurX, exterieurY] = pointDuCadran(minute * 6, rayon - 1);
    trace.push(
      html`<line x1="${interieurX}" y1="${interieurY}" x2="${exterieurX}" y2="${exterieurY}" class="${cinqMinutes ? "graduationCinqMinutes" : "graduationMinute"}"/>`
    );
  }
  return html`${trace}`;
}

/** Les nombres : les minutes au bord (si la présentation les montre), les heures, puis les heures de l'après-midi.
 *  @param {PresentationDuCadran} presentation @param {number} rayon @returns {string} */
function nombresDuCadran(presentation, rayon) {
  const trace = [];
  if (presentation.minutes)
    for (let rang = 0; rang < 12; rang++) {
      const [x, y] = pointDuCadran(rang * 30, rayon - 17);
      trace.push(html`<text x="${x}" y="${y}" class="horlogeMinute">${String(rang * 5).padStart(2, "0")}</text>`);
    }
  const rayonHeures = presentation.minutes ? rayon - 38 : rayon - 22;
  for (let heure = 1; heure <= 12; heure++) {
    const [x, y] = pointDuCadran(heure * 30, rayonHeures);
    trace.push(
      html`<text x="${x}" y="${y}" class="chiffreHorloge${presentation.minutes ? "" : " gros"}">${heure}</text>`
    );
  }
  if (presentation.h24)
    for (let heure = 1; heure <= 12; heure++) {
      const [x, y] = pointDuCadran(heure * 30, rayonHeures - 22);
      trace.push(html`<text x="${x}" y="${y}" class="horlogeHeure24">${heure + 12}</text>`);
    }
  return html`${trace}`;
}

/** Le cadran entier : bord, secteur de durée, graduations, nombres, aiguilles fantômes, vraies aiguilles et centre.
 *  @param {PresentationDuCadran} presentation @param {EtatDuCadran} etat @returns {string} */
function cadranHtml(presentation, etat) {
  const rayon = RAYON_DU_CADRAN,
    avecDuree = presentation.duree && etat.depart != null;
  /** @param {number} heure @param {number} minute @param {string} classe @returns {string} */
  const aiguilles = (heure, minute, classe) => aiguillesHtml(heure, minute, classe, rayon);
  return html`<circle r="${rayon + 6}" class="horlogeBord"/><circle r="${rayon}" class="horlogeFace"/>${
    avecDuree ? secteurDeDuree(rayon, etat.heure, etat.minute, /** @type {number} */ (etat.depart)) : ""
  }${graduations(presentation, rayon)}${nombresDuCadran(presentation, rayon)}${
    avecDuree
      ? aiguilles(
          Math.floor(/** @type {number} */ (etat.depart) / 60),
          /** @type {number} */ (etat.depart) % 60,
          "fant"
        )
      : ""
  }${etat.verdict === "faux" && etat.cible ? aiguilles(etat.cible.h, etat.cible.minute, "juste") : ""}${aiguilles(
    etat.heure,
    etat.minute,
    ""
  )}<circle r="5.5" class="horlogeCentre"/>`;
}

export { cadranHtml };
