/* Document colorié : ce que les coloriages de Word et de LibreOffice ont en commun. Le texte d'un paragraphe est coupé là
   où la couleur change ; le fichier est refait avec ses pages réécrites, tout le reste recopié tel quel.
   Couche : fonctions (lecture/). Emploie couleurs-du-texte.js et le socle (Zip).
   Données : aucune.
   Accroches : aucune ; employé par word-colorier.js et odt-colorier.js.
   Pourquoi ainsi : un .docx et un .odt sont des archives de pages écrites en XML : on n'y ajoute que des couleurs. Ni l'un
     ni l'autre ne sait dessiner un pont arrondi : chaque syllabe reçoit à la place un trait droit de sa couleur. */
import { Zip } from "../coeur/zip.js";
import { couleursDuTexte } from "./couleurs-du-texte.js";

/** Les réglages du coloriage. traits : vrai pour souligner chaque syllabe ; epargnes : les paragraphes à laisser comme ils
 *  sont, par leur rang dans la page principale, tableaux et zones de texte compris.
 *  @typedef {import("./couleurs-du-texte.js").ReglagesDesCouleurs & {traits?: boolean, epargnes?: number[]}} ReglagesDuDocument */
/** Ce que le coloriage a fait : les lettres du document, celles qui ont reçu une couleur, le texte lu (un paragraphe par
 *  ligne). @typedef {{lettres: number, coloriees: number, texte: string}} BilanDuDocument */
/** Une suite de caractères de même couleur (null : on n'y touche pas) et de même trait.
 *  @typedef {{debut: number, fin: number, teinte: ?string, trait: ?string}} MorceauColorie */
/** Un morceau de texte du fichier : son nœud, son texte, sa place dans le paragraphe ; recoloriable : faux pour une
 *  écriture claire, un fond foncé ou des pictogrammes. @template {Node} N
 *  @typedef {{noeud: N, texte: string, debut: number, recoloriable: boolean}} TexteDuFichier */

/** @returns {BilanDuDocument} */
const nouveauBilan = () => ({ lettres: 0, coloriees: 0, texte: "" });

/** Combien de lettres dans un texte. @param {string} texte */
const combienDeLettres = texte => texte.match(/\p{L}/gu)?.length ?? 0;

/** Coupe les textes d'un paragraphe là où la couleur change, et tient le bilan. Rend, pour chaque texte à recolorier, ses
 *  morceaux (places comptées dans ce texte). @template {Node} N
 *  @param {string} paragraphe le texte entier, où chaque « debut » est compté @param {Array<TexteDuFichier<N>>} textes
 *  @param {ReglagesDuDocument} reglages @param {BilanDuDocument} bilan
 *  @returns {Array<{noeud: N, texte: string, morceaux: MorceauColorie[]}>} */
function couperSelonLesCouleurs(paragraphe, textes, { traits = false, ...reglages }, bilan) {
  const { teintes, syllabes } = couleursDuTexte(paragraphe, reglages),
    traitDe = /** @type {Array<?string>} */ (Array(paragraphe.length).fill(null));
  if (traits) for (const { debut, fin, teinte } of syllabes) traitDe.fill(teinte, debut, fin);
  bilan.texte += paragraphe + "\n";
  return textes.flatMap(({ noeud, texte, debut, recoloriable }) => {
    bilan.lettres += combienDeLettres(texte);
    if (!recoloriable) return [];
    /** @type {MorceauColorie[]} */
    const morceaux = [];
    for (let place = 0; place < texte.length; place++) {
      const teinte = teintes[debut + place],
        trait = traitDe[debut + place],
        dernier = morceaux.at(-1);
      if (dernier && dernier.teinte === teinte && dernier.trait === trait) dernier.fin = place + 1;
      else morceaux.push({ debut: place, fin: place + 1, teinte, trait });
    }
    const colories = morceaux.filter(morceau => morceau.teinte || morceau.trait);
    for (const morceau of colories) bilan.coloriees += combienDeLettres(texte.slice(morceau.debut, morceau.fin));
    return colories.length ? [{ noeud, texte, morceaux }] : [];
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

export { nouveauBilan, couperSelonLesCouleurs, refaireLeFichier };
