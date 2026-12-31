# demarrage/ : le lancement de l'application

Ce dossier est **tout en haut** du code : il branche les boutons, lit le dossier de la classe au départ et fait tourner
l'horloge de la journée. Il emploie presque tout Glacis, et **personne ne l'emploie** (couche « haut »).

## Par où commencer la lecture

1. `demarrage.js` : la navigation, la frappe des raccourcis clavier, l'écran d'accueil et le bouton « Commencer », le
   départ de la classe (`Depart` : dossier, appel, cantine, mises à jour). `demarrage-clavier.js` écrit la frappe des
   raccourcis et `demarrage-dossier.js` le dossier de la classe (demande d'accès, dossier retenu, note sous « Commencer »).

## Les modules

| Module | Rôle |
|---|---|
| `demarrage.js` | tout ce qui se passe au lancement et à chaque tour d'horloge de la journée |
| `demarrage-clavier.js` | la frappe des raccourcis clavier |
| `demarrage-dossier.js` | le dossier de la classe au départ |
| `telecommande.js` | les touches « Page suivante » et « Page précédente » d'une télécommande de présentation |
| `reinitialisation.js` | fonction cachée de maintenance (7 clics sur la ligne « Version » des Réglages, code redemandé, sauvegarde avant effacement) ; son style est dans `reinitialisation.css` |
| `dossier-a-effacer.js` | ce que la réinitialisation sauvegarde, puis efface dans le dossier de la classe |
| `vitrine.js` | ce que la page montre d'elle-même dans `window.Glacis`, pour les tests ; écrit par `build/vitrine.py`, jamais à la main |

## Ce que ce dossier ne fait pas

- Il ne garde aucune donnée de classe : il lit le dossier retenu et les fichiers du jour au départ ; les modules des écrans
  écrivent les leurs. Seule la réinitialisation cachée efface, après sauvegarde.
- Il ne dessine aucun écran : chacun appartient à son dossier (`journee/`, `tableaux/`, `rituels/`…).
- Personne ne l'importe (règle des couches).
