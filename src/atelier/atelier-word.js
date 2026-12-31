/* Atelier, sortie Word : la fiche en document Word (.docx) fidèle à la page et modifiable dans Word.
   · chaque page de la fiche devient une page Word au même format (A5 ou A4), sans marge ;
   · les textes et les consignes sont des cadres posés au millimètre près, avec leur mise en forme (gras, italique,
     souligné, couleur, surlignage, taille, police, alignement, interligne, numéro) : ils s'écrivent dans Word ;
   · les tableaux sont de vrais tableaux Word, posés au même endroit, avec leurs largeurs, leurs hauteurs et leurs fonds ;
   · tout le reste (lignes Seyès, droites graduées, figures, dessins, images…) devient une image nette (300 points par
     pouce), posée à sa place exacte.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/ (temps, messages ; fichiers-word.js :
     enveloppe et téléchargement d'un .docx), texte-riche.js et
     atelier-couleurs.js.
   Données : aucune ; rend un fichier (Blob) que le navigateur enregistre.
   Accroches : ajoute ses membres à Atelier (declarerPartie).
   Pourquoi ainsi : un cadre de paragraphe (w:framePr) se pose à la page comme dans l'Atelier et reste du texte ordinaire
     dans Word ; les polices « Glacis Lecture » et « Marelle » sont nommées : sur un poste où elles ne sont pas installées,
     Word en prend une autre pour les textes (les images, elles, les gardent). */
import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { sansCaracteresInterdits } from "../coeur/caracteres-interdits.js";
import { paquetWord } from "../coeur/fichiers-word.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { el, esc } from "../coeur/page.js";
import { telechargerFichier } from "../coeur/telechargement.js";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const TWIPS_PAR_MM = 56.6929; // twips par millimètre
const EMU = 36000; // EMU par millimètre
const PIXELS_PAR_MM = 12; // pixels par millimètre dans les images (≈ 300 points par pouce)
/** @type {Record<string, string>} */
const POLICE = { lecture: "Glacis Lecture", cursive: "Marelle", capitales: "Glacis Lecture" };
/** @type {Record<string, string>} */
const ALIGNEMENTS_WORD = { centre: "center", droite: "right", justifie: "both" };
/* l'alignement d'une case de tableau, tel que Word l'écrit */
const ALIGNEMENTS_DES_CASES = new Map([
  ["center", "center"],
  ["right", "right"],
  ["left", "left"],
]);

const enTwips = (/** @type {number} */ millimetres) => Math.round(millimetres * TWIPS_PAR_MM);
/** Une couleur en six chiffres, comme Word l'écrit ; une couleur courte double les siens (« #f00 » : FF0000).
 *  @param {string | undefined} teinte */
function hex(teinte) {
  const chiffres = (TexteRiche.couleur(teinte) || COULEURS_ATELIER.encreNoire).replace("#", ""),
    entiers = chiffres.length < 5 ? chiffres.replace(/./g, "$&$&") : chiffres;
  return entiers.slice(0, 6).padEnd(6, "0");
}
const xml = (/** @type {string} */ texte) => esc(sansCaracteresInterdits(texte)).replace(/'/g, "&apos;");

/* les règles @font-face de la page (données intégrées) : reprises dans chaque image pour garder les polices */
/** @type {string | null} */
let policesCss = null;
/** Rassemble les polices de la page (pour les images des éléments). */
function polices() {
  if (policesCss !== null) return policesCss;
  policesCss = "";
  for (const feuille of document.styleSheets) {
    let regles = [];
    try {
      regles = [...feuille.cssRules];
    } catch {
      continue;
    }
    for (const regle of regles) if (regle instanceof CSSFontFaceRule) policesCss += regle.cssText;
  }
  return policesCss;
}

const PARTIE_SORTIE_WORD_DE_L_ATELIER = {
  /* un morceau de texte (w:r) avec sa forme ; k : la forme demandée (morceau, sinon tout le texte) */
  /** @returns {string} */
  wordRun(/** @type {string} */ texte, /** @type {import('./texte-riche.js').FormeDeTexte} */ forme) {
    const police = forme.police || "lecture",
      fam = POLICE[police] || POLICE.lecture,
      proprietes = [
        `<w:rFonts w:ascii="${fam}" w:hAnsi="${fam}" w:cs="${fam}"/>`,
        forme.gras ? "<w:b/>" : "",
        forme.italique ? "<w:i/>" : "",
        police === "capitales" ? "<w:caps/>" : "",
        forme.souligne ? '<w:u w:val="single"/>' : "",
        `<w:color w:val="${hex(forme.couleur)}"/>`,
        `<w:sz w:val="${Math.round((+(/** @type {number} */ (forme.taille)) || 12) * 2)}"/>`,
        forme.surlignage ? `<w:shd w:val="clear" w:color="auto" w:fill="${hex(forme.surlignage)}"/>` : "",
      ].join("");
    return String(texte)
      .split("\n")
      .map(
        (ligne, i) =>
          `<w:r><w:rPr>${proprietes}</w:rPr>${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${xml(ligne)}</w:t></w:r>`
      )
      .join("");
  },
  /* un texte ou une consigne : un cadre posé à la page, un paragraphe par ligne */
  /** @returns {string} */
  wordTexte(/** @type {ElementDeTexte} */ e) {
    const base = (/** @type {string} */ k) => TexteRiche.base(e, k),
      forme = (/** @type {import('./texte-riche.js').FormeDeTexte} */ morceau) =>
        Object.fromEntries(
          TexteRiche.CLES.map(cle => [cle, morceau[cle] ?? (cle === "surlignage" ? undefined : base(cle))])
        ),
      cadre = `<w:framePr w:w="${enTwips(e.w)}" w:hRule="auto" w:wrap="around" w:hAnchor="page" w:vAnchor="page" w:x="${enTwips(e.x)}" w:y="${enTwips(e.y)}"/>`,
      ligne = Math.round(240 * (+e.interligne || 1.25)),
      alignement = ALIGNEMENTS_WORD[/** @type {string} */ (e.alignement)]
        ? `<w:jc w:val="${ALIGNEMENTS_WORD[/** @type {string} */ (e.alignement)]}"/>`
        : "",
      pPr =
        `<w:pPr>${cadre}<w:spacing w:before="0" w:after="0" w:line="${ligne}" w:lineRule="auto"/>` +
        `${alignement}</w:pPr>`;
    /* les morceaux, coupés aux retours à la ligne : un paragraphe Word par ligne, dans le même cadre */
    const lignes = /** @type {import('./texte-riche.js').MorceauDeTexte[][]} */ ([[]]);
    for (const morceau of TexteRiche.morceaux(e)) {
      String(morceau.texte)
        .split("\n")
        .forEach((texte, i) => {
          if (i) lignes.push([]);
          if (texte) lignes[lignes.length - 1].push({ ...morceau, texte: texte });
        });
    }
    const numero = e.numero ? this.wordRun(`${+e.numero}. `, { ...forme({}), gras: true }) : "";
    return lignes
      .map(
        (ligne, i) =>
          `<w:p>${pPr}${i ? "" : numero}${ligne.map(morceau => this.wordRun(morceau.texte, forme(morceau))).join("")}</w:p>`
      )
      .join("");
  },
  /* un tableau : un tableau Word flottant, posé à la page */
  /** @returns {string} */
  wordTableau(/** @type {ElementDeSorte<"tableau">} */ e) {
    const x = Atelier.colonnesDuTableau(e),
      hauteurLigne = e.h / /** @type {number} */ (e.lignes),
      avecMots = Atelier.aMots(e),
      colonnes = x.slice(1).map((valeur, indice) => enTwips(valeur - x[indice]));
    let tableau =
      `<w:tbl><w:tblPr><w:tblpPr w:horzAnchor="page" w:vertAnchor="page" w:tblpX="${enTwips(e.x)}" w:tblpY="${enTwips(e.y)}"/>` +
      `<w:tblW w:w="${enTwips(e.w)}" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
      `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(bord => `<w:${bord} w:val="single" w:sz="8" w:color="111111"/>`).join("")}</w:tblBorders>` +
      `<w:tblCellMar><w:left w:w="57" w:type="dxa"/><w:right w:w="57" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
      `<w:tblGrid>${colonnes.map(largeurCol => `<w:gridCol w:w="${largeurCol}"/>`).join("")}</w:tblGrid>`;
    for (let rangee = 0; rangee < /** @type {number} */ (e.lignes); rangee++) {
      tableau += `<w:tr><w:trPr><w:trHeight w:val="${enTwips(hauteurLigne)}" w:hRule="exact"/></w:trPr>`;
      for (let k = 0; k < e.colonnes; k++) tableau += this.wordCase(e, rangee, k, colonnes[k], avecMots);
      tableau += "</w:tr>";
    }
    /* un paragraphe vide après un tableau flottant : Word l'exige pour poser le suivant */
    return (
      tableau +
      '</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>'
    );
  },
  /* une case du tableau : son fond, son alignement et ses mots, mis en forme comme ceux du tableau */
  /** @returns {string} */
  wordCase(
    /** @type {ElementDeSorte<"tableau">} */ e,
    /** @type {number} */ rangee,
    /** @type {number} */ k,
    /** @type {number} */ largeur,
    /** @type {boolean} */ avecMots
  ) {
    const estTitre = (e.entete && rangee === 0) || (e.titres1 && k === 0),
      fond = TexteRiche.couleur(e.fonds?.[rangee + "," + k]) || (estTitre ? COULEURS_ATELIER.fondDeTitre : ""),
      ombre = fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${hex(fond)}"/>` : "",
      alignement = ALIGNEMENTS_DES_CASES.get(Atelier.alignCase(e, rangee, k)) || "center",
      formeCase = this.wordFormeDeCase(e, estTitre, avecMots);
    return (
      `<w:tc><w:tcPr><w:tcW w:w="${largeur}" w:type="dxa"/>${ombre}<w:vAlign w:val="center"/>` +
      `</w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="${alignement}"/>` +
      `</w:pPr>${this.wordRun(/** @type {ElementDeSorte<"tableau">} */ (e).cases?.[rangee]?.[k] || "", formeCase)}</w:p></w:tc>`
    );
  },
  /* la mise en forme des mots d'une case : les titres en gras, les autres comme les mots du tableau */
  /** @returns {import('./texte-riche.js').FormeDeTexte} */
  wordFormeDeCase: (
    /** @type {ElementDeSorte<"tableau">} */ e,
    /** @type {boolean} */ estTitre,
    /** @type {boolean} */ avecMots
  ) => ({
    gras: estTitre || (avecMots && e.gras),
    italique: avecMots && e.italique,
    souligne: avecMots && e.souligne,
    couleur: avecMots ? e.couleur : "",
    taille: +e.taille || 12,
    police: (avecMots && e.police) || "lecture",
  }),
  /* un élément dessiné : son dessin en image PNG (polices et mise en forme des mots comprises) */
  /** @returns {Promise<Uint8Array>} */
  async wordImage(/** @type {ElementAtelier} */ e) {
    // l'élément est dessiné comme à l'écran, puis rangé dans une image PNG à la taille exacte en mm
    // un SVG est aussi du XML : un caractère refusé, collé dans un mot, empêcherait de le dessiner
    const html = sansCaracteresInterdits((Atelier.DESSIN[e.type] || Atelier.DESSIN.quadrillage)(e)).trim(),
      toile = el("canvas"),
      largeurPx = Math.max(1, Math.round(e.w * PIXELS_PAR_MM)),
      hauteurPx = Math.max(1, Math.round(e.h * PIXELS_PAR_MM));
    toile.width = largeurPx;
    toile.height = hauteurPx;
    let src;
    // une image posée est reprise telle quelle
    if (html.startsWith("<img")) {
      src = /** @type {ElementDeSorte<"image">} */ (e).src;
    } else {
      // autrement le dessin devient un SVG autonome : les styles de la page n'y entrent pas, on y glisse donc les polices et la mise en forme des mots
      const formeMots = Atelier.formeMots(e),
        style =
          `${polices()}text{font-family:"Glacis Lecture"}.atelierFormeGras ` +
          `text{font-weight:700}.atelierFormeItalique text{font-style:italic}.atelierFormeSouligne ` +
          `text{text-decoration:underline}.atelierFormeCouleur text{fill:var(--atC)}.atelierPoliceCursive ` +
          `text{font-family:"Marelle"}.atelierPoliceCapitales text{text-transform:uppercase}`;
      const corps = html.startsWith("<svg")
        ? html.replace(
            /^<svg([^>]*)>/,
            (/** @type {string} */ trouve, /** @type {string} */ attributs) =>
              `<svg${attributs.replace(/\s(width|height)="[^"]*"/g, "")} width="${largeurPx}" height="${hauteurPx}">`
          )
        : `<svg xmlns="http://www.w3.org/2000/svg" width="${largeurPx}" height="${hauteurPx}">` +
          `<foreignObject width="100%" height="100%">` +
          `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${e.w}mm;height:${e.h}mm;transform:scale(${PIXELS_PAR_MM / 3.7795});transform-origin:0 0">${html}</div></foreignObject></svg>`;
      // la feuille de style et la mise en forme des mots (gras, italique, couleur…) sont ajoutées dans le SVG
      const svgTxt = corps.replace(
        /^<svg([^>]*)>/,
        (/** @type {string} */ trouve, /** @type {string} */ attributs) =>
          `<svg${attributs.includes("xmlns=") ? attributs : attributs + ' xmlns="http://www.w3.org/2000/svg"'}>` +
          `<style>${style}</style><g class="${formeMots.classes.trim()}" style="${formeMots.style.replace(/^;/, "")}">`
      );
      src = URL.createObjectURL(new Blob([svgTxt.replace(/<\/svg>\s*$/, "</g></svg>")], { type: "image/svg+xml" }));
    }
    // l'image (posée ou SVG fabriqué) est chargée, dessinée sur la toile et exportée en PNG ; l'adresse temporaire du SVG est toujours libérée
    const image = new Image();
    image.src = src;
    try {
      await image.decode();
      const contexte = /** @type {CanvasRenderingContext2D} */ (toile.getContext("2d"));
      // image en noir et blanc : même filtre qu'à l'écran
      if (e.type === "image" && e.enNoirEtBlanc) contexte.filter = "grayscale(1) contrast(1.15)";
      contexte.drawImage(image, 0, 0, largeurPx, hauteurPx);
    } finally {
      if (src !== /** @type {ElementDeSorte<"image">} */ (e).src) URL.revokeObjectURL(src);
    }
    const blob = await new Promise(resoudre => toile.toBlob(resoudre, "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  },
  /* une image posée à la page (ancre flottante, devant le texte) */
  /** @returns {string} */
  wordAncre(
    /** @type {{ x: number, y: number, w: number, h: number }} */ e,
    /** @type {string} */ rid,
    /** @type {number} */ n
  ) {
    const largeurEmu = Math.round(e.w * EMU),
      hauteurEmu = Math.round(e.h * EMU);
    return (
      `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr><w:r>` +
      `<w:drawing>` +
      `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${n}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">` +
      `<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page">` +
      `<wp:posOffset>${Math.round(e.x * EMU)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page">` +
      `<wp:posOffset>${Math.round(e.y * EMU)}</wp:posOffset></wp:positionV>` +
      `<wp:extent cx="${largeurEmu}" cy="${hauteurEmu}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>` +
      `<wp:docPr id="${n}" name="Élément ${n}"/><wp:cNvGraphicFramePr/><a:graphic>` +
      `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr>` +
      `<pic:cNvPr id="${n}" name="image${n}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill>` +
      `<a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm>` +
      `<a:off x="0" y="0"/><a:ext cx="${largeurEmu}" cy="${hauteurEmu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/>` +
      `</a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`
    );
  },
  /* le document Word de la fiche (toutes ses pages) */
  /** @returns {Promise<Blob>} */
  async wordDocx() {
    const fmt = Atelier.F(),
      /** @type {Record<string, Uint8Array>} */
      images = {},
      rels = [];
    let corps = "",
      n = 0;
    for (const [i, page] of Atelier.doc.pages.entries()) {
      for (const element of page.elements) {
        if (Atelier.estTexte(element)) corps += Atelier.wordTexte(element);
        else if (element.type === "tableau") corps += Atelier.wordTableau(element);
        else {
          n++;
          const rid = "rIdI" + n;
          images[`word/media/image${n}.png`] = await Atelier.wordImage(element);
          rels.push(
            `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${n}.png"/>`
          );
          corps += Atelier.wordAncre(element, rid, n);
        }
      }
      /* une page Word par page de la fiche */
      if (i < Atelier.doc.pages.length - 1) corps += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    }
    const sect = `<w:sectPr><w:pgSz w:w="${enTwips(fmt.w)}" w:h="${enTwips(fmt.h)}"/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`,
      doc =
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<w:document xmlns:w="${WORD_NS}" ` +
        `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
        `xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ` +
        `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
        `xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
        `<w:body>${corps}${sect}</w:body></w:document>`,
      styles =
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${WORD_NS}">` +
        `<w:docDefaults><w:rPrDefault><w:rPr>` +
        `<w:rFonts w:ascii="Glacis Lecture" w:hAnsi="Glacis Lecture" w:cs="Glacis Lecture"/><w:sz w:val="24"/>` +
        `<w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0"/>` +
        `</w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal">` +
        `<w:name w:val="Normal"/></w:style></w:styles>`;
    return paquetWord({ documentXml: doc, stylesXml: styles, liensXml: rels.join(""), images });
  },
  /* le bouton Word de la barre : le fichier « <nom de la fiche>.docx » */
  /** @returns {Promise<Blob>} */
  async enregistrerWord() {
    if (Atelier.edition) Atelier.validerTexte();
    const blob = await Atelier.wordDocx(),
      nom = nomDeFichierSur(Atelier.doc.nom, "Fiche", " ");
    telechargerFichier(blob, nom + ".docx");
    toast(`« ${nom}.docx » enregistré : textes et tableaux se modifient dans Word.`);
    return blob;
  },
};
Atelier.declarerPartie(PARTIE_SORTIE_WORD_DE_L_ATELIER);
/** Les membres de la sortie Word (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_SORTIE_WORD_DE_L_ATELIER} MembresDeLaSortieWord */
