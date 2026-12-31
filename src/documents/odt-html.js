/* Un document LibreOffice (.odt) affiché : titres, gras, italique, creux, souligné, barré, couleurs, listes, tableaux, cadres,
   images.
   Couche : fonctions (documents/). Emploie le socle (fichiers-odt.js, html) et word-html.js (adresseDeLImage).
   Données : aucune ; lit les octets du fichier qu'on lui donne et rend du HTML.
   Accroches : aucune.
   Pourquoi ainsi : l'aperçu est approximatif, comme celui d'un document Word : LibreOffice seul calcule les vraies pages.
     Il rend les mêmes balises et les mêmes repères de saut de page que docxHtml. Le document peut venir d'un collègue :
     seules des valeurs reconnues (couleur, taille, largeur, fusion) passent dans le HTML. Chaque texte porte à lui seul
     toute sa mise en forme : des tailles emboîtées se multiplieraient. */
import {
  attributOdt,
  enfantOdt,
  ODT_NS,
  ouvrirOdt,
  proprieteOdt,
  stylesOdt,
  tousLesParagraphesOdt,
} from "../coeur/fichiers-odt.js";
import { html } from "../coeur/page.js";
import { adresseDeLImage } from "./word-html.js";

/** @typedef {import("../coeur/fichiers-odt.js").EspaceOdt} EspaceOdt */
/** La mise en forme d'un texte ; taille en points. @typedef {{taille: number, couleur: string, fond: string, gras: boolean,
 *  maigre: boolean, italique: boolean, souligne: boolean, barre: boolean, creux: boolean, exposant: string}} AllureOdt */
// maigre : vrai pour un passage que son style a sorti du gras, dans un titre par exemple
/** Ce qu'il faut pour afficher un document : ses styles, ses images déjà lues (chemin -> adresse « data: ») et le rang de
 *  chaque paragraphe. @typedef {{chaineDe: import("../coeur/fichiers-odt.js").ChaineOdt, images: Map<string, string>,
 *    rangs: Map<Element, number>}} ContexteOdt */

const COULEUR_ECRITE = /^#[0-9a-f]{6}$/i,
  IMAGE_AFFICHABLE = /\.(?:png|jpe?g|gif|svg)$/i;
const TAILLE_ORDINAIRE = 12;
/** Ce qui se traverse sans rien ajouter : un passage, un groupe, une partie du document. */
const ENVELOPPES_ODT = "span a meta ruby ruby-base section index-body g index-title".split(" ");
/** Ce qui ne s'affiche pas dans le texte. */
const SANS_AFFICHAGE_ODT = "ruby-text annotation tracked-changes sequence-decls variable-decls forms title desc".split(
  " "
);
/** @type {AllureOdt} */
const ALLURE_ORDINAIRE = {
  taille: TAILLE_ORDINAIRE,
  couleur: "",
  fond: "",
  gras: false,
  maigre: false,
  italique: false,
  souligne: false,
  barre: false,
  creux: false,
  exposant: "",
};

/** Une couleur reconnue, ou « ». @param {?string} couleur */
const couleurReconnue = couleur => (COULEUR_ECRITE.test(couleur ?? "") ? String(couleur) : "");

/** Un repère de saut de page, comme dans un document Word. @param {"enregistre" | "avant" | "force"} sorte */
const repereDeSautHtml = sorte => html`<i class="sautDePageWord" data-type-saut="${sorte}"></i>`;

/** Une mise en forme une fois ces styles appliqués par-dessus. @param {AllureOdt} autour @param {Element[]} chaine
 *  @returns {AllureOdt} */
function allureAvecStyle(autour, chaine) {
  const lire = /** @type {(espace: EspaceOdt, nom: string) => ?string} */ (
      (espace, nom) => proprieteOdt(chaine, "text-properties", espace, nom)
    ),
    /** Vrai ou faux si le style en parle, sinon comme autour. @type {(valeur: ?string, vrai: RegExp, autour: boolean) => boolean} */
    choisir = (valeur, vrai, sinon) => (valeur === null ? sinon : vrai.test(valeur)),
    taille = /^([\d.]+)(pt|%)$/.exec(lire("forme", "font-size") ?? ""),
    position = lire("style", "text-position");
  const gras = choisir(lire("forme", "font-weight"), /^(?:bold|[6-9]00)$/, autour.gras);
  const fond = lire("forme", "background-color");
  let points = autour.taille;
  if (taille) points = taille[2] === "%" ? (points * Number(taille[1])) / 100 : Number(taille[1]);
  return {
    taille: points > 0 && points < 2000 ? points : autour.taille,
    couleur: couleurReconnue(lire("forme", "color")) || autour.couleur,
    fond: fond === "transparent" ? "" : couleurReconnue(fond) || autour.fond,
    gras,
    maigre: !gras && (autour.gras || autour.maigre),
    italique: choisir(lire("forme", "font-style"), /^(?:italic|oblique)$/, autour.italique),
    souligne: choisir(lire("style", "text-underline-style"), /^(?!none)/, autour.souligne),
    barre: choisir(lire("style", "text-line-through-style"), /^(?!none)/, autour.barre),
    creux: choisir(lire("style", "text-outline"), /^true$/, autour.creux),
    exposant: position === null ? autour.exposant : (/^(super|sub)/.exec(position)?.[1] ?? ""),
  };
}

/** Un texte avec sa mise en forme. @param {string} texte @param {AllureOdt} allure @param {number} tailleAutour
 *  @returns {MorceauHtml} */
function texteOdtHtml(texte, allure, tailleAutour) {
  const styles = [
    allure.taille !== tailleAutour && `font-size:${(allure.taille / tailleAutour).toFixed(2)}em`,
    allure.couleur && `color:${allure.couleur}`,
    allure.fond && `background:${allure.fond}`,
    allure.maigre && "font-weight:normal",
    allure.exposant && `vertical-align:${allure.exposant}`,
  ].filter(Boolean);
  let morceauHtml = html`${texte}`;
  if (allure.gras) morceauHtml = html`<b>${morceauHtml}</b>`;
  if (allure.italique) morceauHtml = html`<i>${morceauHtml}</i>`;
  if (allure.creux) morceauHtml = html`<span class="lettresCreuses">${morceauHtml}</span>`;
  if (allure.souligne) morceauHtml = html`<u>${morceauHtml}</u>`;
  if (allure.barre) morceauHtml = html`<s>${morceauHtml}</s>`;
  return styles.length ? html`<span style="${styles.join(";")}">${morceauHtml}</span>` : morceauHtml;
}

/** Un cadre : sa première image affichable, ou le texte qu'il contient.
 *  @param {ContexteOdt} contexte @param {Element} cadre @returns {MorceauHtml | MorceauHtml[]} */
function cadreHtml(contexte, cadre) {
  const largeur = /^[\d.]{1,8}(?:cm|mm|in|pt)$/.exec(attributOdt(cadre, "trace", "width") ?? "")?.[0] ?? "auto";
  for (const image of cadre.children) {
    const adresse = contexte.images.get(cheminDeLImage(image));
    if (adresse) return html`<img src="${adresse}" style="width:${largeur};max-width:100%" alt="">`;
  }
  return blocsHtml(contexte, enfantOdt(cadre, "text-box") ?? cadre);
}

/** Le chemin d'une image dans le fichier, ou « ». @param {Element} image draw:image */
const cheminDeLImage = image => (attributOdt(image, "lien", "href") ?? "").replace(/^\.\//, "");

/** Un signe du paragraphe qui n'est ni un texte ni un passage : espaces, retour à la ligne, appel de note… ; null si
 *  c'est autre chose. @param {Element} noeud @returns {?MorceauHtml} */
function signeOdtHtml(noeud) {
  if (noeud.localName === "s") {
    // le nombre d'espaces vient du fichier : un nombre impossible (« -5 ») ne doit pas empêcher de lire le reste
    const combien = Number(attributOdt(noeud, "texte", "c") ?? 1) || 1;
    return html`${"\u00a0".repeat(Math.max(1, Math.min(combien, 500)))}`;
  }
  if (noeud.localName === "tab") return html`&emsp;`;
  if (noeud.localName === "line-break") return html`<br>`;
  if (noeud.localName === "soft-page-break") return repereDeSautHtml("enregistre");
  if (noeud.localName === "note") return html`<sup>${enfantOdt(noeud, "note-citation")?.textContent}</sup>`;
  return null;
}

/** Le contenu d'un paragraphe : ses textes, ses passages, ses images. @param {ContexteOdt} contexte
 *  @param {Element} parent @param {AllureOdt} allure @param {number} tailleAutour @returns {MorceauHtml[]} */
function contenuOdtHtml(contexte, parent, allure, tailleAutour) {
  return [...parent.childNodes].flatMap(noeud => {
    if (noeud instanceof Text) return [texteOdtHtml(noeud.data, allure, tailleAutour)];
    if (!(noeud instanceof Element) || SANS_AFFICHAGE_ODT.includes(noeud.localName)) return [];
    if (noeud.namespaceURI === ODT_NS.dessin) return cadreHtml(contexte, noeud);
    const signe = signeOdtHtml(noeud);
    if (signe) return [signe];
    const style = ENVELOPPES_ODT.includes(noeud.localName) ? attributOdt(noeud, "texte", "style-name") : null,
      dedans = style ? allureAvecStyle(allure, contexte.chaineDe("text", style)) : allure;
    return contenuOdtHtml(contexte, noeud, dedans, tailleAutour);
  });
}

/** L'alignement et le fond d'un paragraphe, en CSS. @param {Element[]} chaine */
function styleDuParagraphe(chaine) {
  const cote = proprieteOdt(chaine, "paragraph-properties", "forme", "text-align") ?? "",
    fond = couleurReconnue(proprieteOdt(chaine, "paragraph-properties", "forme", "background-color")),
    alignement = ["center", "right", "end", "justify"].includes(cote) ? cote : "start";
  return `text-align:${alignement}${fond && `;background:${fond}`}`;
}

/** Un paragraphe ou un titre. Un cadre peut contenir d'autres paragraphes : il devient alors une boîte ordinaire.
 *  @param {ContexteOdt} contexte @param {Element} paragraphe @returns {MorceauHtml} */
function paragrapheOdtHtml(contexte, paragraphe) {
  const chaine = contexte.chaineDe("paragraph", attributOdt(paragraphe, "texte", "style-name")),
    allure = allureAvecStyle(ALLURE_ORDINAIRE, chaine),
    titre = paragraphe.localName === "h",
    niveau = Number(attributOdt(paragraphe, "texte", "outline-level") ?? 1),
    // un titre a déjà sa taille dans la page : seuls les passages plus grands ou plus petits que lui la changent
    morceaux = contenuOdtHtml(contexte, paragraphe, allure, titre ? allure.taille : TAILLE_ORDINAIRE),
    contenuHtml = morceaux.length ? morceaux : html`&nbsp;`,
    style = styleDuParagraphe(chaine),
    saut =
      proprieteOdt(chaine, "paragraph-properties", "forme", "break-before") === "page" && repereDeSautHtml("avant"),
    attributs = html`style="${style}" data-paragraphe="${contexte.rangs.get(paragraphe)}"`;
  if (titre && niveau <= 1) return html`<h1 ${attributs}>${saut}${contenuHtml}</h1>`;
  if (titre && niveau === 2) return html`<h2 ${attributs}>${saut}${contenuHtml}</h2>`;
  if (titre) return html`<h3 ${attributs}>${saut}${contenuHtml}</h3>`;
  if (enfantDeCadre(paragraphe)) return html`<div ${attributs}>${saut}${contenuHtml}</div>`;
  return html`<p ${attributs}>${saut}${contenuHtml}</p>`;
}

/** Vrai si un paragraphe contient une zone de texte (le HTML refuse un paragraphe dans un autre).
 *  @param {Element} paragraphe */
const enfantDeCadre = paragraphe =>
  [...paragraphe.getElementsByTagNameNS(ODT_NS.texte, "*")].some(
    ({ localName }) => localName === "p" || localName === "h"
  );

/** Une liste, à puces ou numérotée. @param {ContexteOdt} contexte @param {Element} liste @returns {MorceauHtml} */
function listeOdtHtml(contexte, liste) {
  const [style] = contexte.chaineDe("list", attributOdt(liste, "texte", "style-name")),
    elements = [...liste.children].map(element => html`<li>${blocsHtml(contexte, element)}</li>`);
  return enfantOdt(style, "list-level-style-number") ? html`<ol>${elements}</ol>` : html`<ul>${elements}</ul>`;
}

/** Une case, avec sa fusion et son fond. @param {ContexteOdt} contexte @param {Element} laCase @returns {MorceauHtml} */
function caseOdtHtml(contexte, laCase) {
  /** Une fusion raisonnable. @param {string} nom */
  const fusion = nom => Math.min(Math.max(parseInt(attributOdt(laCase, "tableau", nom) ?? "1", 10) || 1, 1), 63);
  const chaine = contexte.chaineDe("table-cell", attributOdt(laCase, "tableau", "style-name")),
    fond = couleurReconnue(proprieteOdt(chaine, "table-cell-properties", "forme", "background-color"));
  return html`<td
    colspan="${fusion("number-columns-spanned")}"
    rowspan="${fusion("number-rows-spanned")}"
    style="${fond && `background:${fond}`}"
  >
    ${blocsHtml(contexte, laCase)}
  </td>`;
}

/** Un tableau : ses lignes, même rangées dans un en-tête ou un groupe.
 *  @param {ContexteOdt} contexte @param {Element} tableau @returns {MorceauHtml} */
function tableauOdtHtml(contexte, tableau) {
  /** @type {(parent: Element) => Element[]} */
  const lignesDe = parent =>
    [...parent.children].flatMap(enfant => {
      if (enfant.localName === "table-row") return [enfant];
      return /^table-(?:header-rows|rows|row-group)$/.test(enfant.localName) ? lignesDe(enfant) : [];
    });
  return html`<table>
    ${lignesDe(tableau).map(
      ligne =>
        html`<tr>
          ${[...ligne.children]
            .filter(({ localName }) => localName === "table-cell")
            .map(laCase => caseOdtHtml(contexte, laCase))}
        </tr>`
    )}
  </table>`;
}

/** Les blocs d'une partie du document, dans l'ordre. @param {ContexteOdt} contexte @param {Element} parent
 *  @returns {MorceauHtml[]} */
function blocsHtml(contexte, parent) {
  return [...parent.children].flatMap(bloc => {
    const nom = bloc.localName;
    if (SANS_AFFICHAGE_ODT.includes(nom)) return [];
    if (nom === "p" || nom === "h") return [paragrapheOdtHtml(contexte, bloc)];
    if (nom === "list") return [listeOdtHtml(contexte, bloc)];
    if (nom === "table") return [tableauOdtHtml(contexte, bloc)];
    if (nom === "soft-page-break") return [repereDeSautHtml("enregistre")];
    if (nom === "frame") return cadreHtml(contexte, bloc);
    return blocsHtml(contexte, bloc);
  });
}

/** Le HTML d'un document LibreOffice (titres, mise en forme, listes, tableaux, images ; repères des sauts de page).
 *  @param {ArrayBuffer} octets les octets du fichier .odt
 *  @returns {Promise<MorceauHtml>} rejeté si le document est illisible ou protégé */
async function odtHtml(octets) {
  const { zip, contenu, styles } = await ouvrirOdt(octets),
    /** @type {Map<string, string>} */
    images = new Map();
  for (const image of contenu.getElementsByTagNameNS(ODT_NS.dessin, "image")) {
    const chemin = cheminDeLImage(image);
    if (images.has(chemin) || !IMAGE_AFFICHABLE.test(chemin)) continue;
    const lue = await zip.octets(chemin);
    if (lue) images.set(chemin, await adresseDeLImage(lue, chemin));
  }
  const texte = contenu.getElementsByTagNameNS(ODT_NS.bureau, "text")[0];
  const rangs = new Map(tousLesParagraphesOdt(contenu).map((paragraphe, rang) => [paragraphe, rang]));
  return html`${blocsHtml({ chaineDe: stylesOdt(contenu, styles), images, rangs }, texte)}`;
}

export { odtHtml };
