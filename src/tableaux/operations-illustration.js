/* Illustration des opérations : matériel de numération (cubes, barres, plaques, gros cubes) qui suit les étapes de
   l'addition et des deux soustractions posées (modèle fabriqué par tableaux/operations-posees.js).
   Couche : fonctions (tableaux/).
   Données : rien de lu ni d'écrit : un texte SVG rendu à partir du modèle d'une étape.
   Accroches : aucune.
   Pourquoi ainsi : un texte SVG plutôt que des éléments de la page, pour que l'écran (tableaux/operations.js) le remplace
     d'un coup à chaque étape et que les tests rapides le vérifient sans navigateur. La fonction
     anonyme qui enveloppait le module devient des fonctions du module ; svg() est coupé en mesures, en-têtes, une
     rangée de pièces par type d'opération, échanges et bas de la soustraction. */
import { esc } from "../coeur/page.js";

const NOMS_ILLUS = ["unités", "dizaines", "centaines", "milliers"];
const GAP = 14,
  LAB = 104,
  LARG = [104, 152, 250, 240]; // largeur des colonnes selon le rang
const TEINTES = {
  a: ["#cfe0fb", "#2f6fd6"],
  b: ["#c8ecd5", "#1d8a4b"],
  res: ["#e4d6fb", "#7048c2"],
  ret: ["#fbd0d0", "#d23b3b"],
  nouv: ["#ffe0bd", "#e0761e"],
  bas: ["#f1f3f5", "#5b6570"],
  off: ["#eceff3", "#a3abb4"],
};
/* Plaques et gros cubes se recouvrent : chacun est décalé vers la droite ET vers le bas, avec une ombre, pour que
   la pile se lise comme plusieurs pièces posées l'une sur l'autre (et non comme une seule pièce plus large). */
const PAS = [18, 14, 16, 17],
  DESC = [0, 0, 6, 6],
  RANGEE = [18, 100, 102, 98];
/* taille d'un groupe de n blocs du rang r */
const tailleGroupe = (rang, n) => {
  if (!n) return 0;
  if (rang === 0) return Math.ceil(n / 5) * 18;
  const pleines = Math.floor(n / 10),
    reste = n % 10;
  return pleines * (RANGEE[rang] + 9 * DESC[rang]) + (reste ? RANGEE[rang] + (reste - 1) * DESC[rang] : 0);
};
const ombrePiece = trace => `<path d="${trace}" fill="#1f2d55" opacity=".2" transform="translate(-3 3)"/>`;
/* un cube des unités */
const cubeUnite = (x, y, fill, contour, dash) =>
  `<rect x="${x}" y="${y}" width="14" height="14" rx="2" fill="${fill}" stroke="${contour}" stroke-width="1.6"${dash}/>`;
/* une barre de dix (ses dix cubes marqués, sauf en fantôme) */
function barreDeDix(x, y, fill, contour, dash, fantome) {
  let dessin = `<rect x="${x}" y="${y}" width="10" height="90" fill="${fill}" stroke="${contour}" stroke-width="1.6"${dash}/>`;
  if (!fantome)
    for (let k = 1; k < 10; k++)
      dessin +=
        `<line x1="${x}" x2="${x + 10}" y1="${y + k * 9}" y2="${y + k * 9}" ` +
        `stroke="${contour}" stroke-width=".6" opacity=".6"/>`;
  return dessin;
}
/* une plaque de cent, avec son ombre et son quadrillage (sauf en fantôme) */
function plaqueDeCent(x, y, fill, contour, dash, fantome) {
  let dessin =
    (fantome ? "" : ombrePiece(`M${x} ${y}h90v90h-90z`)) +
    `<rect x="${x}" y="${y}" width="90" height="90" fill="${fill}" stroke="${contour}" stroke-width="1.8"${dash}/>`;
  if (!fantome)
    for (let k = 1; k < 10; k++)
      dessin += `<path d="M${x + k * 9} ${y}v90M${x} ${y + k * 9}h90" stroke="${contour}" stroke-width=".5" opacity=".5"/>`;
  return dessin;
}
/* un gros cube de mille, en perspective (face, dessus, côté), avec son ombre (sauf en fantôme) */
function grosCube(x, y, fill, contour, dash, fantome) {
  const taille = 64,
    ecart = 16;
  return (
    (fantome
      ? ""
      : ombrePiece(`M${x} ${y + ecart}l${ecart} -${ecart}h${taille}v${taille}l-${ecart} ${ecart}h-${taille}z`)) +
    (`<path d="M${x} ${y + ecart}h${taille}v${taille}h-${taille}z" fill="${fill}" stroke="${contour}" stroke-width="1.8"${dash}/>` +
      `<path d="M${x} ${y + ecart}l${ecart} -${ecart}h${taille}l-${ecart} ${ecart}z" fill="${fill}" stroke="${contour}" ` +
      `stroke-width="1.5" opacity=".85"${dash}/>` +
      `<path d="M${x + taille} ${y + ecart}l${ecart} -${ecart}v${taille}l-${ecart} ${ecart}z" fill="${fill}" stroke="${contour}" ` +
      `stroke-width="1.5" opacity=".7"${dash}/>`)
  );
}
/* la pièce de chaque rang (au-delà des centaines : le gros cube) */
const PIECES_DES_RANGS = new Map([
  [0, cubeUnite],
  [1, barreDeDix],
  [2, plaqueDeCent],
]);
/* largeur et hauteur de la pièce de chaque rang (cube, barre, plaque, gros cube) */
const TAILLES_DES_PIECES = [
  [14, 14],
  [10, 90],
  [90, 90],
  [80, 80],
];
/* la croix rouge sur une pièce enlevée */
function croixSurLaPiece(rang, x, y) {
  const [w, h] = TAILLES_DES_PIECES[PIECES_DES_RANGS.has(rang) ? rang : 3];
  return (
    `<path d="M${x - 2} ${y - 2}L${x + w + 2} ${y + h + 2}M${x + w + 2} ${y - 2}L${x - 2} ${y + h + 2}" ` +
    `stroke="#d23b3b" stroke-width="${rang === 0 ? 2.2 : 3}" stroke-linecap="round"/>`
  );
}
/* une pièce pâlie (déjà enlevée) reste opaque dans une pile : un fond blanc empêche de voir celles du dessous au travers */
function fondDePiecePalie(rang, x, y, style) {
  if (!style.pale || style.fantome || rang < 2) return "";
  if (rang === 2) return `<rect x="${x}" y="${y}" width="90" height="90" fill="#fff"/>`;
  return `<path d="M${x} ${y + 16}l16 -16h64v64l-16 16h-64z" fill="#fff"/>`;
}
/** Dessine une pièce de numération (cube, barre, plaque) à la position donnée. */
function piece(rang, x, y, style) {
  const [teinte, contour] = TEINTES[style.nomTeinte] || TEINTES.a,
    dash = style.fantome ? ` stroke-dasharray="4 3"` : "",
    fill = style.fantome ? "none" : teinte,
    opacite = style.pale ? ` opacity=".45"` : "";
  let dessin = (PIECES_DES_RANGS.get(rang) || grosCube)(x, y, fill, contour, dash, style.fantome);
  if (style.barre) dessin += croixSurLaPiece(rang, x, y);
  return `${fondDePiecePalie(rang, x, y, style)}<g${opacite}>${dessin}</g>`;
}
/* n blocs du rang r, chacun avec son style (st(i)), dans une case de largeur CW */
function groupePieces(rang, n, departX, departY, style) {
  let dessin = "";
  for (let i = 0; i < n; i++) {
    let x, y;
    if (rang === 0) {
      x = departX + (i % 5) * 18;
      y = departY + Math.floor(i / 5) * 18;
    } else {
      const k = i % 10,
        rangee = Math.floor(i / 10);
      x = departX + k * PAS[rang];
      y = departY + rangee * (RANGEE[rang] + 9 * DESC[rang]) + k * DESC[rang];
    }
    dessin += piece(rang, x, y, style(i));
  }
  return dessin;
}
const flecheEchange = (x1, x2, y, texte) =>
  `<path d="M${x1} ${y}C${x1} ${y - 34} ${x2} ${y - 34} ${x2} ${y}" fill="none" stroke="#e0761e" stroke-width="3" marker-end="url(#illustrationFlecheMarque)"/>` +
  `<text x="${(x1 + x2) / 2}" y="${y - 30}" class="illustrationTexteFleche">${esc(texte)}</text>`;
/* rendu d'un état */
/* les rangées du dessin : les deux nombres et le résultat (addition), le nombre (dégroupement), en haut et en bas
   (compensation) */
function lignesDuModele(type) {
  if (type === "add")
    return [
      ["1er nombre", "a"],
      ["2e nombre", "b"],
      ["résultat", "res"],
    ];
  if (type === "cas") return [["le nombre", "n"]];
  return [
    ["en haut", "haut"],
    ["en bas (à enlever)", "bas"],
  ];
}
/* combien de pièces dans une colonne pour une rangée : le résultat compte la dizaine groupée, sinon la seule retenue */
function compteDeLaColonne(colonne, cle) {
  if (cle !== "res") return colonne[cle];
  if (colonne.res != null) return colonne.res + (colonne.ech ? 10 : 0);
  return colonne.ret || 0;
}
/* les mesures du dessin d'un état : colonnes (milliers à gauche), rangées et leur hauteur, cadre */
function mesuresIllus(modele) {
  const nombreCols = modele.colonnes.length,
    largeurCol = rang => LARG[rang];
  /** Position horizontale de la colonne d'un rang (les milliers sont à gauche). */
  const departCol = rang => {
    let x = LAB;
    for (let autre = nombreCols - 1; autre > rang; autre--) x += largeurCol(autre) + GAP;
    return x;
  }; // colonne du rang r (milliers à gauche)
  const hautEntete = modele.type === "cas" ? 80 : 44;
  const lignes = lignesDuModele(modele.type);

  const hLig = lignes.map(
    ([, cle]) =>
      Math.max(
        40,
        ...modele.colonnes.map(
          (colonne, rang) =>
            tailleGroupe(rang, compteDeLaColonne(colonne, cle) + (cle === "n" ? colonne.casse : 0)) +
            (cle === "res" && colonne.ech ? 14 : 0)
        )
      ) +
      26 +
      (modele.type === "comp" ? 24 : 0)
  );
  const hauteurTotale =
      hautEntete + 4 + hLig.reduce((total, hauteur) => total + hauteur, 0) + (modele.type === "cas" ? 40 : 10),
    largeurTotale = departCol(0) + largeurCol(0) + 6;
  return {
    R: nombreCols,
    LW: largeurCol,
    X: departCol,
    Y0: hautEntete,
    lignes,
    hLig,
    H: hauteurTotale,
    W: largeurTotale,
  };
}
/* en-têtes des colonnes, colonne active surlignée, séparations */
function entetesIllus(modele, { R: nombreCols, LW: largeurCol, X: departCol, H: hauteurTotale }) {
  let dessin = "";
  modele.colonnes.forEach((colonne, rang) => {
    if (colonne.actif)
      dessin += `<rect x="${departCol(rang) - 6}" y="4" width="${largeurCol(rang) + 6}" height="${hauteurTotale - 8}" rx="12" fill="#fff6c8"/>`;
    dessin += `<text x="${departCol(rang) + largeurCol(rang) / 2}" y="30" class="illustrationEntete">${NOMS_ILLUS[rang]}</text>`;
    if (rang < nombreCols - 1)
      dessin += `<line x1="${departCol(rang) - GAP / 2 - 3}" x2="${departCol(rang) - GAP / 2 - 3}" y1="10" y2="${hauteurTotale - 6}" class="ilSep"/>`;
  });
  return dessin;
}
/* où s'écrit « retenue », à droite de la pièce retenue */
function decalageDeLaRetenue(rang) {
  if (rang === 0) return 24;
  if (rang === 1) return 20;
  return 100;
}
/* les pièces d'une colonne de l'addition : un des deux nombres, ou le résultat (avec la dizaine groupée, la retenue) */
function piecesAddition(colonne, rang, cle, departX, departY, largeurCol) {
  if (cle !== "res") return groupePieces(rang, colonne[cle], departX, departY, () => ({ nomTeinte: cle }));
  if (colonne.res != null) {
    let dessin = groupePieces(rang, colonne.res + (colonne.ech ? 10 : 0), departX, departY, i =>
      i < colonne.res ? { nomTeinte: "res" } : { nomTeinte: "ret", fantome: true }
    );
    if (colonne.ech)
      dessin +=
        `<text x="${departX + largeurCol(rang) - 10}" ` +
        `y="${departY + tailleGroupe(rang, colonne.res + 10) + 16}" class="illustrationRegroupement" ` +
        `text-anchor="end">10 ${NOMS_ILLUS[rang]} groupées</text>`;
    return dessin;
  }
  if (colonne.ret)
    return (
      groupePieces(rang, 1, departX, departY, () => ({ nomTeinte: "ret" })) +
      `<text x="${departX + decalageDeLaRetenue(rang)}" y="${departY + 14}" class="illustrationRegroupement">retenue</text>`
    );
  return "";
}
/* les pièces d'une colonne de la soustraction par dégroupement : les nouvelles en orange, les cassées en fantôme,
   les enlevées barrées */
function piecesCassage(colonne, rang, departX, departY) {
  const n = colonne.n,
    garde = n - (colonne.fait ? colonne.enleve : 0),
    nouvDebut = n - colonne.nouv;
  // le style de la pièce i : cassée (fantôme), nouvelle ou d'origine, barrée si elle est enlevée
  const styleDePiece = i => {
    if (i >= n) return { nomTeinte: "off", fantome: true };
    return {
      nomTeinte: i >= nouvDebut ? "nouv" : "a",
      barre: colonne.fait && i >= garde,
      pale: colonne.fait && i >= garde,
    };
  };
  return groupePieces(rang, n + colonne.casse, departX, departY, styleDePiece);
}
/* les pièces d'une colonne de la soustraction par compensation : en haut (avec les 10 ajoutés), en bas (avec le 1) */
function piecesCompensation(colonne, rang, cle, departX, departY) {
  if (cle === "haut") {
    const n = colonne.haut,
      garde = n - (colonne.fait ? colonne.bas : 0),
      restant = n - colonne.plusH;
    return groupePieces(rang, n, departX, departY, i => ({
      nomTeinte: i >= restant ? "nouv" : "a",
      barre: colonne.fait && i >= garde,
      pale: colonne.fait && i >= garde,
    }));
  }
  const n = colonne.bas,
    restant = n - colonne.plusB;
  return groupePieces(rang, n, departX, departY, i => ({
    nomTeinte: i >= restant ? "nouv" : "bas",
    pale: colonne.fait,
  }));
}
/* le nom d'une rangée, à gauche ; ce qui est entre parenthèses va à la ligne */
function libelleDeRangee(lab, y) {
  const precision = lab.includes(" (")
    ? `<text x="6" y="${y + 46}" class="illustrationLibelle p">(${lab.split(" (")[1]}</text>`
    : "";
  return `<text x="6" y="${y + 26}" class="illustrationLibelle">${lab.split(" (")[0]}</text>${precision}`;
}
/* les rangées de pièces, une par nombre montré */
function rangeesIllus(modele, { LW: largeurCol, X: departCol, Y0: hautEntete, lignes, hLig, W: largeurTotale }) {
  let dessin = "",
    y = hautEntete;
  lignes.forEach(([lab, cle], indiceLigne) => {
    dessin += libelleDeRangee(lab, y);
    if (indiceLigne) dessin += `<line x1="8" x2="${largeurTotale - 6}" y1="${y - 6}" y2="${y - 6}" class="ilSep"/>`;
    modele.colonnes.forEach((colonne, rang) => {
      const departX = departCol(rang) + 4,
        departY = y + 12;
      if (modele.type === "add") dessin += piecesAddition(colonne, rang, cle, departX, departY, largeurCol);
      else if (modele.type === "cas") dessin += piecesCassage(colonne, rang, departX, departY);
      else dessin += piecesCompensation(colonne, rang, cle, departX, departY);
    });
    y += hLig[indiceLigne];
  });
  return dessin;
}
/* compensation : « + 10 » en haut de la colonne, « + 1 » en bas de la colonne à sa gauche */
function plusDixEtPlusUn(rang, nombreCols, largeurCol, departCol, hLig) {
  const plusDix =
    `<text x="${departCol(rang) + largeurCol(rang) - 4}" y="${44 + hLig[0] - 12}" ` +
    `class="illustrationPlusDix" text-anchor="end">+ 10</text>`;
  if (rang >= nombreCols - 1) return plusDix;
  return (
    plusDix +
    `<text x="${departCol(rang + 1) + largeurCol(rang + 1) - 4}" y="${44 + hLig[0] + hLig[1] - 12}" ` +
    `class="illustrationPlusDix" text-anchor="end">+ 1</text>`
  );
}
/* les échanges de l'étape : flèche de la dizaine groupée, du cassage, ou « + 10 » et « + 1 » de la compensation */
function echangesIllus(
  modele,
  { R: nombreCols, LW: largeurCol, X: departCol, Y0: hautEntete, hLig, H: hauteurTotale }
) {
  let dessin = "";
  modele.colonnes.forEach((colonne, rang) => {
    if (!colonne.ech) return;
    if (modele.type === "add" && rang < nombreCols - 1)
      dessin += flecheEchange(
        departCol(rang) + largeurCol(rang) / 2,
        departCol(rang + 1) + largeurCol(rang + 1) / 2,
        hauteurTotale - hLig[2] + 8,
        `10 ${NOMS_ILLUS[rang]} → 1 ${NOMS_ILLUS[rang + 1].replace(/s$/, "")}`
      );
    if (modele.type === "cas" && rang > 0)
      dessin += flecheEchange(
        departCol(rang) + largeurCol(rang) / 2,
        departCol(rang - 1) + largeurCol(rang - 1) / 2,
        hautEntete + 20,
        `1 ${NOMS_ILLUS[rang].replace(/s$/, "")} → 10 ${NOMS_ILLUS[rang - 1]}`
      );
    if (modele.type === "comp") dessin += plusDixEtPlusUn(rang, nombreCols, largeurCol, departCol, hLig);
  });
  return dessin;
}
/* sous la soustraction par dégroupement : ce qu'il faut enlever, puis ce qui reste */
function basCassageIllus(modele, { LW: largeurCol, X: departCol, H: hauteurTotale }) {
  let dessin = "";
  modele.colonnes.forEach((colonne, rang) => {
    const milieu = departCol(rang) + largeurCol(rang) / 2,
      reste = colonne.fait
        ? `<text x="${milieu}" y="${hauteurTotale - 6}" class="illustrationRetrait ok">reste ${colonne.n - colonne.enleve}</text>`
        : "";
    dessin +=
      `<text x="${milieu}" y="${hauteurTotale - 26}" ` +
      `class="illustrationRetrait">${colonne.fait ? `− ${colonne.enleve}` : `à enlever : ${colonne.bas}`}</text>${reste}`;
  });
  return dessin;
}
/** Le dessin d'un état du modèle (une étape de l'opération posée).
 *  @param {{type: "add"|"cas"|"comp", cols: object[]}} modele modèle de l'illustration (operations-posees.js)
 *  @returns {string} un élément SVG, en texte */
function dessinIllus(modele) {
  const mesures = mesuresIllus(modele);
  let dessin = entetesIllus(modele, mesures) + rangeesIllus(modele, mesures) + echangesIllus(modele, mesures);
  if (modele.type === "cas") dessin += basCassageIllus(modele, mesures);
  return (
    `<svg viewBox="0 0 ${mesures.W} ${mesures.H}" class="ilSvg"><defs>` +
    `<marker id="illustrationFlecheMarque" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">` +
    `<path d="M0 0L10 5L0 10z" fill="#e0761e"/></marker></defs>${dessin}</svg>`
  );
}

/** L'illustration des opérations posées : svg(m) dessine une étape. */
const Illus = { svg: dessinIllus };

export { Illus };
