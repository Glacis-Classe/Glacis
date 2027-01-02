# Fonctionnalités par écran

**En bref.** Ce que l'enseignant voit et fait dans chaque écran de « Glacis » (version **6.0** et suivantes), et où se trouve le
code correspondant. Pour le détail d'un module :
[`MODULES.md`](MODULES.md).

---

## Page de démarrage (« Commencer ») — `#start`

- Carte en verre : date du jour, **Commencer**, **Je suis remplaçant·e**, **Choisir le dossier** (si aucun n'est relié),
  note sur l'état du dossier (« Dossier « … » connecté », autorisation à redonner, navigateur sans dossier).
- « Commencer » est le clic qui permet de redemander l'accès au dossier (le navigateur ne l'accepte qu'après un clic) et
  de débloquer le son. Paramètre `?demo` : démarre sans clic.
- Code : `coeur/accueil.js`, `demarrage/demarrage.js` (`init`, `demarrer`, `dossierInaccessible`), `styles/accueil.css`.

## Accueil (ancienne Journée) — `#vueJournee`, grille de widgets (5.2.9)

- L'écran d'accueil est une **grille magnétique de 4 × 4 cases** où se posent des **widgets** à tailles fixes, façon
  iPad. Disposition de départ = l'ancienne Journée : **En ce moment** (grand), **Ensuite** (moyen), **Journée** (grand) ; dans une
  classe à deux ou trois niveaux (25 décembre 2026) : **En ce moment** (très large) et **Journée** (bandeau) dessous, tant que
  l'Accueil n'a pas été arrangé à la main.
- Widgets : **En ce moment** (petit : activité et temps restant ; moyen : + étape en cours et boutons ; grand : toute la
  séance ; large et très large, 24 décembre 2026 : toute la largeur de l'Accueil, sur deux ou trois rangées),
  **Ensuite** (petit, moyen), **Journée** = cahier journal du jour (grand : une demi-journée, l'autre sur une ligne ; moyen : ce
  qui est fini sur une ligne, puis la suite ; bandeau : la demi-journée couchée sur toute la largeur), **Horloge** à aiguilles (petit, grand), **Date** (petit : page de calendrier ; moyen : jour,
  mois, hier et demain).
- **Outils de la classe** (2e lot) : **Raccourcis** (applis du dossier « Applis » dans l'application Windows, puis sites
  de Réglages › Sites internet ; un clic les ouvre), **Notes** (l'ancien Post-it, 14 novembre 2026 : les notes de Rappels › Notes sur
  l'Accueil, écrites et modifiées ici comme dans les Rappels ; petit : une note, moyen : deux, grand : quatre ; « ＋ » et
  « Ouvrir » à toutes les tailles ; lecture seule des seules notes posées en remplacement), **Minuteur** (anneau et temps qui reste ; Démarrer / Pause,
  Recommencer ; en moyen 1, 3, 5, 10 min et « Fin de l'activité » ; un clic sur l'anneau ouvre la fenêtre du minuteur),
  **Tirage au sort** (même tirage équitable que le panneau Élèves), **Métiers** (semaine en cours, absents barrés et
  remplaçants ; un clic ouvre l'onglet Métiers), **Rappels** (alarmes et notes du jour, en rouge quand une alarme sonne ;
  notes cachées en remplacement ; un clic ouvre les Rappels).
- **Rituels de tous niveaux** (3e lot, GS → CM2) : **Nombre du jour** et **Calcul mental** reprennent le moteur de l'onglet
  Rituels (niveau, période, palier, série gardée : le même nombre et la même série des deux côtés) ; niveau et période en
  pastille ; un clic sur une question montre sa réponse ; « Autre nombre » (caché quand le nombre est gardé), « Tout
  montrer » et « Nouvelle série ».
- **Mot et phrase du jour** (groupe « Rituels de tous niveaux », 13 novembre 2026) : les mêmes données que l'onglet Rituels ›
  Mot et phrase du jour (`jour().rituel`, écrire dans l'un se voit dans l'autre), niveau et période en pastille, défi du
  niveau. **Mot du jour** (petit, moyen, grand) : ✎ pour l'écrire sans toucher à la phrase, « Piocher » (un mot de la
  liste de la Lecture flash du niveau), cursive sur Seyès en grande taille. **Phrase du jour** (moyen, grand) : chaque
  mot est un bouton, marques non enregistrées et « Effacer » ; GS et CP : un clic numérote les mots pour les compter ;
  CE1 et CE2 : verbe, sujet ; CM1 et CM2 : verbe, sujet, complément ; au CP, « Déchiffrable » (si « vérifier » est coché
  dans les Rituels) montre l'analyse des sons étudiés. Modifiables en remplacement, comme les Devoirs.
- **Organisation de la classe** (3e lot) : **Devoirs** (pour le prochain jour de classe, ‹ › pour un autre jour de classe,
  ✎ pour écrire une ligne par devoir ; gardés dans `prefs.accueil.devoirs`, soixante jours ; modifiables en remplacement),
  **J'ai fini** (le plan de travail des élèves qui ont fini, liste numérotée écrite par l'enseignant, `prefs.accueil.jaifini` ;
  lecture seule en remplacement), **Agenda de la classe** (prochains événements du calendrier, puis les jours d'école avant
  les vacances ; un clic ouvre le calendrier). La fenêtre « Ajouter un widget » range les vingt et un widgets en cinq
  groupes : « La journée », « Outils de la classe », « Rituels de tous niveaux », « Organisation de la classe » et
  « Culture et découverte ».
- **Culture et découverte** (GS → CM2, 13 novembre 2026) : **Ce jour-là** (un fait marquant de la date du jour, lu à voix haute :
  « Le 13 novembre 1907, … » ; « Il y a 119 ans » ; au CE1 et après, un clic montre la soustraction, au CM le siècle en
  chiffres romains ; la journée internationale du jour s'il y en a une ; « Mon fait » : le fait de l'enseignant pour cette
  date, `prefs.accueil.cejour`), **Où est-ce ?** (une carte avec un lieu en couleur ; un clic sur la carte ou « Montrer »
  révèle son nom ; GS-CP continents, océans et la France ; CE1 la France, ses pays voisins, ses mers, Paris et Metz ; CE2
  régions, grandes villes, grands fleuves ; CM1 régions, départements du Grand Est, massifs, rivières ; CM2 pays et
  capitales d'Europe, continents), **Œuvre du jour** (peinture, sculpture, architecture, musique, photographie ancienne…
  du domaine public : titre, auteur, date, lieu, deux questions d'observation ou d'écoute du cycle ; aucune image fournie,
  « Mon image » associe la sienne, rangée dans le dossier de la classe, « Voir l'image » l'affiche en grand). Même contenu
  toute la journée, même après rechargement ; « Autre » passe au suivant (gardé pour la journée). En remplacement : lecture
  et « Autre » seulement.
- **« Modifier l'accueil »** (petit bouton en bas à droite) : glisser un widget (case d'arrivée en pointillés, rouge
  s'il n'y a pas de place ; les widgets recouverts vont à la place quittée, sinon à la première place libre), Petit /
  Moyen / Grand (et Large, Très large pour « En ce moment » ; les voisins prennent alors une taille plus petite s'il le
  faut), bouton rouge pour retirer, « Ajouter un widget », « Disposition de départ », « Terminé » ou Échap.
  Disposition enregistrée dans `prefs.accueil` (dossier de la classe). Pas de modification en édition ou mode remplaçant.
- **En ce moment** (feuille Seyès, pièce maîtresse) et **Ensuite** : l'activité **ne change qu'à la validation de l'enseignant**
  (« Valider », case cochée, Page suivante ; la flèche à côté de « Valider » note l'activité en partie, à revoir ou pas
  faite, puis passe à la suite, 24 décembre 2026 ; pauses à l'heure ; l'assistant propose de valider passé le temps prévu, délai
  réglable ; « Tout est fait jusqu'ici » en retard ; journée finie 15 min après sa fin prévue, 14 novembre 2026) ;
  barre de progression ; lieu et intervenant de l'activité ; bouton **minuteur jusqu'à la fin de l'activité** ; fin
  d'activité annoncée (option, désactivée par défaut : la barre et la carte s'allument quelques minutes avant, son doux
  facultatif) ; consignes, PDF, Word, image ou site joints à l'activité, ouverts **en fenêtre** ; **séance liée** (un
  tableau ou les rituels enregistrés, 12 novembre 2026), ouverte d'un clic telle qu'elle a été préparée. Dans le widget
  « Journée », un bouton au bout de chaque activité qui a des pièces jointes en ouvre la liste (au-dessous, ou au-dessus
  faute de place).
- **Feuille de route de la séance** (24 décembre 2026) : le contenu écrit dans le cahier journal ou l'emploi du temps se lit en
  objectif, étapes numérotées avec leur durée, réussite et matériel. Un clic sur le **numéro** coche l'étape (facultatif, gardé
  avec la journée, sans donner de statut) ; l'étape en cours, la première non cochée ou celle de l'horaire, est ouverte en
  entier ; toucher une autre l'ouvre ; la barre de temps est coupée selon les étapes. Le texte prend la plus grande taille qui
  tient. « Faite en partie » rappelle les étapes qui restent, et le report n'écrit que celles-là.
- **Widget Journée** (repensé le 25 décembre 2026) : **une demi-journée en grand**, celle du moment ; l'autre tient sur une ligne
  et s'ouvre d'un clic. Une rangée par moment, une **colonne par niveau** quand ils ne font pas la même chose ; une **case
  « faite »** par activité et par niveau (faite, en partie, à revoir, pas faite : même statut que le bilan). On y voit l'heure
  qu'il est, l'étape en cours, le **matériel à sortir** pour l'activité suivante, et quand l'enseignant est avec chaque niveau
  (trait plein). Le texte prend la plus grande taille qui tient : rien ne défile.
- **Toucher une activité** (ou Entrée) la **déplie sur place** : séance entière, matériel et documents, ce qui a lieu en même
  temps, les quatre choix pour la noter (toucher celui qui est donné le retire), « C'est l'activité en cours », « Ouvrir dans
  Préparer » ; en bandeau, elle s'ouvre au-dessus. En cours double ou triple, ces gestes ne valent que pour le niveau touché.
  Trois icônes en haut : « Autre jour » (aperçu d'une journée préparée : rien n'est noté), « Rapport du jour », « Rapport de la
  semaine ».
- **Cours double ou triple** : activités au même moment côte à côte ; dans « En ce moment », une colonne par niveau avec sa
  séance, ses étapes à cocher et son matériel (trois niveaux dans une carte étroite : un onglet par niveau) ; écran « autonomie ».
- **Chaque niveau avance à son rythme** (24 décembre 2026) : « Valider CP » note le créneau des CP et les fait passer à la suite,
  sans toucher aux CE1 ; la flèche d'à côté et « Précédente » ne valent aussi que pour ce niveau. Un niveau en avance le voit
  écrit (« 6 min d'avance ») et garde toute la durée prévue. Avant une récréation ou une activité commune, il **attend les
  autres** ; pour une activité commune, « Commencer sans attendre ». « Tout valider » note tous les niveaux d'un coup quand ils
  sont au même créneau. « Ensuite » donne une ligne par niveau quand leurs suites diffèrent ; la pastille, le minuteur et
  l'assistant suivent le moins avancé. Une classe qui valide toujours tout le monde ensemble ne change rien à ses habitudes.
- **Avec l'enseignant ou en autonomie** (25 décembre 2026) : en cours double ou triple, chaque niveau peut commencer avec
  l'enseignant puis finir seul, ou l'inverse. Cela se règle dans le panneau d'une activité (« Emploi du temps », « La semaine »,
  « Le jour ») par une frise par niveau : toucher un moment le bascule, glisser un repère déplace l'heure du relais ; un jour préparé
  peut le dire étape par étape. **Le jour a le dernier mot** ; ce qu'il ne dit pas suit l'emploi du temps. Dans « En ce moment »,
  la colonne où se trouve l'enseignant est marquée, chaque étape montre par un personnage avec qui elle se fait (le toucher la
  change pour aujourd'hui), et l'en-tête annonce le **relais** (« Relais vers les CE1 dans 6 min »), puis le propose d'un clic
  (« C'est l'heure du relais vers les CE1 », « Les CE1 sont prêts »). Rien de réglé : rien ne s'affiche.
- **Une fiche de préparation liée** (25 décembre 2026) : ses **phases prennent la place des étapes** du cahier journal, dans « En ce
  moment », dans la Journée et dans les consignes en grand : même dessin, mêmes coches, même « Il reste les étapes 3 et 4 » quand
  on note « en partie », même report. L'objectif n'est écrit qu'une fois. La phase ouverte montre ce que fait l'enseignant, la
  **consigne des élèves**, le temps qui lui reste et un minuteur ; toucher une autre phase l'ouvre, « Phase en cours » revient à
  celle de l'horaire. Le matériel et la différenciation de la fiche complètent ceux de l'activité ; un bouton l'ouvre en entier.
  En cours double, **chaque colonne lit la sienne**. Une phase « Autonomie » se fait sans l'enseignant.
- **Consignes en grand** (25 décembre 2026) : l'écran des élèves, pour la classe ou pour un niveau en autonomie. Il montre, dans cet
  ordre : la **consigne écrite pour aujourd'hui** (bouton « Consignes », une par ligne ; tout effacer la retire), celle de la
  **fiche de préparation** (phase en cours), sinon les **étapes de la séance**, sans objectif ni durée ; sans étapes numérotées, son
  texte ; rien de préparé, la description de l'emploi du temps. Le texte se rapetisse pour que tout tienne à l'écran.
- **Consignes à côté du tableau** (25 décembre 2026) : le **volet d'autonomie** montre ces mêmes consignes sur un tiers de l'écran, à
  côté des Tableaux ou des Rituels, qui gardent les deux autres. Une **languette** (niveau et minutes) se propose dès qu'un niveau
  est en autonomie ; rien ne s'ouvre seul. Changer de côté (gardé avec la classe), masquer, agrandir, fermer jusqu'à la prochaine
  autonomie ; écrire les consignes, changer de phase ou de niveau comme en grand. Les réglages des Rituels se replient d'office. Pas
  proposé sur une page trop étroite (vidéoprojecteur 4:3).
- **Bilan de tous les niveaux** : les activités propres aux autres niveaux ont leur ligne dans le bilan de Préparer, les rapports
  du jour et de la semaine et le fichier Word ; la suite d'une activité se reporte au prochain créneau de la matière **à ce niveau**.
- Après la classe : écran **Bilan + Préparer** (ce qui a été fait, reports, préparation du lendemain).
- Tout ce qui se **modifie** est dans **Préparer** (choix retenu : la projection reste propre).
- Code : `journee/widgets.js` (grille, mode Modifier), `journee/widgets-types.js` (widgets), `journee/widgets.css`,
  `journee/deroule.js` (état), `journee/avance-par-niveau.js` et `journee/bilan-par-niveau.js` (cours double),
  `journee/rendu.js` (affichage), `preparer/apres-classe.js` (`Apres`),
  `journee/journee-faites.js`, `journee/visualisation.js`, `journee/cours-double.js`, `journee/volet-d-autonomie.js` (sur
  `coeur/volet.js`), `styles/charte.css`.

## Barre de menus (haut de l'écran), accès rapides et pastille « en ce moment → ensuite »

- **Barre de menus** toujours visible (11 novembre 2026) : à gauche, le nom de l'écran ou ses onglets (Tableaux, Rituels,
  avec le menu « Séances ») ; à droite, les accès rapides en icônes, la date courte et l'heure.
- **Plus de barre d'état en bas** (5.2.9) : pendant la classe, une **pastille** dans la barre de menus rappelle
  l'activité en cours et la suivante, avec une fine barre de temps (rouge si le temps prévu est dépassé) ; « Aperçu »
  pendant l'aperçu d'un autre jour ; cachée sur l'Accueil quand le widget « En ce moment » y est, hors des heures de
  classe et en bord à bord ; un clic ramène à l'Accueil (`rendrePastille`, `journee/rendu.js`).
- Accès rapides : message et verrou du remplaçant, **projecteur** (sauf en mode TBI), **documents**, **sites**, **rappels** (Alarmes, Notes ; cloche jaune ou rouge), **présents**
  (appel), **cantine**, puis la **date** (ouvre les activités autour de la date) et l'heure.
- Code : `coeur/acces-rapides.js`, `entete/rappels.js`, `entete/notes.js`, `eleves/appel.js`, `eleves/cantine.js`,
  `documents/documents.js`, `coeur/liens-barre.js`.

## Navigation de droite (dock de verre)

- Accueil · Rituels · Tableau / Outils · **Explorer** · Élèves / Préparer · Résultats (le lecteur audio a été retiré le 15 novembre 2026 ; application Windows :
  ailleurs, **Plein écran** à sa place), Réglages :
  des tuiles colorées dans une capsule de verre, le nom au survol ; replié pendant les activités (languette « Menu »),
  épingle par poste.
- Fond d'écran du thème et verres : `styles/verre.css` (docs/CHARTE_GRAPHIQUE.md § 1.5).
- Raccourcis clavier (table unique `Raccourcis.LISTE`, `demarrage/demarrage.js`) : J Accueil, R Rituels, B Tableaux, O (ou A) Outils,
  T Élèves, E Préparer, S Résultats, G Réglages, D Documents, C Calendrier, M Minuteur, F Plein écran ; Espace
  (minuteur ou chronomètre ouvert), ← → (calendrier). La touche s'affiche dans le nom au survol de la navigation
  (`data-touche`, `aria-keyshortcuts`) et dans Réglages › Aide et raccourcis (grille). Une rubrique masquée ne répond pas.
- **Échap** ferme la fenêtre du dessus, une seule à la fois, et rend le focus à son bouton (`coeur/panneaux.js`) ; il est laissé
  à la saisie, au dialogue, à l'assistant, à la navigation dépliée, aux menus, aux visites et à la présentation.
- Code : `coeur/navigation.js`, `demarrage/demarrage.js` (actions et raccourcis), `coeur/vues.js`.

## Rituels — `#vRit` (GS → CM2)

- Six entrées : **Calcul mental** (calcul réfléchi ou fluence), **Flash Maths**, **Explorer un nombre** (vues Cartes ou
  Fleur), **Lecture flash**, **Mot et phrase du jour**, **Problèmes** ; la **date** est cliquable.
- Trois **paliers** (étayé, attendu, expert), **progression en cinq périodes** proposée (conseil, pas obligation),
  objectif choisi, limite des nombres, aides, bilans, reprises ; séries gardées et verrouillables ; impression et PDF.
- **Séances** nommées (menu à gauche ; fichiers `documents/rituels/*.rituels.json`).
- Code : `rituels/*` ; guide détaillé : [`../RITUELS_PROGRESSIFS.md`](../RITUELS_PROGRESSIFS.md).

## Tableaux — `#vueDesTableaux`

| Tableau | Ce qu'il fait | Code |
|---|---|---|
| **Tableau blanc** | dock : Écrire et Effacer (encre, à la souris aussi, sans mode TBI), Cache coulissant, Pointeur géant, Bulle d’écriture (un clic ouvre une petite fenêtre lignée, déjà en saisie, plusieurs possibles ; bordure fine, barre de déplacement, A− A+, croix discrète (↶ ou Ctrl+Z la remet) ; coin : largeur et nombre de lignes ; réglure et niveau d’écriture dans les options, comme le tableau avec lignages), Banque d’images, Flèches (outil et palette forme, couleur, épaisseur ; tracé à la souris comme dans un traitement de texte, Maj : 15° ; poignées d’extrémité et poignée jaune de courbure ou de coude, redessin sur place ; palette de mise en forme des flèches sélectionnées) ; sélection sans outil : clic, clic maintenu dans le vide (cadre), clic maintenu sur la sélection (déplacement), Suppr (↶ ou Ctrl+Z remet), Échap ; textes, étiquettes et image/PDF dans les options | `tableaux/tableaux.js`, `actions.js`, `actions-dock.js`, `encre-tableaux.js`, `blanc-enrichi.css` |
| **Tableau avec lignages** | feuille A5/A4 réaliste, Seyès et autres réglures, modèle en cursive (ligne par ligne, lettre par lettre, à repasser) ; dock : Surligneur, Règle, Remplir (interligne ou carreau, marge à part), Gomme, palettes ; « Effacer le modèle » quand un modèle est écrit | `tableaux.js`, `outils-lignes.js`, `coeur/ecriture-cursive.js` |
| **Géométrie (essai)** | dock : Crayon (palette : gris crayonné d’abord, couleurs, « Autre couleur », épaisseur), Gomme, Règle et Équerre (palette 10, 15 ou 20 cm, graduations de 0,5 en 0,5 cm, entiers écrits), Compas (palette : écartement de 1 à 10 cm par demi-centimètre, qui règle aussi le compas sélectionné), Figures, Zoom (50 % à 300 % ; Ctrl + molette sous la souris ; molette ou bouton du milieu pour déplacer la vue agrandie) ; instruments translucides toujours saisissables, quel que soit l’outil (tout leur dessin les déplace, leurs ronds de côté les tournent ; plus de prise centrale), bande de 1,2 mm le long des bords où le crayon ou la gomme agissent ; un trait en cours n’emporte jamais l’instrument ; sélection sans outil (clic, zone, déplacement, Suppr, Échap) ; croix rouge de retrait ; dessin guidé même commencé hors de l’instrument ; figures aux mesures précises à la même échelle que les graduations ; ↶ ↷ et la corbeille communs aux tableaux reprennent la pile propre à la Géométrie | `geometrie.js`, `geometrie.css` |
| **Numération** | un seul nombre pour le tableau, la bande et la représentation manipulable ; niveaux CP, CE1, CE2 ; sélection sans outil : clic court sur un élément, clic maintenu dans le vide (zone : rectangle, ovale ou forme libre, dans Réglages), clic maintenu sur la sélection (déplacement), Suppr ou ← efface (retrait, ↶ ou Ctrl+Z le remet ; sans sélection : zéro), Échap ; dock : Faire un paquet (palette au-dessus de l’outil : forme libre, rectangle, ovale), Casser (avec des éléments déjà sélectionnés, 12 novembre 2026 : paquet tout de suite dès deux éléments, et chaque dizaine sélectionnée cassée), Zoom des éléments (50 % à 300 %, indépendant du niveau) ; Masquer, Mystère ; « Formes et couleurs » (barre du tableau, mis en valeur par un dégradé pastel, aussi dans Réglages) : représentation (boîte de dix, double constellation, barre de dix, bûchettes en fagots, boulier, monnaie 1 € · 10 € · 100 €), jetons, couleur de chaque rang (unités, dizaines, centaines, milliers), 2ᵉ couleur du 5 + 5, fond des boîtes, couleur libre « Autre » | `tableaux.js`, `dizaines.js`, `manipulation.js` |
| **Numération, plusieurs nombres** (24 décembre 2026) | deux ou trois nombres dans le même tableau : « + » de la première ligne libre (reprend le nombre écrit) ou « + Nombre » de la barre ; tous sur le même fond blanc, chacun avec sa ligne, sa couleur et sa case sur la bande ; pastilles 1er, 2e, 3e et croix ; une dizaine ou une unité déposée sur la ligne d’un autre nombre (ou dans son couloir) change de couleur en chemin et de nombre au lâcher ; **Séparer** donne à chacun sa bande, en face de sa ligne ; **Additionner**, outil du dock (gris, avec son explication, tant qu’il n’y a qu’un nombre) : on entoure des éléments (forme libre, rectangle, ovale, ou ce qui est sélectionné), ils quittent leur nombre et rejoignent le troisième avec leur couleur, en une ou plusieurs fois ; le tableau écrit « 3 \| 12 » et la bande attend, jusqu’à « Faire un paquet » ; un paquet mêlé sait à qui est chaque unité ; « Formes et couleurs » : forme et couleur de tous les nombres ou d’un seul, avant de l’ajouter ou sur des éléments déjà posés ou en paquets ; Masquer, Mystère, ↶ ↷, corbeille et séances suivent ; avec un seul nombre, rien ne change | `nombres-concurrents.js`, `nombres-concurrents-vue.js`, `manipulation-additionner.js`, `manipulation-couloirs.js`, `couloirs-numeration.js`, `collection-en-mots.js`, `styles-des-nombres.js`, `dizaines-aspect-nombres.js`, `manipulation-forme.js` |
| **Opérations** | jusqu'à 4 opérations posées, révélées pas à pas avec explication, matériel illustré | `operations*.js` |
| **Lecture** | Word, PDF ou texte en syllabes de couleur, ponts, lettres muettes ; navigation ; **fluence** intégrée (MCLM) | `lecture.js`, `fluence.js`, `lecture/syllabes.js` |

- Onglets en deux rangées ; menu **« Séances »** par tableau (pages enregistrées `documents/tableaux/*.tableau.json`) ;
  dock propre à chaque tableau.

## Mode TBI/ENI (17 novembre 2026) — réglage du poste

- **Réglages › Apparence › Affichage** : « Mode TBI / ENI (sur ce poste) » ; « Écran tactile détecté » quand le navigateur
  voit un écran tactile. Sans ce mode, aucun des outils ci-dessous n'existe, sauf « Écrire » et « Effacer » du Tableau blanc.
- **Tableaux** : « Écrire » (stylo ou surligneur, six couleurs, trois épaisseurs) et « Effacer » (trois tailles, « Toute
  l'encre ») au début du dock de chaque tableau, à la place de « Dessiner » ; un 2ᵉ appui, Échap ou un autre outil du dock
  les reposent ; le dock reste sorti pendant qu'on écrit. L'encre est gardée avec le tableau (séances, ↶ ↷, corbeille) et
  reste visible hors du mode. Deux doigts écrivent ensemble ; la paume posée pendant qu'un stylet écrit n'écrit pas.
- **Capsule** en bas à gauche, à portée de main (`#capsuleDeSurcouche`) : le feutre ouvre la surcouche, la lampe torche
  allume le projecteur (il quitte la barre du haut). Sur les Tableaux, elle s'efface : « Écrire » et « Projecteur » sont dans le dock.
- **Surcouche** : feuille transparente sur tout l'écran, barre en verre : Écrire, Effacer, Toucher, ↶ ↷ (Ctrl+Z, Ctrl+Y), corbeille,
  place de la barre (gauche, centre, droite), fermer (Échap). Une encre par écran (Accueil, rituel, appli, page d'une
  présentation PDF), gardée le temps de la session.
- Code : `coeur/mode-tbi.js`, `coeur/encre.js` et `.css`, `tableaux/encre-tableaux.js`, `tableaux/surcouche.js` ; test `mode_tbi`.

## Outils (fenêtres minimales réductibles)

Minuteur (détachable), chronomètre, calendrier, horloge (CP : heures entières ; CE1 : demi-heures et quarts ; CE2 : minutes et durées), thermomètre, conversion, droite graduée, fractions,
monnaie (à l'échelle de la fenêtre, grands billets en option), balance, table de multiplication, **tableau des nombres**
(jusqu'à 59/79/99), numération (GS → CM2), outils personnels faits d'images. Grille façon iPad ;
rouage pour choisir les outils affichés. Code : `outils/*`, `coeur/fenetres.js`, `calendrier/calendrier.js`.

## Élèves (fenêtre)

- **Tirage au sort** équitable (chacun passe une fois ; absents exclus ; élèves hors tirage jamais tirés au hasard mais
  dont le passage peut être préparé discrètement) ; **groupes** ; **métiers** de la semaine (rotation équitable,
  remplacement d'un absent, historique, métiers personnalisables, élèves sans métier).
- **Appel** matin / après-midi (motifs, aucun médical : « Motif donné », le motif réel va dans le cahier d'appel ; retards, validation, historique mensuel opaque) ; bouton **Prévoir une absence** (dates, matin/après-midi/journée, motif/note), jours futurs visibles dans la grille et exclus des statistiques jusqu’à leur date ; **cantine** (appel, inscriptions à
  l'avance, habitudes, historique ; les repas d'un élève parti restent comptés) ; **élèves de la classe** (ajouter, renommer partout, rattacher des données
  restées à un ancien prénom, ordonner, retirer ; entrées et sorties datées : le dernier jour de présence est proposé d'après l'appel).
- **Ordre des prénoms** : alphabétique, celui des réglages ou « Mon ordre » (glisser, flèches), un choix par fonctionnalité (appel, cantine,
  tirage, groupes, métiers, résultats, fluence, minute des syllabes) ; en lignes ou en colonnes pour l'appel, la cantine et le tirage.
  Seul l'affichage change : ni la liste de la classe, ni le classeur Excel, ni le plan de classe.
- **Effacer un élève parti** : partout, classeur Excel compris, après avoir lu ce qui part ; un échec remet tout. **Chercher
  un prénom** montre ensuite les phrases qui le citent, les fichiers à part, les sauvegardes qui le contiennent et leur date
  de disparition (« Effacer aussi les copies… ») ; accents et majuscules ne comptent pas. Restaurer une copie qui ramène un
  élève, ou un autre élève du même prénom (autre date d'entrée), le dit d'abord.
- **« Est-ce le même élève ? »** quand un prénom déjà connu arrive (ajout, liste collée) : le même retrouve ses données, un
  autre commence avec un dossier vide. Deux mêmes prénoms dans une liste collée : Glacis demande de les distinguer.
- Code : `eleves/*`.

## Préparer — `#vPrep`

- **Ma journée** : **Le jour** (plan de la journée dans les mêmes cartes que la grille : description de l'emploi du temps,
  « Séance du jour », « Matériel », « Documents joints » ; un clic ouvre le panneau commun de la grille ; bilan), **La semaine**
  (glisser d'un jour à l'autre, copier une journée, séance du jour dans le panneau, archives Word), **Emploi du temps** (semaine type,
  **périodes particulières** créées dans l'appli (cycle piscine, sortie : nom, du… au…, jour, quelques activités ou toute la journée ; grille de la période avec l'année en fond, un clic sur une activité de l'année la remplace ; étiquette dans le calendrier et La semaine ; après leur fin, elles ne s'appliquent plus aux journées de classe et restent modifiables sous « Terminées »), **volume horaire** par matière sous la grille (« Total » ouvre le détail), **horaires officiels** à la demande seulement (décision D4 : écart par domaine et par niveau, récréations comprises ; grille du cycle 2 de 2015, de l'arrêté du 12 juin 2026 pour le CP, du cycle 3 ; cibles modifiables), rituel rattaché à une matière ; **Imprimer** : une page A4 paysage, « Affichage de classe » ou « Détaillée » (descriptions, lieu, semaine B, périodes), ou PDF ; **pictogramme de chaque activité** choisi tout seul d'après son titre (118 dessins, de la maternelle au CM2 : « Dictée », « La monnaie », « Le temps » ; la matière à défaut), dans la grille, La semaine, l'Accueil et la journée projetée ; un clic dessus dans le panneau ouvre la palette (« Automatique » en premier, puis la même matière, puis les autres ; au choix, aussi pour les autres activités du même titre) ; seul un choix fait à la main s'enregistre ; **semaines A et B** en option (désactivée par défaut, Réglages › La classe) : une autre activité en semaine B, « Semaine A / B » sur La semaine ; **grille horaire** (seul affichage depuis la décision D2 révisée), aussi pour La semaine : axe des heures commun, bandes des pauses, jour courant et « maintenant » ; glisser une activité (5 minutes, autre jour), la lâcher sur une autre (échange, d'un jour à l'autre aussi ; tiers droit : en même temps), « + » en haut d'un jour, tirer son bord bas (durée, « Décaler la suite »), clic : panneau d'édition (titre, matière ou nouvelle matière, horaires, niveau, description, lieu et intervenant, autre activité en semaine B, documents, rituel rattaché, ∥ en même temps, scinder, fusionner, retirer), clic dans un créneau vide : nouvelle activité ; **récréations et pause méridienne** déplaçables (15 novembre 2026) : la bande commune se glisse pour tous les jours, un clic la règle (titre, horaires, retirer de tous les jours), une pause propre à un jour se glisse dans son jour, dans Le jour elle se glisse entre deux lignes ; l'activité juste avant et celle juste après suivent, aucune autre n'est recouverte ; **Importer depuis Excel…** : le modèle de
  Glacis ou une grille, jours en colonnes, avec un aperçu des différences jour par jour avant d'appliquer, annulable ;
  **Exporter vers Excel** : copie au format du modèle dans `Glacis/reglages`). Glacis est la seule référence : le
  fichier n'est plus relu tout seul.
- **Cahier journal Word** : import des fichiers de la semaine, création du `.docx`, activités en parallèle (∥),
  archives quotidiennes ; un jour relu garde tout ce que Word ne porte pas (documents joints, lieu, intervenant, domaine…) ;
  relu tout seul, un cahier n'apporte que ce qui y a changé depuis sa dernière lecture (la même case changée des deux côtés :
  Glacis garde la sienne et le dit), importé par un bouton il est suivi en entier, dit ce qu'il remplace et s'annule ; en cours double ou triple, une colonne « **Enseignant ou autonomie** » (« CP jusqu'à 9 h 20, puis CE1 »,
  « les deux », « autonomie » ; vide, elle suit l'emploi du temps). La colonne « Avec l'enseignant » du fichier Excel écrit et
  relit la même phrase ; un texte non compris est signalé à l'import, jamais deviné.
- **Générateurs de fiches** (aperçu A4, Imprimer, **PDF**) : modèles d'écriture, graphisme, conjugaison, horloges,
  cartes de géographie, compteurs de réussite ; **plan de classe** ; **structure d'école**.
- Code : `preparer/*`, `journee/edt-modele.js`, `journee/edt-excel.js`, `journee/edt-reglages.js`, `journee/glisser-creneaux.js`, `preparer/edition-creneaux.js`,
  `journee/cahier-journal*.js`, `journee/archives-cahier-journal.js`.

## Résultats — `#vRes` (protégé par le code)

- Compétences liées à la **banque des attendus PS → CM2** ou libres ; saisie **A / PA / NA / D / Abs** au clic ou au
  clavier ; **« A pour tous »** : un bouton par compétence remplit ses cases vides, et s'annule ; en **maternelle**, une observation datée (phrase facultative) à la place du code ; en **vie affective**, la séance faite avec la classe ; notation réglable (modèles LSU, acquis/en cours, feu tricolore, visages, lettres) ; note facultative.
- Bilans par discipline, par élève, par compétence ; groupes de besoin ; impression ; **classeur Excel lié** (les
  changements faits dans Excel sont repris ; une case vidée n'efface rien, la même case changée des deux côtés est à vérifier).
- **Appréciations** (générale et par discipline), aux longueurs et aux périodes du **livret LSU** : brouillon d'après la
  grille, en mots simples pour les familles au CP ; menu « Amorces » par thème évalué ; langue vivante de la classe réglable ; aucun envoi vers le LSU, donc ni INE, ni accompagnement, ni nom de l'école demandés.
- Masquage immédiat au verrouillage ou après inactivité, comme tous les écrans protégés par le code.
- Code : `resultats/*`.

## Documents

- Fenêtre « Documents » : dossier `documents/` du dossier de la classe, vignettes ; PDF, Word (en pages A4), images
  **en fenêtres** (plusieurs à la fois), zoomés puis glissés à la main jusqu'à leurs bords (paysage compris) ; « **Au tableau** » envoie un Word ou un PDF dans Tableau › Lecture.
- **Mode présentation des PDF** : « Présenter » ou F5, une page par écran, flèches, télécommande, clic, numéro de page,
  écran noir (B), pointeur (L), miniatures (M), Échap.
- Code : `documents/documents.js`, `coeur/fenetres.js` (`FenDoc`), `documents/presentation.js`, `demarrage/telecommande.js`.

## Sites internet

- Liens épinglés (sites ajoutés par l'enseignant, aucun d'office) avec icône au choix ; ouverts dans une fenêtre intégrée (2 gardés en arrière-plan,
  micro et caméra au choix par site), dans une fenêtre de l'application Windows ou dans le navigateur.
- Code : `coeur/liens-barre.js`, `coeur/appli-bureau.js`.

## Réglages (protégés par le code)

Huit rubriques (`RubriquesReglages.LISTE`) : **Apparence** (thème, affichage : mode léger, projection contrastée) ·
**La classe** (configuration un niveau / cours double / triple, élèves, emploi du temps Excel) · **Dossier et
sauvegardes** (dossier, sauvegardes, ce poste) · **Sites internet** · **Remplaçant** · **Code de protection** ·
**Aide et raccourcis** (visites guidées, télécommande, raccourcis) · **Mises à jour, à propos** (mises à jour, journal
des erreurs, À propos avec le crédit de Franck VARAULT ; l’aide de l’IA n’est mentionnée que sur la page de présentation publique, depuis le 15 novembre 2026). Réinitialisation cachée : 7 clics rapides sur « Version… », code redemandé,
saisie de « RÉINITIALISER » ; avec le dossier, une sauvegarde complète précède, et les documents, les thèmes, les applis et les
sauvegardes restent. Code : `accompagnement/reglages.js` et les modules qui fournissent chaque section.

## Mises à jour

Réglages › Mises à jour : vérification au démarrage puis une fois par jour (si réglé) ; versions **stables** seulement,
sauf si « Proposer aussi les versions d'essai (à tester) » est cochée (une version stable plus récente passe toujours
en premier) ; nouvelle version proposée sur l'**écran d'accueil**, avant « Commencer » (« Installer maintenant » ou
« Plus tard ») ; nouveautés affichées ; installation en un clic (page dans le dossier relié remplacée, ancienne gardée dans
`versions/` ; application Windows : installateur signé) ; « Importer une mise à jour… » depuis une clé USB.
Code : `coeur/mises-a-jour.js`. Procédure de publication : `../PUBLICATION.md`.

## Mode et édition Remplaçant

- **Mode remplaçant** (page de la classe, « Je suis remplaçant·e ») : une couche sur Glacis, sans code. Tout s'ouvre sauf
  ce que ferme la table `coeur/droits-acces.js` (résultats, fluence, motifs, jours passés, notes, règles des groupes,
  Réglages) ; un écran fermé le dit (« Données fermées »). Le mode dure jusqu'à la sortie par le code de l'enseignant (ou
  une question, sans code), même après une fermeture.
  - **Remplaçant** : accueil avec trois repères (santé, appel, sortie), notice (sections confidentielles repliées),
    « L'essentiel en 5 gestes », message à l'enseignant et mot pour le prochain remplaçant (un prénom y est signalé),
    journée modifiable (rangée à côté de celle de l'enseignant).
  - **Enseignant** : Réglages › Remplaçant (repères, mot, notice ou trame Word à remplir, pochette de quatre pages à
    imprimer) ; au retour, « Pendant votre absence » (activités à reporter, message, appel, journée changée à garder ou non).
  - Limite de cette version : les données sont fermées à l'écran, pas chiffrées dans le dossier.
- **Édition Remplaçant** : **la même page** depuis le 12 novembre 2026 (plus de zip) ; même logiciel **sans aucune donnée
  de classe**, sans appel, cantine, Préparer ni Résultats, journée simplifiée, stockage navigateur séparé (`glremp`),
  dossier choisi par le remplaçant (« Données » dans les textes). On y entre par « Je suis remplaçant·e » sur une page
  sans classe (choix : remplacer dans cette classe, ou utiliser la page pour ses remplacements), par `?remplacant` dans
  l'adresse, ou par une ancienne copie nommée « … Remplaçant.html » ; retour par Réglages › À propos.
- Code : `coeur/edition.js`, `remplacant/*`.

Les visites présentent également les docks propres du tableau blanc et de géométrie ainsi que les absences prévues.

## Visites guidées

Pointeur animé et bulles sur les vrais éléments de l'écran ; rien n'est modifié. Code : `accompagnement/visites-guidees.js`
(test `visite_guidee` : chaque étape trouve son élément — à adapter quand un bouton change).

## Application Windows (en plus)

Dossier retenu et rebranché seul, fenêtre agrandie, plein écran par F, sites dans une fenêtre de l'application ou dans
le navigateur, une seule Glacis ouverte, mise à jour automatique signée. Voir [`../APPLICATION_WINDOWS.md`](../APPLICATION_WINDOWS.md).

## Explorer (« Applis » jusqu'au 12 novembre 2026)

Bouton **Explorer** de la navigation, **dans toutes les versions** (page HTML comprise). Panneau façon « Apps » de
macOS, onglets **Applis · Outils · Sites web · Documents** et dossiers de documents choisis, recherche dans tous les
onglets allumés, ouverture et fermeture animées. Onglet **Applis** : les applis livrées avec Glacis (Échecs, Labo des
signes, La dizaine cachée) et, dans l'application Windows, celles posées dans « Glacis/Applis ». « Choisir » (Applis et
Outils, pas en mode remplaçant) masque ce qu'on ne veut pas voir ; clic droit sur une icône : garder dans le dock, l'en
retirer ou la masquer. Réglages (rouage, code) : onglets allumés ou éteints, dossiers de documents en onglets, applis
masquées ; dans l'application Windows, ajout d'une appli (dossier ou page HTML) copiée dans « Glacis/Applis ». Une appli
s'ouvre dans Glacis et enregistre ses données dans `Applis/<appli>/donnees/` par le pont `window.MaClasse`. Il n'y a
plus de Store (les applis partagées sont intégrées à la page). Voir [`../APPLIS.md`](../APPLIS.md).

## Assistant de classe (5.1.0)

**Assistant**, ampoule seule sur le bord gauche, bulle repliée au démarrage : onglet **Apprendre** ouvert par défaut, tutoriels adaptés à la vue ou à la fenêtre active, recherche sans accents et catalogue par rubriques. Chaque parcours éclaire les vrais contrôles, explique les gestes et revient à la vue initiale ; les fenêtres déjà ouvertes sont conservées. Le lancement d’un tutoriel de Réglages ou Résultats conserve le code. En remplacement, les parcours réservés à la classe sont retirés. Aucune tâche métier n’est effectuée à la place de l’utilisateur.

Onglet **Conseils** : en tête, **Le point du jour** (12 novembre 2026) : activité en cours, fin et temps restant,
dépassement, activité suivante (ou prochain jour de classe), semaine A/B et périodes particulières, activités avec un lieu
ou un intervenant, appel du matin et de l’après-midi (présents comptés, sans prénom), cantine, documents joints vérifiés,
rappels ; en remplacement, sans appel ni cantine. Puis les conseils : trois affichés, classés par
priorité, « Voir les autres » montre le reste ; chacun se masque. Une **pastille** sur l'ampoule (même nombre sur l’onglet
« Conseils ») compte les conseils importants (dossier, appel, rappels, documents, reprises, bilan, nouvelle version),
recalculés chaque minute même assistant fermé ; ni son ni ouverture automatique. L’assistant reconnaît aussi un site
intégré, l’écran d’autonomie et chaque outil de Préparer (« Pas encore de tutoriel pour cet écran »).
Chaque carte explique « Pourquoi ce conseil ? » et ouvre l’outil existant : appel de la
demi-journée, rappels, préparation du prochain jour de classe, documents joints
introuvables ou inaccessibles.
**Recherche commune et tutoriels (lots 3 et 4, 12 novembre 2026)** : le champ de l’onglet Apprendre cherche aussi les
écrans, les outils, les rubriques des Réglages (par leurs sections), les sites et les actions de l’assistant : bloc « Aller
à » (six résultats au plus, étiquette « Écran », « Outil », « Site » ou « Assistant ») au-dessus des tutoriels ; un clic
ouvre, Entrée ouvre le premier ; **Ctrl K** ouvre la recherche depuis tout écran (pas pendant un tutoriel, un dialogue ou
une présentation). En remplacement : ni Préparer, ni Résultats, ni Réglages, ni actions de la classe. **72 tutoriels** : 20
ajoutés pour les outils de Préparer (chacun proposé sur son écran), les fiches de préparation, les appréciations et le
livret, les bilans et Excel, la fluence, les Réglages (thème, dossier et sauvegardes, classe et code, remplaçant), les
rapports, la cantine à l’avance, Explorer et les actions de l’assistant ; 2 de plus le 14 novembre 2026 : le dock (garder
outils, sites et documents) et les sites (« Nouveau site », ouverture dans le navigateur).
**Classe de démonstration et étapes interactives (lot 5, 12 novembre 2026)** : au pied de l’onglet Apprendre, « Classe de
démonstration » ouvre une classe fictive par-dessus Glacis, le lundi 9 novembre 2026 à 10 h 40 : tout s’y essaie, **rien
n’est enregistré**, la vraie classe reste intacte dessous. Depuis le 25 décembre 2026, c’est une classe complète : 24 élèves,
plan de classe, emploi du temps, fiches de préparation, documents, tableaux et rituels liés, résultats. Ruban du bas : les
jours de la semaine du 9 au 13 novembre, chacun à son heure (lundi 10 h 40, mardi 8 h 35, mercredi 11 novembre, férié, 10 h, jeudi 12 h 15, vendredi
16 h 45, où restent le bilan et les reprises), la même classe passée à deux niveaux, CP-CE1, le lundi 16 novembre à 9 h 35 ; « À neuf » et « Quitter ». Toucher le titre du ruban dit que la classe est inventée.
**Tutoriel vivant (25 décembre 2026)** : vingt-sept gestes à faire soi-même dans cette classe, du plus simple (lundi) au plus
précis (vendredi). Un halo entoure le bouton à toucher, une phrase dit quoi faire, un tampon marque ce qui est réussi, même
fait dans un autre ordre ou par un autre chemin ; « Chercher sans aide » éteint le halo, « Passer » va au geste suivant. Lundi :
faire l’appel, ouvrir un document lié, demander à l’Assistant, faire une dizaine, valider une séance. Mardi : rituels, minuteur,
document réduit puis rouvert sur le tableau, tirage, groupes. Mercredi : ajouter une compétence à évaluer, noter une réussite,
écrire une appréciation, bilan de la classe, choisir les périodes.
Jeudi : la semaine, modifier un créneau, créer une séance, la lier, l’ouvrir. Vendredi : fiche de la banque,
séance à revoir, bilan du jour, rapport du jour, modifier l’accueil. CP-CE1 : valider un seul niveau, travail en autonomie. D'un jour à l'autre, le tableau est effacé et « Le jour » revient à la date du jour. Il s’ouvre d’office dans la version en ligne et, dans Glacis, depuis
**Prise en main › Apprendre en faisant**. Dans cette classe, sept étapes de cinq
tutoriels (appel, cantine, tirage au sort, minuteur, actions de l’assistant) disent « À vous » : la zone à cliquer est
dégagée, le geste est attendu puis confirmé ; « Fais-le pour moi » le fait. Dans la vraie classe, ces étapes restent
visuelles et proposent « Essayer en démonstration ». Absent de l’édition Remplaçant.
**Fin de semaine, fin de période, entretien (lot 6, 12 novembre 2026)** : « Sauvegarder maintenant » quand la dernière
sauvegarde a plus de sept jours ; « Copier le journal » quand des erreurs ont été notées sur ce poste ; « Écrire le rapport »
de la semaine quand son dernier jour de classe est fini avec un bilan complet ; « Créer le fichier Word » du cahier journal
de la semaine de classe suivante, pour qui tient déjà un cahier journal Word (annulable tant qu’il n’est pas modifié) ;
rappel de fin de période dans les cinq derniers jours de classe avant des vacances (bilans du livret,
compétences sans évaluation ; gestes vers Résultats). Rien en
remplacement.
**Actions (lot 2, 12 novembre 2026)** : certaines cartes **font**, sur un clic, et un second bouton ouvre l’écran pour
vérifier : « Tout est fait » / « Je détaille » (activités sans bilan), « Reporter la suite… » / « Voir le bilan »
(reprises : fenêtre qui montre le créneau d’arrivée de chacune, rien n’est écrit avant « Reporter » ; un créneau ne reçoit
qu’une suite), « Valider n repas » / « Vérifier la liste » (cantine, le matin, une fois l’appel validé), « Attribuer les
métiers » (premier jour de classe de la semaine), « Écrire le rapport » (journée finie, bilan complet). Sous le point du
jour, les **gestes de l’activité en cours** : « Minuteur jusqu’à la fin » et ses pièces jointes. **« Ce que j’ai fait
aujourd’hui »** note chaque action, avec « Annuler ». **« Ce que l’assistant peut faire… »** (code) règle chaque action :
Désactivée, Proposer (départ) ou Automatique (métiers et rapport du jour seulement) ; une action faite seule est notée
« (fait tout seul) » et comptée par la pastille jusqu’à sa lecture. Aucun appel n’est validé à la place de l’enseignant ;
aucun bilan ni report n’est fait sans son clic ; rien en remplacement, sauf les gestes de l’activité.
Sans dossier relié, les conclusions sur la classe sont suspendues et une liaison est proposée.
Une activité sans bilan est « non renseignée » ; les reprises exigent un statut explicite encore
attaché à l’activité et l’absence de report. Le contrôle porte sur le jour commencé ou le dernier
jour de classe depuis moins de huit jours, et sur le prochain jour du calendrier (pas sur toute l’année).
Les documents joints sont vérifiés pour aujourd’hui tant que la classe n’est pas finie (conseil placé avant les reprises)
et pour le prochain jour de classe.
Les ressources contrôlées sont les documents explicitement joints (`ress`, tous niveaux).
Les conseils ne montrent ni titre de note, ni prénom, ni résultat individuel. En mode ou édition
Remplaçant, seuls les rappels d’alarme sont proposés. Aucun son ni ouverture automatique.
« Plus tard · 15 min », « Masquer ce conseil », « Réafficher les conseils » ; Actualiser relit les
pièces jointes. Échap replie la bulle et rend le focus à l'ampoule. Le contenu d’Apprendre suit les changements d’écran sans rouvrir un volet replié. Le volet se range pendant un tutoriel ; Échap ou Terminer le retrouve avec la même recherche.
Code : `accompagnement/assistant.js`, `.css`, `coeur/actions.js` (registre), `accompagnement/recherche.js` (recherche commune), `accompagnement/assistant-tutoriels.js` et moteur `accompagnement/visites-guidees.js` ; tests : `assistant`, `assistant_sonde`, `assistant_actions`, `assistant_recherche`, `assistant_tutoriels`, `assistant_bulle`.
Bulle dépliée au survol, repliée après la sortie sans interrompre une saisie. Au survol d’un autre écran que la Journée
qui a des tutoriels, la bulle s’ouvre sur « Apprendre › Cet écran » (recherche vidée) ; sur la Journée, à l’ouverture
au clic et juste après l’action d’un conseil, le dernier onglet choisi reste. L’assistant reconnaît le panneau Applis
et l’appli affichée (« Vous êtes dans « Jeu des sons » »). Clic, toucher ou clavier la gardent ouverte ; épingle, croix, Échap et clic extérieur disponibles. Recherche et filtres restent visibles pendant le défilement.

Gommes des tableaux (essai du 8 novembre 2026) : effacement local de l’encre et des remplissages sous la souris, sans suppression entière des objets, sur Géométrie et les lignages ; calque commun déjà gommé au pixel. Découpes conservées dans les séances et annulations.

Le générateur Figures propose point, segment, droite avec deux repères, cercle, carré, rectangle et triangles rectangle, isocèle ou définis par trois côtés. Dimensions de 0,1 à 10 cm du tableau (rayon limité à 5 cm), échelle commune de 50 unités SVG/cm et contrôle de l’inégalité triangulaire. Après création, retour à la manipulation. La zone de gomme est visible sur tous les tableaux.

Les figures de géométrie se déplacent en les prenant par leur dessin (prise élargie pour les traits fins) et tournent par les ronds proches de leurs sommets, comme les instruments par leurs ronds de côté (10 novembre 2026 : plus de prise centrale). Les prises apparaissent sur la figure sélectionnée, y compris les anciennes figures ; rotation autour du centre, dimensions, annotations et découpes conservées, annuler/rétablir et séances compatibles.

Une petite croix rouge permet aussi de retirer directement chaque figure géométrique, à la souris ou au clavier (Entrée/Espace). Annuler et Rétablir conservent l’objet complet, avec orientation, mesures et découpes. Pour une droite, la croix reste près des deux repères, dans la partie utile du tableau.


## Réunion stable 5.1.0

L’assistant et les tableaux finalisés sont réunis : catalogue de 51 parcours, dont Figures
mesurées. Les explications distinguent Crayon et Stylo, le guidage continu, la gomme locale,
les poignées de rotation et la croix de retrait. Aucun parcours n’ajoute de figure ou de donnée.

## Messages sans bandeau — 10 novembre 2026

Les messages d’information en bandeau noir ne s’affichent plus. Restent les avertissements en bandeau
orangé (erreur, fichier illisible, action impossible). Une nouvelle version de Glacis est annoncée par un conseil de
l’assistant (« Voir les mises à jour ») ; le mode léger reste proposé dans Réglages › Apparence › Affichage (« Conseillé
ici »). Retraits : ↶ (ou Ctrl+Z) remet ce qui a été retiré sur chaque tableau (voir ci-dessous) ; dans Préparer, le bouton
« Annuler » du haut et Ctrl+Z ; dans Résultats, Ctrl+Z dans la case remet une remarque supprimée.

## ↶ ↷ et corbeille rouge sur chaque tableau — 10 novembre 2026

Demande : les boutons ronds ↶ (annuler) et ↷ (rétablir) de la Géométrie sur **tous** les tableaux, avec une
**corbeille rouge** qui supprime tout, **sans confirmation**, et plus aucun bouton « tout supprimer ». Les trois boutons sont
en haut à droite, **seuls au bout de la ligne d'options** (depuis le 11 novembre 2026 ; l'enregistrement de séance et
l'écrou sont dans la barre de menus, à côté de « Séances ») : même place sur chaque
tableau, et la barre d'options ne passe jamais à la ligne à cause d'eux (`tableaux/historique.js`, placés par
`tableaux/pages-enregistrees.js`).

- **Dock des tableaux épinglé** : il reste affiché mais **survole** le tableau, sans réduire sa zone utile (11 novembre 2026 ;
  avant, la zone du tableau se réduisait de la hauteur du dock).
- **Enregistrement et choix des onglets** : dans la barre de menus, à côté de « Séances » ; sur le tableau, en haut à droite,
  seulement ↶ ↷ et la corbeille.
- **Échecs** : ils ne sont plus un tableau depuis le 11 novembre 2026 (décision : la fonction a rejoint une appli du
  Store). Un ancien réglage resté sur les Échecs rouvre le Tableau blanc ; `prefs.echecs` et les anciennes séances d'échecs
  restent dans le dossier de la classe, sans être lus.
- **Ce qui s'annule** : tout ce que le tableau garde (éléments du Tableau blanc, modèle et ajouts des Lignages, nombre et
  éléments de la Numération, opérations posées et cases remplies, réglages de la Lecture) et le dessin de la palette commune. Un clic = un pas ; une frappe continue dans une case = un pas ; 40 pas par
  tableau, gardés le temps de la session, même en passant d'un tableau à l'autre. La Géométrie garde sa propre pile.
- **Ce qui ne s'annule pas** : les réglages d'outil (couleur et forme des outils, « interligne » ou « carreau », zoom,
  retours d'outil, forme de la zone de sélection) ; ce qui change sans geste (rangement des éléments au premier affichage)
  rejoint le pas du geste qui l'a amené.
- **Corbeille rouge** : Tableau blanc, tout ce qui est posé ; Lignages, modèle écrit, marge, couleurs, surlignages, traits,
  remplissages, images ; Numération, retour à 0 ; Opérations, cases remplies ; Géométrie, instruments et tracés ; partout, le dessin. ↶ remet tout.
- **Retirés** : « Tout retirer » (Tableau blanc, images des Lignages), « Tout effacer » (Lignages, Géométrie), « ↺ 0 »
  (Numération), « ↺ Effacer » (Opérations), ↶ et corbeille du dock des Lignages, « Annuler le dernier
  trait » et « Effacer tous les traits » de la palette de dessin, ↶ ↷ des options de la Géométrie.
  Restent les gestes d'un seul objet : « Effacer le modèle » des Lignages, croix des bulles et des figures.
- **Clavier** : Ctrl+Z annule, Ctrl+Y ou Ctrl+Maj+Z rétablit, hors d'une zone de saisie et d'une fenêtre.
- **Bulle d'écriture** : la première ligne s'ouvre au clic même, la frappe rapide arrive dans la bulle (avant, les premières
  lettres partaient dans les raccourcis de l'appli).
