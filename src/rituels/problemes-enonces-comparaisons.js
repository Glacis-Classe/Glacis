/* Problèmes, énoncés de comparaison : écart entre deux quantités, « de plus que », « de moins que », et l'énoncé piège.
   Chaque générateur reçoit le contexte tiré (prénoms, objet, plus grand nombre) et rend l'énoncé, la réponse, le calcul,
   le schéma et la phrase de vérification.
   Couche : fonctions (rituels/).
   Données : rien de lu ni d'écrit ; seul Math.random est consommé, dans l'ordre exact des anciens énoncés.
   Accroches : aucune.
   Pourquoi ainsi : coupé de problemes-enonces.js, qui réunit les trois tables en une seule (ENONCES). */
import { esc } from "../coeur/page.js";
import { avecDe } from "./problemes-enonces-outils.js";
import { alea } from "./rituels.js";

/** @typedef {import("./problemes-enonces-outils.js").ContexteEnonce} ContexteEnonce */
/** @typedef {import("./problemes-enonces-outils.js").GenerateurEnonce} GenerateurEnonce */

/** Les générateurs d'énoncés de comparaison et de piège (clé : le type, comme dans PB_CATS).
 *  @type {Record<string, GenerateurEnonce>} */
const ENONCES_COMPARAISONS = {
  /** Comparaison : on cherche l'écart entre deux quantités.
   *  @param {ContexteEnonce} contexte */
  compEcart({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(1, maximum - 1),
      quantiteB = alea(quantiteA + 1, maximum),
      premierHtml = esc(prenomA),
      secondHtml = esc(prenomB);
    return {
      texte:
        `${premierHtml} a ${grasAccorde(quantiteA, objet.pluriel)}. ${secondHtml} a ${grasAccorde(quantiteB, objet.pluriel)}. ` +
        `Combien ${avecDe(objet.pluriel)} ${secondHtml} a de plus que ${premierHtml} ?`,
      reponse: `${prenomB} a ${accorde(quantiteB - quantiteA, objet.pluriel)} de plus que ${prenomA}.`,
      calculs: [`${quantiteA} + ? = ${quantiteB}`, `${quantiteB} − ${quantiteA} = ?`],
      resultat: quantiteB - quantiteA,
      schemas: [
        {
          k: "comp",
          comparees: [
            { n: prenomA, valeur: quantiteA },
            { n: prenomB, valeur: quantiteB },
          ],
          ecart: { valeur: quantiteB - quantiteA, inconnue: true },
        },
      ],
      quantites: [
        [quantiteA, objet.pictogramme],
        [quantiteB, objet.pictogramme],
      ],
      verification: `L'écart est-il plus petit que ${quantiteB} ?`,
    };
  },
  /** Comparaison « de plus » : on cherche la plus grande quantité.
   *  @param {ContexteEnonce} contexte */
  compPlus({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(1, maximum - 2),
      ecart = alea(1, maximum - quantiteA);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomB)} en a ${gras(ecart)} de plus. Combien ${avecDe(objet.pluriel)} a ${esc(prenomB)} ?`,
      reponse: `${prenomB} a ${accorde(quantiteA + ecart, objet.pluriel)}.`,
      calculs: [`${quantiteA} + ${ecart} = ?`],
      resultat: quantiteA + ecart,
      schemas: [
        {
          k: "comp",
          comparees: [
            { n: prenomA, valeur: quantiteA },
            { n: prenomB, valeur: quantiteA + ecart, inconnue: true },
          ],
          ecart: { valeur: ecart },
        },
      ],
      quantites: [[quantiteA, objet.pictogramme]],
      verification: `${prenomB} en a plus que ${prenomA} : le nombre trouvé est-il plus grand que ${quantiteA} ?`,
    };
  },
  /** Comparaison « de moins » : on cherche la plus petite quantité.
   *  @param {ContexteEnonce} contexte */
  compMoins({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(2, maximum),
      ecart = alea(1, quantiteA - 1);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomB)} en a ${gras(ecart)} de moins. Combien ${avecDe(objet.pluriel)} a ${esc(prenomB)} ?`,
      reponse: `${prenomB} a ${accorde(quantiteA - ecart, objet.pluriel)}.`,
      calculs: [`${quantiteA} − ${ecart} = ?`],
      resultat: quantiteA - ecart,
      schemas: [
        {
          k: "comp",
          comparees: [
            { n: prenomA, valeur: quantiteA },
            { n: prenomB, valeur: quantiteA - ecart, inconnue: true },
          ],
          ecart: { valeur: ecart },
        },
      ],
      quantites: [[quantiteA, objet.pictogramme]],
      verification: `${prenomB} en a moins que ${prenomA} : le nombre trouvé est-il plus petit que ${quantiteA} ?`,
    };
  },
  /** Énoncé piège : le mot « plus » ou « moins » cache l'opération contraire.
   *  @param {ContexteEnonce} contexte */
  piege({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteB = alea(2, maximum),
      ecart = alea(1, quantiteB - 1);
    return {
      texte: `${esc(prenomB)} a ${grasAccorde(quantiteB, objet.pluriel)}. C'est ${gras(ecart)} de plus que ${esc(prenomA)}. Combien ${avecDe(objet.pluriel)} a ${esc(prenomA)} ?`,
      reponse: `${prenomA} a ${accorde(quantiteB - ecart, objet.pluriel)}.`,
      calculs: [`? + ${ecart} = ${quantiteB}`, `${quantiteB} − ${ecart} = ?`],
      resultat: quantiteB - ecart,
      schemas: [
        {
          k: "comp",
          comparees: [
            { n: prenomA, valeur: quantiteB - ecart, inconnue: true },
            { n: prenomB, valeur: quantiteB },
          ],
          ecart: { valeur: ecart },
        },
      ],
      quantites: [[quantiteB, objet.pictogramme]],
      verification: `Attention au mot « plus » : ${prenomA} en a MOINS que ${prenomB}. Le nombre trouvé est-il plus petit que ${quantiteB} ?`,
    };
  },
};

export { ENONCES_COMPARAISONS };
