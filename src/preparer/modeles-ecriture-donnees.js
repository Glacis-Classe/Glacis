/* PRÉPARER › MODÈLES D'ÉCRITURE, les données : couleurs des lignes, polices, réglures de Seyès et réglages de départ.
   Couche : fonctions (preparer/). Sorti de modeles-ecriture.js sans rien changer ; données écrites dans le code, sans état.
   Données : aucune.
   Accroches : aucune. */

import {
  COULEURS_CRAYONS_PREPARER,
  COULEURS_PREPARER,
  COULEURS_SEYES_PREPARER,
  COULEURS_ZONES_SEYES,
} from "./preparer-couleurs.js";

/** @type {Record<string, string[]>} */
const ME_COUL = {
  noir: ["Noir", COULEURS_PREPARER.encre],
  gris: ["Gris : à repasser", "#b3b9c0"],
  bleu: ["Bleu", COULEURS_CRAYONS_PREPARER.bleu],
  rouge: ["Rouge", COULEURS_CRAYONS_PREPARER.rouge],
  vert: ["Vert", COULEURS_CRAYONS_PREPARER.vert],
};
/** Noms des polices d'écriture proposées, par clé. @type {Record<string, string>} */
const ME_POLICES = {
  cp: "Cursive CP (majuscules bâtons)",
  cursive: "Cursive (majuscules cursives)",
  script: "Script (lettres d'imprimerie)",
  capitales: "Capitales bâtons",
};
/** @type {Record<string, { fin: string, fort: string, marge: string, nom: string, zones?: readonly string[] }>} */
const ME_SEYES = {
  violet: {
    fin: COULEURS_SEYES_PREPARER.interligne,
    fort: COULEURS_SEYES_PREPARER.ligneForte,
    marge: COULEURS_SEYES_PREPARER.marge,
    nom: "Violet (cahier)",
  },
  gris: { fin: "#d2d4d7", fort: "#8e9297", marge: "#9a9da1", nom: "Gris" },
  couleur: {
    fin: COULEURS_SEYES_PREPARER.interligne,
    fort: COULEURS_SEYES_PREPARER.ligneForte,
    marge: COULEURS_SEYES_PREPARER.marge,
    nom: "Interlignes colorés",
    zones: COULEURS_ZONES_SEYES,
  },
};
/** Une ligne du modèle : son texte et sa couleur (clé de ME_COUL). @typedef {{texte: string, couleur: string}} LigneDeModele */
/** Les réglages d'un modèle d'écriture (cahier, écriture, lignes, page). @typedef {{lignage: number, seyes: string,
 *  marge: boolean, police: string, trace: string, align: string, pas: number, n: number, lignes: LigneDeModele[],
 *  orient: string, cols: number, nombreParPage: number, bordure: boolean}} ReglagesDeModele */
/** Les réglages de départ d'un modèle d'écriture. @returns {ReglagesDeModele} */
const ME_DEFAUT = () => ({
  lignage: 3,
  seyes: "violet",
  marge: false,
  police: "cp",
  trace: "fin",
  align: "gauche",
  pas: 1,
  n: 4,
  lignes: [
    { texte: "Le petit chat joue.", couleur: "noir" },
    { texte: "Le petit chat joue.", couleur: "gris" },
    { texte: "", couleur: "noir" },
    { texte: "", couleur: "noir" },
  ],
  orient: "portrait",
  cols: 1,
  nombreParPage: 0,
  bordure: true,
});

export { ME_COUL, ME_POLICES, ME_SEYES, ME_DEFAUT };
