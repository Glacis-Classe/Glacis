# Le mode d'emploi de Glacis

**En bref.** Le mode d'emploi est un **PDF imprimable** destiné aux enseignants :
[`Glacis-mode-d-emploi.pdf`](Glacis-mode-d-emploi.pdf). Il est gardé dans le dépôt et mis en ligne sur le site avec
chaque version (décision du 2 décembre 2026). Il est **fabriqué** à partir des chapitres de ce dossier par
`python3 build/manuel.py`, et **vérifié** à chaque commit par `build/verifier-manuel.py` : une fonction visible de
Glacis sans page est refusée (règle : [`../REGLES_DU_CODE.md`](../REGLES_DU_CODE.md) § 4 bis).

> **Lecture en ligne :** les chapitres de `chapitres/` montrent des captures `images/*.png` qui ne sont pas gardées
> par Git (elles se refont à chaque fabrication, voir plus bas). Pour lire le mode d'emploi illustré, ouvrez
> [`Glacis-mode-d-emploi.pdf`](Glacis-mode-d-emploi.pdf).

## Ce que contient ce dossier

| Fichier | Rôle |
|---|---|
| `chapitres/NN-nom.md` | un chapitre par écran ou par famille de fonctions, dans l'ordre de leur numéro |
| `scenes.json` | les captures : quoi ouvrir dans la classe de démonstration, quelle zone garder, où poser les repères |
| `classes.json` | les classes d'exemple : une journée inventée, à un ou deux niveaux, pour les scènes qui montrent une séance en cours |
| `manuel.css` | la mise en page A4 (police de lecture de Glacis, encre bleue) |
| `Glacis-mode-d-emploi.pdf` | le résultat, à imprimer ou à mettre en ligne |
| `empreinte.txt` | l'empreinte des chapitres et des scènes qui ont servi au PDF : dit s'il faut le refabriquer |

Les captures elles-mêmes vont dans `dist/manuel/images/` (non gardé par Git) : elles se refont à chaque fabrication,
toujours dans la classe de démonstration (prénoms fictifs), à une date et une heure fixes.

## Écrire un chapitre

```markdown
---
titre: L'écran d'accueil
couvre: ecran:accueil, widget:maintenant, widget:ensuite
---
# L'écran d'accueil

Une phrase qui dit à quoi sert l'écran, en mots d'enseignant.

![Légende de la capture](images/accueil.png)

1. **Le premier repère** : ce qu'on y voit, ce qu'on y fait.
2. **Le deuxième repère** : …

> **Astuce** : un encadré jaune pour un conseil.
```

- **`couvre:`** liste les fonctions décrites, écrites « famille:nom » comme dans `python3 build/verifier-manuel.py
  --liste` : `ecran`, `outil`, `tableau`, `rituel`, `preparer`, `widget`, `fonction` (Élèves, Atelier, Préparer,
  Résultats), `appli`. Une fonction peut être décrite dans plusieurs chapitres.
- **Les images** s'écrivent `images/NOM.png`, où NOM est une scène de `scenes.json`.
- **Le texte** : phrases courtes, présent, mots de l'interface en **gras** tels qu'ils s'affichent, touches entre
  accents graves (`O`, `Échap`). Les numérotés reprennent les numéros des repères de la capture.
- Le Markdown compris est volontairement simple : titres `#` `##` `###`, paragraphes, listes à puces et numérotées,
  **gras**, *italique*, accents graves, liens, images, encadrés `> ` et tableaux `| … |` (une ligne de tirets sous les
  titres). Une marque non comprise est refusée au commit (`build/texte_du_manuel.py`).

## Décrire une capture (scène)

```json
"accueil-en-ce-moment": {
  "ouvrir": "afficherVue('journee')",
  "zone": "#grilleDesWidgetsAccueil > .wg[data-wg=\"maintenant\"]",
  "marge": 20,
  "taille": [1366, 768],
  "attente": 0.8,
  "reperes": [{ "cible": "#top", "numero": 1 }]
}
```

- **`ouvrir`** : le code qui ouvre l'écran, comme dans `tests/captures.py` (mêmes noms de la vitrine `window.Glacis`).
- **`zone`** (facultative) : l'élément à garder, élargi de `marge` pixels ; sans zone, tout l'écran.
- **`reperes`** : pour chaque élément visé, un cadre pointillé rouge et une pastille numérotée. Un repère introuvable
  est signalé par `build/manuel.py` (la capture est prise quand même).
- **`classe`** (facultative) : une classe d'exemple de `classes.json` (`cp`, `cp-ce1`). La capture se prend à son heure, avec
  ses niveaux et sa journée ; sans elle, c'est la classe de démonstration telle qu'elle est.
- **`taille`** (1366 × 768 par défaut) et **`attente`** (secondes avant la prise) sont facultatives.

## Fabriquer le PDF

```
python3 build/manuel.py                   # toutes les captures citées, puis le PDF
python3 build/manuel.py --scene accueil   # une seule capture, puis le PDF
python3 build/manuel.py --sans-captures   # le PDF seul
```

Il faut la page construite (`python3 build/construire.py`, faite au besoin par le script) et Chromium (Playwright,
comme pour les scénarios). Les captures sont ramenées à 256 couleurs, ce qui allège le PDF d'un tiers. Le PDF se refabrique **avant chaque publication**, une fois la version
numérotée (sa page de garde donne le numéro) ; il est publié avec la page sur le site.
