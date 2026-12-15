# Renommer les noms courts du HTML et des styles

**En bref.** Une classe CSS (`prim`), un identifiant (`vTab`) ou un attribut `data-` (`data-c`) se répond entre le
JavaScript, les feuilles de style, la page `src/index.html`, les scénarios et le mode d'emploi. Un emploi oublié ne
fait aucune erreur : un style ou un bouton cesse de marcher sans bruit. L'outil `build/renommer-html.mjs` trouve les
emplois, renomme, et prouve que rien d'autre n'a changé ; les **captures d'écran comparées** prouvent qu'aucun style
ni aucun bouton n'a été perdu. Mesure suivie : `nom-html-court` de `node build/noms.mjs` (lot 2 du programme de
lisibilité, [`LISIBILITE_DEBUTANT.md`](LISIBILITE_DEBUTANT.md) § 8.6).

## 1. Les noms à choisir

| Genre | Forme | Exemple |
|---|---|---|
| classe | mots entiers en français, liés en « camelCase » comme aujourd'hui ; 5 caractères au moins | `prim` → `actionPrincipale` |
| identifiant | même forme ; 6 caractères au moins | `vTab` → `vueTableaux` |
| attribut `data-` | mots en minuscules liés par des tirets (le HTML ne garde pas les majuscules) ; « dataset » les lit en camelCase | `data-nombre-cases` ↔ `dataset.nombreCases` |

Le nom dit **ce qu'est l'élément**, pas comment il est dessiné. L'outil refuse un nom qui existe déjà quelque part dans
le dépôt (hors documentation) : un nom nouveau se retrouve donc d'une seule recherche. Les noms courts admis
(`btn`, `on`, `card`…) restent dans `build/noms-html-admis.txt` ; cette liste ne s'allonge qu'avec l'accord du responsable du projet.

## 2. Pas à pas

1. **Lister** : `node build/renommer-html.mjs --lister classe prim` (ou `id vTab`, `data c`). Chaque ligne donne la
   position (`fichier ligne:colonne`), la sorte d'emploi et l'extrait. Trois sortes demandent une lecture :
   - « sélecteur dans une chaîne libre » : un `.prim` ou `#vTab` dans une chaîne qui n'est pas passée à
     `querySelector`, `$` ou `closest` (une table de sélecteurs, par exemple). Renommé d'office : vérifier que c'est
     bien un sélecteur, sinon l'exclure ;
   - « À RELIRE » : un mot égal au nom dans une chaîne (`classe: "prim"`, `actif ? " prim" : ""`,
     `AccesRapides.rang("vTab")`), ou un sélecteur collé à un mot (`x.prim`, qui peut être une propriété). **Pas**
     renommé d'office : l'inclure par une ligne `+` si c'est le nom ;
   - « FABRIQUÉ ? » : un morceau de chaîne collé à une partie calculée (`"pr" + x`, `` `pr${x}` ``) qui pourrait former
     le nom. Lire le code : si le nom peut être fabriqué ainsi, renommer aussi le morceau à la main (ou laisser le nom).
2. **Écrire le plan** (un fichier texte) :

   ```
   classe prim actionPrincipale !         # « ! » : les noms fabriqués signalés ont été relus
   + src/documents/barre-sortie.js 48:56  # ce mot isolé est bien la classe : il est renommé
   - src/outils/x.js 12:40                # ce « .prim » n'est pas la classe : il reste
   id vTab vueTableaux !
   data c couleur src/eleves/appel.js src/eleves/appel.css   # data- : limité aux fichiers nommés (sans fichier : partout)
   ```
   Les positions se lisent toujours dans les fichiers **avant** le plan (celles de `--lister`).
3. **Voir**, puis **appliquer** : `--voir PLAN`, puis `node build/renommer-html.mjs PLAN`. Rien n'est écrit si une
   preuve échoue (§ 3).
4. **Restes** : `--restes PLAN` liste chaque ligne où l'ancien nom reste un mot entier. Corriger à la main les
   **commentaires** qui le citent, les scénarios Python qui l'emploient autrement que dans un sélecteur (une valeur
   comparée, un `getElementById('…')`), et justifier les autres (une variable `prim`, une autre chose du même nom).
5. **Captures** avant et après, comparées :
   ```
   python3 build/construire.py && python3 tests/captures.py --rapide     # sur le code d'avant : copier dist/captures/<commit>
   (renommer, reconstruire) python3 tests/captures.py --rapide            # sur le code d'après
   python3 tests/captures.py --comparer AVANT APRES
   ```
   Une différence ne compte que si deux prises du code d'avant sont identiques (les applis intégrées tirent leurs
   pièces au hasard : `appli-dizaine-cachee` change d'une prise à l'autre). Une barre qui perd un bouton, un style qui
   disparaît : un emploi a été oublié (souvent un mot isolé non inclus).
6. **Contrôles** : `npm run forme` ; `node build/noms.mjs --abaisser` ; `python3 build/verifier.py` ; les scénarios
   qui touchent les écrans concernés (`python3 tests/cibles.py NOMS…`, nommés à la main).

## 3. Ce que l'outil prouve, et ce qu'il ne prouve pas

**Prouvé** (sinon rien n'est écrit) : (1) le nouveau nom n'existait nulle part ; (2) remettre l'ancien nom à la place
du nouveau redonne chaque fichier d'origine, octet pour octet ; (3) un fichier JavaScript garde le même arbre, sauf le
texte de chaînes et de gabarits et les noms lus par `dataset` : aucune variable, aucune instruction ne change ;
(4) aucun morceau de chaîne collé à une partie calculée ne peut former l'ancien nom, sauf consigne marquée `!`.

**Pas prouvé** : qu'aucun emploi n'a été **oublié** (un nom rangé dans une variable, une classe écrite dans un texte
libre). C'est le rôle des mots « À RELIRE », de `--restes`, des captures comparées et des scénarios.

**Hors de l'outil** : les applis intégrées (`src/applis/integrees/`) se corrigent dans l'atelier des applis ([`atelier-applis/`](../atelier-applis/LISEZ-MOI.md)), puis
se recopient. Les thèmes ne sont pas touchés : ils désignent les zones de la page par un nom à eux (`date`, `nowIc`),
traduit en sélecteur par `TH_ZONES` (`src/themes/themes-importes.js`) ; seul ce sélecteur change.

## 4. Règles d'envoi

- Un envoi par petite famille de noms (un écran, un composant) : code, styles, scénarios et commentaires ensemble.
- Ne pas mêler un renommage à une correction ni à une nouveauté ; un défaut découvert se corrige dans un envoi à part.
- Le message dit le nombre de noms courts avant et après (`node build/noms.mjs`, colonne `nom-html-court`).

## 5. Pièges rencontrés au lot 2 (5 et 6 décembre 2026)

- **Un nom passé à une fonction qui fabrique l'élément** (`pas("minutes", "dm")`, `bouton("nmAl")`, une clé
  `cle: "pt"` lue par `dataset[cle]`) : l'outil ne le voit pas. Les captures et les scénarios le trouvent ; chercher
  aussi l'ancien nom entre guillemets (`"dm"`) dans les fichiers renommés.
- **Le JavaScript écrit dans un scénario Python** : une propriété du même nom qu'une classe (`Atelier.etat().doc`), un
  identifiant employé comme variable (`clock`), une liste d'identifiants sans `#`. Relire chaque « À RELIRE ».
- **Les valeurs attendues des tests ne changent jamais** (`tests/*.json`, dont `inventaire-reference.json`) : l'outil n'y
  touche pas. Si un lecteur de l'inventaire relit un nom renommé, c'est le lecteur qui le relit sous l'ancien nom.
- **Deux groupes qui travaillent en même temps peuvent choisir le même nouveau nom** pour deux choses : avant de réunir
  leurs branches, comparer leurs plans (un nouveau nom ne doit venir que d'un ancien).
- **Les applis intégrées** ont leurs propres styles dans leur cadre : un nom de Glacis renommé ne les touche pas, et leurs
  noms (`data-x` des Échecs) ne se renomment pas avec ceux de Glacis.
