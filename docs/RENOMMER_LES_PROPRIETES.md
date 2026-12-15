# Renommer les propriétés courtes d'un format

**En bref.** Décision de Franck du 4 décembre 2026 : les propriétés courtes des fichiers de la classe (`{ c: … }`,
`nb`, `t`) prennent un nom entier **avant la publication de la 6.0** ; Glacis convertit au chargement les données
écrites avec les anciens noms, après une copie de sauvegarde (`reference/DONNEES.md` § 5 bis). Cette page est la
procédure d'un agent qui renomme **une forme** (une sorte d'objet enregistré) ou les propriétés internes d'un dossier.

## 1. Les trois pièces

| Pièce | Rôle |
|---|---|
| `src/coeur/noms-des-formats.js` | la table : chaque forme, ses sources et chemins, `autrefois: { nouveau: "ancien" }`, ses modules, la date `applique` (absente : proposition). Les noms proposés sont à relire par Franck |
| `build/proprietes-courtes.json` | ce qui ne se renomme **pas** par la table : formats à ne pas renommer (et pourquoi), propriétés internes jamais enregistrées (renommage seul, sans conversion), relevé par module |
| `build/renommer-proprietes.mjs` | l'outil : `--lister NOM`, `--brouillon FORME`, `--voir PLAN`, `PLAN`, `--restes PLAN` ; prouve que seuls les noms prévus ont changé |

## 2. Renommer une forme enregistrée, pas à pas

1. **Lire** la forme dans la table, et les modules qu'elle cite. Vérifier ses chemins dans un vrai fichier (dossier
   témoin `tests/dossier-temoin/`, classe de démonstration, données réelles de `tests/logique/conversion-table.test.js`,
   où chaque source d'une forme doit trouver un objet) ; compléter `modules` si un autre module la lit.
2. **Brouillon** : `node build/renommer-proprietes.mjs --brouillon FORME > /tmp/plan.txt` (`--partout` : tous les modules
   de `src/` et les scripts de `tests/`). Chaque ligne est un emploi d'un ancien nom, avec sa sorte (accès, clé,
   raccourci, déstructuration, méthode, chaîne) et l'extrait du code.
3. **Trier** : retirer chaque ligne dont l'emploi n'est pas la forme (le même `c` peut être une couleur d'encre ici, une
   colonne là). En cas de doute, lire la fonction. Une chaîne (`"c" in x`, `x[cle]` avec `cle = "c"`) ne se renomme que si
   elle désigne la propriété.
4. **Voir**, puis **appliquer** : `--voir /tmp/plan.txt`, puis `node build/renommer-proprietes.mjs /tmp/plan.txt`. Rien
   n'est écrit si une preuve échoue (§ 3).
5. **Chercher les oublis** : `--restes /tmp/plan.txt` liste les emplois de l'ancien nom qui restent dans les fichiers
   du plan, et les lignes des scénarios Python qui semblent l'employer : justifier chacun (autre sens) ou l'ajouter à un
   nouveau plan. Le JavaScript des scénarios Python (`tests/*.py`) se corrige **à la main** : l'outil ne le lit pas.
6. **Activer la conversion** : dans la table, poser `applique: "AAAA-MM-JJ"` sur la forme, **dans le même envoi** que
   le code renommé (sans elle, les anciennes données ne seraient plus lues ; avec elle sans le code, les nouvelles).
   Un ancien nom de `autrefois` que le code garde (abréviation de plus de deux lettres, lettre libre) est **retiré de la
   forme** avant : sinon la conversion le renommerait et le code ne le trouverait plus. Les formes d'un même objet
   imbriqué (problème, schéma, quantité) s'appliquent ensemble ; un chemin écrit aussi avec l'ancien nom du parent
   (`locks.…`) couvre une forme parente appliquée plus tard.
7. **Une donnée lue hors de `Store`** (clé du navigateur, fichier de séance) : vérifier que son module la lit par
   `ConversionNoms.convertir(source, valeur)` (modèle : `Encre.reglage`, `coeur/encre.js`). Les fichiers de `Store`
   passent par le stockage (appel décrit dans `reference/DONNEES.md` § 5 bis, posé une seule fois).
8. **Contrôles** : `npm run forme` ; `node build/noms.mjs --abaisser` ;
   `python3 build/verifier.py` ; les scénarios qui touchent le format, **seuls** ; si le format est dans le dossier
   témoin, `python3 tests/dossier_temoin.py --refaire` (changement voulu, relu dans Git) ; `DONNEES.md` : noms du format
   mis à jour.

## 3. Ce que l'outil prouve, et ce qu'il ne prouve pas

**Prouvé** (sinon rien n'est écrit) : (1) l'arbre du fichier renommé est exactement celui d'avant, sauf aux positions
du plan, où un nom de propriété ou une chaîne est passé de l'ancien au nouveau ; (2) remettre l'ancien texte aux seules
positions renommées redonne le fichier d'origine, octet pour octet ; (3) après Prettier, les deux fichiers minifiés par
esbuild ne diffèrent que par ces noms. En plus : aucun objet ne reçoit
deux fois la même propriété (`{ c: 1, couleur: 2 }`), aucun nouveau nom n'est un nom que le langage lit de lui-même
(`toJSON`, `then`, `constructor`…).

**Pas prouvé** : qu'aucun emploi n'a été **oublié**. Un `x.c` laissé alors que l'objet s'appelle maintenant `couleur`
se lit sans erreur et vaut `undefined`. Seuls `--restes`, la relecture et les scénarios le voient. Un objet qui avait
déjà une propriété du nouveau nom (ajoutée ailleurs que dans un objet écrit) n'est pas vu non plus.

## 4. Propriétés internes (jamais enregistrées)

Même outil, sans table ni conversion : `--lister NOM FICHIER…`, écrire le plan à la main (ou `=ancien nouveau` pour
un fichier où le nom n'a qu'un sens), appliquer, `--restes`. Les propositions de noms des familles fréquentes sont dans
`build/proprietes-courtes.json` › `internes.familles`. Attention aux **modèles de la banque de l'Atelier** : leurs
options (`pt`, `lh`, `hl`…) deviennent des propriétés des éléments enregistrés ; elles se renomment avec les formes de
l'Atelier.

## 5. Règles d'envoi

- Un envoi par forme (ou par petite famille de formes d'un même module) : code renommé, scénarios corrigés, date
  `applique`, documentation. Le message dit le nombre de propriétés courtes avant et après (`node build/noms.mjs`).
- Ne pas mêler un renommage à une correction ni à une nouveauté ; un défaut découvert va dans `DETTES_ET_PISTES.md`.
- Plus de fichiers réservés : la branche `dev/appli-linux` sera reprise après la 6.0 dans un chantier dédié ; le stockage appelle le convertisseur depuis le 4 décembre.
