/* Action de l'assistant « Valider l'activité en cours » (registre coeur/actions.js).
   La journée n'avance que quand l'enseignant valide (journee/deroule.js). Quand le temps prévu de l'activité en cours est
   dépassé du délai choisi (aValider), l'assistant propose de la valider ; « Tout est fait jusqu'ici » quand l'horaire a
   plusieurs activités d'avance. En « Automatique », la journée passe seule à la suite, sans cocher l'activité (le bilan
   la montre « non cochée »). Annuler remet le pointeur et retire la coche posée.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), le plan du jour (edt-modele.js), la validation
     attendue (progression-activite.js) et le socle.
   Données : écrit le déroulé du jour par Deroule (valider, modifier, noter).
   Accroches : déclare l'action « valider » (Actions.declarer, rang 30).
   Pourquoi ainsi : l'action s'inscrit d'elle-même auprès du registre ; personne n'importe ce module. */
import { Actions } from "../coeur/actions.js";
import { toast } from "../coeur/messages.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Deroule, entreeBilan, etatJournee, tempsActivite } from "./deroule.js";
import { creneaux } from "./edt-modele.js";
import { aValider } from "./progression-activite.js";

/** @typedef {import("./gestes-du-deroule.js").DerouleAvecGestes} DerouleAvecGestes */
/** Deroule vu avec ses gestes (gestes-du-deroule.js, ajoutés par Deroule.declarerPartie) : le même objet. */
const DerouleEtGestes = /** @type {DerouleAvecGestes} */ (Deroule);

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").SuiviDuJour} SuiviDuJour */
/** Ce que l'action garde pour être annulée : le jour, le pointeur d'avant, l'activité validée (rang et identifiant) et
 *  la note posée. @typedef {{date: string, enCours: import("./deroule.js").PointeurDuDeroule | null, i: number,
 *  id: ?string, note: boolean}} ValidationFaite */

Actions.declarer({
  id: "valider",
  rang: 30,
  nom: "Valider l’activité en cours",
  icone: "coche",
  priorite: 72,
  niveaux: ["proposer", "auto"],
  description:
    "La journée n’avance que quand vous validez l’activité en cours. Quand son temps prévu est dépassé (délai réglable " +
    "dans Réglages › Emploi du temps), l’assistant propose de la valider. « Automatique » : la journée passe seule à " +
    "l’activité suivante, sans la cocher.",
  /** Dit quand l'action se déclenche. */
  quand() {
    const e = /** @type {EtatDeLaJournee} */ (etatJournee(maintenant()));
    if (!aValider(e)) return null;
    const creneau = e.plan[e.i],
      temps = tempsActivite(creneau, e.debut),
      n = e.plan.slice(e.i + 1).find(activite => activite.type !== "pause");
    const reste = e.plan
      .slice(e.i, e.rangHoraire)
      .filter(
        (activite, decalage) => activite.type !== "pause" && !Deroule.entree(e.i + decalage, activite)?.statut
      ).length;
    const gestes = [];
    if (reste > 1)
      gestes.push({ nom: "Tout est fait jusqu’ici", icone: "coche", faire: () => DerouleEtGestes.rattraper() });
    if (vue !== "journee")
      gestes.push({ nom: "Voir la journée", icone: "maison", faire: () => afficherVue("journee") });
    return {
      cle: `valider:${texteDeLaDate(/** @type {Date} */ (e.jour))}:${creneau.id || e.i}:${/** @type {Date} */ (e.debut).toISOString()}`,
      act: creneau.id || e.i,
      titre: `Valider « ${creneau.titre} » ?`,
      raison:
        `Son temps prévu (${temps.prevu} min) est dépassé de ${Math.floor(-temps.reste)} min. ` +
        `La journée n’avance que quand vous validez : « Valider » la note faite et passe ${n ? `à « ${n.titre} »` : "à la fin de la journée"}. ` +
        "Pas faite ou faite en partie ? Le bilan de Préparer permet de le noter.",
      bouton: n ? "Valider et passer à la suite" : "Valider et finir la journée",
      gestes,
    };
  },
  /** Fait l'action. @param {import("../coeur/actions.js").Proposition & {act?: string | number}} operation */
  faire(operation) {
    const e = /** @type {EtatDeLaJournee} */ (etatJournee());
    if (!aValider(e) || (e.plan[e.i].id || e.i) !== operation.act) return null; // déjà validée entre-temps
    const auto = Actions.mode("valider") === "auto",
      avant = structuredClone(Deroule.etat().enCours || null),
      resultat = /** @type {?{activite: ActiviteDuJour, i: number, note: boolean}} */ (
        DerouleEtGestes.valider(auto ? null : "fait")
      );
    if (!resultat) return null;
    return {
      texte: auto
        ? `Passé à la suite de « ${resultat.activite.titre} » (non cochée)`
        : `« ${resultat.activite.titre} » validée`,
      donnees: {
        date: texteDeLaDate(maintenant()),
        enCours: avant,
        i: resultat.i,
        id: resultat.activite.id || null,
        note: resultat.note,
      },
    };
  },
  /** Annule l'action. @param {ValidationFaite} x */
  annuler(x) {
    if (x.date !== texteDeLaDate(maintenant())) {
      toast("Ce n’est plus la même journée : rien n’est défait.", "warn");
      return false;
    }
    const planJour = /** @type {ActiviteDuJour[]} */ (creneaux(maintenant()) || []);
    Deroule.modifier((/** @type {SuiviDuJour} */ donnees) => {
      donnees.journal ||= [];
      const k = x.id ? planJour.findIndex(creneau => creneau.id === x.id) : x.i;
      if (x.note && planJour[k] && entreeBilan(donnees.journal, planJour[k], k)?.statut === "fait")
        Deroule.noter(donnees, k, planJour[k], null);
      if (x.enCours) donnees.enCours = x.enCours;
      else delete donnees.enCours;
    });
  },
});
