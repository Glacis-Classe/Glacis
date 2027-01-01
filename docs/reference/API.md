# API interne — les briques à réutiliser

**En bref.** Avant d'écrire une fonction, chercher si le cœur la fournit déjà. Ce document décrit les objets
**partagés** (définis dans un module, utilisés par beaucoup d'autres) avec leurs signatures réelles sur `main` (5.0.2).
Les objets propres à un domaine (Résultats, Plan de classe…) sont décrits par l'en-tête de leur module et résumés dans
[`MODULES.md`](MODULES.md).

---

## 1. Outils de base — `coeur/temps.js`

| Fonction | Rôle |
|---|---|
| `maintenant()` | **La** date courante ; tient compte de `?t=AAAA-MM-JJTHH:MM` dans l'adresse (heure simulée pour les essais et les tests). Ne jamais utiliser `new Date()` pour « aujourd'hui ». |
| `reglerLHorloge(instant)` | met la classe de démonstration à un autre moment ; sans effet ailleurs |
| `texteDeLaDate(d)` | `"AAAA-MM-JJ"` (heure locale) ; clé de tous les fichiers datés |
| `dateTexte(d)` | « jeudi 5 novembre 2026 » (« 1er » pour le premier) ; `majuscule(s)` met une majuscule |
| `JOURS`, `MOIS` | noms en français (`JOURS[0]` = dimanche) |
| `minutesDepuisMinuit("08:30")` → 510 ; `heureTexte(510)` → « 8 h 30 » ; `plage(s)` → « 8 h 30 – 8 h 45 » | heures en minutes |
| `$(sélecteur, racine?)` | `querySelector` |
| `el(tag, attrs, html)` | crée un élément ; `class` → `className`, `onxxx` → écouteur, le reste en attributs ; `html` : un morceau ``html`…` `` (`MorceauHtml`) ; un autre texte est refusé par la vérification des types |
| `esc(texte)` | échappe `& < > "` : **obligatoire** pour tout texte de données dans un gabarit HTML ordinaire |
| ``html`…` `` | gabarit qui **échappe seul** chaque valeur insérée selon l'endroit (texte, attribut, adresse : `javascript:` → `about:blank`) ; un morceau ``html`…` `` ou une liste de morceaux est posé tel quel ; rend un morceau (type `MorceauHtml`, `coeur/morceau-html.d.ts`) utilisable partout où une chaîne l'est (`innerHTML`, `el()`) et seul accepté là (contrôle « HTML tamponné » de `build/typage.mjs`) ; **obligatoire pour tout nouveau code** qui fabrique du HTML (`REGLES_DU_CODE.md` § 3) |
| `html.brut(texteHtml)` | marque comme sûr un HTML **écrit dans le code** (constante, `svg(…)`, nom en `…Html`) pour le poser tel quel dans ``html`…` `` ; jamais un texte des données (`build/echappement.mjs` le compte) |
| `imageIntegree(s)` | `s` si c'est une image intégrée en base64 (`data:image/png`, `jpeg`, `gif`, `webp`, `svg+xml`), sinon `""` : pour tout `src` lu dans un fichier qui a pu venir d'ailleurs (séance de tableau, `.tableau.json`) ; poser le `src` par le DOM, pas dans un gabarit |

## 2. Données — `coeur/stockage.js`

### `Store`

| Membre | Rôle |
|---|---|
| `Store.get(cle, defaut?)` | valeur en mémoire ; sinon copie du navigateur ; sinon `structuredClone(defaut ?? DEFAUTS[cle] ?? {})`. Ne lit pas le dossier (déjà chargé par `Store.charger`). |
| `Store.set(cle, valeur)` | met en mémoire, en copie navigateur si besoin, puis écrit dans le dossier **700 ms plus tard** (regroupement). Toujours passer un **nouvel** objet (`structuredClone`) |
| `Store.lireCle(cle)` | lecture asynchrone d'une donnée dont le fichier n'a pas encore été lu (un autre jour, le jour qui commence) ; une valeur par défaut mise en mémoire par `get` ne compte pas comme lue |
| `Store.clesDesJours()`, `Store.regarderCle(cle)` | parcourir les fichiers du jour : les clés de tous les jours (dossier, navigateur, mémoire), puis une donnée lue sans la garder en mémoire (un fichier illisible est une erreur) |
| `Store.cleJour(d?)` | `"jour:AAAA-MM-JJ"` → fichier `suivi/AAAA-MM-JJ.json` |
| `Store.chemin(cle)` | chemin du fichier d'une clé (`CHEMINS[cle]`) |
| `Store.dir` | poignée du dossier relié, ou `null` |
| `Store.lire(chemin, strict?)` / `Store.ecrire(chemin, texte)` | fichier **libre** du dossier (texte) ; `lire` rend `null` si absent (`strict` : relance les autres erreurs) |
| `Store.sousDossier([…], creer)` | poignée d'un sous-dossier (par exemple `["documents","tableaux"]`) |
| `Store.gerer(cle, f(avant, apres))` | une clé enregistrée autrement (les collections de thèmes : un fichier par collection) ; en lecture seule, `f` n'est pas appelée |
| `Store.montrer(cle, valeur)` | la valeur que ce module vient de relire : en mémoire et dans la copie du navigateur, sans rien enregistrer ni rien dire |
| `Store.GROS` | clés gardées en IndexedDB plutôt qu'en `localStorage` (`themes`, `sons`) |
| `Store.gele` | vrai pendant une réinitialisation, ou quand la page se rouvre sur une autre classe : plus aucune écriture |
| `Store.vider()`, `Store.charger(cles)`, `Store.sauverAvantFermeture()`, `Store.purgerNavigateur()` | mécanique interne (écriture différée, versement des copies, fermeture de la page) |

Déclarer une donnée : en tête du module propriétaire, `declarerDonnee("cle", "dossier/fichier.json", {…})`. Elle est
alors lue au branchement du dossier : `CLES()` (`coeur/stockage.js`) se déduit des déclarations, sauf les données que
`Store.gerer` confie à leur module.

### `Dossier`

| Membre | Rôle |
|---|---|
| `Dossier.supporte` | vrai si `showDirectoryPicker` existe ou dans l'application Windows |
| `Dossier.choisir()` | fenêtre de choix du dossier « Glacis » (navigateur ou application) puis `brancher` ; un autre dossier que celui d'avant est celui d'une autre classe : le navigateur oublie la première et la page se rouvre (`coeur/stockage-autre-classe.js`) ; si du travail attend encore, demande d'abord s'il s'agit de la même classe (un module qui garde lui-même quelque chose jusqu'au retour du dossier l'inscrit par `declarerUnTravailGarde({ nom, cles, attend })`) |
| `Dossier.brancher(h)` | crée les sous-dossiers, charge toutes les clés, purge le navigateur, verrou de poste, `toutRafraichir`, relit Excel / Word / documents, sauvegarde automatique, puis **⚓ `dossier:branche`** (attendue) |
| `Dossier.recharger({enSilence})` | relit tout depuis le dossier (`enSilence` : sans message), puis **⚓ `dossier:recharge`** |
| `Dossier.relie()` | un dossier a déjà été relié sur ce poste (`glacis-dossier`) |
| `Dossier.poste()`, `Dossier.posteId()` | nom et identifiant cachés de ce poste (verrou `reglages/poste-actif.json`) |
| `Dossier.lirePostes()`, `Dossier.autrePoste()` | postes ouverts sur le même dossier (`reglages/postes/`) ; `autrePoste()` : le plus récent vu depuis moins de 3 min, ou `null` ; à consulter avant toute écriture automatique. `Dossier.aRelire()` : un autre poste a travaillé il y a peu, ouvert ou non (10 min à l'horloge d'ici après chaque changement de son fichier) |

`coeur/stockage-navigateur.js` : `HorsLigne` (clés à verser dans le dossier à son retour, et leur version de départ), `DossierRetenu` (`get`, `set`, `cles` dans la base IndexedDB
`glacis`, magasin `kv` ; `aRouvrir()` : le dossier du démarrage, `retenir(dossier)`, et `signalerNonRetenu(dossier)` si la base a refusé). Une clé neuve se range dans `coeur/cles-du-navigateur.js` (peut citer un élève, ou non) et se décrit dans
DONNEES.md § 4. `resteDansLeNavigateur(cle)` : le navigateur garde une copie de ce réglage (`prefs`, `sons`, `themes`) même
dossier relié ; `Store.get`, `Store.set` et les écritures ne font pas d'autre différence entre les données.

### `toast(message, type = "", duree = 4500)`

Message en bas de l'écran. Le bandeau protège lui-même son texte : lui donner le texte tel quel, **sans `esc()`** (il serait
protégé deux fois) ; pour une mise en forme, lui donner un morceau écrit avec ``html`…` `` : ``toast(html`<b>${nom}</b> est
absent.`)``. Depuis le 10 novembre 2026 (demande : plus de
bandeaux noirs), seul `type` `"warn"` s'affiche (avertissement, bandeau orangé) ; les messages d'information ne s'affichent
plus. Une annonce utile passe par un conseil de l'assistant ; un retrait s'annule par Ctrl+Z ou par un bouton « Annuler » (sur les tableaux : ↶, `HistoTab`).

## 3. Accroches — `coeur/crochets.js`

| Méthode | Appel des abonnés | Résultat |
|---|---|---|
| `Crochets.sur(nom, f, {ordre})` | — | abonne `f` : dans l'ordre de chargement (celui d'esbuild, écrit nulle part), sauf un abonné qui donne un `ordre` (0 par défaut ; plus petit d'abord). Depuis le lot 13, un abonné qui dépend d'un autre le dit ainsi, au lieu de compter sur l'ordre de chargement |
| `Crochets.annoncer(nom, …args)` | tous, sans attendre | — |
| `Crochets.attendre(nom, …args)` | l'un après l'autre, en attendant chacun | promesse |
| `Crochets.traite(nom, …args)` | jusqu'au premier qui renvoie `true` | `true` si pris en charge |
| `Crochets.permis(nom, …args)` | jusqu'au premier qui renvoie `false` | `false` si retenu |
| `Crochets.signaler(nom, e)` | — | note une erreur dans le journal des erreurs |

L'erreur d'un abonné est notée et n'empêche pas les suivants.

| Accroche | Annoncée par (forme) | Arguments | Abonnés sur `main` |
|---|---|---|---|
| `dossier:branche` | `Dossier.brancher` (`attendre`) | poignée du dossier | `themes/themes-dossier.js` (`ordre: -10` : le thème avant les écrans), `journee/cahier-journal.js` (plans remis en ordre), `journee/archives-cahier-journal.js`, `preparer/annuler.js` (`ordre: 10` : la pile d'annulation se vide après la remise en ordre du cahier journal, qui n'est pas un geste à annuler), `journee/widgets.js` (disposition de l'Accueil), `accompagnement/assistant.js`, `coeur/lanceur.js` |
| `dossier:recharge` | `Dossier.recharger` (`attendre`) | — | `themes/themes-dossier.js` (`ordre: -10`), `preparer/annuler.js` (`ordre: 10`), `journee/widgets.js`, `accompagnement/assistant.js`, `coeur/lanceur.js` |
| `dossier:repris` | `Store.relireModifiees`, `Store.reprendreAilleurs` (`coeur/stockage-postes.js`) et `Store.viderFile` (`coeur/stockage-ecritures.js`) quand ce qu'un autre poste a enregistré entre dans une donnée d'ici (`annoncer`) ; un abonné ne doit rien y écrire | clé, valeur d'avant, et ce que les deux postes avaient en commun (seulement quand la version d'ici est mise de côté) | `preparer/annuler.js` (les gestes d'avant qui touchent la même donnée ne s'annulent plus, l'écran le dit) ; `preparer/fiches-preparation.js` (la fiche ouverte montre ce qui arrive) ; `atelier/atelier-fiches.js` (la fiche ouverte redevient « à enregistrer ») |
| `vue:quitter` | début d'`afficherVue` (`permis`) | vue actuelle, vue demandée | `preparer/preparer.js` (semaine type non enregistrée), `preparer/edt-grille.js` (ferme le panneau), `preparer/edt-periodes.js` (l'emploi du temps se rouvre sur « Toute l'année », lot 10) |
| `vue:affichee` | fin d'`afficherVue` (`annoncer`) | nouvelle vue, ancienne | `tableaux/actions.js` (dock), `coeur/animations.js`, `journee/widgets.js` (fin de « Modifier l'accueil » hors de l'Accueil, grille redessinée), `journee/volet-d-autonomie.js` (propose la languette), `journee/rendu.js` (pastille de la barre) |
| `vue:changee` | `afficherVue`, la vue posée, avant le dessin (`annoncer`) | nouvelle vue | `coeur/navigation.js` (navigation repliée pendant les activités), `coeur/volet.js` (`ordre: 1`, après elle : le volet se retire ou revient) |
| `volet:ouvert` | `Volet`, quand le volet prend sa place à côté de l'écran (`annoncer`) | identifiant du contenu | `rituels/onglet-rituels.js` (réglages repliés), `coeur/onglets.js` (ligne des réglages remise en place) |
| `volet:ferme` | `Volet`, quand il la rend : fermé, en languette, ou changement d'écran (`annoncer`) | — | `coeur/onglets.js` (ligne des réglages remise en place) |
| `ecriture:chargee` | `Ecriture` (`coeur/ecriture-cursive.js`, `annoncer`), quand la police cursive est arrivée | — | `tableaux/tableaux.js` (tableau blanc ou à lignages affiché, redessiné) |
| `dock:rendu` | fin de `Lanceur.rendre` (`annoncer`) | — | `coeur/navigation.js` (noms sous les tuiles) |
| `classe:ouvrir` | « Ajouter les élèves » de l'Appel ou du Tirage quand la classe est vide (`annoncer`) | — | `eleves/classe.js` (ouvre la fenêtre Élèves) |
| `reglages:ouvrir` | « Ouvrir les Réglages » de Documents sans dossier (`annoncer`) | — | `accompagnement/reglages.js` |
| `preparer:ouvrir` | « Ouvrir dans Préparer », dans l'activité dépliée du widget Journée (`journee/activite-depliee.js`, `annoncer`) | date du jour montré | `preparer/preparer.js` (« Ma journée », ce jour-là) |
| `dock:epingle` | petit menu du dock, après « Garder dans le dock » / « Retirer du dock » (`annoncer`) | clé | `applis/applis.js` (épingles d'Explorer) |
| `rafraichir` | fin de `toutRafraichir` (`annoncer`) | — | `journee/edt-modele.js` (identifiants des créneaux complétés une fois) |
| `panneau:demande` | début de `Panneaux.ouvrir` et `basculer` (`traite`) | id | `coeur/fenetres.js` (fenêtre réduite restaurée) |
| `panneau:ouvert` | fin de `Panneaux.ouvrir` (`annoncer`) | panneau, id, déjà ouvert | `coeur/lanceur.js` (tuile du dock devant le titre, **ordre -1** : avant les autres, lot 13), `coeur/animations.js` (animation), `coeur/fenetres.js` (fenêtres minimales) |
| `panneau:fermeture` | début de `Panneaux.fermer` (`annoncer`) | id, panneau | `coeur/animations.js`, `coeur/fenetres.js` |
| `tableau:rendu` | fin de `Tableau.rendre` (`annoncer`) | — | `tableaux/pages-enregistrees.js` (**ordre -1** : la barre des pages d'abord), `tableaux/outils-lignes.js`, `tableaux/encre-tableaux.js` (toile d'encre), `tableaux/historique.js`, `coeur/onglets.js` (**ordre 1** : les onglets mesurent la place une fois tout posé, lot 13) |
| `tbi:change` | `ModeTBI.regler` (`annoncer`) | vrai si le mode TBI est actif | `tableaux/encre-tableaux.js` (dock redessiné, outil reposé), `tableaux/surcouche.js` (surcouche fermée) |
| `presentation:change` | `Presentation.ouvrir` et `fermer` (`documents/presentation.js`, `annoncer`) | vrai si la présentation d'un PDF vient de s'ouvrir | `outils/projecteur.js` (le voile passe dans la présentation, puis revient dans la page) |
| `projecteur:demande` | la lampe torche de la capsule du mode TBI (`tableaux/surcouche.js`) et du dock des tableaux (`tableaux/actions-dock-gestes.js`, `annoncer`) | vrai pour allumer au centre de l'écran | `outils/projecteur.js` (allume ou éteint ; la page porte alors `projecteurAllume`, que le dock lit en se redessinant) |
| `lecture:choisir` | `choisirLEtendue` (`tableaux/lecture-document-choix.js`, `annoncer`), quand l’enseignant passe à « Ce que je choisis » | — | `tableaux/encre-tableaux.js` (outil d’encre reposé : le doigt choisit du texte), `tableaux/lecture-document.js` (« Laisser tel quel » s’arrête) |
| `lecture:choix` | `tableaux/lecture-historique.js` (`annoncer`), quand ↶, ↷ ou la corbeille ne changent que les mots choisis | — | `tableaux/lecture-document.js` (la fiche se recolorie sur place) |
| `lecture:sommaire` | `majSommaire` (`tableaux/lecture-pages.js`, `annoncer`), quand le sommaire s’ouvre ou se ferme | — | `tableaux/lecture-document.js` (les pages prennent la largeur qui reste) |
| `rituels:rendu` | fin de `Rituels.rendre` (`annoncer`) | — | `coeur/onglets.js`, `rituels/seances.js`, `rituels/commandes.js` |
| `appel:ecrit` | `ecrireAppel` (`eleves/appel.js`, `annoncer`), après chaque écriture de l'appel (lot 8 : remplace l'appel direct de la vue « Rituels ») | — | `rituels/problemes.js` (les présents en nombres sont redessinés) |
| `profils:quitte` | `Profils.basculer` (`rituels/profils-niveaux.js` depuis le lot 11, `annoncer`), avant de changer de profil de niveau (lot 8) | — | `rituels/progression.js` (progression du profil quitté sauvegardée) |
| `profils:change` | `Profils.basculer` (`annoncer`), après le changement de profil de niveau (lot 8) | le nouveau profil | `rituels/problemes.js` (l'onglet Rituels est redessiné) |
| `edt:change` | `EdtDonnees.ecrireEdt` et `ecrireCj` (`annoncer`), après chaque écriture de l'emploi du temps ou du plan d'un jour | `{edt:true}` ou `{jours:["AAAA-MM-JJ"…]}` | `journee/rendu.js` (Journée, `Apres.sig`), `journee/edt-modele.js` (couleurs des types), `journee/edt-reglages.js` (Réglages ouverts), `outils/minuteur.js` (libellés), `calendrier/calendrier.js` (calendrier ouvert), `preparer/preparer.js` (rendu différé) |
| `journee:rendu` | fin de `rendreJournee` (`annoncer`) | `e = etatJournee()` | `journee/journee-faites.js`, `journee/visualisation.js`, `preparer/preparer.js`, `remplacant/edition-remplacant.js`, `journee/widgets-types.js` (horloge, date, défilement de la Journée) |
| `accueil:change` | `Widgets` (`journee/widgets.js`, `annoncer`), après un changement de l'Accueil enregistré dans `prefs.accueil` | `"taille"`, `"ajout"`, `"retrait"`, `"deplacement"` ou `"defaut"` | aucun pour l'instant (prévu pour l'assistant) |
| `ordre:change` | `OrdreDesPrenoms.enregistrer` (`eleves/ordre-des-prenoms.js`, `annoncer`), quand l'ordre ou la disposition des prénoms d'une fonctionnalité change, ici ou sur un autre poste | la fonctionnalité (`"appel"`, `"cantine"`…) | `eleves/appel.js`, `eleves/cantine.js`, `eleves/panneau-eleves.js` (tirage, groupes, métiers), `eleves/menu-des-eleves.js` (menus de la fluence et de la minute des syllabes) |
| `metiers:change` | `Metiers` (`eleves/metiers.js`, `annoncer`), après l'attribution des métiers de la semaine (bouton, action de l'assistant) ou son annulation (lot 11 : remplace l'appel direct de `Widgets.dessiner`) | — | `journee/widgets.js` (les widgets se redessinent) |
| `classe:niveaux` | Réglages › Classe (`eleves/classe.js`, `annoncer`), quand on ajoute ou retire un niveau de la classe (lot 11 : remplace l'appel direct d'`EdtNiveaux.majFichier`) | — | `journee/edt-excel-export.js` (le fichier Excel de l'emploi du temps suit les niveaux : `EdtNiveaux.majFichier`) |
| `zone:redessinee` | `journee/rendu.js` (`annoncer`), après la réécriture de la date ou d'une icône « En ce moment » / « Ensuite » (lot H8 : remplace un observateur de mutations des thèmes) | nom de la zone : `"date"`, `"nowIc"` ou `"nextIc"` | `themes/themes-importes.js` (les ornements du thème sont reposés) |
| `verrou:ferme` | `Code.verrouiller` (`coeur/code-protection.js`, `annoncer`), quand le code vient de cesser de valoir, avant que les écrans protégés se ferment | `[{champ, texte}]` : les textes changés à la main que rien n'a enregistrés | `preparer/texte-rendu.js` (les rend quand le code est redonné), `documents/fiche-a4.js` (retire de la page la dernière feuille préparée pour l'imprimante) |
| `eleve:efface` | `EffacerUnEleve` (`eleves/effacer-un-eleve.js`, `annoncer`), quand un élève vient d'être effacé de toutes les données | son prénom | `tableaux/fluence.js`, `tableaux/lecture-syllabaire-minute.js`, `eleves/tirage.js` (l'élève choisi), `documents/fiche-a4.js` (la dernière feuille préparée), `preparer/annuler.js`, `atelier/atelier-historique.js`, `tableaux/historique.js` (« Annuler » et « Rétablir »), `rituels/problemes.js` (l'énoncé tiré au sort) ; en dernier, `eleves/effacer-un-eleve.js` (la vue affichée se redessine) |
| `atelier:vider` | `RechercheDUnPrenom` (`eleves/recherche-d-un-prenom.js`, `attendre`), quand l'enseignant vide la fiche en cours de l'Atelier | rien | `atelier/atelier-fiches.js` (`Atelier.viderLeBrouillon`) |
| `fenetres:fermees` | `EcransProteges.fermerLesFenetres` (`coeur/ecrans-proteges.js`, `annoncer`), quand Glacis a fermé ses fenêtres avant d'effacer un élève | `[{champ, texte}]` : les textes que rien n'a enregistrés | `preparer/texte-rendu.js` (les rend) |
| `verrou:ouvert` | `Code.ouvrir` (`coeur/code-protection.js`, `annoncer`), quand le bon code vient d'être donné | — | `preparer/texte-rendu.js`, `preparer/notes-du-bilan.js` (les notes du bilan se remontrent), `preparer/fiches-preparation.js` (le bilan de la fiche ouverte se remontre) |
| `verrou:texte` | `garderLeTexte` (`coeur/dialogue-protege.js`, `annoncer`), quand une question qui suivait un texte validé reste sans réponse à cause du verrou | `{champ, texte}` | `preparer/texte-rendu.js` (le rend quand le code est redonné) |
| `message` | `toast` (`coeur/messages.js`, `annoncer`), à chaque message, même ceux qui ne s'affichent plus (lot 13) | message (texte ou morceau `html`), type (« warn »…) | aucun module ; les scénarios s'y abonnent pour savoir ce qui a été annoncé (`tests/mises_a_jour.py`), au lieu de remplacer `toast` |

**Créer une accroche** : l'annoncer dans le module **d'origine**, l'ajouter à l'en-tête de `coeur/crochets.js`, au
tableau des accroches d'[`../ARCHITECTURE.md`](../ARCHITECTURE.md) et à ce tableau (le vérificateur de documentation le contrôle).

## 4. Horloge unique — `coeur/cadence.js`

`Cadence.chaque(secondes, f, {visible = false, sansAttendre = false})` : `f` toutes les `secondes` (d'après l'heure réelle : après une veille,
une tâche en retard s'exécute une fois tout de suite) ; `{visible:true}` saute les tours où la page est cachée. Une
erreur est notée sans arrêter les autres tâches. `Cadence.declarerPrealable(f)` : `f` passe avant toutes les tâches, à
chaque tour ; si elle rend une promesse, les tâches attendent sa fin (le changement de jour, lu dans le dossier avant que
l'assistant ou les rappels ne demandent la journée), sauf les tâches `{sansAttendre:true}` (le verrou du code). `Cadence.demarrer()` est appelé une fois par `demarrage/demarrage.js`.

## 5. Écrans — `coeur/vues.js`

- `vue` : écran affiché (`"journee"`, `"tab"`, `"rit"`, `"prep"`, `"res"`, `"doc"`, `"site"`, `"auto"`, `"visu"`, `"cal"`).
- `afficherVue(v, {force})` : demande `vue:quitter` (sauf `force`), fait quitter l'écran précédent (`quitter` de sa
  déclaration), annonce `vue:changee` (la navigation se règle), cache/montre les `#v…`, allume le bouton de la barre,
  dessine l'écran (`rendre` de sa déclaration), puis annonce `vue:affichee`.
- `declarerVue(id, {rendre, quitter, titre, encre, suitLaLargeur, accueilleLeVolet, reglages})` : chaque écran déclare sa vue au
  socle à son chargement (lot 3 de la restructuration) ; `titreDeVue`, `encreDeVue`, `reglagesDeVue`,
  `rendreVueActuelle`, `vuesAvecVolet` les lisent. `prevenirDeLaLargeur()` : la page a changé de largeur sans que la fenêtre
  bouge (dock épinglé, volet ouvert) ; rejoue « resize » puis redessine la vue si elle a déclaré `suitLaLargeur`.
- **Le volet** (`coeur/volet.js`) : un tiers de la page à côté d'un écran qui a déclaré `accueilleLeVolet` (Tableaux,
  Rituels). Ce n'est pas une vue : `vue` reste celle de l'écran de travail. `Volet.declarer(id, {nom, cote(), dessiner(zone),
  dessinerLaLanguette(bouton)})` inscrit un contenu ; `Volet.ouvrir(id)` (faux si la page est trop étroite),
  `Volet.proposer(id)` (en languette), `masquer()`, `fermer()`, `suivre()` (le côté du contenu a changé), `redessiner()`,
  `estPossible()` ; `Volet.montree` dit ce qui se voit (« ferme », « languette », « ouvert ») et
  `Volet.proposee` que la languette s'est présentée d'elle-même (le contenu la retire quand elle n'a plus d'objet). Un écran qui
  l'accueille lit `var(--largeur-de-travail)` au lieu de `100vw` ; ce qui se pose sur la fenêtre, à côté du volet, lit
  `var(--bord-du-volet)` et `var(--place-de-la-navigation)`.
- Raccourcis vers un écran : `Tableau.ouvrir(type?)`, `Rituels.ouvrir()`, `Preparer.ouvrir()`, `montrerJournee()` (dans
  `coeur/vues.js` depuis le lot 12). Plein écran : `pleinEcran()` — `coeur/son-et-ecran.js` (lot 12).
- Raccourcis clavier : `Raccourcis.LISTE` (touche, nom, `act` du bouton de navigation ou fonction `f`), `Raccourcis.pour(k)`,
  `Raccourcis.touche(r)`, `Raccourcis.autre(r)`, `Raccourcis.regler(id, lettre)`, `Raccourcis.retablir()`,
  `Raccourcis.lancer(r)`, `Raccourcis.aide()` et `brancher(b, rendre)` (grille des Réglages) — `accompagnement/raccourcis.js`
  (lot 12 ; avant, `demarrage/demarrage.js`, qui garde la frappe des touches).
- Préparer : `Annuler.annuler()`, `Annuler.retablir()` (piles `pile` et `refaire`, 20 gestes), `Annuler.bouton()` (↶ ↷ ronds) — `preparer/annuler.js`.

## 6. Fenêtres

### `Panneaux` — `coeur/panneaux.js`

- `Panneaux.action(p, {icone, nom, clic, …attributs})` : action propre à la fenêtre, à gauche du titre (bouton rond `.boutonEnTetePanneau`).
- `Etiquettes` (`coeur/etiquettes.js`) : étiquette de survol des boutons-pictogrammes ; rien à appeler, il suffit d'un `title` ou d'un `aria-label`.
- `adapterLaBarre(theme)` (`themes/contraste-barre.js`, appelée par `poserLeStyle`) : texte clair et voile de la barre de menus selon le fond du thème (`body.barreTexteClair`, `body.barreVoile`, `--bm-voile`).
- `Navigation.noms()` : noms sous les tuiles du dock épinglé (`body.navNoms`), s'il tient en hauteur.
- `Panneaux.ouvrir(id, {titre, icone, x, y, l, h, agrandir}, construire(corps))` : fenêtre `#panneau-<id>` (largeur `l` et
  hauteur `h` en rem, centrée sinon), déplaçable, redimensionnable ; place et taille retenues sur ce poste
  (`gl-panneaux`) ; double-clic sur l'en-tête : place d'origine. Si elle existe déjà : mise au premier plan.
  `agrandir` vaut `true` par défaut (pastille verte) ; les fenêtres minimales la remplacent par « réduire ».
- `Panneaux.basculer(id, …)` (ouvre ou ferme), `fermer(id)`, `devant(p)`, `agrandir`, `reinitialiser(p, id)`.
- L'icône du titre est remplacée par la tuile du dock (`coeur/lanceur.js`, `Lanceur.tuilePanneau`).
- `Panneaux.garderEchap(f)` : un module qui garde la touche Échap pour lui (présentation, modification de l'Accueil,
  Explorer) ; Échap ne ferme alors pas la fenêtre du dessus.

### `Fenetres` — `coeur/fenetres.js` ; `FenDoc` — `documents/fenetre-document.js`

- `Fenetres.ids` : outils qui s'ouvrent en **fenêtre minimale** (sans bande de titre, réductible) ; ajouter l'id d'un
  nouvel outil ici. Les ids `o-…` (outils personnels) et `doc-…` (documents) le sont automatiquement.
  `Fenetres.reduire(id)`, `restaurer(id)`.
- `FenDoc.ouvrir(d)` : ouvre un document en fenêtre (`d.type` : `"doc"` avec `d.fichier` ou `d.chemin`,
  `"consignes"` avec `d.titre`/`d.texte`…) ; PDF (pdf.js), Word en pages A4 (`paginerWord`), image ; une fenêtre par
  ouverture, en cascade. `FenDoc.allerPage(f, ±1)`, `zoomer(f, k)`, `versLecture(f)` (bouton « Au tableau »).

### `Dialogue` — `coeur/dialogues.js`

| Appel | Résultat |
|---|---|
| `await Dialogue.confirmer(texte, {ok = "Confirmer", danger = false})` | `true` / `false` |
| `await Dialogue.saisir({titre, aide, valeur, multi, ok, placeholder, dejaTape})` | texte saisi ou `null` ; `dejaTape` : la valeur proposée vient d'être tapée et n'est enregistrée nulle part, le verrou la rend |
| `await Dialogue.code(titre, aide)` | code à 4 chiffres saisi sur un pavé numérique, ou `null` |
| `await Dialogue.ouvrir(html, (d, fermer) => { … })` | valeur passée à `fermer(v)` ; Échap ou clic à côté → `null` |

Boutons conventionnels dans le HTML : `data-annuler` (Annuler) et `data-ok` (action principale, classe `actionPrincipale`), dans un `div.boutonsDialogue`.

## 7. Icônes et mouvements

- `ICONES` (`coeur/icones.js`) : `{nom: "<tracés SVG>"}` ; `svg(nom)` → `<svg class="ic" aria-hidden>` prêt à poser dans un
  bouton ; `icone(nom)` → tracés (avertit une fois pour un nom inconnu) ; `hydraterIcones()` remplit les
  `<svg data-icone="…">` de `index.html`. `declarerIcones({nom: tracés})` en ajoute (les matières, sous le nom `matiere-…`).
- `pictogrammeDuCreneau(activite)` (`journee/pictogramme-du-creneau.js`) : le nom à donner à `svg()` pour dessiner une
  activité ; ne pas lire `activite.icone`, qui n'est que le choix fait à la main.
- `ICONES_ILLUSTREES`, `tuileIllustree(d)` (`coeur/icones-illustrees.js`) : icônes illustrées des outils et des fonctions ; `iconeOutil(id, ic)` choisit la tuile d'un outil. `tuileOutil(d)`, `DOCK_ICONES` (`coeur/icones-outils.js`) : tuiles mates du dock des Tableaux.
- `Lanceur` (`coeur/lanceur.js`) : `element(clé)`, `noter(clé)` (vient de s'ouvrir), `epingle(clé)`, `basculerEpingle(clé)`, `menu(cible, clé)`, `fonctions()`, `rendre()` : partie variable du dock de navigation.
- `Mouv.reduit()` (mouvement réduit **ou** mode léger), `Mouv.ressort`, `Mouv.doux` (courbes), `Glis` (pastille qui
  glisse dans un contrôle segmenté) — `coeur/animations.js`.

## 8. Protection, journal, mode léger, poste

- **`declarerEcranProtege(nom, ceQuiReste)`** (`coeur/ecrans-proteges.js`) : inscrit un écran que le code protège, une fois, au
  chargement du module ; rend la constante à donner à `Code.exiger`. `ceQuiReste` : `{fenetres: ["classe"]}` (panneaux à
  fermer), `{refermer: f}` (redessiner ou arrêter ; avec ou sans `fenetres`), ou `{seulementUnGeste: true}` (rien ne reste à
  l'écran) ; `saisies` : sélecteur des champs que seul un bouton enregistre, pour les rendre après le verrou
  (un champ marqué `data-deja-tape` l'est même s'il ne change plus : son texte vient d'une fenêtre d'avant).
- **`DialogueProtege`** (`coeur/dialogue-protege.js`) : `ouvrir`, `confirmer`, `saisir`, comme `Dialogue`, pour un écran que le
  code protège ; Glacis verrouillé, la fenêtre ne s'ouvre pas, la réponse est celle d'une fenêtre fermée (null, faux) et un
  message le dit. `garderLeTexte(champ, texte)`, du même module, après une telle réponse : le texte validé dans la fenêtre d'avant
  est rendu quand le code est redonné (sans effet si l'enseignant a lui-même renoncé).
- **`Code`** (`coeur/code-protection.js`) : `await Code.exiger(ECRAN, {titre, redemander})` → vrai si le code est bon, s'il
  n'y en a pas, ou s'il a été donné et que 30 min n'ont pas passé sans un geste ; `Code.permet()` : la même question, sans
  rien demander, **à reposer après chaque attente** (lecture d'un fichier…) entre le code et l'ouverture de l'écran ;
  `Code.defini()`, `Code.actif()`, `await Code.definir()`, `await Code.supprimer()` (écrits dans le dossier sans attendre, et dits faits seulement s'ils y sont), `Code.verrouiller(avertir)` (cette
  fenêtre), `Code.verrouillerPartout()` (le bouton « Verrouiller » : toutes les fenêtres de Glacis ouvertes sur ce poste ; un code
  choisi, changé ou supprimé leur est dit aussi). Trois codes faux de
  suite : une attente, comptée par `AttenteCode` (`coeur/attente-du-code.js`). Seule l'empreinte SHA-256 est stockée (`prefs.codeHash`).
- **`JournalErreurs`** (`coeur/journal-erreurs.js`) : `noter(type, message, ou)`, `liste()`, `vider()`, `section(z)`.
- **`ModeLeger`** (`coeur/mode-leger.js`) : `actif()`, `regler(oui)`, `modeste()` (≤ 4 cœurs ou ≤ 4 Go), `proposer()`.
- **`Navigation`** : `appliquer(v)`, `ouvrir()`, `fermer()`, `epinglee()`, `basculerEpingle()` ; **`AccesRapides`** :
  `ouvrir()`, `fermer()`, `survolPossible()`.
- **`AccesRapides.poser(rang, idVue)`**, `rang(idVue)`, `liberer()` : onglets d'un écran dans la barre de menus (`vueDesTableaux`,
  `vRit`, et depuis le 12 novembre 2026 `vPrep`, `vRes`) ; **`ongletsDansLaBarre(idVue, nav, {suite, courts, cle})`**
  (`coeur/onglets.js`) y pose une rangée `.ongletsSegmentes` déjà branchée, suivie de boutons (`suite`), avec des noms courts
  (`courts`, par valeur de `data-<cle>`) pour le palier `.barreResserree`. **`Preparer.COURTS`** : noms courts des outils.
- **`RubriquesReglages`** (`accompagnement/reglages.js`) : `LISTE` (rubriques et titres `h3` qu'elles rangent), `montrer(null, id)`.

## 9. Classe et journée (fonctions très utilisées)

| Fonction | Module | Rôle |
|---|---|---|
| `eleves()`, `inscritsAuj()`, `absents()`, `jour()` | `eleves/eleves-et-appel.js` | prénoms, inscrits aujourd'hui, absents de la demi-journée, données du jour |
| `horsTirage()`, `niveauxClasse()`, `coursDouble()`, `niveauDe(n)`, `duNiveau(liste, niv)` | idem | exclusions et niveaux |
| `nomClasse()` | idem | nom de la classe (réglage, sinon niveaux) — **jamais « CP B » en dur** |
| `Calendrier.estEcole(d)`, `Calendrier.data()` | `calendrier/calendrier.js` | jour de classe ? calendrier de l'année |
| `planComplet(d)`, `creneaux(d)`, `pisteNiveau(d, v)`, `edtType(d)`, `planDuJour(d)` | `journee/edt-modele.js` | activités d'un jour (préparé, sinon semaine type + variantes) ; `planComplet` et `creneaux` sont gardés en cache par date (`PlanJour`) tant que `edt`, `cj`, `cal` et `eleves` restent les mêmes objets, et rendent une nouvelle liste à chaque appel (créneaux partagés : `structuredClone` avant de les modifier) |
| `EdtDonnees.ecrireEdt(e, {technique?})`, `EdtDonnees.ecrireCj(c, jours, {technique?})` | `journee/edt-modele.js` | **seul point d'écriture** de l'emploi du temps et des plans des jours : note l'état d'avant pour « Annuler » (dans un geste, sauf `technique`), garde l'activité en cours, puis ⚓ `edt:change` ; `avantChangement()` et `figer(avant, source)` gardent le plan suivi par les jours commencés. Ne jamais `Store.set("edt")` ni écrire un plan de `cj` directement |
| `typesActivites()` | `journee/edt-modele.js` | types d'activités (`{code: {nom, icone}}`) : ceux de base et ceux du fichier Excel (`edt.types`) ; ne pas modifier l'objet rendu |
| `devinerType(titre)`, `typeDeBase(matiere)` | `journee/edt-modele.js` | le type que dit un titre (« Dictée » → `francais` ; `rituel` faute de mieux) ; le type de base d'une matière créée, d'après son nom (« Sciences et technologie » → `qlm`) |
| `lireZip(buf)`, `lireXlsx(buf)`, `cheminsXlsx(zip)` | `coeur/xlsx-lecture.js` | lire un zip (`.docx`, `.xlsx`) ; un classeur → `{feuille: lignes}` (cases fusionnées : `lignes.fusions`, `[{r1, c1, r2, c2}]`) ; les feuilles d'un classeur et leur chemin dans le zip |
| `EdtXlsx.choisirEtImporter()`, `importer(f)`, `exporter()`, `classeur(e)` | `journee/edt-excel.js` | emploi du temps : importer (fichier du dossier ou autre, aperçu, « Appliquer » annulable) ; exporter vers `reglages/emploi-du-temps.xlsx` ; le classeur du modèle rempli (Blob) |
| `etatJournee()` | `journee/deroule.js` | activité en cours, suivante, statuts — c'est l'argument de `journee:rendu` |
| `Deroule.valider()`, `Deroule.rattraper()`, `Deroule.reprendre(i)`, `Deroule.ancrer()`, `aValider(e)` | `journee/deroule.js`, `journee/rendu.js` | la journée n'avance qu'à la validation : valider l'activité en cours (faite, puis la suivante), rejoindre l'horaire en notant faites les activités en retard, reprendre une activité, poser le pointeur à la première observation ; activité à valider (temps prévu dépassé de `prefs.transition.delai`) |
| `RitSerie.reglages(id)`, `RitSerie.brut(id)`, `RitSerie.options(id, o)`, `RitSerie.questions(id, niveau, parDefaut, toutes)`, `RitSerie.plan(o)`, `RitSerie.planGrille`, `RitSerie.planEncadres`, `RitSerie.planListe`, `RitSerie.planSeyes`, `RitSerie.disposition`, `RitSerie.corrige(o, z, retour, options)`, `RitChrono.monter(c, duree, o)`, `ritColonnes(n)`, `ritCouleurLigne(i, cols)`, `ritCouleurQuestion(k)` | `rituels/rituels-multi-niveaux.js` | socle commun des rituels (Calcul mental, Fluence, Nombre du jour, Date du jour, Flash Maths, Lecture flash, Mot et phrase du jour) : nombre d'éléments, minuteur lancé avec la nouvelle série, questions choisies par niveau, plans à plastifier (grille, encadrés, liste, bandes Seyès), corrigé du plan au tableau, couleurs par ligne ou par question, minuteur simple |
| `rendreJournee(force?)`, `rendreEntete()`, `toutRafraichir()` | `journee/rendu.js`, `demarrage/demarrage.js` | redessiner |
| `semaineAB(d)` | `journee/edt-modele.js` | `"A"`, `"B"` ou `null` (option désactivée, jour sans classe) : semaines de classe comptées depuis `edt.alternance.debut`, vacances exclues ; `edtType(d)` prend alors le contenu `b` des activités en semaine B |
| `sondeEmploiDuTemps(d?)` | `journee/rendu.js` | lue par `Assistant.sonde()` ; **sonde en lecture seule** de l'emploi du temps à un instant : `{type, jour, niveaux, semaine, periodes, activite:{titre, matiere, type, niveau, lieu, intervenant, debut, fin, periode}, ensuite, commencee, reste, force, avance, retard}` ; pour les tests et un futur assistant ; ne modifie rien |
| `EdtHoraires.grille(niveau, an?)`, `calcul(niveau, jours)`, `cibles(niveau)` | `preparer/edt-horaires.js` | grille officielle d'un niveau (`"c2_2015"`, `"c2_2026"`, `"c3"` ou `null`), temps par domaine avec la part des récréations (`imp`), cibles (officielles et `edt.cibles`) |
| `EdtImpression.ouvrir()`, `page(version)` | `preparer/edt-impression.js` | fenêtre d'impression de l'emploi du temps ; la page A4 paysage `"classe"` ou `"detail"` (pour `A4.imprimer`) |
| `Minuteur.jusquaFin()` | `outils/minuteur.js` | ouvre et lance le minuteur pour le temps qui reste à l'activité en cours (`creneauCourant()`) |

## 10. Tableaux, fiches, PDF

- **`Tableau.declarerType(type, def)`** (`tableaux/tableaux.js`) : un type de tableau fournit
  `{prefs(p) → ses réglages, fond(zone, t), options(zone, t), actions(t) → ses boutons, touche(ev) → vrai si traitée}`
  au lieu de redéfinir les fonctions du tableau (exemples : `tableaux/lecture.js`, `operations.js`).
  Puis `Tableau.prefs()`, `Tableau.regler(fn)`, `Tableau.rendre()`, `Tableau.ouvrir(type)`, `Tableau.etatCases()`,
  `Tableau.restaurer(data)`, `Tableau.enregistrer()` (séances : `PagesTab`), `Tableau.imprimer()` (impression ou PDF de la zone
  du tableau, page A4 paysage : `html.impTab`, `styles/fin.css`).
- **`Tableau.declarerPartie(partie)`** (`tableaux/tableaux.js`) : `Tableau` est écrit en plusieurs fichiers (lot 9 :
  `tableau-numeration.js`, `tableaux-dessin.js`, `tableaux-impression.js`, `actions.js`, `blanc-elements.js`,
  `blanc-bulles.js`, `blanc-fleches.js`, `lignes-modele.js`, `pages-enregistrees.js`) ; chaque partie ajoute ses membres et
  ne peut pas en remplacer un. De même `Geometrie.declarerPartie` (`geometrie-dessin.js`, `geometrie-gestes.js`) et
  `Manip.declarerPartie` (`manipulation-paquets.js`, `manipulation-gestes.js`).
- **Les nombres de la Numération** (`tableaux/nombres-concurrents.js`) : `Tableau.nombre()` et `Tableau.poserNombre(n)` valent
  pour le nombre qu'on règle (le seul, le plus souvent) ; `Tableau.nombres()` rend les un à trois nombres, `poserNombres(liste)`
  les change sans en ajouter, `ajouterNombre(n)` et `retirerNombre(place)` changent leur compte. Un code qui agit sur « tout le
  tableau » (tirage, corbeille, niveau) passe par `nombres()` et `poserNombres()`.
- **`Tableau.declarerHistorique(h)`** (lot 9) : `HistoTab` s'y inscrit ; `Tableau.regler` et `Tableau.restaurer` lui
  signalent chaque réglage et chaque séance ouverte. **`Tableau.declarerProfils({html, brancher, numeration})`** (lot 9) :
  le cours double (`journee/cours-double.js`) y inscrit son sélecteur de profil (options de la Numération) et les réglages
  de numération de chaque niveau ; sans inscription, les options de la Numération n'ont pas de sélecteur de profil.
- **`HistoTab`** (`tableaux/historique.js`, 10 novembre 2026) : ↶ ↷ et corbeille rouge communs aux tableaux.
  `HistoTab.DEF[type] = {lire(t) → état comparable, remettre(v), vider()}` (un nouveau type de tableau y ajoute le sien) ;
  `HistoTab.signaler(type)` après un changement venu d'ailleurs que `Tableau.regler` (qui signale déjà) ; `avantTrait(type)` /
  `apresTrait(type)` autour d'un trait sur le calque ; `aller(-1 | 1)`, `vider()`, `majuscule()` (état des boutons). Un pas est noté
  au début du geste suivant ou 350 ms après le dernier geste ; un changement sans geste depuis le dernier pas rejoint l'état
  courant. Les réglages d'outil (`HISTO_REGLAGES`) restent hors de l'état. La Géométrie garde sa pile (`Geometrie.historique`).
- **Gomme vectorielle de `Tableau`** (`tableaux/tableaux.js`) : `masqueGomme(contenu, effacements, id, W, H, bornes)` enveloppe un dessin SVG dans ses découpes ; `distanceSegment(p,a,b)`, `toucheTraitGomme(points,a,b,rayon)` et `toucheRectGomme(a,b,rayon,rectangle)` déterminent les objets traversés par le mouvement de la souris, même entre deux événements espacés. Utilisés par Géométrie et les outils des lignages ; aucune écriture ni historique dans ces helpers.
- **Curseurs et empreinte de gomme de `Tableau`** (`tableaux/tableaux.js`) : `curseurOutil(nom,couleur)` retourne le curseur SVG du crayon, stylo ou de la gomme ; `apercuGomme(ev,rx,ry=rx,surface=null)` montre un disque/une ellipse aux rayons exprimés en pixels d’écran, limité à la surface éventuelle ; `masquerApercuGomme()` retire cet aperçu. Les changements d’outil/vue et sorties de surface le masquent ; aucun effet sur les données. Géométrie convertit ses 14 unités SVG en pixels d’écran ; lignages et canevas utilisent un rayon de 20 pixels.
- **`A4`** (`documents/fiche-a4.js`, preparer/commun-a4.js jusqu'au lot 11) : `A4.tete(titre, sous, corrige)`, `A4.page(contenu, orient, taille)`,
  `A4.apercu(zone, pages, {orient, css})`, `A4.imprimerFiche(titre, pages, {orient, css, taille})`, `A4.hasard`, `A4.melanger`,
  `A4.oublierLaDerniere()` (retire de la page la dernière feuille préparée).
- **`Preparer.declarerOutil(id, def)`** (`preparer/preparer.js`) : un outil de Préparer s'inscrit (`{nom, icone, aide,
  rendre(zone, barre)}`). **`Preparer.declarerJournee({fermer, sous, ecran})`** (lot 10) : « Ma journée »
  (`preparer/ma-journee.js`) donne à son outil la ligne sous les outils (`sous(fiches)`), son dessin
  (`ecran(zone, écran, fiches)`) et ce qu'il fait quand on le quitte ; `Preparer.joursType()` : les jours de l'emploi du temps.
- **`EdtGrille.declarerPartie(partie)`** (`preparer/edt-grille.js`, lot 10) : la grille horaire est écrite en trois fichiers
  (`edt-grille-gestes.js`, `edt-grille-panneau.js`) ; une partie ajoute ses membres, elle n'en remplace pas.
  `EdtGrille.dessiner(z, quoi, cols, {detail, reserve})`, `fermer()`, `mise(plans, H)`, `places(plan, nivs, sauf)`.
- **`ExportPdf`** (`documents/export-pdf.js`, dans preparer/ jusqu'au lot 11) : ajoute un bouton « PDF » à côté de **chaque bouton de Préparer marqué
  `data-imprimer`** (observateur de mutations gardé, voir dettes connues de l'atelier) ; `ExportPdf.enregistrer(bouton)`
  rend la fiche en image et écrit le PDF. `RitPdf` fait de même pour les rituels.
- **`Docs.declarerTableaux({lecture, extLecture, restaurer})`** (lot 12, `documents/documents.js`) : Tableau › Lecture
  (`tableaux/lecture.js` : `Lecture`, `EXT_LECT`) et la reprise d'un tableau enregistré (`tableaux/tableaux.js` :
  `Tableau.restaurer`) s'inscrivent auprès des documents ; le panneau Documents, la visionneuse et la fenêtre d'un
  document les lisent dans `Docs.tableaux` (documents/ n'importe plus tableaux/).

## 11. Mises à jour et application

- **`MiseAJour`** (`coeur/mises-a-jour.js`) : `ADRESSE` (fiche du site public), `CLES` (clé publique Ed25519), `prefs()`
  (`{auto, essais, adresse, derniere, annoncee}` dans `prefs.maj` ; `essais` vrai seulement si la case est cochée,
  l'ancien `canal` est ignoré), `canaux()` (`["stable"]` ou `["stable", "essai"]`), `choisir(c)` (la version stable plus
  récente d'abord), `verifier({silencieux, accueil})`, `ouverture()` (proposition sur l'écran d'accueil, `#accueilMiseAJour`),
  `installer({direct})`, `comparer(a, b)` (nombre par nombre),
  `section(z)` (Réglages › Mises à jour), `edition()`.
- **`AppliBureau`** (`coeur/appli-bureau.js`) : `actif`, `appeler(cmd, args, opts)` (commande Rust), `choisirDossier()`
  (l'application le retient aussitôt), `retenir(chemin)` (le dossier dont ce navigateur garde les copies),
  `dossierRetenu()`, `pleinEcran(etat)`, `ouvrirSite(lien)`, `ouvrirNavigateur(url)`. `DossierBureau`/`FichierBureau`
  imitent `FileSystemDirectoryHandle`/`FileSystemFileHandle` (`getDirectoryHandle`, `getFileHandle`, `entries`,
  `getFile`, `createWritable`, `removeEntry`). Détail : [`../APPLICATION_WINDOWS.md`](../APPLICATION_WINDOWS.md).
- **`ModeRemplacant`** (`coeur/edition.js`) : `actif()` (ce que cette fenêtre suit) ; `changeAilleurs()` (une autre fenêtre du poste
  l'a engagé ou quitté : `Remplacant.suivreLesAutresFenetres()` fait alors le même passage) ; **`DroitsAcces`**
  (`coeur/droits-acces.js`) : `lisible(cle)`, `enregistrable(cle)` (à demander avant une écriture que Glacis fait de lui-même),
  `droitDEcrire(cle)` (relit le mode : `Store.set`) ; **`DonneesFermees`** : `html(titre)` puis
  `brancher(zone)` dans un écran, `dire(titre)` en boîte de dialogue. `Store.set` d'une donnée non ouverte ne change rien et
  le dit ; `{enseignant: true}` : un changement qui vient quand même de l'enseignant (son cahier journal Word).
- **`EDITION`** (`remplacant/edition-remplacant.js`) : `"classe"` ou `"remplacant"` ; `EditionRemp.actif`.
- **`DEMO`** (`coeur/edition.js`) : vrai dans la classe de démonstration (`?classe-demo`) ; `PREFIXE_DES_CLES` vaut alors `"gldemo"`,
  `AppliBureau.actif` est faux, `Dossier.choisir()` refuse, `MisesAJour.auto()` ne fait rien.
  Elle démarre seule ; avec `&depart` (`?classe-demo&depart`, films de la page de présentation), l'écran d'accueil reste
  affiché jusqu'à « Commencer » (`Depart.fini` : promesse tenue à la fin de `demarrer()`).
- **`Presentation`** (`documents/presentation.js`) : mode présentation d'un PDF ; `Presentation.actif` coupe la télécommande.

## Registre d'actions — `coeur/actions.js` (12 novembre 2026)

Ce que l'assistant peut proposer ou faire est **déclaré par le module qui sait le faire**, en fin de fichier, comme un
type de tableau (`Tableau.declarerType`) ; l'assistant ne connaît que le registre.

| Appel | Rôle |
|---|---|
| `Actions.declarer({id, nom, description, icone, place, priorite, niveaux, defaut, remplacant, rappel, quand, faire, annuler})` | déclare une action ; `id` unique (erreur sinon) ; `place` : `"conseil"` (carte) ou `"point"` (gestes sous « Le point du jour ») ; `niveaux` : modes permis en plus de « Désactivée » (`"proposer"`, et `"auto"` seulement pour une action sans risque) ; `rappel:true` : désactivée, la carte reste avec ses seuls gestes |
| `quand(s, c)` (peut être asynchrone) | `s` = `Assistant.sonde()`, `c` = contexte de l'assistant (`bilanDate`, `bilan`, `bilanPret`, `reprises`, `documents`, `termine`…) → `null`, ou `{cle?, date?, titre, raison, bouton?, gestes?:[{nom, icone?, faire()}]}` ; `cle` : l'occurrence (par défaut `id:AAAA-MM-JJ`), `bouton` : libellé de ce que fait `faire`, `gestes` : navigation |
| `faire(o, c)` | fait l'action → `{texte, donnees?}` (ligne du journal, **sans prénom ni note**, et de quoi annuler), ou `null` si elle est abandonnée (dialogue refermé) |
| `annuler(donnees)` | facultatif : défait l'action ; `false` = refus (la ligne n'est pas marquée annulée) |
| `Actions.mode(id)`, `Actions.regler(id, mode)` | `"non"`, `"proposer"` ou `"auto"` ; un mode non permis pour l'action est ignoré |
| `await Actions.proposees(s, c)` | propositions du moment : `{…proposition, a (l'action), id, mode, cle, date}` ; en remplacement, seulement les actions `remplacant:true` |
| `await Actions.executer(o, c, {auto})` | fait et note au journal ; `Actions.entree(cle)` : dernière ligne d'une occurrence ; `Actions.duJour(d?)` ; `Actions.annulable(x)` ; `await Actions.annuler(n)` (numéro de la ligne) ; `Actions.nonVues()` et `Actions.voir()` : actions faites seules pas encore lues |

Actions déclarées : `bilan` et `reprises` (`preparer/apres-classe.js` : `Apres.toutFait`, `defaireFait`, `reporterPlusieurs`,
`ecrireReport`, `aReprendre`, `ouvrirBilan`, `rafraichir`), `cantine` (`eleves/cantine.js`), `metiers` (`eleves/metiers.js`),
`rapport` (`journee/journee-faites.js`), `transition` (`journee/visualisation.js`) ; lot 6 : `sauvegarde`
(`coeur/sauvegardes.js` : `Sauvegarde.age()`, `Sauvegarde.autoFaite`), `erreurs` (`accompagnement/reglages.js` ;
`JournalErreurs.nouvelles()`, `marquerVu(e?)`, `copier()`), `rapport-semaine` (`journee/rapport.js` : `SemaineFinie.derniere(s, c)`),
`cahier-journal` (`journee/cahier-journal-word.js` : `CahierJournalWord.existe(lundi)`, `ecrire(lundi)`, `retirer(nom, modif)`),
`fin-periode` (`resultats/appreciations.js`, sans `faire`) (`store-maj` a disparu avec le Store, 20 novembre 2026). Côté assistant : `Assistant.geste(cle, k)`,
`dessinerJournal(c)`, `reglerActions()`, `automatismes(c)` (jamais en remplacement, en aperçu, pendant un tutoriel ou sans
dossier ; une fois par clé).

## Classe de démonstration et étapes interactives — `accompagnement/demonstration.js` (12 novembre 2026)

| Appel | Rôle |
|---|---|
| `Demonstration.ouvrir(tuto?)` | dans la vraie page : cadre `#demoFond` › `#demoCadre` sur `?classe-demo=1[&tuto=<id>]` ; sans effet si déjà ouvert ou si `DEMO` |
| `Demonstration.fermer()` | retire le cadre, vide les clés `gldemo*` et la base `gldemo`, rend le focus (ampoule de l'assistant) |
| `Demonstration.dossier()` | asynchrone, dans la page de démonstration : le `DossierMemoire` de la classe fictive, à l'heure de la page et au thème de la vraie page |
| `ClasseDeDemonstration.dossier(instant, {classe, changes})`, `.jours()` | asynchrones (`accompagnement/classe-de-demonstration.js`) : la classe telle qu'elle est à ce moment de la semaine du 9 au 13 novembre 2026 ; ses jours d'école (`"2026-11-09"`…) |
| `ClasseDeDemonstration.allerA(dossier, instant, {garder})` | pose les fichiers de ce moment ; ce que le visiteur a noté reste, sauf `garder: false` (retour à un jour passé) |
| `Demonstration.installer()` | asynchrone : ruban `#demoRuban` (`poserLeRuban` : jours `[data-jour]`, `#demoInventee`, `#demoTutoriel`, `#demoNeuf`, `#demoQuitter` ou `#demoInstaller`), tutoriel `?tuto=` lancé (par le moteur inscrit) ; `?tuto=vivant` (`TUTO_VIVANT`) ouvre le tutoriel vivant ; `?classe=` ouvre une autre classe que le CP (`#demoClasse` mène au choix) |
| `ClasseDeDemonstration.autresClasses()`, `.changements(dossier)` | asynchrones : les classes de la page en plus du CP ; ce que le visiteur a changé dans celle qu'il quitte |
| `ClasseDeDemonstration.tutorielVivant()` | asynchrone : la liste des gestes (`classe-de-demonstration/tutoriel-vivant.json`), telle qu'elle est dans la page |
| `TutorielVivant.installer(ruban, {classe, faits, enCours})`, `.montrer(ecran)`, `.montrerLesClasses()`, `.montrerLeJour(date)` | `accompagnement/tutoriel-vivant.js` : la bulle `#tutoVivant` ; écrans `"accueil"`, `"geste"`, `"inventee"`, `"fin"`, `"replie"` |
| `Demonstration.declarerTutoriels(T)` | le moteur des tutoriels s'inscrit (`AideAssistant`, à son chargement ; lot 12 : la démonstration n'importe plus l'accompagnement) |
| `Demonstration.quitter()` | message `glacis-demo:quitter` à la page hôte ; seule dans un onglet : retour à la page sans paramètre |
| `DossierMemoire` (`accompagnement/dossier-en-memoire.js`) | comme un dossier du navigateur : `getDirectoryHandle`, `getFileHandle`, `removeEntry`, `resolve`, `entries/values/keys`, `getFile`, `createWritable` ; en plus : `poser(chemin, contenu)` (texte ou octets), `lire(chemin)`, `retirer(chemin)`, `fichiers()`, `dedoubler()` |

Étape interactive d'un tutoriel : `etape.essai = {consigne, zone?, debut?(), fait(depart), faire()}` (`essaiTutoriel(id,
titre, e)`, en fin de `accompagnement/tutoriels-reglages.js` ; un geste dont le tutoriel n'est pas encore ajouté attend
son ajout : l'ordre de chargement des modules ne compte pas). `Tour.afficher` ne l'active que si `DEMO` : bulle
`#tourBulle[data-essai="attente"|"fait"]`, paragraphe `#tourEssai`, bouton `[data-t="f"]` (« Fais-le pour moi »), voile
`#tourFond` percé par `clip-path`. Hors démonstration : bouton `[data-t="d"]` (« Essayer en démonstration »).
`Tour.guide` : identifiant du tutoriel en cours.

## Recherche commune — `accompagnement/recherche.js` (12 novembre 2026)

| Appel | Rôle |
|---|---|
| `Recherche.declarer({id, nom, elements()})` | une source ; `elements()` (synchrone, sans lecture du dossier) rend `{cle, nom, desc, mots?, icone, prive?, ouvrir()}` ; `nom` de la source = étiquette du résultat (« Écran », « Outil », « Site », « Assistant ») ; `prive:true` : pas en remplacement ; `icone` : nom d'un pictogramme (`ICONES`) |
| `Recherche.mots(q)`, `Recherche.rang(it, mots)` | mots normalisés (sans accents) ; rang 0 (tous les mots dans le nom), 1 (une partie), 2 (seulement dans `desc` ou `mots`), −1 (absent) : la règle d'Explorer (`Applis.rang` y renvoie) |
| `Recherche.chercher(q, {max = 8})` | résultats triés par rang, sans doublon de `cle`, avec `source` |
| `Recherche.reglages(id)` | ouvre les Réglages sur une rubrique (`ouvrirRubriqueReglages(id)` de `accompagnement/reglages.js`, lot 12) |

Sources déclarées : `ecrans` (Accueil, Explorer, chaque tableau, chaque rituel, Préparer et chacun de ses outils, Résultats,
appel, cantine, élèves, rappels, documents, rapports, chaque rubrique des Réglages avec ses sections, plein écran),
`outils`, `sites`, `actions` (registre : mène à l'onglet Conseils ; déclarée par `accompagnement/assistant.js` depuis le
lot 12, toujours en dernier). Côté assistant : `AideAssistant.acces` (résultats
affichés), `AideAssistant.aller(i)`, `Assistant.chercher()` (Ctrl+K : onglet Apprendre, champ sélectionné).
Les documents du dossier restent cherchés par Explorer (`Applis.chercher`, lecture des sous-dossiers).

## Assistant (5.1.0)

`Assistant.init()` installe l'ampoule à gauche et ses accès souris/clavier/tactile.
`Assistant.ouvrir(survol = false)` bascule la bulle au clic ; `true` ouvre sans focus ni fermeture si déjà ouverte,
et sur « Apprendre › Cet écran » hors Journée quand l’écran a des tutoriels, sauf juste après l’action d’un conseil
(`Assistant.suiteConseils`, posé par l’action, consommé à l’ouverture suivante).
`Assistant.garder(oui)` règle le maintien temporaire, en mémoire de session ;
`Assistant.fermer(revenir = true)` replie, avec retour du focus à l'ampoule si demandé.
`Assistant.fermerBientot()` programme le repli du survol après 600 ms sans toucher aux saisies.
`Assistant.choisirOnglet("apprendre"|"conseils")` choisit son contenu.
`AideAssistant.rendre()` actualise le catalogue selon l’écran ou le panneau ; `AideAssistant.contexte()` → `{cle, nom}`
(`applis` quand le panneau Applis est ouvert, `appli` avec le nom de l’appli affichée) ; `AideAssistant.pourEcran()`
donne les tutoriels de l’écran affiché (`correspond(g, c)`, même règle que le filtre « Cet écran ») ;
`AideAssistant.lancer(id)` lance un parcours détaillé et demande le code si nécessaire.
Lot 12 : `AideAssistant` est le moteur (`accompagnement/assistant-tutoriels.js`) ; le catalogue est dans six modules
`tutoriels-*.js` qui appellent, au chargement, la fonction de leur partie : `AjouterTutoriel.classe(id, nom, description,
categorie, icone, contextes, ouvrir, lignes, protege?)` (`accueil`, `tableaux`, `atelier`, `rituelsOutils`, `classe`,
`reglages`). Les tutoriels se rangent à la place de leur partie (`PARTIES_DU_CATALOGUE`), dans l'ordre où le module les
ajoute, quel que soit l'ordre de
chargement des modules. L'assistant s'y inscrit (`AideAssistant.declarerAssistant(Assistant)`) ; ses
membres `contexte`, `sonde`, `conseils` et `dessinerPoint` sont dans `accompagnement/assistant-conseils.js`
(`Assistant.declarerPartie`). `Assistant.restreint()` renvoie `Remplacant.restreint()` (édition Remplaçant ou mode
remplaçant de la classe), que les visites guidées lisent aussi.
`Tour.lancer({titre, etapes}, retour)` réutilise le moteur visuel avec sauvegarde/restauration de
la vue, des préférences de tableau/rituels, du sous-onglet Préparer et des fenêtres initiales ; depuis le 12 novembre 2026,
la fenêtre de fluence et Explorer ouverts par un tutoriel sont refermés à la fin (`ecrans.fluence`, `ecrans.explorer`),
et un tutoriel peut montrer l'assistant lui-même (la bulle du tutoriel ne le referme pas).
Les appels historiques `Tour.lancer(noms, retour)` conservent la visite de découverte.
Repères (9 novembre 2026) : `Reperes.trouver(cible)` → `{el, rang, nombre, sel, cache}` (`rang` 0 = premier état de
« `a|b` », −1 = absent ; `cache` = élément présent mais masqué, révélé par l'étape) ; `Reperes.valide(cible)` contrôle la
forme `#id`, `@nom` (`data-tour="nom"`) ou `#id [data-x="y"]`. Une étape ou une visite peut porter `si()` (condition
d'édition : visite Préparer hors remplacement, message en mode remplaçant). `Tour.trace` et `#tourBulle[data-vu]`
servent au test strict ; le moteur attend la cible au lieu d'un délai fixe et échappe le texte des étapes.
Une étape peut préparer l'écran (`prep`, 5ᵉ élément d'une étape du catalogue) ; `Tour.ranger()` referme la boîte de
dialogue (`Dialogue.fermer(null)`) et les menus ouverts par l'étape, à chaque changement d'étape et à la fin.
Une génération de rendu périmée est annulée ; Tab reste dans la bulle, Échap termine le parcours.
`Assistant.sonde(d = maintenant())` (12 novembre 2026, lot 1 de l’audit de l’assistant) : lecture seule, synchrone,
sans prénom → `{date, ecran:{cle, nom}, remp, dossier, classe:{niveaux, coursDouble, ecole}, edt (sondeEmploiDuTemps(d)),
moment ("sansClasse" | "avant" | "classe" | "pause" | "apres"), jour:{date, aujourdhui, activites, debut, fin (minutes), semaine,
periodes, ailleurs:[{titre, debut, lieu, intervenant}]}, rappels, etat?:{inscrits, demi, appel:{matin:{valide, absents},
apm}, cantine:{valide, repas} | null}}` ; `jour` est aujourd’hui, ou le prochain jour de classe ; `etat` seulement pour
la classe (ni remplacement ni aperçu), un jour de classe, dossier relié.
`Assistant.dessinerPoint(c)` écrit « Le point du jour » (`#assistantPointSection`) d’après `c.sonde`.
`Assistant.disponibles(liste)` retire les conseils masqués ou remis à plus tard ; `Assistant.poserPastille(liste)` compte
ceux de priorité ≥ `Assistant.PASTILLE` (55) → `#assistantPoignee[data-signal]`, `aria-label`, `Assistant.signal` et le nombre de
l’onglet Conseils (`marquerOnglet`). `Assistant.signaler()` recalcule panneau fermé (page visible, une fois à la fois) ;
`signalerBientot()` regroupe les appels (400 ms). `Assistant.voirTout` : tous les conseils au lieu des trois premiers.
`AideAssistant.contexte()` rend aussi `{cle:"site", nom}` (nom du site), `{cle:"auto"}` et `{cle:"preparer:<outil>", nom}`.
`Assistant.actualiser(verifier = false)` ne travaille que si le panneau est ouvert et la page visible ;
La lecture du suivi n’a lieu que dans l’onglet Conseils. `true` revérifie les documents joints d’aujourd’hui (classe pas finie) et du prochain jour dans le dossier, via
`Visu.fichier` ; résultat par date dans `Assistant.documents.jours`.
Les événements existants `dossier:branche`, `dossier:recharge`, `rafraichir`, `vue:affichee`, `edt:change` et
`panneau:fermeture` assurent les raccords (pastille comprise), sans ajouter d’accroche ni modifier une fonction d’un autre module.
