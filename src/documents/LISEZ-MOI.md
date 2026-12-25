# documents/ : ouvrir, présenter et imprimer des documents

Ce dossier fait deux choses : **ouvrir les documents de la classe** (PDF, Word, images, consignes) dans une fenêtre ou en
présentation, et fournir les **pièces communes pour imprimer** les fiches de Préparer (aperçu A4, barre de sortie,
enregistrement en PDF).

## Par où commencer la lecture

1. `documents.js` : le panneau « Documents » (le dossier `documents` de la classe, sur trois niveaux), le lecteur PDF
   (pdf.js, chargé seulement à la première ouverture d'un PDF) et la visionneuse.
2. `fenetre-document.js` : ouvrir un PDF, un Word, une image ou des consignes dans une fenêtre déplaçable ; `fenetre-document-rendu.js`
   écrit le rendu du PDF, du Word et de l'image (partie de `FenDoc`, par `declarerPartie`).
3. `fiche-a4.js` : les outils communs aux générateurs de fiches (page A4, aperçu, impression).

## Les modules

| Module | Rôle |
|---|---|
| `documents.js` | le panneau « Documents », la visionneuse, l'index des fichiers (le « Matériel » des séances) |
| `documents-tuiles.js` | la liste du panneau : lecture du dossier, tuiles, vignettes (partie de `Docs`) |
| `visionneuse-lecteur.js` | le lecteur : échelle, zoom, pas à pas, page de PDF (partie de `Visionneuse`) |
| `fenetre-document.js` | un document en fenêtre (`FenDoc`) |
| `fenetre-document-rendu.js` | son rendu : PDF, Word, image (partie de `FenDoc`) |
| `word-html.js` | affiche un `.docx` tel quel : titres, gras, listes, tableaux, images |
| `odt-html.js` | la même chose pour un `.odt` (LibreOffice) |
| `feuilles-word.js` | le format de la page d'un Word ou d'un LibreOffice, et son aperçu découpé en feuilles |
| `presentation.js`, `presentation.css` | mode présentation : un PDF se projette page par page, en plein écran, sur fond noir |
| `consignes.js` | une consigne par ligne, chacune avec un pictogramme deviné d'après ses mots |
| `fiche-a4.js` | page A4, aperçu et impression communs aux fiches |
| `barre-sortie.js` | la barre de commandes qui fait sortir une fiche de l'écran (corrigé, nouveau tirage, imprimer, PDF) |
| `export-pdf.js` | le bouton « PDF » à côté de chaque bouton d'impression ; rien ne part sur Internet |

## Ce que ce dossier ne fait pas

- Il ne **fabrique pas les fiches** : les générateurs (modèles d'écriture, graphisme, horloges…) sont dans `preparer/`, qui
  emploie les pièces d'ici.
- Il n'ouvre pas lui-même les tableaux ni la lecture en couleur : ceux-ci s'**inscrivent** auprès de `Docs`
  (`Docs.declarerTableaux`), pour que `documents/` n'emploie pas `tableaux/`.
- Il ne garde pas les PDF enregistrés : ils vont où l'enseignant les range.
