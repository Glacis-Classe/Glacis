# accompagnement/ : l'assistant, les tutoriels, les Réglages

Ce dossier aide l'enseignant à **prendre en main** Glacis : l'assistant (sans intelligence artificielle : des règles
explicites), les tutoriels, les visites guidées, la classe de démonstration, la recherche commune, les raccourcis clavier
et le panneau des **Réglages**. C'est la couche « haut » : il peut employer tout le code, et seul `demarrage/` (le lancement) l'emploie.

## Par où commencer la lecture

1. `assistant.js` : le panneau de l'assistant (conseils, point du jour, journal « Ce que j'ai fait »). Il montre les actions
   que les autres modules ont déclarées dans le registre (`coeur/actions.js`) ; rien n'est fait seul, sauf ce que l'enseignant
   a réglé sur « Automatique ».
2. `visites-guidees.js` : une visite met en lumière un élément réel de l'écran, un pointeur s'y déplace, une bulle explique ; rien
   n'est modifié. Les visites des rituels, des documents, des rappels et du message sont dans
   `visites-rituels-documents.js` ; « L'essentiel en 5 gestes », pour un remplaçant, dans `visite-essentiel.js`.
3. `reglages.js` : le panneau des Réglages, rangé en rubriques.

## Les modules

| Module                                                                                                                                                                       | Rôle                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `assistant-conseils.js`                                                                                                                                                      | ce que l'assistant lit et conseille : le contexte, la sonde de la journée                                          |
| `assistant-tutoriels.js`                                                                                                                                                     | le **moteur** des tutoriels ; le catalogue est écrit dans les sept `tutoriels-*.js`                                |
| `tutoriels-accueil.js`, `tutoriels-atelier.js`, `tutoriels-classe.js`, `tutoriels-reglages.js`, `tutoriels-rituels-outils.js`, `tutoriels-tableaux.js`, `tutoriels-volet.js` | les catalogues de tutoriels                                                                                        |
| `demonstration.js`, `demonstration-ruban.js`, `classe-de-demonstration.js`, `classes-quittees.js`                                                                            | une classe fictive où l'on essaie tout : rien n'est enregistré                                                     |
| `tutoriel-vivant.js` et ses quatre parties (`-reussite`, `-guide`, `-bulle`, `-parcours`)                                                                                    | les gestes à faire soi-même dans cette classe ; leur liste est dans `classe-de-demonstration/tutoriel-vivant.json` |
| `prise-en-main.js`                                                                                                                                                           | les premières étapes après l'installation                                                                          |
| `recherche.js`                                                                                                                                                               | un seul moteur de recherche pour Explorer et l'assistant                                                           |
| `raccourcis.js`                                                                                                                                                              | la table des touches et l'aide des raccourcis                                                                      |
| `reglages.js`                                                                                                                                                                | le panneau des Réglages et ses rubriques                                                                           |

La feuille de style de l'assistant est `assistant.css` ; celle de la démonstration et du tutoriel vivant, `demonstration.css`.

## Ce que ce dossier ne fait pas

- Il **n'écrit pas** le plan ni le bilan : l'assistant propose, l'enseignant décide.
- La liste des visites guidées est dans `coeur/visites.js` ; ce dossier n'en tient que le moteur.
- Ses conseils ne contiennent aucune note, aucun prénom, aucun résultat individuel.
- Les autres dossiers ne l'emploient pas : ils lui **déclarent** leurs actions (`coeur/actions.js`) et leurs visites
  (`coeur/visites.js`).
