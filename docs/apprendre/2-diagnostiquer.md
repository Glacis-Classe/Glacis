# Leçon 2 — Diagnostiquer

**But.** Devant une erreur, savoir **où** elle s'est produite et **pourquoi**, sans deviner. Durée : 30 minutes.

## Ce qu'il faut comprendre d'abord

Quand une ligne de JavaScript ne peut pas s'exécuter, le navigateur arrête la fonction en cours et produit une
**erreur** : un message (ce qui n'a pas marché) et une **pile d'appels** ↗ (où). Glacis note les erreurs de ce poste
dans **Réglages › Mises à jour, à propos › Journal des erreurs** ; la **console** ↗ du navigateur les montre aussi (⌥ ⌘ I
sur Mac, F12 sous Windows, onglet « Console »).

La pile désigne une position de la page **fabriquée** (`Glacis.html:35713:6555` : ligne, puis caractère), pas du
module : la page met bout à bout tous les modules, et son programme est **réduit** (espaces retirés, noms locaux
raccourcis : la page est plus légère et démarre plus vite), si bien qu'une seule ligne porte le code de plusieurs
fonctions. L'outil `build/trouver-module.py` fait le chemin inverse, grâce à la **carte des sources** écrite à côté de
la page (`dist/Glacis.programme.map`).

## 1. Lire un message d'erreur

Un exemple réel (le chronomètre appelé de travers) :

```
TypeError: Cannot read properties of null (reading 'corps')
    at construire (file:///…/dist/Glacis.html:35713:6555)
```

| Morceau | Sens |
|---|---|
| `TypeError` | le genre d'erreur : une valeur n'a pas le type attendu |
| `Cannot read properties of null (reading 'corps')` | on a voulu lire `corps` dans quelque chose qui vaut `null` (« rien ») |
| `at construire` | dans la fonction `construire` (une méthode garde son nom ; une fonction isolée peut porter un nom raccourci, comme `Ve`) |
| `Glacis.html:35713:6555` | ligne 35713 de la page fabriquée, 6555ᵉ caractère |

Quand la pile a plusieurs lignes, la **première** qui cite `Glacis.html` est l'endroit de l'erreur ; les suivantes
disent qui avait appelé cette fonction.

## 2. Retrouver le module

```
python3 build/trouver-module.py 35713:6555
```

```
dist/Glacis.html, ligne 35713, colonne 6555 : vient de src/outils/chronometre.js, ligne 94 :
       91    /** Dessine le contenu de la fenêtre (étiquette, temps, tours) et les deux boutons du bas, …
       92     *  ceux de l'étiquette, puis relance l'affichage si le chronomètre tournait déjà. */
       93    construire() {
  →    94      const corps = this.corps;
       95      if (!corps?.isConnected) return;
```

Donnez toujours la ligne **et** la colonne. La page et sa carte doivent être celles des sources d'aujourd'hui
(refabriquez-les d'abord) : une page plus ancienne a d'autres numéros. Pour lire le programme à l'œil, sans
réduction : `python3 build/construire.py --lisible` (jamais pour une publication).

## 3. Lire le module

Chaque module commence par un **en-tête** qui dit ce qu'il fait (« Chronomètre : le temps qui passe, pause,
tours… »), ses **données** et ses **accroches** (les événements qu'il annonce ou écoute). Lisez-le toujours avant le
reste. Ensuite, deux mots du langage suffisent pour comprendre l'erreur :

- **`this`** veut dire « l'objet dont on a appelé la fonction ». Dans `Chrono.construire()`, `this` est l'objet
  `Chrono`, et `this.corps` est sa fenêtre. Si l'on appelle `construire` toute seule, sans `Chrono.` devant, `this`
  ne vaut rien : d'où « lire `corps` dans `null` ».
- **`?.`** (ligne 95) veut dire « si ce qui est à gauche existe » : `corps?.isConnected` ne plante pas quand `corps`
  est vide.
  La ligne 94 n'a pas cette précaution, parce que `this` est censé toujours exister.

Pour savoir **qui appelle** une fonction, on cherche son nom avec `grep` (« chercher un texte dans des fichiers » ;
`-r` : dans tout un dossier, `-n` : avec les numéros de ligne) : `grep -rn "construire()" src/outils/chronometre.js`.
Ici, la recherche trouve la ligne 93 (la définition, `construire() {`) et la ligne 58, le seul appel, dans `ouvrir`,
comme il faut. Dans tout `src/`, `grep -rn "Chrono.ouvrir" src` trouve deux lignes : l'en-tête qui la décrit
(ligne 12, un commentaire) et l'outil qui l'appelle (ligne 225).

## Exercice

1. Fabriquez la page, ouvrez-la dans Chrome, ouvrez la console (⌥ ⌘ I, onglet « Console »).
2. Tapez cette ligne puis Entrée ; elle appelle volontairement le chronomètre de travers :
   ```
   setTimeout(() => Glacis.Chrono.construire.call(null))
   ```
   (`window.Glacis` est la « vitrine » : les objets que la page montre pour les tests et la console ; `.call(null)`
   appelle la fonction sans son objet ; `setTimeout` la lance un instant après, comme une vraie erreur de la page.)
   Si Chrome refuse de coller dans la console, tapez `allow pasting`, Entrée, puis collez à nouveau.
3. Notez le message et le numéro de ligne (refabriquez la page d'abord : votre numéro dépend de vos sources). Retrouvez le module et la ligne. Expliquez ce qui s'est passé en une phrase.
4. Ouvrez Réglages › Mises à jour, à propos › Journal des erreurs (le code demandé est celui que vous avez choisi
   pour protéger Résultats et Réglages) : l'erreur y est aussi.

## Corrigé

3. Message : `Cannot read properties of null (reading 'corps')`, à la position `35713:6555` de `Glacis.html` le
   17 décembre 2026 (vos numéros peuvent différer). `python3 build/trouver-module.py 35713:6555` désigne
   `src/outils/chronometre.js`, ligne 94, dans `construire`. **Explication** : `construire` a été appelée sans son
   objet (`.call(null)` met `this` à « rien ») ; la ligne 94 lit `this.corps`, donc lit `corps` dans rien. Ce n'est pas
   un défaut du chronomètre : en temps normal, seule `ouvrir` l'appelle, avec le bon `this`.
4. Le journal note la date, le message et « construire (ligne 35713:6555) » ; `python3 build/trouver-module.py
   35713:6555` retrouve le module.

**À retenir.** Message (quoi), pile (où), `trouver-module.py` (quel module), en-tête du module (son rôle), puis la ligne.
Suite : [leçon 3 — Corriger](3-corriger.md).
