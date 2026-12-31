# entete/ : les rappels et les notes

Ce dossier gère la cloche qui s'affiche à côté des présents, les **alarmes** (heure, jours, son, « C'est noté ») et les
**notes** de l'enseignant (titre, texte ou liste à cocher, couleur, épinglée, archivée). Le panneau a deux onglets : Rappels
et Notes.

## Par où commencer la lecture

1. `rappels.js` : l'objet `Rappels` (liste, édition, sauvegarde, sonnerie). Toute écriture de la liste passe par lui
   (`sauver`, `nettoyer`).
2. `notes.js` : l'onglet Notes. Il **s'inscrit** auprès de `Rappels` (`Rappels.declarerOngletNotes`) ; `Rappels` ne
   l'emploie pas. `notes-editeur.js` écrit l'éditeur d'une note (partie de `Notes`, par `declarerPartie`).

Les feuilles de style sont `rappels.css` et `notes.css`.

## Les données

Les alarmes **et** les notes sont rangées ensemble dans `reglages/rappels.json` (une note est un rappel de type « note ») ;
les sons importés sont dans `reglages/sons.json`. Les écritures passent par `Rappels`, jamais directement.

## Ce que ce dossier ne fait pas

- Il n'écrit pas la date, l'heure ni la liste des présents : l'Accueil le fait (`journee/rendu.js`), qui emploie `Rappels`.
- Il ne décide pas du moment où on vérifie les alarmes : `demarrage/demarrage.js` appelle `Rappels.maj` à chaque tour
  d'horloge.
- En mode remplaçant, l'onglet Notes n'est pas montré.
