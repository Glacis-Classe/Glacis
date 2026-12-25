/* Le déroulé de la journée : où en est-on (etatJournee), l'activité en cours que l'enseignant valide (Deroule), l'aperçu
   d'un autre jour (Apercu).
   Couche : fonctions (journee/), le modèle de la journée. Emploie le plan du jour (edt-modele.js), le pointeur
     (pointeur.js), l'avance de chaque niveau (avance-par-niveau.js), le bilan (bilan-du-jour.js, bilan-par-niveau.js), le
     jour de l'élève (eleves/ : jour, ecrireJour), le calendrier, le minuteur (libellés automatiques) et le socle (le mode remplaçant :
     ModeRemplacant). L'écran de la journée (rendu.js), le bilan de Préparer (preparer/apres-classe.js), le rapport de
     la semaine et le mode remplaçant s'y inscrivent (EcranJournee) ; ce module ne les importe pas.
   Données : écrit la section « deroule » des fichiers du jour (suivi/AAAA-MM-JJ.json, par ecrireJour : Deroule.enregistrer,
     seul point d'écriture) ; lit les autres jours par leur fichier.
   Accroches : aucune ; appelle les inscrits d'EcranJournee (rendre, oublier, oublierBilan, apresFin).
   Pourquoi ainsi : le déroulé faisait redessiner la journée et le bilan en les important, et ils l'importaient aussi ; l'écran s'inscrit désormais, comme les vues auprès du socle.
     Les gestes de l'enseignant (valider, passer, reprendre…) sont une partie de Deroule écrite dans gestes-du-deroule.js
     (Deroule.declarerPartie, décembre 2026) : on les appelle toujours par Deroule. */
import { ajouterJours, memeJour } from "../calendrier/calendrier.js";
import { toast } from "../coeur/messages.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { maintenant, minutesDepuisMinuit } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { ecrireJour, jour } from "../eleves/eleves-et-appel.js";
import { leMoinsAvance, placesDesNiveaux } from "./avance-par-niveau.js";
import { avecLeStatut, entreeBilan } from "./bilan-du-jour.js";
import { creneauEstNote, statutDuCreneau } from "./bilan-par-niveau.js";
import { creneaux, prochainJourDeClasse } from "./edt-modele.js";
import { aLHeure, placeDuPointeur, pointeurSur } from "./pointeur.js";
import { Minuteur } from "../outils/minuteur.js";

/* ---------- Déroulé de la journée : L'ENSEIGNANT VALIDE chaque activité ----------
   Stocké dans suivi/AAAA-MM-JJ.json : deroule = { cur, journal[] } (les anciens champs i, debut et force sont ignorés).
   cur, le POINTEUR, est l'activité en cours : {i, id?, titre, depuis, ancre?, avant?}, ou {fin:true, depuis, avant?}.
   · Il est posé à la première observation de la journée commencée (Deroule.ancrer, à chaque tour de boucle) sur l'activité
     que l'horaire indique, avec son heure de début. Avant cela (et pour un autre jour), l'horaire décide, comme avant.
   · Ensuite SEULE une validation le fait avancer : « Valider » (carte « En ce moment », touche Page suivante, assistant),
     la case de l'activité en cours cochée dans la journée, son statut choisi dans le bilan, « Tout est fait jusqu'ici ».
     Valider note l'activité faite (ce choix remplace le statut qu'elle avait) et passe à la suivante ; depuis = l'heure
     de la validation (le temps prévu en part).
   · Les pauses n'ont rien à valider : le pointeur posé sur une pause passe tout seul à l'activité suivante à la fin de la
     pause (elle commence alors à la fin de la pause) ; « Suivante » pendant une pause commence l'activité tout de suite.
   · « Précédente » et « C'est l'activité en cours » posent le pointeur à la main ; une activité reprise n'est plus notée faite.
     Décocher l'activité qu'on vient de valider (cur.avant) y revient, avec son heure de début.
   · Cours double ou triple : chaque niveau valide son créneau et avance à son rythme (gestes-par-niveau.js) ; la classe en
     est alors au créneau du niveau le moins avancé. Un geste de toute la classe (« Tout valider », reprendre une activité,
     « Tout est fait jusqu'ici ») les remet ensemble.
   · La journée est finie quand la dernière activité est validée, ou FIN_GRACE minutes après la fin prévue de la journée.
   L'horaire de l'emploi du temps reste une indication : temps prévu, avance ou retard, proposition de l'assistant
   (action « valider », après le délai de prefs.transition.delai minutes au-delà du temps prévu). */
const FIN_GRACE = 15;
/** @typedef {import("./bilan-du-jour.js").EntreeDuJournal} EntreeDuJournal */
/** @typedef {import("./pointeur.js").PointeurDuDeroule} PointeurDuDeroule */
/** @typedef {import("./avance-par-niveau.js").PlaceDUnNiveau} PlaceDUnNiveau */
/** Le déroulé d'un jour (section « deroule » du fichier du jour), tel que Deroule.modifier le donne à changer : le
 *  bilan (journal), le pointeur de la classe (enCours) et, quand les niveaux d'un cours double n'avancent plus ensemble,
 *  celui de chaque autre niveau (avance-par-niveau.js) ; les anciens champs i, debut, force sont retirés à la première écriture.
 *  @typedef {{journal: EntreeDuJournal[], enCours?: PointeurDuDeroule | null,
 *    enCoursParNiveau?: Object<string, PointeurDuDeroule>, i?: number, debut?: string | null, force?: boolean,
 *    etapes?: import("./etapes-cochees.js").EtapesDuJour,
 *    presences?: import("./etapes-cochees.js").PresencesDuJour}} SuiviDuJour */
/** @typedef {import("./gestes-du-deroule.js").DerouleAvecGestes} DerouleAvecGestes */
/** L'ÉCRAN DE LA JOURNÉE ET LE BILAN DE PRÉPARER s'inscrivent ici (ce module n'importe ni rendu.js ni l'écran « Après
 *  la classe », qui l'importent) : le déroulé, l'aperçu et le cahier journal les font
   redessiner sans les connaître. rendu.js déclare rendre et oublier, Préparer (preparer/apres-classe.js) oublierBilan ;
   rapport.js et le mode remplaçant déclarent ce qui suit chaque geste une fois la journée finie (declarerFin). Dans la
   page construite, tous sont inscrits avant le premier geste. */
const EcranJournee = {
  /** Redessiner la journée (force : même si rien ne semble avoir changé). @type {?function(boolean=): void} */
  rendre: null,
  /** la redessiner en entier au prochain rendu @type {?function(): void} */
  oublier: null,
  /** le bilan du jour (Préparer › Le jour) se redessine en entier au prochain rendu @type {?function(): void} */
  oublierBilan: null,
  /** @type {Array<function(): void>} */
  apresFin: [],
  /** L'écran de la journée et le bilan s'inscrivent. @param {{rendre?: function(boolean): void, oublier?: function(): void, oublierBilan?: function(): void}} e */
  declarer(e) {
    for (const k of /** @type {const} */ (["rendre", "oublier", "oublierBilan"]))
      if (e[k]) /** @type {Record<string, unknown>} */ (this)[k] = e[k];
  },
  /** Ce qu'il faut faire après chaque geste du déroulé, une fois la journée finie (le rapport de la semaine, le message du
   *  remplaçant), dans l'ordre des inscriptions. @param {function(): void} fonction */
  declarerFin(fonction) {
    this.apresFin.push(fonction);
  },
};
/* pas d'ancrage du pointeur en aperçu, pendant une réinitialisation, dossier connu mais pas encore relié, ni quand
   Glacis est ouvert sur un autre poste */
function ancrageSuspendu() {
  return Apercu.date || Store.gele || (!Store.dir && Dossier.relie()) || Dossier.autrePoste();
}

/** Le déroulé d'aujourd'hui : l'activité en cours (le pointeur, ancrer, resoudre), les gestes de l'enseignant
 *  (valider, precedente, aller, passer, rattraper, horaire, statut, note : gestes-du-deroule.js, ajoutés par
 *  declarerPartie) et le seul point d'écriture de la section « deroule » (enregistrer). */
const Deroule = {
  /** Une partie de l'objet écrite dans un autre fichier (gestes-du-deroule.js : les gestes de l'enseignant) ajoute ses
   *  membres ; elle ne remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const [nom, membre] of Object.entries(partie)) {
      if (Object.hasOwn(this, nom))
        throw new Error(`Deroule.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[nom] = membre;
    }
  },
  /** en aperçu d'un autre jour (Apercu), rien n'est lu ni noté @returns {SuiviDuJour} */
  etat() {
    return Apercu.date
      ? { i: Apercu.i, debut: null, journal: [] }
      : jour().deroule || { i: 0, debut: null, journal: [] };
  },
  /** l'entrée du bilan d'aujourd'hui pour cette activité, de rang i (aucun : une activité propre à un niveau)
   *  @param {number|undefined} i @param {?ActiviteDuJour} [creneau] @param {SuiviDuJour} [date] le déroulé du jour */
  entree(i, creneau, date = Deroule.etat()) {
    return Apercu.date ? null : entreeBilan(date.journal, creneau || creneaux(maintenant())?.[i ?? -1], i);
  },
  /** Le statut d'aujourd'hui pour l'activité de rang i, tous niveaux réunis (aucun tant qu'un niveau ne l'a pas notée).
   *  @param {number} i @returns {string|undefined} */
  statutDuRang(i) {
    return Apercu.date ? undefined : statutDuCreneau(Deroule.etat().journal, maintenant(), i);
  },
  /** Le déroulé d'un jour (activité en cours, bilan) : seul point d'écriture de la section « deroule » des fichiers du
   *  jour ; le cahier journal (activité recalée après un changement du plan) et le bilan (preparer/apres-classe.js) y passent.
   *  @param {object} etatDeroule le déroulé complet @param {Date} date le jour (aujourd'hui par défaut ; un autre jour : déjà lu) */
  enregistrer(etatDeroule, date = maintenant()) {
    ecrireJour({ deroule: etatDeroule }, date);
  },
  /** Modifie le déroulé du jour puis l'enregistre. @param {function(SuiviDuJour): void} action */
  modifier(action) {
    const suivi = /** @type {SuiviDuJour} */ (structuredClone(jour().deroule) || { i: 0, debut: null, journal: [] });
    action(suivi);
    this.enregistrer(suivi);
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
    Minuteur.libellesAuto();
    if (etatJournee().type === "apres") EcranJournee.apresFin.forEach(fonction => fonction());
  },
  /** Écrit une ligne dans le journal du déroulé.
   *  @param {SuiviDuJour} suivi @param {number} i @param {ActiviteDuJour} creneau @param {?string} [statut]
   *  @param {Partial<EntreeDuJournal>} [extra] */
  noter(suivi, i, creneau, statut, extra = {}) {
    suivi.journal = avecLeStatut(suivi.journal, creneau, i, statut, extra);
  },
  /* ----- le pointeur ----- */
  /* où est le pointeur dans le plan du jour : {i, debut} (i = plan.length : journée finie), ou null s'il ne s'y retrouve plus
     (activité retirée du plan : l'horaire reprend la main, Deroule.ancrer repose le pointeur) */
  /** @param {?PointeurDuDeroule|undefined} courant @param {?ActiviteDuJour[]|undefined} plan @param {Date} [date]
   *  @returns {?{i: number, debut: ?Date}} */
  resoudre(courant, plan, date = maintenant()) {
    return placeDuPointeur(courant, plan, date);
  },
  /** Où en est chaque niveau de la classe. @param {EtatDeLaJournee} [etat] pendant la classe @returns {PlaceDUnNiveau[]} */
  places(etat = etatJournee()) {
    if (etat.niveaux) return etat.niveaux;
    if (etat.type !== "cours") return [];
    const moment = etat.apercu && etat.jour ? etat.jour : maintenant();
    return placesDesNiveaux(this.etat(), { i: etat.i, debut: etat.debut ?? null }, etat.plan, moment);
  },
  /* poser le pointeur de la classe sur le créneau k (k = plan.length : la journée est finie) ; l'ancien est gardé
     (enCours.avant) pour revenir en arrière en décochant l'activité validée par erreur ; « depuis » : heure de début,
     maintenant par défaut */
  /** @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {number} k @param {Date} [depuis] */
  pointer(suivi, plan, k, depuis = maintenant()) {
    suivi.enCours = pointeurSur(plan, k, depuis, suivi.enCours);
    delete suivi.enCoursParNiveau; // la classe avance ensemble : chaque niveau la suit de nouveau
    delete suivi.force;
    delete suivi.i;
    delete suivi.debut;
  },
  /* la première fois qu'on voit la journée commencée, le pointeur se pose sur l'activité de l'horaire (boucle de
     demarrage.js). Jamais en aperçu, ni pendant une réinitialisation, ni dossier connu mais pas encore relié (le jour lu
     plus tard ne doit pas être écrasé), ni quand Glacis est ouvert sur un autre poste (écritures automatiques suspendues) */
  ancrer() {
    if (ancrageSuspendu()) return false;
    const date = maintenant(),
      plan = creneaux(date);
    if (!plan?.length) return false;
    const courant = this.etat().enCours;
    if (courant && this.resoudre(courant, plan, date)) return false;
    const e = etatJournee(date);
    if (e.type !== "cours" || e.avant || e.apercu) return false;
    const creneau = plan[e.i],
      etatDeroule = /** @type {SuiviDuJour} */ ({ journal: [], ...structuredClone(jour().deroule || {}) });
    etatDeroule.enCours = {
      i: e.i,
      ...(creneau.id ? { id: creneau.id } : {}),
      titre: creneau.titre,
      depuis: (e.debut || date).toISOString(),
      ancre: true,
    };
    delete etatDeroule.force;
    delete etatDeroule.i;
    delete etatDeroule.debut;
    this.enregistrer(etatDeroule);
    return true;
  },
  /** la prochaine activité à faire après le créneau k : on saute celles qui ont déjà un statut à tous les niveaux (cochées
   *  d'avance) @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {number} k @returns {number} */
  apres(suivi, plan, k) {
    let n = k + 1;
    while (n < plan.length && creneauEstNote(suivi.journal, maintenant(), n)) n++;
    return n;
  },
};
/** aperçu d'un autre jour préparé, comme en classe (bouton « 👁 Autre jour ») : rien n'est enregistré */
const Apercu = {
  /** @type {?Date} */
  date: null,
  i: 0,
  depuis: 0,
  /** Ouvre l'aperçu du déroulé pour une date. @param {Date} date */
  ouvrir(date) {
    /** @type {?Date} */
    let jourMontre = new Date(date);
    if (!creneaux(jourMontre)?.length) jourMontre = prochainJourDeClasse(jourMontre);
    if (!jourMontre) return toast("Aucun jour de classe à montrer.", "warn");
    this.date = jourMontre;
    this.i = 0;
    this.depuis = Date.now();
    /** @type {function(): void} */ (EcranJournee.oublier)();
    if (vue === "journee") /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
    else afficherVue("journee");
  },
  /** Ferme l'aperçu du déroulé. */
  fermer() {
    this.date = null;
    /** @type {function(): void} */ (EcranJournee.oublier)();
    /** @type {function(): void} */ (EcranJournee.oublierBilan)();
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  },
  /** Passe au jour précédent ou suivant. @param {number} sens -1 ou +1 */
  changerJour(sens) {
    let jourVise = new Date(/** @type {Date} */ (this.date));
    for (let k = 0; k < 60; k++) {
      jourVise = ajouterJours(jourVise, sens);
      if (creneaux(jourVise)?.length) break;
    }
    this.date = jourVise;
    this.i = 0;
    /** @type {function(): void} */ (EcranJournee.oublier)();
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  },
  /** Va directement à une activité. @param {number} i */
  aller(i) {
    const n = creneaux(/** @type {Date} */ (this.date))?.length || 1;
    this.i = Math.max(0, Math.min(i, n - 1));
    /** @type {function(): void} */ (EcranJournee.oublier)();
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  },
  /** Lance une action sur l'activité. @param {string} nom @param {unknown[]} argument ceux du geste (le rang visé) */
  action(nom, argument) {
    const plan = creneaux(/** @type {Date} */ (this.date)) || [];
    if (nom === "suivante" || nom === "passer") {
      if (this.i + 1 >= plan.length) return toast("C'est la dernière activité de cette journée (aperçu).");
      return this.aller(this.i + 1);
    }
    if (nom === "precedente") return this.aller(this.i - 1);
    if (nom === "aller" || nom === "forcer") return this.aller(/** @type {number} */ (argument[0]));
    if (nom === "statut" || nom === "note")
      return toast("Aperçu : rien n'est noté. Quittez l'aperçu pour revenir à la vraie journée.");
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  },
};
/** aperçu d'un autre jour : il tient lieu de journée, mais s'arrête de lui-même au bout de 30 minutes (rend null alors,
   ou si ce jour n'a pas de plan)
 *  @returns {?EtatDeLaJournee} */
function etatDeLApercu() {
  if (Date.now() - Apercu.depuis > 30 * 60000) {
    Apercu.date = null;
    /** @type {function(): void} */ (EcranJournee.oublier)();
    return null;
  }
  const plan = creneaux(/** @type {Date} */ (Apercu.date));
  if (!plan?.length) return null;
  const i = Math.min(Apercu.i, plan.length - 1);
  return {
    type: "cours",
    plan,
    jour: Apercu.date,
    i,
    rangHoraire: i,
    debut: null,
    force: false,
    avant: false,
    apercu: true,
  };
}
/** journée finie : dernière activité validée par tous les niveaux, ou 15 min (FIN_GRACE) après la fin prévue, sauf pointeur
 *  posé après ce délai
 *  @param {number} i le rang de l'activité en cours @param {ActiviteDuJour[]} plan @param {SuiviDuJour} suivi
 *  @param {Date} date @returns {boolean} */
function journeeFinieAuPointeur(i, plan, suivi, date) {
  if (i >= plan.length) return true;
  const fin = Math.max(...plan.map(creneau => minutesDepuisMinuit(creneau.fin))) + FIN_GRACE,
    minutesDe = (/** @type {Date} */ moment) => moment.getHours() * 60 + moment.getMinutes(),
    pointeurs = [suivi.enCours, ...Object.values(suivi.enCoursParNiveau || {})];
  if (minutesDe(date) < fin) return false;
  return !pointeurs.some(pointeur => {
    const depuis = pointeur?.depuis ? new Date(pointeur.depuis) : null;
    return !!depuis && memeJour(depuis, date) && minutesDe(depuis) >= fin;
  });
}
/** Une activité du plan d'un jour (emploi du temps type ou journée préparée) : son titre, sa matière (type), ses horaires
 *  « HH:MM » ; le reste (id, niveau, icône, contenu, détail, lieu, documents joints…) selon ce qu'on y a mis.
 *  @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** Où en est la journée (ce que rend etatJournee) : type « off » (pas de classe ce jour), « cours » ou « apres » (journée
 *  finie) ; jour, le jour montré (hors classe : le prochain jour de classe). Pendant et après la classe : sl, le plan du
 *  jour ; ih, l'activité de l'horaire. En cours : i, l'activité en cours ; debut, l'heure où elle a commencé (null si elle
 *  n'a pas commencé) ; force, avant, apercu, pointeur : voir etatJournee ; niveaux : la place de chaque niveau, seulement
 *  quand ils n'avancent plus ensemble (sinon : Deroule.places). Après : demain, le prochain jour de classe.
 *  Hors classe, sl, i et ih manquent : lire type d'abord.
 *  @typedef {{type: string, plan: ActiviteDuJour[], i: number, rangHoraire: number, jour: ?Date, debut?: ?Date, force?: boolean,
 *  avant?: boolean, apercu?: boolean, pointeur?: boolean, niveaux?: PlaceDUnNiveau[], demain?: ?Date}} EtatDeLaJournee */
/** L'état de la journée d'après le POINTEUR de l'enseignant (activité validée) : il passe avant l'horaire, mais seulement pour
 *  aujourd'hui. Cours double : l'activité en cours est celle du niveau le moins avancé. null : pas de pointeur.
 *  @param {Date} date @param {ActiviteDuJour[]} plan @param {number} rangHoraire @returns {?EtatDeLaJournee} */
function etatAuPointeur(date, plan, rangHoraire) {
  const suivi = memeJour(date, maintenant()) ? Deroule.etat() : null,
    pointe = suivi ? Deroule.resoudre(suivi.enCours, plan, date) : null;
  if (!suivi || !pointe) return null;
  const niveaux = suivi.enCoursParNiveau ? placesDesNiveaux(suivi, pointe, plan, date) : null,
    dernier = niveaux ? leMoinsAvance(niveaux) : null,
    i = dernier ? dernier.rang : pointe.i;
  return {
    type: journeeFinieAuPointeur(i, plan, suivi, date) ? "apres" : "cours",
    plan,
    jour: date,
    i,
    rangHoraire,
    debut: dernier ? dernier.depuis : pointe.debut,
    force: i !== rangHoraire,
    avant: false,
    pointeur: true,
    ...(niveaux ? { niveaux } : {}),
  };
}
/** où en est la journée : hors classe (off), en cours (cours), finie (apres) ; sans date, un aperçu ouvert depuis moins de
   30 min montre son jour. Aujourd'hui, l'activité en cours est celle du POINTEUR (validations de l'enseignant,
   etatAuPointeur) ; sans pointeur (journée pas encore observée, autre jour), celle de l'horaire. ih : l'activité de
   l'horaire ; force : le pointeur n'est pas sur l'activité de l'horaire (en avance ou en retard) ; avant : la classe n'a pas commencé.
 *  @param {Date} [date] @returns {EtatDeLaJournee} */
function etatJournee(date) {
  if (Apercu.date && date === undefined) {
    const etat = etatDeLApercu();
    if (etat) return etat;
  }
  // journée réelle : le plan du jour et l'activité que l'horaire indique
  if (date === undefined) date = maintenant();
  const plan = creneaux(date);
  if (!plan || !plan.length) return /** @type {EtatDeLaJournee} */ ({ type: "off", jour: prochainJourDeClasse(date) });
  const minutes = date.getHours() * 60 + date.getMinutes();
  let indexCourant = plan.findIndex(creneau => minutes < minutesDepuisMinuit(creneau.fin));
  if (indexCourant < 0) indexCourant = plan.length;
  // après la classe, aucune activité n'est en cours : i manque (lire type d'abord, voir EtatDeLaJournee)
  const apres = () =>
    /** @type {EtatDeLaJournee} */ (
      /** @type {unknown} */ ({
        type: "apres",
        plan,
        jour: date,
        demain: prochainJourDeClasse(date),
        rangHoraire: indexCourant,
      })
    );
  const auPointeur = etatAuPointeur(date, plan, indexCourant);
  if (auPointeur) return auPointeur.type === "apres" ? apres() : auPointeur;
  // pas de pointeur : l'horaire décide seul de l'activité en cours
  if (indexCourant >= plan.length) return apres();
  const debut =
    minutes >= minutesDepuisMinuit(plan[indexCourant].debut) ? aLHeure(date, plan[indexCourant].debut) : null;
  return {
    type: "cours",
    plan,
    jour: date,
    i: indexCourant,
    rangHoraire: indexCourant,
    debut,
    force: false,
    avant: minutes < minutesDepuisMinuit(plan[0].debut),
  };
}
/** temps prévu, écoulé et restant pour l'activité en cours (en minutes)
 *  @param {{debut: string, fin: string}} creneau @param {Date|number|null} [debut] l'heure de départ de l'activité */
function tempsActivite(creneau, debut) {
  const prevu = minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut);
  if (!debut) return { prevu, ecoule: 0, reste: prevu };
  const ecoule = (maintenant().getTime() - /** @type {number} */ (debut)) / 60000; // une date se soustrait comme son nombre
  return { prevu, ecoule, reste: prevu - ecoule };
}
/** activité prévue à cette heure par l'emploi du temps (simple rappel)
 *  @param {ActiviteDuJour[]} plan @param {Date} [date] @returns {number} */
function indexHoraire(plan, date = maintenant()) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return plan.findIndex(
    creneau => minutes >= minutesDepuisMinuit(creneau.debut) && minutes < minutesDepuisMinuit(creneau.fin)
  );
}
/** La couleur d'un type d'activité : la variable CSS --c-<type> (rituel par défaut). @param {string} [type] @returns {string} */
const couleur = type => `var(--c-${type || "rituel"})`;

export { EcranJournee, Deroule, Apercu, etatJournee, tempsActivite, indexHoraire, couleur };
