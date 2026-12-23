/* Les gestes de l'enseignant sur le déroulé de la journée (partie de Deroule, deroule.js) : valider l'activité en cours,
   commencer, passer, reprendre une activité, revenir à la précédente, « Tout est fait jusqu'ici », revenir à l'horaire,
   cocher ou décocher une activité, y poser une note.
   Couche : fonctions (journee/). Partie de Deroule (deroule.js), ajoutée par Deroule.declarerPartie ; emploie l'aperçu
     d'un autre jour (Apercu), le plan du jour (edt-modele.js) et le socle (dialogues, code, mode remplaçant).
   Données : écrit le déroulé du jour par Deroule.modifier (seul point d'écriture : Deroule.enregistrer).
   Accroches : aucune.
   Pourquoi ainsi : les gestes forment un tout ; à part, ils gardent deroule.js sous les 400 lignes de code (décembre
     2026). Ils passent par les membres de deroule.js (Deroule.modifier, noter, pointer, apres, resoudre, entree) ; on les
     appelle toujours par Deroule (Deroule.valider…), comme avant. */
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { maintenant, minutesDepuisMinuit } from "../coeur/temps.js";
import { aLHeure, Apercu, Deroule, EcranJournee, entreeBilan, etatJournee, noterBilan } from "./deroule.js";
import { creneaux } from "./edt-modele.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").SuiviDuJour} SuiviDuJour */

/** Où en est la journée (etatJournee, vue avec son type). @returns {EtatDeLaJournee} */
const etatDuJour = () => /** @type {EtatDeLaJournee} */ (etatJournee());

/** Les gestes de l'enseignant (membres de Deroule). */
const GESTES = {
  /** VALIDER l'activité en cours : notée faite (sauf statut déjà donné), puis la suivante ; pendant une pause : l'activité
   *  qui suit commence tout de suite. @param {?string} [statut] null : passer sans rien noter (assistant en mode
   *  « Automatique ») */
  valider(statut = "fait") {
    if (Apercu.date) return Apercu.action("suivante", []);
    const etat = etatDuJour();
    if (etat.type !== "cours" || etat.apercu) return null;
    const plan = etat.plan,
      creneau = plan[etat.i];
    let fait = null;
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal ||= [];
      if (creneau.type !== "pause" && statut && !entreeBilan(suivi.journal, creneau, etat.i)?.statut) {
        Deroule.noter(suivi, etat.i, creneau, statut);
        fait = creneau;
      }
      Deroule.pointer(suivi, plan, Deroule.apres(suivi, plan, etat.i));
    });
    return { activite: creneau, i: etat.i, note: !!fait };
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
    const etat = etatDuJour();
    if (etat.type !== "cours") return;
    const plan = etat.plan;
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      if (plan[etat.i].type !== "pause") Deroule.noter(suivi, etat.i, plan[etat.i], "passe");
      Deroule.pointer(suivi, plan, Deroule.apres(suivi, plan, etat.i));
    });
  },
  /* reprendre l'activité i : le pointeur y revient (avec son heure de début si on vient de la valider), sa coche ✓ s'en va */
  /** @param {number} i le rang de l'activité @param {?Date} [depuis] son heure de début (sinon : retour ou maintenant) */
  reprendre(i, depuis) {
    const plan = creneaux(maintenant());
    if (!plan?.[i]) return;
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal ||= [];
      const creneau = plan[i],
        avant = suivi.enCours?.avant,
        retour = avant && !avant.fin && Deroule.resoudre(avant, plan)?.i === i;
      const entreeExistante = entreeBilan(suivi.journal, creneau, i);
      if (entreeExistante?.statut === "fait") Deroule.noter(suivi, i, creneau, null);
      Deroule.pointer(suivi, plan, i, depuis || (retour && avant.depuis ? new Date(avant.depuis) : maintenant()));
    });
  },
  /** Revient à l'activité précédente. */
  precedente() {
    if (Apercu.date) return Apercu.action("precedente", []);
    const etat = etatDuJour(),
      plan = etat.plan;
    if (!plan?.length || !["cours", "apres"].includes(etat.type)) return;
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
    const plan = etat.plan,
      /** @type {Array<string|number>} */
      notees = [],
      moment = maintenant();
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      suivi.journal ||= [];
      for (let k = etat.i; k < etat.rangHoraire && k < plan.length; k++)
        if (plan[k].type !== "pause" && !entreeBilan(suivi.journal, plan[k], k)?.statut) {
          Deroule.noter(suivi, k, plan[k], "fait");
          notees.push(plan[k].id || k);
        }
      Deroule.pointer(
        suivi,
        plan,
        etat.rangHoraire,
        etat.rangHoraire < plan.length &&
          minutesDepuisMinuit(plan[etat.rangHoraire].debut) <= moment.getHours() * 60 + moment.getMinutes()
          ? aLHeure(moment, plan[etat.rangHoraire].debut)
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
  /* la case d'une activité : son statut ; cocher l'activité en cours la valide (le pointeur avance) ; décocher celle
     qu'on vient de valider y revient */
  /** @param {number} i @param {ActiviteDuJour} creneau @param {?string} nouveauStatut */
  statut(i, creneau, nouveauStatut) {
    if (Apercu.date) return Apercu.action("statut", [i, creneau, nouveauStatut]);
    const etat = etatDuJour(),
      plan = etat.plan || [];
    Deroule.modifier((/** @type {SuiviDuJour} */ suivi) => {
      Deroule.noter(suivi, i, creneau, nouveauStatut);
      if (etat.apercu || !["cours", "apres"].includes(etat.type)) return;
      if (nouveauStatut) this.avancerPointeur(suivi, plan, etat, i, creneau);
      else this.rendrePointeur(suivi, plan, etat, i);
    });
  },
  /* activité cochée : si c'est celle en cours, le pointeur passe à la suivante */
  /** @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {EtatDeLaJournee} etat @param {number} i
   *  @param {ActiviteDuJour} creneau */
  avancerPointeur(suivi, plan, etat, i, creneau) {
    if (etat.type === "cours" && i === etat.i && creneau.type !== "pause")
      Deroule.pointer(suivi, plan, Deroule.apres(suivi, plan, i));
  },
  /* activité décochée : si c'est celle qu'on vient de valider, le pointeur y revient */
  /** @param {SuiviDuJour} suivi @param {ActiviteDuJour[]} plan @param {EtatDeLaJournee} etat @param {number} i */
  rendrePointeur(suivi, plan, etat, i) {
    const avant = suivi.enCours?.avant;
    if (!avant || avant.fin || (etat.type !== "apres" && i >= etat.i) || Deroule.resoudre(avant, plan)?.i !== i) return;
    Deroule.pointer(suivi, plan, i, avant.depuis ? new Date(avant.depuis) : maintenant());
  },
  /** Demande puis enregistre une note sur l'activité. @param {number} i @param {ActiviteDuJour} creneau */
  async note(i, creneau) {
    if (Apercu.date) return Apercu.action("note", [i, creneau]);
    const champ = ModeRemplacant.actif() ? "noteRemplacant" : "note";
    if (!ModeRemplacant.actif() && !(await Code.exiger("Notes de l'enseignant"))) return;
    const entreeDuBilan = Deroule.entree(i, creneau);
    const texte = await Dialogue.saisir({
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
 *  @typedef {typeof Deroule & typeof GESTES} DerouleAvecGestes */
