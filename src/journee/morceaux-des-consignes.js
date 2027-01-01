/* Les morceaux de page des consignes en autonomie : la pastille du niveau, le nom de la phase, les étapes et leur pictogramme,
   les boutons des niveaux et des phases, « Ensuite », et les gestes qui vont avec.
   Couche : fonctions (journee/). Emploie les pictogrammes des consignes (documents/consignes.js), les niveaux de la classe
     (eleves/), la phase choisie de la séance (seance-suivie.js), la fenêtre « Consignes » (ecrire-les-consignes.js) et le socle.
   Données : aucune en propre.
   Accroches : aucune.
   Pourquoi ainsi : l'écran en grand (cours-double.js) et le volet à côté des tableaux (volet-d-autonomie.js) montrent les mêmes
     morceaux ; seules la mise en page et les tailles changent, dans leurs feuilles de style. */
import { svg } from "../coeur/icones.js";
import { elementExige, html } from "../coeur/page.js";
import { typographieFrancaise } from "../coeur/temps.js";
import { pictoConsigne } from "../documents/consignes.js";
import { coursDouble, marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { ecrireLesConsignes } from "./ecrire-les-consignes.js";
import { avecLEnseignantMaintenant, choisirLEtape } from "./seance-suivie.js";

/** @typedef {import("./consignes-a-montrer.js").ConsignesMontrees} ConsignesMontrees */
/** @typedef {import("./consignes-a-montrer.js").ActiviteEnAutonomie} ActiviteEnAutonomie */
/** @typedef {import("./consignes-a-montrer.js").PhaseMontree} PhaseMontree */

/** La pastille du niveau affiché (rien : les consignes de toute la classe) @param {?string} niveau */
function pastilleDuNiveauHtml(niveau) {
  if (!niveau) return "";
  return html`<span class="pastilleNiveau grand${marqueDuNiveau(niveau)}">${niveau}</span>`;
}

/** Ce qui se lit à côté du niveau : « En autonomie », sauf pendant une activité de toute la classe où rien ne le dit ; dans
 *  l'aperçu d'un autre jour, ce jour. @param {ConsignesMontrees} montrees @returns {string} */
function mentionDesConsignes({ niveau, ensemble, seance, apercu }) {
  if (apercu) return `Aperçu du ${apercu.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" })}`;
  return niveau && (!ensemble || avecLEnseignantMaintenant(seance) === false) ? "En autonomie" : "Consignes";
}

/** Le nom de la phase montrée, sous le titre, quand une fiche de préparation est liée @param {?PhaseMontree} phase */
function nomDeLaPhaseHtml(phase) {
  return phase ? html`<small class="autonomiePhase">${phase.nom}</small>` : "";
}

/** L'activité suivante, en bas de l'écran @param {ActiviteEnAutonomie|undefined} suite */
function ensuiteHtml(suite) {
  return suite ? html`<b>Ensuite :</b> ${suite.titre}` : "";
}

/** Les consignes, une par ligne avec son pictogramme ; sans consigne, comment en écrire (sauf dans l'aperçu d'un autre
 *  jour, où seules celles d'une fiche s'écrivent). avecLEnseignant : le rang de celles à faire avec lui, pâles, marquées du
 *  personnage. @param {{etapes: string[], phase: ?PhaseMontree, apercu: ?Date, avecLEnseignant?: number[]}} montrees */
function consignesHtml({ etapes, phase, apercu, avecLEnseignant = [] }) {
  if (!etapes.length && apercu && !phase) return html`<li class="vide">Pas encore de consignes</li>`;
  if (!etapes.length)
    return html`<li class="vide">${phase ? "Pas de consigne écrite pour cette phase" : "Pas encore de consignes"} \
: cliquez sur « ✎ Consignes » pour les écrire (une par ligne).</li>`;
  return etapes.map((etape, rang) => {
    const avec = avecLEnseignant.includes(rang),
      marque = avec
        ? html`<span class="etapeAvecLEnseignant" title="Avec l'enseignant" role="img" aria-label="Avec l'enseignant">${svg("personne")}</span>`
        : "";
    return html`<li${avec ? html` class="avecLEnseignant"` : ""}><span class="pictoEtapeAutonomie">${svg(pictoConsigne(etape))}</span><span>${typographieFrancaise(etape)}</span>${marque}</li>`;
  });
}

/** Rapetisse les consignes, si besoin, jusqu'à ce qu'elles tiennent toutes à l'écran : les élèves ne font pas défiler.
 *  @param {HTMLElement} liste @param {string[]} tailles celles à essayer, en rem, de la plus grande à la plus petite
 *  @returns {boolean} faux : même à la plus petite, elles ne tiennent pas toutes */
function faireTenirLesConsignes(liste, tailles) {
  return tailles.some(taille => {
    liste.style.setProperty("--taille-consigne", taille);
    return liste.scrollHeight <= liste.clientHeight + 1;
  });
}

/** En cours double, un bouton par niveau pour passer de l'un à l'autre @param {?string} niveauAffiche */
function boutonsDesNiveauxHtml(niveauAffiche) {
  if (!coursDouble()) return "";
  return niveauxClasse().map(
    niveau =>
      html`<button class="btn${(niveauAffiche || niveauxClasse()[0]) === niveau ? " on" : ""}" data-niveau-autonomie="${niveau}">${niveau}</button>`
  );
}

/** Une fiche en plusieurs phases : phase précédente, numéro de la phase, phase suivante @param {?PhaseMontree} phase */
function phasesHtml(phase) {
  if (!phase || phase.nombre < 2) return "";
  const { rang, nombre } = phase,
    precedent = rang ? "" : html` disabled`,
    suivant = rang < nombre - 1 ? "" : html` disabled`;
  return html`<span class="phasesDeLaSeance" role="group" aria-label="Phases de la séance">\
<button class="btn" data-montrer-phase="${rang - 1}" title="Phase précédente" aria-label="Phase précédente"${precedent}>${svg("precedent")}</button>\
<b>Phase ${rang + 1} sur ${nombre}</b>\
<button class="btn" data-montrer-phase="${rang + 1}" title="Phase suivante" aria-label="Phase suivante"${suivant}>${svg("suivant")}</button></span>`;
}

/** Branche les boutons des niveaux. @param {HTMLElement} zone @param {(niveau: string) => void} changerDeNiveau */
function brancherLesNiveaux(zone, changerDeNiveau) {
  zone
    .querySelectorAll("[data-niveau-autonomie]")
    .forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => changerDeNiveau(/** @type {string} */ (bouton.dataset.niveauAutonomie)))
    );
}

/** Branche ce qui se touche dans les consignes montrées : un niveau, une phase, « Consignes » (en écrire).
 *  @param {HTMLElement} zone @param {ConsignesMontrees} montrees
 *  @param {{changerDeNiveau: (niveau: string) => void, redessiner: () => void}} gestes */
function brancherLesConsignes(zone, montrees, { changerDeNiveau, redessiner }) {
  brancherLesNiveaux(zone, changerDeNiveau);
  zone.querySelectorAll("[data-montrer-phase]").forEach(
    (/** @type {HTMLElement} */ bouton) =>
      (bouton.onclick = () => {
        choisirLEtape(montrees.seance.cle, Number(bouton.dataset.montrerPhase));
        redessiner();
      })
  );
  elementExige("[data-ecrire-les-consignes]", zone).onclick = async () => {
    if (await ecrireLesConsignes(montrees)) redessiner();
  };
}

export {
  pastilleDuNiveauHtml,
  mentionDesConsignes,
  nomDeLaPhaseHtml,
  ensuiteHtml,
  consignesHtml,
  faireTenirLesConsignes,
  boutonsDesNiveauxHtml,
  phasesHtml,
  brancherLesNiveaux,
  brancherLesConsignes,
};
