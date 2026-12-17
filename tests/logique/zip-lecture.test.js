// couvre: coeur/xlsx-lecture.js coeur/zip.js
/* Lecture d'une archive ZIP (coeur/xlsx-lecture.js, lireZip) : un .docx ou un .xlsx peut venir d'un collègue. Ce qui est
   lu est relu tel qu'écrit (archive de Glacis, sans compression, et archive compressée comme celles de Word et Excel) ;
   une archive abîmée ou piégée est refusée par un message clair, sans erreur technique ; une « bombe » (quelques Ko
   qui se déplient en centaines de Mo) est arrêtée à la limite, par fichier et pour toute l'archive. */
import "./page-vide.mjs";
import zlib from "node:zlib";
import { bloc, egal, vrai } from "./verifications.mjs";
import { lireZip, ZIP_TAILLE_MAX_FICHIER, ZIP_TAILLE_MAX_TOTALE } from "../../src/coeur/xlsx-lecture.js";
import { Zip } from "../../src/coeur/zip.js";

const MEGA = 1024 * 1024;

/** Une archive compressée (méthode 8, « deflate ») comme Word ou Excel en écrivent : en-têtes locaux, répertoire
 *  central, fin de répertoire. La somme de contrôle est laissée à 0 : lireZip ne la lit pas.
 *  @param {Object<string, Buffer>} fichiers nom → contenu */
function archiveCompressee(fichiers) {
  const locaux = [],
    centraux = [];
  let position = 0;
  for (const [nom, contenu] of Object.entries(fichiers)) {
    const nomOctets = Buffer.from(nom),
      compresse = zlib.deflateRawSync(contenu);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(compresse.length, 18);
    local.writeUInt32LE(contenu.length, 22);
    local.writeUInt16LE(nomOctets.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(compresse.length, 20);
    central.writeUInt32LE(contenu.length, 24);
    central.writeUInt16LE(nomOctets.length, 28);
    central.writeUInt32LE(position, 42);
    locaux.push(local, nomOctets, compresse);
    centraux.push(central, nomOctets);
    position += 30 + nomOctets.length + compresse.length;
  }
  const repertoire = Buffer.concat(centraux),
    fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(Object.keys(fichiers).length, 8);
  fin.writeUInt16LE(Object.keys(fichiers).length, 10);
  fin.writeUInt32LE(repertoire.length, 12);
  fin.writeUInt32LE(position, 16);
  return Buffer.concat([...locaux, repertoire, fin]);
}

/** Les octets d'un Buffer de Node, en ArrayBuffer à lui seul (comme un fichier lu dans le navigateur). */
const tampon = octets => octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength);

/** Le message de l'erreur que rend une promesse, ou « aucune erreur ». */
async function messageDErreur(promesse) {
  try {
    await promesse;
    return "aucune erreur";
  } catch (erreur) {
    return erreur.message;
  }
}

bloc("archive de Glacis (sans compression) relue telle qu'écrite", async () => {
  const fichier = Zip.creer({
    "word/document.xml": "<w:document>été</w:document>",
    "media/a.bin": new Uint8Array([1, 2, 3]),
  });
  const zip = await lireZip(await fichier.arrayBuffer());
  egal(zip.noms(), ["word/document.xml", "media/a.bin"]);
  egal(await zip.texte("word/document.xml"), "<w:document>été</w:document>");
  egal([...(await zip.octets("media/a.bin"))], [1, 2, 3]);
  egal(await zip.octets("absent.xml"), null, "fichier absent : null");
  egal(await zip.octets("constructor"), null, "un nom du prototype d'Object n'est pas un fichier");
});

bloc("archive compressée (comme Word et Excel) relue telle qu'écrite", async () => {
  const zip = await lireZip(
    tampon(archiveCompressee({ "xl/workbook.xml": Buffer.from("<workbook>classeur</workbook>") }))
  );
  egal(await zip.texte("xl/workbook.xml"), "<workbook>classeur</workbook>");
});

bloc("bombe : un fichier qui se déplie au-delà de la limite est arrêté", async () => {
  const bombe = archiveCompressee({ "word/document.xml": Buffer.alloc(ZIP_TAILLE_MAX_FICHIER + MEGA) });
  vrai(bombe.length < MEGA, "la bombe pèse moins d'un Mo compressée");
  const zip = await lireZip(tampon(bombe));
  egal(
    await messageDErreur(zip.texte("word/document.xml")),
    "fichier trop gros une fois décompressé : il n'est pas lu"
  );
});

bloc("bombe en plusieurs fichiers : la limite vaut pour toute l'archive", async () => {
  const taille = ZIP_TAILLE_MAX_FICHIER - MEGA,
    nombre = Math.floor(ZIP_TAILLE_MAX_TOTALE / taille) + 1,
    fichiers = {};
  for (let rang = 0; rang < nombre; rang++) fichiers[`media/image${rang}.png`] = Buffer.alloc(taille);
  const zip = await lireZip(tampon(archiveCompressee(fichiers)));
  for (let rang = 0; rang < nombre - 1; rang++)
    egal((await zip.octets(`media/image${rang}.png`)).length, taille, `fichier ${rang} : sous la limite, lu`);
  egal(
    await messageDErreur(zip.octets(`media/image${nombre - 1}.png`)),
    "fichier trop gros une fois décompressé : il n'est pas lu",
    "le fichier de trop est refusé"
  );
});

bloc("archive abîmée ou piégée : refusée par un message clair", async () => {
  const saine = archiveCompressee({ "word/document.xml": Buffer.from("<w:document/>") });
  const abime = "fichier abîmé : son contenu ne se lit pas";
  // le répertoire central annoncé plus loin que la fin du fichier
  const repertoireDehors = Buffer.from(saine);
  repertoireDehors.writeUInt32LE(saine.length + 1000, saine.length - 6);
  egal(await messageDErreur(lireZip(tampon(repertoireDehors))), abime, "répertoire hors du fichier");
  // une taille compressée plus grande que le fichier
  const tailleDehors = Buffer.from(saine),
    debutRepertoire = saine.readUInt32LE(saine.length - 6);
  tailleDehors.writeUInt32LE(0xffffffff, debutRepertoire + 20);
  const zip = await lireZip(tampon(tailleDehors));
  egal(await messageDErreur(zip.texte("word/document.xml")), abime, "taille compressée hors du fichier");
  // le début d'un fichier qui n'est pas un en-tête local
  const enteteFaux = Buffer.from(saine);
  enteteFaux.writeUInt32LE(5, debutRepertoire + 42);
  egal(
    await messageDErreur((await lireZip(tampon(enteteFaux))).texte("word/document.xml")),
    abime,
    "en-tête local faux"
  );
  // un fichier tronqué : la fin de répertoire est là, mais pas le répertoire
  egal(await messageDErreur(lireZip(tampon(saine.subarray(debutRepertoire + 10)))), abime, "archive tronquée");
});
