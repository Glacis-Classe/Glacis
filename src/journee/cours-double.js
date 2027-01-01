/* L'écran des consignes en autonomie (Autonomie : la vue « auto »), en grand, pour toute la classe ou pour un niveau d'un
   cours double. Les colonnes par niveau de la carte « En ce moment » sont dans colonnes-du-moment.js.
   Couche : fonctions (journee/). Demande quoi montrer à consignes-a-montrer.js ; emploie les morceaux partagés avec le volet
     (morceaux-des-consignes.js) et le socle ; « À côté » ouvre le volet (volet-d-autonomie.js, inscrit auprès de coeur/volet.js).
   Données : aucune en propre.
   Accroches : déclare la vue « auto » (declarerVue) ; Cadence.chaque(15) redessine l'écran tant qu'il est affiché.
   Pourquoi ainsi : les profils de niveau (Profils, PROFIL_DEFAUT) sont dans rituels/profils-niveaux.js et les consignes
     (étapes, pictogrammes) dans documents/consignes.js : les rituels et la fenêtre des documents les
     emploient, et ce module emploie les rituels et les documents. */
import { Cadence } from "../coeur/cadence.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Volet } from "../coeur/volet.js";
import { afficherVue, declarerVue, montrerJournee, vue } from "../coeur/vues.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { consignesAMontrer, rienAMontrer, tempsAMontrer } from "./consignes-a-montrer.js";
import { couleur } from "./deroule.js";
import {
  boutonsDesNiveauxHtml,
  brancherLesConsignes,
  brancherLesNiveaux,
  consignesHtml,
  ensuiteHtml,
  faireTenirLesConsignes,
  mentionDesConsignes,
  nomDeLaPhaseHtml,
  pastilleDuNiveauHtml,
  phasesHtml,
} from "./morceaux-des-consignes.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";

/** Les tailles essayées pour les consignes, en rem ; à la plus petite, on les lit encore du fond de la classe. */
const TAILLES_DES_CONSIGNES = ["2.5", "2.3", "2.1", "1.9", "1.8", "1.7", "1.6", "1.5"];

/** « À côté » : les mêmes consignes dans le volet, à côté du dernier écran de travail ; rien sur une page trop étroite. */
function boutonACoteHtml() {
  if (!Volet.estPossible()) return "";
  return html`<button class="btn" id="boutonConsignesACote" title="Les montrer à côté des Tableaux ou des Rituels">\
${svg("deuxZones")} À côté</button>`;
}

/** L'écran des consignes en autonomie (vue « auto ») : les consignes de l'activité en cours, en grand, pour un niveau (ouvrir(niv)). */
const Autonomie = {
  /** le niveau choisi, même si la classe ne l'a plus @type {?string} */
  niveauChoisi: null,
  /** Le niveau montré ; null, toute la classe : aucun choisi, ou la classe n'a plus celui-là (niveaux changés dans les
   *  Réglages ou sur un autre poste) : ses consignes porteraient sinon le nom d'un niveau absent. @returns {?string} */
  get niveauMontre() {
    return this.niveauChoisi && coursDouble() && niveauxClasse().includes(this.niveauChoisi) ? this.niveauChoisi : null;
  },
  /** Choisit le niveau dont on montre les consignes, en grand comme dans le volet. @param {?string} [niveau] */
  choisirLeNiveau(niveau) {
    this.niveauChoisi = niveau || null;
  },
  /** @param {?string} [niveau] */
  ouvrir(niveau) {
    this.choisirLeNiveau(niveau);
    afficherVue("auto");
  },
  /** Dessine les consignes du niveau montré. */
  rendre() {
    const ecran = /** @type {?ElementDePage} */ ($("#vueAutonomie"));
    if (!ecran || ecran.classList.contains("hidden")) return;
    const montrees = consignesAMontrer(this.niveauMontre);
    if (!montrees) return this.rendreSansActivite(ecran);
    const { activite, phase, etapes, suite, apercu } = montrees,
      temps = tempsAMontrer(montrees),
      mention = mentionDesConsignes(montrees),
      pictogramme = svg(pictogrammeDuCreneau(activite));
    ecran.innerHTML = html`<div class="ecranAutonomie">
      <div class="autonomieEntete">${pastilleDuNiveauHtml(this.niveauMontre)}<span class="autonomieMention">${mention}</span><span style="flex:1"></span>
        <div class="tempsAutonomie${temps.depasse ? " depasse" : ""}">${temps.texte}</div></div>
      <div class="auTitre"><span class="autonomiePictogramme" style="background:${couleur(activite.type)}">${pictogramme}</span>\
<span class="titreActiviteChoisie">${activite.titre}${nomDeLaPhaseHtml(phase)}</span></div>
      <ol class="etapesAutonomie">${consignesHtml({ etapes, phase, apercu })}</ol>
      <div class="auBas"><span>${ensuiteHtml(suite)}</span><span style="flex:1"></span>
        ${boutonsDesNiveauxHtml(this.niveauMontre)}
        ${phasesHtml(phase)}
        <button class="btn" data-ecrire-les-consignes id="boutonConsignesAutonomie">${svg("crayonEdit")} Consignes</button>\
${boutonACoteHtml()}\
<button class="btn actionPrincipale" id="boutonRetourJournee">${svg("fermer")} Retour à la journée</button></div></div>`;
    faireTenirLesConsignes(elementExige(".etapesAutonomie", ecran), TAILLES_DES_CONSIGNES);
    elementExige("#boutonRetourJournee", ecran).onclick = () => montrerJournee();
    const aCote = $("#boutonConsignesACote", ecran);
    if (aCote) aCote.onclick = () => Volet.ouvrir("autonomie");
    brancherLesConsignes(ecran, montrees, {
      changerDeNiveau: niveau => this.passerAuNiveau(niveau),
      redessiner: () => this.rendre(),
    });
  },
  /** Montre un autre niveau, sans quitter l'écran. @param {string} niveau */
  passerAuNiveau(niveau) {
    this.choisirLeNiveau(niveau);
    this.rendre();
  },
  /** rien à faire en ce moment : pourquoi, les autres niveaux, et le retour à la journée @param {HTMLElement} ecran */
  rendreSansActivite(ecran) {
    const { titre, suite, niveau } = rienAMontrer(this.niveauMontre);
    ecran.innerHTML = html`<div class="ecranAutonomie"><div class="auTitre">${pastilleDuNiveauHtml(niveau)} ${titre}</div>\
<div class="auBas"><span>${ensuiteHtml(suite)}</span><span style="flex:1"></span>${niveau ? boutonsDesNiveauxHtml(niveau) : ""}\
<button class="btn" id="boutonRetourJournee">${svg("fermer")} Retour à la journée</button></div></div>`;
    elementExige("#boutonRetourJournee", ecran).onclick = () => montrerJournee();
    brancherLesNiveaux(ecran, autre => this.passerAuNiveau(autre));
  },
};
declarerVue("auto", { rendre: () => Autonomie.rendre() });
Cadence.chaque(15, () => {
  if (vue === "auto") Autonomie.rendre();
});

export { Autonomie };
