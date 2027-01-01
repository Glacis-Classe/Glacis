/* Une activité de la Journée, dépliée : son horaire, sa séance en entier (objectif, étapes), son matériel et ses documents, ce
   qui a lieu en même temps ; puis de quoi la noter, en faire l'activité en cours, l'ouvrir dans Préparer.
   Couche : fonctions (journee/). Emploie la cellule qu'on a touchée (cellule-de-la-journee.js), la séance préparée, le
     bilan, les gestes du déroulé et le socle ; employé par journee-affichee.js (dans la liste, ou au-dessus du bandeau).
   Données : aucune en propre ; noter passe par Deroule (section « deroule » du fichier du jour).
   Accroches : émet « preparer:ouvrir » (preparer/ n'est pas importé d'ici).
   Pourquoi ainsi : la ligne ne montre que ce qui se lit de loin ; la description entière et les gestes rares s'ouvrent avec
     l'activité, au lieu d'être coupés au bout de la ligne ou cachés dans un menu. */
import { Crochets } from "../coeur/crochets.js";
import { EDITION, ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { el, html } from "../coeur/page.js";
import { maintenant, plage, typographieFrancaise } from "../coeur/temps.js";
import { lieuTexte } from "./activites-du-moment.js";
import { activitesDuCreneau, activitesDuNiveau, phraseDuReste } from "./bilan-par-niveau.js";
import { rendreMaterielDuMoment } from "./carte-moment.js";
import { seanceDe } from "./cellule-de-la-journee.js";
import { Apercu, Deroule } from "./deroule.js";
import { etapesCochees } from "./etapes-cochees.js";
import { titreDeLEtape } from "./feuille-de-route.js";
import { PiecesJointes } from "./pieces-jointes.js";
import { estPreparee, seanceDeLActivite, texteDeLaSeance } from "./seance-preparee.js";
import { signeDuStatut, statutDuBilan, STATUTS, STATUTS_A_CHOISIR } from "./statuts-du-bilan.js";

/** @typedef {import("./cellule-de-la-journee.js").Cellule} Cellule */
/** @typedef {import("./cellule-de-la-journee.js").JourMontre} JourMontre */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./lecture-seance.js").EtapeDeSeance} EtapeDeSeance */

/** Deroule vu avec ses gestes (gestes-du-deroule.js, gestes-par-niveau.js) : le même objet. */
const DerouleEtGestes = /** @type {import("./gestes-du-deroule.js").DerouleAvecGestes} */ (Deroule);

/* ---------- les gestes ---------- */

/** Donne un statut à une cellule (null : ne plus la noter) : pour toute la classe, ou pour son niveau seulement.
 *  @param {Cellule} cellule @param {JourMontre} jour @param {?string} statut */
function noterLaCellule({ creneau, commune }, { plan }, statut) {
  if (commune) DerouleEtGestes.statut(creneau.rang, plan[creneau.rang], statut);
  else DerouleEtGestes.statutDuCreneauDUnNiveau(creneau, statut);
}

/** Fait d'une cellule l'activité en cours ; en aperçu d'un autre jour, celle que montre la carte.
 *  @param {Cellule} cellule */
function enFaireLActiviteEnCours({ creneau, commune }) {
  if (Apercu.date) Apercu.aller(creneau.rang);
  else if (commune) DerouleEtGestes.aller(creneau.rang);
  else DerouleEtGestes.allerAuCreneauDUnNiveau(creneau);
}

/* ---------- la description ---------- */

/** Les paragraphes d'un texte. @param {string[]} lignes */
const paragraphesHtml = lignes => html`${lignes.map(ligne => html`<p>${typographieFrancaise(ligne)}</p>`)}`;

/** Une étape de la séance ; pour une phase d'une fiche, la consigne des élèves en plus. @param {EtapeDeSeance} etape
 *  @param {boolean} cochee */
function etapeDepliee(etape, cochee) {
  const { detail, minutes, consigne } = etape,
    pourLesEleves =
      consigne &&
      html`<span class="consigneDepliee">${svg("message", "iconeSvg iconeDansTexte")}${typographieFrancaise(consigne)}</span>`;
  return html`<li class="${cochee ? "cochee" : ""}"><b>${titreDeLEtape(etape)}</b>\
${detail && html`&nbsp;: ${typographieFrancaise(detail)}`}${minutes > 0 && html` <small>${minutes} min</small>`}${pourLesEleves}</li>`;
}

/** La séance d'une activité, en entier ; les étapes déjà cochées aujourd'hui sont pâles. @param {ActiviteDuJour} activite
 *  @param {number[]} cochees */
function seanceHtml(activite, cochees) {
  const { objectif, avant, etapes, apres } = seanceDeLActivite({ ...activite, contenu: texteDeLaSeance(activite) }),
    lignes = etapes.map((etape, rang) => etapeDepliee(etape, cochees.includes(rang)));
  return html`${objectif && html`<p><b class="libelleDepliee">Objectif</b> ${typographieFrancaise(objectif)}</p>`}${paragraphesHtml(avant)}\
${lignes.length ? html`<ol>${lignes}</ol>` : ""}${paragraphesHtml(apres)}`;
}

/** Une activité dans la description : son titre si elle n'est pas seule, sa séance, son matériel et ses documents.
 *  @param {ActiviteDuJour} activite @param {{titree: boolean, cochees: number[], avecPieces: boolean, enPlus?: boolean}} options
 *  avecPieces : ses pièces jointes y ont leur bouton ; enPlus : elle a lieu en même temps (∥) @returns {HTMLElement} */
function blocDeLActivite(activite, { titree, cochees, avecPieces, enPlus = false }) {
  const precisions = [plage(activite), lieuTexte(activite)].filter(Boolean).join(" · "),
    signe = enPlus ? html`<span class="pastilleNiveau pastilleParallele">∥</span> ` : "",
    titre = titree ? html`<h4>${signe}${typographieFrancaise(activite.titre)} <small>${precisions}</small></h4>` : "",
    detail = estPreparee(activite) && activite.detail ? html`<p>${typographieFrancaise(activite.detail)}</p>` : "",
    bloc = el("div", {}, html`${titre}${detail}${seanceHtml(activite, cochees)}`),
    materiel = el("div", { class: "materielDuMoment" });
  rendreMaterielDuMoment(activite, materiel);
  bloc.append(materiel);
  if (avecPieces) bloc.append(...PiecesJointes.boutons(activite));
  return bloc;
}

/** Tout ce qui est prévu dans une cellule. @param {Cellule} cellule @param {JourMontre} jour
 *  @param {boolean} avecPieces les pièces jointes ont leur bouton @returns {HTMLElement[]} */
function descriptions({ creneau, paralleles }, jour, avecPieces) {
  if (creneau.type === "pause") return [];
  const titree = creneau.activites.length + paralleles.length > 1;
  return [
    ...creneau.activites.map(activite =>
      blocDeLActivite(activite, {
        titree,
        avecPieces,
        cochees: jour.seNote ? etapesCochees(Deroule.etat(), seanceDe(activite, creneau, jour).cle) : [],
      })
    ),
    ...paralleles.map(autre => blocDeLActivite(autre, { titree, avecPieces, cochees: [], enPlus: true })),
  ];
}

/* ---------- les boutons ---------- */

/** Les quatre choix pour noter ; celui déjà donné est enfoncé, le toucher le retire. @param {Cellule} cellule */
function choixDuStatutHtml({ creneau, commune, statut }) {
  const activites = commune ? activitesDuCreneau(maintenant(), creneau.rang) : activitesDuNiveau(creneau),
    reste = phraseDuReste(Deroule.etat(), activites);
  return html`<div class="choixDuStatut" role="group" aria-label="Noter">${STATUTS_A_CHOISIR.map(cle => {
    const explication = (cle === "partiel" && reste) || statutDuBilan(cle)?.explication;
    return html`<button type="button" class="btn statutAChoisir" data-statut="${cle}" aria-pressed="${cle === statut}" \
title="${cle === statut ? "Ne plus la noter" : explication}"><i>${signeDuStatut(cle)}</i>${STATUTS[cle].nom}</button>`;
  })}</div>`;
}

/** Un bouton de l'activité dépliée. @param {string} icone @param {string} texte @param {() => void} geste */
const boutonDepliee = (icone, texte, geste) =>
  el("button", { type: "button", class: "btn", onclick: geste }, html`${svg(icone)}<span>${texte}</span>`);

/** Les autres gestes : l'activité en cours, la note du remplaçant, Préparer. @param {Cellule} cellule
 *  @param {JourMontre} jour @param {() => void} apres une fois le geste fait @returns {HTMLElement[]} */
function autresGestes(cellule, { seNote, plan, date }, apres) {
  const { creneau, commune, enCours } = cellule,
    enRemplacement = ModeRemplacant.actif() || EDITION === "remplacant",
    boutons = [];
  /** @param {() => void} geste */
  const puisFermer = geste => () => {
    apres();
    geste();
  };
  if ((seNote || Apercu.date) && !enCours)
    boutons.push(
      boutonDepliee(
        "suivant",
        Apercu.date ? "Montrer cette activité" : "C'est l'activité en cours",
        puisFermer(() => enFaireLActiviteEnCours(cellule))
      )
    );
  if (seNote && ModeRemplacant.actif() && creneau.type !== "pause") {
    const { creneau: activite, i } = commune
      ? { creneau: plan[creneau.rang], i: creneau.rang }
      : activitesDuNiveau(creneau)[0];
    boutons.push(
      boutonDepliee(
        "crayon",
        Deroule.entree(i, activite)?.noteRemplacant ? "Modifier la note" : "Laisser une note à l'enseignant",
        puisFermer(() => DerouleEtGestes.note(i, activite))
      )
    );
  }
  if (!enRemplacement)
    boutons.push(
      boutonDepliee(
        "crayonEdit",
        "Ouvrir dans Préparer",
        puisFermer(() => Crochets.annoncer("preparer:ouvrir", date))
      )
    );
  return boutons;
}

/** Une activité dépliée. @param {Cellule} cellule @param {JourMontre} jour
 *  @param {{titree: boolean, fermer: () => void}} options titree : au-dessus du bandeau, son titre est à redire, et
 *  ses pièces jointes aussi (le bandeau cache le maillon de ce qui est fini) ; fermer : appelée avant chaque geste @returns {HTMLElement} */
function activiteDepliee(cellule, jour, { titree, fermer }) {
  const { creneau, commune, noteEcrite } = cellule,
    { titre, niveau, type } = creneau,
    nom = typographieFrancaise(commune ? titre : `${niveau} : ${titre}`),
    enTete = titree ? html`<p class="titreDepliee"><b>${nom}</b> <small>${plage(creneau)}</small></p>` : html``,
    note =
      noteEcrite && !ModeRemplacant.actif()
        ? html`<p class="noteDepliee">${svg("crayon", "iconeSvg iconeDansTexte")}Une note est écrite : elle se lit dans Préparer.</p>`
        : "",
    zone = el("div", { class: "activiteDepliee" }, enTete),
    gestes = el(
      "div",
      { class: "gestesDeLActivite" },
      jour.seNote && type !== "pause" ? choixDuStatutHtml(cellule) : html``
    );
  zone.append(...descriptions(cellule, jour, titree));
  if (note) zone.insertAdjacentHTML("beforeend", html`${note}`);
  gestes.addEventListener("click", evenement => {
    const statut = /** @type {HTMLElement} */ (evenement.target).closest("button")?.dataset.statut;
    if (!statut) return;
    fermer();
    noterLaCellule(cellule, jour, statut === cellule.statut ? null : statut);
  });
  gestes.append(...autresGestes(cellule, jour, fermer));
  zone.append(gestes);
  return zone;
}

export { noterLaCellule, activiteDepliee };
