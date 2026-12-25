/* Les gestes d'un seul niveau d'un cours double ou triple (partie de Deroule) : valider son créneau, revenir au précédent,
   commencer une activité commune sans attendre les autres, noter une de ses activités. Et ce qui les relie à la classe :
   séparer les niveaux avant que l'un d'eux avance, les réunir quand ils se retrouvent.
   Couche : fonctions (journee/). Partie de Deroule (deroule.js), ajoutée par Deroule.declarerPartie ; emploie l'avance de
     chaque niveau (avance-par-niveau.js), le bilan par niveau (bilan-par-niveau.js) et le pointeur (pointeur.js).
   Données : écrit le déroulé du jour par Deroule.modifier (seul point d'écriture : Deroule.enregistrer) : enCours pour le
     premier niveau, enCoursParNiveau pour les autres.
   Accroches : aucune.
   Pourquoi ainsi : tant que la classe avance ensemble, elle n'a qu'un pointeur et rien ne change. Au premier niveau qui
     part seul, chacun reçoit le sien ; quand tous arrivent à la même activité commune, il n'en reste de nouveau qu'un. */
import { toast } from "../coeur/messages.js";
import { maintenant } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { niveauxDuCreneau, placesDesNiveaux } from "./avance-par-niveau.js";
import {
  activitesDuNiveau,
  estNoteParLeNiveau,
  noterLActivite,
  noterPourLeNiveau,
  statutDe,
} from "./bilan-par-niveau.js";
import { Deroule, etatJournee } from "./deroule.js";
import { placeDuPointeur, pointeurSur } from "./pointeur.js";
import { compteCommeFait } from "./statuts-du-bilan.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").SuiviDuJour} SuiviDuJour */
/** @typedef {import("./pointeur.js").PointeurDuDeroule} PointeurDuDeroule */
/** @typedef {import("./avance-par-niveau.js").PlaceDUnNiveau} PlaceDUnNiveau */
/** @typedef {import("./bilan-par-niveau.js").ActiviteANoter} ActiviteANoter */

/** Le pointeur d'un niveau : celui de la classe pour le premier. @param {SuiviDuJour} suivi @param {string} niveau
 *  @returns {?PointeurDuDeroule|undefined} */
const pointeurDuNiveau = (suivi, niveau) =>
  niveau === niveauxClasse()[0] ? suivi.enCours : suivi.enCoursParNiveau?.[niveau];

/** Donne son pointeur à un niveau. @param {SuiviDuJour} suivi @param {string} niveau @param {PointeurDuDeroule} pointeur */
function poserLePointeur(suivi, niveau, pointeur) {
  if (niveau === niveauxClasse()[0]) suivi.enCours = pointeur;
  else suivi.enCoursParNiveau = { ...suivi.enCoursParNiveau, [niveau]: pointeur };
}

/** Où en est chaque niveau d'après un déroulé qu'on est en train de changer. @param {SuiviDuJour} suivi
 *  @param {ActiviteDuJour[]} plan @returns {PlaceDUnNiveau[]} */
function placesDuSuivi(suivi, plan) {
  const moment = maintenant(),
    { i, debut } = etatJournee(moment),
    classe = placeDuPointeur(suivi.enCours, plan, moment) || { i: i ?? plan.length, debut: debut ?? null };
  return placesDesNiveaux(suivi, classe, plan, moment);
}

/** Le pas qu'un niveau vient de faire, pour y revenir ; quand il a retrouvé les autres, la classe l'a gardé pour lui.
 *  @param {SuiviDuJour} suivi @param {string} niveau @returns {?PointeurDuDeroule|undefined} */
const dernierPas = (suivi, niveau) =>
  suivi.enCours?.avant?.niveau === niveau ? suivi.enCours.avant : pointeurDuNiveau(suivi, niveau)?.avant;

/** Le niveau qui a avancé seul le dernier ; null : la classe avance ensemble. @param {SuiviDuJour} suivi @returns {?string} */
function dernierNiveauParti(suivi) {
  if (suivi.enCours?.avant?.niveau) return suivi.enCours.avant.niveau;
  if (!suivi.enCoursParNiveau) return null;
  const partis = niveauxClasse()
    .map(niveau => ({ niveau, pointeur: pointeurDuNiveau(suivi, niveau) }))
    .filter(({ pointeur }) => pointeur?.avant)
    .sort((premier, second) => (premier.pointeur?.depuis || "").localeCompare(second.pointeur?.depuis || ""));
  return partis.at(-1)?.niveau ?? null;
}

/** SÉPARER : chaque niveau reçoit son pointeur, là où il en est ; l'un d'eux peut alors avancer sans les autres.
 *  @param {SuiviDuJour} suivi @param {PlaceDUnNiveau[]} places */
function separer(suivi, places) {
  const moment = maintenant();
  // le pas gardé pour revenir en arrière était celui de toute la classe : le premier niveau n'y revient pas seul
  if (!suivi.enCoursParNiveau) delete suivi.enCours?.avant;
  for (const { niveau, piste, k, depuis } of places)
    if (k >= 0 && !pointeurDuNiveau(suivi, niveau))
      poserLePointeur(suivi, niveau, pointeurSur(piste, k, depuis && depuis < moment ? depuis : moment));
  delete suivi.force;
  delete suivi.i;
  delete suivi.debut;
}

/** RÉUNIR : tous les niveaux sont à la même activité commune, ou ont fini leur journée : la classe n'a plus qu'un pointeur.
 *  L'activité a commencé quand le premier l'a commencée sans attendre, sinon quand le dernier arrive.
 *  @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {string} dernierArrive le niveau qui vient d'avancer :
 *  « Précédente » le ramène d'abord, lui seul */
function reunir(suivi, plan, dernierArrive) {
  const places = placesDuSuivi(suivi, plan),
    { rang } = places[0],
    tousFinis = places.every(place => place.fini);
  if (!tousFinis && !places.every(place => place.creneau?.commun && place.rang === rang)) return;
  const partisSeuls = places.filter(place => place.seul),
    debuts = (partisSeuls.length ? partisSeuls : places).flatMap(({ depuis }) => (depuis ? [depuis.getTime()] : [])),
    depuis = partisSeuls.length ? Math.min(...debuts) : Math.max(...debuts),
    avant = pointeurDuNiveau(suivi, dernierArrive)?.avant;
  suivi.enCours = {
    ...pointeurSur(plan, tousFinis ? plan.length : rang, Number.isFinite(depuis) ? new Date(depuis) : maintenant()),
    ...(avant ? { avant: { ...avant, niveau: dernierArrive } } : {}),
  };
  delete suivi.enCoursParNiveau;
}

/** Un niveau, déjà séparé des autres, note son créneau et passe au suivant qu'il n'a pas encore noté.
 *  @param {SuiviDuJour} suivi @param {PlaceDUnNiveau} place @param {?string} statut null : sans rien noter */
function avancerLeNiveau(suivi, { niveau, piste, k }, statut) {
  if (statut && piste[k].type !== "pause") suivi.journal = noterPourLeNiveau(suivi, maintenant(), piste[k], statut);
  let suivant = k + 1;
  while (piste[suivant] && piste[suivant].type !== "pause" && estNoteParLeNiveau(suivi.journal, piste[suivant]))
    suivant++;
  poserLePointeur(suivi, niveau, pointeurSur(piste, suivant, maintenant(), pointeurDuNiveau(suivi, niveau)));
}

/** Des niveaux passent chacun à leur créneau suivant ; les autres restent où ils en sont.
 *  @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {PlaceDUnNiveau[]} places tous les niveaux
 *  @param {PlaceDUnNiveau[]} partants ceux qui avancent, au moins un @param {?string} statut null : sans rien noter */
function avancerLesNiveaux(suivi, plan, places, partants, statut) {
  suivi.journal ||= [];
  separer(suivi, places);
  for (const place of partants) avancerLeNiveau(suivi, place, statut);
  reunir(suivi, plan, partants[partants.length - 1].niveau);
}

/** Un niveau reprend un de ses créneaux, avec son heure de début s'il vient de le valider ; ce créneau n'est plus noté fait.
 *  @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {string} niveau @param {number} k son rang dans la piste
 *  de ce niveau */
function reprendreLeCreneau(suivi, plan, niveau, k) {
  const places = placesDuSuivi(suivi, plan),
    piste = places.find(place => place.niveau === niveau)?.piste;
  if (!piste?.[k]) return;
  const avant = dernierPas(suivi, niveau),
    activites = activitesDuNiveau(piste[k]);
  separer(suivi, places);
  for (const activite of activites) {
    if (compteCommeFait(statutDe(suivi.journal, activite)))
      suivi.journal = noterLActivite(suivi.journal, maintenant(), activite, null);
  }
  const memeCreneau = avant && !avant.fin && placeDuPointeur(avant, piste)?.i === k,
    depuis = memeCreneau && avant.depuis ? new Date(avant.depuis) : maintenant();
  poserLePointeur(suivi, niveau, pointeurSur(piste, k, depuis));
  reunir(suivi, plan, niveau);
}

/** Un niveau revient à son créneau précédent (les pauses ne se reprennent pas). @param {SuiviDuJour} suivi
 *  @param {ActiviteDuJour[]} plan @param {string} niveau */
function reculerLeNiveau(suivi, plan, niveau) {
  const place = placesDuSuivi(suivi, plan).find(autre => autre.niveau === niveau);
  if (!place) return;
  let k = place.k - 1;
  while (k >= 0 && place.piste[k].type === "pause") k--;
  if (k >= 0) reprendreLeCreneau(suivi, plan, niveau, k);
}

/** Après un statut donné hors de la carte : le niveau qui en est là passe à la suite ; le statut retiré, celui qui vient de
 *  valider ces activités y revient. @param {SuiviDuJour} suivi @param {import("./deroule.js").EtatDeLaJournee} etat
 *  @param {string[]} niveaux ceux qui les font @param {ActiviteANoter[]} activites @param {?string} statut */
function suivreLeStatut(suivi, etat, niveaux, activites, statut) {
  if (etat.type === "off") return;
  const places = placesDuSuivi(suivi, etat.plan);
  /** @param {PlaceDUnNiveau} place @param {number} k */
  const yEstEn = ({ niveau, piste }, k) =>
    niveaux.includes(niveau) &&
    !!piste[k]?.activites.some(autre =>
      activites.some(({ creneau }) => autre.id === creneau.id && autre.titre === creneau.titre)
    );
  const arrives = places.filter(
    place => statut && yEstEn(place, place.k) && estNoteParLeNiveau(suivi.journal, place.piste[place.k])
  );
  if (arrives.length) avancerLesNiveaux(suivi, etat.plan, places, arrives, null);
  const partis = places.filter(place => {
    const avant = dernierPas(suivi, place.niveau);
    return !statut && !!avant && !avant.fin && yEstEn(place, placeDuPointeur(avant, place.piste)?.i ?? -1);
  });
  for (const { niveau } of partis) reculerLeNiveau(suivi, etat.plan, niveau);
}

/** Pendant la classe, la place d'un niveau et de quoi la changer ; null : rien à faire. @param {string} niveau */
function placeAChanger(niveau) {
  const etat = etatJournee();
  if (etat.type !== "cours") return null;
  if (etat.apercu) return void toast("Aperçu : rien n'est noté. Quittez l'aperçu pour revenir à la vraie journée.");
  const places = Deroule.places(etat),
    place = places.find(autre => autre.niveau === niveau);
  return place?.creneau ? { etat, places, place, creneau: place.creneau } : null;
}

/** Les gestes d'un niveau (membres de Deroule). */
const GESTES_PAR_NIVEAU = {
  /** « Valider CP » : ce niveau note son créneau (une fois pour toutes les activités qu'il y enchaîne) et passe au suivant ;
   *  les autres restent où ils en sont. @param {string} niveau @param {string} [statut] */
  validerNiveau(niveau, statut = "fait") {
    const trouve = placeAChanger(niveau);
    if (!trouve || trouve.place.attend.length) return;
    const { etat, places, place } = trouve;
    Deroule.modifier(suivi => avancerLesNiveaux(suivi, etat.plan, places, [place], statut));
  },
  /** « Précédente » dans la colonne d'un niveau. @param {string} niveau */
  precedenteDuNiveau(niveau) {
    const trouve = placeAChanger(niveau);
    if (trouve) return Deroule.modifier(suivi => reculerLeNiveau(suivi, trouve.etat.plan, niveau));
    // ce niveau a fini sa journée, pas encore les autres
    const { type, apercu, plan } = etatJournee();
    if (type === "cours" && !apercu) Deroule.modifier(suivi => reculerLeNiveau(suivi, plan, niveau));
  },
  /** « Commencer sans attendre » : ce niveau commence l'activité commune où il attendait les autres. @param {string} niveau */
  commencerSansAttendre(niveau) {
    const trouve = placeAChanger(niveau);
    if (!trouve?.place.attend.length || trouve.creneau.type === "pause") return;
    const { places, place } = trouve;
    Deroule.modifier(suivi => {
      separer(suivi, places);
      const { avant } = pointeurDuNiveau(suivi, niveau) || {};
      poserLePointeur(suivi, niveau, {
        ...pointeurSur(place.piste, place.k, maintenant()),
        seul: true,
        ...(avant ? { avant } : {}),
      });
    });
  },
  /** Le statut d'une activité du bilan d'aujourd'hui (activitesANoter), à son niveau seulement : le niveau qui en est là
   *  passe à la suite ; retiré, le niveau qui vient de la valider y revient.
   *  @param {ActiviteANoter} activite @param {?string} statut */
  statutDUneActivite(activite, statut) {
    const { creneau, rang } = activite,
      concernes = creneau.niveau ? [creneau.niveau] : niveauxDuCreneau(maintenant(), rang),
      etat = etatJournee();
    if (concernes.length === niveauxClasse().length)
      return /** @type {import("./gestes-du-deroule.js").DerouleAvecGestes} */ (Deroule).statut(rang, creneau, statut);
    Deroule.modifier(suivi => {
      suivi.journal = noterLActivite(suivi.journal, maintenant(), activite, statut);
      suivreLeStatut(suivi, etat, concernes, [activite], statut);
    });
  },
  /** Le statut de tout un créneau d'un niveau, donné depuis la Journée : une fois pour les activités qu'il y enchaîne.
   *  @param {import("./avance-par-niveau.js").CreneauDeNiveau} creneau @param {?string} statut null : ne plus le noter */
  statutDuCreneauDUnNiveau(creneau, statut) {
    const etat = etatJournee();
    if (etat.apercu) return;
    Deroule.modifier(suivi => {
      suivi.journal = noterPourLeNiveau(suivi, maintenant(), creneau, statut);
      suivreLeStatut(suivi, etat, [creneau.niveau], activitesDuNiveau(creneau), statut);
    });
  },
  /** « C'est l'activité en cours », pour un seul niveau : il va à ce créneau ; les autres restent où ils en sont.
   *  @param {import("./avance-par-niveau.js").CreneauDeNiveau} creneau */
  allerAuCreneauDUnNiveau({ niveau, debut }) {
    const etat = etatJournee();
    if (etat.apercu || !["cours", "apres"].includes(etat.type)) return;
    Deroule.modifier(suivi => {
      const piste = placesDuSuivi(suivi, etat.plan).find(place => place.niveau === niveau)?.piste ?? [];
      reprendreLeCreneau(
        suivi,
        etat.plan,
        niveau,
        piste.findIndex(autre => autre.debut === debut)
      );
    });
  },
};

Deroule.declarerPartie(GESTES_PAR_NIVEAU);

/** @typedef {typeof GESTES_PAR_NIVEAU} GestesParNiveau */

export { dernierNiveauParti, avancerLesNiveaux, reculerLeNiveau };
