# Couverture des modules par les scénarios

Fabriqué par `python3 tests/couverture.py` à partir de `tests/carte-scenarios.json` (carte du commit `e721fb7`) : ne pas modifier à la main. Refaire la carte (`tests/cibles.py --tous --carte`) puis ce fichier après une suite complète.

Règle : un module est couvert par au moins un scénario **avant** sa restructuration. Les modules « données seules » n'ont rien à parcourir. Les tests rapides de la logique (`tests/logique/`) et les lignes « couvre: » des scénarios comptent aussi (voir l'en-tête de `tests/couverture.py`).

**En bref** : 297 modules JavaScript ; **0** modules de code jamais parcourus, **0** parcourus seulement au démarrage commun, **41** par un ou deux scénarios.

## 1. Aucune fonction appelée, même au démarrage

| Module | Taille | Nature |
|---|---|---|
| `coeur/monnaie-images.js` | 104 Ko | données seules |
| `rituels/procedures-calcul-bo.js` | 3 Ko | données seules |
| `outils/couleurs-cuisenaire.js` | 1 Ko | données seules |
| `atelier/imagier-donnees.js` | 33 Ko | données seules |
| `journee/culture-ephemeride.js` | 50 Ko | données seules |
| `journee/culture-oeuvres.js` | 33 Ko | données seules |
| `journee/widgets-installer.js` | 0 Ko | données seules |

## 2. Seulement le démarrage commun

Leurs fonctions sont appelées au chargement de Glacis (par au moins 90 % des scénarios), mais aucun scénario ne vérifie ce qu'elles font.

| Module | Taille | Nature |
|---|---|---|

## 3. Un ou deux scénarios (ou tests rapides, `logique/…`)

| Module | Taille | Nature | Scénarios |
|---|---|---|---|
| `coeur/version.js` | 1 Ko | données seules | `logique/conversion-journee`, `logique/versions` |
| `coeur/edition.js` | 7 Ko | ≈ 9 fonctions | `ergonomie_lot_d` |
| `coeur/cadence.js` | 2 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/icones.js` | 26 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/donnees-par-defaut.js` | 5 Ko | ≈ 1 fonctions | `logique/coeur` |
| `rituels/problemes-donnees.js` | 5 Ko | données seules | `logique/rituels` |
| `remplacant/notice.js` | 6 Ko | ≈ 22 fonctions | `remplacant_notice` |
| `lecture/syllabes-donnees.js` | 8 Ko | ≈ 1 fonctions | `logique/syllabes` |
| `lecture/syllabaire-donnees.js` | 7 Ko | ≈ 5 fonctions | `syllabaire` |
| `lecture/graphemes-etudies.js` | 2 Ko | ≈ 6 fonctions | `inventaire`, `syllabaire` |
| `tableaux/operations-illustration.js` | 16 Ko | ≈ 45 fonctions | `inventaire`, `logique/operations` |
| `resultats/programme-cp.js` | 24 Ko | ≈ 5 fonctions | `logique/resultats` |
| `resultats/programmes-niveaux.js` | 149 Ko | ≈ 8 fonctions | `logique/resultats` |
| `coeur/cadre-fenetre.js` | 6 Ko | ≈ 15 fonctions | `cadre_fenetre` |
| `tableaux/aide.js` | 5 Ko | ≈ 2 fonctions | `inventaire` |
| `tableaux/tableaux-impression.js` | 10 Ko | ≈ 15 fonctions | `inventaire`, `tableau_impression` |
| `eleves/melange.js` | 2 Ko | ≈ 5 fonctions | `inventaire` |
| `tableaux/lecture-extraire.js` | 9 Ko | ≈ 36 fonctions | `documents_word` |
| `tableaux/lecture-syllabaire-minute.js` | 9 Ko | ≈ 29 fonctions | `syllabaire` |
| `tableaux/lecture-syllabaire.js` | 25 Ko | ≈ 92 fonctions | `inventaire`, `syllabaire` |
| `rituels/aide.js` | 3 Ko | ≈ 1 fonctions | `inventaire` |
| `outils/numeration-aides.js` | 9 Ko | ≈ 24 fonctions | `inventaire`, `logique/outils` |
| `preparer/aide.js` | 4 Ko | ≈ 2 fonctions | `inventaire` |
| `preparer/structure-ecole-recherche.js` | 7 Ko | ≈ 22 fonctions | `outils_preparer2` |
| `resultats/aide.js` | 2 Ko | ≈ 1 fonctions | `inventaire` |
| `remplacant/edition-remplacant.js` | 12 Ko | ≈ 24 fonctions | `ergonomie_lot_d` |
| `journee/widgets-types.js` | 7 Ko | ≈ 19 fonctions | `accueil_widgets`, `logique/accueil` |
| `outils/reglettes-calculs.js` | 3 Ko | ≈ 6 fonctions | `inventaire`, `reglettes` |
| `journee/seances-liees.js` | 6 Ko | ≈ 22 fonctions | `ergonomie_lot_d` |
| `preparer/edt-impression.js` | 14 Ko | ≈ 31 fonctions | `edt_complements` |
| `preparer/fiches-accueil.js` | 13 Ko | ≈ 38 fonctions | `assistant_sonde`, `fiches_preparation` |
| `applis/applis-reglages.js` | 14 Ko | ≈ 54 fonctions | `inventaire`, `applis` |
| `atelier/banque-maths.js` | 153 Ko | ≈ 169 fonctions | `atelier` |
| `atelier/banque-francais.js` | 109 Ko | ≈ 112 fonctions | `atelier` |
| `atelier/banque-sciences.js` | 20 Ko | ≈ 21 fonctions | `atelier` |
| `atelier/banque-histoire.js` | 27 Ko | ≈ 34 fonctions | `atelier` |
| `atelier/banque-langues.js` | 10 Ko | ≈ 13 fonctions | `atelier` |
| `atelier/atelier-aide.js` | 3 Ko | ≈ 4 fonctions | `atelier_annuler`, `inventaire` |
| `atelier/atelier-word.js` | 15 Ko | ≈ 29 fonctions | `inventaire`, `atelier` |
| `journee/widgets-francais.js` | 15 Ko | ≈ 40 fonctions | `accueil_widgets_francais` |
| `journee/widgets-culture.js` | 40 Ko | ≈ 136 fonctions | `accueil_widgets_culture`, `csp_application` |
| `accompagnement/tutoriels-atelier.js` | 3 Ko | ≈ 1 fonctions | `assistant_tutoriels_1920`, `assistant_tutoriels_1366` |
| `accompagnement/prise-en-main.js` | 8 Ko | ≈ 26 fonctions | `version_en_ligne` |

## Scénarios sans relevé

Ils n'ouvrent pas la page de façon suivie par la carte : `logique`, `chargement_erreurs`, `garde_fou_couches`.
