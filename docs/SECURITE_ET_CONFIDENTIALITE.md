# Sécurité et confidentialité

**En bref.** « Glacis » manipule des **données personnelles d'élèves** (prénoms, absences et leurs motifs, cantine,
résultats, appréciations, informations de santé de la notice). Elles restent dans le dossier de la classe, sur les
appareils et le stockage choisis par l'enseignant ; **l'application ne les transmet nulle part**, et **aucune** n'entre
dans les dépôts, les tests, les captures ou le journal. Les clés de signature des mises à jour ne vivent que dans les
secrets GitHub. Le PC de classe est en libre accès : Réglages et Résultats sont protégés par un code.

---

## 1. Données des élèves

| Règle | Comment elle est tenue |
|---|---|
| Aucune donnée de classe dans le dépôt | prénoms seulement dans `config/classe.local.json` (ignoré par Git) ou dans le dossier ; tests avec des prénoms fictifs ; `.gitignore` : `config/classe.local.json`, `Glacis/`, `donnees/`, `*.local.*` ; contrôle : `python3 build/verifier-prenoms.py` compare le dépôt, tout son historique et les messages de commits aux prénoms de `config/classe.local.json`, et n'affiche que des nombres (jamais un prénom ; `--chemins` pour les fichiers du dossier concernés) |
| Aucune donnée de classe dans un fichier diffusé | éditions publiées construites avec `config/classe.exemple.json` (vide) ; l'export vers le dépôt public refuse tout fichier de prénoms, et l'action « Publier » construit sans configuration de classe ; édition Remplaçant toujours vide ; installateur Windows construit en CI sans configuration |
| Aucune donnée dans le navigateur quand le dossier est relié | copies `glacis:<clé>` effacées après écriture ; seules restent les préférences d'appareil (test `donnees_dossier`) |
| Aucune donnée dans les messages ni dans le journal | règle du dépôt ; remplacer un prénom par « un élève » |
| Un élève à ne pas désigner au hasard | réglage de données (`horsTirage`, `metiers.exclus`), jamais un prénom dans le code |
| Informations de santé (PAI) | uniquement dans la notice du remplaçant (`reglages/notice-remplacant.docx`) ; sections **repliées** à l'affichage ; un prénom écrit dans les repères ou le mot de l'enseignant, lus sans code, est signalé |
| Remplacement | le remplaçant entre sans code ; une seule table (`coeur/droits-acces.js`), appliquée au stockage, ferme les résultats, la fluence, les jours passés, les sauvegardes et les archives. **Limite, écrite dans les Réglages** : Glacis les ferme à l'écran, les fichiers du dossier restent lisibles avec un autre logiciel |
| Archives du cahier journal | un Word par journée, **sans prénom** (test `archives_cahier_journal`) |
| Fichiers Excel des résultats | restent dans le dossier de la classe (`resultats/`) ; la feuille masquée « Suivi Glacis » ne porte que des empreintes, sans prénom ni note lisibles ; un bandeau ne donne que des nombres, le détail est dans la fenêtre « Résultats et Excel » |
| Aucune information demandée sans usage | ni INE, ni accompagnement (PPRE, PAP…), ni nom de la direction : la fenêtre « Livret (LSU) » qui les demandait est retirée ; ce qu'elle avait enregistré est effacé du dossier après un avertissement (`resultats/informations-lsu-retirees.js`, test `informations_lsu_retirees`) ; les sauvegardes déjà faites le gardent |

Le choix du stockage du dossier (dossier synchronisé par Nuage, disque, clé USB) appartient à l'enseignant ; l'application
n'y ajoute aucun transfert. Les règles de protection des données personnelles qui s'appliquent à l'école (RGPD,
consignes de l'académie) sortent du champ de ce document : **à vérifier auprès de la direction ou du délégué à la
protection des données** si la diffusion aux collègues ou une version en ligne sont envisagées.

## 2. Code de protection

- Protège **Réglages**, **Résultats**, les notes, le bilan des fiches de préparation, les rapports et la modification du calendrier. Chaque écran protégé
  **s'inscrit une fois** (`declarerEcranProtege`, `coeur/ecrans-proteges.js`) avec de quoi se fermer ; `Code.exiger` ne prend
  qu'un écran inscrit. Supprimer une fiche de préparation dont le bilan est écrit demande aussi le code.
- **Le verrou ferme tous les écrans protégés** : au clic (accès rapides de la barre de menus ; dans toutes les fenêtres de
  Glacis ouvertes sur ce poste), après **30 minutes** sans un
  geste, ou au réveil de l'ordinateur si ce délai est passé. Rien n'est enregistré par la fermeture, sauf un champ qui
  s'enregistre toujours en le quittant ; un texte en cours, ou validé juste avant une question restée sans réponse, est rendu quand
  le code est redonné, si Glacis reste ouvert. Une question demandée par un travail commencé avant le verrou ne s'ouvre pas
  (`DialogueProtege`), et Glacis le dit. Un code choisi, changé ou supprimé vaut aussitôt dans toutes les fenêtres de Glacis
  ouvertes sur ce poste, et sur un autre ordinateur dès que le dossier y est relu. La dernière feuille préparée pour l'imprimante est retirée de la page. Tests :
  `ecrans-proteges.test.js` (logique), `verrou_ferme_tout`, `verrou_gestes`, `verrou_suites`, `verrouillage_resultats`.
- Code à **4 chiffres** (pavé numérique, trois codes faux de suite, puis **attente croissante** : 30 s, 1 min, 2 min… jusqu'à 15 min,
  gardée dans le navigateur, clé `glacis-code-attente` ; audit de sécurité, lot E) ; seule une **empreinte SHA-256** (de `"glacis:" + code`) est
  stockée (`prefs.codeHash`) ; un code enregistré autrefois par une page sans SHA-256 (empreinte courte « f… ») se vérifie
  toujours (`Code.codeJuste`), mais aucune nouvelle empreinte ne prend cette forme ; code oublié : retirer la ligne `codeHash` de `reglages/preferences.json` (écrit dans Réglages › Code de
  protection, plus dans le message d'échec).
- Ce n'est **pas un chiffrement** : les fichiers JSON du dossier restent lisibles par qui a accès au dossier, et 4 chiffres
  se devinent. La protection vise l'usage quotidien sur un PC en libre accès, pas un attaquant.
- **Réinitialisation cachée** (7 clics sur « Version… ») : code redemandé, saisie de « RÉINITIALISER », sauvegarde
  complète, relue, avant d'effacer toutes les données de la classe et ce que les applis ont gardé (les documents, les thèmes,
  les applis et les sauvegardes restent) ; doit rester **inaccessible à un utilisateur ordinaire**.

## 3. Réseau

- Fonctionnement **hors ligne** : aucune requête nécessaire. Exceptions voulues : la vérification des **mises à jour**
  (site public de Glacis, désactivable) et les **sites** que l'enseignant a épinglés.
- Sites intégrés : micro et caméra **désactivés par défaut** pour tous les sites (anciens compris depuis le 13 novembre
  2026), autorisés site par site ; 2 sites gardés en arrière-plan,
  les autres déchargés. Dans l'application Windows, les fenêtres de sites n'ont **aucun** accès aux commandes et ne
  peuvent pas être conduites vers une adresse de l'application (lot A de l'audit du 1er décembre 2026).
  Depuis le lot C de l'audit de sécurité (13 novembre 2026), chaque cadre est **isolé** (`sandbox` : scripts,
  formulaires, connexion, fenêtres et téléchargements permis, mais pas de navigation de la fenêtre de Glacis) et ne
  **lit le presse-papiers** que si l'enseignant l'a permis pour ce site (écrire reste permis ; Ctrl+V colle toujours).
- **La page elle-même** (`Glacis.html`, partout où elle s'ouvre) porte sa politique de contenu (`src/index.html`,
  `build/politique_page.py`) : elle n'exécute que les scripts de Glacis, reconnus à leur empreinte, n'affiche que des
  images de l'ordinateur et ne joint que le site des mises à jour. Elle ne remplace pas le filtre des fichiers reçus
  (§ 3 bis) : c'est une seconde barrière. Scénario `csp_page`, sous Chromium et WebKit.
- **Applis ajoutées** (application installée) : chacune a son adresse, ne peut appeler aucune commande de Glacis, ne lit
  ni la page, ni les fichiers de la classe, ni les données d'une autre appli, et n'a **pas Internet** sauf si
  l'enseignant le permet à l'ajout (23 décembre 2026 ; [`APPLIS.md`](APPLIS.md) § 2.4). Cette fermeture n'est pas
  étanche contre une appli malveillante : n'ajouter que des applis dont on connaît l'auteur, comme le rappelle la
  fenêtre d'ajout.
- Application Windows : la politique de contenu ne laisse la page joindre que l'application elle-même et le site des
  mises à jour (`https://glacis-classe.fr`) ; images, polices et sons viennent de la page (`data:`, `blob:`).
- Le **journal des erreurs** reste sur le poste (50 dernières, Réglages) : rien n'est envoyé.
- pdf.js 4.10.38 (depuis le 14 novembre 2026 ; la faille des polices de 2024 y est corrigée), toujours avec
  `isEvalSupported:false` ; paquet `pdfjs-dist` téléchargé avec son empreinte vérifiée.

## 3 bis. Fichiers reçus d'ailleurs (lot A de l'audit de sécurité, 13 novembre 2026)

Un document ou une séance envoyés par un collègue ne doivent jamais exécuter de code dans Glacis (dans l'application
Windows, ce code aurait les mêmes droits que la page). Règles, tenues par le scénario `fichiers_pieges` :

| Fichier | Point d'entrée | Ce qui est fait |
|---|---|---|
| Word (`.docx`) | `docxHtml` (`journee/visualisation.js`), fenêtre des documents | couleur en hexadécimal seulement, surlignage parmi les noms de Word (converti en couleur), fusion et taille en nombres ; le reste du style est ignoré ; textes échappés |
| Séance de tableau, `.tableau.json` (Séances, Documents, Explorer) | `Tableau.restaurer` → `Tableau.refusFichier` → `refusDuFichierDeTableau` (`tableaux/fichier-de-tableau.js`) | chaque valeur est contrôlée selon la **sorte attendue à sa place** (nombre, compte borné, oui ou non, nom de réglage, texte écrit, image intégrée) ; un réglage non décrit suit la règle la plus stricte : ni `< > " \``, ni `url(`, `image-set(`, `expression(` ou `javascript:` ; type inconnu, nom de réglage interdit ou fichier démesuré : refusé avec un message. Les textes écrits par l'enseignant ne sont admis qu'à leur place, gardés tels quels et échappés à l'affichage |
| Vignette d'un `.tableau.json` | `documents/documents.js` | image intégrée seulement (`imageIntegree`), posée par le DOM |
| Image posée sur un tableau | `tableaux/actions.js` | `src` passé par `imageIntegree`, largeur en nombre, posés par le DOM (défense même si les réglages ont été modifiés) |
| Plan de classe (« Ouvrir un fichier ») | `Plan.planImporte` (`preparer/plan-de-classe.js`) | plan recopié champ par champ : nombres bornés, meubles, règles et zones pris dans les listes de l'appli, identifiants refaits |
| Séance de rituels (`.rituels.json`) | `RitSeances.valider` (`rituels/seances.js`), à la lecture et à la reprise | type de chaque champ, listes de valeurs et nombres bornés contrôlés (cartes, problème, schémas, affichage repris), fichier refusé avec un message sinon ; les textes posés en HTML (questions, réponses et explications, énoncé du problème) passent par `filtrerMiseEnForme` (`rituels/textes-mis-en-forme.js`), comme ceux d'une série gardée : seules les balises que Glacis y écrit (`<b>`, `<i>` et leurs deux classes) restent, toute autre s'affiche comme du texte ; pictogrammes et quantités échappés au dessin |
| Classeur de résultats (`.xlsx`) | `ResultatsExcel.importer` (`resultats/resultats-excel-lecture.js`) | élèves et codes comparés à ceux de la classe ; un nom ou un code inconnu n'est que montré, comme du texte, dans la fenêtre « Résultats et Excel » et la feuille « À vérifier » |
| Thème importé | `nettoyerForme` (`themes/nettoyage-dessins.js`) | dessin filtré par liste blanche, déjà en place |
| Emploi du temps et configuration Excel | `journee/edt-excel.js`, `journee/configuration-classe.js` | couleurs et icônes vérifiées, textes échappés, déjà en place |

Règle pour tout nouveau format de fichier : **valider à l'entrée** (types, listes de valeurs, nombres bornés), **échapper
à l'affichage** (``html`…` ``), et poser les adresses (`src`, `href`) par le DOM après vérification, jamais dans un gabarit. Un nouveau
réglage de tableau qui contient un texte libre ou une image se déclare dans `FORMES`, sinon les fichiers qui l'emploient
sont refusés. Le bandeau d'avertissement (`toast`) protège lui-même ce qu'on lui donne. Les essais changent **chaque**
valeur d'un fichier sain, une à une (`tests/logique/fichiers-recus.mjs`).

## 4. Mises à jour et intégrité

- Pages : fiche `versions.json` **signée Ed25519** (clé publique dans `MiseAJour.CLES`), fichier vérifié par **taille et
  SHA-256** avant installation, rien sans un clic, ancienne version conservée. `MiseAJour.CLES` ne contient plus que la
  clé `XlDouw…` : l'ancienne clé `uFv5…` est retirée le 14 décembre 2026 (le site signe `versions.json` et `applis.json`
  avec la nouvelle depuis la 6.0.0, d'après les journaux de publication des versions 6.0.0 et 6.0.1).
- Empreintes SHA-256 (fichiers des mises à jour, sauvegardes, copies avant conversion, code de protection) : un seul
  calcul, `coeur/empreinte.js`, par le navigateur ou, dans une page qui n'est pas « sûre », par un calcul de secours en
  JavaScript qui donne la même empreinte (aucune empreinte enregistrée ne change).
- Application : installateur **signé Minisign**, vérifié par Rust (`CLE_MAJ`) avant d'être lancé ; un installateur
  **plus ancien** que l'application est refusé (version lue dans le commentaire signé, lot B du 13 novembre 2026).
- « Importer une mise à jour… » depuis un fichier non vérifiable : avertissement explicite.
- Chaîne de signature du dépôt public (lot C, 13 novembre 2026) : actions GitHub désignées par leur commit, paquets
  Python à versions et empreintes fixées, outil de signature installé à empreintes fixées **avant** que la clé soit
  dans l'environnement ; chaque signature d'installateur revérifiée avec la clé publique de l'application avant d'être
  publiée ; fabrication par `npm ci` et `cargo --locked`. Chaque version publiée porte un **sceau** signé, contrôlé avant
  toute reprise de ses fichiers (`PUBLICATION.md` § 2).
- Clés **privées** : seulement dans les secrets `MAJ_CLE_PRIVEE` et `TAURI_SIGNING_PRIVATE_KEY` du dépôt public ;
  **jamais** dans un dépôt, un fichier du projet, un message ou le journal. Voir
  `PUBLICATION.md`.

## 5. Points de vigilance connus

| Point | Risque | État |
|---|---|---|
| Commandes de fichiers Rust, politique de contenu | un code injecté dans la page de l'application aurait les droits de la page | **traité au lot B (13 novembre 2026)** : commandes limitées au dossier retenu (`tauri/src-tauri/src/chemins.rs`), politique de contenu qui bloque les attributs d'événement injectés et les requêtes vers d'autres sites, installateur plus ancien refusé ; détails dans [`APPLICATION_WINDOWS.md`](APPLICATION_WINDOWS.md) § 6 |
| Commandes de l'application ouvertes à toute page locale ; fenêtres de sites sans garde de navigation ; dossier `donnees` des applis atteignable par `donnees.` sous Windows | une page servie par l'application hors de la fenêtre principale aurait pu appeler les commandes ; une appli aurait pu lire les données d'une autre | **traité au lot A de l'audit du 1er décembre 2026** : liste des commandes réservée à `main` (`build.rs`), navigation des fenêtres de sites limitée au web, `donnees` refusé dans l'adresse et sur le chemin réel ; bibliothèques `url` et `cookie` mises à jour |
| Applis du dossier `Applis` : code écrit par d'autres, exécuté dans l'application | une appli aurait pu appeler les commandes de l'application Windows | **traité le 23 décembre 2026** : une adresse par appli, commandes réservées à la page de Glacis, Internet fermé par défaut, rappel à l'ajout ; essayé sur un vrai PC Windows (24 décembre), avec WebView2 109 sous Wine et avec l'application Linux |
| Installateur non signé par un certificat d'éditeur | avertissement SmartScreen, confusion possible | assumé (coût du certificat) |
| Copie de l'appli par un tiers (remplaçant, PC en libre accès) | diffusion hors du cercle voulu par l'auteur | **sans objet** depuis le passage en licence libre (18 novembre 2026) : la diffusion est permise ; le nom de l'auteur doit rester |

## 6. Propriété

« Glacis » est © 2026-2027 Franck VARAULT, logiciel libre sous licence GNU GPL version 3 ou ultérieure (`LICENSE`, décision
du 18 novembre 2026) : le crédit « Conçu par Franck VARAULT » et la mention de licence restent visibles (accueil, Réglages › À propos). Les composants tiers gardent leur licence
(`vendor/LICENCES.md`) ; toute nouvelle ressource doit avoir une licence compatible et documentée.
