/* PRÉPARER › LE JOUR, MORCEAUX DE PAGE : les boutons, étiquettes et bandes que le bilan et la préparation du jour
   assemblent (bouton « Reporter la suite… », report fait, boutons fait / en partie / pas fait, suite d'un report,
   source du jour préparé, étiquettes et rappels du jour, pastille de niveau, bande d'une pause).
   Couche : fonctions (preparer/). Emploie le socle, le calendrier, les rappels et les élèves (niveaux de la classe) ;
     employé par apres-classe.js, apres-classe-reports.js et apres-classe-preparation.js.
   Données : aucune ; chaque fonction reçoit ce qu'elle dessine.
   Accroches : aucune.
   Pourquoi ainsi : sortis de apres-classe.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; ce sont des fonctions libres qui ne touchent ni la page ni les données. */
import { Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { dateTexte, plage } from "../coeur/temps.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Rappels } from "../entete/rappels.js";
import { STATUTS } from "../journee/deroule.js";

/** @typedef {import("./apres-classe.js").CreneauDuJour} CreneauDuJour */
/** @typedef {import("./apres-classe.js").EntreeDuBilan} EntreeDuBilan */
/** @typedef {import("./apres-classe.js").SuiteProposee} SuiteProposee */

/** Le bouton « Reporter la suite… » d'une activité pas (entièrement) faite et pas encore reportée.
 *  @param {string|undefined} statut @param {EntreeDuBilan|null|undefined} entree @returns {string} */
function boutonReporterHtml(statut, entree) {
  if (!["partiel", "nonfait", "passe"].includes(/** @type {string} */ (statut)) || entree?.reporte) return "";
  return html`<button class="btn mini journeeReportBouton" data-rep title="Reporter la suite à un autre jour">${svg("flecheCoude")} Reporter la suite…</button>`;
}

/** Une activité déjà reportée : le jour et l'activité où va la suite, et « annuler ».
 *  @param {EntreeDuBilan|null|undefined} entree @returns {string} */
function reportFaitHtml(entree) {
  if (!entree?.reporte) return "";
  const jour = dateTexte(dateDuTexte(entree.reporte.date)).split(" ").slice(0, 3).join(" ");
  return html`<span class="journeeReport">${svg("flecheCoude", "iconeSvg iconeDansTexte")}Reporté au ${jour} (${entree.reporte.titre}) <button class="btn mini" \
    data-annrep>annuler</button></span>`;
}

/** Les trois boutons du bilan d'une activité : fait, en partie, pas fait.
 *  @param {string|undefined} statut @returns {string} */
function statutsDuBilanHtml(statut) {
  return html`${
    /** @type {Array<keyof typeof STATUTS>} */ (["fait", "partiel", "nonfait"]).map(
      statutPropose =>
        html`<button class="btn${statut === statutPropose ? " on" : ""}" data-statut-seance="${statutPropose}" title="${STATUTS[statutPropose].nom}">${STATUTS[statutPropose].icone}</button>`
    )
  }`;
}

/** Dans la fenêtre des reports : où ira la suite, ou pourquoi elle ne peut pas être reportée d'ici.
 *  @param {boolean} libre @param {SuiteProposee|null} suggestion @param {CreneauDuJour|null|undefined} creneau
 *  @returns {string} */
function suiteDuReportHtml(libre, suggestion, creneau) {
  if (libre)
    return `→ ${dateTexte(/** @type {SuiteProposee} */ (suggestion).date)} · ${plage(/** @type {CreneauDuJour} */ (creneau))} · ${/** @type {CreneauDuJour} */ (creneau).titre}`;
  if (creneau) return "Ce créneau reçoit déjà une suite : à reporter depuis le bilan.";
  return "Aucun créneau de la même matière dans les quatre semaines : à reporter depuis le bilan.";
}

/** D'où vient le jour préparé (préparé ici, cahier journal, ou l'emploi du temps) et le bouton pour l'effacer.
 *  @param {{source?: string}|null|undefined} plan @returns {string} */
function sourceDuPlanHtml(plan) {
  if (!plan) return html`${svg("calendrier")} D'après l'emploi du temps : rien n'est encore préparé pour ce jour.`;
  const source = /^Préparé/.test(plan.source || "") ? plan.source : "Préparé : " + (plan.source || "");
  return html`${svg("cahierJ")} ${source} <button class="btn mini" id="apresClasseRevenirAuType" title="Effacer la préparation de ce jour">Revenir à l'emploi du temps</button>`;
}

/** Les étiquettes du calendrier et les rappels du jour.
 *  @param {import("../calendrier/calendrier.js").Etiquette[]} tags @param {Array<{type: string, heure?: string, texte?: string}>} rappels @returns {string} */
function infosDuJourHtml(tags, rappels) {
  if (!(tags.length || rappels.length)) return "";
  /** Un rappel du jour : son icône puis son texte. @param {{type: string, heure?: string, texte?: string}} rappel */
  const rappelHtml = rappel => {
    const icone = rappel.type === "alarme" ? html`${svg("cloche")} ${Rappels.heure(rappel.heure)}` : svg("notes");
    return html`<span class="journeeRappel">${icone} ${rappel.texte}</span>`;
  };
  const etiquettes = tags.map(texte => Calendrier.tagHtml(texte));
  return html`<div class="journeeInformations">${etiquettes.flatMap((etiquette, i) => [i ? " " : "", etiquette])}${rappels.map(rappelHtml)}</div>`;
}

/** La pastille du niveau (cours double) ou de l'activité en parallèle d'une carte.
 *  @param {CreneauDuJour} seance @returns {string} */
function pastilleDeNiveauHtml(seance) {
  if (coursDouble()) {
    const deuxieme = seance.niveau && seance.niveau !== niveauxClasse()[0] ? " n2" : "";
    return html`<span class="pastilleNiveau${deuxieme}${seance.niveau ? "" : " tous"}">${seance.niveau || "Tous"}</span>`;
  }
  if (seance.parallele)
    return html`<span class="pastilleNiveau pastilleParallele" title="En même temps que l'activité de la classe (atelier, groupe)">∥</span>`;
  return "";
}

export {
  boutonReporterHtml,
  reportFaitHtml,
  statutsDuBilanHtml,
  suiteDuReportHtml,
  sourceDuPlanHtml,
  infosDuJourHtml,
  pastilleDeNiveauHtml,
};
