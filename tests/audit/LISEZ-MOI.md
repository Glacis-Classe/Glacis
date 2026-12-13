# Mesures d'audit (hors de la suite de tests)

**En bref.** Scripts de mesure utilisés pour l'audit d'ergonomie du 11 novembre 2026 et l'audit des outils du 12 novembre 2026. Ils ne font pas partie de `tests/tout.py` : ils ne
valident rien, ils **mesurent** une page construite, pour comparer avant et après un lot. Aucune donnée d'élève : tout
se fait en mode démonstration (`?demo`). Le chemin de la page est **absolu**.

| Script | Ce qu'il mesure | Commande |
|---|---|---|
| `capture.py` | 75 états capturés (Accueil, tableaux, rituels, Préparer, Résultats, outils, fenêtres, Réglages, thèmes, mode léger, projection contrastée) et, pour chacun : cibles de moins de 32 px et de 32 à 44 px, textes de moins de 13 px, éléments hors écran, libellés coupés, boutons sans nom, émojis dans les commandes, nombre de rayons et d'ombres | `CHROME=… python3 tests/audit/capture.py "$PWD/dist/Glacis.html" sorties-1920 1920 1080` (puis `… 1366 768`) |
| `contraste.py` | contraste réel des textes sur les 11 thèmes : la couleur du texte est comparée aux pixels affichés derrière lui (capture avec le texte rendu transparent) ; minimum, 5e centile, médiane | `CHROME=… python3 tests/audit/contraste.py "$PWD/dist/Glacis.html" essai` |
| `composants.py` | variété des champs, des boutons, des onglets et des boutons de fenêtre | `CHROME=… python3 tests/audit/composants.py "$PWD/dist/Glacis.html"` |
| `clavier.py` | ordre de tabulation, anneau de focus, raccourcis, touche Échap | `CHROME=… python3 tests/audit/clavier.py "$PWD/dist/Glacis.html"` |
| `outils.py` | audit des outils du 12 novembre 2026 : pour chaque outil de la grille et chaque outil personnel, temps d'ouverture, nœuds, erreurs, cibles et textes trop petits, cases natives, émojis, minuteries et écouteurs restés après fermeture ; puis coût de 5 s d'un outil qui tourne (minuteur, chronomètre, horloge en marche) ; 5e argument facultatif : ralentissement du processeur | `CHROME=… python3 tests/audit/outils.py "$PWD/dist/Glacis.html" sorties-outils 1366 768 6` |
| `outils_contenus.py` | audit des outils, contenus : nombres en lettres (référence traditionnelle et rectifiée), phrases de l'horloge, tirages « CP », zoom de la droite, conversions, fractions, monnaie, balance, tableau des nombres, touche Espace, durée minimale du minuteur ; imprime un JSON (base du futur scénario `outils`) | `CHROME=… python3 tests/audit/outils_contenus.py "$PWD/dist/Glacis.html"` |

Les sorties (captures, `metrics.json`, `contraste-….json`) s'écrivent dans le dossier courant : les lancer depuis un
dossier de travail hors du dépôt.
