/* AJOUTER UN CRÉNEAU, JOINDRE UN DOCUMENT (Préparer)
   · dans « Le jour » : un créneau libre → + une activité à cette heure ; « + Ajouter une activité » en bas de la
     journée. La nouvelle activité s'ouvre aussitôt dans le panneau commun de la grille, où tout se modifie
     (titre, matière, horaires, niveau, description).
   · dans ce panneau : la petite bulle « joindre » (consignes, document, site, séance, fiche).
   Couche : fonctions (preparer/). Emploie les listes de créneaux (journee/glisser-creneaux.js) et la visualisation
     (RESS_IC).
   Données : aucune qui lui soit propre ; écrit la liste qu'on lui confie (ecrire).
   Accroches : aucune ; « Le jour » (apres-classe-preparation.js) et le panneau de la grille
     (edt-grille-panneau-actions.js) l'appellent.
   Pourquoi ainsi : seul Préparer l'emploie. */
import { svg } from "../coeur/icones.js";
import { el, html } from "../coeur/page.js";
import { heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { Creneaux, GlisserC } from "../journee/glisser-creneaux.js";
import { RESS_IC } from "../journee/visualisation.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {() => Creneau[]} LireLesCreneaux */
/** @typedef {(liste: Creneau[], message?: string) => unknown} EcrireLesCreneaux */
/** @typedef {{lire: LireLesCreneaux, ecrire: EcrireLesCreneaux, ouvrir: (rang: number) => void}} BranchementDesCreneaux
 *  ce qu'une zone de créneaux donne à l'édition : lire, écrire, ouvrir le panneau d'une activité */

/** ce qu'est une activité qu'on vient d'ajouter, avant qu'on lui donne son titre */
const ACTIVITE_AJOUTEE = { titre: "Nouvelle activité", type: "rituel", icone: "etoile" };

/** Ajouter une activité dans une liste de créneaux (`brancher(zone, {lire, ecrire, ouvrir})`) et choisir quoi joindre. */
const EditionDesCreneaux = {
  /** petite bulle d'édition, posée sous l'élément cliqué
   *  @param {ElementDePage} ancre @param {MorceauHtml} html @param {(fenetre: HTMLElement, fermer: () => void) => void} brancher @returns {HTMLElement} */
  pop(ancre, html, brancher) {
    document.querySelector(".fenetreEditionCreneau")?.remove();
    const fenetre = el("div", { class: "fenetreEditionCreneau" }, html);
    document.body.append(fenetre);
    const rect = ancre.getBoundingClientRect(),
      w = fenetre.offsetWidth,
      h = fenetre.offsetHeight;
    fenetre.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.left)) + "px";
    fenetre.style.top = (rect.bottom + h + 8 > innerHeight ? Math.max(8, rect.top - h - 6) : rect.bottom + 6) + "px";
    const fermer = () => {
      fenetre.remove();
      document.removeEventListener("pointerdown", dehors, true);
    };
    const dehors = (/** @type {Event} */ evenement) => {
      if (!fenetre.contains(/** @type {Node} */ (evenement.target))) fermer();
    };
    setTimeout(() => document.addEventListener("pointerdown", dehors, true), 0);
    fenetre.addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Escape") fermer();
    });
    brancher(fenetre, fermer);
    return fenetre;
  },
  /** branche les clics d'une zone ; lire() rend la liste, ecrire(nv, msg) l'enregistre
   *  @param {ElementDePage} zone @param {BranchementDesCreneaux} branchement */
  brancher(zone, { lire, ecrire, ouvrir }) {
    zone.addEventListener("click", evenement => this.cliquer(evenement, zone, { lire, ecrire, ouvrir }));
  },
  /** un clic dans la zone : ajouter une activité, dans un créneau libre ou à la fin de la journée
   *  @param {Event} evenement @param {ElementDePage} zone @param {BranchementDesCreneaux} contexte @returns {void} */
  cliquer(evenement, zone, contexte) {
    const { lire, ecrire, ouvrir } = contexte;
    const finDuGeste = /** @type {{fin?: number}} */ (/** @type {unknown} */ (GlisserC)).fin;
    if (Date.now() - (finDuGeste || 0) < 350) return; // on vient de glisser
    const cible = /** @type {ElementDePage|null} */ (
      /** @type {Element} */ (evenement.target).closest("[data-lib], [data-add]")
    );
    if (!cible || !zone.contains(cible)) return;
    if (cible.dataset.lib != null) return this.ajouterLibre(lire, ecrire, +cible.dataset.lib, ouvrir);
    return this.ajouterFin(lire, ecrire, ouvrir);
  },
  /** Ajoute un créneau libre dans la rangée.
   *  @param {LireLesCreneaux} lire @param {EcrireLesCreneaux} ecrire @param {number} numeroRangee @param {(rang: number) => void} ouvrir */
  ajouterLibre(lire, ecrire, numeroRangee, ouvrir) {
    const liste = structuredClone(lire()),
      rangee = Creneaux.rangees(liste)[numeroRangee];
    if (!rangee?.libre) return;
    liste.push({ debut: rangee.debut, fin: rangee.fin, ...ACTIVITE_AJOUTEE });
    ecrire(Creneaux.normaliser(liste), "");
    this.apresAjout(lire, ouvrir);
  },
  /** Ajoute un créneau à la fin de la journée.
   *  @param {LireLesCreneaux} lire @param {EcrireLesCreneaux} ecrire @param {(rang: number) => void} ouvrir */
  ajouterFin(lire, ecrire, ouvrir) {
    const liste = structuredClone(lire()),
      der = liste
        .filter(creneau => creneau.fin)
        .reduce((plusTard, creneau) => Math.max(plusTard, minutesDepuisMinuit(creneau.fin)), 0),
      debut = der ? heureVers(der) : "08:30";
    liste.push({ debut, fin: heureVers(Math.min(minutesDepuisMinuit(debut) + 30, 23 * 60 + 59)), ...ACTIVITE_AJOUTEE });
    ecrire(Creneaux.normaliser(liste), "");
    this.apresAjout(lire, ouvrir);
  },
  /** la nouvelle activité s'ouvre aussitôt, dans le panneau commun de la grille
   *  @param {LireLesCreneaux} lire @param {(rang: number) => void} ouvrir */
  apresAjout(lire, ouvrir) {
    const k = lire()
      .map(creneau => creneau.titre)
      .lastIndexOf(ACTIVITE_AJOUTEE.titre);
    if (k >= 0) ouvrir(k);
  },
  /** Propose de joindre des documents. @param {ElementDePage} ancre @param {(type: string) => void} valider */
  joindre(ancre, valider) {
    this.pop(
      ancre,
      html`<div class="choixDeLaPieceJointe"><button class="btn" data-ressource-a-ajouter="consignes">${RESS_IC["consignes"]} Consignes</button>\
<button class="btn" data-ressource-a-ajouter="doc">${RESS_IC["doc"]} Document</button>\
<button class="btn" data-ressource-a-ajouter="site">${RESS_IC["site"]} Site</button>\
<button class="btn" data-ressource-a-ajouter="seance" title="Une séance enregistrée d'un tableau ou des rituels">${svg("tableau")} Séance</button>\
<button class="btn" data-ressource-a-ajouter="fiche" title="Une fiche de préparation, lue par « En ce moment » et « Consignes »">${svg("fichePrep")} Fiche</button></div>`,
      (dialogue, fermer) =>
        dialogue.querySelectorAll("[data-ressource-a-ajouter]").forEach(
          bouton =>
            (bouton.onclick = () => {
              fermer();
              valider(/** @type {string} */ (bouton.dataset.ressourceAAjouter));
            })
        )
    );
  },
};

export { EditionDesCreneaux };
