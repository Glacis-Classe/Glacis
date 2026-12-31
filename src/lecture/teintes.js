/* Teintes : comment s'écrit la couleur d'une syllabe, et la façon de tracer ses lettres (pleines, grasses, creuses, sur un
   fond gris…).
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par les coloriages (pdf-colorier.js, pdf-reecriture.js, pdf-ponts.js, word-colorier.js,
     odt-colorier.js) et par le tableau Lecture (lecture-couleurs.js, lecture-document-ponts.js).
   Pourquoi ainsi : sur une feuille en noir et blanc, deux couleurs donnent le même gris : ce qui distingue deux syllabes
     est alors la façon de tracer leurs lettres. Une teinte s'écrit « #d0312d » (lettres pleines), « #000000 gras » ou
     « #000000 creux » : un simple texte, que l'on compare et que l'on range comme une couleur ordinaire. « creux » est pour
     les PDF, « fond » et « maigre » pour Word et LibreOffice : OnlyOffice affiche les lettres creuses en noir plein. */

/** La façon de tracer des lettres. « creux » : leur contour seul ; « fond » : sur un fond gris clair ; « maigre » : jamais
 *  grasses, même dans un titre en gras. @typedef {"plein" | "gras" | "creux" | "fond" | "maigre"} Trace */
/** @type {ReadonlyArray<string>} */
const TRACES = ["gras", "creux", "fond", "maigre"];

/** Lit une teinte : sa couleur « #rrggbb », et sa façon de tracer les lettres. @param {string} teinte
 *  @returns {{couleur: string, trace: Trace}} */
function lireTeinte(teinte) {
  const [couleur, trace] = teinte.split(" ");
  return { couleur, trace: TRACES.includes(trace) ? /** @type {Trace} */ (trace) : "plein" };
}

export { lireTeinte };
