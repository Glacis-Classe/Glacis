# Données et formats de fichiers

**En bref.** Les données de la classe ne vivent **que** dans le dossier « Glacis » choisi par l'enseignant (par exemple synchronisé par Nuage, ou sur une clé USB) : des fichiers **JSON lisibles**, plus les Word, Excel, PDF et images qu'il y range.
Le navigateur ne garde que les **réglages de ce poste** et, temporairement, ce qui n'a pas encore pu être écrit dans le
dossier. Le dépôt et les fichiers HTML diffusés ne contiennent **aucune** donnée de classe. Tous ces formats sont
**déjà utilisés** dans de vraies classes : on les fait évoluer **sans casser la lecture des anciens**.

---

## 1. Où vit quoi

| Lieu | Contenu | Remarques |
|---|---|---|
| **Dossier « Glacis »** (File System Access API, ou chemin retenu par l'application Windows) | tout ce qui concerne la classe (§ 2) | sous-dossiers créés au branchement : `reglages`, `calendrier`, `cahier-journal`, `suivi`, `rapports`, `documents`, `sauvegardes` (`SOUS_DOSSIERS`) |
| **`localStorage`** du navigateur | réglages de l'appareil, mémoire de ce poste (§ 4) ; copies `glacis:<clé>` **sans dossier relié ou en attente d'écriture** | effacées clé par clé après écriture réussie dans le dossier (`Store.purgerNavigateur`) |
| **IndexedDB** `glacis` (magasin `kv`) | poignée du dossier choisi (`dossier`), grosses données (`store:themes`, `store:sons`, `store:atelier`), fiche en cours de l'Atelier (`atelier:brouillon`), images des outils personnels, notice du remplaçant en attente du dossier | § 4 |
| **`config/classe.local.json`** (ignoré par Git) | prénoms intégrés à la construction, pour une installation sans dossier | facultatif ; par défaut `config/classe.exemple.json`, vide |
| **Profil de l'application Windows** | chemin du dossier (`%APPDATA%\fr.glacis-classe.glacis\dossier-glacis.txt`), stockage WebView2 du poste (`%LOCALAPPDATA%\fr.glacis-classe.glacis`) | [`../APPLICATION_WINDOWS.md`](../APPLICATION_WINDOWS.md) |
| **Édition Remplaçant** (la même page depuis le 12 novembre 2026, `coeur/edition.js`) | dossier choisi par le remplaçant (« Données » dans les textes) ; préfixe navigateur `glremp` au lieu de `glacis` (`PREFIXE_DES_CLES`) ; choix de l'édition retenu par page : `gl-edition:<chemin>` | aucune donnée de la classe titulaire |
| **Classe de démonstration** (12 novembre 2026, `accompagnement/demonstration.js`) | dossier **en mémoire** (`DossierMemoire`), rempli à chaque ouverture depuis le paquet `paquet-classe-de-demonstration` (une classe fictive complète, rangée au même format que ce document décrit : [`classe-de-demonstration/`](../../classe-de-demonstration/LISEZ-MOI.md)) ; préfixe navigateur `gldemo` ; base IndexedDB `gldemo` | rien n'est gardé : tout disparaît avec le cadre |
| **Version en ligne** (5 décembre 2026, `coeur/en-ligne.js`, `python3 build/construire.py --en-ligne`) | la classe de démonstration, ouverte seule sur le site : mêmes données fictives, même préfixe `gldemo` ; construite sans `config/classe.local.json` | aucun fichier de l'ordinateur n'entre ; rien n'est gardé |

## 2. Le dossier « Glacis »

### 2.1 Fichiers gérés par `Store` (une clé = un fichier)

Déclarés par `declarerDonnee(clé, chemin, défaut)` en tête du module propriétaire (depuis le lot 4 de la
restructuration ; `prefs`, `eleves`, `edt`, `tirage` et `cantine` sont déclarés par `coeur/stockage.js`). Toutes les
données déclarées sont chargées au branchement du dossier (`CLES()`, `coeur/stockage.js`, déduite des déclarations), sauf
celles que leur module enregistre et relit lui-même (`Store.gerer` : `themes`) ; un fichier absent est créé avec la valeur
par défaut.

**Un seul propriétaire par fichier** (restructuration, lot 4 b ; `docs/REGLES_DU_CODE.md` § 2) : seul le module de la
colonne « Propriétaire » écrit le fichier (`Store.set`) ; les autres appellent l'une de ses fonctions
(`Metiers.enregistrer`, `EdtDonnees.enregistrerCj`, `Resultats.enregistrer`…) et ne modifient jamais ce qu'ils lisent.
Les préférences et les fichiers du jour sont partagés **par sections** (§ 2.1 bis). Contrôle : `build/donnees.mjs
--verifier` (dans `npm run verifier:code`), qui vérifie aussi les deux tableaux du § 2.1 bis.

| Clé `Store` | Fichier | Propriétaire | Contenu (champs principaux) |
|---|---|---|---|
| `prefs` | `reglages/preferences.json` | `coeur/preferences.js` (`Prefs.ecrire`, une section par module : § 2.1 bis) | **réglages de l'interface**, rangés par domaine : `theme`, `themeAuto` (figé à faux), `themeCollection`, `themesMasques`, `classe` (nom de la classe), `codeHash`, `tableau` (`type`, `lignes`, `maths`, `ops`…), `tableauPages`, `tableauxMasques`, `rituels` (dont `series` : `{calcul, fluence, nombre, date, flash, lecture, mot}`, chacun `{n, minuteur, questions: {niveau: [clés]}}` : nombre d'éléments, minuteur en secondes lancé avec chaque nouvelle série, questions choisies par niveau ; `lecture.duree` (secondes d'affichage, 0 : selon le palier), `mot.couleurs` (réglure ciel, herbe, terre, vrai par défaut), `mot.copie` (temps de copie en secondes) (15 novembre 2026, socle commun `RitSerie`) ; l'ancien `calcul : {n, minuteur}` de l'essai 5.2.44 est relu puis rangé dans `series.calcul`), `rituelSeances`, `numeration`, `raccourcis` (20 novembre 2026, touches choisies dans Réglages › Aide et raccourcis, `accompagnement/raccourcis.js` › `Raccourcis` : `{id: lettre}` où `id` est `journee`, `rituels`, `tableau`, `outils`, `tirage`, `preparer`, `resultats`, `reglages`, `documents`, `calendrier`, `minuteur`, `ecran` ou `projecteur`, et la lettre `A` à `Z`, ou `""` pour aucune touche ; seules les touches changées y sont, absent : touches d'origine), `minuteur`, `horloge`, `chrono`, `thermo`, `conversion`, `droite` (`{debut, pas, graduations, nombres, mode}` ; `graduations` s'écrivait `nb` avant le 4 décembre 2026, converti à la lecture : § 5 bis), `comparer` (`{premier, second, mode, max, signe, ecart}` : les deux nombres comparés ; `premier` et `second` s'écrivaient `a` et `b` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `fractions`, `monnaie`, `balance`, `multiplication` (`{n, tables, mode, baton, tablette}` : jusqu'à quelle table, tables choisies pour le Flash, mode de la fenêtre `table`, `baton` ou `tablette` ; `baton` = `{table}` (2 à 10) ; `tablette` = `{apparence, rangees, colonnes}` (apparence `chocolat`, `cubes`, `jetons` ou `quadrillage`, de 1 à 10 rangées et colonnes) ; `outils/table-multiplication.js`), `tabNombres`, `echecs` (ancien tableau Échecs, retiré le 11 novembre 2026 : gardé mais plus lu), `ecriture`, `syllabes`, `liens` (sites : `nom`, `url`, `barre` (menu « Sites »), `ouverture` (« navigateur » : navigateur par défaut, choix des nouveaux sites depuis le 14 novembre 2026 ; « ici » ; « fenetre » ; absent : ancien `fenetre` vrai ou faux), `micro`, `papier`, `icone`, `couleur`, `lettres` ; aucun site ajouté d'office depuis le 18 novembre 2026 ; `liensV` = 2 : l'ancien site imposé, ajouté quand `liensV` valait 1, a été retiré une fois par `nettoyerLiens`), `outilsMasques`, `projecteur` (`{forme, largeur, hauteur, obscurite}` : forme `rond` ou `rectangle`, taille en pixels de 80 à 900, obscurité `leger`, `moyen` ou `noir` ; `outils/projecteur.js`), `applis` (`base`, `dossiers`, `masquees` : panneau Applis de l'application Windows), `dock` (`epingles` : clés des outils, applis, fonctions, sites (« s:adresse ») et documents (« e:chemin » depuis `documents`) gardés dans le dock de navigation, `coeur/lanceur.js` ; absent : Élèves, Préparer, Résultats ; `atelier` : 1 quand l'Atelier a déjà rejoint les épinglés (20 novembre 2026), retiré ensuite il le reste), `groupes`, `profils` (cours double), `prep`, `preparerMasques`, `preparerBilanOuvert`, `edtDecaler` (« Décaler la suite » de la grille, vrai par défaut), `edtEcart`, `boiteOutils` (`{gardee}` : la boîte à outils reste ouverte quand on y prend un outil ; `outils/outils.js`), `edtChrono` (calque de chronobiologie de Préparer, faux par défaut ; `preparer/edt-chrono.js`) (écart aux horaires officiels affiché sous la grille, faux par défaut : décision D4), `transition` (`{actif, minutes, son, delai}` : fin d'activité annoncée sur l'Accueil, `actif` faux par défaut ; `delai` : minutes au-delà du temps prévu avant de proposer la validation de l'activité, 5 par défaut), `accueil` (`{version:1, widgets:[{type, x, y, taille}]}` (`type` s'écrivait `t` avant le 4 décembre 2026, converti à la lecture : § 5 bis) : disposition de l'Accueil à widgets, 5.2.11 ; `type` parmi `maintenant`, `ensuite`, `journee`, `horloge`, `date`, `raccourcis`, `postit`, `minuteur`, `tirage`, `metiers`, `rappels`, `nombre`, `calcul`, `devoirs`, `jaifini`, `agenda`, `mot`, `phrase`, `cejour`, `carte`, `oeuvre` (`mot` et `phrase` n'ont aucune donnée propre : ils lisent et écrivent `rituel` du jour) ; `x`, `y` : colonne et ligne de 1 à 4 ; `taille` : `petit`, `moyen` ou `grand` selon le widget ; absente = disposition de départ (« Disposition de départ » ne retire que `widgets`) ; `postit` = `{texte, couleur, migre}` (couleur `jaune`, `rose`, `bleu` ou `vert`), le texte de l'ancien widget Post-it, devenu une note des Rappels au premier affichage du widget Notes (`migre` : l'identifiant de cette note ; 14 novembre 2026), `notes` = `{ids:[…]}`, les notes des Rappels posées sur le widget Notes, dans l'ordre (six au plus) ; `devoirs` = `{"AAAA-MM-JJ": texte}` (une ligne par devoir, par jour de classe, élagués après soixante jours) ; `jaifini` = texte de la liste « J'ai fini » (absent = liste de départ) ; `culture` = `{jour:"AAAA-MM-JJ", decalages:{cejour, carte, oeuvre}}` (`decalages` s'écrivait `d` avant le 4 décembre 2026, converti à la lecture : § 5 bis), les décalages « Autre » des widgets Culture pour ce jour seulement (un autre jour : choix du jour sans décalage) ; `cejour` = `{"MM-JJ": texte}`, le fait écrit par l'enseignant pour une date (« 1907 : … » donne l'année ; 600 caractères au plus) ; `oeuvresImages` = `{idŒuvre: "documents/accueil/oeuvres/<id>.<ext>"}`, l'image associée par l'enseignant à une œuvre ; une entrée inconnue, une taille non permise ou un chevauchement sont corrigés à la lecture), `modeleEcriture`, `modelesEcritureSauves`, `motifsSansSante` (vrai quand les motifs « Maladie » et « Rendez-vous médical » de tous les jours de ce dossier sont devenus « Motif donné », `eleves/motifs-medicaux-retires.js`, 28 décembre 2026), `rappelsVolume`, `rappelsOnglet`, `docZoom`, `dockEpingle`, `projectionContrastee`, `infosRemplacant`, `maj` (`auto`, `essais` (versions d'essai proposées seulement si vrai, case de Réglages › Mises à jour, 19 novembre 2026), `adresse`, `derniere` (l'heure de la dernière recherche, en millisecondes : `Date.now()`), `annoncee` ; l'ancien `canal` est ignoré), `derniereSauvegarde`, `sauvegardeDocuments` (case « Inclure les documents » des sauvegardes, faux par défaut, 13 décembre 2026) |
| `eleves` | `reglages/eleves.json` | `eleves/classe.js` (`Classe.enregistrer`, `Classe.modifier`) | `liste` (prénoms dans l'ordre de l'appel), `horsTirage`, `niveaux` (`["CP"]`, `["CP","CE1"]`…), `niveau` (`{prénom: "CE1"}`), `dates` (`{prénom: {entree, sortie}}`), `anciens` (élèves partis), `oublies` (prénoms encore écrits dans des données mais laissés de côté : ils ne sont plus proposés à rattacher, et s'effacent depuis « Prénoms laissés de côté », même s'il ne reste d'eux que ce prénom) |
| `tirage` | `reglages/tirage.json` | `eleves/tirage.js` | `passes` (déjà tirés dans le tour), `nombre` |
| `cantine` | `reglages/cantine.json` | `eleves/cantine.js` | `habitudes` (`{lundi: [prénoms]}`), `inscriptions` (`{"AAAA-MM-JJ": [prénoms]}`) |
| `ordreDesPrenoms` | `reglages/ordre-des-prenoms.json` | `eleves/ordre-des-prenoms.js` (`OrdreDesPrenoms.enregistrer`) | une section par fonctionnalité (`appel`, `cantine`, `tirage`, `groupes`, `metiers`, `resultats`, `fluence`, `minute`), écrite au premier choix : `{choix, liste, disposition}` ; `choix` : `reglages` (la liste « Élèves de la classe »), `alphabetique` ou `defini` (« Mon ordre ») ; `disposition` : `lignes` ou `colonnes` ; `liste` : « Mon ordre », gardé même quand un autre choix est coché. Un prénom ajouté à la classe vient à la fin ; celui d'un ancien élève garde sa place sans se montrer. Une section absente ou abîmée vaut `reglages` et `lignes`. Cet ordre ne change que l'affichage : `reglages/eleves.json` n'est jamais réécrit |
| `edt` | `reglages/emploi-du-temps.json` | `journee/edt-modele.js` (écrit par `EdtDonnees.ecrireEdt` ; défaut de l'édition Remplaçant : `EdtDonnees.enregistrerEdt`) | semaine type : `version`, `jours` (`{lundi: [créneau]}`), `variantes` : les **périodes particulières** (`[{id, nom, du, au, jour, portee, creneaux}]` ; `jour` : `"lundi"`… ou `"tous"` ; `portee` : `"creneaux"` (ses activités remplacent celles qu'elles chevauchent) ou `"journee"` ; créées dans Préparer › Emploi du temps ou lues dans la feuille « Variantes »), `types`, `source` (`"xlsx"` si l'emploi du temps est venu d'un fichier Excel), `importe` (`{fichier, quand, format}` : dernier import, `format` `"liste"` (modèle) ou `"grille"`), `exporte` (date du dernier export), `fichier` (`nom`, `modif`, `taille` du fichier du dossier lors du dernier import ou export : un fichier modifié depuis n'est remplacé par l'export qu'après accord), `alertes` (lignes à vérifier du dernier import), `cibles` (`{niveau: {domaine: minutes}}` : cibles horaires modifiées ; absentes, ce sont les horaires officiels du niveau ; domaines `fr`, `ma`, `lv`, `eps`, `art`, `qlm` ou `sci` et `hge` selon la grille), `alternance` (`{actif, debut}` : semaines A et B, désactivées par défaut ; `debut` = première semaine A, par défaut la rentrée). `cibles` et `alternance` sont gardées par un import Excel. Les clés `lu`, `modifApp`, `fichierEcarte` des versions 5.2.0 à 5.2.6 (relecture automatique) ne sont plus écrites |
| `metiers` | `reglages/metiers.json` | `eleves/metiers.js` (`Metiers.enregistrer`) | `postes` (`[{id, nom, nb, icone}]` ; `icone` est un pictogramme ou, pour une image, `metier-<id>`), `exclus` (élèves sans métier), `semaines` (`{"AAAA-MM-JJ" (lundi): {poste: [prénoms]}}`) |
| `rappels` | `reglages/rappels.json` | `entete/rappels.js` (`Rappels.sauver` ; les notes, `entete/notes.js`, y passent) | `liste` des alarmes et notes (heure, jours, son, texte ou liste, couleur, épingle, archive, rappel visuel) |
| `sons` | `reglages/sons.json` | `entete/rappels.js` | `liste` des sons importés (gros : aussi en IndexedDB) |
| `themes` | `reglages/themes.json` (ancien) + `themes/<collection>.json` | `themes/themes-importes.js` (`Themes.enregistrer` ; les fichiers par collection : `themes/themes-dossier.js`) | `packs` (`{id: collection}`) ; enregistré par `Store.gerer` : **un fichier par collection** dans `themes/` ; une collection changée sans le dossier y entre à son retour (`glacis-themes-a-ranger`, § 4) ; tout ce qui entre est contrôlé (`Themes.recevoir`), l'ancien fichier et la copie du navigateur aussi |
| `cj` | `cahier-journal/journees.json` | `journee/edt-modele.js` (plans écrits par `EdtDonnees.ecrireCj` ; imports, bilans, archives par `EdtDonnees.enregistrerCj`) | `jours` (`{"AAAA-MM-JJ": {plan: [créneau], source, maj}}` : journées préparées), `imports` (`{fichier: date}`), `lectures` (`{fichier: {contenu: "SHA-256 du fichier", jours: {"AAAA-MM-JJ": ["id\|niveau\|empreintes"]}, ignorees: ["empreinte"], ecritParGlacis: true}}` : ce que chaque cahier Word disait à sa dernière lecture, une ligne par activité et une empreinte par colonne, plus une pour ce qui était joint à l'activité, sans aucun texte ; `ignorees` : les colonnes et les lignes non lues, déjà signalées ; `ecritParGlacis` : ce cahier vient de Glacis, un autre n'en est la suite que s'il en est une copie ; absent, le cahier est relu une fois sans rien en reprendre), `aDire` (ce qu'une lecture faite pendant un remplacement dira à l'enseignant à son retour ; effacé une fois dit), `bilans` (`{"AAAA-MM-JJ" (lundi): "bilan écrit de la semaine"}`, saisi dans le rapport de la semaine), `archives` (`{"AAAA-MM-JJ": date}`) |
| `cal` | `calendrier/calendrier-AAAA-AAAA.json` (un fichier par année scolaire, choisie selon la date depuis le 12 novembre 2026 : `2026-2027`, `2027-2028`) | `calendrier/calendrier.js` | `version`, `annee`, `zone`, `debut`, `fin`, `joursClasse` (`[1,2,4,5]`), `vacances`, `feries`, `types` (étiquettes), `jours` (`{"AAAA-MM-JJ": {ecole (exception au calendrier officiel), coche, types, note…}}`) |
| `fluence` | `suivi/fluence.json` | `tableaux/fluence.js` (`Fluence.ajouterMesure`) | `mesures` : une par lecture chronométrée, `{id, date, eleve, niveau, texte, premier, mots, erreurs, secondes, mclm, prepare, unite?}` ; `unite: "syllabes"` pour le comptage du syllabaire (`mots` = syllabes lues, `mclm` = syllabes correctement lues par minute), absente pour un texte |
| `graphemes` | `reglages/graphemes-etudies.json` | `lecture/graphemes-etudies.js` (`GraphemesEtudies.ecrire`) | `coches` : graphèmes étudiés par la classe et règles de lecture cochées (`groupes`, `e-ferme`, `c-doux`) ; une seule liste pour la classe |
| `plans` | preparer/plans-de-classe.json | `preparer/plan-de-classe.js` | `plans`, `courant`, `voisins` ; `salle` : `{largeur, profondeur}` en centimètres, `meubles[].rotation` en degrés (écrits `l`, `p` et `r` avant le 4 décembre 2026, convertis à la lecture : § 5 bis) |
| `structure` | preparer/structure-ecole.json | `preparer/structure-ecole.js` | `scenarios`, `courant` |
| `fiches` | preparer/fiches-de-preparation.json | `preparer/fiches-preparation.js` | `fiches` : liste de `{id, titre, type (matière), seance, niveau, objectif, competence, materiel, phases:[{id, nom, duree (min), modalite, role, consigne}], aide, plus, bilan, cree, modifie}` ; `modalite` : « Collectif », « Individuel », « Binômes », « Groupes », « Ateliers » ou « Autonomie » (depuis le 25 décembre 2026 : l'enseignant n'est pas avec ce groupe, voir § 2.1 bis) ; une fiche est liée à une activité par une pièce jointe `{type:"fiche", id, nom}` dans `ressources` (jour préparé ou emploi du temps) |
| `atelier` | atelier/fiches.json | `atelier/atelier-fiches.js` | `fiches` : liste des fiches de l'Atelier, format au § 2.1 ter (gros : aussi en IndexedDB sans dossier) |
| `resultats` | `resultats/resultats.json` | `resultats/resultats.js` (`Resultats.enregistrer`) | `competences` (en vie affective, `seance` : le jour de la séance faite), `evals` (`{compétence: {élève: {code, date}}}`, codes `A`, `PA`, `NA`, `D`, `Abs` ; en maternelle, `observation: {date, texte}` s'ajoute à côté, avec un code vide s'il n'y a pas de note d'avant : une version qui ne connaît pas ce champ y voit une case vide et le garde ; écrits `v` et `d` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `note`, `niveaux`, `appr` (appréciations : `{période: {élève: {generale, disciplines, positionnements, rappel, decoupage}}}` ; la période est un numéro (`1`) dans le découpage choisi, un nom (`P1`, `T1`, `S1`) dans un autre, et `decoupage` en garde la lettre : une version d'avant ne connaît que les numéros, garde les autres sans les montrer et y suit un prénom changé ou effacé ; `resultats/decoupages.js` remet chacune à sa place à la lecture ; écrits `g`, `disc` et `pos` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `lsu` (découpage du livret : `nombrePeriodes`, absent tant que rien n'est enregistré : 2 pour une classe sans aucun résultat, avec `reglages.calquer`, sinon 5 ; tant que le dossier attendu n'est pas lu, rien n'est écrit et le découpage ne se change pas ; tant que ce fichier n'a été ni lu ni écrit dans le dossier, les semestres d'une classe neuve sont notés à côté, sans `nombrePeriodes`, par `semestresSupposes` (les identifiants de ses compétences) : un découpage qui arrive avec le dossier, un texte écrit hors d'un semestre ou une compétence venue d'ailleurs l'emporte ; une version d'avant, qui n'écrit pas la lettre des textes, peut en laisser un sous le même numéro d'un autre découpage si elle écrit pendant le changement ou le fait elle-même : rien n'est perdu ; écrit `nbPer` avant le 13 décembre 2026, converti à la lecture : § 5 bis ; jusqu'à la 6.1.1 s'y ajoutaient `ecole`, `uai`, `classe`, `idBe`, `direction`, `enseignant`, `eleves` avec INE et accompagnements, et `dates` : effacés après un avertissement par `resultats/informations-lsu-retirees.js`), `reglages` (notation : valeurs, seuils, sigles, libellés, couleurs, coefficients ; `langue` : la langue vivante de la classe, `anglais` si rien n'est choisi, une clé de `LANGUES` dans `resultats/propositions-amorces.js`), `suiviDuClasseur` (créé au premier classeur écrit, exporté ou importé ; ce qui n'y a pas la forme attendue est oublié ; `cle` : la clé des empreintes de la feuille « Suivi Glacis » ; `copies` : pour les cinq derniers exemplaires du classeur, `{marque, quand, reprises, refusees, colonnes}`, ce que Glacis y a déjà pris (`reprises`) ou refusé (`refusees`), case par case et dans l'ordre, en empreintes seulement ; `aVerifier` : les saisies d'Excel que Glacis n'a pas gardées telles quelles, `{eleve, lieu, excel, glacis, pourquoi, dansLaClasse, repere, empreinte, ancien, decoupage}` (`repere` : la case, sans le prénom ; `empreinte` : celle de la valeur). Elles suivent un prénom ou un libellé changé ; celles d'un ancien élève sont mises de côté (`ancien`), celles d'un élève effacé s'en vont) |
| `remplacement` | `suivi/remplacement.json` | `coeur/travail-remplacant.js` (`TravailRemplacant.ecrire`) | ce que le remplaçant a fait et que l'enseignant n'a pas encore revu : `jours` (`["AAAA-MM-JJ"]`), `programmes` (`{"AAAA-MM-JJ": {plan, source, maj}}` : les journées changées, affichées à la place de celles de `cj` jusqu'au choix de l'enseignant), `relais` (`{texte, jour}` : le mot pour le prochain remplaçant) |
| `jour:AAAA-MM-JJ` | `suivi/AAAA-MM-JJ.json` | `eleves/eleves-et-appel.js` (`ecrireJour`, une section par module : § 2.1 bis) | **un fichier par jour** : `date`, `absents` (demi-journée en cours), `appel` (`{matin: {absents, valide}, apm, motifs, retards}`), `cantine` (`{liste, valide, maj}`), `deroule` (`{enCours, journal: [{id, i, titre, prevu, statut, note…}]}` ; `enCours` = l'activité en cours (écrit `cur` avant le 13 décembre 2026, converti à la lecture : § 5 bis), posée par les validations de l'enseignant : `{i, id, titre, depuis, ancre?, avant?}` ou `{fin:true, depuis}` (14 novembre 2026, `journee/deroule.js`) ; `enCoursParNiveau` et `niveau` d'une entrée : cours double, § 2.1 bis ; les anciens champs `i`, `debut`, `force` sont ignorés : `id` = identifiant du créneau ; une entrée sans `id`, écrite avant la 5.2, se retrouve par son rang et son titre, statuts `fait`, `partiel`, `revoir` (24 décembre 2026 : allée au bout, notion à reprendre ; une version plus ancienne la lit comme non cochée, sans l'effacer), `nonfait`, `passe` : `journee/statuts-du-bilan.js`), `remplacements` (remplaçants des métiers), `groupes` (groupes du jour), `rituel` (`{mot, phrase}` du jour), `remplacant` (journée tenue par un remplaçant), `messageRemplacant` |

**Créneau** (élément de `edt.jours.*`, `edt.variantes.*.creneaux`, `cj.jours.*.plan`) : `{id, debut:"08:30", fin:"08:45", titre, type, icone?, detail}`
(`icone` : le pictogramme **choisi à la main**, seul enregistré ; absent, il se calcule d'après le titre et la matière,
`journee/pictogramme-du-creneau.js`. Une icône devinée, enregistrée avant le 31 décembre 2026, vaut l'absence.)
et, selon les cas, `niveau` (cours double), `parallele` (activité en même temps), `variante`, `ressources`
(documents joints), `variantesParNiveau` (cours double : `{CE1: {titre, detail}}`, ce qui change pour chaque niveau ; `ress` et `niv` avant le 13 décembre 2026, convertis à la lecture : § 5 bis), `rituel` (rituel rattaché), `compte` (matière pour le volume horaire), `domaine` (« Questionner le monde » : `sci`, `hge` ou `moitie`, domaine des horaires officiels ; 20 novembre 2026), `lieu` et `intervenant` (textes libres, 40 caractères), `enseignant` (cours double ou triple, avec l'enseignant ou en autonomie : § 2.1 bis ; 6.2), pour un jour préparé (`cj.jours.*.plan`) `contenu` (« Séance du jour ») et `materiel` (« Matériel »), `enSemaineB` (`{titre, type, icone?, detail}` : contenu de la semaine B, lu seulement quand `edt.alternance.actif` ; `modifType` si la matière a été choisie à la main). Types : `rituel`, `francais`,
`maths`, `eps`, `anglais`, `musique`, `arts`, `qlm`, `emc`, `pause` (`TYPES_BASE` ; avec ceux du fichier Excel : `typesActivites()`). Une journée est **toujours rangée
dans l'ordre des heures** (`trierPlan`). `id` (« c » + 8 caractères) est unique dans la journée et suit le créneau quand il change
d'horaire ou de nom ; le bilan du jour s'y rattache (`entreeBilan`). Un créneau sans `id` en reçoit un à l'enregistrement : celui du
même créneau de la liste d'avant (relecture du fichier Excel, cahier journal Word), sinon un nouveau (`Creneaux.ids`) ; les données
enregistrées avant la 5.2 en reçoivent une fois (`assurerIdsCreneaux`). Une activité qui change de jour reçoit un nouvel `id`.

**En mode remplaçant**, `coeur/droits-acces.js` donne à chaque clé un droit (ouvert, passager, lecture, fermé), appliqué par
`Store` et par le dossier que voient les modules (`coeur/dossier-filtre.js`). **Une donnée nouvelle est fermée tant qu'elle
n'y est pas rangée** (`tests/logique/droits-acces.test.js` le rappelle).

### 2.1 bis Sections partagées : préférences et fichiers du jour

Deux fichiers rassemblent les données de plusieurs écrans. Chacune de leurs **sections** n'est écrite que par **un**
module, qui la nomme en clair : `Prefs.ecrire({ minuteur: … })` (`coeur/preferences.js`) et
`ecrireJour({ appel: …, absents: … }, jour)` (`eleves/eleves-et-appel.js`). Un autre écran qui veut changer une section
appelle une fonction de son module (`ritRegler`, `Widgets.ecrireAccueil`, `Deroule.enregistrer`, `ecrireNumeration`…).
Seule exception : `Prefs.retablir`, par lequel une visite guidée (`accompagnement/visites-guidees.js`) remet les
sections qu'elle a changées. (`Prefs.apprendre` n'écrit rien : la fenêtre reprend en mémoire le code qu'une autre fenêtre de
Glacis vient d'enregistrer.) Les deux tableaux ci-dessous sont comparés au code par `build/donnees.mjs --verifier`.

**Préférences** (`reglages/preferences.json`) :

| Section | Écrite par |
|---|---|
| `accueil` | `journee/widgets.js` |
| `actions` | `coeur/actions.js` |
| `applis` | `applis/applis-panneau.js` |
| `assistant` | `accompagnement/assistant.js` |
| `balance` | `outils/balance.js` |
| `boiteOutils` | `outils/outils.js` |
| `chrono` | `outils/chronometre.js` |
| `classe` | `journee/configuration-classe.js` |
| `codeHash` | `coeur/code-protection.js` |
| `comparer` | `outils/comparer-nombres.js` |
| `conversion` | `outils/conversion.js` |
| `derniereSauvegarde` | `coeur/sauvegardes.js` |
| `sauvegardeDocuments` | `coeur/sauvegardes.js` |
| `docZoom` | `documents/visionneuse-lecteur.js` |
| `dock` | `coeur/lanceur.js` |
| `dockEpingle` | `tableaux/actions-dock.js` |
| `droite` | `outils/droite-graduee.js` |
| `ecriture` | `coeur/ecriture-cursive.js` |
| `edtChrono` | `preparer/edt-chrono.js` |
| `edtDecaler` | `preparer/edt-grille-panneau-actions.js` |
| `edtEcart` | `preparer/edt-horaires.js` |
| `fractions` | `outils/fractions.js` |
| `groupes` | `eleves/panneau-eleves.js` |
| `horloge` | `outils/horloge.js` |
| `infosRemplacant` | `remplacant/reglages-remplacant.js` |
| `liens` | `coeur/liens-barre.js` |
| `liensV` | `coeur/liens-barre.js` |
| `maj` | `coeur/mises-a-jour.js` |
| `manipuler` | `outils/manipuler.js` |
| `minuteur` | `outils/minuteur.js` |
| `modeleEcriture` | `preparer/modeles-ecriture.js` |
| `modelesEcritureSauves` | `preparer/modeles-ecriture.js` |
| `monnaie` | `outils/monnaie.js` |
| `motifsADire` | `eleves/motifs-medicaux-retires.js` |
| `motifsSansSante` | `eleves/motifs-medicaux-retires.js` |
| `multiplication` | `outils/table-multiplication.js` |
| `notice` | `remplacant/notice-rangee.js` |
| `numeration` | `tableaux/tableaux.js` |
| `outilsMasques` | `outils/outils.js` |
| `outilsPerso` | `outils/outils-perso.js` |
| `prep` | `documents/fiche-a4.js` |
| `preparerBilanOuvert` | `preparer/preparer.js` |
| `preparerMasques` | `preparer/preparer.js` |
| `priseEnMain` | `accompagnement/prise-en-main.js` |
| `profils` | `rituels/profils-niveaux.js` |
| `projecteur` | `outils/projecteur.js` |
| `projectionContrastee` | `accompagnement/reglages.js` |
| `raccourcis` | `accompagnement/raccourcis.js` |
| `rappelsOnglet` | `entete/rappels.js` |
| `rappelsVolume` | `entete/rappels.js` |
| `reperesRemplacant` | `remplacant/reglages-remplacant.js` |
| `rituelSeances` | `rituels/seances.js` |
| `rituels` | `rituels/rituels.js` |
| `rituelsMasques` | `rituels/rituels.js` |
| `rituelsMasquesAvantRegroupement` | `rituels/rituels.js` |
| `syllabes` | `tableaux/lecture-corrections.js` |
| `tabNombres` | `outils/tableau-nombres.js` |
| `tableau` | `tableaux/tableaux.js` |
| `tableauPages` | `tableaux/pages-enregistrees.js` |
| `tableauxMasques` | `tableaux/tableaux.js` |
| `theme` | `themes/themes-de-base.js` |
| `themeAuto` | `themes/themes-de-base.js` |
| `themeCollection` | `themes/themes-importes.js` |
| `themesDossier` | `themes/themes-dossier.js` |
| `themesMasques` | `themes/themes-importes.js` |
| `thermo` | `outils/thermometre.js` |
| `transition` | `journee/edt-reglages.js` |
| `voletDAutonomie` | `journee/volet-d-autonomie.js` |

**Fichier du jour** (`suivi/AAAA-MM-JJ.json`) :

| Section | Écrite par |
|---|---|
| `absents` | `eleves/appel.js` |
| `appel` | `eleves/appel.js` |
| `cantine` | `eleves/cantine.js` |
| `consignes` | `journee/ecrire-les-consignes.js` |
| `deroule` | `journee/deroule.js` |
| `groupes` | `eleves/panneau-eleves.js` |
| `messageRemplacant` | `remplacant/message.js` |
| `remplacant` | `eleves/eleves-et-appel.js` |
| `remplacements` | `eleves/metiers.js` |
| `rituel` | `rituels/rituel-mot.js` |

`consignes` est rangée par identifiant d'activité, puis par niveau (`_` : toute la classe) ; avant la 6.2, par rang
d'activité, forme encore lue (`journee/consignes-du-jour.js`). `deroule.etapes` (6.2) garde les étapes cochées d'une séance :
rangs des étapes (0 : la première) par identifiant d'activité, suivi de `/CE1` quand la même activité prévoit un travail à part
pour ce niveau (`journee/etapes-cochees.js`) ; une version plus ancienne ne le lit pas et ne l'efface pas.

**Cours double ou triple (6.2)** : `deroule.enCours` est le pointeur de la classe et de son premier niveau, comme avant.
`deroule.enCoursParNiveau` (`{CE1: pointeur, CE2: pointeur}`, même forme que `enCours`, plus `seul: true` quand le niveau a
commencé une activité commune sans attendre) n'existe **que tant que les niveaux sont décalés** ; il disparaît quand ils se
retrouvent ou au premier geste de toute la classe. Dans `deroule.journal`, l'activité propre à un autre niveau que le premier a
une entrée sans rang (`i`), retrouvée par son `id` ; une activité que plusieurs niveaux font avec un travail à part a une entrée
par niveau (`niveau: "CE1"`) seulement tant que leurs statuts ou leurs notes diffèrent, sinon une seule, sans `niveau`. La suite
reportée pour un niveau s'écrit dans `variantesParNiveau` du créneau d'arrivée quand il y a un travail à part, sinon dans le
créneau. Une version plus ancienne suit la classe et le premier niveau ; elle n'efface pas le reste (`journee/pointeur.js`,
`journee/avance-par-niveau.js`, `journee/bilan-du-jour.js`).

**Avec l'enseignant ou en autonomie (6.2)** : un créneau de l'emploi du temps ou d'un jour préparé garde
`enseignant: {CP: [{avec: true, jusqua: 20}, {avec: false}], CE1: […]}` : par niveau, une suite de moments ; `jusqua` se compte
en minutes depuis le début du créneau, et le dernier moment n'en a pas (il va jusqu'au bout, même si la durée change). Rien
d'écrit : rien n'est réglé, rien n'est affiché. **Un jour préparé n'écrit que les niveaux qui diffèrent de l'emploi du temps** ;
les autres le suivent, même s'il change ensuite. L'ancien champ `avec` d'un créneau (`"tous"` ou un niveau, venu d'un fichier
Excel) se lit encore, comme un seul moment, et disparaît au premier réglage. Une étape peut le dire elle-même dans le texte de
la séance : « 2. Exercice (8 min, autonomie) ». `deroule.presences` (fichier du jour) garde ce qu'on change en classe pour une
étape, sous la même clé que `deroule.etapes` : `{"<id>/CE1": {"1": true}}`. Le plus précis l'emporte : le changement fait en
classe, puis le texte de l'étape, puis le jour préparé, puis l'emploi du temps. Une version plus ancienne ignore ces champs et
ne les efface pas du déroulé (`journee/presence-enseignant.js`, `journee/reglages-de-la-presence.js`,
`journee/presence-en-texte.js` pour Word et Excel).

### 2.1 ter Fiche de l'Atelier (fichier atelier/fiches.json, brouillon `atelier:brouillon`)

Une fiche est écrite par `atelier/atelier-fiches.js` (`Atelier.enregistrer`) et relue après contrôle (`Atelier.fichePropre` :
format connu, nombres et couleurs vérifiés, images en données intégrées seulement). La même fiche est gardée dans le
brouillon du navigateur (§ 4.2). Une fiche ouverte ici et complétée entre-temps sur un autre poste n'est pas effacée par
« Enregistrer » (`reunirLaFiche`, à partir de l'empreinte de la fiche à son ouverture, rangée avec le brouillon) : les deux
versions sont gardées, celle de l'autre poste juste après, sous un identifiant neuf et le nom « … (autre poste) ». Changée
d'un seul côté, ou des deux de la même façon : pas de double ; le nom et le rangement d'ici l'emportent s'ils ont été changés
ici, sinon ceux du dossier. Les deux postes ont enregistré dans la même minute, et la version d'ici est restée hors du
dossier (§ 3) : la fiche ouverte se dit « modifiée, à enregistrer », et « Enregistrer » garde les deux versions
(`Atelier.reprendreLeRepere`). Un brouillon sans empreinte se dit aussi « modifiée » : s'il diffère du dossier, les deux
versions sont gardées, celle du dossier sous le nom « … (autre version) ». Les noms écrits « ancien nom » ont été renommés le 4 décembre 2026 : Glacis convertit
les fiches écrites avant (§ 5 bis, formes de l'Atelier de `coeur/noms-des-formats.js`). Dimensions en millimètres.

| Propriété | Ancien nom | Contenu |
|---|---|---|
| `id` | | identifiant de la fiche (`f` + date en base 36), `null` tant qu'elle n'est pas dans « Mes fiches » |
| `nom` | | nom de la fiche |
| `format` | | `a5` ou `a4` |
| `grille` | | calage sur la grille (demi-carreau de 4 mm) |
| `niveau` | `niv` | niveau (GS à CM2), facultatif |
| `domaine` | `dom` | domaine de l'emploi du temps (`fr`, `ma`, `lv`, `eps`, `art`, `qlm`, `sci`, `hge`) ; absent : « À classer » |
| `sous` | | partie du domaine (`nombres`, `calcul`…, `AtelierBanque.PARTIES`), facultatif |
| `note` | | note pour l'enseignant (corrigé, mots à dicter), jamais imprimée |
| `modifiee` | `modif` | date ISO du dernier enregistrement (absente de la fiche en cours) |
| `pages` | | liste des pages : `{elements: [éléments]}` (`els` avant le 4 décembre 2026) |

**Élément** (`pages[].elements[]`) : `id` (`e` + numéro), `type`, `x`, `y`, `w`, `h`, puis les réglages de son type (valeurs
de départ : `Atelier.TYPES`, `atelier/atelier-geometrie.js` ; champs du volet : `Atelier.CHAMPS`, `atelier/atelier-reglages.js`).

| Type | Réglages |
|---|---|
| `texte`, `consigne` | `texte` (texte brut ; `t` avant le 4 décembre 2026), `taille` (taille en points ; `pt`), `interligne` (1,25 par défaut ; `lh`), `alignement` (absent = gauche, `centre`, `droite`, `justifie` ; `al`), `gras`, `italique`, `souligne` (`ital`, `soul`), `couleur` (`coul`), `police` (absente : écriture de lecture ; `cursive`, `capitales`), `num` (numéro de la consigne), `morceaux` (`m` ; morceaux mis en forme `[{texte, gras, italique, souligne, couleur, surlignage, taille, police}]`, autrefois `[{t, g, i, s, c, f, pt, p}]` ; lus seulement s'ils redonnent `texte`) |
| `icone` | `i` (nom de l'icône), `couleur` (`coul`), `attache` (identifiant de la consigne à laquelle elle est aimantée) |
| `seyes` | `pas` (2, 2,5 ou 3 mm), `style` (`pointille`, `clair`, `plein`), `vert` (lignes verticales), `lignes` (`[{texte, style}]`, autrefois `[{t, s}]` : texte modèle et style de chaque ligne) |
| `droite` | `de`, `jusqua` (premier et dernier nombre ; `a` avant le 4 décembre 2026), `pas` (décimal permis), `etiq` (nombres écrits : 1, 2, 5, 10, 0), `vides` (« 3 7 9 », décimales permises) |
| `tabnombres` | `de` (premier nombre), `lignes`, `vides` |
| `numeration` | `cols` (`du`, `cdu`, `mcdu`), `lignes`, `couleurs` |
| `balance` | `gauche`, `droite` (plateaux : « 8 + 5 » ; `g`, `d`), `etat` (`equilibre`, `gauche`, `droite`) |
| `figure` | `forme` (`carre`, `triangle`, `isocele`, `quelconque`, `losange`, `parallelogramme`, `trapeze`, `polygone`, `cercle`, `segment`), `n` (côtés du polygone), `cotes` (mesures affichées), `points` (lettres des sommets), `angles` (angles droits codés), `centre`, `axe` (`aucun`, `vertical`, `horizontal`) |
| `quadrillage` | `pas` (5 ou 10 mm), `style` (`lignes`, `points`), `axe` |
| `image` | `src` (image en données intégrées, réduite à 1 400 px), `ratio`, `prop` (proportions gardées), `enNoirEtBlanc` (`nb`) |
| `tableau` | `lignes`, `cols`, `entete`, `titres1`, `col1` (largeur relative de la 1re colonne), `taille` (`pt`), `aligne` (`centre`, `gauche`, `droite`), `cases` (liste de rangées de textes), `fonds` et `als` (fond et alignement d'une case : `{"ligne,colonne": valeur}`) |
| `operation` | `operation` (+, −, ×, ÷ ; `op`), `premier`, `second` (textes, virgule permise sauf ÷ ; `a`, `b`), `tailleCase` (`c`), `ret` (retenues), `grille`, `res` (résultat écrit), `colonnes` (pour suivre un agrandissement ; `nc`), `fonds` (`{"rangée,colonne": couleur}`, rangée 0 = retenues) |
| `reponse` | `forme` (`lignes`, `cases`), `label`, `n` (lignes), `esp` (écart ou taille des cases), `style`, `nbc` (nombre de cases) |
| `barres` | `modele` (`parties`, `comparaison`, `egales`), `parts`, `total`, `haut`, `bas`, `ecart`, `nbp`, `part` |
| `materiel` | `modele` (`base10`, `cadres`, `jetons`), `centaines`, `dizaines`, `unites` (plaques, barres, cubes ; `c`, `d`, `u`), `n` (jetons), `cote` (côté d'un cube ou d'une case ; `s`) |
| `horloge` | `heure` (« 8:15 »), `aiguilles`, `chiffres`, `minutes`, `numerique` (`aucun`, `vide`, `heure`) |
| `monnaie` | `valeurs` (« 2 € ; 3 × 1 € ; 50 c »), `billets` (échelle des billets ; pièces à taille réelle) |
| `fraction` | `modele` (`bande`, `disque`, `droite`), `n` (parts), `partsColoriees` (`k`), `unites` (unités de la droite ; `a`), `vides` (« 1/4 3/2 ») |
| `dessin` | `nom` (clé de l'imagier), `enNoirEtBlanc` (`nb` : à colorier, sans couleurs), `mot` (écrit dessous), `cadre`, `taille` (`pt`) |
| `relier` | `gauche`, `droite` (« a ; b ; c » ; `g`, `d`), `dessinsAGauche`, `dessinsADroite` (`gi`, `di`), `taille` (`pt`), `pas` |
| `etiquettes` | `mots`, `style` (`decouper`, `cadre`), `taille` (`pt`) |
| `frise` | `modele` (`segments`, `dates`), `cases`, `vides` (rangs), `bornes`, `de`, `jusqua` (`a`), `pas`, `etiq`, `evenements` (« 1969 : la Lune ; 2025 : ? »), `taille` (`pt`) |
| `graphique` | `donnees` (« lundi : 3 ; mardi : 5 »), `modele` (`barres`, `vide`), `vides`, `max`, `pas`, `titre`, `taille` (`pt`) |
| `sons` | `n` (cases), `caseColoriee` (0 : aucune ; `k`), `forme` (`cases`, `ronds`) |

### 2.2 Autres fichiers du dossier

| Fichier ou dossier | Écrit / lu par | Format |
|---|---|---|
| `reglages/format.json` | `Store.migrer` (au branchement, quand le numéro manque ou est plus petit), lu par `Store.verifierFormat` | `{formatVersion}` : numéro du format du dossier (entier, 2 aujourd'hui) ; absent : format 1 (Glacis 6.0.1 ou avant). Plus grand que celui de la version : dossier ouvert en **lecture seule** (§ 5 ter) |
| `reglages/poste-actif.json` | `Dossier.ecrireVerrou` (chaque minute) | `{poste, id, maj}` : avertit si Glacis est ouvert sur un autre poste depuis moins de 3 min ; gardé pour les postes d'avant le 14 novembre 2026 |
| `reglages/postes/<identifiant>.json` | `Dossier.ecrireVerrou` (chaque minute, un fichier par poste) | `{poste, id, maj}` : lus par `Dossier.lirePostes` ; un autre poste vu depuis moins de 3 min (`Dossier.autrePoste()`) suspend les écritures automatiques (métiers, actions « Automatique ») ; un fichier qui dit une autre heure que la dernière fois fait relire la classe chaque minute pendant 10 min (`Dossier.aRelire()`) |
| `<fichier>.conflit-AAAA-MM-JJ-HHMMSS` | `Store.reprendreAilleurs`, `Store.garderEnConflit` | la version de ce poste d'un fichier qu'un autre poste a modifié en même temps (même section des deux côtés), ou qu'il allait enregistrer quand un poste plus récent a fait passer le dossier à un format qu'il ne connaît pas (§ 5 ter) ; jamais relue ni sauvegardée, à rouvrir à la main |
| `reglages/emploi-du-temps.xlsx` | `EdtXlsx` | classeur Excel au format du modèle (fourni par l'appli, intégré à la construction : Mode d'emploi, Semaine type, Variantes, Types d'activités, Listes) ; **écrit par « Exporter vers Excel »**, lu seulement par « Importer depuis Excel… » (aperçu avant d'appliquer) : jamais relu tout seul depuis le lot 3 (décision D1) |
| `reglages/outils/` | `OutilsPerso` | images des outils personnels |
| `reglages/notice-remplacant.docx` | `NoticeRangee` (`remplacant/notice-rangee.js`) | notice de l'enseignant pour le remplaçant (**sections PAI/santé repliées** à l'affichage) |
| `cahier-journal/*.docx` | `CahierJournal.scanner`, `relecture-du-cahier.js` | cahiers journaux Word de l'enseignant, relus du plus ancien au plus récent (lecture tolérante ; seulement ce qui y a changé depuis la dernière lecture ; un fichier qui ne s'ouvre pas n'est pas noté et sera relu) ; un cahier importé sous un nom déjà pris devient « nom (2).docx » ; `CahierJournalWord` crée le fichier de la semaine |
| `cahier-journal/archives/<année scolaire>/*.docx` | `ArchivesCJ` | un Word par journée passée (cahier journal et bilan, **sans prénom**), jamais écrasé, ignoré par l'import |
| `rapports/rapport-du-AAAA-MM-JJ.md`, `rapports/rapport-semaine-du-AAAA-MM-JJ.md` | `JourneeFaites`, `Rapport` | rapports en Markdown |
| `documents/` | `Docs` (index), `FenDoc` | documents de l'enseignant (PDF, Word, images…), en sous-dossiers libres |
| `Applis/` | `Applis`, `StoreApplis` (application Windows) | applis HTML (un dossier par appli : page, `appli.json`, icône ; celles du Store sont installées dans `Applis/<id>/`, version lue dans `appli.json`) ; `Applis/<appli>/donnees/` : données écrites par l'appli par le pont, jamais servies par adresse (voir [`../APPLIS.md`](../APPLIS.md)) |
| `documents/journee/` | `Visu`, `Ressources` | pièces jointes aux activités de Préparer › Le jour ; jamais remplacées : un autre document du même nom devient « nom (2) » (`coeur/ranger-sans-remplacer.js`), et un nom qu'une activité désigne n'est pas redonné, même si le fichier manque |
| `documents/accueil/oeuvres/` | `WidgetOeuvre` | images associées par l'enseignant aux œuvres du widget « Œuvre du jour » (`<id de l'œuvre>.<ext>`, liste dans `prefs.accueil.oeuvresImages`) |
| `documents/tableaux/<nom>.tableau.json` | `PagesTab` (hors de `Store` ; jamais sous le nom d'un fichier déjà là : `coeur/ranger-sans-remplacer.js`, tests `epreuves-seances-tableaux`) | séance de tableau : `{version:1, type, prefs, cases, bande, dessin (PNG data URL), date}` |
| `documents/rituels/<nom>.rituels.json` | `RitSeances` | séance de rituels : `{format:"ma-classe-rituels", version:1, date, niveau, configuration:{periode…}, reglages, visibles, series:{calcul:{nom, cartes:[{question, reponse, explication, trou, objectif}], exemple, jusqua, limite}, fluence:[{question, reponse}], nombre:{n}, fleur:{n, decimales}, pb:{texte, reponse, calculs, resultat, schemas, quantites, verification, pictogramme, typeProbleme, categorie, objectif}, lecture:{mots}}, verrous:{rituel: {data, niveau, palier, le} ou null}, flash:{n, representation, phase, cartesMontrees, serie:[{n, representation}], rangCarte}, mot, affichage:{onglet, cartes, fleur, problemes, lecture}}` (convertie puis validée à la lecture, `RitSeances.lire` ; noms entiers proposés : § 5 bis) |
| `resultats/resultats.xlsx` | `ResultatsExcel` | classeur lié : une feuille par discipline, « Appréciations », « Compétences », « Lisez-moi » ; mis à jour à chaque saisie, relu s'il est modifié dans Excel. « À vérifier » : les saisies d'Excel que Glacis n'a pas gardées telles quelles (copie de `resultats.json` › `suiviDuClasseur.aVerifier` ; y effacer une ligne la retire de la liste). « Suivi Glacis », masquée : pour chaque case, une empreinte de ce que Glacis y a écrit, sans prénom ni note lisibles ; elle dit, à la relecture, quelles cases ont changé dans Excel |
| `themes/<collection>.json` | `ThemesDossier` | collection de thèmes (format validé par `Themes.recevoir`, à l'import comme à la lecture du dossier) : thèmes, ornements `{ill, zone, x, y, w|h, rot, miroir, dessus, opacite}`, style, illustrations |
| `sauvegardes/AAAA-MM-JJ_HHhMM/` | `Sauvegarde` | copie des fichiers de données ; `_en-cours.json` d'abord, **`_sauvegarde.json` en dernier** : `{version:1, date, restaurable, documents, fichiers:[{chemin, taille, sha256}], illisibles, annexes}` (`documents` vrai : les documents de l'enseignant, PDF, Word, images, classeurs…, sont copiés aussi, case de Réglages › Dossier et sauvegardes ; `illisibles` : fichiers de données abîmés ou vides, copiés tels quels, jamais remis par une restauration, qui les nomme ; `annexes` : thèmes et données des applis, dans la même forme que `fichiers`) ; ménage : § 3 |
| `sauvegardes/_restauration/` | `coeur/sauvegardes-restauration.js` | restauration en cours : copies préparées et vérifiées (avec `_en-cours.json`, jamais proposée comme sauvegarde), puis `_bascule.json` = `{sauvegarde, avant, documents, fichiers:[{chemin, sha256}], annexes:[…], poste, gardees:[{chemin, sha256, copie}]}`, le carnet (`poste` : l'ordinateur qui l'a commencée ; `gardees` : les versions d'un autre poste gardées à côté) : tant qu'il est là, la restauration n'est ni faite ni abandonnée (§ 3) |
| `versions/` | `MiseAJour` | anciennes versions de « Glacis.html » remplacées par une mise à jour |
| `Glacis.html` (facultatif) | `MiseAJour` | si la page est rangée dans le dossier relié, la mise à jour la remplace |

## 3. Règles d'écriture

- **Regroupement** : `Store.set` attend 700 ms puis écrit toutes les clés modifiées (`Store.vider`). Le code de protection
  n'attend pas : choisi ou supprimé, il s'écrit aussitôt, et Glacis ne le dit fait que s'il est dans le dossier.
- **Un seul chemin pour toutes les données**, préférences et sons compris (test `epreuves-preferences`) ; seuls les thèmes,
  un fichier par collection, ont le leur (`Store.gerer`). Le navigateur garde en plus une copie des réglages
  (`resteDansLeNavigateur`), pour l'accueil et pour le code tant que le dossier n'a pas répondu ; un réglage changé à ce
  moment-là a cette copie pour version de départ (`Store.reglagesRepris`). Ce que Glacis note de lui-même (dernière
  recherche de mise à jour) attend que le dossier soit là.
- **Échec d'écriture** : la clé est gardée dans le navigateur (`glacis:<clé>`) et notée dans `HorsLigne`
  (`glacis-horsligne`) ; au retour du dossier, elle y est versée **avant toute lecture** (`Store.charger`). Une clé dont
  aucune copie ne reste (navigateur plein) sort de la liste et son fichier est lu.
- **Fermeture de la page** (`pagehide`) : `Store.sauverAvantFermeture` recopie aussitôt dans le navigateur ce qui est en
  attente ou en cours d'écriture ; versé au démarrage suivant (test `fermeture_rapide`). Une grosse donnée (`Store.GROS`)
  qui dépasse la place du stockage local part dans la base du navigateur ; au démarrage, le stockage local, plus récent,
  passe devant la base (test `dossier_synchronise`), sauf si la page s'est fermée avant d'en retirer la copie d'avant
  (`CopieEnBase`, `glacis-copies-en-base`).
- **« Gardé » veut dire vraiment gardé** (28 décembre 2026) : la base du navigateur n'a gardé une valeur qu'à la fin de sa
  transaction (`DossierRetenu.ecrire` rend faux si elle est abandonnée) ; la copie plus ancienne n'est retirée qu'après.
  Quand ni le dossier ni le navigateur ne peuvent garder une donnée (`Store.sansCopie`), Glacis le dit, et le navigateur
  demande avant de fermer (`Store.risqueDePerte`, `beforeunload`).
- **Branchement interrompu** (accès retiré, clé débranchée, numéro de format illisible) : le dossier est **débranché et
  Glacis le dit** (`Dossier.debrancher`), à n'importe quelle étape de la lecture ; une classe vide n'est jamais montrée à la
  place de la vraie (tests `lecture_dossier`, `epreuves-branchement`). Un disque plein ou protégé n'empêche pas de lire : la
  classe s'ouvre, ce qui ne peut pas s'écrire reste dans le navigateur, un seul message le dit. Dans l'application, un
  dossier absent n'est **jamais recréé vide**.
- **Fichier vide ou disparu** : un fichier que ce poste n'a jamais vu et qui est vide (créé, puis Glacis coupé avant de le
  remplir) compte pour absent et se crée. Un fichier déjà vu (`glacis-fichiers-vus`) et qui, relu après les attentes de
  `Store.REPRISES`, reste vide ou absent n'est **pas** recréé (`Store.creerOuSignaler`) : à chaque ouverture, Glacis le nomme et
  renvoie aux sauvegardes ; s'il revient (synchronisation en retard), il est réuni avec ce qui a été fait entre-temps. Attendu en vain
  quatre jours d'ouverture (`glacis-fichiers-attendus`), il est recréé, et c'est dit aussi ; des jours comptés, pas une durée : une
  horloge fausse n'en ajoute qu'un, les vacances aucun. Un dossier du même nom sans aucune donnée est traité pareil : il n'est
  peut-être pas encore arrivé (les réglages que ce poste connaît y sont remis tout de suite). Le fichier d'un jour n'est attendu
  que ce jour-là (tests `epreuves-branchement`). Quatre jours, et non davantage : ouvert une fois par semaine, Glacis fait une
  sauvegarde sans ce fichier à chaque ouverture, et il doit rester de bonnes sauvegardes quand il conseille d'en restaurer une.
- **Dossier parti en pleine séance** (clé USB retirée, Nuage arrêté) : le navigateur répond « introuvable » pour chaque
  fichier, comme s'il n'existait pas. Une donnée demandée à ce moment-là (`Store.lireCle` : un jour passé) et qui manque fait
  donc vérifier que le dossier répond encore (`exigerLeDossier`) ; sinon, ou si le fichier est tenu ou abîmé, Glacis le dit,
  une fois par fichier (`direIllisible`). Ce qui se fait pendant ce temps reste dans le navigateur et rejoint le dossier à
  son retour (tests `epreuves-seance`).
- **Lire avant d'écrire** : `Store.get` met en mémoire une valeur par défaut sans savoir si le fichier existe
  (`Store.departs` en garde le texte) ; elle ne compte pas comme lue. `Store.lireCle` lit donc le fichier, et une donnée
  jamais lue est comparée au sien avant d'être écrite (`Store.changeAilleurs`) : les sections changées d'un seul côté sont
  réunies ; si la même section diffère, le fichier est gardé et la version de ce poste copiée en `….conflit-…` ; un fichier
  illisible est d'abord copié en `….illisible-…` (test `lire_avant_ecrire`).
- **Travail sans le dossier** : même réunion avant de verser (`Store.reunirAvantDeVerser`), aussi quand Glacis a été
  fermé puis rouvert entre-temps : la version de départ est gardée dans le navigateur avec la copie
  (`Store.noterAVerser`, `glacis-departs`). Si la même section diffère, celle d'ici, plus récente, est gardée ; les autres
  sections du dossier restent, et sa version complète est copiée en `….conflit-…`. Sans version de départ (navigateur
  plein, copie d'une version de Glacis plus ancienne), toute section différente suit cette règle. Pendant un
  remplacement, c'est la copie du navigateur qui est versée, jamais les essais du remplaçant (`Store.travailAVerser`).
- **Une autre classe** (`coeur/stockage-autre-classe.js`, tests `epreuves-autre-classe`, `…-pannes`, `…-moments`, `…-application`) : le premier dossier de l'ordinateur reçoit
  tout ce qui s'est fait sans lui, sans question. Ensuite, un dossier qui n'est pas celui d'avant (`isSameEntry`) est celui d'une
  autre classe, qu'il soit vide, plein ou une copie :
  - **rien ne passe de l'une à l'autre** : le navigateur oublie tout ce qui ne vaut que pour une classe (§ 4, `ClesDeLaClasse`),
    réglages compris, puis **la page se rouvre** sur le dossier choisi. Écrans, fenêtres et mémoire des modules repartent de zéro :
    un module neuf n'a rien à faire. La base du navigateur s'efface et retient le dossier choisi d'un seul coup, puis se ferme
    (`DossierRetenu.effacer`) ; le stockage local, qu'un module peut encore écrire pendant que la page se ferme, est effacé par la
    page suivante, avant toute lecture (`coeur/oubli-de-la-classe.js`) ;
  - **rien ne s'oublie sans le dire** : ce qui attend est d'abord écrit dans le dossier d'avant ; ce qu'il refuse, et ce qu'un
    module garde lui-même (`declarerUnTravailGarde` : thèmes, notice du remplaçant, fiche en cours de l'Atelier, fichiers des applis
    sans dossier), fait demander « même classe ? ». Oui : ce travail reste dans le navigateur et entre dans le dossier choisi, lui
    seul, même si le dossier d'avant finit de l'écrire pendant la question ; il s'y réunit avec ce qu'il contient. Ce qui
    change jusqu'à la fermeture de la page y entre aussi (`Store.enPartance`). Non : il est oublié. Un remplaçant ne peut pas répondre
    non ;
  - un dossier **sans classe** (pas de sous-dossier `reglages`) en ouvre une neuve, et Glacis le dit avant : pour déplacer la
    classe, on copie son dossier, puis on choisit la copie ;
  - le changement attend que les **autres fenêtres** de Glacis de cet ordinateur soient fermées, avant et après les questions ;
  - **dans l'application de bureau**, le dossier est retenu dès qu'il est choisi, avant toute question. La page note donc celui
    dont elle garde les copies (`glacis-bureau-dossier`) et le compare à chaque branchement (`Dossier.brancher`) : fermée devant une
    question, l'application la repose à l'ouverture. Renoncer à un dossier, c'est en choisir un autre ;
  - si un travail n'existe que dans cette fenêtre (navigateur plein, même classe), la page ne se rouvre pas : la mémoire est vidée
    sur place, sauf lui et les grosses données qui attendent, relues dans le navigateur. Si le navigateur ne peut pas retenir le dossier choisi, la classe ouverte reste, et Glacis le dit : ses
    modules la garderaient en mémoire. Aucune classe n'a encore été lue : le dossier choisi s'ouvre, et celui que la base garde
    encore ne se rouvre plus tout seul (`glacis-dossier-non-retenu`) ; si elle est restée muette, la page suivante lui fait
    d'abord oublier la classe d'avant (`glacis-base-a-oublier`).
- **Premier dossier choisi** : les journées déjà faites sans dossier y sont écrites (`Store.noterLesJours`). Un jour que ce
  dossier contient déjà reste tel quel, comme les autres données d'un dossier qu'on choisit (test `lire_avant_ecrire`). Si sa
  première lecture s'arrête en route, ce poste compte déjà comme relié : ce qui se change sur la classe à moitié lue est versé au
  retour du dossier (test `epreuves-branchement`).
- **Changement fait pendant une lecture du dossier** (branchement ou « Recharger », dossier lent) : il est plus récent que
  le texte en cours de lecture et garde sa place en mémoire (`Store.prendreDuDossier`, `Store.relireModifiees`) ; pas
  encore écrit, il est réuni avec le fichier au moment d'écrire (test `resultats_et_dossier`).
- **Copie de travail d'un écran** : seuls les Résultats en ont une (`Resultats.donnees`). Elle est enregistrée à chaque
  changement, sans attente propre, et refaite dès que `Store` a une autre version ; l'écran se redessine alors, sauf
  pendant qu'un texte s'écrit (`Resultats.suivreLeDossier`, test `resultats_et_dossier`).
- **Fichier illisible** : message, valeur gardée en mémoire non remplacée par le fichier, qui est copié en
  `….illisible-…` ; tant que cette copie n'a pas pu se faire, le fichier n'est pas remplacé.
- **Deux postes sur le même fichier** (13 décembre 2026) : `Store.connus` retient le texte de chaque fichier tel que ce
  poste l'a lu ou écrit ; avant d'écrire, `Store.changeAilleurs` relit le fichier. S'il a changé ailleurs, les sections
  (premier niveau de l'objet) changées d'un seul côté sont réunies (`reunirSections`). Depuis le 28 décembre 2026, une
  section faite d'entrées indépendantes se réunit **entrée par entrée** (`ENTREES_INDEPENDANTES`, `coeur/stockage-reunion.js`) :
  journées et bilans du cahier journal, jours de l'emploi du temps, du calendrier et de la cantine, semaines des métiers,
  fiches de préparation et de l'Atelier, mesures de fluence, alarmes et notes, séances des Tableaux et des rituels. Si la
  même section, ou la même entrée, a changé des
  deux côtés, rien n'est écrasé : la version du fichier est reprise, celle de ce poste copiée en
  `<fichier>.conflit-AAAA-MM-JJ-HHMMSS`, avec un avertissement (`Store.reprendreAilleurs`). Quand un autre poste est
  ouvert, ce qu'il a enregistré est relu chaque minute (`Store.relireModifiees`). Limite : un instant reste sans
  contrôle entre la relecture et l'écriture, le dossier ne se verrouille pas ; une activité déplacée au même moment vers
  deux jours différents se retrouve dans les deux (tests `deux_postes_ecritures`, `epreuves-deux-postes`).
- **Ce que l'écran en montre** (27 décembre 2026) : après une relecture, l'Accueil, Préparer, les Rituels, les Résultats et le
  Calendrier se redessinent (Préparer attend la fin d'une phrase ou d'un geste de souris, les Résultats celle d'une
  phrase) ; l'écran d'autonomie, toutes les 15 secondes. Les **Tableaux** et les **Applis** ne suivent pas, par choix : un écran projeté ne change pas sous les yeux des
  élèves ; le geste suivant repart de ce que dit le dossier. L'Atelier garde la fiche ouverte (§ 2.1 ter).
- **Un geste vise ce que l'on voit** : une liste a pu changer depuis le dernier dessin. Préparer retrouve l'activité par son
  identifiant (`rangDeLActiviteAffichee`, `rangPourUnGeste`), l'Atelier la fiche de la carte (`rangDeLaCarte`) ; si elle n'existe
  plus, rien ne s'écrit et l'écran le dit. Deux activités au même identifiant (fichier écrit hors de Glacis) se départagent par
  ce que l'écran montre ; une phase de fiche sans identifiant en reçoit un d'après son rang (`avecSesPhasesReconnues`), écrit avec
  le premier changement. Un texte tapé pour une activité, une phase ou une fiche disparue est rendu dans une
  fenêtre (`preparer/texte-rendu.js`).
- **Deux postes changent la même activité** : si le second a déjà relu le changement du premier, chacun n'écrit que ce qu'il a
  changé, et le dernier l'emporte sur un même champ ; le texte remplacé est alors montré, à copier. Le début et la fin sont deux
  champs : l'heure tapée ici s'écrit avec l'autre telle qu'elle est maintenant ; si elles ne vont plus ensemble, ou si les deux ont
  changé là-bas (l'activité a été déplacée), l'heure tapée n'est pas enregistrée et l'écran le dit. Dans la même minute, avant
  toute relecture, c'est la **journée** (ou la fiche) qui compte comme changée des deux côtés : la version enregistrée la
  première reste, l'autre est copiée en `….conflit-…`, avec un avertissement ; deux journées ou deux fiches différentes se
  réunissent. La fiche ouverte dans l'Atelier redevient « à enregistrer » (§ 2.1 ter).
  « Annuler » oublie les gestes d'avant la relecture qui toucheraient à ce que l'autre poste a changé, et le dit.
- **Sauvegardes** : ne dupliquent pas les PDF, Word, images et classeurs d'origine, sauf si la case « Inclure les
  documents » est cochée (`prefs.sauvegardeDocuments`), ni les fichiers où chaque poste dit qu'il est ouvert. Une copie se fait
  octet pour octet. Un fichier de données abîmé n'empêche pas de sauver les autres : il est copié à part (`illisibles`), et
  l'écran le dit. Un fichier rempli de zéros aussi (une coupure) ; un fichier de zéro octet, seulement si une sauvegarde l'a
  encore plein : sinon, il n'a sans doute jamais été rempli. Avant de le croire abîmé, Glacis le relit après les attentes de
  `Store.REPRISES` : la synchronisation l'écrit peut-être. Une date de dernière
  sauvegarde à venir (l'horloge avançait ce jour-là) compte pour aucune : elle arrêterait les sauvegardes jusque-là.
- **Annexes d'une sauvegarde** (28 décembre 2026, `coeur/sauvegardes-annexes.js`) : `themes/*.json` et
  `Applis/<appli>/donnees/**`, même un nom qui commence par un point, sauf ce que laissent le Mac et une écriture coupée ;
  octet pour octet, 50 Mo au plus en tout. Elles ne sont jamais un obstacle : la sauvegarde de la
  classe est terminée avant de les ajouter ; une annexe illisible, trop lourde ou abîmée manque seule, reste comme elle est à la
  restauration, et l'écran la nomme. Une restauration ferme d'abord les applis ouvertes sur ce poste, et ne remplace une annexe
  que si sa version actuelle est dans la copie « avant restauration ». Leur liste est à part dans le manifeste et dans le carnet :
  une version de Glacis qui ne les connaît pas restaure le reste (test `epreuves-annexes`).
- **Jamais dans une sauvegarde** : les applis posées à la main (leur page), `versions/`, le classeur Excel et les cahiers
  journaux Word sans la case « Inclure les documents », les copies à côté (`….conflit-…`, `….illisible-…`), et ce que ce
  navigateur garde pour lui seul (`glacis-…`).
- **Restaurer** : les empreintes de toute la sauvegarde sont vérifiées ; une sauvegarde d'un format plus récent est refusée. Les
  fichiers sont préparés à côté, l'état actuel est copié (`avant-restauration_…`), puis la **bascule** remplace chaque fichier,
  avec un carnet, à son tour dans la file des écritures (`Store.aSonTour`). Le dossier est ainsi **tout entier d'avant ou tout
  entier restauré**, même si l'ordinateur s'éteint au milieu (tests `epreuves-restauration…`, `sauvegardes`) :
  - un changement que le disque vient de refuser attend dans le navigateur : la restauration renonce avant la bascule, car il
    serait versé ensuite par-dessus les données restaurées (test `epreuves-pendant`) ;
  - un remplacement refusé pour de bon : les fichiers déjà remplacés reprennent leur version d'avant, et l'écran le dit ;
  - Glacis coupé en route : le branchement suivant, sur le même ordinateur, termine la bascule avant toute lecture
    (`Dossier.declarerPrealable`, `coeur/sauvegardes-reprise.js`), sinon revient en arrière ;
  - le carnet vient d'un **autre ordinateur** (clé USB changée de poste, ou synchronisation qui l'apporte pendant que la
    restauration s'y finit) : déjà tout en place, rien à faire ; sinon l'enseignant choisit d'attendre, sans ouvrir le dossier, ou
    de la terminer ici. Un poste ne revient jamais en arrière sur la restauration d'un autre (test
    `epreuves-restauration-deux-postes`) ;
  - ni l'un ni l'autre possible : le dossier est débranché et le carnet attend ; au branchement, l'enseignant choisit de
    réessayer plus tard ou d'ouvrir le dossier tel qu'il est ;
  - un fichier que la copie de sécurité n'a pas tel quel (un autre poste vient de l'écrire, ou cette copie n'est pas encore
    arrivée sur ce poste) est gardé à côté (`….conflit-…`) avant d'être remplacé ; un retour en arrière remet cette version, pas celle de la copie de sécurité. Un fichier vide n'est pas un changement.
- **Ménage des sauvegardes** (`coeur/sauvegardes-menage.js`), après chaque sauvegarde ordinaire réussie : les **huit** dernières
  sauvegardes ordinaires restent, et pour chaque fichier abîmé dans la dernière, la plus récente qui l'a intact ; une copie « avant… »
  (restauration, réinitialisation, conversion) part après **huit semaines et huit sauvegardes ordinaires** plus récentes, sauf la
  plus récente de sa sorte, et la plus récente qui se restaure ; une copie interrompue aussi, mais comptées du jour où ce poste
  l'a vue (`glacis-copies-incompletes` : la synchronisation l'apporte peut-être, même très ancienne). La date est celle du
  **nom** : sans date lisible, ou avec une date à venir, une copie n'est jamais effacée. L'horloge d'un ordinateur peut être
  fausse : le temps seul ne fait donc partir aucune copie, il faut toujours les huit sauvegardes. En avance : il n'est jamais plus
  tard, pour effacer, qu'une semaine après l'avant-dernière sauvegarde (`heureConfirmee`). En retard (la plupart des sauvegardes
  sont datées de plus tard) : une copie « avant restauration » porte la date de la dernière sauvegarde (`heureDuDossier`) ; celles d'une
  réinitialisation ou d'une conversion gardent la date fausse, et peuvent partir plus tôt. `Sauvegarde.copies()` dit quand
  chacune partira, `Sauvegarde.effacer(nom)` en efface une sans jamais la laisser entière en apparence (tests
  `epreuves-sauvegarde…`, `epreuves-menage`).
- **Avant de restaurer**, la question peut porter des mises en garde (`Sauvegarde.declarerMiseEnGarde`) : `eleves/` y nomme les
  élèves que la copie ramène dans Glacis (`copies-de-sauvegarde.js`) : les prénoms écrits dans ses données et inconnus
  aujourd'hui, et ceux d'aujourd'hui qui y ont une autre date d'entrée ; `resultats/` y dit que le classeur Excel sera réécrit.
- **Ce qui reste d'aujourd'hui** (`declarerHeritage`, `coeur/sauvegardes-heritage.js`) est mis dans le fichier restauré avant qu'il
  soit préparé, donc avant son empreinte et le carnet : le code de protection (`codeHash`) dans `reglages/preferences.json` ; ce
  que Glacis a déjà lu du classeur Excel (`suiviDuClasseur`, `cle` et `copies`) dans `resultats/resultats.json`, sauf si la
  sauvegarde apporte son classeur. Une restauration interrompue se termine donc sans rien avoir à se rappeler (tests
  `epreuves-restauration-code`, `epreuves-restauration-excel`).
- **Ce que Glacis refait** (`declarerSuite`) : le classeur Excel des résultats est relu, copié avec l'état d'avant (rangé avec les
  annexes du manifeste : une version qui ne le connaît pas l'ignore), puis réécrit d'après les résultats restaurés. Tenu par
  Excel, il attend (`glacis-resxl`, `enAttente`), même si Glacis se ferme.
- **Écriture atomique dans l'application** : fichier temporaire `.<nom>.ecriture`, que le disque confirme avoir, puis
  renommage (commande `ecrire`). Si un autre logiciel tient le fichier plus de 1,3 s, l'écriture échoue sans toucher à
  l'ancienne version, et Glacis réessaie ; elle n'écrit jamais directement dans le fichier.

## 4. Clés du navigateur

Chaque clé des deux tableaux est rangée dans `coeur/cles-du-navigateur.js` : elle **peut citer un élève**, ou non ; elle **ne vaut
que pour une classe**, ou reste sur l'ordinateur d'une classe à l'autre. « Chercher un prénom » lit celles qui peuvent en citer un
(`eleves/fichiers-du-navigateur.js`), et celles que personne n'a rangées. Choisir le dossier d'une autre classe efface celles qui ne
valent que pour la première (§ 3). Un contrôle rapide refuse une clé neuve pas rangée ou pas décrite ici
(`tests/logique/cles-du-navigateur.test.js`).

### 4.1 `localStorage` (édition Remplaçant : préfixe `glremp` au lieu de `glacis` ; dans le code, `PREFIXE_DES_CLES + "-…"`)

| Clé | Module | Contenu |
|---|---|---|
| `glacis:<clé>` | `coeur/stockage.js` | copie d'une clé `Store` (réglages de l'appareil `prefs`, `sons`, `themes` ; données de la classe seulement sans dossier ou en attente) |
| `gl-edition:<chemin de la page>` | `coeur/edition.js` | édition retenue pour cette page : `classe` ou `remplacant` (commune aux deux éditions) |
| `glacis-mode-remplacant` | `coeur/edition.js` (`ModeRemplacant`) | `1` pendant un remplacement sur ce poste ; retirée quand l'enseignant reprend la main ; relue par chaque fenêtre de Glacis, à chaque changement de donnée compris |
| `glacis-publication` | `coeur/edition.js` | **pas une clé du navigateur** : nom de la balise `<meta name="glacis-publication">` de la page, écrite par la construction (`classe`, ou `en-ligne` pour la version en ligne : `EN_LIGNE`) ; lue, jamais écrite |
| `glacis-horsligne` | `coeur/stockage-navigateur.js` | liste des clés à verser dans le dossier |
| `glacis-departs` | `coeur/stockage-navigateur.js` | `{clé: texte}` : version de départ de chaque clé à verser, pour réunir son contenu avec le fichier au retour du dossier ; `null` : elle est dans l'IndexedDB (`depart:<clé>`) ; effacée une fois la clé versée |
| `glacis-copies-en-base` | `coeur/stockage-navigateur.js` (`CopieEnBase`) | `{clé: numéro}` : une grosse donnée est en train de passer dans l'IndexedDB alors qu'une copie plus ancienne reste ici ; si l'IndexedDB porte le même numéro (`numero:<clé>`), c'est sa copie qui est la bonne |
| `glacis-dossier` | `coeur/stockage.js` | `"1"` si un dossier a déjà été relié sur ce poste, même si sa première lecture s'est arrêtée en route |
| `glacis-bascule` | `coeur/sauvegardes-restauration.js` | nom de la copie « avant restauration » d'une bascule commencée sur ce poste et pas finie : lui seul la reprend sans demander |
| `glacis-copies-incompletes` | `coeur/sauvegardes-menage.js` | `{nom: heure}` : depuis quand ce poste voit chaque sauvegarde incomplète (ms) ; retirée une fois la copie arrivée ou partie |
| `glacis-fichiers-vus` | `coeur/stockage-navigateur.js` (`FichiersConnus`) | `{nom du dossier: [chemins]}` : fichiers de la classe déjà vus sur ce poste ; au chargement, un fichier vu mais absent est relu, puis signalé au lieu d'être recréé (dossier synchronisé, § 3) |
| `glacis-fichiers-attendus` | `coeur/stockage-navigateur.js` (`FichiersConnus`) | `{nom du dossier: {chemin: [jours]}}` : les jours (« 2026-11-05 ») où ce poste a ouvert le dossier sans ce fichier déjà vu ; refait à chaque ouverture : il ne reste que ce qui manque encore |
| `glacis-dossier-non-retenu` | `coeur/stockage-navigateur.js` (`DossierRetenu`) | `1` : la base du navigateur n'a pas pu retenir le dernier dossier choisi ; celui qu'elle garde encore ne se rouvre pas tout seul, l'enseignant choisit de nouveau le sien |
| `glacis-classe-a-oublier` | `coeur/oubli-de-la-classe.js` | `{dossier, garder}`, le temps de rouvrir la page sur une autre classe : le nom du dossier choisi, et les clés qui attendent d'y être versées ; la page suivante efface les autres, puis la retire |
| `glacis-base-a-oublier` | `coeur/oubli-de-la-classe.js` | `1` : la base du navigateur n'a pas répondu quand l'enseignant a dit d'oublier la classe d'avant ; la page suivante l'efface avant d'y lire, puis retire la clé |
| `glacis-poste`, `glacis-poste-id` | `coeur/stockage-postes.js` | nom et identifiant caché de ce poste |
| `glacis-verrou`, `glacis-nouveau-code` | `coeur/code-protection.js` | le temps d'un message aux autres fenêtres de Glacis ouvertes sur ce poste (événement « storage »), retirées aussitôt : « Verrouiller » vient d'être cliqué (`1`) ; le code vient d'être choisi, changé ou supprimé (sa nouvelle empreinte, ou rien) |
| `glacis-fenetre` | `coeur/autres-fenetres.js` | rien n'est écrit : nom du verrou partagé (Web Locks) que tient chaque fenêtre de Glacis ouverte sur cet ordinateur |
| `glacis-code-attente` | `coeur/attente-du-code.js` | après un code faux : `{faux, series, jusqua}`, codes faux de suite, attentes déjà données et fin de l'attente (ms) ; retiré par le bon code |
| `glacis-erreurs` | `coeur/journal-erreurs.js` | 50 dernières erreurs différentes : `{date, type, message, endroit, version?, pile?, nombre?, premiere?}` (`version` : version de Glacis ; `pile` : fonctions traversées ; une erreur déjà notée monte son `nombre`, garde sa `premiere` date et passe en dernier ; écrites `d`, `t`, `m`, `o`, `n` avant le 4 décembre 2026, converties à la lecture : § 5 bis) |
| `gl-erreurs-depart` | sentinelle de `src/index.html` (écrit), `coeur/journal-erreurs.js` (reprend et efface) | 10 dernières erreurs survenues avant le chargement du journal des erreurs : `[{date, message, endroit}]` ; le journal les reprend à son chargement, ou au lancement suivant si le programme s'est arrêté avant lui (commune aux éditions) |
| `glacis-erreurs-vu` | `coeur/journal-erreurs.js` | dernière erreur déjà copiée depuis l’assistant (`{date, message, endroit}`, converties à la lecture : § 5 bis) : seules les suivantes font une carte (lot 6, 12 novembre 2026) |
| `glacis-leger`, `glacis-leger-propose` | `coeur/mode-leger.js` | mode léger de ce poste ; proposition déjà faite |
| `glacis-tbi` | `coeur/mode-tbi.js` | mode TBI/ENI de ce poste (`1` ou `0`) |
| `glacis-encre` | `coeur/encre.js` | réglages des outils d'encre de ce poste : `mine` (`stylo` ou `surligneur`), `stylo` et `surligneur` (`couleur`, `epaisseur` : rang d'épaisseur 0 à 2 ; écrits `c` et `e` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `gomme` (rang de taille 0 à 2) |
| `glacis-surcouche-place` | `tableaux/surcouche.js` | place de la barre de la surcouche : `gauche` (par défaut), `centre` ou `droite` |
| `glacis-themes-a-ranger` | `themes/themes-dossier.js` | `{collection: "ecrire" \| "effacer"}` : collections de thèmes changées sans le dossier, ou que le disque a refusées ; retirées une fois rangées dans `themes/` |
| `glacis-nav-epinglee` | `coeur/navigation.js` | navigation épinglée sur ce poste |
| `glacis-appli:<id>:<chemin>` | `applis/applis.js` | sans dossier connecté (iPad, page ouverte seule) : les fichiers de texte qu'une appli intégrée enregistre par le pont (`Applis.pontNavigateur` ; 2 Mo au plus par fichier) ; avec un dossier, ils vont dans « Applis/<id>/donnees/ » (20 novembre 2026 ; la clé `glacis-dock-recents` des « derniers ouverts » n'existe plus) |
| `glacis-applis-onglet` | `applis/applis.js` | dernier onglet ouvert d'Explorer sur ce poste ; les marque-pages (liste ordonnée de clés `f:`, `a:`, `o:`, `s:`, `e:`) sont dans `prefs.applis.marquePages` |
| `glacis-rg-rubrique` | `accompagnement/reglages.js` | dernière rubrique des Réglages ouverte — **`sessionStorage`** (le temps de la séance) |
| `mcrAccueil` | `remplacant/edition-remplacant.js` | `1` : l'accueil du remplaçant s'est déjà montré — **`sessionStorage`** (le temps de la séance) |
| `gldemo-classes-quittees` | `accompagnement/classes-quittees.js` | classe de démonstration seulement : ce que le visiteur a changé dans la classe qu'il a quittée pour une autre (élèves inventés) — **`sessionStorage`** |
| `glacis-resxl` | `resultats/resultats-excel.js` | `{modif, taille, marque, enAttente}` : date et taille du classeur Excel lié, et marque du dernier exemplaire écrit par ce poste ; `enAttente` : des saisies ne sont pas encore dans le classeur |
| `glacis-bureau-dossier` | `coeur/appli-bureau.js` | dans l'application, le chemin du dossier dont ce navigateur garde des copies, noté une fois ce dossier lu ; l'application, elle, retient le dernier dossier choisi (fichier de son profil) : s'ils diffèrent, la classe d'avant s'oublie d'abord (§ 3) |
| `gl-panneaux` | `coeur/panneaux.js` | place et taille de chaque fenêtre sur ce poste (non renommée dans l'édition Remplaçant) |
| `gldemo…` | `coeur/edition.js`, `accompagnement/demonstration.js` | **classe de démonstration** (12 novembre 2026) : toutes les clés de cette section sous le préfixe `gldemo` (`gldemo:prefs`, `gldemo-dossier`…), plus les copies `gldemo-leger`, `gldemo-panneaux`, `gldemo-audio-volume` des réglages de l'appareil ; vidées à chaque ouverture et à la fermeture de la démonstration. Aucune donnée réelle |
| `glacis-audio-volume` | (lecteur audio **retiré** le 15 novembre 2026) | volume de l'ancien lecteur audio de ce poste : plus lu ni écrit, laissé en place |

> **Renommage du 18 novembre 2026 (passage à « Glacis – Ma classe », décision).** Jusqu'à
> l'essai 6.0.0-beta.11, l'application s'appelait « Ma classe » : préfixes `maclasse` (classe), `mcremp` (remplaçant),
> `mcdemo` (démonstration), clés `mc-edition:…` et `mc-panneaux`, base IndexedDB `maclasse`, profil Windows
> `fr.franckvarault.maclasse`. Glacis ne relit **aucune** de ces anciennes clés : c'est une nouvelle application, le
> dossier de la classe se désigne une fois au premier lancement (tout ce qui compte y est rangé). Les formats des
> **fichiers** (`ma-classe-themes`, `ma-classe-rituels`, fiches signées `ma-classe-versions` et `ma-classe-applis`) et le
> pont des applis (`window.MaClasse`, `/_ma-classe/pont.js`, champ `maClasseMin`) gardent leur nom : les fichiers du
> dossier et les applis déjà écrites restent lus tels quels. La balise `<meta name="glacis-version">` de la page
> construite (numéro de version, lue par le gestionnaire de mises à jour) n'est pas une clé du navigateur.

### 4.2 IndexedDB `glacis`, magasin `kv` (`DossierRetenu`)

| Clé | Contenu |
|---|---|
| `dossier` | poignée du dossier « Glacis » choisi (navigateur) |
| `store:themes`, `store:sons`, `store:atelier` | grosses données (`Store.GROS`) |
| `numero:themes`, `numero:sons`, `numero:atelier` | numéro de la dernière copie écrite, avec elle, d'un seul coup (voir `glacis-copies-en-base`) |
| `depart:atelier` | version de départ des fiches de l'Atelier changées sans le dossier (voir `glacis-departs`) |
| `atelier:brouillon` | la fiche en cours de l'Atelier (`{doc, pageCourante, signatureEnregistree}` : la fiche, § 2.1 ter ; la page affichée ; l'empreinte du dernier enregistrement ; `cur` et `enr` avant le 4 décembre 2026), retrouvée à la prochaine ouverture sur ce poste, convertie à la lecture (§ 5 bis). « Chercher un prénom » la lit (« sur cet ordinateur ») et peut la vider : elle n'est dans aucun fichier, et chaque ordinateur a la sienne |
| `outil-<fichier>` | images des outils personnels |
| `notice-a-ranger` | notice du remplaçant importée sans le dossier, ou qu'il a refusée : rangée puis effacée au retour du dossier |
| `notice-remp` | copie de la notice gardée par les versions d'avant : effacée au branchement du dossier |
| `lecteur-audio-fichiers` | bibliothèque du lecteur audio, retiré (ci-dessous) : plus lue ni écrite, laissée en place |

**Lecteur audio retiré le 15 novembre 2026** (décision, à réimplanter autrement) : la clé `lecteur-audio-fichiers` de l'IndexedDB du poste n'est plus lue ni écrite ; elle n'est pas effacée (aucune suppression automatique de fichiers de l'utilisateur). Avant : Branche d'essai 5.0.3 : le lecteur audio garde sa bibliothèque dans la clé `lecteur-audio-fichiers` (IndexedDB du poste,
hors données de la classe : elle disparaît si le profil du navigateur ou de l'application est effacé).

## 5. Compatibilité et migrations

- **Ajouter** des champs, avec une valeur par défaut à la lecture ; **ne jamais** changer le sens d'un champ existant ni
  supprimer un champ encore lu par une version publiée (une application 5.0 peut relire un dossier écrit par une 5.0.3).
- Migrations existantes à prendre pour modèle : `appelDe` (ancien `absents` → `appel`),
  thème « selon le mois » figé, onglets de rituels anciens (`RitOrganisation`), pages de Numération sans niveau
  (niveau deviné), séances de rituels contenant « Mon rituel » (ouvertes sans eux), « 100 » du Tableau des nombres lu
  comme 99.
- **Banque des attendus** (`resultats/programmes-niveaux.js`, source `build/banque-attendus/*.txt`) : les identifiants
  dépendent de l'ordre des lignes : **ajouter à la fin d'une discipline, ne jamais insérer ni supprimer avant**
  ([`../../build/banque-attendus/LISEZ-MOI.md`](../../build/banque-attendus/LISEZ-MOI.md)).
- **Calendrier** : le fichier et `CAL_DEFAUT` portent l'année 2026-2027 ; changer d'année demandera une migration
  (voir dettes connues de l'atelier).
- **Noms d'élèves** : un élève n'est reconnu que par son prénom. **Une donnée nouvelle qui garde des prénoms s'inscrit**
  par `PrenomsSuivis.declarer` (un fichier, un réglage) ou `PrenomsSuivis.declarerDuJour` (une section des fichiers du
  jour), `eleves/prenoms-suivis.js` ; sinon elle resterait à l'ancien prénom. Un changement de prénom suit partout,
  tous les jours de `suivi/` compris ; le classeur Excel des résultats est relu avant, réécrit après, sa liste « À vérifier » comprise. Les textes écrits par
  l'enseignant (cahier journal, notes, appréciations) ne sont pas touchés. Jusqu'à la 6.1.0, les résultats, le plan de
  classe, la fluence et les autres jours gardaient l'ancien prénom : la liste des élèves propose de les rattacher
  (`eleves/prenoms-a-rattacher.js`). Test : `prenom_modifie`. Chaque endroit du dossier qui porte un prénom est
  déclaré dans `tests/lieux_des_prenoms.py`, que l'élève témoin compare à ce que Glacis écrit (`TESTS.md` § 1 undecies).
- **Effacer un élève** (28 décembre 2026, `eleves/effacement.js`) : ce qui est inscrit dans `PrenomsSuivis` l'oublie,
  tous les jours de `suivi/` et le classeur Excel compris.
  - **Tout ou rien** : tout est lu avant d'écrire ; un échec remet tout, le dit, et se recommence. Si le dossier a disparu
    en route, le message nomme les fichiers que la reprise des écritures remettra à son retour. La liste des élèves change en
    dernier, et se relit après chaque écriture (un autre poste a pu l'y remettre) : après une coupure, l'élève est encore
    parmi les anciens.
  - **Rien ne reste ouvert dessus** : l'autre ordinateur et l'autre fenêtre de cet ordinateur se ferment avant (la question le
    demande) ; Glacis ferme lui-même ses fenêtres, enregistre ce qui s'enregistre en quittant un champ, et rend les textes en cours.
    L'accroche `eleve:efface` fait oublier le reste (élève choisi, dernière feuille imprimée, « Annuler », énoncé d'un problème),
    puis la vue affichée se redessine, quelle qu'elle soit, même si un champ y est en cours de saisie.
  - **Rien ne s'enregistre pour un prénom qui n'est ni un élève, ni un ancien élève** (31 décembre 2026) : un geste qui écrit une
    donnée neuve pour un prénom lu à l'écran le demande d'abord à `encoreUnEleve` (`eleves/eleves-et-appel.js`), qui le dit si
    c'est non : liste des élèves (date, niveau, tirage), code et appréciation des Résultats, appel, métiers de la semaine ou d'une
    semaine passée (`Metiers.donnerLeMetier`), tirage, règles des groupes et du plan de classe (test `gestes_tardifs`) ; une
    correction d'appel et une mesure de lecture ont leur propre phrase, et les listes de la cantine laissent ce prénom de côté.
    Ce qui est déjà écrit sous un prénom inconnu (à rattacher, venu d'un plan reçu) reste modifiable.
  - **D'abord partis** : un élève encore dans la classe ne s'efface pas, il se retire avant. Les journées d'avant sa date
    d'entrée ne partent que si l'enseignant coche la case : elles peuvent être à un autre élève du même prénom.
  - **Aucune trace** : Glacis ne retient pas qui a été effacé, et oublie ce qu'il avait repris des exemplaires passés du
    classeur (`suiviDuClasseur.copies`, marqués `oublie`) : s'il en revient un, ce qu'on y a tapé dans Excel va dans « À
    vérifier », jamais à la place d'une note. « Chercher un prénom » relit donc tout le dossier (sans dossier, ce que
    garde le navigateur), puis ce que ce navigateur garde en plus (§ 4), comme la fiche en cours de l'Atelier. N'y sont pas des
    phrases : un champ égal au prénom, deux élèves côte à côte (« Adam|Emma »).
  - **Ce qui reste, et que Glacis montre** : les phrases de l'enseignant, les documents, les copies `….illisible-…` et les
    sauvegardes. Il n'y touche pas seul.
  - **Dans une sauvegarde**, un prénom se cherche là où Glacis range un élève (`PrenomsSuivis.prenomsDuFichier`), par les mêmes
    fonctions que l'effacement : un intervenant ou une phrase du même prénom n'est pas l'élève.
- **Un prénom déjà connu qui arrive** (`eleves/meme-eleve.js`) : Glacis demande si c'est le même élève. Si c'en est un autre,
  les données du premier passent d'abord à un nom à part (« Emma (jusqu'au 03/07/2026) »), puis le nouveau entre, le dossier vide.

## 5 bis. Noms entiers des propriétés : table et conversion (4 décembre 2026)

**Décision (4 décembre 2026)** : les propriétés courtes des formats (`{ c: … }`, `nb`, `t`) sont renommées
avant la publication de la 6.0 ; Glacis relit les données écrites avec les anciens noms et les réécrit avec les
nouveaux, après une copie de sauvegarde. **Pas de retour en arrière** : un essai plus ancien ne relit plus une donnée
convertie (exception voulue à la règle du § 5).

- **La table** : `coeur/noms-des-formats.js` (`NOMS_DES_FORMATS`), une **forme** par sorte d'objet : `description`,
  `sources` (`{ source: [chemins] }`), `autrefois` (`{ nouveau: "ancien" }`, « `couleur` s'appelait autrefois `c` »),
  `quand` facultatif (`{ type: "operation" }` : seulement les objets qui ont cette valeur), `modules` (ceux qui la
  lisent ou l'écrivent), `applique` (date où le code a pris les nouveaux noms ; **sans date, une proposition que le
  convertisseur ignore**).
- **Sources** : `dossier:<clé de Store>` (`dossier:prefs`, `dossier:metiers`, `dossier:jour` pour tous les fichiers du
  jour), `fichier:seance-tableau`, `fichier:seance-rituels`, `fichier:plan` (plan de classe exporté,
  `{maClassePlan, plan}`) (fichiers relus par leur module), `navigateur:<nom>` (clés du navigateur et de l'IndexedDB).
  **Chemins** : propriétés séparées par des points, `nom[]` pour chaque élément d'une liste, `*` pour chaque valeur d'un
  objet aux clés libres (dates, prénoms), vide pour la racine ; écrits avec les noms nouveaux ; une forme proche de la
  racine est convertie avant celles qui sont dedans. Quand la forme parente peut être appliquée à une autre date, le
  chemin s'écrit **aussi avec l'ancien nom du parent** (`locks.calcul.data.cartes[]` à côté de
  `verrous.calcul.data.cartes[]`) : une fois le parent converti, l'ancien chemin ne mène plus à rien.
- **Avant d'appliquer une forme** : chaque ancien nom de `autrefois` est renommé dans le code, sinon il est retiré de la
  forme (une donnée convertie que le code lirait encore sous l'ancien nom serait perdue). Les lettres libres (`h`, `n`,
  `k`…) ne figurent dans une forme que si le code les renomme (`flash.k` de la séance de rituels).
- **Conversion** (`coeur/conversion-noms.js`, `ConversionNoms.convertir(source, valeur)`) : sur une copie ; ordre des
  propriétés gardé ; propriété inconnue gardée telle quelle ; si l'ancien et le nouveau nom sont tous deux présents,
  la valeur de l'ancien l'emporte (seul un poste resté sur un ancien essai l'écrit encore, après le nouveau).
  **Idempotente** : refaite à chaque lecture, elle ne change rien à une donnée déjà convertie.
- **Marque de version** : `versionDesNoms` (une date, la plus récente des `applique`), posée à la racine de chaque
  donnée que la conversion a changée. Une par fichier, et non une pour le dossier : un fichier exporté (séance) ou
  synchronisé depuis un autre poste porte la sienne. La conversion **ne s'y fie pas** (un poste resté sur un ancien
  essai peut réécrire avec les anciens noms un fichier marqué) : la marque est une trace lisible.
- **Dossier** (`ConversionNoms.convertirDossier(textes, { chemin, ecrire })`) : les textes lus au branchement sont
  convertis ; s'il y a quelque chose à convertir, les originaux sont d'abord copiés dans
  `sauvegardes/avant-conversion-des-noms_AAAA-MM-JJ_HH-MM-SS/` au format des sauvegardes (`_en-cours.json`, les
  fichiers, `_sauvegarde.json` en dernier : restaurable depuis Réglages › Sauvegardes ; ménage des copies
  « avant… » : § 3), puis les fichiers convertis sont réécrits. Si la copie échoue, rien n'est réécrit mais les données
  rendues sont converties (l'enregistrement suivant les réécrira). Un fichier lu plus tard (un jour passé) est converti
  en mémoire seulement : il est réécrit à son prochain enregistrement.
- **Navigateur** : converti à la lecture, réécrit par l'enregistrement suivant ; pas de copie (réglages du poste, ou
  copie de secours de fichiers du dossier).

**Branchements.** Une donnée lue par son propre module (clé du navigateur, séance) l'est par un appel au module qui la
lit : `coeur/encre.js` (`navigateur:encre`), `atelier/atelier.js` (`navigateur:atelier-brouillon`),
`tableaux/tableaux-seances.js` (`fichier:seance-tableau`, `Tableau.restaurer`), `preparer/plan-de-classe.js` (`fichier:plan`,
`Plan.planDuFichier` : « Ouvrir un fichier » de Plan de classe) et `rituels/seances.js` (`fichier:seance-rituels`,
`RitSeances.lire`, avant la validation). Les fichiers gérés par `Store` le sont dans `coeur/stockage-fichiers.js`
(4 décembre 2026) : `Store.charger` passe les textes lus à `ConversionNoms.convertirDossier` (copie, puis réécriture)
avant de les donner aux modules, et toute valeur tirée d'un `JSON.parse` (copie du navigateur, IndexedDB, fichier d'un
jour passé, fichier relu après une reprise) passe par `Store.convertir(clé, valeur)`.

**Inventaire des écritures (4 décembre 2026).** Formes proposées (sans `applique`) pour les propriétés courtes
enregistrées qui n'étaient pas couvertes, chemins vérifiés sur de vraies données (`tests/logique/conversion-table.test.js`) :

| Où | Anciens noms → nouveaux (forme) |
|---|---|
| `prefs.prep.compteurs` | `l1`, `l2`, `nb` → `premiereLegende`, `secondeLegende`, `nombreCompteurs` ; `paliers[]` : `l`, `c` → `limite`, `couleur` |
| `prefs.prep.horloges` | `nb`, `cH`, `cM` → `nombreHorloges`, `couleurHeures`, `couleurMinutes` ; `heures[]` (`{h, m, s}`) : `m`, `s` → `minutes`, `sens` |
| `prefs.prep.graphisme.frises[]`, `prefs.prep.cartes.reperes[]` | `c` → `couleur` ; `lo`, `la` → `longitude`, `latitude` |
| `prefs.prep.conjug` | `pers`, `exos` → `personnes`, `exercices` ; `tirage.*[]` : `v`, `t`, `s`, `ta`, `tb`, `s2` → `verbe`, `temps`, `sujet`, `tempsDepart`, `tempsArrivee`, `secondSujet` ; sujet : `p`, `g`, `t` → `personne`, `genre`, `texte` |
| `prefs.modeleEcriture`, `prefs.modelesEcritureSauves[].modele` | `nb` → `nombreParPage` |
| `prefs.docZoom.<document>` | `z` → `zoom` (forme `zoomDocument`, appliquée) |
| `prefs.numeration` | `cl` → `classes` (forme `reglagesNumeration`) |
| `prefs.tableau.ops.liste[]` | `op`, `a`, `b` (forme `operationsTableau`) |
| `prefs.tableau.manipuler` (ancienne place, relue par `Manipuler.lireReglages`) | formes de Manipuler, comme `prefs.manipuler` |
| `prefs.rituels` | `pb` → `problemes` (forme `reglagesRituels`, appliquée le 4 décembre 2026) |
| `prefs.profils.<niveau>` | `pb` → `problemes` (forme `profilNiveau`, appliquée le 4 décembre 2026) |
| séries de rituels : séance (`series.*`, `verrous.*.data`), `prefs.rituels.verrous.*.data` | cartes `q`, `r`, `e` → `question`, `reponse`, `explication` et calcul `ex` → `exemple` (formes `questionRituel` et `serieCalcul`, appliquées le 4 décembre 2026) ; nombre et fleur `nd` → `decimales` (forme `nombreTire`) ; lecture `l` → `mots` (forme `listeMotsRituel`) (appliquées le 4 décembre 2026) ; problème `txt`, `rep`, `calc`, `res`, `sch`, `qte`, `reg`, `e`, `t`, `cat` → `texte`, `reponse`, `calculs`, `resultat`, `schemas`, `quantites`, `verification`, `pictogramme`, `typeProbleme`, `categorie` ; schéma `l`, `nq` → `comparees`, `nombreInconnu` ; quantité d'un schéma `v`, `q`, `l` → `valeur`, `inconnue`, `etiquette` (formes `problemeTire`, `schemaProbleme` et `valeurSchema`, appliquées le 4 décembre 2026) |
| séance de rituels (racine) | `cfg`, `ui`, `locks` → `configuration`, `affichage`, `verrous` (forme `seanceRituels`, appliquée le 4 décembre 2026) |
| séance de rituels : `flash`, `flash.serie[]`, `ui` | `rep`, `nb`, `k` → `representation`, `cartesMontrees`, `rangCarte` (formes `flashSeance` et `carteFlash`, appliquées le 4 décembre 2026) ; `ui.pb` → `affichage.problemes` (`ui.pb` → `ui.problemes` appliqué le 4 décembre 2026 : forme `affichageSeanceRituels`) |
| `edt.alertes[]` (`{f, n, m}`) | `f`, `m` → `feuille`, `message` (forme `alerteImport`, appliquée ; `n` gardé) |
| créneau (`edt`, `cj`) | `ab` → `lettreSemaine` (avec `b` → `enSemaineB`) |
| `structure.scenarios[]` | `niveaux[].eff` → `effectif` ; `classes[]` : `ens`, `rep` → `enseignant`, `repartition` |
| plan de classe exporté (`fichier:plan`) | formes `sallePlan`, `meublePlan` (appliquées), `reglePlan` |

**Noms abrégés de plus de deux lettres (13 décembre 2026).** Formes appliquées le 13 décembre 2026, contrôlées
par `tests/logique/conversion-noms-abreges.test.js` :

| Où | Anciens noms → nouveaux (forme) |
|---|---|
| créneau (`edt`, `cj`) | `ress`, `niv` → `ressources`, `variantesParNiveau` (`creneauDocumentsEtNiveaux`) |
| fichier du jour (`deroule`), journal de l'assistant (`actions.journal[].donnees`) | `cur` → `enCours` (`derouleJournee`) |
| éléments de l'Atelier (fiches, fiche en cours) | `num` → `numero` ; tableau : `cols`, `col1` → `colonnes`, `largeurPremiereColonne` ; numération : `cols` → `rangs` ; opération : `res` → `avecResultat` |
| éléments posés des tableaux (`blanc`, `lignesEl` ; réglages et séance) | `txt` → `texte` (`elementTableau`) |
| `prefs.tableau.ops` et `ops.liste[]` (réglages et séance) | `sel`, `dec`, `prec`, `explic`, `illus` → `operationChoisie`, `decimales`, `decimalesDuQuotient`, `avecExplication`, `avecIllustration` |
| `prefs.rituels` (avec `progressionReglages.*`, `progressionAvant`) et `reglages` d'une séance | `nbSource`, `nbChoisi`, `flSource`, `flChoisi` → `sourceDuNombre`, `nombreChoisi`, `sourceDeLaFleur`, `nombreChoisiPourLaFleur` ; `flash.reps` → `flash.representations` |
| `structure.scenarios[]` | `gen` → `generation` ; `gen.nbVoulus` → `generation.classesVoulues` |
| `resultats.lsu` | `nbPer`, `dir`, `ens` → `nombrePeriodes`, `direction`, `enseignant` (`livretScolaire` ; les deux derniers sont ensuite effacés) |

Restent sous leur nom (identifiants ou codes, non des noms de propriétés) : les noms des rituels en clé (`series.pb`,
`verrous.pb`, `visibles`), `k` d'un schéma de problème (`pt`, `comp`, `mult`), les représentations du Flash (`de`…).

Un format se renomme à la main, avec sa conversion (`coeur/conversion-noms.js`).

## 5 ter. Numéro de format et migrations (14 décembre 2026)

Le dossier de la classe porte un **numéro de format** : `reglages/format.json` = `{"formatVersion": 2}`. Le numéro et
les migrations sont dans `coeur/format-dossier.js` (`FormatDossier`) ; le stockage les applique (`Store.verifierFormat`,
`Store.migrer`, `Store.garderEnConflit`) ; ce code est dans `coeur/stockage-format.js`. Avant chaque écriture, le numéro n'est relu que s'il date de plus de 30 secondes (`Store.DELAI_VERIFICATION`) : une lecture à chaque écriture retardait la prise de ce qui attend d'être enregistré. Contrôle : `tests/format_dossier.py`, `tests/logique/format-dossier.test.js`.

| Format | Écrit par | Ce qui le distingue |
|---|---|---|
| 1 (sans numéro) | Glacis 6.0.0, 6.0.1 et les essais d'avant | pas de `reglages/format.json` ; en 6.0.0, les noms abrégés du 13 décembre 2026 (`cur`, `ress`, `niv`, `nbPer`… : § 5 bis) ; avant le 4 décembre 2026, les noms courts (`c`, `nb`, `t`…) |
| 2 | Glacis 6.0.2 et après | les noms entiers de la table `coeur/noms-des-formats.js` ; `reglages/format.json` écrit |

- **Au branchement**, Glacis lit le numéro (un fichier à moitié écrit, ou dont la lecture est refusée, est relu après une
  courte attente ; son texte illisible compte comme absent et l'erreur est notée ; une lecture toujours refusée débranche le
  dossier, qui pourrait venir d'une version plus récente).
  - **Plus petit** que le sien (ou absent) : les migrations à faire passent **dans l'ordre** (`FormatDossier.MIGRATIONS`,
    rangées par numéro : `depuis` → `vers`). Chacune copie d'abord, dans `sauvegardes/avant-…`, les fichiers qu'elle
    change (copie restaurable depuis Réglages › Sauvegardes), puis les réécrit. Le numéro de la version est écrit ensuite,
    seulement si toutes ont réussi (sinon, elles sont refaites à l'ouverture suivante).
  - **Égal** : rien à faire (sauf les migrations « à chaque lecture », ci-dessous).
  - **Plus grand** : **lecture seule**. Les données se lisent ; rien n'est écrit dans le dossier (`Store.dir` devient un
    dossier qui refuse toute écriture : aucun fichier écrit, créé, déplacé ou effacé, aucun sous-dossier créé ; pas de
    fichier de poste, pas de sauvegarde automatique, pas de copie « à verser » du navigateur). Ce qui a été fait
    sans le dossier et attend dans le navigateur y reste tel quel : il passera dans le dossier après la mise à jour de
    Glacis. Ce qui change pendant la lecture seule reste en mémoire, thèmes compris : rien
    n'est noté pour plus tard. Message : « Ce dossier a été enregistré par une version plus récente de Glacis… Mettez Glacis à jour »
    (au plus toutes les dix minutes ; noté dans le journal des erreurs). Seule la page `Glacis.html` rangée dans le dossier
    peut être remplacée par la mise à jour (`MiseAJour.enregistrer`), puisque c'est elle que le message demande.
- **Pendant le travail** (deux postes de versions différentes) : avant chaque enregistrement, `Store.vider` relit le
  numéro. Si un poste plus récent a fait passer le dossier à un format plus grand, ce poste n'écrit plus : ce qu'il
  allait enregistrer est copié à côté (`<fichier>.conflit-AAAA-MM-JJ-HHMMSS`), ou gardé dans le navigateur si le dossier
  refuse la copie, puis il passe en lecture seule.
- **Migration 1 → 2** : la conversion des noms (§ 5 bis, `ConversionNoms.convertirDossier` ; copie
  `sauvegardes/avant-conversion-des-noms_…`). Elle est **refaite à chaque lecture**, quel que soit le numéro : un poste
  resté en 6.0.0 ou 6.0.1 ne connaît pas le numéro et peut encore écrire l'ancienne forme dans un dossier au format 2 ;
  la conversion ne change rien à une donnée déjà convertie.
- **Ajouter un format** : écrire la migration à la suite de `MIGRATIONS` (`depuis` = l'actuel, `vers` = l'actuel + 1, copie
  restaurable avant de réécrire), monter `FORMAT_ACTUEL`, ajouter un dossier témoin de l'ancien format dans
  `tests/dossiers-anciens/` (écrit par la vraie page publiée), compléter ce tableau. Une version plus ancienne ouvrira
  alors le dossier en lecture seule : la migration ne se fait que dans un envoi annoncé dans les notes de version.

## 6. Données sensibles

Prénoms, absences et motifs, cantine, résultats, appréciations, notice (PAI, santé) sont des **données personnelles
d'élèves**. Elles ne quittent jamais le dossier de la classe, ne sont jamais écrites dans le dépôt, dans un test, dans
une capture partagée ou dans le journal. Voir [`../SECURITE_ET_CONFIDENTIALITE.md`](../SECURITE_ET_CONFIDENTIALITE.md).

### Préférences de l’assistant (depuis 5.0.4)

Champ facultatif `prefs.assistant`, dans le fichier existant `reglages/preferences.json` :
`{masques:[identifiantDeRegle], plusTard:{"regle:AAAA-MM-JJ[:demi]":dateEnMillisecondes}}`.
Les masques portent sur un type de conseil (les neuf règles de `Assistant.REGLES`, dont `version` et `edt-excel` depuis le 12 novembre 2026) ; « Plus tard » porte sur une occurrence datée, pendant
15 minutes, d’après `maintenant()`. Les délais expirés sont retirés à la prochaine modification.
« Réafficher les conseils » vide masques et délais. Aucun historique des conseils ni donnée d’élève n’est ajouté.
Le cache de vérification des pièces jointes reste en mémoire et est invalidé à l’ouverture, au clic
Actualiser, au changement de dossier ou après `rafraichir`. Aucun nouveau fichier ni clé du navigateur. La sonde, le point du jour
et la pastille (12 novembre 2026) ne lisent que ce qui est déjà en mémoire ou dans le dossier et n’écrivent rien.

### Registre d'actions de l’assistant (12 novembre 2026)

Champ facultatif `prefs.actions`, dans `reglages/preferences.json` (`coeur/actions.js`) :
`{modes:{identifiantDAction:"non"|"proposer"|"auto"}, journal:[{n, cle, id, date, texte, auto?, vu?, annule?, donnees?}]}`.
`modes` : absent = mode de départ de l'action (« Proposer »). `journal` : les **40 dernières** actions faites par
l'assistant (`n` numéro, `cle` occurrence comme `metiers:2026-11-09`, `date` date ISO (écrite `t` avant le 4 décembre 2026, convertie à la lecture : § 5 bis), `texte` court, `auto` faite seule,
`vu` lue dans l'assistant, `annule`, `donnees` de quoi annuler : une date, des rangs ou identifiants d'activités, un lundi).
**Ni prénom ni note** : les actions écrivent leurs effets dans les fichiers habituels (`suivi/AAAA-MM-JJ.json`,
`cahier-journal/journees.json`, `reglages/metiers.json`, `rapports/`, `sauvegardes/`, `cahier-journal/*.docx`, `Applis/`),
par les fonctions des modules concernés. Aucun nouveau fichier ; une clé du navigateur depuis le lot 6 (`glacis-erreurs-vu`).


## Ajouts rétrocompatibles des tableaux et absences prévues (essai du 7 novembre 2026)

- `prefs.manipuler` (17 novembre 2026, outils à manipuler du menu Outils, `outils/manipuler.js`) : `boites` (dont `libres` : `[{x, y, couleur}]`, les jetons posés librement en fractions de la boîte ; `couleur` s'écrivait `c` avant le 4 décembre 2026, convertie à la lecture : § 5 bis), `balance` (`{gauche, droite, cale, voir}` : les poids accrochés à chaque plateau ; `gauche` et `droite` s'écrivaient `g` et `d` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `triangle` (`{ops, valeurs, rotation, estRetourne, autre}` ; `valeurs`, `rotation` et `estRetourne` s'écrivaient `v`, `r` et `f` avant le 4 décembre 2026, convertis à la lecture : § 5 bis ; formats dans l'en-tête de chaque module) et `reglettes` (`outils/reglettes.js`) = `{reglettes:[{numero, longueur, x, y}], gamme, afficherNombres, unites, quad, regle, calc, comparer}` : `longueur` de la réglette (1 à 10), `x`, `y` case de son bout gauche sur le tapis (entiers, 0 à 60 et 0 à 30), `numero` propre à chaque réglette (`reglettes`, `afficherNombres`, `longueur` et `numero` s'écrivaient `r`, `nb`, `v` et `k` avant le 4 décembre 2026, convertis à la lecture : § 5 bis) ; `gamme` 5 ou 10 (réglettes de la boîte) ; le reste, l'affichage. Relu et borné par `rgPrefs` (deux réglettes sur une même case : la seconde est retirée ; 150 au plus). Ajout rétrocompatible : sans `reglettes`, tapis vide.
- `prefs.tableau.geometrie` : `mine` (`crayon` = gris crayonné, par défaut depuis le 10 novembre 2026 ; `stylo` = crayon de couleur `couleur`), `epaisseur`, `ecartement` (dernier écartement du compas, 1 à 10 cm par demi-centimètre, 3 par défaut), `zoom` (degré parmi 0,5 · 0,75 · 1 · 1,25 · 1,5 · 2 · 2,5 · 3 ; 1 par défaut ; le déplacement de la vue agrandie n’est pas enregistré) ; `figures` conserve les formes anciennes et ajoute `equerre`, `compas`, `trace`. Instruments : `longueur` et `rayon` en unités du tableau (50 unités par graduation cm) ; position `x`, `y`, `angle`. Un `trace` contient `points` (couples de coordonnées locales), `couleur`, `epaisseur`, `mine`. La rotation des instruments conserve leur centre. Les anciens instruments sans taille conservent leur dimension par défaut.
- `prefs.tableau.blanc.elements` : les bulles conservent `texte` (écrit `txt` avant le 13 décembre 2026) séparé par retours à la ligne, `lignes` (1 à 12), `taille` (taille de l’écriture en rem, 2,6 pour une nouvelle bulle), et `largeur` en rem (34 pour une nouvelle bulle). Les éléments `fleche` ont `forme` (`simple`, `double`, `courbe`, `coude`), `couleur`, `trait` en pixels, `x`, `y`, `dx`, `dy` en fractions des dimensions du tableau, et (10 novembre 2026, facultatifs) `courbure` (flèche courbe, 0,35 si absente) et `coude` (place du coude en fraction de la largeur ; absente = coude au bout, comme les anciennes flèches ; 0,5 pour une nouvelle flèche coudée). `prefs.tableau.blanc.reglure` (`seyes` par défaut, `simple`, `carreaux`, `uni`) : réglure des bulles ; `prefs.tableau.blanc.styleFleche` = `{forme, couleur, trait}` : style de la prochaine flèche. La sélection est temporaire, hors données. Les séances conservent ces éléments par le format existant ; aucun changement de version du format.
- `prefs.tableau.maths` (10 novembre 2026, rétrocompatible) : `selForme` (`libre` / `rect` / `ovale`, rectangle par défaut) pour la sélection de zone (clic maintenu dans le vide, réglée dans les Réglages de la Numération ; l’outil « Sélectionner » n’existe plus) et `paquetForme` (forme libre par défaut) pour « Faire un paquet » ; `boitesStyle.repr` accepte aussi `buchettes`, `perles`, `monnaie` ; `zoom` (un degré parmi 0,5 · 0,75 · 1 · 1,25 · 1,5 · 2 · 2,5 · 3 ; 1 par défaut) qui multiplie la taille de case du niveau ; `boitesStyle.couleursDesRangs` = `{u, d, c, m}` (écrit `coulR` avant le 4 décembre 2026, converti à la lecture : § 5 bis ; couleur de chaque rang, sinon `boitesStyle.couleur` commune comme avant) et `boitesStyle.fond` (fond des boîtes de dix et des cadres, blanc par défaut).
- `prefs.tableau.maths` (20 novembre 2026, rétrocompatible) : `garderCouleurs` (faux : un paquet prend la couleur de son rang ; absent ou vrai : il garde les couleurs de ses éléments) et `pinceau` (couleur de l'outil « Colorier », `""` pour « D'origine ») ; dans `manip.items`, une unité peut avoir `c` (sa couleur choisie) et une dizaine, centaine ou millier `cs` : une couleur pour tout l'élément, ou la liste des 10 éléments qui l'ont formé, dans l'ordre de leurs places (unité : son rang `k` ou sa couleur ; dizaine, centaine : `null` pour l'élément ordinaire, une couleur ou à son tour 10 descriptions). Une dizaine ou une centaine formée par un paquet peut avoir `sens` (`h` couchée, `v` debout, 3 décembre 2026) : le sens de l'alignement de ses éléments (`tableaux/manipulation-paquets.js`), qui l'emporte sur le réglage « debout / couché » ; sans `sens`, elle suit le réglage. Sans `c` ni `cs`, l'élément a la couleur de son rang, comme avant (`tableaux/manipulation.js`).
- `prefs.tableau.maths` (24 décembre 2026, rétrocompatible) : plusieurs nombres dans le tableau de numération (`tableaux/nombres-concurrents.js`). Le premier garde ses champs `unites`, `diz`, `cent`, `mill` ; `nombresEnPlus` (liste de un ou deux nombres) porte les suivants ; `nombreActif` (0 à 2 : celui qu'on règle), `actionDesNombres` (`comparer` : séparés, un couloir chacun ; toute autre valeur, dont `reunir` des premières bêtas de la 6.2, ou rien : fond commun), `additionForme` (1er janvier 2027 ; `libre`, `rect` ou `ovale`, forme libre par défaut : le tracé d'« Additionner »), `representationsDifferentes` (vrai : une forme différente proposée d'office à chacun) et `stylesDesNombres` (une entrée par ligne, posée ou pas encore : `{couleur, repr, forme, sens}`, tous facultatifs ; une forme choisie s'applique dans tous les cas, même à un nombre seul). Dans `manip.items`, `nombre` (1 ou 2) est la place du nombre d'un élément, absent pour le premier ; `provenance` (dix places, emboîtées pour une centaine) dit à qui est chaque élément d'un paquet fait de plusieurs nombres. Avec un seul nombre, aucun de ces champs n'est écrit, sauf l'aspect si on l'a choisi pour un nombre en particulier ; une version plus ancienne relit le premier nombre et ignore le reste. Plus lus depuis le 1er janvier 2027, acceptés dans une ancienne séance : `additionMontree`, `reponseMontree`.
- `jour:AAAA-MM-JJ` accepte les dates futures avec la structure `appel` existante : absences du matin et de l’après-midi distinctes, motifs/notes conservés, `valide:null`. Aucun nouveau fichier ni clé. `absents()` lit la demi-journée courante depuis `appel`, avec repli sur l’ancien `absents`. Au changement de date, la boucle commune charge le fichier du nouveau jour avant de rendre les présents. Les statistiques ne parcourent que les demi-journées déjà commencées ; la grille distingue les absences futures en bleu.

Le volet gauche, l’onglet d’aide, la recherche, les filtres et le contexte restent en mémoire de
session : aucune nouvelle clé ni fichier. La bulle démarre repliée ; son maintien au clic ou par épingle est temporaire, sans clé du navigateur. Les parcours détaillés prennent
un instantané temporaire de navigation ; ils restaurent les préférences tableau/rituels en
conservant les autres préférences (par exemple une sauvegarde survenue pendant le parcours).

### Effacements locaux — 8 novembre 2026

Les éléments du matériel de numération posés sur le tableau, `prefs.tableau.maths.manip.items` : `{id, rang, x, y, numero, couleur, couleurs, sens, nombre}` ; `rang` : `u`, `d`, `c` ou `m` ; `numero` : la place d'une unité dans sa dizaine (0 à 9) ; `couleur` (une unité) ou `couleurs` (un élément plus haut : une couleur, ou la liste de celles de ses éléments) quand l'élément n'a pas la couleur de son rang. Écrits `r`, `k`, `c` et `cs` avant le 4 décembre 2026, convertis à la lecture : § 5 bis.

Les réglages de numération `prefs.numeration` (et `numeration` de chaque `prefs.profils.<niveau>`) : `{rang, chiffres, flechesHautBas, flechesGaucheDroite}`, un code de rang (`u`, `d`, `c`, `m`) chacun : le rang le plus haut, puis le rang changé par les touches 0 à 9 et par les flèches ↑ ↓ et ← → ; `prefs.numeration` porte aussi `classes` (`{niveau: vrai | faux}`, les classes des nombres montrées par l'outil Tableau de numération). Écrits `hb`, `gd` et `cl` avant le 4 décembre 2026, convertis à la lecture : § 5 bis.

Les opérations posées de `prefs.tableau.ops` : réglages communs (`chiffresPremier`, `chiffresSecond`, `decimales`, `avecExplication`, `taille`, `signe`, `colonnes`, `nombre`) et `liste:[{operation, premier, second, decimalesDuQuotient, posees, multiples, avecIllustration}]` (une par opération, 4 au plus), `operationChoisie` (l'opération choisie) ; `operation` : `add`, `cas`, `comp`, `mul` ou `div` ; `premier` et `second` : les deux nombres, en texte. Écrits `op`, `a`, `b`, `ca` et `cb` avant le 4 décembre 2026 ; `dec`, `explic`, `prec`, `illus` et `sel` avant le 13 décembre 2026 ; convertis à la lecture : § 5 bis.

Une marque à main levée de `prefs.tableau.lignes.marques` : `{outil, couleur, points:[[x,y],…]}` (`outil` : `regle` ou `surl`, le trait ou le surligneur ; écrits `k`, `c` et `p` avant le 4 décembre 2026, convertis à la lecture : § 5 bis).

Les figures de `prefs.tableau.geometrie.figures` (hors instruments) et chaque marque de `prefs.tableau.lignes.marques` peuvent ajouter `effacements:[{trajet:[[x,y],…],rayonX,rayonY}]` (écrits `p`, `rx` et `ry` avant le 4 décembre 2026, convertis à la lecture : § 5 bis). `trajet` décrit le trajet de la gomme, en fractions de l’espace local ; `rayonX` et `rayonY` sont les rayons normalisés. Pour la géométrie, l’espace est 1000 × 600 avant la translation/rotation de la figure ; pour les lignages, la largeur et la hauteur de la feuille au moment du geste. Les masques suivent les objets et les changements de dimensions. Les données originales du tracé restent présentes ; un tracé ajouté ensuite ne reçoit pas les anciennes découpes.

`prefs.tableau.lignes.effacements` est un dictionnaire de découpes des bandes colorées : clés `r:m12` / `r:p12` pour `remplis`, `l:3` pour les anciennes `couleursL`. Les couleurs restent des chaînes dans leurs dictionnaires historiques ; seuls ces champs facultatifs s’ajoutent. Remplir une bande remet à zéro ses découpes ; corbeille et Tout effacer les retirent, Annuler les restaure. Les séances enregistrent ces champs via le format existant, sans nouvelle clé Store ni fichier de données.

### Figures mesurées de géométrie (essai du 8 novembre 2026)

Les figures gardent le format existant (`type`, position, dimensions, angle, couleur et remplissage). Les nouveaux triangles peuvent ajouter `sommets:[[x,y],…]` dans le repère local ; les anciens triangles sans sommets conservent leur rendu. Toute figure peut ajouter `mesures:[{x,y,texte}]` pour les annotations locales, qui suivent translation, rotation, découpes et séances. Aucun changement de clé Store ni migration. Le générateur et les instruments utilisent 50 unités SVG par centimètre du tableau, indépendamment des centimètres physiques de l’écran.


### Encre du mode TBI — 17 novembre 2026

Chaque tableau peut garder `encre:[trait, …]` dans ses réglages : `prefs.tableau.blanc.encre`, `lignesEl.encre`, `maths.encre`, `ops.encre`, `lecture.encre`, `geometrie.encre` (ajout rétrocompatible : sans `encre`, pas d'encre). Un trait : `{outil:"s"|"h", couleur:"#rrggbb", epaisseur:nombre, valeursParPoint:2|3, points:"x,y,…"}` (écrits `o`, `c`, `e`, `k`, `p` avant le 4 décembre 2026, convertis à la lecture : § 5 bis) ; `outil` stylo ou surligneur, `epaisseur` en millièmes de la hauteur de la zone du tableau, `x` et `y` en dix-millièmes de sa largeur et de sa hauteur (entiers), et pour `valeursParPoint:3` (stylet) un troisième nombre par point, l'appui (50 = moyen). Les points sont une seule chaîne pour rester légers et passer `Tableau.refusFichier` (une valeur par trait). Les séances (`documents/tableaux/*.tableau.json`) les emportent avec les réglages. L'encre de la surcouche des autres écrans ne quitte pas la mémoire de la page (aucun fichier, aucune clé).
