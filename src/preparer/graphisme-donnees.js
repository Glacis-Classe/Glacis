/* PRÉPARER › GRAPHISME, les données : lignages, motifs de frise, modes, couleurs, formats et réglages de départ.
   Couche : fonctions (preparer/). Sorti de graphisme.js sans rien changer ; données écrites dans le code, sans état.
   Données : aucune.
   Accroches : aucune. */

import { COULEURS_CRAYONS_PREPARER, COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les lignages proposés : nom, type de réglure et unité en mm.
 *  @type {Record<string, { nom: string, type: string, unite: number }>} */
const GR_LIGNAGES = {
  seyes3: { nom: "Seyès 3 mm", type: "seyes", unite: 3 },
  "seyes2.5": { nom: "Seyès 2,5 mm", type: "seyes", unite: 2.5 },
  seyes2: { nom: "Seyès 2 mm", type: "seyes", unite: 2 },
  carreaux: { nom: "Petits carreaux 5 mm", type: "carreaux", unite: 5 },
  mat1: { nom: "Maternelle 1 cm", type: "mat", unite: 10 },
  "mat1.5": { nom: "Maternelle 1,5 cm", type: "mat", unite: 15 },
  mat2: { nom: "Maternelle 2 cm", type: "mat", unite: 20 },
  blanc: { nom: "Page blanche (ligne de base)", type: "blanc", unite: 5 },
};
/** @typedef {{ nom: string, k: number, trace: (x: number, hauteurMotif: number, w: number) => string, lie?: boolean,
 *  forme?: boolean }} Motif un motif de frise : largeur relative à la hauteur et tracé d'une case */
/** Les motifs : largeur relative à la hauteur, tracé d'une case (x, ligne de base 0, hauteur H, largeur w).
 *  @type {Record<string, Motif>} */
const GR_MOTIFS = {
  batons: { nom: "Bâtons", k: 0.5, trace: (x, hauteurMotif, w) => `M${x + w / 2} 0V${-hauteurMotif}` },
  boucles: {
    nom: "Boucles",
    k: 0.75,
    lie: true,
    trace: (x, hauteurMotif, w) =>
      `M${x} 0C${x + 0.98 * w} ${-0.2 * hauteurMotif} ${x + 0.98 * w} ${-hauteurMotif} ${x + 0.5 * w} ${-hauteurMotif}` +
      `C${x + 0.02 * w} ${-hauteurMotif} ${x + 0.02 * w} ${-0.2 * hauteurMotif} ${x + w} 0`,
  },
  ponts: {
    nom: "Ponts",
    k: 0.8,
    lie: true,
    trace: (x, hauteurMotif, w) => `M${x} 0C${x} ${-1.33 * hauteurMotif} ${x + w} ${-1.33 * hauteurMotif} ${x + w} 0`,
  },
  coupes: {
    nom: "Coupes",
    k: 0.8,
    lie: true,
    trace: (x, hauteurMotif, w) =>
      `M${x} ${-hauteurMotif}C${x} ${0.33 * hauteurMotif} ${x + w} ${0.33 * hauteurMotif} ${x + w} ${-hauteurMotif}`,
  },
  vagues: {
    nom: "Vagues",
    k: 1.3,
    lie: true,
    /** Trace le contour de ce motif (coordonnées en mm). */
    trace: (x, hauteurMotif, w) => {
      let trace = "";
      for (let i = 0; i <= 24; i++) {
        const fraction = i / 24;
        trace += `${i ? "L" : "M"}${(x + fraction * w).toFixed(2)} ${(-hauteurMotif / 2 - (hauteurMotif / 2) * Math.sin(2 * Math.PI * fraction)).toFixed(2)}`;
      }
      return trace;
    },
  },
  creneaux: {
    nom: "Créneaux",
    k: 1,
    lie: true,
    trace: (x, hauteurMotif, w) => `M${x} 0V${-hauteurMotif}H${x + w / 2}V0H${x + w}`,
  },
  zigzags: {
    nom: "Zigzags",
    k: 0.8,
    lie: true,
    trace: (x, hauteurMotif, w) => `M${x} 0L${x + w / 2} ${-hauteurMotif}L${x + w} 0`,
  },
  ronds: {
    nom: "Ronds",
    k: 1.35,
    forme: true,
    /** Trace le contour de ce motif (coordonnées en mm). */
    trace: (x, hauteurMotif, w) => {
      const centreX = x + w / 2,
        rayon = hauteurMotif / 2;
      return `M${centreX - rayon} ${-rayon}a${rayon} ${rayon} 0 1 0 ${2 * rayon} 0a${rayon} ${rayon} 0 1 0 ${-2 * rayon} 0Z`;
    },
  },
  carres: {
    nom: "Carrés",
    k: 1.4,
    forme: true,
    trace: (x, hauteurMotif, w) => `M${x + (w - hauteurMotif) / 2} 0V${-hauteurMotif}H${x + (w + hauteurMotif) / 2}V0Z`,
  },
  triangles: {
    nom: "Triangles",
    k: 1.35,
    forme: true,
    trace: (x, hauteurMotif, w) =>
      `M${x + w / 2 - 0.55 * hauteurMotif} 0L${x + w / 2} ${-hauteurMotif}L${x + w / 2 + 0.55 * hauteurMotif} 0Z`,
  },
  losanges: {
    nom: "Losanges",
    k: 1.1,
    forme: true,
    trace: (x, hauteurMotif, w) =>
      `M${x + w / 2} ${-hauteurMotif}L${x + w / 2 + 0.4 * hauteurMotif} ${-hauteurMotif / 2}L${x + w / 2} 0L${x + w / 2 - 0.4 * hauteurMotif} ${-hauteurMotif / 2}Z`,
  },
  paves: {
    nom: "Pavés",
    k: 1.6,
    forme: true,
    trace: (x, hauteurMotif, w) =>
      `M${x + (w - 1.2 * hauteurMotif) / 2} 0V${-hauteurMotif}H${x + (w + 1.2 * hauteurMotif) / 2}V0Z`,
  },
};
/** Les trois modes d'une frise, avec leur libellé. @type {Record<string, string>} */
const GR_MODES = { repasser: "À repasser puis continuer", continuer: "À continuer", modele: "Modèle complet" };
/** Les couleurs proposées pour une frise. */
const GR_COUL = [
  COULEURS_CRAYONS_PREPARER.bleu,
  COULEURS_CRAYONS_PREPARER.rouge,
  COULEURS_CRAYONS_PREPARER.vert,
  COULEURS_CRAYONS_PREPARER.orange,
  COULEURS_CRAYONS_PREPARER.violet,
  COULEURS_PREPARER.encre,
];
/** Les formats de feuille : nom et largeur utile (mm). @type {Record<string, { nom: string, w: number }>} */
const GR_FORMATS = {
  fiche: { nom: "Fiche A4", w: 186 },
  b24: { nom: "Bandes cahier 24 × 32", w: 186 },
  b17: { nom: "Bandes cahier 17 × 22", w: 150 },
  demi: { nom: "Bandes demi-page", w: 90 },
};
/** Les réglages de départ d'une feuille de graphisme. */
const GR_DEF = () => ({
  lignage: "seyes3",
  format: "fiche",
  zones: false,
  titre: "Graphisme",
  frises: [
    {
      motif: "ponts",
      motif2: "",
      h: 2,
      mode: "repasser",
      depart: 2,
      couleur: COULEURS_CRAYONS_PREPARER.bleu,
      plein: false,
    },
    {
      motif: "coupes",
      motif2: "",
      h: 2,
      mode: "repasser",
      depart: 2,
      couleur: COULEURS_CRAYONS_PREPARER.rouge,
      plein: false,
    },
    {
      motif: "boucles",
      motif2: "",
      h: 2,
      mode: "continuer",
      depart: 3,
      couleur: COULEURS_CRAYONS_PREPARER.vert,
      plein: false,
    },
    {
      motif: "zigzags",
      motif2: "",
      h: 2,
      mode: "continuer",
      depart: 2,
      couleur: COULEURS_CRAYONS_PREPARER.orange,
      plein: false,
    },
    {
      motif: "creneaux",
      motif2: "",
      h: 2,
      mode: "repasser",
      depart: 2,
      couleur: COULEURS_CRAYONS_PREPARER.violet,
      plein: false,
    },
    {
      motif: "ronds",
      motif2: "carres",
      h: 2,
      mode: "continuer",
      depart: 4,
      couleur: COULEURS_CRAYONS_PREPARER.bleu,
      plein: false,
    },
  ],
});

export { GR_LIGNAGES, GR_MOTIFS, GR_MODES, GR_COUL, GR_FORMATS, GR_DEF };
