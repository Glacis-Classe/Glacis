/* Zip : fabriquer un fichier zip non compressé (les .docx du cahier journal, les .xlsx de l'emploi du temps, des résultats
   et des niveaux de la classe). La lecture d'un zip est dans xlsx-lecture.js (lireZip).
   Couche : socle (coeur/). N'emploie rien.
   Données : aucune ; rend un Blob.
   Accroches : aucune.
   Pourquoi ainsi : sans compression, l'écriture tient en une centaine de lignes et n'a besoin d'aucune bibliothèque ;
     Word et Excel ouvrent ces fichiers ; employé par l'emploi du temps (journee/edt-excel-export.js), les fichiers Excel des résultats
     (resultats/resultats-excel.js) et, pour les .docx, par paquetWord (coeur/fichiers-word.js), par où passent le
     cahier journal (journee/cahier-journal-word.js) et l'Atelier (atelier/atelier-word.js). */
/** Le type d'un document Word (.docx), donné à l'archive quand l'appelant n'en dit pas d'autre. */
const TYPE_WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Écriture d'un zip non compressé (un .docx, un .xlsx) : `Zip.creer({ "chemin": texte ou octets }, type)` rend le
 *  fichier (Blob), du type donné (un document Word si rien n'est dit). */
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
  /** Fabrique une archive zip à partir de fichiers ; `type` dit ce qu'elle est (un .docx par défaut, un .xlsx…).
   *  @param {Object<string, string | Uint8Array>} fichiers chemin dans l'archive → texte ou octets @param {string} [type] */
  creer(fichiers, type = TYPE_WORD) {
    // un zip = les fichiers à la suite, puis un répertoire central qui les liste (leur nom, leur taille, où ils commencent)
    const enc = new TextEncoder(),
      parts = [],
      centre = [];
    let position = 0;
    for (const [nom, contenu] of Object.entries(fichiers)) {
      // en-tête propre au fichier : méthode 0 (stocké sans compression), drapeau 0x0800 (noms en UTF-8), somme de contrôle et tailles
      const nomOctets = enc.encode(nom),
        donnees = typeof contenu === "string" ? enc.encode(contenu) : contenu,
        crc = this.crc(donnees);
      const enteteLocale = new DataView(new ArrayBuffer(30));
      enteteLocale.setUint32(0, 0x04034b50, true);
      enteteLocale.setUint16(4, 20, true);
      enteteLocale.setUint16(6, 0x0800, true);
      enteteLocale.setUint16(8, 0, true);
      enteteLocale.setUint32(14, crc, true);
      enteteLocale.setUint32(18, donnees.length, true);
      enteteLocale.setUint32(22, donnees.length, true);
      enteteLocale.setUint16(26, nomOctets.length, true);
      // la ligne du répertoire central : mêmes infos, plus la position du fichier dans l'archive
      const enteteCentrale = new DataView(new ArrayBuffer(46));
      enteteCentrale.setUint32(0, 0x02014b50, true);
      enteteCentrale.setUint16(4, 20, true);
      enteteCentrale.setUint16(6, 20, true);
      enteteCentrale.setUint16(8, 0x0800, true);
      enteteCentrale.setUint32(16, crc, true);
      enteteCentrale.setUint32(20, donnees.length, true);
      enteteCentrale.setUint32(24, donnees.length, true);
      enteteCentrale.setUint16(28, nomOctets.length, true);
      enteteCentrale.setUint32(42, position, true);
      parts.push(enteteLocale.buffer, nomOctets, donnees);
      centre.push(enteteCentrale.buffer, nomOctets);
      position += 30 + nomOctets.length + donnees.length;
    }
    // fin d'archive : nombre de fichiers, taille et position du répertoire central
    const tailleCentre = centre.reduce((cumul, morceau) => cumul + morceau.byteLength, 0),
      finArchive = new DataView(new ArrayBuffer(22));
    const nombre = Object.keys(fichiers).length;
    finArchive.setUint32(0, 0x06054b50, true);
    finArchive.setUint16(8, nombre, true);
    finArchive.setUint16(10, nombre, true);
    finArchive.setUint32(12, tailleCentre, true);
    finArchive.setUint32(16, position, true);
    // des octets écrits ici ou donnés par l'appelant, jamais une mémoire partagée (SharedArrayBuffer) : une part de Blob
    return new Blob(/** @type {BlobPart[]} */ ([...parts, ...centre, finArchive.buffer]), { type });
  },
};

export { Zip };
