/* LA FEUILLE DE ROUTE D'UNE SÉANCE, dans la carte « En ce moment » : l'objectif, les étapes numérotées à cocher et le texte
   qui les entoure. Un clic sur un numéro coche l'étape ; un clic sur son texte l'ouvre en entier ; quand l'enseignant
   passe d'un groupe à l'autre, un clic sur le personnage d'une étape change, pour aujourd'hui, avec qui elle se fait. Les
   phases d'une fiche de préparation sont des étapes comme les autres ; ouverte, une phase montre en plus la consigne des
   élèves, le temps qui lui reste et son minuteur.
   Couche : fonctions (journee/). Emploie la séance suivie (seance-suivie.js), ce qu'on note des étapes (etapes-cochees.js),
     le déroulé, le minuteur et le socle ; carte-moment.js et colonne-d-un-niveau.js la posent dans la carte.
   Données : aucune en propre ; cocher une étape, ou changer avec qui elle se fait, passe par Deroule.modifier (section
     « deroule » du fichier du jour).
   Accroches : aucune.
   Pourquoi ainsi : cocher est un repère facultatif, qui ne valide jamais l'activité. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { typographieFrancaise } from "../coeur/temps.js";
import { Apercu, Deroule, EcranJournee } from "./deroule.js";
import { basculerEtape, changerLaPresence, etapesCochees, presencesChangees } from "./etapes-cochees.js";
import {
  choisirLEtape,
  estEnTrainDeSeFaire,
  rangDeLEtapeEnCours,
  rangDeLEtapeMontree,
  resteDeLEtape,
} from "./seance-suivie.js";
import { Minuteur } from "../outils/minuteur.js";

/** @typedef {import("./presence-enseignant.js").EtapePlacee} EtapePlacee */
/** @typedef {import("./seance-suivie.js").SeanceSuivie} SeanceSuivie */

/** Les paragraphes d'un texte sans numéros. @param {string[]} lignes */
const paragraphesHtml = lignes =>
  html`${lignes.map(ligne => html`<p class="texteDeSeance">${typographieFrancaise(ligne)}</p>`)}`;

/** Avec qui se fait une étape : un personnage, plein avec l'enseignant, pâle en autonomie ; il se touche pour changer.
 *  @param {EtapePlacee} etape @param {number} rang */
function avecQuiHtml({ avec, titre }, rang) {
  const quoi = avec ? "avec l'enseignant" : "en autonomie";
  return html`<button type="button" class="presenceDeLEtape${avec ? " avecLEnseignant" : ""}" data-qui-de-l-etape="${rang}" \
title="${avec ? "Avec l'enseignant" : "Autonomie"} : toucher pour changer aujourd'hui" \
aria-label="${titre} : ${quoi}. Toucher pour changer aujourd'hui"${Apercu.date ? html` disabled` : ""}>${svg("personne")}</button>`;
}

/** Les étapes d'une séance se partagent entre l'enseignant et l'autonomie, ou c'est ce qu'on a changé aujourd'hui : le
 *  personnage de chacune se montre alors. @param {SeanceSuivie} seance */
const estPartagee = ({ etapes, cle }) =>
  (etapes.some(({ avec }) => avec) && etapes.some(({ avec }) => avec === false)) ||
  Object.keys(presencesChangees(Deroule.etat(), cle)).length > 0;

/** Une étape est-elle une phase d'une fiche de préparation ? @param {EtapePlacee} etape */
const estUnePhase = ({ consigne }) => consigne !== undefined;

/** Le titre d'une étape ; pour une phase, avec sa modalité : « Manipulation · binômes ».
 *  @param {import("./lecture-seance.js").EtapeDeSeance} etape */
const titreDeLEtape = ({ titre, modalite }) =>
  typographieFrancaise(modalite ? `${titre} · ${modalite.toLowerCase()}` : titre);

/** La durée d'une étape ; pour la phase en cours, le temps qui lui reste. @param {SeanceSuivie} seance @param {number} rang */
function dureeDeLEtape(seance, rang) {
  const etape = seance.etapes[rang];
  if (!estUnePhase(etape) || !estEnTrainDeSeFaire(seance, rang)) return `${etape.minutes} min`;
  const reste = Math.ceil(resteDeLEtape(seance, rang));
  return reste < 1 ? "à terminer" : `encore ${reste} min`;
}

/** Le minuteur d'une phase ouverte, réglé sur ce qui lui reste. @param {EtapePlacee} etape @param {number} rang */
const minuteurHtml = ({ titre }, rang) =>
  html`<button type="button" class="minuteurDEtape" data-minuteur-de-l-etape="${rang}" title="Minuteur pour cette phase (lancé aussitôt)" \
aria-label="${titre} : lancer le minuteur de cette phase">${svg("minuteur")}</button>`;

/** Sous une phase ouverte qui n'est pas celle en cours : y revenir. @param {number} rang */
const retourHtml = rang =>
  html`<button type="button" class="retourALEtape" data-revenir-de-l-etape="${rang}" title="Montrer de nouveau la phase en cours">\
${svg("actualiser")}<span>Phase en cours</span></button>`;

/** Ce que dit une étape sous son titre : son détail ; la consigne des élèves, quand une phase est ouverte.
 *  @param {EtapePlacee} etape @param {boolean} ouverte */
function precisionsHtml({ detail, consigne }, ouverte) {
  if (consigne !== undefined && !ouverte) return "";
  const ligne =
    consigne &&
    html`<span class="consigneDEtape">${svg("message")}<span>${typographieFrancaise(consigne)}</span></span>`;
  return html`${detail && html`<span class="detailDEtape">${typographieFrancaise(detail)}</span>`}${ligne}`;
}

/** Une étape : son numéro à cocher, son titre et son détail, avec qui elle se fait, sa durée ; pour une phase ouverte, son
 *  minuteur et le retour à la phase en cours.
 *  @param {SeanceSuivie} seance @param {number} rang @param {{cochee: boolean, ouverte: boolean, partagee: boolean}} etat */
function etapeHtml(seance, rang, { cochee, ouverte, partagee }) {
  const etape = seance.etapes[rang],
    numero = rang + 1,
    phaseOuverte = ouverte && estUnePhase(etape),
    aRevenir = phaseOuverte && ![rang, -1].includes(rangDeLEtapeEnCours(seance)),
    duree = etape.minutes > 0 && html`<span class="dureeDEtape">${dureeDeLEtape(seance, rang)}</span>`,
    classes = [cochee && "cochee", ouverte && "ouverte", phaseOuverte && "phaseOuverte"].filter(Boolean).join(" ");
  return html`<li class="etapeDeSeance ${classes}">\
<button type="button" class="numeroDEtape" role="checkbox" aria-checked="${cochee}" data-cocher-etape="${rang}" \
aria-label="Étape ${numero} : ${etape.titre}"${Apercu.date ? html` disabled` : ""}>${cochee ? svg("coche") : numero}</button>\
<button type="button" class="texteDEtape" data-ouvrir-etape="${rang}" aria-expanded="${ouverte}"><b>${titreDeLEtape(etape)}</b>\
${precisionsHtml(etape, ouverte)}</button>\
${partagee ? avecQuiHtml(etape, rang) : ""}${duree}${phaseOuverte && etape.minutes > 0 ? minuteurHtml(etape, rang) : ""}\
${aRevenir ? retourHtml(rang) : ""}</li>`;
}

/** Coche ou décoche une étape ; la feuille redessinée revient à l'étape en cours. @param {string} cle @param {number} rang */
function cocherLEtape(cle, rang) {
  choisirLEtape(cle, null);
  Deroule.modifier(suivi => basculerEtape(suivi, cle, rang));
}

/** Change, pour aujourd'hui, avec qui se fait une étape ; un second clic revient à ce qui était prévu.
 *  @param {SeanceSuivie} seance @param {number} rang */
function changerAvecQui({ cle, etapes }, rang) {
  const dejaChangee = rang in presencesChangees(Deroule.etat(), cle);
  Deroule.modifier(suivi => changerLaPresence(suivi, cle, rang, dejaChangee ? undefined : !etapes[rang].avec));
}

/** Ouvre une étape en entier ; un second clic revient à l'étape en cours. @param {SeanceSuivie} seance @param {number} rang */
function ouvrirLEtape(seance, rang) {
  choisirLEtape(seance.cle, rangDeLEtapeMontree(seance) === rang ? null : rang);
  /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
}

/** Lance le minuteur sur ce qui reste à une étape. @param {SeanceSuivie} seance @param {number} rang */
function lancerLeMinuteur(seance, rang) {
  Minuteur.montrer();
  Minuteur.retablir({ manuel: true, act: seance.etapes[rang].titre, ens: "" });
  Minuteur.ecrireLesLibelles();
  Minuteur.regler(Math.max(1, Math.ceil(resteDeLEtape(seance, rang))) * 60000);
  Minuteur.marcheArret();
}

/** Le geste d'un bouton de la feuille, d'après ses attributs. @param {SeanceSuivie} seance @param {DOMStringMap} attributs */
function faireLeGeste(seance, { cocherEtape, ouvrirEtape, quiDeLEtape, minuteurDeLEtape, revenirDeLEtape }) {
  if (cocherEtape) cocherLEtape(seance.cle, Number(cocherEtape));
  else if (quiDeLEtape) changerAvecQui(seance, Number(quiDeLEtape));
  else if (minuteurDeLEtape) lancerLeMinuteur(seance, Number(minuteurDeLEtape));
  else ouvrirLEtape(seance, Number(revenirDeLEtape ?? ouvrirEtape));
}

/** Écrit dans une feuille déjà dessinée le temps qui reste à la phase ouverte. @param {?HTMLElement} racine la feuille, ou ce
 *  qui la contient @param {SeanceSuivie} seance */
function avancerLaPhase(racine, seance) {
  const duree = $(`[data-seance="${CSS.escape(seance.cle)}"] .phaseOuverte .dureeDEtape`, racine ?? document);
  if (duree) duree.textContent = dureeDeLEtape(seance, rangDeLEtapeMontree(seance));
}

/** La feuille de route d'une séance. @param {SeanceSuivie} seance @returns {HTMLElement} */
function feuilleDeRoute(seance) {
  const { lue, cle, etapes } = seance,
    cochees = etapesCochees(Deroule.etat(), cle),
    ouverte = rangDeLEtapeMontree(seance),
    partagee = estPartagee(seance);
  const lignes = etapes.map((_, rang) =>
      etapeHtml(seance, rang, { cochee: cochees.includes(rang), ouverte: rang === ouverte, partagee })
    ),
    objectif =
      lue.objectif && html`<p class="objectifDeSeance"><b>Objectif</b> ${typographieFrancaise(lue.objectif)}</p>`,
    apres = paragraphesHtml(lue.apres),
    partages = partagee ? " partagees" : "";
  const feuille = el(
    "div",
    { class: "feuilleDeRoute" },
    html`<div class="avantLesEtapes">${objectif}${paragraphesHtml(lue.avant)}</div>\
${lignes.length ? html`<ol class="etapesDeSeance${partages}">${lignes}</ol><div class="apresLesEtapes">${apres}</div>` : ""}`
  );
  feuille.addEventListener("click", evenement => {
    const bouton = /** @type {HTMLElement} */ (evenement.target).closest("button");
    if (!bouton) return;
    faireLeGeste(seance, bouton.dataset);
    // la carte vient d'être redessinée : le clavier reste sur le même bouton
    const repere = [...bouton.attributes].find(({ name }) => name.startsWith("data-"));
    $(`[data-seance="${CSS.escape(cle)}"] [${repere?.name}="${repere?.value}"]`)?.focus({ preventScroll: true });
  });
  feuille.dataset.seance = cle;
  return feuille;
}

export { titreDeLEtape, avancerLaPhase, feuilleDeRoute };
