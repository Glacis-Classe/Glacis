/* Numération, manipulation quand les nombres sont séparés : un couloir par nombre, à sa couleur, en face de sa ligne du tableau, avec sa
   légende (« 47 = 4 dizaines et 7 unités ») ; une dizaine ou une unité glissée dans un autre couloir prend tout de suite
   la couleur (et la représentation) du nombre au-dessus duquel elle passe, et les deux nombres suivent quand on la lâche.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip), par manipulation-nombres.js.
   Accroches : aucune.
   Pourquoi ainsi : c'est la place du couloir qui rattache un élément, comme une ligne du tableau de numération ; rien à
     choisir avant de glisser. La légende du troisième nombre dit d'abord la collection (« 3 dizaines et 12 unités »), et le
     nombre seulement une fois le paquet fait. Membres ajoutés à Manip par declarerPartie. */
import { el, html } from "../coeur/page.js";
import { collectionEnMots } from "./collection-en-mots.js";
import { Manip } from "./manipulation.js";
import { couleurDuNombre } from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").ElementDeplace} ElementDeplace */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    dessinerLesCouloirs: (plateau: HTMLElement, zone: HTMLElement) => void,
 *    marquerLeCouloirActif: () => void, couloirDe: (piece: HTMLElement, zone: HTMLElement) => number,
 *    suivreLesCouloirs: (deplaces: ElementDeplace[], zone: HTMLElement) => void,
 *    lacherDansLesCouloirs: (deplaces: ElementDeplace[], zone: HTMLElement) => void}} MembresDesCouloirs */

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDesCouloirs & ThisType<ManipComplet>} */
const membresDesCouloirs = {
  /** Dessine les couloirs sous les éléments ; un appui dans un couloir choisit son nombre. */
  dessinerLesCouloirs(plateau, zone) {
    if (!Tableau.enCouloirs()) return;
    const nombres = Tableau.nombres(),
      largeur = this.largeurDeLaLegende(zone);
    nombres.forEach((nombre, place) => {
      const motsHtml = collectionEnMots(this.comptes(this.elementsDuNombre(place))),
        nombreHtml = Tableau.echangeAFaire(place) ? "" : html`<b>${nombre.toLocaleString("fr-FR")}</b>`,
        legende = largeur
          ? html`<div class="legendeDuCouloir" style="width:${largeur}px">${nombreHtml}<small>${motsHtml}</small></div>`
          : "",
        couloir = el(
          "div",
          {
            class: "couloirDuNombre",
            style: `--couleur-du-nombre:${couleurDuNombre(place)};top:${(place * 100) / nombres.length}%;height:${100 / nombres.length}%`,
          },
          html`${legende}`
        );
      couloir.dataset.couloir = String(place);
      couloir.addEventListener("pointerdown", () => Tableau.choisirNombre(place));
      plateau.append(couloir);
    });
    this.marquerLeCouloirActif();
  },
  /** Le couloir du nombre qu'on règle se voit, sans redessiner les éléments. */
  marquerLeCouloirActif() {
    document
      .querySelectorAll("#surfaceDuTableau .couloirDuNombre")
      .forEach((couloir, place) => couloir.classList.toggle("couloirActif", place === Tableau.nombreActif()));
  },
  /** La place du couloir où se trouve le milieu d'un élément. */
  couloirDe(piece, zone) {
    const nombre = Tableau.nombres().length,
      milieu = piece.offsetTop + piece.offsetHeight / 2;
    return Math.max(0, Math.min(nombre - 1, Math.floor((milieu * nombre) / Math.max(1, zone.clientHeight))));
  },
  /** Pendant le glisser : l'élément prend l'aspect du nombre au-dessus duquel il passe, et ce couloir se marque. */
  suivreLesCouloirs(deplaces, zone) {
    for (const deplace of deplaces) this.prendreLAspect(deplace, this.couloirDe(deplace.x, zone), zone);
    const vises = new Set(deplaces.map(deplace => this.couloirDe(deplace.x, zone)));
    zone
      .querySelectorAll(".couloirDuNombre")
      .forEach(couloir => couloir.classList.toggle("couloirVise", vises.has(Number(couloir.dataset.couloir))));
  },
  /** Au lâcher : chaque élément appartient au nombre de son couloir, où il reste entier, et les nombres suivent. */
  lacherDansLesCouloirs(deplaces, zone) {
    const elements = [...this.etat().items],
      largeur = Math.max(1, zone.clientWidth),
      hauteur = Math.max(1, zone.clientHeight);
    for (const { x: piece } of deplaces) {
      const indice = elements.findIndex(bloc => bloc.id === piece.dataset.id);
      if (indice < 0) continue;
      const place = this.couloirDe(piece, zone),
        cadre = this.cadreDuNombre(zone, place),
        [bloc] = elements.splice(indice, 1),
        borne = (/** @type {number} */ valeur, /** @type {number} */ debut, /** @type {number} */ longueur) =>
          Math.max(debut, Math.min(debut + longueur, valeur));
      elements.push({
        ...this.auNombre(bloc, place, elements),
        x: borne(piece.offsetLeft, cadre.x, cadre.w - piece.offsetWidth) / largeur,
        y: borne(piece.offsetTop, cadre.y, cadre.h - piece.offsetHeight) / hauteur,
      });
    }
    const dernier = elements.at(-1);
    if (this.poserLesElements(elements) && dernier) Tableau.choisirNombre(this.placeDuNombre(dernier)); // les boutons règlent le nombre où il est arrivé
  },
};
Manip.declarerPartie(membresDesCouloirs);
