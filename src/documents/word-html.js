/* Un document Word (.docx) affiché tel quel : titres, gras, italique, souligné, barré, couleurs, listes, tableaux, images.
   Couche : fonctions (documents/). Emploie le socle (lireZip, enfantsCorps, W_NS : coeur/xlsx-lecture.js ; esc).
   Données : aucune ; lit les octets du fichier qu'on lui donne et rend du HTML.
   Accroches : aucune. La fenêtre des documents (fenetre-document.js), la visualisation (journee/visualisation.js) et
     un scénario de test (tests/fichiers_pieges.py) appellent docxHtml.
   Pourquoi ainsi : le document peut venir d'un collègue : seules des valeurs sûres passent dans le HTML (couleur en
     hexadécimal, surlignage parmi les noms de Word, fusion en nombre entier, taille en nombre) ; le reste est ignoré.
     Les sauts de page sont gardés comme repères invisibles <i class="dxSaut" data-t> : « r » = saut noté par Word au
     dernier enregistrement, « a » = saut avant le paragraphe, « p » = saut de page forcé ; la fenêtre des documents s'en
     sert pour découper en pages (FenDoc.paginerWord). Restructuration : la lecture était une seule fonction de
     156 lignes dans journee/visualisation.js ; chaque partie du document (image, texte, paragraphe, tableau) a sa
     fonction, qui reçoit le fichier ouvert (W : le zip et les liens des images). */
import { esc } from "../coeur/page.js";
import { enfantsCorps, lireZip, W_NS } from "../coeur/xlsx-lecture.js";

const WORD_R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const WORD_SURLIGNAGE = {
  yellow: "#ffff00",
  green: "#00ff00",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  blue: "#0000ff",
  red: "#ff0000",
  darkBlue: "#000080",
  darkCyan: "#008080",
  darkGreen: "#008000",
  darkMagenta: "#800080",
  darkRed: "#800000",
  darkYellow: "#808000",
  darkGray: "#808080",
  lightGray: "#c0c0c0",
  black: "#000000",
  white: "#ffffff",
};
/* un attribut Word (w:val…) et le premier enfant d'un nom donné */
const wordAttr = (n, k) => (n ? (n.getAttributeNS(W_NS, k) ?? n.getAttribute("w:" + k)) : null),
  wordEnfant = (n, k) => (n ? [...n.children].find(enfant => enfant.localName === k) : null);

/** Le contenu d'un fichier en adresse « data: » (lue par le navigateur). @param {Blob} fichier @returns {Promise<string>} */
function adresseData(fichier) {
  return new Promise((reussite, echec) => {
    const lecteur = new FileReader();
    lecteur.onload = () => reussite(lecteur.result);
    lecteur.onerror = () => echec(lecteur.error);
    lecteur.readAsDataURL(fichier);
  });
}
/** L'image d'un dessin Word : retrouvée dans le fichier .docx, rendue en balise <img> (ou rien si elle manque). */
async function wordImage(contexte, dessin) {
  const blip = dessin.getElementsByTagNameNS("*", "blip")[0],
    id = blip && blip.getAttributeNS(WORD_R_NS, "embed"),
    cible = id && contexte.rels[id];
  if (!cible) return "";
  const octets = await contexte.zip.octets(("word/" + cible).replace(/word\/\.\.\//, ""));
  if (!octets) return "";
  const ext = dessin.getElementsByTagNameNS("*", "extent")[0],
    w = ext ? Math.round(+ext.getAttribute("cx") / 9525) : null;
  const type = /\.png$/i.test(cible)
    ? "image/png"
    : /\.gif$/i.test(cible)
      ? "image/gif"
      : /\.svg$/i.test(cible)
        ? "image/svg+xml"
        : "image/jpeg";
  // adresse « data: » et non « blob: » : une adresse blob: n'est jamais libérée tant que la page reste ouverte (fuite de
  // mémoire à chaque document Word affiché) ; une adresse data: disparaît avec l'image
  return `<img src="${await adresseData(new Blob([octets], { type }))}"${w > 0 && w < 1e5 ? ` style="width:${w}px;max-width:100%"` : ""} alt="">`;
}
/* la mise en forme d'un morceau de texte (w:rPr) : taille, couleur, surlignage, gras, italique, souligné, barré */
function wordMiseEnForme(proprietes, h) {
  const styles = [],
    taille = wordAttr(wordEnfant(proprietes, "sz"), "val"),
    colonne = wordAttr(wordEnfant(proprietes, "color"), "val"),
    surlignage = wordAttr(wordEnfant(proprietes, "highlight"), "val");
  if (+taille > 0 && +taille < 4000) styles.push(`font-size:${(+taille / 2 / 12).toFixed(2)}em`);
  if (/^[0-9a-f]{6}$/i.test(colonne || "")) styles.push(`color:#${colonne}`);
  if (Object.hasOwn(WORD_SURLIGNAGE, surlignage || "")) styles.push(`background:${WORD_SURLIGNAGE[surlignage]}`);
  const actif = k => {
    const e = wordEnfant(proprietes, k);
    return e && !["0", "false"].includes(wordAttr(e, "val"));
  };
  if (actif("b")) h = `<b>${h}</b>`;
  if (actif("i")) h = `<i>${h}</i>`;
  if (wordEnfant(proprietes, "u") && wordAttr(wordEnfant(proprietes, "u"), "val") !== "none") h = `<u>${h}</u>`;
  if (actif("strike")) h = `<s>${h}</s>`;
  return styles.length ? `<span style="${styles.join(";")}">${h}</span>` : h;
}
/* un morceau de texte (w:r) : texte, tabulations, sauts, images */
async function wordMorceau(contexte, morceau) {
  const proprietes = wordEnfant(morceau, "rPr");
  let h = "";
  for (const enfant of morceau.children) {
    const k = enfant.localName;
    if (k === "t") h += esc(enfant.textContent);
    else if (k === "tab") h += "&emsp;";
    else if (k === "br" && wordAttr(enfant, "type") === "page") h += '<i class="dxSaut" data-t="p"></i>';
    else if (k === "lastRenderedPageBreak") h += '<i class="dxSaut" data-t="r"></i>';
    else if (k === "br" || k === "cr") h += "<br>";
    else if (k === "drawing" || k === "pict" || k === "object") h += await wordImage(contexte, enfant);
  }
  if (!h || !proprietes) return h;
  return wordMiseEnForme(proprietes, h);
}
/** Le contenu d'un paragraphe : ses morceaux de texte, ses liens et ses champs. */
async function wordContenu(contexte, n) {
  let h = "";
  for (const enfant of n.children) {
    const k = enfant.localName;
    if (k === "r") h += await wordMorceau(contexte, enfant);
    else if (["hyperlink", "ins", "smartTag", "fldSimple", "sdtContent"].includes(k))
      h += await wordContenu(contexte, enfant);
    else if (k === "sdt") h += await wordContenu(contexte, wordEnfant(enfant, "sdtContent") || enfant);
  }
  return h;
}
/** Un paragraphe Word en HTML : titre, élément de liste ou paragraphe, avec son alignement. */
async function wordParagraphe(contexte, paragraphe) {
  const proprietesPar = wordEnfant(paragraphe, "pPr"),
    style = String(wordAttr(wordEnfant(proprietesPar, "pStyle"), "val") || ""),
    justification = wordAttr(wordEnfant(proprietesPar, "jc"), "val"),
    liste = wordEnfant(proprietesPar, "numPr");
  const h =
      (wordEnfant(proprietesPar, "pageBreakBefore") &&
      !["0", "false"].includes(wordAttr(wordEnfant(proprietesPar, "pageBreakBefore"), "val"))
        ? '<i class="dxSaut" data-t="a"></i>'
        : "") + (await wordContenu(contexte, paragraphe)),
    alignement =
      justification === "center"
        ? "center"
        : justification === "right" || justification === "end"
          ? "right"
          : justification === "both"
            ? "justify"
            : "";
  const niveau = /^(titre|heading)\s*1$|^title$|^titre$/i.test(style)
    ? 1
    : /^(titre|heading)\s*2$|^subtitle$/i.test(style)
      ? 2
      : /^(titre|heading)\s*[3-9]$/i.test(style)
        ? 3
        : 0;
  const tag = niveau ? "h" + niveau : liste ? "li" : "p";
  return `<${tag}${alignement ? ` style="text-align:${alignement}"` : ""}>${h || (tag === "p" ? "&nbsp;" : "")}</${tag}>`;
}
/** Un tableau Word en HTML : lignes, cellules et fusion de colonnes. */
async function wordTableau(contexte, tableau) {
  let h = "<table>";
  for (const ligne of tableau.children) {
    if (ligne.localName !== "tr") continue;
    h += "<tr>";
    for (const cellule of ligne.children) {
      if (cellule.localName !== "tc") continue;
      const span = parseInt(wordAttr(wordEnfant(wordEnfant(cellule, "tcPr"), "gridSpan"), "val"), 10);
      h += `<td${span > 1 && span <= 63 ? ` colspan="${span}"` : ""}>${await wordBloc(contexte, cellule)}</td>`;
    }
    h += "</tr>";
  }
  return h + "</table>";
}
/* le corps du document ou d'une case : paragraphes (les éléments de liste réunis dans <ul>) et tableaux */
async function wordBloc(contexte, n) {
  let h = "",
    dansListe = false;
  for (const enfant of enfantsCorps(n)) {
    const k = enfant.localName;
    if (k === "p") {
      const x = await wordParagraphe(contexte, enfant);
      if (x.startsWith("<li")) {
        if (!dansListe) {
          h += "<ul>";
          dansListe = true;
        }
      } else if (dansListe) {
        h += "</ul>";
        dansListe = false;
      }
      h += x;
    } else {
      if (dansListe) {
        h += "</ul>";
        dansListe = false;
      }
      if (k === "tbl") h += await wordTableau(contexte, enfant);
    }
  }
  return h + (dansListe ? "</ul>" : "");
}
/** Le HTML d'un document Word (titres, mise en forme, listes, tableaux, images ; repères des sauts de page).
 *  @param {ArrayBuffer} buf les octets du fichier .docx
 *  @returns {Promise<string>} le HTML (rejeté si le document est illisible) */
async function docxHtml(buf) {
  const zip = await lireZip(buf),
    xml = await zip.texte("word/document.xml");
  if (!xml) throw new Error("document Word illisible");
  const analyseur = new DOMParser();
  const doc = analyseur.parseFromString(xml, "application/xml"),
    body = doc.getElementsByTagNameNS(W_NS, "body")[0];
  const rels = {},
    relsX = await zip.texte("word/_rels/document.xml.rels");
  if (relsX)
    for (const relation of analyseur.parseFromString(relsX, "application/xml").getElementsByTagName("Relationship"))
      rels[relation.getAttribute("Id")] = relation.getAttribute("Target");
  return wordBloc({ zip, rels }, body);
}

export { docxHtml };
