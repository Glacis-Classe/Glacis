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
| **IndexedDB** `glacis` (magasin `kv`) | poignée du dossier choisi (`dossier`), grosses données (`store:themes`, `store:sons`, `store:atelier`), fiche en cours de l'Atelier (`atelier:brouillon`), images des outils personnels, notice du remplaçant | § 4 |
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
| `prefs` | `reglages/preferences.json` | `coeur/preferences.js` (`Prefs.ecrire`, une section par module : § 2.1 bis) | **réglages de l'interface**, rangés par domaine : `theme`, `themeAuto` (figé à faux), `themeCollection`, `themesMasques`, `classe` (nom de la classe), `codeHash`, `tableau` (`type`, `lignes`, `maths`, `ops`…), `tableauPages`, `tableauxMasques`, `rituels` (dont `series` : `{calcul, fluence, nombre, date, flash, lecture, mot}`, chacun `{n, minuteur, questions: {niveau: [clés]}}` : nombre d'éléments, minuteur en secondes lancé avec chaque nouvelle série, questions choisies par niveau ; `lecture.duree` (secondes d'affichage, 0 : selon le palier), `mot.couleurs` (réglure ciel, herbe, terre, vrai par défaut), `mot.copie` (temps de copie en secondes) (15 novembre 2026, socle commun `RitSerie`) ; l'ancien `calcul : {n, minuteur}` de l'essai 5.2.44 est relu puis rangé dans `series.calcul`), `rituelSeances`, `numeration`, `raccourcis` (20 novembre 2026, touches choisies dans Réglages › Aide et raccourcis, `accompagnement/raccourcis.js` › `Raccourcis` : `{id: lettre}` où `id` est `journee`, `rituels`, `tableau`, `outils`, `tirage`, `preparer`, `resultats`, `reglages`, `documents`, `calendrier`, `minuteur`, `ecran` ou `projecteur`, et la lettre `A` à `Z`, ou `""` pour aucune touche ; seules les touches changées y sont, absent : touches d'origine), `minuteur`, `horloge`, `chrono`, `thermo`, `conversion`, `droite` (`{debut, pas, graduations, nombres, mode}` ; `graduations` s'écrivait `nb` avant le 4 décembre 2026, converti à la lecture : § 5 bis), `comparer` (`{premier, second, mode, max, signe, ecart}` : les deux nombres comparés ; `premier` et `second` s'écrivaient `a` et `b` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `fractions`, `monnaie`, `balance`, `multiplication` (`{n, tables, mode, baton, tablette}` : jusqu'à quelle table, tables choisies pour le Flash, mode de la fenêtre `table`, `baton` ou `tablette` ; `baton` = `{table}` (2 à 10) ; `tablette` = `{apparence, rangees, colonnes}` (apparence `chocolat`, `cubes`, `jetons` ou `quadrillage`, de 1 à 10 rangées et colonnes) ; `outils/table-multiplication.js`), `tabNombres`, `echecs` (ancien tableau Échecs, retiré le 11 novembre 2026 : gardé mais plus lu), `ecriture`, `syllabes`, `liens` (sites : `nom`, `url`, `barre` (menu « Sites »), `ouverture` (« navigateur » : navigateur par défaut, choix des nouveaux sites depuis le 14 novembre 2026 ; « ici » ; « fenetre » ; absent : ancien `fenetre` vrai ou faux), `micro`, `papier`, `icone`, `couleur`, `lettres` ; aucun site ajouté d'office depuis le 18 novembre 2026 ; `liensV` = 2 : l'ancien site imposé, ajouté quand `liensV` valait 1, a été retiré une fois par `nettoyerLiens`), `outilsMasques`, `projecteur` (`{forme, largeur, hauteur, obscurite}` : forme `rond` ou `rectangle`, taille en pixels de 80 à 900, obscurité `leger`, `moyen` ou `noir` ; `outils/projecteur.js`), `applis` (`base`, `dossiers`, `masquees` : panneau Applis de l'application Windows), `dock` (`epingles` : clés des outils, applis, fonctions, sites (« s:adresse ») et documents (« e:chemin » depuis `documents`) gardés dans le dock de navigation, `coeur/lanceur.js` ; absent : Élèves, Préparer, Résultats ; `atelier` : 1 quand l'Atelier a déjà rejoint les épinglés (20 novembre 2026), retiré ensuite il le reste), `groupes`, `profils` (cours double), `prep`, `preparerMasques`, `preparerBilanOuvert`, `edtDecaler` (« Décaler la suite » de la grille, vrai par défaut), `edtEcart`, `boiteOutils` (`{gardee}` : la boîte à outils reste ouverte quand on y prend un outil ; `outils/outils.js`), `edtChrono` (calque de chronobiologie de Préparer, faux par défaut ; `preparer/edt-chrono.js`) (écart aux horaires officiels affiché sous la grille, faux par défaut : décision D4), `transition` (`{actif, minutes, son, delai}` : fin d'activité annoncée sur l'Accueil, `actif` faux par défaut ; `delai` : minutes au-delà du temps prévu avant de proposer la validation de l'activité, 5 par défaut), `accueil` (`{version:1, widgets:[{type, x, y, taille}]}` (`type` s'écrivait `t` avant le 4 décembre 2026, converti à la lecture : § 5 bis) : disposition de l'Accueil à widgets, 5.2.11 ; `type` parmi `maintenant`, `ensuite`, `journee`, `horloge`, `date`, `raccourcis`, `postit`, `minuteur`, `tirage`, `metiers`, `rappels`, `nombre`, `calcul`, `devoirs`, `jaifini`, `agenda`, `mot`, `phrase`, `cejour`, `carte`, `oeuvre` (`mot` et `phrase` n'ont aucune donnée propre : ils lisent et écrivent `rituel` du jour) ; `x`, `y` : colonne et ligne de 1 à 4 ; `taille` : `petit`, `moyen` ou `grand` selon le widget ; absente = disposition de départ (« Disposition de départ » ne retire que `widgets`) ; `postit` = `{texte, couleur, migre}` (couleur `jaune`, `rose`, `bleu` ou `vert`), le texte de l'ancien widget Post-it, devenu une note des Rappels au premier affichage du widget Notes (`migre` : l'identifiant de cette note ; 14 novembre 2026), `notes` = `{ids:[…]}`, les notes des Rappels posées sur le widget Notes, dans l'ordre (six au plus) ; `devoirs` = `{"AAAA-MM-JJ": texte}` (une ligne par devoir, par jour de classe, élagués après soixante jours) ; `jaifini` = texte de la liste « J'ai fini » (absent = liste de départ) ; `culture` = `{jour:"AAAA-MM-JJ", decalages:{cejour, carte, oeuvre}}` (`decalages` s'écrivait `d` avant le 4 décembre 2026, converti à la lecture : § 5 bis), les décalages « Autre » des widgets Culture pour ce jour seulement (un autre jour : choix du jour sans décalage) ; `cejour` = `{"MM-JJ": texte}`, le fait écrit par l'enseignant pour une date (« 1907 : … » donne l'année ; 600 caractères au plus) ; `oeuvresImages` = `{idŒuvre: "documents/accueil/oeuvres/<id>.<ext>"}`, l'image associée par l'enseignant à une œuvre ; une entrée inconnue, une taille non permise ou un chevauchement sont corrigés à la lecture), `modeleEcriture`, `modelesEcritureSauves`, `rappelsVolume`, `rappelsOnglet`, `docZoom`, `dockEpingle`, `projectionContrastee`, `infosRemplacant`, `maj` (`auto`, `essais` (versions d'essai proposées seulement si vrai, case de Réglages › Mises à jour, 19 novembre 2026), `adresse`, `derniere` (l'heure de la dernière recherche, en millisecondes : `Date.now()`), `annoncee` ; l'ancien `canal` est ignoré), `derniereSauvegarde`, `sauvegardeDocuments` (case « Inclure les documents » des sauvegardes, faux par défaut, 13 décembre 2026) |
| `eleves` | `reglages/eleves.json` | `eleves/classe.js` (`Classe.enregistrer`, `Classe.modifier`) | `liste` (prénoms dans l'ordre de l'appel), `horsTirage`, `niveaux` (`["CP"]`, `["CP","CE1"]`…), `niveau` (`{prénom: "CE1"}`), `dates` (`{prénom: {entree, sortie}}`), `anciens` (élèves partis), `oublies` (prénoms encore écrits dans des données mais laissés de côté : ils ne sont plus proposés à rattacher) |
| `tirage` | `reglages/tirage.json` | `eleves/tirage.js` | `passes` (déjà tirés dans le tour), `nombre` |
| `cantine` | `reglages/cantine.json` | `eleves/cantine.js` | `habitudes` (`{lundi: [prénoms]}`), `inscriptions` (`{"AAAA-MM-JJ": [prénoms]}`) |
| `edt` | `reglages/emploi-du-temps.json` | `journee/edt-modele.js` (écrit par `EdtDonnees.ecrireEdt` ; défaut de l'édition Remplaçant : `EdtDonnees.enregistrerEdt`) | semaine type : `version`, `jours` (`{lundi: [créneau]}`), `variantes` : les **périodes particulières** (`[{id, nom, du, au, jour, portee, creneaux}]` ; `jour` : `"lundi"`… ou `"tous"` ; `portee` : `"creneaux"` (ses activités remplacent celles qu'elles chevauchent) ou `"journee"` ; créées dans Préparer › Emploi du temps ou lues dans la feuille « Variantes »), `types`, `source` (`"xlsx"` si l'emploi du temps est venu d'un fichier Excel), `importe` (`{fichier, quand, format}` : dernier import, `format` `"liste"` (modèle) ou `"grille"`), `exporte` (date du dernier export), `fichier` (`nom`, `modif`, `taille` du fichier du dossier lors du dernier import ou export : un fichier modifié depuis n'est remplacé par l'export qu'après accord), `alertes` (lignes à vérifier du dernier import), `cibles` (`{niveau: {domaine: minutes}}` : cibles horaires modifiées ; absentes, ce sont les horaires officiels du niveau ; domaines `fr`, `ma`, `lv`, `eps`, `art`, `qlm` ou `sci` et `hge` selon la grille), `alternance` (`{actif, debut}` : semaines A et B, désactivées par défaut ; `debut` = première semaine A, par défaut la rentrée). `cibles` et `alternance` sont gardées par un import Excel. Les clés `lu`, `modifApp`, `fichierEcarte` des versions 5.2.0 à 5.2.6 (relecture automatique) ne sont plus écrites |
| `metiers` | `reglages/metiers.json` | `eleves/metiers.js` (`Metiers.enregistrer`) | `postes` (`[{id, nom, nb, icone}]` ; `icone` est un pictogramme ou, pour une image, `metier-<id>`), `exclus` (élèves sans métier), `semaines` (`{"AAAA-MM-JJ" (lundi): {poste: [prénoms]}}`) |
| `rappels` | `reglages/rappels.json` | `entete/rappels.js` (`Rappels.sauver` ; les notes, `entete/notes.js`, y passent) | `liste` des alarmes et notes (heure, jours, son, texte ou liste, couleur, épingle, archive, rappel visuel) |
| `sons` | `reglages/sons.json` | `entete/rappels.js` | `liste` des sons importés (gros : aussi en IndexedDB) |
| `themes` | `reglages/themes.json` (ancien) + `themes/<collection>.json` | `themes/themes-importes.js` (`Themes.enregistrer` ; les fichiers par collection : `themes/themes-dossier.js`) | `packs` (`{id: collection}`) ; enregistré par `Store.gerer` : **un fichier par collection** dans `themes/` |
| `cj` | `cahier-journal/journees.json` | `journee/edt-modele.js` (plans écrits par `EdtDonnees.ecrireCj` ; imports, bilans, archives par `EdtDonnees.enregistrerCj`) | `jours` (`{"AAAA-MM-JJ": {plan: [créneau], source, maj}}` : journées préparées), `imports` (`{fichier: date}`), `bilans` (`{"AAAA-MM-JJ" (lundi): "bilan écrit de la semaine"}`, saisi dans le rapport de la semaine), `archives` (`{"AAAA-MM-JJ": date}`) |
| `cal` | `calendrier/calendrier-AAAA-AAAA.json` (un fichier par année scolaire, choisie selon la date depuis le 12 novembre 2026 : `2026-2027`, `2027-2028`) | `calendrier/calendrier.js` | `version`, `annee`, `zone`, `debut`, `fin`, `joursClasse` (`[1,2,4,5]`), `vacances`, `feries`, `types` (étiquettes), `jours` (`{"AAAA-MM-JJ": {ecole (exception au calendrier officiel), coche, types, note…}}`) |
| `fluence` | `suivi/fluence.json` | `tableaux/fluence.js` (`Fluence.ajouterMesure`) | `mesures` : une par lecture chronométrée, `{id, date, eleve, niveau, texte, premier, mots, erreurs, secondes, mclm, prepare, unite?}` ; `unite: "syllabes"` pour le comptage du syllabaire (`mots` = syllabes lues, `mclm` = syllabes correctement lues par minute), absente pour un texte |
| `graphemes` | `reglages/graphemes-etudies.json` | `lecture/graphemes-etudies.js` (`GraphemesEtudies.ecrire`) | `coches` : graphèmes étudiés par la classe et règles de lecture cochées (`groupes`, `e-ferme`, `c-doux`) ; une seule liste pour la classe |
| `plans` | preparer/plans-de-classe.json | `preparer/plan-de-classe.js` | `plans`, `courant`, `voisins` ; `salle` : `{largeur, profondeur}` en centimètres, `meubles[].rotation` en degrés (écrits `l`, `p` et `r` avant le 4 décembre 2026, convertis à la lecture : § 5 bis) |
| `structure` | preparer/structure-ecole.json | `preparer/structure-ecole.js` | `scenarios`, `courant` |
| `fiches` | preparer/fiches-de-preparation.json | `preparer/fiches-preparation.js` | `fiches` : liste de `{id, titre, type (matière), seance, niveau, objectif, competence, materiel, phases:[{id, nom, duree (min), modalite, role, consigne}], aide, plus, bilan, cree, modifie}` ; `modalite` : « Collectif », « Individuel », « Binômes », « Groupes », « Ateliers » ou « Autonomie » (depuis le 25 décembre 2026 : l'enseignant n'est pas avec ce groupe, voir § 2.1 bis) ; une fiche est liée à une activité par une pièce jointe `{type:"fiche", id, nom}` dans `ressources` (jour préparé ou emploi du temps) |
| `atelier` | atelier/fiches.json | `atelier/atelier-fiches.js` | `fiches` : liste des fiches de l'Atelier, format au § 2.1 ter (gros : aussi en IndexedDB sans dossier) |
| `resultats` | `resultats/resultats.json` | `resultats/resultats.js` (`Resultats.enregistrer`) | `competences`, `evals` (`{compétence: {élève: {code, date}}}`, codes `A`, `PA`, `NA`, `D`, `Abs` ; écrits `v` et `d` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `note`, `niveaux`, `appr` (appréciations : `{période: {élève: {generale, disciplines, positionnements}}}` ; écrits `g`, `disc` et `pos` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `lsu` (informations du livret : `nombrePeriodes`, `direction`, `enseignant`, `eleves`… ; écrits `nbPer`, `dir` et `ens` avant le 13 décembre 2026, convertis à la lecture : § 5 bis), réglages de notation |
| `remplacement` | `suivi/remplacement.json` | `coeur/travail-remplacant.js` (`TravailRemplacant.ecrire`) | ce que le remplaçant a fait et que l'enseignant n'a pas encore revu : `jours` (`["AAAA-MM-JJ"]`), `programmes` (`{"AAAA-MM-JJ": {plan, source, maj}}` : les journées changées, affichées à la place de celles de `cj` jusqu'au choix de l'enseignant), `relais` (`{texte, jour}` : le mot pour le prochain remplaçant) |
| `jour:AAAA-MM-JJ` | `suivi/AAAA-MM-JJ.json` | `eleves/eleves-et-appel.js` (`ecrireJour`, une section par module : § 2.1 bis) | **un fichier par jour** : `date`, `absents` (demi-journée en cours), `appel` (`{matin: {absents, valide}, apm, motifs, retards}`), `cantine` (`{liste, valide, maj}`), `deroule` (`{enCours, journal: [{id, i, titre, prevu, statut, note…}]}` ; `enCours` = l'activité en cours (écrit `cur` avant le 13 décembre 2026, converti à la lecture : § 5 bis), posée par les validations de l'enseignant : `{i, id, titre, depuis, ancre?, avant?}` ou `{fin:true, depuis}` (14 novembre 2026, `journee/deroule.js`) ; `enCoursParNiveau` et `niveau` d'une entrée : cours double, § 2.1 bis ; les anciens champs `i`, `debut`, `force` sont ignorés : `id` = identifiant du créneau ; une entrée sans `id`, écrite avant la 5.2, se retrouve par son rang et son titre, statuts `fait`, `partiel`, `revoir` (24 décembre 2026 : allée au bout, notion à reprendre ; une version plus ancienne la lit comme non cochée, sans l'effacer), `nonfait`, `passe` : `journee/statuts-du-bilan.js`), `remplacements` (remplaçants des métiers), `groupes` (groupes du jour), `rituel` (`{mot, phrase}` du jour), `remplacant` (journée tenue par un remplaçant), `messageRemplacant` |

**Créneau** (élément de `edt.jours.*`, `edt.variantes.*.creneaux`, `cj.jours.*.plan`) : `{id, debut:"08:30", fin:"08:45", titre, type, icone, detail}`
et, selon les cas, `niveau` (cours double), `parallele` (activité en même temps), `variante`, `ressources`
(documents joints), `variantesParNiveau` (cours double : `{CE1: {titre, detail}}`, ce qui change pour chaque niveau ; `ress` et `niv` avant le 13 décembre 2026, convertis à la lecture : § 5 bis), `rituel` (rituel rattaché), `compte` (matière pour le volume horaire), `domaine` (« Questionner le monde » : `sci`, `hge` ou `moitie`, domaine des horaires officiels ; 20 novembre 2026), `lieu` et `intervenant` (textes libres, 40 caractères), `enseignant` (cours double ou triple, avec l'enseignant ou en autonomie : § 2.1 bis ; 6.2), pour un jour préparé (`cj.jours.*.plan`) `contenu` (« Séance du jour ») et `materiel` (« Matériel »), `b` (`{titre, type, icone, detail}` : contenu de la semaine B, lu seulement quand `edt.alternance.actif` ; `modifType` si la matière a été choisie à la main). Types : `rituel`, `francais`,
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
sections qu'elle a changées. Les deux tableaux ci-dessous sont comparés au code par `build/donnees.mjs --verifier`.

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

**Fichier du jour** (`suivi/AAAA-MM-JJ.json`) :

| Section | Écrite par |
|---|---|
| `absents` | `eleves/appel.js` |
| `appel` | `eleves/appel.js` |
| `cantine` | `eleves/cantine.js` |
| `consignes` | `journee/cours-double.js` |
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
brouillon du navigateur (§ 4.2). Les noms écrits « ancien nom » ont été renommés le 4 décembre 2026 : Glacis convertit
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
| `reglages/postes/<identifiant>.json` | `Dossier.ecrireVerrou` (chaque minute, un fichier par poste) | `{poste, id, maj}` : lus par `Dossier.lirePostes` ; un autre poste vu depuis moins de 3 min (`Dossier.autrePoste()`) suspend les écritures automatiques (métiers, actions « Automatique ») |
| `<fichier>.conflit-AAAA-MM-JJ-HHMMSS` | `Store.reprendreAilleurs`, `Store.garderEnConflit` | la version de ce poste d'un fichier qu'un autre poste a modifié en même temps (même section des deux côtés), ou qu'il allait enregistrer quand un poste plus récent a fait passer le dossier à un format qu'il ne connaît pas (§ 5 ter) ; jamais relue ni sauvegardée, à rouvrir à la main |
| `reglages/emploi-du-temps.xlsx` | `EdtXlsx` | classeur Excel au format du modèle (fourni par l'appli, intégré à la construction : Mode d'emploi, Semaine type, Variantes, Types d'activités, Listes) ; **écrit par « Exporter vers Excel »**, lu seulement par « Importer depuis Excel… » (aperçu avant d'appliquer) : jamais relu tout seul depuis le lot 3 (décision D1) |
| `reglages/outils/` | `OutilsPerso` | images des outils personnels |
| `reglages/notice-remplacant.docx` | `NoticeRangee` (`remplacant/notice-rangee.js`) | notice de l'enseignant pour le remplaçant (**sections PAI/santé repliées** à l'affichage) |
| `cahier-journal/*.docx` | `CahierJournal.scanner`, `lireCahierJournal` | cahiers journaux Word de l'enseignant, importés (lecture tolérante) ; `CahierJournalWord` crée le fichier de la semaine |
| `cahier-journal/archives/<année scolaire>/*.docx` | `ArchivesCJ` | un Word par journée passée (cahier journal et bilan, **sans prénom**), jamais écrasé, ignoré par l'import |
| `rapports/rapport-du-AAAA-MM-JJ.md`, `rapports/rapport-semaine-du-AAAA-MM-JJ.md` | `JourneeFaites`, `Rapport` | rapports en Markdown |
| `documents/` | `Docs` (index), `FenDoc` | documents de l'enseignant (PDF, Word, images…), en sous-dossiers libres |
| `Applis/` | `Applis`, `StoreApplis` (application Windows) | applis HTML (un dossier par appli : page, `appli.json`, icône ; celles du Store sont installées dans `Applis/<id>/`, version lue dans `appli.json`) ; `Applis/<appli>/donnees/` : données écrites par l'appli par le pont, jamais servies par adresse (voir [`../APPLIS.md`](../APPLIS.md)) |
| `documents/journee/` | `Visu`, `Ressources` | pièces jointes aux activités de Préparer › Le jour |
| `documents/accueil/oeuvres/` | `WidgetOeuvre` | images associées par l'enseignant aux œuvres du widget « Œuvre du jour » (`<id de l'œuvre>.<ext>`, liste dans `prefs.accueil.oeuvresImages`) |
| `documents/tableaux/<nom>.tableau.json` | `PagesTab` | séance de tableau : `{version:1, type, prefs, cases, bande, dessin (PNG data URL), date}` |
| `documents/rituels/<nom>.rituels.json` | `RitSeances` | séance de rituels : `{format:"ma-classe-rituels", version:1, date, niveau, configuration:{periode…}, reglages, visibles, series:{calcul:{nom, cartes:[{question, reponse, explication, trou, objectif}], exemple, jusqua, limite}, fluence:[{question, reponse}], nombre:{n}, fleur:{n, decimales}, pb:{texte, reponse, calculs, resultat, schemas, quantites, verification, pictogramme, typeProbleme, categorie, objectif}, lecture:{mots}}, verrous:{rituel: {data, niveau, palier, le} ou null}, flash:{n, representation, phase, cartesMontrees, serie:[{n, representation}], rangCarte}, mot, affichage:{onglet, cartes, fleur, problemes, lecture}}` (convertie puis validée à la lecture, `RitSeances.lire` ; noms entiers proposés : § 5 bis) |
| `resultats/resultats.xlsx` | `ResultatsExcel` | classeur lié : une feuille par discipline, mis à jour à chaque saisie, relu s'il est modifié dans Excel |
| `themes/<collection>.json` | `ThemesDossier` | collection de thèmes (format validé par `Themes.valider`) : thèmes, ornements `{ill, zone, x, y, w|h, rot, miroir, dessus, opacite}`, style, illustrations |
| `sauvegardes/AAAA-MM-JJ_HHhMM/` | `Sauvegarde` | copie des fichiers de données ; `_en-cours.json` d'abord, **`_sauvegarde.json` en dernier** : `{version:1, date, restaurable, documents, fichiers:[{chemin, taille, sha256}]}` (`documents` vrai : les documents de l'enseignant, PDF, Word, images, classeurs…, sont copiés aussi, case de Réglages › Dossier et sauvegardes) ; les 8 dernières copies automatiques gardées, copies « avant… » conservées |
| `sauvegardes/_restauration/` | `Sauvegarde.preparer`, `basculer`, `reprendre` | restauration en cours : copies préparées et vérifiées (avec `_en-cours.json`, jamais proposée comme sauvegarde), puis `_bascule.json` = `{sauvegarde, avant, fichiers:[{chemin, sha256}]}` pendant la bascule ; effacée à la fin ; présente au branchement, la bascule est terminée avant toute lecture |
| `versions/` | `MiseAJour` | anciennes versions de « Glacis.html » remplacées par une mise à jour |
| `Glacis.html` (facultatif) | `MiseAJour` | si la page est rangée dans le dossier relié, la mise à jour la remplace |

## 3. Règles d'écriture

- **Regroupement** : `Store.set` attend 700 ms puis écrit toutes les clés modifiées (`Store.vider`).
- **Échec d'écriture** : la clé est gardée dans le navigateur (`glacis:<clé>`) et notée dans `HorsLigne`
  (`glacis-horsligne`) ; au retour du dossier, elle y est versée **avant toute lecture** (`Store.charger`). Une clé dont
  aucune copie ne reste (navigateur plein) sort de la liste et son fichier est lu.
- **Fermeture de la page** (`pagehide`) : `Store.sauverAvantFermeture` recopie aussitôt dans le navigateur ce qui est en
  attente ou en cours d'écriture ; versé au démarrage suivant (test `fermeture_rapide`). Une grosse donnée (`Store.GROS`)
  qui dépasse la place du stockage local part dans la base du navigateur ; au démarrage, le stockage local, plus récent,
  passe devant la base (test `dossier_synchronise`).
- **Lecture refusée** (droits, synchronisation arrêtée) : le dossier est déconnecté par sécurité, rien n'est écrasé
  (test `lecture_dossier`). Dans l'application, un dossier absent n'est **jamais recréé vide**.
- **Lire avant d'écrire** : `Store.get` met en mémoire une valeur par défaut sans savoir si le fichier existe
  (`Store.departs` en garde le texte) ; elle ne compte pas comme lue. `Store.lireCle` lit donc le fichier, et une donnée
  jamais lue est comparée au sien avant d'être écrite (`Store.changeAilleurs`) : les sections changées d'un seul côté sont
  réunies ; si la même section diffère, le fichier est gardé et la version de ce poste copiée en `….conflit-…` ; un fichier
  illisible est d'abord copié en `….illisible-…` (test `lire_avant_ecrire`).
- **Travail sans le dossier** : même réunion avant de verser (`Store.reunirAvantDeVerser`), aussi quand Glacis a été
  fermé puis rouvert entre-temps : la version de départ est gardée dans le navigateur avec la copie
  (`Store.noterAVerser`, `glacis-departs`). Si la même section diffère, celle d'ici, plus récente, est gardée ; les autres
  sections du dossier restent, et sa version complète est copiée en `….conflit-…`. Sans version de départ (navigateur
  plein, copie d'une version de Glacis plus ancienne), toute section différente suit cette règle.
- **Premier dossier choisi** : les journées déjà faites sans dossier y sont écrites (`Store.noterLesJours`). Un jour que ce
  dossier contient déjà reste tel quel, comme les autres données d'un dossier qu'on choisit (test `lire_avant_ecrire`).
- **Changement fait pendant une lecture du dossier** (branchement ou « Recharger », dossier lent) : il est plus récent que
  le texte en cours de lecture et garde sa place en mémoire (`Store.prendreDuDossier`, `Store.relireModifiees`) ; pas
  encore écrit, il est réuni avec le fichier au moment d'écrire (test `resultats_et_dossier`).
- **Copie de travail d'un écran** : seuls les Résultats en ont une (`Resultats.donnees`). Elle est enregistrée à chaque
  changement, sans attente propre, et refaite dès que `Store` a une autre version ; l'écran se redessine alors, sauf
  pendant qu'un texte s'écrit (`Resultats.suivreLeDossier`, test `resultats_et_dossier`).
- **Fichier illisible** : message, valeur gardée en mémoire non remplacée par le fichier.
- **Deux postes sur le même fichier** (13 décembre 2026) : `Store.connus` retient le texte de chaque fichier tel que ce
  poste l'a lu ou écrit ; avant d'écrire, `Store.changeAilleurs` relit le fichier. S'il a changé ailleurs, les sections
  (premier niveau de l'objet) changées d'un seul côté sont réunies (`reunirSections`) ; si la même section a changé des
  deux côtés, rien n'est écrasé : la version du fichier est reprise, celle de ce poste copiée en
  `<fichier>.conflit-AAAA-MM-JJ-HHMMSS`, avec un avertissement (`Store.reprendreAilleurs`). Quand un autre poste est
  ouvert, ce qu'il a enregistré est relu chaque minute (`Store.relireModifiees`). Limite : un instant reste sans
  contrôle entre la relecture et l'écriture, le dossier ne se verrouille pas (test `deux_postes_ecritures`).
- **Sauvegardes** : ne dupliquent pas les PDF, Word, images et classeurs d'origine, sauf si la case « Inclure les
  documents » est cochée (`prefs.sauvegardeDocuments`) ; la restauration vérifie toutes les
  empreintes avant d'écrire et fait d'abord une copie de l'état courant. Depuis le 13 décembre 2026, elle prépare les
  fichiers à côté (`sauvegardes/_restauration/`, relus et vérifiés), puis bascule avec un carnet : un remplacement qui
  échoue remet les fichiers d'avant ; une bascule interrompue (Glacis fermé, PC éteint) est terminée au branchement
  suivant, avant toute lecture (`Dossier.declarerPrealable`, test `sauvegardes`).
- **Écriture atomique dans l'application** : fichier temporaire `.<nom>.ecriture` puis renommage (commande `ecrire`).

## 4. Clés du navigateur

### 4.1 `localStorage` (édition Remplaçant : préfixe `glremp` au lieu de `glacis` ; dans le code, `PREFIXE_DES_CLES + "-…"`)

| Clé | Module | Contenu |
|---|---|---|
| `glacis:<clé>` | `coeur/stockage.js` | copie d'une clé `Store` (réglages de l'appareil `prefs`, `sons`, `themes` ; données de la classe seulement sans dossier ou en attente) |
| `gl-edition:<chemin de la page>` | `coeur/edition.js` | édition retenue pour cette page : `classe` ou `remplacant` (commune aux deux éditions) |
| `glacis-mode-remplacant` | `coeur/edition.js` (`ModeRemplacant`) | `1` pendant un remplacement sur ce poste ; retirée quand l'enseignant reprend la main |
| `glacis-publication` | `coeur/edition.js` | **pas une clé du navigateur** : nom de la balise `<meta name="glacis-publication">` de la page, écrite par la construction (`classe`, ou `en-ligne` pour la version en ligne : `EN_LIGNE`) ; lue, jamais écrite |
| `glacis-horsligne` | `coeur/stockage-navigateur.js` | liste des clés à verser dans le dossier |
| `glacis-departs` | `coeur/stockage-navigateur.js` | `{clé: texte}` : version de départ de chaque clé à verser, pour réunir son contenu avec le fichier au retour du dossier ; `null` : elle est dans l'IndexedDB (`depart:<clé>`) ; effacée une fois la clé versée |
| `glacis-dossier` | `coeur/stockage.js` | `"1"` si un dossier a déjà été relié sur ce poste |
| `glacis-fichiers-vus` | `coeur/stockage-fichiers.js` | `{nom du dossier: [chemins]}` : fichiers de la classe déjà vus sur ce poste ; au chargement, un fichier vu mais absent est relu avant d'être recréé (dossier synchronisé, 22 novembre 2026) |
| `glacis-poste`, `glacis-poste-id` | `coeur/stockage-postes.js` | nom et identifiant caché de ce poste |
| `glacis-code-attente` | `coeur/code-protection.js` | après des codes faux (audit de sécurité, lot E) : `{series, jusqua}`, nombre de séries de 3 codes faux et fin de l'attente (ms) ; retiré par le bon code |
| `glacis-erreurs` | `coeur/journal-erreurs.js` | 50 dernières erreurs différentes : `{date, type, message, endroit, version?, pile?, nombre?, premiere?}` (`version` : version de Glacis ; `pile` : fonctions traversées ; une erreur déjà notée monte son `nombre`, garde sa `premiere` date et passe en dernier ; écrites `d`, `t`, `m`, `o`, `n` avant le 4 décembre 2026, converties à la lecture : § 5 bis) |
| `gl-erreurs-depart` | sentinelle de `src/index.html` (écrit), `coeur/journal-erreurs.js` (reprend et efface) | 10 dernières erreurs survenues avant le chargement du journal des erreurs : `[{date, message, endroit}]` ; le journal les reprend à son chargement, ou au lancement suivant si le programme s'est arrêté avant lui (commune aux éditions) |
| `glacis-erreurs-vu` | `coeur/journal-erreurs.js` | dernière erreur déjà copiée depuis l’assistant (`{date, message, endroit}`, converties à la lecture : § 5 bis) : seules les suivantes font une carte (lot 6, 12 novembre 2026) |
| `glacis-leger` | `coeur/mode-leger.js` | mode léger de ce poste (et proposition déjà faite) |
| `glacis-tbi` | `coeur/mode-tbi.js` | mode TBI/ENI de ce poste (`1` ou `0`) |
| `glacis-encre` | `coeur/encre.js` | réglages des outils d'encre de ce poste : `mine` (`stylo` ou `surligneur`), `stylo` et `surligneur` (`couleur`, `epaisseur` : rang d'épaisseur 0 à 2 ; écrits `c` et `e` avant le 4 décembre 2026, convertis à la lecture : § 5 bis), `gomme` (rang de taille 0 à 2) |
| `glacis-surcouche-place` | `tableaux/surcouche.js` | place de la barre de la surcouche : `gauche` (par défaut), `centre` ou `droite` |
| `glacis-nav-epinglee` | `coeur/navigation.js` | navigation épinglée sur ce poste |
| `glacis-appli:<id>:<chemin>` | `applis/applis.js` | sans dossier connecté (iPad, page ouverte seule) : les fichiers de texte qu'une appli intégrée enregistre par le pont (`Applis.pontNavigateur` ; 2 Mo au plus par fichier) ; avec un dossier, ils vont dans « Applis/<id>/donnees/ » (20 novembre 2026 ; la clé `glacis-dock-recents` des « derniers ouverts » n'existe plus) |
| `glacis-applis-onglet` | `applis/applis.js` | dernier onglet ouvert d'Explorer sur ce poste ; les marque-pages (liste ordonnée de clés `f:`, `a:`, `o:`, `s:`, `e:`) sont dans `prefs.applis.marquePages` |
| `glacis-rg-rubrique` | `accompagnement/reglages.js` | dernière rubrique des Réglages ouverte — **`sessionStorage`** (le temps de la séance) |
| `glacis-resxl` | `resultats/resultats-excel.js` | `{modif, taille}` du classeur Excel lié déjà relu |
| `glacis-bureau-dossier` | `coeur/appli-bureau.js` | ancien emplacement du chemin du dossier dans l'application (repris si le fichier du profil manque) |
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
| `depart:atelier` | version de départ des fiches de l'Atelier changées sans le dossier (voir `glacis-departs`) |
| `atelier:brouillon` | la fiche en cours de l'Atelier (`{doc, pageCourante, signatureEnregistree}` : la fiche, § 2.1 ter ; la page affichée ; l'empreinte du dernier enregistrement ; `cur` et `enr` avant le 4 décembre 2026), retrouvée à la prochaine ouverture sur ce poste, convertie à la lecture (§ 5 bis) |
| `outil-<fichier>` | images des outils personnels |
| `notice-remp` | notice du remplaçant |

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
  tous les jours de `suivi/` compris ; le classeur Excel des résultats est relu avant, réécrit après. Les textes écrits par
  l'enseignant (cahier journal, notes, appréciations) ne sont pas touchés. Jusqu'à la 6.1.0, les résultats, le plan de
  classe, la fluence et les autres jours gardaient l'ancien prénom : la liste des élèves propose de les rattacher
  (`eleves/prenoms-a-rattacher.js`). Test : `prenom_modifie`.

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
  fichiers, `_sauvegarde.json` en dernier : restaurable depuis Réglages › Sauvegardes, jamais effacée par le ménage
  des « avant… »), puis les fichiers convertis sont réécrits. Si la copie échoue, rien n'est réécrit mais les données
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
| `resultats.lsu` | `nbPer`, `dir`, `ens` → `nombrePeriodes`, `direction`, `enseignant` (`livretScolaire`) |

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

- **Au branchement**, Glacis lit le numéro (un fichier à moitié écrit est relu après une courte attente ; illisible,
  il compte comme absent et l'erreur est notée).
  - **Plus petit** que le sien (ou absent) : les migrations à faire passent **dans l'ordre** (`FormatDossier.MIGRATIONS`,
    rangées par numéro : `depuis` → `vers`). Chacune copie d'abord, dans `sauvegardes/avant-…`, les fichiers qu'elle
    change (copie restaurable depuis Réglages › Sauvegardes), puis les réécrit. Le numéro de la version est écrit ensuite,
    seulement si toutes ont réussi (sinon, elles sont refaites à l'ouverture suivante).
  - **Égal** : rien à faire (sauf les migrations « à chaque lecture », ci-dessous).
  - **Plus grand** : **lecture seule**. Les données se lisent ; rien n'est écrit dans le dossier (`Store.dir` devient un
    dossier qui refuse toute écriture : aucun fichier écrit, créé, déplacé ou effacé, aucun sous-dossier créé ; pas de
    fichier de poste, pas de sauvegarde automatique, pas de copie « à verser » du navigateur). Ce qui change ici reste en
    mémoire. Message : « Ce dossier a été enregistré par une version plus récente de Glacis… Mettez Glacis à jour »
    (au plus toutes les dix minutes ; noté dans le journal des erreurs). Seule la page `Glacis.html` rangée dans le dossier
    peut être remplacée par la mise à jour (`MiseAJour.enregistrer`), puisque c'est elle que le message demande.
- **Pendant le travail** (deux postes de versions différentes) : avant chaque enregistrement, `Store.vider` relit le
  numéro. Si un poste plus récent a fait passer le dossier à un format plus grand, ce poste n'écrit plus : ce qu'il
  allait enregistrer est copié à côté (`<fichier>.conflit-AAAA-MM-JJ-HHMMSS`), puis il passe en lecture seule.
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
- `prefs.tableau.maths` (24 décembre 2026, rétrocompatible) : plusieurs nombres dans le tableau de numération (`tableaux/nombres-concurrents.js`). Le premier garde ses champs `unites`, `diz`, `cent`, `mill` ; `nombresEnPlus` (liste de un ou deux nombres) porte les suivants ; `nombreActif` (0 à 2 : celui qu'on règle), `actionDesNombres` (`comparer` : un couloir chacun ; `reunir` : les rangs mis ensemble ; absent : fond commun, chacun de son côté), `additionMontree` (26 décembre 2026 ; vrai : l'addition est écrite), `reponseMontree` (vrai : signe, ordre ou somme visible), `representationsDifferentes` (vrai : une forme différente proposée d'office à chacun) et `stylesDesNombres` (une entrée par ligne, posée ou pas encore : `{couleur, repr, forme, sens}`, tous facultatifs ; une forme choisie s'applique dans tous les cas, même à un nombre seul). Dans `manip.items`, `nombre` (1 ou 2) est la place du nombre d'un élément, absent pour le premier ; `provenance` (dix places, emboîtées pour une centaine) dit à qui est chaque élément d'un paquet fait de plusieurs nombres. Avec un seul nombre, aucun de ces champs n'est écrit, sauf l'aspect si on l'a choisi pour un nombre en particulier ; une version plus ancienne relit le premier nombre et ignore le reste.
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
