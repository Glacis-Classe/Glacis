# atelier/ : composer des fiches d'exercices à taille réelle

L'**Atelier** sert à composer des fiches (A5 ou A4) à la taille réelle de la page : poser des textes, des lignes Seyès, des
images, des opérations posées, des tableaux, du matériel de numération ; les enregistrer (« Mes fiches »), les imprimer ou en
faire un PDF ou un document Word. Il contient aussi une **banque** de fiches prêtes, de la GS au CM2.

## Par où commencer la lecture

1. `atelier.js` : le socle de l'Atelier (constantes, état, calage sur la grille, brouillon). L'objet `Atelier` est écrit en
   **une vingtaine de fichiers** (`declarerPartie` : un fichier ajoute des membres, il n'en remplace aucun) ; le début de
   `atelier.js` les liste.
2. `atelier-geometrie*.js`, puis `atelier-dessins*.js` : ce que mesure chaque type d'élément, puis comment il se dessine.

## Les modules

| Module | Rôle |
|---|---|
| `atelier-ecran.js` | la barre du haut, les volets, les pages |
| `atelier-ruban.js`, `atelier-mise-en-forme.js` | le ruban de mise en forme et ce que ses boutons font au texte, aux cases |
| `atelier-reglages.js`, `atelier-reglages-champs-*.js` | le volet de droite qui règle la page ou l'élément choisi, et les champs de chaque type d'élément |
| `atelier-gestes.js`, `atelier-gestes-*.js` | poser, déplacer, redimensionner ; écrire sur la page ; mettre des images ; la taille de chaque sorte d'élément |
| `atelier-historique.js` | annuler et rétablir |
| `atelier-fiches.js` | « Mes fiches » : enregistrer, charger, le brouillon, le contrôle des fiches relues |
| `atelier-fiches-banque.js`, `atelier-fiches-liste.js`, `atelier-fiches-fenetre.js` | fabriquer une fiche de la banque ; les filtres et les cartes ; la fenêtre « Fiches » et ses boutons |
| `atelier-impression.js` | imprimer ou enregistrer en PDF |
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
