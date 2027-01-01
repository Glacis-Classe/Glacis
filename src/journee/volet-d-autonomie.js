/* Le volet d'autonomie : les consignes d'un niveau à côté des Tableaux ou des Rituels, pendant que l'enseignant y travaille
   avec un autre groupe ; et la languette qui les propose dès qu'un niveau est en autonomie.
   Couche : fonctions (journee/). Inscrit son contenu auprès du socle (coeur/volet.js) ; demande quoi montrer à
     consignes-a-montrer.js, qui est en autonomie aux colonnes de la carte « En ce moment » (colonnes-du-moment.js), et montre le
     même niveau que l'écran en grand (cours-double.js), avec les mêmes morceaux (morceaux-des-consignes.js).
   Données : écrit la section « voletDAutonomie » des préférences (inverse : les niveaux ont changé de côté).
   Accroches : écoute « vue:affichee » ; Cadence.chaque(1) suit l'heure.
   Pourquoi ainsi : rien ne s'ouvre seul. La languette se présente d'elle-même et repart avec l'autonomie ; « Fermer » écarte les
     autonomies en cours, la suivante se proposera de nouveau. À chaque seconde, seuls les morceaux qui changent sont
     redessinés (poserLeMorceau), et rien n'est calculé hors d'un écran qui accueille le volet. */
import { Cadence } from "../coeur/cadence.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Volet } from "../coeur/volet.js";
import { coursDouble, marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { etatDeLaVoie, poserLeMorceau } from "./colonne-d-un-niveau.js";
import { voiesDuMoment } from "./colonnes-du-moment.js";
import { consignesAMontrer, rienAMontrer, tempsAMontrer } from "./consignes-a-montrer.js";
import { Autonomie } from "./cours-double.js";
import { couleur, etatJournee } from "./deroule.js";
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
import { avecLEnseignantMaintenant } from "./seance-suivie.js";

/** @typedef {import("./consignes-a-montrer.js").ConsignesMontrees} ConsignesMontrees */
/** Une autonomie en cours : le niveau (null : toute la classe) et la clé de sa séance.
 *  @typedef {{niveau: ?string, cle: string}} AutonomieEnCours */

/** Le nom de ce contenu, auprès du socle. */
const CONTENU = "autonomie";

/** Les tailles essayées pour les consignes, en rem : 44 px sur un écran de 1920 × 1080, jamais moins de 30. */
const TAILLES_DANS_LE_VOLET = ["2.2", "2.05", "1.9", "1.8", "1.7", "1.6", "1.5"];

/** Les autonomies que « Fermer » a écartées, par niveau et par séance. @type {string[]} */
let ecartees = [];

/** De quoi reconnaître une autonomie. @param {AutonomieEnCours} autonomie */
const cleDeLAutonomie = ({ niveau, cle }) => `${niveau || "_"} ${cle}`;

/** Les niveaux qui travaillent seuls en ce moment, d'après ce que montre la carte « En ce moment ».
 *  @returns {AutonomieEnCours[]} */
function autonomiesEnCours() {
  const etat = etatJournee();
  if (etat.type !== "cours" || etat.avant || etat.apercu) return [];
  if (coursDouble())
    return voiesDuMoment(etat)
      .filter(voie => etatDeLaVoie(voie) === "auto")
      .map(({ niveau, activites, enCours }) => ({ niveau, cle: activites[enCours].seance.cle }));
  const montrees = consignesAMontrer(null);
  return montrees && avecLEnseignantMaintenant(montrees.seance) === false
    ? [{ niveau: null, cle: montrees.seance.cle }]
    : [];
}

/** Le côté d'un niveau : dans l'ordre de la classe, le dernier à droite, les autres à gauche, comme les colonnes de la carte ;
 *  l'inverse, si on l'a demandé. @returns {import("../coeur/volet.js").CoteDuVolet} */
function coteDuNiveauMontre() {
  const niveaux = niveauxClasse(),
    dernier = coursDouble() && Autonomie.niveauMontre === niveaux[niveaux.length - 1];
  return dernier !== !!Prefs.lire().voletDAutonomie?.inverse ? "droite" : "gauche";
}

/* ---------- le dessin ---------- */

/** Une commande du volet, en pictogramme ; son nom vient au survol. @param {string} commande @param {string} pictogramme
 *  @param {string} nom */
const boutonHtml = (commande, pictogramme, nom) =>
  html`<button type="button" class="boutonPictogramme" data-commande-du-volet="${commande}" title="${nom}" aria-label="${nom}">\
${svg(pictogramme)}</button>`;

/** Les commandes du volet : changer de côté, masquer, agrandir, fermer. */
const commandesHtml = () =>
  html`<span class="commandesDuVolet" role="group" aria-label="Le volet">\
${boutonHtml("cote", "gaucheDroite", "Mettre le volet de l'autre côté")}\
${boutonHtml("masquer", "oeilBarre", "Masquer le volet (il reste en languette au bord)")}\
${boutonHtml("agrandir", "ecran", "Agrandir : les consignes sur tout l'écran")}\
${boutonHtml("fermer", "fermer", "Fermer le volet")}</span>`;

/** Au-dessus des consignes : avec qui travaille le niveau. @param {ConsignesMontrees} montrees */
const mentionDuVolet = montrees =>
  !montrees.apercu && avecLEnseignantMaintenant(montrees.seance) ? "Avec l'enseignant" : mentionDesConsignes(montrees);

/** Tout le volet, sauf le temps qui passe (poserLeTempsDuVolet). @param {ConsignesMontrees} montrees */
function voletHtml(montrees) {
  const { niveau, activite, phase, suite } = montrees;
  return html`<div class="autonomieEntete">${pastilleDuNiveauHtml(niveau)}<span class="autonomieMention">${mentionDuVolet(montrees)}</span>\
<div class="tempsAutonomie"></div></div>
<div class="tempsEcouleDuVolet"></div>
<div class="auTitre"><span class="autonomiePictogramme" style="background:${couleur(activite.type)}">${svg(pictogrammeDuCreneau(activite))}</span>\
<span class="titreActiviteChoisie">${activite.titre}${nomDeLaPhaseHtml(phase)}</span></div>
<ol class="etapesAutonomie">${consignesHtml(montrees)}</ol>
<p class="voletTropPetit" hidden>Tout ne tient pas ici : « Agrandir » montre les consignes sur tout l'écran.</p>
<div class="auBas"><span class="suiteDansLeVolet">${ensuiteHtml(suite)}</span>${boutonsDesNiveauxHtml(niveau)}</div>
<div class="auBas">${phasesHtml(phase)}<button type="button" class="btn" data-ecrire-les-consignes>${svg("crayonEdit")} Consignes</button>\
${commandesHtml()}</div>`;
}

/** Rien à faire en ce moment pour ce niveau : dire pourquoi, et garder de quoi passer à un autre ou fermer. */
function voletSansActiviteHtml() {
  const { titre, suite, niveau } = rienAMontrer(Autonomie.niveauMontre);
  return html`<div class="auTitre">${pastilleDuNiveauHtml(niveau)} ${titre}</div><ol class="etapesAutonomie"></ol>\
<div class="auBas"><span class="suiteDansLeVolet">${ensuiteHtml(suite)}</span>${niveau ? boutonsDesNiveauxHtml(niveau) : ""}</div>\
<div class="auBas">${commandesHtml()}</div>`;
}

/** Le temps qui passe : ce qui reste, et la barre du temps écoulé. @param {HTMLElement} cadre @param {ConsignesMontrees} montrees */
function poserLeTempsDuVolet(cadre, montrees) {
  const { texte, depasse } = tempsAMontrer(montrees),
    { temps } = montrees,
    part = temps ? Math.min(100, Math.round((100 * temps.ecoule) / Math.max(1, temps.ecoule + temps.reste))) : 0;
  $(".tempsAutonomie", cadre)?.classList.toggle("depasse", depasse);
  poserLeMorceau($(".tempsAutonomie", cadre), texte);
  poserLeMorceau($(".tempsEcouleDuVolet", cadre), html`<i style="width:${part}%"></i>`);
}

/** Ce que fait chaque commande du volet. @type {Record<string, () => void>} */
const COMMANDES = {
  cote() {
    Prefs.ecrire({ voletDAutonomie: { inverse: !Prefs.lire().voletDAutonomie?.inverse } });
    Volet.suivre();
  },
  masquer() {
    Volet.masquer();
    elementExige("#languetteDuVolet").focus({ preventScroll: true });
  },
  agrandir: () => Autonomie.ouvrir(Autonomie.niveauMontre),
  fermer() {
    ecartees = autonomiesEnCours().map(cleDeLAutonomie);
    Volet.fermer();
  },
};

/** Redessine le volet en laissant le clavier sur le même bouton : un dessin neuf remplace ceux d'avant.
 *  @param {HTMLElement} cadre @param {() => void} dessin */
function garderLeFocus(cadre, dessin) {
  const boutons = () => /** @type {HTMLElement[]} */ ([...cadre.querySelectorAll("button")]),
    rang = boutons().indexOf(/** @type {HTMLElement} */ (document.activeElement));
  dessin();
  if (rang >= 0) boutons()[rang]?.focus({ preventScroll: true });
}

/** Dessine les consignes dans le volet ; déjà dessinées et inchangées, seul le temps avance. @param {HTMLElement} zone */
function dessinerLeVolet(zone) {
  /** @type {?ElementDePage} */
  let cadre = $(".voletDAutonomie", zone);
  if (!cadre) zone.replaceChildren((cadre = el("div", { class: "voletDAutonomie" })));
  const pose = cadre,
    montrees = consignesAMontrer(Autonomie.niveauMontre),
    image = montrees ? voletHtml(montrees) : voletSansActiviteHtml(),
    neuf = pose._html !== String(image);
  if (neuf) garderLeFocus(pose, () => poserLeMorceau(pose, image));
  if (montrees) poserLeTempsDuVolet(pose, montrees);
  if (neuf) brancherLeVolet(pose, montrees);
  ajusterLesConsignes(pose, neuf);
}

/** La place où tenaient les consignes la dernière fois qu'on les a mesurées. */
let placeMesuree = "";
/** Les consignes à la plus grande taille qui tient, mesurée une fois le temps écrit (il agrandit l'en-tête), et de nouveau quand
 *  leur place change : fenêtre, navigation épinglée, « Encore 1 h 05 » plus large que « Encore 9 min ».
 *  @param {HTMLElement} cadre @param {boolean} neuf un dessin neuf : à mesurer de toute façon */
function ajusterLesConsignes(cadre, neuf) {
  const liste = elementExige(".etapesAutonomie", cadre),
    /** @type {?HTMLElement} */
    note = $(".voletTropPetit", cadre),
    place = () => `${liste.clientWidth} ${liste.clientHeight}`;
  if (!note || (!neuf && place() === placeMesuree)) return;
  note.hidden = true;
  note.hidden = faireTenirLesConsignes(liste, TAILLES_DANS_LE_VOLET);
  placeMesuree = place();
}

/** Un dessin neuf : les gestes. @param {HTMLElement} cadre @param {?ConsignesMontrees} montrees */
function brancherLeVolet(cadre, montrees) {
  cadre
    .querySelectorAll("[data-commande-du-volet]")
    .forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => COMMANDES[/** @type {string} */ (bouton.dataset.commandeDuVolet)]())
    );
  /** @param {string} niveau */
  const changerDeNiveau = niveau => {
    Autonomie.choisirLeNiveau(niveau);
    Volet.suivre(); // chaque niveau a son côté
  };
  if (montrees) brancherLesConsignes(cadre, montrees, { changerDeNiveau, redessiner: () => Volet.redessiner() });
  else brancherLesNiveaux(cadre, changerDeNiveau);
}

/** Dessine la languette : le niveau et les minutes qui lui restent. @param {HTMLElement} languette */
function dessinerLaLanguette(languette) {
  const montrees = consignesAMontrer(Autonomie.niveauMontre),
    niveau = Autonomie.niveauMontre,
    temps = montrees?.temps && Math.max(0, Math.ceil(montrees.temps.reste)),
    nom = `${niveau ? `Consignes des ${niveau}` : "Consignes"} : les montrer à côté`;
  languette.title = nom;
  languette.setAttribute("aria-label", montrees ? `${nom} (${tempsAMontrer(montrees).texte})` : nom);
  languette.classList.toggle("depasse", !!montrees?.temps && montrees.temps.reste < 0);
  poserLeMorceau(
    languette,
    html`${niveau ? html`<span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span>` : svg("deuxZones")}\
${temps === null || temps === undefined ? "" : html`<span class="minutesDeLaLanguette">${temps}<small>min</small></span>`}`
  );
}

/* ---------- suivre l'heure ---------- */

/** Propose en languette le premier niveau en autonomie, tant que celui qu'elle montre n'y est pas ; la retire quand plus
 *  personne n'y est. Masquée à la main pendant une autonomie, elle redevient une proposition : elle repart avec elle. */
function proposerLesConsignes() {
  const enCours = autonomiesEnCours(),
    cles = enCours.map(cleDeLAutonomie);
  // l'aperçu d'un autre jour n'a pas les mêmes : celles d'aujourd'hui restent écartées
  if (!etatJournee().apercu) ecartees = ecartees.filter(cle => cles.includes(cle));
  if (Volet.taille === "languette" && enCours.some(({ niveau }) => niveau === Autonomie.niveauMontre)) {
    if (!Volet.proposee) Volet.proposer(CONTENU);
    return;
  }
  const suivante = enCours.find(autonomie => !ecartees.includes(cleDeLAutonomie(autonomie)));
  if (suivante) {
    Autonomie.choisirLeNiveau(suivante.niveau);
    Volet.proposer(CONTENU);
  } else if (Volet.proposee) Volet.fermer();
}

/** À chaque seconde, et en arrivant sur un écran : ce qui se voit suit l'heure ; volet fermé, une autonomie se propose. */
function suivreLHeure() {
  if (!Volet.estAccueilli()) return;
  if (Volet.taille !== "ouvert") proposerLesConsignes();
  Volet.redessiner();
}

Volet.declarer(CONTENU, {
  nom: "Consignes en autonomie",
  cote: coteDuNiveauMontre,
  dessiner: dessinerLeVolet,
  dessinerLaLanguette,
});
Crochets.sur("vue:affichee", suivreLHeure);
Cadence.chaque(1, suivreLHeure);
