/* Tableaux, séances enregistrées : la barre de menus. Ses éléments, créés une seule fois et dans l'ordre : la ligne qui porte
   « Séances », la place de ↶ ↷ et de la corbeille au bout de la ligne d'options, le bouton « Séances » (↓ ouvre le menu),
   « Enregistrer » et « Imprimer », la fenêtre du menu (flèches, début, fin, Échap).
   Couche : fonctions (tableaux/) ; emploie le tableau (Tableau) et le socle ; reçoit les séances (tableaux/pages-enregistrees.js)
     en premier argument, pour fermer ou placer le menu et enregistrer.
   Données : aucune.
   Accroches : aucune ; pages-enregistrees.js les appelle à chaque dessin de la barre.
   Pourquoi ainsi : sorties de pages-enregistrees.js (fichier sous 400 lignes) ; des fonctions libres qui reçoivent les séances. */

import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { $, el } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./pages-enregistrees.js").MembresDesPages} Pages */

/** Le bouton du menu à atteindre : le premier (Début), le dernier (Fin), le suivant ou le précédent (en boucle).
 *  @param {string} touche @param {number} i le bouton qui a le focus @param {number} nombre @returns {number} */
function boutonVise(touche, i, nombre) {
  if (touche === "Home") return 0;
  if (touche === "End") return nombre - 1;
  return (i + (touche === "ArrowDown" ? 1 : -1) + nombre) % nombre;
}

/** La ligne de la barre de menus qui porte « Séances » et ses actions. @param {HTMLElement} rang @returns {HTMLElement} */
function ligneDesSeances(rang) {
  /** @type {HTMLElement | null} */
  let ligne = $("#tbPgBarre", rang);
  if (!ligne) {
    ligne = el("div", { id: "tbPgBarre", class: "seancesBarre barreDesSeances" });
    rang.append(ligne);
  }
  return ligne;
}

/** Au bout de la ligne d'options du tableau : la place de ↶ ↷ et de la corbeille. @param {HTMLElement} options @returns {HTMLElement} */
function droiteDuTableau(options) {
  /** @type {HTMLElement | null} */
  let droite = $("#tableauPageDroite", options);
  if (!droite) {
    droite = el("div", { id: "tableauPageDroite", class: "tableauPageDroite" });
    options.append(droite);
    options.classList.remove("vide");
  }
  return droite;
}

/** Le bouton « Séances » ; ↓ ouvre le menu et va à la première séance.
 *  @param {Pages} pages @param {HTMLElement} rang @param {HTMLElement} ligne @returns {HTMLElement} */
function boutonDuMenu(pages, rang, ligne) {
  /** @type {HTMLElement | null} */
  let menu = $("#tableauPageMenu", rang);
  if (!menu) {
    menu = el("button", {
      id: "tableauPageMenu",
      class: "btn boutonMenuDeBarre",
      type: "button",
      "aria-haspopup": "dialog",
      "aria-controls": "tbPgPop",
      "aria-expanded": "false",
      popovertarget: "tbPgPop",
    });
    ligne.append(menu);
    menu.onclick = () => pages.placerMenu();
    menu.onkeydown = e => {
      e.stopPropagation();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        pages.placerMenu();
        const popover = /** @type {HTMLElement} */ ($("#tbPgPop"));
        if (!popover.matches(":popover-open")) popover.showPopover();
        /** @type {HTMLElement | null} */ (popover.querySelector("[data-ouvrir-page]"))?.focus();
      }
    };
  }
  return menu;
}

/** L'enregistrement, l'impression (ou PDF) et le choix des onglets : dans la barre de menus, à côté de « Séances », comme
 *  pour les rituels. @param {HTMLElement} ligne @returns {HTMLElement} */
function actionsDesSeances(ligne) {
  /** @type {HTMLElement | null} */
  let actions = $("#tableauPageActions", ligne);
  if (!actions) {
    actions = el("div", { id: "tableauPageActions", class: "seancesActions" });
    actions.addEventListener("keydown", e => e.stopPropagation());
    ligne.append(actions);
  }
  return actions;
}

/** « Enregistrer cette séance » et « Imprimer », une seule fois chacun. @param {Pages} pages @param {HTMLElement} actions */
function boutonsDesActions(pages, actions) {
  if (!$("#sauverLaPageDuTableau", actions)) {
    const tuileHtml = tuileOutil(DOCK_ICONES.enregistrer);
    const bouton = el(
      "button",
      {
        id: "sauverLaPageDuTableau",
        type: "button",
        title: "Enregistrer cette séance : elle s'ajoute au menu « Séances » de ce tableau",
        "aria-label": "Enregistrer cette séance",
      },
      tuileHtml
    );
    bouton.onclick = () => {
      pages.fermerMenu();
      pages.enregistrer();
    };
    actions.append(bouton);
  }
  if (!$("#imprimerLeTableau", actions)) {
    const tuileHtml = tuileOutil(DOCK_ICONES.imprimer);
    const bouton = el(
      "button",
      {
        id: "imprimerLeTableau",
        type: "button",
        title:
          "Imprimer ce tableau ou l'enregistrer en PDF (dans la fenêtre d'impression : « Enregistrer au format PDF »)",
        "aria-label": "Imprimer ou enregistrer en PDF",
      },
      tuileHtml
    );
    bouton.onclick = () => {
      pages.fermerMenu();
      Tableau.imprimer();
    };
    actions.append(bouton);
  }
}

/** La fenêtre du menu (popover) : flèches, début, fin pour aller d'une séance à l'autre, Échap pour la fermer.
 *  @param {Pages} pages @param {HTMLElement} rang @param {HTMLElement} ligne @param {HTMLElement} menu @returns {HTMLElement} */
function fenetreDuMenu(pages, rang, ligne, menu) {
  /** @type {HTMLElement | null} */
  let popover = $("#tbPgPop", rang);
  if (!popover) {
    popover = el("div", {
      id: "tbPgPop",
      class: "seancesFenetre",
      popover: "auto",
      role: "dialog",
      "aria-label": "Séances enregistrées",
    });
    ligne.append(popover);
    popover.addEventListener("toggle", () =>
      menu.setAttribute("aria-expanded", String(/** @type {HTMLElement} */ (popover).matches(":popover-open")))
    );
    popover.addEventListener("keydown", e => {
      e.stopPropagation();
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        const boutons = [
            .../** @type {NodeListOf<HTMLButtonElement>} */ (
              /** @type {HTMLElement} */ (popover).querySelectorAll("button")
            ),
          ],
          i = boutons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
        if (!boutons.length) return;
        e.preventDefault();
        boutons[boutonVise(e.key, i, boutons.length)].focus();
      }
      if (e.key === "Escape") {
        e.preventDefault();
        pages.fermerMenu();
        menu.focus();
      }
    });
  }
  return popover;
}

export { ligneDesSeances, droiteDuTableau, boutonDuMenu, actionsDesSeances, boutonsDesActions, fenetreDuMenu };
