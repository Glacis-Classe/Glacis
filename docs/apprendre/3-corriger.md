# Leçon 3 — Corriger

**But.** Lire un petit module, y trouver un défaut **grâce au test qui échoue**, le corriger, puis ajouter un cas au
test pour que le défaut ne revienne jamais. Durée : 45 minutes.

## Ce qu'il faut comprendre d'abord

Un **test** ↗ dit ce que le code doit donner : « 80 s'écrit *quatre-vingts* ». Quand on modifie le code, on relance les
tests ; si l'un échoue, son message dit **ce qui était attendu et ce qui a été obtenu**. Le test ne dit pas pourquoi :
c'est à nous de lire le code. Ici, on travaille sur `src/coeur/nombres-en-lettres.js` (78 lignes), qui écrit les
nombres en lettres pour l'horloge, le thermomètre, la numération et les rituels, et sur son test,
`tests/logique/outils.test.js`.

Un seul fichier de tests rapides se lance en une fraction de seconde, avec `node` (le moteur JavaScript hors du
navigateur, installé avec les outils, voir le README, partie « Construire et vérifier ») : `--test` lance son vérificateur de tests, `--test-reporter` lui fait
écrire le rapport en français, une ligne par bloc (`tests/logique/rapport.mjs` ; `.mjs` est un fichier JavaScript) :

```
node --test --test-reporter=./tests/logique/rapport.mjs tests/logique/outils.test.js
```

## 1. Lire le module

Ouvrez `src/coeur/nombres-en-lettres.js`. Les mots du langage qu'il emploie :

| Écrit | Se lit |
|---|---|
| `const PETITS_NOMBRES = ["zéro", "un", "deux", …]` | une **liste** nommée `PETITS_NOMBRES` ; `PETITS_NOMBRES[3]` est son élément n° 3 (on compte à partir de 0) : `"trois"` |
| `function enLettres(n, feminin = false) { … }` | une **fonction** : elle reçoit `n` (le nombre) et `feminin` (au féminin ? faux si on ne dit rien) |
| `if (n < 17) return auFeminin(PETITS_NOMBRES[n]);` | si `n` est plus petit que 17, la réponse est le mot de la liste (mis au féminin si on l'a demandé) |
| `Math.floor(n / 10)`, `n % 10` | le quotient entier de la division par 10 (les dizaines) ; le reste (les unités) |
| `unite === 0 ? dizaine : …` | « si `unite` vaut 0, alors `dizaine`, sinon … » (une condition en une ligne) |
| `"dix-" + PETITS_NOMBRES[n - 10]` | coller deux textes : `"dix-" + "sept"` donne `"dix-sept"` |

Lisez ensuite la ligne 47, celle des nombres de 80 à 99 :

```js
if (n < 100) return n === 80 ? "quatre-vingts" : "quatre-vingt-" + enLettres(n - 80, feminin);
```

« Si `n` est plus petit que 100 : pour 80 exactement, *quatre-vingts* (avec un s) ; sinon *quatre-vingt-* suivi du
reste écrit en lettres. » C'est la règle qu'on enseigne : *vingt* prend un s quand il est multiplié et termine le nombre.

## 2. Mise en situation : un défaut

Pour s'exercer, on fabrique soi-même un défaut, comme une faute de frappe : à la ligne 47, remplacez
`"quatre-vingts" :` (le premier mot, avant les deux-points) par `"quatre-vingt" :`. Ne touchez pas à
`"quatre-vingt-"`, plus loin sur la ligne. Enregistrez, et lancez le test :

```
node --test --test-reporter=./tests/logique/rapport.mjs tests/logique/outils.test.js
```

## 3. Ajouter un cas au test

Dans `tests/logique/outils.test.js`, le bloc `"nombres en lettres : centaines, mille, millions"` donne une liste de
nombres et ce qu'ils doivent donner. Ajoutez, après la ligne `101: "cent-un",`, la ligne suivante, avec quatre espaces devant comme ses voisines :

```js
    180: "cent-quatre-vingts",
```

## Exercice

1. Après le défaut (§ 2) : que dit le test ? Combien de blocs échouent, et pourquoi deux nombres différents ?
2. Corrigez sans `git restore` : remettez le s à la main. Relancez le test.
3. Ajoutez le cas 180 (§ 3), relancez le test, puis lancez `python3 build/verifier.py`.
4. Regardez `git diff`. Quels fichiers ont changé, et de combien de lignes ?
5. Gardez le nouveau cas sur une branche à vous (`git switch -c mon-sujet`), ou annulez-le.

## Corrigé

1. Deux blocs échouent sur onze :
   ```
   ✗ outils › nombres en lettres : de 0 à 99
       80 : obtenu 'quatre-vingt', attendu 'quatre-vingts'
   ✗ outils › nombres en lettres : centaines, mille, millions
       280 : obtenu 'deux-cent-quatre-vingt', attendu 'deux-cent-quatre-vingts'
   11 bloc(s), 2 échec(s)
   ```
   Le second nombre, 280, montre que la fonction **s'appelle elle-même** : pour 280, elle écrit « deux-cent- » puis
   demande `enLettres(80)`, qui passe par la ligne 47. Un défaut à un seul endroit en touche donc d'autres ; c'est
   pour cela qu'on teste plusieurs nombres.
2. Le test redevient vert : `11 bloc(s), 0 échec(s)`.
3. Le nouveau cas passe (`✓ outils › nombres en lettres : centaines, mille, millions`), et `build/verifier.py` finit par
   « Tout va bien. ».
4. `git diff` ne montre plus rien dans `src/coeur/nombres-en-lettres.js` (le défaut est réparé à l'identique) et une
   seule ligne ajoutée, `+    180: "cent-quatre-vingts",`, dans le test. C'est la bonne habitude : **un défaut
   corrigé laisse un test de plus**, qui l'empêchera de revenir.
5. Pour garder : `git fetch origin`, puis `git switch -c franck/test-180 origin/essai` (la modification vous suit), `git add -A`,
   `git commit -m "Test : 180 en lettres"`. Pour annuler : `git restore tests/logique/outils.test.js`.

**À retenir.** Lire le message du test (attendu, obtenu), lire le code qu'il désigne, corriger, relancer, et laisser
un test de plus. Prochaines étapes de la formation : relire le travail d'un assistant (palier 4), puis l'application
Windows (palier 5) ; ces leçons restent à écrire.
