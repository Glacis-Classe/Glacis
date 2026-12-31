/* Les gestes de l'enseignant sur le déroulé de la journée (partie de Deroule, deroule.js), pour toute la classe : valider
   l'activité en cours, commencer, passer, reprendre une activité, revenir à la précédente, « Tout est fait jusqu'ici »,
   revenir à l'horaire, cocher ou décocher une activité, y poser une note.
   Couche : fonctions (journee/). Partie de Deroule (deroule.js), ajoutée par Deroule.declarerPartie ; emploie l'aperçu
     d'un autre jour (Apercu), le plan du jour (edt-modele.js), le bilan de tous les niveaux (bilan-par-niveau.js), les
     gestes d'un seul niveau (gestes-par-niveau.js) et le socle (dialogues, code, mode remplaçant).
   Données : écrit le déroulé du jour par Deroule.modifier (seul point d'écriture : Deroule.enregistrer).
   Accroches : aucune.
   Pourquoi ainsi : les gestes forment un tout ; à part, ils gardent deroule.js sous les 400 lignes de code (décembre
     2026). Ils passent par les membres de deroule.js (Deroule.modifier, pointer, apres, resoudre, entree) ; on les
     appelle toujours par Deroule (Deroule.valider…), comme avant. Un cours double note d'un coup les activités de chaque
     niveau et remet les niveaux ensemble ; une classe à un niveau n'a que la sienne. */
import { Code } from "../coeur/code-protection.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { Dialogue } from "../coeur/dialogues.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { maintenant, minutesDepuisMinuit } from "../coeur/temps.js";
import { activiteDuMoment, creneauxDuNiveau, sontDecales } from "./avance-par-niveau.js";
import { entreeBilan, noterBilan } from "./bilan-du-jour.js";
import { activitesDuCreneau, activitesDuNiveau, noterLeCreneau, statutDe } from "./bilan-par-niveau.js";
import { Apercu, Deroule, EcranJournee, etatJournee } from "./deroule.js";
import { creneaux } from "./edt-modele.js";
import { avancerLesNiveaux, dernierNiveauParti, reculerLeNiveau } from "./gestes-par-niveau.js";
import { aLHeure } from "./pointeur.js";
import { compteCommeFait } from "./statuts-du-bilan.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").SuiviDuJour} SuiviDuJour */
/** @typedef {import("./avance-par-niveau.js").PlaceDUnNiveau} PlaceDUnNiveau */
/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** Une activité notée par « Valider », avec le statut qu'elle avait avant (pour annuler) ; i : son rang dans le fil
 *  principal, niveau : celui qui la fait, quand elle n'est pas pour toute la classe.
 *  @typedef {{id?: string, i?: number, niveau?: string, statutDAvant: ?string}} ActiviteNotee */

/** Où en est la journée (etatJournee, vue avec son type). @returns {EtatDeLaJournee} */
const etatDuJour = () => /** @type {EtatDeLaJournee} */ (etatJournee());

/** Ce qu'il faut pour annuler la validation d'un créneau : chaque activité notée et son statut d'avant.
 *  @param {EtatDeLaJournee} etat @param {PlaceDUnNiveau[]} retardataires les niveaux que ce geste fait avancer seuls
 *  (aucun : toute la classe) @returns {ActiviteNotee[]} */
function activitesNotees(etat, retardataires) {
  const { journal } = Deroule.etat(),
    activites = retardataires.length
      ? retardataires.flatMap(({ creneau }) => activitesDuNiveau(/** @type {CreneauDeNiveau} */ (creneau)))
      : activitesDuCreneau(maintenant(), etat.i);
  return activites.map(activite => ({
    ...(activite.creneau.id ? { id: activite.creneau.id } : {}),
    ...(activite.i === undefined ? {} : { i: activite.i }),
    ...(activite.creneau.niveau ? { niveau: activite.creneau.niveau } : {}),
    statutDAvant: statutDe(journal, activite) || null,
  }));
}

/** Les niveaux à faire avancer quand la classe valide alors qu'ils sont décalés : ceux qui sont au créneau le moins avancé.
 *  @param {EtatDeLaJournee} etat @returns {PlaceDUnNiveau[]} aucun : la classe avance ensemble */
const lesMoinsAvances = ({ niveaux, i }) =>
  niveaux && sontDecales(niveaux) ? niveaux.filter(place => place.creneau && place.rang === i) : [];

/** Le niveau le plus avancé quand ils sont décalés ; null : la classe est ensemble. @param {EtatDeLaJournee} etat
 *  @returns {?string} */
const niveauEnTete = ({ niveaux }) =>
  niveaux && sontDecales(niveaux)
    ? niveaux.reduce((premier, place) => (place.rang > premier.rang ? place : premier)).niveau
    : null;

const NOTES_DE_L_ENSEIGNANT = declarerEcranProtege("Notes de l'enseignant", { seulementUnGeste: true });

/** Les gestes de l'enseignant (membres de Deroule). */
const GESTES = {
  /** VALIDER l'activité en cours : notée faite (ou du statut demandé), puis la suivante ; pendant une pause : l'activité
   *  qui suit commence tout de suite. Ce choix remplace le statut qu'elle avait : une activité faite en partie, reprise
   *  puis validée, est faite. Quand les niveaux d'un cours double sont décalés, seuls les moins avancés passent à la suite.
   *  Rend l'activité, son rang, et ce qui a été noté avec son statut d'avant (pour annuler).
   *  @param {?string} [statut] null : passer sans rien noter (assistant en mode « Automatique ») */
  valider(statut = "fait") {
    if (Apercu.date) return Apercu.action("suivante", []);
    const etat = etatDuJour();
    if (etat.type !== "cours" || etat.apercu) return null;
    const plan = etat.plan,
      activite = activiteDuMoment(etat),
      retardataires = lesMoinsAvances(etat),
      notees = statut ? activitesNotees(etat, retardataires) : [];
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal ||= [];
      if (retardataires.length) return avancerLesNiveaux(suivi, plan, Deroule.places(etat), retardataires, statut);
      if (statut) suivi.journal = noterLeCreneau(suivi.journal, maintenant(), etat.i, statut);
      Deroule.pointer(suivi, plan, Deroule.apres(suivi, plan, etat.i));
    });
    return { activite, i: etat.i, notees };
  },
  /** Valide l'activité en cours (ancien nom de valider). */
  suivante() {
    return this.valider();
  },
  /* avant la classe : commencer la première activité tout de suite */
  demarrer() {
    if (Apercu.date) return Apercu.action("demarrer", []);
    const etat = etatDuJour();
    if (etat.type !== "cours" || !etat.avant) return /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => Deroule.pointer(suivi, etat.plan, etat.i));
  },
  /** Passe à l'activité suivante. */
  passer() {
    if (Apercu.date) return Apercu.action("passer", []);
    if (etatDuJour().type === "cours") this.valider("passe");
  },
  /* reprendre l'activité i avec toute la classe : le pointeur y revient (avec son heure de début si on vient de la
     valider) ; elle n'est plus notée faite (ni à revoir) ; faite en partie ou pas faite, elle le reste jusqu'au prochain choix */
  /** @param {number} i le rang de l'activité @param {?Date} [depuis] son heure de début (sinon : retour ou maintenant) */
  reprendre(i, depuis) {
    const plan = creneaux(maintenant());
    if (!plan?.[i]) return;
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      const avant = suivi.enCours?.avant,
        retour = avant && !avant.fin && !avant.niveau && Deroule.resoudre(avant, plan)?.i === i;
      suivi.journal = noterLeCreneau(suivi.journal, maintenant(), i, null, compteCommeFait);
      Deroule.pointer(suivi, plan, i, depuis || (retour && avant.depuis ? new Date(avant.depuis) : maintenant()));
    });
  },
  /** Revient à l'activité précédente ; quand un niveau d'un cours double vient d'avancer seul, c'est lui qui y revient. */
  precedente() {
    if (Apercu.date) return Apercu.action("precedente", []);
    const etat = etatDuJour(),
      plan = etat.plan;
    if (!plan?.length || !["cours", "apres"].includes(etat.type)) return;
    const niveau = dernierNiveauParti(Deroule.etat()) ?? niveauEnTete(etat);
    if (niveau) return Deroule.modifier(suivi => reculerLeNiveau(suivi, plan, niveau));
    let k = (etat.type === "apres" ? plan.length : etat.i) - 1;
    while (k >= 0 && plan[k].type === "pause") k--;
    if (k >= 0) this.reprendre(k);
  },
  /** Va à l'activité i. @param {number} i */
  aller(i) {
    if (Apercu.date) return Apercu.action("aller", [i]);
    this.reprendre(i);
  },
  /** Va à l'activité i (ancien nom de aller). @param {number} i */
  forcer(i) {
    this.aller(i);
  },
  /* « Tout est fait jusqu'ici » : les activités de l'activité en cours jusqu'à celle de l'horaire sont notées faites (sauf
     statut déjà donné), le pointeur rejoint l'horaire, à l'heure prévue de son activité */
  rattraper() {
    if (Apercu.date) return Apercu.action("horaire", []);
    const etat = etatDuJour();
    if (etat.type !== "cours" || etat.apercu || etat.rangHoraire <= etat.i) return null;
    const { plan, rangHoraire } = etat,
      moment = maintenant(),
      /** @type {Array<string|number>} */
      notees = [];
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal ||= [];
      for (let k = etat.i; k < rangHoraire && k < plan.length; k++) {
        const avant = suivi.journal;
        suivi.journal = noterLeCreneau(avant, moment, k, "fait", statut => !statut);
        if (suivi.journal !== avant) notees.push(plan[k].id || k);
      }
      Deroule.pointer(
        suivi,
        plan,
        rangHoraire,
        rangHoraire < plan.length &&
          minutesDepuisMinuit(plan[rangHoraire].debut) <= moment.getHours() * 60 + moment.getMinutes()
          ? aLHeure(moment, plan[rangHoraire].debut)
          : moment
      );
    });
    return notees;
  },
  /* revenir à l'activité de l'horaire : en retard, « Tout est fait jusqu'ici » ; en avance, on reprend l'activité prévue */
  horaire() {
    if (Apercu.date) return Apercu.action("horaire", []);
    const etat = etatDuJour();
    if (etat.type !== "cours" || etat.apercu) return null;
    if (etat.rangHoraire > etat.i) return this.rattraper();
    if (etat.rangHoraire < etat.i) {
      const moment = maintenant(),
        heurePrevue = aLHeure(moment, etat.plan[etat.rangHoraire].debut);
      this.reprendre(etat.rangHoraire, heurePrevue <= moment ? heurePrevue : moment);
    } // à l'heure prévue de l'activité
    return null;
  },
  /* la case d'une activité : son statut, à tous les niveaux ; cocher l'activité en cours la valide (le pointeur avance) ;
     décocher celle qu'on vient de valider y revient */
  /** @param {number} i @param {ActiviteDuJour} creneau @param {?string} nouveauStatut */
  statut(i, creneau, nouveauStatut) {
    if (Apercu.date) return Apercu.action("statut", [i, creneau, nouveauStatut]);
    const etat = etatDuJour(),
      plan = etat.plan || [];
    if (nouveauStatut && etat.type === "cours" && i === etat.i && creneau.type !== "pause")
      return void this.valider(nouveauStatut);
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal = noterLeCreneau(suivi.journal, maintenant(), i, nouveauStatut);
      if (!nouveauStatut && ["cours", "apres"].includes(etat.type)) this.rendrePointeur(suivi, plan, etat, i);
    });
  },
  /* activité décochée : si c'est celle qu'on vient de valider, le pointeur y revient ; si un niveau l'a déjà dépassée, tous
     la reprennent ensemble */
  /** @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {EtatDeLaJournee} etat @param {number} i */
  rendrePointeur(suivi, plan, etat, i) {
    if (etat.niveaux && etat.type === "cours" && i === etat.i)
      return Deroule.pointer(suivi, plan, i, etat.debut || maintenant());
    const avant = suivi.enCours?.avant;
    if (avant?.niveau) return this.rendreAuNiveau(suivi, plan, avant.niveau, i);
    if (!avant || avant.fin || (etat.type !== "apres" && i >= etat.i) || Deroule.resoudre(avant, plan)?.i !== i) return;
    Deroule.pointer(suivi, plan, i, avant.depuis ? new Date(avant.depuis) : maintenant());
  },
  /** Tous les niveaux viennent de se retrouver : si l'activité décochée est celle que le dernier vient de valider, la classe
   *  entière y revient. @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {string} niveau @param {number} i */
  rendreAuNiveau(suivi, plan, niveau, i) {
    const avant = suivi.enCours?.avant,
      piste = creneauxDuNiveau(maintenant(), niveau),
      place = Deroule.resoudre(avant, piste);
    if (place && piste[place.i]?.rang === i)
      Deroule.pointer(suivi, plan, i, avant?.depuis ? new Date(avant.depuis) : maintenant());
  },
  /** Demande puis enregistre une note sur l'activité. @param {number|undefined} i son rang (aucun : elle est propre à un
   *  niveau) @param {ActiviteDuJour} creneau */
  async note(i, creneau) {
    if (Apercu.date) return Apercu.action("note", [i, creneau]);
    const champ = ModeRemplacant.actif() ? "noteRemplacant" : "note";
    if (!ModeRemplacant.actif() && !(await Code.exiger(NOTES_DE_L_ENSEIGNANT))) return;
    const entreeDuBilan = Deroule.entree(i, creneau);
    const texte = await (ModeRemplacant.actif() ? Dialogue : DialogueProtege).saisir({
      titre: `Note : ${creneau.titre}`,
      aide: ModeRemplacant.actif()
        ? "Elle sera transmise à l'enseignant dans le rapport."
        : "Elle apparaîtra dans le rapport de la semaine.",
      valeur: entreeDuBilan?.[champ] || "",
      multi: true,
      placeholder: "Ex. : fin de la combinatoire à reprendre",
    });
    if (texte === null) return;
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal ||= [];
      if (!texte.trim() && !entreeBilan(suivi.journal, creneau, i)) return;
      noterBilan(suivi.journal, creneau, i, entree => {
        entree[champ] = texte.trim();
        if (!entree[champ]) delete entree[champ];
      });
    });
  },
};

Deroule.declarerPartie(GESTES);

/** Deroule avec ses gestes, pour les modules en mode strict qui les appellent (Deroule.valider…).
 *  @typedef {typeof Deroule & typeof GESTES & import("./gestes-par-niveau.js").GestesParNiveau} DerouleAvecGestes */
