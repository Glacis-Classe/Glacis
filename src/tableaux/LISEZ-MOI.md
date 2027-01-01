# tableaux/ : les tableaux de la classe

Les **tableaux** sont les grandes surfaces qu'on projette : tableau blanc, tableau avec lignages (Seyès), numération,
opérations posées, géométrie, lecture (texte en couleur, syllabaire, fluence). Chacun a un calque de dessin (stylo, gomme),
un dock en verre en bas de l'écran et peut être enregistré en « séance ».

## Par où commencer la lecture

1. `tableaux.js` : l'onglet « Tableaux » et l'objet `Tableau` ; les types déclarés ailleurs (Lecture, Opérations, Géométrie)
   passent par `declarerType` et `declarerOnglet`.
2. `actions.js` : la barre d'actions et le dock du bas ; ses membres s'ajoutent à `Tableau` (`declarerPartie`).
3. `tableau-numeration.js` : un exemple complet : un nombre montré à la fois en tableau, en bande numérique et en représentation.

## Les modules principaux

| Groupe | Modules |
|---|---|
| Cœur et dock | `tableaux.js`, `tableaux-feuille.js` (lignages), `tableaux-anciennes-operations.js`, `tableaux-seances.js`, `fichier-de-tableau.js` (contrôle d'un fichier reçu), `actions.js`, `actions-dock.js`, `actions-dock-gestes.js`, `actions-operations.js` |
| Tableau blanc | `blanc-elements.js`, `blanc-elements-gestes.js`, `blanc-bulles.js`, `blanc-fleches.js`, `banque-images.js` (illustrations OpenMoji) |
| Lignages | `lignes-modele.js`, `outils-lignes.js`, `outils-lignes-gestes.js` |
| Numération et opérations | `tableau-numeration.js`, `tableau-numeration-lignes.js`, `bande-numerique.js`, `manipulation*.js`, `reglages-numeration.js`, `dizaines.js`, `dizaines-dessins.js`, `dizaines-aspect.js`, `dizaines-echelle.js`, `operations.js`, `operations-posees.js`, `operations-illustration.js` |
| Numération, plusieurs nombres | `nombres-concurrents.js` (la liste, séparer, la place de la somme), `nombres-concurrents-vue.js` (pastilles, « Séparer »), `manipulation-nombres.js` et `provenance-des-elements.js` (à quel nombre est un élément), `manipulation-additionner.js` (l'outil « Additionner »), `manipulation-lignes.js` (fond commun), `manipulation-couloirs.js` (une bande chacun), `manipulation-forme.js` (changer la forme de ce qui est posé), `couloirs-numeration.js` et `collection-en-mots.js` (calculs sans écran), `styles-des-nombres.js`, `dizaines-aspect-nombres.js` |
| Géométrie | `geometrie.js`, `geometrie-dock.js`, `geometrie-figures.js`, `geometrie-guides.js`, `geometrie-aimant.js`, `geometrie-dessin.js`, `geometrie-gestes.js` |
| Lecture | `lecture.js`, `lecture-choix.js`, `lecture-options.js`, `lecture-corrections.js`, `lecture-pages.js`, `lecture-extraire.js`, `lecture-couleurs.js`, `lecture-historique.js` (ce que ↶ remet), `lecture-document.js` et les neuf `lecture-document-….js` (le document lui-même, syllabes en couleur, sur toute la fiche ou sur le texte choisi), `lecture-syllabaire.js`, `lecture-syllabaire-graphemes.js`, `lecture-syllabaire-minute.js`, `fluence.js`, `fluence-resultats.js` |
| Écriture et dessin | `tableaux-dessin.js`, `encre-tableaux.js`, `surcouche.js`, `historique.js`, `historique-reglages.js` |
| Sortie | `tableaux-impression.js`, `pages-enregistrees.js`, `pages-enregistrees-barre.js` (séances) |
| Opérations posées (parties de `operations.js` et `operations-posees.js`) | `operations-hasard.js`, `operations-grille.js`, `operations-options.js`, `operations-actions.js` ; `operations-posees-base.js`, `-addition.js`, `-soustraction.js`, `-multiplication.js`, `-division.js` |
| Aide | `aide.js` |

## Les types

Tous les modules de `tableaux/` sont lus par TypeScript (`jsconfig.json`, `npm run types`) : leurs commentaires JSDoc
disent ce qu'ils reçoivent et rendent, sans rien changer à la page. Mode strict : aucune erreur dans aucun module.
`TableauEntier` (`tableaux.js`) décrit le tableau entier, `this` de chaque partie.

## Ce que ce dossier ne fait pas

- Il ne contient pas les règles de découpage en syllabes ni la liste des graphèmes étudiés : elles sont dans `lecture/`.
- Il ne contient pas les outils (balance, horloge, minuteur…) ni les rituels : voir `outils/` et `rituels/`.
- Il n'est pas employé par `documents/` : les tableaux **s'inscrivent** auprès de `Docs` (`Docs.declarerTableaux`).
- L'encre (écriture au stylet) est un moteur commun du socle (`coeur/encre.js`) ; ici on ne fait que la brancher.
