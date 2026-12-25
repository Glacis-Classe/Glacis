/* Aperçu d'un document Word ou LibreOffice : le format de sa page, et son texte découpé en feuilles.
   Couche : fonctions (documents/). Emploie le socle (fichiers-word.js, fichiers-odt.js, page.js).
   Données : aucune.
   Accroches : aucune ; employé par la fenêtre des documents (fenetre-document.js) et par le tableau Lecture
     (tableaux/lecture-document-bureau.js).
   Pourquoi ainsi : seuls Word et LibreOffice calculent les vraies pages. L'aperçu suit les sauts notés dans le fichier
     (<i class="sautDePageWord">) quand il y en a ; sinon il remplit des feuilles, sans jamais couper un paragraphe ni un
     tableau. */
import { attributOdt, ODT_NS, ouvrirOdt } from "../coeur/fichiers-odt.js";
import { attributWord, enfantWord, ouvrirWord } from "../coeur/fichiers-word.js";
import { $ } from "../coeur/page.js";

/** Une page : ses dimensions et ses marges (haut, droite, bas, gauche), en pixels à l'échelle 1 (96 par pouce).
 *  @typedef {{largeur: number, hauteur: number, marges: number[]}} FormatDePage */

/** Une page A4 et des marges de 2 cm. @type {FormatDePage} */
const PAGE_A4 = Object.freeze({ largeur: 794, hauteur: 1123, marges: [76, 76, 76, 76] });
const COTES = ["top", "right", "bottom", "left"];
/** Combien de pixels dans une unité de LibreOffice. @type {ReadonlyMap<string, number>} */
const PIXELS_PAR_UNITE = new Map([
  ["cm", 96 / 2.54],
  ["mm", 96 / 25.4],
  ["in", 96],
  ["pt", 96 / 72],
]);

/** Un format de page plausible, ou celui d'une page A4 pour ce qui ne l'est pas.
 *  @param {?number} largeur @param {?number} hauteur @param {Array<?number>} marges @returns {FormatDePage} */
function formatPlausible(largeur, hauteur, marges) {
  if (!largeur || !hauteur || largeur < 200 || hauteur < 200 || largeur > 4000 || hauteur > 4000) return PAGE_A4;
  const bornee = /** @param {?number} marge @param {number} rang */ (marge, rang) =>
    marge === null ? PAGE_A4.marges[rang] : Math.min(Math.max(marge, 0), Math.min(largeur, hauteur) / 3);
  return { largeur, hauteur, marges: marges.map(bornee) };
}

/** Le format de page d'un document Word : celui de sa dernière partie. @param {ArrayBuffer} octets
 *  @returns {Promise<FormatDePage>} */
async function formatDePageWord(octets) {
  const section = enfantWord((await ouvrirWord(octets)).corps, "sectPr"),
    page = enfantWord(section, "pgSz"),
    marges = enfantWord(section, "pgMar");
  // Word compte en vingtièmes de point
  const pixels = /** @type {(noeud: Element | null | undefined, nom: string) => ?number} */ (
    (noeud, nom) => {
      const mesure = parseInt(attributWord(noeud, nom) ?? "", 10);
      return Number.isFinite(mesure) ? Math.abs(mesure) / 15 : null;
    }
  );
  return formatPlausible(
    pixels(page, "w"),
    pixels(page, "h"),
    COTES.map(cote => pixels(marges, cote))
  );
}

/** Le format de page d'un document LibreOffice : celui de sa première page modèle. @param {ArrayBuffer} octets
 *  @returns {Promise<FormatDePage>} */
async function formatDePageOdt(octets) {
  const { styles } = await ouvrirOdt(octets),
    modele = styles?.getElementsByTagNameNS(ODT_NS.style, "master-page")[0],
    nom = attributOdt(modele, "style", "page-layout-name"),
    page = [...(styles?.getElementsByTagNameNS(ODT_NS.style, "page-layout") ?? [])].find(
      forme => attributOdt(forme, "style", "name") === nom
    ),
    proprietes = page?.getElementsByTagNameNS(ODT_NS.style, "page-layout-properties")[0];
  /** Une longueur en pixels (« 21.001cm »), ou null. @param {string} propriete @returns {?number} */
  const pixels = propriete => {
    const trouve = /^([\d.]+)(cm|mm|in|pt)$/.exec(attributOdt(proprietes, "forme", propriete) ?? "");
    return trouve ? Number(trouve[1]) * Number(PIXELS_PAR_UNITE.get(trouve[2])) : null;
  };
  return formatPlausible(
    pixels("page-width"),
    pixels("page-height"),
    COTES.map(cote => pixels(`margin-${cote}`) ?? pixels("margin"))
  );
}

/** Range les blocs en suivant les sauts de page notés dans le document.
 *  @param {Element[]} blocs @param {() => HTMLElement} neuve */
function suivreLesSauts(blocs, neuve) {
  let courante = neuve();
  for (const bloc of blocs) {
    const sauts = [.../** @type {NodeListOf<HTMLElement>} */ (bloc.querySelectorAll(".sautDePageWord"))].map(
      saut => saut.dataset.typeSaut
    );
    if (sauts.some(type => type !== "force") && courante.childElementCount) courante = neuve();
    courante.append(bloc);
    if (sauts.includes("force")) courante = neuve();
  }
}

/** Range les blocs en remplissant des feuilles d'une hauteur donnée, d'après leur place mesurée à l'écran.
 *  @param {Element[]} blocs @param {() => HTMLElement} neuve @param {number} hauteurUtile */
function remplirLesFeuilles(blocs, neuve, hauteurUtile) {
  const places = blocs.map(bloc => bloc.getBoundingClientRect());
  let courante = neuve(),
    debut = places[0]?.top ?? 0;
  blocs.forEach((bloc, rang) => {
    if (courante.childElementCount && places[rang].bottom - debut > hauteurUtile) {
      courante = neuve();
      debut = places[rang].top;
    }
    courante.append(bloc);
  });
}

/** Remplace le texte d'un document, déjà dans la page, par des feuilles. Avec les sauts notés par Word (ou demandés), elles
 *  les suivent ; sinon elles se remplissent à la proportion de la page (A4 si rien n'est dit).
 *  @param {HTMLElement} source le texte @param {() => HTMLElement} fabriquer une feuille vide
 *  @param {number} [proportion] la hauteur d'une page pour une largeur de 1
 *  @returns {{feuilles: HTMLElement[], sauts: boolean}} sauts : vrai si le document en a */
function decouperEnFeuilles(source, fabriquer, proportion = 297 / 210) {
  /** @type {HTMLElement[]} */
  const feuilles = [];
  /** Une feuille de plus. */
  const neuve = () => {
    const feuille = fabriquer();
    feuilles.push(feuille);
    return feuille;
  };
  const blocs = [...source.children],
    sauts = Boolean($(".sautDePageWord", source)),
    { paddingTop, paddingBottom } = getComputedStyle(source),
    hauteurUtile = source.clientWidth * proportion - parseFloat(paddingTop) - parseFloat(paddingBottom);
  if (sauts) suivreLesSauts(blocs, neuve);
  else if (source.clientWidth) remplirLesFeuilles(blocs, neuve, hauteurUtile);
  else neuve().append(...blocs);
  const gardees = feuilles.filter((feuille, rang) => feuille.childElementCount || rang === 0);
  source.replaceWith(...gardees);
  return { feuilles: gardees, sauts };
}

export { formatDePageWord, formatDePageOdt, decouperEnFeuilles };
