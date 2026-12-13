# Renommer un nom offert par un module

Un nom **offert** est un nom qu'un module partage avec les autres par `export` (`maj`, `Cal`, `ResXl` avant le
6 décembre 2026). L'outil habituel (`build/renommer.mjs`) refuse de le toucher, car d'autres modules l'emploient.
**`build/renommer-offert.mjs`** le renomme partout à la fois et **prouve** que la page reste le même programme.

## 1. Le plan

Un fichier texte, une consigne par ligne : `ancien nouveau`.

```
maj majuscule
Cal Calendrier
```

## 2. Essayer, puis appliquer

```
node build/renommer-offert.mjs --voir /tmp/plan.txt    # les modules touchés, rien n'est écrit
node build/renommer-offert.mjs /tmp/plan.txt           # écrit, range les import, prouve
```

## 3. Ce qui change, ce qui ne change pas

- **Change :** la déclaration offerte, les lignes `import`, et tous les emplois qui désignent cette variable, d'après les
  portées du langage. Une variable locale qui porte le même nom n'est pas touchée.
- **Ne change pas :** une propriété (`Rappels.maj()` reste tel quel), un mot dans un texte, et le nom d'une propriété
  écrite en abrégé : `{ maj }` devient `{ maj: majuscule }`. Ce nom de propriété peut être enregistré dans un fichier
  de la classe, ou lu par les scénarios dans la vitrine.

## 4. Les deux preuves

1. Dans chaque module touché, chaque emploi d'un nom renvoie à la même déclaration qu'avant : le nouveau nom n'en cache
   aucun autre.
2. La page entière est fabriquée avant et après, puis **réduite par esbuild** (noms des variables raccourcis en lettres).
   Les deux programmes réduits doivent être les mêmes, à une permutation des lettres près : mêmes propriétés, mêmes
   textes, même structure. Sinon, tout est remis comme avant.

## 5. Après l'outil : vitrine, scénarios, documentation

- **La vitrine** (`window.Glacis`, lue par les scénarios) garde l'ancien nom comme clé (`Cal: Calendrier`). Pour lui
  donner le nouveau : `python3 build/vitrine.py --retirer Cal`, puis `--ajouter Calendrier`.
- **Les scénarios** écrivent l'ancien nom dans leurs chaînes JavaScript (`"Cal.rang(maintenant())"`) : à remplacer
  dans les chaînes seulement, jamais après un point (`Rappels.maj`). Les tests de `tests/logique/` emploient les noms
  directement. La suite complète vérifie le tout.
- **Un contrôle qui cherche un nom dans le texte** est à mettre à jour (exemple : `build/cliquets.py` cherche
  `ICONES.nom =`).
- **La documentation de référence** (`GLOSSAIRE.md`, `reference/`) suit le nouveau nom. Le journal, les audits et les
  décisions gardent l'ancien : ils racontent ce qui était vrai à leur date.

## 6. Ce que la preuve ne voit pas

Le nom propre d'une fonction (`majuscule.name`) change avec elle. Aucun code de Glacis ne s'en sert.
