# Architecture

> Principes d'assemblage, de données et de coopération entre modules. Détail module par module :
> [`reference/MODULES.md`](reference/MODULES.md) ; objets du cœur : [`reference/API.md`](reference/API.md) ; formats :
> [`reference/DONNEES.md`](reference/DONNEES.md) ; sommaire de la documentation : `LISEZ-MOI.md`.

## Un seul fichier à l'arrivée

`build/construire.py` assemble les modules : tous les `.css` dans une balise `<style>`, dans l'ordre de
`build/modules.txt` ; le programme (les `.js`), fabriqué par esbuild, dans une balise `<script>` ;
puis intègre la bibliothèque PDF (rangée comme texte, exécutée seulement à la première ouverture d'un PDF par `Pdf.charger`), les polices (Glacis Lecture, version réduite et renommée d'Andika, en WOFF2 ; Marelle en WOFF), les textes des licences des composants (lus dans Réglages › À propos, `coeur/licences.js`) et les fonds de carte (`vendor/geo/`, préparés par `build/geo/donnees.mjs`). Le résultat tient en un fichier HTML
qui marche hors ligne.

Chaque module s'écrit comme un module JavaScript standard (depuis le lot 2 de la restructuration, 25 novembre 2026) :
ses `import { … } from "…";` en tête disent ce qu'il emprunte à quel module, son `export { … };` final ce qu'il offre.
`npm run imports` réécrit les blocs d'après l'emploi réel des noms ; `npm run verifier:code` les vérifie (avec ESLint).

**Depuis le lot 13 (26 novembre 2026), esbuild fabrique le programme** en suivant ces `import` (`build/fabriquer.mjs`,
détail dans [`CONSTRUCTION_ET_EDITIONS.md`](CONSTRUCTION_ET_EDITIONS.md) § 3 bis) : chaque module garde **sa propre
portée**, et rien n'est visible de la page sauf `window.Glacis`, la **vitrine** (`demarrage/vitrine.js`) par où les
scénarios et la console atteignent l'application. Jusqu'au lot 12, les modules étaient mis bout à bout dans une seule
portée, où tout voyait tout. **Rien ne dépend de l'ordre de chargement** (depuis le 17 décembre 2026) : un module s'exécute après ceux qu'il
importe, et beaucoup s'inscrivent en se chargeant (vues, outils, tutoriels) auprès d'un registre qu'ils importent ; une
liste qui se voit à l'écran donne un **rang** à chacun (outils, sous-onglets de Préparer, actions de l'assistant,
tutoriels, widgets). Les modules JavaScript de `build/modules.txt` ne sont qu'un inventaire, rangé par ordre
alphabétique.

## Noyau garanti et écrans évolutifs

Tout Glacis n'a pas la même exigence de stabilité. Deux listes, pour savoir ce qu'on peut changer vite et ce qu'on
change avec prudence :

| Partie | Dossiers de `src/` | Engagement |
|---|---|---|
| **Noyau garanti** : Accueil, Tableaux, Rituels, Outils, Élèves, Calendrier, Documents, Préparer, Remplaçant, Lecture | `journee/` (la journée et l'Accueil), `tableaux/`, `rituels/`, `outils/`, `eleves/`, `calendrier/`, `documents/`, `preparer/`, `remplacant/`, `lecture/` | La **stabilité passe d'abord** : on y corrige sans changer ce que l'enseignant a appris, un fichier enregistré avec une version se relit avec la suivante, un changement de gestes ou de format s'annonce dans les notes de version et se prouve par les scénarios avant d'être publié. |
| **Écrans évolutifs** : Atelier, Résultats, Applis, Thèmes, Accompagnement | `atelier/`, `resultats/`, `applis/` (et les applis intégrées), `themes/`, `accompagnement/` (assistant, tutoriels, Réglages) | Ils **évoluent plus vite** : fonctions, présentations et contenus peuvent changer d'une version à l'autre, y compris leur disposition, tant que les données déjà enregistrées restent lisibles. |

Le socle (`coeur/`, `demarrage/`) porte les deux parties.

Ces listes sont aussi données aux contributeurs dans [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Les données

| Où | Quoi |
|---|---|
| Dossier « Glacis » de l'enseignant | `reglages/` (dont `eleves.json`), `suivi/AAAA-MM-JJ.json`, `cahier-journal/`, `preparer/`, `resultats/`, `documents/`, `themes/`, `sauvegardes/` |
| Navigateur | seulement les réglages de l'appareil (`prefs`, `sons`, `themes`), le mode léger du poste (`glacis-leger`, `coeur/mode-leger.js` et `styles/leger.css`) et le journal des erreurs (`glacis-erreurs`, 50 dernières, `coeur/journal-erreurs.js`, visible dans Réglages). Les données de la classe y sont gardées **sans dossier relié ou si leur écriture échoue** ; elles sont versées dans le dossier à son retour (`HorsLigne`, `coeur/stockage.js`), puis effacées du navigateur **clé par clé, après réussite de l'écriture**. Clés `glacis:` (édition remplaçant : `glremp:`) |
| `config/classe.local.json` | facultatif, ignoré par Git : prénoms à intégrer pour une installation sans dossier. Par défaut, aucun |

## Écritures et fermeture de la page

`Store.set` regroupe les écritures (700 ms) avant de les verser dans le dossier. À la fermeture
(`pagehide` : onglet fermé, F5, PC éteint), une écriture asynchrone n'a pas le temps de finir :
`Store.sauverAvantFermeture` recopie aussitôt dans le navigateur chaque donnée de la classe en
attente ou en cours d'écriture (`Store.enCours`) et la marque dans `HorsLigne`. Au démarrage suivant,
`Store.charger` la verse dans le dossier avant toute lecture (test `fermeture_rapide`).

## Sauvegardes de données

Les racines des données sont déduites de `CHEMINS`, avec les historiques de suivi,
les rapports et `documents/tableaux`. Les résultats et les préparations sont donc
inclus. Les PDF, Word, images et classeurs Excel d'origine n'y entrent que si la case
« Inclure les documents » est cochée (Réglages) : sinon, une copie complète nécessite
aussi de copier le dossier de classe avec ses documents. Les thèmes et ce que les applis ont
gardé y sont aussi, à part (`coeur/sauvegardes-annexes.js`).

Chaque nouvelle copie commence par `_en-cours.json`. Le manifeste versionné
`_sauvegarde.json` est écrit après tous les fichiers de la classe : il liste les fichiers avec leur taille
et leur empreinte SHA-256. Une copie interrompue n'est pas proposée dans la liste.
La restauration vérifie tous les fichiers avant d'écrire, puis exige une copie
de sécurité de l'état courant. Les anciennes sauvegardes sans manifeste restent
lisibles, avec contrôle des chemins et du JSON. Un état courant corrompu est
archivé tel quel avant de restaurer une bonne copie ; cette archive n'est pas
proposée comme sauvegarde restaurable.

La restauration (`coeur/sauvegardes-restauration.js`) prépare les fichiers à côté, dans
`sauvegardes/_restauration/`, les relit, puis remplace ceux du dossier en suivant un
carnet. Si un remplacement échoue, les fichiers déjà remplacés reprennent leur version
d'avant ; si même cela échoue, le dossier est déconnecté et le message indique la copie
de l'état précédent. Une restauration coupée (Glacis fermé, ordinateur éteint) est
terminée au branchement suivant du dossier. Ce qui doit rester d'aujourd'hui (le code de protection) est mis dans les
fichiers avant leur préparation ; ce que Glacis refait lui-même (le classeur Excel des résultats) l'est après
(`coeur/sauvegardes-heritage.js`). Les sauvegardes automatiques gardent les
huit dernières copies terminées ; les copies avant restauration partent plus tard, sauf la plus
récente ([le ménage](reference/DONNEES.md)).

## Objets écrits en plusieurs modules

Un objet de Glacis peut être écrit dans plusieurs fichiers : `Tableau` a ses actions dans `tableaux/actions.js`,
`Resultats` ses appréciations dans `resultats/appreciations.js`, etc. Le fichier secondaire **ajoute** des membres
par la fonction `declarerPartie` de l'objet, qui refuse un membre qui existe déjà : une partie ajoute, elle ne
remplace jamais (125 modules le font). Les autres liens passent par un registre (`Manipuler.declarerOutil`,
`declarerIcones`…) ou une accroche (`journee:rendu`, `dossier:branche`…). Le tableau ci-dessous dit où trouver
chaque partie.

**Aucune redéfinition entre modules.** On appelait « couche » un module qui remplaçait ou enveloppait la fonction
d'un autre (`Objet.f = function…`, `Object.assign(Objet, {…})`, fonction globale redéfinie). Il y en avait 172 au
départ ; elles ont toutes été fondues dans leur module d'origine. `build/dependances.mjs` refuse toute
redéfinition d'un autre module (« chacun chez soi » ; test : `tests/garde_fou_couches.py`) et `eslint.config.js` refuse
qu'un module complète un prototype du navigateur, sauf **une** exception, volontaire : `coeur/mode-leger.js` complète
`Element.prototype.animate`, une fonction du **navigateur** et non d'un module, pour que le mode léger coupe d'un coup
toutes les animations de la page. Ajouter une exemption demande l'accord du responsable du projet.

| Module | Partie, registre ou accroche |
|---|---|
| `rituels/commandes.js` | Après les séances/PDF : vocabulaire d’icônes commun, noms accessibles et synchronisation des yeux/cadenas lors des rendus partiels ; la languette manuelle est montée par `coeur/onglets.js`. |
| `rituels/seances.js`, `rituels/pdf.js` | Après les barres/fenêtres : séances complètes du niveau courant dans `documents/rituels`, reprises des tirages sans montage des onglets cachés, PDF avec les mêmes dialogues que les impressions via `ExportPdf` ; menu natif `popover` des séances, suppression confirmée et icône seule à droite avec le rouage. |
| `rituels/organisation.js` | Registre en six entrées communes, identifiants de séries, migration des anciens onglets et masques, vue Cartes/Fleur (`RitOrganisation`) ; activités de date depuis le bandeau |
| `rituels/progression-banque.js` | Catalogues et propositions en cinq périodes GS–CM2 ; données séparées des rendus |
| `rituels/progression.js` | Contexte période/objectif, limite des nombres, fiches et bilans (`RitProgression`), appelés par `rituels-multi-niveaux.js`, `garder-imprimer.js`, `fleur-des-nombres.js` et `problemes.js`, où sont définis les rituels eux-mêmes (lot 3.4) |
| `rituels/progression-problemes.js` | `RitProblemes` : situations et aides par objectif ; `Probleme` (`problemes.js`) les tire, `Probleme.fabriquer` garde le générateur historique |
| `preparer/apres-classe.js` | `Apres` : écran du soir et préparation d'un jour. L'état et le déroulé qui suivent l'horaire, et l'aperçu (`Apercu`) sont dans `deroule.js`, les gestes d'une activité dans `activite-depliee.js`, l'affichage dans `rendu.js` et `journee-affichee.js` |
| `journee/cahier-journal-word.js` | création du .docx de la semaine |
| `journee/relecture-du-cahier.js` | relecture d'un cahier journal Word, appelée par `CahierJournal` : le fichier (`lecture-cahier-journal.js`, `colonnes-du-cahier.js`), puis chaque jour (`reprise-du-cahier.js`), rapproché de ce que Glacis sait (`connu-du-jour.js`), comparé à la dernière lecture (`ecart-du-cahier.js`) ; ce qu'il faut dire (`remarques-de-lecture.js`) |
| `preparer/preparer.js` | L'onglet Préparer ; boutons de l'aperçu par l'accroche `journee:rendu` |
| `preparer/edt-periodes.js` | `EdtPeriodes` : périodes particulières : barre, fenêtre, grille d'une période sur `EdtGrille` (l'année en fond), étiquettes du calendrier et de La semaine |
| `preparer/edt-horaires.js` | `EdtHoraires` : volume horaire sous la grille, horaires officiels par niveau et par année (écart à la demande), cibles (`edt.cibles`) |
| `preparer/edt-impression.js` | `EdtImpression` : emploi du temps en A4 paysage (affichage de classe, version détaillée), impression ou PDF, sur l'axe de `EdtGrille` |
| `preparer/edt-semaine.js` | `EdtSemaine` : copier une journée, rituel rattaché à une matière (`compte`, puce), volume horaire ; appelé par `Preparer` et `EdtGrille` |
| `coeur/menu-flottant.js` | Un menu près d'un bouton ou du clic : place, flèches, focus, fermeture ; un nouvel écran n'apporte que ses lignes (`ouvrirMenuFlottant`) |
| `journee/journee-affichee.js` | Le widget Journée : `demi-journee.js` range le jour en rangées, `cellule-de-la-journee.js` dit ce que montre une activité, `liste-journee.js` (debout) ou `bandeau-journee.js` (couché) l'écrit, `activite-depliee.js` l'ouvre, `taille-de-la-journee.js` cherche la taille du texte |
| `journee/menu-activite.js` | Noter l'activité en cours autrement que faite : la flèche de « Valider » |
| `journee/statuts-du-bilan.js` | Les statuts d'une activité et les questions qu'on leur pose (`compteCommeFait`, `estAReprendre`) ; employé par le déroulé, la journée, les rapports, les archives Word, le bilan de Préparer et l'assistant : **ne jamais réécrire une liste de statuts ailleurs** |
| `journee/journee-faites.js` | Rapport du jour ; les comptes du rapport de la semaine sont dans `Rapport.texte` |
| `journee/archives-cahier-journal.js` | `journee/cahier-journal-word.js` (`CahierJournalWord.paquet`), accroche `dossier:branche`, bouton de la semaine (`ArchivesCJ.boutonSemaine`, appelé par `Preparer.rendreSemaine`) : un .docx par journée passée dans `cahier-journal/archives/<année>/` |
| `entete/notes.js` | `Notes` : bloc-notes (titre, texte ou liste, couleur, épingle, archives) ; les onglets Alarmes / Notes du panneau sont dans `Rappels` |
| `coeur/onglets.js` | Onglets en deux rangées (accroches `tableau:rendu`, `rituels:rendu`) |
| `coeur/acces-rapides.js`, `coeur/navigation.js` | `AccesRapides` (barre de menus du haut : `poser` / `rang` pour les onglets d'un écran, `ajuster` pour la resserrer, accès rapides, date, heure) et `Navigation` (barre de droite repliée pendant les activités, languette « Menu », épingle de ce poste) ; `Navigation.appliquer(v)` est appelé par `afficherVue` (`coeur/vues.js`) avant le dessin du nouvel écran. Styles : `coeur/acces-rapides.css`, `coeur/navigation.css` (variables `--rf-*` dans `styles/charte.css`) |
| `coeur/appli-bureau.js` | `AppliBureau` (application de bureau Tauri : `AppliBureau.actif`), `DossierBureau` / `FichierBureau` (mêmes méthodes que les dossiers du navigateur, sur les commandes Rust de `tauri/src-tauri/src/lib.rs`). `Dossier.choisir`, l'initialisation (`demarrage/demarrage.js`), `pleinEcran`, `Presentation`, `ouvrirFenetre` et `MiseAJour` (`appli/latest.json` et installateur lus par la page sur le site public, signature vérifiée et installation par la commande `installer_paquet`), le dossier retenu (`dossier_retenu`, fichier du profil de l'application ; chemin d'un ancien poste transmis par `reprendre_dossier`) ont une branche « application » ; ailleurs rien ne change. Voir `tauri/LISEZ-MOI.md` |
| `accompagnement/reglages.js` | Réglages ; `RubriquesReglages` les range en rubriques (sommaire à gauche, une rubrique à la fois) d'après le titre `h3` de chaque section : une section nouvelle va dans « Autres réglages » tant qu'on ne l'ajoute pas à `RubriquesReglages.LISTE`. `RubriquesReglages.montrer(null, id)` ouvre une rubrique |
| `coeur/fenetres.js` (Word) | `docxHtml` (`journee/visualisation.js`) garde les sauts de page en repères `.sautDePageWord` ; `FenDoc.paginerWord` en fait des feuilles A4 (`.visualisationPage[data-p]`), sinon remplit des feuilles à la largeur ; `majPage`, `allerPage` et la télécommande servent pour les PDF et les Word ; `FenDoc.versLecture` envoie un PDF ou un Word dans Tableau › Lecture, même hors du dossier |
| `coeur/icones.js` | **Seule source des pictogrammes** : `ICONES` (catalogue du 4 novembre 2026 + noms historiques), `icone(nom)` (avertit une fois pour un nom inconnu, ne met pas d'étoile à la place), `svg(nom)` (décoratif, `aria-hidden`). `declarerIcones` y ajoute les pictogrammes des matières (`journee/dessins-des-matieres.js`) ; aucun autre module n'en ajoute ni n'en redessine ; `DOCK_ICONES` et `ONG_IC` ne font que choisir des noms |
| `themes/themes-dossier.js` | `ThemesDossier` : un fichier par collection dans `Glacis/themes` (accroches `dossier:branche`, `dossier:recharge`) ; un changement fait sans le dossier est noté, puis rangé à son retour ; ornements, style, masques et import sont dans `Themes` (`themes-importes.js`) |
| `coeur/monnaie-images.js` | Pièces et billets dessinés (`MONNAIE_IMG`, SVG écrits par `build/dessiner-monnaie.py`, données seules) ; le glisser-déposer est dans `Monnaie` (`outils/monnaie.js`). Les fractions décimales sont dans `outils/fractions.js` |
| `coeur/nombres-en-lettres.js` | Nombres écrits en toutes lettres, en orthographe rectifiée (« six-cent-trente-cinq » ; « million » et « milliard » restent séparés) ; au socle parce que les outils (horloge, thermomètre, fractions, numération) et les rituels (nombre du jour, fleur des nombres) l'emploient tous |
| `outils/numeration-noms.js`, `numeration-aides.js`, `numeration.js`, `numeration-materiel.js` | Le tableau de numération en quatre modules : les noms des rangs, les aides (HTML calculé, testé sans écran), la fenêtre et le mode Chiffres, le mode Matériel (ajouté à `Numeration` par `declarerPartie`) |
| `outils/manipuler.js` et ses trois outils | `Manipuler.declarerOutil(id, objet, normaliser)` : la Balance des nombres, le Triangle des opérations et les Réglettes s'inscrivent à Manipuler ; Manipuler n'importe plus aucun d'eux (la boucle de quatre modules est défaite, lot 5) |
| `outils/outils-permanents.js`, `remplacant/notice.js` | Données et fonctions d'aide (outils permanents ; mise en forme de la notice) ; la grille des outils et la notice sont dans `Outils` et `Remplacant` |
| `tableaux/actions.js`, `resultats/appreciations.js`, `resultats/reglages-resultats.js`, `resultats/propositions-menu.js`, `eleves/metiers-historique.js` | **Parties** : `declarerPartie` n'ajoute que des méthodes nouvelles à `Tableau`, `Resultats`, `Metiers` (une partie qui en redéfinirait une est refusée au chargement) |
| `remplacant/edition-remplacant.js` | plusieurs modules, seulement dans l'édition remplaçant |

## Points d'accroche

Au lieu de redéfinir une fonction d'un autre module, un module s'abonne à une **accroche** que le module
d'origine annonce (`coeur/crochets.js`, chargé avant le stockage). Les abonnés sont appelés dans l'ordre des
modules ; l'erreur d'un abonné est notée dans le journal des erreurs sans bloquer les suivants.

| Accroche | Annoncée par | Abonnés |
|---|---|---|
| `dossier:branche`, `dossier:recharge` | `Dossier.brancher`, `Dossier.recharger` (attendues) | thèmes du dossier, archives du cahier journal |
| `dossier:repris` | `coeur/stockage-postes.js` et `stockage-ecritures.js`, quand ce qu'un autre poste a enregistré entre dans une donnée d'ici (clé, valeur d'avant ; et ce que les deux postes avaient en commun, si la version d'ici est mise de côté) | « Annuler » de Préparer, la fiche de préparation ouverte, la fiche ouverte dans l'Atelier |
| `vue:quitter` | début de `afficherVue` (`false` retient la vue ; `afficherVue(v, {force:true})` passe outre) | semaine type non enregistrée (Préparer) |
| `vue:affichee` | fin de `afficherVue` (v, avant) | dock des Tableaux, animation d'arrivée, pastille « en ce moment » de la barre |
| `volet:ouvert`, `volet:ferme` | `Volet` (`coeur/volet.js`), quand le volet prend ou rend sa place à côté de l'écran de travail (contenu) | l'onglet des Rituels et la ligne de leurs réglages (`coeur/onglets.js`) |
| `rafraichir` | fin de `toutRafraichir` | identifiants des créneaux complétés une fois ; le volet, dont le côté peut avoir changé |
| `edt:change` | `EdtDonnees.ecrireEdt` / `ecrireCj`, après chaque écriture de l'emploi du temps ou du plan d'un jour ({edt} ou {jours}) | Journée et bilan de Préparer, Préparer (rendu différé), calendrier ouvert, minuteur, couleurs des types, section Excel des Réglages |
| `tableau:rendu` | fin de `Tableau.rendre` | barre des pages enregistrées, onglets sur deux rangées |
| `lecture:choisir`, `lecture:choix` | tableau Lecture, vue « Document » : l'enseignant commence à choisir son texte ; ↶, ↷ ou la corbeille ont changé ce choix | outil d'encre reposé ; fiche recoloriée sur place |
| `lecture:sommaire` | tableau Lecture : le sommaire vient de s'ouvrir ou de se fermer | pages de la vue « Document » remises à la largeur qui reste |
| `rituels:rendu` | fin de `Rituels.rendre` | onglets sur deux rangées, séances, commandes |
| `journee:rendu` | fin de `rendreJournee` (e = `etatJournee()`) | cases faites, boutons de l'aperçu, ressources de l'activité, édition remplaçant, widgets de l'Accueil (horloge, date) |
| `accueil:change` | `Widgets`, après un changement enregistré de l'Accueil (taille, ajout, retrait, deplacement, defaut) | aucun pour l'instant |
| `ordre:change` | `OrdreDesPrenoms` (`eleves/ordre-des-prenoms.js`), quand l'ordre ou la disposition des prénoms d'une fonctionnalité change, ici ou sur un autre poste | appel, cantine, fenêtre Élèves, menus de la fluence et de la minute des syllabes redessinés |
| `metiers:change` | `Metiers` (`eleves/metiers.js`), après l'attribution ou l'annulation des métiers de la semaine | widgets de l'Accueil redessinés |
| `classe:niveaux` | Réglages › Classe (`eleves/classe.js`), après un changement des niveaux de la classe | le fichier Excel de l'emploi du temps suit (`EdtNiveaux.majFichier`) |
| `zone:redessinee` | `journee/rendu.js`, après la réécriture de la date (« date ») ou d'une icône « En ce moment » / « Ensuite » (« nowIc », « nextIc ») ; lot H8 : remplace un observateur de mutations | les thèmes reposent leurs ornements (`themes/themes-importes.js`) |
| `preparer:ouvrir` | l'activité dépliée du widget Journée (date du jour montré) | l'onglet Préparer s'ouvre sur « Ma journée » de ce jour |
| `verrou:ferme` | `Code.verrouiller` : le code cesse de valoir, avant que les écrans protégés se ferment (textes que l'enseignant écrivait) | texte rendu une fois le code redonné (`preparer/texte-rendu.js`) ; dernière feuille imprimée retirée de la page (`documents/fiche-a4.js`) |
| `eleve:efface` | `EffacerUnEleve` (`eleves/effacer-un-eleve.js`) : l'élève n'est plus nulle part dans les données (son prénom) | ce qui garde un prénom hors d'une fenêtre l'oublie : élève choisi, feuille d'impression, « Annuler », énoncé tiré au sort ; puis la vue affichée se redessine |
| `atelier:vider` | « Chercher un prénom » (`eleves/recherche-d-un-prenom.js`), attendu : l'enseignant vide la fiche en cours de l'Atelier | `atelier/atelier-fiches.js` revient à sa fiche de départ, et ce navigateur oublie l'autre |
| `fenetres:fermees` | `EcransProteges.fermerLesFenetres` : Glacis a fermé ses fenêtres avant d'effacer un élève (textes que l'enseignant y écrivait) | textes rendus (`preparer/texte-rendu.js`) |
| `verrou:ouvert` | `Code.ouvrir` : le bon code vient d'être donné | texte rendu, notes du bilan et bilan d'une fiche remontrés |
| `verrou:texte` | `garderLeTexte` (`coeur/dialogue-protege.js`) : un texte validé dans une fenêtre, puis une question que le verrou a arrêtée | texte rendu une fois le code redonné (`preparer/texte-rendu.js`) |
| `ecriture:chargee` | `Ecriture` (`coeur/ecriture-cursive.js`), quand la police cursive est arrivée | tableau blanc ou à lignages affiché, redessiné |
| `panneau:demande` | début de `Panneaux.ouvrir` et `basculer` (`true` = traité) | fenêtre réduite restaurée |
| `panneau:ouvert`, `panneau:fermeture` | fin de `Panneaux.ouvrir` (p, id, déjà ouvert), début de `Panneaux.fermer` | icône et verre, animations, fenêtres minimales et pastilles |

**Inscriptions au socle (lot 3 de la restructuration, 25 novembre 2026).** Le socle (`coeur/`) ne connaît aucun écran :
chaque écran s'y inscrit à son chargement. `declarerVue(id, {rendre, quitter, titre, suitLaLargeur, accueilleLeVolet, reglages})`
(`coeur/vues.js`) ; `declarerVisite`, `placerVisite`, `retirerVisite` et `Visites.declarerMoteur` (`coeur/visites.js`) ;
`Application.declarer({rafraichir, demarrer, reglages, entete, activite})` (`coeur/application.js` : `toutRafraichir`, `demarrer`,
`montrerReglages`, et depuis le lot 11 `rafraichirEntete`, `activiteEnCours`) ; `ouvrirVue(v, …)` (`coeur/vues.js`, lot 11 : une
vue déclare `ouvrir`, ex. Préparer sur un outil et une date) ; `DonneesFermees.declarerSortie` (`coeur/donnees-fermees.js` : comment quitter le mode remplaçant) ; `Dossier.declarerRelecture`
(cahiers journaux, documents) ; `declarerEcranProtege(nom, …)` (`coeur/ecrans-proteges.js` : ce que le code protège, et de
quoi le fermer) ; `Panneaux.garderEchap(f)` ; `Lanceur.declarerSource`, `Lanceur.declarerFonction` (dock).
Le module qui s'inscrit **importe** le registre : esbuild exécute donc le registre avant lui.

**Le verrou ne connaît aucun écran (30 décembre 2026).** Un écran protégé s'inscrit une fois, avec ce qui reste à l'écran une
fois le code donné : ses fenêtres, de quoi le redessiner, ou rien quand le code garde un seul geste. `Code.exiger` ne
prend qu'un écran inscrit. « Verrouiller », les 30 minutes sans rien faire et le réveil de l'ordinateur passent tous par
`Code.verrouiller`, dans cet ordre : ce qui s'enregistre en quittant un champ est enregistré, le code cesse de valoir, les
écrans inscrits se ferment ou se redessinent (`EcransProteges.refermerTout`). Un texte que seul un bouton enregistre est
rendu quand le code est redonné, si Glacis reste ouvert. Les fenêtres de dialogue d'un écran protégé passent par
`DialogueProtege` (`coeur/dialogue-protege.js`) : une question posée après une lecture du dossier ne s'ouvre pas si Glacis
s'est verrouillé entre-temps, et un texte validé juste avant elle est rendu lui aussi (`garderLeTexte`). Les fenêtres de
Glacis ouvertes sur le poste se préviennent par l'événement « storage » du navigateur : le bouton « Verrouiller »
(`Code.verrouillerPartout`) vaut pour toutes, et un code choisi, changé ou supprimé dans l'une vaut aussitôt dans les autres ;
un code venu d'un autre ordinateur vaut dès que le dossier est relu (`Code.suivreLeCode`, au début de `toutRafraichir`) ; les 30 minutes se comptent dans chacune. Deux garde-fous : `tests/logique/ecrans-proteges.test.js` (rien ne demande le code sans
inscription ; chaque fenêtre, chaque dialogue est classé protégé ou non) et `tests/verrou_ferme_tout.py` (chaque écran inscrit s'ouvre, puis se ferme).

**Mode remplaçant : une couche au niveau du stockage (24 décembre 2026).** Aucun écran ne décide de ce qu'un remplaçant peut
faire : la table `coeur/droits-acces.js` le dit, `Store.get` et `Store.set` l'appliquent aux données tenues par clé, et
`Store.dir` devient un dossier filtré (`coeur/dossier-filtre.js`) pour la vingtaine de modules qui lisent des fichiers
eux-mêmes. Un écran oublié ne peut donc ni montrer ni abîmer ce qui est fermé ; un écran soigné l'explique
(`DonneesFermees`). Entrer et sortir : `coeur/passage-remplacant.js`. C'est au même endroit que passera le chiffrement.
Le mode vaut pour toutes les fenêtres de Glacis du poste : quand l'une l'engage ou le quitte, chaque autre fait le passage
entier (ce qui attend s'enregistre, les écrans se ferment, les règles changent) ; une fenêtre qui dormait relit le mode à son
réveil, et à chaque changement de donnée.

**Inscriptions entre dossiers (lot 11 de la restructuration, 26 novembre 2026).** La journée n'est plus un carrefour à
double sens : les dossiers qu'elle emploie ne l'importent pas, ils reçoivent ce qu'il leur faut par inscription. Le
déroulé (`journee/deroule.js`) reçoit l'écran de la journée et le bilan (`EcranJournee.declarer`, `declarerFin`) ; le
modèle (`journee/edt-modele.js`) reçoit « Annuler » de Préparer et le suivi de l'activité en cours
(`EdtDonnees.declarerHistorique`, `declarerSuivi`) ; le calendrier reçoit le prochain jour de classe et les périodes
particulières (`Calendrier.declarerEmploiDuTemps`) ; la visualisation et la séance d'une activité reçoivent les fiches de
préparation (`Visu.declarerFiches`, `FichesLiees.declarer`) ; « joindre » (`preparer/ressources.js`) reçoit l'écran
« Le jour » (`Ressources.declarerJour`). Les modules qui ne s'affichent que dans Préparer y ont été rangés (« Après la
classe » : `preparer/apres-classe.js`, l'édition d'un clic, joindre), les outils communs plus bas (`coeur/zip.js`,
`coeur/geo-donnees.js`, `texteDeRecherche` et `heureVers` dans `coeur/temps.js`, `lundiDe` dans le calendrier, `documents/` pour la
lecture Word, les consignes, la fiche A4 et l'export PDF). Le cliquet `build/dependances.mjs --verifier` garde douze
dossiers hors de toute boucle de dossiers, dont `journee/`.

**Plus aucune boucle entre dossiers (lot 12, 26 novembre 2026).** Les quatre dossiers qui restaient en rond sont rangés en
couches : `documents/` sous `tableaux/`, sous `outils/`, sous `rituels/`. Les tableaux s'inscrivent auprès des documents
(`Docs.declarerTableaux` : Lecture, reprise d'un tableau enregistré) ; `montrerJournee` et le plein écran descendent au
socle (`coeur/vues.js`, `coeur/son-et-ecran.js`), les images de la monnaie aussi (`coeur/monnaie-images.js`) ; les dessins
de la fleur des nombres et du Flash Maths vont dans `outils/fleur-dessins.js`, le dessin des blocs de numération dans
`outils/numeration-dessin.js`. Dans le haut, `accompagnement/` est sous `demarrage/` : la classe de démonstration et les
raccourcis clavier (`accompagnement/raccourcis.js`) y sont rangés ; dans `accompagnement/`, l'assistant s'inscrit auprès
du moteur des tutoriels (`AideAssistant.declarerAssistant`) et déclare lui-même la source « actions » de la recherche, le
moteur s'inscrit auprès de la démonstration (`Demonstration.declarerTutoriels`), la classe restreinte se lit au mode
remplaçant (`Remplacant.restreint`). Le cliquet garde les **dix-huit dossiers** de `src/` hors de toute boucle de dossiers.
Restent, à l'intérieur d'un dossier : les élèves (4), les documents (3 :
le panneau, la fenêtre d'un document, la présentation), les thèmes (2), les outils (2 : la boîte à outils et les outils de
l'enseignant) et Lecture ↔ Fluence (2), notées dans le registre des dettes de l'atelier.

**Les rituels sans boucle (décembre 2026).** La boucle propre des rituels (15 modules, lot 8 : tous appelaient
`Rituels.rendre`, et l'onglet importait les rituels) est défaite. L'objet `Rituels` a son module, `rituels/onglet-rituels.js`,
qui n'importe aucun rituel : ce qu'il appelle (les onglets, l'organisation et la progression à chaque rendu, l'arrêt des
minuteurs avant de redessiner, l'oubli des tirages quand la période change) lui est inscrit en un seul endroit, la fin de
`rituels/rituels-registre.js` (`Rituels.inscrire`, `inscrireArret`, `inscrireOubli`), qui inscrit de même auprès des problèmes
leur tirage et leur manipulation (`Probleme.inscrire`). Flash Maths et Mot et phrase du jour sont des parties de
`Rituels` (`declarerPartie`) dans leurs fichiers ; la série et les cartes (`serie-de-cartes.js`, `cartes-des-rituels.js`) et
les procédures de calcul (`procedures-calcul.js`, des données) aussi. Plus grande boucle : 4 modules (`PLAFOND_BOUCLE`).

**Un seul lecteur Word (décembre 2026).** Les cinq modules qui lisent ou écrivent un `.docx` (la fenêtre des
documents `documents/word-html.js`, la notice du remplaçant `remplacant/notice.js`, le cahier journal
`journee/cahier-journal-word.js`, la sortie Word de l'Atelier `atelier/atelier-word.js`, l'extraction des textes de la
Lecture `tableaux/lecture-extraire.js`) passent par `coeur/fichiers-word.js` : ouverture du fichier et de son corps
(`ouvrirWord`, chacun garde son message d'erreur), liens des images (`liensWord`), attributs et enfants lus sans erreur sur
un nœud absent (`attributWord`, `enfantWord`), enveloppe d'un `.docx` écrit (`paquetWord`) et téléchargement qui libère
son adresse (`telechargerWord`). Chacun garde sa façon de rendre le texte, qui dépend de l'usage (HTML fidèle, notice en
sections, journées d'un cahier journal, paragraphes de lecture).

**Chacun chez soi (lot 4).** Aucun module n'écrit dans l'objet d'un autre : un fichier du dossier se déclare par
`declarerDonnee(cle, chemin, defaut, {gros})` (`coeur/stockage.js`) ; des icônes par `declarerIcones` et
`declarerIconesIllustrees` ; un onglet de tableau par `Tableau.declarerOnglet` ; un outil de préparation par
`Preparer.declarerOutil` ; une fenêtre minimale par `Fenetres.declarerMini` ; des groupes de widgets par
`declarerGroupesWidgets` (un widget donne son rang à `Widgets.declarer(type, rang, définition)` : sa place dans la galerie) ; une représentation de nombre par `declarerRepresentations` ; un programme par
`declarerProgrammes`. Un module qui remet un autre objet dans un état connu (visites, tutoriels, séances reprises)
appelle sa méthode `retablir(etat)` ou une méthode nommée (`Rappels.editer`, `Resultats.choisirVue`,
`Lecture.ouvrirFichierLibre`, `Tableau.choisirOutilBlanc`…). Une partie d'un objet écrite dans un autre fichier
(`tableaux/actions.js` pour `Tableau`, `resultats/propositions-menu.js`, `appreciations.js` et `reglages-resultats.js` pour `Resultats`,
`eleves/metiers-historique.js` pour `Metiers`) se déclare par `declarerPartie`, qui refuse de remplacer un membre.

**Un propriétaire par donnée (lot 4 b).** Chaque fichier du dossier n'est écrit (`Store.set`) que par son module
propriétaire (`reference/DONNEES.md` § 2.1) ; les autres appellent une de ses fonctions (`Metiers.enregistrer`,
`Classe.enregistrer`, `EdtDonnees.enregistrerCj`, `Resultats.enregistrer`, `Themes.enregistrer`…) et ne modifient jamais
ce qu'ils lisent : ils travaillent sur une copie. Deux fichiers sont partagés par **sections**, chacune écrite par un seul
module qui la nomme en clair : les préférences, par `Prefs.ecrire({ section: … })` (`coeur/preferences.js` ; lecture :
`Prefs.lire()`), et les fichiers du jour, par `ecrireJour({ section: … }, jour)` (`eleves/eleves-et-appel.js`). Une
section partagée entre écrans passe par une fonction de son module : `ritRegler`, `ritMasquer` (rituels),
`ecrireNumeration` (tableaux), `Profils.remplacer`, `Widgets.ecrireAccueil`, `Deroule.enregistrer`, `ecrireMotDuJour`,
`retenirTheme`… Un module qui garde des prénoms s'inscrit auprès de `PrenomsSuivis`
(`eleves/prenoms-suivis.js`) : quand un prénom change, ses données changent aussi, écrites par lui. Un élève retiré :
`retirerEleve` de `Metiers` et de `Cantine`. Contrôle : `build/donnees.mjs --verifier`.

**Actions de l'assistant :** `Actions.declarer({id, nom, quand, faire, annuler…})` (`coeur/actions.js`, 12 novembre 2026) : le module qui sait faire une tâche la déclare en fin de fichier ; l'assistant lit le registre (cartes, gestes, journal, modes) sans connaître les modules. Voir [`reference/API.md`](reference/API.md).

**Classe de démonstration :** `Demonstration` (`accompagnement/demonstration.js`, 12 novembre 2026) n'échange pas les données de la page : elle ouvre une **seconde copie de la page** dans un cadre (`?classe-demo` → `DEMO`, préfixe `gldemo`, dossier en mémoire). Ce dossier est une vraie classe fictive, rangée dans le dépôt comme un dossier Glacis ([`classe-de-demonstration/`](../classe-de-demonstration/LISEZ-MOI.md)) et compressée dans la page ; le ruban y change de jour sans recharger la page (`reglerLHorloge`, puis `Dossier.recharger`). Le **tutoriel vivant** (`accompagnement/tutoriel-vivant.js`) y propose des gestes à faire : sa liste, `tutoriel-vivant.json`, est une donnée rangée avec la classe, et son moteur ne connaît aucun écran ; suivre une nouvelle version de Glacis, c'est corriger la liste. Un module qui lit ou écrit hors de `Store` et de `PREFIXE_DES_CLES + "…"` (clé du navigateur sans préfixe, réseau, application Windows) doit tenir compte de `DEMO`.

**Recherche commune :** `Recherche.declarer({id, nom, elements()})` (`accompagnement/recherche.js`, 12 novembre 2026) : une source rend ce qui peut s'ouvrir ; Explorer et l'assistant partagent la même règle de recherche (`Recherche.rang`).

**Types de tableau :** `Tableau.declarerType(type, {prefs, fond, options, actions, touche})` (lecture, opérations) remplace les redéfinitions de `Tableau.fond`, `options`, `actions` et `toucheDizaines` par chaque type.

**Mode présentation des PDF** (`documents/presentation.js`, `Presentation`) : ouvert par le bouton « Présenter » d'une fenêtre PDF (`FenDoc`) ou F5 quand elle est devant ; calque plein écran `#prsMode` qui reçoit lui-même ses touches (la télécommande s'efface tant que `Presentation.actif`) ; page suivante préparée à l'avance, trois pages gardées au plus.

**Mises à jour** (`coeur/mises-a-jour.js`, Réglages › Mises à jour) : la fiche `versions.json` du site public `https://glacis-classe.fr/` (publié par l'action « Publier » de ce dépôt, `docs/PUBLICATION.md`) est un texte JSON (`contenu`) signé en Ed25519 (`signature`) ; `MiseAJour.CLES` contient la clé publique, la clé privée n'est que dans le secret `MAJ_CLE_PRIVEE` de l'environnement `publication`. Le fichier téléchargé doit avoir l'empreinte SHA-256 annoncée. Il remplace « Glacis.html » du dossier relié (ancien gardé dans `versions/`) ou s'enregistre ailleurs ; rien sans un clic. Versions stables seulement, sauf case « Proposer aussi les versions d'essai » cochée (`prefs.maj.essais`) ; la version stable plus récente passe toujours en premier ; proposition d'un clic sur l'écran d'accueil (`MiseAJour.ouverture`). Numéro de version : `src/coeur/version.js` seulement (`VERSION_APPLI`, aussi écrit dans `<meta name="glacis-version">`). Publication : l'action « Publier » du dépôt public construit les deux éditions sans configuration de classe, vérifie, signe et publie (`docs/PUBLICATION.md`).

**Horloge unique** (`Cadence`, `coeur/cadence.js` ; à ne pas confondre avec l’outil `Horloge`) : `Cadence.chaque(s, f, {visible})` remplace les minuteries de fond de chaque module ; une seule minuterie, lancée au démarrage ; `{visible:true}` attend que la page soit affichée. Le changement de jour (minuit, ou l'ordinateur qui se réveille) est son préalable (`Cadence.declarerPrealable`) : le fichier du nouveau jour est lu avant toute autre tâche, sauf celles qui ne peuvent pas attendre (`{sansAttendre:true}` : le verrou du code). La boucle de la journée ne redessine pas une page cachée (alarmes et minuteur continuent). Les minuteries d'un outil ouvert (minuteur, horloge qui avance, sonnerie) restent les siennes.

`Store` a aussi deux réglages explicites : `Store.gerer(clé, f)` pour une clé enregistrée autrement
(les collections de thèmes) et `Store.gele` pendant une réinitialisation (plus aucune écriture).

## Vérifier une modification

```
python build/construire.py && python tests/tout.py   # édition Remplaçant hors 6.0 (22 novembre 2026)
```

## Essai 5.0.3

Géométrie (`tableaux/geometrie.js`) passe par `Tableau.declarerType` ; ses figures sont dans les préférences du type et dans les séances existantes. La banque hors ligne (`tableaux/banque-images.js`, `vendor/banque-cp/`) est intégrée par `construire.py`. Les bulles et étiquettes restent dans `tableaux/actions.js`.
Les outils à manipuler (`outils/manipuler.js`, 17 novembre 2026 ; un essai les avait d'abord réunis en tableau) sont quatre entrées du menu Outils, chacune dans sa fenêtre (`Panneaux`) : `Boites10` (même module), `BalanceNb` (`outils/balance-nombres.js`), `TriangleOps` (`outils/triangle-operations.js`) et `Reglettes` (`outils/reglettes.js`, ses propres objets en vol, simulations de `Physique.animer`, plutôt que `Manipuler.glisser`) partagent la fenêtre commune `Manipuler.ouvrir` (réglages, actions, ↶ et « Tout enlever »), le glisser-déposer `Manipuler.glisser` et l'état `prefs.manipuler`. Leurs mouvements physiques viennent d'un module commun, `coeur/physique.js` (`Physique`, lot 0 des outils « vivants », 17 novembre 2026) : ressorts amortis menés par **une seule boucle d'images** pour toutes les fenêtres ouvertes (une simulation est un objet `{avant, pas, dessiner, repos, figer, vivant}` ; `BalanceNb` en est une), et gestes tout faits (`tomber`, `accueillir`, `secouer`, `aimanter`). `Balance` (`outils/balance.js`) est lui aussi une simulation de `Physique.animer` (balance à plateaux : fléau, plateaux pendules, chute des objets), et `Monnaie` (`outils/monnaie.js`) s'en sert pour la chute des pièces (`Physique.tomber`) et les refus (`Physique.secouer`) ; ces deux outils ont leur propre fenêtre `Panneaux` et gardent leur état en mémoire (`prefs.balance`, `prefs.monnaie` pour les réglages). Tout nouvel outil à glisser-déposer (Cuisenaire, Monnaie, Balance à plateaux…) s'en sert plutôt que d'écrire sa propre boucle ou ses propres images. Le mode Matériel du Tableau de numération (`outils/numeration.js`, lot 2, 17 novembre 2026) emprunte le même glisser (`Manipuler.glisser`) depuis une réserve de blocs sans être une fenêtre de `Manipuler` : ses blocs sont des dessins SVG, joués par des copies fixes (`.numerationChute`, `.numerationCopieVolante`) qui reçoivent `Physique.tomber` ou `Physique.aimanter` ; il n'a pas de boucle d'images.

## Tutoriels ciblés de l’assistant

`accompagnement/assistant-tutoriels.js` est le moteur ; les textes et les cibles du catalogue sont dans les six modules
`tutoriels-*.js` (lot 12), chargés juste après lui, dans l'ordre de la liste ; `assistant.js` possède le volet et le
journal, `assistant-conseils.js` le contexte, la sonde, les conseils et le point du jour. Les parcours utilisent le moteur propriétaire `Tour` de
`visites-guidees.js`, sans le redéfinir. Les accroches déjà déclarées de vue, panneaux, tableaux et
rituels actualisent le contexte ; aucune nouvelle accroche ni minuterie. Les étapes n’ouvrent que
les écrans nécessaires, n’effectuent pas les actions montrées et restaurent l’état de navigation.


Réunion stable 5.1.0 : les instruments et le générateur de figures mesurées restent dans
`tableaux/geometrie.js` ; le catalogue local de tutoriels (71 depuis le lot 3 de l'audit de l'assistant, 12 novembre 2026) utilise leurs commandes finales.
L’intégration conserve les accroches, les formats existants et les cinq couches autorisées.

### Repères des visites et des tutoriels (9 novembre 2026)

Les cibles s’écrivent avec l’objet `Reperes` de `visites-guidees.js` : « `#identifiant` », « `@nom` »
(élément portant `data-tour="nom"`, déclaré par le module qui dessine l’élément) ou
« `#identifiant [data-attribut="valeur"]` » ; jamais de classe CSS. « `a|b` » décrit deux états de
l’écran. Les corps de fenêtre sont `@corps.<panneau>` (posés par `Panneaux.ouvrir`). La construction
refuse une cible mal formée ou un `@nom` déclaré zéro ou plusieurs fois (`build/reperes.py`).
`Tour` attend que la cible soit trouvée et immobile (au plus 1,5 s) au lieu d’un délai fixe, échappe
le texte des étapes, signale en mode détaillé qu’une zone de repli remplace l’élément précis, et
laisse une trace (`Tour.trace`, `#tourBulle[data-vu]`) que lit le test strict `assistant_tutoriels`.

Revue du 9 novembre (après-midi) : une étape **montre** ce qu’elle décrit. Une étape de tutoriel peut porter
une préparation (5ᵉ élément `[cible, titre, texte, geste, prep]`), une étape de visite une propriété `prep` :
ouvrir une fenêtre, un sous-onglet, une boîte de dialogue ou poser un exemple dans `prefs.tableau` /
`prefs.rituels`, sans jamais écrire les données de la classe. `Tour.ranger()` referme sans rien enregistrer
(comme « Annuler ») la boîte de dialogue et les menus ouverts, à chaque étape et à la fin ; `@dialogue` désigne
la boîte ouverte. `Tour.memoriser` rétablit aussi le bilan affiché, l’onglet et le formulaire des Rappels, l’écran
de Résultats, la rubrique des Réglages, l’aperçu d’un autre jour et la sélection du tableau blanc ; une visite ne
referme que les fenêtres qu’elle a ouvertes. Chaque libellé de l’écran cité « entre guillemets » dans un texte
doit être visible pendant l’étape (contrôlé par le test).
