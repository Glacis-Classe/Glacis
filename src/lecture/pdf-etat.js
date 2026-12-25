/* PDF, l'état du dessin : où l'on écrit, avec quelle police et quelle encre, pendant qu'on suit les ordres d'une page.
   Couche : fonctions (lecture/). Emploie pdf-bibliotheque.js, pdf-encres.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-signes.js.
   Pourquoi ainsi : un PDF ne dit jamais « écris cette lettre ici, en noir » : la place et la couleur résultent de tous les
     ordres précédents. Chaque ordre qui les change a sa petite fonction dans CHANGEMENTS, au nom de l'ordre. */
import { lireDictionnaire } from "./pdf-bibliotheque.js";
import { lireEspace, nombresEnRvb } from "./pdf-encres.js";

/** @typedef {import("./pdf-ordres.js").OrdrePdf} OrdrePdf */
/** Une matrice de six nombres : tourner, agrandir, déplacer. @typedef {readonly number[]} Matrice */
/** Une encre : l'ordre qui la choisit, tel que le document l'écrit (pour la remettre après une syllabe), l'espace de
 *  couleur choisi avant elle, et sa couleur.
 *  @typedef {{ordre: string, espace: string, genre: import("./pdf-encres.js").EspaceDeCouleur, rvb: import("./pdf-encres.js").Rvb}} Encre */
/** L'état du dessin. page : le repère de la page ; flux : le repère du flux en cours (page ou dessin réutilisé) ;
 *  remplissage, contour : les deux encres ; trait : l'épaisseur du contour ; mode : lettres pleines (0), au contour (1),
 *  les deux (2), invisibles (3).
 *  @typedef {{page: Matrice, flux: Matrice, remplissage: Encre, contour: Encre, trait: number, mode: number,
 *    police: ?import("./pdf-polices.js").PoliceDuPdf, nomDePolice: string, corps: number, etirement: number,
 *    entreLettres: number, entreMots: number, interligne: number, decalage: number}} EtatDuDessin */
/** Ce que suit la lecture d'un flux : l'état, les états mis de côté (« q »), le début de la ligne et la place du crayon.
 *  @typedef {{source: string, ressources: DictionnairePdf | undefined, etat: EtatDuDessin, gardes: EtatDuDessin[],
 *    ligne: Matrice, crayon: Matrice}} Suivi */

/** @type {Matrice} */
const SUR_PLACE = Object.freeze([1, 0, 0, 1, 0, 0]);

/** La matrice qui applique « avant », puis « apres ». @param {Matrice} avant @param {Matrice} apres @returns {Matrice} */
const composer = (avant, apres) => [
  avant[0] * apres[0] + avant[1] * apres[2],
  avant[0] * apres[1] + avant[1] * apres[3],
  avant[2] * apres[0] + avant[3] * apres[2],
  avant[2] * apres[1] + avant[3] * apres[3],
  avant[4] * apres[0] + avant[5] * apres[2] + apres[4],
  avant[4] * apres[1] + avant[5] * apres[3] + apres[5],
];

/** La matrice qui déplace. @param {number} dx @param {number} dy @param {Matrice} repere @returns {Matrice} */
const deplacer = (dx, dy, repere) => composer([1, 0, 0, 1, dx, dy], repere);

/** L'état au début d'une page : encre noire. @returns {EtatDuDessin} */
function etatDeDepart() {
  /** @type {(ordre: string) => Encre} */
  const noir = ordre => ({ ordre, espace: "", genre: lireEspace("DeviceGray", undefined), rvb: [0, 0, 0] });
  return {
    page: SUR_PLACE,
    flux: SUR_PLACE,
    remplissage: noir("0 g"),
    contour: noir("0 G"),
    trait: 1,
    mode: 0,
    police: null,
    nomDePolice: "",
    corps: 1,
    etirement: 1,
    entreLettres: 0,
    entreMots: 0,
    interligne: 0,
    decalage: 0,
  };
}

/** Le début de la lecture d'un flux. @param {string} source @param {DictionnairePdf | undefined} ressources
 *  @param {EtatDuDessin} etat @returns {Suivi} */
const suiviDuFlux = (source, ressources, etat) => ({
  source,
  ressources,
  etat,
  gardes: [],
  ligne: SUR_PLACE,
  crayon: SUR_PLACE,
});

/** Les nombres donnés à un ordre. @param {OrdrePdf} ordre */
const nombresDe = ordre => ordre.valeurs.flatMap(({ nombre }) => (nombre === undefined ? [] : [nombre]));

/** Va au début d'une nouvelle ligne de texte. @param {Suivi} suivi @param {number} dx @param {number} dy */
function allerALaLigne(suivi, dx, dy) {
  suivi.ligne = deplacer(dx, dy, suivi.ligne);
  suivi.crayon = suivi.ligne;
}

/** L'ordre tel que le document l'écrit. @param {Suivi} suivi @param {OrdrePdf} ordre */
const texteDeLOrdre = (suivi, ordre) => suivi.source.slice(ordre.debut, ordre.fin);

/** Une encre choisie directement, par des nombres (« g », « rg », « k » et leurs majuscules pour le contour).
 *  @param {"remplissage" | "contour"} quoi */
const choisirEncre = quoi => /** @type {Changement} */ (suivi, ordre) => {
  suivi.etat[quoi] = {
    ...suivi.etat[quoi],
    ordre: texteDeLOrdre(suivi, ordre),
    espace: "",
    rvb: nombresEnRvb(nombresDe(ordre)),
  };
};
/** Un espace de couleur choisi (« cs », « CS ») : l'encre part de sa couleur de départ. @param {"remplissage" | "contour"} quoi */
const choisirEspace = quoi => /** @type {Changement} */ (suivi, ordre) => {
  const genre = lireEspace(ordre.valeurs[0]?.nom ?? "", lireDictionnaire(suivi.ressources, "ColorSpace"));
  suivi.etat[quoi] = { ordre: "", espace: texteDeLOrdre(suivi, ordre), genre, rvb: genre.enRvb(genre.depart) };
};
/** Une couleur prise dans l'espace choisi (« sc », « scn »). @param {"remplissage" | "contour"} quoi */
const choisirTeinte = quoi => /** @type {Changement} */ (suivi, ordre) => {
  const encre = suivi.etat[quoi];
  suivi.etat[quoi] = { ...encre, ordre: texteDeLOrdre(suivi, ordre), rvb: encre.genre.enRvb(nombresDe(ordre)) };
};
/** Un réglage qui tient en un nombre. @param {"trait" | "mode" | "entreLettres" | "entreMots" | "interligne" | "decalage"} quoi */
const regler = quoi => /** @type {Changement} */ (suivi, ordre) => {
  suivi.etat[quoi] = ordre.valeurs[0]?.nombre ?? 0;
};

/** Ce qu'un ordre change au suivi. @typedef {(suivi: Suivi, ordre: OrdrePdf) => void} Changement */
/** Les ordres qui changent l'état du dessin (tous sauf ceux qui écrivent). @type {Map<string, Changement>} */
const CHANGEMENTS = new Map([
  [
    "q",
    suivi => {
      suivi.gardes.push(suivi.etat);
      suivi.etat = { ...suivi.etat };
    },
  ],
  [
    "Q",
    suivi => {
      suivi.etat = suivi.gardes.pop() ?? suivi.etat;
    },
  ],
  // déplacer, agrandir ou tourner tout ce qui suit
  [
    "cm",
    (suivi, ordre) => {
      const matrice = nombresDe(ordre);
      if (matrice.length !== 6) return;
      suivi.etat.page = composer(matrice, suivi.etat.page);
      suivi.etat.flux = composer(matrice, suivi.etat.flux);
    },
  ],
  [
    "BT",
    suivi => {
      suivi.ligne = suivi.crayon = SUR_PLACE;
    },
  ],
  [
    "Tm",
    (suivi, ordre) => {
      const matrice = nombresDe(ordre);
      if (matrice.length === 6) suivi.ligne = suivi.crayon = matrice;
    },
  ],
  ["Td", (suivi, ordre) => allerALaLigne(suivi, ordre.valeurs[0]?.nombre ?? 0, ordre.valeurs[1]?.nombre ?? 0)],
  [
    "TD",
    (suivi, ordre) => {
      suivi.etat.interligne = -(ordre.valeurs[1]?.nombre ?? 0);
      allerALaLigne(suivi, ordre.valeurs[0]?.nombre ?? 0, ordre.valeurs[1]?.nombre ?? 0);
    },
  ],
  ["T*", suivi => allerALaLigne(suivi, 0, -suivi.etat.interligne)],
  [
    "Tz",
    (suivi, ordre) => {
      suivi.etat.etirement = (ordre.valeurs[0]?.nombre ?? 100) / 100;
    },
  ],
  ["Tc", regler("entreLettres")],
  ["Tw", regler("entreMots")],
  ["TL", regler("interligne")],
  ["Ts", regler("decalage")],
  ["Tr", regler("mode")],
  ["w", regler("trait")],
  ["g", choisirEncre("remplissage")],
  ["rg", choisirEncre("remplissage")],
  ["k", choisirEncre("remplissage")],
  ["G", choisirEncre("contour")],
  ["RG", choisirEncre("contour")],
  ["K", choisirEncre("contour")],
  ["cs", choisirEspace("remplissage")],
  ["CS", choisirEspace("contour")],
  ["sc", choisirTeinte("remplissage")],
  ["scn", choisirTeinte("remplissage")],
  ["SC", choisirTeinte("contour")],
  ["SCN", choisirTeinte("contour")],
]);

export { SUR_PLACE, composer, deplacer, etatDeDepart, suiviDuFlux, allerALaLigne, CHANGEMENTS };
