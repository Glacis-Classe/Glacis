# styles/ : les feuilles de style générales

Ce dossier ne contient **aucun JavaScript** : seulement les feuilles de style (CSS) communes à toute la page. Les feuilles
propres à un écran ou à un outil sont, en règle générale, rangées **dans le dossier de cet écran**, à côté de son module
(par exemple `tableaux/dock.css`, `outils/numeration.css`) ; `base.css` garde les polices et la mise en page générale. Dans la page finale, les feuilles s'appliquent dans l'ordre de
`build/modules.txt` : à égalité de précision, la dernière l'emporte.

## Par où commencer la lecture

1. `charte.css` : les variables de la charte graphique (`--rf-*` : couleurs, rayons, ombres, tailles de texte, hauteurs de
   commande), la grille de la page, la barre d'état, les cartes de la journée. Le cahier des charges visuel est
   `docs/CHARTE_GRAPHIQUE.md`.
2. `composants.css` : un seul bouton, un seul champ, une seule pastille, un seul sélecteur segmenté pour toute l'application.

## Les feuilles

| Feuille | Rôle |
|---|---|
| `base.css` | les polices de lecture (`@font-face`) et la mise en page générale des premiers écrans (feuille très longue) |
| `charte.css` | les variables et la grille de la charte |
| `composants.css` | les composants communs (bouton, champ, pastille, sélecteur) |
| `design.css` | la couche « doux et arrondi » posée sur tout le reste : variables, boutons, surfaces, en-tête, Journée, onglets, bandeaux, panneaux |
| `design-fenetres.css` | sa suite, « inspiration Apple » : contrôles segmentés, fenêtres façon macOS, tuiles des outils, animations et en-tête des fenêtres |
| `design-ecrans.css` | sa fin : barre de droite, fenêtre des sites, écrans arrondis |
| `verre.css` | le style « verre » : le thème devient un fond d'écran, les barres et le dock sont des verres posés dessus |
| `accueil.css` | la page d'accueil (feuille de cahier Seyès vernie) |
| `barres.css` | les bandeaux d'options des Tableaux et des Rituels |
| `leger.css` | le mode léger : coupe flou, reflets, ombres et animations pour les PC anciens |

## Variables et boutons à employer (feuilles nouvelles ou reprises)

| Besoin | À écrire | À ne plus écrire |
|---|---|---|
| texte, texte discret | `--rf-texte`, `--rf-texte2` | `--ink`, `--muted`, couleur en dur |
| papier, fond de page | `--rf-papier`, `--rf-fond` | `--paper`, `--bg`, `#fffdf8` |
| surface teintée, ambiance du thème | `--rf-surface-douce`, `--rf-accent` | `--soft`, `--accent` |
| voile gris très léger | `--rf-surface-fine` | `rgba(32, 43, 55, 0.045)` |
| contour, sélection, danger | `--rf-trait`, `--rf-trait-fort`, `--rf-sel`, `--rf-danger` | couleurs en dur |
| rayon, plan, taille | `--rf-r-*`, `--rf-z-*`, `--rf-t-*`, `--rf-h-*` | valeurs en dur |

Boutons : `.btn` (taille moyenne), `.btn.mini`, `.btn.grand`, et les variantes `.on`, `.actionPrincipale`, `.danger`,
`.boutonLien` (voir `composants.css` section 1). Une feuille d'écran ne les redéfinit pas. Les couleurs de discipline
(`--c-*`), les pièces, billets, réglettes et syllabes restent fixes.

## Ce que ce dossier ne fait pas

- Il ne contient **pas les couleurs des thèmes** : le thème pose ses variables sur la page (`themes/`).
- Une feuille nouvelle d'un écran ou d'un outil se range dans le dossier de cet écran, pas ici.
- Il n'a pas le droit d'ajouter de valeurs en dur en plus : pas de `!important`, pas de z-index en nombre, pas de couleur ni de
  rayon écrits en dur **de plus** (cliquets de `docs/REGLES_DU_CODE.md`). Les variables de `charte.css` s'emploient à leur place.
