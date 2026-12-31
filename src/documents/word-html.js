/* Un document Word (.docx) affiché tel quel : titres, gras, italique, souligné, barré, couleurs, listes, tableaux, images.
   Couche : fonctions (documents/). Emploie le socle (ouvrirWord, liensWord, attributWord, enfantWord, enfantsCorps :
     coeur/fichiers-word.js ; esc).
   Données : aucune ; lit les octets du fichier qu'on lui donne et rend du HTML.
   Accroches : aucune. La fenêtre des documents (fenetre-document.js), la visualisation (journee/visualisation.js) et
     un scénario de test (tests/fichiers_pieges.py) appellent docxHtml.
   Pourquoi ainsi : le document peut venir d'un collègue : seules des valeurs sûres passent dans le HTML (couleur en
     hexadécimal, surlignage parmi les noms de Word, fusion en nombre entier, taille en nombre) ; le reste est ignoré.
     Les sauts de page sont gardés comme repères invisibles <i class="sautDePageWord" data-type-saut> : « enregistre » = saut noté par Word au
     dernier enregistrement, « avant » = saut avant le paragraphe, « force » = saut de page forcé ; la fenêtre des documents s'en
     sert pour découper en pages (feuilles-word.js). Chaque paragraphe porte son rang dans le document
     (data-paragraphe) : le coloriage des syllabes désigne ainsi ceux qu'il laisse comme ils sont. Restructuration : la lecture était une seule fonction de
     156 lignes dans journee/visualisation.js ; chaque partie du document (image, texte, paragraphe, tableau) a sa
     fonction, qui reçoit le fichier ouvert (W : le zip et les liens des images). */
import {
  attributWord,
  couleurDuFondWord,
  enfantsCorps,
  enfantWord,
  liensWord,
  ouvrirWord,
  tousLesParagraphesWord,
} from "../coeur/fichiers-word.js";
import { esc } from "../coeur/page.js";
import { estFondSombre } from "../lecture/encre-sombre.js";
import { formeDeLaZone } from "../lecture/word-formes.js";
import { lireLeTheme } from "../lecture/word-theme.js";

const WORD_R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
/** @type {Readonly<Record<string, string>>} les noms de surlignage de Word et leur couleur */
const WORD_SURLIGNAGE = Object.freeze({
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
});

/** Le contenu d'un fichier en adresse « data: » (lue par le navigateur). @param {Blob} fichier @returns {Promise<string>} */
function adresseData(fichier) {
  return new Promise((reussite, echec) => {
    const lecteur = new FileReader();
    lecteur.onload = () => reussite(/** @type {string} */ (lecteur.result));
    lecteur.onerror = () => echec(lecteur.error);
    lecteur.readAsDataURL(fichier);
  });
}
/** Une image rangée dans un document, en adresse « data: » ; son nom dit sa sorte (JPEG si rien n'est reconnu).
 *  @param {Uint8Array} octets @param {string} nom @returns {Promise<string>} */
function adresseDeLImage(octets, nom) {
  let type = "image/jpeg";
  if (/\.png$/i.test(nom)) type = "image/png";
  else if (/\.gif$/i.test(nom)) type = "image/gif";
  else if (/\.svg$/i.test(nom)) type = "image/svg+xml";
  return adresseData(new Blob([/** @type {BlobPart} */ (octets)], { type }));
}
/** Le fichier Word ouvert : son archive, les adresses des images (identifiant de lien -> chemin dans l'archive) et le rang
 *  de chaque paragraphe, les couleurs du thème. @typedef {{ zip: import("../coeur/xlsx-lecture.js").ArchiveZip,
 *    rels: Object<string, string>, rangs: Map<Element, number>, theme: import("../lecture/word-theme.js").ThemeWord }} ContexteWord */

/** Le fond d'un paragraphe, d'une case ou d'un texte (w:shd), en CSS, ou rien. Un fond plein ou une trame serrée
 *  est noire le plus souvent, et Word y écrit en blanc sans le dire : foncés, l'aperçu les laisse de côté. @param {Element | null | undefined} proprietes */
function wordFond(proprietes) {
  const sorte = attributWord(enfantWord(proprietes, "shd"), "val") ?? "",
    couleur = couleurDuFondWord(proprietes),
    laisse = /^(?:solid|pct[5-9]\d)$/.test(sorte) && estFondSombre(couleur ?? "");
  return couleur && !laisse ? `background:#${couleur}` : "";
}

/** L'image d'un dessin Word : retrouvée dans le fichier .docx, rendue en balise <img> (ou rien si elle manque).
 *  @param {ContexteWord} contexte @param {Element} dessin @returns {Promise<string>} */
async function wordImage(contexte, dessin) {
  // l'image d'une zone de texte s'affiche avec elle (wordZonesDeTexte)
  const blip = [...dessin.getElementsByTagNameNS("*", "blip")].find(image => {
      const zone = image.closest("txbxContent");
      return !zone || !dessin.contains(zone);
    }),
    id = blip && blip.getAttributeNS(WORD_R_NS, "embed"),
    cible = id && contexte.rels[id];
  if (!cible) return "";
  const octets = await contexte.zip.octets(("word/" + cible).replace(/word\/\.\.\//, ""));
  if (!octets) return "";
  const etendue = dessin.getElementsByTagNameNS("*", "extent")[0],
    largeurEnPixels = etendue ? Math.round(Number(etendue.getAttribute("cx")) / 9525) : 0;
  const largeur =
    largeurEnPixels > 0 && largeurEnPixels < 1e5 ? ` style="width:${largeurEnPixels}px;max-width:100%"` : "";
  // adresse « data: » et non « blob: » : une adresse blob: n'est jamais libérée tant que la page reste ouverte (fuite de
  // mémoire à chaque document Word affiché) ; une adresse data: disparaît avec l'image
  return `<img src="${await adresseDeLImage(octets, cible)}"${largeur} alt="">`;
}
/** Les propriétés d'un texte de Word qui se rendent par une balise : son nom, le début et la fin en HTML. */
const ALLURES_WORD = [
  ["b", "<b>", "</b>"],
  ["i", "<i>", "</i>"],
  ["outline", '<span class="lettresCreuses">', "</span>"],
];
/** Vrai si une propriété est présente et pas désactivée (« 0 » ou « false »). @param {Element} proprietes
 *  @param {string} nom */
function proprieteActive(proprietes, nom) {
  const propriete = enfantWord(proprietes, nom);
  return !!propriete && !["0", "false"].includes(attributWord(propriete, "val") ?? "");
}
/** Le style d'un morceau de texte, en CSS : taille, couleur, surlignage ou fond. @param {Element} proprietes w:rPr
 *  @returns {string[]} */
function wordStyles(proprietes) {
  const styles = [],
    taille = Number(attributWord(enfantWord(proprietes, "sz"), "val")),
    couleur = attributWord(enfantWord(proprietes, "color"), "val") ?? "",
    couleurEcrite = /^[0-9a-f]{6}$/i.test(couleur),
    surlignage = attributWord(enfantWord(proprietes, "highlight"), "val") ?? "";
  if (taille > 0 && taille < 4000) styles.push(`font-size:${(taille / 2 / 12).toFixed(2)}em`);
  if (couleurEcrite) styles.push(`color:#${couleur}`);
  if (Object.hasOwn(WORD_SURLIGNAGE, surlignage)) styles.push(`background:${WORD_SURLIGNAGE[surlignage]}`);
  // sans couleur écrite, Word passe au blanc sur un fond foncé : l'aperçu ne le sait pas, et laisse ce fond de côté
  else if (couleurEcrite) styles.push(wordFond(proprietes));
  if (enfantWord(proprietes, "b") && !proprieteActive(proprietes, "b")) styles.push("font-weight:normal"); // un titre
  return styles.filter(Boolean);
}
/** La mise en forme d'un morceau de texte (w:rPr) : son style, puis gras, italique, creux, souligné, barré.
 *  @param {Element} proprietes @param {string} texteHtml le texte déjà en HTML @returns {string} */
function wordMiseEnForme(proprietes, texteHtml) {
  const styles = wordStyles(proprietes);
  let contenuHtml = texteHtml;
  for (const [nomPropriete, debutHtml, finHtml] of ALLURES_WORD)
    if (proprieteActive(proprietes, nomPropriete)) contenuHtml = debutHtml + contenuHtml + finHtml;
  if (enfantWord(proprietes, "u") && attributWord(enfantWord(proprietes, "u"), "val") !== "none")
    contenuHtml = `<u>${contenuHtml}</u>`;
  if (proprieteActive(proprietes, "strike")) contenuHtml = `<s>${contenuHtml}</s>`;
  return styles.length ? `<span style="${styles.join(";")}">${contenuHtml}</span>` : contenuHtml;
}
/** Un morceau de texte (w:r) : texte, tabulations, sauts, images. @param {ContexteWord} contexte @param {Element} morceau
 *  @returns {Promise<string>} */
async function wordMorceau(contexte, morceau) {
  const proprietes = enfantWord(morceau, "rPr");
  let contenuHtml = "";
  for (const enfant of morceau.children) {
    const nomLocal = enfant.localName;
    if (nomLocal === "t") contenuHtml += esc(enfant.textContent);
    else if (nomLocal === "tab") contenuHtml += "&emsp;";
    else if (nomLocal === "br" && attributWord(enfant, "type") === "page")
      contenuHtml += '<i class="sautDePageWord" data-type-saut="force"></i>';
    else if (nomLocal === "lastRenderedPageBreak")
      contenuHtml += '<i class="sautDePageWord" data-type-saut="enregistre"></i>';
    else if (nomLocal === "br" || nomLocal === "cr") contenuHtml += "<br>";
    else if (["drawing", "pict", "object"].includes(nomLocal)) contenuHtml += await wordImage(contexte, enfant);
    else if (nomLocal === "AlternateContent") contenuHtml += await wordImage(contexte, enfant.children[0] ?? enfant);
  }
  if (!contenuHtml || !proprietes) return contenuHtml;
  return wordMiseEnForme(proprietes, contenuHtml);
}
/** Le contenu d'un paragraphe : ses morceaux de texte, ses liens et ses champs.
 *  @param {ContexteWord} contexte @param {Element} noeud @returns {Promise<string>} */
async function wordContenu(contexte, noeud) {
  let contenuHtml = "";
  for (const enfant of noeud.children) {
    const nomLocal = enfant.localName;
    if (nomLocal === "r") contenuHtml += await wordMorceau(contexte, enfant);
    else if (["hyperlink", "ins", "smartTag", "fldSimple", "sdtContent"].includes(nomLocal))
      contenuHtml += await wordContenu(contexte, enfant);
    else if (nomLocal === "sdt") contenuHtml += await wordContenu(contexte, enfantWord(enfant, "sdtContent") || enfant);
  }
  return contenuHtml;
}
/** L'alignement d'un paragraphe (w:jc) en CSS : centré, à droite, justifié, ou rien (à gauche).
 *  @param {string | null | undefined} justification @returns {string} */
function wordAlignement(justification) {
  if (justification === "center") return "center";
  if (justification === "right" || justification === "end") return "right";
  return justification === "both" ? "justify" : "";
}
/** Le niveau de titre d'un style de paragraphe (« Titre 1 », « Heading 2 », « Subtitle »…), 0 pour un paragraphe.
 *  @param {string} style @returns {number} */
function wordNiveauDeTitre(style) {
  if (/^(titre|heading)\s*1$|^title$|^titre$/i.test(style)) return 1;
  if (/^(titre|heading)\s*2$|^subtitle$/i.test(style)) return 2;
  return /^(titre|heading)\s*[3-9]$/i.test(style) ? 3 : 0;
}
/** Un paragraphe Word en HTML : titre, élément de liste ou paragraphe, avec son alignement.
 *  @param {ContexteWord} contexte @param {Element} paragraphe @returns {Promise<string>} */
async function wordParagraphe(contexte, paragraphe) {
  const proprietesPar = enfantWord(paragraphe, "pPr"),
    style = String(attributWord(enfantWord(proprietesPar, "pStyle"), "val") || ""),
    justification = attributWord(enfantWord(proprietesPar, "jc"), "val"),
    liste = enfantWord(proprietesPar, "numPr");
  // un saut de page demandé avant le paragraphe (w:pageBreakBefore)
  const sautAvant = enfantWord(proprietesPar, "pageBreakBefore");
  const saut =
    sautAvant && !["0", "false"].includes(attributWord(sautAvant, "val") ?? "")
      ? '<i class="sautDePageWord" data-type-saut="avant"></i>'
      : "";
  const contenuHtml = saut + (await wordContenu(contexte, paragraphe)),
    alignement = wordAlignement(justification);
  const niveau = wordNiveauDeTitre(style);
  let balise = liste ? "li" : "p";
  if (niveau) balise = "h" + niveau;
  const vide = balise === "p" ? "&nbsp;" : "",
    styles = [alignement && `text-align:${alignement}`, wordFond(proprietesPar)].filter(Boolean).join(";"),
    attributs = `${styles && ` style="${styles}"`} data-paragraphe="${contexte.rangs.get(paragraphe)}"`;
  return `<${balise}${attributs}>${contenuHtml || vide}</${balise}>${await wordZonesDeTexte(contexte, paragraphe)}`;
}
/** Les zones de texte posées dans un paragraphe, à la suite de lui : le HTML refuse un paragraphe dans un autre. La copie
 *  écrite pour les anciens Word est sautée. Sur un fond foncé, la forme écrit en clair sans que le texte le dise : l'aperçu,
 *  qui l'écrirait en noir, laisse ce fond de côté. @param {ContexteWord} contexte @param {Element} paragraphe
 *  @returns {Promise<string>} */
async function wordZonesDeTexte(contexte, paragraphe) {
  let zonesHtml = "";
  for (const zone of paragraphe.getElementsByTagNameNS("*", "txbxContent")) {
    const parents = [];
    for (let parent = zone.parentElement; parent && parent !== paragraphe; parent = parent.parentElement)
      parents.push(parent.localName);
    if (parents.includes("Fallback") || parents.includes("txbxContent")) continue;
    const { fond } = formeDeLaZone(zone, contexte.theme),
      style = fond && !estFondSombre(fond) ? ` style="background:#${fond}"` : "";
    zonesHtml += `<div class="zoneDeTexteWord"${style}>${await wordBloc(contexte, zone)}</div>`;
  }
  return zonesHtml;
}
/** Un tableau Word en HTML : lignes, cellules et fusion de colonnes.
 *  @param {ContexteWord} contexte @param {Element} tableau @returns {Promise<string>} */
async function wordTableau(contexte, tableau) {
  let tableauHtml = "<table>";
  for (const ligne of tableau.children) {
    if (ligne.localName !== "tr") continue;
    tableauHtml += "<tr>";
    for (const cellule of ligne.children) {
      if (cellule.localName !== "tc") continue;
      const fusion = parseInt(attributWord(enfantWord(enfantWord(cellule, "tcPr"), "gridSpan"), "val") ?? "", 10);
      const colonnesFusionnees = fusion > 1 && fusion <= 63 ? ` colspan="${fusion}"` : "";
      const fond = wordFond(enfantWord(cellule, "tcPr"));
      tableauHtml += `<td${colonnesFusionnees}${fond && ` style="${fond}"`}>${await wordBloc(contexte, cellule)}</td>`;
    }
    tableauHtml += "</tr>";
  }
  return tableauHtml + "</table>";
}
/** Le corps du document ou d'une case : paragraphes (les éléments de liste réunis dans <ul>) et tableaux.
 *  @param {ContexteWord} contexte @param {Element} noeud @returns {Promise<string>} */
async function wordBloc(contexte, noeud) {
  let blocHtml = "",
    dansListe = false;
  for (const enfant of enfantsCorps(noeud)) {
    const nomLocal = enfant.localName;
    if (nomLocal === "p") {
      const paragrapheHtml = await wordParagraphe(contexte, enfant);
      if (paragrapheHtml.startsWith("<li")) {
        if (!dansListe) {
          blocHtml += "<ul>";
          dansListe = true;
        }
      } else if (dansListe) {
        blocHtml += "</ul>";
        dansListe = false;
      }
      blocHtml += paragrapheHtml;
    } else {
      if (dansListe) {
        blocHtml += "</ul>";
        dansListe = false;
      }
      if (nomLocal === "tbl") blocHtml += await wordTableau(contexte, enfant);
    }
  }
  return blocHtml + (dansListe ? "</ul>" : "");
}
/** Le HTML d'un document Word (titres, mise en forme, listes, tableaux, images ; repères des sauts de page).
 *  @param {ArrayBuffer} octets les octets du fichier .docx
 *  @returns {Promise<string>} le HTML (rejeté si le document est illisible) */
async function docxHtml(octets) {
  const { zip, corps } = await ouvrirWord(octets);
  const rangs = new Map(tousLesParagraphesWord(corps).map((paragraphe, rang) => [paragraphe, rang]));
  return wordBloc({ zip, rels: await liensWord(zip), rangs, theme: await lireLeTheme(zip) }, corps);
}

export { adresseDeLImage, docxHtml };
