/* Écrire dans les feuilles Excel de l'emploi du temps : une case (texte écrit dans la case), une case de la liste
   « Avec » et les listes de choix qui s'en servent (adaptation aux niveaux, EdtNiveaux), une feuille du modèle remplie de
   nos lignes (export, EdtXlsx.classeur).
   Couche : fonctions (journee/). Emploie les résultats (Xlsx : noms des colonnes d'Excel) et le socle (indexDeColonne,
     texteDeRecherche).
   Données : aucune ; travaille sur les feuilles ouvertes qu'on lui donne.
   Accroches : aucune ; edt-excel-export.js l'emploie.
   Pourquoi ainsi : venu d'edt-excel-export.js (décembre 2026), pour le garder sous les 400 lignes de code ; l'écriture
     du XML d'une feuille ne dépend ni de l'emploi du temps ni des niveaux. */
import { texteDeRecherche } from "../coeur/temps.js";
import { indexDeColonne } from "../coeur/xlsx-lecture.js";
import { Xlsx } from "../resultats/resultats-excel.js";

/** Le classeur en cours d'écriture (EdtXlsx.classeur) : l'archive du modèle (zip), la feuille d'un motif (feuille), le
 *  lecteur (P) et l'écrivain (S) de XML, les feuilles réécrites (modifs, par chemin).
 *  @typedef {{zip: {texte: function(string): Promise<string>}, feuille: function(RegExp): ?string, P: DOMParser,
 *    S: XMLSerializer, modifs: Object<string, string>}} ClasseurEnCours */

/** L'espace de noms des feuilles Excel (SpreadsheetML). */
const XL_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
/** Une case remplacée par un texte écrit dans la case même (inlineStr).
 *  @param {Document} doc la feuille @param {Element} cellule la case (c) @param {string} texte */
function ecrireCaseXlsx(doc, cellule, texte) {
  while (cellule.firstChild) cellule.removeChild(cellule.firstChild);
  cellule.setAttribute("t", "inlineStr");
  const noeudIs = doc.createElementNS(XL_NS, "is"),
    noeudTexte = doc.createElementNS(XL_NS, "t");
  noeudTexte.textContent = texte;
  noeudIs.append(noeudTexte);
  cellule.append(noeudIs);
}
/** Une case de la colonne « Avec » de la feuille « Listes » (ligne numero) : écrite avec la valeur voulue, créée au
 *  besoin, retirée si la liste est plus courte.
 *  @param {{avecListe: string[], texte: function(Element): string}} contexteXl l'adaptation en cours (EdtNiveaux)
 *  @param {Document} doc @param {Element} donneesFeuille sheetData @param {number} numero la ligne
 *  @param {string} lettreCol la lettre de la colonne @param {number} rangColonne son rang
 *  @returns {boolean} vrai si la feuille change */
function ecrireCaseAvec(contexteXl, doc, donneesFeuille, numero, lettreCol, rangColonne) {
  const voulu = contexteXl.avecListe[numero - 2] || "";
  let ligne = [...donneesFeuille.getElementsByTagName("row")].find(
    ligneXml => Number(ligneXml.getAttribute("r")) === numero
  );
  if (!ligne) {
    if (!voulu) return false;
    ligne = doc.createElementNS(XL_NS, "row");
    ligne.setAttribute("r", String(numero));
    const ligneSuivante = [...donneesFeuille.getElementsByTagName("row")].find(
      ligneXml => Number(ligneXml.getAttribute("r")) > numero
    );
    donneesFeuille.insertBefore(ligne, ligneSuivante || null);
  }
  let cellule = [...ligne.getElementsByTagName("c")].find(
    celluleXml => indexDeColonne(String(celluleXml.getAttribute("r"))) === rangColonne
  );
  if (!voulu) {
    if (cellule) {
      ligne.removeChild(cellule);
      return true;
    }
    return false;
  }
  if (!cellule) {
    cellule = doc.createElementNS(XL_NS, "c");
    cellule.setAttribute("r", lettreCol + numero);
    const celluleSuivante = [...ligne.getElementsByTagName("c")].find(
      celluleXml => indexDeColonne(String(celluleXml.getAttribute("r"))) > rangColonne
    );
    ligne.insertBefore(cellule, celluleSuivante || null);
  }
  if (contexteXl.texte(cellule) !== voulu) {
    ecrireCaseXlsx(doc, cellule, voulu);
    return true;
  }
  return false;
}
/** Les listes de choix d'une feuille prises dans la colonne « Avec » de « Listes » : celle d'« Avec l'enseignant » les
 *  propose toutes et laisse écrire autre chose (« CP jusqu'à 9 h 20, puis CE1 ») ; celle de « Niveau » s'arrête avant
 *  « autonomie ». @param {{doc: Document, change: boolean}} feuilleXml @param {string[]} avecListe les choix, « autonomie »
 *  en dernier @param {number} [colonneAvec] le rang de la colonne « Avec l'enseignant » */
function adapterLesListes(feuilleXml, avecListe, colonneAvec) {
  for (const validation of feuilleXml.doc.getElementsByTagName("dataValidation")) {
    const formule = validation.getElementsByTagName("formula1")[0];
    if (!/Listes!\$G\$2/.test(formule?.textContent || "")) continue;
    const estAvec = indexDeColonne(String(validation.getAttribute("sqref")).split(":")[0]) === colonneAvec,
      derniereLigne = 1 + avecListe.length - (estAvec ? 0 : 1),
      voulue = formule.textContent.replace(/(\$G\$2:\$G\$)\d+/, `$1${derniereLigne}`);
    if (voulue !== formule.textContent) {
      formule.textContent = voulue;
      feuilleXml.change = true;
    }
    if (estAvec && validation.getAttribute("showErrorMessage") === "1") {
      validation.setAttribute("showErrorMessage", "0");
      feuilleXml.change = true;
    }
  }
}
/** Une ligne à écrire : la valeur de chaque colonne, par le titre de la colonne (un nombre pour une date d'Excel).
 *  @typedef {Object<string, string|number|undefined>} LigneAEcrire */
/** Une feuille du modèle (trouvée par motif) : ses en-têtes gardés, ses lignes remplacées par les nôtres, avec le style
 *  de la deuxième ligne du modèle ; la feuille réécrite va dans contexte.modifs.
 *  @param {ClasseurEnCours} contexte @param {RegExp} motif @param {LigneAEcrire[]} lignes */
async function remplirFeuille(contexte, motif, lignes) {
  const chemin = contexte.feuille(motif);
  if (!chemin) return;
  // lire la feuille du modèle : ligne 1 = en-têtes, ligne 2 = exemple dont on copie le style
  const doc = contexte.P.parseFromString(await contexte.zip.texte(chemin), "application/xml"),
    donneesFeuille = doc.getElementsByTagName("sheetData")[0],
    lignesXml = [...donneesFeuille.getElementsByTagName("row")];
  const ligne1 = lignesXml.find(ligne => ligne.getAttribute("r") === "1"),
    ligne2 = lignesXml.find(ligne => ligne.getAttribute("r") === "2");
  if (!ligne1) return;
  const texte = (/** @type {Element} */ cellule) =>
    [...cellule.getElementsByTagName("t")].map(noeud => noeud.textContent).join("");
  // colonnes utiles : celles dont l'en-tête n'est pas « non utilisé »
  const entetes = [...ligne1.getElementsByTagName("c")]
    .map(cellule => ({
      colonne: indexDeColonne(String(cellule.getAttribute("r"))),
      titre: texteDeRecherche(texte(cellule)),
    }))
    .filter(entete => entete.titre && !/^non utilise/.test(entete.titre));
  const colonneDe = (/** @type {string} */ cle) =>
    (entetes.find(entete => entete.titre === cle) || entetes.find(entete => entete.titre.split(" ")[0] === cle))
      ?.colonne;
  /** @type {Object<number, ?string>} */
  const style = {};
  for (const cellule of ligne2 ? ligne2.getElementsByTagName("c") : [])
    style[indexDeColonne(String(cellule.getAttribute("r")))] = cellule.getAttribute("s");
  // on garde la ligne d'en-têtes et on remplace toutes les autres par nos lignes
  for (const ligne of lignesXml) if (ligne !== ligne1) donneesFeuille.removeChild(ligne);
  // une ligne Excel par ligne de données, chaque valeur sous l'en-tête de même nom ; les valeurs vides sont sautées
  lignes.forEach((ligneDonnees, i) => {
    const numeroLigne = i + 2,
      ligneXml = doc.createElementNS(XL_NS, "row");
    ligneXml.setAttribute("r", String(numeroLigne));
    const cases = Object.entries(ligneDonnees)
      .map(
        ([cle, valeur]) =>
          /** @type {[number|undefined, string|number|undefined, string]} */ ([colonneDe(cle), valeur, cle])
      )
      .filter(([colonne, valeur]) => colonne != null && valeur !== "" && valeur != null)
      .sort((premier, second) => Number(premier[0]) - Number(second[0]));
    for (const [colonne, valeur, cle] of cases) {
      const caseXml = doc.createElementNS(XL_NS, "c"),
        styleCase = style[Number(colonne)] ?? style[Number(colonneDe(cle.split(" ")[0]))];
      caseXml.setAttribute("r", Xlsx.colonne(Number(colonne)) + numeroLigne);
      if (styleCase) caseXml.setAttribute("s", styleCase);
      if (typeof valeur === "number") {
        const valeurXml = doc.createElementNS(XL_NS, "v");
        valeurXml.textContent = String(valeur);
        caseXml.append(valeurXml);
      } else {
        caseXml.setAttribute("t", "inlineStr");
        const noeudIs = doc.createElementNS(XL_NS, "is"),
          noeudTexte = doc.createElementNS(XL_NS, "t");
        noeudTexte.textContent = /** @type {string} */ (valeur);
        noeudIs.append(noeudTexte);
        caseXml.append(noeudIs);
      }
      ligneXml.append(caseXml);
    }
    donneesFeuille.append(ligneXml);
  });
  // la taille annoncée de la feuille suit le nombre de lignes écrites
  const dimension = doc.getElementsByTagName("dimension")[0];
  if (dimension)
    dimension.setAttribute(
      "ref",
      `A1:${Xlsx.colonne(Math.max(0, ...entetes.map(entete => entete.colonne)))}${lignes.length + 1}`
    );
  contexte.modifs[chemin] = contexte.S.serializeToString(doc);
}

export { XL_NS, ecrireCaseXlsx, ecrireCaseAvec, adapterLesListes, remplirFeuille };
