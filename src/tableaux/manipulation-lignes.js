/* Numération, manipulation sur le fond commun : plusieurs nombres partagent le même fond blanc, chacun à sa couleur. Un élément
   déposé sur la ligne d'un nombre, dans le tableau de numération, est donné à ce nombre : il en prend la couleur au-dessus de
   la ligne, et les deux nombres suivent quand on le lâche ; posé ailleurs, il reste au sien.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : sur un même fond, la place d'un élément ne dit plus à qui il est, sa couleur le dit ; il faut donc un geste
     exprès pour la changer. Membres ajoutés à Manip par declarerPartie. */
import { $ } from "../coeur/page.js";
import { Manip } from "./manipulation.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").ElementDeplace} ElementDeplace */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    suivreLesLignes: (deplaces: ElementDeplace[], evenement: PointerEvent, zone: HTMLElement) => number | null,
 *    lacherSurUneLigne: (deplaces: ElementDeplace[], place: number, zone: HTMLElement) => void}} MembresDesLignesDuFond */

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDesLignesDuFond & ThisType<ManipComplet>} */
const membresDesLignes = {
  /** Pendant le glisser : au-dessus de la ligne d'un nombre, elle se marque et les éléments pris en ont l'aspect.
   *  @returns {number | null} la place de ce nombre */
  suivreLesLignes(deplaces, evenement, zone) {
    const lignes = [...document.querySelectorAll("#surfaceDuTableau .tableauNumerationNombre")],
      visee = lignes.findIndex(ligne => {
        const cadre = ligne.getBoundingClientRect();
        return (
          evenement.clientX >= cadre.left &&
          evenement.clientX <= cadre.right &&
          evenement.clientY >= cadre.top &&
          evenement.clientY <= cadre.bottom
        );
      }),
      place = visee < 0 ? null : visee;
    lignes.forEach((ligne, rangee) => ligne.classList.toggle("ligneVisee", rangee === place));
    for (const deplace of deplaces) this.prendreLAspect(deplace, place, zone);
    return place;
  },
  /** Au lâcher sur la ligne d'un nombre : les éléments pris sont à lui, et le rejoignent sur le fond. Ceux qui l'étaient déjà
   *  reviennent d'où ils viennent. */
  lacherSurUneLigne(deplaces, place, zone) {
    const ids = new Set(deplaces.map(deplace => deplace.x.dataset.id)),
      elements = this.etat().items.filter(bloc => !ids.has(bloc.id));
    this.noterLesPlaces();
    for (const bloc of this.etat().items.filter(element => ids.has(element.id))) {
      const donne = this.auNombre(bloc, place, elements);
      elements.push(donne === bloc ? bloc : { ...donne, ...this.placeSuivante(donne, elements, zone) });
    }
    $("#surfaceDuTableau .ligneVisee")?.classList.remove("ligneVisee");
    if (this.poserLesElements(elements)) Tableau.choisirNombre(place);
  },
};
Manip.declarerPartie(membresDesLignes);
