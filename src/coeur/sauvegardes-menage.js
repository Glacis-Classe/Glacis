/* Ménage des sauvegardes : lesquelles partent d'elles-mêmes, et comment en effacer une.
   Couche : socle (coeur/). Emploie la lecture des sauvegardes (sauvegardes-lecture.js) et le stockage ; offert à
     sauvegardes.js, qui le lance après chaque sauvegarde, et à qui veut dire quand une copie disparaîtra (copies).
   Données : retire des sous-dossiers de « sauvegardes » ; ne touche à aucune donnée de la classe. Clé du navigateur
     PREFIXE_DES_CLES + « -copies-incompletes » : depuis quand ce poste voit chaque copie incomplète.
   Accroches : aucune.
   Pourquoi ainsi : trois sortes de copies, trois règles.
     1. Une sauvegarde ordinaire : les huit dernières restent. Pour un fichier abîmé dans la dernière, celle qui l'a encore
        intact reste aussi.
     2. Une copie « avant… » (avant une restauration, une réinitialisation, une conversion) sert à revenir en arrière : elle
        part comme les autres, au bout de huit semaines et de huit sauvegardes ordinaires, sauf la plus récente de sa sorte, et
        la plus récente qui peut se restaurer. Restaurer une sauvegarde ancienne en fait deux : la seconde, faite avant de
        convertir les noms, ne remplace pas la première.
     3. Une copie interrompue ne sert à rien, mais une copie entière que la synchronisation est en train d'apporter lui
        ressemble, même très ancienne : les huit semaines et les huit sauvegardes comptent du jour où ce poste l'a vue.
     La date est celle du nom. Un nom sans date lisible n'est jamais effacé : l'enseignant l'a peut-être choisi lui-même.
     Une copie qui n'a pas pu se lire non plus. L'horloge d'un ordinateur peut être fausse : le temps seul ne fait partir aucune
     copie, il faut aussi le nombre de sauvegardes, et les dates des autres sauvegardes servent de témoins (heureDuDossier,
     heureConfirmee). */
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { dateDuNom, estUnDossierDeSauvegarde } from "./sauvegardes-fichiers.js";
import { contientIntact, dossiersDeSauvegarde } from "./sauvegardes-lecture.js";
import { garderLObjet, objetDuNavigateur } from "./stockage-navigateur.js";
import { Store } from "./stockage.js";
import { maintenant } from "./temps.js";

/** Le nombre de sauvegardes ordinaires gardées. */
const SAUVEGARDES_GARDEES = 8;
/** Le nombre de semaines qu'une copie « avant… » est gardée. */
const SEMAINES_DES_COPIES_AVANT = 8;
const UNE_SEMAINE = 7 * 86400000,
  HUIT_SEMAINES = SEMAINES_DES_COPIES_AVANT * UNE_SEMAINE;
/** Le fichier qui marque une copie pas finie, ou en train de s'effacer. */
const EN_COURS = "_en-cours.json";
const CLE_DES_INCOMPLETES = PREFIXE_DES_CLES + "-copies-incompletes";

/** Une copie du dossier « sauvegardes », vue par le ménage : la date de son nom (null : aucune), et si c'est une copie « avant… ».
 *  @typedef {import("./sauvegardes-lecture.js").EtatDeSauvegarde & {nom: string, faiteLe: number|null, avant: boolean}} CopieDatee */
/** Une copie telle que les autres modules la voient. date : quand elle a été faite (null : son nom ne le dit pas) ;
 *  depart : à partir de quand le ménage l'effacera (null : elle reste). Pour une sauvegarde ordinaire, c'est une estimation :
 *  une sauvegarde par semaine ; elle part plus tôt si l'enseignant en fait à la main.
 *  @typedef {{nom: string, date: number|null, avant: boolean, depart: number|null}} CopieDuDossier */

/** La sorte d'une copie « avant… », d'après son nom : « avant-restauration », « avant-reinitialisation »… @param {CopieDatee} copie */
const sorteDe = ({ nom }) => nom.split("_")[0];

/** La plus récente de chaque sorte. @param {CopieDatee[]} copies de la plus récente à la plus ancienne */
const derniereDeChaqueSorte = copies => [
  ...new Map([...copies].reverse().map(copie => [sorteDe(copie), copie])).values(),
];

/** Vrai pour une sauvegarde ordinaire, menée au bout. @param {CopieDatee} copie */
const estOrdinaire = ({ entiere, avant }) => entiere && !avant;

/** Les copies qu'on a pu lire et dater, de la plus récente à la plus ancienne. @param {CopieDatee[]} copies */
const parDate = copies =>
  copies
    .filter(copie => copie.lue && copie.faiteLe !== null)
    .sort((premiere, seconde) => Number(seconde.faiteLe) - Number(premiere.faiteLe));

/** Pour chaque fichier abîmé dans la dernière sauvegarde, la plus récente qui l'a encore intact. Fichier par fichier : avec un
 *  vieux fichier abîmé, plus aucune sauvegarde n'est sans défaut le jour où un autre s'abîme.
 *  @param {CopieDatee[]} ordinaires de la plus récente à la plus ancienne */
const dernieresIntactes = ordinaires =>
  (ordinaires[0]?.abimes ?? []).flatMap(chemin => ordinaires.find(copie => contientIntact(copie, chemin)) ?? []);

/** Les copies gardées quel que soit leur âge : le dernier exemplaire de ce qui s'est abîmé, et la dernière copie « avant… » de
 *  chaque sorte. @param {CopieDatee[]} datees de la plus récente à la plus ancienne */
function copiesGardees(datees) {
  const entieres = datees.filter(copie => copie.entiere),
    ordinaires = entieres.filter(estOrdinaire),
    avant = entieres.filter(copie => copie.avant);
  return new Set([
    ...dernieresIntactes(ordinaires),
    ...derniereDeChaqueSorte(avant),
    ...derniereDeChaqueSorte(avant.filter(copie => copie.restaurable)),
  ]);
}

/** Depuis quand ce poste voit chaque copie incomplète, par nom. @returns {Record<string, number>} en millisecondes */
const incompletesDejaVues = () => objetDuNavigateur(CLE_DES_INCOMPLETES);

/** L'heure de l'ordinateur ; s'il retarde (pile à plat : il se croit en 2020), celle de la dernière sauvegarde ordinaire. Il
 *  faut pour le dire que la plupart des sauvegardes, et deux au moins, soient datées de plus tard : une ou deux ont pu se faire
 *  un jour où l'horloge avançait.
 *  @param {({nom: string} & import("./sauvegardes-lecture.js").EtatDeSauvegarde)[]} copies @returns {number} en millisecondes */
function heureDuDossier(copies) {
  const heure = maintenant().getTime(),
    dates = copies
      .filter(({ nom, entiere }) => entiere && !nom.startsWith("avant"))
      .map(({ nom }) => Number(dateDuNom(nom, Infinity))),
    plusTard = dates.filter(faiteLe => faiteLe > heure);
  return plusTard.length > Math.max(1, dates.length / 2) ? Math.max(...plusTard) : heure;
}

/** Note les copies incomplètes que ce poste voit pour la première fois, et oublie celles qui sont arrivées ou parties.
 *  @param {CopieDatee[]} copies */
function noterLesIncompletes(copies) {
  const heure = heureDuDossier(copies),
    dejaVues = incompletesDejaVues(),
    vues = copies
      .filter(({ nom, lue, entiere }) => !entiere && (lue || nom in dejaVues))
      .map(({ nom }) => [nom, Math.min(dejaVues[nom] ?? heure, heure)]);
  garderLObjet(CLE_DES_INCOMPLETES, Object.fromEntries(vues));
}

/** Quand chaque copie part, par nom. Toutes attendent que huit sauvegardes ordinaires les aient suivies ; les copies « avant… »
 *  et les incomplètes, que huit semaines aient passé en plus. Tant qu'il manque une sauvegarde, la date est à venir.
 *  @param {CopieDatee[]} copies @param {number} heure en millisecondes
 *  @returns {Map<string, number>} en millisecondes ; une copie absente de la liste reste */
function departs(copies, heure) {
  const datees = parDate(copies),
    gardees = copiesGardees(datees),
    ordinaires = datees.filter(estOrdinaire),
    derniere = Math.max(Number(ordinaires[0]?.faiteLe ?? 0), heure - UNE_SEMAINE), // en retard : la prochaine se fera bientôt
    dejaVues = incompletesDejaVues();
  /** @type {Map<string, number>} */
  const parNom = new Map();
  for (const copie of datees) {
    if (gardees.has(copie)) continue;
    const depuis = copie.entiere ? Number(copie.faiteLe) : Math.min(dejaVues[copie.nom] ?? heure, heure),
      suivantes = ordinaires.filter(({ faiteLe }) => Number(faiteLe) > depuis).length,
      manquent = Math.max(0, SAUVEGARDES_GARDEES - suivantes),
      remplacee = manquent ? derniere + manquent * UNE_SEMAINE : 0;
    parNom.set(copie.nom, Math.max(depuis + (estOrdinaire(copie) ? 0 : HUIT_SEMAINES), remplacee));
  }
  return parNom;
}

/** Les copies du dossier, avec la date de leur nom. @returns {Promise<CopieDatee[]>} */
async function copiesDatees() {
  const heure = maintenant().getTime();
  return (await dossiersDeSauvegarde()).map(copie => ({
    ...copie,
    faiteLe: dateDuNom(copie.nom, heure),
    avant: copie.nom.startsWith("avant"),
  }));
}

/** Toutes les copies du dossier « sauvegardes », même incomplètes ou impossibles à restaurer : chacune garde des données de la
 *  classe. @returns {Promise<CopieDuDossier[]>} */
async function copiesDuDossier() {
  const toutes = await copiesDatees(),
    parNom = departs(toutes, maintenant().getTime());
  return toutes.map(({ nom, faiteLe, avant }) => ({
    nom,
    date: faiteLe,
    avant,
    depart: parNom.get(nom) ?? null,
  }));
}

/** Retire une entrée d'un dossier ; absente, c'est déjà fait. @param {DossierDeLaClasse} dossier @param {string} nom
 *  @param {{recursive?: boolean}} [options] */
async function retirer(dossier, nom, options) {
  try {
    await dossier.removeEntry(nom, options);
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
  }
}

/** Efface une copie, entière ou non. Un dossier ne s'efface pas d'un coup : arrêté en route, il laisserait une sauvegarde
 *  entière en apparence, à qui il manque des fichiers. La marque « pas finie » y est donc avant tout, puis le manifeste part,
 *  puis les fichiers, et la marque en dernier. @param {string} nom */
async function effacerLaSauvegarde(nom) {
  if (!estUnDossierDeSauvegarde(nom)) throw new Error("Nom de sauvegarde invalide.");
  const parent = await Store.sousDossier(["sauvegardes"], false),
    dossier = await parent.getDirectoryHandle(nom),
    presents = [];
  for await (const [present] of dossier.entries()) presents.push(present);
  if (!presents.includes(EN_COURS))
    await Store.ecrire(
      `sauvegardes/${nom}/${EN_COURS}`,
      JSON.stringify({ version: 1, date: new Date().toISOString() })
    );
  await retirer(dossier, "_sauvegarde.json");
  for (const present of presents) if (present !== EN_COURS) await retirer(dossier, present, { recursive: true });
  await retirer(parent, nom, { recursive: true });
}

/** L'heure, pour effacer. Une horloge en avance d'un an ferait partir une copie de la semaine passée ; la sauvegarde faite à
 *  l'instant porte la même fausse date, pas celle d'avant : il n'est jamais plus tard qu'une semaine après elle.
 *  @param {CopieDatee[]} copies @returns {number} en millisecondes */
function heureConfirmee(copies) {
  const avantDerniere = parDate(copies).filter(estOrdinaire)[1];
  return Math.min(maintenant().getTime(), Number(avantDerniere?.faiteLe ?? 0) + UNE_SEMAINE);
}

/** Efface les copies dont l'heure est venue. Une copie impossible à effacer reste là : nouvel essai à la prochaine sauvegarde. */
async function nettoyerLesSauvegardes() {
  const copies = await copiesDatees(),
    heure = heureConfirmee(copies);
  noterLesIncompletes(copies);
  for (const [nom, depart] of departs(copies, heure))
    if (depart < heure)
      await effacerLaSauvegarde(nom).catch(erreur => JournalErreurs.rattrapee(erreur, "sauvegardes : effacer " + nom));
}

export { SAUVEGARDES_GARDEES, heureDuDossier, copiesDuDossier, effacerLaSauvegarde, nettoyerLesSauvegardes };
