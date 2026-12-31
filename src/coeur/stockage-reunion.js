/* Réunir deux versions d'une même donnée, changées chacune de son côté sur deux postes, à partir de la version qu'ils avaient
   en commun : section par section, et entrée par entrée dans les sections faites d'entrées indépendantes (les journées du
   cahier journal, les fiches de préparation).
   Couche : socle (coeur/). N'emploie rien ; employé par les deux postes (stockage-postes.js).
   Données : aucune ; calcule seulement.
   Accroches : aucune.
   Pourquoi ainsi : ce qui n'a changé que d'un côté est pris tel quel ; ce qui a changé des deux côtés de deux façons est
     « opposé », et l'appelant garde alors les deux versions entières. Rien n'est jamais deviné : au moindre doute (deux
     entrées au même identifiant, une liste rangée autrement des deux côtés), toute la section est opposée. */

/** Les sections faites d'entrées qui ne dépendent pas les unes des autres : par date ou par jour de la semaine (un objet),
 *  par identifiant (une liste). Une section qui n'est pas ici se réunit d'un bloc. Avant d'en ajouter une : une entrée doit
 *  pouvoir changer sans qu'une autre doive changer avec elle (tests/logique/epreuves-deux-postes.test.js).
 *  @type {Map<string, string[]>} */
const ENTREES_INDEPENDANTES = new Map([
  ["cj", ["jours", "bilans"]],
  ["edt", ["jours"]],
  ["cantine", ["habitudes", "inscriptions"]],
  ["metiers", ["semaines"]],
  ["cal", ["jours"]],
  ["fiches", ["fiches"]],
  ["atelier", ["fiches"]],
  ["fluence", ["mesures"]],
  ["rappels", ["liste"]],
  ["sons", ["liste"]],
  ["prefs", ["tableauPages", "rituelSeances"]],
]);

/** Deux versions réunies, et ce que chacune a changé à sa façon : des noms de sections, ou d'entrées (« jours, 2026-11-03 »).
 *  @typedef {{donnee: Record<string, unknown>, opposees: string[]}} Reunion */
/** Une section réunie entrée par entrée (un objet ou une liste), et les entrées opposées.
 *  @typedef {{donnee: unknown, opposees: string[]}} ReunionDEntrees */
/** Une entrée d'une liste, reconnue par son identifiant. @typedef {{id: string}} EntreeDeListe */

/** Vrai pour un objet ordinaire ({…}), ni liste ni valeur simple. @param {unknown} valeur
 *  @returns {valeur is Record<string, unknown>} */
const estObjet = valeur => valeur !== null && typeof valeur === "object" && !Array.isArray(valeur);
/** @param {unknown} premier @param {unknown} second */
const pareil = (premier, second) => JSON.stringify(premier) === JSON.stringify(second);

/** Réunit deux objets clé par clé. Une clé changée d'un seul côté prend ce changement (ou disparaît, s'il l'efface).
 *  Changée des deux côtés de deux façons, elle est opposée : la version d'ici reste, ou celle d'ailleurs si elle a été
 *  effacée ici (un travail ne disparaît pas parce qu'un autre poste l'a effacé sans le voir). « approfondir » peut encore
 *  réunir deux valeurs opposées.
 *  @param {Record<string, unknown>} depart @param {Record<string, unknown>} ici @param {Record<string, unknown>} ailleurs
 *  @param {(cle: string) => ReunionDEntrees|null} [approfondir] @returns {Reunion} */
function reunirCles(depart, ici, ailleurs, approfondir = () => null) {
  /** @type {Record<string, unknown>} */
  const donnee = {},
    /** @type {string[]} */
    opposees = [];
  for (const cle of new Set([...Object.keys(ailleurs), ...Object.keys(ici)])) {
    const changeeIci = !pareil(ici[cle], depart[cle]),
      changeeAilleurs = !pareil(ailleurs[cle], depart[cle]);
    let valeur = changeeIci ? ici[cle] : ailleurs[cle];
    if (changeeIci && changeeAilleurs && !pareil(ici[cle], ailleurs[cle])) {
      const reunion = approfondir(cle);
      opposees.push(...(reunion?.opposees.map(entree => `${cle}, ${entree}`) ?? [cle]));
      valeur = reunion?.donnee ?? ici[cle] ?? ailleurs[cle];
    }
    if (valeur !== undefined) donnee[cle] = valeur;
  }
  return { donnee, opposees };
}

/** Les entrées d'une liste, par identifiant ; null si une entrée n'en a pas, ou si deux ont le même.
 *  @param {EntreeDeListe[]} liste @returns {Record<string, EntreeDeListe>|null} */
function parIdentifiant(liste) {
  const entrees = Object.fromEntries(liste.map(entree => [entree?.id, entree]));
  const identifiants = liste.every(entree => typeof entree?.id === "string" && entree.id !== "");
  return identifiants && Object.keys(entrees).length === liste.length ? entrees : null;
}

/** L'ordre d'une liste réunie : celui du côté qui l'a changé, où chaque entrée ajoutée de l'autre côté garde sa voisine d'avant ;
 *  null si les deux côtés l'ont changé, chacun à sa façon.
 *  @param {EntreeDeListe[]} depart @param {EntreeDeListe[]} ici @param {EntreeDeListe[]} ailleurs @returns {string[]|null} */
function ordreReuni(depart, ici, ailleurs) {
  const [avant, identifiants, autres] = [depart, ici, ailleurs].map(liste => liste.map(entree => entree.id));
  const partout = avant.filter(id => identifiants.includes(id) && autres.includes(id));
  /** Vrai si les entrées présentes partout sont dans ce même ordre. @param {string[]} liste @param {string[]} modele */
  const rangesComme = (liste, modele) =>
    pareil(
      liste.filter(id => partout.includes(id)),
      modele.filter(id => partout.includes(id))
    );
  const inchangeIci = rangesComme(identifiants, avant);
  if (!inchangeIci && !rangesComme(autres, avant) && !rangesComme(identifiants, autres)) return null;
  const ordre = [...(inchangeIci ? autres : identifiants)],
    ajoutees = inchangeIci ? identifiants : autres;
  ajoutees.forEach((id, rang) => {
    if (!ordre.includes(id)) ordre.splice(ordre.indexOf(ajoutees[rang - 1]) + 1, 0, id);
  });
  return ordre;
}

/** Réunit deux listes entrée par entrée ; null si elles ne s'y prêtent pas.
 *  @param {EntreeDeListe[]} depart @param {EntreeDeListe[]} ici @param {EntreeDeListe[]} ailleurs
 *  @returns {ReunionDEntrees|null} */
function reunirListes(depart, ici, ailleurs) {
  const [avant, entrees, autres] = [depart, ici, ailleurs].map(parIdentifiant);
  if (!avant || !entrees || !autres) return null;
  const ordre = ordreReuni(depart, ici, ailleurs);
  if (!ordre) return null;
  const { donnee, opposees } = reunirCles(avant, entrees, autres);
  return { donnee: ordre.filter(id => id in donnee).map(id => donnee[id]), opposees };
}

/** Réunit deux versions d'une même donnée modifiées chacune de son côté depuis la version de départ, section par
 *  section (premier niveau : « appel » et « cantine » d'un fichier du jour, « habitudes » et « inscriptions » de la
 *  cantine…), et entrée par entrée dans les sections qui s'y prêtent (ENTREES_INDEPENDANTES). La réunion met la version
 *  d'ici à la place de ce qui est opposé : à l'appelant de dire s'il l'accepte. null : pas des objets.
 *  @param {string} cle la donnée (« cj ») @param {Record<string, unknown>} depart @param {Record<string, unknown>} ici
 *  @param {Record<string, unknown>} ailleurs @returns {Reunion|null} */
function reunirSections(cle, depart, ici, ailleurs) {
  if (![depart, ici, ailleurs].every(estObjet)) return null;
  const sections = ENTREES_INDEPENDANTES.get(cle) ?? [];
  return reunirCles(depart, ici, ailleurs, section => {
    if (!sections.includes(section)) return null;
    const [avant, entrees, autres] = [depart, ici, ailleurs].map(version => version[section]);
    if (Array.isArray(entrees) && Array.isArray(autres))
      return reunirListes(Array.isArray(avant) ? avant : [], entrees, autres);
    if (estObjet(entrees) && estObjet(autres)) return reunirCles(estObjet(avant) ? avant : {}, entrees, autres);
    return null;
  });
}

export { ENTREES_INDEPENDANTES, reunirSections };
