/* Un tableau à ouvrir dans un tableur (.csv) : l'appel, la cantine, les résultats, la fluence.
   Couche : cœur (coeur/). Emploie telechargement.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : un texte qui contient un point-virgule, un guillemet ou un retour à la ligne décalait les colonnes, et Excel
     prenait pour une formule un texte qui commence par « = », « + », « - » ou « @ ». Une seule écriture pour tous. */
import { telechargerFichier } from "./telechargement.js";

/** Une case : un texte, un nombre, ou rien. @typedef {string|number|null|undefined} CaseDuTableau */

/** Un texte qu'un tableur calculerait. Un nombre écrit (« -12 », « +3,5 ») et des signes seuls (« + », « -- ») n'en sont pas.
 *  @param {string} texte */
const passePourUneFormule = texte =>
  /^\s*[=+\-@].*[\p{L}\d(]/su.test(texte) && !/^\s*[+-]?\d+([.,]\d+)?\s*%?\s*$/.test(texte);

/** Une case du fichier : un nombre tel quel ; un texte entre guillemets, avec une apostrophe devant s'il passe pour une
 *  formule (le tableur le montre alors sans le calculer). @param {CaseDuTableau} valeur */
function caseCsv(valeur) {
  if (typeof valeur === "number") return String(valeur);
  const texte = String(valeur ?? "");
  return `"${(passePourUneFormule(texte) ? "'" : "") + texte.replace(/"/g, '""')}"`;
}

/** Le contenu du fichier. La marque invisible en tête (BOM) fait lire les accents à Excel ; le point-virgule y sépare les
 *  colonnes ; une ligne sans case reste vide. @param {CaseDuTableau[][]} lignes */
const texteCsv = lignes => "\ufeff" + lignes.map(ligne => ligne.map(caseCsv).join(";")).join("\r\n");

/** Le même tableau pour le presse-papiers, colonnes séparées par des tabulations. Seule une case à plusieurs lignes, ou qui contient un
 *  guillemet, garde ses guillemets : collé dans un simple document, le reste se lit tel quel. @param {CaseDuTableau[][]} lignes */
const texteAColler = lignes =>
  lignes
    .map(ligne =>
      ligne
        .map(valeur =>
          /[\t\r\n"]/.test(String(valeur ?? "")) ? caseCsv(valeur) : caseCsv(valeur).replace(/^"|"$/g, "")
        )
        .join("\t")
    )
    .join("\r\n");

/** Propose le tableau au téléchargement. @param {CaseDuTableau[][]} lignes @param {string} nom */
function telechargerLeTableau(lignes, nom) {
  telechargerFichier(new Blob([texteCsv(lignes)], { type: "text/csv;charset=utf-8" }), nom);
}

export { texteCsv, texteAColler, telechargerLeTableau };
