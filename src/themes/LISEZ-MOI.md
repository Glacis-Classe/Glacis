# themes/ : les thèmes de l'interface (dans le code de la page)

Un **thème** change les couleurs et le décor de Glacis (saisons, fêtes, ambiances). Ce dossier applique le thème choisi sur
la page, lit les collections de thèmes et les range dans le dossier de la classe. Il ne dessine pas les thèmes livrés : ils sont
fabriqués par les scripts du dossier `themes/` **à la racine du dépôt** (voir `themes/LISEZ-MOI.md` à la racine).

## Par où commencer la lecture

1. `themes-de-base.js` : le thème d'origine « Glacis », les formes du décor, le thème choisi et sa pose sur la page
   (`appliquerTheme`).
2. `themes-importes.js` : les collections de thèmes livrées ou importées et le thème affiché (`Themes`) ; il s'appuie sur
   les modules voisins pour la validation, le décor, les ornements, la barre de menus et la rubrique « Thème » des
   Réglages (ils ne connaissent pas `Themes` : ils reçoivent ce qu'il leur faut).

## Les modules

| Module | Rôle |
|---|---|
| `themes-de-base.js` | le thème choisi et sa pose (`--bg`, `--accent`, `--soft`, `--motif`, formes du décor) |
| `collection-themes.js` | la vérification d'un thème d'une collection reçue (couleurs, formes, illustrations, mois) |
| `validation-themes.js` | la validation d'un fichier de thèmes reçu : format, formes, illustrations, thèmes, mois, ornements, style |
| `nettoyage-dessins.js` | le nettoyage d'un dessin SVG reçu (balises, attributs et couleurs permis) |
| `identifiants-dessins.js` | des identifiants propres à chaque copie d'un dessin posé dans la page |
| `aquarelle.js` | le dessin à plat et l'image « cuite » d'une aquarelle ; seules les images du thème affiché restent en mémoire |
| `decor-fond.js` | le fond, la scène de l'accueil, la mascotte, le bandeau et la colonne d'un thème (fondu enchaîné) |
| `ornements-themes.js` | les ornements posés sur les zones de la page, et le style du thème (papier, cartes, puces, barre, texture) |
| `contraste-barre.js` | le texte et le voile de la barre de menus, lisibles sur n'importe quel thème |
| `reglages-themes.js` | la rubrique « Thème » des Réglages |
| `themes-importes.js` | les collections de thèmes et le thème affiché ; seul point d'écriture de la donnée `themes` (`Themes.enregistrer`) |
| `themes-dossier.js` | un fichier `.json` par collection dans le sous-dossier « themes » du dossier de la classe ; ce qui change sans lui y entre à son retour |
| `ornements.css` | le style des ornements posés par un thème |

## Ce que ce dossier ne fait pas

- Il ne **dessine pas** les thèmes livrés : ils viennent de la construction (`build/construire.py`) ; les dessins se
  font dans le dossier `themes/` de la racine.
- Les collections livrées ne sont ni retirables ni modifiables, seulement masquables.
- `themes-dossier.js` s'inscrit auprès de `Themes` (`declarerRelecture`) : aucun module ne l'emploie.
- Voisinage : `themes-de-base.js` et `themes-importes.js` forment une boucle de deux modules, assumée (ils parlent du même
  thème affiché) ; elle reste entre eux.
