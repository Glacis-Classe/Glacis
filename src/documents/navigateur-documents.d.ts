/* Navigateur (documents) : ce que le lecteur de documents et l'impression emploient sans que TypeScript le connaisse
   d'avance (vérification des types, jsconfig.json). Rien ici n'est fabriqué dans la page : ce fichier décrit seulement,
   pour le vérificateur.
   · pdf.js (le lecteur de PDF), chargé à la première ouverture d'un PDF par documents/documents.js ;
   · l'indicateur posé par les essais automatiques pour que « Imprimer » ne parte pas à l'imprimante. */

/** Ce que Glacis emploie de pdf.js ; le reste de la bibliothèque n'est pas décrit. */
interface BibliothequePdf {
  GlobalWorkerOptions: { workerSrc: string; workerPort?: Worker };
  getDocument(source: object): { promise: Promise<any> };
  [autre: string]: any;
}

interface Window {
  pdfjsLib?: BibliothequePdf;
  /** Posé à vrai par les essais automatiques : la page prépare l'impression mais ne l'envoie pas. */
  __sansImpression?: boolean;
}

declare const pdfjsLib: BibliothequePdf;
