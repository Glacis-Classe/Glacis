# Leçon 2 — Diagnostiquer

**But.** Devant une erreur, savoir **où** elle s'est produite et **pourquoi**, sans deviner. Durée : 30 minutes.

## Ce qu'il faut comprendre d'abord

Quand une ligne de JavaScript ne peut pas s'exécuter, le navigateur arrête la fonction en cours et produit une
**erreur** : un message (ce qui n'a pas marché) et une **pile d'appels** ↗ (où). Glacis note les erreurs de ce poste
dans **Réglages › Mises à jour, à propos › Journal des erreurs** ; la **console** ↗ du navigateur les montre aussi (⌥ ⌘ I
sur Mac, F12 sous Windows, onglet « Console »).

La pile désigne une ligne de la page **fabriquée** (`Glacis.html:64879`), pas du module : la page met bout à bout tous
les modules. L'outil `build/trouver-module.py` fait le chemin inverse.

## 1. Lire un message d'erreur

Un exemple réel (le chronomètre appelé de travers) :

```
TypeError: Cannot read properties of null (reading 'corps')
    at construire (file:///…/dist/Glacis.html:64879:26)
```

| Morceau | Sens |
|---|---|
| `TypeError` | le genre d'erreur : une valeur n'a pas le type attendu |
| `Cannot read properties of null (reading 'corps')` | on a voulu lire `corps` dans quelque chose qui vaut `null` (« rien ») |
| `at construire` | dans la fonction `construire` |
| `Glacis.html:64879:26` | ligne 64879 de la page fabriquée, 26ᵉ caractère |

Quand la pile a plusieurs lignes, la **première** qui cite `Glacis.html` est l'endroit de l'erreur ; les suivantes
disent qui avait appelé cette fonction.

## 2. Retrouver le module

```
python3 build/trouver-module.py 64879
```

```
dist/Glacis.html, ligne 64879 :
    const corps = this.corps;

vient de src/outils/chronometre.js, ligne 98 :
       95    /** Dessine le contenu de la fenêtre (étiquette, temps, tours) et les deux boutons du bas, …
       96     *  ceux de l'étiquette, puis relance l'affichage si le chronomètre tournait déjà. */
       97    construire() {
  →    98      const corps = this.corps;
       99      if (!corps?.isConnected) return;
```

La page doit être celle des sources d'aujourd'hui (refabriquez-la d'abord) : une page plus ancienne a d'autres numéros.

## 3. Lire le module

Chaque module commence par un **en-tête** qui dit ce qu'il fait (« Chronomètre : le temps qui passe, pause,
tours… »), ses **données** et ses **accroches** (les événements qu'il annonce ou écoute). Lisez-le toujours avant le
reste. Ensuite, deux mots du langage suffisent pour comprendre l'erreur :

- **`this`** veut dire « l'objet dont on a appelé la fonction ». Dans `Chrono.construire()`, `this` est l'objet
  `Chrono`, et `this.corps` est sa fenêtre. Si l'on appelle `construire` toute seule, sans `Chrono.` devant, `this`
  ne vaut rien : d'où « lire `corps` dans `null` ».
- **`?.`** (ligne 99) veut dire « si ce qui est à gauche existe » : `corps?.isConnected` ne plante pas quand `corps`
  est vide.
  La ligne 98 n'a pas cette précaution, parce que `this` est censé toujours exister.

Pour savoir **qui appelle** une fonction, on cherche son nom avec `grep` (« chercher un texte dans des fichiers » ;
`-r` : dans tout un dossier, `-n` : avec les numéros de ligne) : `grep -rn "construire()" src/outils/chronometre.js`.
Ici, la recherche trouve la ligne 97 (la définition, `construire() {`) et la ligne 62, le seul appel, dans `ouvrir`,
comme il faut. Dans tout `src/`, `grep -rn "Chrono.ouvrir" src` trouve deux lignes : l'en-tête qui la décrit
(ligne 12, un commentaire) et l'outil qui l'appelle (ligne 221).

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

3. Message : `Cannot read properties of null (reading 'corps')`, à la ligne `64879:26` de `Glacis.html` le
   29 novembre 2026 (votre numéro peut différer). `python3 build/trouver-module.py 64879` désigne
   `src/outils/chronometre.js`, ligne 98, dans `construire`. **Explication** : `construire` a été appelée sans son
   objet (`.call(null)` met `this` à « rien ») ; la ligne 98 lit `this.corps`, donc lit `corps` dans rien. Ce n'est pas
   un défaut du chronomètre : en temps normal, seule `ouvrir` l'appelle, avec le bon `this`.
4. Le journal note la date, le message et « ligne 64879:26 » ; `python3 build/trouver-module.py 64879:26` accepte
   cette forme telle quelle.

**À retenir.** Message (quoi), pile (où), `trouver-module.py` (quel module), en-tête du module (son rôle), puis la ligne.
Suite : [leçon 3 — Corriger](3-corriger.md).
