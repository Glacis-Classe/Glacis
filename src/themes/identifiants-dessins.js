/* Identifiants propres à chaque copie d'un dessin de thème.
   Couche : fonctions (themes/). Emploie le socle (html). Une fonction pure et un compteur de copies.
   Données : aucune (le compteur ne vit que le temps de la page).
   Accroches : aucune ; appelé par le décor des thèmes (decor-fond.js, ornements-themes.js, themes-importes.js) et par
     themes-de-base.js (formes du décor).
   Pourquoi ainsi : les dessins d'un thème sont collés dans la page, un identifiant comme « date » y prenait la place de
     l'élément de Glacis, et un dessin posé deux fois répétait ses identifiants (sa copie masquée emportait les dégradés
     des autres). Chaque copie posée reçoit donc les siens (« thm12-ciel »), avec ses références url(#…). Les dessins
     nettoyés (nettoyerForme) écrivent toujours  id="…"  précédé d'une espace. */

import { html } from "../coeur/page.js";

/** Le nombre de copies déjà posées : chaque copie reçoit un préfixe différent. */
let copiesPosees = 0;

/** Donne à chaque copie d'un dessin ses propres identifiants (« thm12-… »), pour que deux copies ne se mélangent pas.
 *  @param {string} dessin le dessin SVG nettoyé (rien si vide) @returns {string} le dessin, identifiants préfixés */
function isolerLesIdentifiants(dessin) {
  if (!dessin || !dessin.includes(' id="')) return dessin;
  copiesPosees += 1;
  const prefixe = `thm${copiesPosees}-`;
  return dessin
    .replace(/ id="([A-Za-z0-9_-]{1,40})"/g, (_trouve, identifiant) => ` id="${prefixe}${identifiant}"`)
    .replace(/url\(#([A-Za-z0-9_-]{1,40})\)/g, (_trouve, identifiant) => `url(#${prefixe}${identifiant})`);
}

/** Un dessin de thème prêt à poser dans un gabarit html`…` : ses identifiants sont ceux d'une copie à part. Le dessin
 *  est du SVG déjà nettoyé (nettoyerForme) ou une forme d'origine du code : jamais un texte brut des données.
 *  @param {string} dessin @returns {string} un morceau de page sûr */
function dessinIsoleEnHtml(dessin) {
  const dessinHtml = isolerLesIdentifiants(dessin);
  return html.brut(dessinHtml);
}

export { dessinIsoleEnHtml };
