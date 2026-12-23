/* PRÉPARER › PLAN DE CLASSE, les données : les meubles, les zones et les règles de placement.
   Couche : fonctions (preparer/). Données écrites dans le code, sans état ; lues par plan-de-classe.js et ses parties.
   Données : aucune.
   Accroches : aucune. */

import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** @typedef {{ nom: string, w: number, h: number, places: number[][], rond?: boolean, fond?: string, tapis?: boolean,
 *  couleurDuTexte?: string }} GabaritDeMeuble un modèle de meuble (taille en cm, places assises) */
/** @typedef {{ id: string, type: string, x: number, y: number, rotation: number, places: Array<?string>,
 *  label?: string }} MeubleDuPlan un meuble posé dans la salle, avec les prénoms de ses places */
/** @typedef {{ type: string, eleve: string, autreEleve?: string, force?: string, zone?: string, meuble?: string,
 *  rang?: number }} RegleDePlacement une règle de placement (séparer, ensemble, seul, zone, fixe) */
/** @typedef {{ id: string, nom: string, salle: { largeur: number, profondeur: number }, meubles: MeubleDuPlan[],
 *  regles: RegleDePlacement[], gauchers: string[], police: string, maj?: string }} PlanDeClasse un plan de classe enregistré */

/** Les meubles du plan : nom, taille en cm (w × h), places assises (décalage depuis le centre), fond.
 *  @type {Record<string, GabaritDeMeuble>} */
const PL_MEUBLES = {
  double: {
    nom: "Table double",
    w: 130,
    h: 50,
    places: [
      [-32, 0],
      [32, 0],
    ],
  },
  simple: { nom: "Table simple", w: 70, h: 50, places: [[0, 0]] },
  ilot4: {
    nom: "Îlot de 4",
    w: 130,
    h: 100,
    places: [
      [-32, -25],
      [32, -25],
      [-32, 25],
      [32, 25],
    ],
  },
  collective: {
    nom: "Table de 6",
    w: 180,
    h: 80,
    places: [
      [-60, -20],
      [0, -20],
      [60, -20],
      [-60, 20],
      [0, 20],
      [60, 20],
    ],
  },
  ronde: {
    nom: "Table ronde",
    w: 110,
    h: 110,
    rond: true,
    places: [
      [0, -32],
      [32, 0],
      [0, 32],
      [-32, 0],
    ],
  },
  bureau: { nom: "Bureau", w: 140, h: 70, places: [], fond: "#e8dcc8" },
  tableau: {
    nom: "Tableau",
    w: 320,
    h: 14,
    places: [],
    fond: "#2f4a3a",
    couleurDuTexte: COULEURS_PREPARER.texteSurFonce,
  },
  porte: { nom: "Porte", w: 90, h: 14, places: [], fond: "#c99a6b" },
  fenetre: { nom: "Fenêtre", w: 200, h: 10, places: [], fond: "#bfe0f5" },
  meuble: { nom: "Rangement", w: 120, h: 45, places: [], fond: "#dfe3e8" },
  coin: { nom: "Coin regroupement", w: 220, h: 160, places: [], fond: "#fff5d6", tapis: true },
};
/** Les zones de la salle qu'une règle « Zone » peut demander, avec leur libellé. @type {Record<string, string>} */
const PL_ZONES = {
  devant: "Devant (près du tableau)",
  fond: "Au fond",
  fenetre: "Côté fenêtre",
  porte: "Près de la porte",
  bureau: "Près du bureau",
};
/** Les sortes de règles de placement, avec leur libellé. @type {Record<string, string>} */
const PL_REGLES = {
  separer: "Séparer",
  ensemble: "Ensemble (tutorat)",
  seul: "Seul à sa table",
  zone: "Zone",
  fixe: "Place fixe (sa place actuelle)",
};

export { PL_MEUBLES, PL_ZONES, PL_REGLES };
