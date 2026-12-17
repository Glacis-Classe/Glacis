# Atelier des applis

Les sources des applis intégrées à Glacis (Échecs, Labo des signes, La dizaine cachée, Les sons), de leur canevas commun
et de leur outil de construction. Même licence que Glacis : GPL-3.0-or-later (fichier `LICENSE` à la racine).

| Dossier | Contenu |
|---|---|
| `_sources/<appli>/` | les sources d'une appli (styles, script, page modèle), son `construire.py` et ses tests (`tests/essai.py`, Playwright) ; `_sources/build/` : images d'émojis communes |
| `<appli>/` | la fiche `appli.json` (nom, version, notes) et l'icône `icone.svg` ; la page `index.html` construite n'est pas gardée ici |
| `_canevas/` | le canevas commun (styles, script, polices) posé dans chaque page |
| `_modele/` | le point de départ d'une nouvelle appli |
| `eslint.config.js` | le contrôle du code des sources (voir plus bas) |
| `outils/` | `nouvelle.py` (nouvelle appli d'après le modèle), `canevas.py` (poser ou mettre à jour le canevas dans une page écrite à la main) |

## Construire et essayer

```
python3 atelier-applis/_sources/echecs/construire.py     # écrit atelier-applis/echecs/index.html
python3 atelier-applis/_sources/echecs/tests/essai.py    # contrôles dans Chromium (Playwright)
```

Même chose pour `dizaine-cachee`, `labo-signes` et `les-sons`. La construction est reproductible (ni date, ni hasard).

## Contrôler le code des sources

```
npx eslint -c atelier-applis/eslint.config.js atelier-applis
```

Aucune erreur attendue : pas de variable ou de nom non déclaré, pas de bloc vide, pas de condition « ? : » dans une autre,
fonctions peu ramifiées (complexité 15 au plus, imbrication 4 au plus). Les noms offerts d'un fichier à l'autre (`Canevas`,
`Moteur`, `chercherCoup`, `NIVEAUX_BOT`, `DONNEES_SONS`, `IMAGES_SONS`) sont déclarés dans ce fichier. Dans les Échecs,
`chercherCoup` et `fabriqueMoteur` sont recopiés tels quels dans un Worker : tout ce dont ils ont besoin doit rester écrit
à l'intérieur de ces deux fonctions.

## Mettre à jour une appli intégrée dans Glacis

1. Retoucher les sources, augmenter `version` (et `notes`) dans `<appli>/appli.json`, reconstruire, lancer les tests.
2. Construire Glacis (`python3 build/construire.py`, depuis la racine du dépôt) : il construit lui-même chaque appli de
   l'atelier (`build/applis_atelier.py`), la met en forme par Prettier et range `appli.json`, `icone.svg` et `index.html`
   dans `dist/applis/<appli>/` (ignoré par Git), puis dans sa page. Rien n'est à recopier : la page de Glacis porte
   toujours l'atelier tel qu'il est. Tant que rien ne change dans l'atelier, les applis déjà construites resservent.
3. Contrôler (`python3 build/verifier.py`) : le contrat d'appli et les cliquets de Glacis s'appliquent à la page construite.

## Ajouter une appli

Ses sources et son `construire.py` dans `_sources/<appli>/` (il écrit `<appli>/index.html`, d'un seul tenant), sa fiche
`appli.json` et son icône dans `<appli>/` : la construction suivante de Glacis la range dans sa page, sans une ligne à
changer ailleurs (`docs/APPLIS.md` § 2.3). Pour la retirer, supprimer ces deux dossiers.

Les applis personnelles de l'auteur ne sont pas ici.
