/* PDF, les encres : la couleur de l'écriture, d'après les nombres écrits dans le document.
   Couche : fonctions (lecture/). Emploie pdf-bibliotheque.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-signes.js.
   Pourquoi ainsi : seule l'écriture foncée est recoloriée (encre-sombre.js). Une couleur dont on ne sait pas la teinte
     (un motif, une encre au nom inconnu) compte pour claire : on n'y touche pas. */
import { elementsLus, lireCle, nombreLu, nomLu } from "./pdf-bibliotheque.js";

/** @typedef {import("./encre-sombre.js").Rvb} Rvb */
/** Un espace de couleur : comment ses nombres deviennent une couleur, et ses nombres de départ.
 *  @typedef {{enRvb: (nombres: number[]) => Rvb, depart: number[]}} EspaceDeCouleur */

/** @type {Rvb} */
const COULEUR_CLAIRE = [1, 1, 1];

/** Des nombres d'une encre (gris ; rouge, vert, bleu ; cyan, magenta, jaune, noir) à une couleur.
 *  @param {number[]} nombres @returns {Rvb} */
function nombresEnRvb(nombres) {
  if (nombres.length === 1) return [nombres[0], nombres[0], nombres[0]];
  if (nombres.length === 3) return [nombres[0], nombres[1], nombres[2]];
  if (nombres.length !== 4) return COULEUR_CLAIRE;
  const [cyan, magenta, jaune, noir] = nombres;
  return [(1 - cyan) * (1 - noir), (1 - magenta) * (1 - noir), (1 - jaune) * (1 - noir)];
}

/** @type {EspaceDeCouleur} */
const INCONNU = { enRvb: () => COULEUR_CLAIRE, depart: [] };
/** @type {Record<string, EspaceDeCouleur>} */
const ESPACES_CONNUS = {
  DeviceGray: { enRvb: nombresEnRvb, depart: [0] },
  DeviceRGB: { enRvb: nombresEnRvb, depart: [0, 0, 0] },
  DeviceCMYK: { enRvb: nombresEnRvb, depart: [0, 0, 0, 1] },
  CalGray: { enRvb: nombresEnRvb, depart: [0] },
  CalRGB: { enRvb: nombresEnRvb, depart: [0, 0, 0] },
  Lab: { enRvb: ([clarte]) => nombresEnRvb([clarte / 100]), depart: [0, 0, 0] },
};
const ENCRES_D_IMPRIMEUR = ["Cyan", "Magenta", "Yellow", "Black"];

/** L'espace d'encres d'imprimeur nommées (« Black » seul, ou plusieurs) : la quantité de chacune.
 *  @param {string[]} encres @returns {EspaceDeCouleur} */
function encresNommees(encres) {
  if (encres.some(encre => encre !== "All" && !ENCRES_D_IMPRIMEUR.includes(encre))) return INCONNU;
  return {
    // les quantités vont chacune dans sa case de la quadrichromie ; « All » (toutes les encres) compte pour du noir
    enRvb: quantites => {
      const quadri = [0, 0, 0, 0];
      encres.forEach(
        (encre, rang) => (quadri[encre === "All" ? 3 : ENCRES_D_IMPRIMEUR.indexOf(encre)] = quantites[rang])
      );
      return nombresEnRvb(quadri);
    },
    depart: encres.map(() => 1),
  };
}

/** L'espace de couleur nommé par l'ordre « cs », décrit au besoin dans les ressources de la page.
 *  @param {string} nom @param {DictionnairePdf | undefined} espaces @returns {EspaceDeCouleur} */
function lireEspace(nom, espaces) {
  const objet = lireCle(espaces, nom),
    [genre, detail] = elementsLus(objet),
    famille = nomLu(genre) ?? nomLu(objet) ?? nom;
  if (famille === "ICCBased" && detail instanceof EcriturePdf.PDFStream) {
    const combien = nombreLu(lireCle(detail.dict, "N")) ?? 0;
    return { enRvb: nombresEnRvb, depart: Array(combien).fill(0) };
  }
  if (famille === "Separation") return encresNommees([nomLu(detail) ?? ""]);
  if (famille === "DeviceN") return encresNommees(elementsLus(detail).map(encre => nomLu(encre) ?? ""));
  return Object.hasOwn(ESPACES_CONNUS, famille) ? ESPACES_CONNUS[famille] : INCONNU;
}

export { nombresEnRvb, lireEspace };
