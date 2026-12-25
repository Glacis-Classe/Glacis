/* L'activité en cours gardée quand le plan d'aujourd'hui change (memoriserActivite avant l'écriture, realignerDeroule
   après) : on la retrouve par son identifiant (à défaut par son titre) et le pointeur de la journée la suit à son nouveau
   rang, avec son heure de début.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js : etatJournee, Deroule), le plan du jour (edt-modele.js),
     le jour de l'élève (eleves/ : jour) et le socle (temps) ; s'inscrit auprès du modèle (EdtDonnees.declarerSuivi).
   Données : écrit la section « deroule » du jour par Deroule.enregistrer.
   Accroches : aucune ; EdtDonnees l'appelle autour de l'écriture du plan d'aujourd'hui, la fenêtre « Modifier une
     journée » et le cahier journal aussi.
   Pourquoi ainsi : venu de cahier-journal.js (décembre 2026), pour le garder sous les 400 lignes de code ; edt-modele.js
     n'importe pas ce module, d'où l'inscription. */
import { maintenant } from "../coeur/temps.js";
import { jour } from "../eleves/eleves-et-appel.js";
import { Deroule, etatJournee } from "./deroule.js";
import { creneaux, EdtDonnees } from "./edt-modele.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** L'activité en cours retenue : son identifiant, son titre, son heure de début.
 *  @typedef {{id?: string, titre: string, debut?: ?Date}} ActiviteRetenue */

/** L'activité en cours retenue avant un changement de plan (identifiant, titre, heure de début), ou null.
 *  @type {?ActiviteRetenue} */
let activiteRetenue = null;
/** Retient l'activité en cours avant un changement de plan. */
function memoriserActivite() {
  const etat = /** @type {EtatDeLaJournee} */ (etatJournee()),
    // celle du pointeur de la classe ; en cours double, etat.i est celle du niveau le moins avancé
    place =
      etat.type === "cours" && !etat.apercu && etat.pointeur
        ? Deroule.resoudre(Deroule.etat().enCours, etat.plan)
        : null,
    creneau = place && etat.plan[place.i];
  activiteRetenue = creneau ? { id: creneau.id, titre: creneau.titre, debut: place.debut } : null;
}
/** Le rang de l'activité retenue dans le plan : par son identifiant, à défaut par son titre (-1 : disparue).
 *  @param {ActiviteDuJour[]} plan @param {ActiviteRetenue} avant @returns {number} */
function rangDeLActivite(plan, avant) {
  let i = avant.id ? plan.findIndex(creneau => creneau.id === avant.id) : -1;
  if (i < 0) i = plan.findIndex(creneau => creneau.titre === avant.titre);
  return i;
}
/** Le pointeur de la journée est déjà en face de l'activité (même rang, même titre, même identifiant).
 *  @param {import("./deroule.js").PointeurDuDeroule} courant @param {ActiviteDuJour} creneau @param {number} i
 *  @returns {boolean} */
function dejaEnFace(courant, creneau, i) {
  return courant.i === i && courant.titre === creneau.titre && (courant.id || null) === (creneau.id || null);
}
/** Remet le déroulé en face des activités après un changement de plan. */
function realignerDeroule() {
  const avant = activiteRetenue;
  activiteRetenue = null;
  if (!avant) return;
  const plan = /** @type {?ActiviteDuJour[]} */ (creneaux(maintenant()));
  if (!plan) return;
  const i = rangDeLActivite(plan, avant);
  const etatDeroule = structuredClone(jour().deroule),
    courant = etatDeroule?.enCours;
  if (i < 0 || !courant || courant.fin) return;
  if (dejaEnFace(courant, plan[i], i)) return;
  etatDeroule.enCours = {
    ...courant,
    i,
    titre: plan[i].titre,
    depuis: avant.debut ? avant.debut.toISOString() : courant.depuis,
  };
  if (plan[i].id) etatDeroule.enCours.id = plan[i].id;
  else delete etatDeroule.enCours.id;
  delete etatDeroule.force;
  Deroule.enregistrer(etatDeroule);
}

/* l'emploi du temps et les jours préparés s'écrivent par EdtDonnees (edt-modele.js), qui appelle ce suivi autour de
   l'écriture du plan d'aujourd'hui (edt-modele.js n'importe pas ce module) */
EdtDonnees.declarerSuivi({ memoriser: memoriserActivite, realigner: realignerDeroule });

export { memoriserActivite, realignerDeroule };
