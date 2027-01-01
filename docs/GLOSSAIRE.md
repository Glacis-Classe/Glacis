# Glossaire

**En bref.** Les mots du code, de l'interface et de l'école, tels qu'ils sont employés dans « Glacis ». Plus bas : les
[mots du métier](#mots-du-métier) (Git, outils, techniques du web) et les [noms courts du code](#noms-courts-du-code)
(`$`, `esc`, `EditionDesCreneaux`…).

| Terme | Sens |
|---|---|
| **Accès rapides** | icônes de droite de la barre de menus (rappels, présents, cantine, documents, sites), avec la date et l'heure ; languettes de 4.18 à 5.2.13 (`coeur/acces-rapides.js`) |
| **Dock** | la navigation de droite, en capsule de verre (11 novembre 2026) ; aussi le dock des tableaux, palette d'outils en bas d'un tableau |
| **Verre** | direction visuelle du 11 novembre 2026 (`styles/verre.css`) : thème en fond d'écran, barre de menus, docks, cartes de l'Accueil et assistant translucides ; surfaces de travail opaques |
| **Fond d'écran du thème** | dégradés tirés des couleurs du thème et ses formes en grand (`#decoFond`), derrière toute l'appli |
| **Barre de menus** | bande toujours visible en haut de l'écran (11 novembre 2026) : nom de l'écran ou onglets des Tableaux et des Rituels à gauche, accès rapides, date et heure à droite |
| **Accroche** | point où un module annonce un événement auquel d'autres s'abonnent (`Crochets.sur` / `annoncer`) ; remplace les couches |
| **Activité** / **créneau** | une ligne de l'emploi du temps ou d'une journée : `{debut, fin, titre, type, icone, detail}` ; à l'écran, toujours « activité » |
| **Activité en parallèle** (∥) | activité qui a lieu en même temps qu'une autre (cours double, ateliers) ; `parallele` |
| **APQ** | activité physique quotidienne (30 minutes par jour à l'école primaire) |
| **Aperçu** | affichage d'un autre jour dans la Journée, sans rien noter (`Apercu`) |
| **Application** (Windows, de bureau) | « Glacis » dans Tauri 2 / WebView2 (`tauri/`, `AppliBureau`) |
| **Appel** | relevé des absents, matin et après-midi (`eleves/appel.js`, champ `appel` des fichiers du jour) |
| **Bilan** | ce qui a été fait ou non d'une journée (faite, en partie, **à revoir**, pas faite, créneau passé), noté dans `deroule.journal` du fichier du jour (écran `Apres`, cases « faite ») ; « à revoir » = allée au bout, notion pas acquise : comptée faite, et à reprendre ; le **bilan de la semaine** est un texte du rapport (`cj.bilans`) |
| **Cadence** | l'horloge unique des tâches de fond (`coeur/cadence.js`) — à ne pas confondre avec l'outil **Horloge** |
| **Cahier journal** (CJ) | document de préparation quotidienne de l'enseignant, en Word ; importé, exporté, archivé (`journee/cahier-journal*.js`) |
| **Canal** | **stable** (versions publiées) ou **essai** (versions à tester) sur le site des mises à jour |
| **Charte** | règles visuelles ([`CHARTE_GRAPHIQUE.md`](CHARTE_GRAPHIQUE.md)) ; variables `--rf-*` de `styles/charte.css` |
| **Classe (édition)** | `dist/Glacis.html`, l'édition de l'enseignant titulaire (`EDITION = "classe"`) |
| **Version en ligne** | la page d'essai à ouvrir sur le site (`python3 build/construire.py --en-ligne`, `dist/en-ligne/`) : la classe de démonstration seule, sans fichier ni prénom d'une vraie classe ; les fonctions qui demandent un fichier, un site ou un réglage de l'enseignant y sont grisées et montrent un **aperçu** de captures (`coeur/en-ligne.js`, `EN_LIGNE`) |
| **Code de protection** | code qui protège Réglages et Résultats (`Code`) ; seule son empreinte est gardée |
| **Couche** | redéfinition ou complément d'une fonction d'un module par un **autre** module ; interdite (`build/dependances.mjs` pour un autre module, `eslint.config.js` pour un prototype du navigateur) ; il reste une exemption, `coeur/mode-leger.js` (le mode léger, qui ralentit les animations du navigateur) |
| **Couloir** | colonne d'un niveau dans la Journée en cours double |
| **Cours double / triple** | classe à deux ou trois niveaux (ex. CP-CE1) ; `eleves.niveaux` |
| **Cursive CP** | minuscules en Marelle et majuscules en bâtons (`Ecriture`) |
| **Droit** (mode remplaçant) | ce qu'un remplaçant peut faire d'une donnée : ouvert, passager (changé sans être enregistré), lecture, fermé |
| **Description** | ce qui se fait d'habitude dans une activité (`detail`), écrit dans l'emploi du temps ; affichée sur l'Accueil et dans « Le jour » |
| **Dock** | barre d'outils en bas d'un tableau, propre à chaque tableau |
| **Documents joints** | consignes, document (PDF, Word, image) ou site attachés à une activité (`ress`), ouverts en fenêtre pendant la classe |
| **Dossier « Glacis »** | le dossier de données choisi par l'enseignant (par exemple synchronisé par Nuage, ou sur une clé USB) ; « Données » dans l'édition Remplaçant |
| **Édition Remplaçant** | la même page que la classe depuis le 12 novembre 2026, sans données de classe : `EDITION = "remplacant"` décidée au démarrage (`coeur/edition.js`), préfixe `glremp` (`PREFIXE_DES_CLES`) |
| **Emploi du temps** (EDT) | semaine type (`edt`), modifiée dans Glacis ; importée ou exportée à la demande par `reglages/emploi-du-temps.xlsx` |
| **Essai** | version à faire valider avant publication : fichier « Glacis - essai.html » ou canal d'essai |
| **Fenêtre minimale** | fenêtre d'outil ou de document sans bande de titre, réductible en pastille (`Fenetres`) |
| **Fil principal** | les créneaux que suit la Journée (toute la classe et le premier niveau) : `creneaux(d)` |
| **Fluence** | lecture à voix haute chronométrée ; **MCLM** = mots correctement lus par minute |
| **Flash Maths** | rituel de reconnaissance rapide de quantités |
| **Graphèmes étudiés** | la liste, commune à la classe, des graphèmes que les élèves savent décoder (`reglages/graphemes-etudies.json`) ; le syllabaire ne propose qu'eux |
| **Garde-fou** | contrôle automatique qui fait échouer la construction (couches) ou la validation (documentation) |
| **HorsLigne** | liste des données à verser dans le dossier quand il revient, avec la version de départ de chacune (`coeur/stockage-navigateur.js`) |
| **Journal des erreurs** | 50 dernières erreurs JavaScript du poste, dans Réglages (`JournalErreurs`) |
| **Languette** | petit onglet accroché au bord (« Menu » du dock de navigation replié, lèvre du dock des tableaux, volet masqué) ; les languettes des accès rapides ont disparu le 11 novembre 2026 |
| **LSU** / **LSUN** | livret scolaire unique (numérique) ; Glacis en suit les positionnements et les longueurs de texte, sans rien lui envoyer |
| **Matériel** | ce qu'il faut préparer pour une activité d'un jour (`materiel`) |
| **Mode léger** | réglage d'un poste modeste : sans flou ni animation (`ModeLeger`, `body.leger`) |
| **Mode remplaçant** | l'enseignant se fait remplacer dans sa classe : une couche sur Glacis, sans code, qui ferme les données sensibles (`Remplacant`, `coeur/droits-acces.js`) ; à ne pas confondre avec l'**édition** Remplaçant, sans données de classe |
| **Mode d'emploi** | le guide de l'utilisateur, en PDF imprimable (`docs/manuel/`) : un chapitre par écran ou fonction, captures annotées ; fabriqué par `build/manuel.py`, sa couverture vérifiée par `build/verifier-manuel.py` |
| **Module** | un fichier `.js` ou `.css` de `src/`, déclaré dans `build/modules.txt` |
| **Repère** (mode d'emploi) | pastille numérotée et cadre pointillé posés sur une capture ; le texte du chapitre reprend les mêmes numéros |
| **Scène** (mode d'emploi) | la description d'une capture dans `docs/manuel/scenes.json` : quoi ouvrir, quelle zone garder, où poser les repères, et parfois dans quelle classe d'exemple (`docs/manuel/classes.json` : une journée inventée, à un ou deux niveaux) |
| **Navigation** | le dock de verre de droite (Accueil, Rituels, Tableau…), repliable et épinglable ; « barre de droite » jusqu'au 11 novembre 2026 |
| **Paquet** | un gros bloc rangé compressé dans la page (gzip en base64 : pages des applis intégrées, dessins de la banque CP, fil de pdf.js), décompressé au premier emploi par `paquetDeLaPage` (`coeur/page.js`) |
| **Palier** | niveau de différenciation d'un rituel : étayé, attendu, expert |
| **Palette commune** | les couleurs de la charte (`--rf-*` de `styles/charte.css`) offertes au code par `coeur/palette.js` : `couleurDeCharte`, `couleurCalculee` (canvas), `feuilleDeCharte` (page d'impression) ; le JavaScript n'écrit plus de couleur en dur |
| **Panneau** | fenêtre flottante (`Panneaux`, élément `#panneau-<id>`) |
| **Période** | une des cinq périodes de l'année scolaire (entre deux vacances) ; sert de **conseil** dans les rituels |
| **Poste** | un ordinateur donné ; « réglage de ce poste » = gardé dans son navigateur, pas dans le dossier |
| **Préparer** | l'écran où tout se modifie : le jour, la semaine, l'emploi du temps, les générateurs de fiches |
| **Profil** (cours double) | réglages d'un niveau appliqués en un clic (`Profils`) |
| **Projection contrastée** | réglage d'affichage aux fonds et repères plus francs pour le vidéoprojecteur |
| **Rituel** | activité courte et régulière (date, calcul mental, nombre du jour, mot du jour…) ; écran Rituels |
| **Syllabaire** | affichage du tableau Lecture : un classeur à syllabes à l'écran (volets qui tournent, hasard, défilé, « Une minute ») ; **SCLM** = syllabes correctement lues par minute |
| **Séance** (enregistrée) | état nommé d'un tableau (`*.tableau.json`) ou des rituels d'un niveau (`*.rituels.json`), menu « Séances » |
| **Séance du jour** | ce que je fais ce jour-là dans une activité (`contenu`), écrit dans « Le jour » ou dans le panneau d'une activité de La semaine ; ne change pas l'emploi du temps (vocabulaire unifié le 11 novembre 2026, avant : « Ce que je fais », « Préparation du jour ») |
| **Semaine type** | emploi du temps habituel, jour par jour (`edt.jours`) |
| **Seyès** | réglure des cahiers français (grands carreaux) ; `--sey` à l'écran |
| **Store** | l'objet qui lit et écrit les données (`coeur/stockage.js`) |
| **Thème** | ambiance de couleurs et décors (Classique, Automne…) ; **collection importée** = fichier `.json` de thèmes enrichis |
| **Tirage** | désignation au hasard équitable d'un élève (`Tirage`) |
| **Variante** | modification datée de l'emploi du temps (période, semaine, jour), lue dans le classeur Excel |
| **Verre** (liquide) | matière translucide floutée des fenêtres volantes (`coeur/verre-liquide.css`) |
| **Volet** | zone calme à côté de l'écran de travail, un tiers de la page (`coeur/volet.js`) ; aujourd'hui les consignes d'un niveau en autonomie. Ce n'est pas une vue : `vue` reste celle des Tableaux ou des Rituels |
| **Vue** | écran principal affiché (`vue`, `afficherVue`) : `journee`, `tab`, `rit`, `prep`, `res`… |

## Mots du métier

Les mots de la programmation qu'emploient la documentation et les messages des outils, pour qui débute (29 novembre 2026).

### Git, GitHub et la façon de travailler

| Mot | Sens |
|---|---|
| **Terminal**, **`cd`** | la fenêtre où l'on tape des commandes (Mac : Applications › Utilitaires) ; `cd DOSSIER` s'y place dans un dossier, toutes les commandes du guide se tapent dans celui du dépôt |
| **Dépôt** (*repository*) | le dossier du projet avec tout son historique ; il existe sur l'ordinateur et sur GitHub. Glacis en a trois (voir le `README.md`) |
| **Git** | le programme qui garde l'historique : chaque version de chaque fichier, qui l'a changée, quand et pourquoi |
| **GitHub** | le site qui garde une copie des dépôts, fait tourner les actions et permet de travailler à plusieurs |
| **Commit** | un enregistrement dans l'historique : un ensemble de changements avec une phrase qui les explique ; il a un numéro (`56efc9a`) |
| **Branche** | une ligne de travail à part : on y essaie sans toucher aux autres. `main` porte la version stable, `essai` réunit les essais, `dev/…` ou `franck/…` un sujet |
| **Fusion** (*merge*) | réunir le travail d'une branche dans une autre |
| **Avance rapide** (*fast-forward*) | fusion la plus simple : la branche d'arrivée n'a pas bougé, elle avance jusqu'au dernier commit de l'autre ; rien n'est mélangé |
| **Conflit** | deux branches ont changé les mêmes lignes : Git ne sait pas lesquelles garder et demande |
| **Envoyer** (*push*) / **récupérer** (*fetch*, *pull*) | copier ses commits vers GitHub ; recevoir ceux des autres |
| **`origin`**, **`origin/essai`** | le nom que Git donne au dépôt sur GitHub ; la branche `essai` telle qu'elle était sur GitHub au dernier `git fetch` |
| **Dossier de travail** (*working tree*) | les fichiers tels qu'ils sont sur l'ordinateur, enregistrés ou non ; « working tree clean » : rien de modifié depuis le dernier commit |
| **Tête détachée** (« Not currently on any branch », *detached HEAD*) | on regarde un commit sans être sur une branche ; rien n'est perdu, mais un commit fait là n'appartient à aucune branche : en créer une d'abord (`git switch -c NOM`) |
| **Mise de côté** (`git stash`) | ranger des modifications hors de vue pour les reprendre plus tard ; à éviter pendant une publication, on oublie ce qu'on a rangé |
| **Clone** | la copie d'un dépôt sur un ordinateur ; **superficiel** quand il ne garde qu'une partie de l'historique |
| **Différence** (*diff*) | les lignes retirées (−) et ajoutées (+) entre deux états d'un fichier |
| **Annuler** (`git restore`, `git revert`) | revenir à l'état enregistré d'un fichier ; défaire un commit par un commit inverse (voir le [README](../README.md), partie « Construire et vérifier ») |
| **Action** (GitHub Actions) | un programme que GitHub lance tout seul après un envoi : fabriquer, vérifier, publier |
| **Pull request** | une demande de fusion commentée sur GitHub ; le projet n'en utilise pas (fusions par avance rapide après vérification) |

### Fabriquer et vérifier

| Mot | Sens |
|---|---|
| **Construire** (*build*) | fabriquer la page `dist/Glacis.html` à partir des fichiers de `src/` (`build/construire.py`) |
| **Module** | un fichier de code de `src/`, qui fait une seule chose (le chronomètre, l'appel…) |
| **Importer / exporter** (`import`, `export`) | ce qu'un module emprunte à un autre et ce qu'il offre ; un module ne voit que ce qu'il importe |
| **Portée** | l'endroit où un nom existe : un nom déclaré dans un module n'existe pas ailleurs, sauf s'il est exporté puis importé |
| **Variable** / **fonction** / **objet** | une valeur qui porte un nom ; une suite d'instructions qui porte un nom (`ouvrir()`) ; un ensemble de valeurs et de fonctions rangées sous un nom (`Chrono`) |
| **Test** / **scénario** | un programme qui vérifie que le code fait ce qu'on attend ; un **scénario** ouvre la page dans un vrai navigateur et clique comme un utilisateur |
| **Cliquet** | un contrôle dont le plafond ne peut que baisser : on a le droit d'améliorer, pas de faire pire (`build/cliquets-autorises.txt`, `build/noms-autorises.txt`) |
| **Nom de fichier sûr** | un nom sans les caractères que Windows refuse (`\ / : * ? " < > |`) ni caractères de contrôle, jamais vide, sans espaces de bord : `nomDeFichierSur(nom, secours)` dans `coeur/noms-de-fichiers.js`, la seule règle pour tout fichier que Glacis écrit ou propose |
| **Conversion des noms** | au chargement, Glacis relit une donnée écrite avec les anciens noms courts de ses propriétés (`{ c: … }`) et la rend avec les noms entiers (`{ couleur: … }`), après une copie de sauvegarde des fichiers du dossier (`coeur/conversion-noms.js`, `reference/DONNEES.md` § 5 bis) |
| **Forme** (table des noms) | une sorte d'objet enregistré (un trait d'encre, un métier, un élément de fiche) : ses anciens noms courts, ses noms entiers, et où on la trouve dans les fichiers (`coeur/noms-des-formats.js`) |
| **Garde** (garde-fou) | un contrôle qui refuse une opération dangereuse (publier hors de la bonne branche, construire avec une couche de plus) |
| **Garde avant commit** (« hook » de Git) | un petit programme que Git lance tout seul avant chaque commit : ici `.githooks/pre-commit`, qui lance `build/verifier.py` et refuse le commit si quelque chose ne va pas ; activé une fois par `python3 build/verifier.py --installer-garde` |
| **Abréviation** | un mot raccourci (`txt`, `nb`, `btn`) : refusée au début d'un nom nouveau, la liste et le mot entier à écrire sont dans `build/abreviations.txt` ; seule exception, la classe CSS `btn` (« bouton »), admise dans le HTML et les styles parce que tout le web l'emploie (décision du 4 décembre 2026) |
| **Condition en une ligne** (`? :`) | `a ? b : c` se lit « si a, alors b, sinon c ». Deux de ces conditions l'une dans l'autre se lisent mal : le cliquet `condition-imbriquee` les compte ; on écrit plutôt un `if` ou une petite fonction nommée |
| **Embranchement** | un endroit où le code peut prendre deux chemins : un `if`, un `? :`, une boucle, un `catch`, un `case`, un `&&` ou un `||`. Une fonction de 15 embranchements ou plus demande trop de chemins à suivre de tête (cliquet `fonction-ramifiee`) |
| **Échapper** un texte | le rendre sans danger avant de le poser dans du HTML : `esc("<b>")` donne `&lt;b&gt;`, qui s'affiche tel quel au lieu de devenir du gras. Un titre, un prénom ou une note tapés par l'enseignant passent toujours par `esc()` (cliquet `texte-non-echappe`), ou sont posés dans un gabarit ``html`…` `` qui les échappe seul |
| **`grep`** | chercher un texte dans des fichiers : `grep -rn "Chrono.ouvrir" src` (`-r` dans tout le dossier, `-n` avec les numéros de ligne) |
| **pip**, **LTS** | le gestionnaire d'outils de Python (`python3 -m pip install …`) ; « Long Term Support », la version de Node.js suivie longtemps, celle à installer |
| **Indentation** | les espaces en début de ligne, qui montrent ce qui est à l'intérieur de quoi ; Prettier les règle (deux espaces par niveau) |
| **Node.js**, **npm** | le moteur qui fait tourner les outils écrits en JavaScript hors du navigateur (`node fichier.mjs` ; `.mjs` est un fichier JavaScript en modules) ; son gestionnaire d'outils (`npm ci` les installe) |
| **esbuild** | l'outil qui assemble les modules en une seule page |
| **Prettier**, **ruff format** | les outils qui mettent en forme le code (JavaScript et CSS ; Python) toujours de la même façon |
| **ESLint** | l'outil qui relit le JavaScript et signale un nom inconnu, une variable jamais lue… |
| **Playwright**, **Chromium** | l'outil qui pilote un navigateur pour les scénarios ; le navigateur libre sur lequel Chrome et Edge sont bâtis |
| **Console** | la fenêtre des développeurs du navigateur (touche F12, ou ⌥ ⌘ I sur Mac) : messages et erreurs de la page |
| **Pile d'appels** (*stack*) | la liste des fonctions en cours au moment d'une erreur, la plus récente d'abord ; elle donne la ligne en cause (`build/trouver-module.py`) |
| **Types** | la vérification par TypeScript du JavaScript de `src/` : chaque fonction dit en commentaire (**JSDoc** : `@param {string} nom`, `@returns {number}`) ce qu'elle reçoit et rend, et TypeScript vérifie que le code le respecte, sans rien fabriquer ; **mode strict** : le réglage le plus exigeant (une valeur peut-elle être `null` ? chaque paramètre a-t-il un type ?), celui de tous les modules |
| **Type vague** | un type qui veut dire « n'importe quoi » : `*`, `any`, `Function`, `Object`. TypeScript ne vérifie plus rien sur une telle valeur. Le cliquet `type-vague` les compte, fichier par fichier (`build/typage-vague.txt`), et ce nombre ne fait que baisser |

### Le web et l'application

| Mot | Sens |
|---|---|
| **HTML**, **CSS**, **JavaScript** | la structure d'une page, son apparence, son comportement |
| **JSON** | un format de texte pour ranger des données (`{"nom": "Alice"}`) ; les fichiers du dossier de la classe en sont |
| **Classe CSS**, **identifiant** (`id`), **attribut `data-`** | les trois façons de nommer un morceau de page pour que le style et le JavaScript le retrouvent : `class="carte"` (plusieurs éléments peuvent la porter), `id="menu"` (un seul élément), `data-ordre="3"` (une valeur posée sur l'élément, lue en JavaScript par `element.dataset.ordre`). Leurs noms s'écrivent entiers comme ceux du code ; les noms courts sont comptés par `build/noms.mjs` (`nom-html-court`), sauf les mots de `build/noms-html-admis.txt` |
| **File System Access** | ce qui permet à Chrome et Edge de lire et d'écrire dans un dossier choisi ; Safari et Firefox ne l'ont pas |
| **IndexedDB**, **stockage du navigateur** | de petits rangements propres à chaque navigateur et à chaque poste ; Glacis y garde le dossier retenu et une copie de secours |
| **Tauri**, **Rust**, **WebView2** | la coquille de l'application Windows ; le langage de cette coquille ; le moteur de Windows qui y affiche la page |
| **Empreinte** (SHA-256) | un résumé de 64 chiffres hexadécimaux calculé à partir d'un contenu : le moindre changement donne une autre empreinte ; sert à vérifier un fichier téléchargé ou une sauvegarde, et à garder le code de protection sans le garder en clair (`coeur/empreinte.js`) |
| **Numéro de format** / **migration** | le numéro écrit dans `reglages/format.json` dit sous quelle forme sont rangées les données du dossier ; une migration fait passer un dossier d'un numéro au suivant, après une copie restaurable ; une version de Glacis qui trouve un numéro plus grand que le sien ouvre le dossier en **lecture seule** (`coeur/format-dossier.js`) |
| **Signature** (Ed25519, Minisign) | une marque calculée avec une clé secrète, que tout le monde peut vérifier : elle prouve qu'une mise à jour vient bien de l'auteur |
| **Sceau** (d'une version) | la fiche signée `sceau.json` d'une Release : l'empreinte de chaque fichier publié, contrôlée avant toute reprise de cette version (`site/outils/sceau.py`) |
| **Clé secrète** / **secret** | ce qui sert à signer ; elle ne vit que dans les réglages secrets de GitHub, jamais dans un dépôt |
| **Cloudflare Pages** | le service qui sert le site `glacis-classe.fr` |
| **Dégel** | du 21 novembre au 9 décembre 2026, le site était gelé ; gel levé le 9 décembre 2026 |
| **Gabarit** (*template literal*) | un texte entre accents graves (`` ` ``) où `${…}` insère le résultat d'un calcul : une phrase à trous, comme une fiche photocopiée où l'on écrit le prénom ; le code s'en sert pour fabriquer du HTML. Exemple : `src/coeur/journal-erreurs.js`, ligne 115 : `` `<button class="btn" id="journalCopier">${svg("dupliquer", "ic icT")}Copier le journal</button>` `` |
| **Classe CSS** | une étiquette collée à un élément HTML (`class="assistantApprendre"`) pour lui donner un style ; plusieurs éléments peuvent la porter, comme tous les élèves du « groupe bleu ». Dans la feuille de style, elle s'écrit avec un point : `.assistantApprendre` (`src/accompagnement/assistant.css`) |
| **Identifiant** (`id`) | un nom **unique** donné à un seul élément de la page, comme le prénom d'un élève : `id="assistantDemonstrationBouton"` (`src/accompagnement/assistant.js`, bouton « Classe de démonstration »). Dans le code, on le retrouve avec un dièse : `#assistantDemonstrationBouton` |
| **Sélecteur** | la façon d'écrire « je parle de tel élément » : `#assistantDemonstrationBouton` (celui qui a cet identifiant), `.btn` (tous ceux qui ont cette classe), `.assistantOnglets > .btn` (les boutons directement dans la barre d'onglets, `src/accompagnement/assistant.css`) |
| **`querySelector`** | demande à la page « donne-moi le premier élément qui correspond à ce sélecteur » : `zone.querySelector("#journalCopier")` (`src/coeur/journal-erreurs.js`) cherche le bouton Copier dans la zone ; `querySelectorAll` les rend tous. Le projet a un raccourci, `$` (voir *Noms courts du code*) |
| **Attribut `data-`** et **`dataset`** | une note libre qu'on accroche à un élément HTML, dont le nom commence par `data-` : `data-as-onglet="apprendre"` (`src/accompagnement/assistant.js`, ligne 286). Le code la relit par `dataset` en écrivant le nom sans tiret ni majuscule collée : `bouton.dataset.asOnglet` (ligne 312) |
| **Événement** et **`onclick`** | quelque chose qui arrive sur la page (un clic, une touche) ; on dit à l'avance quoi faire quand il arrive. `$("#assistantReplier", volet).onclick = () => this.fermer();` : « quand on clique sur ce bouton, ferme le volet » (`src/accompagnement/assistant.js`). `addEventListener("click", …)` fait la même chose et permet d'en prévoir plusieurs |
| **`this`** (dans un objet) | « l'objet dont je fais partie » : dans `JournalErreurs`, `this.cle` est la propriété `cle` de ce même objet (`src/coeur/journal-erreurs.js`, lignes 17 et 22). Sorti de l'objet, `this` ne veut plus rien dire : c'est la source de bien des erreurs |
| **Fonction fléchée** (`=>`) | une fonction écrite en raccourci : `erreur => erreur.d > dejaVu.d` se lit « pour chaque erreur, rends vrai si sa date dépasse celle-ci » (`src/coeur/journal-erreurs.js`, ligne 76). Dans une fonction fléchée, `this` garde le sens qu'il avait autour |
| **Promesse** (*Promise*) | un « bon à retirer » : le résultat n'est pas prêt, on reçoit une promesse qui sera tenue (ou refusée) plus tard. `Dialogues.ouvrir` rend une promesse qui sera tenue quand l'élève ou l'enseignant a répondu (`src/coeur/dialogues.js`, ligne 15) |
| **`async`** / **`await`** | `async` devant une fonction dit « elle attend des choses » ; `await` devant un appel dit « attends que la promesse soit tenue avant de passer à la ligne suivante » : `const { url, contenu } = await this.lireFiche();` (`src/coeur/mises-a-jour.js`, ligne 210). Sans `await`, on ne reçoit que la promesse |
| **Déstructuration** | sortir plusieurs éléments d'un coup d'un objet : `const { url, contenu } = await this.lireFiche();` crée `url` et `contenu` à partir de ce que rend la fonction (`src/coeur/mises-a-jour.js`, ligne 210) ; dans `saisir({ titre, aide = "" })` (`src/coeur/dialogues.js`, ligne 44), elle sert à nommer les réglages d'un appel, avec une valeur par défaut |

## Noms courts du code

Les noms les plus employés qui ne disent pas tout seuls ce qu'ils font. Leur description complète est au-dessus de leur
déclaration, dans le module indiqué.

| Nom | Module | Ce que c'est |
|---|---|---|
| `$` | `coeur/page.js` | le premier élément de la page qui répond à un sélecteur CSS (`$("#vueDesTableaux")`) |
| `elementExige` | `coeur/page.js` | comme `$`, pour un élément qui doit être là (on s'en sert tout de suite) : s'il manque, l'erreur donne le sélecteur. Quand l'absence est possible, garder `$` et tester sa réponse |
| `esc` | `coeur/page.js` | un texte rendu sans danger pour du HTML (`&`, `<`, `>`, `"` échappés) |
| `html` | `coeur/page.js` | un gabarit qui échappe seul chaque valeur insérée (``html`<b>${titre}</b>` ``) ; `html.brut(…)` pose tel quel un HTML écrit dans le code |
| `PointXY`, `DossierDeLaClasse`, `EvenementSur`… | `coeur/types-communs.d.ts` | les **types communs** : les formes que tous les dossiers emploient (point, rectangle, dossier et fichiers de la classe, évènement sur une cible, accroches, préférences relues), écrites une fois et lues partout sans import ; lequel prendre : `REGLES_DU_CODE.md` § 7 |
| `ElementAtelier`, `ElementDeSorte<"tableau">` | `atelier/types-atelier.d.ts` | un **élément posé sur une fiche** de l'Atelier : une forme par sorte (texte, tableau, horloge…), avec ses seuls réglages ; après `if (e.type === "tableau")`, TypeScript connaît ses lignes et ses cases ; lues partout sans import |
| `MorceauHtml` | `coeur/morceau-html.d.ts` | le type de ce que rendent ``html`…` `` et `html.brut` : un texte de HTML « tamponné » (sûr), seul accepté par `innerHTML`, `insertAdjacentHTML` et `el()` (contrôle « HTML tamponné » de `build/typage.mjs`) ; un texte ordinaire n'en est pas un |
| `el` | `coeur/page.js` | crée un élément de la page (``el("div", {class: "carte"}, html`texte`)``) |
| `svg` | `coeur/icones.js` | le dessin d'un pictogramme, par son nom (`svg("eleves")`) |
| `toast` | `coeur/messages.js` | un message bref en bas de l'écran |
| `vue` | `coeur/vues.js` | l'écran affiché (`"journee"`, `"tab"`, `"rit"`, `"prep"`…) |
| `plage` | `coeur/temps.js` | la plage horaire d'une activité : « 9 h 00 – 9 h 40 » |
| `jour` | `eleves/eleves-et-appel.js` | le fichier du jour (`suivi/AAAA-MM-JJ.json`), avec ses absents |
| `PREFIXE_DES_CLES`, `DOSSIER_NOM` | `coeur/edition.js` | le préfixe des clés du navigateur (`glacis`, `glremp` pour le remplaçant) ; le nom du dossier dans les textes |
| `EDITION`, `DEMO` | `coeur/edition.js` | l'édition de la page (`"classe"` ou `"remplacant"`) ; vrai dans la classe de démonstration |
| `A4` | `documents/fiche-a4.js` | les outils communs aux fiches A4 de Préparer |
| `alea`, `choix` | `rituels/rituels.js` | un entier au hasard entre deux bornes ; un élément au hasard d'une liste |
| `Pdf`, `Zip` | `documents/documents.js`, `coeur/zip.js` | le lecteur de PDF ; la fabrication d'un fichier zip (un `.docx`, un `.xlsx` en sont) |
| `son` | `coeur/son-et-ecran.js` | joue des notes |
