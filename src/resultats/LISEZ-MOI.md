# resultats/ : saisir les évaluations, rédiger bilans et appréciations

L'onglet **Résultats** sert à évaluer les élèves compétence par compétence (A, PA, NA, D, Abs), à rédiger les appréciations
du livret (LSU), à lire les bilans par discipline et par élève, et à lier un classeur Excel. Il est protégé par le code,
s'il en existe un.

## Par où commencer la lecture

1. `resultats.js` : l'onglet et sa donnée `resultats` (`Resultats.enregistrer` est **l'unique point d'écriture**). Les
   parties suivantes s'ajoutent à `Resultats` (`declarerPartie`).
2. `resultats-saisie.js` : choisir ses compétences, les organiser, les évaluer (une grille élèves × compétences).
3. `appreciations.js` : appréciation générale et par discipline, informations du LSU.

## Les modules

| Module | Rôle |
|---|---|
| `resultats-saisie.js` | « Évaluer » et « Organiser » |
| `appreciations.js`, `propositions.js` | les appréciations ; les amorces et propositions de phrases |
| `reglages-resultats.js` | la fenêtre « Réglages des résultats » (le rouage) : notation, niveau, coefficients, note, périodes du livret |
| `resultats-excel.js` | le classeur `resultats.xlsx` du dossier de la classe : écrit à chaque saisie, relu au retour au premier plan |
| `programme-cp.js`, `programmes-niveaux.js` | les banques d'attendus du programme (CP ; autres niveaux) : des données |
| `aide.js` | les bulles du « ? » |

## Ce que ce dossier ne fait pas

- Il n'imprime pas lui-même : l'impression des fiches passe par `documents/fiche-a4.js`.
- Il ne tient pas la liste des élèves : il emploie celle de `eleves/`.
- Les banques d'attendus ne contiennent que des données.
