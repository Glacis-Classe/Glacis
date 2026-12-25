/* Un petit menu ouvert près d'un bouton ou à l'endroit du clic, dans la couche du dessus du navigateur (popover) : il se
   ferme par Échap, par un clic à côté ou en choisissant une ligne ; ↑ ↓, Début et Fin vont d'une ligne à l'autre.
   Couche : socle (coeur/). Emploie page.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : la place (dessous, sinon dessus, sans sortir de l'écran) et les flèches sont les mêmes pour tous les
     menus ; chaque écran n'apporte que ses lignes et ce qu'elles font. */
import { el } from "./page.js";

/** Où s'ouvre un menu : un rectangle de l'écran (celui d'un bouton, ou le point du clic).
 *  @typedef {{left: number, right: number, top: number, bottom: number}} Repere */
/** Ce qu'il faut pour ouvrir un menu : la classe qui lui est propre, son nom (lecteurs d'écran), ses lignes (role="menuitem…"), son repère
 *  et son bord aligné sur le repère ; bouton : celui qui l'ouvre, s'il y en a un.
 *  @typedef {{classe: string, nom: string, contenu: MorceauHtml, repere: Repere, bord?: "gauche"|"droite",
 *    bouton?: HTMLElement}} MenuFlottant */

/** L'écart entre un menu et son repère, et la marge laissée au bord de l'écran (px). */
const ECART = 6,
  MARGE = 8;

/** Sous le repère s'il y a la place, sinon au-dessus ; aligné sur son bord droit ou gauche, sans sortir de l'écran.
 *  @param {HTMLElement} fenetre déjà affichée @param {Repere} repere @param {"gauche"|"droite"} [bord] */
function placerPresDe(fenetre, repere, bord = "droite") {
  const hauteur = fenetre.offsetHeight,
    largeur = fenetre.offsetWidth,
    dessous = innerHeight - repere.bottom - MARGE,
    dessus = repere.top - MARGE,
    enBas = hauteur <= dessous || dessous >= dessus,
    gauche = bord === "droite" ? repere.right - largeur : repere.left,
    haut = enBas
      ? Math.min(repere.bottom + ECART, innerHeight - hauteur - MARGE)
      : Math.max(MARGE, repere.top - hauteur - ECART);
  fenetre.dataset.cote = enBas ? "dessous" : "dessus";
  fenetre.style.left = `${Math.max(MARGE, Math.min(innerWidth - largeur - MARGE, gauche))}px`;
  fenetre.style.top = `${haut}px`;
}

/** Les touches ↑ ↓, Début et Fin d'un menu : le focus va à la ligne visée, en boucle. @param {KeyboardEvent} evenement */
function allerALaLigneVisee(evenement) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(evenement.key)) return;
  const menu = /** @type {HTMLElement} */ (evenement.currentTarget),
    lignes = [.../** @type {NodeListOf<HTMLElement>} */ (menu.querySelectorAll('[role^="menuitem"]'))],
    rang = lignes.indexOf(/** @type {HTMLElement} */ (document.activeElement)),
    pas = evenement.key === "ArrowDown" ? 1 : -1,
    vises = { Home: 0, End: lignes.length - 1 };
  if (!lignes.length) return;
  evenement.preventDefault();
  const vise = vises[/** @type {keyof typeof vises} */ (evenement.key)] ?? (rang + pas + lignes.length) % lignes.length;
  lignes[vise].focus();
}

/** Ouvre un menu et donne le focus à la ligne cochée, sinon à la première ; il quitte la page en se fermant.
 *  @param {MenuFlottant} options @returns {HTMLElement} */
function ouvrirMenuFlottant({ classe, nom, contenu, repere, bord, bouton }) {
  const menu = el(
    "div",
    { class: `menuFlottant ${classe}`, popover: "auto", role: "menu", "aria-label": nom },
    contenu
  );
  menu.addEventListener("keydown", allerALaLigneVisee);
  menu.addEventListener("toggle", evenement => {
    if (/** @type {ToggleEvent} */ (evenement).newState !== "closed") return;
    bouton?.setAttribute("aria-expanded", "false");
    menu.remove();
  });
  document.body.append(menu);
  menu.showPopover();
  bouton?.setAttribute("aria-expanded", "true");
  placerPresDe(menu, repere, bord);
  /** @type {HTMLElement | null} */ (
    menu.querySelector('[aria-checked="true"]') || menu.querySelector('[role^="menuitem"]')
  )?.focus({ preventScroll: true });
  return menu;
}

export { placerPresDe, allerALaLigneVisee, ouvrirMenuFlottant };
