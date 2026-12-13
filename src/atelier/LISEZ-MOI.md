# atelier/ : composer des fiches d'exercices à taille réelle

L'**Atelier** sert à composer des fiches (A5 ou A4) à la taille réelle de la page : poser des textes, des lignes Seyès, des
images, des opérations posées, des tableaux, du matériel de numération ; les enregistrer (« Mes fiches »), les imprimer ou en
faire un PDF ou un document Word. Il contient aussi une **banque** de fiches prêtes, de la GS au CM2.

## Par où commencer la lecture

1. `atelier.js` : le socle de l'Atelier (constantes, état, calage sur la grille, brouillon). L'objet `Atelier` est écrit en
   **sept fichiers** (`declarerPartie` : un fichier ajoute des membres, il n'en remplace aucun) ; le début de `atelier.js`
   les liste.
2. `atelier-geometrie.js`, puis `atelier-dessins.js` : ce que mesure chaque type d'élément, puis comment il se dessine.

## Les modules

| Module | Rôle |
|---|---|
| `atelier-ecran.js` | la barre du haut, les volets, les pages, le ruban de mise en forme |
| `atelier-reglages.js` | le volet de droite qui règle la page ou l'élément choisi |
| `atelier-gestes.js` | poser, déplacer, redimensionner, écrire, mettre des images |
| `atelier-historique.js` | annuler et rétablir |
| `atelier-fiches.js` | la banque, « Mes fiches », le brouillon, l'impression |
| `atelier-word.js` | la fiche en document Word (.docx) |
| `atelier-aide.js` | les bulles du « ? » |
| `banque.js` | le classement des fiches et les outils pour les écrire |
| `banque-francais.js`, `banque-maths.js`, `banque-histoire.js`, `banque-langues.js`, `banque-sciences.js` | les fiches de la banque, par discipline (données seulement) |
| `imagier.js`, `imagier-donnees.js` | les dessins au trait faits en code, pour les fiches |
| `texte-riche.js` | un texte dont une partie est en gras, en couleur ou d'une autre taille |

## Ce que ce dossier ne fait pas

- Il n'écrit que **ses** fiches (donnée `atelier`, fichier `fiches.json` du sous-dossier `atelier` de la classe) ; les fiches
  de préparation de Préparer sont une autre donnée, dans `preparer/`.
- Il ne contient pas la mise en page commune d'impression des fiches de Préparer : celle-ci est dans `documents/`.
- Les modules de la banque ne contiennent que des **données** : aucun écran.
