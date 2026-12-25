/* PDF, le texte : remet les signes d'une page bout à bout, avec les espaces et les retours à la ligne que leurs places
   laissent deviner.
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js.
   Pourquoi ainsi : beaucoup de PDF n'écrivent pas d'espace : ils sautent un peu plus loin. Et un mot peut être écrit en
     plusieurs ordres : seule la place des signes dit où un mot finit. */

/** @typedef {import("./pdf-signes.js").SigneDuPdf} SigneDuPdf */
/** D'où vient un caractère du texte : son signe, et son rang parmi les lettres de ce signe (0, sauf « ff » d'un seul
 *  signe). @typedef {{signe: SigneDuPdf, rang: number}} Origine */

/** Ce qui sépare deux signes : rien, un espace ou un retour à la ligne. Les distances se mesurent le long de l'écriture
 *  (elle peut être penchée) et se comparent à la hauteur des lettres. @param {SigneDuPdf} avant @param {SigneDuPdf} apres */
function separation(avant, apres) {
  const hauteur = Math.max(avant.hauteur, apres.hauteur, 1),
    longueur = Math.hypot(avant.x2 - avant.x, avant.y2 - avant.y) || 1,
    x = (avant.x2 - avant.x) / longueur,
    y = (avant.y2 - avant.y) / longueur,
    dx = apres.x - avant.x2,
    dy = apres.y - avant.y2,
    avance = dx * x + dy * y,
    ecart = Math.abs(dy * x - dx * y);
  if (ecart > hauteur * 0.35) {
    // la ligne d'après, du même corps : la phrase continue ; plus loin ou d'un autre corps : un autre paragraphe
    const memePhrase = ecart < hauteur * 2.4 && Math.abs(avant.hauteur - apres.hauteur) < 1;
    if (memePhrase && avant.texte.endsWith("\u00ad")) return ""; // coupure de fin de ligne : le mot continue
    return memePhrase ? " " : "\n";
  }
  if (avance > hauteur * 3) return "\n";
  return avance > hauteur * 0.14 || avance < -hauteur * 0.4 ? " " : "";
}

/** Le texte d'une page, et l'origine de chacun de ses caractères (null pour une espace déduite).
 *  @param {SigneDuPdf[]} signes @returns {{texte: string, origines: Array<?Origine>}} */
function texteDesSignes(signes) {
  let texte = "";
  /** @type {Array<?Origine>} */
  const origines = [];
  /** @type {?SigneDuPdf} */
  let precedent = null;
  for (const signe of signes) {
    if (!signe.texte) {
      precedent = signe; // trait de liaison : il suit sa lettre, le mot continue après lui
      continue;
    }
    const vide = precedent ? separation(precedent, signe) : "";
    if (vide) origines.push(null);
    texte += vide + signe.texte;
    [...signe.texte].forEach((lettre, rang) => {
      for (let i = 0; i < lettre.length; i++) origines.push({ signe, rang });
    });
    precedent = signe;
  }
  return { texte, origines };
}

export { texteDesSignes };
