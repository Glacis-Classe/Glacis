/* PDF, les ponts : un arc de la couleur de la syllabe, dessiné sous elle.
   Couche : fonctions (lecture/). Emploie pdf-reecriture.js et teintes.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js.
   Pourquoi ainsi : les ponts sont de vrais traits du PDF, posés par-dessus la page à la fin de son flux : ils
     s'impriment et ne déplacent rien. Une syllabe à cheval sur deux lignes n'a pas de pont. */
import { couleurPdf, nombrePdf } from "./pdf-reecriture.js";
import { lireTeinte } from "./teintes.js";

/** Le trait d'un pont, en parts de la hauteur des lettres : épaisseur, départ et creux sous la ligne, marge aux bords. */
const TRAIT = Object.freeze({ epaisseur: 0.055, depart: 0.24, creux: 0.4, marge: 0.05 });

/** Un bout de signe : où il commence et finit sur la page, hauteur de ses lettres.
 *  @typedef {{x: number, y: number, x2: number, y2: number, hauteur: number}} Bout */

/** Le pont d'une syllabe, de sa première à sa dernière lettre sonore ; vide si elles ne sont pas sur la même ligne.
 *  @param {Bout} premier @param {Bout} dernier @param {string} teinte @returns {string} */
function pontDeLaSyllabe(premier, dernier, teinte) {
  const { hauteur } = premier,
    dx = premier.x2 - premier.x,
    dy = premier.y2 - premier.y,
    ecart = Math.abs((dernier.y - premier.y) * dx - (dernier.x - premier.x) * dy) / (Math.hypot(dx, dy) || 1);
  if (ecart > hauteur * 0.5) return "";
  const longueur = Math.hypot(dernier.x2 - premier.x, dernier.y2 - premier.y) || 1,
    sensX = (dernier.x2 - premier.x) / longueur,
    sensY = (dernier.y2 - premier.y) / longueur,
    marge = hauteur * TRAIT.marge;
  // un point du pont : sa distance le long de la syllabe, sa profondeur sous la ligne (l'écriture peut être penchée)
  const point = /** @type {(long: number, dessous: number) => string} */ (
    (long, dessous) =>
      `${nombrePdf(premier.x + sensX * long + sensY * dessous * hauteur)} ` +
      `${nombrePdf(premier.y + sensY * long - sensX * dessous * hauteur)}`
  );
  return (
    `${couleurPdf(lireTeinte(teinte).couleur)} RG ${nombrePdf(hauteur * TRAIT.epaisseur)} w ${point(marge, TRAIT.depart)} m ` +
    `${point(marge + longueur * 0.18, TRAIT.creux)} ${point(longueur * 0.82 - marge, TRAIT.creux)} ` +
    `${point(longueur - marge, TRAIT.depart)} c S\n`
  );
}

/** Les ordres qui dessinent tous les ponts d'une page (bouts ronds, trait plein). @param {string[]} ponts */
const dessinDesPonts = ponts => (ponts.length ? `q 1 J [] 0 d\n${ponts.join("")}Q\n` : "");

export { pontDeLaSyllabe, dessinDesPonts };
