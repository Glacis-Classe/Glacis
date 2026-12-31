/* Document colorié : ce que les coloriages de Word et de LibreOffice ont en commun. Le texte d'un paragraphe est coupé là
   où la couleur change ; le fichier est refait avec ses pages réécrites, tout le reste recopié tel quel.
   Couche : fonctions (lecture/). Emploie encre-sombre.js, mots-choisis.js, teintes.js et le socle (Zip).
   Données : aucune.
   Accroches : aucune ; employé par word-colorier.js et odt-colorier.js.
   Pourquoi ainsi : un .docx et un .odt sont des archives de pages écrites en XML : on n'y ajoute que des couleurs. Ni l'un
     ni l'autre ne sait dessiner un pont arrondi : chaque syllabe reçoit à la place un trait droit de sa couleur, séparé du
     suivant par un petit vide. OnlyOffice donne à tous les traits la couleur du texte, et dessine un trait double ou des
     tirets comme un trait simple : le vide est le seul repère que les trois logiciels montrent. Ce sont deux espaces
     fines insécables, écrites si petites que seul compte l'espacement qu'on leur donne : le vide est le même dans toutes les
     polices, et la ligne ne se coupe pas là. Le correcteur prendrait un mot ainsi coupé pour une faute : ce mot est écrit
     dans une langue sans dictionnaire. */
import { Zip } from "../coeur/zip.js";
import { clarteEcrite } from "./encre-sombre.js";
import { couleursDesMotsChoisis } from "./mots-choisis.js";
import { lireTeinte } from "./teintes.js";

/** Les réglages du coloriage. traits : vrai pour souligner chaque syllabe ; epargnes : les paragraphes à laisser comme ils
 *  sont, par leur rang dans la page principale, tableaux et zones de texte compris ; choisis : les seuls mots à colorier,
 *  paragraphe par paragraphe (null : tous).
 *  @typedef {import("./couleurs-du-texte.js").ReglagesDesCouleurs & {traits?: boolean, epargnes?: number[],
 *    choisis?: ?import("./mots-choisis.js").MotsChoisis}} ReglagesDuDocument */
/** Ce que le coloriage a fait : les lettres du document, celles qui ont reçu une couleur, le texte lu (un paragraphe par
 *  ligne), les mots de la page principale (ni les en-têtes, ni les notes).
 *  @typedef {{lettres: number, coloriees: number, texte: string, mots: import("./mots-choisis.js").MotDuDocument[]}} BilanDuDocument */
/** Une suite de caractères de même teinte (null : on n'y touche pas) et de même trait (« #rrggbb », null : aucun). vide :
 *  vrai si un petit vide sépare son trait du précédent ; sansCorrecteur : vrai dans un mot où il y a un tel vide.
 *  @typedef {{debut: number, fin: number, teinte: ?string, trait: ?string, vide: boolean, sansCorrecteur: boolean}} MorceauColorie */
/** Un morceau de texte du fichier : son nœud, son texte, sa place dans le paragraphe ; recoloriable : faux pour une
 *  écriture claire, un fond foncé ou des pictogrammes ; souligne : vrai si l'enseignant l'a souligné ; fond : la couleur
 *  derrière lui (« rrggbb », null : aucune) ; fondDuPassage : vrai si elle est écrite sur lui, et non sur ce qui l'entoure.
 *  @template {Node} N
 *  @typedef {{noeud: N, texte: string, debut: number, recoloriable: boolean, souligne: boolean, fond: ?string,
 *    fondDuPassage: boolean}} TexteDuFichier */

/** Le petit vide entre deux traits, soit un point et demi : deux espaces fines insécables, leur taille et l'espacement qui suit
 *  chacune, en points. Une seule ne se distinguerait pas de celle que l'enseignant a pu écrire dans « Louis XIV ». Les signes
 *  sans largeur ne conviennent pas : avec U+200D ou U+200C, LibreOffice coupe le mot en fin de ligne et OnlyOffice perd les
 *  espaces du paragraphe ; LibreOffice n'espace pas U+2060. couleurs-du-texte.js retrouve le mot entier. */
const PETIT_VIDE = Object.freeze({ signe: "\u202f\u202f", taille: 1, espacement: 0.55 });
/** La langue d'un mot où il y a un petit vide : l'alsacien, qu'OnlyOffice, LibreOffice et Word connaissent sans avoir de
 *  dictionnaire. « Aucune langue » ne suffit pas : OnlyOffice reprend alors celle du document. */
const LANGUE_SANS_DICTIONNAIRE = Object.freeze({ langue: "gsw", pays: "FR" });
/** Les fonds d'une syllabe, par ordre de préférence : gris clair sur du papier blanc ; blanc, ou un gris plus soutenu, sur une
 *  case déjà colorée. Aucune palette ne propose ces couleurs : dans une copie que l'on colorie de nouveau, elles se
 *  reconnaissent sur le passage. */
const FONDS_DE_SYLLABE = ["dadada", "fefefe", "bebebe"];
/** L'écart de clarté (de 0 à 1) à partir duquel un fond se distingue de ce qui l'entoure, même imprimé. */
const ECART_NET = 0.12;

/** Le fond à donner à une syllabe, « rrggbb » ; « » : retirer celui d'un ancien coloriage ; null : ne rien changer.
 *  @param {import("./teintes.js").Trace} trace
 *  @param {Pick<TexteDuFichier<Node>, "fond" | "fondDuPassage">} source le fond qu'elle a déjà @returns {?string} */
function fondDeLaSyllabe(trace, { fond: enPlace, fondDuPassage }) {
  const dUnColoriage = fondDuPassage && FONDS_DE_SYLLABE.includes(enPlace ?? "");
  if (trace !== "fond") return dUnColoriage ? "" : null;
  if (dUnColoriage) return enPlace;
  const clarte = enPlace ? clarteEcrite(enPlace) : 1;
  return FONDS_DE_SYLLABE.find(fond => Math.abs(clarteEcrite(fond) - clarte) > ECART_NET) ?? null;
}

/** Les traits d'un paragraphe, caractère par caractère : leur couleur (null : aucun trait), vrai aux places précédées d'un
 *  petit vide, et vrai dans les mots où il y en a un. Un texte que l'enseignant a souligné garde son trait, sans vide.
 *  Chaque mot ne regarde que ses propres places : le temps suit la longueur du paragraphe.
 *  @param {number} longueur @param {ReturnType<typeof couleursDesMotsChoisis>} coloriage
 *  @param {Array<TexteDuFichier<Node>>} textes */
function traitsDesSyllabes(longueur, { syllabes, mots }, textes) {
  const libres = Array(longueur).fill(false),
    traits = /** @type {Array<?string>} */ (Array(longueur).fill(null)),
    vides = Array(longueur).fill(false),
    sansCorrecteur = Array(longueur).fill(false);
  for (const { texte, debut, recoloriable, souligne } of textes)
    libres.fill(recoloriable && !souligne, debut, debut + texte.length);
  for (const { debut, fin, teinte } of syllabes)
    for (let place = debut; place < fin; place++) if (libres[place]) traits[place] = lireTeinte(teinte).couleur;
  for (const { debut } of syllabes) vides[debut] = Boolean(traits[debut] && traits[debut - 1]);
  for (const { debut, fin } of mots)
    if (vides.slice(debut + 1, fin).includes(true)) sansCorrecteur.fill(true, debut, fin);
  return { traits, vides, sansCorrecteur };
}

/** Les mots d'un paragraphe de la page principale, tels qu'ils peuvent être choisis : un mot est clair quand aucune de ses
 *  lettres ne peut être recoloriée. @param {number} longueur
 *  @param {ReturnType<typeof couleursDesMotsChoisis>["mots"]} mots @param {Array<TexteDuFichier<Node>>} textes
 *  @param {number} lieu le rang du paragraphe @returns {import("./mots-choisis.js").MotDuDocument[]} */
function motsDuParagraphe(longueur, mots, textes, lieu) {
  const recoloriables = Array(longueur).fill(false);
  for (const { texte, debut, recoloriable } of textes) recoloriables.fill(recoloriable, debut, debut + texte.length);
  return mots.map(({ mot, debut, fin }, rang) => ({
    mot,
    lieu,
    rang,
    clair: !recoloriables.slice(debut, fin).includes(true),
  }));
}

/** @returns {BilanDuDocument} */
const nouveauBilan = () => ({ lettres: 0, coloriees: 0, texte: "", mots: [] });

/** Combien de lettres dans un texte. @param {string} texte */
const combienDeLettres = texte => texte.match(/\p{L}/gu)?.length ?? 0;

/** Coupe les textes d'un paragraphe là où la couleur change, et tient le bilan. Rend chaque texte à recolorier avec ses
 *  morceaux (places comptées dans ce texte). @template {TexteDuFichier<Node>} T
 *  @param {string} paragraphe le texte entier, où chaque « debut » est compté @param {T[]} textes
 *  @param {ReglagesDuDocument} reglages @param {BilanDuDocument} bilan
 *  @param {?number} lieu le rang du paragraphe dans la page principale (null : il est ailleurs)
 *  @returns {Array<{source: T, morceaux: MorceauColorie[]}>} */
function couperSelonLesCouleurs(paragraphe, textes, { traits = false, choisis = null, ...reglages }, bilan, lieu) {
  const coloriage = couleursDesMotsChoisis(paragraphe, reglages, choisis, lieu),
    { teintes, mots } = coloriage,
    lesTraits = traitsDesSyllabes(paragraphe.length, traits ? coloriage : { ...coloriage, syllabes: [] }, textes);
  bilan.texte += paragraphe + "\n";
  if (lieu !== null) for (const mot of motsDuParagraphe(paragraphe.length, mots, textes, lieu)) bilan.mots.push(mot);
  return textes.flatMap(source => {
    const { texte, debut, recoloriable } = source;
    bilan.lettres += combienDeLettres(texte);
    if (!recoloriable) return [];
    /** @type {MorceauColorie[]} */
    const morceaux = [];
    for (let place = 0; place < texte.length; place++) {
      const teinte = teintes[debut + place],
        trait = lesTraits.traits[debut + place],
        vide = lesTraits.vides[debut + place],
        sansCorrecteur = lesTraits.sansCorrecteur[debut + place],
        dernier = morceaux.at(-1),
        pareil = dernier?.teinte === teinte && dernier.trait === trait && dernier.sansCorrecteur === sansCorrecteur;
      if (dernier && pareil && !vide) dernier.fin = place + 1;
      else morceaux.push({ debut: place, fin: place + 1, teinte, trait, vide, sansCorrecteur });
    }
    const colories = morceaux.filter(morceau => morceau.teinte || morceau.trait);
    for (const morceau of colories) bilan.coloriees += combienDeLettres(texte.slice(morceau.debut, morceau.fin));
    return colories.length ? [{ source, morceaux }] : [];
  });
}

/** Le texte XML d'une page réécrite, avec sa première ligne. @param {Document} arbre */
function xmlEcrit(arbre) {
  const xml = new XMLSerializer().serializeToString(arbre);
  return xml.startsWith("<?xml") ? xml : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml}`;
}

/** Refait le fichier : ses pages réécrites, tout le reste recopié. « mimetype », qui dit la sorte d'un document
 *  LibreOffice, doit rester en tête. @param {import("../coeur/xlsx-lecture.js").ArchiveZip} zip
 *  @param {Map<string, Document>} pages les pages réécrites, par leur chemin @returns {Promise<Uint8Array>} */
async function refaireLeFichier(zip, pages) {
  /** @type {Array<[string, string | Uint8Array]>} */
  const fichiers = [];
  for (const nom of zip.noms()) {
    const page = pages.get(nom),
      contenu = page ? xmlEcrit(page) : await zip.octets(nom);
    if (contenu !== null) fichiers.push([nom, contenu]);
  }
  fichiers.sort(([premier], [second]) => Number(second === "mimetype") - Number(premier === "mimetype"));
  return new Uint8Array(await (await Zip.creerCompresse(Object.fromEntries(fichiers))).arrayBuffer());
}

export {
  PETIT_VIDE,
  LANGUE_SANS_DICTIONNAIRE,
  fondDeLaSyllabe,
  nouveauBilan,
  couperSelonLesCouleurs,
  refaireLeFichier,
};
