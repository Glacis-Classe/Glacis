# Construction et éditions

**En bref.** `python build/construire.py` assemble `src/` et `vendor/` en **un seul fichier HTML hors ligne**, après avoir
vérifié qu'aucune nouvelle « couche » n'a été ajoutée : les feuilles de style dans l'ordre de `build/modules.txt`, le
programme **fabriqué par esbuild** en suivant les `import` (depuis le lot 13 de la restructuration, 26 novembre 2026 ;
`build/fabriquer.mjs`). Le même code donne trois
livrables : la **page** (`dist/Glacis.html`, qui sert à la classe et, depuis le 12 novembre 2026, au remplaçant ;
`--remplacant` en écrit une copie sous l'ancien nom) et l'**application Windows** (`build/construire-appli.py` puis Tauri).
Python 3 (bibliothèque standard) et **Node** : `npm ci` une fois à la racine installe esbuild (version fixée dans
`package.json` et `package-lock.json`) ; sans lui, la construction s'arrête en le disant.

---

## 1. Commandes

| Commande | Résultat |
|---|---|
| `python build/construire.py` | `dist/Glacis.html` (≈ 4,3 Mo, 170 modules) |
| `python build/construire.py --remplacant` | **refusé depuis le 22 novembre 2026 (édition Remplaçant hors 6.0)** ; avant : `dist/remplacant/Glacis - Remplaçant.html` : la même page, sans données de classe, sous l'ancien nom (plus de zip depuis le 12 novembre 2026 ; pour les tests et la publication) |
| `python build/construire.py --en-ligne` | `dist/en-ligne/index.html` et `dist/en-ligne/apercus/` : la **version en ligne** (§ 3 ter), construite sans `config/classe.local.json` ; les aperçus sont les captures du mode d'emploi (`dist/manuel/images/`, prises par `python3 build/manuel.py`) citées dans `src/coeur/en-ligne.js`, réduites en JPEG ; une capture absente est signalée, la page se construit quand même |
| `python build/construire.py --retirer-couches-disparues` | retire de `build/couches-autorisees.txt` les couches qui n'existent plus (n'en ajoute jamais) |
| `python build/construire.py --abaisser-valeurs` | abaisse dans `build/valeurs-autorisees.txt` le nombre de couleurs et de rayons en dur de chaque feuille, et dans `build/cliquets-autorises.txt` les `catch {}` vides, `!important` et `z-index` en nombre (ne les augmente jamais) |
| `python build/construire-appli.py` | vérifie les notices des licences Rust (`licences-rust.py --verifier`), construit l'édition Classe, la copie en `index.html` dans le dossier `www` de `tauri/` (ignoré), reporte la version dans `tauri.conf.json` et `Cargo.toml` (4.18 → 4.18.0) |
| `python build/dessiner-monnaie.py` | dessine les quinze pièces et billets de `MONNAIE_IMG` (`coeur/monnaie-images.js`) en SVG : aplats, contour sombre, monuments inventés, chiffres tracés de Glacis Lecture, c'est-à-dire d'Andika (aucune police nécessaire) ; dessins propres au projet, pas des reproductions des pièces et billets officiels (remplacent le 17 novembre 2026 les images d'avant et le script des billets « specimen », retiré) ; fonttools et brotli (outil ponctuel, hors construction) |
| `python build/police-lecture.py <Andika-6.101.zip>` | refait `vendor/polices/glacis-lecture-400.woff2` et `-700.woff2` à partir de l'archive officielle d'Andika (SIL) : sous-ensemble latin, nouveau nom « Glacis Lecture » (licence : noms réservés « Andika » et « SIL »), mêmes octets à chaque lancement |
| `python build/licences-rust.py [--verifier]` | écrit `tauri/src-tauri/licences/licences-rust.txt` (licences de Tauri et des bibliothèques Rust de l'application Windows, par **cargo-about**, réglé par `tauri/src-tauri/about.toml`) ; `--verifier` dit seulement s'il correspond encore à `Cargo.lock` (refus de `construire-appli.py` sinon) |
| `python build/verifier-documentation.py` | contrôle de cohérence de la documentation (voir `LISEZ-MOI.md`) |
| `python build/publier-en-ligne.py` | construit la version en ligne et la contrôle avant publication (aperçus complets, balise `en-ligne`) |
| `python build/publier-applis.py <dossier d'appli> site [--canal stable\|essai]` | paquet et entrée d'une appli pour le Store (catalogue signé par le dépôt public ; voir [`APPLIS.md`](APPLIS.md) § 5) |

`dist/` est ignoré par Git : les fichiers construits ne sont **jamais** commités dans le dépôt.

## 2. Ce que fait `construire.py`

1. Lit `build/modules.txt` (lignes vides et `#` ignorées) ; **refuse** un module listé mais absent. Lit chaque module
   JavaScript **sans ses `import` / `export`** (`build/modules_standard.py`, lot 2 de la restructuration) : un seul bloc
   d'`import` suivi d'une ligne vide, un seul `export { … };` à la fin ; toute autre ligne qui commence par `import` ou
   `export` **arrête la construction**. Les gardes ci-dessous lisent ce même texte ; le programme de la page, lui, est
   fabriqué par esbuild (point 3 bis).
2. **Garde-fou des couches** (`build/couches.py`) : détecte, hors du module qui définit l'objet ou la fonction,
   `Objet.methode = function|=>`, `Object.assign(Objet, {…})` (objets dont le nom n'est pas en capitales),
   `fonctionGlobale = function|=>` et `X.prototype.m = …` ; toute couche absente de `build/couches-autorisees.txt`
   **arrête la construction**. Les commentaires sont ignorés (sans toucher aux chaînes, gabarits et expressions
   régulières : un `image/*` dans un gabarit n'ouvre plus un faux commentaire, correction du 13 novembre 2026).
   **Garde-fou des valeurs en dur** (`build/valeurs.py`, 12 novembre 2026) : compte dans chaque feuille de style les
   couleurs (`#…`, `rgb()`, `hsl()`) et les rayons sans variable ; une feuille qui en contient plus que dans
   `build/valeurs-autorisees.txt` **arrête la construction** (cliquet : ces nombres ne peuvent que diminuer ; une
   feuille nouvelle part de zéro). Les scripts JavaScript ne sont pas comptés.
   **Cliquets de propreté** (`build/cliquets.py`, lot F de l'audit, 13 novembre 2026) : même principe, dans
   `build/cliquets-autorises.txt`, pour les `!important` et les
   `z-index` écrits en nombre à partir de 10 de chaque feuille ; un nombre ne peut que diminuer.
   **Garde-fou des repères** (`build/reperes.py`, aussi lançable seul) : chaque cible de visite ou de tutoriel
   doit être `#id`, `@nom` ou `#id [data-x="y"]`, et chaque `@nom` déclaré par une seule ligne `data-tour` de `src/`
   (`@corps.<panneau>` : posé par `Panneaux`) ; sinon la construction **s'arrête**.
3. Concatène **tous les `.css`** (dans l'ordre de leurs lignes) dans `/*@@CSS@@*/` et **tous les `.js`** dans
   `/*@@JS@@*/` de `src/index.html`. L'ordre relatif CSS/JS ne compte pas ; l'ordre **au sein** des CSS et au sein des JS compte.
4. Remplace les marqueurs de `src/index.html` et de `styles/base.css` (fonction `repere`, depuis le 24 novembre 2026) :
   chacun doit se trouver **exactement une fois**, sinon la construction s'arrête. **Depuis le lot 3 de la
   restructuration (25 novembre 2026), aucun marqueur n'est plus dans le code JavaScript** : les données de construction
   arrivent par le module `coeur/construction.js`, que les autres modules importent. Dans `src/`, ce module n'est qu'un
   modèle vide ; la construction le remplace tout entier par un module **fabriqué** (`fabriquer_construction`), une clé
   par ligne, en JSON ; elle s'arrête si ses clés ne sont pas exactement celles du modèle.

| Marqueur | Où | Remplacé par |
|---|---|---|
| `/*@@CSS@@*/`, `/*@@JS@@*/` | `src/index.html` | styles et scripts assemblés |
| `@@VERSION@@` | `<meta name="glacis-version">` | `VERSION_APPLI` de `src/coeur/version.js` (lu par « Importer une mise à jour… » et par la publication) |
| `@@LECTURE400@@`, `@@LECTURE700@@`, `@@MARELLE@@` | `styles/base.css` | polices en base64 (`vendor/polices/` : Glacis Lecture, Marelle) |
| `@@PDFJS@@`, `@@PDFWORKER@@` | `src/index.html` | pdf.js 4.10.38 (module) et son worker, exécutés à la première ouverture d'un PDF ; le module, rangé **comme texte** (sa balise et le module recréé ont la même empreinte, que la politique de contenu de l'application connaît), annonce `pdfjs:pret` ; le worker, rendu classique par `worker_pdf()` (un worker module échoue en `file://`), est rangé **compressé** (paquet, voir ci-dessous) et lancé en adresse `blob:` |
| `@@PAQUETS@@` | `src/index.html`, après le programme | les **paquets** : la page de chaque appli intégrée (`paquet-appli-<id>`) et les dessins SVG de la banque CP (`paquet-banque-cp`), chacun dans une balise `<script type="text/plain" data-paquet="gzip">` : gzip (date effacée : même empreinte d'une construction à l'autre) écrit en base64 (`paquet()` de `build/construire.py`). La page les décompresse au premier emploi (`paquetDeLaPage`, `coeur/page.js`, `DecompressionStream`), puis retire la balise |
| `@@GEOJS@@`, `@@GEODATA@@` | `src/index.html` | d3-geo + topojson et fonds de carte (`vendor/geo/`) |
| `@@PONT_APPLIS@@` | `src/index.html` | pont des applis (`src/applis/pont-applis.js`), rangé comme texte |

| Clé de `CONSTRUCTION` (`coeur/construction.js`) | Employée par | Valeur fabriquée |
|---|---|---|
| `eleves`, `horsTirage` | `coeur/donnees-par-defaut.js` (`ELEVES_DEFAUT`) | `eleves`, `horsTirage` de la configuration |
| `horsMetiers` | `eleves/metiers.js` | `horsMetiers` de la configuration |
| `banqueCP` | `tableaux/banque-images.js` (`BANQUE_CP`) | catalogue de `vendor/banque-cp/` (nom, thème, code) ; l'image (`src`, `data:image/svg+xml;base64,…`, mêmes octets qu'avant) est posée dès la page lue par `BanqueImages.preparer`, depuis le paquet `paquet-banque-cp` |
| `themesIntegres`, `themesTextures` | `themes/themes-importes.js` | thèmes livrés (générateurs de `themes/` qui définissent `pack_integre` ; aucun depuis le 13 décembre 2026) et leurs images partagées, écrites une seule fois |
| `applisIntegrees` | `applis/applis.js` | fiche de chaque appli de `src/applis/integrees/` (sans sa page) et le nom de son paquet (`paquet`) ; la page est rangée **compressée** dans le paquet `paquet-appli-<id>`, lue à l'ouverture ou au dépôt de l'appli : mêmes octets une fois déposée dans « Applis/<dossier> » (`tests/applis_integrees.py` compare les empreintes) |
| `licences` | `coeur/licences.js` | textes complets des licences (`LICENSE`, `vendor/polices/LICENCE-*.txt`, `vendor/pdfjs/LICENSE`, `vendor/geo/LICENCES.txt`, `vendor/banque-cp/SOURCE.md` : liste `LICENCES` de `build/construire.py`), lus dans Réglages › À propos |
| `modeleEdtXlsx` | `journee/edt-excel.js` | modèle Excel d'emploi du temps (`vendor/modeles/`) en base64 |

5. **Configuration** : `config/classe.local.json` si présent (édition Classe seulement), sinon
   `config/classe.exemple.json` (vide). **Un HTML construit avec `classe.local.json` contient des prénoms : il ne se
   partage pas et ne se publie jamais.**

## 3. L'édition Remplaçant (une seule page depuis le 12 novembre 2026)

Décision du 12 novembre 2026 (lot D de l'audit) : **la classe et le remplaçant utilisent la même page**. Il n'y
a plus de zip ni de LISEZ-MOI pour la clé USB, ni de texte réécrit à la construction. L'édition se décide **au démarrage**
(`coeur/edition.js`, deuxième module) :

| Ordre | Règle | Édition |
|---|---|---|
| 1 | application Windows (`window.__TAURI__`) | classe |
| 2 | `?remplacant` ou `?classe` dans l'adresse (retenu pour cette page) | celle demandée |
| 3 | choix retenu pour cette page (clé `gl-edition:<chemin>` du navigateur), fait par « Je suis remplaçant·e » sur une page sans classe, ou par Réglages › À propos (« Utiliser pour ma propre classe ») | celle retenue |
| 4 | fichier nommé « … Remplaçant.html » (anciennes copies, leurs mises à jour, tests) | remplaçant |
| 5 | sinon | classe |

Ce qui change selon l'édition, à l'exécution : `EDITION`, `MC` (préfixe des clés du navigateur : `"glremp"` ou
`"glacis"`, comme avant, donc les données d'une ancienne copie du remplaçant sont retrouvées), `DOSSIER_NOM` (« Données »
ou « Glacis » dans les textes), le titre de la page, la mention « remplaçant » de l'accueil, deux astuces
(`EditionRemp`, `remplacant/edition-remplacant.js`). Conséquences pour le code : une clé du navigateur s'écrit
`MC + "-…"` (jamais `"glacis-…"` en dur) ; le nom du dossier s'écrit `DOSSIER_NOM`.

**Hors 6.0 depuis le 22 novembre 2026** (`REMPLACANT_DISPONIBLE` dans `coeur/edition.js`, code gardé pour la refonte). Avant : `python build/construire.py --remplacant` écrivait la **même page**, construite sans données de classe, sous l'ancien nom
`dist/remplacant/Glacis - Remplaçant.html` : publication sous ce nom (mises à jour des anciennes copies du remplaçant,
`fichiers.remplacant` de la fiche de versions) et tests de l'édition remplaçant (par exemple `tests/remplacant_notice.py`, tests « dans les
deux éditions »).

## 3 ter. La version en ligne (5 décembre 2026)

Demande du 5 décembre 2026 : une page « en ligne », ouverte sur le site, qui sert aussi de **version
d'essai**. Pas de fichier de l'ordinateur, pas de prénom d'élève ; les fonctions de la version installée y sont
**grisées** et un clic montre une capture de ce qu'elles font.

- **Même code** que la page ordinaire : `python build/construire.py --en-ligne` écrit `en-ligne` dans la balise
  `<meta name="glacis-publication">` (repère `@@PUBLICATION@@` de `src/index.html` ; `classe` sinon). `coeur/edition.js`
  la lit (`EN_LIGNE`) ; l'adresse de la page ne peut ni l'allumer ni l'éteindre.
- La page est alors la **classe de démonstration** (`DEMO` vrai : dossier en mémoire, huit élèves fictifs, préfixe
  `gldemo`), sans cadre autour : le ruban dit « Glacis en ligne » et « Quitter » devient « Installer Glacis » ; la
  fenêtre **Prise en main** s'ouvre d'office au démarrage (`demarrage/demarrage.js`, demande du 6 décembre 2026).
- **Fonctions grisées** : chacune appelle `EnLigne.reservee(cle)` au début de son ouverture (`coeur/en-ligne.js`) ; le
  grisé est dans `coeur/en-ligne.css`. Liste : Atelier, Résultats, Documents, Mes sites, rubriques des Réglages autres
  qu'Apparence et Aide, import d'un cahier journal Word, et chaque champ « choisir un fichier » créé hors de la page.
  Garde-fou commun : un clic sur un champ de fichier de la page, ou un fichier lâché, montre l'aperçu « fichier ».
- **Aperçus** : texte et scènes de `APERCUS` (`coeur/en-ligne.js`) ; la construction copie les captures de ces scènes
  (`dist/manuel/images/<scène>.png`) en `dist/en-ligne/apercus/<scène>.jpg`. Le dossier `dist/en-ligne/` entier se
  publie ensemble. **Rien n'est publié sans l'accord du responsable du projet.**
- **Publication** : `python3 build/manuel.py --apercus` prend les captures des aperçus, puis
  `python3 build/publier-en-ligne.py` construit la version en ligne et la contrôle (balise `en-ligne`, aucun aperçu
  manquant). L'action « Publier » la met dans le paquet de chaque version stable ; le site la sert à
  `https://glacis-classe.fr/essayer/` ([`PUBLICATION.md`](PUBLICATION.md)).
- Contrôle : `tests/version_en_ligne.py` (construit la version en ligne si elle manque).

## 3 bis. La fabrication du programme par esbuild (lot 13)

`build/construire.py` (`fabriquer_programme`) donne à `build/fabriquer.mjs` la liste des modules JavaScript de
`build/modules.txt` et le module des données de construction rempli (`coeur/construction.js`) ; esbuild part d'une
entrée qui importe chaque module de la liste, suit les `import` de chacun et rend **une seule fonction exécutée tout de
suite** (format « iife ») :

- **chaque module garde sa portée** : ce qu'il n'exporte pas reste à lui ; **aucun nom n'est visible de la page**, sauf
  l'objet figé `window.Glacis` posé par la **vitrine** (`demarrage/vitrine.js`, écrite par `build/vitrine.py`), par où
  les scénarios et la console atteignent l'application ;
- **l'ordre d'exécution est vérifié** : esbuild exécute un module après ceux qu'il importe. Cet ordre réel doit être
  exactement celui de `build/modules.txt`, sinon la fabrication s'arrête et dit les écarts ; `npm run ordre`
  (`node build/fabriquer.mjs --ordre`) recopie l'ordre réel dans la liste (à relire). Dans une boucle de modules, esbuild
  entre par le dernier de la boucle dans la liste et exécute les autres en suivant leurs `import`, rangés par
  `build/imports.mjs` (ceux d'une même boucle par ordre alphabétique : ainsi, la liste et l'ordre réel ne se changent
  pas l'un l'autre sans fin) ;
- **une liste qui se voit à l'écran ne dépend pas de l'ordre de chargement** : les outils (`declarerOutils`, rang), les
  sous-onglets de Préparer (`Preparer.declarerOutil`, rang), les actions de l'assistant (`Actions.declarer`, rang), les
  sources du dock (ordre des préfixes), les visites guidées (ordre calculé), les abonnés d'une accroche qui dépendent
  d'un autre (`Crochets.sur(nom, f, {ordre})`) ;
- options : syntaxe inchangée, textes en UTF-8, rien de réduit ni de retiré (pas d'élagage), commentaires enlevés ; un
  avertissement d'esbuild arrête la fabrication. À côté de la page, la **carte des sources**
  (`dist/Glacis.programme.map`, hors de la page) dit d'où vient chaque position du programme : `tests/carte.py` s'en
  sert pour la carte des scénarios.

`npm run verifier:code` lance aussi `node build/fabriquer.mjs --verifier` (fabrication avec le modèle vide, ordre
vérifié) et `python3 build/vitrine.py --verifier`.

## 4. L'application Windows

`build/construire-appli.py` prépare `index.html` dans le dossier `www` de `tauri/` (édition Classe, configuration vide en CI) ; l'action GitHub
« Publier » compile ensuite l'installateur NSIS, le signe et le publie avec la page ([`PUBLICATION.md`](PUBLICATION.md)). Détail : [`APPLICATION_WINDOWS.md`](APPLICATION_WINDOWS.md)
et [`../tauri/LISEZ-MOI.md`](../tauri/LISEZ-MOI.md).

## 5. Ajouter un module

1. Créer `src/<domaine>/<nom>.js` (ou `.css`) avec son **en-tête** (voir Conventions).
2. L'ajouter à `build/modules.txt` **après** les modules qu'il importe. Si la fabrication refuse l'ordre (esbuild
   l'exécuterait ailleurs), `npm run ordre` recopie l'ordre réel ; relire le changement. S'il s'inscrit dans une liste
   qui se voit (outils, sous-onglets, actions), il y donne son **rang** : sa place ne dépend pas de l'ordre de chargement.
3. Ne rien redéfinir d'un autre module (garde-fou) ; s'abonner aux accroches. Écrire ses `import` / `export` :
   `npm run imports` les écrit d'après l'emploi réel des noms (et met à jour les modules qui emploient les siens).
4. Le décrire dans [`reference/MODULES.md`](reference/MODULES.md) ; `python build/verifier-documentation.py`.
5. Construire les deux éditions, lancer la suite.

## 6. Ressources de `vendor/` et données générées

| Ressource | Origine | Régénérer |
|---|---|---|
| `vendor/pdfjs/` | PDF.js 4.10.38 (Apache 2.0 ; `pdf.min.mjs`, `pdf.worker.min.mjs`) ; `isEvalSupported:false` | passée de 3.11 à 4.10 le 14 novembre 2026 ; la 5.x existe (à suivre) |
| `vendor/polices/` | Glacis Lecture (WOFF2 : Andika 6.101 de SIL réduite et renommée, voir `FONTLOG-Glacis-Lecture.txt`), Marelle (WOFF, compression sans modification de la TTF d'origine) | `python build/police-lecture.py Andika-6.101.zip` ; Marelle : commande `fontTools` dans [`../vendor/LICENCES.md`](../vendor/LICENCES.md) |
| `vendor/geo/cartes.json`, `geo.min.js`, `LICENCES.txt` | Natural Earth/world-atlas, datamaps, world-countries (table des pays sous ODbL 1.0), capitales de Natural Earth (`build/geo/capitales.mjs`, fichier gardé dans `build/geo/`) ; d3-geo, d3-array 3.2.4, topojson-client ; tracés de France de l'auteur | `cd build/geo && npm install && node donnees.mjs && npm run geo && node notices.mjs` (versions fixées dans `package.json` : mêmes octets) |
| `vendor/modeles/emploi-du-temps.xlsx` | modèle de l'auteur | à la main (OnlyOffice/Excel) |
| `src/resultats/programmes-niveaux.js` (`PROG_NIV_SRC`) | `build/banque-attendus/*.txt` | `cd build/banque-attendus && python3 gen.py > data.js`, puis reporter ; **ajouter à la fin, ne jamais insérer** |

Toute nouvelle ressource tierce : licence compatible, fichier de licence dans `vendor/`, ligne dans `vendor/LICENCES.md`,
mention dans Réglages › À propos si elle est visible (polices, lecteur PDF).

## 7. Poids et légèreté

Repère de la 6.0.1 : la page unique pesait **≈ 11 Mo** (`Glacis 6.0.1 - stable.html`).
Depuis la 6.1, les trois plus gros blocs sont rangés **compressés**
(paquets, § 2 ci-dessus) : pages des applis intégrées (1,96 Mo dans la page → 1,21 Mo), fil de pdf.js (1,38 → 0,54 Mo),
dessins de la banque CP (1,11 → 0,29 Mo). Page : 11 257 104 → 8 905 570 octets (−21 %). Décomposition du 16 décembre
(octets dans la page, après paquets) : styles 0,70 Mo ; fil de pdf.js 0,54 Mo (paquet) et pdf.js 0,35 Mo (texte) ;
Les sons 0,92 Mo, Échecs 0,11 Mo, Labo des signes 0,09 Mo, La dizaine cachée 0,09 Mo (paquets) ; banque CP 0,29 Mo
(paquet) ; cartes 0,29 Mo ; polices 0,22 Mo ; le reste est le programme.

Ce qui reste en clair, et pourquoi :
- **pdf.js** (0,35 Mo) : il s'exécute comme un script de la page ; dans l'application, la politique de contenu n'accepte
  qu'un script dont l'empreinte est calculée sur un `<script>` de la page (Tauri, à la compilation) : son texte doit y
  être tel quel ;
- **banques de l'Atelier** (`atelier/banque-*.js`, 0,33 Mo), **attendus des autres niveaux**
  (`resultats/programmes-niveaux.js`, 0,15 Mo), **images de la monnaie** (`coeur/monnaie-images.js`, 0,11 Mo) : ce
  sont des modules du programme, lus d'un trait par ceux qui les emploient (les banques de l'Atelier sont du code :
  chaque fiche a sa fonction `fabriquer`) ; les ranger en paquet demanderait de rendre ces emplois asynchrones, pour un
  gain de 0,1 à 0,3 Mo chacun ;
- les images WebP et les polices d'une appli (Les sons : 0,8 Mo de base64) se compressent mal : déjà compressées.

Le démarrage n'exécute pas pdf.js et ne lit aucun paquet, sauf les dessins de la banque CP, décompressés juste après la
lecture de la page. Avant d'ajouter une grosse ressource : la charger à la demande (comme `Pdf.charger`), la ranger en
paquet si elle n'est lue qu'au premier emploi, ou la garder en dehors de la page pour l'application (piste
« ressources séparées », non faite).
