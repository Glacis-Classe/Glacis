/* Navigateur (lecture) : ce que le coloriage des PDF emploie de la bibliothèque @cantoo/pdf-lib (vendor/pdf-ecriture/),
   sans que TypeScript la connaisse d'avance (vérification des types, jsconfig.json). Rien ici n'est fabriqué dans la page :
   ce fichier décrit seulement, pour le vérificateur. La bibliothèque est chargée au premier PDF colorié, par
   lecture/pdf-bibliotheque.js. Un « objet » d'un PDF est un nombre, un nom, une liste, un dictionnaire, un flux
   (dictionnaire suivi d'octets) ou un renvoi vers un autre objet (PDFRef). */

/** Un objet quelconque d'un PDF. */
interface ObjetPdf {
  toString(): string;
}
interface NomPdf extends ObjetPdf {
  /** Le nom avec sa barre (« /Type0 »). */
  asString(): string;
  /** Le nom sans sa barre, caractères spéciaux décodés. */
  decodeText(): string;
}
interface NombrePdf extends ObjetPdf {
  asNumber(): number;
}
interface RenvoiPdf extends ObjetPdf {
  readonly objectNumber: number;
}
interface ListePdf extends ObjetPdf {
  size(): number;
  asArray(): ObjetPdf[];
  /** L'élément d'un rang, renvoi suivi. */
  lookup(rang: number): ObjetPdf | undefined;
}
interface DictionnairePdf extends ObjetPdf {
  entries(): Array<[NomPdf, ObjetPdf]>;
  get(cle: NomPdf): ObjetPdf | undefined;
  set(cle: NomPdf, contenu: ObjetPdf): void;
  /** Le contenu d'une clé, renvoi suivi. */
  lookup(cle: NomPdf): ObjetPdf | undefined;
}
interface FluxPdf extends ObjetPdf {
  dict: DictionnairePdf;
  getContents(): Uint8Array;
}
/** Une page : son dictionnaire, et ses ressources (polices, images) reprises au besoin de la page mère. */
interface FeuillePdf extends DictionnairePdf {
  Resources(): DictionnairePdf | undefined;
}
interface ArbreDesPagesPdf extends DictionnairePdf {
  traverse(visiteur: (noeud: DictionnairePdf) => void): void;
}
/** Tous les objets d'un PDF ouvert. */
interface ContextePdf {
  header: object;
  trailerInfo: { Root?: ObjetPdf; Encrypt?: ObjetPdf };
  lookup(renvoi: ObjetPdf | undefined): ObjetPdf | undefined;
  register(objet: ObjetPdf): RenvoiPdf;
  assign(renvoi: RenvoiPdf, objet: ObjetPdf): void;
  delete(renvoi: RenvoiPdf): void;
  /** Un flux neuf, compressé. */
  flateStream(contenu: Uint8Array): FluxPdf;
}

/** Une classe de la bibliothèque, employée pour reconnaître un objet (« x instanceof EcriturePdf.PDFArray »). */
interface ClassePdf<Objet> {
  [Symbol.hasInstance](objet: unknown): objet is Objet;
}

/** Ce que Glacis emploie de la bibliothèque ; le reste n'est pas décrit. */
interface BibliothequeEcriturePdf {
  PDFParser: {
    forBytesWithOptions(octets: Uint8Array, objetsParTour: number): { parseDocument(): Promise<ContextePdf> };
  };
  PDFStreamWriter: {
    forContext(contexte: ContextePdf, objetsParTour: number): { serializeToBuffer(): Promise<Uint8Array> };
  };
  PDFHeader: { forVersion(majeure: number, mineure: number): object };
  PDFName: ClassePdf<NomPdf> & { of(nom: string): NomPdf };
  PDFNumber: ClassePdf<NombrePdf>;
  PDFArray: ClassePdf<ListePdf>;
  PDFDict: ClassePdf<DictionnairePdf>;
  PDFRef: ClassePdf<RenvoiPdf>;
  PDFStream: ClassePdf<FluxPdf>;
  PDFRawStream: ClassePdf<FluxPdf & { transform?: unknown }>;
  decodePDFRawStream(flux: FluxPdf): { decode(): Uint8Array };
}

interface Window {
  EcriturePdf?: BibliothequeEcriturePdf;
}

declare const EcriturePdf: BibliothequeEcriturePdf;
