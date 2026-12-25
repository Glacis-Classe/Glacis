/* Le tutoriel vivant, montrer où faire le geste : un halo entoure le prochain bouton à toucher et le suit.
   · aideDuMoment(aides, retours) : l'aide la plus avancée dont le bouton peut être touché là, tout de suite ;
   · Halo.poser(element) et Halo.retirer() : le halo ;
   · nePasCouvrir(bulle, element) : la bulle passe de l'autre côté de l'écran si elle cache ce bouton ;
   · fermerLesFenetres(aides) : la place nette pour le geste suivant.
   Couche : haut (accompagnement/). Emploie page.js et panneaux.js (socle) ; employé par tutoriel-vivant.js et
     demonstration-ruban.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : le guide n'apprend le chemin d'aucun écran. Les aides d'un geste vont du départ à l'arrivée ; on montre
     la dernière qui se touche. Le visiteur peut donc prendre un autre chemin, ou revenir en arrière : l'aide le retrouve. */
import { el } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";

/** @typedef {import("./tutoriel-vivant-reussite.js").Aide} Aide */
/** Une aide et son bouton, dans la page. @typedef {{aide: Aide, element: HTMLElement}} AideTrouvee */

/** L'espace entre un bouton et son halo, puis entre la bulle et ce bouton (px). */
const MARGE_DU_HALO = 5,
  MARGE_DE_LA_BULLE = 12;

/** Vrai si un élément est dessiné et si son milieu se touche : rien n'est posé devant. @param {Element} element */
function seTouche(element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  if (width < 2 || height < 2) return false;
  const devant = document.elementFromPoint(left + width / 2, top + height / 2);
  return !!devant && (element === devant || element.contains(devant));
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
    if (place.top < visible.top) cadre.scrollTop += place.top - visible.top - MARGE_DE_LA_BULLE;
    else if (place.bottom > visible.bottom) cadre.scrollTop += place.bottom - visible.bottom + MARGE_DE_LA_BULLE;
    return;
  }
}

/** Le bouton d'une aide s'il peut être touché (son cadre défile s'il le faut), sinon rien.
 *  @param {Aide} aide @returns {AideTrouvee | undefined} */
function trouverLeBouton(aide) {
  const dessines = [...document.querySelectorAll(aide.cible)].filter(element => element.getClientRects().length),
    element = dessines.find(seTouche);
  if (element) return { aide, element: /** @type {HTMLElement} */ (element) };
  if (!dessines.length) return;
  amenerDansSonCadre(dessines[0]);
  if (seTouche(dessines[0])) return { aide, element: /** @type {HTMLElement} */ (dessines[0]) };
}

/** L'aide la plus avancée dont le bouton peut être touché ; à défaut, un retour (fermer la fenêtre, ouvrir le menu).
 *  @param {Aide[]} aides @param {Aide[]} retours @returns {AideTrouvee | undefined} */
function aideDuMoment(aides, retours) {
  for (const aide of [...aides].reverse()) {
    const trouvee = trouverLeBouton(aide);
    if (trouvee) return trouvee;
  }
  for (const retour of retours) {
    const trouvee = trouverLeBouton(retour);
    if (trouvee) return trouvee;
  }
}

/** Le halo : un seul pour la page, au-dessus de tout, menus et dialogues compris ; les clics le traversent. */
const Halo = {
  /** @type {HTMLElement | null} */
  element: null,
  /** @type {HTMLElement | null} */
  cible: null,
  /** Entoure un bouton. @param {HTMLElement} cible */
  poser(cible) {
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
    });
  },
  retirer() {
    this.element?.remove();
    this.cible = null;
  },
};

/** Vrai si deux cadres se touchent, à quelques pixels près. @param {DOMRect} premier @param {DOMRect} second */
const seTouchent = (premier, second) =>
  premier.left < second.right + MARGE_DE_LA_BULLE &&
  second.left < premier.right + MARGE_DE_LA_BULLE &&
  premier.top < second.bottom + MARGE_DE_LA_BULLE &&
  second.top < premier.bottom + MARGE_DE_LA_BULLE;

/** La bulle reste à sa place, à gauche, sauf si elle y cache le bouton à toucher : elle passe alors à droite.
 *  @param {HTMLElement} bulle @param {HTMLElement | undefined} cible */
function nePasCouvrir(bulle, cible) {
  bulle.classList.remove("bulleDroite");
  if (cible && seTouchent(bulle.getBoundingClientRect(), cible.getBoundingClientRect()))
    bulle.classList.add("bulleDroite");
}

/** Ferme les fenêtres laissées ouvertes, sauf celle qui sert encore : elle contient un bouton de ces aides.
 *  @param {Aide[]} [aides] */
function fermerLesFenetres(aides = []) {
  for (const fenetre of document.querySelectorAll(".panel"))
    if (!aides.some(({ cible }) => fenetre.querySelector(cible))) Panneaux.fermer(fenetre.id.replace(/^panneau-/, ""));
}

export { aideDuMoment, Halo, nePasCouvrir, fermerLesFenetres };
