/* Le bilan d'un jour : une entrée par activité, avec son statut et ses notes. Trouver l'entrée d'une activité, l'écrire,
   changer un statut, et noter une activité pour un seul niveau quand les niveaux ne la font pas ensemble.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie le temps du socle ; employé par le déroulé, ses
     gestes, les rapports, l'assistant et le bilan de Préparer.
   Données : aucune en propre ; le bilan est la liste « journal » de la section « deroule » du fichier du jour.
   Accroches : aucune.
   Pourquoi ainsi : une activité de toute la classe n'a qu'une entrée, comme avant les cours doubles : les fichiers restent
     lisibles par une version plus ancienne. Une entrée par niveau (niveau) n'existe que tant que les niveaux diffèrent ;
     dès qu'ils se rejoignent, elle redevient commune. */
import { plage } from "../coeur/temps.js";
import { compteCommeFait } from "./statuts-du-bilan.js";

/** Une entrée du bilan d'un jour (journal du déroulé) : le rang et l'identifiant de l'activité, son titre, son horaire
 *  prévu, son statut (STATUTS, statuts-du-bilan.js) et ses notes ; niveau : elle ne vaut que pour ce niveau ; le reste selon
 *  le geste qui l'a écrite.
 *  @typedef {{i?: number, id?: string, niveau?: string, titre?: string, prevu?: string, note?: string,
 *    noteRemplacant?: string, statut?: string, debut?: string, fin?: string,
 *    reporte?: {date: string, titre: string}}} EntreeDuJournal */
/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */

/** Chaque niveau fait cette activité à sa façon (variantes), et la voici vue par l'un d'eux : elle a son entrée à lui.
 *  @param {ActiviteDuJour} creneau */
const aSaPropreEntree = creneau => !!(creneau.id && creneau.niveau && creneau.variantesParNiveau);

/** L'entrée d'une activité pour ce seul niveau. @param {EntreeDuJournal[]} journal @param {ActiviteDuJour} creneau */
const entreeDuNiveau = (journal, creneau) =>
  creneau.id && creneau.niveau
    ? journal.find(entree => entree.id === creneau.id && entree.niveau === creneau.niveau)
    : undefined;

/** L'ENTRÉE DU BILAN d'une activité (rang i dans le fil principal du jour), pour la lire : vue par un niveau
   (creneau.niveau), la sienne, complétée par celle de toute la classe. @param {?EntreeDuJournal[]|undefined} journal
 *  @param {?ActiviteDuJour|undefined} creneau @param {number|undefined} i @returns {?EntreeDuJournal} */
function entreeBilan(journal, creneau, i) {
  if (!journal?.length || !creneau) return null;
  const commune = entreeCommune(journal, creneau, i),
    sienne = entreeDuNiveau(journal, creneau);
  return sienne ? { ...commune, ...sienne } : commune;
}

/** L'entrée d'une activité pour toute la classe : celle qui porte son identifiant.
   Une entrée écrite avant les identifiants (sans id) se retrouve comme avant : même rang et même titre, puis même rang.
   Une entrée dont l'activité a quitté la journée garde son identifiant : elle ne passe pas à l'activité qui prend son rang.
 *  @param {EntreeDuJournal[]} journal @param {ActiviteDuJour} creneau @param {number|undefined} i
 *  @returns {?EntreeDuJournal} */
function entreeCommune(journal, creneau, i) {
  const parIdentifiant = creneau.id && journal.find(entree => entree.id === creneau.id && !entree.niveau);
  if (parIdentifiant) return parIdentifiant;
  const sansIdentifiant = creneau.id ? journal.filter(entree => !entree.id) : journal; // par son rang, comme avant
  return (
    sansIdentifiant.find(entree => entree.i === i && entree.titre === creneau.titre) ||
    sansIdentifiant.find(entree => entree.i === i) ||
    null
  );
}

/** Ce qu'une entrée dit de son activité : son rang (aucun pour une activité propre à un autre niveau que le premier), son
 *  identifiant, son titre, son horaire. @param {ActiviteDuJour} creneau @param {number|undefined} i @returns {EntreeDuJournal} */
const enTeteDEntree = (creneau, i) => ({
  ...(i === undefined ? {} : { i }),
  ...(creneau.id ? { id: creneau.id } : {}),
  titre: creneau.titre,
  prevu: plage(creneau),
});

/** écrire l'entrée du bilan d'une activité (créée au besoin) : elle prend l'identifiant et le rang de l'activité ; une note
 *  ou un report écrit pour un niveau qui la fait à sa façon n'est que pour lui
 *  @param {EntreeDuJournal[]} journal @param {ActiviteDuJour} creneau @param {number|undefined} i
 *  @param {function(EntreeDuJournal): void} [action] @returns {EntreeDuJournal} */
function noterBilan(journal, creneau, i, action) {
  const aPart = aSaPropreEntree(creneau);
  let entree = aPart ? entreeDuNiveau(journal, creneau) : entreeCommune(journal, creneau, i);
  if (!entree) {
    entree = { ...enTeteDEntree(creneau, i), ...(aPart ? { niveau: creneau.niveau } : {}) };
    journal.push(entree);
  }
  if (creneau.id) entree.id = creneau.id;
  if (i !== undefined) entree.i = i;
  action?.(entree);
  return entree;
}

/** Une entrée dont on retire le statut : il n'en reste que ce qui a été écrit (les notes, et le report déjà placé dans un
 *  autre jour) ; vide s'il n'y a rien. @param {EntreeDuJournal} entree @returns {EntreeDuJournal[]} */
function sansStatut({ note, noteRemplacant, reporte, ...entree }) {
  if (!note && !noteRemplacant && !reporte) return [];
  const { i, id, niveau, titre, prevu } = entree;
  return [
    {
      ...(i === undefined ? {} : { i }),
      ...(id ? { id } : {}),
      ...(niveau ? { niveau } : {}),
      titre,
      prevu,
      ...(note ? { note } : {}),
      ...(noteRemplacant ? { noteRemplacant } : {}),
      ...(reporte ? { reporte } : {}),
    },
  ];
}

/** Le bilan où une activité a ce statut, pour toute la classe (null : plus de statut) ; ce qu'un niveau avait à part suit.
 *  @param {EntreeDuJournal[]|undefined} journal @param {ActiviteDuJour} creneau @param {number|undefined} i
 *  @param {?string} [statut] @param {Partial<EntreeDuJournal>} [ajouts] @returns {EntreeDuJournal[]} */
function avecLeStatut(journal = [], creneau, i, statut, ajouts = {}) {
  const ancienne = entreeCommune(journal, creneau, i),
    enTete = enTeteDEntree(creneau, i),
    autres = journal
      .filter(entree => entree !== ancienne)
      .flatMap(entree => (creneau.id && entree.id === creneau.id ? sansStatut(entree) : [entree]));
  if (statut) return [...autres, { ...ancienne, ...enTete, statut, ...ajouts }];
  return ancienne ? [...autres, ...sansStatut({ ...ancienne, ...enTete })] : autres;
}

/** Le statut commun d'une activité que tous les niveaux ont faite chacun de leur côté : le leur s'il est le même ; sinon « à
 *  revoir » quand tous sont allés au bout, « en partie » quand l'un d'eux ne l'a pas finie.
 *  @param {string[]} statuts un par niveau @returns {string} */
function statutCommun(statuts) {
  if (new Set(statuts).size === 1) return statuts[0];
  return statuts.every(compteCommeFait) ? "revoir" : "partiel";
}

/** Le bilan où une activité partagée a ce statut pour un seul niveau. Quand tous les niveaux ont le même, l'entrée redevient
 *  commune ; une activité que chaque niveau fait à sa façon (variantes) garde sinon une entrée par niveau.
 *  @param {EntreeDuJournal[]|undefined} journal @param {ActiviteDuJour} creneau l'activité de toute la classe
 *  @param {number} i son rang @param {{niveau: string, statut: ?string, concernes: string[]}} choix concernes : les niveaux
 *  qui la font @returns {EntreeDuJournal[]} */
function avecLeStatutDUnNiveau(journal = [], creneau, i, { niveau, statut, concernes }) {
  if (!creneau.id) return avecLeStatut(journal, creneau, i, statut);
  const statuts = concernes.map(autre =>
      autre === niveau ? statut : entreeBilan(journal, { ...creneau, niveau: autre }, i)?.statut
    ),
    notes = statuts.filter(autre => !!autre),
    tousNotes = notes.length === concernes.length;
  if (!notes.length) return avecLeStatut(journal, creneau, i, null);
  if (tousNotes && (new Set(notes).size === 1 || !creneau.variantesParNiveau))
    return avecLeStatut(journal, creneau, i, statutCommun(/** @type {string[]} */ (notes)));
  const siennes = journal.filter(entree => entree.niveau && entree.id === creneau.id),
    communes = avecLeStatut(journal, creneau, i, null).filter(entree => !(entree.niveau && entree.id === creneau.id));
  const parNiveau = concernes.flatMap((autre, rang) => {
    const ancienne = siennes.find(entree => entree.niveau === autre),
      statutDuNiveau = statuts[rang];
    if (statutDuNiveau) return [{ ...ancienne, ...enTeteDEntree(creneau, i), niveau: autre, statut: statutDuNiveau }];
    return ancienne ? sansStatut(ancienne) : [];
  });
  return [...communes, ...parNiveau];
}

/** Le bilan sans les entrées où il n'y a plus rien d'écrit. @param {EntreeDuJournal[]} journal @returns {EntreeDuJournal[]} */
const sansEntreesVides = journal =>
  journal.filter(entree => entree.statut || entree.note || entree.noteRemplacant || entree.reporte);

export { entreeBilan, noterBilan, avecLeStatut, statutCommun, avecLeStatutDUnNiveau, sansEntreesVides };
