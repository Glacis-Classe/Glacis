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
3. `appreciations.js` : appréciation générale et par discipline, périodes du livret.

## Les modules

| Module | Rôle |
|---|---|
| `resultats-notation.js` | la notation : valeur, sigle, couleur et niveau de chaque code ; le bilan d'un élève ou d'une compétence |
| `resultats-bilan.js` | le bilan : tableau de la classe, fiche d'un élève, par compétence, impression et export CSV |
| `resultats-saisie.js` | « Évaluer » : la grille élèves × compétences |
| `resultats-pour-tous.js` | la ligne « A pour tous » de la grille : remplir les cases vides d'une compétence, annuler |
| `observations.js`, `evaluations.js`, `bilan-des-observations.js` | la maternelle s'observe (date et phrase), la vie affective se suit par séance ; note et observation d'un élève sans se perdre ; leurs bilans |
| `resultats-competence.js`, `resultats-organiser.js`, `resultats-banque.js` | la fenêtre d'une compétence ; « Organiser » ; la banque des attendus |
| `appreciations.js` | les données du livret (périodes, appréciations, pastilles) et l'action « Fin de période » |
| `appreciations-ecran.js`, `appreciations-redaction.js` | l'écran des appréciations ; la rédaction (brouillons, « à finir », suppressions) |
| `informations-lsu-retirees.js` | efface du dossier, après un avertissement, ce que l'ancienne fenêtre « Livret (LSU) » y avait enregistré |
| `propositions.js`, `propositions-analyse.js`, `propositions-points.js`, `propositions-nommer.js`, `propositions-choix.js` | le brouillon d'une appréciation : les outils et les phrases d'ensemble ; l'analyse d'un élève ; les points cités ; leur nom pour les familles ; ce qui convient à l'élève (langue, conseil) |
| `propositions-menu.js`, `propositions-themes.js` | le menu « Amorces » ; le choix des phrases et des conseils d'après les attendus évalués |
| `propositions-amorces.js`, `propositions-noms.js`, `propositions-themes-*.js` | les textes : communs à toutes les classes ; noms simples ; phrases et conseils par thème (maternelle, CP, CE, CM, autres disciplines) |
| `reglages-resultats.js` | la fenêtre « Réglages des résultats » (le rouage) : notation, niveau, coefficients, note, périodes du livret, langue vivante |
| `resultats-excel.js`, `resultats-excel-fenetre.js` | le classeur `resultats.xlsx` du dossier de la classe : quand l'écrire, quand le relire ; sa fenêtre |
| `resultats-excel-feuilles.js`, `resultats-xlsx.js` | écrire : le contenu des feuilles ; la fabrication du .xlsx |
| `resultats-excel-lecture.js`, `resultats-excel-cases.js`, `resultats-excel-phrases.js` | lire un classeur modifié : du fichier au bilan ; case par case ; ce qui en est dit |
| `resultats-excel-fusion.js`, `resultats-excel-contenu.js`, `resultats-excel-trace.js`, `resultats-excel-a-verifier.js` | décider : la règle (une case vide n'efface rien, la note de Glacis d'abord) ; les cases de Glacis ; ce que le classeur disait la dernière fois ; les saisies à vérifier |
| `programme-cp.js`, `programme-cp-francais.js`, `programme-cp-maths.js`, `programme-cp-autres.js`, `programmes-niveaux.js` | les banques d'attendus du programme (CP ; autres niveaux) : des données |
| `resultats-prenoms.js` | les évaluations et les appréciations suivent un élève dont le prénom change |
| `aide.js` | les bulles du « ? » |

## Ce que ce dossier ne fait pas

- Il n'imprime pas lui-même : l'impression des fiches passe par `documents/fiche-a4.js`.
- Il ne tient pas la liste des élèves : il emploie celle de `eleves/`.
- Les banques d'attendus ne contiennent que des données.
