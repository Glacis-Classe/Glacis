# Applis intégrées à Glacis

Depuis le 20 novembre 2026, une appli partagée fait partie de la page de Glacis : un dossier par appli, ici.

| Fichier | Rôle |
|---|---|
| `appli.json` | `nom`, `version`, `description`, `couleur`, `icone`, `entree` (comme `docs/APPLIS.md`) |
| `index.html` | la page de l'appli, **d'un seul tenant** (styles, scripts, polices et images dans la page) ; elle parle à Glacis par le pont `window.MaClasse` (`<script src="/_ma-classe/pont.js"></script>`) |
| `icone.svg` | son icône |

`build/construire.py` range chaque dossier dans la page (`APPLIS_INTEGREES`, `src/applis/applis.js`). Dans un navigateur,
l'appli s'ouvre depuis la page ; dans l'application Windows, Glacis la dépose dans « Applis/<dossier> » du dossier de la
classe (et la remplace quand sa version change), puis l'ouvre à l'adresse `appli://`.

La page de chaque appli est rangée **compressée** (un paquet gzip, `paquet-appli-<id>`, décompressé à l'ouverture ou au dépôt de l'appli : `docs/CONSTRUCTION_ET_EDITIONS.md` § 2) : elle doit être de l'UTF-8 valide, sinon la construction s'arrête ; une fois déposée, elle a exactement les octets de `index.html` (`tests/applis_integrees.py` compare les empreintes).

**Contrat d'appli** (lot H7, 28 novembre 2026) : une appli = un dossier ; l'ajouter ou la retirer ne demande de modifier aucune
ligne du reste de `src/` (`docs/APPLIS.md` § 2.3). Deux gardes à la construction (`build/contrat_applis.py` : fiche et page
conformes, aucune citation d'une appli hors de son dossier) et un scénario d'ajout et de retrait (`tests/contrat_applis.py`).

L'atelier des applis (sources, tests, `construire.py`) est le dossier [`atelier-applis/`](../../../atelier-applis/LISEZ-MOI.md) de ce dépôt, sous la même licence GPL-3.0-or-later. On recopie ici le dossier construit ; les pages de ces applis sont déjà sous la même licence.

**Mise en forme** (lot 14, 26 novembre 2026) : la page de chaque appli est mise en forme par Prettier (`npm run forme`), comme
le reste de `src/` ; le script et les styles sont identiques après réduction, le balisage ne change qu'en espaces. Une page
recopiée de l'atelier se remet en forme avant d'être enregistrée ici. La page de Glacis pèse 67 Ko de plus (indentation).

- `echecs` : Échecs 1.3.2 (15 décembre 2026 : code rangé, rien ne change pour les élèves ; canevas commun ; lot H7 : pictogrammes dessinés, « ? », ↶ en icône ; canevas lisible), recopiée de l'atelier (commit `2b0132c`, qui reprend aussi les retouches du lot H7 faites d'abord dans Glacis). Identifiant, fichier de données
  (`echecs.json`) et clé de repli inchangés : les parties déjà enregistrées sont gardées.
- `labo-signes` : Labo des signes 1.0.2 (15 décembre 2026 : code rangé, rien ne change pour les élèves ; canevas lisible), recopiée de l'atelier (commit `2b0132c`) ; réglages dans `reglages.json`.
- `dizaine-cachee` : La dizaine cachée 1.0.2 (code rangé le 15 décembre 2026, rien ne change pour les élèves ; 1.0.1 : 29 novembre 2026 ; remplace « Dizaines et unités » de l'atelier ; canevas lisible),
  recopiée de l'atelier (commit `2b0132c`) ; quatre modes (Manipuler, Cachée ?, Combien ?, Pareil ?), réglages dans `reglages.json`.
- `les-sons` : Les sons 1.0.1 (code rangé le 15 décembre 2026, rien ne change pour les élèves ; 1.0.0 : 3 décembre 2026), recopiée de l'atelier (commit `2a02169`) ; 69 étapes dans l'ordre du guide « Pour enseigner la
  lecture et l'écriture au CP », quatre modes (Découvrir, Écouter, Lire, Écrire), réglages et séances dans `reglages.json` et `seances.json`.
  Ses images sont des émojis Noto (Apache 2.0) : leur licence est dans `vendor/noto-emoji/` et dans Réglages › À propos › Licences.

Toutes suivent le **canevas commun** (`docs/APPLIS.md` § 2.2) : en-tête déclaré par le pont et posé dans la barre de menus,
ligne d'options en haut de la page, aucune voix de synthèse.
