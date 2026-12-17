# outils/ : la boîte à outils de la classe

Les **outils** sont de petites fenêtres qu'on ouvre en classe : minuteur, chronomètre, horloge, thermomètre, calendrier,
fractions, droite graduée, balance, monnaie, tableau de numération, tables de multiplication, réglettes Cuisenaire… Chacun
garde ses réglages dans une section des préférences.

## Par où commencer la lecture

1. `outils.js` : la liste `OUTILS`, la boîte à outils en tiroir et la fenêtre « Outils ». **Tout outil s'inscrit dans
   `OUTILS` à son chargement.**
2. Un outil simple pour voir le modèle : `minuteur.js` ou `thermometre.js`.
3. `manipuler.js` : le cadre commun des outils à manipuler (Boîtes de 10, Balance des nombres, Triangle des opérations,
   Réglettes).

## Les modules principaux

| Module | Rôle |
|---|---|
| `outils-permanents.js` | le calendrier, l'horloge, le thermomètre et le tableau de conversion dans la boîte à outils |
| `outils-perso.js` | les outils de l'enseignant : une image (ou plusieurs faces) dans une fenêtre |
| `minuteur.js`, `chronometre.js`, `horloge.js`, `thermometre.js`, `conversion.js` | le temps, la température, les unités |
| `balance.js`, `balance-nombres.js`, `balance-objets.js` | la Balance à plateaux et la Balance des nombres |
| `numeration.js` et les `numeration-*.js` | le tableau de numération (chiffres, matériel, noms, aides, dessin) |
| `droite-graduee.js`, `tableau-nombres.js`, `comparer-nombres.js`, `fractions.js`, `monnaie.js`, `reglettes.js`, `reglettes-calculs.js`, `triangle-operations.js` | les outils de nombres |
| `table-multiplication.js` (+ `multiplication-baton.js`, `multiplication-tablette.js`) | la Table de multiplication, en trois modes |
| `projecteur.js` | un faisceau qui assombrit l'écran autour de ce qu'on veut montrer |
| `fleur-dessins.js` | les représentations d'un nombre, employées aussi par les rituels |
| `navigateur-outils.d.ts` | décrit à TypeScript deux choses du navigateur (fenêtre flottante du minuteur, `select()` d'un champ) ; ne fabrique rien |

## Les types

Tous les modules de `outils/` sont lus par TypeScript (`jsconfig.json`, `npm run types`) : leurs commentaires JSDoc
(`@param`, `@returns`, `@typedef`) disent ce qu'ils reçoivent et rendent, sans rien changer à la page. Mode souple :
aucune erreur ; mode strict : les modules listés dans `build/typage-strict.txt` (un module listé n'en sort plus).

## Ce que ce dossier ne fait pas

- Il ne contient pas les **tableaux** (tableau blanc, lignages, géométrie, opérations posées) : ils sont dans `tableaux/`.
- Il ne contient pas les rituels : ils sont dans `rituels/`, qui emploient certains dessins d'ici.
- Un outil garde ses réglages dans **sa propre** section des préférences (« chacun chez soi »).
- `outils.js` et `outils-perso.js` forment une boucle de deux modules, assumée (la boîte à outils montre les outils de
  l'enseignant, qui la redessinent quand on en ajoute un).
