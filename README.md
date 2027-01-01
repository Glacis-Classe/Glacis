# Glacis – Ma classe

**Un logiciel pour la classe, au tableau et sur l'ordinateur**, hors ligne. Né en cycle 2, utilisable dans les autres
niveaux de l'élémentaire, encore peu essayé en cycle 3. Par **Franck VARAULT**.

Glacis réunit en un seul outil ce qui est d'ordinaire dispersé : préparer la classe (emploi du temps, cahier journal,
séances), la faire au tableau (journée projetée, rituels, outils de manipulation, minuteurs), gérer le quotidien (appel,
cantine, métiers) et suivre les élèves (résultats, appréciations, bilans de période).

« Glacis – Ma classe » (appelé « Ma classe » jusqu'en novembre 2026) est conçu et développé par Franck VARAULT, enseignant de CP : conception pédagogique, choix des fonctionnalités, architecture, tests en classe et validation de chaque version. Le code a été écrit avec l'aide d'assistants de programmation par IA, sous sa direction.

Version : dernière version stable : **6.2.1** (1er janvier 2027) ; **6.3 en préparation**.

Un seul fichier (`Glacis.html`) à ouvrir dans Edge ou Chrome sur le PC de la classe relié au vidéoprojecteur, ou
l'**application** « Glacis », pour Windows et pour Linux, qui affiche la même page. Il fonctionne **sans Internet** et sans rien installer sur le poste de la classe.
Les données de la classe (élèves, appel, cahier journal, résultats, réglages…) sont rangées dans un dossier « Glacis »
choisi par l'enseignant (par exemple synchronisé avec **Nuage**, le stockage en ligne d'apps.education.fr, ou sur une clé USB entre la maison et l'école), **jamais dans ce dépôt**.

## Pourquoi Glacis

Un enseignant de l'élémentaire jongle chaque jour avec une dizaine d'outils : un tableau numérique, un minuteur, un
tableur pour l'emploi du temps, un traitement de texte pour le cahier journal, un carnet pour l'appel et la cantine, un
autre fichier pour les résultats. Glacis les réunit dans **une seule page, pensée pour le vidéoprojecteur**, qui
fonctionne **sans Internet** et ne confie **aucune donnée d'élève** à un service en ligne.

## Utiliser Glacis en classe

1. Télécharger la dernière version sur [**glacis-classe.fr**](https://glacis-classe.fr/) : l'**installateur Windows**
   (Windows 10 ou 11), le **paquet Linux** (`.deb`, pour Ubuntu, Debian, Linux Mint ou Zorin OS), ou, sur Mac comme sur
   tout autre ordinateur, le fichier **`Glacis.html`** à ouvrir dans Edge ou Chrome, par exemple depuis une clé USB.
2. Au premier lancement, choisir le **dossier « Glacis »** où ranger les données de la classe (un dossier synchronisé par
   **Nuage** permet de travailler sur deux ordinateurs ; sinon, une clé USB entre la maison et l'école).
3. Pour découvrir sans rien enregistrer : la **classe de démonstration** (classe fictive), puis la **Prise en main** et
   les tutoriels de l'Assistant (Ctrl K pour chercher un écran, un outil ou un réglage).

## Contribuer

Les **signalements** (erreur, texte peu clair, idée) et les **retours d'usage** sont bienvenus, dans les tickets du
[dépôt de la Forge](https://forge.apps.education.fr/franckvarault/glacis/-/issues). Les demandes de fusion de code ne
sont pas acceptées pour le moment. Tout est expliqué dans [`CONTRIBUTING.md`](CONTRIBUTING.md). **Jamais de données
réelles d'élèves dans un ticket.**

## Où vit le projet

Je développe Glacis dans un dépôt de travail personnel. Chaque version est ensuite publiée dans deux dépôts publics, au
même contenu : [GitHub](https://github.com/Glacis-Classe/Glacis), où les versions sont vérifiées et fabriquées, et la
Forge des communs numériques éducatifs, qui reçoit les versions stables.

Le **code source** et les **tickets** sont sur la [Forge des communs numériques éducatifs](https://forge.apps.education.fr/franckvarault/glacis).
La **fabrication des versions** (page, installateur Windows signé, mise en ligne du site) et les tests qui la précèdent
tournent sur GitHub Actions (`.github/workflows/publier.yml`), parce qu'il faut un
poste Windows et un coffre à clés de signature isolé. Cette fabrication est entièrement décrite dans ce dépôt et
reproductible à partir de lui ([`docs/PUBLICATION.md`](docs/PUBLICATION.md)) : rien n'y dépend d'un code caché.

## Intelligence artificielle

- **Conception** : le code a été écrit avec l'aide d'**assistants de programmation par IA**, sous la direction de
  Franck VARAULT, qui a choisi chaque fonction, essayé en classe la plupart des fonctions courantes et validé chaque
  version avant sa publication. Aucune image ni aucun dessin diffusé avec Glacis n'est produit par une IA : les dessins
  sont faits en code ou viennent de composants libres crédités (`vendor/LICENCES.md`).
- **Fonctionnement** : Glacis **n'utilise aucune IA**. L'« Assistant » est une aide intégrée (tutoriels, recherche),
  sans IA ; rien n'est envoyé hors de l'ordinateur, et les élèves ne manipulent aucun service d'IA.
- **Données d'élèves** : Glacis ne transmet aucune donnée d'élève. Le code publié a été développé et testé avec des
  prénoms fictifs, et aucune donnée d'élève ne figure dans le dépôt ni dans son historique (contrôle :
  `python3 build/verifier-prenoms.py`).
- Ce projet suit le [**cadre d'usage de l'IA en éducation**](https://www.education.gouv.fr/cadre-d-usage-de-l-ia-en-education-450647)
  du ministère de l'Éducation nationale (juin 2025) : usage signalé, production vérifiée par un humain.

## Lire ou modifier le code

Lisez d'abord, et seulement, la partie [**Construire et vérifier**](#construire-et-vérifier) plus bas : installer
les outils, construire la page, vérifier que tout va bien, annuler une modification. Ensuite, le
[parcours d'apprentissage](docs/apprendre/LISEZ-MOI.md) (trois leçons avec exercices) et le
[glossaire](docs/GLOSSAIRE.md) quand un mot vous arrête. Le reste de la documentation sert
de référence : on y cherche une réponse, on ne la lit pas en entier ; elle commence à `docs/LISEZ-MOI.md`.

**Un problème, une idée ?** Voir [`CONTRIBUTING.md`](CONTRIBUTING.md) : comment signaler, et ce qui est accepté ou non.

## Ce que fait le logiciel

| Écran | Contenu |
|---|---|
| **Accueil** (ancienne Journée) | Grille de widgets : l'activité en cours et la suivante, qui avancent avec l'horaire ; une case « faite » par activité, rapport du jour ; aperçu d'une journée préparée ; cours double ou triple |
| **Tableaux** | Tableau blanc, tableau avec lignages (Seyès, cursive CP à majuscules bâtons, outils surligneur, règle, remplir, gomme), numération manipulable, opérations posées, géométrie avec instruments et figures mesurées, lecture en couleur et fluence ; séances enregistrées |
| **Rituels** | Calcul mental, Flash Maths, explorer un nombre (cartes ou fleur), lecture flash, mot et phrase du jour, problèmes — du GS au CM2, trois paliers, progression en cinq périodes, séances |
| **Élèves** | Appel, cantine, tirage au sort équitable, groupes, métiers |
| **Outils** | Minuteur, chronomètre, calendrier, horloge, numération, droite graduée, fractions, monnaie, balance, table de multiplication, tableau des nombres, thermomètre, conversion, comparer des nombres, outils personnels |
| **Préparer** | Le jour, la semaine, l'emploi du temps (volume horaire, glisser d'un jour à l'autre, copier une journée, classeur Excel), cahier journal Word et archives ; modèles d'écriture, graphisme, conjugaison, horloges, cartes de géographie, compteurs, plan de classe, structure d'école (impression et PDF) |
| **Atelier** | Composer des fiches d'exercices à taille réelle (A5, A4), les enregistrer, les imprimer, en faire un PDF ou les retoucher dans Word |
| **Résultats** | Compétences (banque des attendus PS → CM2), saisie A / PA / NA / D, bilans, appréciations, classeur Excel — protégé par le code |
| **Documents** | PDF, Word et images en fenêtres, mode présentation des PDF, « Au tableau » |
| **Explorer** | Applis intégrées (Échecs, Labo des signes, La dizaine cachée, Les sons), outils, sites, documents ; dans l'application Windows, applis ajoutées à la main |

L’**Assistant** propose une ampoule au bord gauche : tutoriels visuels ciblés, recherche commune (écrans, outils,
réglages, tutoriels ; Ctrl K), catalogue par écran et conseils du jour. Une **classe de démonstration** (classe fictive
isolée, rien n’est enregistré) permet d’essayer les gestes pour de vrai.

Une seule page sert deux éditions, choisies au démarrage : l'édition **Classe** et l'édition **Remplaçant** (sans
aucune donnée de classe, pour une clé USB). L'**application Windows** (Tauri 2) l'affiche avec un dossier retenu et une
mise à jour automatique signée (une marque qui prouve qu'elle vient bien de l'auteur). Les mises à jour sont servies par le site public
[`glacis-classe.fr`](https://glacis-classe.fr/).

## Applis intégrées

Les applis intégrées (Échecs, Labo des signes, La dizaine cachée, Les sons) ont leurs sources, leurs tests et leur outil
de construction dans [`atelier-applis/`](atelier-applis/LISEZ-MOI.md), sous la même licence GPL-3.0-or-later. La
construction de Glacis les construit à chaque fois (dans `dist/applis/`, refaites seulement quand l'atelier change) et les
range dans sa page.

## Organisation du dépôt

À lire plus tard : la carte des dossiers, pour savoir où chercher.

```
src/                 le code : environ 740 modules JavaScript, environ 130 feuilles de style, rangés par écran
  coeur/             ce que tout le reste emploie : données, fenêtres, réglages, mises à jour, navigation, icônes…
  demarrage/         la navigation, les raccourcis clavier, la page de démarrage, la remise à zéro, window.Glacis
  journee/ tableaux/ rituels/ outils/ eleves/ preparer/ atelier/ resultats/ documents/ calendrier/ lecture/
                     un dossier par écran (le nom dit lequel)
  accompagnement/    l'Assistant : tutoriels, visites guidées, prise en main, réglages
  applis/            Explorer et lancement des applis intégrées (leurs sources : atelier-applis/)
  entete/ themes/    barre du haut (notes, rappels) ; thèmes et fonds d'écran
  remplacant/        mode et édition remplaçant
  styles/            styles communs et charte
  index.html         squelette de la page
vendor/              composants d'autres auteurs : pdf.js, polices, cartes, modèle Excel (licences : vendor/LICENCES.md)
classe-de-demonstration/  la classe fictive de la démonstration : élèves, semaine, fiches, documents (inventés)
config/              classe.exemple.json (le vrai classe.local.json reste sur l'ordinateur, ignoré par Git)
build/               fabrication de la page, contrôles du code et de la documentation, publication
tests/               tests rapides (tests/logique.py) et scénarios dans un vrai navigateur (tests/tout.py)
tauri/               application Windows (Tauri 2, Rust)
docs/                documentation
```

Les modules sont listés dans `build/modules.txt` (les feuilles de style dans l'ordre de la cascade, le JavaScript par
ordre alphabétique : il s'exécute dans l'ordre de ses `import`) ; chaque module y est décrit dans
[`docs/reference/MODULES.md`](docs/reference/MODULES.md).

## Construire et vérifier

**Installer les outils, une fois** : Git, Python 3, Node.js (version « LTS ») et Chrome ou Edge (Firefox et Safari ne
savent pas relier un dossier). Puis, dans le dossier du dépôt :

```
npm ci                                            # les outils de contrôle (dossier node_modules/, ignoré par Git)
python3 -m pip install -r tests/requirements.txt  # Playwright, ruff, cryptography
python3 -m playwright install chromium            # le navigateur des scénarios de test
git config user.name "Votre nom"                  # votre nom dans chaque commit
git config user.email "ADRESSE"                   # l'adresse privée que propose votre forge (réglages du compte)
```

**Construire et vérifier** :

```
python3 build/construire.py                   # fabrique dist/Glacis.html (quelques secondes), à ouvrir dans Chrome ou Edge
python3 build/verifier.py                     # tout ce qui se vérifie en une minute environ, avec un bilan en français
python3 build/verifier.py --installer-garde   # une fois : chaque « git commit » lance d'abord cette vérification
```

La **garde avant chaque commit** refuse un commit qui casserait la page, les règles du code ou la documentation, avec
le bilan qui dit quoi corriger. Ne la contournez pas (`git commit --no-verify`) : c'est elle qui protège la classe
d'une page cassée. Pour essayer sans toucher à une vraie classe : **Assistant › Apprendre › Classe de démonstration**.

**Voir ce qui a changé, travailler sans risque, annuler** :

```
git status                 # les fichiers modifiés, pas encore enregistrés (git diff : le détail)
git switch -c mon-sujet    # une branche à vous, pour essayer sans risque
git restore <fichier>      # un fichier modifié redevient comme au dernier commit (git restore . : tout)
git revert <numéro>        # défait un commit déjà fait par un commit inverse : rien n'est effacé
```

Évitez `git push --force` et `git reset --hard` : ces commandes effacent l'historique.

Les scénarios dans un vrai navigateur demandent Playwright une fois
(`python3 -m pip install -r tests/requirements.txt` puis `python3 -m playwright install chromium`) :

```
python3 tests/cibles.py                 # seulement les scénarios touchés par vos changements
python3 tests/cibles.py --lot           # à la fin d'un travail : toute la suite, l'inventaire réduit aux écrans touchés
python3 tests/cibles.py --tous          # toute la suite, inventaire entier compris (une à deux heures) : avant une publication
```

**Renommer une classe ou un identifiant du HTML**, partout à la fois (JavaScript, feuilles, applis, scénarios, scènes
du mode d'emploi) ; l'outil refuse un nom déjà pris et montre les emplois qu'il laisse à relire :

```
node build/renommer-nom-html.mjs classe tbOpts                              # où le nom paraît, dossier par dossier
node build/renommer-nom-html.mjs classe tbOpts optionsDuTableau --ecrire    # le renomme (sans --ecrire : montre seulement)
```

Une version destinée à la classe n'est publiée qu'après validation de l'auteur, sur le site des mises à jour (voir
`docs/PUBLICATION.md`).

## Droits

© 2026-2027 Franck VARAULT.

Glacis est une ressource de la **Forge des communs numériques éducatifs** :
[forge.apps.education.fr/franckvarault/glacis](https://forge.apps.education.fr/franckvarault/glacis) (page de
présentation : [franckvarault.forge.apps.education.fr/glacis](https://franckvarault.forge.apps.education.fr/glacis/)).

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
- **Dessins propres au projet** (icône de Glacis, pictogrammes, tuiles des outils, pièces et billets) :
  © Franck VARAULT, sous la licence du code. L'icône de Glacis est dessinée en SVG (`tauri/icone.svg`) ; employée comme signe
  distinctif, elle suit aussi `MARQUE.md`.
- **Composants tiers** (pdf.js, police Glacis Lecture dérivée d'Andika, police Marelle, OpenMoji, base Lexique 3.83, données des cartes
  dont une table sous ODbL 1.0, Tauri et les bibliothèques Rust de l'application de bureau) : chacun sous sa propre
  licence, détaillée dans `vendor/LICENCES.md` ; textes complets dans Réglages › À propos › Licences des composants
  (et, pour l'application Windows, dans `tauri/src-tauri/licences/licences-rust.txt`, écrit par cargo-about).
