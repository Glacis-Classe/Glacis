/* PDF, les mots et les zones : où chaque mot est écrit sur sa page, et les parties de page à laisser comme elles sont.
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js et par le tableau Lecture (tableaux/lecture-document-pdf.js).
   Pourquoi ainsi : à l'écran, une page de PDF est un dessin : seules les places relevées par le coloriage disent sur quel
     mot l'enseignant a cliqué. Les places sont comptées dans le repère du PDF, qui ne dépend ni du zoom ni de l'écran. */

/** @typedef {import("./pdf-signes.js").SigneDuPdf} SigneDuPdf */
/** Un mot, sa page (la première est 1), et où son écriture commence et finit.
 *  @typedef {{mot: string, page: number, x: number, y: number, x2: number, y2: number, hauteur: number}} MotDuPdf */
/** Un rectangle d'une page, d'un coin à l'autre.
 *  @typedef {{page: number, x: number, y: number, x2: number, y2: number}} ZoneDuPdf */

/** Ce qu'un clic peut manquer sous la ligne et au-dessus des lettres, en parts de leur hauteur. */
const SOUS_LA_LIGNE = 0.45,
  AU_DESSUS = 1.05;

/** La place de chaque mot d'une page. @param {import("./couleurs-du-texte.js").MotDuTexte[]} mots
 *  @param {Array<?import("./pdf-texte.js").Origine>} origines @param {number} page @returns {MotDuPdf[]} */
const motsPlaces = (mots, origines, page) =>
  mots.flatMap(({ mot, debut, fin }) => {
    const premier = origines[debut]?.signe,
      dernier = origines[fin - 1]?.signe;
    if (!premier || !dernier) return [];
    return [{ mot, page, x: premier.x, y: premier.y, x2: dernier.x2, y2: dernier.y2, hauteur: premier.hauteur }];
  });

/** Le mot écrit à cet endroit d'une page, ou null. L'écriture peut être penchée : les distances se mesurent le long d'elle.
 *  @param {MotDuPdf[]} mots @param {number} page @param {number} x @param {number} y @returns {?MotDuPdf} */
function motAuPoint(mots, page, x, y) {
  const trouve = mots.find(mot => {
    if (mot.page !== page) return false;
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
