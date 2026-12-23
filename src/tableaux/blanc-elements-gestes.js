/* Tableau blanc, geste d'un élément posé : prendre (clic court = sélection, clic maintenu = déplacement de toute la
   sélection), bouger, lâcher (place gardée sans sortir du tableau, retour au départ si le navigateur interrompt).
   Couche : fonctions (tableaux/).
   Données : écrit la place des éléments posés (prefs.tableau.blanc.elements, lignesEl.elements, par Tableau.regler).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : sorti de blanc-elements.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer. Typé en mode strict dès sa naissance. */
import { Tableau } from "./tableaux.js";

/** @typedef {import("./blanc-elements.js").ElementPose} ElementPose */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** L'élément pris à la souris (et la sélection qui le suit) : départ du pointeur, taille du tableau, déplacé ou non,
 *  sélection d'avant, ajout (Maj, Ctrl) et place de départ de chaque élément du groupe.
 *  @typedef {{x: number, y: number, w: number, h: number, bouge: boolean, etaitSel: boolean, ajout: boolean,
 *    els: {element: HTMLElement, x: number, y: number}[]}} DeplacementEnCours */
/** Le geste en cours sur un élément : rien (null) ou le déplacement commencé. @typedef {{dep: DeplacementEnCours|null}} GesteDUnElement */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{brancherEl: (element: HTMLElement, e: ElementPose, lay: HTMLElement, fond: HTMLElement, cle: "lignesEl"|"blanc",
 *      multi: boolean, prise: HTMLElement) => void,
 *    prendreEl: (evenement: PointerEvent, element: HTMLElement, e: ElementPose, lay: HTMLElement, fond: HTMLElement,
 *      multi: boolean, prise: HTMLElement, geste: GesteDUnElement) => void,
 *    bougerEl: (evenement: PointerEvent, geste: GesteDUnElement) => void,
 *    lacherEl: (evenement: PointerEvent, element: HTMLElement, e: ElementPose, lay: HTMLElement, cle: "lignesEl"|"blanc",
 *      multi: boolean, geste: GesteDUnElement) => void}} MembresDesGestesDesElements */

/** Le geste des éléments posés (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesGestesDesElements & ThisType<TableauEntier>} */ ({
    /* prendre un objet : clic court = le sélectionner ; clic maintenu = le déplacer, avec toute la sélection (Tableau blanc) ;
     sur le tableau avec lignages, un clic sélectionne ou désélectionne l'image (boutons − + ×) */
    brancherEl(element, e, lay, fond, cle, multi, prise) {
      /* le geste en cours sur cet élément */
      const geste = /** @type {GesteDUnElement} */ ({ dep: null });
      /** Le geste finit (lâché ou interrompu). @param {PointerEvent} evenement */
      const fin = evenement => this.lacherEl(evenement, element, e, lay, cle, multi, geste);
      prise.addEventListener("pointerdown", evenement =>
        this.prendreEl(evenement, element, e, lay, fond, multi, prise, geste)
      );
      prise.addEventListener("pointermove", evenement => this.bougerEl(evenement, geste));
      prise.addEventListener("pointerup", fin);
      prise.addEventListener("pointercancel", fin);
    },
    /** Commence le déplacement (ou la sélection) d'un élément au clic. */
    prendreEl(evenement, element, e, lay, fond, multi, prise, geste) {
      if (
        evenement.button > 0 ||
        (multi && this.outilBlanc) ||
        /** @type {HTMLElement} */ (evenement.target).closest(
          "input,[data-action-element],[data-bout],[data-ajuste],[data-bulle-action],.tableauBulleTaille,.tableauBulleCorps"
        )
      )
        return;
      evenement.preventDefault();
      evenement.stopPropagation();
      prise.setPointerCapture(evenement.pointerId);
      const rect = fond.getBoundingClientRect(),
        etaitSel = multi ? this.blancSel.has(e.id) : this.elementChoisi === e.id,
        ajout = multi && (evenement.shiftKey || evenement.ctrlKey || evenement.metaKey);
      if (multi && !etaitSel) {
        if (!ajout) this.blancSel.clear();
        this.blancSel.add(e.id);
        this.majSelBlanc(lay);
      }
      const groupe = multi ? [...lay.querySelectorAll(".tableauBlancElement.elementChoisi")] : [element];
      geste.dep = {
        x: evenement.clientX,
        y: evenement.clientY,
        w: rect.width,
        h: rect.height,
        bouge: false,
        etaitSel,
        ajout,
        els: groupe.map(bloc => ({ element: bloc, x: bloc.offsetLeft, y: bloc.offsetTop })),
      };
    },
    /** Déplace les éléments pris pendant que la souris bouge. */
    bougerEl(evenement, geste) {
      if (!geste.dep) return;
      const dx = evenement.clientX - geste.dep.x,
        dy = evenement.clientY - geste.dep.y;
      if (Math.hypot(dx, dy) > 3) geste.dep.bouge = true;
      if (!geste.dep.bouge) return;
      for (const bloc of geste.dep.els) {
        bloc.element.style.left = bloc.x + dx + "px";
        bloc.element.style.top = bloc.y + dy + "px";
      }
    },
    /* relâcher : les éléments déplacés gardent leur place (sans sortir du tableau) ; un clic court sélectionne */
    lacherEl(evenement, element, e, lay, cle, multi, geste) {
      if (!geste.dep) return;
      const suivi = geste.dep;
      geste.dep = null;
      // geste interrompu par le navigateur : les éléments reviennent à leur place de départ
      if (evenement.type === "pointercancel") {
        for (const bloc of suivi.els) {
          bloc.element.style.left = bloc.x + "px";
          bloc.element.style.top = bloc.y + "px";
        }
        return;
      }
      // vrai déplacement : les positions sont enregistrées en fractions de la zone, donc indépendantes de la taille de l'écran
      if (suivi.bouge) {
        const dx = (evenement.clientX - suivi.x) / suivi.w,
          dy = (evenement.clientY - suivi.y) / suivi.h,
          deplaces = suivi.els.map(bloc => ({
            id: bloc.element.dataset.element,
            x: bloc.x / suivi.w,
            y: bloc.y / suivi.h,
          }));
        // le groupe garde ses écarts : le déplacement est borné pour qu'aucun élément ne sorte de la zone
        const minX = Math.max(...deplaces.map(deplace => -0.05 - deplace.x)),
          maxX = Math.min(...deplaces.map(deplace => 0.97 - deplace.x)),
          minY = Math.max(...deplaces.map(deplace => -0.05 - deplace.y)),
          maxY = Math.min(...deplaces.map(deplace => 0.95 - deplace.y));
        this.regler(etat => {
          for (const deplace of deplaces) {
            const cible = /** @type {import("./blanc-elements.js").ElementsPoses} */ (etat[cle]).elements.find(
              element => element.id === deplace.id
            );
            if (cible) {
              cible.x = +(deplace.x + Math.max(minX, Math.min(maxX, dx))).toFixed(4);
              cible.y = +(deplace.y + Math.max(minY, Math.min(maxY, dy))).toFixed(4);
            }
          }
        });
        this.fond(this.prefs());
        return;
      }
      // simple clic, sans déplacement : il change la sélection (un seul élément, ou un groupe quand multi est vrai)
      if (multi) {
        if (suivi.ajout && suivi.etaitSel) this.blancSel.delete(e.id);
        else if (suivi.etaitSel && !suivi.ajout) {
          this.blancSel.clear();
          this.blancSel.add(e.id);
        }
        this.majSelBlanc(lay);
      } else {
        this.elementChoisi = this.elementChoisi === e.id ? null : e.id;
        lay
          .querySelectorAll(".tableauBlancElement")
          .forEach(element =>
            element.classList.toggle("elementChoisi", element.dataset.element === this.elementChoisi)
          );
      }
    },
  })
);
