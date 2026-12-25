# remplacant/ : se faire remplacer dans sa classe

Deux choses voisines, qu'il ne faut pas confondre :

- le **mode remplaçant** : l'enseignant se fait remplacer dans **sa** classe, avec ses données. C'est une couche posée sur
  Glacis : tout s'ouvre, sauf ce que ferme la table `coeur/droits-acces.js` ;
- l'**édition Remplaçant** : la même page que celle de la classe, **sans données de classe**. Elle n'est plus proposée.

## Par où commencer la lecture

1. `mode-remplacant.js` : entrer (« Je suis remplaçant·e »), le bouton du haut et son menu, sortir par le code.
2. `panneau-remplacant.js` : les quatre onglets que lit le remplaçant ; `arrivee.js` pour le premier.
3. `retour-enseignant.js` : « Pendant votre absence », ce que l'enseignant trouve à son retour.
4. `../coeur/droits-acces.js` : ce qui est ouvert, ce qui se lit, ce qui est fermé. Tout le reste en découle.

## Les modules

| Module | Rôle |
|---|---|
| `mode-remplacant.js` | entrer, retrouver ses gestes, sortir |
| `panneau-remplacant.js`, `arrivee.js` | le panneau à quatre onglets ; les trois repères et les mots de l'arrivée |
| `message.js` | le message à l'enseignant et le mot pour le prochain remplaçant |
| `compte-rendu.js`, `retour-enseignant.js` | où en est chaque activité ; « Pendant votre absence » |
| `reglages-remplacant.js` | Réglages › Remplaçant : repères, mot, notice, pochette |
| `notice.js`, `notice-rangee.js`, `trame-notice.js` | convertir la notice Word en page ; la ranger et la relire ; en proposer une à remplir |
| `pochette.js` | quatre pages à imprimer pour une personne qui n'ouvre pas l'ordinateur |
| `edition-remplacant.js`, `edition-remplacant.css` | l'édition Remplaçant |

Les feuilles de style : `remplacant.css` (le bouton, le panneau, la notice) et `accueil-remplacant.css` (l'arrivée, le
message, le retour, la rubrique des Réglages).

## Ce que ce dossier ne fait pas

- Il ne décide pas de ce qui est ouvert ou fermé : c'est `coeur/droits-acces.js`, appliqué par le stockage.
- Il ne range pas lui-même le travail du remplaçant : c'est `coeur/travail-remplacant.js`.
- Il n'écrit pas lui-même les prénoms, l'appel ni les métiers : il appelle les fonctions publiques de `eleves/`
  (« chacun chez soi »).
