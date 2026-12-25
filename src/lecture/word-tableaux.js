/* Word, les tableaux mis en forme : ce que le style d'un tableau dit d'une case (ligne d'en-tête, première colonne, une
   ligne sur deux…), pour connaître l'encre et le fond de ses lettres.
   Couche : fonctions (lecture/). Emploie coeur/fichiers-word.js.
   Données : aucune.
   Accroches : aucune ; employé par word-encres.js.
   Pourquoi ainsi : dans un tableau de la galerie de Word, l'en-tête blanc sur fond foncé n'est écrit nulle part dans la
     case : il vient du style du tableau, selon la place de la case et les options cochées (tblLook). */
import { attributWord, enfantWord } from "../coeur/fichiers-word.js";

/** Les options d'un style de tableau, et leur place dans le nombre où les anciens Word les écrivent.
 *  @type {Array<[string, number]>} */
const OPTIONS_DU_TABLEAU = [
  ["firstRow", 0x20],
  ["lastRow", 0x40],
  ["firstColumn", 0x80],
  ["lastColumn", 0x100],
  ["noHBand", 0x200],
  ["noVBand", 0x400],
];

/** Le parent le plus proche qui porte ce nom. @param {?Element} noeud @param {string} nomLocal @returns {?Element} */
function parentWord(noeud, nomLocal) {
  let parent = noeud?.parentElement ?? null;
  while (parent && parent.localName !== nomLocal) parent = parent.parentElement;
  return parent;
}

/** Les options cochées d'un tableau. @param {?Element | undefined} proprietes w:tblPr @returns {Set<string>} */
function optionsDuTableau(proprietes) {
  const choix = enfantWord(proprietes, "tblLook"),
    nombre = parseInt(attributWord(choix, "val") ?? "0", 16);
  return new Set(
    OPTIONS_DU_TABLEAU.filter(([option, place]) => {
      const ecrite = attributWord(choix, option);
      return ecrite === null ? nombre & place : ["1", "true", "on"].includes(ecrite);
    }).map(([option]) => option)
  );
}

/** Les cases d'une ligne, ou les lignes d'un tableau, même rangées dans un contrôle de contenu.
 *  @param {Element} parent @param {string} nomLocal @param {string} limite nom du parent où chaque élément doit être */
const rangeesWord = (parent, nomLocal, limite) =>
  [...parent.getElementsByTagNameNS(parent.namespaceURI, nomLocal)].filter(
    element => parentWord(element, limite) === parent
  );

/** Les mises en forme du style qui s'appliquent à une case, de la plus forte à la plus faible.
 *  @param {Element} tableau @param {Element} ligne @param {Element} laCase @param {Set<string>} options
 *  @returns {string[]} noms des w:tblStylePr */
function regionsDeLaCase(tableau, ligne, laCase, options) {
  const lignes = rangeesWord(tableau, "tr", "tbl"),
    cases = rangeesWord(ligne, "tc", "tr"),
    rangLigne = lignes.indexOf(ligne),
    rangCase = cases.indexOf(laCase),
    enTete = options.has("firstRow"),
    aGauche = options.has("firstColumn"),
    haut = enTete && rangLigne === 0,
    bas = options.has("lastRow") && rangLigne === lignes.length - 1,
    gauche = aGauche && rangCase === 0,
    droite = options.has("lastColumn") && rangCase === cases.length - 1,
    bande = /** @param {number} rang */ rang => (rang % 2 ? "band2" : "band1");
  /** @type {Array<[boolean, string]>} */
  const regions = [
    [haut && gauche, "nwCell"],
    [haut && droite, "neCell"],
    [bas && gauche, "swCell"],
    [bas && droite, "seCell"],
    [haut, "firstRow"],
    [bas, "lastRow"],
    [gauche, "firstCol"],
    [droite, "lastCol"],
    [!options.has("noHBand"), bande(rangLigne - Number(enTete)) + "Horz"],
    [!options.has("noVBand"), bande(rangCase - Number(aGauche)) + "Vert"],
  ];
  return regions.filter(([active]) => active).map(([, nom]) => nom);
}

/** Ce que le style du tableau donne à une case : des nœuds qui portent w:rPr, w:tcPr ou w:tblPr, du plus fort au plus
 *  faible (une région l'emporte sur le tableau entier). @param {Element} laCase
 *  @param {(identifiant: ?string) => Element[]} chaineDuStyle un style, suivi de ceux dont il part @returns {Element[]} */
function stylesDeLaCase(laCase, chaineDuStyle) {
  const ligne = parentWord(laCase, "tr"),
    tableau = parentWord(ligne, "tbl"),
    proprietes = enfantWord(tableau, "tblPr"),
    chaine = chaineDuStyle(attributWord(enfantWord(proprietes, "tblStyle"), "val"));
  if (!ligne || !tableau || !chaine.length) return [];
  const regions = regionsDeLaCase(tableau, ligne, laCase, optionsDuTableau(proprietes)).flatMap(region =>
    chaine.flatMap(style =>
      [...style.children].filter(noeud => noeud.localName === "tblStylePr" && attributWord(noeud, "type") === region)
    )
  );
  return [...regions, ...chaine];
}

export { parentWord, stylesDeLaCase };
