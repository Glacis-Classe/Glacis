# eleves/ : la liste de la classe, l'appel, la cantine, le tirage, les métiers

Ce dossier tient tout ce qui concerne **les élèves** au quotidien : qui est dans la classe, qui est absent ce matin, qui
mange à la cantine, qui est tiré au sort, qui fait quel métier cette semaine.

## Par où commencer la lecture

1. `eleves-et-appel.js` : la liste de la classe, ses niveaux, les dates d'entrée et de sortie, et le **fichier du jour**
   (`suivi/AAAA-MM-JJ.json` : les absents). Les autres modules s'appuient dessus.
2. `classe.js` : ajouter, renommer, ordonner, retirer un élève ; un changement de prénom suit dans toutes les
   données de la classe par `prenoms-suivis.js`.
3. `panneau-eleves.js` : la fenêtre « Élèves » (Tirage, Groupes, Métiers).

## Les modules

| Module | Rôle |
|---|---|
| `appel.js` | l'appel du matin et de l'après-midi : le cœur (lecture et écriture de l'appel du jour, onglet, gestes) |
| `appel-vues.js` | les morceaux de page de l'onglet de l'appel et les motifs d'absence |
| `appel-statistiques.js` | les chiffres du mois, les tableaux de présences et la grille mensuelle |
| `appel-historique.js` | l'historique du mois, le registre, l'export CSV et la correction d'un jour |
| `cantine.js` | qui mange aujourd'hui : le cœur de la cantine (listes, habitudes, écran du jour) |
| `cantine-inscriptions.js` | l'écran des inscriptions à l'avance |
| `cantine-historique.js` | l'écran de l'historique du mois et son export |
| `classe-donnees.js` | ce que chaque geste du panneau « Élèves de la classe » change dans la liste |
| `prenoms-suivis.js` | un prénom changé partout : chaque module qui garde des prénoms s'y inscrit |
| `prenoms-a-rattacher.js` | l'encadré qui rend à un élève les données restées à son ancien prénom |
| `tirage.js` | tirage au sort équitable (chacun passe avant que quelqu'un repasse) ; absents exclus |
| `metiers.js` | métiers de la semaine : qui fait quoi, rotation, remplacements du jour |
| `metiers-edition.js` | l'édition des métiers : créer, renommer, ordonner, supprimer, choisir l'icône |
| `metiers-historique.js` | l'historique des métiers, par élève et par semaine, modifiable |
| `metiers-images.js` | les images des métiers, dessinées en code |
| `panneau-eleves.js` | la fenêtre qui réunit Tirage, Groupes et Métiers |
| `groupes-regles.js` | les règles des groupes (toujours, jamais ensemble) |
| `prenoms-cites.js` | reconnaître un prénom dans un texte que tout le monde peut lire |

## Ce que ce dossier ne fait pas

- Il ne dessine pas l'Accueil : les widgets des métiers se redessinent quand `eleves/` annonce `metiers:change`
  (accroche), c'est `journee/` qui écoute.
- Il ne connaît pas le calendrier en profondeur : il emploie `calendrier/` (`lundiDe`) pour savoir de quelle semaine on parle.
- Il n'est pas le seul à écrire ses données : chaque fichier a un seul propriétaire (par exemple `tirage.js` pour
  `reglages/tirage.json`). Les autres dossiers passent par ses fonctions publiques (« chacun chez soi »).
