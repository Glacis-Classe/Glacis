/* Le tutoriel vivant, montrer où faire le geste : un halo entoure le prochain bouton à toucher et le suit.
   · aideDuMoment(aides, retours, passees) : l'aide la plus avancée dont le bouton peut être touché là, tout de suite ;
   · elementsDessines(selecteur) : ce qui se voit à l'écran parmi ce qu'il désigne ;
   · Halo.poser(element, bulle) et Halo.retirer() : le halo, qui s'arrête au bord de la bulle ;
   · nePasCouvrir(bulle, element, aVoir, etape) : la bulle passe de l'autre côté de l'écran si elle cache ce bouton, ou ce qu'il faut voir ;
     elle monte s'il le faut, et n'en bouge plus avant l'étape suivante ;
   · fermerLesFenetres(aides) : la place nette pour le geste suivant.
   Couche : haut (accompagnement/). Emploie page.js, panneaux.js et volet.js (socle) ; employé par tutoriel-vivant.js et
     demonstration-ruban.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : le guide n'apprend le chemin d'aucun écran. Les aides d'un geste vont du départ à l'arrivée ; on montre
     la dernière qui se touche. Le visiteur peut donc prendre un autre chemin, ou revenir en arrière : l'aide le retrouve. */
import { el } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Volet } from "../coeur/volet.js";

/** @typedef {import("./tutoriel-vivant-reussite.js").Aide} Aide */
/** Une aide et son bouton, dans la page. @typedef {{aide: Aide, element: HTMLElement}} AideTrouvee */

/** L'espace entre un bouton et son halo, puis entre la bulle et ce bouton (px). */
const MARGE_DU_HALO = 7,
  MARGE_DE_LA_BULLE = 12;

/** Les places de la bulle : la sienne, à gauche ; à droite ; à droite, au-dessus du bouton à toucher.
 *  @typedef {"gauche" | "droite" | "dessus"} PlaceDeLaBulle */
/** Les mêmes, de la préférée à la dernière. @type {PlaceDeLaBulle[]} */
const PLACES = ["gauche", "droite", "dessus"];

/** Vrai si un élément est dessiné et si son milieu se touche : rien n'est posé devant, sauf la bulle, qui se poussera. @param {Element} element */
function seTouche(element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  if (width < 2 || height < 2) return false;
  const devant = document.elementFromPoint(left + width / 2, top + height / 2);
  return !!devant && (element.contains(devant) || !!devant.closest("#tutoVivant"));
}

/** Les boutons déjà amenés à l'écran : une seule fois chacun, pour ne pas reprendre la main au visiteur qui fait défiler. */
const DEJA_AMENES = new WeakSet();

/** Fait défiler le cadre d'un élément pour l'y montrer, de haut en bas seulement. @param {Element} element */
function amenerDansSonCadre(element) {
  if (DEJA_AMENES.has(element)) return;
  DEJA_AMENES.add(element);
  for (let cadre = element.parentElement; cadre; cadre = cadre.parentElement) {
    const defile = cadre.scrollHeight > cadre.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(cadre).overflowY);
    if (!defile) continue;
    const place = element.getBoundingClientRect(),
      visible = cadre.getBoundingClientRect();
    // au milieu du cadre : le bas de l'écran est à la bulle et au ruban
    cadre.scrollTop += (place.top + place.bottom - visible.top - visible.bottom) / 2;
    return;
  }
}

/** Les éléments dessinés qui répondent à ce sélecteur ; aucun s'il est mal écrit : une liste plus récente que cette page ne
 *  l'arrête pas. @param {string} selecteur */
function elementsDessines(selecteur) {
  try {
    return [...document.querySelectorAll(selecteur)].filter(element => element.getClientRects().length);
  } catch {
    return []; // le geste attend, le reste continue
  }
}

/** Le bouton d'une aide s'il peut être touché (son cadre défile s'il le faut), sinon rien.
 *  @param {Aide} aide @returns {AideTrouvee | undefined} */
function trouverLeBouton(aide) {
  const dessines = elementsDessines(aide.cible),
    element = dessines.find(seTouche);
  if (element) return { aide, element: /** @type {HTMLElement} */ (element) };
  if (!dessines.length) return;
  amenerDansSonCadre(dessines[0]);
  if (seTouche(dessines[0])) return { aide, element: /** @type {HTMLElement} */ (dessines[0]) };
}

/** Les aides qui valent sur cette page : sur un vidéoprojecteur 4:3, le volet et sa languette n'existent pas, le chemin est
 *  un autre. @param {Aide[]} aides @returns {Aide[]} */
function aidesPourCettePage(aides) {
  const zonesDeLaPage = Volet.estPossible() ? 2 : 1;
  return aides.filter(({ zones }) => !zones || zones === zonesDeLaPage);
}

/** L'aide la plus avancée dont le bouton peut être touché ; à défaut, un retour (fermer la fenêtre, ouvrir le menu).
 *  passees : combien de preuves du geste sont déjà là.
 *  @param {Aide[]} aides @param {Aide[]} retours @param {number} [passees] @returns {AideTrouvee | undefined} */
function aideDuMoment(aides, retours, passees = 0) {
  const possibles = aidesPourCettePage(aides).filter(({ apresPreuves = 0 }) => apresPreuves <= passees);
  for (const aide of possibles.reverse()) {
    const trouvee = trouverLeBouton(aide);
    if (trouvee) return trouvee;
  }
  for (const retour of retours) {
    const trouvee = trouverLeBouton(retour);
    if (trouvee) return trouvee;
  }
}

/** Vrai si deux cadres se touchent, à quelques pixels près. @param {DOMRect} premier @param {DOMRect} second */
const seTouchent = (premier, second) =>
  premier.left < second.right + MARGE_DE_LA_BULLE &&
  second.left < premier.right + MARGE_DE_LA_BULLE &&
  premier.top < second.bottom + MARGE_DE_LA_BULLE &&
  second.top < premier.bottom + MARGE_DE_LA_BULLE;

/** La découpe du halo : tout, sauf la bulle quand ils se croisent. Il est au-dessus de tout, et son trait traverserait ce
 *  qu'on lit. @param {Element} cible @param {Element} bulle */
function decoupeDeLaBulle(cible, bulle) {
  const place = cible.getBoundingClientRect(),
    { left, top, width, height } = bulle.getBoundingClientRect();
  if (!seTouchent(place, bulle.getBoundingClientRect())) return "none";
  const [x, y] = [left - place.left + MARGE_DU_HALO, top - place.top + MARGE_DU_HALO],
    large = innerWidth + innerHeight; // plus grand que l'écran : rien d'autre n'est coupé
  return `path(evenodd, "M${-large} ${-large}H${2 * large}V${2 * large}H${-large}ZM${x} ${y}h${width}v${height}h${-width}Z")`;
}

/** Le halo : un seul pour la page, au-dessus de tout, menus et dialogues compris ; les clics le traversent. */
const Halo = {
  /** @type {HTMLElement | null} */
  element: null,
  /** @type {HTMLElement | null} */
  cible: null,
  /** Entoure un bouton ; là où il passerait sur la bulle, il est coupé. @param {HTMLElement} cible @param {HTMLElement} bulle */
  poser(cible, bulle) {
    const halo = (this.element ??= el("div", { class: "tutoHalo", popover: "manual", "aria-hidden": "true" }));
    if (!halo.isConnected) document.body.append(halo);
    if (cible !== this.cible) {
      /* remontré à chaque nouveau bouton : il passe ainsi devant le menu ou le dialogue qui vient de s'ouvrir */
      if (halo.matches(":popover-open")) halo.hidePopover();
      halo.showPopover();
      this.cible = cible;
    }
    const { left, top, width, height } = cible.getBoundingClientRect();
    Object.assign(halo.style, {
      left: `${left - MARGE_DU_HALO}px`,
      top: `${top - MARGE_DU_HALO}px`,
      width: `${width + 2 * MARGE_DU_HALO}px`,
      height: `${height + 2 * MARGE_DU_HALO}px`,
      clipPath: decoupeDeLaBulle(cible, bulle),
    });
  },
  retirer() {
    this.element?.remove();
    this.cible = null;
  },
};

/** Où est la bulle, et pour quoi cette place a été choisie. @type {{place: PlaceDeLaBulle, situation: string}} */
const choixDeLaPlace = { place: "gauche", situation: "" };

/** Met la bulle à une place : à gauche (la sienne), à droite, ou à droite au-dessus du bouton à toucher.
 *  @param {HTMLElement} bulle @param {PlaceDeLaBulle} place @param {HTMLElement | undefined} cible */
function placerLaBulle(bulle, place, cible) {
  bulle.classList.toggle("bulleDroite", place !== "gauche");
  const auDessus = place === "dessus" && cible;
  bulle.style.bottom = auDessus ? `${innerHeight - cible.getBoundingClientRect().top + 2 * MARGE_DE_LA_BULLE}px` : "";
}

/** La bulle ne cache ni le bouton à toucher, ni, si possible, ce que ce geste donne à voir. Une fois sa place choisie, elle
 *  n'en change que si la situation change, ou si le bouton passe dessous : un écran qui bouge d'un pixel ne la fait pas sauter.
 *  @param {HTMLElement} bulle @param {HTMLElement | undefined} cible @param {Element | null} aVoir
 *  @param {string} etape ce que la bulle demande : une autre étape remet sa place en question ; vide hors d'un geste */
function nePasCouvrir(bulle, cible, aVoir, etape) {
  const cache = (/** @type {Element | null | undefined} */ element) =>
      !!element && seTouchent(bulle.getBoundingClientRect(), element.getBoundingClientRect()),
    /* vrai si, à cette place, la bulle tient dans l'écran et ne cache aucun de ces éléments */
    convient = (/** @type {PlaceDeLaBulle} */ place, /** @type {(Element | null | undefined)[]} */ ...elements) => {
      placerLaBulle(bulle, place, cible);
      return bulle.getBoundingClientRect().top >= 0 && !elements.some(cache);
    },
    situation = [etape, !!aVoir, innerWidth, innerHeight].join(" ");
  /* sans bouton à toucher, un geste réussi se lit là où est déjà la bulle */
  const garder = situation === choixDeLaPlace.situation || (!cible && etape);
  if (garder && convient(choixDeLaPlace.place, cible ?? aVoir)) return;
  const place =
    PLACES.find(possible => convient(possible, cible, aVoir)) ??
    PLACES.find(possible => convient(possible, cible)) ??
    "droite";
  placerLaBulle(bulle, place, cible);
  Object.assign(choixDeLaPlace, { place, situation });
}

/** Ferme les fenêtres laissées ouvertes, sauf celle qui sert encore : elle contient un bouton de ces aides.
 *  @param {Aide[]} [aides] */
function fermerLesFenetres(aides = []) {
  for (const fenetre of document.querySelectorAll(".panel"))
    if (!aides.some(({ cible }) => fenetre.querySelector(cible))) Panneaux.fermer(fenetre.id.replace(/^panneau-/, ""));
}

export { elementsDessines, aideDuMoment, Halo, nePasCouvrir, fermerLesFenetres };
