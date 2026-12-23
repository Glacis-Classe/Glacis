/* Problèmes, énoncés : les petits outils communs à tous les générateurs d'énoncés.
   Le mot au singulier ou accordé, « de » ou « d' » collé au mot, et la forme du contexte que reçoit chaque générateur
   (prénoms, objet tiré, plus grand nombre, aides d'écriture).
   Couche : fonctions (rituels/), feuille : n'emploie rien d'autre.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : coupé de problemes-enonces.js pour que les trois tables de générateurs (problemes-enonces.js,
     problemes-enonces-comparaisons.js, problemes-enonces-groupes.js) partagent ces outils sans boucle entre elles. */

/** Un objet des énoncés : pictogramme, pluriel, verbes de gain et de perte, lieux possibles (voir PB_OBJETS).
 *  @typedef {{pluriel: string, pictogramme: string, verbesGain: string[], verbesPerte: string[], lieux: string[]}} ObjetEnonce */
/** Le schéma en barres « parties-tout » : le tout, ses parties, leurs noms facultatifs.
 *  @typedef {{k: string, tout: object, parties: object[], noms?: string[]}} SchemaPartiesTout */
/** Ce que reçoit chaque générateur d'énoncé. Les clés gardent les lettres courtes que lisent les générateurs : A et B
 *  (prénoms), objetTire (objet), M (plus grand nombre), M30 (plus grand nombre, 30 au plus), N (nombre en gras), U (nombre en
 *  gras et mot accordé), Q (nombre et mot accordé), schemaPartiesTout (schéma parties-tout).
 *  @typedef {{A: string, B: string, objetTire: ObjetEnonce, M: number, M30: number, N: (nombre: number) => string,
 *    U: (nombre: number, mot: string) => string, Q: (nombre: number, mot: string) => string,
 *    schemaPartiesTout: (tout: object, parties: object[], noms?: string[]) => SchemaPartiesTout}} ContexteEnonce */
/** Un énoncé fabriqué : le texte, la réponse, les calculs, et ce qui sert au schéma, aux objets à manipuler et à la
 *  vérification (selon le type d'énoncé).
 *  @typedef {{texte: string, reponse: string, calculs: string[], resultat?: number, suite?: boolean, schemas?: object[],
 *    quantites?: Array<Array<string | number>>, verification?: string, pictogramme?: string}} Enonce */
/** Un générateur d'énoncé : reçoit le contexte tiré, rend l'énoncé. @typedef {(contexte: ContexteEnonce) => Enonce} GenerateurEnonce */

/** Le mot au singulier (« pommes » → « pomme », « gâteaux » → « gâteau » : on retire le « s », et « eaux » devient « eau »).
 *  @param {string} mot @returns {string} */
const auSingulier = mot =>
  mot
    .split(" ")
    .map(morceau => morceau.replace(/eaux$/, "eau").replace(/s$/, ""))
    .join(" ");
/** Le mot au pluriel s'il y en a plus d'un, au singulier sinon (« 1 pomme », « 3 pommes »).
 *  @param {number} nombre @param {string} mot @returns {string} */
const motAccorde = (nombre, mot) => (nombre > 1 ? mot : auSingulier(mot));
/** « de » ou « d' » selon la première lettre du mot, collé à lui (« de billes », « d'images »).
 *  @param {string} mot @returns {string} */
const avecDe = mot => (/^[aeiouyéèêâîôœh]/i.test(mot) ? "d'" : "de ") + mot;

export { motAccorde, avecDe };
