// Ce que Glacis emploie de @cantoo/pdf-lib : lire les objets d'un PDF, les réécrire, rien d'autre (ni polices, ni
// images, ni formulaires). Chemins relatifs : le paquet n'ouvre pas ses fichiers intérieurs par leur nom.
export { default as PDFParser } from "./node_modules/@cantoo/pdf-lib/es/core/parser/PDFParser.js";
export { default as PDFStreamWriter } from "./node_modules/@cantoo/pdf-lib/es/core/writers/PDFStreamWriter.js";
export { default as PDFHeader } from "./node_modules/@cantoo/pdf-lib/es/core/document/PDFHeader.js";
export { default as PDFArray } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFArray.js";
export { default as PDFDict } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFDict.js";
export { default as PDFName } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFName.js";
export { default as PDFNumber } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFNumber.js";
export { default as PDFRawStream } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFRawStream.js";
export { default as PDFRef } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFRef.js";
export { default as PDFStream } from "./node_modules/@cantoo/pdf-lib/es/core/objects/PDFStream.js";
export { decodePDFRawStream } from "./node_modules/@cantoo/pdf-lib/es/core/streams/decode.js";
