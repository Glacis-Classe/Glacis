/* Droite graduée, dessin : tout ce qui s'écrit dans le dessin de la droite (graduations, nombres, bonds, points, mystère,
   unités, pion et réserve replacés).
   Couche : fonctions (outils/). Emploie coeur/page.js, couleurs-cuisenaire.js, droite-graduee-nombres.js,
     droite-graduee-pion.js et droite-graduee-etiquettes.js ; employé par outils/droite-graduee.js.
   Données : ne lit ni n'écrit rien lui-même : il lit l'état de la Droite qui se donne à lui (réglages, bonds, points,
     nombre mystère, nombres cachés).
   Accroches : aucune.
   Pourquoi ainsi : sorti de droite-graduee.js (fenêtre, réglages, clics) ; la Droite se passe elle-même en paramètre. */

import { $, html } from "../coeur/page.js";
import { COULEURS_CUISENAIRE, CUISENAIRE } from "./couleurs-cuisenaire.js";
import { majReserve } from "./droite-graduee-etiquettes.js";
import { nombreEcritEnFrancais, taillePoliceDesNombres } from "./droite-graduee-nombres.js";
import { placerPion } from "./droite-graduee-pion.js";

/** @typedef {import("./droite-graduee.js").LaDroite} LaDroite */
/** @typedef {import("./droite-graduee.js").PreferencesDeDroite} PreferencesDeDroite */

/** la demi-hauteur d'un trait : plus long toutes les 5 graduations, plus long encore toutes les 10 (en nombre de pas)
 *  @param {number} k */
function demiHauteurDuTrait(k) {
  if (k % 10 === 0) return 22;
  return k % 5 === 0 ? 16 : 10;
}

/** Une graduation : son trait, son nombre ou une case vide s'il est caché ; un rectangle invisible (droiteZoneDeClic) élargit la
 *  zone où l'on touche.
 *  @param {LaDroite} droite la Droite @param {number} i @param {number} x @param {number} dx @param {number} taillePolice
 *  @param {boolean} vise */
function graduationHtml(droite, i, x, dx, taillePolice, vise) {
  const axeY = droite.Y,
    k = Math.round(droite.valeur(i) / droite.prefs().pas),
    h = demiHauteurDuTrait(k);
  let nombre = "";
  if (droite.visible(i))
    nombre = html`<text x="${x}" y="${axeY + 30 + taillePolice * 0.4}" class="droiteNombre" style="font-size:${taillePolice}px">${nombreEcritEnFrancais(droite.valeur(i))}</text>`;
  else if (droite.bascules.get(i) === false || i === droite.mystere)
    nombre = html`<rect x="${x - taillePolice * 0.7}" y="${axeY + 26}" width="${taillePolice * 1.4}" height="${taillePolice * 1.2}" rx="4" class="droiteCache${vise ? " place" : ""}"/>`;
  return html`<g class="droiteGraduation" data-graduation="${i}"><line x1="${x}" y1="${axeY - h}" x2="${x}" y2="${axeY + h}"
    class="traitGraduation${k % 10 === 0 ? " traitFort" : ""}"/>${nombre}<rect x="${x - dx / 2}" y="${axeY - 60}" width="${dx}" height="140"
    class="droiteZoneDeClic"/></g>`;
}

/** Un bond : un arc entre deux graduations, sa pointe de flèche et l'écart écrit au-dessus.
 *  @param {LaDroite} droite la Droite @param {number} x1 @param {number} x2 @param {number} difference */
function bondHtml(droite, x1, x2, difference) {
  const axeY = droite.Y,
    h = Math.min(95, 28 + Math.abs(x2 - x1) * 0.35),
    milieu = (x1 + x2) / 2,
    ecart = Math.round(difference * 1000) / 1000;
  return html`<path d="M${x1} ${axeY - 6}Q${milieu} ${axeY - 6 - h * 2} ${x2} ${axeY - 6}" class="droiteBond droiteBondCourbe" pathLength="1"/><path
    d="M${x2} ${axeY - 6}l${x2 > x1 ? -11 : 11} -9M${x2} ${axeY - 6}l${x2 > x1 ? -2 : 2} -14" class="droiteBond droitePointe"/>
      <text x="${milieu}" y="${axeY - 12 - h}" class="droiteBondTexte">${ecart > 0 ? "+" : "−"}${nombreEcritEnFrancais(Math.abs(ecart))}</text>`;
}

/** Dessine la droite : graduations, nombres, bonds, points, mystère, unités, pion et réserve. @param {LaDroite} droite la Droite */
function dessiner(droite) {
  const dessin = $("#droiteDessinSvg", droite.corps),
    base = dessin && $("#droiteBase", dessin);
  if (!base) return;
  const preferences = droite.prefs(),
    n = preferences.graduations,
    dx = 900 / n,
    abscisse = (/** @type {number} */ graduation) => 50 + graduation * dx,
    axeY = droite.Y;
  const taillePolice = taillePoliceDesNombres(n),
    vise = preferences.mode === "etiq" || droite.mystere != null;
  // l'axe avec sa flèche : il commence à la graduation 0, ou plus à gauche si la droite commence ailleurs
  /** @type {MorceauHtml[]} */
  const trace = [
    html`<line x1="${preferences.debut === 0 ? abscisse(0) : 20}" y1="${axeY}" x2="985" y2="${axeY}" class="droiteLigne"/><path
      d="M985 ${axeY - 9}L998 ${axeY}L985 ${axeY + 9}" class="droiteFleche"/>`,
  ];
  // chaque graduation : trait plus long toutes les 5, plus long et plus épais toutes les 10 (en nombre de pas) ;
  // son nombre, ou une case vide si elle est cachée ; un rectangle invisible (droiteZoneDeClic) élargit la zone où l'on touche
  for (let i = 0; i <= n; i++) trace.push(graduationHtml(droite, i, abscisse(i), dx, taillePolice, vise));
  // les unités sous la droite, si elles sont demandées
  if (preferences.unites) trace.push(unites(droite, preferences, abscisse, axeY));
  // chaque bond : un arc entre deux graduations, sa pointe de flèche et l'écart écrit au-dessus
  droite.bonds.forEach(({ de: origine, arrivee }) => {
    trace.push(bondHtml(droite, abscisse(origine), abscisse(arrivee), droite.valeur(arrivee) - droite.valeur(origine)));
  });
  // le point de départ du prochain bond
  if (droite.depart != null && preferences.mode === "bonds")
    trace.push(html`<circle cx="${abscisse(droite.depart)}" cy="${axeY}" r="10" class="droiteDepart"/>`);
  // les points repérés, lettrés A, B, C…
  droite.points.forEach((point, indice) => {
    trace.push(
      html`<circle cx="${abscisse(point.i)}" cy="${axeY}" r="9" class="droitePoint"/><text x="${abscisse(point.i)}" y="${axeY - 26}"
        class="droitePointLettre">${String.fromCharCode(65 + indice)}</text>`
    );
  });
  // le nombre mystère, marqué d'un « ? »
  if (droite.mystere != null)
    trace.push(
      html`<circle cx="${abscisse(droite.mystere)}" cy="${axeY}" r="13" class="droiteMystere"/><text x="${abscisse(droite.mystere)}" y="${axeY - 30}" class="droiteMystereInterrogation">?</text>`
    );
  // tout est écrit d'un coup, puis le pion et la réserve sont replacés
  base.innerHTML = html`${trace}`;
  placerPion(droite);
  majReserve(droite);
}

/** Les unités sous la droite, façon réglettes Cuisenaire. Pas entier de 1 à 10 : une réglette de la couleur du pas dans
 *  chaque intervalle, ses unités marquées (5 : jaune, cinq carreaux) ; pas plus petit que 1 (0,5 ; 0,1…) : des réglettes
 *  blanches d'une unité, qui couvrent plusieurs intervalles ; pas plus grand que 10 : des réglettes orange de dix,
 *  autant qu'il en faut par intervalle. Les unités restent visibles quel que soit le pas, sans déplacer le reste du
 *  dessin (bande sous les nombres).
 *  @param {LaDroite} droite la Droite @param {PreferencesDeDroite} preferences @param {(graduation: number) => number} abscisse @param {number} axeY */
function unites(droite, preferences, abscisse, axeY) {
  const { noire, clair } = COULEURS_CUISENAIRE;
  const n = preferences.graduations,
    dx = abscisse(1) - abscisse(0),
    y = axeY + 66,
    h = 16,
    pas = preferences.pas;
  /** @type {MorceauHtml[]} */
  const trace = [];
  /** Dessine une réglette de la valeur « valeur » (« coupes » : nombre d'unités marquées).
   *  @param {number} x @param {number} w @param {number} valeur @param {number} coupes */
  const reglette = (x, w, valeur, coupes) => {
    const teinte = CUISENAIRE.couleur[valeur] || CUISENAIRE.couleur[10];
    trace.push(
      html`<rect x="${x + 1}" y="${y}" width="${Math.max(1, w - 2)}" height="${h}" rx="3" fill="${teinte}" stroke="${noire}" stroke-opacity=".55" stroke-width="1.2" class="droiteUnite"/>`
    );
    if (coupes > 1 && w / coupes >= 4)
      for (let k = 1; k < coupes; k++)
        trace.push(
          html`<line x1="${x + (w * k) / coupes}" y1="${y + 3}" x2="${x + (w * k) / coupes}" y2="${y + h - 3}"
            stroke="${valeur === 7 ? clair : noire}" stroke-opacity=".45" stroke-width="1"/>`
        );
  };
  if (Number.isInteger(pas) && pas >= 1 && pas <= 10) for (let i = 0; i < n; i++) reglette(abscisse(i), dx, pas, pas);
  else if (pas < 1) {
    /* une unité couvre 1 / pas intervalles : elle part de la première graduation entière */
    const parU = Math.round(1 / pas),
      premiere = ((-Math.round(preferences.debut / pas) % parU) + parU) % parU;
    for (let i = premiere; i + parU <= n; i += parU) reglette(abscisse(i), dx * parU, 1, 1);
  } else {
    const dizaines = Math.max(1, Math.round(pas / 10));
    for (let i = 0; i < n; i++)
      for (let k = 0; k < dizaines; k++)
        reglette(abscisse(i) + (dx * k) / dizaines, dx / dizaines, 10, dizaines > 3 ? 1 : 10);
  }
  return html`<g class="droiteUnites" aria-hidden="true">${trace}</g>`;
}

export { dessiner };
