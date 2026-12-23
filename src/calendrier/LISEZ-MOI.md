# calendrier/ : le calendrier de l'année

Ce dossier tient le **calendrier de l'école** : quels jours sont des jours de classe (lundi, mardi, jeudi, vendredi, hors
vacances de la zone B et jours fériés, dont ceux d'Alsace-Moselle), et la fenêtre d'outil « Calendrier » où l'on coche,
étiquette (piscine, sortie, évaluation…) et annote chaque jour. L'annotation se fait en mode modification, protégé par le
code.

## Par où commencer la lecture

1. `calendrier.js` : l'objet `Cal` est le calendrier lui-même ; `lundiDe` rend le lundi d'une semaine ; `VueCal` est la
   fenêtre. `calendrier-vue.js` écrit le reste de la fenêtre (le mois, ses cases, l'éditeur d'un jour : partie de `VueCal`,
   par `declarerPartie`). `calendrier-dessins.js` tient le dessin de chaque mois, la croix d'un jour coché et leurs
   couleurs. `calendrier.css` est la feuille de style.

## Les données

Un fichier par année scolaire (`calendrier/calendrier-AAAA-AAAA.json`, dans le dossier « Glacis » de la classe), choisi selon
la date du jour. Les calendriers officiels de la zone B sont écrits dans le module (`CALENDRIERS`) et jamais modifiés.

## Ce que ce dossier ne fait pas

- Il ne contient **pas l'emploi du temps** : celui-ci s'inscrit auprès de `Cal` (`Cal.declarerEmploiDuTemps`) pour donner le
  jour de classe suivant et les périodes particulières. Le modèle est dans `journee/edt-modele.js`, l'étiquette des périodes
  dans `preparer/edt-periodes.js`.
- Il ne fait pas l'appel ni le journal de classe : ceux-ci **emploient** `Cal`.
- Il n'emploie que le socle (`coeur/`), jamais un autre écran.
