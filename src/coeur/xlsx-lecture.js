/* =====================================================================
   LECTURE DES FICHIERS OFFICE, SANS BIBLIOTHÈQUE
   · lireZip(buf) : un fichier zip (.docx, .xlsx) → {noms(), octets(nom), texte(nom)}
     (cahier journal Word, configuration de la classe, classeurs) ; le fichier peut venir d'un collègue : chaque
     position lue est vérifiée et ce qu'on décompresse est borné (64 Mo par fichier, 256 Mo en tout) ;
   · pageXml(zip, nom) : une page XML de ce fichier, prête à parcourir ;
   · cheminsXlsx(zip) : les feuilles d'un classeur et leur chemin dans le zip ;
   · lireXlsx(buf) : un classeur Excel → {nom de feuille: lignes[colonnes]} (valeurs, textes partagés) ;
     chaque feuille porte aussi ses cases fusionnées (lignes.fusions) (emploi du temps, import des résultats).
   =====================================================================
   Couche : socle (coeur/). N'emploie rien ; employé par l'emploi du temps et les résultats (classeurs Excel).
   Données : aucune : un classeur en entrée, ses feuilles en sortie.
   Accroches : aucune. */
/** Une archive ZIP ouverte : noms() la liste de ses fichiers ; octets(nom) et texte(nom) le contenu d'un fichier (null
 *  s'il manque).
 *  @typedef {{noms: () => string[], octets: (nom: string) => Promise<?Uint8Array>,
 *    texte: (nom: string) => Promise<?string>}} ArchiveZip */
/** Ce qu'une archive peut donner une fois décompressée : un fichier, et tous ceux qu'on y lit ensemble. Un classeur ou
 *  un document de la classe en reste très loin ; au-delà, c'est une « bombe » (quelques Ko qui se déplient en Go) et la
 *  lecture s'arrête avant de remplir la mémoire. */
const ZIP_TAILLE_MAX_FICHIER = 64 * 1024 * 1024,
  ZIP_TAILLE_MAX_TOTALE = 256 * 1024 * 1024;
const ZIP_ABIME = "fichier abîmé : son contenu ne se lit pas";
/** Refuse une position ou une longueur lue dans l'archive qui sortirait du fichier (archive abîmée ou piégée).
 *  @param {ArrayBuffer} buf @param {number} debut @param {number} longueur */
function zipPlage(buf, debut, longueur) {
  if (!(debut >= 0 && longueur >= 0 && debut + longueur <= buf.byteLength)) throw new Error(ZIP_ABIME);
}
/** Le répertoire central d'une archive : nom → {methode, tailleCompressee, place} (méthode de compression, taille compressée, début de
 *  l'en-tête local). Chaque position est vérifiée avant d'être lue. @param {ArrayBuffer} buf */
function zipRepertoire(buf) {
  const vueOctets = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--)
    if (vueOctets.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw new Error("ce fichier n'est pas un document Word (.docx)");
  const n = vueOctets.getUint16(eocd + 10, true);
  let position = vueOctets.getUint32(eocd + 16, true);
  const fichiers = Object.create(null);
  for (let k = 0; k < n; k++) {
    zipPlage(buf, position, 46);
    if (vueOctets.getUint32(position, true) !== 0x02014b50) throw new Error(ZIP_ABIME);
    const longueurNom = vueOctets.getUint16(position + 28, true),
      longueurExtra = vueOctets.getUint16(position + 30, true),
      longueurNote = vueOctets.getUint16(position + 32, true);
    zipPlage(buf, position + 46, longueurNom);
    fichiers[new TextDecoder().decode(new Uint8Array(buf, position + 46, longueurNom))] = {
      methode: vueOctets.getUint16(position + 10, true),
      tailleCompressee: vueOctets.getUint32(position + 20, true),
      place: vueOctets.getUint32(position + 42, true),
    };
    position += 46 + longueurNom + longueurExtra + longueurNote;
  }
  return fichiers;
}
/** Décompresse des octets (méthode « deflate ») en s'arrêtant dès que le résultat dépasse `limite` octets.
 *  @param {Uint8Array} donnees @param {number} limite @returns {Promise<Uint8Array>} */
async function zipDecompresser(donnees, limite) {
  const lecteur = new Blob([/** @type {Uint8Array<ArrayBuffer>} */ (donnees)])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const morceaux = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.length;
    if (total > limite) {
      await lecteur.cancel();
      throw new Error("fichier trop gros une fois décompressé : il n'est pas lu");
    }
    morceaux.push(value);
  }
  const resultat = new Uint8Array(total);
  let position = 0;
  for (const morceau of morceaux) {
    resultat.set(morceau, position);
    position += morceau.length;
  }
  return resultat;
}
/** Les fichiers d'une archive ZIP (classeur Excel, document Word). Une archive abîmée est refusée avec un message clair,
 *  et ce qu'on en décompresse est borné (ZIP_TAILLE_MAX_FICHIER, ZIP_TAILLE_MAX_TOTALE).
 *  @param {ArrayBuffer} buf @returns {Promise<ArchiveZip>} */
async function lireZip(buf) {
  const vueOctets = new DataView(buf),
    fichiers = zipRepertoire(buf);
  let resteADecompresser = ZIP_TAILLE_MAX_TOTALE;
  /** Lit les octets d'un fichier de l'archive (décompressé au besoin, dans la limite de ce qui reste permis). @param {string} nom */
  const octets = async nom => {
    const fichier = fichiers[nom];
    if (!fichier) return null;
    zipPlage(buf, fichier.place, 30);
    if (vueOctets.getUint32(fichier.place, true) !== 0x04034b50) throw new Error(ZIP_ABIME);
    const lnl = vueOctets.getUint16(fichier.place + 26, true),
      lxl = vueOctets.getUint16(fichier.place + 28, true);
    zipPlage(buf, fichier.place + 30 + lnl + lxl, fichier.tailleCompressee);
    const data = new Uint8Array(buf, fichier.place + 30 + lnl + lxl, fichier.tailleCompressee);
    if (fichier.methode === 0) return data;
    if (fichier.methode !== 8) throw new Error("fichier compressé d'une façon que Glacis ne lit pas");
    const contenu = await zipDecompresser(data, Math.min(ZIP_TAILLE_MAX_FICHIER, resteADecompresser));
    resteADecompresser -= contenu.length;
    return contenu;
  };
  return {
    noms: () => Object.keys(fichiers).filter(nom => !nom.endsWith("/")),
    octets,
    /** @param {string} nom */
    async texte(nom) {
      const contenu = await octets(nom);
      return contenu ? new TextDecoder().decode(contenu) : null;
    },
  };
}
/** Une page XML d'un fichier Word, LibreOffice ou Excel, prête à parcourir. Le navigateur ne va chercher aucun fichier
 *  extérieur nommé dans la page. @param {ArchiveZip} zip @param {string} nom son chemin dans l'archive
 *  @returns {Promise<?Document>} null si elle manque ou ne se lit pas */
async function pageXml(zip, nom) {
  const xml = await zip.texte(nom);
  if (!xml) return null;
  const arbre = new DOMParser().parseFromString(xml, "application/xml");
  return arbre.getElementsByTagName("parsererror").length ? null : arbre;
}
/** La taille d'une feuille Excel : une case placée au-delà vient d'un fichier abîmé ou piégé, et la garder ferait
 *  parcourir des milliards de lignes ou de colonnes à qui lit la feuille. */
const LIGNES_MAX = 1048576,
  COLONNES_MAX = 16384;
/** Un rang de ligne ou de colonne (à partir de 0) lu dans un classeur, refusé s'il sort de la feuille.
 *  @param {number} rang @param {number} taille le nombre de lignes ou de colonnes d'une feuille */
function rangDansLaFeuille(rang, taille) {
  if (!(Number.isInteger(rang) && rang >= 0 && rang < taille)) throw new Error(ZIP_ABIME);
  return rang;
}
/** Le rang d'une colonne d'après une référence de cellule (« C12 » → 2). @param {string} ref @returns {number} */
const indexDeColonne = ref => {
  let n = 0;
  for (const lettre of ref.replace(/\d+/g, "")) n = n * 26 + lettre.charCodeAt(0) - 64;
  return n - 1;
};
/** Les feuilles d'un classeur ouvert par lireZip : {nom de feuille: chemin dans le zip} (lecture, export de l'emploi du temps).
 *  @param {ArchiveZip} zip */
async function cheminsXlsx(zip) {
  const lecteur = new DOMParser(),
    xml = (/** @type {string} */ source) => lecteur.parseFromString(source, "application/xml");
  const classeur = await zip.texte("xl/workbook.xml");
  if (!classeur) throw new Error("ce fichier n'est pas un classeur Excel (.xlsx)");
  // dictionnaires sans prototype : un identifiant ou un nom de feuille « __proto__ » ou « constructor » écrit dans le
  // fichier reste un nom comme un autre
  const rels = Object.create(null),
    relations = await zip.texte("xl/_rels/workbook.xml.rels");
  if (relations)
    for (const relation of xml(relations).getElementsByTagName("Relationship"))
      rels[/** @type {string} */ (relation.getAttribute("Id"))] = relation.getAttribute("Target");
  const chemins = Object.create(null);
  let n = 0;
  for (const feuille of xml(classeur).getElementsByTagName("sheet")) {
    n++;
    const rid =
      feuille.getAttribute("r:id") || [...feuille.attributes].find(attribut => attribut.localName === "id")?.value;
    chemins[/** @type {string} */ (feuille.getAttribute("name"))] =
      "xl/" + (rels[/** @type {string} */ (rid)] || `worksheets/sheet${n}.xml`).replace(/^\/?(xl\/)?/, "");
  }
  return chemins;
}
/** La valeur d'une case selon son type : texte partagé, texte dans la case, texte, erreur, vrai/faux, nombre (une
   case sans valeur donne un texte vide). @param {Element} cellule @param {(string|null)[]} partages */
function valeurDeLaCase(cellule, partages) {
  const type = cellule.getAttribute("t"),
    valeur = cellule.getElementsByTagName("v")[0]?.textContent;
  if (type === "s") return partages[+(/** @type {string} */ (valeur))] ?? "";
  if (type === "inlineStr")
    return [...cellule.getElementsByTagName("t")].map(noeudTexte => noeudTexte.textContent).join("");
  if (type === "str" || type === "e") return valeur ?? "";
  if (type === "b") return valeur === "1";
  return valeur == null || valeur === "" ? "" : +valeur;
}
/** Les feuilles d'un classeur Excel : nom → lignes de cellules (une ligne ou une case vide peut manquer).
 *  @param {ArrayBuffer} buf @returns {Promise<Record<string, (string | number | boolean)[][]>>} */
async function lireXlsx(buf) {
  let zip;
  try {
    zip = await lireZip(buf);
  } catch {
    throw new Error("ce fichier n'est pas un classeur Excel (.xlsx)");
  }
  const lecteur = new DOMParser(),
    xml = (/** @type {string} */ source) => lecteur.parseFromString(source, "application/xml"),
    chemins = await cheminsXlsx(zip);
  const chaines = await zip.texte("xl/sharedStrings.xml");
  const partages = chaines
    ? [...xml(chaines).getElementsByTagName("si")].map(entree =>
        [...entree.getElementsByTagName("t")]
          .filter(noeud => /** @type {Element} */ (noeud.parentNode).localName !== "rPh")
          .map(noeud => noeud.textContent)
          .join("")
      )
    : [];
  const feuilles = Object.create(null); // sans prototype, comme chemins (cheminsXlsx)
  for (const [nom, chemin] of Object.entries(chemins)) {
    const texteFeuille = await zip.texte(chemin);
    if (!texteFeuille) continue;
    const doc = xml(texteFeuille),
      lignes = [];
    let ligneAvant = -1;
    for (const row of doc.getElementsByTagName("row")) {
      const numeroLigne = rangDansLaFeuille(
        row.getAttribute("r") ? +(/** @type {string} */ (row.getAttribute("r"))) - 1 : ligneAvant + 1,
        LIGNES_MAX
      );
      ligneAvant = numeroLigne;
      const cells = [];
      let colonneAvant = -1;
      for (const cellule of row.getElementsByTagName("c")) {
        const colonne = rangDansLaFeuille(
          cellule.getAttribute("r")
            ? indexDeColonne(/** @type {string} */ (cellule.getAttribute("r")))
            : colonneAvant + 1,
          COLONNES_MAX
        );
        colonneAvant = colonne;
        cells[colonne] = valeurDeLaCase(cellule, partages);
      }
      lignes[numeroLigne] = cells;
    }
    /* cases fusionnées, en plus des lignes (propriété non énumérable) : [{ligneDebut, colonneDebut, ligneFin, colonneFin}], indices à partir de 0 */
    const fusions = [...doc.getElementsByTagName("mergeCell")]
      .map(
        fusion =>
          /** @type {RegExpMatchArray} */ ((fusion.getAttribute("ref") || "").match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/)) // le filtre écarte les absents
      )
      .filter(Boolean)
      .map(trouve => ({
        ligneDebut: rangDansLaFeuille(+trouve[2] - 1, LIGNES_MAX),
        colonneDebut: rangDansLaFeuille(indexDeColonne(trouve[1]), COLONNES_MAX),
        ligneFin: rangDansLaFeuille(+trouve[4] - 1, LIGNES_MAX),
        colonneFin: rangDansLaFeuille(indexDeColonne(trouve[3]), COLONNES_MAX),
      }));
    Object.defineProperty(lignes, "fusions", { value: fusions });
    feuilles[nom] = lignes;
  }
  return feuilles;
}

export { ZIP_TAILLE_MAX_FICHIER, ZIP_TAILLE_MAX_TOTALE, lireZip, pageXml, indexDeColonne, cheminsXlsx, lireXlsx };
