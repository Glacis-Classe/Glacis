/* OPÉRATIONS › la grille montrée : le HTML des cases, des traits, de la table des multiples, de l'illustration et de
   l'explication de l'étape en cours.
   Couche : fonctions (tableaux/). Sorti de operations.js sans rien changer ; du HTML fabriqué, rien de lu ni d'écrit.
   Données : lit les cases remplies par les élèves (saisies, verif) qu'on lui donne.
   Accroches : aucune. */
import { esc } from "../coeur/page.js";
import { Illus } from "./operations-illustration.js";

/** @typedef {import("./operations.js").ReglagesOperation} ReglagesOperation */
/** @typedef {import("./operations.js").TypeOperation} TypeOperation */
/** @typedef {import("./operations.js").EtatOperation} EtatOperation */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */

/** Ce que dit le tableau tant qu'aucune opération n'est posée. */
const SANS_OPERATION = "Écrivez deux nombres en haut, puis « Poser », ou « 🎲 » pour une opération au hasard.";
/** « neuf » (en surbrillance) pour ce qui apparaît à l'étape montrée. @param {boolean|number|undefined} estNeuf */
const neufSi = estNeuf => (estNeuf ? " neuf" : "");
/** Une case montrée de l'opération posée : son chiffre, ses petits nombres (retenues) et ses marques.
 *  @param {import("./operations-posees-base.js").Cellule} cellule @param {string} position @param {string} petit
 *  @param {(etape?: number) => boolean} vis @param {number} k */
function caseMontreeHtml(cellule, position, petit, vis, k) {
  const neuf = neufSi(cellule.et && cellule.et === k);
  const sup =
    cellule.sup && vis(cellule.sup.et)
      ? `<i class="noteDessus${neufSi(cellule.sup.et === k)}">${esc(cellule.sup.texte)}</i>`
      : "";
  const sub =
    cellule.sub && vis(cellule.sub.et)
      ? `<i class="noteDessous${neufSi(cellule.sub.et === k)}">${esc(cellule.sub.texte)}</i>`
      : "";
  const barre = cellule.barre && vis(cellule.barre) ? " barre" : "",
    part = cellule.part && vis(cellule.part) ? " part" : "",
    abs = cellule.abaisse && vis(cellule.abaisse) ? `<i class="abaissementFleche">↓</i>` : "";
  return (
    `<div class="caseOperation ${cellule.cls}${petit}${neuf}${barre}${part}" style="${position}">` +
    `${sup}<span class="valeurDeCellule">${esc(cellule.texte)}</span>${sub}${abs}</div>`
  );
}
/** Le numéro de l'étape montrée (« Étape 2 / 5 »), ou le nombre d'étapes avant la première.
 *  @param {number} k @param {number} nombreEtapes */
const numeroDEtape = (k, nombreEtapes) => (k ? `Étape ${k} / ${nombreEtapes}` : `${nombreEtapes} étapes`);
/** Sous l'opération : le numéro de l'étape et, si l'explication est demandée, ce que dit cette étape.
 *  @param {ReglagesOperation} reglages @param {import("./operations-posees-base.js").PlanPose} plan @param {number} k */
function explicationHtml(reglages, plan, k) {
  const numero = `<span class="operationPoseeEtapeNumero">${numeroDEtape(k, plan.etapes.length)}</span>`;
  if (!reglages.avecExplication) return `<div class="operationPoseeExplication court">${numero}</div>`;
  const texteHtml = k
    ? esc(plan.etapes[k - 1])
    : "Opération posée. ▶ ou espace : étape suivante · ◀ : revenir. Les élèves peuvent aussi remplir les cases vides.";
  return `<div class="operationPoseeExplication">${numero}<span class="operationPoseeEtapeTexte">${texteHtml}</span></div>`;
}

/** Les cases de la grille : montrées jusqu'à l'étape k (la nouvelle en surbrillance), sinon une case à remplir.
 *  @param {PlanPose} plan @param {number} k @param {Pick<EtatOperation, "saisies"|"verif">} etat */
function casesDeLaGrille(plan, k, etat) {
  /** @param {number} [etape] */
  const vis = etape => !etape || etape <= k;
  let casesHtml = "";
  plan.lignes.forEach((ligne, numeroLigne) => {
    for (const [colonne, cellule] of Object.entries(ligne.cases)) {
      const position = `grid-row:${numeroLigne + 1};grid-column:${+colonne + 1}`,
        petit = ligne.h === "petite" ? " casePetite" : "";
      if (vis(cellule.et)) casesHtml += caseMontreeHtml(cellule, position, petit, vis, k);
      else if (cellule.saisie) casesHtml += caseASaisirHtml(numeroLigne + ":" + colonne, petit, position, etat);
    }
  });
  return casesHtml;
}
/** Une case vide que les élèves remplissent (avec la marque « juste » ou « faux » après vérification).
 *  @param {string} cle @param {string} petit @param {string} position @param {Pick<EtatOperation, "saisies"|"verif">} etat */
function caseASaisirHtml(cle, petit, position, etat) {
  const saisie = etat.saisies.get(cle) || "",
    verdict = etat.verif.get(cle);
  return (
    `<div class="caseOperation vide${petit}" style="${position}">` +
    (`<input class="champOperationPosee${verdict ? " " + verdict : ""}" ` +
      `aria-label="Chiffre de la case" data-case-saisie="${cle}" maxlength="1" inputmode="numeric" ` +
      `value="${esc(saisie)}" autocomplete="off"></div>`)
  );
}
/** Virgules, traits de l'opération et potence de la division. @param {PlanPose} plan @param {number} k */
function traitsDeLaGrille(plan, k) {
  /** @param {number} [etape] */
  const vis = etape => !etape || etape <= k;
  let traitsHtml = "";
  for (const trait of plan.deco) {
    if (trait.type === "virg" && vis(trait.et))
      traitsHtml += `<div class="virguleOperation${trait.et && trait.et === k ? " neuf" : ""}" style="grid-row:${trait.ligne + 1};grid-column:${trait.colonne + 1}">,</div>`;
    if (trait.type === "bar" && vis(trait.et))
      traitsHtml += `<div class="operationPoseeBarre" style="grid-row:${trait.ligne + 1};grid-column:${trait.colonneDebut + 1}/${trait.colonneFin + 2}"></div>`;
    if (trait.type === "vline")
      traitsHtml += `<div class="operationPoseeTraitVertical" style="grid-row:${trait.ligneDebut + 1}/${(trait.ligneFin ?? plan.lignes.length - 1) + 2};grid-column:${trait.colonne + 1}"></div>`;
    if (trait.type === "hline")
      traitsHtml += `<div class="operationPoseeTraitHorizontal" style="grid-row:${trait.ligne + 1};grid-column:${trait.colonneDebut + 1}/${trait.colonneFin + 2}"></div>`;
  }
  return traitsHtml;
}
/** Division : la table des multiples du diviseur, à côté de la potence (réglage). @param {ReglagesOperation} reglages */
function multiplesDuDiviseur(reglages) {
  return reglages.operation === "div" && reglages.multiples
    ? `<div class="operationPoseeTableMultiples"><b>Multiples de ${parseInt(reglages.second, 10)}</b>${Array.from(
        { length: 9 },
        (_, i) =>
          `<span>${i + 1} × ${parseInt(reglages.second, 10)} ` +
          `= <b>${(i + 1) * parseInt(reglages.second, 10)}</b></span>`
      ).join("")}</div>`
    : "";
}
/** Addition et soustractions : le matériel de numération de l'étape k (réglage « illustration »).
 *  @param {ReglagesOperation} reglages @param {PlanPose} plan @param {number} k */
function illustrationDeLEtape(reglages, plan, k) {
  if (!(reglages.avecIllustration && ["add", "cas", "comp"].includes(reglages.operation))) return "";
  if (!plan.ill?.init)
    return `<div class="operationPoseeDessin vide">Illustration disponible pour les nombres entiers jusqu'à 9 999.</div>`;
  return `<div class="operationPoseeDessin">${Illus.svg(/** @type {import("./operations-posees-base.js").ModeleIllustration} */ (k ? plan.ill.etats[k - 1] : plan.ill.init))}</div>`;
}

export {
  SANS_OPERATION,
  explicationHtml,
  casesDeLaGrille,
  traitsDeLaGrille,
  multiplesDuDiviseur,
  illustrationDeLEtape,
};
