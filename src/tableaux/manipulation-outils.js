/* Numération, manipulation : les outils de son dock. « Réunir » (dès qu'il y a deux nombres), « Faire un paquet », « Casser » et
   « Colorier », puis le zoom. Sélectionner et déplacer se font sans outil : clic sur un élément, clic maintenu dans le vide
   (zone), Suppr.
   Couche : fonctions (tableaux/).
   Données : aucune ; lit l'outil pris (Manip.mode) et les réglages de la Numération.
   Accroches : aucune ; le dock (actions.js) les pose, leurs gestes sont dans actions-dock-gestes.js.
   Pourquoi ainsi : sorti d'actions.js, où cette liste faisait dépasser à outilsDock la longueur permise ; chaque outil est une
     constante ou une petite fonction, et la liste se lit d'un regard. */
import { DOCK_ICONES } from "../coeur/icones-outils.js";
import { Manip } from "./manipulation.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./actions.js").OutilDuDock} OutilDuDock */
/** @typedef {import("./actions.js").OutilsDuDock} OutilsDuDock */

/** Rapprocher les éléments de plusieurs nombres. @returns {OutilDuDock} */
const outilReunir = () => ({
  id: "acReunir",
  nom: "Réunir",
  dessin: DOCK_ICONES.reunir,
  on: Tableau.nombresReunis(),
  title:
    "Réunir : les dizaines avec les dizaines, les unités avec les unités ; avec des éléments déjà sélectionnés, seulement" +
    " ceux-là ; un second clic rend à chaque nombre ses éléments",
});
/** Échanger dix éléments contre un du rang supérieur. @returns {OutilDuDock} */
const outilPaquet = () => ({
  id: "acPaquet",
  nom: "Faire un paquet",
  dessin: DOCK_ICONES.paquet,
  on: Manip.mode === "paquet",
  title:
    "Entourer 10 éléments identiques (forme libre, rectangle ou ovale) pour les échanger contre 1 du rang supérieur" +
    " (10 unités → 1 dizaine) ; avec 10 éléments déjà sélectionnés, le paquet se fait tout de suite",
});
/** Échanger un élément contre dix du rang inférieur. @returns {OutilDuDock} */
const outilCasser = () => ({
  id: "acCasser",
  nom: "Casser",
  dessin: DOCK_ICONES.casser,
  on: Manip.mode === "casser",
  title:
    "Casser un paquet : cliquer sur une dizaine (centaine…) pour la changer en 10 éléments du rang inférieur ; les dizaines déjà sélectionnées sont cassées tout de suite",
});
/** Colorier des éléments : un paquet garde ensuite leurs couleurs. @returns {OutilDuDock} */
const outilColorier = () => ({
  id: "acColorier",
  nom: "Colorier",
  dessin: DOCK_ICONES.colorier,
  on: Manip.mode === "colorier",
  title:
    "Colorier des éléments : choisir la couleur au-dessus de l'outil, puis cliquer sur les éléments ou tracer une zone autour ; un paquet garde les couleurs de ses éléments",
});

/** Les outils du dock de la Numération. La monnaie ne se colorie pas : elle garde ses vraies couleurs.
 *  @returns {OutilsDuDock} */
function outilsDeLaNumeration() {
  const monnaie = stylesDesNombres().every(style => style.repr === "monnaie");
  return {
    seuls: true,
    liste: [
      ...(Tableau.plusieursNombres() ? [outilReunir()] : []),
      outilPaquet(),
      outilCasser(),
      ...(monnaie ? [] : [outilColorier()]),
    ],
    apres: Manip.zoomDockHtml(),
    brancher: conteneur => Manip.brancherDock(conteneur),
  };
}

export { outilsDeLaNumeration };
