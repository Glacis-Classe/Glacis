/* Les calculs des Réglettes qui ne touchent pas la page : la règle graduée sous le tapis, l'inclinaison et le repos
   d'une réglette en vol.
   Couche : fonctions (outils/). Emploie coeur/page.js (html).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ces calculs reçoivent ce qu'il leur faut et rendent un nombre, un booléen ou du HTML ; ils ne lisent
   ni la page ni les réglages enregistrés. Les sortir de outils/reglettes.js garde ce module sous 1 000 lignes. */

import { html } from "../coeur/page.js";

/** Un ressort (coeur/physique.js) : position, vitesse et cible ; repos(…) dit s'il est presque immobile.
 * @typedef {ReturnType<typeof import("../coeur/physique.js").Physique.oscillateur>} Ressort */
/** La géométrie du tapis : unité (pixels par case), origine du quadrillage, colonnes, rangées, et place gardée sous le
 *  tapis pour la règle (en rangées).
 * @typedef {{ unite: number, origineX: number, origineY: number, colonnes: number, rangees: number, bas: number }} GeometrieDuTapis */
/** Un train de réglettes bout à bout (trainsDuTapis) : rangée, début et longueur en cases, puis le numéro (numeros) et la
 *  longueur (longueurs) de chaque réglette, de gauche à droite.
 * @typedef {{ x: number, y: number, longueur: number, numeros: number[], longueurs: number[] }} TrainDeReglettes */
/** Une réglette qu'on fait glisser : sa longueur, sa prise et ses ressorts.
 * @typedef {{ mode: string, longueur: number, unite: number, priseX: number, priseY: number, ressortX: Ressort, ressortY: Ressort,
 *   ressortEchelle: Ressort, ressortRotation: Ressort }} ReglettesEnVol */

/** La règle graduée sous le tapis, de 0 au bord (demi-droite) ; un train parti de 0 y projette sa longueur.
 * @param {GeometrieDuTapis} geometrie unité, origine et taille du tapis
 * @param {TrainDeReglettes[]} trains la liste rendue par trainsDuTapis
 * @returns {MorceauHtml} le HTML */
function regleGradueeHtml(geometrie, trains) {
  const { unite, origineX, origineY, colonnes, rangees } = geometrie,
    yRegle = origineY + rangees * unite + unite * 0.45,
    largeur = colonnes * unite,
    taillePolice = Math.max(10, Math.round(unite * 0.4)),
    tousLesNombres = unite >= 24;
  // une graduation par case (grande tous les 5), avec son nombre si la case est assez large
  const graduations = Array.from({ length: colonnes + 1 }, (_, i) => {
    const grande = i % 5 === 0;
    const trait = html`<path class="${grande ? "g" : ""}" d="M${i * unite} 0v${unite * (grande ? 0.3 : 0.17)}"/>`;
    if (!grande && !tousLesNombres) return trait;
    return html`${trait}<text x="${i * unite}" y="${unite * 0.3 + taillePolice + 2}" font-size="${taillePolice}" class="${grande ? "g" : ""}">${i}</text>`;
  });
  // un train parti de 0 projette sa longueur sur la règle : un trait en pointillés et un point
  const projections = trains
    .filter(train => train.x === 0)
    .map(train => {
      const x = origineX + train.longueur * unite,
        y = origineY + train.y * unite + unite - 1.5;
      return html`<div class="reglettesProjection" style="left:${x - 1}px;top:${y}px;height:${Math.max(0, yRegle - y)}px"></div><div class="reglettesProjectionPoint"
          style="left:${x}px;top:${yRegle}px"></div>`;
    });
  return html`<svg class="reglettesRegle" style="left:${origineX - unite * 0.6}px;top:${yRegle - 4}px" \
width="${largeur + unite * 1.2}" height="${unite * 1.25}" \
viewBox="${-unite * 0.6} -4 ${largeur + unite * 1.2} ${unite * 1.25}" aria-hidden="true">\
<path d="M0 0H${largeur + unite * 0.45}"/><path class="regletteFleche" d="M${largeur + unite * 0.22} ${-unite * 0.14}L${largeur + unite * 0.46} 0L${largeur + unite * 0.22} ${unite * 0.14}"/>\
${graduations}</svg>${projections}`;
}

/** L'inclinaison visée d'une réglette qu'on fait glisser : le frottement sur la table fait traîner la partie qu'on ne
    tient pas (9° au plus). @param {ReglettesEnVol} vol la réglette en vol (ressorts, prise, longueur) @returns {number} un angle en radians */
function inclinaisonDuVol(vol) {
  if (vol.mode !== "glisse") return 0;
  const longueur = vol.longueur * vol.unite,
    centreX = longueur / 2 - vol.priseX,
    centreY = vol.unite / 2 - vol.priseY;
  return Math.max(
    -0.17,
    Math.min(
      0.17,
      -(centreX * vol.ressortY.vitesse - centreY * vol.ressortX.vitesse) / (Math.max(longueur, vol.unite) * 3600)
    )
  );
}
/** Vrai quand la réglette en vol a pratiquement fini de bouger. @param {ReglettesEnVol} vol @returns {boolean} */
function volAuRepos(vol) {
  return (
    Math.hypot(vol.ressortX.cible - vol.ressortX.x, vol.ressortY.cible - vol.ressortY.x) < 0.6 &&
    Math.hypot(vol.ressortX.vitesse, vol.ressortY.vitesse) < 30 &&
    vol.ressortEchelle.repos(0.01, 0.08) &&
    Math.abs(vol.ressortRotation.x) < 0.004 &&
    Math.abs(vol.ressortRotation.vitesse) < 0.04
  );
}

export { regleGradueeHtml, inclinaisonDuVol, volAuRepos };
