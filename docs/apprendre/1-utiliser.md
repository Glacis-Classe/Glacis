# Leçon 1 — Utiliser

**But.** Fabriquer la page, la vérifier, lancer un test, livrer un essai, et surtout **annuler** : après cette leçon, on
peut tout essayer sans crainte. Durée : 30 minutes.

## Ce qu'il faut comprendre d'abord

Glacis n'est pas écrit dans `Glacis.html`. Il est écrit dans environ 250 petits fichiers, les **modules** ↗, rangés dans
`src/` par écran (`src/outils/chronometre.js` est le chronomètre). La page qu'on ouvre en classe est **fabriquée** à
partir d'eux :

```
src/ (les modules)  ──►  python3 build/construire.py  ──►  dist/Glacis.html (la page, environ 10 Mo)
```

Conséquence : **on modifie toujours un fichier de `src/`, jamais `dist/Glacis.html`**, qui est refait à chaque
fabrication (Git l'ignore d'ailleurs : il n'est pas dans l'historique).

## 1. Fabriquer et ouvrir

```
python3 build/construire.py
open -a "Google Chrome" dist/Glacis.html
```

La dernière ligne affichée ressemble à `dist/Glacis.html : 9894 Ko, 322 modules`.

## 2. Vérifier

```
python3 build/verifier.py
```

Trois étapes défilent (construire, tests rapides et contrôles, documentation), puis un bilan :

```
Bilan :
  ✓ construire la page                           4 s  dist/Glacis.html : 9894 Ko, 322 modules
  ✓ tests rapides et contrôles du code          29 s  erreurs: aucune
  ✓ documentation                                0 s  Documentation cohérente : …
Tout va bien. Pour les scénarios dans un navigateur : --scenarios.
```

Les **tests rapides** ↗ vérifient les calculs sans navigateur (les nombres en lettres, les dates, les numéros de
version…) ; les **contrôles** relisent le code (mise en forme, noms, imports).

## 3. Lancer un scénario

Un **scénario** ↗ ouvre la page dans un vrai navigateur et clique comme vous. Celui des outils dure environ
une minute :

```
python3 tests/cibles.py outils
```

Il finit par `✓ outils (57 s)` (le temps varie de quelques secondes), un bilan d'une ligne, « Tout est bon. » et
`FIN`. Il faut avoir installé Playwright et Chromium (README, partie « Construire et vérifier »). Sans nom de scénario, `python3 tests/cibles.py` choisit seul ceux que vos changements
concernent.

## 4. Livrer un essai

Un essai est simplement une copie de la page, sous un nom qu'on reconnaît :

```
cp dist/Glacis.html ~/Desktop/"Glacis - essai.html"
```

`~/Desktop` est le Bureau du Mac. Le fichier s'ouvre sur n'importe quel ordinateur avec Chrome ou Edge. Rien n'est publié.

## 5. Voir et annuler

```
git status                         # quels fichiers ont changé
git diff                           # quelles lignes : « - » retirée, « + » ajoutée
git restore src/outils/chronometre.js   # ce fichier redevient comme au dernier commit ↗
```

## Exercice

1. Ouvrez `src/outils/chronometre.js` dans un éditeur de texte : TextEdit convient (menu Format › « Convertir au format
   texte » s'il montre une mise en page). Cherchez (⌘ F) `titre: "Chronomètre"`, ligne 58, et remplacez-le par
   `titre: "Mon chronomètre"`. **Enregistrez** (⌘ S) : sans cela, Git ne voit rien.
2. Fabriquez la page, ouvrez-la, ouvrez le chronomètre (Outils) : le titre a changé.
3. Tapez `git status`, puis `git diff`. Que voyez-vous ?
4. Annulez la modification. Vérifiez que `git status` ne montre plus rien, refabriquez : le titre est revenu.

## Corrigé

3. `git status` nomme un seul fichier modifié, `src/outils/chronometre.js`. `git diff` montre la ligne avant (en « - »)
   et après (en « + ») :
   ```
   -      { titre: "Chronomètre", icone: "chrono", l: 34, h: 38, agrandir: true },
   +      { titre: "Mon chronomètre", icone: "chrono", l: 34, h: 38, agrandir: true },
   ```
4. `git restore src/outils/chronometre.js`. Ensuite `git status` dit « nothing to commit, working tree clean » (rien à
   enregistrer, dossier propre). S'il commence par « Not currently on any branch », vous n'êtes sur aucune branche :
   ce n'est pas grave, `git switch -c mon-sujet` en crée une. `dist/Glacis.html` n'apparaît jamais dans `git status` : la page fabriquée n'est pas
   suivie par Git ; c'est pour cela qu'il faut la refabriquer.

**À retenir.** Modifier `src/`, fabriquer, vérifier ; `git diff` pour voir, `git restore` pour défaire.
Suite : [leçon 2 — Diagnostiquer](2-diagnostiquer.md).
