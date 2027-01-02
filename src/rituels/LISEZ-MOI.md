# rituels/ : les rituels de classe

Un **rituel** est une courte activité répétée chaque jour : calcul mental, Flash Maths, nombre du jour, lecture flash, mot et
phrase du jour, problèmes. L'onglet Rituels en propose six, du niveau GS au CM2, avec des séries de cartes tirées au sort,
des progressions modifiables, l'impression et l'enregistrement en PDF.

## Par où commencer la lecture

1. `onglet-rituels.js` : l'onglet lui-même (`Rituels` : barre des onglets, niveau, paliers, rendu du rituel choisi). Il
   n'importe aucun rituel : ce qu'il appelle lui est inscrit.
2. `rituels-registre.js` : la liste des six rituels de l'onglet (identifiant, nom, description, rendu), dans l'ordre, et,
   à la fin, toutes les inscriptions auprès de l'onglet et des problèmes.
3. `rituels.js` : les réglages des rituels (section « rituels » des préférences) et les tirages au hasard (`alea`,
   `choix`) que tous emploient.
4. `rituels-multi-niveaux.js` : le socle des rituels en cartes (niveau et palier de la classe, couleurs, représentations).

`rituels-couleurs.js` tient les couleurs des dessins et des fiches imprimées que plusieurs de ces modules emploient.

## Les modules principaux

| Module                                                             | Rôle                                                                                                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `rituel-calcul.js`, `rituel-nombre.js`, `rituel-lecture.js`        | trois des six rituels : calcul mental, nombre du jour, lecture flash                                                                        |
| `rituel-flash.js`, `rituel-mot.js`                                 | Flash Maths, Mot et phrase du jour (et la cursive sur Seyès) : des parties de `Rituels`                                                     |
| `serie-de-cartes.js`, `cartes-des-rituels.js`                      | la série de cartes (`RitSerie` : tirage, fiche plastifiée, impression) ; les cartes et le chronomètre (`RitCartes`, `RitChrono`)            |
| `procedures-calcul.js`, `procedure-panneau.js`                     | les procédures de calcul mental par objectif (des données) et leur panneau « Comment je fais ? » au TBI                                     |
| `rituel-date.js`, `rituel-fluence.js`                              | des cartes de date et de fluence, reprises par les autres rituels                                                                           |
| `nombre-de-la-periode.js`                                          | le nombre proposé, commun aux cartes et à la fleur : plus grand nombre de la période ou limite choisie, entiers et décimaux en alternance au CM |
| `fleur-des-nombres.js`, `fleur-fiche-textes.js`, `fleur-tirage.js` | la Fleur des nombres : un nombre montré de plusieurs façons ; ses petits morceaux de HTML (fraction, voisins) et le style de sa fiche ; le tirage du nombre du cœur |
| `problemes.js` et `problemes-*.js`                                 | le rituel de problèmes : données, énoncés (trois tables et leurs outils), schémas en barres, « Manipuler » (le tapis et ses gestes)         |
| `progression*.js`, `calculs-*.js`, `profils-niveaux.js`            | les progressions proposées (modifiables), leur fiche, leurs objectifs de calcul ; les profils de niveau du cours double                     |
| `seances.js`, `seances-*.js`                                       | les séances de chaque onglet : réglages et tirages, leurs contrôles, leur menu, leur reprise                                                |
| `organisation.js`                                                  | les six entrées de l'onglet (rituels visibles ou masqués)                                                                                   |
| `commandes.js`, `aide.js`, `garder-imprimer.js`, `pdf.js`          | les commandes communes, les bulles du « ? », garder et imprimer la série, enregistrer en PDF                                                |

## Ce que ce dossier ne fait pas

- Il ne contient pas les outils (minuteur, balance…) : ils sont dans `outils/`.
- Les progressions proposées n'imposent ni calendrier ni mesure automatique des acquis (`progression-banque.js`).
- Aucune boucle de modules : les rituels appellent `Rituels.rendre`, mais l'onglet ne les importe pas ; le registre est
  le seul endroit qui les nomme tous et qui les inscrit (décembre 2026).
