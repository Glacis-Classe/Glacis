# Couverture des modules par les scénarios

Fabriqué par `python3 tests/couverture.py` à partir de `tests/carte-scenarios.json` (relevés du 27/12/2026) : ne pas modifier à la main. Refaire la carte (`tests/cibles.py --tous --carte`) puis ce fichier après une suite complète.

Règle : un module est couvert par au moins un scénario **avant** sa restructuration. Les modules « données seules » n'ont rien à parcourir. Les tests rapides de la logique (`tests/logique/`) et les lignes « couvre: » des scénarios comptent aussi (voir l'en-tête de `tests/couverture.py`).

**En bref** : 653 modules JavaScript ; **5** modules de code jamais parcourus, **5** parcourus seulement au démarrage commun, **109** par un ou deux scénarios.

## 1. Aucune fonction appelée, même au démarrage

| Module | Taille | Nature |
|---|---|---|
| `atelier/atelier-couleurs.js` | 3 Ko | données seules |
| `atelier/imagier-donnees.js` | 43 Ko | données seules |
| `calendrier/calendrier-dessins.js` | 9 Ko | données seules |
| `coeur/coeur-couleurs.js` | 1 Ko | données seules |
| `coeur/monnaie-images.js` | 104 Ko | données seules |
| `demarrage/vitrine-enseigner.js` | 7 Ko | données seules |
| `documents/visionneuse-lecteur.js` | 20 Ko | ≈ 71 fonctions |
| `entete/entete-couleurs.js` | 1 Ko | données seules |
| `journee/culture-ephemeride.js` | 50 Ko | données seules |
| `journee/culture-oeuvres.js` | 33 Ko | données seules |
| `outils/conversion-familles.js` | 2 Ko | données seules |
| `outils/couleurs-cuisenaire.js` | 2 Ko | données seules |
| `outils/manipuler-bulles.js` | 1 Ko | données seules |
| `outils/outils-couleurs.js` | 1 Ko | données seules |
| `outils/triangle-geometrie.js` | 3 Ko | ≈ 10 fonctions |
| `preparer/conjugaison-donnees.js` | 7 Ko | données seules |
| `preparer/plan-de-classe-donnees.js` | 3 Ko | données seules |
| `preparer/preparer-couleurs.js` | 3 Ko | données seules |
| `resultats/programme-cp-autres.js` | 10 Ko | données seules |
| `resultats/programme-cp-francais.js` | 8 Ko | données seules |
| `resultats/programme-cp-maths.js` | 6 Ko | données seules |
| `resultats/propositions-amorces.js` | 11 Ko | données seules |
| `resultats/propositions-noms.js` | 21 Ko | données seules |
| `resultats/propositions-themes-autres.js` | 32 Ko | données seules |
| `resultats/propositions-themes-ce.js` | 30 Ko | données seules |
| `resultats/propositions-themes-cm.js` | 27 Ko | données seules |
| `resultats/propositions-themes-cp-francais.js` | 24 Ko | données seules |
| `resultats/propositions-themes-cp-maths.js` | 22 Ko | données seules |
| `resultats/propositions-themes-maternelle.js` | 29 Ko | données seules |
| `resultats/resultats-couleurs.js` | 1 Ko | données seules |
| `rituels/procedures-calcul-bo.js` | 3 Ko | données seules |
| `rituels/rituels-couleurs.js` | 2 Ko | données seules |
| `tableaux/actions-operations.js` | 8 Ko | ≈ 29 fonctions |
| `tableaux/operations-posees-division.js` | 15 Ko | ≈ 24 fonctions |
| `tableaux/operations-posees-multiplication.js` | 11 Ko | ≈ 16 fonctions |
| `tableaux/tableaux-couleurs.js` | 2 Ko | données seules |

## 2. Seulement le démarrage commun

Leurs fonctions sont appelées au chargement de Glacis (par au moins 90 % des scénarios), mais aucun scénario ne vérifie ce qu'elles font.

| Module | Taille | Nature |
|---|---|---|
| `coeur/apres-geste.js` | 3 Ko | ≈ 11 fonctions |
| `journee/lignage.js` | 8 Ko | ≈ 22 fonctions |
| `journee/taille-de-la-seance.js` | 3 Ko | ≈ 10 fonctions |
| `journee/widgets-installer.js` | 1 Ko | ≈ 1 fonctions |
| `outils/manipuler-tuiles.js` | 5 Ko | ≈ 6 fonctions |

## 3. Un ou deux scénarios (ou tests rapides, `logique/…`)

| Module | Taille | Nature | Scénarios |
|---|---|---|---|
| `accompagnement/prise-en-main.js` | 10 Ko | ≈ 39 fonctions | `tutoriel_vivant` |
| `accompagnement/tutoriels-atelier.js` | 3 Ko | ≈ 1 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/tutoriels-classe-outils.js` | 14 Ko | ≈ 8 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/tutoriels-outils-nombres.js` | 12 Ko | ≈ 3 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/tutoriels-reglages.js` | 15 Ko | ≈ 12 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/tutoriels-rituels-outils.js` | 17 Ko | ≈ 10 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/tutoriels-tableaux-fin.js` | 13 Ko | ≈ 24 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/tutoriels-tableaux.js` | 15 Ko | ≈ 40 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `accompagnement/visite-essentiel.js` | 2 Ko | ≈ 2 fonctions | `assistant_tutoriels`, `remplacant_reglages` |
| `applis/applis-ajout.js` | 10 Ko | ≈ 19 fonctions | `applis` |
| `applis/applis-reglages.js` | 15 Ko | ≈ 47 fonctions | `applis`, `inventaire` |
| `atelier/atelier-aide.js` | 4 Ko | ≈ 4 fonctions | `atelier_annuler`, `inventaire` |
| `atelier/atelier-impression.js` | 7 Ko | ≈ 17 fonctions | `atelier`, `inventaire` |
| `atelier/atelier-reglages-champs-ecriture.js` | 5 Ko | ≈ 1 fonctions | `atelier`, `inventaire` |
| `atelier/atelier-reglages-champs-nombres.js` | 5 Ko | ≈ 3 fonctions | `atelier`, `inventaire` |
| `atelier/atelier-word.js` | 17 Ko | ≈ 27 fonctions | `atelier`, `inventaire` |
| `coeur/cadre-fenetre.js` | 6 Ko | ≈ 14 fonctions | `cadre_fenetre` |
| `coeur/donnees-fermees.js` | 3 Ko | ≈ 10 fonctions | `remplacant_journee` |
| `coeur/donnees-par-defaut.js` | 5 Ko | ≈ 1 fonctions | `logique/coeur` |
| `coeur/encre-traits.js` | 10 Ko | ≈ 34 fonctions | `mode_tbi`, `tableaux_dock` |
| `coeur/fichiers-odt.js` | 6 Ko | ≈ 13 fonctions | `lecture_document`, `syllabes_bureautique` |
| `coeur/icones.js` | 27 Ko | ≈ 5 fonctions | `logique/coeur` |
| `coeur/sauvegardes-import.js` | 6 Ko | ≈ 12 fonctions | `logique/sauvegardes`, `sauvegardes` |
| `coeur/version.js` | 1 Ko | données seules | `logique/conversion-journee`, `logique/versions` |
| `demarrage/reinitialisation.js` | 7 Ko | ≈ 21 fonctions | `reinitialisation` |
| `demarrage/vitrine-classe.js` | 6 Ko | données seules | `assistant_tutoriels_1920`, `inventaire` |
| `documents/odt-html.js` | 13 Ko | ≈ 33 fonctions | `lecture_document`, `syllabes_bureautique` |
| `entete/notes-editeur.js` | 19 Ko | ≈ 79 fonctions | `rappels_notes`, `seances_notes_assistant` |
| `journee/editeur-plan-gestes.js` | 8 Ko | ≈ 20 fonctions | `configuration`, `remplacant_journee` |
| `journee/edt-excel-apercu.js` | 15 Ko | ≈ 54 fonctions | `edt_excel` |
| `journee/widgets-carte-marques.js` | 7 Ko | ≈ 25 fonctions | `accueil_widgets_culture`, `csp_application` |
| `journee/widgets-carte.js` | 17 Ko | ≈ 50 fonctions | `accueil_widgets_culture`, `csp_application` |
| `journee/widgets-culture-outils.js` | 2 Ko | ≈ 7 fonctions | `accueil_widgets_culture`, `csp_application` |
| `journee/widgets-culture.js` | 23 Ko | ≈ 47 fonctions | `accueil_widgets_culture`, `csp_application` |
| `journee/widgets-disposition.js` | 7 Ko | ≈ 19 fonctions | `accueil_widgets`, `journee_etapes` |
| `journee/widgets-francais.js` | 17 Ko | ≈ 41 fonctions | `accueil_widgets_francais` |
| `journee/widgets-notes-carte.js` | 16 Ko | ≈ 66 fonctions | `accueil_widgets`, `seances_notes_assistant` |
| `journee/widgets-notes.js` | 10 Ko | ≈ 44 fonctions | `accueil_widgets`, `seances_notes_assistant` |
| `journee/widgets-oeuvre.js` | 8 Ko | ≈ 11 fonctions | `accueil_widgets_culture`, `csp_application` |
| `journee/widgets-types.js` | 7 Ko | ≈ 18 fonctions | `accueil_widgets`, `logique/accueil` |
| `lecture/document-colorie.js` | 5 Ko | ≈ 9 fonctions | `lecture_document`, `syllabes_bureautique` |
| `lecture/encre-sombre.js` | 3 Ko | ≈ 7 fonctions | `lecture_document`, `syllabes_bureautique` |
| `lecture/mots-connus.js` | 2 Ko | ≈ 5 fonctions | `lecture_document` |
| `lecture/odt-colorier.js` | 8 Ko | ≈ 20 fonctions | `lecture_document`, `syllabes_bureautique` |
| `lecture/odt-encres.js` | 5 Ko | ≈ 15 fonctions | `lecture_document`, `syllabes_bureautique` |
| `lecture/pdf-bibliotheque.js` | 6 Ko | ≈ 14 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-colorier.js` | 8 Ko | ≈ 22 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-encres.js` | 3 Ko | ≈ 12 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-etat.js` | 8 Ko | ≈ 28 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-mots.js` | 3 Ko | ≈ 8 fonctions | `lecture_document` |
| `lecture/pdf-ordres.js` | 6 Ko | ≈ 15 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-polices.js` | 11 Ko | ≈ 30 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-ponts.js` | 2 Ko | ≈ 4 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-reecriture.js` | 5 Ko | ≈ 19 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-signes.js` | 12 Ko | ≈ 22 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/pdf-texte.js` | 3 Ko | ≈ 6 fonctions | `lecture_document`, `logique/pdf-colorier` |
| `lecture/syllabaire-donnees.js` | 7 Ko | ≈ 5 fonctions | `syllabaire` |
| `lecture/syllabes-donnees.js` | 8 Ko | ≈ 1 fonctions | `logique/syllabes` |
| `lecture/syllabes-lexique.js` | 26 Ko | ≈ 1 fonctions | `logique/syllabes` |
| `lecture/word-colorier.js` | 10 Ko | ≈ 25 fonctions | `lecture_document`, `syllabes_bureautique` |
| `lecture/word-encres.js` | 6 Ko | ≈ 19 fonctions | `lecture_document`, `syllabes_bureautique` |
| `lecture/word-formes.js` | 4 Ko | ≈ 6 fonctions | `syllabes_bureautique` |
| `lecture/word-tableaux.js` | 4 Ko | ≈ 15 fonctions | `lecture_document`, `syllabes_bureautique` |
| `outils/numeration-aides.js` | 10 Ko | ≈ 28 fonctions | `inventaire`, `logique/outils` |
| `outils/numeration-materiel-glisser.js` | 14 Ko | ≈ 53 fonctions | `inventaire`, `numeration_materiel_glisser` |
| `outils/outils-perso-editeur.js` | 13 Ko | ≈ 37 fonctions | `assistant_tutoriels_1366`, `assistant_tutoriels_1920` |
| `outils/reglettes-calculs.js` | 5 Ko | ≈ 6 fonctions | `inventaire`, `reglettes` |
| `outils/reglettes-vol.js` | 23 Ko | ≈ 63 fonctions | `inventaire`, `reglettes` |
| `preparer/aide.js` | 5 Ko | ≈ 2 fonctions | `inventaire` |
| `preparer/edt-grille-bandes.js` | 10 Ko | ≈ 20 fonctions | `edt_complements`, `pauses_deplacer` |
| `preparer/edt-grille-matiere.js` | 5 Ko | ≈ 17 fonctions | `edt_grille` |
| `preparer/edt-impression.js` | 17 Ko | ≈ 33 fonctions | `edt_complements` |
| `preparer/fiches-editeur.js` | 18 Ko | ≈ 58 fonctions | `fiches_preparation`, `inventaire` |
| `preparer/fiches-impression.js` | 13 Ko | ≈ 27 fonctions | `fiches_preparation`, `inventaire` |
| `preparer/plan-de-classe-gestes.js` | 6 Ko | ≈ 22 fonctions | `plan_de_classe` |
| `preparer/plan-de-classe-import.js` | 5 Ko | ≈ 12 fonctions | `fichiers_pieges`, `plan_de_classe` |
| `preparer/structure-ecole-calcul.js` | 12 Ko | ≈ 61 fonctions | `outils_preparer2` |
| `preparer/structure-ecole-propositions.js` | 16 Ko | ≈ 50 fonctions | `outils_preparer2` |
| `preparer/structure-ecole-recherche.js` | 8 Ko | ≈ 22 fonctions | `outils_preparer2` |
| `remplacant/edition-remplacant.js` | 13 Ko | ≈ 24 fonctions | `ergonomie_lot_d`, `remplacant_journee` |
| `remplacant/notice.js` | 7 Ko | ≈ 22 fonctions | `remplacant_notice`, `remplacant_reglages` |
| `remplacant/pochette.js` | 9 Ko | ≈ 28 fonctions | `remplacant_reglages` |
| `remplacant/retour-enseignant.js` | 11 Ko | ≈ 34 fonctions | `remplacant_journee` |
| `remplacant/trame-notice.js` | 6 Ko | ≈ 9 fonctions | `remplacant_reglages` |
| `resultats/aide.js` | 2 Ko | ≈ 1 fonctions | `inventaire` |
| `resultats/appreciations-redaction.js` | 10 Ko | ≈ 24 fonctions | `logique/resultats`, `resultats` |
| `resultats/programme-cp.js` | 4 Ko | ≈ 9 fonctions | `logique/resultats` |
| `resultats/programmes-niveaux.js` | 149 Ko | ≈ 5 fonctions | `logique/resultats` |
| `rituels/aide.js` | 3 Ko | ≈ 1 fonctions | `inventaire` |
| `rituels/fleur-fiche-textes.js` | 3 Ko | ≈ 2 fonctions | `inventaire`, `rituels_commandes` |
| `rituels/fleur-tirage.js` | 2 Ko | ≈ 2 fonctions | `rituels_organisation` |
| `rituels/problemes-donnees.js` | 5 Ko | données seules | `logique/rituels` |
| `tableaux/aide.js` | 6 Ko | ≈ 2 fonctions | `inventaire` |
| `tableaux/dizaines-echelle.js` | 4 Ko | ≈ 16 fonctions | `inventaire`, `rituels_series` |
| `tableaux/fluence-resultats.js` | 8 Ko | ≈ 28 fonctions | `fichiers_pieges`, `syllabaire` |
| `tableaux/lecture-corrections.js` | 7 Ko | ≈ 18 fonctions | `inventaire`, `lecture_document` |
| `tableaux/lecture-document-bureau.js` | 5 Ko | ≈ 13 fonctions | `lecture_document` |
| `tableaux/lecture-document-enregistrer.js` | 7 Ko | ≈ 15 fonctions | `lecture_document` |
| `tableaux/lecture-document-mots.js` | 5 Ko | ≈ 14 fonctions | `lecture_document` |
| `tableaux/lecture-document-pdf.js` | 8 Ko | ≈ 31 fonctions | `lecture_document` |
| `tableaux/lecture-document-ponts.js` | 6 Ko | ≈ 12 fonctions | `lecture_document` |
| `tableaux/lecture-document.js` | 14 Ko | ≈ 33 fonctions | `inventaire`, `lecture_document` |
| `tableaux/lecture-extraire.js` | 11 Ko | ≈ 35 fonctions | `documents_word`, `lecture_document` |
| `tableaux/lecture-syllabaire-graphemes.js` | 5 Ko | ≈ 13 fonctions | `syllabaire` |
| `tableaux/lecture-syllabaire-minute.js` | 11 Ko | ≈ 48 fonctions | `syllabaire` |
| `tableaux/lecture-syllabaire.js` | 26 Ko | ≈ 110 fonctions | `inventaire`, `syllabaire` |
| `tableaux/operations-hasard.js` | 5 Ko | ≈ 13 fonctions | `inventaire`, `visualisation` |
| `tableaux/operations-illustration.js` | 21 Ko | ≈ 49 fonctions | `inventaire`, `logique/operations` |
| `tableaux/operations-posees-soustraction.js` | 13 Ko | ≈ 26 fonctions | `inventaire` |
| `tableaux/operations-posees.js` | 2 Ko | données seules | `logique/operations`, `logique/tableaux` |
| `tableaux/tableaux-impression.js` | 12 Ko | ≈ 20 fonctions | `inventaire`, `tableau_impression` |
| `themes/aquarelle.js` | 7 Ko | ≈ 15 fonctions | `themes_aquarelle` |
| `themes/identifiants-dessins.js` | 2 Ko | ≈ 4 fonctions | `themes_aquarelle`, `themes_moteur` |

## Scénarios sans relevé

Ils n'ouvrent pas la page de façon suivie par la carte : `chargement_erreurs`, `garde_fou_couches`, `garde_fou_noms`, `garde_fou_plafonds`, `garde_fou_themes`, `logique`, `garde_choix`.
