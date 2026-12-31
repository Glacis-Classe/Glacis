# eleves/ : la liste de la classe, l'appel, la cantine, le tirage, les métiers

Ce dossier tient tout ce qui concerne **les élèves** au quotidien : qui est dans la classe, qui est absent ce matin, qui
mange à la cantine, qui est tiré au sort, qui fait quel métier cette semaine.

## Par où commencer la lecture

1. `eleves-et-appel.js` : la liste de la classe, ses niveaux, les dates d'entrée et de sortie, et le **fichier du jour**
   (`suivi/AAAA-MM-JJ.json` : les absents). Les autres modules s'appuient dessus.
2. `classe.js` : ajouter, renommer, ordonner, retirer un élève ; un changement de prénom suit dans toutes les
   données de la classe par `prenoms-suivis.js`, et un effacement aussi (`effacer-un-eleve.js`, puis `effacement.js`).
3. `panneau-eleves.js` : la fenêtre « Élèves » (Tirage, Groupes, Métiers).

## Les modules

| Module | Rôle |
|---|---|
| `ordre-des-prenoms.js` | l'ordre et la disposition des prénoms, un choix par fonctionnalité ; seul l'affichage change |
| `ordre-des-prenoms-reglage.js` | ce réglage à l'écran : trois ordres, lignes ou colonnes, « Mon ordre » à glisser |
| `colonnes-de-prenoms.js` | les prénoms en colonnes, selon la largeur de la fenêtre |
| `menu-des-eleves.js` | le menu « Élève » de la fluence et de la minute des syllabes, avec son écrou |
| `appel.js` | l'appel du matin et de l'après-midi : le cœur (lecture et écriture de l'appel du jour, onglet, gestes) |
| `appel-vues.js` | les morceaux de page de l'onglet de l'appel |
| `motifs-de-l-appel.js` | les motifs d'absence proposés ; un ancien motif de santé est lu « Motif donné » |
| `motifs-medicaux-retires.js` | les anciens motifs de santé remplacés, une fois, dans tous les jours du dossier |
| `appel-statistiques.js` | les chiffres du mois, les tableaux de présences et la grille mensuelle |
| `appel-historique.js` | l'historique du mois, le registre et l'export CSV |
| `appel-correction.js` | la fenêtre qui corrige un élève un jour donné |
| `cantine.js` | qui mange aujourd'hui : le cœur de la cantine (listes, habitudes, écran du jour) |
| `cantine-inscriptions.js` | l'écran des inscriptions à l'avance |
| `cantine-historique.js` | l'écran de l'historique du mois et son export |
| `classe-lignes.js` | les tableaux de ce panneau : une ligne par élève, une ligne par ancien élève |
| `classe-curseur.js` | le prénom que l'on tape garde le curseur quand le panneau est redessiné |
| `classe-depart.js` | retirer un élève : son dernier jour de présence, proposé d'après l'appel |
| `classe-donnees.js` | ce que chaque geste du panneau « Élèves de la classe » change dans la liste |
| `classe-arrivees.js` | ajouter un élève, coller toute une liste ; deux mêmes prénoms collés ne se confondent pas |
| `meme-eleve.js` | « Est-ce le même élève ? », quand un prénom déjà connu arrive |
| `effacer-un-eleve.js` | effacer un élève : la question, l'avancement, un échec et de quoi recommencer |
| `effacement.js` | l'effacement dans toutes les données : tout ou rien, puis tout est relu |
| `recherche-d-un-prenom.js` | la fenêtre « Chercher un prénom » : phrases, fichiers à part, sauvegardes |
| `prenom-dans-les-textes.js` | les phrases qui citent un prénom, dans tout le dossier et dans ce navigateur |
| `copies-de-sauvegarde.js` | les sauvegardes qui contiennent un élève ; prévenir quand on en restaure une |
| `fichiers-du-dossier.js` | les fichiers du dossier de la classe, un par un, et leur texte |
| `fichiers-du-navigateur.js` | ce que ce navigateur garde hors du dossier, présenté comme des fichiers |
| `prenoms-suivis.js` | un prénom changé partout : chaque module qui garde des prénoms s'y inscrit |
| `prenoms-a-rattacher.js` | l'encadré qui rend à un élève les données restées à son ancien prénom, ou les efface |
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
