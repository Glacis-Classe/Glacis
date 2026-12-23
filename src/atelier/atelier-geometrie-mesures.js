/* Atelier, mesures des éléments à mots et à nombres : les listes écrites une par ligne, les étiquettes à placer, les mots à
   relier, le graphique en barres, la frise datée, les billets et les pièces de monnaie.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, banque.js, imagier.js,
     coeur/monnaie-images.js et atelier-couleurs.js.
   Données : rien ne s'enregistre ici : des tables fixes (teintes, billets et pièces) et des mesures calculées sur les
     éléments d'une fiche.
   Accroches : ajoute ses membres à Atelier (declarerPartie).
   Pourquoi ainsi : ces mesures ne dépendent ni des types d'éléments ni de l'opération posée ; elles se lisent à part. */

import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";
import { AtelierBanque } from "./banque.js";
import { Imagier } from "./imagier.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { esc } from "../coeur/page.js";

/** Les couleurs propres aux barres des schémas de problèmes. */
const COULEURS_DES_BARRES = Object.freeze({
  /** la deuxième teinte des barres */
  orangeClair: "#fde4cf",
  /** la quatrième teinte des barres */
  violetClair: "#ece3fb",
});

/** Les images de la monnaie, par valeur en centimes. @type {Record<number, string>} */
const IMAGES_DE_MONNAIE = MONNAIE_IMG;

/** Les étiquettes à découper placées : chaque mot à sa place (mm), la hauteur d'une ligne, la taille des lettres et la
 *  hauteur totale. @typedef {{ items: Array<{ mot: string, x: number, y: number, w: number }>, hauteurLigne: number,
 *    taillePolice: number, h: number }} EtiquettesPlacees */
/** Une barre d'un graphique : son nom et sa valeur. @typedef {{ nom: string, valeur: number }} DonneeDuGraphique */
/** Un évènement d'une frise datée. @typedef {{ annee: number, texte: string }} EvenementDeFrise */
/** Les pièces et les billets placés : leur valeur en centimes, leur place et leur taille (mm), la hauteur totale.
 *  @typedef {{ items: Array<{ valeur: number, x: number, y: number, w: number, h: number }>, h: number }} MonnaiePlacee */

const PARTIE_MESURES_DE_L_ATELIER = {
  /* largeur (mm) de l'étiquette d'une zone de réponse */
  /* listes « a ; b ; c », largeur d'un texte (mm), couleurs douces des frises et graphiques */
  /** @returns {string[]} */
  liste: (/** @type {string} */ texte) =>
    String(texte || "")
      .split(";")
      .map(morceau => morceau.trim())
      .filter(Boolean),

  /** @returns {number} */
  largeurTexte: (/** @type {string} */ texte, /** @type {number} */ corps, gras = false) => {
    Atelier.c2d.font = `${gras ? "700 " : ""}${(corps * 96) / 72}px "Glacis Lecture", sans-serif`;
    return Atelier.c2d.measureText(String(texte)).width / Atelier.PX;
  },

  PASTEL: [
    COULEURS_ATELIER.pastelBleu,
    COULEURS_ATELIER.pastelOrange,
    COULEURS_ATELIER.pastelVert,
    COULEURS_ATELIER.pastelRose,
    COULEURS_ATELIER.pastelViolet,
    COULEURS_ATELIER.pastelJaune,
  ],

  /* un texte SVG posé à (x, y), dans la police de lecture */
  /** @returns {string} */
  texteSvg: (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {string} */ texte,
    /** @type {number} */ taillePolice,
    plus = ""
  ) => `<text x="${x}" y="${y}" font-size="${taillePolice}" font-family="Glacis Lecture" ${plus}>${esc(texte)}</text>`,

  /* un mot ou son dessin (s'il est dans l'imagier) : centré verticalement sur y */
  /** @returns {string} */
  itemRelier: (
    /** @type {string} */ texte,
    /** @type {boolean} */ image,
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ tailleImage,
    /** @type {number} */ taillePolice
  ) => {
    const k = image && Imagier.trouver(texte);
    return k
      ? `<svg x="${x}" y="${y - tailleImage / 2}" width="${tailleImage}" height="${tailleImage}" viewBox="0 0 100 100">${Imagier.svg(k)}</svg>`
      : Atelier.texteSvg(x, y + taillePolice * 0.35, texte, taillePolice);
  },

  /** Calcule la largeur de la colonne la plus large d'un exercice « relier ». @returns {number} */
  colonneRelier: (
    /** @type {string[]} */ liste,
    /** @type {boolean} */ image,
    /** @type {number} */ tailleImage,
    /** @type {number} */ corps
  ) =>
    Math.max(
      0,
      ...liste.map((/** @type {string} */ texte) =>
        image && Imagier.trouver(texte) ? tailleImage : Atelier.largeurTexte(texte, corps)
      )
    ),

  /** Place les étiquettes à découper, ligne après ligne. @returns {EtiquettesPlacees} */
  placerEtiq(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const corps = +e.taille || 16,
      taillePolice = corps * 0.3528,
      hauteurLigne = Math.round(taillePolice * 2.1 * 10) / 10,
      items = [];
    let x = 0,
      y = 0;
    for (const mot of Atelier.liste(e.mots)) {
      const w = Math.min(e.w, Atelier.largeurTexte(mot, corps) + 5);
      if (x > 0 && x + w > e.w + 0.01) {
        x = 0;
        y += hauteurLigne + 3;
      }
      items.push({ mot: mot, x, y, w });
      x += w + 3;
    }
    return {
      items: items,
      hauteurLigne: hauteurLigne,
      taillePolice: taillePolice,
      h: items.length ? y + hauteurLigne : hauteurLigne,
    };
  },

  /* graphique : « lundi : 3 ; mardi : 5 », graduation « ronde » (1, 2, 5, 10…) */
  /** @returns {DonneeDuGraphique[]} */
  donneesGraph: (/** @type {string} */ texte) =>
    Atelier.liste(texte).map((/** @type {string} */ ligne) => {
      const trouve = ligne.match(/^(.*?)\s*:\s*(-?[\d.,]+)\s*$/);
      return trouve
        ? { nom: trouve[1].trim(), valeur: Math.max(0, parseFloat(trouve[2].replace(",", ".")) || 0) }
        : { nom: ligne, valeur: 0 };
    }),

  /** Calcule l'échelle du graphique (maximum et pas). @returns {{ pas: number, max: number }} */
  echelleGraph(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {Array<{ valeur: number }>} */ donnees
  ) {
    const maximum = Math.max(1, ...donnees.map(donnee => donnee.valeur)),
      pas =
        +e.pas > 0
          ? +e.pas
          : [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(
              pasPossible => maximum / pasPossible <= 10
            ) || 10000;
    return { pas, max: +e.max > 0 ? +e.max : Math.ceil(maximum / pas) * pas };
  },

  /* frise datée : « 1969 : la Lune ; 1789 : ? » */
  /** @returns {EvenementDeFrise[]} */
  evenements: (/** @type {string} */ texte) =>
    /** @type {EvenementDeFrise[]} */ (
      Atelier.liste(texte)
        .map((/** @type {string} */ ligne) => {
          const trouve = ligne.match(/^\s*(-?\d+)\s*:\s*(.*)$/);
          return trouve ? { annee: +trouve[1], texte: trouve[2].trim() } : null;
        })
        .filter(Boolean)
    ).sort((premier, second) => premier.annee - second.annee),

  /** @returns {string} */
  annee: (/** @type {number} */ valeur) => (valeur < 0 ? "−" + Math.abs(valeur) : String(valeur)),

  /** Calcule la largeur de la plus longue étiquette. @returns {number} */
  largeurEtiquette: (/** @type {import('./atelier.js').ElementAtelier} */ e) => {
    if (!e.label) return 0;
    Atelier.c2d.font = `${(13 * 96) / 72}px "Glacis Lecture", sans-serif`;
    return Math.ceil(Atelier.c2d.measureText(e.label).width / Atelier.PX) + 2;
  },

  /* schéma en barres : longueurs proportionnelles aux nombres donnés ; « ? » (ce qu'on cherche) prend ce qui reste */
  /** @returns {?number} */
  valeurBarre: (/** @type {string} */ texte) => {
    const valeur = AtelierBanque.valeur(texte);
    return valeur !== null && valeur > 0 ? valeur : null;
  },

  TEINTES: [
    COULEURS_ATELIER.pastelBleu,
    COULEURS_DES_BARRES.orangeClair,
    COULEURS_ATELIER.pastelVertPale,
    COULEURS_DES_BARRES.violetClair,
  ],

  /* nombres d'une liste (espaces ou « ; »), décimaux à virgule permis : « 2,5 7 » → [2.5, 7] */
  /** @returns {number[]} */
  valeurs: (/** @type {string} */ texte) =>
    String(texte ?? "")
      .split(/[\s;]+/)
      .map(morceau => parseFloat(morceau.replace(",", ".")))
      .filter(Number.isFinite),

  /* heure lue dans « 8:15 », « 8 h 15 », « 8h » */
  /** @returns {number[]} */
  lireHeure: (/** @type {string} */ texte) => {
    const trouve = String(texte ?? "").match(/(\d{1,2})\s*(?:[:hH]\s*(\d{1,2})?)?/);
    return trouve ? [+trouve[1] % 24, Math.min(59, +(trouve[2] || 0))] : [0, 0];
  },

  /* monnaie : « 2 € ; 3 × 1 € ; 50 c ; 0,20 € » → valeurs en centimes, à la taille réelle (billets réduits) */
  /** @returns {number[]} */
  lireMonnaie(/** @type {string} */ texte) {
    const valeurs = [];
    for (let morceau of String(texte ?? "").split(/[;\n]+/)) {
      morceau = morceau.trim();
      if (!morceau) continue;
      let n = 1;
      const multiple = morceau.match(/^(\d+)\s*[x×]\s*(.+)$/);
      if (multiple) {
        n = Math.min(20, +multiple[1]);
        morceau = multiple[2];
      }
      const trouve = morceau.match(/(\d+(?:[,.]\d+)?)\s*(€|euros?|c|cts?|centimes?)?/i);
      if (!trouve) continue;
      const centimes = /^c/i.test(trouve[2] || "")
        ? Math.round(+trouve[1].replace(",", "."))
        : Math.round(+trouve[1].replace(",", ".") * 100);
      if (typeof MONNAIE_IMG !== "undefined" && IMAGES_DE_MONNAIE[centimes])
        for (let i = 0; i < n; i++) valeurs.push(centimes);
    }
    return valeurs;
  },

  BILLETS: /** @type {Record<number, number[]>} */ ({
    500: [120, 62],
    1000: [127, 67],
    2000: [133, 72],
    5000: [140, 77],
    10000: [147, 77],
    20000: [153, 77],
    50000: [160, 82],
  }),
  PIECE_MM: /** @type {Record<number, number>} */ ({
    1: 16.25,
    2: 18.75,
    5: 21.25,
    10: 19.75,
    20: 22.25,
    50: 24.25,
    100: 23.25,
    200: 25.75,
  }),

  /** Place les pièces et les billets, ligne après ligne. @returns {MonnaiePlacee} */
  placerMonnaie(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const items = /** @type {Array<{ valeur: number, x: number, y: number, w: number, h: number }>} */ ([]),
      k = +e.billets || 0.4;
    let x = 0,
      y = 0,
      hauteurLigne = 0,
      rang = /** @type {Array<{ y: number, h: number }>} */ ([]);
    /** Termine la ligne en cours. */
    const fin = () => {
      for (const i of rang) i.y = y + (hauteurLigne - i.h) / 2;
      y += hauteurLigne + 2;
      hauteurLigne = 0;
      rang = [];
      x = 0;
    };
    for (const valeur of Atelier.lireMonnaie(e.valeurs)) {
      const [w, h] = Atelier.BILLETS[valeur]
        ? Atelier.BILLETS[valeur].map((/** @type {number} */ dimension) => dimension * k)
        : [Atelier.PIECE_MM[valeur], Atelier.PIECE_MM[valeur]];
      if (x && x + w > e.w) {
        fin();
      }
      const objetPlace = { valeur: valeur, x, y: 0, w, h };
      items.push(objetPlace);
      rang.push(objetPlace);
      x += w + 2;
      hauteurLigne = Math.max(hauteurLigne, h);
    }
    if (rang.length) fin();
    return { items: items, h: Math.max(8, y - 2) };
  },
};
Atelier.declarerPartie(PARTIE_MESURES_DE_L_ATELIER);
/** Les membres des mesures (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_MESURES_DE_L_ATELIER} MembresDesMesures */

export { IMAGES_DE_MONNAIE };
