/* PRÉPARER › MODÈLES D'ÉCRITURE, le dessin : une ligne de texte, une bande de Seyès et la page entière en SVG,
   plus la ligne qui décrit la page sous l'aperçu.
   Couche : fonctions (preparer/). Sorti de modeles-ecriture.js sans rien changer ; le générateur (ModelesEcriture) est
     donné en argument : il garde l'état (mesures de la police script) et la géométrie de la page.
   Données : lit le modèle qu'on lui donne ; n'écrit rien.
   Accroches : aucune. */

import { Ecriture } from "../coeur/ecriture-cursive.js";
import { html } from "../coeur/page.js";
import { ME_COUL, ME_SEYES } from "./modeles-ecriture-donnees.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** @typedef {import("./modeles-ecriture-donnees.js").ReglagesDeModele} ReglagesDeModele */
/** @typedef {import("./modeles-ecriture.js").GeometrieDeLaPage} GeometrieDeLaPage */
/** Un morceau de ligne, le même pour les capitales du modèle et pour l'écriture cursive du cœur : un texte à écrire, ou une
 *  lettre dessinée. @typedef {import("../coeur/ecriture-cursive.js").MorceauDeLigne} MorceauDeLigne */

/* le contour qui épaissit les lettres d'un modèle « gras » (rien sinon) */
function contourGras(/** @type {boolean} */ gros, /** @type {string} */ couleur, /** @type {number} */ epaisseur) {
  if (!gros) return "";
  return html` stroke="${couleur}" stroke-width="${epaisseur.toFixed(2)}" stroke-linejoin="round"`;
}

/** Capitales bâtons : lettres espacées, vrai blanc entre les mots.
 *  @param {string} texte @param {number} taillePolice @param {number} interligne */
function disposerCapitales(texte, taillePolice, interligne) {
  const unite = 0.3 * interligne,
    gap = 0.75 * interligne,
    /** @type {MorceauDeLigne[]} */
    parts = [];
  let x = 0;
  for (let i = 0; i < texte.length; i++) {
    const lettre = texte[i],
      glyphe = Ecriture.glyphe(lettre);
    if (lettre === " ") {
      x += 1.9 * interligne;
      continue;
    }
    if (glyphe) {
      parts.push({ glyphe, i, x, w: glyphe.w * unite + gap, margeGauche: 0, unite });
      x += glyphe.w * unite + gap;
      continue;
    }
    const w = Ecriture.mesure(lettre, taillePolice);
    parts.push({ texte: lettre, i, x, w });
    x += w + gap * 0.4;
  }
  return { parts, w: Math.max(0, x - gap) };
}
/** Une ligne de texte posée sur la ligne d'écriture y.
 *  @param {typeof import("./modeles-ecriture.js").ModelesEcriture} generateur ModelesEcriture (mesures de la police script)
 *  @param {ReglagesDeModele} modele @param {string} texteBrut
 *  @param {number} departX @param {number} y @param {number} interligne @param {string} fill @param {number} largeurUtile */
function dessinerLigne(generateur, modele, texteBrut, departX, y, interligne, fill, largeurUtile) {
  const gros = modele.trace === "gros",
    morceaux = [];
  // l'écriture script : le texte d'un seul tenant
  if (modele.police === "script") {
    const taillePolice = interligne / generateur.ratioScript(),
      w = generateur.largeurScript(texteBrut, taillePolice),
      x = modele.align === "centre" ? departX + Math.max(0, (largeurUtile - w) / 2) : departX;
    return {
      w,
      svg: html`<text x="${x}" y="${y}" font-family="Glacis Lecture" font-size="${taillePolice}" fill="${fill}"\
${contourGras(gros, fill, 0.07 * interligne)} style="white-space:pre">${texteBrut}</text>`,
    };
  }
  // cursive et capitales : lettre par lettre (certaines lettres sont des tracés dessinés)
  const taillePolice = interligne / 0.48,
    texte = modele.police === "capitales" ? texteBrut.toLocaleUpperCase("fr") : texteBrut,
    disposition =
      modele.police === "capitales"
        ? disposerCapitales(texte, taillePolice, interligne)
        : Ecriture.disposer(texte, taillePolice, interligne, modele.police !== "cursive");
  const x = modele.align === "centre" ? departX + Math.max(0, (largeurUtile - disposition.w) / 2) : departX;
  const epaisseurDuTrait = (gros ? 0.3 : 0.19) * interligne;
  for (const morceau of disposition.parts) {
    morceaux.push(
      morceau.glyphe
        ? html`<path d="${morceau.glyphe.trace}" \
transform="translate(${(x + morceau.x + morceau.margeGauche).toFixed(2)} \
${(y - 10 * morceau.unite).toFixed(2)}) scale(${morceau.unite})" fill="none" stroke="${fill}" \
stroke-width="${(epaisseurDuTrait / morceau.unite).toFixed(3)}" \
stroke-linecap="round" stroke-linejoin="round"/>`
        : html`<text x="${(x + morceau.x).toFixed(2)}" y="${y}" font-family="Marelle" \
font-size="${taillePolice.toFixed(2)}" fill="${fill}"${contourGras(gros, fill, 0.09 * interligne)} \
style="white-space:pre">${morceau.texte}</text>`
    );
  }
  return { w: disposition.w, svg: html`${morceaux}` };
}
/** Un modèle (bande de Seyès + lignes de texte), en unités SVG.
 *  @param {typeof import("./modeles-ecriture.js").ModelesEcriture} generateur ModelesEcriture
 *  @param {ReglagesDeModele} modele @param {import("./modeles-ecriture.js").GeometrieDeLaPage} geometrie
 *  @param {number} origineX @param {number} origineY @param {number} k */
function dessinerBande(generateur, modele, geometrie, origineX, origineY, k) {
  // nombreL : hauteur du modèle en interlignes : 4 au-dessus de la 1re ligne, 4 × pas entre deux lignes, 3 sous la dernière
  const unite = geometrie.U,
    interligne = geometrie.I * unite,
    largeurUtile = geometrie.w * unite,
    hauteurPage = geometrie.h * unite,
    couleurs = ME_SEYES[/** @type {string} */ (modele.seyes)] || ME_SEYES.violet,
    nombreL = 4 + 4 * modele.pas * (modele.n - 1) + 3,
    elements = [];
  // tout ce qui suit est découpé au cadre du modèle
  elements.push(
    html`<clipPath id="meC${k}"><rect x="${origineX}" y="${origineY}" width="${largeurUtile}" height="${hauteurPage}"/></clipPath>\
<g clip-path="url(#meC${k})">`
  );
  // fond : bandes de couleur, une par interligne, selon un cycle de 4 couleurs (quand la couleur de Seyès en a)
  if (couleurs.zones)
    for (let j = 0; j < nombreL; j++)
      elements.push(
        html`<rect x="${origineX}" y="${origineY + j * interligne}" width="${largeurUtile}" height="${interligne}" \
fill="${couleurs.zones[(j + 1) % 4]}"/>`
      );
  // lignes verticales tous les 4 interlignes
  for (let x = 0; x <= largeurUtile + 0.1; x += 4 * interligne)
    elements.push(
      html`<line x1="${origineX + x}" y1="${origineY}" x2="${origineX + x}" y2="${origineY + hauteurPage}" \
stroke="${couleurs.fin}" stroke-width="${0.13 * unite}"/>`
    );
  // lignes horizontales : une ligne forte sur quatre
  for (let j = 0; j <= nombreL; j++) {
    const fort = j % 4 === 0;
    elements.push(
      html`<line x1="${origineX}" y1="${origineY + j * interligne}" \
x2="${origineX + largeurUtile}" y2="${origineY + j * interligne}" \
stroke="${fort ? couleurs.fort : couleurs.fin}" stroke-width="${(fort ? 0.26 : 0.13) * unite}"/>`
    );
  }
  // marge verticale colorée, à 8 interlignes du bord
  const margeGauche = modele.marge ? 2 * 4 * interligne : 0;
  if (modele.marge)
    elements.push(
      html`<line x1="${origineX + margeGauche}" y1="${origineY}" x2="${origineX + margeGauche}" y2="${origineY + hauteurPage}" \
stroke="${couleurs.marge}" stroke-width="${0.3 * unite}"/>`
    );
  // le texte commence un peu à droite de la marge (ou du bord) ; largeurRestante est la place disponible pour une ligne
  const departX = origineX + margeGauche + (modele.marge ? 0.8 : 1.2) * interligne,
    largeurRestante = largeurUtile - (departX - origineX) - 0.8 * interligne;
  // chaque ligne de texte non vide est posée sur sa ligne forte (tous les 4 × pas interlignes)
  modele.lignes.forEach((ligne, i) => {
    if (!ligne.texte.trim()) return;
    elements.push(
      dessinerLigne(
        generateur,
        modele,
        ligne.texte,
        departX,
        origineY + (4 + 4 * modele.pas * i) * interligne,
        interligne,
        (ME_COUL[/** @type {string} */ (ligne.couleur)] || ME_COUL.noir)[1],
        largeurRestante
      ).svg
    );
  });
  elements.push(html`</g>`);
  // la bordure est tracée hors du découpage, pour ne pas être rognée
  if (modele.bordure)
    elements.push(
      html`<rect x="${origineX}" y="${origineY}" width="${largeurUtile}" height="${hauteurPage}" fill="none" \
stroke="${COULEURS_PREPARER.repere}" stroke-width="${0.25 * unite}"/>`
    );
  return html`${elements}`;
}
/** Dessine une page de modèles en SVG. @param {typeof import("./modeles-ecriture.js").ModelesEcriture} generateur ModelesEcriture
 *  @param {ReglagesDeModele} modele @param {boolean} [imprimer] */
function svgDeLaPage(generateur, modele, imprimer) {
  const geometrie = generateur.page(modele),
    unite = geometrie.U,
    [largeurPage, hauteurPage] = geometrie.P,
    elements = [];
  const departY = geometrie.marge;
  for (let k = 0; k < geometrie.nombreDeModeles; k++) {
    const colonne = k % modele.cols,
      rangee = Math.floor(k / modele.cols);
    elements.push(
      dessinerBande(
        generateur,
        modele,
        geometrie,
        (geometrie.marge + colonne * (geometrie.w + geometrie.gap)) * unite,
        (departY + rangee * (geometrie.h + geometrie.gap)) * unite,
        k
      )
    );
  }
  const tailleHtml = imprimer ? html`width="${largeurPage}mm" height="${hauteurPage}mm"` : html`class="modelePage"`;
  return html`<svg xmlns="http://www.w3.org/2000/svg" ${tailleHtml} viewBox="0 0 ${largeurPage * unite} ${hauteurPage * unite}">\
<rect width="${largeurPage * unite}" height="${hauteurPage * unite}" fill="${COULEURS_PREPARER.papier}"/>${elements}</svg>`;
}

/** la ligne sous l'aperçu : combien de modèles par page, leur taille, et l'alerte d'un texte trop long
 *  @param {GeometrieDeLaPage} geometrie @param {boolean[]} trop */
function infoDeLaPageHtml(geometrie, trop) {
  const pluriel = geometrie.nombreDeModeles > 1 ? "s" : "";
  const alerte = trop.some(Boolean) && html` · <span class="modeleTexteTropLong">texte trop long (en rouge)</span>`;
  return html`${geometrie.nombreDeModeles} modèle${pluriel} par page · ${geometrie.w.toFixed(0)} × ${geometrie.h.toFixed(0)} mm${alerte}`;
}

/** Ce que dit l'aperçu quand les lignes du modèle ne tiennent pas dans la page. */
const PAGE_TROP_HAUTE = html`<span class="modeleTexteTropLong">Le modèle est trop haut pour la page : moins de lignes ou un lignage plus petit.</span>`;

export { dessinerLigne, svgDeLaPage, infoDeLaPageHtml, PAGE_TROP_HAUTE };
