/* Outils à manipuler, glisser-déposer : la copie fixe qui suit le doigt ou la souris, et l'élément sous le pointeur.
   Couche : fonctions (outils/). Emploie coeur/animations.js et coeur/page.js ; employé par outils/manipuler.js,
     qui le donne, par Manipuler.glisser, par la droite graduée, le tableau des nombres et le tableau de numération.
   Données : ne lit ni n'écrit rien.
   Accroches : aucune ; Manipuler.glisser et Manipuler.sous (manipuler.js) s'y relaient.
   Pourquoi ainsi : sorti de manipuler.js (fenêtre commune) pour tenir sous 400 lignes ; Manipuler garde deux relais. */

import { Mouv } from "../coeur/animations.js";
import { el, html } from "../coeur/page.js";

/** Ce qu'on glisse : le HTML et la taille (w, h, en pixels) de la copie qui suit le doigt ; « poser » au lâcher rend
 *  vrai si l'objet est posé (l'outil anime alors l'arrivée et la copie disparaît tout de suite) ; « clic » pour un appui
 *  sans déplacement ; « depart » au début du glissement, « bouge » à chaque pas, « annule » si rien n'est posé.
 *  @typedef {{html: string, w: number, h: number,
 *    poser: (x: number, y: number, elan: {vitesseX: number}) => unknown, clic?: () => unknown, depart?: () => void,
 *    bouge?: (evenement: PointerEvent) => void, annule?: () => void}} GesteDeGlisser */

/** Glisser-déposer commun aux trois outils. Lâché sans être posé : la copie s'efface en rapetissant.
 *  @param {PointerEvent} evenement @param {GesteDeGlisser} geste */
function glisserUnElement(evenement, geste) {
  if (evenement.button > 0) return;
  evenement.preventDefault();
  const departX = evenement.clientX,
    departY = evenement.clientY,
    departT = performance.now();
  let parti = false,
    copie = /** @type {HTMLElement | null} */ (null),
    vitesseX = 0,
    ancienX = departX,
    ancienT = departT;
  const placer = (/** @type {number} */ x, /** @type {number} */ y) => {
    // « placer » n'est appelé qu'une fois la copie créée (partir)
    /** @type {HTMLElement} */ (copie).style.transform = `translate(${x - geste.w / 2}px, ${y - geste.h / 2}px)`;
  };
  /** Le glissement commence : une copie de l'objet suit la souris. */
  const partir = () => {
    parti = true;
    geste.depart?.();
    copie = el("div", { class: "manipulerCopieFlottante", "aria-hidden": "true" }, html`${geste.html}`);
    Object.assign(copie.style, { width: geste.w + "px", height: geste.h + "px" });
    document.body.append(copie);
    placer(departX, departY);
    if (!Mouv.reduit())
      copie.firstElementChild?.animate([{ scale: "1" }, { scale: "1.14" }], {
        duration: 140,
        easing: "ease-out",
        fill: "forwards",
      });
  };
  /** Pendant le geste : la copie suit la souris (le glissement ne commence qu'au-delà de 6 pixels). */
  const bouge = (/** @type {PointerEvent} */ e) => {
    if (!parti && Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
    if (!parti) partir();
    const instant = performance.now();
    if (instant > ancienT) vitesseX = ((e.clientX - ancienX) / (instant - ancienT)) * 1000;
    ancienX = e.clientX;
    ancienT = instant;
    placer(e.clientX, e.clientY);
    geste.bouge?.(e);
  };
  /** Fin du geste : un appui sans déplacement est un clic ; sinon l'objet est posé, ou la copie s'efface. */
  const fin = (/** @type {PointerEvent} */ e) => {
    removeEventListener("pointermove", bouge);
    removeEventListener("pointerup", fin);
    removeEventListener("pointercancel", fin);
    if (!parti) {
      if (e.type === "pointerup" && performance.now() - departT < 600) geste.clic?.();
      return;
    }
    const pose = e.type === "pointerup" && geste.poser(e.clientX, e.clientY, { vitesseX: vitesseX });
    if (pose || Mouv.reduit()) /** @type {HTMLElement} */ (copie).remove();
    else
      /** @type {HTMLElement} */ (copie).animate(
        [
          { opacity: 1, transform: /** @type {HTMLElement} */ (copie).style.transform },
          { opacity: 0, transform: /** @type {HTMLElement} */ (copie).style.transform + " scale(.4)" },
        ],
        { duration: 200, easing: "ease-in", fill: "forwards" }
      ).onfinish = () => /** @type {HTMLElement} */ (copie).remove();
    if (!pose) geste.annule?.();
  };
  addEventListener("pointermove", bouge);
  addEventListener("pointerup", fin);
  addEventListener("pointercancel", fin);
}

/** cible sous le doigt, la copie qui glisse étant transparente aux clics
 *  @param {number} x @param {number} y */
function elementSousLeDoigt(x, y) {
  return document.elementFromPoint(x, y);
}

export { glisserUnElement, elementSousLeDoigt };
