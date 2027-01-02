/* Résultats : l'évaluation d'un élève pour une compétence, et les façons de la changer. Elle garde une note (A, PA, NA, D, Abs), une
   observation datée, ou les deux : poser l'une ne fait jamais perdre l'autre.
   Couche : fonctions (resultats/), sans page ni stockage.
   Données : celles qu'on lui donne ; elle rend une évaluation neuve et n'écrit rien.
   Accroches : aucune ; la saisie, « A pour tous », les observations, le classeur Excel et les prénoms s'en servent.
   Pourquoi ainsi : une observation s'ajoute à côté du code, qui reste vide. Une version de Glacis qui ne connaît pas les observations
     y lit une case pas encore évaluée, et garde le reste tel quel. */

/** @typedef {import("./resultats.js").Evaluation} Evaluation */
/** @typedef {import("./resultats.js").Observation} Observation */

/** Une observation seule, sans note. @param {Observation} observation @returns {Evaluation} */
const observationSeule = observation => ({ code: "", date: observation.date, observation });

/** La même évaluation avec cette note, posée ce jour-là. @param {Evaluation | undefined} evaluation @param {string} code
 *  @param {string} date @returns {Evaluation} */
const avecLaNote = (evaluation, code, date) => ({
  ...{ code, date },
  ...(evaluation?.observation && { observation: evaluation.observation }),
});
/** La même évaluation avec cette observation. @param {Evaluation | undefined} evaluation @param {Observation} observation
 *  @returns {Evaluation} */
const avecLObservation = (evaluation, observation) =>
  evaluation?.code ? { ...evaluation, observation } : observationSeule(observation);

/** Range ce qui reste de l'évaluation d'un élève ; s'il ne reste rien, l'élève quitte la liste.
 *  @param {Record<string, Evaluation>} evaluations celles d'une compétence @param {string} eleve @param {Evaluation | undefined} reste */
function garderLeReste(evaluations, eleve, reste) {
  if (reste) evaluations[eleve] = reste;
  else delete evaluations[eleve];
}
/** Retire la note d'un élève ; son observation reste. @param {Record<string, Evaluation>} evaluations @param {string} eleve */
function retirerLaNote(evaluations, eleve) {
  const observation = evaluations[eleve]?.observation;
  garderLeReste(evaluations, eleve, observation && observationSeule(observation));
}
/** Retire l'observation d'un élève ; sa note reste. @param {Record<string, Evaluation>} evaluations @param {string} eleve */
function retirerLObservation(evaluations, eleve) {
  const { code, date } = evaluations[eleve] || {};
  garderLeReste(evaluations, eleve, code ? { code, date } : undefined);
}

/** La plus récente de deux valeurs datées, puis l'autre (une date se compare comme un texte : AAAA-MM-JJ).
 *  @template {{date?: string}} Datee @param {Datee} ancienne @param {Datee} actuelle @returns {[Datee, Datee]} */
const dAbordLaPlusRecente = (ancienne, actuelle) =>
  (ancienne.date || "") > (actuelle.date || "") ? [ancienne, actuelle] : [actuelle, ancienne];
/** Deux observations réunies : la date de la plus récente, et les deux phrases. @param {Observation | undefined} ancienne
 *  @param {Observation | undefined} actuelle @returns {Observation | undefined} */
function observationsReunies(ancienne, actuelle) {
  if (!ancienne || !actuelle) return ancienne || actuelle;
  const [recente, autre] = dAbordLaPlusRecente(ancienne, actuelle);
  return { date: recente.date, texte: [...new Set([recente.texte, autre.texte])].filter(Boolean).join(" ; ") };
}
/** Les évaluations de deux élèves qui n'en font qu'un : la note la plus récente, et les observations des deux.
 *  @param {Evaluation} ancienne @param {Evaluation} actuelle @returns {Evaluation} */
function evaluationsReunies(ancienne, actuelle) {
  const observation = observationsReunies(ancienne.observation, actuelle.observation);
  if (!observation) return dAbordLaPlusRecente(ancienne, actuelle)[0];
  const note = dAbordLaPlusRecente(ancienne, actuelle).find(({ code }) => code);
  return note ? avecLaNote({ ...note, observation }, note.code, note.date) : observationSeule(observation);
}

export { avecLaNote, avecLObservation, retirerLaNote, retirerLObservation, evaluationsReunies };
