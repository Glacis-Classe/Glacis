/* Widget « Journée » de l'Accueil : le bouton au bout d'une activité qui a des pièces jointes, et sa liste (documents,
   consignes, sites, séances, fiches ; aussi ceux des activités du même moment), au-dessus ou au-dessous selon la place.
   Couche : fonctions (journee/). Emploie la visualisation (Visu, RESS_IC : ouvrir, nommer), les séances liées
     (SeancesLiees.iconeHtml) et le socle.
   Données : aucune ; reçoit la liste des pièces jointes à montrer.
   Accroches : aucune ; rendu.js et le widget des outils de la classe (widgets-classe.js) l'appellent.
   Pourquoi ainsi : ce bouton et sa liste sont ici et non dans seances-liees.js, que la visualisation emploie : sinon la
     visualisation et seances-liees.js s'emploieraient l'un l'autre. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { SeancesLiees } from "./seances-liees.js";
import { RESS_IC, Visu } from "./visualisation.js";

/** Une pièce jointe d'une activité : un document, des consignes, un site, une séance ou une fiche (sa nature est « type »).
 *  Selon la nature : le chemin d'un document du dossier, l'adresse d'un site (url), le texte des consignes, l'identifiant
 *  d'une fiche ou d'une séance (avec son outil, son fichier et sa couleur).
 *  @typedef {{type: string, id?: string, nom?: string, titre?: string, chemin?: string, url?: string, texte?: string,
 *    outil?: string, fichier?: string|Blob, couleur?: string, icone?: string, activite?: string}} Ressource */
/** Une ligne de la liste : la pièce jointe, l'activité qui la porte, et celle d'où elle vient si ce n'est pas la même.
 *  @typedef {{ressource: Ressource, creneau: object, de?: ?{titre: string}}} PieceJointe */

/** L'icône d'une pièce jointe : celle de la séance, à sa couleur, ou celle de la nature du document.
 *  @param {Ressource} ressource */
function iconeDeLaPieceHtml(ressource) {
  if (ressource.type === "seance") {
    const iconeDeLaSeanceHtml = SeancesLiees.iconeHtml(ressource);
    return html`<i style="--c:${ressource.couleur || "var(--rf-sel)"}">${iconeDeLaSeanceHtml}</i>`;
  }
  const iconeDuTypeHtml = RESS_IC[ressource.type] || RESS_IC.doc;
  return html`<i>${iconeDuTypeHtml}</i>`;
}

/* les natures des documents joints, en mots */
const NATURES_DES_PIECES = new Map([
  ["site", "Site web"],
  ["consignes", "Consignes"],
  ["fiche", "Fiche de préparation"],
]);
/** La nature d'une pièce jointe, en mots (« Document » par défaut). @param {Ressource} ressource */
function natureDeLaPiece(ressource) {
  if (ressource.type === "seance") return ressource.outil === "rituels" ? "Séance des rituels" : "Séance du tableau";
  return NATURES_DES_PIECES.get(ressource.type) ?? "Document";
}

/** Le bouton des pièces jointes d'une activité et sa liste en surimpression. */
const PiecesJointes = {
  /** Le bouton des pièces jointes, avec leur nombre. @param {PieceJointe[]} items */
  bouton(items) {
    const n = items.length;
    return html`<button type="button" class="boutonPiecesJointes" title="Documents et séances joints (${n})" aria-label="Documents et séances joints : ${n}" \
aria-haspopup="true">${svg("lien")}<b>${n}</b></button>`;
  },
  /** Branche le bouton des pièces jointes sur une ligne. @param {HTMLElement} row @param {PieceJointe[]} items */
  brancher(row, items) {
    const bouton = $(".boutonPiecesJointes", row);
    if (!bouton) return;
    bouton.addEventListener("click", evenement => {
      evenement.stopPropagation();
      this.menu(bouton, items);
    });
    bouton.addEventListener("pointerdown", evenement => evenement.stopPropagation());
  },
  /** Ouvre le menu des pièces jointes. @param {HTMLElement} bouton @param {PieceJointe[]} items */
  menu(bouton, items) {
    // un deuxième clic sur le bouton qui a ouvert le menu le referme
    /** @type {?ElementDePage} */
    let fenetre = $("#listePiecesJointes");
    if (fenetre?.matches(":popover-open") && fenetre._depuis === bouton) {
      fenetre.hidePopover();
      return;
    }
    // le menu est créé une seule fois, puis réutilisé par tous les boutons
    if (!fenetre) {
      fenetre = el("div", {
        id: "listePiecesJointes",
        class: "fenetrePiecesJointes",
        popover: "auto",
        role: "menu",
        "aria-label": "Documents et séances joints",
      });
      document.body.append(fenetre);
      // à la fermeture (clic ailleurs, Échap), le bouton redevient « replié » pour les lecteurs d'écran
      fenetre.addEventListener("toggle", evenement => {
        if (/** @type {ToggleEvent} */ (evenement).newState === "closed")
          fenetre?._depuis?.setAttribute("aria-expanded", "false");
      });
    }
    fenetre._depuis = bouton;
    // une ligne par document ou séance joint : icône, titre, nature (et activité d'origine)
    fenetre.innerHTML = html`${items.map(
      (/** @type {PieceJointe} */ { ressource: ressource, de: origine }, /** @type {number} */ indice) =>
        html`<button type="button" role="menuitem" class="choixPieceJointe" data-type-ressource="${ressource.type}" data-numero-ressource="${indice}">${iconeDeLaPieceHtml(ressource)}
      <span><b>${Visu.libelle(ressource)}</b><small>${natureDeLaPiece(ressource)}${origine && ` · ${origine.titre}`}</small></span></button>`
    )}`;
    // choisir une ligne ferme le menu et ouvre la ressource
    fenetre.querySelectorAll("[data-numero-ressource]").forEach(
      element =>
        (element.onclick = () => {
          const item = items[+(element.dataset.numeroRessource ?? 0)];
          fenetre?.hidePopover();
          Visu.ouvrir(item.ressource, item.creneau);
        })
    );
    // afficher le menu près du bouton et donner le focus à la première ligne (clavier)
    fenetre.showPopover();
    bouton.setAttribute("aria-expanded", "true");
    this.placer(fenetre, bouton);
    fenetre.querySelector("[data-numero-ressource]")?.focus({ preventScroll: true });
  },
  /** Sous le bouton s'il y a la place, sinon au-dessus ; aligné à droite sur le bouton, sans sortir de l'écran.
   *  @param {HTMLElement} fenetre @param {HTMLElement} bouton */
  placer(fenetre, bouton) {
    const rect = bouton.getBoundingClientRect(),
      h = fenetre.offsetHeight,
      w = fenetre.offsetWidth,
      marge = 8;
    const dessous = innerHeight - rect.bottom - marge,
      dessus = rect.top - marge,
      bas = h <= dessous || dessous >= dessus;
    fenetre.dataset.cote = bas ? "dessous" : "dessus";
    fenetre.style.left = Math.max(marge, Math.min(innerWidth - w - marge, rect.right - w)) + "px";
    fenetre.style.top =
      (bas ? Math.min(rect.bottom + 6, innerHeight - h - marge) : Math.max(marge, rect.top - h - 6)) + "px";
  },
};

export { PiecesJointes };
