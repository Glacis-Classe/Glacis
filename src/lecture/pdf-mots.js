/* PDF, les mots et les zones : où chaque mot est écrit sur sa page, et les parties de page à laisser comme elles sont.
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js et par le tableau Lecture (tableaux/lecture-document-pdf.js).
   Pourquoi ainsi : à l'écran, une page de PDF est un dessin : seules les places relevées par le coloriage disent sur quel
     mot l'enseignant a cliqué. Les places sont comptées dans le repère du PDF, qui ne dépend ni du zoom ni de l'écran. */

/** @typedef {import("./pdf-signes.js").SigneDuPdf} SigneDuPdf */
/** Une écriture d'un seul trait de plume : où elle commence, où elle finit, sur la ligne, et la hauteur de ses lettres.
 *  @typedef {{x: number, y: number, x2: number, y2: number, hauteur: number}} Trait */
/** Un mot (son lieu est sa page), où son écriture commence et finit, et ses traits (deux s'il est coupé en fin de ligne).
 *  @typedef {import("./mots-choisis.js").MotDuDocument & Trait & {traits: Trait[]}} MotDuPdf */
/** Un rectangle d'une page, d'un coin à l'autre.
 *  @typedef {{page: number, x: number, y: number, x2: number, y2: number}} ZoneDuPdf */

/** Ce qu'un clic peut manquer sous la ligne et au-dessus des lettres, en parts de leur hauteur. */
const SOUS_LA_LIGNE = 0.45,
  AU_DESSUS = 1.05;

/** Un signe commence plus loin que la fin du précédent, ou revient en arrière, de plus que ces parts de la hauteur des
 *  lettres : le mot continue ailleurs, sur une autre ligne. */
const ECART_DE_LIGNE = 1.5;

/** Les traits d'une suite de signes : un par ligne. @param {SigneDuPdf[]} signes @returns {Trait[]} */
function traitsDesSignes(signes) {
  /** @type {Trait[]} */
  const traits = [];
  for (const { x, y, x2, y2, hauteur } of signes) {
    const dernier = traits.at(-1);
    if (dernier && Math.hypot(x - dernier.x2, y - dernier.y2) < hauteur * ECART_DE_LIGNE)
      Object.assign(dernier, { x2, y2, hauteur: Math.max(dernier.hauteur, hauteur) });
    else traits.push({ x, y, x2, y2, hauteur });
  }
  return traits;
}

/** La place de chaque mot d'une page. @param {import("./couleurs-du-texte.js").MotDuTexte[]} mots
 *  @param {Array<?import("./pdf-texte.js").Origine>} origines @param {number} page @returns {MotDuPdf[]} */
const motsPlaces = (mots, origines, page) =>
  mots.flatMap(({ mot, debut, fin }, rang) => {
    const premier = origines[debut]?.signe,
      dernier = origines[fin - 1]?.signe;
    if (!premier || !dernier) return [];
    const signes = [...new Set(origines.slice(debut, fin).flatMap(origine => origine?.signe ?? []))],
      { x, y, hauteur } = premier,
      { x2, y2 } = dernier,
      clair = !signes.some(signe => signe.recoloriable);
    return [{ mot, lieu: page, rang, clair, x, y, x2, y2, hauteur, traits: traitsDesSignes(signes) }];
  });

/** Le mot écrit à cet endroit d'une page, ou null. L'écriture peut être penchée : les distances se mesurent le long d'elle.
 *  @param {MotDuPdf[]} mots @param {number} page @param {number} x @param {number} y @returns {?MotDuPdf} */
function motAuPoint(mots, page, x, y) {
  const trouve = mots.find(mot => {
    if (mot.lieu !== page) return false;
    const longueur = Math.hypot(mot.x2 - mot.x, mot.y2 - mot.y) || 1,
      sensX = (mot.x2 - mot.x) / longueur,
      sensY = (mot.y2 - mot.y) / longueur,
      long = (x - mot.x) * sensX + (y - mot.y) * sensY,
      dessus = (y - mot.y) * sensX - (x - mot.x) * sensY;
    return long >= 0 && long <= longueur && dessus > -mot.hauteur * SOUS_LA_LIGNE && dessus < mot.hauteur * AU_DESSUS;
  });
  return trouve ?? null;
}

/** Laisse comme ils sont les signes écrits dans ces zones (le milieu du signe décide).
 *  @param {SigneDuPdf[]} signes @param {ZoneDuPdf[]} zones */
function epargnerLesZones(signes, zones) {
  /** Vrai si un nombre est entre deux autres, dans un sens ou dans l'autre.
   *  @param {number} nombre @param {number} premier @param {number} second */
  const entre = (nombre, premier, second) => nombre >= Math.min(premier, second) && nombre <= Math.max(premier, second);
  if (!zones.length) return;
  for (const signe of signes) {
    const milieuX = (signe.x + signe.x2) / 2,
      milieuY = (signe.y + signe.y2) / 2 + signe.hauteur * 0.25;
    if (zones.some(zone => entre(milieuX, zone.x, zone.x2) && entre(milieuY, zone.y, zone.y2)))
      signe.recoloriable = false;
  }
}

export { motsPlaces, motAuPoint, epargnerLesZones };
