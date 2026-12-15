# coeur/ : le socle de Glacis

Ce dossier contient ce dont **tous les écrans ont besoin** : garder les données de la classe, ouvrir des fenêtres, afficher
la barre de menus et le dock, protéger par un code, sauvegarder, écrire à l'encre. Un mot à connaître : le **socle** est la
couche du bas du code. Les autres dossiers (journée, tableaux, rituels…) s'appuient sur lui ; lui ne s'appuie sur aucun d'eux.

## Par où commencer la lecture

1. `crochets.js` : les **accroches**. Un module annonce « il vient de se passer ceci » (`Crochets.annoncer`), les autres
   s'abonnent (`Crochets.sur`). C'est ainsi que les modules se parlent sans se connaître.
2. `stockage.js` : la mémoire de la classe. `Store` (les données en mémoire), `Dossier` (le dossier « Glacis » sur le
   disque), `IDB` (la base du navigateur) ; `declarerDonnee` inscrit une nouvelle donnée.
3. `vues.js` : un écran (Accueil, Tableaux, Rituels, Préparer…) se **déclare** (`declarerVue`) ; le socle l'affiche
   sans le connaître.

## Les modules principaux

| Module | Rôle |
|---|---|
| `page.js` | les outils de la page : `$` (chercher un élément), `el` (en fabriquer un), `esc` (échapper un texte) |
| `temps.js` | l'horloge de la page, les dates et deux petits outils de texte (`majuscule`, `texteDeRecherche`) |
| `preferences.js` | les réglages de l'interface : un fichier, une section par module (`Prefs`) |
| `panneaux.js`, `fenetres.js`, `dialogues.js` | ouvrir, déplacer, fermer les fenêtres volantes ; les boîtes de dialogue intégrées |
| `acces-rapides.js`, `navigation.js`, `lanceur.js` | la barre de menus en haut, le dock à droite, ce qui s'y épingle |
| `edition.js` | la page est celle de la **classe** ou celle du **remplaçant**, ou la **version en ligne** |
| `en-ligne.js` | dans la version en ligne, les fonctions de la version installée sont grisées et montrent un aperçu |
| `code-protection.js`, `sauvegardes.js`, `mises-a-jour.js` | le code de protection, les copies de sauvegarde, les mises à jour |
| `encre.js`, `mode-tbi.js`, `mode-leger.js` | écrire à l'encre ; mode tableau interactif ; mode pour PC anciens |
| `icones.js`, `icones-illustrees.js`, `icones-outils.js` | les pictogrammes dessinés en code |
| `actions.js`, `visites.js` | les registres de l'assistant (actions proposées, visites guidées) |
| `xlsx-lecture.js`, `zip.js` | lire et fabriquer les fichiers Word et Excel, sans bibliothèque |

Les feuilles de style du dossier (`verre-liquide.css`, `navigation.css`, `fenetres.css`…) vont avec le module du même nom.
`navigateur.d.ts` ne fabrique rien : il décrit à TypeScript ce que le navigateur et l'application ajoutent à la page
(choisir un dossier, commandes de l'application…), pour la vérification des types du cœur (`npm run types`).

## Ce que ce dossier ne fait pas

- Il ne contient **aucun écran de classe** : la journée, les tableaux, les rituels, Préparer ont leur dossier.
- Il n'emploie **rien hors de `coeur/`** (règle des trois couches, `docs/REGLES_DU_CODE.md`). Pour agir sur un écran, c'est
  l'écran qui s'inscrit auprès du socle (`declarerVue`, `declarerDonnee`, accroches), jamais l'inverse.
- Il ne lance pas la classe : le lancement est dans `demarrage/`.
