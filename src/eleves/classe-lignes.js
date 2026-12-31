/* Élèves de la classe, les tableaux : une ligne par élève, une ligne par ancien élève.
   Couche : morceaux de page (eleves/), partie du panneau de classe.js, qui branche leurs boutons. Emploie coeur/ (page,
     icônes) et eleves-et-appel.js (dates et niveau d'un élève).
   Données : n'écrit rien ; lit les dates et le niveau de chaque élève.
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { inscription, niveauDe } from "./eleves-et-appel.js";

/** Ce qu'une ligne du tableau des élèves doit savoir de la classe : les élèves hors tirage, ceux sans métier, les niveaux.
 *  @typedef {{elevesHorsTirage: string[], sansMetier: string[], niveaux: string[], dbl: boolean}} ContexteDeLigne */
/** Une ligne par élève : prénom, niveau (cours double), entrée, tirage, métiers, monter, descendre, retirer.
   @param {string[]} noms @param {string[]} elevesHorsTirage @param {string[]} sansMetier @param {string[]} niveaux
   @param {boolean} dbl @returns {string[]} */
const lignesDesEleves = (noms, elevesHorsTirage, sansMetier, niveaux, dbl) =>
  noms.map((eleve, i) => ligneEleveHtml(eleve, i, noms.length, { elevesHorsTirage, sansMetier, niveaux, dbl }));
/* une ligne du tableau : numéro, prénom, niveau (cours double), entrée, tirage, métiers, boutons (monter, descendre, retirer) */
/** @param {string} eleve @param {number} i son rang @param {number} nombre les élèves de la classe @param {ContexteDeLigne} contexte
 *  @returns {string} HTML */
function ligneEleveHtml(eleve, i, nombre, { elevesHorsTirage, sansMetier, niveaux, dbl }) {
  const option = (/** @type {string} */ niveau) =>
    html`<option ${niveauDe(eleve) === niveau ? html`selected` : ""}>${niveau}</option>`;
  const niveau = dbl ? html`<td><select data-niveau-eleve="${eleve}">${niveaux.map(option)}</select></td>` : "";
  const bascule = (/** @type {string} */ attribut, /** @type {boolean} */ coche) =>
    html`<td><label class="boutonBascule"><input type="checkbox" ${attribut}="${i}" ${coche ? html`checked` : ""}></label></td>`;
  const monter = html`<button class="btn mini" data-monter-eleve="${i}" ${i ? "" : html`disabled`} title="Monter">${svg("haut")}</button>`,
    descendre = html`<button class="btn mini" data-descendre-eleve="${i}" ${i < nombre - 1 ? "" : html`disabled`} title="Descendre">${svg("bas")}</button>`,
    retirer = html`<button class="btn mini" data-del="${i}" title="Retirer de la classe">${svg("fermer")}</button>`;
  return html`<tr><td class="small">${i + 1}</td><td><input type="text" data-nom="${i}" value="${eleve}" maxlength="30"></td>
        ${niveau}
        <td><input type="date" data-date-entree="${eleve}" value="${inscription(eleve).entree}"></td>
        ${bascule(html`data-tirage-exclu`, !elevesHorsTirage.includes(eleve))}
        ${bascule(html`data-metier-exclu`, !sansMetier.includes(eleve))}
        <td class="classeActionsLigne">${monter}${descendre}${retirer}</td></tr>`;
}
/* une ligne du tableau des anciens élèves : prénom, entrée, sortie, réintégrer, effacer */
/** @param {string} eleve @returns {string} HTML */
function ligneAncienHtml(eleve) {
  const entree = html`<input type="date" data-date-entree="${eleve}" value="${inscription(eleve).entree}">`,
    sortie = html`<input type="date" data-date-sortie="${eleve}" value="${inscription(eleve).sortie || ""}">`;
  const effacer = html`<button class="btn mini" data-oub="${eleve}" title="Effacer cet élève de tout le dossier">Effacer…</button>`;
  return html`<tr><td>${eleve}</td><td>${entree}</td><td>${sortie}</td>
          <td class="classeActionsLigne"><button class="btn mini" data-rei="${eleve}">Réintégrer</button>${effacer}</td></tr>`;
}
/* le tableau des anciens élèves (entrée, sortie, réintégrer, effacer) ; rien s'il n'y en a pas */
/** @param {string[]} anc les anciens élèves @returns {string} HTML */
const tableauDesAnciens = anc =>
  anc.length
    ? html`<h4 style="margin:1rem 0 .3rem">Anciens élèves <span class="small">(gardés pour l'historique et les statistiques)</span></h4>
        <table class="classeTableau"><thead><tr><th>Prénom</th><th>Entrée</th><th title="Dernier jour dans la classe">Sortie</th><th></th></tr></thead><tbody>
        ${anc.map(ligneAncienHtml)}</tbody></table>`
    : "";

export { lignesDesEleves, tableauDesAnciens };
