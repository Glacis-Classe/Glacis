/* PÉRIODES PARTICULIÈRES, la barre et la fenêtre : un mois abrégé, une période neuve, le bouton d'un jour, les outils de
   la période choisie et la journée de départ d'une période « journée ».
   Couche : fonctions (preparer/). Sorti de edt-periodes.js sans rien changer ; fonctions libres, sans état.
   Données : lit l'emploi du temps qu'on lui donne ; n'écrit rien.
   Accroches : aucune. */
import { ajouterJours } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { majuscule, texteDeLaDate } from "../coeur/temps.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-periodes.js").Periode} Periode */
/** @typedef {import("./edt-periodes.js").PeriodeSaisie} PeriodeSaisie */

/** un mois abrégé : « sept. », « juil. » ; les mois de quatre lettres au plus restent entiers @param {string} mois @returns {string} */
function moisAbrege(mois) {
  if (mois.length <= 4) return mois;
  return mois.slice(0, mois.startsWith("juil") ? 4 : 3) + ".";
}

/** une nouvelle période : quatre semaines à partir d'aujourd'hui, ce jour-là s'il y a classe
 *  @param {Date} aujourdhui @param {string[]} joursType @param {string} jourCourant @returns {PeriodeSaisie} */
function nouvellePeriode(aujourdhui, joursType, jourCourant) {
  return {
    nom: "",
    du: texteDeLaDate(aujourdhui),
    au: texteDeLaDate(ajouterJours(aujourdhui, 28)),
    jour: joursType.includes(jourCourant) ? jourCourant : joursType[0],
    portee: "creneaux",
  };
}

/** le bouton d'un jour dans la fenêtre d'une période @param {string} j @param {string} jourChoisi @returns {string} */
function boutonDuJourDePeriodeHtml(j, jourChoisi) {
  return html`<button class="btn${jourChoisi === j ? " on" : ""}" data-jour-periode="${j}">${j === "tous" ? "Tous les jours" : majuscule(j)}</button>`;
}

/** la période sélectionnée : une aide pour la remplir, Modifier et Retirer (rien pour « Toute l'année »)
 *  @param {Periode|null} variante @returns {string} */
function outilsDeLaPeriodeHtml(variante) {
  if (!variante) return "";
  const aRemplir = variante.portee !== "journee" && !variante.creneaux.length;
  const aide = aRemplir
    ? html`<span class="small grillePeriodeInfo">Cliquez sur une activité de l'année (pâle) pour la remplacer, ou dans un moment libre.</span>`
    : "";
  return html`<span style="flex:1"></span>${aide}
        <span class="grillePeriodeBoutons"><button class="btn mini" data-per-mod>${svg("crayonEdit")} Modifier</button>\
<button class="btn mini" data-per-x>${svg("corbeille")} Retirer</button></span>`;
}

/** toute la journée : la période part de la journée de l'année (sans identifiants ni contenus), à modifier
 *  @param {import("../journee/edt-excel.js").EmploiDuTemps} e l'emploi du temps
 *  @param {PeriodeSaisie} reponse @returns {Creneau[]} */
function journeeDeDepart(e, reponse) {
  if (reponse.portee !== "journee") return [];
  return structuredClone(e.jours?.[reponse.jour === "tous" ? Preparer.joursType()[0] : reponse.jour] || []).map(
    (/** @type {Creneau} */ creneau) => {
      delete creneau.id;
      delete creneau.contenu;
      return creneau;
    }
  );
}

export { moisAbrege, nouvellePeriode, boutonDuJourDePeriodeHtml, outilsDeLaPeriodeHtml, journeeDeDepart };
