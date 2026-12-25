/* Navigateur (documents) : ce que le lecteur de documents et l'impression emploient sans que TypeScript le connaisse
   d'avance (vérification des types, jsconfig.json). Rien ici n'est fabriqué dans la page : ce fichier décrit seulement,
   pour le vérificateur.
   · pdf.js (le lecteur de PDF), chargé à la première ouverture d'un PDF par documents/documents.js ;
   · l'indicateur posé par les essais automatiques pour que « Imprimer » ne parte pas à l'imprimante. */

/** Ce que Glacis emploie de pdf.js ; le reste de la bibliothèque n'est pas décrit. */
interface BibliothequePdf {
  GlobalWorkerOptions: { workerSrc: string; workerPort?: Worker };
  getDocument(source: object): { promise: Promise<DocumentPdf> };
}

/** Un PDF ouvert par pdf.js. */
interface DocumentPdf {
  numPages: number;
  getPage(numero: number): Promise<PagePdf>;
  destroy(): unknown;
}

/** Une page vue à une échelle : sa taille en pixels. */
interface VuePdf {
  width: number;
  height: number;
  /** Un point de la page vue, dans le repère du PDF. */
  convertToPdfPoint(x: number, y: number): number[];
  /** Un point du PDF, dans la page vue. */
  convertToViewportPoint(x: number, y: number): number[];
}

/** Un dessin de page en cours : sa fin, et de quoi l'arrêter. */
interface RenduPdf {
  promise: Promise<void>;
  cancel(): void;
}

/** Une page d'un PDF : sa vue à une échelle, son dessin, son texte (position de chaque morceau). */
interface PagePdf {
  getViewport(options: { scale: number }): VuePdf;
  render(options: { canvasContext: CanvasRenderingContext2D | null; viewport: VuePdf }): RenduPdf;
  getTextContent(): Promise<{ items: Array<{ str: string; transform: number[]; hasEOL?: boolean; width: number }> }>;
}

interface Window {
  pdfjsLib?: BibliothequePdf;
  /** Posé à vrai par les essais automatiques : la page prépare l'impression mais ne l'envoie pas. */
  __sansImpression?: boolean;
}

declare const pdfjsLib: BibliothequePdf;
