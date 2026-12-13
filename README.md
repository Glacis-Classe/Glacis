# Glacis – Ma classe

**Logiciel de classe plein écran pour le CP** (et les autres niveaux de l'élémentaire), conçu par **Franck VARAULT**.

« Glacis – Ma classe » (appelé « Ma classe » jusqu'en novembre 2026) est conçu et développé par Franck VARAULT, enseignant de CP : conception pédagogique, choix des fonctionnalités, architecture, tests en classe et validation de chaque version. Le code a été écrit avec l'aide d'assistants de programmation par IA, sous sa direction.

Version : dernière version stable : **6.0.0** (11 décembre 2026, première version stable de Glacis) ; **6.1 en préparation** (bêtas publiées pour essai).

Un seul fichier (`Glacis.html`) à ouvrir dans Edge ou Chrome sur le PC de la classe relié au vidéoprojecteur, ou
l'**application Windows** « Glacis » qui affiche la même page. Il fonctionne **sans Internet** et sans rien installer sur le poste de la classe.
Les données de la classe (élèves, appel, cahier journal, résultats, réglages…) sont rangées dans un dossier « Glacis »
choisi par l'enseignant (par exemple synchronisé avec Google Drive), **jamais dans ce dépôt**.

## Vous débutez ?

Lisez d'abord, et seulement, le [**guide de survie**](docs/GUIDE_DE_SURVIE.md) (une page) : installer les outils,
construire la page, vérifier que tout va bien, voir ce qui a changé, annuler une modification. Il dit lui-même quoi lire
ensuite (parcours d'apprentissage, glossaire). Le reste de la documentation (plusieurs centaines de pages) sert de
référence : on y cherche une réponse, on ne la lit pas en entier ; elle commence à `docs/LISEZ-MOI.md`.

**Un problème, une idée ?** Voir [`CONTRIBUTING.md`](CONTRIBUTING.md) : comment signaler, et ce qui est accepté ou non.

## Ce que fait le logiciel

| Écran | Contenu |
|---|---|
| **Accueil** (ancienne Journée) | Grille de widgets : l'activité en cours et la suivante et la suivante, qui avancent avec l'horaire ; une case « faite » par activité, rapport du jour ; aperçu d'une journée préparée ; cours double ou triple |
| **Tableaux** | Tableau blanc, tableau avec lignages (Seyès, cursive CP à majuscules bâtons, outils surligneur, règle, remplir, gomme), numération manipulable, opérations posées, géométrie avec instruments et figures mesurées, lecture en couleur et fluence ; séances enregistrées |
| **Rituels** | Calcul mental, Flash Maths, explorer un nombre (cartes ou fleur), lecture flash, mot et phrase du jour, problèmes — du GS au CM2, trois paliers, progression en cinq périodes, séances |
| **Élèves** | Appel, cantine, tirage au sort équitable, groupes, métiers |
| **Outils** | Minuteur, chronomètre, calendrier, horloge, numération, droite graduée, fractions, monnaie, balance, table de multiplication, tableau des nombres, thermomètre, conversion, comparer des nombres, outils personnels |
| **Préparer** | Le jour, la semaine, l'emploi du temps (volume horaire, glisser d'un jour à l'autre, copier une journée, classeur Excel), cahier journal Word et archives ; modèles d'écriture, graphisme, conjugaison, horloges, cartes de géographie, compteurs, plan de classe, structure d'école (impression et PDF) |
| **Atelier** | Composer des fiches d'exercices à taille réelle (A5, A4), les enregistrer, les imprimer, en faire un PDF ou les retoucher dans Word |
| **Résultats** | Compétences (banque des attendus PS → CM2), saisie A / PA / NA / D, bilans, appréciations, informations du livret, classeur Excel — protégé par le code |
| **Documents** | PDF, Word et images en fenêtres, mode présentation des PDF, « Au tableau » |
| **Explorer** | Applis intégrées (Échecs, Labo des signes, La dizaine cachée, Les sons), outils, sites, documents ; dans l'application Windows, applis ajoutées à la main |

L’**Assistant** propose une tête de robot au bord gauche : tutoriels visuels ciblés, recherche commune (écrans, outils,
réglages, tutoriels ; Ctrl K), catalogue par écran et conseils du jour. Une **classe de démonstration** (classe fictive
isolée, rien n’est enregistré) permet d’essayer les gestes pour de vrai.

Une seule page sert deux éditions, choisies au démarrage : l'édition **Classe** et l'édition **Remplaçant** (sans
aucune donnée de classe, pour une clé USB). L'**application Windows** (Tauri 2) l'affiche avec un dossier retenu et une
mise à jour automatique signée (une marque qui prouve qu'elle vient bien de l'auteur). Les mises à jour sont servies par le site public
[`glacis-classe.fr`](https://glacis-classe.fr/).

## Trois dépôts

| Dépôt | Contenu | Public ? |
|---|---|---|
| `Glacis` (celui-ci) | le code de Glacis, ses tests, sa documentation | oui |
| `ma-classe-versions` | le site `glacis-classe.fr` : page de présentation, fiches des versions signées, installateur Windows fabriqué et signé par son action GitHub | oui |
| `Applis-classe` | l'atelier des applis intégrées (sources, construction ; le dossier construit est recopié dans `src/applis/integrees/`) | non |

Les autres dépôts gardent leur nom d'avant « Glacis ».

## Organisation du dépôt

À lire plus tard : la carte des dossiers, pour savoir où chercher.

```
src/                 le code : environ 270 modules JavaScript, environ 120 feuilles de style, rangés par écran
  coeur/             ce que tout le reste emploie : données, fenêtres, réglages, mises à jour, navigation, icônes…
  demarrage/         la navigation, les raccourcis clavier, la page de démarrage, la remise à zéro, window.Glacis
  journee/ tableaux/ rituels/ outils/ eleves/ preparer/ atelier/ resultats/ documents/ calendrier/ lecture/
                     un dossier par écran (le nom dit lequel)
  accompagnement/    l'Assistant : tutoriels, visites guidées, prise en main, réglages
  applis/            Explorer, applis intégrées (applis/integrees/, des pages à part)
  entete/ themes/    barre du haut (notes, rappels) ; thèmes et fonds d'écran
  remplacant/        mode et édition remplaçant
  styles/            styles communs et charte
  index.html         squelette de la page
vendor/              composants d'autres auteurs : pdf.js, polices, cartes, modèle Excel (licences : vendor/LICENCES.md)
config/              classe.exemple.json (le vrai classe.local.json reste sur l'ordinateur, ignoré par Git)
build/               fabrication de la page, contrôles du code et de la documentation, publication
tests/               tests rapides (tests/logique.py) et scénarios dans un vrai navigateur (tests/tout.py)
tauri/               application Windows (Tauri 2, Rust)
docs/                documentation
```

L'ordre dans lequel les modules s'exécutent est écrit dans `build/modules.txt` ; chaque module y est décrit dans
[`docs/reference/MODULES.md`](docs/reference/MODULES.md).

## Construire et vérifier

```
npm ci                                  # une fois, dans le dossier du dépôt : les outils (détail : guide de survie § 1)
python3 build/construire.py             # fabrique dist/Glacis.html (quelques secondes)
python3 build/verifier.py               # tout ce qui se vérifie en une minute environ, avec un bilan en français
```

Les scénarios dans un vrai navigateur demandent Playwright une fois
(`python3 -m pip install -r tests/requirements.txt` puis `python3 -m playwright install chromium`) :

```
python3 tests/cibles.py                 # seulement les scénarios touchés par vos changements
python3 tests/cibles.py --tous          # toute la suite (environ 145 scénarios, une heure sur 2 processeurs) : avant une publication
```

Une version destinée à la classe n'est publiée qu'après validation de l'auteur, sur le site des mises à jour (voir
`docs/VERSIONS_ET_PUBLICATION.md`).

## Droits

© 2026 Franck VARAULT.

- **Code de « Glacis »** : logiciel libre sous licence **GNU GPL version 3 ou ultérieure** (`GPL-3.0-or-later`,
  texte complet dans `LICENSE`), avec les **termes additionnels** de son article 7 écrits dans `MARQUE.md` (mention de
  l'auteur, origine d'une version modifiée, marque). Chacun peut l'utiliser, l'étudier, le modifier et le redistribuer,
  à condition de garder le nom de l'auteur, d'indiquer ses modifications et de les partager sous la même licence.
  Aucune garantie.
- **Marque** : **Glacis™** est une marque déposée de Franck VARAULT (INPI, 22 novembre 2026, n° 5323435). La licence
  ne donne aucun droit sur ce nom ni sur l'icône : une version modifiée porte un autre nom et une autre icône. Ce qui
  est permis et ce qui demande un accord : [`MARQUE.md`](MARQUE.md).
- **Documentation, tutoriels et contenus pédagogiques** (`docs/`, textes des rituels et des tutoriels) : licence
  **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/deed.fr).
- **Dessins propres au projet** (icône de Glacis, pictogrammes, tuiles des outils, pièces et billets) : © Franck
  VARAULT, sous la licence du code. L'icône de Glacis est dessinée en SVG (`tauri/icone.svg`) ; employée comme signe
  distinctif, elle suit aussi `MARQUE.md`.
- **Composants tiers** (pdf.js, police Glacis Lecture dérivée d'Andika, police Marelle, OpenMoji, données des cartes
  dont une table sous ODbL 1.0, Tauri et les bibliothèques Rust de l'application de bureau) : chacun sous sa propre
  licence, détaillée dans `vendor/LICENCES.md` ; textes complets dans Réglages › À propos › Licences des composants
  (et, pour l'application Windows, dans `tauri/src-tauri/licences/licences-rust.txt`, écrit par cargo-about).
