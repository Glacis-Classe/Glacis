/* Outils à manipuler, tuiles : les quatre tuiles illustrées du menu Outils (Boîtes de 10, Balance des nombres, Triangle
   des opérations, Réglettes).
   Couche : fonctions (outils/). Emploie coeur/icones-illustrees.js et les couleurs de dessin ; employé par le menu Outils
     à travers les icônes déclarées.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipuler.js (fenêtre commune) pour tenir sous 400 lignes : des dessins, sans geste. */
import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";
import { declarerIconesIllustrees } from "../coeur/icones-illustrees.js";
import { COULEURS_CUISENAIRE } from "./couleurs-cuisenaire.js";
import { COULEURS_OUTILS } from "./outils-couleurs.js";

/** Le dégradé de fond de chaque tuile (haut, bas) et le contour de la réglette blanche. */
const COULEURS_TUILES_MANIPULER = Object.freeze({
  boitesHaut: "#3ec1b4",
  boitesBas: "#178a80",
  balanceHaut: "#ffb46b",
  balanceBas: "#ee7a2a",
  triangleHaut: "#ff7a6b",
  triangleBas: "#de4639",
  reglettesHaut: "#fff6e6",
  reglettesBas: "#efd7ae",
  contourDeLaBlanche: "#b9ad96",
});

/* tuiles illustrées du menu Outils (même gabarit que coeur/icones-illustrees.js : fond propre, dessin plein cadre) */
declarerIconesIllustrees({
  boitesDix: {
    fond: [COULEURS_TUILES_MANIPULER.boitesHaut, COULEURS_TUILES_MANIPULER.boitesBas],
    dessin:
      `<rect x="4" y="17" width="56" height="30" rx="4" fill="${COULEURS_OUTILS.encreDouce}"/>` +
      [0, 1]
        .map(ligne =>
          [0, 1, 2, 3, 4]
            .map(
              colonne =>
                `<rect x="${6.6 + colonne * 10.4 + (colonne > 2 ? 1.4 : 0) * 0}" y="${19.6 + ligne * 13.2}" width="9" height="11.6" rx="2" fill="${COULEURS_OUTILS.papier}"/>`
            )
            .join("")
        )
        .join("") +
      /** @type {[number, number, string][]} */ ([
        [0, 0, COULEURS_OUTILS.rougeVif],
        [1, 0, COULEURS_OUTILS.rougeVif],
        [2, 0, COULEURS_OUTILS.rougeVif],
        [3, 0, COULEURS_OUTILS.bleuVif],
        [0, 1, COULEURS_OUTILS.bleuVif],
      ])
        .map(
          ([colonne, ligne, teinte]) =>
            `<circle cx="${11.1 + colonne * 10.4}" cy="${25.4 + ligne * 13.2}" r="3.6" fill="${teinte}"/>`
        )
        .join(""),
  },
  balanceNb: {
    fond: [COULEURS_TUILES_MANIPULER.balanceHaut, COULEURS_TUILES_MANIPULER.balanceBas],
    dessin:
      `<rect x="20" y="51" width="24" height="4.6" rx="2.3" fill="${COULEURS_OUTILS.papier}"/><rect x="30.4" y="19" width="3.2" height="34" rx="1.4" fill="${COULEURS_OUTILS.papier}"/>` +
      `<rect x="5" y="16.5" width="54" height="5" rx="2.5" fill="${COULEURS_OUTILS.papier}"/><circle cx="32" cy="19" r="3" fill="${COULEURS_OUTILS.encreDouce}"/>` +
      [23.6, 18, 54.4]
        .map(
          abscisse =>
            `<path d="M${abscisse} 21.5v7" stroke="${COULEURS_OUTILS.papier}" stroke-width="1.6"/>` +
            `<rect x="${abscisse - 3.6}" y="28.5" width="7.2" height="9" rx="2" fill="${COULEURS_OUTILS.encreDouce}"/>`
        )
        .join("") +
      (`<text x="54.4" y="47" font-size="8" font-weight="700" text-anchor="middle" fill="${COULEURS_OUTILS.papier}">8</text>` +
        `<text x="21" y="47" font-size="8" font-weight="700" text-anchor="middle" fill="${COULEURS_OUTILS.papier}">3+5</text>`),
  },
  triangleOps: {
    fond: [COULEURS_TUILES_MANIPULER.triangleHaut, COULEURS_TUILES_MANIPULER.triangleBas],
    dessin:
      `<path d="M32 12 53 48H11Z" fill="${COULEURS_OUTILS.papier}" fill-opacity=".25" stroke="${COULEURS_OUTILS.papier}" stroke-width="3.6" stroke-linejoin="round"/>` +
      [
        [32, 12, COULEURS_COMMUNES.violet],
        [53, 48, COULEURS_COMMUNES.vert],
        [11, 48, COULEURS_OUTILS.orangeVif],
      ]
        .map(
          ([abscisse, ordonnee, teinte]) =>
            `<circle cx="${abscisse}" cy="${ordonnee}" r="7.6" fill="${COULEURS_OUTILS.papier}"/><circle cx="${abscisse}" cy="${ordonnee}" r="5.2" fill="${teinte}"/>`
        )
        .join("") +
      `<text x="32" y="42" font-size="11" font-weight="800" text-anchor="middle" fill="${COULEURS_OUTILS.papier}">+ =</text>`,
  },
  /* réglettes en escalier (1 blanche, 2 rouge, 3 vert clair, 4 rose, 5 jaune) sur un fond de bois clair */
  reglettes: {
    fond: [COULEURS_TUILES_MANIPULER.reglettesHaut, COULEURS_TUILES_MANIPULER.reglettesBas],
    dessin: /** @type {[number, string][]} */ ([
      [1, COULEURS_CUISENAIRE.blanche],
      [2, COULEURS_CUISENAIRE.rouge],
      [3, COULEURS_CUISENAIRE.vertClair],
      [4, COULEURS_CUISENAIRE.rose],
      [5, COULEURS_CUISENAIRE.jaune],
    ])
      .map(
        ([longueur, teinte], i) =>
          `<rect x="7" y="${9.5 + i * 9.4}" width="${longueur * 10}" height="8" rx="1.8" fill="${teinte}"${
            longueur === 1 ? ` stroke="${COULEURS_TUILES_MANIPULER.contourDeLaBlanche}" stroke-width="1"` : ""
          }/>`
      )
      .join(""),
  },
});
