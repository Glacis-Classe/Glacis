/* Le menu « Élève » d'un tableau (« — qui lit ? — »), dans l'ordre choisi pour lui, et son petit écrou, qui ouvre ce choix.
   Couche : fonctions (eleves/). Emploie coeur/ (page, icônes, accroches) et l'ordre des prénoms ; employé par la fluence et la
     minute des syllabes (tableaux/).
   Données : aucune.
   Accroches : à « ordre:change », le menu affiché reprend ses prénoms ; l'élève choisi le reste. */
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { ouvrirLOrdreDesPrenoms } from "./ordre-des-prenoms-reglage.js";
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";

/** @typedef {import("./ordre-des-prenoms.js").Fonctionnalite} Fonctionnalite */

/** Les choix du menu ; l'élève déjà choisi y reste, même parti ou renommé sur un autre poste : c'est lui qu'on écoute.
 *  @param {Fonctionnalite} fonctionnalite @param {string} choisi l'élève déjà choisi, ou rien */
const choixDuMenu = (fonctionnalite, choisi) =>
  html`<option value="">— qui lit ? —</option>${[...new Set([...OrdreDesPrenoms.eleves(fonctionnalite), choisi])]
    .filter(Boolean)
    .map(eleve => html`<option${eleve === choisi ? html` selected` : ""}>${eleve}</option>`)}`;

/** Le menu des élèves et son écrou. @param {string} id l'identifiant du menu @param {Fonctionnalite} fonctionnalite
 *  @param {string} choisi */
const menuDesElevesHtml = (id, fonctionnalite, choisi) =>
  html`<label>Élève <select id="${id}" data-menu-des-eleves="${fonctionnalite}">${choixDuMenu(fonctionnalite, choisi)}</select></label><button
    type="button" class="boutonPictogramme" data-ecrou-ordre="${fonctionnalite}" title="Ordre des prénoms" aria-label="Ordre des prénoms">${svg("rouage")}</button>`;

/** Branche l'écrou d'un menu dessiné par menuDesElevesHtml. @param {HTMLElement} zone @param {Fonctionnalite} fonctionnalite
 *  @param {string} pour la fonctionnalité, telle qu'on la dit (« la fluence ») */
function brancherLEcrouDuMenu(zone, fonctionnalite, pour) {
  elementExige(`[data-ecrou-ordre="${fonctionnalite}"]`, zone).onclick = () =>
    ouvrirLOrdreDesPrenoms({ fonctionnalite, pour });
}

Crochets.sur("ordre:change", fonctionnalite => {
  const menu = /** @type {?HTMLSelectElement} */ (
    /** @type {unknown} */ ($(`[data-menu-des-eleves="${fonctionnalite}"]`))
  );
  if (menu) menu.innerHTML = html`${choixDuMenu(/** @type {Fonctionnalite} */ (fonctionnalite), menu.value)}`;
});

export { menuDesElevesHtml, brancherLEcrouDuMenu };
