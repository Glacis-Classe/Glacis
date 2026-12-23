/* =====================================================================
   DESSINS DU CALENDRIER : le dessin de chaque mois et la croix d'un jour coché, en SVG
   =====================================================================
   Couche : calendrier (calendrier/), données. Emploie coeur/palette.js ; employé par calendrier/calendrier-vue.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : les dessins et leurs couleurs tiennent à part du calendrier lui-même, qui ne contient ainsi que des
   dates et du calcul. */
import { couleurDeCharte } from "../coeur/palette.js";

/** Les couleurs des dessins du calendrier, écrites une seule fois. Les dessins gardent les mêmes quel que soit le
 *  thème (un confetti bleu reste bleu). */
const COULEURS_DU_CALENDRIER = Object.freeze({
  contourDeNeige: "#8fb0d8",
  charbon: "#2d3a4a",
  rouge: "#d23b3b",
  orange: "#e8742a",
  violet: "#7a43b8",
  jaune: "#f3c64d",
  roseConfetti: "#e78ac3",
  vertConfetti: "#2a8f51",
  bleuConfetti: "#2f6fd6",
  vertSapin: "#2f7d3a",
  feuilleDeNarcisse: "#3c9a4a",
  petaleDeNarcisse: "#f6c94a",
  ecaille: "#f6c08a",
  tige: "#3c7d2e",
  feuilleDeMuguet: "#5aa64a",
  contourDeClochette: "#a9b8a5",
  soleil: "#f6c34a",
  rayonDeSoleil: "#f0a821",
  cornet: "#e0b071",
  quadrillageDuCornet: "#c8925a",
  glaceFraise: "#f0a7c2",
  glaceVanille: "#f6e3a1",
  glacePistache: "#9fd39a",
  mancheDuParasol: "#5a4a3a",
  cartable: "#2a62c4",
  couturesDuCartable: "#1b4590",
  citrouilleClaire: "#f08a3c",
  sourireDeCitrouille: "#a24a14",
  feuilleMorte: "#b5531a",
  nervure: "#f3c08a",
  tronc: "#7a5236",
  bouleRouge: "#e04848",
  croixDuJourCoche: "rgba(200,40,50,.55)",
});

const BLANC_DE_LA_CHARTE = couleurDeCharte("blanc");
/** Le dessin de chaque mois (janvier à décembre), en SVG. @type {string[]} */
const MOIS_PIC = [
  /* janvier */
  `<circle cx="24" cy="33" r="11" fill="${BLANC_DE_LA_CHARTE}" stroke="${COULEURS_DU_CALENDRIER.contourDeNeige}" ` +
    `stroke-width="2"/>` +
    `<circle cx="24" cy="16" r="7.5" fill="${BLANC_DE_LA_CHARTE}" ` +
    `stroke="${COULEURS_DU_CALENDRIER.contourDeNeige}" stroke-width="2"/>` +
    `<rect x="17.5" y="3" width="13" height="6" rx="1" fill="${COULEURS_DU_CALENDRIER.charbon}"/>` +
    `<rect x="14.5" y="8" width="19" height="2.6" rx="1" fill="${COULEURS_DU_CALENDRIER.charbon}"/>` +
    `<path d="M15.5 23.5h17" stroke="${COULEURS_DU_CALENDRIER.rouge}" stroke-width="3.6" stroke-linecap="round"/>` +
    `<circle cx="21.5" cy="15" r="1.3" fill="${COULEURS_DU_CALENDRIER.charbon}"/>` +
    `<circle cx="26.5" cy="15" r="1.3" fill="${COULEURS_DU_CALENDRIER.charbon}"/>` +
    `<path d="M24 17.2l4.5 1.6-4.5 1.1z" fill="${COULEURS_DU_CALENDRIER.orange}"/><circle cx="24" cy="31" r="1.3" ` +
    `fill="${COULEURS_DU_CALENDRIER.charbon}"/>` +
    `<circle cx="24" cy="36" r="1.3" fill="${COULEURS_DU_CALENDRIER.charbon}"/>`,
  /* février */
  `<path d="M5 18c6-4 13-4 19 0 6-4 13-4 19 0-1 10-7 14-12 14-3 0-5-2-7-5-2 3-4 5-7 5-5 0-11-4-12-14z" ` +
    `fill="${COULEURS_DU_CALENDRIER.violet}"/>` +
    `<ellipse cx="15" cy="22" rx="4" ry="3" fill="${BLANC_DE_LA_CHARTE}"/><ellipse cx="33" cy="22" rx="4" ry="3" ` +
    `fill="${BLANC_DE_LA_CHARTE}"/>` +
    `<circle cx="9" cy="10" r="2.2" fill="${COULEURS_DU_CALENDRIER.jaune}"/><circle cx="40" cy="9" r="2.6" ` +
    `fill="${COULEURS_DU_CALENDRIER.roseConfetti}"/><circle cx="24" cy="8" r="2" ` +
    `fill="${COULEURS_DU_CALENDRIER.vertConfetti}"/>` +
    `<rect x="31" y="38" width="4" height="4" rx="1" transform="rotate(20 33 40)" ` +
    `fill="${COULEURS_DU_CALENDRIER.bleuConfetti}"/>` +
    `<rect x="11" y="38" width="4" height="4" rx="1" transform="rotate(-25 13 40)" ` +
    `fill="${COULEURS_DU_CALENDRIER.orange}"/>`,
  /* mars */
  `<path d="M24 28v16" stroke="${COULEURS_DU_CALENDRIER.vertSapin}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M24 41c-7 0-10-3.5-11-8 6 0 10 2.5 11 8z" fill="${COULEURS_DU_CALENDRIER.feuilleDeNarcisse}"/>` +
    `<g fill="${COULEURS_DU_CALENDRIER.petaleDeNarcisse}"><circle cx="24" cy="12" r="6.5"/>` +
    `<circle cx="31.6" cy="17.5" r="6.5"/><circle cx="28.7" cy="26.5" r="6.5"/>` +
    `<circle cx="19.3" cy="26.5" r="6.5"/><circle cx="16.4" cy="17.5" r="6.5"/></g><circle cx="24" cy="20" r="4.5" ` +
    `fill="${COULEURS_DU_CALENDRIER.orange}"/>`,
  /* avril */
  `<path d="M5 24c6-9 18-11 28-4l9-6v20l-9-6C23 35 11 33 5 24z" fill="${COULEURS_DU_CALENDRIER.orange}"/>` +
    `<circle cx="13" cy="22" r="2.2" fill="${COULEURS_DU_CALENDRIER.charbon}"/>` +
    `<path d="M20 17c2.5 4 2.5 9 0 14M26 18c2 3.5 2 8 0 12" stroke="${COULEURS_DU_CALENDRIER.ecaille}" ` +
    `stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  /* mai */
  `<path d="M19 45C19 31 23 17 31 9" stroke="${COULEURS_DU_CALENDRIER.tige}" stroke-width="2.6" fill="none" ` +
    `stroke-linecap="round"/>` +
    `<path d="M9 45c0-14 6-25 13-29-2 11-5 21-7 29z" fill="${COULEURS_DU_CALENDRIER.feuilleDeMuguet}"/><g ` +
    `fill="${BLANC_DE_LA_CHARTE}" stroke="${COULEURS_DU_CALENDRIER.contourDeClochette}" stroke-width="1.2">` +
    '<path d="M28 12a4 4 0 0 1 8 0c0 2-1 3-1 4h-6c0-1-1-2-1-4z"/><path d="M23.5 20a4 4 0 0 1 8 0c0 2-1 3-1 4h-6c0-1-1-2-1-4z"/>' +
    '<path d="M20 28a4 4 0 0 1 8 0c0 2-1 3-1 4h-6c0-1-1-2-1-4z"/></g>',
  /* juin */
  `<circle cx="24" cy="24" r="9.5" fill="${COULEURS_DU_CALENDRIER.soleil}"/><g ` +
    `stroke="${COULEURS_DU_CALENDRIER.rayonDeSoleil}" stroke-width="3.2" stroke-linecap="round">` +
    '<path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.9 9.9l4.2 4.2M33.9 33.9l4.2 4.2M9.9 38.1l4.2-4.2M33.9 14.1l4.2-4.2"/></g>',
  /* juillet */
  `<path d="M15.5 22l8.5 24 8.5-24z" fill="${COULEURS_DU_CALENDRIER.cornet}"/>` +
    `<path d="M18 26l12 6M17.5 32l10-6M20 38l7-4" stroke="${COULEURS_DU_CALENDRIER.quadrillageDuCornet}" ` +
    `stroke-width="1.4"/>` +
    `<circle cx="18.5" cy="18" r="7" fill="${COULEURS_DU_CALENDRIER.glaceFraise}"/><circle cx="29.5" cy="18" r="7" ` +
    `fill="${COULEURS_DU_CALENDRIER.glaceVanille}"/><circle cx="24" cy="10" r="7" ` +
    `fill="${COULEURS_DU_CALENDRIER.glacePistache}"/>`,
  /* août */
  `<path d="M5 22a19 14 0 0 1 38 0z" fill="${COULEURS_DU_CALENDRIER.rouge}"/>` +
    `<path d="M11 22c0-8 6-13 13-14 7 1 13 6 13 14" fill="none" stroke="${BLANC_DE_LA_CHARTE}" stroke-width="2.2"/>` +
    `<path d="M24 8v32" stroke="${COULEURS_DU_CALENDRIER.mancheDuParasol}" stroke-width="2.6"/>` +
    `<path d="M3 45c9-5 33-5 42 0z" fill="${COULEURS_DU_CALENDRIER.jaune}"/>`,
  /* septembre */
  `<rect x="8" y="16" width="32" height="26" rx="5" fill="${COULEURS_DU_CALENDRIER.cartable}"/><path d="M8 25h32" ` +
    `stroke="${COULEURS_DU_CALENDRIER.couturesDuCartable}" stroke-width="2.2"/>` +
    `<rect x="20" y="22" width="8" height="6.5" rx="1.6" fill="${COULEURS_DU_CALENDRIER.jaune}"/>` +
    `<path d="M17 16v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" fill="none" ` +
    `stroke="${COULEURS_DU_CALENDRIER.couturesDuCartable}" stroke-width="3.2"/>`,
  /* octobre */
  `<ellipse cx="24" cy="29" rx="18" ry="14" fill="${COULEURS_DU_CALENDRIER.orange}"/><ellipse cx="24" cy="29" ` +
    `rx="7.5" ry="14" fill="${COULEURS_DU_CALENDRIER.citrouilleClaire}"/>` +
    `<path d="M24 15c0-4 2-6 5.5-7" stroke="${COULEURS_DU_CALENDRIER.tige}" stroke-width="3.6" fill="none" ` +
    `stroke-linecap="round"/>` +
    `<path d="M14 33c5 3.5 15 3.5 20 0" stroke="${COULEURS_DU_CALENDRIER.sourireDeCitrouille}" stroke-width="2.2" ` +
    `fill="none" stroke-linecap="round"/>`,
  /* novembre */
  `<path d="M8 40C8 20 20 8 40 8c0 20-12 32-32 32z" fill="${COULEURS_DU_CALENDRIER.feuilleMorte}"/>` +
    `<path d="M8 40L30 18M17 31h9M23 25v-9" stroke="${COULEURS_DU_CALENDRIER.nervure}" stroke-width="2.3" ` +
    `fill="none" stroke-linecap="round"/>`,
  /* décembre */
  `<path d="M24 5l11 14h-6l9 11h-7l9 11H8l9-11h-7l9-11h-6z" fill="${COULEURS_DU_CALENDRIER.vertSapin}"/>` +
    `<rect x="21" y="41" width="6" height="5" fill="${COULEURS_DU_CALENDRIER.tronc}"/>` +
    `<circle cx="18" cy="33" r="2" fill="${COULEURS_DU_CALENDRIER.bouleRouge}"/><circle cx="29" cy="25" r="2" ` +
    `fill="${COULEURS_DU_CALENDRIER.jaune}"/><circle cx="28" cy="36" r="2" fill="${COULEURS_DU_CALENDRIER.jaune}"/>` +
    `<circle cx="20" cy="22" r="1.8" fill="${COULEURS_DU_CALENDRIER.bouleRouge}"/>`,
];
/** La croix rouge tracée sur un jour coché (jour passé). */
const CROIX_DU_JOUR_COCHE =
  '<svg class="croix" viewBox="0 0 100 100" preserveAspectRatio="none">' +
  `<path d="M16 18 Q48 50 84 84 M84 16 Q50 50 16 84" ` +
  `fill="none" stroke="${COULEURS_DU_CALENDRIER.croixDuJourCoche}" stroke-width="7" stroke-linecap="round" ` +
  `vector-effect="non-scaling-stroke"/></svg>`;

export { MOIS_PIC, CROIX_DU_JOUR_COCHE };
