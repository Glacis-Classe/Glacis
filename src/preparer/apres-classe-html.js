/* PRÉPARER › LE JOUR, MORCEAUX DE PAGE : les boutons, étiquettes et bandes que le bilan et la préparation du jour
   assemblent (bouton « Reporter la suite… », report fait, boutons du statut, suite d'un report,
   source du jour préparé, étiquettes et rappels du jour, pastille de niveau, activités des autres niveaux).
   Couche : fonctions (preparer/). Emploie le socle, le calendrier, les rappels et les élèves (niveaux de la classe) ;
     employé par apres-classe.js, apres-classe-reports.js et apres-classe-preparation.js.
   Données : chaque fonction reçoit ce qu'elle dessine ; sourceDuPlanHtml demande si le remplaçant a changé ce jour.
   Accroches : aucune.
   Pourquoi ainsi : sortis de apres-classe.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; ce sont des fonctions libres qui ne touchent ni la page ni les données. */
import { Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { dateTexte, plage } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { coursDouble, marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Rappels } from "../entete/rappels.js";
import {
  compteCommeFait,
  estAReprendre,
  signeDuStatut,
  STATUTS,
  STATUTS_A_CHOISIR,
} from "../journee/statuts-du-bilan.js";

/** @typedef {import("./apres-classe.js").CreneauDuJour} CreneauDuJour */
/** @typedef {import("./apres-classe.js").EntreeDuBilan} EntreeDuBilan */
/** @typedef {import("./apres-classe.js").SuiteProposee} SuiteProposee */

/** Le bouton « Reporter la suite… » d'une activité à reprendre et pas encore reportée (« Revoir un autre jour… » si la
 *  séance est allée au bout).
 *  @param {string|undefined} statut @param {EntreeDuBilan|null|undefined} entree @returns {string} */
function boutonReporterHtml(statut, entree) {
  if (!estAReprendre(statut) || entree?.reporte) return "";
  // séance allée au bout : il n'en reste pas une suite, mais une notion à revoir
  const [nom, bulle] = compteCommeFait(statut)
    ? ["Revoir un autre jour…", "Écrire cette notion à revoir dans un autre jour"]
    : ["Reporter la suite…", "Reporter la suite à un autre jour"];
  return html`<button class="btn mini journeeReportBouton" data-rep title="${bulle}">${svg("flecheCoude")} ${nom}</button>`;
}

/** Une activité déjà reportée : le jour et l'activité où va la suite, et « annuler ».
 *  @param {EntreeDuBilan|null|undefined} entree @returns {string} */
function reportFaitHtml(entree) {
  if (!entree?.reporte) return "";
  const jour = dateTexte(dateDuTexte(entree.reporte.date)).split(" ").slice(0, 3).join(" ");
  return html`<span class="journeeReport">${svg("flecheCoude", "iconeSvg iconeDansTexte")}Reporté au ${jour} (${entree.reporte.titre}) <button class="btn mini" \
    data-annrep>annuler</button></span>`;
}

/** Les quatre boutons du bilan d'une activité : faite, en partie, à revoir, pas faite.
 *  @param {string|undefined} statut @returns {string} */
function statutsDuBilanHtml(statut) {
  return html`${STATUTS_A_CHOISIR.map(
    statutPropose =>
      html`<button class="btn${statut === statutPropose ? " on" : ""}" data-statut-seance="${statutPropose}" title="${STATUTS[statutPropose].nom}">${signeDuStatut(statutPropose)}</button>`
  )}`;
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

/** D'où vient le jour préparé (préparé ici, cahier journal, ou l'emploi du temps) et le bouton pour l'effacer. Pour un
 *  remplaçant, le bouton n'efface que ses propres changements : la préparation de l'enseignant revient.
 *  @param {{source?: string}|null|undefined} plan @param {string} jour @returns {string} */
function sourceDuPlanHtml(plan, jour) {
  if (!plan) return html`${svg("calendrier")} D'après l'emploi du temps : rien n'est encore préparé pour ce jour.`;
  const source = /^Préparé/.test(plan.source || "") ? plan.source : "Préparé : " + (plan.source || "");
  if (ModeRemplacant.actif() && !TravailRemplacant.programme(jour)) return html`${svg("cahierJ")} ${source}`;
  const [nom, bulle] = ModeRemplacant.actif()
    ? ["Revenir au programme de l'enseignant", "Effacer vos changements de ce jour"]
    : ["Revenir à l'emploi du temps", "Effacer la préparation de ce jour"];
  return html`${svg("cahierJ")} ${source} <button class="btn mini" id="apresClasseRevenirAuType" title="${bulle}">${nom}</button>`;
}

/** Les étiquettes du calendrier et les rappels du jour.
 *  @param {import("../calendrier/calendrier.js").Etiquette[]} tags @param {Array<{type: string, heure?: string, texte?: string}>} rappels @returns {string} */
function infosDuJourHtml(tags, rappels) {
  if (!(tags.length || rappels.length)) return "";
  /** Un rappel du jour : son icône puis son texte. @param {{type: string, heure?: string, texte?: string}} rappel */
  const rappelHtml = rappel => {
    const icone = rappel.type === "alarme" ? html`${svg("cloche")} ${Rappels.heure(rappel.heure)}` : svg("notes");
    return html`<span class="journeeRappel">${icone} ${rappel.texte || Rappels.libelle(rappel)}</span>`;
  };
  const etiquettes = tags.map(texte => Calendrier.tagHtml(texte));
  return html`<div class="journeeInformations">${etiquettes.flatMap((etiquette, i) => [i ? " " : "", etiquette])}${rappels.map(rappelHtml)}</div>`;
}

/** La pastille du niveau (cours double) ou de l'activité en parallèle d'une carte.
 *  @param {CreneauDuJour} seance @returns {string} */
function pastilleDeNiveauHtml(seance) {
  if (coursDouble()) {
    const marque = seance.niveau ? marqueDuNiveau(seance.niveau) : " tous";
    return html`<span class="pastilleNiveau${marque}">${seance.niveau || "Tous"}</span>`;
  }
  if (seance.parallele)
    return html`<span class="pastilleNiveau pastilleParallele" title="En même temps que l'activité de la classe (atelier, groupe)">∥</span>`;
  return "";
}

/** Ce que font les autres niveaux pendant une activité de la classe (cours double) : leur titre, leur description, et ce qui
 *  leur est écrit ce jour-là, dont la suite d'un report. @param {CreneauDuJour} seance */
function variantesDesNiveauxHtml({ variantesParNiveau, titre }) {
  if (!coursDouble()) return "";
  const niveaux = niveauxClasse().filter(niveau => variantesParNiveau?.[niveau]);
  return html`${niveaux.map(niveau => {
    const variante = /** @type {Object<string, import("../journee/edt-modele.js").VarianteDeNiveau>} */ (
        variantesParNiveau
      )[niveau],
      textes = [variante.detail, variante.contenu].filter(Boolean).join(" · ");
    return html`<div class="journeeDetail"><span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span> \
<b>${variante.titre || titre}</b>${textes && html` · ${textes}`}</div>`;
  })}`;
}

export {
  boutonReporterHtml,
  reportFaitHtml,
  statutsDuBilanHtml,
  suiteDuReportHtml,
  sourceDuPlanHtml,
  infosDuJourHtml,
  pastilleDeNiveauHtml,
  variantesDesNiveauxHtml,
};
