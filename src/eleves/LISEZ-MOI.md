# eleves/ : la liste de la classe, l'appel, la cantine, le tirage, les métiers

Ce dossier tient tout ce qui concerne **les élèves** au quotidien : qui est dans la classe, qui est absent ce matin, qui
mange à la cantine, qui est tiré au sort, qui fait quel métier cette semaine.

## Par où commencer la lecture

1. `eleves-et-appel.js` : la liste de la classe, ses niveaux, les dates d'entrée et de sortie, et le **fichier du jour**
   (`suivi/AAAA-MM-JJ.json` : les absents). Les autres modules s'appuient dessus.
2. `classe.js` : ajouter, renommer, ordonner, retirer un élève (un changement de prénom est reporté dans les métiers, la
   cantine et le tirage).
3. `panneau-eleves.js` : la fenêtre « Élèves » (Tirage, Groupes, Métiers).

## Les modules

| Module | Rôle |
|---|---|
| `appel.js` | l'appel du matin et de l'après-midi, motifs, retards, validation, historique du mois |
| `cantine.js` | qui mange aujourd'hui, inscriptions à l'avance, historique |
| `tirage.js` | tirage au sort équitable (chacun passe avant que quelqu'un repasse) ; absents exclus |
| `metiers.js` | métiers de la semaine : qui fait quoi, rotation, remplacements du jour |
| `metiers-historique.js` | l'historique des métiers, par élève et par semaine, modifiable |
| `metiers-images.js` | les images des métiers, dessinées en code |
| `panneau-eleves.js` | la fenêtre qui réunit Tirage, Groupes et Métiers |

## Ce que ce dossier ne fait pas

- Il ne dessine pas l'Accueil : les widgets des métiers se redessinent quand `eleves/` annonce `metiers:change`
  (accroche), c'est `journee/` qui écoute.
- Il ne connaît pas le calendrier en profondeur : il emploie `calendrier/` (`lundiDe`) pour savoir de quelle semaine on parle.
- Il n'est pas le seul à écrire ses données : chaque fichier a un seul propriétaire (par exemple `tirage.js` pour
  `reglages/tirage.json`). Les autres dossiers passent par ses fonctions publiques (« chacun chez soi »).
