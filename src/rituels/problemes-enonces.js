/* Problèmes, énoncés : un générateur par type d'énoncé (parties-tout, transformations, comparaisons, groupes, deux étapes,
   monnaie). Chacun reçoit le contexte tiré (prénoms, objet, plus grand nombre) et rend l'énoncé, la réponse, le calcul,
   le schéma en barres et la phrase de vérification.
   Couche : fonctions (rituels/).
   Données : rien de lu ni d'écrit ; seul Math.random est consommé, dans l'ordre exact des anciens énoncés (un tirage identique à graine égale, vérifié contre l'ancien code).
   Accroches : aucune.
   Pourquoi ainsi : le grand « switch » de Probleme.fabriquer (433 lignes) est devenu une table par type ; un type inconnu
     donne l'énoncé « prixTotal », comme l'ancien cas par défaut. */
import { esc } from "../coeur/page.js";
import { PB_MOMENTS, PB_SCENES } from "./problemes-donnees.js";
import { ENONCES_COMPARAISONS } from "./problemes-enonces-comparaisons.js";
import { ENONCES_GROUPES } from "./problemes-enonces-groupes.js";
import { avecDe, motAccorde } from "./problemes-enonces-outils.js";
import { alea, choix } from "./rituels.js";

/** @typedef {import("./problemes-enonces-outils.js").ContexteEnonce} ContexteEnonce */
/** @typedef {import("./problemes-enonces-outils.js").GenerateurEnonce} GenerateurEnonce */
/** @typedef {import("./problemes-enonces-outils.js").ObjetEnonce} ObjetEnonce */
/** @typedef {import("./problemes-enonces-outils.js").Enonce} Enonce */

/** Les petits outils d'écriture d'un énoncé pour les prénoms A et B, l'objet et le plus grand nombre M :
 *  Les clés rendues gardent les lettres courtes que lisent les générateurs : A, B (prénoms), objetTire (objet), M (plus grand
 *  nombre), N (nombre en gras), U (nombre en gras et mot accordé), Q (nombre et mot accordé), schemaPartiesTout (schéma parties-tout).
 *  @param {string} prenomA @param {string} prenomB @param {ObjetEnonce} objet @param {number} maximum
 *  @returns {ContexteEnonce} */
function contexteEnonce(prenomA, prenomB, objet, maximum) {
  /** @type {ContexteEnonce["N"]} */
  const gras = nombre => `<b class="problemeNombreGras">${nombre}</b>`;
  /** @type {ContexteEnonce["U"]} */
  const grasAccorde = (nombre, mot) => `${gras(nombre)} ${motAccorde(nombre, mot)}`;
  /** @type {ContexteEnonce["Q"]} */
  const accorde = (nombre, mot) => `${nombre} ${motAccorde(nombre, mot)}`;
  /** @type {ContexteEnonce["schemaPartiesTout"]} */
  const partiesTout = (tout, parties, noms) => ({ k: "pt", tout, parties, noms });
  return {
    A: prenomA,
    B: prenomB,
    objetTire: objet,
    M: maximum,
    M30: Math.min(maximum, 30),
    N: gras,
    U: grasAccorde,
    Q: accorde,
    schemaPartiesTout: partiesTout,
  };
}

/** Les générateurs d'énoncés, un par type (clé : le type, comme dans PB_CATS).
 *  @type {Record<string, GenerateurEnonce>} */
const ENONCES = {
  ...ENONCES_COMPARAISONS,
  ...ENONCES_GROUPES,
  /** Énoncé « parties-tout » : on connaît deux parties, on cherche le tout.
   *  @param {ContexteEnonce} contexte */
  tout({ A: prenomA, objetTire: objet, M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const quantiteA = alea(1, maximum - 1),
      quantiteB = alea(1, maximum - quantiteA),
      [lieu1, lieu2] = [...objet.lieux].sort(() => Math.random() - 0.5);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)} ${lieu1} et ${grasAccorde(quantiteB, objet.pluriel)} ${lieu2}. Combien ${avecDe(objet.pluriel)} a ${esc(prenomA)} en tout ?`,
      reponse: `${prenomA} a ${accorde(quantiteA + quantiteB, objet.pluriel)} en tout.`,
      calculs: [`${quantiteA} + ${quantiteB} = ?`],
      resultat: quantiteA + quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA + quantiteB, inconnue: true }, [{ valeur: quantiteA }, { valeur: quantiteB }]),
      ],
      quantites: [
        [quantiteA, objet.pictogramme],
        [quantiteB, objet.pictogramme],
      ],
      verification: `Le tout est-il plus grand que ${quantiteA} et que ${quantiteB} ? Il doit l'être.`,
    };
  },
  /** Énoncé « parties-tout » : on connaît le tout et une partie, on cherche l'autre partie.
   *  @param {ContexteEnonce} contexte */
  partie({ A: prenomA, objetTire: objet, M: maximum, N: gras, U: grasAccorde, schemaPartiesTout: partiesTout }) {
    const total = alea(3, maximum),
      quantiteA = alea(1, total - 2),
      quantiteB = total - quantiteA,
      [lieu1, lieu2] = [...objet.lieux].sort(() => Math.random() - 0.5);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(total, objet.pluriel)} en tout. ${gras(quantiteA)} ${quantiteA > 1 ? "sont" : "est"} ${lieu1}, les autres sont ${lieu2}. Combien ${avecDe(objet.pluriel)} sont ${lieu2} ?`,
      reponse: `${quantiteB} ${quantiteB > 1 ? objet.pluriel : objet.pluriel.replace(/s\b/g, "")} ${quantiteB > 1 ? "sont" : "est"} ${lieu2}.`,
      calculs: [`${quantiteA} + ? = ${total}`, `${total} − ${quantiteA} = ?`],
      resultat: quantiteB,
      schemas: [partiesTout({ valeur: total }, [{ valeur: quantiteA }, { valeur: quantiteB, inconnue: true }])],
      quantites: [[total, objet.pictogramme]],
      verification: `La partie trouvée est-elle plus petite que ${total} ? Elle doit l'être.`,
    };
  },
  /** Énoncé de transformation : on ajoute, on cherche l'état final.
   *  @param {ContexteEnonce} contexte */
  ajout({
    A: prenomA,
    objetTire: objet,
    M: maximum,
    N: gras,
    U: grasAccorde,
    Q: accorde,
    schemaPartiesTout: partiesTout,
  }) {
    const quantiteA = alea(1, maximum - 1),
      quantiteB = alea(1, maximum - quantiteA),
      moment = choix(PB_MOMENTS),
      prenomHtml = esc(prenomA);
    return {
      texte:
        `${prenomHtml} a ${grasAccorde(quantiteA, objet.pluriel)}. ${moment}, ${prenomHtml} en ${objet.verbesGain[0]} ${gras(quantiteB)}. ` +
        `Combien ${avecDe(objet.pluriel)} a ${prenomHtml} maintenant ?`,
      reponse: `${prenomA} a maintenant ${accorde(quantiteA + quantiteB, objet.pluriel)}.`,
      calculs: [`${quantiteA} + ${quantiteB} = ?`],
      resultat: quantiteA + quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA + quantiteB, inconnue: true }, [
          { valeur: quantiteA, etiquette: "au début" },
          { valeur: quantiteB, etiquette: objet.verbesGain[1] },
        ]),
      ],
      quantites: [
        [quantiteA, objet.pictogramme],
        [quantiteB, objet.pictogramme],
      ],
      verification: `Il y a maintenant plus ${avecDe(objet.pluriel)} qu'au début : le résultat doit être plus grand que ${quantiteA}.`,
    };
  },
  /** Énoncé de transformation : on retire, on cherche l'état final.
   *  @param {ContexteEnonce} contexte */
  retrait({
    A: prenomA,
    objetTire: objet,
    M: maximum,
    N: gras,
    U: grasAccorde,
    Q: accorde,
    schemaPartiesTout: partiesTout,
  }) {
    const quantiteA = alea(2, maximum),
      quantiteB = alea(1, quantiteA - 1),
      moment = choix(PB_MOMENTS),
      prenomHtml = esc(prenomA);
    return {
      texte:
        `${prenomHtml} a ${grasAccorde(quantiteA, objet.pluriel)}. ${moment}, ${prenomHtml} en ${objet.verbesPerte[0]} ${gras(quantiteB)}. ` +
        `Combien ${avecDe(objet.pluriel)} reste-t-il à ${prenomHtml} ?`,
      reponse: `Il reste ${accorde(quantiteA - quantiteB, objet.pluriel)} à ${prenomA}.`,
      calculs: [`${quantiteA} − ${quantiteB} = ?`],
      resultat: quantiteA - quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA }, [
          { valeur: quantiteB, etiquette: objet.verbesPerte[1], barre: true },
          { valeur: quantiteA - quantiteB, inconnue: true, etiquette: "reste" },
        ]),
      ],
      quantites: [[quantiteA, objet.pictogramme]],
      verification: `${prenomA} a ${objet.verbesPerte[1]} des ${objet.pluriel} : il doit en rester moins de ${quantiteA}.`,
    };
  },
  /** Énoncé d'ajout où l'on cherche la quantité ajoutée.
   *  @param {ContexteEnonce} contexte */
  ajoutQ({ M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const scene = choix(PB_SCENES),
      quantiteA = alea(2, maximum - 2),
      quantiteB = alea(2, maximum - quantiteA);
    /** @type {Enonce} */
    const probleme = {
      texte: `${scene.ou}, il y a ${grasAccorde(quantiteA, scene.qui)}. Des ${scene.qui} ${scene.plus[0]}. Maintenant, il y a ${grasAccorde(quantiteA + quantiteB, scene.qui)} ${scene.lieu}. Combien ${avecDe(scene.qui)} ${scene.plus[1]} ?`,
      reponse: `${accorde(quantiteB, scene.qui)} ${scene.plus[1]}.`,
      calculs: [`${quantiteA} + ? = ${quantiteA + quantiteB}`, `${quantiteA + quantiteB} − ${quantiteA} = ?`],
      resultat: quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA + quantiteB }, [
          { valeur: quantiteA, etiquette: "au début" },
          { valeur: quantiteB, inconnue: true, etiquette: "ajoutés" },
        ]),
      ],
      quantites: [[quantiteA, scene.pictogramme]],
      verification: `Si on ajoute le nombre trouvé à ${quantiteA}, retrouve-t-on ${quantiteA + quantiteB} ?`,
    };
    probleme.pictogramme = scene.pictogramme;
    return probleme;
  },
  /** Énoncé de retrait où l'on cherche la quantité retirée.
   *  @param {ContexteEnonce} contexte */
  retraitQ({ M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const scene = choix(PB_SCENES),
      quantiteA = alea(4, maximum),
      quantiteC = alea(2, quantiteA - 2),
      quantiteB = quantiteA - quantiteC;
    /** @type {Enonce} */
    const probleme = {
      texte: `${scene.ou}, il y a ${grasAccorde(quantiteA, scene.qui)}. Des ${scene.qui} ${scene.moins[0]}. Maintenant, il y a ${grasAccorde(quantiteC, scene.qui)} ${scene.lieu}. Combien ${avecDe(scene.qui)} ${scene.moins[1]} ?`,
      reponse: `${accorde(quantiteB, scene.qui)} ${scene.moins[1]}.`,
      calculs: [`${quantiteC} + ? = ${quantiteA}`, `${quantiteA} − ${quantiteC} = ?`],
      resultat: quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA, etiquette: "au début" }, [
          { valeur: quantiteB, inconnue: true, barre: true, etiquette: "partis" },
          { valeur: quantiteC, etiquette: "restés" },
        ]),
      ],
      quantites: [[quantiteA, scene.pictogramme]],
      verification: `${quantiteC} plus le nombre trouvé, est-ce bien ${quantiteA} ?`,
    };
    probleme.pictogramme = scene.pictogramme;
    return probleme;
  },
  /** Énoncé où l'on cherche la quantité de départ.
   *  @param {ContexteEnonce} contexte */
  debut({ M: maximum, N: gras, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const scene = choix(PB_SCENES),
      plus = Math.random() < 0.5,
      x = alea(plus ? 2 : 4, plus ? maximum - 2 : maximum),
      variation = plus ? alea(2, maximum - x) : alea(2, x - 2),
      arrivee = plus ? x + variation : x - variation;
    /** @type {Enonce} */
    const probleme = plus
      ? {
          texte: `${scene.ou}, il y a des ${scene.qui}. ${grasAccorde(variation, scene.qui)} ${scene.plus[0]}. Maintenant, il y a ${grasAccorde(arrivee, scene.qui)}. Combien ${avecDe(scene.qui)} y avait-il au début ?`,
          reponse: `Au début, il y avait ${accorde(x, scene.qui)}.`,
          calculs: [`? + ${variation} = ${arrivee}`, `${arrivee} − ${variation} = ?`],
          resultat: x,
          schemas: [
            partiesTout({ valeur: arrivee, etiquette: "maintenant" }, [
              { valeur: x, inconnue: true, etiquette: "au début" },
              { valeur: variation, etiquette: "ajoutés" },
            ]),
          ],
          verification: `Au début, il y en avait moins que maintenant : le nombre trouvé est-il plus petit que ${arrivee} ?`,
        }
      : {
          texte: `${scene.ou}, il y a des ${scene.qui}. ${grasAccorde(variation, scene.qui)} ${scene.moins[0]}. Il en reste ${gras(arrivee)}. Combien ${avecDe(scene.qui)} y avait-il au début ?`,
          reponse: `Au début, il y avait ${accorde(x, scene.qui)}.`,
          calculs: [`${arrivee} + ${variation} = ?`],
          resultat: x,
          schemas: [
            partiesTout({ valeur: x, inconnue: true, etiquette: "au début" }, [
              { valeur: variation, barre: true, etiquette: "partis" },
              { valeur: arrivee, etiquette: "restés" },
            ]),
          ],
          verification: `Au début, il y en avait plus qu'à la fin : le nombre trouvé est-il plus grand que ${arrivee} ?`,
        };
    probleme.pictogramme = scene.pictogramme;
    return probleme;
  },
  /** Monnaie : on cherche ce qui reste après un achat.
   *  @param {ContexteEnonce} contexte */
  prixReste({ A: prenomA, M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const quantiteA = alea(3, maximum),
      quantiteB = alea(1, quantiteA - 1),
      j = choix(["un livre", "une balle", "un ballon", "un puzzle", "une toupie"]);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, "euros")}. ${esc(prenomA)} achète ${j} à ${grasAccorde(quantiteB, "euros")}. Combien d'euros reste-t-il à ${esc(prenomA)} ?`,
      reponse: `Il reste ${accorde(quantiteA - quantiteB, "euros")} à ${prenomA}.`,
      calculs: [`${quantiteA} − ${quantiteB} = ?`],
      resultat: quantiteA - quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA, etiquette: "au début" }, [
          { valeur: quantiteB, barre: true, etiquette: "dépensé" },
          { valeur: quantiteA - quantiteB, inconnue: true, etiquette: "reste" },
        ]),
      ],
      verification: `On dépense de l'argent : il doit en rester moins de ${accorde(quantiteA, "euros")}.`,
    };
  },
  /** Monnaie : on cherche le prix total de deux achats.
   *  @param {ContexteEnonce} contexte */
  prixTotal({ A: prenomA, M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const quantiteA = alea(1, maximum - 1),
      quantiteB = alea(1, maximum - quantiteA),
      [jouet1, jouet2] = [...["un livre", "une balle", "un ballon", "un puzzle", "une toupie", "un crayon"]].sort(
        () => Math.random() - 0.5
      );
    return {
      texte: `${esc(prenomA)} achète ${jouet1} à ${grasAccorde(quantiteA, "euros")} et ${jouet2} à ${grasAccorde(quantiteB, "euros")}. Combien coûtent les deux jouets ensemble ?`,
      reponse: `Les deux jouets coûtent ${accorde(quantiteA + quantiteB, "euros")}.`,
      calculs: [`${quantiteA} + ${quantiteB} = ?`],
      resultat: quantiteA + quantiteB,
      schemas: [
        partiesTout({ valeur: quantiteA + quantiteB, inconnue: true }, [
          { valeur: quantiteA, etiquette: jouet1.replace(/^une? /, "") },
          { valeur: quantiteB, etiquette: jouet2.replace(/^une? /, "") },
        ]),
      ],
      verification: `Le prix total est-il plus grand que chaque prix ?`,
    };
  },
};

export { contexteEnonce, ENONCES };
