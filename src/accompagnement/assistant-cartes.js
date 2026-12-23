/* L'assistant, les morceaux de page des conseils : carte d'un conseil, bouton de geste, ligne du journal « Ce que j'ai
   fait », ligne du réglage « Ce que l'assistant peut faire ».
   Couche : haut (accompagnement/). Emploie le registre des actions (coeur/actions.js), les icônes et le socle ; employé par assistant.js.
   Données : aucune : ne fait que fabriquer du HTML (html`…`).
   Accroches : aucune.
   Pourquoi ainsi : sorti de assistant.js pour tenir sous 400 lignes de code ; ces fonctions ne lisent aucun état de l'assistant. */

import { ouvrirRubriqueReglages } from "./reglages.js";
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { svg } from "../coeur/icones.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { heureTexte } from "../coeur/temps.js";
import { Appel } from "../eleves/appel.js";
import { PanneauAppel } from "../eleves/panneau-eleves.js";
import { Rappels } from "../entete/rappels.js";
import { Preparer } from "../preparer/preparer.js";

/** @typedef {import("./assistant.js").ConseilDeAssistant} ConseilDeAssistant */
/** @typedef {import("../coeur/actions.js").GesteDAction} GesteDAction */

/** une ligne du réglage « Ce que l'assistant peut faire » : l'action et ses modes possibles
 *  @param {import("../coeur/actions.js").Action} action */
function ligneDuReglageHtml(action) {
  const modes = ["non", "proposer", "auto"]
    .filter(mode => mode === "non" || action.niveaux.includes(mode))
    .map(mode => {
      const nomDuMode =
        mode === "proposer" && typeof action.faire !== "function"
          ? "Signaler"
          : /** @type {Record<string, string>} */ (Actions.MODES)[mode];
      return html`<button class="btn${Actions.mode(action) === mode ? " on" : ""}" data-mode="${mode}" \
aria-pressed="${Actions.mode(action) === mode}">${nomDuMode}</button>`;
    });
  return html`<div class="assistantReglageLigne" data-action="${action.id}"><div class="assistantReglageTexte"><b>${svg(action.icone)} ${action.nom}</b>\
<small>${action.description}</small></div>
      <div class="boutonsSegmentes" role="group" aria-label="${action.nom}">${modes}</div></div>`;
}
/** l'écran qu'ouvre le bouton d'un conseil : l'appel, les rappels, Préparer, ou les mises à jour des Réglages */
/** @param {ConseilDeAssistant} x */
function ouvrirLEcranDuConseil(x) {
  if (x.action === "appel") {
    Appel.retablir({ demi: null });
    const fenetre = $("#panneau-appel");
    if (fenetre) {
      Panneaux.devant(fenetre);
      PanneauAppel.rendre();
    } else PanneauAppel.ouvrir();
  } else if (x.action === "rappels") {
    const fenetre = $("#panneau-rappels");
    if (fenetre) Panneaux.devant(fenetre);
    else Rappels.ouvrir();
  } else if (x.action === "preparer") Preparer.ouvrir("jour", dateDuTexte(x.date));
  else if (x.action === "edt") Preparer.ouvrir("type");
  else if (x.action === "majs") ouvrirRubriqueReglages("systeme");
}
/** « s » quand il y en a plusieurs */
function sSiPlusieurs(/** @type {number} */ nombre) {
  return nombre > 1 ? "s" : "";
}
/* l'icône d'un conseil sans icône à lui, selon sa règle */
const ICONES_DES_REGLES = new Map([
  ["appel", "eleves"],
  ["documents", "dossier"],
  ["version", "actualiser"],
]);
/** la carte d'un conseil : titre, raison dépliable, bouton d'action ou gestes, Plus tard et Masquer */
/** @param {ConseilDeAssistant} conseil */
function carteDeConseilHtml(conseil) {
  const icone = conseil.icone || (ICONES_DES_REGLES.get(conseil.regle) ?? "assistant");
  const bouton =
    conseil.bouton &&
    html`<button class="btn actionPrincipale assistantAction" data-as-action="${conseil.cle}">${conseil.bouton}</button>`;
  const gestes =
    !!conseil.gestes?.length &&
    html`<div class="assistantGestes">${conseil.gestes.map((geste, /** @type {number} */ indice) => boutonDeGesteHtml(conseil, geste, indice))}</div>`;
  return html`<article class="assistantCarte" data-regle-conseil="${conseil.regle}"><div class="assistantCarteEntete">${svg(icone)}<h3>${conseil.titre}</h3></div>
      <details><summary>Pourquoi ce conseil ?</summary><p>${conseil.raison}</p></details>${bouton}
      ${gestes}
      <div class="assistantChoix"><button class="btn" data-as-tard="${conseil.cle}" title="Reproposer ce conseil dans 15 minutes">\
Plus tard · 15 min</button><button class="btn" data-as-masque="${conseil.regle}">Masquer ce conseil</button></div></article>`;
}
/* un geste d'un conseil (le premier est le bouton principal quand le conseil n'a pas de bouton d'action) */
function boutonDeGesteHtml(
  /** @type {ConseilDeAssistant} */ conseil,
  /** @type {GesteDAction} */ geste,
  /** @type {number} */ indice
) {
  return html`<button class="btn${!conseil.bouton && !indice ? " actionPrincipale assistantAction" : ""}" \
data-as-geste="${conseil.cle}" data-geste-numero="${indice}">${geste.nom}</button>`;
}
/** une ligne du journal « Ce que j'ai fait aujourd'hui » : heure, action, Annuler quand elle sait se défaire */
/** @param {import("../coeur/actions.js").EntreeDuJournalDesActions} conseil */
function ligneDuJournalHtml(conseil) {
  const moment = new Date(/** @type {string} */ (conseil.date));
  const annuler =
    Actions.annulable(conseil) && html`<button class="btn" data-as-annuler="${conseil.n}">Annuler</button>`;
  return html`<li${conseil.annule ? html` class="annule"` : ""}><span><b>${heureTexte(moment.getHours() * 60 + moment.getMinutes())}</b> · \
${conseil.texte}${conseil.auto ? " (fait tout seul)" : ""}${conseil.annule ? " · annulé" : ""}</span>${annuler}</li>`;
}

export { ligneDuReglageHtml, ouvrirLEcranDuConseil, sSiPlusieurs, carteDeConseilHtml, ligneDuJournalHtml };
