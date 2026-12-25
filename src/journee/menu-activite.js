/* Noter l'activité en cours autrement que faite : la flèche à côté de « Valider », puis on passe à la suite.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), les statuts du bilan, le menu flottant et le socle.
   Données : aucune en propre ; carte-moment.js donne le geste (Deroule.statut : section « deroule » du fichier du jour).
   Accroches : aucune ; carte-moment.js l'appelle.
   Pourquoi ainsi : « Valider » reste le geste ordinaire, d'un seul clic ; les autres statuts, plus rares, sont à côté, dans
     les mêmes mots que dans la Journée (activite-depliee.js). */
import { svg } from "../coeur/icones.js";
import { ouvrirMenuFlottant } from "../coeur/menu-flottant.js";
import { $, el, html } from "../coeur/page.js";
import { phraseDuReste } from "./bilan-par-niveau.js";
import { Deroule } from "./deroule.js";
import { signeDuStatut, statutDuBilan, STATUTS, STATUTS_A_CHOISIR } from "./statuts-du-bilan.js";

/** @typedef {import("./bilan-par-niveau.js").ActiviteANoter} ActiviteANoter */
/** Ce que note la flèche de « Valider » : le titre à l'écran, le niveau (aucun : toute la classe), les activités, leur statut
 *  s'il est déjà donné, et le geste. @typedef {{titre: string, niveau?: string, activites: ActiviteANoter[],
 *    statut?: string, noter: (statut: string) => void}} ANoterAutrement */

/** Les statuts à choisir : signe, nom et ce que le choix veut dire (« En partie » rappelle les étapes qui restent, quand
 *  certaines sont cochées) ; celui déjà donné est coché.
 *  @param {ActiviteANoter[]} activites ce qu'on note d'un coup @param {string|undefined} actuel @returns {MorceauHtml} */
function choixDesStatutsHtml(activites, actuel) {
  const restantes = phraseDuReste(Deroule.etat(), activites);
  /** @param {string} cle */
  const explication = cle => (cle === "partiel" && restantes) || statutDuBilan(cle)?.explication;
  return html`${STATUTS_A_CHOISIR.map(
    cle =>
      html`<button type="button" class="ligneDeMenu choixDeStatut" role="menuitemradio" aria-checked="${cle === actuel}" data-statut="${cle}">\
<i>${signeDuStatut(cle)}</i><span><b>${STATUTS[cle].nom}</b><small>${explication(cle)}</small></span></button>`
  )}`;
}

/** La flèche à côté de « Valider » : noter autrement que fait ce qui est en cours, puis passer à la suite.
 *  @param {ANoterAutrement} aNoter @returns {HTMLButtonElement} */
function boutonNoterAutrement(aNoter) {
  const { niveau } = aNoter,
    nom = `Noter autrement${niveau ? ` pour les ${niveau}` : ""} : en partie, à revoir, pas faite`,
    bouton = el(
      "button",
      {
        type: "button",
        class: "btn noterAutrement",
        title: nom,
        "aria-label": nom,
        "aria-haspopup": "menu",
        "aria-expanded": "false",
      },
      svg("bas")
    );
  // un clic sur la flèche quand le menu est ouvert le ferme : le navigateur l'a déjà fermé au moment du clic, on regarde
  // donc s'il était ouvert quand le doigt s'est posé
  let etaitOuvert = false;
  bouton.addEventListener("pointerdown", () => (etaitOuvert = bouton.getAttribute("aria-expanded") === "true"));
  bouton.addEventListener("click", () => {
    if (!etaitOuvert) ouvrirMenuDeValider(bouton, aNoter);
    etaitOuvert = false;
  });
  return bouton;
}

/** Le menu de la flèche de « Valider ». @param {HTMLElement} bouton @param {ANoterAutrement} aNoter */
function ouvrirMenuDeValider(bouton, { titre, niveau, activites, statut, noter }) {
  const nom = niveau ? `${niveau}, ${titre}` : titre,
    entete = html`<p class="menuActiviteEntete">Noter <b>${nom}</b>, puis passer à la suite</p>`,
    voie = niveau ? `[data-voie-du-niveau="${CSS.escape(niveau)}"]` : "#nowBtns";
  const menu = ouvrirMenuFlottant({
    nom: `Noter « ${nom} », puis passer à la suite`,
    contenu: html`${entete}${choixDesStatutsHtml(activites, statut)}`,
    repere: bouton.getBoundingClientRect(),
    bouton,
    classe: "menuActivite",
  });
  menu.addEventListener("click", evenement => {
    const ligne = /** @type {?HTMLElement} */ (/** @type {HTMLElement} */ (evenement.target).closest(".ligneDeMenu"));
    if (!ligne?.dataset.statut) return;
    menu.hidePopover();
    noter(ligne.dataset.statut);
    // la carte vient d'être redessinée : le clavier retrouve la même flèche
    $(`${voie} .noterAutrement`)?.focus({ preventScroll: true });
  });
}

export { boutonNoterAutrement };
