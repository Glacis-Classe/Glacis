/* Outils et tableaux : ce que ces écrans emploient sans que TypeScript le connaisse d'avance (le principe est celui de
   coeur/navigateur.d.ts ; rien ici n'est fabriqué dans la page : ce fichier décrit seulement, pour le vérificateur).
   · la fenêtre flottante « image dans l'image » de Chrome et Edge, où le minuteur se détache ;
   · select() sur un élément trouvé par un sélecteur de champ (« input.celluleNombre » et autres) : la recherche rend un
     HTMLElement, le champ le sait, TypeScript non. */

interface Window {
  /** La fenêtre flottante au-dessus des autres logiciels (Chrome et Edge seulement). */
  documentPictureInPicture?: { requestWindow(options?: { width?: number; height?: number }): Promise<Window> };
}

interface HTMLElement {
  /** Sélectionne le texte du champ (présent seulement quand l'élément est un champ de saisie). */
  select?(): void;
}
