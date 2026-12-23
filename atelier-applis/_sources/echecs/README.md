# Échecs — sources

Sources de l'appli **Échecs**, intégrée à Glacis depuis le dossier `echecs/` de l'atelier des applis. Ce dossier
commence par `_` : il n'est pas une appli et n'est jamais publié.

L'appli reprend l'ancien tableau « Échecs » de Glacis (commit `09484c1`, retiré depuis de l'application) : `regles.js`
et `robot.js` viennent de `src/tableaux/echecs-regles.js` et `src/tableaux/echecs-robot.js` (seuls leurs en-têtes ont changé : droits, crédit des tables) ; `echecs.js` est
`src/tableaux/echecs.js` dont le cadre du tableau (barre d'options, dialogues, préférences) est remplacé par celui de
l'appli ; `echecs.css` reprend les règles « Échecs » de `src/styles/fin.css` avec la charte de Glacis.

**Licence** (version 1.1.0, audit avant publication du 18 novembre 2026) : © 2026 Franck VARAULT, **GNU GPL version 3 ou
ultérieure** (`"licence": "GPL-3.0-or-later"` dans `appli.json`, texte dans `echecs/licences/GPL-3.0.txt`, en-tête de
droits dans la page et dans chaque source). Composants tiers : la police **Glacis Lecture** (version réduite et renommée
d'Andika © SIL International, licence OFL 1.1 : `Glacis-Lecture-OFL.txt` et `Glacis-Lecture-FONTLOG.txt`, fichiers repris
de `vendor/polices/` de Glacis) ; les tables de position du robot (« Simplified Evaluation Function » de
Tomasz Michniewski, Chess Programming Wiki), créditées dans `robot.js`. Pièces et icône : dessins SVG du projet.

**Palette** (1.1.0) : celle de Glacis, variables `--ech-*` de `echecs.css` (cases papier `#f6f1e3` et bleu de réglure
`#8ea6dd`, dernier coup en miel, roi en échec entouré de corail) ; plus aucune couleur reprise d'un site d'échecs.

**À garder tels quels** (sinon parties et situations enregistrées introuvables) : `window.MaClasse`,
`/_ma-classe/pont.js`, l'identifiant `echecs`, le fichier `echecs.json`, la clé `applis-classe.echecs`.

## Construire

```bash
python3 _sources/echecs/construire.py             # écrit echecs/index.html (une page autonome) et echecs/licences/
python3 _sources/echecs/construire.py --verifier  # échoue si echecs/index.html n'est pas à jour
```

Une seule page, tout intégré (styles, scripts, police Glacis Lecture) : elle marche servie par Glacis
(`http://appli.localhost/echecs/`), copiée dans un cadre protégé depuis une adresse `blob:` (Glacis dans un
navigateur) et ouverte seule. Construction reproductible (ni date, ni hasard).

**Avant de republier** : augmenter `version` (et `notes`) dans `echecs/appli.json`, reconstruire, lancer les tests,
commiter `_sources/echecs` et `echecs/` ensemble.

| Fichier | Rôle |
|---|---|
| `page.html` | gabarit de la page : barre du haut, zone de jeu, marqueurs `@@…@@` |
| `echecs.css` | charte (pilules, segments, pastilles à allumer) et échiquier ; les dialogues et les messages brefs sont ceux du canevas |
| `regles.js` | moteur des règles : coups légaux, échec, mat, pat, roque, prise en passant, nulles |
| `robot.js` | robot adversaire : alpha-bêta, cinq niveaux ; tourne dans un Worker |
| `echecs.js` | l'appli : en-tête, icônes, données, situations, enregistrement (l'objet `Echecs`) |
| `echecs-plateau.js` | dessin de l'échiquier, des flèches, du panneau de côté et de la liste des coups |
| `echecs-souris.js` | clic, glisser-déposer, clic droit (annotations), exécution d'un coup, fins de partie |
| `echecs-composer.js` | composer une situation, la garder ou la supprimer, fenêtre des règles, clavier |
| `echecs-adversaire.js` | le robot (Worker), ses réglages, l'aide et le démarrage de l'appli |
| `polices/` | Glacis Lecture 400 et 700 (WOFF2), sa licence OFL et son journal des modifications |
| `licences/GPL-3.0.txt` | texte de la licence de l'appli, copié dans `echecs/licences/` |
| `tests/essai.py` | contrôles Chromium (voir ci-dessous) |

## Enregistrement

Un seul fichier, `echecs.json`, dans `Glacis/Applis/echecs/donnees/` (le dossier de la classe) (pont `window.MaClasse`) : réglages
d'affichage, règles, sens de l'échiquier, robot, situations gardées (« Vos situations ») et partie en cours. Écriture
regroupée (une écriture pour plusieurs changements rapprochés, vidée à la fermeture). Ouverte seule : `localStorage`
(clé `applis-classe.echecs`) ; dans un cadre protégé sans stockage, rien n'est gardé.

## Tester (Playwright, Chromium)

```bash
python3 _sources/echecs/tests/essai.py [dossier_des_captures]
```

Page seule à 1920 × 1080 et 1366 × 768 (barre sur deux lignes au plus, échiquier et panneau dans la hauteur,
aucun défilement horizontal), partie, notation, annuler, coup refusé, glisser-déposer, flèches au clic droit, options
d'affichage, retournement, rechargement, robot, situation à étoiles, règles, composer, garder et supprimer une
situation ; faux pont (`echecs.json` lu puis écrit) ; cadre protégé `blob:` avec le robot ; écran étroit. Échoue à
la première erreur JavaScript.
