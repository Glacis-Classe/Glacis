/* Résultats ↔ classeur Excel : l'écriture d'un .xlsx. Le classeur est fabriqué à la main (XML rangé dans un Zip) :
   feuilles, styles, cases avec les sigles réglés, lignes figées ; `ClasseurXlsx` (connu des autres dossiers sous le nom `Xlsx`, voir
   resultats-excel.js) sert aussi au modèle d'emploi du temps (journee/configuration-classe.js). Contient aussi `rxNorm` (retrouver un élève ou un titre de colonne sans
   accents ni casse), `melangeHex` (mélange de deux couleurs) et `colonneAppreciation`.
   Couche : fonctions (resultats/). Emploie le socle (Zip, coeur/zip.js) et la banque programme-cp.js.
   Données : aucune : fabrique les octets d'un classeur à partir des feuilles qu'on lui donne.
   Accroches : `ResultatsExcel` (resultats-excel.js) l'emploie pour écrire, et resultats-excel-lecture.js pour lire.
   Pourquoi ainsi : sorti de resultats-excel.js (plus de 700 lignes de code) : fabriquer un classeur est un métier à part. */
import { sansCaracteresInterdits } from "../coeur/caracteres-interdits.js";
import { esc } from "../coeur/page.js";
import { Zip } from "../coeur/zip.js";
import { nomDansLeClasseur, RES_DISC } from "./programme-cp.js";

/** Une case d'une feuille : vide, un nombre ou un texte, ou un objet avec son style. @typedef {string | number | null | undefined | {valeur: string | number, style?: number}} CaseXlsx */
/** Une feuille du classeur : son nom, ses lignes, les largeurs et hauteurs, les lignes et colonnes figées, la zone des codes ;
 *  `cachee` : le tableur ne montre pas son onglet.
 *  @typedef {{nom: string, lignes: CaseXlsx[][], largeurs?: number[], hauteurs?: Record<number, number>, figer?: number[], valeurs?: string,
 *    cachee?: boolean}} FeuilleXlsx */
/** Un code affiché dans les cases : son sigle (`s`), les couleurs du texte et du fond (hexadécimal sans #), et le code d'origine (`v`).
 *  @typedef {{sigle: string, texte: string, fond: string, code?: string}} CodeXlsx */

/** Ce que contient une colonne de la feuille Appréciations, d'après son titre : « g » (générale), la clé d'une
 *  discipline, ou null (colonne inconnue). */
function colonneAppreciation(/** @type {unknown} */ entete) {
  if (/g[ée]n[ée]rale/i.test(String(entete ?? ""))) return "g";
  return (
    RES_DISC.find(discipline => [nomDansLeClasseur(discipline), discipline.n].map(rxNorm).includes(rxNorm(entete)))
      ?.k || null
  );
}
const ENTETE_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ESPACE_CLASSEUR = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const ESPACE_RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const ESPACE_LIENS = "http://schemas.openxmlformats.org/package/2006/relationships";
const LIEN_CLASSEUR = `<Relationship Id="rId1" Type="${ESPACE_RELATIONS}/officeDocument" Target="xl/workbook.xml"/>`;
/** Les styles fixes du classeur : polices, fonds, bordures et les 7 formats de cases (titres, sigles, élèves…). */
const STYLES_DU_CLASSEUR = [
  '\n<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/>',
  '<name val="Calibri"/></font><font><sz val="8"/><color rgb="FF9AA3AD"/><name val="Calibri"/></font>',
  '<font><b/><sz val="14"/><color rgb="FF2F6FD6"/><name val="Calibri"/></font></fonts>',
  '\n<fills count="4"><fill><patternFill patternType="none"/></fill><fill>',
  '<patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid">',
  '<fgColor rgb="FFEEF1F5"/><bgColor indexed="64"/></patternFill></fill><fill>',
  '<patternFill patternType="solid"><fgColor rgb="FFF7F8FA"/><bgColor indexed="64"/></patternFill>',
  '</fill></fills>\n<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>',
  '<border><left style="thin"><color rgb="FFC9CFD6"/></left><right style="thin"><color rgb="FFC9CFD6"/>',
  '</right><top style="thin"><color rgb="FFC9CFD6"/></top><bottom style="thin"><color rgb="FFC9CFD6"/>',
  '</bottom><diagonal/></border></borders>\n<cellStyleXfs count="1">',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>\n<cellXfs count="7">',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  '\n<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">',
  '<alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
  '\n<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">',
  '<alignment horizontal="center"/></xf>',
  '\n<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">',
  '<alignment horizontal="center" vertical="center"/></xf>',
  '\n<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>',
  '\n<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">',
  '<alignment vertical="top" wrapText="1"/></xf>',
  '\n<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>',
  '\n<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>\n',
].join("");

/** La feuille des styles : les styles fixes, puis une couleur par code, dans le même ordre que les règles des cases.
 *  @param {{texte: string, fond: string}[]} codes les codes et leurs couleurs
 *  @returns {string} le XML de xl/styles.xml */
function stylesXml(codes) {
  const couleurs = codes
    .map(
      code =>
        `<dxf><font><b/><color rgb="FF${esc(code.texte)}"/></font><fill><patternFill><bgColor rgb="FF${code.fond}"/></patternFill></fill></dxf>`
    )
    .join("");
  return `${ENTETE_XML}<styleSheet xmlns="${ESPACE_CLASSEUR}">${STYLES_DU_CLASSEUR}<dxfs count="${codes.length}">${couleurs}</dxfs></styleSheet>`;
}

/** Fabrique un classeur .xlsx sans bibliothèque (feuilles, styles, couleurs conditionnelles, listes). `Xlsx.creer(feuilles, codes)` rend un Blob. */
const ClasseurXlsx = {
  /** Protège un texte pour l'écrire dans le XML du classeur (&, <, >, guillemets), sans les caractères que le XML refuse.
   *  @param {unknown} texte
   *  @returns {string}
   */
  x: texte =>
    sansCaracteresInterdits(texte)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
  /** Le nom de colonne d'une position (0 → « A », 26 → « AA »).
   *  @param {number} i
   *  @returns {string}
   */
  colonne(i) {
    let lettres = "";
    i++;
    while (i > 0) {
      const reste = (i - 1) % 26;
      lettres = String.fromCharCode(65 + reste) + lettres;
      i = Math.floor((i - 1) / 26);
    }
    return lettres;
  },
  /** @param {unknown} nom @returns {string} */
  nomFeuille: nom =>
    String(nom)
      .replace(/[\[\]:*?\/\\]/g, "-")
      .slice(0, 31),
  /* feuilles : [{nom, lignes:[[valeur ou {valeur, style}]], largeurs:[…], hauteurs:{ligne:pt}, figer:[lignes, colonnes], valeurs:"B3:K30"}] */
  /* codes affichés dans les cases (sigles) et leurs couleurs : [{s, texte, fond}] dans l'ordre A, PA, NA, D, Abs */
  codes: [
    ["A", "1D7A43", "DFF3E6"],
    ["PA", "9A5B00", "FFF1D6"],
    ["NA", "B42318", "FDE3E3"],
    ["D", "1F4FA3", "DDE9FB"],
    ["Abs", "5A6470", "ECEFF3"],
  ].map(([sigle, texte, fond]) => ({ sigle, texte, fond })),
  /** Fabrique le classeur : une feuille XML par feuille, les styles, puis l'ensemble zippé en fichier .xlsx.
   *  @param {FeuilleXlsx[]} feuilles
   *  @param {CodeXlsx[]} [codes]
   *  @returns {Blob}
   */
  creer(feuilles, codes) {
    const codesChoisis = codes ?? this.codes;
    /** @type {Record<string, string>} */
    const fichiers = {
      "[Content_Types].xml": this.typesXml(feuilles),
      "_rels/.rels": `${ENTETE_XML}<Relationships xmlns="${ESPACE_LIENS}">${LIEN_CLASSEUR}</Relationships>`,
      "xl/workbook.xml": this.classeurXml(feuilles),
      "xl/_rels/workbook.xml.rels": this.liensDuClasseurXml(feuilles),
      "xl/styles.xml": stylesXml(codesChoisis),
    };
    feuilles.forEach(
      (feuille, i) => (fichiers[`xl/worksheets/sheet${i + 1}.xml`] = this.feuilleXml(feuille, codesChoisis))
    );
    return new Blob([Zip.creer(fichiers)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  },
  /** Le XML d'une feuille : volets figés, largeurs des colonnes, cases, couleurs des codes et liste des codes permis.
   *  @param {FeuilleXlsx} feuille
   *  @param {CodeXlsx[]} codes
   *  @returns {string}
   */
  feuilleXml(feuille, codes) {
    const lignes = feuille.lignes.map((ligne, numeroLigne) => this.ligneXml(feuille, ligne, numeroLigne)).join("");
    const colonnes = feuille.largeurs?.length
      ? `<cols>${feuille.largeurs.map((largeur, j) => `<col min="${j + 1}" max="${j + 1}" width="${largeur}" customWidth="1"/>`).join("")}</cols>`
      : "";
    const codesXml = feuille.valeurs ? this.codesDesCasesXml(feuille.valeurs, codes) : "";
    const mise =
      `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>` +
      `<pageSetup orientation="landscape" paperSize="9"/>`;
    return (
      `${ENTETE_XML}<worksheet xmlns="${ESPACE_CLASSEUR}" xmlns:r="${ESPACE_RELATIONS}">${this.vueFigeeXml(feuille)}` +
      `<sheetFormatPr defaultRowHeight="15"/>${colonnes}<sheetData>${lignes}</sheetData>${codesXml}${mise}</worksheet>`
    );
  },
  /** Une ligne de la feuille, avec sa hauteur si elle est réglée.
   *  @param {FeuilleXlsx} feuille
   *  @param {CaseXlsx[]} ligne
   *  @param {number} numeroLigne
   *  @returns {string}
   */
  ligneXml(feuille, ligne, numeroLigne) {
    const hauteur = feuille.hauteurs?.[numeroLigne];
    const cases = ligne.map((cellule, j) => this.caseXml(cellule, this.colonne(j) + (numeroLigne + 1))).join("");
    return `<row r="${numeroLigne + 1}"${hauteur ? ` ht="${hauteur}" customHeight="1"` : ""}>${cases}</row>`;
  },
  /** Une case : un nombre, une case vide mais mise en forme, ou un texte ; rien pour une case vide.
   *  @param {CaseXlsx} cellule
   *  @param {string} ref
   *  @returns {string}
   */
  caseXml(cellule, ref) {
    if (cellule == null || cellule === "") return "";
    const contenu = typeof cellule === "object" ? cellule : { valeur: cellule },
      style = contenu.style ? ` s="${contenu.style}"` : "";
    if (typeof contenu.valeur === "number") return `<c r="${ref}"${style}><v>${contenu.valeur}</v></c>`;
    if (contenu.valeur === "") return `<c r="${ref}"${style}/>`;
    return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${this.x(contenu.valeur)}</t></is></c>`;
  },
  /** Les lignes et colonnes figées en haut et à gauche de la feuille (rien si aucune).
   *  @param {FeuilleXlsx} feuille
   *  @returns {string}
   */
  vueFigeeXml(feuille) {
    const [lignesFigees, colonnesFigees] = feuille.figer || [0, 0];
    if (!lignesFigees && !colonnesFigees) return "";
    let volet = "topRight";
    if (lignesFigees && colonnesFigees) volet = "bottomRight";
    else if (lignesFigees) volet = "bottomLeft";
    const decoupe =
      (colonnesFigees ? ` xSplit="${colonnesFigees}"` : "") + (lignesFigees ? ` ySplit="${lignesFigees}"` : "");
    const pane = `<pane${decoupe} topLeftCell="${this.colonne(colonnesFigees)}${lignesFigees + 1}" activePane="${volet}" state="frozen"/>`;
    return `<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>`;
  },
  /** Les couleurs de chaque code dans la zone des valeurs, et la liste des codes permis (avec le message d'erreur).
   *  @param {string} zoneValeurs
   *  @param {CodeXlsx[]} codes
   *  @returns {string}
   */
  codesDesCasesXml(zoneValeurs, codes) {
    const regle = (/** @type {CodeXlsx} */ code, /** @type {number} */ i) =>
      `<cfRule type="cellIs" dxfId="${i}" priority="${i + 1}" operator="equal"><formula>"${this.x(code.sigle.replace(/"/g, '""'))}"</formula></cfRule>`;
    const permis = this.x(codes.map(code => code.sigle.replace(/[",]/g, "")).join(","));
    const validation =
      `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Glacis" error="Codes possibles : ` +
      `${this.x(codes.map(code => code.sigle).join(", "))}" sqref="${zoneValeurs}"><formula1>"${permis}"</formula1></dataValidation>`;
    return (
      `<conditionalFormatting sqref="${zoneValeurs}">${codes.map(regle).join("")}</conditionalFormatting>` +
      `<dataValidations count="1">${validation}</dataValidations>`
    );
  },
  /** La liste des parties du paquet .xlsx et de leur type.
   *  @param {FeuilleXlsx[]} feuilles
   *  @returns {string}
   */
  typesXml(feuilles) {
    const type = (/** @type {string} */ partie) =>
      `application/vnd.openxmlformats-officedocument.spreadsheetml.${partie}+xml`;
    const parDefaut =
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>`;
    const parties =
      `<Override PartName="/xl/workbook.xml" ContentType="${type("sheet.main")}"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${type("styles")}"/>` +
      feuilles
        .map(
          (feuille, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type("worksheet")}"/>`
        )
        .join("");
    return `${ENTETE_XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${parDefaut}${parties}</Types>`;
  },
  /** Le classeur : la liste de ses feuilles.
   *  @param {FeuilleXlsx[]} feuilles
   *  @returns {string}
   */
  classeurXml(feuilles) {
    const liste = feuilles
      .map((feuille, i) => {
        const etat = feuille.cachee ? ' state="hidden"' : "";
        return `<sheet name="${this.x(feuille.nom)}" sheetId="${i + 1}"${etat} r:id="rId${i + 1}"/>`;
      })
      .join("");
    return (
      `${ENTETE_XML}<workbook xmlns="${ESPACE_CLASSEUR}" xmlns:r="${ESPACE_RELATIONS}">` +
      `<bookViews><workbookView/></bookViews><sheets>${liste}</sheets></workbook>`
    );
  },
  /** Les liens du classeur vers chaque feuille, puis vers les styles.
   *  @param {FeuilleXlsx[]} feuilles
   *  @returns {string}
   */
  liensDuClasseurXml(feuilles) {
    const lien = (/** @type {number} */ id, /** @type {string} */ type, /** @type {string} */ cible) =>
      `<Relationship Id="rId${id}" Type="${ESPACE_RELATIONS}/${type}" Target="${cible}"/>`;
    const liens =
      feuilles.map((feuille, i) => lien(i + 1, "worksheet", `worksheets/sheet${i + 1}.xml`)).join("") +
      lien(feuilles.length + 1, "styles", "styles.xml");
    return `${ENTETE_XML}<Relationships xmlns="${ESPACE_LIENS}">${liens}</Relationships>`;
  },
};

/** mélange de deux couleurs (#rrggbb), t = part de la première */
const melangeHex = (/** @type {string} */ couleurA, /** @type {string} */ couleurB, /** @type {number} */ part) => {
  const composantes = (/** @type {string} */ h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = composantes(couleurA),
    y = composantes(couleurB);
  return x
    .map((composante, i) =>
      Math.round(composante * part + y[i] * (1 - part))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")
    .toUpperCase();
};
/** Le texte sans accents, sans casse ni espaces en trop : pour retrouver un élève ou un titre de colonne. */
const rxNorm = (/** @type {unknown} */ texte) =>
  String(texte ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ");

export { colonneAppreciation, ClasseurXlsx, melangeHex, rxNorm };
