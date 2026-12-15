# themes/ : les thèmes de l'interface (dans le code de la page)

Un **thème** change les couleurs et le décor de Glacis (saisons, fêtes, ambiances). Ce dossier applique le thème choisi sur
la page, lit les collections de thèmes et les range dans le dossier de la classe. Il ne dessine pas les thèmes livrés : ils sont
fabriqués par les scripts du dossier `themes/` **à la racine du dépôt** (voir `themes/LISEZ-MOI.md` à la racine).

## Par où commencer la lecture

1. `themes-de-base.js` : le thème d'origine « Glacis », les formes du décor, le thème choisi et sa pose sur la page
   (`appliquerTheme`).
2. `themes-importes.js` : les collections de thèmes livrées ou importées, leur validation, le dessin du décor, et la rubrique
   « Thème » des Réglages (`Themes`).

## Les modules

| Module | Rôle |
|---|---|
| `themes-de-base.js` | le thème choisi et sa pose (`--bg`, `--accent`, `--soft`, `--motif`, formes du décor) |
| `collection-themes.js` | la vérification d'un thème d'une collection reçue (couleurs, formes, illustrations, mois) |
| `themes-importes.js` | les collections de thèmes ; seul point d'écriture de la donnée `themes` (`Themes.enregistrer`) |
| `themes-dossier.js` | un fichier `.json` par collection dans le sous-dossier « themes » du dossier de la classe |
| `ornements.css` | le style des ornements posés par un thème |

## Ce que ce dossier ne fait pas

- Il ne **dessine pas** les thèmes livrés : ils viennent de la construction (`build/construire.py`) ; les dessins se
  font dans le dossier `themes/` de la racine.
- Les collections livrées ne sont ni retirables ni modifiables, seulement masquables.
- `themes-dossier.js` s'inscrit auprès de `Themes` (`declarerRelecture`) : aucun module ne l'emploie.
- Voisinage : `themes-de-base.js` et `themes-importes.js` forment une boucle de deux modules, assumée (ils parlent du même
  thème affiché) ; elle reste entre eux.
