/* Tableau de numération, mode Matériel, animation des échanges : les copies des blocs qui filent d'une colonne à
   l'autre quand on groupe 10 → 1 ou qu'on casse 1 → 10.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/physique.js, numeration-noms.js et numeration.js ;
     employé par outils/numeration-materiel.js (grouper et casser).
   Données : ne lit ni n'écrit rien lui-même : il lit le matériel de la Numération (compteurs de chaque colonne, blocs
     dessinés).
   Accroches : ajoute ses membres à Numeration par Numeration.declarerPartie.
   Pourquoi ainsi : sorti de numeration-materiel.js pour le tenir sous 400 lignes : une partie ajoute des membres à
     l'objet, elle n'en remplace aucun. */
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Numeration } from "./numeration.js";

/** @typedef {import("../coeur/physique.js").CopieVolante} CopieVolante la copie d'un bloc et la boîte de son dessin */

/** @typedef {import("./numeration.js").TableauDeNumeration} TableauDeNumeration */
/** Les places des 10 blocs du rang inférieur dans un bloc (points en fractions de sa boîte, taille d'une case) ;
 *  plat : les couches du gros cube, réduites différemment en largeur et en hauteur.
 *  @typedef {{pts: number[][], largeurCase: number, hauteurCase: number, plat?: boolean}} PlacesDansUnBloc */
/** Le mode Matériel, échanges : les copies des blocs qui filent d'une colonne à l'autre.
 *  @typedef {{copieBloc: (groupe: SVGGraphicsElement) => ?CopieVolante, places: (rang: number) => PlacesDansUnBloc,
 *    versPlace: (depart: DOMRect, cadre: DOMRect, emplacements: PlacesDansUnBloc, k: number) =>
 *      {dx: number, dy: number, sx: number, sy: number},
 *    ancres: (emplacements: PlacesDansUnBloc, cadre: DOMRect) => number[][],
 *    animerGroupe: (copies: CopieVolante[], colonne: number, numeroBloc: number, rang: number) => void,
 *    animerCasse: (copies: CopieVolante, colonne: number, premierBloc: number, rang: number) => void}} MembresDesEchanges */

Numeration.declarerPartie(
  /** @satisfies {MembresDesEchanges & ThisType<TableauDeNumeration>} */ ({
    /* ---------- animation des échanges (16 novembre 2026, comme le Tableau Numération : tableaux/manipulation.js) ----------
     Des copies fixes des blocs (.numerationCopieVolante) filent une à une (Physique.rejoindre) entre leur place et leur place exacte dans
     le bloc du rang supérieur : cubes dans les 10 cases de la barre, barres en 10 colonnes de la plaque, plaques en
     10 couches de la face du gros cube. L'état est changé et dessiné tout de suite ; le bloc d'arrivée reste caché jusqu'à
     l'arrivée des copies. Rien en mode léger ni avec « réduire les animations » (Mouv.reduit). */
    /** copie d'un bloc dessiné, posée au-dessus de la page à sa place, et la boîte de son dessin (sans le trait)
     *  @param {SVGGraphicsElement} groupe */
    copieBloc(groupe) {
      return Physique.copieSvg(groupe, { classe: "numerationCopieVolante" });
    },
    /** places des 10 blocs du rang inférieur dans un bloc du rang r (1 barre, 2 plaque, 3 gros cube), en fractions de sa boîte ;
     plat : couches du gros cube (échelle différente en largeur et en hauteur)
   */
    places(rang) {
      /** @param {(numero: number) => number[]} fabrique */
      const dix = fabrique => Array.from({ length: 10 }, (_, numero) => fabrique(numero));
      if (rang === 1)
        return {
          pts: dix(numero => [0.5, (4.5 + numero * 9) / 90]),
          largeurCase: 1,
          hauteurCase: 0.1,
        };
      if (rang === 2)
        return {
          pts: dix(numero => [(4.5 + numero * 9) / 90, 0.5]),
          largeurCase: 0.1,
          hauteurCase: 1,
        };
      return {
        pts: dix(numero => [33 / 82, (19.3 + numero * 6.6) / 82]),
        largeurCase: 66 / 82,
        hauteurCase: 6.6 / 82,
        plat: true,
      };
    },
    /** L'échelle et la position d'un bloc qui prend sa place parmi les dix.
     * */
    versPlace(depart, cadre, emplacements, k) {
      const [partX, partY] = emplacements.pts[k],
        reducX = (emplacements.largeurCase * cadre.width) / depart.width,
        reducY = (emplacements.hauteurCase * cadre.height) / depart.height,
        echelle = Math.min(1, reducX, reducY);
      return {
        dx: cadre.left + partX * cadre.width - (depart.left + depart.width / 2),
        dy: cadre.top + partY * cadre.height - (depart.top + depart.height / 2),
        sx: emplacements.plat ? reducX : echelle,
        sy: emplacements.plat ? reducY : echelle,
      };
    },
    /** Les points d'arrivée des dix blocs : leurs places dans le cadre du nouveau bloc, en pixels de l'écran.
     * */
    ancres(emplacements, cadre) {
      return emplacements.pts.map(([partX, partY]) => [
        cadre.left + partX * cadre.width,
        cadre.top + partY * cadre.height,
      ]);
    },
    /** Anime le groupement : les 10 copies filent jusqu'à leur place dans le nouveau bloc, qui apparaît.
     *  @param {CopieVolante[]} copies
     */
    animerGroupe(copies, colonne, numeroBloc, rang) {
      const n = this.bloc(colonne, numeroBloc),
        fin = () => copies.forEach(copie => copie.element.remove());
      if (!n) {
        fin();
        return;
      }
      const cadre = n.getBoundingClientRect(),
        emplacements = this.places(rang),
        lien = Mouv.apparier(
          copies.map(copie => copie.rectangle),
          this.ancres(emplacements, cadre)
        );
      n.style.opacity = "0";
      let reste = copies.length;
      const secours = setTimeout(() => {
        reste = -1;
        n.style.opacity = "";
        fin();
      }, 1600);
      /** Fin de l'animation : le nouveau bloc apparaît et les copies s'effacent. */
      const montrer = () => {
        clearTimeout(secours);
        n.style.opacity = "";
        Physique.souder(n, { opacite: 0.25 });
        copies.forEach(copie => {
          copie.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () =>
            copie.element.remove();
        });
      };
      [...copies.keys()]
        .sort((premier, second) => lien[premier] - lien[second])
        .forEach((numero, indice) => {
          const trajet = Physique.rejoindre(
            copies[numero].element,
            this.versPlace(copies[numero].rectangle, cadre, emplacements, lien[numero]),
            { retard: indice * 22 }
          );
          if (trajet)
            trajet.onfinish = () => {
              if (--reste === 0) montrer();
            };
        });
    },
    /** Anime la casse : le bloc s'efface et 10 plus petits jaillissent de sa place.
     *  @param {CopieVolante} copies
     */
    animerCasse(copies, colonne, premierBloc, rang) {
      copies.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: "forwards" }).onfinish = () =>
        copies.element.remove();
      setTimeout(() => copies.element.remove(), 1000);
      const els = /** @type {SVGGraphicsElement[]} */ (
        Array.from({ length: 10 }, (_, numero) => this.bloc(colonne, premierBloc + numero))
      );
      if (els.some(bloc => !bloc)) return;
      const copiesBlocs = /** @type {CopieVolante[]} */ (els.map(bloc => this.copieBloc(bloc)));
      if (copiesBlocs.some(copie => !copie)) {
        copiesBlocs.forEach(copie => copie?.element.remove());
        return;
      }
      const emplacements = this.places(rang),
        lien = Mouv.apparier(
          copiesBlocs.map(copie => copie.rectangle),
          this.ancres(emplacements, copies.rectangle)
        );
      /** @param {number} numero */
      const montrer = numero => {
        els[numero].style.opacity = "";
        copiesBlocs[numero].element.remove();
      };
      els.forEach(bloc => {
        bloc.style.opacity = "0";
      });
      setTimeout(() => els.forEach((bloc, numero) => montrer(numero)), 1600);
      [...copiesBlocs.keys()]
        .sort((premier, second) => lien[premier] - lien[second])
        .forEach((numero, indice) => {
          const trajet = Physique.rejoindre(
            copiesBlocs[numero].element,
            this.versPlace(copiesBlocs[numero].rectangle, copies.rectangle, emplacements, lien[numero]),
            { depuis: true, retard: 110 + indice * 20 }
          );
          if (trajet) trajet.onfinish = () => montrer(numero);
          else montrer(numero);
        });
    },
  })
);
