# lecture/ : les syllabes et la progression de lecture

Ce dossier ne dessine aucun écran : il fournit à la lecture ses **règles et ses listes**. Il sait couper un mot en syllabes,
repérer les lettres muettes, et dit quels graphèmes (lettres ou groupes de lettres qui font un son) la classe a déjà étudiés.

## Par où commencer la lecture

1. `syllabes.js` : découpe un mot en syllabes (écrites ou orales) et repère les lettres muettes. Les corrections de
   l'enseignant s'écrivent « to-ma-te » (tirets = coupures) et « tem(ps) » (parenthèses = lettres muettes).
2. `graphemes-etudies.js` : la liste, **commune à toute la classe**, des graphèmes et des règles de lecture déjà
   étudiés (donnée `graphemes`, fichier `reglages/graphemes-etudies.json`). C'est le seul module qui l'écrit.

## Les modules

| Module | Rôle |
|---|---|
| `syllabes.js` | le calcul : découpage et lettres muettes |
| `syllabes-unites.js` | le calcul, les unités d'un mot (partie de `Syllabes`, par `declarerPartie`) |
| `syllabes-donnees.js` | les listes qu'il emploie : mots irréguliers, lettres finales, voyelles nasales (données seulement) |
| `syllabaire-donnees.js` | les graphèmes (attaques, voyelles, finales), les règles et l'ordre d'une progression ; le tirage au hasard évite les rencontres que les élèves ne savent pas encore lire |
| `graphemes-etudies.js` | ce que la classe a déjà étudié |

## Ce que ce dossier ne fait pas

- Il n'a **aucun écran** : le tableau Lecture et le syllabaire sont dans `tableaux/` (`lecture.js`, `lecture-syllabaire.js`),
  qui emploient ce dossier.
- Il ne lit aucun document et n'écrit rien de lui-même (sauf la liste des graphèmes étudiés) : des mots entrent, des syllabes
  sortent. L'extraction du texte d'un document est dans `tableaux/lecture-extraire.js`.
