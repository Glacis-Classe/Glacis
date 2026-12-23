/* Traits d'encre : lire les points d'un trait, le dessiner sur une toile, le couper avec la gomme.
   Couche : socle (coeur/). Fonctions de calcul et de dessin sur un contexte de toile ; aucun état, hors une mémoire
     bornée des points déjà lus ; offertes à encre.js (qui les range dans Encre : tracer, gommer).
   Données : aucune ; un trait est {outil, couleur, epaisseur, valeursParPoint, points} (format décrit dans encre.js).
   Accroches : aucune.
   Pourquoi ainsi : le dessin et la gomme se lisent sans les réglages ni les gestes de la feuille (encre.js) ; ce sont des
     fonctions pures, que les scénarios éprouvent par Encre.tracer et Encre.gommer. */

/** Le contexte de dessin d'une toile. @typedef {CanvasRenderingContext2D} ContexteToile */
/** Un trait d'encre, tel qu'il est gardé avec l'écran. @typedef {{ outil?: string, couleur: string, epaisseur: number,
 *  valeursParPoint?: number, points: string }} TraitEncre */
/** Ce que le dessin d'un trait emploie : le nombre de points, ses coordonnées en pixels et son épaisseur.
 *  @typedef {{ n: number, abscisse: (i: number) => number, ordonnee: (i: number) => number,
 *  milieuX: (i: number) => number, milieuY: (i: number) => number, epaisseur: number }} TraceDuTrait */

/** @type {Map<string, number[]>} les points déjà lus, par chaîne de points : la même chaîne sert à chaque dessin */
const POINTS_LUS = new Map();

/** Les nombres d'un trait (mis en cache, la mémoire est vidée au-delà de 4 000 traits). @param {TraitEncre} trait
 *  @returns {number[]} */
function pointsDuTrait(trait) {
  let points = POINTS_LUS.get(trait.points);
  if (points) return points;
  points = (trait.points || "").split(",").map(Number);
  if (points.some(valeur => !Number.isFinite(valeur))) points = [];
  if (POINTS_LUS.size > 4000) POINTS_LUS.clear();
  POINTS_LUS.set(trait.points, points);
  return points;
}

/** Un trait d'épaisseur égale, lissé par des courbes qui passent par le milieu de chaque segment.
 *  @param {ContexteToile} contexte @param {TraceDuTrait} trace */
function tracerLisse(contexte, { n, abscisse, ordonnee, milieuX, milieuY, epaisseur }) {
  contexte.lineWidth = epaisseur;
  contexte.beginPath();
  contexte.moveTo(abscisse(0), ordonnee(0));
  for (let i = 1; i < n - 1; i++) contexte.quadraticCurveTo(abscisse(i), ordonnee(i), milieuX(i), milieuY(i));
  contexte.lineTo(abscisse(n - 1), ordonnee(n - 1));
  contexte.stroke();
}

/** Un trait au stylet (trois valeurs par point) : chaque morceau a l'épaisseur de son appui.
 *  @param {ContexteToile} contexte @param {TraceDuTrait} trace @param {number[]} points */
function tracerAuStylet(contexte, { n, abscisse, ordonnee, milieuX, milieuY, epaisseur }, points) {
  let departX = abscisse(0),
    departY = ordonnee(0);
  for (let i = 1; i < n; i++) {
    const fin = i === n - 1,
      x1 = fin ? abscisse(i) : milieuX(i),
      y1 = fin ? ordonnee(i) : milieuY(i);
    contexte.lineWidth = epaisseur * Math.max(0.3, Math.min(1.8, (points[i * 3 + 2] || 50) / 50));
    contexte.beginPath();
    contexte.moveTo(departX, departY);
    if (fin) contexte.lineTo(x1, y1);
    else contexte.quadraticCurveTo(abscisse(i), ordonnee(i), x1, y1);
    contexte.stroke();
    departX = x1;
    departY = y1;
  }
}

/** Dessine un trait sur un contexte (largeur × hauteur pixels de la toile).
 *  @param {ContexteToile} contexte @param {TraitEncre} trait @param {number} largeurPx @param {number} hauteurPx
 *  @param {string} couleurParDefaut la couleur d'un trait dont la couleur enregistrée n'est pas « #rrggbb » */
function tracerTrait(contexte, trait, largeurPx, hauteurPx, couleurParDefaut) {
  const points = pointsDuTrait(trait),
    valeursParPoint = trait.valeursParPoint === 3 ? 3 : 2,
    n = Math.floor(points.length / valeursParPoint);
  if (!n) return;
  const abscisse = (/** @type {number} */ i) => (points[i * valeursParPoint] * largeurPx) / 1e4,
    ordonnee = (/** @type {number} */ i) => (points[i * valeursParPoint + 1] * hauteurPx) / 1e4,
    epaisseur = Math.max(0.6, ((+trait.epaisseur || 3) * hauteurPx) / 1000),
    surligneur = trait.outil === "h";
  contexte.save();
  contexte.strokeStyle = contexte.fillStyle = /^#[0-9a-f]{6}$/i.test(trait.couleur) ? trait.couleur : couleurParDefaut;
  contexte.globalAlpha = surligneur ? 0.4 : 1;
  contexte.lineCap = contexte.lineJoin = "round";
  if (n === 1) {
    contexte.beginPath();
    contexte.arc(abscisse(0), ordonnee(0), epaisseur / 2, 0, 2 * Math.PI);
    contexte.fill();
    contexte.restore();
    return;
  }
  // un trait d'épaisseur égale (souris, doigt, surligneur), ou au stylet : chaque morceau a l'épaisseur de son appui
  const milieuX = (/** @type {number} */ i) => (abscisse(i) + abscisse(i + 1)) / 2,
    milieuY = (/** @type {number} */ i) => (ordonnee(i) + ordonnee(i + 1)) / 2,
    trace = { n, abscisse, ordonnee, milieuX, milieuY, epaisseur };
  if (valeursParPoint === 2 || surligneur) tracerLisse(contexte, trace);
  else tracerAuStylet(contexte, trace, points);
  contexte.restore();
}

/** La distance d'un point à un segment. @param {number} pointX @param {number} pointY @param {number} debutX
 *  @param {number} debutY @param {number} finX @param {number} finY @returns {number} */
function distanceAuSegment(pointX, pointY, debutX, debutY, finX, finY) {
  const dx = finX - debutX,
    dy = finY - debutY,
    longueurCarree = dx * dx + dy * dy,
    part = longueurCarree
      ? Math.max(0, Math.min(1, ((pointX - debutX) * dx + (pointY - debutY) * dy) / longueurCarree))
      : 0;
  return Math.hypot(pointX - debutX - part * dx, pointY - debutY - part * dy);
}

/** La gomme : loin de la boîte d'un trait (agrandie de la marge), elle ne peut pas le toucher.
 *  @param {number} n le nombre de points @param {(i: number) => number} abscisse @param {(i: number) => number} ordonnee
 *  @param {number} centreX @param {number} centreY @param {number} marge @returns {boolean} */
function loinDuTrait(n, abscisse, ordonnee, centreX, centreY, marge) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, abscisse(i));
    maxX = Math.max(maxX, abscisse(i));
    minY = Math.min(minY, ordonnee(i));
    maxY = Math.max(maxY, ordonnee(i));
  }
  return centreX < minX - marge || centreX > maxX + marge || centreY < minY - marge || centreY > maxY + marge;
}

/** Les suites de points que la gomme ne touche pas ; un segment qu'elle coupe entre deux points sépare aussi.
 *  @param {number} n @param {(i: number) => number} abscisse @param {(i: number) => number} ordonnee
 *  @param {{ centreX: number, centreY: number, margeGomme: number }} gomme
 *  @returns {{ morceaux: number[][], touche: boolean }} */
function morceauxHorsDeLaGomme(n, abscisse, ordonnee, { centreX, centreY, margeGomme }) {
  const dans = (/** @type {number} */ i) => Math.hypot(abscisse(i) - centreX, ordonnee(i) - centreY) <= margeGomme;
  /** @type {number[][]} */
  const morceaux = [];
  /** @type {number[]} */
  let morceauCourant = [];
  let touche = false;
  for (let i = 0; i < n; i++) {
    const coupe =
      i &&
      !dans(i) &&
      !dans(i - 1) &&
      distanceAuSegment(centreX, centreY, abscisse(i - 1), ordonnee(i - 1), abscisse(i), ordonnee(i)) <= margeGomme;
    if (dans(i) || coupe) {
      touche = true;
      if (morceauCourant.length) morceaux.push(morceauCourant);
      morceauCourant = [];
      if (dans(i)) continue;
    }
    morceauCourant.push(i);
  }
  if (morceauCourant.length) morceaux.push(morceauCourant);
  return { morceaux, touche };
}

/** Un trait sous la gomme : null s'il n'est pas touché, sinon les morceaux qui restent (deux points au moins, ou le
 *  point seul d'un trait d'un seul point). @param {TraitEncre} trait @param {number} centreX @param {number} centreY
 *  @param {number} rayon @param {number} largeurPx @param {number} hauteurPx @returns {TraitEncre[] | null} */
function gommerUnTrait(trait, centreX, centreY, rayon, largeurPx, hauteurPx) {
  const points = pointsDuTrait(trait),
    valeursParPoint = trait.valeursParPoint === 3 ? 3 : 2,
    n = Math.floor(points.length / valeursParPoint),
    margeGomme = rayon + Math.max(0.6, ((+trait.epaisseur || 3) * hauteurPx) / 1000) / 2;
  const abscisse = (/** @type {number} */ i) => (points[i * valeursParPoint] * largeurPx) / 1e4,
    ordonnee = (/** @type {number} */ i) => (points[i * valeursParPoint + 1] * hauteurPx) / 1e4;
  if (!n || loinDuTrait(n, abscisse, ordonnee, centreX, centreY, margeGomme)) return null;
  const { morceaux, touche } = morceauxHorsDeLaGomme(n, abscisse, ordonnee, { centreX, centreY, margeGomme });
  if (!touche) return null;
  return morceaux
    .filter(morceau => morceau.length > 1 || n === 1)
    .map(morceau => ({
      ...trait,
      points: morceau.flatMap(i => points.slice(i * valeursParPoint, i * valeursParPoint + valeursParPoint)).join(","),
    }));
}

/** La gomme (centre et rayon en pixels de l'hôte, largeur × hauteur) coupe les traits qu'elle touche ; rend null si rien
 *  ne change. @param {TraitEncre[]} traits @param {number} centreX @param {number} centreY @param {number} rayon
 *  @param {number} largeurPx @param {number} hauteurPx @returns {TraitEncre[] | null} */
function gommerTraits(traits, centreX, centreY, rayon, largeurPx, hauteurPx) {
  let change = false;
  const resultat = [];
  for (const trait of traits) {
    const restes = gommerUnTrait(trait, centreX, centreY, rayon, largeurPx, hauteurPx);
    if (!restes) {
      resultat.push(trait);
      continue;
    }
    change = true;
    resultat.push(...restes);
  }
  return change ? resultat : null;
}

export { tracerTrait, gommerTraits };
