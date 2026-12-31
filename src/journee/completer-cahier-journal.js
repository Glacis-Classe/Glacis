/* Compléter ce qu'un cahier journal Word ne dit pas clairement : une heure absente, effacée ou mal écrite est celle que Glacis
   connaît, à défaut celle que laissent les activités voisines ; puis la colonne « Enseignant ou autonomie », qui se lit une fois
   les horaires connus.
   Couche : fonctions (journee/). Emploie la lecture du tableau (lecture-cahier-journal.js : la semaine type), la présence de
     l'enseignant en toutes lettres (presence-en-texte.js), les niveaux de la classe et le socle ; employé par la reprise d'un
     jour (reprise-du-cahier.js).
   Données : aucune ; complète sur place les activités qu'on lui donne, et note ce qu'il faut dire.
   Accroches : aucune.
   Pourquoi ainsi : les activités lues sont d'abord rapprochées de celles que Glacis connaît (connu-du-jour.js) ; deviner une
     heure d'après les voisines ne sert donc qu'à une activité nouvelle. Une activité qu'on ne sait pas placer n'est pas
     reprise, et on le dit. */
import { heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { etaitRemplie } from "./ecart-du-cahier.js";
import { semaineTypeDuJour } from "./lecture-cahier-journal.js";
import { partagerLesPresences, presenceDuTexte } from "./presence-en-texte.js";
import { remarque } from "./remarques-de-lecture.js";

/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** @typedef {import("./connu-du-jour.js").Correspondance} Correspondance */
/** Le jour que l'on complète : ses activités lues, rapprochées de ce que Glacis en savait ; sansHoraires : le Word n'en donne
 *  aucun, mais Glacis en connaît ; remarques : ce qu'il faudra dire.
 *  @typedef {{jour: string, correspondances: Correspondance[], sansHoraires: boolean,
 *    remarques: import("./remarques-de-lecture.js").Remarque[]}} JourACompleter */

/** @param {CreneauLu} creneau */
const horaireValable = ({ debut, fin }) => !!debut && !!fin && minutesDepuisMinuit(fin) > minutesDepuisMinuit(debut);

/** Vrai s'il faut dire que Glacis garde son horaire : la case est mal écrite, ou elle avait une heure et n'en a plus. Une case
 *  toujours vide ne se signale pas. @param {Correspondance} correspondance @param {string|undefined} ecrit sa case Horaire
 *  @param {boolean} sansHoraires */
const horairePerdu = ({ deja }, ecrit, sansHoraires) =>
  !!ecrit || (ecrit === "" && !sansHoraires && (!deja || etaitRemplie("horaire", deja)));

/** Donne à une activité lue l'horaire que Glacis lui connaît, si le Word n'en dit pas un valable. Un début seul est complété par
 *  la fin connue, s'il n'a pas changé. @param {Correspondance} correspondance complétée sur place
 *  @param {JourACompleter} aCompleter */
function reprendreLHoraireConnu(correspondance, { jour, sansHoraires, remarques }) {
  const { lue, connue } = correspondance,
    ecrit = lue.horaire;
  if (ecrit !== undefined && (horaireValable(lue) || (lue.debut && !lue.fin))) {
    if (!lue.fin && connue?.ligne.debut === lue.debut) lue.fin = connue.ligne.fin;
    return;
  }
  // une heure mal écrite ne se retient pas : corrigée, elle sera nouvelle
  delete lue.horaire;
  correspondance.horaireNonDit = ecrit !== undefined;
  if (!connue && horaireValable(lue)) return; // les heures de la case du dessus, réunie avec la sienne
  if (!connue) {
    lue.fin = "";
    // une activité « en même temps » prend l'horaire de celle du dessus : c'est ce que sa case vide veut dire
    correspondance.horaireChoisi = !correspondance.deja && (!!ecrit || !lue.parallele);
    return;
  }
  if (horairePerdu(correspondance, ecrit, sansHoraires)) remarques.push(remarque("horaire", jour, `« ${lue.titre} »`));
  Object.assign(lue, { debut: connue.ligne.debut, fin: connue.ligne.fin });
}

/** Complète le début et la fin d'une activité d'après sa voisine du groupe : une activité parallèle prend l'horaire de
 *  la précédente, les autres commencent à sa fin ; la première prend le début de la journée type (8 h 30 à défaut).
 *  @param {CreneauLu[]} groupe @param {number} rang @param {string} jour « AAAA-MM-JJ » */
function completerParLesVoisines(groupe, rang, jour) {
  const creneau = groupe[rang];
  if (!creneau.debut && creneau.parallele && rang > 0) {
    creneau.debut = groupe[rang - 1].debut;
    creneau.fin ||= groupe[rang - 1].fin;
  }
  const debutDeLaJournee = semaineTypeDuJour(jour)[0]?.debut || "08:30";
  if (!creneau.debut) creneau.debut = rang > 0 ? groupe[rang - 1].fin || groupe[rang - 1].debut : debutDeLaJournee;
  if (!creneau.fin) creneau.fin = groupe[rang + 1]?.debut || heureVers(minutesDepuisMinuit(creneau.debut) + 30);
}

/** Donne un horaire à chaque activité lue : le sien, celui que Glacis lui connaît, sinon celui que laissent ses voisines, niveau
 *  par niveau (plusieurs activités ont lieu au même moment). Celle qu'on ne sait pas placer est écartée, et on le dit.
 *  @param {JourACompleter} aCompleter ses activités sont complétées sur place */
function completerLesHoraires(aCompleter) {
  const { jour, correspondances, sansHoraires, remarques } = aCompleter,
    premierNiveau = niveauxClasse()[0],
    /** @type {Object<string, Correspondance[]>} */
    fils = {};
  for (const correspondance of correspondances) {
    reprendreLHoraireConnu(correspondance, aCompleter);
    const { lue, connue } = correspondance;
    correspondance.ecartee = sansHoraires && !connue;
    if (!correspondance.ecartee)
      (fils[lue.niveau && lue.niveau !== premierNiveau ? lue.niveau : ""] ||= []).push(correspondance);
  }
  for (const fil of Object.values(fils)) {
    const groupe = fil.map(({ lue }) => lue);
    groupe.forEach((_lue, rang) => completerParLesVoisines(groupe, rang, jour));
    for (const correspondance of fil) correspondance.ecartee = !horaireValable(correspondance.lue);
  }
  for (const { lue, ecartee, horaireChoisi } of correspondances) {
    if (ecartee) remarques.push(remarque("sansHoraire", jour, `« ${lue.titre} »`));
    else if (horaireChoisi) remarques.push(remarque("horaireChoisi", jour, `« ${lue.titre} »`));
  }
}

/** La colonne « Enseignant ou autonomie » d'un jour, une fois ses horaires connus. Vide, l'activité suit l'emploi du temps ;
 *  sans la colonne (ancien fichier), ou si le texte n'est pas compris, ce que Glacis savait déjà est gardé.
 *  @param {JourACompleter} aCompleter ses activités sont complétées sur place */
function lireLesPresences({ jour, correspondances, remarques }) {
  const placees = correspondances.filter(({ ecartee }) => !ecartee),
    lignes = placees.map(({ lue: { presence, ...activite } }) => {
      if (presence === undefined) return activite;
      const enseignant = presence ? presenceDuTexte(presence, activite, niveauxClasse()) : {};
      if (enseignant) return { ...activite, enseignant };
      remarques.push(remarque("presence", jour, `« ${activite.titre} »`));
      return activite;
    });
  partagerLesPresences(lignes).forEach((lue, rang) => (placees[rang].lue = lue));
}

export { completerLesHoraires, lireLesPresences };
