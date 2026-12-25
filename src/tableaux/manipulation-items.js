/* Numération, manipulation : le geste sur un élément posé : appui (il rejoint la sélection ou la remplace), déplacement de toute
   la sélection, relâchement (clic court : sélection, « Casser » ; ou les éléments gardent leur nouvelle place), double-clic
   pour casser une dizaine (centaine…).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune ; gestes de la souris et du doigt sur un élément du tapis.
   Pourquoi ainsi : sorti de manipulation.js (typé en strict, puis coupé) ; le geste est coupé en prendre, bouger,
     lâcher ; membres ajoutés à Manip par declarerPartie, comme les autres objets écrits en plusieurs fichiers. */
import { Manip } from "./manipulation.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").DeplacementEnCours} DeplacementEnCours */
/** @typedef {import("./manipulation.js").ElementDeplace} ElementDeplace */

/** Le geste en cours sur un élément. @typedef {{dep: DeplacementEnCours | null}} GesteSurUnElement */

/** Les membres de Manip écrits dans ce fichier (le geste sur un élément). « this » y est Manip entier.
 *  @typedef {{
 *    brancherItem: (e: HTMLElement, bloc: ElementManip, zone: HTMLElement) => void,
 *    prendreItem: (evenement: PointerEvent, e: HTMLElement, bloc: ElementManip, zone: HTMLElement,
 *      geste: GesteSurUnElement) => unknown,
 *    bougerItem: (evenement: PointerEvent, zone: HTMLElement, geste: GesteSurUnElement, lacher: () => void) => void,
 *    lacherItem: (e: HTMLElement, bloc: ElementManip, zone: HTMLElement, geste: GesteSurUnElement) => void,
 *    garderLesPlaces: (deplaces: ElementDeplace[], zone: HTMLElement) => void}} MembresDesItems */

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDesItems & ThisType<ManipComplet>} */
const membresDesItems = {
  /** Branche la prise, le déplacement et le double-clic d'un bloc. */
  brancherItem(e, bloc, zone) {
    /* le geste en cours sur cet élément */
    const geste = { dep: null };
    const lacher = () => this.lacherItem(e, bloc, zone, geste);
    e.addEventListener("pointerdown", evenement => this.prendreItem(evenement, e, bloc, zone, geste));
    e.addEventListener("pointermove", evenement => this.bougerItem(evenement, zone, geste, lacher));
    e.addEventListener("pointerup", lacher);
    e.addEventListener("pointercancel", lacher);
    /* casser une dizaine (centaine…) : double-clic, ou un clic avec l'outil « Casser » */
    e.addEventListener("dblclick", evenement => {
      evenement.stopPropagation();
      if (!this.mode) this.casser(bloc, zone);
    });
  },
  /* appui sur un élément : il rejoint la sélection (ou la remplace) ; toute la sélection est prise */
  prendreItem(evenement, e, bloc, zone, geste) {
    if (this.lasso || evenement.button > 0) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    if (this.mode === "colorier") return this.peindreGlisse(evenement, zone);
    e.setPointerCapture(evenement.pointerId);
    Tableau.choisirNombre(this.placeDuNombre(bloc)); // avec plusieurs nombres : les boutons règlent celui qu'on touche
    /* un élément pris hors de la sélection devient la sélection (Maj ou Ctrl : s'y ajoute) ; toute la sélection se déplace avec lui */
    const etaitSel = this.choisis.has(bloc.id),
      ajout = evenement.shiftKey || evenement.ctrlKey || evenement.metaKey;
    if (this.mode !== "casser" && !etaitSel) {
      if (!ajout) this.viderSel();
      this.choisis.add(bloc.id);
      e.classList.add("elementChoisi");
    }
    const groupe = this.mode === "casser" ? [e] : [...zone.querySelectorAll(".pieceManipulable.elementChoisi")];
    geste.dep = {
      x: evenement.clientX,
      y: evenement.clientY,
      bouge: false,
      etaitSel,
      ajout,
      els: groupe.map(piece => ({ x: piece, gauche: piece.offsetLeft, haut: piece.offsetTop })),
    };
    groupe.forEach(piece => piece.classList.add("prise"));
  },
  /** Déplace les blocs pris pendant que la souris bouge ; au-dessus du couloir ou de la ligne d'un autre nombre, ils en
   *  prennent la couleur. */
  bougerItem(evenement, zone, geste, lacher) {
    if (!geste.dep) return;
    if (evenement.buttons === 0) return lacher();
    const dx = evenement.clientX - geste.dep.x,
      dy = evenement.clientY - geste.dep.y;
    if (Math.hypot(dx, dy) > 4) geste.dep.bouge = true;
    if (this.mode === "casser" || !geste.dep.bouge) return;
    geste.dep.els.forEach(element => {
      element.x.style.left = element.gauche + dx + "px";
      element.x.style.top = element.haut + dy + "px";
    });
    if (Tableau.enCouloirs()) this.suivreLesCouloirs(geste.dep.els, zone);
    else if (Tableau.surFondCommun()) geste.dep.ligne = this.suivreLesLignes(geste.dep.els, evenement, zone);
  },
  /* relâcher : clic court (sélection, « Casser »), ou les éléments déplacés gardent leur nouvelle place */
  lacherItem(e, bloc, zone, geste) {
    if (!geste.dep) return;
    const suivi = geste.dep;
    geste.dep = null;
    suivi.els.forEach(element => element.x.classList.remove("prise"));
    if (this.mode === "casser") {
      if (!suivi.bouge) this.casser(bloc, zone);
      return;
    }
    /* clic court : Maj ou Ctrl retire un élément déjà sélectionné ; sinon, cet élément seul reste sélectionné */
    if (!suivi.bouge) {
      if (suivi.etaitSel && suivi.ajout) {
        this.choisis.delete(bloc.id);
        e.classList.remove("elementChoisi");
      } else if (suivi.etaitSel) {
        this.viderSel();
        this.choisis.add(bloc.id);
        e.classList.add("elementChoisi");
      }
      return;
    }
    if (Tableau.enCouloirs()) this.lacherDansLesCouloirs(suivi.els, zone);
    else if (typeof suivi.ligne === "number") this.lacherSurUneLigne(suivi.els, suivi.ligne, zone);
    else this.garderLesPlaces(suivi.els, zone);
  },
  /** Les éléments déplacés gardent leur nouvelle place, au-dessus des autres ; avec plusieurs nombres, ils restent entiers
   *  dans la zone (le tableau est à côté). */
  garderLesPlaces(deplaces, zone) {
    const largeurTotale = zone.clientWidth,
      hauteurTotale = zone.clientHeight,
      entiers = Tableau.plusieursNombres(),
      positionsParId = Object.fromEntries(
        deplaces.map(({ x: piece }) => [
          piece.dataset.id,
          {
            x: Math.max(
              entiers ? 0 : -0.02,
              Math.min(entiers ? 1 - piece.offsetWidth / largeurTotale : 0.98, piece.offsetLeft / largeurTotale)
            ),
            y: Math.max(
              entiers ? 0 : -0.02,
              Math.min(entiers ? 1 - piece.offsetHeight / hauteurTotale : 0.95, piece.offsetTop / hauteurTotale)
            ),
          },
        ])
      );
    this.ecrire(etat => {
      for (const [id, position] of Object.entries(positionsParId)) {
        const k = etat.items.findIndex(i => i.id === id);
        if (k >= 0) {
          etat.items[k].x = position.x;
          etat.items[k].y = position.y;
          etat.items.push(etat.items.splice(k, 1)[0]);
        }
      }
    });
  },
};
Manip.declarerPartie(membresDesItems);
