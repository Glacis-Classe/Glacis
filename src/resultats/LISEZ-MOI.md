# resultats/ : saisir les évaluations, rédiger bilans et appréciations

L'onglet **Résultats** sert à évaluer les élèves compétence par compétence (A, PA, NA, D, Abs), à rédiger les appréciations
du livret (LSU), à lire les bilans par discipline et par élève, et à lier un classeur Excel. Il est protégé par le code,
s'il en existe un.

## Par où commencer la lecture

1. `resultats.js` : l'onglet et sa donnée `resultats` (`Resultats.enregistrer` est **l'unique point d'écriture**). Les
   parties suivantes s'ajoutent à `Resultats` (`declarerPartie`). Un écran change `Resultats.donnees()` puis appelle
   `Resultats.ecrire()` ; **après une fenêtre (`await`), redemander `donnees()` ou `competence(id)`** : le dossier a pu
   apporter d'autres résultats entre-temps, et l'ancienne copie n'est plus enregistrée.
2. `resultats-saisie.js` : choisir ses compétences, les organiser, les évaluer (une grille élèves × compétences).
3. `appreciations.js` : appréciation générale et par discipline, informations du LSU.

## Les modules

| Module | Rôle |
|---|---|
| `resultats-notation.js` | la notation : valeur, sigle, couleur et niveau de chaque code ; le bilan d'un élève ou d'une compétence |
| `resultats-bilan.js` | le bilan : tableau de la classe, fiche d'un élève, par compétence, impression et export CSV |
| `resultats-saisie.js` | « Évaluer » : la grille élèves × compétences |
| `resultats-competence.js`, `resultats-organiser.js`, `resultats-banque.js` | la fenêtre d'une compétence ; « Organiser » ; la banque des attendus |
| `appreciations.js` | les données du livret (périodes, appréciations, pastilles) et l'action « Fin de période » |
| `appreciations-ecran.js`, `appreciations-redaction.js`, `appreciations-livret.js` | l'écran des appréciations ; la rédaction (brouillons, « à finir », suppressions) ; les informations du LSU |
| `propositions.js`, `propositions-amorces.js`, `propositions-analyse.js` | les outils de phrases, les amorces ; les textes ; l'analyse d'un élève et le brouillon |
| `reglages-resultats.js` | la fenêtre « Réglages des résultats » (le rouage) : notation, niveau, coefficients, note, périodes du livret |
| `resultats-excel.js`, `resultats-xlsx.js`, `resultats-excel-lecture.js` | le classeur `resultats.xlsx` du dossier de la classe : écrit à chaque saisie, relu au retour au premier plan ; la fabrication du .xlsx ; la lecture d'un classeur modifié |
| `programme-cp.js`, `programme-cp-francais.js`, `programme-cp-maths.js`, `programme-cp-autres.js`, `programmes-niveaux.js` | les banques d'attendus du programme (CP ; autres niveaux) : des données |
| `resultats-prenoms.js` | les évaluations, les appréciations et le livret suivent un élève dont le prénom change |
| `aide.js` | les bulles du « ? » |

## Ce que ce dossier ne fait pas

- Il n'imprime pas lui-même : l'impression des fiches passe par `documents/fiche-a4.js`.
- Il ne tient pas la liste des élèves : il emploie celle de `eleves/`.
- Les banques d'attendus ne contiennent que des données.
