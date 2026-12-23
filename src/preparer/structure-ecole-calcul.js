/* STRUCTURE DE L'ÉCOLE, CALCUL : les réglages de la recherche (generationDe), les sortes de classes possibles
   (typesDeClasses), puis, pour une combinaison de classes, la répartition des élèves de chaque niveau entre ses types
   (evaluer : l'équilibre et la note), la présentation d'une structure (resumer), les noms des classes (nommer) et le
   rangement des propositions (rangerLesPropositions).
   Couche : fonctions (preparer/). Ne dépend de rien d'autre ; employé par structure-ecole.js (la recherche des
     structures) et structure-ecole-propositions.js (l'écran des propositions).
   Données : aucune ; calculs purs à partir du scénario et du problème préparé par Structure.proposer0.
   Accroches : aucune.
   Pourquoi ainsi : ce calcul, fait de fonctions libres qui reçoivent ce qu'elles emploient, forme un tout ; à part, il
     garde structure-ecole.js sous les 400 lignes de code. L'énumération des combinaisons reste dans
     structure-ecole-recherche.js, la recherche elle-même (proposer0) dans structure-ecole.js. */

/** @typedef {import("./structure-ecole.js").Scenario} Scenario */
/** @typedef {import("./structure-ecole.js").ReglagesDeRecherche} ReglagesDeRecherche */
/** @typedef {import("./structure-ecole.js").ProblemeDeStructure} ProblemeDeStructure */
/** @typedef {import("./structure-ecole.js").BornesDeStructure} BornesDeStructure */
/** @typedef {import("./structure-ecole.js").TypeDeClasse} TypeDeClasse */
/** @typedef {import("./structure-ecole.js").TypeAvecNombre} TypeAvecNombre */
/** @typedef {import("./structure-ecole.js").PropositionDeStructure} PropositionDeStructure */

/** Les dispositifs : leurs élèves sont comptés dans leur classe de référence, jamais répartis. */
const SE_HORS = ["ULIS", "UPE2A"];

/** Les sortes de classes possibles, rangées par premier niveau : d'abord les cours à plusieurs niveaux (pas plus de
 *  max niveaux, sans niveau « jamais en double »), puis la classe simple (dont le nombre se déduit).
 *  @param {number} nombreNiveaux @param {number} max @param {boolean[]} seul @returns {TypeDeClasse[]} */
function typesDeClasses(nombreNiveaux, max, seul) {
  /** @type {TypeDeClasse[]} */
  const types = [];
  for (let debut = 0; debut < nombreNiveaux; debut++) {
    for (let fin = debut + 1; fin < nombreNiveaux && fin - debut < max; fin++) {
      if (seul.slice(debut, fin + 1).some(Boolean)) break;
      types.push({ debut: debut, fin: fin, multiniveau: true });
    }
    types.push({ debut: debut, fin: debut, multiniveau: false });
  }
  return types;
}

/** Range les propositions : d'abord celles qui ont tous les cours doubles souhaités, puis selon le tri choisi
 *  (« Privilégier les cours doubles » : un cours double devient un atout au lieu d'un défaut).
 *  @param {PropositionDeStructure[]} liste @param {string} tri @returns {void} */
function rangerLesPropositions(liste, tri) {
  /** @type {(proposition: PropositionDeStructure) => number} */
  const score =
    tri === "plus"
      ? proposition => proposition.equ - 10 * proposition.doubles + 45 * proposition.triples
      : proposition => proposition.equ + 12 * proposition.doubles + 45 * proposition.triples;
  /** @type {(premiere: PropositionDeStructure, seconde: PropositionDeStructure) => number} */
  const comparer =
    tri === "doubles"
      ? (premiere, seconde) =>
          premiere.triples - seconde.triples || premiere.doubles - seconde.doubles || premiere.equ - seconde.equ
      : (premiere, seconde) => score(premiere) - score(seconde);
  liste.sort((premiere, seconde) => premiere.manque - seconde.manque || comparer(premiere, seconde));
}

/** Lit les réglages de la recherche de propositions (nombre de classes, classes doubles ou triples…).
 *  @param {Scenario} scenario @returns {ReglagesDeRecherche} */
function generationDe(scenario) {
  const total = scenario.niveaux
    .filter(niveau => !SE_HORS.includes(niveau.n))
    .reduce((somme, niveau) => somme + (+niveau.effectif || 0), 0);
  const generation = {
    n: 0,
    max: 2,
    min: 4,
    alleger: 0,
    seuls: [],
    voulus: [],
    classesVoulues: {},
    tri: "equilibre",
    voir: 6,
    ...(scenario.generation || {}),
  };
  if (!generation.n) generation.n = scenario.classes.length || Math.max(1, Math.ceil(total / (scenario.seuil || 26)));
  return generation;
}

/** Les cours doubles souhaités : {"CE1-CE2": 3, …} (anciennes données : simple liste).
 *  @param {ReglagesDeRecherche} generation @returns {Object<string, number>} */
function coursDoublesSouhaites(generation) {
  /** @type {Object<string, number>} */
  const resultat = {};
  (generation.voulus || []).forEach(voulu => {
    resultat[voulu] = Math.max(1, +generation.classesVoulues?.[voulu] || 1);
  });
  return resultat;
}

/** Les noms : « CP », « CP A » / « CP B » s'il y en a plusieurs, « CP-CE1 » pour un cours double.
 *  @param {Object<string, number>[]} classes @returns {string[]} */
function nommer(classes) {
  const noms = classes.map(repartition => Object.keys(repartition).join("-")),
    compte = /** @type {Object<string, number>} */ ({}),
    deja = /** @type {Object<string, number>} */ ({});
  noms.forEach(nom => (compte[nom] = (compte[nom] || 0) + 1));
  return noms.map(nom =>
    compte[nom] > 1 ? `${nom} ${String.fromCharCode(65 + (deja[nom] = (deja[nom] ?? -1) + 1))}` : nom
  );
}

/** Ce que l'on garde d'une structure : ses classes, leur équilibre et les cours doubles souhaités obtenus.
 *  @param {ProblemeDeStructure} parametres @param {Object<string, number>[]} classes @param {number[]} totaux
 *  @param {number} equ @returns {PropositionDeStructure} */
function resumer(parametres, classes, totaux, equ) {
  const { comptesVoulus, seuil } = parametres,
    nombreParClasse = classes.map(repartition => Object.keys(repartition).length);
  /* cours doubles souhaités : combien de classes réunissent chaque paire voulue */
  /** @param {string} voulu @returns {number} */
  const avec = voulu =>
    classes.filter(repartition => {
      const cles = Object.keys(repartition);
      return cles.slice(1).some((niveau, numero) => `${cles[numero]}-${niveau}` === voulu);
    }).length;
  const voulusOk = Object.keys(comptesVoulus).filter(voulu => avec(voulu) >= comptesVoulus[voulu]),
    manque = Object.entries(comptesVoulus).reduce(
      (somme, [voulu, nombre]) => somme + Math.max(0, nombre - avec(voulu)),
      0
    );
  return {
    classes,
    totaux: totaux,
    equ,
    voulusOk,
    avec: Object.fromEntries(Object.keys(comptesVoulus).map(voulu => [voulu, avec(voulu)])),
    manque,
    doubles: nombreParClasse.filter(nombre => nombre === 2).length,
    triples: nombreParClasse.filter(nombre => nombre > 2).length,
    max: Math.max(...totaux),
    min: Math.min(...totaux),
    lourdes: totaux.filter(total => total > seuil).length,
  };
}

/** Les classes : les élèves d'un type sont partagés, la plus petite classe reçoit le reste.
 *  @param {ProblemeDeStructure} parametres @param {TypeAvecNombre[]} types @param {number[][]} y
 *  @returns {Object<string, number>[]} */
function classesDe(parametres, types, y) {
  const niveauxPresents = parametres.niveaux,
    classes = /** @type {Object<string, number>[]} */ ([]);
  types.forEach((type, rangType) => {
    const lesClasses = Array.from({ length: type.nombreClasses }, () => /** @type {Object<string, number>} */ ({})),
      totauxType = new Array(type.nombreClasses).fill(0);
    for (let i = type.debut; i <= type.fin; i++) {
      const base = Math.floor(y[rangType][i] / type.nombreClasses);
      let reste = y[rangType][i] - base * type.nombreClasses;
      const ordre = [...lesClasses.keys()].sort((premier, second) => totauxType[premier] - totauxType[second]);
      ordre.forEach(j => {
        const effectif = base + (reste-- > 0 ? 1 : 0);
        if (effectif > 0) {
          lesClasses[j][niveauxPresents[i].n] = effectif;
          totauxType[j] += effectif;
        }
      });
    }
    classes.push(...lesClasses);
  });
  return classes;
}

/** y[k][i] : les élèves du niveau i dans les classes du type types[k], répartis au mieux ; null si impossible.
 *  @param {ProblemeDeStructure} parametres @param {BornesDeStructure} bornes @param {TypeAvecNombre[]} types
 *  @param {number} cible @returns {number[][] | null} */
function repartirEntreLesTypes(parametres, bornes, types, cible) {
  const { L: nombreNiveaux, E: effectifs, allegement, seuil } = parametres,
    { lbT, ubT } = bornes;
  /* coût d'un type pour Y élèves (dont y[i] du niveau i), classes à parts égales */
  /** @param {TypeAvecNombre} type @param {number} compteur @param {number[]} y @returns {number} */
  const cout = (type, compteur, y) => {
    const moy = compteur / type.nombreClasses,
      ecart = moy + (type.multiniveau ? allegement : 0) - cible;
    let penalite = type.nombreClasses * ecart * ecart + (moy > seuil ? 25 * type.nombreClasses * (moy - seuil) : 0);
    if (type.multiniveau)
      for (let i = type.debut; i <= type.fin; i++)
        penalite += type.nombreClasses * 1.5 * Math.max(0, 8 - y[i] / type.nombreClasses);
    return penalite;
  };
  const y = types.map(() => new Array(nombreNiveaux).fill(0)),
    compteurs = types.map(() => 0);
  const couvre = Array.from({ length: nombreNiveaux }, (_, i) =>
    types.map((type, rangType) => (type.debut <= i && i <= type.fin ? rangType : -1)).filter(rangType => rangType >= 0)
  );
  /** Répartit les élèves d'un niveau entre les types de classes. */
  /** @param {number} i @returns {boolean} */
  const repartir = i => {
    // répartit au mieux les élèves du niveau i, les autres niveaux restant fixes
    couvre[i].forEach(rangType => {
      compteurs[rangType] -= y[rangType][i];
      y[rangType][i] = types[rangType].nombreClasses * lbT(types[rangType]);
      compteurs[rangType] += y[rangType][i];
    });
    let reste = effectifs[i] - couvre[i].reduce((somme, rangType) => somme + y[rangType][i], 0);
    while (reste > 0) {
      let best = -1,
        meilleurEcart = Infinity;
      for (const k of couvre[i]) {
        if (y[k][i] >= types[k].nombreClasses * ubT(types[k])) continue;
        const type = types[k],
          avant = cout(type, compteurs[k], y[k]);
        y[k][i]++;
        const gain = cout(type, compteurs[k] + 1, y[k]) - avant;
        y[k][i]--;
        if (gain < meilleurEcart) {
          meilleurEcart = gain;
          best = k;
        }
      }
      if (best < 0) return false;
      y[best][i]++;
      compteurs[best]++;
      reste--;
    }
    return true;
  };
  let trouve = true;
  for (let i = 0; i < nombreNiveaux && trouve; i++) trouve = repartir(i);
  if (!trouve) return null;
  for (let tour = 0; tour < 12; tour++) {
    const avant = y.flat().join();
    for (let i = 0; i < nombreNiveaux; i++) repartir(i);
    if (y.flat().join() === avant) break;
  }
  return y;
}

/** Une combinaison : les élèves répartis au mieux entre ses types, puis en classes ; null si impossible.
 *  Rend { classes, totaux, equ } (equ : l'écart à l'équilibre, plus petit = meilleur).
 *  @param {ProblemeDeStructure} parametres @param {BornesDeStructure} bornes @param {number[]} combinaison
 *  @returns {{classes: Object<string, number>[], totaux: number[], equ: number} | null} */
function evaluer(parametres, bornes, combinaison) {
  const { N: nombreClasses, T: total, allegement, TYPES } = parametres;
  const types = TYPES.map((type, rangType) => ({ ...type, nombreClasses: combinaison[rangType] })).filter(
      type => type.nombreClasses
    ),
    nombreMultiniveaux = types.reduce((somme, type) => somme + (type.multiniveau ? type.nombreClasses : 0), 0),
    cible = (total + allegement * nombreMultiniveaux) / nombreClasses;
  const y = repartirEntreLesTypes(parametres, bornes, types, cible);
  if (!y) return null;
  const classes = classesDe(parametres, types, y);
  const totaux = classes.map(repartition =>
      Object.values(repartition).reduce((somme, effectif) => somme + effectif, 0)
    ),
    nombreParClasse = classes.map(repartition => Object.keys(repartition).length);
  let equ = 0;
  classes.forEach((repartition, rangClasse) => {
    const multiple = nombreParClasse[rangClasse] > 1,
      ecart = totaux[rangClasse] + (multiple ? allegement : 0) - cible;
    equ += ecart * ecart + (totaux[rangClasse] > parametres.seuil ? 25 * (totaux[rangClasse] - parametres.seuil) : 0);
    if (multiple)
      Object.values(repartition).forEach(effectif => {
        equ += 1.5 * Math.max(0, 8 - effectif);
      });
  });
  return { classes, totaux: totaux, equ };
}

export {
  SE_HORS,
  typesDeClasses,
  rangerLesPropositions,
  generationDe,
  coursDoublesSouhaites,
  nommer,
  resumer,
  evaluer,
};
