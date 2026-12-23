/* Démarrage, le clavier : la frappe des raccourcis (zoom d'un document, touches d'une vue, raccourcis choisis dans les
   réglages, Espace pour le minuteur ou le chronomètre).
   Couche : haut (demarrage/). Emploie les modules des vues touchées (documents, tableaux, rituels, calendrier, outils,
     accompagnement/raccourcis.js) et le socle (état démarré, vue affichée).
   Données : aucune ; rien n'est écrit.
   Accroches : écoute « keydown » du document (après ecouterLeClavier, appelée par demarrage.js).
   Pourquoi ainsi : sorti de demarrage.js pour qu'il reste lisible ; un raccourci pris par une vue passe avant ceux des
     réglages, et rien n'est pris quand on écrit dans un champ ou qu'un dialogue est ouvert. */
import { Raccourcis } from "../accompagnement/raccourcis.js";
import { VueCal } from "../calendrier/calendrier.js";
import { demarre } from "../coeur/application.js";
import { $ } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { Visionneuse } from "../documents/documents.js";
import { Chrono } from "../outils/chronometre.js";
import { Minuteur } from "../outils/minuteur.js";
import { espaceDessus } from "../outils/table-multiplication.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { Tableau } from "../tableaux/tableaux.js";

/** La visionneuse, avec les gestes que ses parties (visionneuse-lecteur.js) lui ajoutent.
 *  @typedef {typeof Visionneuse & {zoomer(mode: string): unknown, pas(sens: number): unknown,
 *    aller(sens: number): unknown, pdf?: unknown}} VisionneuseEnParties */
const VisionneuseEtParties = /** @type {VisionneuseEnParties} */ (Visionneuse);
/** Les rituels, avec leur définition en cours (sa touche, s'il en a une). @typedef {typeof Rituels &
 *  {def(): ?{touche?: unknown}}} RituelsAvecDefinition */
const RituelsEnCours = /** @type {RituelsAvecDefinition} */ (Rituels);

/* une touche prise : le navigateur ne fait rien d'autre, l'action part ; rend vrai */
/** @param {KeyboardEvent} evenement @param {() => unknown} action */
function prendreLaTouche(evenement, action) {
  evenement.preventDefault();
  action();
  return true;
}
/* Ctrl et « + », « - » ou « 0 » sur un document ouvert : le zoom de la visionneuse (rend vrai si la touche est prise) */
/** @param {KeyboardEvent} evenement */
function zoomAuClavier(evenement) {
  if (
    demarre &&
    vue === "doc" &&
    (evenement.ctrlKey || evenement.metaKey) &&
    ["+", "=", "-", "_", "0"].includes(evenement.key) &&
    !document.querySelector(".fondDeDialogue")
  ) {
    if (evenement.key === "0") return prendreLaTouche(evenement, () => VisionneuseEtParties.zoomer("page"));
    return prendreLaTouche(evenement, () => VisionneuseEtParties.pas(["+", "="].includes(evenement.key) ? 1 : -1));
  }
  return false;
}
/* un document ouvert : « + », « - » et « 0 » pour le zoom, les flèches pour un PDF (rend vrai si la touche est prise) */
/** @param {KeyboardEvent} evenement @param {string} k */
function toucheDuDocument(evenement, k) {
  const scene = /** @type {HTMLElement} */ ($("#sceneDuDocument")),
    haut = scene.scrollHeight > scene.clientHeight + 2;
  if (["+", "="].includes(k)) return prendreLaTouche(evenement, () => VisionneuseEtParties.pas(1));
  if (["-", "_"].includes(k)) return prendreLaTouche(evenement, () => VisionneuseEtParties.pas(-1));
  if (k === "0") return prendreLaTouche(evenement, () => VisionneuseEtParties.zoomer("page"));
  if (VisionneuseEtParties.pdf) return toucheDuPdf(evenement, k, scene, haut);
  return false;
}
/* un PDF : document agrandi, ↑ ↓ font défiler, et changent de page une fois en bas (ou en haut) ; → ← changent de page */
/** @param {KeyboardEvent} evenement @param {string} k @param {HTMLElement} scene @param {boolean} haut */
function toucheDuPdf(evenement, k, scene, haut) {
  if (k === "arrowdown" && haut && scene.scrollTop + scene.clientHeight < scene.scrollHeight - 4)
    return prendreLaTouche(evenement, () => scene.scrollBy({ top: scene.clientHeight * 0.6, behavior: "smooth" }));
  if (k === "arrowup" && haut && scene.scrollTop > 4)
    return prendreLaTouche(evenement, () => scene.scrollBy({ top: -scene.clientHeight * 0.6, behavior: "smooth" }));
  if (["arrowright", "arrowdown"].includes(k)) return prendreLaTouche(evenement, () => VisionneuseEtParties.aller(1));
  if (["arrowleft", "arrowup"].includes(k)) return prendreLaTouche(evenement, () => VisionneuseEtParties.aller(-1));
  return false;
}
/* les touches propres à une vue : dizaines du tableau, onglets d'un rituel, mois du calendrier (vrai si prise) */
/** @param {KeyboardEvent} evenement @param {string} k */
function toucheDeLaVue(evenement, k) {
  if (vue === "tab" && !document.querySelector(".panel.enRedimensionnement") && Tableau.toucheDizaines(evenement)) {
    evenement.preventDefault();
    return true;
  }
  if (vue === "rit" && [" ", "arrowright", "arrowleft"].includes(k) && RituelsEnCours.definition()?.touche)
    return prendreLaTouche(evenement, () => Rituels.toucheOnglet(k !== "arrowleft"));
  if ($("#panneau-calendrier") && !["tab", "rit", "doc"].includes(vue) && ["arrowright", "arrowleft"].includes(k))
    return prendreLaTouche(evenement, () => VueCal.decaler(k === "arrowright" ? 1 : -1));
  return false;
}
/* un raccourci choisi dans les réglages ; sinon Espace met en marche le minuteur ou le chronomètre du dessus */
/** @param {KeyboardEvent} evenement @param {string} k */
function toucheRaccourci(evenement, k) {
  const raccourci = Raccourcis.pour(k);
  if (raccourci) Raccourcis.lancer(raccourci);
  else if (k === " " && espaceDessus() === "minuteur") {
    evenement.preventDefault();
    Minuteur.marcheArret();
  } else if (k === " " && espaceDessus() === "chrono") {
    evenement.preventDefault();
    Chrono.basculer();
  }
}
/** Écoute les touches du clavier (une seule fois, par demarrage.js) : zoom des documents, touches des vues, raccourcis choisis. */
function ecouterLeClavier() {
  document.addEventListener("keydown", evenement => {
    /* Espace/Entrée activent le bouton qui a le focus avant tout raccourci du tableau. */
    if (
      [" ", "Enter"].includes(evenement.key) &&
      /** @type {Element} */ (evenement.target).closest("button,a,[role=button]")
    )
      return;
    if (zoomAuClavier(evenement)) return;
    if (
      /** @type {Element} */ (evenement.target).matches(
        "input:not([type=checkbox]):not([type=radio]),textarea,select"
      ) ||
      evenement.ctrlKey ||
      evenement.metaKey ||
      evenement.altKey ||
      !demarre
    )
      return;
    const k = evenement.key.toLowerCase();
    if (document.querySelector(".fondDeDialogue")) return;
    if (vue === "doc" && toucheDuDocument(evenement, k)) return;
    if (toucheDeLaVue(evenement, k)) return;
    toucheRaccourci(evenement, k);
  });
}

export { ecouterLeClavier };
