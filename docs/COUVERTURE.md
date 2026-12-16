# Couverture des modules par les scénarios

Fabriqué par `python3 tests/couverture.py` à partir de `tests/carte-scenarios.json` (carte du commit `99294b57`) : ne pas modifier à la main. Refaire la carte (`tests/cibles.py --tous --carte`) puis ce fichier après une suite complète.

Règle : un module est couvert par au moins un scénario **avant** sa restructuration. Les modules « données seules » n'ont rien à parcourir. Les tests rapides de la logique (`tests/logique/`) et les lignes « couvre: » des scénarios comptent aussi (voir l'en-tête de `tests/couverture.py`).

**En bref** : 285 modules JavaScript ; **9** modules de code jamais parcourus, **2** parcourus seulement au démarrage commun, **40** par un ou deux scénarios.

## 1. Aucune fonction appelée, même au démarrage

| Module | Taille | Nature |
|---|---|---|
| `coeur/stockage-format.js` | 7 Ko | ≈ 12 fonctions |
| `coeur/monnaie-images.js` | 104 Ko | données seules |
| `preparer/plan-de-classe-formulaire.js` | 15 Ko | ≈ 52 fonctions |
| `preparer/plan-de-classe-placement.js` | 10 Ko | ≈ 45 fonctions |
| `preparer/plan-de-classe-sorties.js` | 5 Ko | ≈ 11 fonctions |
| `preparer/structure-ecole-recherche.js` | 7 Ko | ≈ 22 fonctions |
| `outils/couleurs-cuisenaire.js` | 1 Ko | données seules |
| `outils/reglettes-calculs.js` | 3 Ko | ≈ 6 fonctions |
| `preparer/fiches-accueil.js` | 13 Ko | ≈ 37 fonctions |
| `atelier/imagier-donnees.js` | 33 Ko | données seules |
| `journee/culture-ephemeride.js` | 50 Ko | données seules |
| `journee/culture-oeuvres.js` | 33 Ko | données seules |
| `journee/widgets-installer.js` | 0 Ko | données seules |
| `accompagnement/visites-rituels-documents.js` | 6 Ko | ≈ 12 fonctions |
| `accompagnement/tutoriels-atelier.js` | 3 Ko | ≈ 1 fonctions |

## 2. Seulement le démarrage commun

Leurs fonctions sont appelées au chargement de Glacis (par au moins 90 % des scénarios), mais aucun scénario ne vérifie ce qu'elles font.

| Module | Taille | Nature |
|---|---|---|
| `coeur/apres-geste.js` | 3 Ko | ≈ 9 fonctions |
| `demarrage/reinitialisation.js` | 7 Ko | ≈ 20 fonctions |

## 3. Un ou deux scénarios (ou tests rapides, `logique/…`)

| Module | Taille | Nature | Scénarios |
|---|---|---|---|
| `coeur/version.js` | 1 Ko | données seules | `logique/conversion-journee`, `logique/versions` |
| `coeur/edition.js` | 7 Ko | ≈ 9 fonctions | `ergonomie_lot_d` |
| `coeur/cadence.js` | 2 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/icones.js` | 26 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/format-dossier.js` | 9 Ko | ≈ 29 fonctions | `logique/format-dossier` |
| `coeur/donnees-par-defaut.js` | 5 Ko | ≈ 1 fonctions | `logique/coeur` |
| `rituels/problemes-donnees.js` | 5 Ko | données seules | `logique/rituels` |
| `remplacant/notice.js` | 6 Ko | ≈ 24 fonctions | `remplacant_notice` |
| `lecture/syllabes-donnees.js` | 8 Ko | ≈ 1 fonctions | `logique/syllabes` |
| `lecture/syllabaire-donnees.js` | 7 Ko | ≈ 5 fonctions | `syllabaire` |
| `lecture/graphemes-etudies.js` | 2 Ko | ≈ 6 fonctions | `inventaire`, `syllabaire` |
| `tableaux/operations-illustration.js` | 16 Ko | ≈ 45 fonctions | `inventaire`, `logique/operations` |
| `resultats/programme-cp.js` | 24 Ko | ≈ 5 fonctions | `logique/resultats` |
| `resultats/programmes-niveaux.js` | 149 Ko | ≈ 8 fonctions | `logique/resultats` |
| `themes/collection-themes.js` | 5 Ko | ≈ 13 fonctions | `logique/themes` |
| `coeur/cadre-fenetre.js` | 6 Ko | ≈ 14 fonctions | `cadre_fenetre` |
| `tableaux/aide.js` | 5 Ko | ≈ 2 fonctions | `inventaire` |
| `tableaux/tableaux-impression.js` | 10 Ko | ≈ 15 fonctions | `inventaire`, `tableau_impression` |
| `journee/edt-excel-grille.js` | 11 Ko | ≈ 30 fonctions | `logique/edt-import` |
| `tableaux/lecture-extraire.js` | 10 Ko | ≈ 39 fonctions | `documents_word` |
| `tableaux/lecture-syllabaire-minute.js` | 10 Ko | ≈ 29 fonctions | `syllabaire` |
| `tableaux/lecture-syllabaire.js` | 25 Ko | ≈ 91 fonctions | `inventaire`, `syllabaire` |
| `rituels/aide.js` | 3 Ko | ≈ 1 fonctions | `inventaire` |
| `outils/numeration-aides.js` | 9 Ko | ≈ 24 fonctions | `inventaire`, `logique/outils` |
| `preparer/aide.js` | 4 Ko | ≈ 2 fonctions | `inventaire` |
| `resultats/aide.js` | 2 Ko | ≈ 1 fonctions | `inventaire` |
| `resultats/reglages-resultats.js` | 20 Ko | ≈ 63 fonctions | `logique/resultats`, `logique/resultats-notation` |
| `remplacant/edition-remplacant.js` | 12 Ko | ≈ 24 fonctions | `ergonomie_lot_d` |
| `journee/widgets-types.js` | 7 Ko | ≈ 19 fonctions | `accueil_widgets`, `logique/accueil` |
| `journee/seances-liees.js` | 6 Ko | ≈ 19 fonctions | `ergonomie_lot_d` |
| `preparer/edt-impression.js` | 14 Ko | ≈ 31 fonctions | `edt_complements` |
| `applis/applis-reglages.js` | 14 Ko | ≈ 54 fonctions | `inventaire`, `applis` |
| `atelier/banque-maths.js` | 153 Ko | ≈ 169 fonctions | `atelier` |
| `atelier/banque-francais.js` | 109 Ko | ≈ 112 fonctions | `atelier` |
| `atelier/banque-sciences.js` | 20 Ko | ≈ 21 fonctions | `atelier` |
| `atelier/banque-histoire.js` | 27 Ko | ≈ 34 fonctions | `atelier` |
| `atelier/banque-langues.js` | 10 Ko | ≈ 13 fonctions | `atelier` |
| `atelier/atelier-aide.js` | 3 Ko | ≈ 4 fonctions | `atelier_annuler`, `inventaire` |
| `atelier/atelier-word.js` | 17 Ko | ≈ 30 fonctions | `inventaire`, `atelier` |
| `journee/widgets-francais.js` | 14 Ko | ≈ 38 fonctions | `accueil_widgets_francais` |
| `journee/widgets-culture.js` | 39 Ko | ≈ 134 fonctions | `accueil_widgets_culture`, `csp_application` |
| `accompagnement/prise-en-main.js` | 8 Ko | ≈ 26 fonctions | `version_en_ligne` |

## Scénarios sans relevé

Ils n'ouvrent pas la page de façon suivie par la carte : `logique`, `chargement_erreurs`, `garde_fou_couches`.
