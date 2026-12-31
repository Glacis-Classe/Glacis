/* PRÉPARER › PLAN DE CLASSE, les gestes : tirer un meuble pour le déplacer, tirer un prénom vers une place.
   Couche : fonctions (preparer/). Membres ajoutés à Plan (Plan.declarerPartie, preparer/plan-de-classe.js).
   Données : n'écrit rien elle-même : chaque dépôt passe par Plan.modifier (preparer/plans-de-classe.json).
   Accroches : écoute « pointermove » et « pointerup » de la fenêtre le temps d'un geste. */

import { el, html } from "../coeur/page.js";
import { encoreUnEleve } from "../eleves/eleves-et-appel.js";
import { Plan } from "./plan-de-classe.js";

/** @typedef {import("./plan-de-classe.js").PlanDeClasse} PlanDeClasse */
/** @typedef {import("./plan-de-classe.js").MeubleDuPlan} MeubleDuPlan */
/** @typedef {import("./plan-de-classe.js").OrigineDeLEleve} OrigineDeLEleve */
/** @typedef {import("./plan-de-classe.js").PlanEntier} PlanEntier */
/** Les membres du plan écrits dans ce fichier (« this » y est le plan entier, avec ses parties).
 *  @typedef {{
 *    pointDuSvg: (elementSvg: SVGSVGElement, evenement: PointerEvent) => {x: number, y: number},
 *    tirerMeuble: (evenement: PointerEvent, id: string, elementSvg: SVGSVGElement) => void,
 *    peutPrendrePlace: (nom: string, origine: OrigineDeLEleve) => boolean,
 *    tirerEleve: (evenement: PointerEvent, nom: string, origine: OrigineDeLEleve) => void}} MembresDesGestes */

Plan.declarerPartie(
  /** @type {MembresDesGestes & ThisType<PlanEntier>} */ ({
    /** Convertit un point de l'écran en point du dessin. @param {SVGSVGElement} elementSvg @param {PointerEvent} evenement */
    pointDuSvg(elementSvg, evenement) {
      const matrice = /** @type {DOMMatrix} */ (elementSvg.getScreenCTM()).inverse(),
        point = new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(matrice);
      return { x: point.x, y: point.y };
    },
    /** Déplace un meuble à la souris. @param {PointerEvent} evenement @param {string} id @param {SVGSVGElement} elementSvg */
    tirerMeuble(evenement, id, elementSvg) {
      evenement.preventDefault();
      this.meubleChoisi = id;
      const plan = /** @type {PlanDeClasse} */ (this.courant()),
        meuble = /** @type {MeubleDuPlan} */ (plan.meubles.find(meuble => meuble.id === id)),
        depart = this.pointDuSvg(elementSvg, evenement),
        departX = meuble.x,
        departY = meuble.y,
        groupe = /** @type {SVGElement} */ (elementSvg.querySelector(`.planMeuble[data-meuble="${id}"]`));
      elementSvg
        .querySelectorAll(".planMeuble.elementChoisi")
        .forEach(element => element.classList.remove("elementChoisi"));
      groupe.classList.add("elementChoisi");
      let nouveauX = departX,
        nouveauY = departY,
        bouge = false;
      /** Suit le déplacement du meuble. */
      /** @param {PointerEvent} e */
      const deplacer = e => {
        const point = this.pointDuSvg(elementSvg, e);
        nouveauX = Math.round((departX + point.x - depart.x) / 5) * 5;
        nouveauY = Math.round((departY + point.y - depart.y) / 5) * 5;
        nouveauX = Math.max(0, Math.min(plan.salle.largeur, nouveauX));
        nouveauY = Math.max(0, Math.min(plan.salle.profondeur, nouveauY));
        bouge = true;
        groupe.setAttribute("transform", `translate(${nouveauX} ${nouveauY}) rotate(${meuble.rotation})`);
      };
      /** Pose le meuble quand on lâche. */
      const lacher = () => {
        removeEventListener("pointermove", deplacer);
        removeEventListener("pointerup", lacher);
        if (bouge)
          this.modifier(brouillon => {
            const x = /** @type {MeubleDuPlan} */ (brouillon.meubles.find(existant => existant.id === id));
            x.x = nouveauX;
            x.y = nouveauY;
          });
        else this.barre();
      };
      addEventListener("pointermove", deplacer);
      addEventListener("pointerup", lacher);
    },
    /** Vrai si ce prénom peut encore être posé : il est toujours à la place d'où il part, ou il vient de la liste et c'est encore un
     *  élève. Le plan a pu changer pendant le geste, sur un autre poste. @param {string} nom @param {OrigineDeLEleve} origine */
    peutPrendrePlace(nom, origine) {
      if (!origine) return encoreUnEleve(nom);
      const depart = this.courant()?.meubles.find(meuble => meuble.id === origine.meuble);
      return depart?.places[origine.i] === nom;
    },
    /** glisser un prénom : depuis la liste (de = null) ou depuis une place @param {PointerEvent} evenement @param {string} nom @param {OrigineDeLEleve} origine */
    tirerEleve(evenement, nom, origine) {
      evenement.preventDefault();
      const fant = el("div", { class: "planFantome" }, html`${nom}`);
      document.body.append(fant);
      /** @param {PointerEvent} e */
      const position = e => {
        fant.style.left = e.clientX + "px";
        fant.style.top = e.clientY + "px";
      };
      position(evenement);
      /** @param {PointerEvent} e */
      const deplacer = e => position(e);
      /** Pose l'élève quand on lâche. */
      /** @param {PointerEvent} e */
      const lacher = e => {
        removeEventListener("pointermove", deplacer);
        removeEventListener("pointerup", lacher);
        fant.remove();
        const cible = document.elementFromPoint(e.clientX, e.clientY),
          seat = /** @type {?ElementDePage} */ (cible?.closest?.(".planPlace")),
          liste = cible?.closest?.("#planElevesSansPlace");
        if (seat) {
          const mid = seat.dataset.meuble,
            i = +(/** @type {string} */ (seat.dataset.placePlan));
          if (origine && origine.meuble === mid && origine.i === i) return;
          if (!this.peutPrendrePlace(nom, origine)) return this.rendreTout();
          this.modifier(brouillon => {
            const meuble = /** @type {MeubleDuPlan} */ (brouillon.meubles.find(meuble => meuble.id === mid)),
              ancien = meuble.places[i];
            meuble.places[i] = nom;
            if (origine) {
              /** @type {MeubleDuPlan} */ (brouillon.meubles.find(meuble => meuble.id === origine.meuble)).places[
                origine.i
              ] = ancien || null;
            }
          });
        } else if (liste && origine)
          this.modifier(brouillon => {
            /** @type {MeubleDuPlan} */ (brouillon.meubles.find(meuble => meuble.id === origine.meuble)).places[
              origine.i
            ] = null;
          });
      };
      addEventListener("pointermove", deplacer);
      addEventListener("pointerup", lacher);
    },
  })
);
