/* Thèmes : ce que le décor d'un thème garde sur ses éléments, sans que TypeScript le connaisse d'avance (le principe est
   celui de coeur/navigateur.d.ts ; rien ici n'est fabriqué dans la page : ce fichier décrit seulement, pour le
   vérificateur). */

interface HTMLElement {
  /** Le dessin d'un thème posé dans cette boîte du décor (themes-importes.js) : sert à reconnaître qu'il a changé. */
  _ill?: object;
}
