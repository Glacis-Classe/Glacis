# remplacant/ : l'édition et le mode « Remplaçant »

Deux choses voisines, qu'il ne faut pas confondre :

- l'**édition Remplaçant** : la même page que celle de la classe, construite **sans données de classe** (pas d'appel,
  pas de cantine, ni Préparer ni Résultats), avec une journée simplifiée ;
- le **mode remplaçant** : l'enseignant se fait remplacer dans **sa** classe, avec ses données ; un panneau de bienvenue
  et un bouton « Remplaçant » en haut de l'écran.

## Par où commencer la lecture

1. `mode-remplacant.js` : le panneau à quatre onglets (« Pour commencer », « Notice de la classe », « Utiliser Glacis »,
   « Message pour l'enseignant »).
2. `edition-remplacant.js` : ce qui change dans l'édition Remplaçant (choix « Je suis remplaçant·e » de l'accueil, journée
   type, remise à zéro de la classe).

## Les modules

| Module | Rôle |
|---|---|
| `mode-remplacant.js` | le panneau de bienvenue et la notice rangée dans le dossier de la classe |
| `notice.js` | convertit le document Word de l'enseignant en page (sections repliables ; celles qui parlent de besoins particuliers, de PAI ou de santé sont repliées et marquées « confidentiel ») |
| `edition-remplacant.js`, `edition-remplacant.css` | l'édition Remplaçant |

## Ce que ce dossier ne fait pas

- Il ne choisit pas l'édition : c'est `coeur/edition.js` (`EDITION`) qui dit si la page est celle de la classe ou du remplaçant.
- Il ne lit pas le contenu de la notice lui-même : `notice.js` ne fait que convertir ; `mode-remplacant.js` la range.
- Il n'écrit pas lui-même les prénoms, le tirage ni les métiers : il appelle les fonctions publiques de `eleves/` (« chacun chez soi »).
