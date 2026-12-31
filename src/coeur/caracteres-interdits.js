/* Les caractères qu'un fichier Word ou Excel refuse : un texte collé depuis Word, un PDF ou un autre logiciel en apporte sans
   qu'ils se voient, et un seul suffit à rendre tout le fichier impossible à ouvrir.
   Couche : socle (coeur/) ; employé par tout ce qui écrit un fichier Word ou Excel : le cahier journal
     (journee/cahier-journal-word.js) et la trame de la notice, qui prend ses morceaux, les fiches de l'Atelier
     (atelier/atelier-word.js), le classeur des résultats (resultats/resultats-xlsx.js), celui de l'emploi du temps
     (journee/feuilles-excel-edt.js), et par ce qui compare un texte à celui d'un tel fichier.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : Glacis garde le texte tel qu'il a été collé ; il n'est nettoyé qu'en entrant dans le fichier. Un seul
     endroit dit ce qui est refusé (la norme XML 1.0, paragraphe 2.2) : ce qui écrit et ce qui relit restent d'accord. */

/** Les coupures de ligne et de page de Word, que le XML refuse : elles séparent deux mots. */
const COUPURES_DE_WORD = /[\u000b\u000c]+/g;
/** Tout ce qui n'est pas permis dans un fichier XML, moitié d'émoji comprise. */
const REFUSES_PAR_LE_XML = /[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;

/** Le texte sans les caractères que le XML refuse ; une coupure de ligne de Word devient une espace, pour ne pas coller deux
 *  mots. @param {unknown} texte @returns {string} */
const sansCaracteresInterdits = texte =>
  String(texte ?? "")
    .replace(COUPURES_DE_WORD, " ")
    .replace(REFUSES_PAR_LE_XML, "");

export { sansCaracteresInterdits };
