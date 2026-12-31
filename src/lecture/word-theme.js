/* Word, le thème : la couleur d'une forme, quand elle est écrite dans la langue des dessins de Word.
   Couche : fonctions (lecture/). Emploie le socle (fichiers-word.js, pageXml).
   Données : aucune.
   Accroches : aucune ; employé par word-formes.js, qui lit les formes, par word-colorier.js et par documents/word-html.js, qui
     ouvrent le thème du document.
   Pourquoi ainsi : la palette de Word n'écrit pas une couleur, mais « le fond du thème, éclairci à 95 % ». La lire à peu près
     ne suffit pas : c'est d'après elle qu'une syllabe reçoit un fond qui s'en distingue. */
import { enfantWord } from "../coeur/fichiers-word.js";
import { pageXml } from "../coeur/xlsx-lecture.js";

/** Les douze couleurs d'un thème, « rrggbb », par leur nom. @typedef {Map<string, string>} ThemeWord */

/** Le thème d'Office, pour un document qui n'a pas le sien. @type {ThemeWord} */
const THEME_D_OFFICE = new Map([
  ["dk1", "000000"],
  ["lt1", "ffffff"],
  ["dk2", "44546a"],
  ["lt2", "e7e6e6"],
  ["accent1", "4472c4"],
  ["accent2", "ed7d31"],
  ["accent3", "a5a5a5"],
  ["accent4", "ffc000"],
  ["accent5", "5b9bd5"],
  ["accent6", "70ad47"],
  ["hlink", "0563c1"],
  ["folHlink", "954f72"],
]);
/** Les noms que prennent les couleurs du texte et du fond dans un dessin. @type {Map<string, string>} */
const AUTRES_NOMS = new Map([
  ["tx1", "dk1"],
  ["bg1", "lt1"],
  ["tx2", "dk2"],
  ["bg2", "lt2"],
]);
/** Les couleurs appelées par leur nom anglais, réduites à celles que Word écrit. @type {Map<string, string>} */
const COULEURS_NOMMEES = new Map([
  ["black", "000000"],
  ["white", "ffffff"],
]);
const CHEMIN_DU_THEME = /^word\/theme\/theme\d*\.xml$/;

/** Lit le thème d'un document. @param {import("../coeur/xlsx-lecture.js").ArchiveZip} zip @returns {Promise<ThemeWord>} */
async function lireLeTheme(zip) {
  const chemin = zip.noms().find(nom => CHEMIN_DU_THEME.test(nom)),
    page = chemin ? await pageXml(zip, chemin) : null,
    theme = new Map(THEME_D_OFFICE);
  for (const couleur of page?.getElementsByTagNameNS("*", "clrScheme")[0]?.children ?? []) {
    const ecrite = couleurEcrite(couleur);
    if (ecrite) theme.set(couleur.localName, ecrite);
  }
  return theme;
}

/** Une couleur écrite telle quelle, ou prise à l'ordinateur (« windowText », et sa valeur au dernier enregistrement).
 *  @param {?Element | undefined} parent le nœud qui la contient @returns {?string} */
function couleurEcrite(parent) {
  const couleur =
    enfantWord(parent, "srgbClr")?.getAttribute("val") ??
    enfantWord(parent, "sysClr")?.getAttribute("lastClr") ??
    COULEURS_NOMMEES.get(enfantWord(parent, "prstClr")?.getAttribute("val") ?? "");
  return /^[0-9a-f]{6}$/i.test(couleur ?? "") ? String(couleur).toLowerCase() : null;
}

/** La couleur d'un dessin de Word, « rrggbb » ; null si elle ne se lit pas.
 *  @param {?Element | undefined} parent le nœud qui la contient @param {ThemeWord} theme @returns {?string} */
function couleurDuDessin(parent, theme) {
  const duTheme = enfantWord(parent, "schemeClr"),
    nom = duTheme?.getAttribute("val") ?? "",
    couleur = duTheme ? theme.get(AUTRES_NOMS.get(nom) ?? nom) : couleurEcrite(parent),
    noeud = duTheme ?? enfantWord(parent, "srgbClr");
  return couleur ? eclaircir(couleur, partDuReglage(noeud, "lumMod") ?? 1, partDuReglage(noeud, "lumOff") ?? 0) : null;
}

/** Un réglage de luminosité, de 0 à 1 : « 95000 », ou « 95% » dans la forme stricte de Word ; null s'il manque ou ne se
 *  lit pas. @param {?Element | undefined} couleur @param {string} nom @returns {?number} */
function partDuReglage(couleur, nom) {
  const [, nombre, pourCent] = /^(\d+(?:\.\d+)?)(%?)$/.exec(enfantWord(couleur, nom)?.getAttribute("val") ?? "") ?? [];
  if (!nombre) return null;
  return Number(nombre) / (pourCent ? 100 : 100000);
}

/** Change la luminosité d'une couleur sans toucher à sa teinte. La luminosité est le milieu entre le plus fort et le plus
 *  faible de ses trois composants ; chacun garde sa place entre le gris de cette clarté et le noir ou le blanc.
 *  @param {string} couleur « rrggbb » @param {number} facteur @param {number} ajout */
function eclaircir(couleur, facteur, ajout) {
  const composants = [0, 2, 4].map(debut => parseInt(couleur.slice(debut, debut + 2), 16) / 255),
    luminosite = (Math.max(...composants) + Math.min(...composants)) / 2,
    voulue = Math.min(1, Math.max(0, luminosite * facteur + ajout)),
    marge = /** @type {(clarte: number) => number} */ clarte => Math.min(clarte, 1 - clarte),
    etendue = marge(luminosite) ? marge(voulue) / marge(luminosite) : 0;
  return composants
    .map(composant => Math.round((voulue + (composant - luminosite) * etendue) * 255))
    .map(valeur => valeur.toString(16).padStart(2, "0"))
    .join("");
}

export { lireLeTheme, couleurDuDessin };
