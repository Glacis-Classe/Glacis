/* La carte « Ensuite » de l'Accueil pendant la classe : l'activité qui vient, ou une ligne par niveau quand un cours double
   ou triple se sépare.
   Couche : fonctions (journee/). Emploie les cartes de l'Accueil (rendreCarte, carte-moment.js), le déroulé
     (Deroule.places : où en est chaque niveau) et le socle ; rendu.js l'appelle à chaque dessin de la journée.
   Données : aucune.
   Accroches : aucune en propre (rendreCarte annonce « zone:redessinee » pour l'icône).
   Pourquoi ainsi : chaque niveau avance à son rythme ; ce qui l'attend se lit là où il en est, et non au rang de la classe.
     Un niveau en avance, qui attend les autres, a devant lui l'activité qu'il attend. */
import { svg } from "../coeur/icones.js";
import { el, elementExige, html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit, typographieFrancaise } from "../coeur/temps.js";
import { coursDouble, marqueDuNiveau } from "../eleves/eleves-et-appel.js";
import { rendreCarte } from "./carte-moment.js";
import { couleur, Deroule } from "./deroule.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";
import { materielDeLActivite } from "./seance-preparee.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./avance-par-niveau.js").PlaceDUnNiveau} PlaceDUnNiveau */
/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */

/** Ce qui vient pour un niveau ; aucun : sa journée finit là. @param {PlaceDUnNiveau} place @returns {CreneauDeNiveau|undefined} */
const suiteDuNiveau = ({ creneau, piste, k, attend }) => (creneau && attend.length ? creneau : piste[k + 1]);

/** La ligne d'un niveau : ce qui vient, à quelle heure, avec quel matériel. @param {PlaceDUnNiveau} place */
function ligneDuNiveauHtml(place) {
  const suite = suiteDuNiveau(place),
    pastille = html`<span class="pastilleNiveau${marqueDuNiveau(place.niveau)}">${place.niveau}</span>`;
  if (!suite) return html`<div class="suiteDuNiveau">${pastille}<div><b>Fin de la journée</b></div></div>`;
  const [activite] = suite.activites,
    materiel = suite.activites.map(materielDeLActivite).filter(Boolean),
    quand = [heureTexte(minutesDepuisMinuit(suite.debut)), ...materiel].join(" · ");
  return html`<div class="suiteDuNiveau">${pastille}<span class="iconeDeVoie" style="background-color:${couleur(activite.type)}">\
${svg(pictogrammeDuCreneau(activite))}</span><div title="${suite.titre} · ${quand}"><b>${typographieFrancaise(suite.titre)}</b><small>${typographieFrancaise(quand)}</small></div></div>`;
}

/** Une seule activité pour toute la classe, avec le matériel à sortir ; sans suite, la fin de la journée. @param {ActiviteDuJour|undefined} suivante
 *  @param {ActiviteDuJour} enCours */
function rendreSuiteDeLaClasse(suivante, enCours) {
  const fin = { titre: "Fin de la journée", type: "pause", icone: "maison", debut: enCours.fin, fin: enCours.fin };
  rendreCarte("next", suivante || fin, "Ensuite");
  const materiel = suivante && materielDeLActivite(suivante);
  if (materiel)
    elementExige("#nextHeure").after(
      el("div", { id: "materielASortir", title: materiel }, html`<b>À sortir :</b> ${materiel}`)
    );
}

/** Dessine la carte « Ensuite ». @param {EtatDeLaJournee} e */
function rendreSuiteDuMoment(e) {
  const { plan, i } = e,
    places = coursDouble() ? Deroule.places(e).filter(place => place.creneau || place.fini) : [];
  if (places.length < 2) return rendreSuiteDeLaClasse(plan[i + 1], plan[i]);
  const suites = places.map(suiteDuNiveau),
    [premiere] = suites,
    ensemble = suites.every(suite => (suite ? suite.commun && suite.rang === premiere?.rang : !premiere));
  rendreSuiteDeLaClasse(ensemble && premiere ? plan[premiere.rang] : undefined, plan[i]);
  elementExige("#carteSuivante").classList.toggle("suiteParNiveau", !ensemble);
  if (ensemble) return;
  elementExige("#nextTitre").innerHTML = html`${places.map(ligneDuNiveauHtml)}`;
  elementExige("#nextHeure").textContent = "";
}

export { rendreSuiteDuMoment };
