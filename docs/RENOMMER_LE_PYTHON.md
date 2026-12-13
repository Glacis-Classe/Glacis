# Renommer les noms courts du Python

Les scripts Python de `tests/`, `build/` et `themes/` suivent les règles du code : des noms entiers (`page` et non `pg`,
`bouton` et non `b`). L'outil **`build/renommer-python.py`** renomme les noms **locaux** d'une fonction et **prouve**
que le programme reste le même.

## 1. Écrire un plan

Un fichier texte, par exemple `/tmp/plan.txt` :

```
fichier tests/commun.py
=pg page                 # dans tout le fichier : chaque fonction où « pg » est un nom local
ouvrir:b navigateur      # seulement dans la fonction « ouvrir »
```

Le nom de fonction est le **nom qualifié** de Python : `Classe.methode`, ou `dehors.<locals>.dedans` pour une fonction
rangée dans une autre.

## 2. Essayer, puis appliquer

```
python3 build/renommer-python.py /tmp/plan.txt --voir    # montre le nombre d'endroits, n'écrit rien
python3 build/renommer-python.py /tmp/plan.txt           # écrit, puis met en forme avec black
```

## 3. Ce que l'outil touche, et ce qu'il refuse

- **Renommé :** paramètres, variables, variables de boucle, `with … as`, `except … as`, fonctions et classes rangées
  dans une fonction ; partout où la fonction (ou une fonction rangée dedans) les lit, f-strings comprises.
- **Jamais touché :** un nom du module (il peut être importé ailleurs), un attribut (`objet.nom`), un mot dans une
  chaîne (le JavaScript des scénarios), un paramètre de `lambda`.
- **Refusé avant d'écrire :**
  - un paramètre qu'un appel du dépôt passe par son nom (`ouvrir(pg=…)`) ;
  - un module importé sans `as` (`import os`) ;
  - une fonction qui appelle `locals()`, `vars()`, `eval()` ou `exec()` (ils lisent les noms comme du texte) ;
  - un nouveau nom déjà employé dans la même fonction.

## 4. La preuve « même programme »

Python **compile** le script avant et après. Pour chaque fonction, l'outil compare :

- les instructions (le « bytecode ») ;
- les constantes (textes, nombres, mots-clés des appels) ;
- les noms globaux et les attributs lus ;
- les numéros de ligne.

Tout doit être identique, et chaque nom local qui diffère doit être un renommage du plan.

Un nom qui en **masquerait** un autre change les instructions. C'est le cas d'une variable nommée comme une fonction du
module, ou comme une variable de la fonction qui l'entoure : l'outil la refuse. Exemple réel :
dans `tests/commun.py`, `pg` ne peut pas devenir `page` dans `new_page`, car `page` y désigne déjà la fonction d'ouverture
d'une page.

Seule exception : le nom d'une classe rangée dans une fonction est gardé par Python en texte. Il peut changer s'il est
renommé par le plan.

## 5. Deux limites connues

- **Un seul nouveau nom par ancien nom et par plan.** Si `r` veut dire « réponse » dans une fonction et « rang » dans
  une autre, écrire deux consignes limitées (`lire:r reponse`, `ranger:r rang`) ou deux plans l'un après l'autre.
- **L'ordre des variables partagées.** Quand une fonction rangée dans une autre lit une de ses variables, Python range
  ces variables partagées par ordre alphabétique. Un renommage qui change cet ordre change les instructions : la
  preuve le refuse, même s'il serait juste. Choisir un autre nom vrai qui garde l'ordre (par exemple `chromium` plutôt
  que `navigateur`).

## 6. Ce que la preuve ne voit pas

Elle ne lit pas le **sens** du nouveau nom : c'est à vous de choisir un nom vrai.

Une fonction rangée dans une autre change de `__name__` en même temps que de nom. Aucun scénario ne s'en sert, mais un
message d'erreur affichera le nouveau nom.

Après un lot, passer les scénarios des fichiers touchés : `python3 tests/cibles.py`.
