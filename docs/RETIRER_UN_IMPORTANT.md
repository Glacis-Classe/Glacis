# Retirer un `!important`

**En bref.** `!important` force une déclaration à gagner contre toutes les autres. C'est commode sur le moment, mais
ensuite plus rien ne peut la corriger sans un autre `!important`, et un débutant ne sait plus quelle règle agit. Le
contrôle `important` de `build/cliquets-autorises.txt` compte ceux qui restent ; il ne peut que baisser. On en retire
un **sans rien changer à l'écran**, et on le prouve par les **styles calculés** de chaque élément.

## 1. Comprendre pourquoi il est là

Avant de toucher, trouver **contre quoi** il gagne :

- une règle écrite **plus loin** dans l'ordre des feuilles (`build/modules.txt`), ou **plus précise** (un `#id`, plus
  de classes) : c'est le cas courant ;
- un style posé **par le JavaScript** sur l'élément (`element.style.width = …`, attribut `style="…"`) : seul
  `!important` le bat ;
- une feuille **d'impression** (`@media print`) qui doit l'emporter sur l'écran ;
- les **thèmes** (`src/themes/`) qui habillent certaines zones.

Les deux derniers cas et le style posé par le JavaScript d'un autre module : on **laisse** le `!important` et on écrit
une ligne de commentaire au-dessus, qui dit pourquoi. Les autres se corrigent.

## 2. Corriger à la source

« On modifie une règle là où elle est écrite » (`docs/REGLES_DU_CODE.md`) : la bonne correction est presque toujours
de changer **la règle battue** (lui retirer la déclaration qui gêne, la restreindre à son vrai élément), puis de retirer
le `!important` devenu inutile. Si deux règles de même force se disputent, on garde la valeur gagnante **dans une
seule** des deux. Éviter les ruses (sélecteur doublé `.x.x`) : elles cachent le problème au lieu de le régler.

## 3. Prouver : styles calculés identiques

```
python3 build/construire.py && python3 tests/captures.py --rapide --styles      # avant : copier dist/captures/<commit>
(corriger, reconstruire)  python3 tests/captures.py --rapide --styles            # après
python3 tests/captures.py --comparer AVANT APRES
```

`--styles` garde, pour chaque écran, l'empreinte du style **calculé** de chaque élément (et de ses `::before` /
`::after`) : `--comparer` dit combien d'éléments ont changé, même quand rien ne se voit sur l'image. Pour lire ce qui a
changé sur un écran : `--styles --detail --seul ECRAN` des deux côtés, puis `--comparer`. Il faut **zéro** élément
changé. En fin de lot : la série complète (deux tailles, trois thèmes), et les scénarios d'impression.

Limites : les captures montrent l'état d'ouverture de chaque écran, pas un survol, un glisser ou une fenêtre ouverte
en cours de travail. Pour une règle qui ne vise que ces états, ouvrir l'état à la main (scénario de l'écran) ou laisser
le `!important` en le notant.

## 4. Envoi

Un envoi par feuille ou par petit groupe : la correction, `npm run plafonds` (le plafond
`important` de la feuille baisse dans `build/plafonds.json`), `python3 build/verifier.py`, et le nombre avant / après dans le message.
