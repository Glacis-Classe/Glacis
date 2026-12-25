/* Le widget Journée couché (taille « Bandeau ») : la demi-journée sur une rangée de l'Accueil, de gauche à droite, une ligne par
   niveau. Ce qui est fini se resserre ; les autres colonnes sont d'autant plus larges que l'activité dure.
   Couche : fonctions (journee/). Emploie les cellules (cellule-de-la-journee.js), les niveaux de la classe et le socle ;
     employé par journee-affichee.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : à deux ou trois niveaux, la carte « En ce moment » prend toute la largeur ; le bandeau va dessous, et se
     lit comme une frise. La largeur d'une colonne ne dépend pas que de la durée : un titre doit y tenir, et ce qui a une
     ligne par niveau, moins haut, demande plus de largeur que ce que toute la classe fait ensemble. */
import { html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit, typographieFrancaise } from "../coeur/temps.js";
import { marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { celluleHtml } from "./cellule-de-la-journee.js";
import { estFinie } from "./liste-journee.js";

/** @typedef {import("./cellule-de-la-journee.js").Cellule} Cellule */
/** @typedef {import("./liste-journee.js").RangeeDecrite} RangeeDecrite */
/** @typedef {import("./liste-journee.js").JourneeADessiner} JourneeADessiner */

/** La largeur d'une colonne resserrée (pause, activité finie), en rem. */
const LARGEUR_SERREE = 3.9;
/** La place d'une lettre d'un titre, en em, et celle du mot le plus long pour lequel on élargit une colonne. */
const LARGEUR_D_UNE_LETTRE = 0.66,
  LARGEUR_DU_PLUS_LONG_MOT = 9.4;
/** Ce que pèse une activité quand les colonnes se partagent la place, pour une même durée : plus si elle a une ligne par
 *  niveau (moins haute, son titre va moins à la ligne), et plus si elle est en cours. */
const POIDS_PAR_NIVEAU = 1.5,
  POIDS_EN_COURS = 1.3;
/** Ajoutée à chaque durée, en minutes : une activité courte garde de quoi écrire son titre. */
const DUREE_DE_BASE = 20;

/** Resserrée : une pause, ou ce que tous les niveaux ont fini. @param {RangeeDecrite} decrite */
const estSerree = decrite => decrite.rangee.pause || estFinie(decrite);

/** La place qu'il faut à une cellule, en em, sans sa case ni son dessin : son plus long mot, avec le « : » qui le suit.
 *  @param {Cellule} cellule */
function largeurDuTitre({ creneau: { activites } }) {
  const lettres = Math.max(
    ...activites.flatMap(({ titre }) =>
      typographieFrancaise(titre)
        .split(/[ -]+/)
        .map(mot => mot.length)
    )
  );
  return Math.min(LARGEUR_DU_PLUS_LONG_MOT, lettres * LARGEUR_D_UNE_LETTRE);
}

/** La largeur d'une colonne : resserrée ; ou selon la durée, sans descendre sous ce qu'il faut au plus long mot d'un titre
 *  (--place-du-dessin : sa case et son dessin, bandeau-journee.css). @param {RangeeDecrite} decrite @returns {string} */
function largeurDeLaColonne(decrite) {
  if (estSerree(decrite)) return `${LARGEUR_SERREE}rem`;
  const { rangee, colonnes } = decrite,
    duree = minutesDepuisMinuit(rangee.fin) - minutesDepuisMinuit(rangee.debut),
    enCours = colonnes.flat().some(cellule => cellule.enCours),
    poids = (DUREE_DE_BASE + duree) * (rangee.commune ? 1 : POIDS_PAR_NIVEAU) * (enCours ? POIDS_EN_COURS : 1),
    // plusieurs cellules à la suite dans une colonne se partagent sa largeur
    cellules = Math.max(...colonnes.map(({ length }) => length)),
    titres = Math.max(
      ...colonnes.map(colonne => colonne.reduce((somme, cellule) => somme + largeurDuTitre(cellule), 0))
    );
  return `minmax(calc(${cellules} * var(--place-du-dessin) + ${titres.toFixed(1)}em), ${Math.round(poids)}fr)`;
}

/** Une colonne : l'heure, puis une ligne par niveau (une seule quand toute la classe fait la même chose).
 *  @param {RangeeDecrite} decrite @param {JourneeADessiner} journee */
function colonneHtml(decrite, { jour: { seNote }, ouverte }) {
  const { rangee, colonnes } = decrite,
    commence = minutesDepuisMinuit(rangee.debut),
    finit = minutesDepuisMinuit(rangee.fin),
    classes = [
      "rangeeDeLaJournee",
      rangee.pause && "pause",
      estFinie(decrite) && "terminee",
      estSerree(decrite) && "resserree",
      rangee.commune && "commune",
    ].filter(Boolean);
  return html`<div class="${classes.join(" ")}" data-commence="${commence}" data-finit="${finit}">\
<span class="heureDeRangee">${heureTexte(commence)}</span>${colonnes.map(
    cellules =>
      html`<div class="ligneDuNiveau">${cellules.map(cellule =>
        celluleHtml(cellule, { ouverte: cellule.cle === ouverte, avecPastille: false, seNote })
      )}</div>`
  )}<i class="heureActuelle"></i></div>`;
}

/** La Journée couchée. @param {JourneeADessiner} journee @returns {MorceauHtml} */
function bandeauDeLaJourneeHtml(journee) {
  const { montrees } = journee,
    niveaux = montrees.some(({ rangee }) => !rangee.commune) ? niveauxClasse() : [],
    colonnes = [niveaux.length ? "max-content" : "", ...montrees.map(largeurDeLaColonne)].join(" "),
    noms = html`<div class="nomsDesNiveaux"><span class="heureDeRangee"></span>${niveaux.map(
      niveau => html`<span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span>`
    )}</div>`;
  return html`<div class="rangeesDeLaJournee" style="--lignes:${Math.max(1, niveaux.length)};--colonnes:${colonnes}">\
${niveaux.length ? noms : ""}${montrees.map(decrite => colonneHtml(decrite, journee))}</div>`;
}

export { bandeauDeLaJourneeHtml };
