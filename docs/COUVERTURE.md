# Couverture des modules par les scénarios

Fabriqué par `python3 tests/couverture.py` à partir de `tests/carte-scenarios.json` (carte du commit `03ab6d1`) : ne pas modifier à la main. Refaire la carte (`tests/cibles.py --tous --carte`) puis ce fichier après une suite complète.

Règle : un module est couvert par au moins un scénario **avant** sa restructuration. Les modules « données seules » n'ont rien à parcourir. Les tests rapides de la logique (`tests/logique/`) et les lignes « couvre: » des scénarios comptent aussi (voir l'en-tête de `tests/couverture.py`).

**En bref** : 317 modules JavaScript ; **16** modules de code jamais parcourus, **1** parcourus seulement au démarrage commun, **38** par un ou deux scénarios.

## 1. Aucune fonction appelée, même au démarrage

| Module | Taille | Nature |
|---|---|---|
| `atelier/imagier-donnees.js` | 33 Ko | données seules |
| `coeur/monnaie-images.js` | 104 Ko | données seules |
| `journee/culture-ephemeride.js` | 50 Ko | données seules |
| `journee/culture-oeuvres.js` | 33 Ko | données seules |
| `outils/couleurs-cuisenaire.js` | 1 Ko | données seules |
| `preparer/compteurs-dessin.js` | 7 Ko | ≈ 9 fonctions |
| `preparer/conjugaison-choix.js` | 3 Ko | ≈ 12 fonctions |
| `preparer/conjugaison-donnees.js` | 7 Ko | données seules |
| `preparer/conjugaison-fiche.js` | 8 Ko | ≈ 19 fonctions |
| `preparer/conjugaison-moteur.js` | 8 Ko | ≈ 22 fonctions |
| `preparer/graphisme-donnees.js` | 6 Ko | ≈ 15 fonctions |
| `preparer/modeles-ecriture-dessin.js` | 9 Ko | ≈ 12 fonctions |
| `preparer/modeles-ecriture-donnees.js` | 2 Ko | ≈ 1 fonctions |
| `preparer/plan-de-classe-dessin.js` | 6 Ko | ≈ 8 fonctions |
| `preparer/plan-de-classe-disposition.js` | 4 Ko | ≈ 7 fonctions |
| `preparer/plan-de-classe-donnees.js` | 3 Ko | données seules |
| `preparer/plan-de-classe-import.js` | 5 Ko | ≈ 12 fonctions |
| `rituels/procedures-calcul-bo.js` | 3 Ko | données seules |
| `tableaux/dizaines-aspect.js` | 12 Ko | ≈ 55 fonctions |
| `tableaux/dizaines-dessins.js` | 12 Ko | ≈ 22 fonctions |
| `tableaux/dizaines-echelle.js` | 4 Ko | ≈ 16 fonctions |
| `tableaux/geometrie-dock.js` | 15 Ko | ≈ 62 fonctions |
| `tableaux/geometrie-guides.js` | 17 Ko | ≈ 48 fonctions |
| `tableaux/outils-lignes-gestes.js` | 10 Ko | ≈ 32 fonctions |

## 2. Seulement le démarrage commun

Leurs fonctions sont appelées au chargement de Glacis (par au moins 90 % des scénarios), mais aucun scénario ne vérifie ce qu'elles font.

| Module | Taille | Nature |
|---|---|---|
| `journee/widgets-installer.js` | 1 Ko | ≈ 1 fonctions |

## 3. Un ou deux scénarios (ou tests rapides, `logique/…`)

| Module | Taille | Nature | Scénarios |
|---|---|---|---|
| `accompagnement/prise-en-main.js` | 8 Ko | ≈ 26 fonctions | `version_en_ligne` |
| `accompagnement/tutoriels-atelier.js` | 3 Ko | ≈ 1 fonctions | `assistant_tutoriels_1920`, `assistant_tutoriels_1366` |
| `applis/applis-reglages.js` | 14 Ko | ≈ 54 fonctions | `inventaire`, `applis` |
| `atelier/atelier-aide.js` | 3 Ko | ≈ 4 fonctions | `atelier_annuler`, `inventaire` |
| `atelier/atelier-word.js` | 15 Ko | ≈ 29 fonctions | `inventaire`, `atelier` |
| `coeur/cadence.js` | 2 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/cadre-fenetre.js` | 6 Ko | ≈ 15 fonctions | `cadre_fenetre` |
| `coeur/donnees-par-defaut.js` | 5 Ko | ≈ 1 fonctions | `logique/coeur` |
| `coeur/edition.js` | 7 Ko | ≈ 9 fonctions | `ergonomie_lot_d` |
| `coeur/icones.js` | 26 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/noms-de-fichiers.js` | 2 Ko | ≈ 1 fonctions | `logique/noms-de-fichiers` |
| `coeur/version.js` | 1 Ko | données seules | `logique/conversion-journee`, `logique/versions` |
| `eleves/melange.js` | 2 Ko | ≈ 5 fonctions | `inventaire` |
| `journee/seances-liees.js` | 7 Ko | ≈ 22 fonctions | `ergonomie_lot_d` |
| `journee/widgets-culture.js` | 40 Ko | ≈ 136 fonctions | `accueil_widgets_culture`, `csp_application` |
| `journee/widgets-francais.js` | 15 Ko | ≈ 40 fonctions | `accueil_widgets_francais` |
| `journee/widgets-types.js` | 8 Ko | ≈ 19 fonctions | `accueil_widgets`, `logique/accueil` |
| `lecture/graphemes-etudies.js` | 2 Ko | ≈ 6 fonctions | `inventaire`, `syllabaire` |
| `lecture/syllabaire-donnees.js` | 7 Ko | ≈ 5 fonctions | `syllabaire` |
| `lecture/syllabes-donnees.js` | 8 Ko | ≈ 1 fonctions | `logique/syllabes` |
| `outils/numeration-aides.js` | 9 Ko | ≈ 24 fonctions | `inventaire`, `logique/outils` |
| `outils/reglettes-calculs.js` | 4 Ko | ≈ 6 fonctions | `inventaire`, `reglettes` |
| `preparer/aide.js` | 4 Ko | ≈ 2 fonctions | `inventaire` |
| `preparer/edt-impression.js` | 14 Ko | ≈ 31 fonctions | `edt_complements` |
| `preparer/fiches-accueil.js` | 14 Ko | ≈ 38 fonctions | `assistant_sonde`, `fiches_preparation` |
| `preparer/structure-ecole-recherche.js` | 7 Ko | ≈ 22 fonctions | `outils_preparer2` |
| `remplacant/edition-remplacant.js` | 12 Ko | ≈ 24 fonctions | `ergonomie_lot_d` |
| `remplacant/notice.js` | 7 Ko | ≈ 22 fonctions | `remplacant_notice` |
| `resultats/aide.js` | 2 Ko | ≈ 1 fonctions | `inventaire` |
| `resultats/programme-cp.js` | 24 Ko | ≈ 5 fonctions | `logique/resultats` |
| `resultats/programmes-niveaux.js` | 149 Ko | ≈ 8 fonctions | `logique/resultats` |
| `rituels/aide.js` | 3 Ko | ≈ 1 fonctions | `inventaire` |
| `rituels/problemes-donnees.js` | 5 Ko | données seules | `logique/rituels` |
| `tableaux/aide.js` | 5 Ko | ≈ 2 fonctions | `inventaire` |
| `tableaux/geometrie-figures.js` | 13 Ko | ≈ 34 fonctions | `logique/geometrie` |
| `tableaux/lecture-extraire.js` | 11 Ko | ≈ 35 fonctions | `documents_word` |
| `tableaux/lecture-syllabaire-minute.js` | 10 Ko | ≈ 29 fonctions | `syllabaire` |
| `tableaux/lecture-syllabaire.js` | 25 Ko | ≈ 92 fonctions | `inventaire`, `syllabaire` |
| `tableaux/operations-illustration.js` | 16 Ko | ≈ 45 fonctions | `inventaire`, `logique/operations` |
| `tableaux/tableaux-impression.js` | 10 Ko | ≈ 15 fonctions | `inventaire`, `tableau_impression` |

## Scénarios sans relevé

Ils n'ouvrent pas la page de façon suivie par la carte : `logique`, `chargement_erreurs`, `garde_fou_couches`.
