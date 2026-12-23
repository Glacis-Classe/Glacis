/* Démarrage : ce que le programme pose dans la fenêtre, sans que TypeScript le connaisse d'avance (le principe est celui
   de coeur/navigateur.d.ts ; rien ici n'est fabriqué dans la page : ce fichier décrit seulement, pour le vérificateur). */

interface Window {
  /** La vitrine : l'objet figé que démarrage/vitrine.js pose pour les scénarios (écrit par build/vitrine.py). */
  Glacis?: object;
}
