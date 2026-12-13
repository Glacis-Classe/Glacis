# Maquettes du 3 décembre 2026

**En bref.** La maquette du **syllabaire** (programme du 2 décembre) :
un classeur à syllabes à l'écran, « à la manière de Syllabux », rangé dans le tableau Lecture. Elle ne fait pas partie
de Glacis : on l'ouvre dans un navigateur (`index.html`, la planche) pour choisir avant de coder.

## Ce que contient ce dossier

| Dossier | Contenu | Ira dans Glacis (une fois validé) |
|---|---|---|
| `commun/` | l'habit de Glacis pour les maquettes (copie de celui du 2 décembre) | rien : Glacis a déjà tout cela |
| `syllabaire/` | le classeur à volets, le hasard, la fluence, le tiroir des graphèmes ; `graphemes.js` : listes et règles de lecture | `tableaux/lecture-syllabaire.js` (partie du tableau Lecture) et `lecture/syllabaire-donnees.js` |

## Lisible dès le début

Comme celles du 2 décembre, cette maquette suit les règles de Glacis ([`../../REGLES_DU_CODE.md`](../../REGLES_DU_CODE.md)) :
noms entiers en français, un commentaire au-dessus de chaque fonction, un en-tête par fichier. Différences assumées :
des scripts classiques (pas de modules, pour s'ouvrir d'un double-clic) et les petites aides de `commun/glacis.js`.
Les polices sont lues dans `vendor/polices/` du dépôt (ou dans `polices/` de la page en ligne).
