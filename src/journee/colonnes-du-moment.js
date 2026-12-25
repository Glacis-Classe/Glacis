/* Cours double ou triple : la carte « En ce moment » en colonnes, une par niveau, dès que les niveaux ne font pas la même
   chose ensemble : quels niveaux montrer, un onglet par niveau quand trois colonnes n'ont pas la place, et le temps qui
   passe dans chacune.
   Couche : fonctions (journee/). Emploie la colonne d'un niveau (colonne-d-un-niveau.js), l'avance de chaque niveau
     (avance-par-niveau.js), la feuille de route et le socle ; rendu.js la pose dans la carte.
   Données : aucune en propre.
   Accroches : aucune.
   Pourquoi ainsi : la carte ne garde que ce qui se choisit d'un clic (le niveau montré) ; tout le reste se recalcule à
     chaque dessin de la journée. rendu.js calcule les colonnes une fois (voiesDuMoment) et s'en sert pour savoir si
     l'image change, la dessiner et faire avancer le temps. */
import { $, el, html } from "../coeur/page.js";
import { coursDouble, marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { sontDecales } from "./avance-par-niveau.js";
import {
  colonneDuNiveau,
  etatDeLaVoie,
  poserLeMorceau,
  poserLeTemps,
  tempsDeLOnglet,
  voieDuNiveau,
} from "./colonne-d-un-niveau.js";
import { Deroule, EcranJournee } from "./deroule.js";
import { momentsEcrits } from "./presence-enseignant.js";
import { attendSaValidation } from "./progression-activite.js";
import { rangDeLEtapeEnCours } from "./seance-suivie.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./colonne-d-un-niveau.js").VoieDuNiveau} VoieDuNiveau */

/** Le niveau montré quand la carte n'en montre qu'un à la fois ; null : celui qui est avec l'enseignant. @type {?string} */
let niveauMontre = null;

/** Les colonnes de l'activité en cours, une par niveau qui a quelque chose de prévu ; aucune quand toute la classe fait la
 *  même chose, ou quand un seul niveau travaille sans qu'on dise avec qui est l'enseignant.
 *  @param {EtatDeLaJournee} e @returns {VoieDuNiveau[]} */
function voiesDuMoment(e) {
  if (e.type !== "cours" || !coursDouble()) return [];
  const places = Deroule.places(e).filter(place => place.creneau || place.fini),
    ensemble = !sontDecales(places);
  if (ensemble && places.every(place => place.creneau?.commun)) return [];
  if (ensemble && places.length < 2 && !niveauxClasse().some(niveau => momentsEcrits(e.plan[e.i], niveau).length))
    return [];
  return places.map(place => voieDuNiveau(place, e));
}

/** Les niveaux de ces colonnes n'en sont pas au même créneau. @param {VoieDuNiveau[]} voies */
const voiesDecalees = voies => sontDecales(voies.map(({ place }) => place));

/** Ce qui change l'image des colonnes : où en est chaque niveau, l'activité ouverte, avec qui il est, l'étape en cours, et
 *  s'il est temps de valider. @param {VoieDuNiveau[]} voies */
const etatDesColonnes = voies =>
  voies.map(({ place, activites, ouverte, avec, temps }) => [
    place.k,
    place.seul,
    place.depuis,
    place.attend,
    ouverte,
    avec,
    activites.length && rangDeLEtapeEnCours(activites[ouverte].seance),
    activites.map(({ seance }) => seance.fiche && [seance.fiche.id, seance.fiche.version]),
    !!temps && attendSaValidation(temps),
  ]);

/** Ce que l'onglet d'un niveau dit : son activité, « En attente » ou « Fini ». @param {VoieDuNiveau} voie */
function titreDeLOnglet({ place, activites, ouverte }) {
  if (!place.creneau) return "Fini";
  return place.attend.length ? "En attente" : activites[ouverte].creneau.titre;
}

/** Trois niveaux dans une carte étroite : un onglet par niveau, la carte n'en montre qu'un. @param {VoieDuNiveau[]} voies
 *  @param {string} montre @returns {HTMLElement} */
function ongletsDesNiveaux(voies, montre) {
  const onglets = el(
    "div",
    { class: "ongletsDesNiveaux", role: "group", "aria-label": "Niveau affiché" },
    html`${voies.map(
      voie =>
        html`<button type="button" class="ongletDeNiveau" data-montrer-niveau="${voie.niveau}" aria-pressed="${voie.niveau === montre}">\
<span class="pastilleNiveau${marqueDuNiveau(voie.niveau)}">${voie.niveau}</span>\
<span class="titreDOnglet">${titreDeLOnglet(voie)}<small></small></span></button>`
    )}`
  );
  onglets.addEventListener("click", evenement => {
    const onglet = /** @type {HTMLElement} */ (evenement.target).closest("button");
    if (!onglet) return;
    niveauMontre = /** @type {string} */ (onglet.dataset.montrerNiveau);
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
    $(`[data-montrer-niveau="${CSS.escape(niveauMontre)}"]`)?.focus({ preventScroll: true });
  });
  return onglets;
}

/** Fait avancer le temps dans les colonnes déjà dessinées, sans toucher au reste. @param {VoieDuNiveau[]} voies
 *  @param {?HTMLElement} [racine] */
function avancerLeTemps(voies, racine = $("#now")) {
  if (!racine) return;
  for (const voie of voies) {
    const niveau = CSS.escape(voie.niveau),
      colonne = $(`[data-voie-du-niveau="${niveau}"]`, racine);
    if (colonne) poserLeTemps(colonne, voie);
    poserLeMorceau($(`[data-montrer-niveau="${niveau}"] small`, racine), tempsDeLOnglet(voie));
  }
}

/** Le niveau à montrer seul : celui qu'on a touché, sinon celui qui est avec l'enseignant, sinon le premier au travail.
 *  @param {VoieDuNiveau[]} voies */
const voieAMontrer = voies =>
  voies.find(voie => voie.niveau === niveauMontre) ||
  voies.find(voie => etatDeLaVoie(voie) === "avec") ||
  voies.find(voie => etatDeLaVoie(voie) !== "attente") ||
  voies[0];

/** La carte montre de nouveau le niveau qui est avec l'enseignant : il vient de passer de l'un à l'autre. */
const suivreLEnseignant = () => {
  niveauMontre = null;
};

/** La carte en colonnes ; null quand toute la classe fait la même chose. @param {VoieDuNiveau[]} voies
 *  @returns {?HTMLElement} */
function colonnesDuMoment(voies) {
  if (!voies.length) return null;
  const montree = voieAMontrer(voies),
    places = voies.map(({ place }) => place),
    colonnes = el("div", { class: "voiesDuMoment", style: `--nombre-de-voies:${voies.length}` });
  if (voies.length > 2) {
    colonnes.classList.add("troisVoies");
    colonnes.append(ongletsDesNiveaux(voies, montree.niveau));
  }
  colonnes.append(...voies.map(voie => colonneDuNiveau(voie, places, voie === montree)));
  avancerLeTemps(voies, colonnes);
  return colonnes;
}

export { voiesDuMoment, voiesDecalees, etatDesColonnes, avancerLeTemps, suivreLEnseignant, colonnesDuMoment };
