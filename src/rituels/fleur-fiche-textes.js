/* RITUEL : LA FLEUR DES NOMBRES, petits morceaux de HTML de la fiche (une fraction, « avant · nombre · après ») et style de la
   fiche imprimée.
   Couche : fonctions (rituels/) : n'emploie que les couleurs des rituels ; rend du texte HTML ou CSS, ne touche pas la page.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : coupé de fleur-des-nombres.js, qui atteignait la limite de 400 lignes ; chaque morceau se lit seul. */
import { COULEURS_DE_LA_FLEUR, COULEURS_DES_FICHES } from "./rituels-couleurs.js";

/** Une fraction écrite à la verticale (numérateur au-dessus du trait, dénominateur dessous).
 *  @param {string | number} numerateur @param {string | number} denominateur */
const fractionDeLaFleur = (numerateur, denominateur) =>
  `<span class="fleurFraction"><b>${numerateur}</b><i></i><b>${denominateur}</b></span>`;

/** Le nombre choisi encadré par ses deux voisins : « avant · nombre · après ». @param {number} n */
const voisinsDuNombre = n => `<div class="fleurFicheTexte gros">${n ? n - 1 : "–"} · <b>${n}</b> · ${n + 1}</div>`;

/** Le style de la fiche imprimée de la fleur, ajouté au style commun des fiches. */
const STYLE_DE_LA_FICHE_FLEUR =
  `.fleurImprimee{position:relative;flex:1;min-height:0;aspect-ratio:1;align-self:center;max-width:100%}.fleurImprimee svg{position:absolute;inset:0;width:100%;height:100%}
      .petaleImprime{position:absolute;transform:translate(-50%,-50%);text-align:center;font-size:10pt}` +
  `.titreDuPetale{font-weight:700;font-size:9.5pt;color:${COULEURS_DE_LA_FLEUR.titreDePetale}}
      .page.pageDeuxFiches .petaleImprime{font-size:7pt}.page.pageDeuxFiches .titreDuPetale{font-size:7pt}.fleurFicheValeur{font-size:9pt;margin-top:1mm}` +
  `.fleurFicheValeur svg{width:100%;height:auto;max-height:18mm}.fleurFicheValeur img{max-height:7mm}
      .fleurFicheValeur .fleurTableau{border-collapse:collapse;margin:auto}` +
  `.fleurFicheValeur .fleurTableau td,.fleurFicheValeur .fleurTableau th{border:1px solid ${COULEURS_DES_FICHES.encre};padding:0 1.2mm;font-size:8pt}
      .fleurFraction{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1}
      .fleurFraction i{display:block;width:100%;height:1px;background:${COULEURS_DES_FICHES.encre};margin:.5mm 0}
      .fleurRepresentation svg{max-height:14mm;width:auto}
      .fleurMonnaie{display:flex;flex-wrap:wrap;justify-content:center;align-items:center}.fleurMonnaie img.b{height:6mm}.fleurMonnaie img.p{height:4mm;width:auto!important}`;

export { fractionDeLaFleur, voisinsDuNombre, STYLE_DE_LA_FICHE_FLEUR };
