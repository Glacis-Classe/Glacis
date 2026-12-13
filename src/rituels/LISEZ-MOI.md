# rituels/ : les rituels de classe

Un **rituel** est une courte activité répétée chaque jour : calcul mental, Flash Maths, nombre du jour, lecture flash, mot et
phrase du jour, problèmes. L'onglet Rituels en propose six, du niveau GS au CM2, avec des séries de cartes tirées au sort,
des progressions modifiables, l'impression et l'enregistrement en PDF.

## Par où commencer la lecture

1. `rituels-registre.js` : la liste des six rituels de l'onglet (identifiant, nom, description, rendu), dans l'ordre.
2. `rituels.js` : Flash Maths, les réglages des rituels (section « rituels » des préférences) et les tirages au hasard
   (`alea`, `choix`) que tous emploient.
3. `rituels-multi-niveaux.js` : le socle des rituels en cartes (niveau et palier de la classe, série de cartes `RitSerie`).

## Les modules principaux

| Module | Rôle |
|---|---|
| `rituel-calcul.js`, `rituel-nombre.js`, `rituel-lecture.js` | trois des six rituels : calcul mental, nombre du jour, lecture flash |
| `rituel-date.js`, `rituel-fluence.js` | des cartes de date et de fluence, reprises par les autres rituels |
| `fleur-des-nombres.js` | la Fleur des nombres : un nombre montré de plusieurs façons |
| `problemes.js` et `problemes-*.js` | le rituel de problèmes : données, énoncés, schémas en barres, « Manipuler » |
| `progression*.js`, `profils-niveaux.js` | les progressions proposées (modifiables) ; les profils de niveau du cours double |
| `seances.js` | les séances de chaque onglet : réglages et tirages |
| `organisation.js` | les six entrées de l'onglet (rituels visibles ou masqués) |
| `commandes.js`, `aide.js`, `garder-imprimer.js`, `pdf.js` | les commandes communes, les bulles du « ? », garder et imprimer la série, enregistrer en PDF |

## Ce que ce dossier ne fait pas

- Il ne contient pas les outils (minuteur, balance…) : ils sont dans `outils/`.
- Les progressions proposées n'imposent ni calendrier ni mesure automatique des acquis (`progression-banque.js`).
- Les rituels forment une boucle de modules assumée (tous appellent `Rituels.rendre`) ; le registre est le seul
  endroit qui les nomme tous.
