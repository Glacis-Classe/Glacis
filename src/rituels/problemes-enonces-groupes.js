/* Problèmes, énoncés de groupes égaux : groupes, partage, groupement, et les énoncés à deux ou trois étapes.
   Chaque générateur reçoit le contexte tiré (prénoms, objet, plus grand nombre) et rend l'énoncé, la réponse, le calcul,
   le schéma et la phrase de vérification.
   Couche : fonctions (rituels/).
   Données : rien de lu ni d'écrit ; seul Math.random est consommé, dans l'ordre exact des anciens énoncés.
   Accroches : aucune.
   Pourquoi ainsi : coupé de problemes-enonces.js, qui réunit les trois tables en une seule (ENONCES). */
import { esc } from "../coeur/page.js";
import { avecDe } from "./problemes-enonces-outils.js";
import { alea, choix } from "./rituels.js";

/** @typedef {import("./problemes-enonces-outils.js").ContexteEnonce} ContexteEnonce */
/** @typedef {import("./problemes-enonces-outils.js").GenerateurEnonce} GenerateurEnonce */

/** Les générateurs d'énoncés de groupes égaux, de partage et de deux ou trois étapes (clé : le type, comme dans PB_CATS).
 *  @type {Record<string, GenerateurEnonce>} */
const ENONCES_GROUPES = {
  /** Groupes égaux : on cherche le total.
   *  @param {ContexteEnonce} contexte */
  groupes({ objetTire: objet, M30, N: gras, U: grasAccorde, Q: accorde }) {
    const k = alea(2, Math.min(5, Math.floor(M30 / 2))),
      n = alea(2, Math.max(2, Math.min(5, Math.floor(M30 / k)))),
      contenant = choix(["boîtes", "sachets", "paniers"]);
    return {
      texte: `Il y a ${gras(n)} ${contenant}. Dans chaque ${contenant.replace(/s$/, "")}, il y a ${grasAccorde(k, objet.pluriel)}. Combien ${avecDe(objet.pluriel)} y a-t-il en tout ?`,
      reponse: `Il y a ${accorde(n * k, objet.pluriel)} en tout.`,
      calculs: [Array(n).fill(k).join(" + ") + " = ?", `${n} fois ${k} = ?`],
      resultat: n * k,
      schemas: [{ k: "mult", n, part: { valeur: k }, tout: { valeur: n * k, inconnue: true } }],
      quantites: Array.from({ length: n }, () => [k, objet.pictogramme]),
      verification: `On a ${n} paquets de ${k} : compte de ${k} en ${k} pour vérifier.`,
    };
  },
  /** Partage : on cherche la part de chacun.
   *  @param {ContexteEnonce} contexte */
  partage({ A: prenomA, objetTire: objet, M30, N: gras, U: grasAccorde, Q: accorde }) {
    const n = alea(2, 4),
      k = alea(2, Math.max(2, Math.min(6, Math.floor(M30 / n)))),
      total = n * k;
    return {
      texte: `${esc(prenomA)} partage ${grasAccorde(total, objet.pluriel)} entre ${gras(n)} enfants. Chaque enfant en reçoit autant. Combien ${avecDe(objet.pluriel)} reçoit chaque enfant ?`,
      reponse: `Chaque enfant reçoit ${accorde(k, objet.pluriel)}.`,
      calculs: [`${Array(n).fill("?").join(" + ")} = ${total}`, `${n} fois ? = ${total}`],
      resultat: k,
      schemas: [{ k: "mult", n, part: { valeur: k, inconnue: true }, tout: { valeur: total } }],
      quantites: [[total, objet.pictogramme]],
      verification: `${n} fois le nombre trouvé, est-ce bien ${total} ?`,
    };
  },
  /** Groupement : on cherche le nombre de groupes.
   *  @param {ContexteEnonce} contexte */
  groupement({ objetTire: objet, M30, U: grasAccorde, Q: accorde }) {
    const k = alea(2, 5),
      n = alea(2, Math.max(2, Math.min(6, Math.floor(M30 / k)))),
      total = n * k;
    return {
      texte: `Le maître range ${grasAccorde(total, objet.pluriel)} dans des boîtes. Il met ${grasAccorde(k, objet.pluriel)} dans chaque boîte. Combien de boîtes remplit-il ?`,
      reponse: `Il remplit ${n} boîtes.`,
      calculs: [`${k} + ${k} + … = ${total}`, `? fois ${k} = ${total}`],
      resultat: n,
      schemas: [{ k: "mult", n, part: { valeur: k }, tout: { valeur: total }, nombreInconnu: true }],
      quantites: [[total, objet.pictogramme]],
      verification: `${n} boîtes de ${k}, est-ce bien ${accorde(total, objet.pluriel)} ?`,
    };
  },
  /** Deux étapes : une addition, puis une soustraction.
   *  @param {ContexteEnonce} contexte */
  deuxAR({
    A: prenomA,
    objetTire: objet,
    M: maximum,
    N: gras,
    U: grasAccorde,
    Q: accorde,
    schemaPartiesTout: partiesTout,
  }) {
    const quantiteA = alea(2, Math.max(3, maximum - 3)),
      quantiteB = alea(1, Math.max(1, maximum - quantiteA)),
      quantiteC = alea(1, quantiteA + quantiteB - 1);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomA)} en ${objet.verbesGain[0]} ${gras(quantiteB)}, puis en ${objet.verbesPerte[0]} ${gras(quantiteC)}. Combien ${avecDe(objet.pluriel)} a ${esc(prenomA)} à la fin ?`,
      reponse: `À la fin, ${prenomA} a ${accorde(quantiteA + quantiteB - quantiteC, objet.pluriel)}.`,
      calculs: [
        `${quantiteA} + ${quantiteB} = ${quantiteA + quantiteB}`,
        `${quantiteA + quantiteB} − ${quantiteC} = ?`,
      ],
      resultat: quantiteA + quantiteB - quantiteC,
      suite: true,
      schemas: [
        partiesTout({ valeur: quantiteA + quantiteB }, [
          { valeur: quantiteA },
          { valeur: quantiteB, etiquette: objet.verbesGain[1] },
        ]),
        partiesTout({ valeur: quantiteA + quantiteB }, [
          { valeur: quantiteC, barre: true, etiquette: objet.verbesPerte[1] },
          { valeur: quantiteA + quantiteB - quantiteC, inconnue: true },
        ]),
      ],
      verification: `Deux étapes : d'abord ce qui est ${objet.verbesGain[1]}, ensuite ce qui est ${objet.verbesPerte[1]}.`,
    };
  },
  /** Deux étapes : deux parties égales ou inégales, on cherche le tout.
   *  @param {ContexteEnonce} contexte */
  deuxTout({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(1, Math.max(1, Math.floor(maximum / 2) - 1)),
      difference = alea(1, Math.max(1, Math.floor(maximum / 2) - quantiteA)),
      quantiteB = quantiteA + difference;
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomB)} en a ${gras(difference)} de plus. Combien ${avecDe(objet.pluriel)} les deux enfants ont-ils en tout ?`,
      reponse: `Les deux enfants ont ${accorde(quantiteA + quantiteB, objet.pluriel)} en tout.`,
      calculs: [`${quantiteA} + ${difference} = ${quantiteB}`, `${quantiteA} + ${quantiteB} = ?`],
      suite: true,
      resultat: quantiteA + quantiteB,
      schemas: [
        {
          k: "comp",
          comparees: [
            { n: prenomA, valeur: quantiteA },
            { n: prenomB, valeur: quantiteB },
          ],
          ecart: { valeur: difference },
          tout: { valeur: quantiteA + quantiteB, inconnue: true },
        },
      ],
      verification: `D'abord les ${objet.pluriel} de ${prenomB}, ensuite le tout.`,
    };
  },
  /** Trois quantités à réunir.
   *  @param {ContexteEnonce} contexte */
  trois({ objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const quantiteA = alea(1, Math.max(1, Math.floor(maximum / 3))),
      quantiteB = alea(1, Math.max(1, Math.floor(maximum / 3))),
      quantiteC = alea(1, Math.max(1, maximum - quantiteA - quantiteB));
    return {
      texte: `Dans la classe, il y a ${grasAccorde(quantiteA, objet.pluriel)} sur le bureau, ${gras(quantiteB)} dans l'armoire et ${gras(quantiteC)} sur l'étagère. Combien ${avecDe(objet.pluriel)} y a-t-il en tout ?`,
      reponse: `Il y a ${accorde(quantiteA + quantiteB + quantiteC, objet.pluriel)} en tout.`,
      calculs: [`${quantiteA} + ${quantiteB} + ${quantiteC} = ?`],
      resultat: quantiteA + quantiteB + quantiteC,
      schemas: [
        partiesTout({ valeur: quantiteA + quantiteB + quantiteC, inconnue: true }, [
          { valeur: quantiteA },
          { valeur: quantiteB },
          { valeur: quantiteC },
        ]),
      ],
      quantites: [
        [quantiteA, objet.pictogramme],
        [quantiteB, objet.pictogramme],
        [quantiteC, objet.pictogramme],
      ],
      verification: `Commence par les nombres qui vont bien ensemble.`,
    };
  },
};

export { ENONCES_GROUPES };
