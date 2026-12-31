/* Où en est chaque niveau d'un cours double ou triple : les créneaux qu'il suit dans la journée, celui où il en est, depuis
   quand, et s'il attend les autres.
   Couche : fonctions (journee/), sans écran. Emploie le plan du jour (edt-modele.js), les niveaux de la classe (eleves/) et
     le pointeur (pointeur.js) ; employé par le déroulé (etatJournee), les gestes par niveau et le bilan.
   Données : aucune en propre. Le pointeur du premier niveau est celui de la classe (deroule.enCours, comme avant) ; les
     autres ont le leur dans deroule.enCoursParNiveau, seulement quand les niveaux n'avancent plus ensemble.
   Accroches : aucune.
   Pourquoi ainsi : un niveau sans pointeur à lui suit la classe. Une classe qui valide toujours tout le monde d'un coup
     garde donc exactement les fichiers et la conduite d'avant. */
import { minutesDepuisMinuit } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { creneaux, planComplet, seChevauchent } from "./edt-modele.js";
import { placeDuPointeur } from "./pointeur.js";
import { presenceDifferente } from "./presence-enseignant.js";
import { avecCetAutreContenu, sansSaFiche } from "./seance-preparee.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** @typedef {import("./pointeur.js").PointeurDuDeroule} PointeurDuDeroule */
/** @typedef {import("./pointeur.js").PlaceDansLePlan} PlaceDansLePlan */
/** Un créneau d'un niveau, ce qu'il valide d'un coup : une activité, ou celles qu'il enchaîne pendant ce créneau de la
 *  classe. rang : le créneau de la classe où il finit ; partage : c'est l'activité de ce créneau même, et non une activité
 *  propre à ce niveau ; commun : toute la classe fait la même chose ; type : « pause », ou la matière de la première.
 *  @typedef {{niveau: string, rang: number, partage: boolean, commun: boolean, type: string, id?: string, titre: string,
 *    debut: string, fin: string, activites: ActiviteDuJour[]}} CreneauDeNiveau */
/** Où en est un niveau : ses créneaux (piste), le rang du sien dedans (k), ce créneau (aucun : journée finie, ou rien de
 *  prévu), le rang de la classe où il est, depuis quand il a commencé, et les niveaux qu'il attend.
 *  @typedef {{niveau: string, piste: CreneauDeNiveau[], k: number, creneau: ?CreneauDeNiveau, rang: number, depuis: ?Date,
 *    fini: boolean, seul: boolean, attend: string[]}} PlaceDUnNiveau */
/** Ce que le déroulé du jour garde des pointeurs. @typedef {{enCours?: PointeurDuDeroule | null,
 *    enCoursParNiveau?: Object<string, PointeurDuDeroule>}} PointeursDuJour */

/** Une activité de la classe vue par un niveau : ce qui est prévu pour lui s'il a sa variante, sinon la même que les autres.
 *  @param {ActiviteDuJour} creneau @param {string} niveau @returns {ActiviteDuJour} */
function vueParLeNiveau(creneau, niveau) {
  const variante = creneau.variantesParNiveau?.[niveau];
  if (!variante) return { ...creneau, niveau };
  const sansSesTextes = { ...sansSaFiche(creneau), contenu: "", materiel: "", diff: "", detail: "" };
  return { ...avecCetAutreContenu(sansSesTextes, variante), niveau };
}

/** Un niveau a-t-il son propre travail pendant un créneau de la classe ? @param {ActiviteDuJour} creneau
 *  @param {string} niveau @param {ActiviteDuJour[]} complet le plan du jour, tous niveaux */
const aSonTravail = (creneau, niveau, complet) =>
  !!creneau.variantesParNiveau?.[niveau] ||
  complet.some(autre => autre.niveau === niveau && seChevauchent(autre, creneau));

/** Toute la classe fait-elle la même chose, ensemble ? Non si l'enseignant n'est pas avec tous les niveaux au même moment.
 *  @param {ActiviteDuJour} creneau @param {ActiviteDuJour[]} complet @returns {boolean} */
function estCommun(creneau, complet) {
  const niveaux = niveauxClasse(),
    [, ...autres] = niveaux;
  if (!autres.length) return true;
  if (creneau.niveau || presenceDifferente(creneau, niveaux)) return false;
  return !autres.some(niveau => aSonTravail(creneau, niveau, complet));
}

/** « CE1 », « CE1 et CE2 », « CP, CE1 et CE2 ». @param {string[]} noms @returns {string} */
const enumerer = noms => (noms.length < 2 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`);

/** « Dictée », « Dictée et Lecture », « Dictée, Lecture et Poésie ». @param {Array<{titre: string}>} activites */
const titreDesActivites = activites => enumerer(activites.map(({ titre }) => titre));

/** Une activité d'un niveau, seule dans son créneau. @param {string} niveau @param {ActiviteDuJour} activite
 *  @param {{rang: number, partage: boolean, commun: boolean}} situation @returns {CreneauDeNiveau} */
const creneauDUneActivite = (niveau, activite, situation) => ({
  niveau,
  ...situation,
  type: activite.type || "",
  ...(activite.id ? { id: activite.id } : {}),
  titre: activite.titre,
  debut: activite.debut,
  fin: activite.fin,
  activites: [activite],
});

/** Les créneaux d'un niveau qui se suivent : deux activités propres à ce niveau, finies pendant le même créneau de la
 *  classe, n'en font qu'un. @param {CreneauDeNiveau[]} seuls dans l'ordre des heures @returns {CreneauDeNiveau[]} */
function reunirLesActivites(seuls) {
  /** @type {CreneauDeNiveau[]} */
  const piste = [];
  for (const creneau of seuls) {
    const avant = piste.at(-1),
      ensemble =
        avant?.rang === creneau.rang && ![avant, creneau].some(autre => autre.partage || autre.type === "pause");
    if (!avant || !ensemble) {
      piste.push(creneau);
      continue;
    }
    const activites = [...avant.activites, ...creneau.activites];
    piste[piste.length - 1] = { ...avant, activites, titre: titreDesActivites(activites), fin: creneau.fin };
  }
  return piste;
}

/** Les créneaux qu'un niveau suit un jour donné, dans l'ordre : ceux de la classe, et à leur place ses propres activités.
 *  Une activité à cheval sur deux créneaux de la classe appartient à celui où elle finit : elle n'est jamais validée trop tôt.
 *  @param {Date} date @param {string} niveau @returns {CreneauDeNiveau[]} */
function creneauxDuNiveau(date, niveau) {
  const plan = creneaux(date) || [],
    complet = planComplet(date) || [],
    premier = niveau === niveauxClasse()[0],
    propres = premier ? [] : complet.filter(creneau => creneau.niveau === niveau);
  const partages = plan.flatMap((creneau, rang) => {
    if (!premier && (creneau.niveau || propres.some(propre => seChevauchent(propre, creneau)))) return [];
    const activite = premier ? { ...creneau, niveau } : vueParLeNiveau(creneau, niveau);
    return [creneauDUneActivite(niveau, activite, { rang, partage: true, commun: estCommun(creneau, complet) })];
  });
  const seuls = propres.map(propre => {
    const rang = plan.findIndex(creneau => minutesDepuisMinuit(creneau.fin) >= minutesDepuisMinuit(propre.fin));
    return creneauDUneActivite(niveau, propre, {
      rang: rang < 0 ? plan.length - 1 : rang,
      partage: false,
      commun: false,
    });
  });
  return reunirLesActivites(
    [...partages, ...seuls].sort(
      (premierCreneau, second) => minutesDepuisMinuit(premierCreneau.debut) - minutesDepuisMinuit(second.debut)
    )
  );
}

/** Les niveaux qui font l'activité de la classe de ce rang (les autres ont la leur). @param {Date} date @param {number} rang */
const niveauxDuCreneau = (date, rang) =>
  niveauxClasse().filter(niveau =>
    creneauxDuNiveau(date, niveau).some(creneau => creneau.partage && creneau.rang === rang)
  );

/** La place d'un niveau qui suit la classe : son créneau du même rang, sinon celui qui se passe pendant ce temps ; décalé
 *  comme son horaire l'est de celui de la classe. null : rien n'est prévu pour lui.
 *  @param {CreneauDeNiveau[]} piste @param {PlaceDansLePlan} classe @param {ActiviteDuJour[]} plan @param {Date} date
 *  @returns {?PlaceDansLePlan} */
function placeAvecLaClasse(piste, { i, debut }, plan, date) {
  const prevu = plan[i];
  if (!prevu) return { i: piste.length, debut: null };
  /** @param {CreneauDeNiveau} creneau */
  const debutDe = creneau =>
    debut &&
    new Date(debut.getTime() + (minutesDepuisMinuit(creneau.debut) - minutesDepuisMinuit(prevu.debut)) * 60000);
  const duCreneau = piste.flatMap((creneau, place) => (creneau.rang === i ? [place] : [])),
    commences = duCreneau.filter(place => debut && /** @type {Date} */ (debutDe(piste[place])) <= date),
    k =
      commences.at(-1) ?? duCreneau[0] ?? piste.findIndex(creneau => creneau.rang > i && seChevauchent(creneau, prevu));
  return k < 0 ? null : { i: k, debut: debutDe(piste[k]) };
}

/** Où en est chaque niveau, dans l'ordre de la classe.
 *  @param {PointeursDuJour} suivi le déroulé du jour @param {PlaceDansLePlan} classe la place du premier niveau dans le fil
 *  principal @param {ActiviteDuJour[]} plan ce fil @param {Date} date le jour, à l'heure où l'on regarde
 *  @returns {PlaceDUnNiveau[]} */
function placesDesNiveaux(suivi, classe, plan, date) {
  const places = niveauxClasse().map((niveau, rangDuNiveau) => {
    const piste = creneauxDuNiveau(date, niveau),
      sien = rangDuNiveau ? suivi.enCoursParNiveau?.[niveau] : suivi.enCours,
      place = rangDuNiveau
        ? placeDuPointeur(sien, piste, date) || placeAvecLaClasse(piste, classe, plan, date)
        : classe,
      k = place ? place.i : -1,
      creneau = piste[k] || null,
      fini = k >= piste.length;
    return {
      niveau,
      piste,
      k,
      creneau,
      rang: fini ? plan.length : (creneau?.rang ?? classe.i),
      depuis: place?.debut ?? null,
      fini,
      seul: !!sien?.seul,
      attend: /** @type {string[]} */ ([]),
    };
  });
  for (const place of places)
    if (place.creneau?.commun && !place.seul)
      place.attend = places.filter(autre => autre.creneau && autre.rang < place.rang).map(autre => autre.niveau);
  return places;
}

/** Le niveau le moins avancé : la classe en est à son créneau. @param {PlaceDUnNiveau[]} places @returns {PlaceDUnNiveau} */
const leMoinsAvance = places => places.reduce((dernier, place) => (place.rang < dernier.rang ? place : dernier));

/** Les niveaux ne sont pas au même créneau de la classe. @param {PlaceDUnNiveau[]|undefined} places */
const sontDecales = places => !!places?.some(place => place.rang !== places[0].rang);

/** L'état de la journée vu par un niveau : le créneau de la classe où il en est, et depuis quand ; le même tant que les niveaux
 *  avancent ensemble ; null : il attend les autres, ou il a fini sa journée.
 *  @param {import("./deroule.js").EtatDeLaJournee} etat @param {string} niveau
 *  @returns {?import("./deroule.js").EtatDeLaJournee} */
function etatPourLeNiveau(etat, niveau) {
  const place = etat.niveaux?.find(autre => autre.niveau === niveau);
  if (!place) return etat;
  if (!place.creneau || place.attend.length) return null;
  return { ...etat, i: place.creneau.rang, debut: place.depuis };
}

/** Un créneau d'un niveau, comme une activité : « CE1 : Dictée et Grammaire » ; sans le niveau quand toute la classe le fait.
 *  @param {CreneauDeNiveau} creneau @returns {ActiviteDuJour} */
const enActivite = ({ niveau, commun, titre, debut, fin, activites }) => ({
  ...activites[0],
  titre: commun ? titre : `${niveau} : ${titre}`,
  debut,
  fin,
});

/** L'activité en cours, celle dont on parle hors de la carte (barre de menus, assistant, minuteur) : quand les niveaux sont
 *  décalés, celle du niveau le moins avancé, nommé devant.
 *  @param {{plan: ActiviteDuJour[], i: number, niveaux?: PlaceDUnNiveau[]}} etat etatJournee, pendant la classe
 *  @returns {ActiviteDuJour} */
function activiteDuMoment({ plan, i, niveaux }) {
  const place = niveaux && sontDecales(niveaux) ? leMoinsAvance(niveaux) : null;
  return place?.creneau ? enActivite(place.creneau) : plan[i];
}

/** L'activité qui suit activiteDuMoment : celle de la classe, ou celle du niveau le moins avancé ; aucune en fin de journée.
 *  @param {{plan: ActiviteDuJour[], i: number, niveaux?: PlaceDUnNiveau[]}} etat @returns {ActiviteDuJour|undefined} */
function activiteQuiSuit({ plan, i, niveaux }) {
  if (!niveaux || !sontDecales(niveaux)) return plan[i + 1];
  const { piste, k } = leMoinsAvance(niveaux);
  return piste[k + 1] && enActivite(piste[k + 1]);
}

export {
  enumerer,
  titreDesActivites,
  creneauxDuNiveau,
  niveauxDuCreneau,
  placesDesNiveaux,
  leMoinsAvance,
  sontDecales,
  etatPourLeNiveau,
  activiteDuMoment,
  activiteQuiSuit,
};
