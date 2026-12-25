/* Numération, plusieurs nombres : l'aspect de chacun. Chaque nombre a sa couleur (dizaines et unités confondues : on voit à
   qui chaque élément appartient) ; la représentation est la même pour tous, ou propre à chacun, au choix.
   Couche : fonctions (tableaux/).
   Données : lit et écrit prefs.tableau.maths.stylesDesNombres (couleur, représentation, forme et sens, par ligne du
     tableau) et representationsDifferentes, par Tableau.regler.
   Accroches : aucune.
   Pourquoi ainsi : l'aspect commun (dizaines.js) reste celui du tableau à un seul nombre, retrouvé dès qu'on revient à un
     seul. Les couleurs proposées d'office évitent celles des colonnes affichées : le rouge dit « dizaines », il ne peut pas
     dire aussi « le deuxième nombre ». Une fois les nombres réunis, la représentation est commune : dix unités qui se
     réunissent doivent se ressembler. */
import { STYLE_BOITES, styleBoites } from "./dizaines.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { COULEURS_NUM, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./dizaines.js").StyleBoites} StyleBoites */
/** @typedef {import("./tableaux.js").StyleDUnNombre} StyleDUnNombre */

/** Les couleurs proposées d'office, dans l'ordre des nombres (moins celles des colonnes affichées). */
const COULEURS_PROPOSEES = [
  COULEURS_TABLEAUX.orange,
  COULEURS_TABLEAUX.violet,
  COULEURS_TABLEAUX.vert,
  COULEURS_TABLEAUX.rose,
  COULEURS_TABLEAUX.encre,
  COULEURS_TABLEAUX.jaune,
];
/** Les représentations proposées quand chaque nombre a la sienne (la première qui n'est pas déjà prise). */
const REPRESENTATIONS_PROPOSEES = ["boite", "buchettes", "barre", "perles"];
/** La part de blanc des « 5 suivantes » (5 + 5) : la même couleur, plus claire. */
const PART_DE_BLANC = 0.5;

/** Une couleur écrite en six chiffres (réglage, ou fichier reçu). @param {unknown} teinte @returns {teinte is string} */
const estUneCouleur = teinte => typeof teinte === "string" && /^#[0-9a-f]{6}$/i.test(teinte);

/** La même couleur, plus claire. @param {string} teinte @returns {string} */
function eclaircir(teinte) {
  const canaux = [1, 3, 5].map(place => parseInt(teinte.slice(place, place + 2), 16));
  return (
    "#" +
    canaux
      .map(canal =>
        Math.round(canal + (255 - canal) * PART_DE_BLANC)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

/** Ce que l'enseignant a choisi pour un nombre (rien : l'aspect proposé d'office). @param {number} place @returns {StyleDUnNombre} */
function choixDuNombre(place) {
  const choix = Tableau.prefs().maths.stylesDesNombres;
  return (Array.isArray(choix) && choix[place]) || {};
}

/** La couleur d'un nombre (place : 0, 1 ou 2). @param {number} place @returns {string} */
function couleurDuNombre(place) {
  const choisie = choixDuNombre(place).couleur;
  if (estUneCouleur(choisie)) return choisie;
  const colonnes = COULEURS_NUM[Tableau.prefs().couleursNum] || COULEURS_NUM.classique,
    prises = rangsActifs().map(rang => colonnes[/** @type {"u" | "d" | "c" | "m"} */ (rang)]);
  return COULEURS_PROPOSEES.filter(teinte => !prises.includes(teinte))[place];
}

/** Vrai si chaque nombre a sa propre représentation (réglage de « Formes et couleurs »). */
const representationsDifferentes = () => !!Tableau.prefs().maths.representationsDifferentes;

/** Vrai si chaque nombre se montre avec la sienne : non quand on les a réunis. */
const chacunSaRepresentation = () => representationsDifferentes() && !Tableau.nombresReunis();

/** La représentation d'un nombre : celle du premier est la représentation commune ; les suivants ont la leur, choisie ou
 *  proposée d'office. @param {number} place @param {StyleBoites} commun @returns {Partial<StyleBoites>} */
function representationDuNombre(place, commun) {
  if (!place) return {};
  const { repr, forme, sens } = choixDuNombre(place),
    libres = REPRESENTATIONS_PROPOSEES.filter(proposee => proposee !== commun.repr);
  return { repr: repr || libres[place - 1], forme: forme || commun.forme, sens: sens || STYLE_BOITES.sens };
}

/** L'aspect des éléments de chaque nombre, dans l'ordre des nombres ; avec un seul nombre, l'aspect commun.
 *  @returns {StyleBoites[]} */
function stylesDesNombres() {
  const commun = styleBoites();
  if (!Tableau.plusieursNombres()) return [commun];
  const chacunLaSienne = chacunSaRepresentation();
  return Tableau.nombres().map((_, place) => {
    const couleur = couleurDuNombre(place);
    return {
      ...commun,
      ...(chacunLaSienne ? representationDuNombre(place, commun) : {}),
      couleur,
      couleur2: eclaircir(couleur),
      couleursDesRangs: null,
    };
  });
}

/** Les choix de tous les nombres, celui d'un nombre changé. @param {number} place @param {StyleDUnNombre} choix ce qui change
 *  @returns {StyleDUnNombre[]} */
const choixDesNombres = (place, choix) =>
  Tableau.nombres().map((_, i) => (i === place ? { ...choixDuNombre(i), ...choix } : choixDuNombre(i)));

/** Change l'aspect d'un nombre. @param {number} place @param {StyleDUnNombre} choix ce qui change */
function reglerLeStyleDuNombre(place, choix) {
  Tableau.regler(reglages => {
    reglages.maths.stylesDesNombres = choixDesNombres(place, choix);
  });
}

export {
  couleurDuNombre,
  representationsDifferentes,
  chacunSaRepresentation,
  stylesDesNombres,
  choixDesNombres,
  reglerLeStyleDuNombre,
};
