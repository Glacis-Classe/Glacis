/* Les objets de la Balance, dessinés en aplats (plutôt que des émojis, dont le rendu change selon le système).
   Couche : fonctions (outils/).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : la Balance garde l'émoji comme identifiant de l'objet (les objets déjà posés en portent un) ; seul
   l'affichage change. Grille de 24, formes à plat sans contour, palette de la charte (icônes illustrées). */

import { html } from "../coeur/page.js";

/** Le dessin de chaque objet, sous l'émoji qui l'identifie. @type {Record<string, MorceauHtml>} */
const FORMES = {
  "🍎": html`<path d="M12 7.2c-2-1.6-6.5-1.4-6.5 4.6 0 4.2 2.6 8 4.7 8 1 0 1.2-.6 1.8-.6s.8.6 1.8.6c2.1 0 4.7-3.8 4.7-8 0-6-4.5-6.2-6.5-4.6z" fill="#e5484d"/>\
<path d="M12 7.4c0-1.8.6-3 1.8-3.9" stroke="#7a4a21" stroke-width="1.6" stroke-linecap="round" fill="none"/>\
<path d="M13.4 5.6c1.6-1.4 3.4-1.2 4-.9-.4 1.6-2.2 2.6-4 .9z" fill="#3f9b5a"/>`,
  "🍌": html`<path d="M4.5 8.2c1.2 7.8 7.2 11.6 15 9.6.8-.2.7-1.4-.1-1.4C13 16.8 9 14 7.2 7.6z" fill="#f4c430"/><path d="M4.5 8.2l2.7-.6.3 1.8-2.6.9z" fill="#7a4a21"/>`,
  "🥚": html`<path d="M12 3.5c-3.4 0-6 5.6-6 9.6a6 6 0 0 0 12 0c0-4-2.6-9.6-6-9.6z" fill="#f6e7c8"/>\
<path d="M9 8.4c.6-1.6 1.6-2.7 2.6-3" stroke="#fff" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
  "🍐": html`<path d="M12 6.4c-2.2 0-3 1.8-3.4 3.4-.3 1.1-1.5 1.8-2.3 3.2-1.5 3 .4 7 5.7 7s7.2-4 5.7-7c-.8-1.4-2-2.1-2.3-3.2-.4-1.6-1.2-3.4-3.4-3.4z" fill="#9cc43a"/>\
<path d="M12 6.4c0-1.4.4-2.4 1.2-3.2" stroke="#7a4a21" stroke-width="1.6" stroke-linecap="round" fill="none"/>\
<path d="M13.4 4.6c1.2-1.2 2.8-1.2 3.6-.8-.4 1.4-2 2.2-3.6.8z" fill="#3f9b5a"/>`,
  "📕": html`<rect x="5" y="3.5" width="14" height="17" rx="1.6" fill="#d94a4a"/>\
<rect x="5" y="3.5" width="3" height="17" rx="1.2" fill="#a83232"/>\
<rect x="10" y="7" width="6.4" height="1.8" rx=".9" fill="#fbe9e0"/>\
<rect x="10" y="10.4" width="4.4" height="1.8" rx=".9" fill="#fbe9e0"/>`,
  "🧸": html`<circle cx="6.6" cy="6.4" r="2.6" fill="#a8703a"/><circle cx="17.4" cy="6.4" r="2.6" fill="#a8703a"/>\
<circle cx="12" cy="12.4" r="8" fill="#c58a4e"/><ellipse cx="12" cy="14.6" rx="3.6" ry="2.8" fill="#f1d3a8"/>\
<circle cx="9" cy="11" r="1.1" fill="#27323d"/><circle cx="15" cy="11" r="1.1" fill="#27323d"/>\
<ellipse cx="12" cy="13.6" rx="1.2" ry=".9" fill="#27323d"/>`,
  "✏️": html`<g transform="rotate(45 12 12)"><rect x="9.6" y="2.4" width="4.8" height="3.4" rx="1" fill="#e58aa0"/>\
<rect x="9.6" y="5.8" width="4.8" height="11" fill="#f4c430"/>\
<path d="M9.6 16.8h4.8L12 21.6z" fill="#f1d3a8"/><path d="M11 19.6h2L12 21.6z" fill="#27323d"/></g>`,
  "🔑": html`<circle cx="8" cy="8" r="4.6" fill="#e0a526"/><circle cx="8" cy="8" r="1.8" fill="#fff"/>\
<path d="M11.2 11.2l8.4 8.4" stroke="#e0a526" stroke-width="3" stroke-linecap="round"/>\
<path d="M15.4 15.4l2.2-2.2M18 18l2-2" stroke="#e0a526" stroke-width="2.4" stroke-linecap="round"/>`,
  "🥛": html`<path d="M6 4h12l-1.4 16.2a1.4 1.4 0 0 1-1.4 1.3H8.8a1.4 1.4 0 0 1-1.4-1.3z" fill="#bcd6f5"/>\
<path d="M6.4 8.6h11.2l-1 11.6a1.4 1.4 0 0 1-1.4 1.3H8.8a1.4 1.4 0 0 1-1.4-1.3z" fill="#fff"/>`,
  "🧀": html`<path d="M3.5 10.5L19 5.2a1.2 1.2 0 0 1 1.6 1.1v10.4a1.2 1.2 0 0 1-1.2 1.2H4.7a1.2 1.2 0 0 1-1.2-1.2z" fill="#f4c430"/>\
<path d="M3.5 10.5L19 5.2a1.2 1.2 0 0 1 1.6 1.1v1.5L3.5 12.9z" fill="#f8dc72"/>\
<circle cx="9" cy="14.6" r="1.4" fill="#e0a526"/><circle cx="15.4" cy="13.4" r="1.8" fill="#e0a526"/>`,
};

/** Le dessin d'un objet de la Balance en pictogramme autonome (réserve de jetons, fantôme du glisser).
 *  @param {string} emoji l'identifiant de l'objet ; @returns {MorceauHtml} un `<svg>`, ou le texte si l'objet est inconnu */
const iconeObjetHtml = emoji =>
  FORMES[emoji]
    ? html`<svg class="balanceDessinObjet" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${FORMES[emoji]}</svg>`
    : html`${emoji}`;
/** Le dessin d'un objet posé sur un plateau (dans le dessin de la scène), centré en (x, y).
 *  @param {string} emoji l'identifiant ; @param {number} x ; @param {number} y ; @returns {MorceauHtml} un `<svg>` imbriqué */
const dessinObjetHtml = (emoji, x, y) =>
  FORMES[emoji]
    ? html`<svg class="balanceDessinObjet" x="${x - 14}" y="${y - 14}" width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">${FORMES[emoji]}</svg>`
    : html`<text x="${x}" y="${y}" class="balanceEmoji" style="font-size:24px">${emoji}</text>`;

export { iconeObjetHtml, dessinObjetHtml };
