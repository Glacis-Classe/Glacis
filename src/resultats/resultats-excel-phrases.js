/* Résultats ↔ classeur Excel : ce que Glacis dit après avoir lu un classeur.
   Couche : fonctions (resultats/). N'emploie rien.
   Données : aucune : des nombres en entrée, des phrases en sortie.
   Accroches : aucune ; employé par resultats-excel.js (le classeur relu tout seul) et resultats-excel-fenetre.js (l'import).
   Pourquoi ainsi : un bandeau peut s'afficher pendant que l'écran est projeté. Ces phrases ne donnent donc que des nombres, jamais
     un prénom ni une note ; le détail est dans la fenêtre « Résultats et Excel ». */

/** @typedef {import("./resultats-excel-lecture.js").BilanDeLecture} BilanDeLecture */

/** Où un enseignant efface vraiment une note. */
const OU_EFFACER = "Pour effacer une note, faites-le dans Glacis.";
/** La marque du pluriel. @param {number} nombre */
const pluriel = nombre => (nombre > 1 ? "s" : "");

/** Ce qu'une lecture du classeur a changé, en morceaux de phrase (« 3 cases », « 1 appréciation »…).
 *  @param {Pick<BilanDeLecture, "cases" | "comps" | "nouv" | "appr">} bilan @returns {string[]} */
const changementsLus = bilan =>
  /** @type {string[]} */ (
    [
      bilan.cases && `${bilan.cases} case${pluriel(bilan.cases)}`,
      bilan.nouv && `${bilan.nouv} nouvelle${pluriel(bilan.nouv)} compétence${pluriel(bilan.nouv)}`,
      bilan.appr && `${bilan.appr} appréciation${pluriel(bilan.appr)}`,
      bilan.comps && "des libellés ou des périodes",
    ].filter(Boolean)
  );

/** Combien de saisies sont à vérifier, et pourquoi. @param {number} nombre @param {string} origine « d'Excel », « de ce classeur » */
const saisiesAVerifierEnTexte = (nombre, origine) =>
  nombre === 1
    ? `1 saisie ${origine} est à vérifier : Glacis ne l'a pas gardée telle quelle`
    : `${nombre} saisies ${origine} sont à vérifier : Glacis ne les a pas gardées telles quelles`;
/** Ce qu'on dit après avoir relu tout seul le classeur lié ; « » s'il n'y a rien à dire.
 *  @param {BilanDeLecture} bilan @param {number} vides les cases vidées qu'on n'a pas encore signalées */
function phraseDeRelecture(bilan, vides) {
  const changements = changementsLus(bilan),
    { nouvelles } = bilan,
    phrases = [];
  if (changements.length) phrases.push(`Résultats relus depuis Excel : ${changements.join(", ")}.`);
  if (vides === 1)
    phrases.push(
      `1 case vidée dans Excel : Glacis garde ce qu'elle contenait et le remet dans le classeur. ${OU_EFFACER}`
    );
  if (vides > 1)
    phrases.push(
      `${vides} cases vidées dans Excel : Glacis garde ce qu'elles contenaient et le remet dans le classeur. ${OU_EFFACER}`
    );
  if (nouvelles) phrases.push(`${saisiesAVerifierEnTexte(nouvelles, "d'Excel")}.`);
  if (nouvelles) phrases.push("Voyez le bouton « Excel » des Résultats.");
  return phrases.join(" ");
}

/** Ce qu'on dit d'un classeur que l'enseignant vient d'importer, une phrase par ligne. @param {BilanDeLecture} bilan
 *  @returns {string[]} */
function phrasesDeLImport(bilan) {
  const changements = changementsLus(bilan),
    { gardees } = bilan,
    vides = bilan.vides.length,
    refusees = bilan.refusees.length;
  const phrases = [
    changements.length ? `Repris dans Glacis : ${changements.join(", ")}.` : "Rien de nouveau à reprendre.",
  ];
  if (gardees)
    phrases.push(
      `${gardees} case${pluriel(gardees)} plus récente${pluriel(gardees)} dans Glacis que dans ce classeur : Glacis garde ce qu'il a.`
    );
  if (vides)
    phrases.push(
      `${vides} case${pluriel(vides)} vide${pluriel(vides)} dans ce classeur : rien n'est effacé. ${OU_EFFACER}`
    );
  if (refusees) phrases.push(`${saisiesAVerifierEnTexte(refusees, "de ce classeur")} :`);
  return phrases;
}

export { changementsLus, phraseDeRelecture, phrasesDeLImport };
