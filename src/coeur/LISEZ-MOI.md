# coeur/ : le socle de Glacis

Ce dossier contient ce dont **tous les écrans ont besoin** : garder les données de la classe, ouvrir des fenêtres, afficher
la barre de menus et le dock, protéger par un code, sauvegarder, écrire à l'encre. Un mot à connaître : le **socle** est la
couche du bas du code. Les autres dossiers (journée, tableaux, rituels…) s'appuient sur lui ; lui ne s'appuie sur aucun d'eux.

## Par où commencer la lecture

1. `crochets.js` : les **accroches**. Un module annonce « il vient de se passer ceci » (`Crochets.annoncer`), les autres
   s'abonnent (`Crochets.sur`). C'est ainsi que les modules se parlent sans se connaître.
2. `stockage.js` : la mémoire de la classe. `Store` (les données en mémoire), `Dossier` (le dossier « Glacis » sur le
   disque) ; `declarerDonnee` inscrit une nouvelle donnée. `stockage-navigateur.js` : ce que garde le navigateur
   (`DossierRetenu`, sa base ; `HorsLigne`, ce qui attend le retour du dossier) ; `cles-du-navigateur.js` : chacune de ses
   clés, si elle peut citer un élève et si elle ne vaut que pour une classe. Les autres voisins
   ajoutent leurs membres à `Store` et `Dossier` (`declarerPartie`) : `stockage-ecritures.js` (écrire), `stockage-fichiers.js`
   (lire le dossier), `stockage-postes.js` (deux postes sur le même dossier), `stockage-format.js` (numéro de format), `stockage-autre-classe.js`
   (choisir le dossier d'une autre classe ; `oubli-de-la-classe.js` efface la première du navigateur).
3. `vues.js` : un écran (Accueil, Tableaux, Rituels, Préparer…) se **déclare** (`declarerVue`) ; le socle l'affiche
   sans le connaître.

## Les modules principaux

| Module | Rôle |
|---|---|
| `page.js` | les outils de la page : `$` (chercher un élément), `el` (en fabriquer un), `esc` (échapper un texte) |
| `temps.js` | l'horloge de la page, les dates et deux petits outils de texte (`majuscule`, `texteDeRecherche`) |
| `preferences.js` | les réglages de l'interface : un fichier, une section par module (`Prefs`) |
| `panneaux.js`, `panneaux-gestes.js`, `fenetres.js`, `dialogues.js` | ouvrir, déplacer, fermer les fenêtres volantes (les gestes de déplacement et de taille sont à part) ; les boîtes de dialogue intégrées |
| `acces-rapides.js`, `navigation.js`, `lanceur.js` | la barre de menus en haut, le dock à droite, ce qui s'y épingle |
| `volet.js` | le volet : une zone calme à côté de l'écran de travail |
| `edition.js` | la page est celle de la **classe** ou celle du **remplaçant**, ou la **version en ligne** |
| `droits-acces.js`, `dossier-filtre.js`, `passage-remplacant.js`, `travail-remplacant.js`, `donnees-fermees.js` | le mode remplaçant : qui peut lire et écrire quoi, le dossier filtré, l'entrée et la sortie, son travail rangé à part, l'écran « Données fermées » |
| `en-ligne.js` | dans la version en ligne, les fonctions de la version installée sont grisées et montrent un aperçu |
| `code-protection.js`, `sauvegardes.js`, `mises-a-jour.js` | le code de protection, les copies de sauvegarde, les mises à jour |
| `sauvegardes-fichiers.js`, `sauvegardes-restauration.js`, `sauvegardes-reprise.js`, `sauvegardes-heritage.js`, `numeros-de-version.js`, `fiche-de-versions.js` | la suite de `sauvegardes.js` (quels fichiers, restaurer en deux temps, reprendre une restauration interrompue, ce qui reste d'aujourd'hui) et de `mises-a-jour.js` (numéros de version, fiche signée) |
| `encre.js`, `encre-traits.js`, `mode-tbi.js`, `mode-leger.js` | écrire à l'encre (les réglages et la feuille, puis le dessin et la gomme des traits) ; mode tableau interactif ; mode pour PC anciens |
| `icones.js`, `icones-illustrees.js`, `icones-outils.js` | les pictogrammes dessinés en code |
| `palette.js`, `coeur-couleurs.js` | les couleurs : celles de la charte offertes au code, puis les couleurs de dessin partagées |
| `actions.js`, `visites.js` | les registres de l'assistant (actions proposées, visites guidées) |
| `hasard.js` | mélanger une liste : le seul mélange de l'application, juste pour chaque élève |
| `tableau-csv.js` | proposer au téléchargement un tableau `.csv` : colonnes, guillemets, textes pris pour des formules |
| `telechargement.js` | proposer au téléchargement un fichier fabriqué dans la page |
| `xlsx-lecture.js`, `zip.js` | lire et fabriquer les fichiers Word et Excel, sans bibliothèque |
| `fichiers-word.js`, `fichiers-odt.js` | ouvrir un document Word ou LibreOffice, lire ses styles et ses attributs |

Les feuilles de style du dossier (`verre-liquide.css`, `navigation.css`, `fenetres.css`…) vont avec le module du même nom.
`navigateur.d.ts` ne fabrique rien : il décrit à TypeScript ce que le navigateur et l'application ajoutent à la page
(choisir un dossier, commandes de l'application…), pour la vérification des types du cœur (`npm run types`).

## Ce que ce dossier ne fait pas

- Il ne contient **aucun écran de classe** : la journée, les tableaux, les rituels, Préparer ont leur dossier.
- Il n'emploie **rien hors de `coeur/`** (règle des trois couches, `docs/REGLES_DU_CODE.md`). Pour agir sur un écran, c'est
  l'écran qui s'inscrit auprès du socle (`declarerVue`, `declarerDonnee`, accroches), jamais l'inverse.
- Il ne lance pas la classe : le lancement est dans `demarrage/`.
