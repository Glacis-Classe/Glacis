/* STRUCTURE DE L'ÉCOLE, MORCEAUX DE PAGE : les lignes, cartes, étiquettes et boutons que l'écran des classes et celui
   des propositions assemblent (une ligne de niveau, l'effectif d'un niveau dans une classe, les étiquettes d'une
   proposition, les boutons « jamais en double » et « cours double souhaité »…), et les petits textes qui les
   accompagnent (le reste d'un niveau, le pluriel, le nombre de cours doubles).
   Couche : fonctions (preparer/). Emploie seulement le socle (page : html ; icônes) ; employé par structure-ecole.js
     et structure-ecole-propositions.js.
   Données : aucune ; chaque fonction reçoit ce qu'elle dessine.
   Accroches : aucune.
   Pourquoi ainsi : sortis de structure-ecole.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; ce sont des fonctions libres qui ne touchent ni la page ni les données, donc faciles à lire une à une. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { A4 } from "../documents/fiche-a4.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les fonds du tableau de répartition imprimé. */
const COULEURS_REPARTITION = Object.freeze({
  fondDEntete: "#eef1f5",
  fondDeTotal: "#f6f7f9",
});

/** @typedef {import("./structure-ecole.js").BilanDeStructure} BilanDeStructure */
/** @typedef {import("./structure-ecole.js").Scenario} Scenario */
/** @typedef {import("./structure-ecole.js").NiveauDeLEcole} NiveauDeLEcole */
/** @typedef {import("./structure-ecole.js").NiveauReparti} NiveauReparti */
/** @typedef {import("./structure-ecole.js").ClasseDeLEcole} ClasseDeLEcole */
/** @typedef {import("./structure-ecole.js").ReglagesDeRecherche} ReglagesDeRecherche */
/** @typedef {import("./structure-ecole.js").PropositionDeStructure} PropositionDeStructure */

/** L'état d'un reste à répartir : 0 = juste, positif = il reste des élèves, négatif = trop.
 *  @param {number} reste @returns {string} */
function etatDuReste(reste) {
  if (reste === 0) return "ok";
  if (reste > 0) return "reste";
  return "structureTrop";
}

/** Le reste d'un niveau, écrit : « ✓ 0 », le nombre d'élèves qui restent, ou « … (trop) ».
 *  @param {number} reste @returns {string|number} */
function resteAffiche(reste) {
  if (reste === 0) return "✓ 0";
  if (reste > 0) return reste;
  return `${reste} (trop)`;
}

/** L'effectif d'un niveau dans une classe.
 *  @param {ClasseDeLEcole} classe @param {NiveauDeLEcole} niveau @param {number} i rang de la classe @returns {string} */
function repartitionDuNiveauHtml(classe, niveau, i) {
  return html`<label class="${classe.repartition?.[niveau.n] !== undefined ? "on" : ""}"><span>${niveau.n}</span><input type="number" aria-label="${niveau.n} dans cette classe" min="0" max="40" \
data-niveau-repartition="${niveau.n}" data-champ-structure="r${i}-${niveau.n}" value="${classe.repartition?.[niveau.n] ?? ""}" placeholder="–"></label>`;
}

/** L'effectif d'un niveau sur la page imprimée, et ce qui reste à répartir (ou est en trop).
 *  @param {NiveauReparti} niveau @returns {string} */
function effectifImprimeHtml(niveau) {
  let reste = "";
  if (niveau.reste)
    reste = html`<br><small>${niveau.reste > 0 ? `reste ${niveau.reste}` : `${-niveau.reste} en trop`}</small>`;
  return html`<td class="effectifDeClasse">${niveau.effectif || 0}${reste}</td>`;
}

/** Une rangée de boutons exclusifs pour un réglage de la recherche de structures.
 *  @param {string} cle @param {string|number} valeurChoisie @param {Array<[string|number, string]>} options
 *  @returns {string} */
function segmentDeGenerationHtml(cle, valeurChoisie, options) {
  /** @param {[string|number, string]} option */
  const bouton = ([valeur, texte]) =>
    html`<button class="btn${String(valeurChoisie) === String(valeur) ? " on" : ""}" data-generation-cle="${cle}" data-generation-valeur="${valeur}">${texte}</button>`;
  return html`<span class="boutonsSegmentes">${options.map(bouton)}</span>`;
}

/** Le « s » du pluriel. @param {number} nombre @returns {string} */
function pluriel(nombre) {
  return nombre > 1 ? "s" : "";
}

/** « 2 cours doubles · 1 cours triple ». @param {PropositionDeStructure} proposition @returns {string} */
function coursMultiplesTexte(proposition) {
  const doubles = proposition.doubles ? `${proposition.doubles} cours double${pluriel(proposition.doubles)}` : "";
  const triples = proposition.triples ? `${proposition.triples} cours triple${pluriel(proposition.triples)}` : "";
  return `${doubles}${proposition.doubles && proposition.triples ? " · " : ""}${triples}`;
}

/** L'étiquette d'un cours double souhaité : obtenu, ou combien il en manque.
 *  @param {string} voulu @param {number} nombreVoulu @param {PropositionDeStructure} proposition @returns {string} */
function etiquetteDuVouluHtml(voulu, nombreVoulu, proposition) {
  const nombre = proposition.avec[voulu] || 0;
  if (nombre >= nombreVoulu)
    return html`<span class="structureEtiquette ok">✓ ${nombre > 1 ? nombre + " " : ""}${voulu}</span>`;
  const manque = nombre ? `${nombre} ${voulu} sur ${nombreVoulu}` : `sans ${voulu}`;
  return html`<span class="structureEtiquette structureTrop">${manque}</span>`;
}

/** Les étiquettes d'une proposition : cours doubles ou triples, cours souhaités, écart des effectifs, classes lourdes.
 *  @param {PropositionDeStructure} proposition @param {Object<string, number>} comptesVoulus @param {number} seuil
 *  @returns {string[]} */
function etiquettesDeLaPropositionHtml(proposition, comptesVoulus, seuil) {
  return [
    proposition.doubles + proposition.triples === 0
      ? html`<span class="structureEtiquette ok">aucun cours double</span>`
      : html`<span class="structureEtiquette">${coursMultiplesTexte(proposition)}</span>`,
    ...Object.entries(comptesVoulus).map(([voulu, nombreVoulu]) =>
      etiquetteDuVouluHtml(voulu, nombreVoulu, proposition)
    ),
    html`<span class="structureEtiquette${proposition.max - proposition.min <= 2 ? " ok" : ""}">de ${proposition.min} à ${proposition.max} élèves</span>`,
    proposition.lourdes
      ? html`<span class="structureEtiquette structureTrop">${proposition.lourdes} au-delà de ${seuil}</span>`
      : "",
  ];
}

/** Une classe d'une proposition : son nom, ses niveaux (cours à plusieurs niveaux) et son effectif.
 *  @param {Object<string, number>} repartition @param {number} total @param {string} nom @param {number} seuil
 *  @returns {string} */
function ligneDeClasseHtml(repartition, total, nom, seuil) {
  const cles = Object.keys(repartition);
  const niveaux = cles.length > 1 ? cles.map(niveau => `${repartition[niveau]} ${niveau}`).join(" + ") : "";
  return html`<tr class="${cles.length > 1 ? "dbl" : ""}${total > seuil ? " lourd" : ""}"><td>${nom}</td><td>${niveaux}</td><td class="effectifDeClasse">${total}</td></tr>`;
}

/** Au-delà du seuil en moyenne : combien de classes essayer.
 *  @param {number} moy @param {number} seuil @param {number} total @returns {string} */
function alerteDeMoyenneHtml(moy, seuil, total) {
  if (!(moy > seuil)) return "";
  return html` — <span class="structureAlerte">au-delà de ${seuil} : essayez ${Math.ceil(total / seuil)} classes</span>`;
}

/** Les niveaux qu'on peut interdire en cours double.
 *  @param {NiveauDeLEcole[]} niveauxPresents @param {ReglagesDeRecherche} generation @returns {string} */
function boutonsSeulsHtml(niveauxPresents, generation) {
  /** @param {NiveauDeLEcole} niveau */
  const bouton = niveau =>
    html`<button class="btn mini${generation.seuls.includes(niveau.n) ? " on" : ""}" data-seul="${niveau.n}">${niveau.n}</button>`;
  return niveauxPresents.length ? html`${niveauxPresents.map(bouton)}` : "—";
}

/** Un cours double qu'on peut souhaiter : demandé (avec son nombre, un de moins, un de plus) ou non.
 *  @param {string} voulu @param {Object<string, number>} comptesVoulus @returns {string} */
function boutonDuVouluHtml(voulu, comptesVoulus) {
  if (!comptesVoulus[voulu]) return html`<button class="btn mini" data-voulu="${voulu}">${voulu}</button>`;
  return html`<span class="structureVoulu"><button class="btn mini on" data-voulu="${voulu}" title="Ne plus le demander">${voulu}</button><button class="btn mini" data-effectif-voulu="${voulu}" \
data-ecart-voulu="-1" title="Un de moins">${svg("moins")}</button><b>×${comptesVoulus[voulu]}</b><button class="btn mini" data-effectif-voulu="${voulu}" data-ecart-voulu="1" \
title="Un de plus">${svg("ajouter")}</button></span>`;
}

/** Sur la page imprimée : le nombre de cours à plusieurs niveaux d'une proposition.
 *  @param {PropositionDeStructure} proposition @returns {string} */
function coursAPlusieursNiveauxTexte(proposition) {
  const nombre = proposition.doubles + proposition.triples;
  return nombre ? `${nombre} cours à plusieurs niveaux` : "aucun cours double";
}

/** La feuille de style de la structure imprimée : tableau des classes (nom, répartition, effectif, enseignant) et
 *  tableau des effectifs par niveau. @returns {string} */
function feuilleDeLaStructureImprimee() {
  return (
    `.structureRepartition{width:100%;border-collapse:collapse;font-size:12.5pt}.structureRepartition ` +
    `th,.structureRepartition td{border:1.2px solid ${COULEURS_PREPARER.trait};padding:2mm 3mm;text-align:left}.structureRepartition ` +
    `th{background:${COULEURS_REPARTITION.fondDEntete}}.structureRepartition td.n{text-align:center;font-weight:700}.structureRepartition ` +
    `tfoot td{background:${COULEURS_REPARTITION.fondDeTotal};font-weight:700}.structureTitreImpression{font-size:13pt;margin:6mm 0 ` +
    `2mm}.structureTableauNiveaux th,.structureTableauNiveaux ` +
    `td{text-align:center}.structureRepartition small{font-weight:400;color:${COULEURS_PREPARER.alerte}}`
  );
}

/** La page imprimée de la structure : le tableau des classes (nom, répartition, effectif, enseignant) et celui des
 *  effectifs par niveau. @param {Scenario} scenario @param {BilanDeStructure} bornes
 *  @param {(classe: ClasseDeLEcole) => string} nomAuto le nom d'une classe sans nom @returns {string} */
function pageDeLaStructureImprimeeHtml(scenario, bornes, nomAuto) {
  const lignes = html`${bornes.classes.map(
    bouton =>
      html`<tr><td><b>${bouton.nom || nomAuto(bouton)}</b></td><td>${
        Object.entries(bouton.repartition || {})
          .filter(([, effectif]) => effectif !== undefined)
          .map(([niveau, effectif]) => `${effectif} ${niveau}`)
          .join(" + ") || "—"
      }</td><td class="effectifDeClasse">${bouton.total}</td><td>${bouton.enseignant || ""}</td></tr>`
  )}`;
  return A4.page(
    html`<div class="ficheA4EnTete"><h1>Structure de l'école<small>${scenario.nom}</small></h1><div class="ficheA4PrenomDate">${dateTexte(maintenant())}</div></div>
  <table class="structureRepartition"><thead><tr><th>Classe</th><th>Répartition</th><th>Effectif</th><th>Enseignant·e</th></tr></thead><tbody>${lignes}</tbody>
  <tfoot><tr><td>${bornes.classes.length} classes</td>\
<td>moyenne ${(bornes.classes.length ? bornes.totalReparti / bornes.classes.length : 0).toFixed(1).replace(".", ",")} élèves par classe</td>\
<td class="effectifDeClasse">${bornes.totalReparti}</td><td></td></tr></tfoot></table>
  <h2 class="structureTitreImpression">Effectifs par niveau</h2>\
<table class="structureRepartition structureTableauNiveaux"><thead>\
<tr>${bornes.niveaux.map(niveau => html`<th>${niveau.n}</th>`)}<th>Total</th></tr></thead>
  <tbody><tr>${bornes.niveaux.map(effectifImprimeHtml)}<td class="effectifDeClasse">\
<b>${bornes.total}</b></td></tr></tbody></table>`,
    "paysage"
  );
}

export {
  etatDuReste,
  resteAffiche,
  repartitionDuNiveauHtml,
  segmentDeGenerationHtml,
  etiquettesDeLaPropositionHtml,
  ligneDeClasseHtml,
  alerteDeMoyenneHtml,
  boutonsSeulsHtml,
  boutonDuVouluHtml,
  coursAPlusieursNiveauxTexte,
  feuilleDeLaStructureImprimee,
  pageDeLaStructureImprimeeHtml,
};
