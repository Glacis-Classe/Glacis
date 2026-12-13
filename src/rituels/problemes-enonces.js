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
import { alea, choix } from "./rituels.js";

/** Le mot au singulier (« pommes » → « pomme », « gâteaux » → « gâteau » : on retire le « s », et « eaux » devient « eau »). */
const sgl = w =>
  w
    .split(" ")
    .map(mot => mot.replace(/eaux$/, "eau").replace(/s$/, ""))
    .join(" ");
/** Le mot au pluriel s'il y en a plus d'un, au singulier sinon (« 1 pomme », « 3 pommes »). */
const accord = (n, w) => (n > 1 ? w : sgl(w));
/** « de » ou « d' » selon la première lettre du mot, collé à lui (« de billes », « d'images »). */
const de_ = w => (/^[aeiouyéèêâîôœh]/i.test(w) ? "d'" : "de ") + w;
/** Les petits outils d'écriture d'un énoncé pour les prénoms A et B, l'objet et le plus grand nombre M :
 *  Les clés rendues gardent les lettres courtes que lisent les générateurs : A, B (prénoms), objetTire (objet), M (plus grand
 *  nombre), N (nombre en gras), U (nombre en gras et mot accordé), Q (nombre et mot accordé), schemaPartiesTout (schéma parties-tout). */
function contexteEnonce(prenomA, prenomB, objet, maximum) {
  const gras = n => `<b class="problemeNombreGras">${n}</b>`,
    grasAccorde = (n, w) => `${gras(n)} ${accord(n, w)}`,
    accorde = (n, w) => `${n} ${accord(n, w)}`;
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

/** Les générateurs d'énoncés, un par type (clé : le type, comme dans PB_CATS). */
const ENONCES = {
  /** Énoncé « parties-tout » : on connaît deux parties, on cherche le tout. */
  tout({ A: prenomA, objetTire: objet, M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const quantiteA = alea(1, maximum - 1),
      quantiteB = alea(1, maximum - quantiteA),
      [lieu1, lieu2] = [...objet.lieux].sort(() => Math.random() - 0.5);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)} ${lieu1} et ${grasAccorde(quantiteB, objet.pluriel)} ${lieu2}. Combien ${de_(objet.pluriel)} a ${esc(prenomA)} en tout ?`,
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
  /** Énoncé « parties-tout » : on connaît le tout et une partie, on cherche l'autre partie. */
  partie({ A: prenomA, objetTire: objet, M: maximum, N: gras, U: grasAccorde, schemaPartiesTout: partiesTout }) {
    const total = alea(3, maximum),
      quantiteA = alea(1, total - 2),
      quantiteB = total - quantiteA,
      [lieu1, lieu2] = [...objet.lieux].sort(() => Math.random() - 0.5);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(total, objet.pluriel)} en tout. ${gras(quantiteA)} ${quantiteA > 1 ? "sont" : "est"} ${lieu1}, les autres sont ${lieu2}. Combien ${de_(objet.pluriel)} sont ${lieu2} ?`,
      reponse: `${quantiteB} ${quantiteB > 1 ? objet.pluriel : objet.pluriel.replace(/s\b/g, "")} ${quantiteB > 1 ? "sont" : "est"} ${lieu2}.`,
      calculs: [`${quantiteA} + ? = ${total}`, `${total} − ${quantiteA} = ?`],
      resultat: quantiteB,
      schemas: [partiesTout({ valeur: total }, [{ valeur: quantiteA }, { valeur: quantiteB, inconnue: true }])],
      quantites: [[total, objet.pictogramme]],
      verification: `La partie trouvée est-elle plus petite que ${total} ? Elle doit l'être.`,
    };
  },
  /** Énoncé de transformation : on ajoute, on cherche l'état final. */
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
        `Combien ${de_(objet.pluriel)} a ${prenomHtml} maintenant ?`,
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
      verification: `Il y a maintenant plus ${de_(objet.pluriel)} qu'au début : le résultat doit être plus grand que ${quantiteA}.`,
    };
  },
  /** Énoncé de transformation : on retire, on cherche l'état final. */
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
        `Combien ${de_(objet.pluriel)} reste-t-il à ${prenomHtml} ?`,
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
  /** Énoncé d'ajout où l'on cherche la quantité ajoutée. */
  ajoutQ({ M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const scene = choix(PB_SCENES),
      quantiteA = alea(2, maximum - 2),
      quantiteB = alea(2, maximum - quantiteA);
    const probleme = {
      texte: `${scene.ou}, il y a ${grasAccorde(quantiteA, scene.qui)}. Des ${scene.qui} ${scene.plus[0]}. Maintenant, il y a ${grasAccorde(quantiteA + quantiteB, scene.qui)} ${scene.lieu}. Combien ${de_(scene.qui)} ${scene.plus[1]} ?`,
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
  /** Énoncé de retrait où l'on cherche la quantité retirée. */
  retraitQ({ M: maximum, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const scene = choix(PB_SCENES),
      quantiteA = alea(4, maximum),
      quantiteC = alea(2, quantiteA - 2),
      quantiteB = quantiteA - quantiteC;
    const probleme = {
      texte: `${scene.ou}, il y a ${grasAccorde(quantiteA, scene.qui)}. Des ${scene.qui} ${scene.moins[0]}. Maintenant, il y a ${grasAccorde(quantiteC, scene.qui)} ${scene.lieu}. Combien ${de_(scene.qui)} ${scene.moins[1]} ?`,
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
  /** Énoncé où l'on cherche la quantité de départ. */
  debut({ M: maximum, N: gras, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const scene = choix(PB_SCENES),
      plus = Math.random() < 0.5,
      x = alea(plus ? 2 : 4, plus ? maximum - 2 : maximum),
      variation = plus ? alea(2, maximum - x) : alea(2, x - 2),
      arrivee = plus ? x + variation : x - variation;
    const probleme = plus
      ? {
          texte: `${scene.ou}, il y a des ${scene.qui}. ${grasAccorde(variation, scene.qui)} ${scene.plus[0]}. Maintenant, il y a ${grasAccorde(arrivee, scene.qui)}. Combien ${de_(scene.qui)} y avait-il au début ?`,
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
          texte: `${scene.ou}, il y a des ${scene.qui}. ${grasAccorde(variation, scene.qui)} ${scene.moins[0]}. Il en reste ${gras(arrivee)}. Combien ${de_(scene.qui)} y avait-il au début ?`,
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
  /** Comparaison : on cherche l'écart entre deux quantités. */
  compEcart({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(1, maximum - 1),
      quantiteB = alea(quantiteA + 1, maximum),
      premierHtml = esc(prenomA),
      secondHtml = esc(prenomB);
    return {
      texte:
        `${premierHtml} a ${grasAccorde(quantiteA, objet.pluriel)}. ${secondHtml} a ${grasAccorde(quantiteB, objet.pluriel)}. ` +
        `Combien ${de_(objet.pluriel)} ${secondHtml} a de plus que ${premierHtml} ?`,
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
  /** Comparaison « de plus » : on cherche la plus grande quantité. */
  compPlus({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(1, maximum - 2),
      ecart = alea(1, maximum - quantiteA);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomB)} en a ${gras(ecart)} de plus. Combien ${de_(objet.pluriel)} a ${esc(prenomB)} ?`,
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
  /** Comparaison « de moins » : on cherche la plus petite quantité. */
  compMoins({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(2, maximum),
      ecart = alea(1, quantiteA - 1);
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomB)} en a ${gras(ecart)} de moins. Combien ${de_(objet.pluriel)} a ${esc(prenomB)} ?`,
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
  /** Énoncé piège : le mot « plus » ou « moins » cache l'opération contraire. */
  piege({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteB = alea(2, maximum),
      ecart = alea(1, quantiteB - 1);
    return {
      texte: `${esc(prenomB)} a ${grasAccorde(quantiteB, objet.pluriel)}. C'est ${gras(ecart)} de plus que ${esc(prenomA)}. Combien ${de_(objet.pluriel)} a ${esc(prenomA)} ?`,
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
  /** Groupes égaux : on cherche le total. */
  groupes({ objetTire: objet, M30, N: gras, U: grasAccorde, Q: accorde }) {
    const k = alea(2, Math.min(5, Math.floor(M30 / 2))),
      n = alea(2, Math.max(2, Math.min(5, Math.floor(M30 / k)))),
      contenant = choix(["boîtes", "sachets", "paniers"]);
    return {
      texte: `Il y a ${gras(n)} ${contenant}. Dans chaque ${contenant.replace(/s$/, "")}, il y a ${grasAccorde(k, objet.pluriel)}. Combien ${de_(objet.pluriel)} y a-t-il en tout ?`,
      reponse: `Il y a ${accorde(n * k, objet.pluriel)} en tout.`,
      calculs: [Array(n).fill(k).join(" + ") + " = ?", `${n} fois ${k} = ?`],
      resultat: n * k,
      schemas: [{ k: "mult", n, part: { valeur: k }, tout: { valeur: n * k, inconnue: true } }],
      quantites: Array.from({ length: n }, () => [k, objet.pictogramme]),
      verification: `On a ${n} paquets de ${k} : compte de ${k} en ${k} pour vérifier.`,
    };
  },
  /** Partage : on cherche la part de chacun. */
  partage({ A: prenomA, objetTire: objet, M30, N: gras, U: grasAccorde, Q: accorde }) {
    const n = alea(2, 4),
      k = alea(2, Math.max(2, Math.min(6, Math.floor(M30 / n)))),
      total = n * k;
    return {
      texte: `${esc(prenomA)} partage ${grasAccorde(total, objet.pluriel)} entre ${gras(n)} enfants. Chaque enfant en reçoit autant. Combien ${de_(objet.pluriel)} reçoit chaque enfant ?`,
      reponse: `Chaque enfant reçoit ${accorde(k, objet.pluriel)}.`,
      calculs: [`${Array(n).fill("?").join(" + ")} = ${total}`, `${n} fois ? = ${total}`],
      resultat: k,
      schemas: [{ k: "mult", n, part: { valeur: k, inconnue: true }, tout: { valeur: total } }],
      quantites: [[total, objet.pictogramme]],
      verification: `${n} fois le nombre trouvé, est-ce bien ${total} ?`,
    };
  },
  /** Groupement : on cherche le nombre de groupes. */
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
  /** Deux étapes : une addition, puis une soustraction. */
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
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomA)} en ${objet.verbesGain[0]} ${gras(quantiteB)}, puis en ${objet.verbesPerte[0]} ${gras(quantiteC)}. Combien ${de_(objet.pluriel)} a ${esc(prenomA)} à la fin ?`,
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
  /** Deux étapes : deux parties égales ou inégales, on cherche le tout. */
  deuxTout({ A: prenomA, B: prenomB, objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde }) {
    const quantiteA = alea(1, Math.max(1, Math.floor(maximum / 2) - 1)),
      difference = alea(1, Math.max(1, Math.floor(maximum / 2) - quantiteA)),
      quantiteB = quantiteA + difference;
    return {
      texte: `${esc(prenomA)} a ${grasAccorde(quantiteA, objet.pluriel)}. ${esc(prenomB)} en a ${gras(difference)} de plus. Combien ${de_(objet.pluriel)} les deux enfants ont-ils en tout ?`,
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
  /** Trois quantités à réunir. */
  trois({ objetTire: objet, M: maximum, N: gras, U: grasAccorde, Q: accorde, schemaPartiesTout: partiesTout }) {
    const quantiteA = alea(1, Math.max(1, Math.floor(maximum / 3))),
      quantiteB = alea(1, Math.max(1, Math.floor(maximum / 3))),
      quantiteC = alea(1, Math.max(1, maximum - quantiteA - quantiteB));
    return {
      texte: `Dans la classe, il y a ${grasAccorde(quantiteA, objet.pluriel)} sur le bureau, ${gras(quantiteB)} dans l'armoire et ${gras(quantiteC)} sur l'étagère. Combien ${de_(objet.pluriel)} y a-t-il en tout ?`,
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
  /** Monnaie : on cherche ce qui reste après un achat. */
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
  /** Monnaie : on cherche le prix total de deux achats. */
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
