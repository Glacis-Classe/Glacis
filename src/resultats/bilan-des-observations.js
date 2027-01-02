/* Le bilan de ce qui s'observe au lieu de se noter : les tableaux « Par compétence » de la maternelle et de la vie affective, et la
   ligne d'une compétence observée dans le bilan d'un élève.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (icônes, page), eleves/ (l'ordre des
     prénoms) et observations.js.
   Données : lit les évaluations et les compétences par Resultats ; n'écrit rien.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; resultats-bilan.js les place à l'écran et sur le papier.
   Pourquoi ainsi : aucun pourcentage n'y paraît. Les notes posées avant y restent, dans leur propre colonne. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { majuscule } from "../coeur/temps.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { jourEntier, observationEnToutesLettres } from "./observations.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    tableauSansNoteHtml: (titres: string[], competences: Competence[], casesDe: (competence: Competence) => Array<MorceauHtml | string>) => MorceauHtml | string,
 *    tableauDesObservationsHtml: (competences: Competence[]) => MorceauHtml | string,
 *    tableauDesSeancesHtml: (competences: Competence[]) => MorceauHtml | string,
 *    ligneDuBilanEleveHtml: (competence: Competence, eleve: string) => MorceauHtml}} MembresDuBilanDesObservations */

/** « 1 observation », « 3 observations » ; vide s'il n'y en a pas. @param {number} nombre */
function nombreDObservations(nombre) {
  if (!nombre) return "";
  return nombre > 1 ? `${nombre} observations` : "1 observation";
}

/** @type {MembresDuBilanDesObservations & ThisType<ResultatsComplet>} */
const membresDuBilanDesObservations = {
  /** Un tableau : la compétence, ces colonnes, puis les notes posées avant s'il y en a ; vide sans compétence. */
  tableauSansNoteHtml(titres, competences, casesDe) {
    if (!competences.length) return "";
    const notees = new Set(
        competences.filter(({ id }) => Object.values(this.donnees().evals[id] || {}).some(({ code }) => code))
      ),
      colonnes = [...titres, ...(notees.size ? ["Notes posées avant"] : [])];
    const ligne = (/** @type {Competence} */ competence) => [
      ...casesDe(competence),
      ...(notees.size ? [this.notesDAvantHtml(competence)] : []),
    ];
    return html`<table class="resultatsBilanClasseTableau"><thead><tr><th>Compétence</th>${colonnes.map(titre => html`<th>${titre}</th>`)}</tr></thead>
      <tbody>${competences.map(
        competence =>
          html`<tr><td>${competence.lib}</td>${ligne(competence).map(contenu => html`<td class="resultatsBilanNoms">${contenu}</td>`)}</tr>`
      )}</tbody></table>`;
  },
  /** Les compétences de maternelle : qui a été observé, et qui ne l'est pas encore. */
  tableauDesObservationsHtml(competences) {
    const listeEleves = OrdreDesPrenoms.eleves("resultats");
    return this.tableauSansNoteHtml(["Observés", "Pas encore observés"], competences, ({ id }) => {
      const observes = listeEleves.filter(eleve => this.observationDe(id, eleve)),
        autres = listeEleves.filter(eleve => !this.observationDe(id, eleve));
      return [observes, autres].map(groupe => (groupe.length === listeEleves.length ? "tous" : groupe.join(", ")));
    });
  },
  /** Les compétences de vie affective : la séance faite avec la classe. */
  tableauDesSeancesHtml(competences) {
    return this.tableauSansNoteHtml(["Séance"], competences, ({ seance }) => [
      seance ? `Faite le ${jourEntier(seance)}` : "Pas encore faite",
    ]);
  },
  /** Une compétence dans le bilan d'un élève : sa note (ou le signe d'une observation), le libellé, et ce qui a été vu. */
  ligneDuBilanEleveHtml(competence, eleve) {
    const code = this.codeDe(competence.id, eleve),
      observation = this.observationDe(competence.id, eleve);
    /** @type {string} */
    let valeur = html`<i>—</i>`;
    if (observation) valeur = html`<b class="resultatsNiveauSigne">${svg("coche")}</b>`;
    if (code) valeur = this.niveauAvecSigne(code);
    const phrase = observation
      ? html`<small class="resultatsObservationEcrite">${majuscule(observationEnToutesLettres(observation))}</small>`
      : "";
    return html`<li><span class="resultatsBilanEleveValeur">${valeur}</span><span>${competence.lib}${phrase}</span></li>`;
  },
};
Resultats.declarerPartie(membresDuBilanDesObservations);

export { nombreDObservations };
