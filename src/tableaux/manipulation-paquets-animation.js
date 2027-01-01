/* Numération, manipulation : l'animation de « Faire un paquet » et de « Casser » : une copie de chaque élément est posée au-dessus
   de la page, puis les 10 éléments filent à leur place exacte dans le dessin du rang supérieur (ou en sortent), au ressort ;
   les éléments sont associés aux places dans le même ordre de lecture (deux couleurs : chaque unité rejoint une place de
   sa couleur). Quand tout se range (« Additionner », « Séparer », un nombre de plus…), chaque élément va de sa place à la
   nouvelle. Rien en mode léger ni quand le système demande moins d'animations.
   Couche : fonctions (tableaux/).
   Données : aucune (ne lit que le dessin des éléments).
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipulation-paquets.js (typé en strict, puis coupé) ; membres ajoutés à Manip par
     declarerPartie, comme les autres objets écrits en plusieurs fichiers. */
import { Mouv } from "../coeur/animations.js";
import { el } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { styleBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation.js").Point} Point */
/** @typedef {import("./manipulation.js").StyleDeBoites} StyleDeBoites */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation-paquets-casse.js").PlacesDuDessin} PlacesDuDessin */

/** Une copie d'un élément dessiné, posée au-dessus de la page et à la même place, avec le rectangle d'où elle part.
 *  @typedef {{element: HTMLElement, rectangle: DOMRect}} CopieAnimee */
/** Le déplacement et l'échelle qui amènent un élément sur une place du paquet.
 *  @typedef {{dx: number, dy: number, sx: number, sy: number}} VecteurDePlace */

/** Les membres de Manip écrits dans ce fichier (l'animation des paquets). « this » y est Manip entier.
 *  @typedef {{
 *    copieDe: (id: string) => CopieAnimee | null,
 *    versPlace: (rectPiece: DOMRect, rectZone: DOMRect, places: PlacesDuDessin, k: number, sup: Rang) => VecteurDePlace,
 *    lier: (rects: (DOMRect | {left: number, top: number, width: number, height: number})[], ancres: Point[],
 *      liens?: (number | null | undefined)[] | null) => number[],
 *    animerPaquet: (fantomes: CopieAnimee[], id: string, sup: Rang, liens: (number | undefined)[],
 *      lienDonne: number[] | null, style?: StyleDeBoites) => void,
 *    animerCasse: (fantome: CopieAnimee, ids: string[], sup: Rang, retard?: number, style?: StyleDeBoites) => void,
 *    placesDAvant: Map<string, DOMRect> | null, noterLesPlaces: () => void, animerLesPlaces: (zone: HTMLElement) => void,
 *   }} MembresDeLAnimation */

/** Toute la place d'un élément, pour versPlace : d'un rectangle à un autre, centre sur centre. @type {PlacesDuDessin} */
const TOUTE_LA_PLACE = { pts: [[0.5, 0.5]], largeurCase: 1, hauteurCase: 1, plat: true };

/** Une seule échelle pour les deux sens (sans agrandir) : la plus grande pour une dizaine, la plus petite sinon.
 *  @param {Rang} sup @param {number} echelleX @param {number} echelleY @returns {number} */
function echelleUnique(sup, echelleX, echelleY) {
  return sup === "d" ? Math.min(1, Math.max(echelleX, echelleY)) : Math.min(1, echelleX, echelleY);
}

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDeLAnimation & ThisType<ManipComplet>} */
const membresDeLAnimation = {
  /* copie d'un élément dessiné, posée au-dessus de la page à la même place : elle survit au rendu de la zone */
  copieDe(id) {
    if (Mouv.reduit()) return null;
    const piece = document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"]`);
    if (!piece) return null;
    const rect = piece.getBoundingClientRect();
    if (!rect.width) return null;
    const fantome = el("div", { class: "manipulationFantome", "aria-hidden": "true" });
    fantome.replaceChildren(...Array.from(piece.childNodes, noeud => noeud.cloneNode(true))); // la copie du dessin, sans relire de HTML
    Object.assign(fantome.style, {
      left: rect.left + "px",
      top: rect.top + "px",
      width: rect.width + "px",
      height: rect.height + "px",
    });
    document.body.append(fantome);
    return { element: fantome, rectangle: rect };
  },
  /* déplacement (et échelle) qui amène le rectangle r sur la place k de l'élément de rectangle R */
  versPlace(rectPiece, rectZone, places, k, sup) {
    const [fracX, fracY] = places.pts[k],
      centreX = rectZone.left + fracX * rectZone.width,
      centreY = rectZone.top + fracY * rectZone.height,
      echelleX = (places.largeurCase * rectZone.width) / rectPiece.width,
      echelleY = (places.hauteurCase * rectZone.height) / rectPiece.height;
    const echelle = places.plat ? [echelleX, echelleY] : Array(2).fill(echelleUnique(sup, echelleX, echelleY));
    return {
      dx: centreX - (rectPiece.left + rectPiece.width / 2),
      dy: centreY - (rectPiece.top + rectPiece.height / 2),
      sx: echelle[0],
      sy: echelle[1],
    };
  },
  /* 10 éléments associés aux 10 places du paquet : dans le même ordre de lecture ; avec deux couleurs (5 + 5) et cinq
     unités de chaque couleur, chaque unité rejoint une place de sa couleur */
  lier(rects, ancres, liens) {
    const debuts = /** @type {number[]} */ ([]),
      fins = /** @type {number[]} */ ([]);
    (liens || []).forEach((lien, i) => (lien != null && lien % 10 >= 5 ? fins : debuts).push(i));
    if (!styleBoites().cinq || debuts.length !== 5 || fins.length !== 5) return Mouv.apparier(rects, ancres);
    const lien = /** @type {number[]} */ ([]),
      /** Sépare une liste en deux moitiés autour de la valeur donnée. */
      moitie = /** @param {number[]} liste @param {number} valeur */ (liste, valeur) =>
        Mouv.apparier(
          liste.map(i => rects[i]),
          ancres.slice(valeur, valeur + 5)
        ).forEach((groupe, j) => {
          lien[liste[j]] = groupe + valeur;
        });
    moitie(debuts, 0);
    moitie(fins, 5);
    return lien;
  },
  /* lienDonne : la place de chaque élément, quand le paquet garde leurs couleurs (ordrePaquet) */
  animerPaquet(fantomes, id, sup, liens, lienDonne, style = styleBoites()) {
    const piece = document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"]`),
      fin = () => fantomes.forEach(fantome => fantome.element.remove());
    if (!piece || fantomes.length !== 10) {
      fin();
      return;
    }
    const rect = piece.getBoundingClientRect(),
      places = this.places(sup, style),
      lien =
        lienDonne ||
        this.lier(
          fantomes.map(fantome => fantome.rectangle),
          places.pts.map(([fracX, fracY]) => [rect.left + fracX * rect.width, rect.top + fracY * rect.height]),
          sup === "d" ? liens : null
        );
    piece.style.transition = "none";
    piece.style.opacity = "0";
    let reste = fantomes.length;
    /** Fait apparaître les éléments cassés et lance leur animation. */
    const montrer = () => {
      clearTimeout(secours);
      if (!piece.isConnected) {
        fin();
        return;
      }
      piece.style.opacity = "";
      const soudure = Physique.souder(piece, { opacite: 0.2 });
      if (soudure)
        soudure.onfinish = () => {
          piece.style.transition = "";
        };
      else piece.style.transition = "";
      fantomes.forEach(fantome => {
        fantome.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () =>
          fantome.element.remove();
      });
    };
    const secours = setTimeout(() => {
      reste = -1;
      piece.style.opacity = "";
      piece.style.transition = "";
      fin();
    }, 1600);
    [...fantomes.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((i, indice) => {
        const { element: fantome, rectangle: rectFantome } = fantomes[i],
          destination = this.versPlace(rectFantome, rect, places, lien[i], sup);
        const trajet = Physique.rejoindre(fantome, destination, { retard: indice * 22 });
        if (trajet)
          trajet.onfinish = () => {
            if (--reste === 0) montrer();
          };
      });
  },
  /* « Casser » : l'élément cassé s'efface, ses 10 éléments sortent de leur place et filent à la leur */
  animerCasse(fantome, ids, sup, retard = 0, style = styleBoites()) {
    const els = /** @type {(HTMLElement | null)[]} */ (
      ids.map(id => document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"]`))
    );
    fantome.element.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.04)" }], {
      duration: 170,
      delay: retard,
      fill: "forwards",
    }).onfinish = () => fantome.element.remove();
    setTimeout(() => fantome.element.remove(), retard + 1000);
    if (els.length !== 10 || els.some(element => !element)) return;
    /* chacun des 10 éléments sort de sa place dans le paquet (même rang, même couleur : eclater pose l'élément i à la place i) */
    const places = this.places(sup, style),
      rects = els.map(element => /** @type {HTMLElement} */ (element).getBoundingClientRect()),
      lien = [...els.keys()];
    [...els.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((i, indice) => {
        const destination = this.versPlace(rects[i], fantome.rectangle, places, lien[i], sup);
        Physique.rejoindre(/** @type {HTMLElement} */ (els[i]), destination, {
          depuis: true,
          retard: retard + 110 + indice * 20,
        });
      });
  },
  placesDAvant: null,
  /** Note où est chaque élément à l'écran : il ira de là à sa nouvelle place (animerLesPlaces). */
  noterLesPlaces() {
    this.placesDAvant = Mouv.reduit()
      ? null
      : new Map(
          [...document.querySelectorAll("#surfaceDuTableau .pieceManipulable")].map(piece => [
            /** @type {string} */ (piece.dataset.id),
            piece.getBoundingClientRect(),
          ])
        );
  },
  /** Chaque élément va de la place qu'il avait (noterLesPlaces) à la nouvelle, au ressort ; ceux qui n'ont pas bougé restent
   *  immobiles. */
  animerLesPlaces(zone) {
    const places = this.placesDAvant;
    let partis = 0;
    this.placesDAvant = null;
    if (!places) return;
    zone.querySelectorAll(".pieceManipulable").forEach(piece => {
      const avant = places.get(/** @type {string} */ (piece.dataset.id)),
        apres = piece.getBoundingClientRect();
      if (!avant || !apres.width) return;
      const vecteur = this.versPlace(apres, avant, TOUTE_LA_PLACE, 0, "u");
      if (Math.hypot(vecteur.dx, vecteur.dy) < 1 && Math.abs(vecteur.sx - 1) < 0.01) return;
      Physique.rejoindre(piece, vecteur, { depuis: true, retard: partis++ * 12, duree: 620 });
    });
  },
};
Manip.declarerPartie(membresDeLAnimation);
