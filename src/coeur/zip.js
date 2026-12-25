/* Zip : fabriquer un fichier zip (les .docx du cahier journal, les .xlsx de l'emploi du temps, des résultats et des niveaux
   de la classe ; les documents aux syllabes coloriées). La lecture d'un zip est dans xlsx-lecture.js (lireZip).
   Couche : socle (coeur/). N'emploie rien.
   Données : aucune ; rend un Blob.
   Accroches : aucune.
   Pourquoi ainsi : l'écriture tient en une centaine de lignes et n'a besoin d'aucune bibliothèque (la compression est
     celle du navigateur) ; sans compression (creer), elle se fait d'un seul coup, sans attendre : c'est le cas courant.
     Un document reçu puis réécrit est compressé (creerCompresse) : il pèserait sinon vingt fois plus qu'à l'arrivée ;
     Word et Excel ouvrent ces fichiers ; employé par l'emploi du temps (journee/edt-excel-export.js), les fichiers Excel des résultats
     (resultats/resultats-excel.js) et, pour les .docx, par paquetWord (coeur/fichiers-word.js), par où passent le
     cahier journal (journee/cahier-journal-word.js) et l'Atelier (atelier/atelier-word.js). */
/** Le type d'un document Word (.docx), donné à l'archive quand l'appelant n'en dit pas d'autre. */
const TYPE_WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Écriture d'un zip (un .docx, un .xlsx) : `Zip.creer({ "chemin": texte ou octets }, type)` rend le fichier (Blob), du
 *  type donné (un document Word si rien n'est dit) ; `Zip.creerCompresse`, le même, compressé. */
const Zip = {
  /** @type {?Uint32Array} la table du calcul, faite au premier emploi */
  crcT: null,
  /** Calcule la somme de contrôle (CRC-32) d'un contenu. @param {Uint8Array} octets */
  crc(octets) {
    if (!this.crcT) {
      this.crcT = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let valeur = n;
        for (let k = 0; k < 8; k++) valeur = valeur & 1 ? 0xedb88320 ^ (valeur >>> 1) : valeur >>> 1;
        this.crcT[n] = valeur >>> 0;
      }
    }
    const table = this.crcT;
    let somme = 0xffffffff;
    for (let i = 0; i < octets.length; i++) somme = table[(somme ^ octets[i]) & 0xff] ^ (somme >>> 8);
    return (somme ^ 0xffffffff) >>> 0;
  },
  /** Fabrique une archive zip à partir de fichiers, sans les compresser ; `type` dit ce qu'elle est (un .docx par
   *  défaut, un .xlsx…). @param {Object<string, string | Uint8Array>} fichiers chemin dans l'archive → texte ou octets
   *  @param {string} [type] */
  creer(fichiers, type = TYPE_WORD) {
    return assemblerLeZip(
      Object.entries(fichiers).map(([nom, contenu]) => entreeDuZip(nom, contenu)),
      type
    );
  },
  /** La même archive, chaque fichier compressé quand il y gagne (une image déjà compressée est gardée telle quelle).
   *  « mimetype », la sorte d'un document LibreOffice, ne se compresse jamais : la norme le veut lisible.
   *  @param {Object<string, string | Uint8Array>} fichiers @param {string} [type] @returns {Promise<Blob>} */
  async creerCompresse(fichiers, type = TYPE_WORD) {
    const entrees = [];
    for (const [nom, contenu] of Object.entries(fichiers)) {
      const entree = entreeDuZip(nom, contenu),
        flux = new Blob([/** @type {BlobPart} */ (entree.donnees)]).stream(),
        reduites = new Response(flux.pipeThrough(new CompressionStream("deflate-raw"))),
        compressees = new Uint8Array(await reduites.arrayBuffer());
      if (nom !== "mimetype" && compressees.length < entree.donnees.length) {
        entree.donnees = compressees;
        entree.methode = 8;
      }
      entrees.push(entree);
    }
    return assemblerLeZip(entrees, type);
  },
};

/** Un fichier de l'archive : son nom, ses octets tels qu'ils y seront écrits, la méthode (0 : tels quels ; 8 : compressés),
 *  sa taille et sa somme de contrôle avant compression.
 *  @typedef {{nom: Uint8Array, donnees: Uint8Array, methode: number, taille: number, somme: number}} EntreeDuZip */

/** Prépare un fichier, sans compression. @param {string} nom @param {string | Uint8Array} contenu @returns {EntreeDuZip} */
function entreeDuZip(nom, contenu) {
  const enOctets = new TextEncoder(),
    donnees = typeof contenu === "string" ? enOctets.encode(contenu) : contenu;
  return { nom: enOctets.encode(nom), donnees, methode: 0, taille: donnees.length, somme: Zip.crc(donnees) };
}

/** Assemble l'archive : les fichiers à la suite, puis un répertoire central qui les liste (leur nom, leur taille, où ils
 *  commencent). @param {EntreeDuZip[]} entrees @param {string} type @returns {Blob} */
function assemblerLeZip(entrees, type) {
  const parts = [],
    centre = [];
  let position = 0;
  for (const { nom, donnees, methode, taille, somme } of entrees) {
    // en-tête propre au fichier : sa méthode, le drapeau 0x0800 (noms en UTF-8), la somme de contrôle et les tailles
    const enteteLocale = new DataView(new ArrayBuffer(30));
    enteteLocale.setUint32(0, 0x04034b50, true);
    enteteLocale.setUint16(4, 20, true);
    enteteLocale.setUint16(6, 0x0800, true);
    enteteLocale.setUint16(8, methode, true);
    enteteLocale.setUint32(14, somme, true);
    enteteLocale.setUint32(18, donnees.length, true);
    enteteLocale.setUint32(22, taille, true);
    enteteLocale.setUint16(26, nom.length, true);
    // la ligne du répertoire central : mêmes infos, plus la position du fichier dans l'archive
    const enteteCentrale = new DataView(new ArrayBuffer(46));
    enteteCentrale.setUint32(0, 0x02014b50, true);
    enteteCentrale.setUint16(4, 20, true);
    enteteCentrale.setUint16(6, 20, true);
    enteteCentrale.setUint16(8, 0x0800, true);
    enteteCentrale.setUint16(10, methode, true);
    enteteCentrale.setUint32(16, somme, true);
    enteteCentrale.setUint32(20, donnees.length, true);
    enteteCentrale.setUint32(24, taille, true);
    enteteCentrale.setUint16(28, nom.length, true);
    enteteCentrale.setUint32(42, position, true);
    parts.push(enteteLocale.buffer, nom, donnees);
    centre.push(enteteCentrale.buffer, nom);
    position += 30 + nom.length + donnees.length;
  }
  // fin d'archive : nombre de fichiers, taille et position du répertoire central
  const tailleCentre = centre.reduce((cumul, morceau) => cumul + morceau.byteLength, 0),
    finArchive = new DataView(new ArrayBuffer(22));
  finArchive.setUint32(0, 0x06054b50, true);
  finArchive.setUint16(8, entrees.length, true);
  finArchive.setUint16(10, entrees.length, true);
  finArchive.setUint32(12, tailleCentre, true);
  finArchive.setUint32(16, position, true);
  // des octets écrits ici ou donnés par l'appelant, jamais une mémoire partagée (SharedArrayBuffer) : une part de Blob
  return new Blob(/** @type {BlobPart[]} */ ([...parts, ...centre, finArchive.buffer]), { type });
}

export { Zip };
