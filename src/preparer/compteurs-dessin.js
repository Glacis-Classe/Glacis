/* PRÉPARER › COMPTEURS DE RÉUSSITE, le dessin de la jauge simple : crans, limites des paliers, bouts du crayon.
   Couche : fonctions (preparer/). Sorti de compteurs.js sans rien changer : chaque fonction ajoute ses morceaux de SVG à la
     liste donnée, d'après la géométrie de la jauge (mm).
   Données : lit les réglages qu'on lui donne ; n'écrit rien.
   Accroches : aucune. */

import { esc } from "../coeur/page.js";
import { FormesDesCompteurs } from "./compteurs-formes.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les couleurs de la jauge en forme de crayon et le contour de ses crans. */
const COULEURS_JAUGE = Object.freeze({
  gomme: "#f4a6b7",
  bague: "#c9cfd6",
  bois: "#f2d2a4",
  mine: "#4a5560",
  contourDeCran: "#5a6470",
});

/** La géométrie d'une jauge (mm).
 *  @typedef {{ n: number, vert: boolean, departX: number, departY: number, longueur: number, largeurCase: number,
 *    epaisseur: number, pasNum: number, ecartGauche: number, ecartDroit: number }} Jauge */

/** La couleur d'un palier en transparence, pour le fond d'un cran. @param {string} teinte @returns {string} */
const palePourCran = teinte => teinte + "38";

/** Les limites des paliers de la jauge : trait épais, couleur et nom du palier.
 *  @param {string[]} dessin les morceaux du SVG @param {import("./compteurs.js").ModeleDeCompteur} modele
 *  @param {Jauge} jauge */
function dessinerLimitesDesPaliers(dessin, modele, jauge) {
  const { n, vert, departX, departY, longueur, largeurCase, epaisseur, pasNum } = jauge;
  let deb = 0;
  modele.paliers.forEach((palier, i) => {
    const fin = Math.round((palier.limite / 100) * n);
    if (fin <= deb) return;
    const debutPalier = deb * largeurCase,
      finPalier = fin * largeurCase;
    if (i < modele.paliers.length - 1) {
      const trace = vert
        ? `M${departX - 1.5} ${(departY + longueur - finPalier).toFixed(2)}h${epaisseur + 3}`
        : `M${(departX + finPalier).toFixed(2)} ${departY - 1.5}v${epaisseur + 3}`;
      dessin.push(
        `<path d="${trace}" stroke="${modele.couleur ? palier.couleur : COULEURS_PREPARER.encre}" stroke-width=".9"/>`
      );
    }
    if (modele.couleur)
      dessin.push(
        vert
          ? `<rect x="${departX - 2.2}" y="${(departY + longueur - finPalier).toFixed(2)}" width="1.6" height="${(finPalier - debutPalier).toFixed(2)}" fill="${palier.couleur}"/>`
          : `<rect x="${(departX + debutPalier).toFixed(2)}" y="${departY - 2.2}" width="${(finPalier - debutPalier).toFixed(2)}" height="1.6" fill="${palier.couleur}"/>`
      );
    if (palier.nom) {
      const taillePolice = 3.4,
        teinte = modele.couleur ? palier.couleur : COULEURS_PREPARER.encre,
        ecartSous = pasNum ? 9.5 : 5;
      dessin.push(
        vert
          ? `<text x="${departX - 3.5}" y="${(departY + longueur - (debutPalier + finPalier) / 2).toFixed(2)}"` +
              ` font-size="${taillePolice}" text-anchor="end"` +
              ` font-family="Glacis Lecture" font-weight="700" fill="${teinte}">${esc(palier.nom)}</text>`
          : `<text x="${(departX + (debutPalier + finPalier) / 2).toFixed(2)}" y="${(departY + epaisseur + ecartSous).toFixed(2)}"` +
              ` font-size="${taillePolice}" text-anchor="middle"` +
              ` font-family="Glacis Lecture" font-weight="700" fill="${teinte}">${esc(palier.nom)}</text>`
      );
    }
    deb = fin;
  });
}
/** Le crayon : gomme et virole à gauche, pointe taillée à droite.
 *  @param {string[]} dessin les morceaux du SVG @param {import("./compteurs.js").ModeleDeCompteur} modele
 *  @param {Jauge} jauge */
function dessinerBoutsDeCrayon(dessin, modele, jauge) {
  const { departX, departY, longueur, epaisseur, ecartGauche, ecartDroit } = jauge;
  const arrondir = (/** @type {number} */ valeur) => valeur.toFixed(2),
    trait = `stroke="${COULEURS_PREPARER.encre}" stroke-width=".6" stroke-linejoin="round"`;
  const largeurPointe = ecartGauche * 0.55,
    xGauche = departX - ecartGauche;
  dessin.push(
    `<path d="M${arrondir(xGauche + largeurPointe)} ${arrondir(departY)}H${arrondir(xGauche + epaisseur * 0.35)}` +
      `a${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)} 0 0 0 -${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)}` +
      `V${arrondir(departY + epaisseur * 0.65)}a${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)} 0 0 0 ${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)}` +
      `H${arrondir(xGauche + largeurPointe)}z"` +
      ` fill="${modele.couleur ? COULEURS_JAUGE.gomme : COULEURS_PREPARER.papier}" ${trait}/>`
  );
  dessin.push(
    `<rect x="${arrondir(xGauche + largeurPointe)}" y="${arrondir(departY - 0.4)}"` +
      ` width="${arrondir(ecartGauche - largeurPointe)}" height="${arrondir(epaisseur + 0.8)}" fill="${modele.couleur ? COULEURS_JAUGE.bague : COULEURS_PREPARER.papier}" ${trait}/>` +
      `<path d="M${arrondir(xGauche + largeurPointe + (ecartGauche - largeurPointe) / 3)} ${arrondir(departY - 0.4)}v${arrondir(epaisseur + 0.8)}` +
      `M${arrondir(xGauche + largeurPointe + (2 * (ecartGauche - largeurPointe)) / 3)} ${arrondir(departY - 0.4)}v${arrondir(epaisseur + 0.8)}"` +
      ` stroke="${COULEURS_PREPARER.encre}" stroke-width=".3"/>`
  );
  const xFin = departX + longueur,
    xPointe = xFin + ecartDroit;
  dessin.push(
    `<path d="M${arrondir(xFin)} ${arrondir(departY)}L${arrondir(xPointe)} ${arrondir(departY + epaisseur / 2)}L${arrondir(xFin)} ${arrondir(departY + epaisseur)}z"` +
      ` fill="${modele.couleur ? COULEURS_JAUGE.bois : COULEURS_PREPARER.papier}" ${trait}/>`
  );
  dessin.push(
    `<path d="M${arrondir(xFin + ecartDroit * 0.64)} ${arrondir(departY + epaisseur * 0.32)}L${arrondir(xPointe)} ${arrondir(departY + epaisseur / 2)}` +
      `L${arrondir(xFin + ecartDroit * 0.64)} ${arrondir(departY + epaisseur * 0.68)}z" fill="${COULEURS_JAUGE.mine}" ${trait}/>`
  );
}
/** Un rectangle par cran (teinté selon son palier si la couleur est choisie), avec son chiffre quand il en a un.
 *  @param {string[]} dessin les morceaux du SVG @param {import("./compteurs.js").ModeleDeCompteur} modele
 *  @param {Jauge} jauge */
function dessinerLesCrans(dessin, modele, jauge) {
  const { n, vert, departX, departY, longueur, largeurCase, epaisseur, pasNum } = jauge;
  for (let k = 1; k <= n; k++) {
    const palier = FormesDesCompteurs.palier(modele, k),
      fond = modele.couleur && modele.paliers.length ? palePourCran(palier.couleur) : COULEURS_PREPARER.papier;
    const [x, y, w, h] = vert
      ? [departX, departY + longueur - k * largeurCase, epaisseur, largeurCase]
      : [departX + (k - 1) * largeurCase, departY, largeurCase, epaisseur];
    dessin.push(
      `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"` +
        ` fill="${fond}" stroke="${COULEURS_JAUGE.contourDeCran}" stroke-width="${n > 100 ? 0.12 : 0.22}"/>`
    );
    if (pasNum && (k % pasNum === 0 || pasNum === 1)) {
      const taillePolice = Math.min(4.2, Math.max(2.1, (pasNum === 1 ? largeurCase : largeurCase * pasNum) * 0.55));
      if (vert)
        dessin.push(
          `<text x="${(departX + epaisseur + 1.6).toFixed(2)}" y="${(y + h / 2 + taillePolice * 0.35).toFixed(2)}"` +
            ` font-size="${taillePolice.toFixed(2)}" font-family="Glacis Lecture" fill="${COULEURS_PREPARER.encreArdoise}">${k}</text>`
        );
      else
        dessin.push(
          `<text x="${(x + w / 2).toFixed(2)}" y="${(departY + epaisseur + taillePolice + 0.8).toFixed(2)}"` +
            ` font-size="${taillePolice.toFixed(2)}" text-anchor="middle" font-family="Glacis Lecture" fill="${COULEURS_PREPARER.encreArdoise}">${k}</text>`
        );
    }
  }
}

export { dessinerLimitesDesPaliers, dessinerBoutsDeCrayon, dessinerLesCrans };
