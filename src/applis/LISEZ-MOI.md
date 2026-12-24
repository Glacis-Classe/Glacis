# applis/ : Explorer et les applis HTML

« Explorer » est l'écran qu'on ouvre depuis le dock de droite. Il montre en grille quatre onglets : **Applis**, **Outils**,
**Sites web** et **Documents**, avec une recherche commune, des favoris (marque-pages) et un clic droit pour épingler au dock
ou masquer. Ce dossier contient aussi le **pont** qui permet à une appli HTML d'écrire ses fichiers dans le dossier de la classe.

## Par où commencer la lecture

1. `applis.js` : le panneau et ses onglets. L'objet `Applis` y est écrit en **plusieurs fichiers** (`declarerPartie`) ; le
   début de `applis.js` les présente.
2. `applis-lancement.js` : lire, lancer et afficher une appli ; `applis-barre.js` : sa barre de menus et son menu.
3. `pont-applis.js` et `applis-pont.js` : les deux bouts du pont (voir ci-dessous).

## Les modules

| Module | Rôle |
|---|---|
| `applis.js` | le socle de `Applis` (état, rendu de la grille, dock) |
| `applis-panneau.js` | le panneau : réglages des onglets, ouverture, fermeture, mouvements |
| `applis-contenu.js` | le contenu des onglets (applis, outils, sites, documents), la recherche, l'ouverture d'un document |
| `applis-lancement.js` | lire les applis, les lancer, leur tuile du dock |
| `applis-barre.js` | la barre de menus de l'appli ouverte et son menu |
| `applis-pont.js` | **côté Glacis** du pont : ce que l'appli demande (lire et écrire ses fichiers de données) |
| `applis-reglages.js` | les réglages du panneau : onglets, dossiers de documents, applis masquées (protégés par le code) |
| `applis-ajout.js` | ajouter une appli reçue (dossier ou page HTML) : rappel sur l'auteur, droit à Internet, copie |
| `applis-marque-pages.js` | les Essentiels et les marque-pages |
| `pont-applis.js` | **côté appli** du pont : le script qui offre `window.MaClasse` à une appli |

## Ce que ce dossier ne fait pas

- `pont-applis.js` n'est **pas assemblé dans la page** de Glacis : il est servi aux applis (`/_ma-classe/pont.js`) et
  `build/construire.py` le range pour les applis intégrées. Il n'a ni `import` ni `export`.
- Il n'insère jamais de HTML venu d'une appli dans Glacis (`docs/APPLIS.md`).
- Il ne contient pas le code des outils, des documents ni des tableaux : il les **emploie** pour remplir ses onglets
  (`outils/`, `documents/`, `tableaux/`).
- Il ne contient pas les applis elles-mêmes : leurs sources sont dans l'atelier (`atelier-applis/`) ; `build/construire.py`
  les construit à chaque fabrication de la page (`build/applis_atelier.py`, `docs/APPLIS.md`).
