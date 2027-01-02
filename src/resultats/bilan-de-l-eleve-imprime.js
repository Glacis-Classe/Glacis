/* Résultats · le bilan d'un élève sur le papier : une page A4 pour la famille, lisible en noir et blanc.
   Couche : fonctions (resultats/). Emploie documents/fiche-a4.js (la page, l'impression), bilan-de-l-eleve.js (ce qu'on y met) et les
     signes de resultats-bilan.js.
   Données : aucune à lui ; rien ne s'enregistre.
   Accroches : aucune ; fiche-a4.js efface la dernière page préparée quand Glacis se verrouille ou qu'un élève est effacé.
   Pourquoi ainsi : un texte long continue sur une seconde feuille, il n'est jamais coupé. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { majuscule } from "../coeur/temps.js";
import { A4 } from "../documents/fiche-a4.js";
import { deLEleve, libelleDuPositionnement } from "./bilan-de-l-eleve.js";
import { cssImpressionBilan } from "./resultats-bilan.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./bilan-de-l-eleve.js").BilanDeLEleve} BilanDeLEleve */
/** @typedef {import("./bilan-de-l-eleve.js").DisciplineDuBilan} DisciplineDuBilan */

/** Ce que cette page ajoute aux règles des autres bilans : le tableau, les signatures et la légende. */
const CSS_DU_BILAN_D_UN_ELEVE = [
  ".bilanEleveTableau{width:100%;border-collapse:collapse;font-size:10.5pt;margin-bottom:5mm}",
  ".bilanEleveTableau th,.bilanEleveTableau td{border:.3mm solid var(--rf-contour-case);padding:2mm 2.5mm;text-align:left;vertical-align:top;line-height:1.35}",
  ".bilanEleveTableau thead th{background:var(--rf-fond-calme)}.bilanEleveTableau th:nth-child(1){width:21%}.bilanEleveTableau .bilanEleveTexte{width:40%}",
  ".bilanEleveTableau ul{list-style:none;margin:0;padding:0;font-size:9.5pt}.bilanEleveTableau li{display:flex;gap:1.5mm;padding:.4mm 0}",
  ".bilanEleveTableau li .resultatsNiveauSigne{flex:none;min-width:11mm}.bilanElevePositionnement{display:block;font-weight:400;font-size:9.5pt;margin-top:1mm}",
  ".bilanEleveTexte{white-space:pre-line}.bilanEleveSignatures{display:flex;gap:6mm;margin-top:6mm;break-inside:avoid}",
  ".bilanEleveSignatures div{flex:1;height:22mm;border:.3mm solid var(--rf-contour-case);padding:2mm 3mm;font-size:9.5pt}",
].join("");

/** Le positionnement d'une discipline, avec son signe s'il en a un. @param {string} positionnement */
function positionnementEnToutesLettres(positionnement) {
  const signe = positionnement === "NE" ? "" : Resultats.niveauAvecSigne(positionnement);
  return html`<span class="bilanElevePositionnement">${signe} ${libelleDuPositionnement(positionnement)}</span>`;
}
/** Une ligne du tableau : la discipline et son positionnement, ce qui a été évalué, le texte de l'enseignant.
 *  @param {DisciplineDuBilan} discipline @param {boolean} avecTextes le tableau a une colonne pour ces textes */
function ligneDeLaDiscipline({ nom, positionnement, competences, appreciation }, avecTextes) {
  const position = positionnement ? positionnementEnToutesLettres(positionnement) : "",
    evaluees = competences.map(
      ({ libelle, code, observation }) =>
        html`<li>${code ? Resultats.niveauAvecSigne(code) : html`<b class="resultatsNiveauSigne">${svg("coche")}</b>`}<span>${libelle}${
          observation ? html`<small class="resultatsObservationEcrite">${majuscule(observation)}</small>` : ""
        }</span></li>`
    );
  return html`<tr><th>${nom}${position}</th><td><ul>${evaluees}</ul></td>${avecTextes ? html`<td class="bilanEleveTexte">${appreciation}</td>` : ""}</tr>`;
}
/** Le tableau des disciplines ; sans aucun texte de l'enseignant, il n'a pas de colonne vide. @param {DisciplineDuBilan[]} disciplines */
function tableauDesDisciplines(disciplines) {
  if (!disciplines.length) return "";
  const avecTextes = disciplines.some(({ appreciation }) => appreciation),
    titreDesTextes = avecTextes ? html`<th class="bilanEleveTexte">Appréciation</th>` : "";
  return html`<table class="bilanEleveTableau"><thead><tr><th>Discipline</th><th>Ce qui a été évalué</th>${titreDesTextes}</tr></thead>
    <tbody>${disciplines.map(discipline => ligneDeLaDiscipline(discipline, avecTextes))}</tbody></table>`;
}
/** La page d'un élève. @param {BilanDeLEleve} bilan */
function pageDuBilan({ eleve, sousTitre, disciplines, generale }) {
  const texteGeneral = generale
    ? html`<div class="resultatsBilanAppreciationGenerale"><h3>Appréciation générale</h3><p>${generale}</p></div>`
    : "";
  const montres = disciplines.flatMap(({ positionnement, competences }) => [
    positionnement,
    ...competences.map(({ code }) => code),
  ]);
  return A4.pageSuivie(
    html`<div class="ficheA4EnTete"><h1>Bilan ${deLEleve(eleve)}</h1><div class="ficheA4PrenomDate">${sousTitre}</div></div>`,
    html`${tableauDesDisciplines(disciplines)}${texteGeneral}
      <div class="bilanEleveSignatures"><div>L'enseignant ou l'enseignante</div><div>La famille</div></div>
      ${Resultats.legendeDesNiveauxHtml(montres)}`
  );
}
/** Imprime ces bilans, chacun sur sa feuille. @param {string} titre le nom du document @param {BilanDeLEleve[]} bilans */
function imprimerLesBilans(titre, bilans) {
  const css = cssImpressionBilan(Resultats.cssCodes()) + CSS_DU_BILAN_D_UN_ELEVE;
  A4.imprimer(titre, bilans.map(pageDuBilan), { css, aSuivre: true });
}

export { imprimerLesBilans };
