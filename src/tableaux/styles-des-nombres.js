/* Numération : l'aspect de chaque nombre. Quand il y en a plusieurs, chacun a sa couleur (dizaines et unités confondues : on
   voit à qui chaque élément appartient). La forme des éléments est la même pour tous, sauf pour un nombre à qui on en a
   donné une : il la garde dans tous les cas, seul ou non, réuni aux autres ou comparé.
   Couche : fonctions (tableaux/).
   Données : lit et écrit prefs.tableau.maths.stylesDesNombres (couleur, représentation, forme et sens, par ligne du
     tableau, posée ou pas encore) et representationsDifferentes (une forme proposée d'office à chacun), par Tableau.regler.
   Accroches : aucune.
   Pourquoi ainsi : l'aspect commun (dizaines.js) reste celui de tout nombre à qui l'on n'a rien choisi. La forme d'un nombre
     se choisit avant même de le poser. Les couleurs proposées d'office évitent celles des colonnes affichées : le rouge dit « dizaines », il ne peut pas
     dire aussi « le deuxième nombre ». */
import { STYLE_BOITES, styleBoites } from "./dizaines.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { COULEURS_NUM, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./dizaines.js").StyleBoites} StyleBoites */
/** @typedef {import("./tableaux.js").StyleDUnNombre} StyleDUnNombre */

/** Combien de nombres au plus dans le même tableau : au-delà, les couloirs seraient trop bas pour des éléments lisibles. */
const NOMBRES_AU_PLUS = 3;
/** La place du troisième nombre : « Additionner » y met les éléments des deux premiers. */
const PLACE_DE_LA_SOMME = NOMBRES_AU_PLUS - 1;
/** Ce que la forme d'un nombre réunit : la représentation de la dizaine, le jeton et le sens. */
const CLES_DE_LA_FORME = /** @type {const} */ (["repr", "forme", "sens"]);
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

/** Vrai si chaque nombre reçoit d'office une forme différente (réglage de « Formes et couleurs »). */
const representationsDifferentes = () => !!Tableau.prefs().maths.representationsDifferentes;

/** Les places de tous les nombres possibles, posés ou pas encore. */
const placesDesNombres = () => Array.from({ length: NOMBRES_AU_PLUS }, (_, place) => place);

/** La représentation proposée d'office à un nombre : la première que ni l'aspect commun ni un autre nombre n'a.
 *  @param {number} place 1 ou 2 @param {StyleBoites} commun @returns {string} */
function representationProposee(place, commun) {
  const prises = [commun.repr, ...placesDesNombres().map(autre => choixDuNombre(autre).repr)],
    rang = placesDesNombres()
      .slice(1, place)
      .filter(autre => !choixDuNombre(autre).repr).length;
  return REPRESENTATIONS_PROPOSEES.filter(proposee => !prises.includes(proposee))[rang] || commun.repr;
}

/** La forme propre à un nombre : celle qu'on lui a choisie, ou celle proposée d'office ; rien s'il a la forme commune.
 *  @param {number} place @param {StyleBoites} commun @returns {Partial<StyleBoites>} */
function formeDuNombre(place, commun) {
  const { repr, forme, sens } = choixDuNombre(place),
    proposee = place && representationsDifferentes() ? representationProposee(place, commun) : "",
    sienne = repr || proposee;
  return {
    ...(sienne ? { repr: sienne, sens: sens || STYLE_BOITES.sens } : {}),
    ...(forme ? { forme } : {}),
  };
}

/** L'aspect d'un nombre, posé ou pas encore. Seul dans le tableau, il garde les couleurs des colonnes.
 *  @param {number} place @returns {StyleBoites} */
function styleDuNombre(place) {
  const commun = styleBoites(),
    style = { ...commun, ...formeDuNombre(place, commun) };
  if (!place && !Tableau.plusieursNombres()) return style;
  const couleur = couleurDuNombre(place);
  return { ...style, couleur, couleur2: eclaircir(couleur), couleursDesRangs: null };
}

/** L'aspect des éléments de chaque nombre posé, dans l'ordre des nombres. @returns {StyleBoites[]} */
const stylesDesNombres = () => Tableau.nombres().map((_, place) => styleDuNombre(place));

/** Vrai si les nombres, posés ou à venir, n'ont pas tous la même forme. */
function formesDifferentes() {
  const styles = placesDesNombres().map(styleDuNombre);
  return CLES_DE_LA_FORME.some(cle => styles.some(style => style[cle] !== styles[0][cle]));
}

/** Change l'aspect d'un nombre, posé ou pas encore. @param {number} place @param {StyleDUnNombre} choix ce qui change */
function reglerLeStyleDuNombre(place, choix) {
  const choixDeTous = placesDesNombres().map(autre =>
    autre === place ? { ...choixDuNombre(autre), ...choix } : choixDuNombre(autre)
  );
  Tableau.regler(reglages => {
    reglages.maths.stylesDesNombres = choixDeTous;
  });
}

/** Une forme différente pour chaque nombre, proposée d'office ; chacune peut ensuite être changée. */
function proposerDesFormesDifferentes() {
  Tableau.regler(reglages => {
    reglages.maths.representationsDifferentes = true;
  });
}

/** Tous les nombres reprennent la forme commune ; leurs couleurs restent. */
function oublierLesFormesPropres() {
  const couleurs = placesDesNombres().map(place => {
    const { couleur } = choixDuNombre(place);
    return couleur ? { couleur } : {};
  });
  Tableau.regler(({ maths }) => {
    delete maths.representationsDifferentes;
    if (couleurs.some(choix => choix.couleur)) maths.stylesDesNombres = couleurs;
    else delete maths.stylesDesNombres;
  });
}

export {
  NOMBRES_AU_PLUS,
  PLACE_DE_LA_SOMME,
  CLES_DE_LA_FORME,
  couleurDuNombre,
  styleDuNombre,
  stylesDesNombres,
  formesDifferentes,
  reglerLeStyleDuNombre,
  proposerDesFormesDifferentes,
  oublierLesFormesPropres,
};
