/* Tableau « Lecture », vue « Document » : choisir du texte sur la fiche, à la souris, au doigt ou au stylet : un mot
   touché, une suite de mots d'un glissé, un rectangle.
   Couche : fonctions (tableaux/) ; emploie lecture/mots-choisis.js.
   Données : aucune : le résultat d'un geste est rendu à lecture-document.js.
   Accroches : aucune.
   Pourquoi ainsi : (1) la fiche est un dessin (PDF) ou un texte déjà colorié (Word) : ce module ne connaît que des mots
     et leur place sur une feuille, donnés par l'aperçu, et sert aux deux ; (2) le mot du geste est le plus proche du
     doigt, qui est plus gros qu'une ligne de texte ; (3) la page ne défile plus d'elle-même sous un doigt (touch-action) :
     un geste commencé à côté du texte, ou à deux doigts, la fait défiler ici ; (4) un voile montre le choix pendant le
     geste et jusqu'à ce que la fiche recoloriée le remplace : il ne laisse aucun trait. */
import { el } from "../coeur/page.js";
import { dejaPoses } from "../lecture/mots-choisis.js";

/** @typedef {import("../lecture/mots-choisis.js").MotsChoisis} MotsChoisis */
/** @typedef {import("../lecture/mots-choisis.js").NomDePose} NomDePose */
/** Un cadre sur une feuille, en parts de sa largeur et de sa hauteur (de 0 à 1).
 *  @typedef {{x: number, y: number, x2: number, y2: number}} CadreDeFeuille */
/** Un mot de l'aperçu : celui du document, et le rang de la feuille où il est affiché. absent : il n'a pas été retrouvé
 *  dans le fichier (l'aperçu d'un Word le lit autrement), donc il ne peut pas être choisi.
 *  @typedef {import("../lecture/mots-choisis.js").MotDuDocument & {feuille: number, absent?: boolean}} MotDeLApercu */
/** Les feuilles d'un aperçu et leurs mots, dans l'ordre du texte. cadresDe : où un mot est écrit sur sa feuille (deux
 *  cadres s'il est coupé en fin de ligne).
 *  @typedef {{feuilles: HTMLElement[], mots: MotDeLApercu[], cadresDe: (mot: MotDeLApercu) => CadreDeFeuille[]}} MotsAffiches */
/** Ce que l'on choisit, et comment. pose et choisis sont relus à chaque geste : une fiche affichée peut en recevoir
 *  plusieurs avant d'être recoloriée. choisir reçoit les mots et leur pose (null pour les enlever) ; refuser : des
 *  mots du geste ne se colorient pas, parce qu'ils sont absents du fichier, ou tous écrits trop clair.
 *  @typedef {{geste: "mots" | "rectangle", pose: () => NomDePose, choisis: () => MotsChoisis,
 *    choisir: (mots: MotDeLApercu[], pose: ?NomDePose) => void, refuser: (raison: "absents" | "clairs") => void}} ReglagesDesGestes */
/** Le geste en cours : son pointeur, la feuille et le point de l'écran où il a commencé, les mots qu'il choisit, et s'il
 *  les enlève. premier, dernier : les bouts d'un glissé ; « defiler » : il fait défiler la page.
 *  @typedef {{genre: "mots" | "rectangle" | "defiler", pointeur: number, feuille: number, x: number, y: number,
 *    premier: ?MotDeLApercu, dernier: ?MotDeLApercu, mots: MotDeLApercu[], enlever: boolean}} GesteEnCours */
/** Ce que suivent les gestes d'une page. fond : ce qui défile ; pointeurs : la dernière place de chaque doigt posé (ou de la
 *  souris) ; attentes : ce qui reprend à la fin du geste.
 *  @typedef {{page: HTMLElement, fond: HTMLElement, affiches: MotsAffiches, reglages: ReglagesDesGestes,
 *    pointeurs: Map<number, {x: number, y: number}>, geste: ?GesteEnCours, attentes: Array<() => void>}} SuiviDesGestes */

/** Ce que rendent les gestes branchés. finis : attend la fin du geste en cours ; abandonner : l'oublie, sa page s'en va.
 *  @typedef {{finis: () => Promise<void>, abandonner: () => void}} GestesBranches */

/** Jusqu'où un mot est encore touché, en parts de la hauteur de sa ligne : souris, doigt ou stylet, pendant un glissé. */
const PORTEE = Object.freeze({ souris: 0.25, doigt: 0.6, glisse: 6 });
/** Une ligne d'écart éloigne plus qu'un mot d'écart. */
const POIDS_DE_LA_HAUTEUR = 3;

/** Vrai pour un mot qui peut être colorié. @param {MotDeLApercu} mot */
const seChoisit = ({ clair, absent }) => !clair && !absent;

/** Le mot d'une feuille le plus proche d'un point de l'écran, ou null au-delà de la portée.
 *  @param {MotsAffiches} affiches @param {number} feuille @param {{x: number, y: number}} point @param {number} portee */
function motLePlusProche({ feuilles, mots, cadresDe }, feuille, { x, y }, portee) {
  if (feuille < 0) return null;
  const { left, top, width, height } = feuilles[feuille].getBoundingClientRect();
  /** @type {?MotDeLApercu} */
  let proche = null;
  let mieux = Infinity;
  for (const mot of mots.filter(autre => autre.feuille === feuille))
    for (const cadre of cadresDe(mot)) {
      const ligne = (cadre.y2 - cadre.y) * height,
        ecartX = Math.max(left + cadre.x * width - x, x - left - cadre.x2 * width, 0),
        ecartY = Math.max(top + cadre.y * height - y, y - top - cadre.y2 * height, 0),
        distance = ecartX + ecartY * POIDS_DE_LA_HAUTEUR;
      if (distance >= mieux || Math.max(ecartX, ecartY) > portee * ligne) continue;
      mieux = distance;
      proche = mot;
    }
  return proche;
}

/** Les mots d'une feuille dont le milieu est dans un rectangle. @param {MotsAffiches} affiches @param {number} feuille
 *  @param {CadreDeFeuille} rectangle */
const motsDuRectangle = ({ mots, cadresDe }, feuille, rectangle) =>
  mots.filter(
    mot =>
      mot.feuille === feuille &&
      cadresDe(mot).some(cadre => {
        const milieuX = (cadre.x + cadre.x2) / 2,
          milieuY = (cadre.y + cadre.y2) / 2;
        return milieuX > rectangle.x && milieuX < rectangle.x2 && milieuY > rectangle.y && milieuY < rectangle.y2;
      })
  );

/** Les mots du premier au dernier d'un glissé, dans l'ordre du texte, quel que soit son sens.
 *  @param {MotDeLApercu[]} mots @param {MotDeLApercu} premier @param {MotDeLApercu} dernier */
function motsDuGlisse(mots, premier, dernier) {
  const [debut, fin] = [mots.indexOf(premier), mots.indexOf(dernier)].sort((avant, apres) => avant - apres);
  return mots.slice(debut, fin + 1);
}

/** Pose un cadre sur une feuille. @param {HTMLElement} feuille @param {CadreDeFeuille} cadre @param {string} classes */
function poserUnCadre(feuille, { x, y, x2, y2 }, classes) {
  const pose = el("div", { class: classes, "aria-hidden": "true" }),
    pourcent = /** @param {number} part */ part => `${(part * 100).toFixed(3)}%`;
  Object.assign(pose.style, {
    left: pourcent(x),
    top: pourcent(y),
    width: pourcent(x2 - x),
    height: pourcent(y2 - y),
  });
  feuille.append(pose);
}

/** Remplace le voile du geste en cours (ou du survol). @param {SuiviDesGestes} suivi @param {MotDeLApercu[]} mots
 *  @param {string} allure ce que le voile annonce */
function voiler({ page, affiches }, mots, allure) {
  for (const voile of page.querySelectorAll(".voileDuGeste")) voile.remove();
  for (const mot of mots)
    for (const cadre of affiches.cadresDe(mot))
      poserUnCadre(affiches.feuilles[mot.feuille], cadre, `voileDeMot voileDuGeste ${allure}`);
}

/** La feuille sous un point de l'écran, ou -1. @param {SuiviDesGestes} suivi @param {{x: number, y: number}} point */
const feuilleSous = ({ affiches }, { x, y }) =>
  affiches.feuilles.findIndex(feuille => {
    const { left, top, right, bottom } = feuille.getBoundingClientRect();
    return x >= left && x <= right && y >= top && y <= bottom;
  });

/** Un doigt se pose, ou le bouton de la souris s'enfonce. @param {SuiviDesGestes} suivi @param {PointerEvent} evenement */
function commencerLeGeste(suivi, evenement) {
  const { page, affiches, reglages, pointeurs, geste } = suivi,
    { pointerId, pointerType, button, clientX: x, clientY: y } = evenement,
    souris = pointerType === "mouse";
  if (souris && button !== 0) return;
  pointeurs.set(pointerId, { x, y });
  page.setPointerCapture(pointerId);
  if (geste) {
    // un deuxième doigt : on ne choisit plus, on fait défiler
    Object.assign(geste, { genre: "defiler", mots: [] });
    page.querySelector(".rectangleDuChoix")?.remove();
    return voiler(suivi, [], "");
  }
  const feuille = feuilleSous(suivi, { x, y }),
    premier =
      reglages.geste === "mots" && motLePlusProche(affiches, feuille, { x, y }, souris ? PORTEE.souris : PORTEE.doigt),
    rienSousLeDoigt = reglages.geste === "mots" ? !premier : feuille < 0;
  suivi.geste = {
    genre: rienSousLeDoigt ? "defiler" : reglages.geste,
    pointeur: pointerId,
    feuille,
    x,
    y,
    premier: premier || null,
    dernier: premier || null,
    mots: premier ? [premier] : [],
    enlever: dejaPoses(reglages.choisis(), premier ? [premier] : [], reglages.pose()),
  };
  montrerLeGeste(suivi);
}

/** Montre ce que choisit le geste en cours. @param {SuiviDesGestes} suivi */
const montrerLeGeste = suivi =>
  voiler(suivi, suivi.geste?.mots ?? [], suivi.geste?.enlever ? "motsEnleves" : "motsPoses");

/** Le doigt ou la souris bouge. @param {SuiviDesGestes} suivi @param {PointerEvent} evenement */
function continuerLeGeste(suivi, { pointerId, pointerType, clientX: x, clientY: y }) {
  const { fond, affiches, reglages, pointeurs, geste } = suivi,
    avant = pointeurs.get(pointerId);
  if (!geste) {
    if (pointerType !== "mouse" || reglages.geste !== "mots") return;
    const survole = motLePlusProche(affiches, feuilleSous(suivi, { x, y }), { x, y }, PORTEE.souris);
    return voiler(suivi, survole ? [survole] : [], "motSurvole");
  }
  if (!avant) return;
  pointeurs.set(pointerId, { x, y });
  if (geste.genre === "defiler") {
    fond.scrollLeft -= (x - avant.x) / pointeurs.size;
    fond.scrollTop -= (y - avant.y) / pointeurs.size;
    return;
  }
  if (geste.genre === "rectangle") tracerLeRectangle(suivi, geste, { x, y });
  else if (geste.premier) {
    const feuille = feuilleSous(suivi, { x, y });
    geste.dernier = motLePlusProche(affiches, feuille, { x, y }, PORTEE.glisse) ?? geste.dernier;
    geste.mots = motsDuGlisse(affiches.mots, geste.premier, geste.dernier ?? geste.premier);
  }
  montrerLeGeste(suivi);
}

/** Étend le rectangle jusqu'au pointeur, sans sortir de sa feuille. Il enlève si tous ses mots ont déjà cette pose.
 *  @param {SuiviDesGestes} suivi @param {GesteEnCours} geste @param {{x: number, y: number}} point */
function tracerLeRectangle({ page, affiches, reglages }, geste, { x, y }) {
  const feuille = affiches.feuilles[geste.feuille],
    { left, top, width, height } = feuille.getBoundingClientRect(),
    entreZeroEtUn = /** @param {number} part */ part => Math.min(Math.max(part, 0), 1),
    enOrdre = /** @param {number[]} bouts */ bouts => bouts.map(entreZeroEtUn).sort((avant, apres) => avant - apres),
    [gauche, droite] = enOrdre([(geste.x - left) / width, (x - left) / width]),
    [haut, bas] = enOrdre([(geste.y - top) / height, (y - top) / height]),
    rectangle = { x: gauche, y: haut, x2: droite, y2: bas };
  page.querySelector(".rectangleDuChoix")?.remove();
  poserUnCadre(feuille, rectangle, "rectangleDuChoix");
  geste.mots = motsDuRectangle(affiches, geste.feuille, rectangle);
  geste.enlever = dejaPoses(reglages.choisis(), geste.mots.filter(seChoisit), reglages.pose());
}

/** Le doigt se lève ou le geste est interrompu. Le voile des mots choisis reste jusqu'à ce que la fiche recoloriée prenne
 *  la place de celle-ci. @param {SuiviDesGestes} suivi @param {PointerEvent} evenement */
function finirLeGeste(suivi, { pointerId, type }) {
  const { page, reglages, pointeurs, geste, attentes } = suivi;
  pointeurs.delete(pointerId);
  if (!geste || (geste.genre === "defiler" ? pointeurs.size : pointerId !== geste.pointeur)) return;
  suivi.geste = null;
  page.querySelector(".rectangleDuChoix")?.remove();
  const mots = type === "pointerup" ? geste.mots : [],
    coloriables = mots.filter(seChoisit);
  voiler(suivi, coloriables, geste.enlever ? "motsEnleves" : "motsPoses");
  for (const voile of page.querySelectorAll(".voileDuGeste")) voile.classList.remove("voileDuGeste");
  if (coloriables.length) reglages.choisir(coloriables, geste.enlever ? null : reglages.pose());
  if (mots.some(({ absent }) => absent)) reglages.refuser("absents");
  else if (mots.length && !coloriables.length) reglages.refuser("clairs");
  for (const reprendre of attentes.splice(0)) reprendre();
}

/** Laisse l'enseignant choisir du texte sur un aperçu. @param {HTMLElement} page la page affichée, avec ses feuilles
 *  @param {HTMLElement} fond ce qui défile @param {MotsAffiches} affiches @param {ReglagesDesGestes} reglages
 *  @returns {GestesBranches} */
function brancherLesGestes(page, fond, affiches, reglages) {
  /** @type {SuiviDesGestes} */
  const suivi = { page, fond, affiches, reglages, pointeurs: new Map(), geste: null, attentes: [] };
  page.addEventListener("pointerdown", evenement => commencerLeGeste(suivi, evenement));
  page.addEventListener("pointermove", evenement => continuerLeGeste(suivi, evenement));
  page.addEventListener("pointerup", evenement => finirLeGeste(suivi, evenement));
  page.addEventListener("pointercancel", evenement => finirLeGeste(suivi, evenement));
  page.addEventListener("pointerleave", () => suivi.geste ?? voiler(suivi, [], ""));
  return {
    finis: () =>
      suivi.geste ? new Promise(reprendre => suivi.attentes.push(() => reprendre(undefined))) : Promise.resolve(),
    abandonner: () => {
      suivi.geste = null;
      for (const reprendre of suivi.attentes.splice(0)) reprendre();
    },
  };
}

export { brancherLesGestes };
