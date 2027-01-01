# Tests

**En bref.** Les scénarios ouvrent la vraie page construite dans un **Chromium sans écran** (Playwright, Python), cliquent
comme un utilisateur et vérifient le résultat **et l'absence d'erreur JavaScript**. Leur liste est dans `tests/tout.py` ; ce
que vérifie chacun, dans [`../tests/LISEZ-MOI.md`](../tests/LISEZ-MOI.md). Les tests rapides (§ 1 quater) n'ouvrent aucun
navigateur et durent quelques secondes : c'est là qu'il faut ajouter une vérification de calcul.

| Moment | Commande | Ce qui est joué |
|---|---|---|
| pendant le travail | `python3 tests/cibles.py` | les scénarios des fonctions changées, l'écran d'inventaire touché |
| à la fin d'un lot, à la réunion | `python3 tests/cibles.py --lot` (à la réunion : `--lot --carte`) | tout, sauf l'inventaire, réduit aux écrans touchés |
| avant une bêta ou une stable, avant et après une refonte d'écran ou un renommage | `python3 tests/cibles.py --tous --carte` | tout, inventaire entier compris |
| à chaque envoi sur `essai` | l'action « Contrôle d'essai » (§ 5) | `build/verifier.py`, sans navigateur |

---

## 1. Lancer

```bash
python -m pip install -r tests/requirements.txt        # playwright 1.60.0 (fixe aussi Chromium), cryptography 50.0.1
python -m playwright install chromium                  # ou CHROME=<chemin d'un Chromium existant>
python build/construire.py   # la page de la classe ; édition Remplaçant hors 6.0 (22 novembre 2026)
python tests/tout.py                                   # « Tout est bon. » attendu
```

- **Un seul test** : `CHROME=… timeout 110 python3 -u tests/numeration.py > LOG 2>&1 ; grep -n "ERR\|Traceback\|erreurs" LOG`.
- **Critère de réussite** (celui de `tout.py`) : code de sortie 0, pas de `Traceback`, pas de `ERR`, et la sortie contient
  `erreurs: aucune`.
- **Outils qui coupent une commande au bout de 120 s** (assistants) : lancer la suite en arrière-plan
  (`cd tests && CHROME=… timeout 1700 python3 tout.py > LOG 2>&1; echo FIN >> LOG`) et attendre `FIN`.
- Captures et journaux : le dossier `sorties` de `tests/` (ignoré par Git).
- `ARRET_AU_PREMIER_ECHEC=1` : `tout.py` s'arrête au premier scénario en échec (réglage de la validation GitHub) ; sans
  cette variable, toute la liste est lancée.

## 1 bis. Tests ciblés et suite en parallèle (`tests/cibles.py`)

Règle : pendant le travail, on ne lance que les scénarios concernés par les changements ; à la fin d'un lot, la suite sans
l'inventaire ; la **suite entière**, inventaire compris, **avant chaque publication** (bêta ou stable).

**Jamais deux suites sur le même programme** (règle du 30 décembre 2026) :

1. Le lot joue **une** suite (`--lot --carte`), sur sa version finale, après la relecture. Une correction faite ensuite ne
   rejoue que ce qu'elle touche : `python3 tests/cibles.py --base <commit de la suite>`.
2. La réunion compare d'abord : `git diff --stat <commit de la suite> HEAD -- src tests build themes atelier-applis`. Si `essai`
   n'a pas bougé depuis le départ de la branche, le programme est celui du lot : `build/verifier.py`, plus ce que désignent les
   retouches de la réunion (même commande qu'au point 1). Si `essai` a bougé, une suite `--lot --carte` sur l'ensemble.
3. Un changement qui laisse la page **identique à l'octet** (types, commentaires, outils) ne lance pas de scénario dans le
   navigateur : la comparaison des deux pages est la preuve, `build/verifier.py` fait le reste.

```bash
python3 tests/cibles.py --liste          # quels scénarios, et pourquoi (changements depuis origin/essai) ; avec --lot ou --tous, combien et combien de temps
python3 tests/cibles.py                  # les lancer, en parallèle
python3 tests/cibles.py numeration       # tel scénario (ou plusieurs)
python3 tests/cibles.py inventaire:droite   # un seul écran de l'inventaire
python3 tests/cibles.py --lot            # fin de lot : tout, l'inventaire réduit aux écrans touchés
python3 tests/cibles.py --tous --carte --sortie LOG   # suite entière + carte refaite (avant publication)
python3 tests/cibles.py --carte          # relever seulement les scénarios qui n'ont pas encore de relevé
python3 tests/cibles.py --publication    # ce que l'action « Vérifier » lance dans Chromium (suite sans HORS_PUBLICATION)
python3 tests/cibles.py --fumee          # le test de fumée que « Publier » joue sur la page fabriquée (JEU_FUMEE)
```

- **Choix** (`tests/choix.py`, vérifié par `garde_choix`) : chaque passage changé d'un module est rattaché à la **fonction**
  qui le contient, avant et après le changement ; on lance les scénarios qui appellent cette fonction, d'après
  `tests/carte-scenarios.json`, plus un **socle** (`logique`, `chargement`, `donnees_dossier`,
  `depart_robuste`, `eleve_temoin`). Une
  ligne vide ou un commentaire ne désigne personne.
- **Groupe réduit** : quand le changement n'est dans aucune fonction connue (une constante, une fonction neuve ou que rien
  n'appelle) ou touche le démarrage commun (une fonction appelée par au moins 90 % des scénarios), personne n'est désigné. On
  lance alors le plus petit groupe de scénarios qui, ensemble, font travailler toutes les fonctions du module. Ce groupe peut
  laisser passer une faute que `--lot` verra : c'est le prix d'une réponse en quelques minutes.
- **Inventaire** : un écran est joué s'il appelle la fonction changée et que trois écrans au plus l'appellent (`ECRANS_AU_PLUS`).
  Au-delà, c'est du code commun : l'inventaire entier le verra avant la bêta. Un écran dont la description ou la
  référence change est joué aussi.
- **Les autres fichiers** : une feuille de style suit le module du même nom (à défaut, ceux de son dossier) ; un scénario
  modifié se lance lui-même ; un fichier d'aide de `tests/` lance les scénarios qui l'emploient (au-delà de 30, tout) ; un type (`.d.ts`), un plafond, un contrôle de `build/` lancent les contrôles du code ;
  `classe-de-demonstration/`, les scénarios de la démonstration. Ce qui fabrique la page (`FABRICATION`), `src/styles/`, `src/index.html`,
  l'ordre des feuilles, `vendor/`, `config/`, `tests/commun.py` et tout fichier inconnu lancent **toute la suite**, sans
  l'inventaire entier. La documentation, le site et les actions ne lancent rien.
- **La carte** (`tests/carte_des_fonctions.py` ; relevé : `tests/carte.py`, actif seulement avec `--carte`) : pendant la suite,
  Chromium compte les fonctions appelées ; la carte des sources qu'esbuild écrit à côté de la page
  (`dist/Glacis.programme.map`) les ramène à leur place dans `src/`, et `tests/fonctions.mjs` leur donne un **nom**
  (« `Deroule.modifier` », « `Deroule.modifier/forEach()` »). Un module peut donc changer sans périmer ce qu'on sait de lui.
- **Qui la tient à jour** : celui qui joue la suite d'un lot (`--lot --carte`) et celui qui prépare une bêta (`--tous --carte`) ;
  ils rangent `tests/carte-scenarios.json` avec leur envoi. Quand plusieurs branches avancent en même temps, seule la réunion la
  refait : les relevés entreraient en conflit. Chaque scénario a son propre relevé, daté : **un scénario qui échoue garde le précédent**, les autres sont refaits.
  Un module modifié pendant la suite garde aussi ce qu'on savait de lui. Un scénario jamais relevé est lancé par prudence dès que `src/` change, et la sortie le dit.
- **Lancement** : file d'attente, les plus longs d'abord, `--jobs` scénarios à la fois (par défaut, le nombre de
  processeurs) ; les deux éditions sont reconstruites si la page est plus ancienne que les sources ; `CHROME` est
  cherché dans `/opt/pw-browsers` s'il n'est pas donné. Un scénario en échec est **relancé seul** (sans charge
  parallèle) jusqu'à deux fois : le bilan le compte « réussi à la relance », à recopier tel quel dans le journal.
- **Arrière-plan** (outils qui coupent une commande à 120 s) : `--sortie LOG` écrit « FIN » en dernière ligne.
- **Limites** : la carte suit le JavaScript de la page, pas le contenu des applis intégrées ni le rendu des styles
  (rattachés par nom), ni les fenêtres détachées.
- **Mouvements réduits** : écarté (21 novembre 2026). Sous `prefers-reduced-motion`, Glacis prend d'autres chemins
  (`Mouv.reduit()` : copies du glisser-déposer, effets des widgets…) ; les tests resteraient verts sans vérifier ce que
  voient les enseignants.

## 1 ter. Des scénarios sûrs sous la charge (durcissement du 21 novembre 2026)

Objectif : **zéro échec aléatoire**. Un scénario qui échoue « sous la charge » puis réussit relancé seul a un
défaut, dans le test ou dans Glacis : on le reproduit, on l'explique, on le règle. Les causes ont été trouvées en lançant
toute la suite à charge doublée (quatre scénarios à la fois sur deux processeurs), plusieurs fois de suite : 12 échecs
sur 121 au premier passage, 7 au deuxième, 2 au troisième, 1 au quatrième (chaque fois d'autres scénarios). Une seule
cause était dans Glacis (le panneau de Préparer).

| Cause | Scénarios | Remède |
|---|---|---|
| **La pause est trop courte quand la page a du retard** : « clic, pause de 500 ms, mesure » alors que la fenêtre s'ouvre encore, que le widget retiré n'a pas fini de sortir, que le top d'horloge n'est pas passé, que le curseur n'a pas encore été donné au champ (30 ms après le dessin du panneau) | `outils` (commandes mesurées pendant l'ouverture), `applis`, `applis_integrees`, `edt_grille`, `accueil_widgets`, `fenetres`, `visualisation`, `mises_a_jour`, `journee_validation` | **pauses élastiques**, pour toutes les pauses d'un coup |
| **Le scénario regarde trop tard** : 40 ms après un geste, il vérifie qu'une animation « est encore en cours » ou compte des copies en vol | `balance_monnaie_vivantes`, `manipuler`, `droite_tableau_vivants`, `numeration_materiel_glisser`, `numeration_couleurs` | **témoin des animations** : « a-t-elle été lancée depuis le geste ? » |
| **Une simulation ralentit exprès** sous 20 images par seconde (`Physique.DT_MAX`) ; le scénario attendait une durée fixe | `balance_monnaie_vivantes`, `manipuler`, `reglettes`, `inventaire` (triangle) | **faire vivre à la simulation son temps** d'un coup (`passer_le_temps`) : une image compte pour 50 ms au plus, donc sous WebKit et sous la charge 3 s de balance duraient plus de 60 s à l'horloge, et attendre le repos ne suffisait pas |
| **Deux gestes se croisent dans un champ** : la petite fenêtre de saisie donne le focus et place le curseur à la fin 30 ms après son ouverture ; `fill` sélectionne le texte puis l'écrit en deux temps. Entre les deux, le curseur annule la sélection et le texte s'ajoute à l'ancien (« TableauTableau blanc ») | `plan_de_classe`, `fiches_preparation`, `visualisation` | attendre le focus du champ avant d'écrire (`ecrire_dans_le_dialogue`) |
| **La touche part au mauvais endroit** : après un clic dans le cadre d'une appli, la page et le cadre disent tous deux que le cadre a le focus, mais le navigateur peut encore envoyer la frappe à la page (1 fois sur 15 à 25 sous la charge) | `inventaire` (clavier du Labo des signes, Échecs) | frapper Maj, sans effet seule, jusqu'à ce que le cadre la **reçoive** (`Cadre.clavier`) |
| **La fin d'une animation est supposée** : 3,5 à 6 s de pause pour une réponse animée, dans une appli dont la page ne voit pas les retards | `inventaire` (Labo des signes, La dizaine cachée) | `jusqua` dans le geste : l'appli dit elle-même qu'elle a rendu la main ; la pause est celle du cadre |
| **Une valeur qui dépend de l'heure est comparée à la seconde** : décompte lu « 1:29 ou 1:28 », message de chargement lu à 1,2 s puis 3,8 s, « rien pendant 250 ms » vérifié après une pause | `journee_validation`, `rituels_series`, `accueil_widgets`, `depart_robuste` | tolérance (`decompte`), ou mesure **dans la page** (heure du relâchement, relevé des messages au fil de l'eau) |
| **Le scénario dépend de sa propre durée ou d'une durée mesurée** : minuteur de 5 min lancé au début d'un parcours qui, sous la charge, dure plus de 5 min ; coût de style mesuré en millisecondes, gonflé par l'attente du processeur ; fichiers de la vraie classe comparés avant et après une démonstration qui dure plus d'une minute, alors que Glacis y signale sa présence chaque minute | `assistant_tutoriels_1920`, `outils_leger`, `assistant_demonstration` | minuteur d'une heure ; meilleur de trois mesures ; fichiers de présence comparés sans leur heure |
| **Le scénario saute un geste de la vraie vie**, et le résultat dépend d'un minuteur de Glacis : page rouverte par programme (l'historique range les pas par gestes, 350 ms), état lu avant ou après la réécriture automatique (700 ms), double clic fait de deux clics séparés par une pause (320 ms) | `gomme_locale`, `reprise_ecriture`, `balance_monnaie_vivantes` | vérifier ce qui compte (↶ en deux pas au plus), retenir la réécriture pendant l'observation, envoyer le double clic d'un seul geste |
| **Défaut de Glacis** : dans Préparer, le panneau d'une activité était reconstruit une seconde fois quand l'enregistrement tardait (dessin différé, puis fin de l'enregistrement) ; le titre d'une nouvelle activité perdait le curseur et les lettres tapées partaient en raccourcis clavier | `edt_grille` (« En même temps », « + ») | **corrigé dans Glacis** (`preparer/edt-grille.js`) : le panneau n'est plus reconstruit pendant qu'on y écrit ; le scénario rejoue ce second dessin au milieu de la saisie |
| **Un état passager est lu trop tard** : le nombre d'une réglette n'est montré que 1,6 s ; lu après une pause prolongée, il avait disparu (cause d'abord attribuée à tort à la durée du clic : modification de Glacis retirée) | `reglettes` (« clic : le nombre apparaît »), `accueil_widgets` (« Pas assez de place », 2,6 s) | le témoin **guette** l'apparition (`__temoin.guetter`) |

- **Pauses élastiques** (`tests/repos.js`, branché par `tests/commun.py`) : `wait_for_timeout(N)` d'une page ou d'un cadre
  (appli intégrée, classe de démonstration) dure N ms, **puis se
  prolonge tant que la page est en retard** sur ce que ces N ms lui laissaient le temps de faire, 8 s au plus : minuteur
  (`setTimeout`) qui devait partir avant la fin de la pause, répétition (`setInterval`) qui n'a pas fait les tours que la pause garantissait (le top de `Cadence`), image
  d'animation demandée hors d'une boucle continue, animation ou transition courte (5 s au plus) en cours, lecture ou
  écriture en cours (dossier, IndexedDB, `fetch`), minuteur très court en attente (100 ms au plus : la suite immédiate
  d'un travail en retard), image ou police en chargement, défilement en cours, et **une image
  affichée depuis la fin de la pause** (c'est là que le navigateur distribue les fins d'animation, qui retirent une
  fenêtre fermée ou un widget retiré). Une pause ne raccourcit jamais ; en dessous de 100 ms elle reste fixe. **Ne
  sont pas** des retards : une simulation en mouvement (des scénarios vérifient ce qui se passe pendant le mouvement),
  une animation qui recommence sans cesse sur le même élément (barre d'un minuteur), une page qui change.
  `PAUSES_FIXES=1` : pauses fixes (comparaison) ; `PAUSES_MESURE=<dossier>` : chaque pause prolongée et ce qui la
  retenait (« PLAFOND » si les 8 s ont été atteintes).
- **Témoin des animations** (`tests/temoin.js`, dans chaque page) : note chaque animation lancée (`element.animate`,
  `animationstart`, `transitionrun`). `__temoin.vu(cible, 'geste', filtre)` : une animation a-t-elle été lancée sur la
  cible (sélecteur ou élément, descendants compris) depuis le dernier appui de souris ou de touche ? Avec un repère
  pris à la main (`n = __temoin.repere()`) pour une action lancée par `pg.evaluate`. `__temoin.elements(...)` compte
  les éléments animés ; chaque note porte `composite`, `duree`, `delai`, `images`, `props`.
- **Attendre ce qu'on attend** (`tests/commun.py`) : `await jusqua(pg, "vue === 'journee'")` (vrai ou
  faux), `r = await vaut(pg, expression, attendu)` (relit jusqu'à la valeur, rend la dernière lue pour le message),
  `await relire(lire, convient)` (lecture faite depuis Python : pixels, texte), `decompte(texte, depart)` (un décompte
  « m:ss » parti de `depart` secondes, à 20 s près), `await passer_le_temps(pg, "[Balance]")` (la simulation vit
  jusqu'à son repos sans attendre l'écran ; sans argument : toutes celles qui tournent), `await
  ecrire_dans_le_dialogue(pg, texte)` (petite fenêtre de saisie).
- **Reproduire un raté** : `python3 tests/cibles.py <scénarios> --repeter 5 --jobs 4` (ou `--charge 2` : deux processus
  occupent les processeurs) ; la sortie complète de chaque échec est dans le dossier `sorties/echecs` de `tests/`. Toute la suite à
  charge doublée : `python3 tests/cibles.py --tous --jobs 4 --sans-relance`.
- **Règle pour un nouveau scénario** : attendre un état (`jusqua`, `vaut`, `wait_for_selector`) plutôt qu'une durée ;
  constater un mouvement par le témoin ; ne jamais supposer qu'une simulation est posée après N ms, la mener à son
  repos (`passer_le_temps`).
- **Essai abandonné** (étape B, même jour) : des pauses qui *raccourcissaient* dès que la page était calme. Gain nul
  sur deux processeurs et échecs nouveaux : retiré (le script de pauses adaptatives n'existe plus).

## 1 quater. Tests rapides de la logique, sans navigateur (`tests/logique.py`)

**Quelques secondes** au lieu de minutes : les calculs se vérifient sans ouvrir Glacis. `python3 tests/logique.py` (dans
la suite et dans le socle des tests ciblés) ; les blocs seuls : `npm run test:logique`.

- **Les vrais modules** (depuis le 14 décembre 2026) : chaque fichier
  `tests/logique/<sujet>.test.js` est un module JavaScript standard lancé par le lanceur de tests de Node
  (`node --test`, un processus par fichier). Il importe les modules de `src/` qu'il vérifie, comme le fait la page :
  même portée, mêmes `import`, aucun nom « neutralisé ». Un nom qui manque est une erreur.
- **Écrire un test** : d'abord l'environnement (`import "./page-vide.mjs";`), puis les mots des tests
  (`import { bloc, egal, vrai } from "./verifications.mjs";`), puis les modules
  (`import { Calendrier } from "../../src/calendrier/calendrier.js";`), et des blocs :
  `bloc("ce qui est vérifié", () => { egal(obtenu, attendu, "message"); vrai(condition, "message"); })`. Une fonction
  vérifiée seule peut être importée même si aucun autre module ne l'emploie : `build/imports.mjs` compte les `import`
  des tests et laisse le nom dans l'`export` de son module. Un module importé sans nom (`import "../../src/…";`) est
  chargé pour ce qu'il inscrit en se chargeant (types de widgets, tutoriels). La ligne `// couvre: …` en tête dit ce
  que le fichier vérifie (`tests/couverture.py`).
- **L'environnement, déclaré par chaque test** : `tests/logique/page-vide.mjs` donne ce que le navigateur fournit et que
  Node n'a pas, pour une page sans aucun élément : `localStorage` en mémoire, `location.search = "?t=2026-11-05T10:20"`
  (l'heure de Glacis figée au jeudi 5 novembre 2026, 10 h 20, comme les scénarios), `navigator` en français,
  `document` dont `querySelector` rend `null`, `Element` et `HTMLElement` vides, `matchMedia`,
  `requestAnimationFrame`. `tests/logique/page-glacis.mjs` y ajoute un élément inerte pour les seuls identifiants
  que des modules emploient en se chargeant ou pour un avertissement (`vueRituels`, `date`, `toasts`), chacun vérifié
  dans `src/index.html`. `tests/logique/dossier-en-memoire.mjs` y ajoute le vrai `Store`, relié à un dossier de classe en
  mémoire (`relierUnDossier({ "reglages/eleves.json": { … } })`, puis `lireFichier`, `poserFichier` pour jouer l'autre
  poste, `refuserEcriture(/suivi/)` pour jouer le disque plein) : sauvegardes, restauration, reprises et conflits se
  vérifient sans navigateur. `tests/logique/dossier-a-pannes.mjs` y ajoute les **pannes** : chaque accès au dossier est
  compté, et peut être coupé (`COUPURE`, comme une coupure de courant), refusé ou retardé (une promesse : le disque est lent,
  et l'enseignant continue) ; `couperPartout` rejoue un geste en le
  coupant avant son premier changement, puis avant le deuxième, jusqu'au bout, et rallume Glacis après chaque coupure ;
  `refuserPartout` fait de même avec un refus, d'un instant ou durable, ou une clé retirée (`parti` : plus rien ne répond) ; `departRejouable` prépare une seule fois le dossier de
  départ. `tests/logique/classe-sauvegardee.mjs` donne une classe qui a une sauvegarde et a changé depuis : un seul des deux
  états est permis après une restauration. Ajouter une sorte de fichier à ces deux états suffit à l'éprouver partout.
  `tests/logique/sauvegardes-posees.mjs` range dans le dossier des sauvegardes de toutes sortes, faites il y a tant de jours
  (`finDeLaSauvegardeDuDemarrage` : attendre celle que Glacis fait en s'ouvrant).
  Un fichier de tests s'arrête au bout de dix secondes : une épreuve qui rejoue un geste cent fois a le sien,
  ou deux (`depuis` et `pas` : les étapes impaires, puis les paires dans le fichier « -suite »).
  `tests/logique/au-hasard.mjs` joue une même vérification sur beaucoup de cas tirés au sort (`auHasard(300, ({ entier, choisir })
  => …)`) : le tirage est toujours le même, un échec dit son numéro, et `HASARD_PREMIER=12 HASARD_TIRAGES=1` le rejoue ;
  `HASARD_TIRAGES=5000` en joue davantage, à la main. Les fichiers `*-hasard.test.js` s'en servent pour un calcul dont on
  sait vérifier le résultat sans le refaire de la même façon : groupes, syllabes, opérations posées, thermomètre.
  `tests/logique/base-en-memoire.mjs` donne une base du navigateur et un stockage local qui se remplissent. Les fichiers
  `epreuves-*.test.js` s'en servent : pour chaque panne, la donnée d'avant ou celle d'après, jamais ni l'une ni l'autre.
  **Toute écriture nouvelle dans le dossier s'y ajoute.** Une minuterie d'une seconde ou plus ne retient jamais la fin d'un fichier de tests. Les
  données viennent du vrai `Store` (`Store.memoire.eleves = { liste: […] }`) : on ne remplace
  plus une fonction d'un autre module dans le test ; un message se lit par l'accroche `Crochets.sur("message", …)`.
- **Mise en forme** (depuis le lot 1, 25 novembre 2026) : `tests/logique.py` lance aussi `prettier --check` sur `src/` ;
  un fichier non mis en forme fait échouer la suite (« lancer `npm run forme`, seul, dans son propre envoi »). Sans
  `npm install`, la vérification est sautée avec un message ; la validation GitHub (`main`) installe toujours les outils.
- **Hors de la page** (lot 14, 26 novembre 2026) : `tests/logique.py` vérifie aussi la mise en forme des scripts JavaScript de `tests/` et
  de `build/` et des pages des applis intégrées (Prettier), celle du Python de `tests/`, `build/` et `themes/` (`ruff format --check`,
  version fixée dans `tests/requirements.txt` ; sautée avec un message si ruff manque), puis `ruff check` (famille `F` seule : import ou variable jamais utilisé), celle du Rust de l'application
  (`rustfmt --check` sur tous les `.rs`), les tests Rust de `chemins.rs`, `appli.rs`, `cloison.rs`, `ecriture.rs`, `environnement.rs`, `polices_linux.rs` et `rendu_linux.rs` (compilés avec `rustc --test` dans un dossier temporaire) et
  l'en-tête de chaque script (ce qu'il fait ou vérifie). `lib.rs` et `installation.rs` ne sont compilés que par la validation GitHub de l'application.
- **Modules standard** (depuis le lot 2) : le retrait des `import` / `export` donne le même texte en Python
  (construction) et en JavaScript (contrôles et analyse de `build/`) pour chaque module ; puis `npm run verifier:code` (ESLint, exactitude
  des `import` / `export`, dépendances et, depuis le lot 4 b, un seul propriétaire par donnée : `build/donnees.mjs` ; depuis le lot 5, la forme du code des dossiers de `build/dossiers-faits.txt` : fonctions de 80 lignes au plus, modules de 1 000 lignes de code au plus, en-tête, JSDoc des exports : `build/forme-code.mjs`).
- **Exemption des parties d'un même objet** (26 novembre 2026) : `tests/logique.py` bâtit deux dépôts minuscules
  (`node build/dependances.mjs --verifier --racine DOSSIER`) ; une partie de `Atelier` qui écrit un membre est acceptée,
  la même chose pour un autre objet est refusée (`OBJETS_A_ETAT_PARTAGE`).
- **Contrôle croisé** : un test peut confier des valeurs à `exporterPourPython({ … })` (`verifications.mjs`) ;
  `tests/logique.py` les compare aux outils Python. Aujourd'hui : ordre et libellés des numéros de version, Glacis (`MiseAJour.comparer`, `libelle`) contre
  `build/numeros.py` (`cle`, `libelle`), qui sert à la publication.
- **Blocs** : ceux d'un fichier s'exécutent l'un après l'autre, dans l'ordre où ils sont écrits (le code écrit entre deux
  blocs, hors d'un bloc, s'exécute avant le premier). Un bloc peut être asynchrone (`async () => { await … }`) : il
  échoue s'il n'est pas fini en 10 s (`--test-timeout`). Un fichier qui ne se charge pas compte comme un échec.
- **Couvert au 26 novembre 2026** (153 blocs, une seconde) :
  - `coeur/nombres-en-lettres.js` (0 à 999 relié par des traits d'union, mille, millions, féminin, négatifs), `outils/numeration-noms.js`, `outils/numeration-aides.js` (lire, unités, décomposer, « combien de… », niveaux), `outils/droite-graduee.js` (`nbFr`), `outils/horloge.js` (phrase de l'heure), `outils/conversion.js` (zéros significatifs) : `tests/logique/outils.test.js` (lot 5) ;
  - `coeur/page.js` (`esc`, `imageIntegree` ; gabarit ``html`…` `` qui échappe seul, textes pièges, adresses en
    `javascript:`, image `data:` hors balise d'image, `srcdoc`, imbrication et listes : `tests/logique/page.test.js`), `coeur/xlsx-lecture.js` (archive ZIP abîmée ou piégée, bombe : `zip-lecture.test.js`), `coeur/temps.js` (heures, dates), `coeur/mises-a-jour.js` (numéros) ;
  - `calendrier/calendrier.js` (année scolaire, zone B, semaine de 4 jours, fériés, rang du jour, jours avant les vacances,
    jour modifié) ; `journee/edt-excel.js` (heures Excel, plages, casse, cases et grille) ;
  - `resultats/` (positionnement et seuils, bilan, coefficients, note, périodes, trimestres et semestres du livret,
    mise en forme des propositions ; 300 grilles tirées au hasard : longueur du livret, gabarits, prénom, phrase finie ;
    lot 7 : échange d'une compétence avec sa voisine de discipline, lien au programme, remplissage d'une colonne, libellé
    court) ;
  - `eleves/` (niveaux, inscriptions datées, absents du matin et de l'après-midi, tirage équitable, hors tirage, préparé,
    cours double, demi-journée en cours (lot 7), métiers : sans métier, rotation, postes modifiés, remplaçant) ;
  - `journee/widgets.js` (disposition de l'Accueil lue dans le dossier et réparée, gestes : 1 000 au hasard) ;
  - `journee/` (lot 11 : `norm`, `heureVers` et `lundiDe` à leur nouvelle place, étapes et pictogramme d'une consigne,
    matière comptée d'un rituel, prochain jour de classe offert au calendrier, activités en même temps, entrée du bilan
    d'une activité, temps d'une activité, écran de la journée inscrit auprès du déroulé, horaires complétés d'un cahier
    journal Word) : `tests/logique/journee.test.js` ;
  - `themes/themes-importes.js` (fichier de thèmes reçu : format, couleurs, formes et illustrations, bornes, thème du
    mois ; les dessins SVG demandent un vrai analyseur et restent testés dans le navigateur) ;
  - `rituels/` (objectifs conseillés de chaque niveau et période ; plus de 20 000 cartes de calcul : réponse juste, nombre
    bien arrondi, dans les nombres de la période ; plus de 1 000 problèmes : calculs de la solution justes ; séance
    enregistrée contrôlée, anciennes séances, nom de fichier ; lot 8 : énoncés (un générateur par type, type inconnu ou
    nom hérité de `Object` ramené à « prixTotal », tirage à graine fixe identique à celui d'avant la découpe), situations
    du cours moyen, schémas en barres (trois formes), registre des rituels, `alea` et `choix`, pied de la série de fluence,
    ordre des contrôles d'une séance enregistrée) ;
  - `eleves/cantine.js` (liste du jour : appel, inscriptions, liste habituelle ; repas sans les absents ; action de
    l'assistant : proposer, valider d'un clic, annuler) ;
  - `eleves/ordre-des-prenoms.js` (les trois ordres, chaque fonctionnalité à part ; élève ajouté, renommé, parti, revenu,
    effacé ; fichier abîmé ; deux postes ; nombre de colonnes) ;
  - `tableaux/operations-illustration.js` avec `operations-posees.js` (environ 750 additions et soustractions jusqu'à
    9 999 : un dessin par étape, chaque pièce comptée, valeur gardée en dégroupant, différence et somme justes) ;
  - `tableaux/` (lot 9, `tests/logique/tableaux.test.js`) : fichier de tableau contrôlé avant d'être ouvert (sain, piégé :
    type, réglages, cases, bande, valeur, nom de réglage, image), nombre de la Numération (chiffres par rang, bornes du
    CP, du CE1 et du CE2, touches bornées au rang), gomme vectorielle (distance, trait et rectangle touchés, masque),
    figures aux mesures précises de la Géométrie, résultats des quatre opérations posées (entiers et décimaux), nombre
    tapé dans « Poser », dessin des dizaines (un jeton par élément, représentation inconnue en boîte de dix) ; plusieurs
    nombres (`tests/logique/nombres-concurrents.test.js`) : ajout et retrait, séparés ou sur le même fond, somme écrite telle
    qu'elle est posée, couleurs et représentations, découpage des couloirs sans recouvrement, même à plus de dix ;
  - tout `src/` (`tests/logique/noms-des-commandes.test.js`) : un nom de commande écrit entre guillemets dans l'interface existe
    ailleurs dans le programme (le bouton, l'onglet, le titre qui le porte) ; « Réglages › … » mène à une rubrique du sommaire ;
  - `preparer/` (lot 10, `tests/logique/preparer.test.js`) : axe du temps de la grille horaire (bornes communes, bande
    d'une récréation commune, hauteur tenue, aller-retour minutes ↔ position), place des activités (voies du cours double,
    activités en même temps côte à côte, chevauchements, niveau absent), durées du volume horaire, tableau de conjugaison
    d'un verbe (six personnes, impératif à trois, corrigé, « j' »), couleur des paliers d'un compteur, structures d'école
    proposées (tous les élèves placés, deux niveaux et quatre élèves par niveau au plus et au moins, « jamais en double »,
    cours double souhaité, messages, dispositif ULIS) ;
  - `coeur/cadence.js` (rythmes, retard rattrapé une fois, erreur sans blocage, page cachée), `coeur/icones.js` (dessins
    complets, nom inconnu signalé une fois), `coeur/donnees-par-defaut.js` (journée type : 8 h 30 à 16 h 30, sans trou).
  - socle et accompagnement (lot 12, `tests/logique/socle.test.js`) : dessins du Flash Maths rangés dans
    `outils/fleur-dessins.js` (dé, deux dés au-delà de 6, doigts, bâtons par cinq), blocs du matériel de numération
    (`outils/numeration-dessin.js` : paquets, tailles, couleurs du rang), raccourcis clavier (`accompagnement/raccourcis.js` :
    touche d'origine, l'autre touche, lettre échangée, aucune touche, retour), catalogue des tutoriels en six modules
    (ordre, identifiants uniques, sept gestes à essayer, moteur inscrit auprès de la démonstration).
  - `lecture/syllabes.js` (lot 6 : mots découpés en syllabes écrites ou orales, lettres muettes entre parenthèses, mots
    irréguliers, « -ent » après « ils », corrections de l'enseignant, élision, texte entier ; comparé à l'ancien code sur
    67 199 cas, 0 écart) ;
  - `atelier/` (lot 6 : texte mis en forme, imagier, outils et égalités de la banque, opération posée de `+ − × ÷` et
    mesures du contenu, calage sur la grille ; comparé à l'ancien code sur 17 328 opérations et 36 569 autres cas, 0 écart ;
    tout l'écran se teste dans le navigateur par `tests/atelier.py`).
  - tests de logique pure (14 décembre 2026, huit fichiers, ≈ 130 blocs, sans navigateur) : `tests/logique/resultats-notation.test.js`
    (sigles, positionnement selon les seuils, bilan d'un élève avec coefficients, contrôle des réglages saisis),
    `resultats-phrases.test.js`, puis un fichier par niveau, de `resultats-phrases-ps` à `-cm2` (27 décembre 2026 : les brouillons lus en
    entier par `phrases-lues.mjs` ; chaque attendu seul, puis mêlé à d'autres : aucun morceau inconnu, aucun nom qui n'a pas été évalué),
    `resultats-phrases-menu.test.js` (menu « Amorces » lu en entier : chaque phrase liée à ses attendus, absente si l'un d'eux n'est pas
    évalué ; des démentis connus d'un thème à l'autre ne reviennent pas), `resultats-phrases-couples.test.js` (les couples de phrases qui
    peuvent paraitre ensemble dans un thème, l'une au moins « à apprendre », trouvés par `couples-de-phrases.mjs` et comparés à ceux qui ont
    été lus, `couples-relus.mjs` : un couple neuf se lit avant d'y être ajouté ; les phrases qu'un résultat voisin dément, `phrases-dementies.mjs`), `resultats-phrases-mots.test.js` (une table à part : pour chaque mot précis
    d'une phrase, ce que doit contenir l'intitulé de chaque attendu qui la fait paraitre ; à compléter avec les phrases),
    `rituels-phrases.test.js`, `banque-fiches.test.js` et `culture-ephemeride.test.js` (27 décembre 2026 : ce que lisent les élèves,
    relu : décimaux en lettres, accords, rang du jour, corrigés des fiches, faits de « Ce jour-là »), `edt-matieres.test.js` (la matière devinée d'après une centaine d'intitulés courants),
    `resultats-livret.test.js` (données du livret, informations retirées, bilan complet, pastilles, propositions d'appréciations et leurs raisons),
    `resultats-excel.test.js` (classeur écrit puis relu, case modifiée, code ou élève inconnu, feuille Compétences,
    appréciations plus longues que permis), `resultats-excel-parcours.test.js` et `-hasard` (27 décembre 2026 : le classeur lié,
    fichier compris, voir plus bas), `eleves-appel-classe.test.js` (bascule absent / présent, absence prévue,
    correction, statistiques et fichiers .csv, liste de la classe, tirage à graine fixe), `eleves-groupes-metiers.test.js`
    (groupes au hasard à graine fixe, conflits, échanges, métiers et leur historique), `edt-horaires.test.js` (grilles
    officielles, volume horaire par domaine, cours doubles, semaines A / B, écart à la cible), `edt-excel-lecture.test.js`
    (lecture d'un classeur d'emploi du temps : jours, variantes, types, chevauchements, rapprochement avec l'existant),
    `calendrier-dates.test.js` (fins de mois, année bissextile, lundi, étiquettes, vacances, autre année). Cas limites : classe vide,
    élève absent ou parti, note manquante, semaine à quatre jours, demi-journée. Les fonctions de calcul sorties de l'affichage
    pour cela sont dans `eleves/eleves-et-appel.js`, `eleves/classe.js`, `eleves/panneau-eleves.js`, `eleves/metiers-historique.js`,
    `resultats/appreciations.js`, `resultats/reglages-resultats.js`, `preparer/edt-semaine.js` ; le code qui s'affiche
    n'a pas changé (17 scénarios ciblés verts).
- **Ligne `// couvre:`** : les modules que le test vérifie vraiment, pour `docs/COUVERTURE.md` (seule la première ligne
  est lue par `tests/couverture.py`). Un scénario peut déclarer de même `# couvre: …` (voir `tests/atelier.py`).
  À étendre au fil de la restructuration : un module de calcul restructuré reçoit d'abord son fichier de test.

### Contrôles croisés : deux noms qui doivent se répondre

Un renommage oublié entre deux fichiers ne lève aucune erreur : un bouton reste sans effet, un tableau perd ses
couleurs. Trois contrôles les rapprochent.

- **Attributs `data-`** (`tests/logique/recoupements.mjs`, sans navigateur) : tout attribut que le code lit (`dataset`,
  sélecteur `[data-…]`, `getAttribute`) doit être écrit quelque part. Glacis et les applis sont vérifiés à part.
- **Classes** (même fichier) : une classe posée par le code a une règle de style, ou un sélecteur la cherche. Les écarts
  connus sont listés dans `tests/logique/classes-sans-style.txt` (« fichier classe ») : un écart nouveau fait échouer, une ligne
  devenue inutile se retire, en ajouter une demande l'accord du responsable du projet.
- **Texte fautif affiché** (`tests/texte_en_code.js`) : greffé à chaque page des scénarios, il signale une balise ou
  une entité lue à l'écran (`<svg…`, `&#39;`), et une valeur perdue (`undefined`, `NaN`, `[object Object]`), celle-ci aussi
  dans les champs de saisie, les listes de choix et les bulles d'aide (pas dans un dessin `canvas` ni dans une fenêtre ouverte
  puis écrite). Une faute de chaque sorte est posée exprès par `affichage_et_boutons`. Un scénario qui met exprès du code dans les données le déclare :
  `lancer(playwright, textes_pieges=True)`. Il ne voit que les écrans que les scénarios ouvrent.

Ce que les deux premiers ne voient pas : un nom entièrement fabriqué par le programme.

## 1 quinquies. Captures de référence (`tests/captures.py`)

22 novembre 2026. Chaque écran, outil et appli intégrée, dans la classe de démonstration,
à date fixe, mouvements réduits, **hasard rejoué** (Math.random à graine fixe) et **heure arrêtée** (la date ne bouge
pas pendant la série : sans cela, un écran pris tard montrait la capsule de l'activité suivante) : deux prises du même
code sont identiques. `--seul PRÉFIXE` ne prend que certains écrans, `--bavard` les nomme au fur et à mesure.
**Piège** : avec l'heure arrêtée de Playwright (`clock.set_fixed_time`), `pg.wait_for_timeout` devient très lent
(150 ms attendent 8 s) : attendre par `asyncio.sleep`. `python3 tests/captures.py` (deux tailles, thème d'origine, et deux thèmes
intégrés sur les écrans principaux quand Glacis en livre : aucun depuis le 13 décembre 2026 ; `--rapide` : 1366 × 768, thème
d'origine) écrit les images dans `dist/captures/<commit>/` (hors dépôt) ; `--reference` note la liste dans
`tests/captures-reference.json`. Une série se prend en quatre parts à la fois, toujours quatre : une minute vingt pour les deux tailles.

**Comparer deux versions** (refonte, renommage, passage à TypeScript) :

1. une série `--styles` sur la version de départ, mise à l'abri hors de `dist/` ;
2. une deuxième sur la même version, puis `--comparer` : elle doit répondre « 0 changé(s) ». Sinon la suite ne prouve rien ;
3. une série sur la nouvelle version, puis `--comparer` avec la première.

`--comparer A B` nomme les écrans changés, avec leur nombre de pixels. Un seul pixel nettement différent suffit ; le tremblement
des bords arrondis d'une prise à l'autre ne compte pas (`TREMBLEMENT`). Avec `--styles`, il compare aussi le texte et le style
calculé de chaque élément. Un écran pris d'un seul côté, une prise ratée, des relevés d'un seul côté : la comparaison finit en erreur
(vérifié par `garde_captures`). Elle dit aussi quelle page chaque série montre, par son empreinte : **si elle répond « la même page »
alors que le programme a changé, la page n'a pas été reconstruite**. Le dossier du commit est vidé avant chaque prise, même avec
`--seul` : mettre une série à l'abri avant d'en prendre une autre. L'intérieur
des applis n'est comparé que par l'image.

## 1 septies. Dossier témoin (`tests/dossier_temoin.py`)

24 novembre 2026, restructuration, lot 0. Interface gelée n° 1 : formats des fichiers du dossier de la classe.
`tests/dossier-temoin/` est un dossier de classe fictif (classe de démonstration, fichiers créés à la première ouverture,
métiers de la semaine) écrit par le code du 24 novembre. Glacis l'ouvre (heure arrêtée, hasard rejoué), chaque donnée
doit valoir son fichier, puis chaque donnée est réécrite et chaque fichier doit rester identique octet pour octet.
`--refaire` le régénère : seulement quand un format change volontairement (la différence se relit dans Git). Depuis le
14 décembre 2026, il contient aussi `reglages/format.json` (numéro du format, `reference/DONNEES.md` § 5 ter, ajouté à la
main sans refaire le reste). Les **anciens formats** ont leurs propres témoins, écrits par les pages publiées 6.0.0 et
6.0.1 (`tests/dossiers-anciens/`, jamais refaits) : `tests/format_dossier.py` les migre et les compare.

## 1 sexies. Mesure de performance (`tests/performance.py`)

24 novembre 2026. Méthode : Chromium sans interface,
1920 × 1080, classe de démonstration, processeur normal puis ralenti × 4, médiane de 5 prises. Mesures : page prête,
Accueil affiché, tas JavaScript, travail au repos sur 10 s, ouverture d'un tableau, poids de la page.
`--reference` note le résultat dans `tests/performance-reference.json` ; `--comparer` échoue si une mesure dépasse la
référence de plus de 25 % (2 % pour le poids). À lancer sur une machine au repos, jamais pendant une suite de scénarios.
Le **poids** de référence a été rebasé au lot 1 (9 053 → 9 631 Ko : la mise en forme ajoute des espaces au code) ; les
temps restent ceux de `231b64d`. Sur une machine plus lente que ce jour-là, le travail au repos peut dépasser la marge sans
rien avoir changé : relever alors l'ancien et le nouveau code l'un après l'autre (deux séries alternées) et comparer entre eux.

## 1 octies. La vitrine : ce que les scénarios atteignent dans la page (lot 13)

Depuis le lot 13 (26 novembre 2026), esbuild fabrique le programme comme une seule fonction : **aucun nom de Glacis n'est
visible de la page**, sauf `window.Glacis`, la vitrine (`src/demarrage/vitrine.js`, un objet figé). `tests/commun.py`
pose dans chaque page `tests/vitrine.js`, qui rend chaque nom de la vitrine accessible tel quel : un scénario écrit
`Store.get('prefs')`, `Tableau.ouvrir()`, `vue` comme avant (un nom réaffecté, comme `vue` ou `demarre`, rend sa valeur
du moment).

- **Un nom manque** (« X is not defined ») : `python3 build/vitrine.py --ajouter X` (la vitrine se réécrit, le module de
  `X` l'exporte ; écrire sa description JSDoc), puis reconstruire.
- **Remplacer une fonction de Glacis ne marche plus** (`toast = …`, `ouvrirLien = …`, `vue = 'prep'`) : les modules
  gardent la leur. Observer ce qu'elle fait : une accroche (`Crochets.sur('message', m => …)` pour les messages), un
  objet de la vitrine (`Sites.afficher = …` est permis : on change un membre, pas le nom), la page ; ou passer par la
  fonction du propriétaire (`afficherVue('prep', {force: true})`, `oublierDessinJournee()`).
- **Relevé** : `VITRINE_RELEVE=/tmp/releve.txt python3 tests/cibles.py --tous` note chaque nom lu par les scénarios ;
  `python3 build/vitrine.py --releve /tmp/releve.txt` remplace la vitrine par ces noms (ainsi a-t-elle été écrite au
  lot 13 : 275 noms). Un nom employé seulement dans une branche qui ne s'est pas exécutée manquerait : relancer le
  scénario concerné.
- **Le texte du programme a changé** : esbuild retire les commentaires, enveloppe chaque module et écrit
  `var X = …` pour un `const X` du premier niveau ; un repère de module, `// src/applis/applis.js`, précède chaque
  module (`tests/depart_robuste.py` coupe la page à ce repère). Une classe garde son nom, à un tiret bas près dans
  `X.name` (`_DossierMemoire`) : comparer avec `instanceof`.

## 1 nonies. L'inventaire des fonctions : aucune fonction perdue (`tests/inventaire.py`, lot H0 de l'harmonisation)

**Quand le jouer.** Il prend à lui seul la moitié du temps de la suite et voit une chose précise : une commande disparue ou
qui ne fait plus rien. Il se joue donc **en entier** avant une bêta, avant une stable, et **avant et après** une refonte
d'écran ou un renommage. Le reste du temps, seulement l'écran touché : `tests/cibles.py` le choisit ; à la main,
`python3 tests/cibles.py inventaire:ÉCRAN` ou `python3 tests/inventaire.py --seul ÉCRAN`.

**Pourquoi.** Règle du 27 novembre 2026 : « il ne faut pas que les décisions de design soient des régressions
en terme de fonctionnalités ». Une maquette faite de mémoire perdait déjà des fonctions de la Numération et de la Droite
graduée ; l'inventaire part donc de la page elle-même.

**Comment.** `tests/inventaire_donnees.py` décrit chaque écran (comment l'ouvrir, où relever ses commandes, comment lire
son état) et chaque fonction (un geste d'utilisateur : clic, toucher, touche, saisie, liste, curseur, glisser, déposer,
zone tracée ; « prep » pour la mise en place). Le scénario rejoue chaque fonction dans un **contexte neuf** (rien ne reste
d'une fonction à l'autre ; hasard rejouable ; impression et PDF observés sans imprimante ni fenêtre d'enregistrement) et
compare l'état obtenu à `tests/inventaire-reference.json`. Il refuse :

- une fonction de la référence **absente** de l'inventaire (sauf dans `RETIREES`, avec une décision écrite) ;
- un **effet changé** (l'écart est affiché clé par clé) ou un geste qui ne trouve plus sa commande ;
- une fonction **sans effet visible** (état identique avant et après : elle ne serait pas vérifiée) ;
- une **commande visible qu'aucune fonction ne couvre**, sur l'écran et ses vues (palettes, modes) : oubli ou commande
  nouvelle, à inscrire avec son effet.

**Pendant un lot d'harmonisation.** On change le **geste** d'une fonction (son nouveau chemin : c'est la table de
correspondance) et, s'il le faut, la façon de **lire** l'état ; jamais la **valeur** attendue. La référence ne se relève
(`--relever`) qu'avant un lot, sur `essai`, ou après une décision écrite. Chaque lot ajoute
l'inventaire des écrans qu'il touche **avant** de les toucher, et vide la liste `A_INVENTORIER` qui les concerne.

**Lot H1 (fenêtres).** L'inventaire passe à 159 fonctions : Élèves (tirage, groupes, métiers : 23), Explorer (14) et Réglages
(8), relevées sur l'application **avant** de la toucher. Le lecteur `fenetres` compte un tiroir ouvert
(`.tiroirReglages.ouvert[data-tour]`) sous l'ancien identifiant de la fenêtre qu'il remplace (« panneau-grRegles ») : la valeur
attendue des règles des groupes est restée celle de la référence. `--ajouter` n'enregistre que les fonctions nouvelles (les
deux « Aide »), sans jamais toucher aux références existantes.

**Lot H2 (outils, premiers trois).** Écrans `balance` (15 fonctions) et `numeration-outil` (41), relevés avant le lot ; la
Droite graduée garde ses 27 fonctions et en gagne 5 (chemins nouveaux). Le glisser du pion est écrit en graduation visée,
plus en pixels (la droite est plus large). Le lecteur `fenetres` ne compte plus que le tiroir qui remplace une fenêtre
(`data-tour` finissant par `.grRegles`), pas tout tiroir ouvert.

**Lot H2 (suite : les autres outils).** Écrans relevés avant chaque outil, rejoués à l'identique après : Fractions,
Tableau des nombres, Monnaie, les six outils du groupe A (chrono, horloge, thermomètre, conversion, multiplication,
calendrier), Boîtes de 10 (17 fonctions), Balance des nombres (12), Triangle (20), Réglettes (18). Le total passe de 220 à
463 fonctions. Les gestes ouvrent le tiroir ⚙ avant de toucher un réglage (`TIR_MP`, `TIR_MN`…) et le referment quand il
recouvre la cible suivante ; les tests des outils (`manipuler.py`, `reglettes.py`, `tableau_nombres.py`,
`balance_monnaie_vivantes.py`) font de même. Piège connu : `--ajouter` enregistre aussi une fonction « sans effet visible »
(à retirer de la référence, puis corriger le lecteur) ; une référence relevée sur un geste trop pressé peut être fausse
(« Déplacer une réglette » : réglette restée à l'origine, corrigée avec une attente de 1,8 s, même résultat sur
l'ancienne interface).

**Lot H2 (suite : gestes, fenêtres).** Les gestes de la Droite, de la Balance et de la Numération passent par `Physique` (`arc`, `copieSvg`, `doubler`, `versSvg`) : les inventaires de ces trois outils, rejoués, donnent les mêmes résultats. Nouveaux inventaires : fenêtre Réglages de la Numération (15 fonctions), fenêtre Représentation (25), plan à plastifier du rituel Calcul (4), éditeur d'un jour du Calendrier (9). Le « ? » de Réglages, de la Cantine et des documents n'a pas d'inventaire (écrans non touchés par ce lot, bulles ajoutées sans changer de commande).

**Lot H2 (Minuteur).** Fenêtre (38 fonctions) et widget de l'Accueil (9) relevés sur l'ancienne interface puis rejoués : les 37 anciennes fonctions de la fenêtre et les 9 du widget donnent le même état ; s'ajoute l'aide « ? ». `TIR_MINUTEUR` ouvre le tiroir avant un réglage ; le lecteur dit « réglages visibles » tant que l'enseignant ne les a pas refermés et que le décompte ne tourne pas (équivalent de l'ancien panneau replié au démarrage) ; le cadran de 60 minutes se règle par préférence, le tiroir recouvrant le disque. La fenêtre flottante n'a pas de scénario (autre document) : contrôle manuel ou document simulé.

**Lot H3 (rituels, inventaire).** `tests/inventaire_rituels.py` décrit les cinq rituels qui n'avaient pas d'inventaire (Flash Maths 14 fonctions, Explorer un nombre en cartes 19 et en fleur 19, Lecture flash 15, Mot et phrase du jour 12, Problèmes 19), relevés sur l'ancienne interface (référence : 662 fonctions) ; le rituel Calcul mental reste dans `inventaire_donnees.py`. Les états sont lus dans le modèle (`ritPrefs()`, `Rituels.flash`, `RitLecture`, `Probleme`) et par identifiant de commande, pour que la commande puisse changer de place sans changer de valeur. Le plan de la Lecture et du Mot s'observe par le titre de la fiche préparée (`#ritPrintF`). Chaque rituel gagne la fonction `bulles` (le « ? » `#rituelAide`, effet : nombre de `.bulleAide`) : 669 fonctions de référence. `tests/rituels_commandes.py` lit désormais les commandes par leur nom accessible, leur état `aria-pressed` et leur pictogramme `IC`.

**Lot H4 (Préparer et Résultats, inventaire).** `tests/inventaire_preparer.py` décrit les sorties des neuf outils de fiches de Préparer (Modèles d'écriture, Graphisme, Conjugaison, Cartes, Compteurs, Plan de classe, Structure de l'école, Fiches de préparation ; les Horloges restent dans `inventaire_donnees.py`) et les trois vues de Résultats (saisie, appréciations, bilan), relevés sur l'ancienne interface. Les zones sont des conteneurs (`.mePH`, `#ppAct`, `#resultatsSousOnglets`…), les boutons PDF se lisent par leur classe (`.pdfB`, `.pdfC` pour le corrigé), jamais par leur nom, qui dépend de l'outil. Chaque écran gagne la fonction `bulles` (« ? » `#preparerAide` ou `#resultatsBoutonAide`, effet : nombre de `.bulleAide`) : 735 fonctions de référence. Deux mesures qui dépendaient de l'heure ou ne montraient aucun effet ont été rendues déterministes (nombre de fiches après « Dupliquer » ; empreinte du texte de l'aperçu après « Nouveau tirage »).

**Lot H5 (Tableaux, inventaire).** `tests/inventaire_tableaux.py` décrit les barres d'options des cinq tableaux qui n'avaient
pas d'inventaire (Tableau blanc, Lignages, Opérations, Géométrie, Lecture : 74 fonctions, relevées sur l'application non
modifiée) ; la Numération, ses réglages et son aspect étaient déjà dans `inventaire_donnees.py`. Un lecteur d'état commun
(`ETAT_TAB`) lit le modèle (préférences du tableau, états des opérations, éléments posés, historique), jamais la forme d'une
commande : Masquer/Montrer, Mystère, Au hasard, Image ou PDF et Étape précédente sont devenus des icônes sans changer une valeur.
La fonction « bulles » (clic sur `#boutonAideDuTableau`, effet : nombre de `.bulleAide`) a été ajoutée à chacun des six tableaux. Le
sélecteur de fichier n'étant pas observable, « Image ou PDF » compte les demandes de choix d'un fichier. Référence : 802 fonctions.

**Lot H6 (Atelier, inventaire).** `tests/inventaire_atelier.py` décrit la barre, les pages, le volet « Insérer »
(23 éléments, l'image et 16 petites icônes), les réglages de la page et le ruban sur un texte choisi : 82 fonctions relevées
sur l'application non modifiée ; l'état se lit dans la fiche (`Atelier.doc`). « Aligner à gauche » centre d'abord le texte
(un texte déjà à gauche ne change pas : le premier relevé avait noté un effet de hasard). Ajoutées ensuite : annuler et
rétablir (boutons et clavier), le « ? ». Référence : 889 fonctions. L'annulation elle-même a son scénario, `atelier_annuler`.

**Lot H8 (émojis, observateurs, feuilles de style).** Pas de nouveau scénario : les scénarios qui lisent des boutons
(`rappels_notes`, `ergonomie_lot_a` à `d`, `assistant_tutoriels`, `visite_guidee`, `appel_prevu`, `resultats*`, `lecture_*`,
`documents_*`, `journee*`, `numeration*`, `geometrie_*`…) suivent les nouveaux libellés. `themes_moteur` annonce
`zone:redessinee` après avoir réécrit l'icône de « En ce moment » (plus d'observateur pour la rattraper). Vérifications : après
chaque fonction de l'inventaire, aucune barre d'options n'est restée sans harmonisation ; captures avant/après le nettoyage des
feuilles (`tests/captures.py --comparer`) identiques au pixel près.
L'inventaire complet dépasse maintenant 40 minutes (≈ 700 fonctions rejouées) : son délai dans `tests/cibles.py` passe de 3600 à 7200 s. Le lecteur de « copie » (rituel Mot et phrase du jour) lit le bouton « Arrêter » comme avant (« ■ Arrêter ») : le ■ est devenu un pictogramme, la valeur attendue ne change pas.

**Lot H7 (applis intégrées, inventaire).** `tests/inventaire_applis.py` décrit Échecs (Jouer : 27 fonctions ; Composer : 21) et le
Labo des signes (24) : 72 fonctions relevées sur l'application non modifiée. Chaque appli est dans un cadre isolé : l'écran
déclare « cadre » et le moteur (`tests/inventaire.py`, classe `Cadre`) agit et lit dans l'iframe ; un geste marqué « page »
agit sur la barre de menus de Glacis (modes, écrou, « ? »). L'état se lit dans l'appli (`Echecs.prefs()`, `window.__signes`),
jamais dans la forme d'une commande. Les gestes qui lancent une animation ou ouvrent un dialogue attendent leur fin (5 s, 1 s) :
sans cela le relevé changeait d'un rejeu à l'autre. L'identifiant d'une situation gardée (`Date.now()`) n'est pas lu : « perso ».
Ajouté ensuite : « ? » d'Échecs (référence : 961 fonctions). L'ajout et le retrait d'une appli ont leur scénario, `contrat_applis`.
La dizaine cachée (29 novembre 2026, troisième appli intégrée) : écrans `dizaine` (Cachée ?, avec les modes et les réglages de
la barre : 22 fonctions) et `dizaine-manipuler` (10), relevés à l'ajout (`--ajouter`) ; état lu dans `window.__dizaine` et dans
la feuille (cubes, barres, « Je vois »). Le hasard de la manipulation passe par `Math.random` (graine fixe de l'inventaire). Les
touches (1, 2, Espace, Entrée, R) ne sont pas dans l'inventaire : la frappe n'atteint le cadre que s'il a le focus, ce qui
rendait ces fonctions instables quand plusieurs écrans s'enchaînent ; le scénario de l'atelier les vérifie.

**La journée (25 décembre 2026).** `tests/inventaire_journee.py` décrit l'écran des consignes en grand (vue « auto », 12 fonctions),
relevé dans une classe inventée de CP et de CE1 avant que ce qu'il montre soit sorti de `journee/cours-double.js`. L'état se lit dans
ce que voient les élèves (pastille, temps, titre, consignes, activité suivante), jamais dans la place d'une commande. Référence :
1 030 fonctions.

Le scénario `inventaire` rejoue maintenant plus de 460 fonctions : `tests/cibles.py` lui laisse 2 400 s (`DELAIS`) au lieu de
900 s. Un geste en pixels (glisser du thermomètre) dépend de la hauteur de la fenêtre : s'il change avec la mise en page,
réécrire le geste pour retrouver la même valeur, jamais la valeur.

**Durée.** Environ 5 minutes pour les 109 fonctions du lot H0 (trois fonctions à la fois). Contrôle fait au lot H0 : deux
passages de suite identiques ; une fonction retirée, une commande sans fonction et une valeur faussée sont bien refusées.

**Tirages rejouables et parties (14 décembre 2026).** Le démarrage de Glacis tire
un identifiant au hasard pour chaque créneau des données de départ : un créneau de plus ou de moins décalait tous les
tirages qui suivent (111 « effets changés » le 13 décembre au soir, sans qu'aucune fonction tirée ait changé). Chaque
page remet donc le hasard à sa graine juste après le démarrage (`window.__resemer()`, dans `demarrer`), puis à une
autre graine juste avant le geste de la fonction (`resemer`, `GRAINE_DU_GESTE` : avec la même graine, « Nouveau
tirage » refaisait le tirage de l'ouverture). Un tirage ne dépend plus que de l'écran et de la fonction, même quand
l'ouverture tire plus ou moins de nombres selon la charge (identifiants du matériel de la Numération). Les valeurs
tirées de la référence (séries des rituels, heures, groupes, métiers, multiplications…) ont été relevées une fois,
relues fonction par fonction (aucune autre valeur n'a bougé), sur un code identique à `essai` `006fca5`. Une fonction
qui échoue est rejouée une seconde fois, seule (`rejouer_et_juger`), et la sortie le dit (« réussie à la relance »). L'horloge simulée de Playwright (`clock.set_system_time`) n'est pas employée : elle
faisait partir les minuteurs de la page trop tôt (messages retirés avant d'être lus, chronomètre en avance).
`python3 tests/inventaire.py --partie k/n` ne rejoue qu'une partie des écrans (répartis en n parties de même poids, un
écran pèse son nombre de fonctions) ; `tests/cibles.py` lance l'inventaire en six parties (`PARTIES`, une par machine de « Vérifier »),
chacune comptée, relancée et gardée en cas d'échec comme un scénario. Mesure sur 4 processeurs : 81 minutes pour les
quatre parties d'alors ensemble. `--relever` et `--ajouter` refusent `--partie` (les parties s'écraseraient la référence). Un changement
de `tests/inventaire_*.py` ou de `tests/inventaire-reference.json` ne rejoue que les écrans dont la description ou la référence
change (corrigé le 30 décembre 2026 : l'ancienne description ne se relisait plus, et les 58 écrans repassaient à chaque fois).

## 1 decies. Scénarios sous WebKit (`--moteur webkit`, 14 décembre 2026)

Sous Linux, Glacis tourne dans WebKitGTK, pas dans Chromium (WebView2 sous Windows). Le WebKit de Playwright en est le moteur
le plus proche disponible dans un test. Chromium reste le moteur par défaut de tout le reste.

```
python -m playwright install --with-deps webkit          # une fois (Ubuntu 24.04 ; dans le conteneur : python -m playwright install webkit)
python3 tests/cibles.py --moteur webkit                  # le jeu ci-dessous (JEU_WEBKIT de tests/cibles.py), 2 à 3 en parallèle
python3 tests/cibles.py --moteur webkit chargement outils   # ces scénarios-là sous WebKit
MOTEUR=webkit python3 tests/chargement.py                # un scénario seul (la variable MOTEUR est lue par tests/commun.py)
```

`commun.lancer` choisit alors `playwright.webkit` (sans l'option `--allow-file-access-from-files`, propre à Chromium) ;
`CHROME` est ignoré. Les scénarios n'ont pas été modifiés. **Pas plus de 2 à 3 scénarios en parallèle** : sous 4 processus
sur 4 processeurs, `balance_minuteur_problemes`, `mode_leger` et `rituels_organisation` dépassent leurs délais, puis passent seuls.

**Le jeu (30 scénarios, `JEU_WEBKIT`), tous réussis sous WebKit 27.2 (Playwright 1.66) :**

| Domaine de la fiche | Scénarios |
|---|---|
| Premier lancement | `chargement`, `lot2a_chargement` |
| Accueil et journée | `accueil_widgets`, `journee` |
| Fenêtres et menus (`z-index`, vague 2) | `fenetres`, `refonte_navigation`, `onglets`, `dock_lanceur` |
| `backdrop-filter` et `color-mix` | `ergonomie_lot_b` (verre), `mode_leger` (sans flou), `themes_moteur` (thèmes) |
| Tableaux | `numeration`, `numeration_nombres`, `tableaux_traces`, `geometrie_instruments`, `tableau_nombres`, `reglettes` |
| Rituels | `rituels_progression`, `rituels_commandes`, `rituels_organisation` |
| Outils | `outils`, `manipuler`, `balance_minuteur_problemes` |
| Élèves et résultats | `metiers_images`, `metiers_historique`, `resultats` |
| PDF et Word | `documents_pdf`, `documents_word`, `syllabes_bureautique`, `lecture_document` |
| Applis (dont les sons) | `applis_integrees` |
| Politique de contenu de la page (même moteur que Safari et l'iPad) | `csp_page` |
| `popover` (widget Notes) | `rappels_notes` |

**Ce que ce jeu ne couvre pas encore, et pourquoi** (ces scénarios échouent sous WebKit ; chaque cas est dans
la section « Scénarios sous WebKit » des dettes connues) :

- **Le dossier de la classe** : les scénarios l'imitent par `navigator.storage.getDirectory()` (système de fichiers privé de
  l'origine), qui échoue dans le WebKit de Playwright sous Linux (« The operation failed for an unknown transient reason »).
  Tombent avec lui : `donnees_dossier`, `tableaux_dock`, `rituels_seances`, `rituels_menu`, `ergonomie_lot_a`,
  `harmonisation_jour`, `seances_notes_assistant`, `edt_grille`, `reinitialisation`, `mises_a_jour`, `appli_bureau`.
  Dans l'application Linux, le dossier passe par Tauri, pas par ce système de fichiers : à imiter autrement (faux `__TAURI__`).
- **Le PDF imprimé** : `Page.pdf` n'existe que pour Chromium (`tableau_impression`).
- **Le presse-papiers** : la permission `clipboard-write` n'existe pas sous WebKit (`journal_contact`).
- **Des écarts de moteur à confirmer sur un vrai poste Linux** : `presentation_pdf` (Échap n'arrive pas à la page en plein
  écran), `ergonomie_lot_c` (champ numérique de 46 px au lieu de 44), `lignes` (la page d'un PDF n'est pas posée),
  `etape1_allegement` (« Script error. » au lieu du message).
- **Des écarts du banc** : `geometrie_audio_blanc` (la souris de Playwright est arrondie à l'entier : 501 au lieu de 500 à 1920 px),
  `depart_robuste` (l'IndexedDB muet injecté n'est pas pris en compte), `rituels_organisation` et `balance_minuteur_problemes`
  sous trop de charge.

**Sur GitHub** : le jeu de 30 scénarios est joué dans WebKit par « Vérifier » (job « Scénarios WebKit », deux scénarios à la
fois : à quatre sur quatre processeurs, trois dépassaient leur délai) ; « Publier » n'en joue que le test de fumée
(§ 5). Le jeu a aussi tourné dans le conteneur de travail (Ubuntu 24.04, Playwright 1.60 à 1.66).

## 1 undecies. L'élève témoin (`tests/eleve_temoin.py`)

Une élève inventée, Zoélie, est écrite **partout où Glacis garde un prénom** : une classe complète est ouverte, puis
une vingtaine de gestes de l'enseignant (appel, tirage, groupes, métiers, fluence, plan de classe, cantine, bilan…) la font écrire par
le programme lui-même. L'essai relit alors **tous** les fichiers du dossier de la classe et y cherche son prénom, même sans
accent, même dans un classeur ou un document Word. Il dure moins de deux minutes.

**Les lieux déclarés** (`tests/lieux_des_prenoms.py`). Chaque endroit qui peut porter un prénom y est inscrit, avec sa
nature : **réglage** (la classe d'aujourd'hui), **historique** (ce qui s'est passé), **texte** (écrit à la main) ou
**fabriqué** (un document ou une copie). L'essai échoue si un prénom est écrit ailleurs, si une donnée neuve n'est pas
classée, si un lieu déclaré n'est plus jamais écrit, ou si un lieu dit « texte » porte le prénom seul : ce n'est pas une
phrase de l'enseignant, mais un élève que Glacis désigne.

**Ce que les gestes ne montrent pas** (`tests/eleve_temoin_ecritures.py`, `tests/ecritures.mjs`). L'essai lit aussi le
programme : les fonctions qui enregistrent un réglage ou un historique doivent toutes être jouées par un geste ; les
champs posés dans chaque donnée, et les fonctions qui écrivent un fichier directement, sont retenus dans
`tests/eleve-temoin-champs.json`. Un champ neuf fait échouer l'essai une fois, le temps de se demander s'il peut porter un
prénom. Un champ qui dit souvent un élève (`nom`, `liste`, `eleve`…) est retenu fonction par fonction : une nouvelle
fonction qui le pose compte aussi, même si la donnée l'avait déjà.

**Les cas difficiles.** Cinq situations, chacune sur sa copie du dossier : prénom corrigé, départ puis effacement,
arrivée d'une homonyme d'une ancienne élève, retour après un départ, nouvelle année. Dans les quatre premières, **rien ne
doit changer chez les autres élèves** (`tests/eleve_temoin_autres.py`) : leurs mesures, leurs notes, leur place et leur
rang dans la liste se comparent entiers. Retirer du dossier la mesure de l'élève témoin ou vider sa place passe ; donner
sa mesure à un autre se voit. Un texte qui la cite peut perdre son prénom, pas ses autres mots. Ce qui ne va pas encore est dans `tests/eleve-temoin-manques.json` : l'ancien prénom qui
reste, ce qu'une élève effacée laisse, ce qu'une homonyme reçoit à tort, ce qu'une élève revenue a perdu. **Cette liste
ne peut que baisser** : `tests/logique.py` la compare à celles d'`essai`, de `main` et du commit précédent. Il n'y admet
qu'un texte libre qui n'existait pas encore, et refuse qu'on attende moins d'un lieu déjà déclaré (un réglage devenu « historique » ou « texte »). Un
manque réparé s'en retire par `--abaisser`.

**Effacer, revenir, laisser de côté.** L'essai efface l'élève par le vrai bouton, puis lit à l'écran la fenêtre qui s'ouvre :
elle dit « C'est fait », et **chaque texte où son prénom reste écrit doit y être montré**. Une élève effacée ne garde donc plus que des textes et des documents dans
la liste des manques. Il répond aussi aux deux façons à « Est-ce le même élève ? », par l'ajout et par une liste collée :
l'homonyme ne reçoit rien, et l'ancienne n'a rien perdu. Il efface enfin les données d'une élève « laissée de côté » par une
version d'avant, et les sauvegardes qui la contiennent.

**Ce que l'enseignant lit** est dans `tests/chercher_un_prenom.py`, plus court : la question et son double-clic, une écriture
refusée puis « Recommencer », les journées gardées pour un autre élève du même prénom, une recherche sans accent, les
sauvegardes, la même chose sans dossier relié, et la fenêtre qui annonce la fin des motifs de santé. Il ouvre aussi Glacis dans
deux fenêtres du navigateur, et des écrans sur cet élève : tout se ferme avant l'effacement, et rien ne peut l'enregistrer de nouveau.

**Les cas qu'un scénario ne montre pas** sont en logique, sur un dossier en mémoire (`node --test tests/logique/…`) :
`effacement` (écriture refusée pour un jour, les résultats, le plan ou la liste ; classeur ouvert dans Excel ; dossier qui
disparaît en route ; autre poste), `arrivees`, `copies-de-sauvegarde`, `prenom-dans-les-textes`, `motifs-de-l-appel`. Un arrêt
brutal de l'ordinateur au milieu d'un effacement n'est pas joué : l'ordre des écritures laisse l'élève parmi les anciens.

**Quand il échoue** :
- « lieu non déclaré » : une donnée garde désormais un prénom. Vérifier d'abord que le changement de prénom, le départ et
  l'effacement la suivent (`PrenomsSuivis`), puis déclarer le lieu ;
- « champs neufs », « champ qui dit souvent un élève », « fichier écrit directement » : s'il peut porter un prénom, déclarer son lieu et jouer le geste qui
  l'écrit (ou le mettre dans la classe de départ, `tests/eleve_temoin_classe.py`) ; puis
  `python3 tests/eleve_temoin.py --champs`, et relire la différence ;
- « manque nouveau » : le lieu est déclaré, mais une de ces étapes l'oublie. Corriger le programme, pas la liste ;
- « touche aux autres » : une de ces étapes a changé ou perdu la donnée d'un autre élève ;
- « aucun geste ne joue » : ajouter le geste dans `tests/eleve_temoin_gestes.py`.

**Limites** : l'essai lit le dossier de la classe, dans Chromium. Un prénom coupé en morceaux ou mis en image lui
échappe, comme un champ dont le nom est calculé ou posé par une aide d'une aide, un prénom ajouté par `push`, ou qui reprend un nom banal déjà retenu pour la même donnée. Les textes
écrits à la main comptent parmi les manques ; l'essai ne juge pas s'il faut les corriger.

## 1 duodecies. Le classeur Excel des résultats

`tests/logique/classeur-de-la-classe.mjs` relie une classe inventée à un dossier en mémoire et joue ce que font Excel, un autre
poste ou un logiciel de synchronisation : changer une case, rendre le classeur illisible, le verrouiller, remettre une vieille
copie, redémarrer Glacis.

- `resultats-excel-parcours.test.js` suit une histoire à la fois : classeur illisible, note saisie, classeur revenu ; même case
  changée des deux côtés ; Excel qui enregistre pendant que Glacis écrit ; classeur d'une ancienne version ou d'une autre grille.
- `resultats-excel-feuilles-changees.test.js` : le classeur remanié par l'enseignant (ligne laissée vide, feuille triée, renommée ou
  recopiée, colonne supprimée), une case retapée ou revenue à sa valeur d'avant, les copies plus anciennes que la dernière lecture.
- `resultats-excel-hasard.test.js` tire au sort des suites de gestes sur un, puis deux postes (avec la même clé, puis chacun la
  sienne), et vérifie après chacun que **rien de ce que Glacis contenait n'a disparu par le classeur**, qu'une valeur remplacée
  l'est par une saisie d'Excel ou reste à vérifier, qu'aucun texte tapé dans Excel ne se perd, et que rien ne quitte la liste « À
  vérifier » sans raison. Il ne suit pas les notes valables tapées dans Excel (trois codes : on ne sait pas d'où vient chacun), et
  ne supprime ni n'ajoute de colonne : l'autre fichier le fait. Une copie enregistrée avant la dernière frappe, et que Glacis
  n'avait jamais lue, ne se distingue pas toujours d'une retouche : si sa valeur est acceptée, ou si Excel tient le classeur, la
  dernière frappe quitte la liste. Un échec donne le numéro du tirage et ses gestes. Avant de changer la règle
  (`resultats-excel-fusion.js`), en jouer davantage :
  `HASARD_TIRAGES=1000 node --test --test-timeout=0 tests/logique/resultats-excel-hasard.test.js`.
- `tests/resultats_excel.py` rejoue l'essentiel dans le navigateur, fenêtre comprise ; `tests/classeur_excel.py` y change le classeur
  comme un tableur, et sert aussi à l'élève témoin.

## 2. Écrire un test

La page essayée est exactement celle qui est publiée, avec sa politique de contenu : elle n'exécute que les scripts de
Glacis et n'admet pas `eval`. `tests/commun.py` remplace donc `wait_for_function` de Playwright (qui garde l'expression
dans la page et la relit avec `eval`) par une question posée à intervalles réguliers ; l'appel s'écrit de la même façon.
Un scénario ne peut pas ajouter de balise `<script>` dans la page ni ouvrir une appli inventée dans un cadre `blob:` :
passer par `evaluate`, `add_init_script` ou une adresse simulée (`http://appli.localhost`, voir `tests/applis.py`).

Modèle minimal (voir `tests/chargement.py`, `tests/donnees_dossier.py`) :

```python
"""Ce que vérifie ce scénario, en une phrase (reprise dans tests/LISEZ-MOI.md)."""
import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer
async def main():
  async with async_playwright() as p:
    b = await lancer(p, args=["--allow-file-access-from-files"])
    pg = await (await b.new_context(viewport={"width":1920, "height":1080})).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("Console : " + m.text) if m.type == "error" else None)
    await pg.goto(url() + "?t=2026-11-05T10:20"); await pg.click("#btnStart"); await pg.wait_for_timeout(800)
    # … actions et vérifications (assert) …
    print("erreurs:", errs or "aucune"); await b.close()
asyncio.run(main())
```

| Besoin | Comment |
|---|---|
| Page de l'édition Classe / Remplaçant | `url()` / `url("Glacis - Remplaçant.html", "remplacant")` (`tests/commun.py`) ; avec `MC_URL`, la même page servie en HTTP (politique de l'application : `tests/csp_serveur.py`) |
| Heure fixe | `?t=AAAA-MM-JJTHH:MM` dans l'adresse (`maintenant()` en tient compte) |
| Démarrer sans clic | `?demo` |
| Un dossier « Glacis » de test | `await Dossier.brancher(await navigator.storage.getDirectory())` dans `pg.evaluate`, navigateur lancé avec `--allow-file-access-from-files` (système de fichiers privé de l'origine, vide à chaque contexte) |
| Des élèves | prénoms **fictifs** (Alice, Bruno, Chloé, David, Emma…) via `Store.set("eleves", …)` ou `config/` — **jamais ceux de la classe** |
| Deux tailles d'écran | contextes 1920 × 1080 et 1366 × 768 |
| Les deux éditions | boucler sur `url()` et l'URL Remplaçant |
| L'application Windows | faux `window.__TAURI__` injecté avant le chargement (`tests/appli_bureau.py`) |
| Fichiers d'exemple | `tests/fichiers/` (Word, JSON d'emploi du temps), sans donnée réelle |

Puis : ajouter le nom à la liste `TESTS` de `tests/tout.py` (**sans retirer** ceux des autres) et une ligne au tableau
de `tests/LISEZ-MOI.md` (le vérificateur de documentation le contrôle).

## 3. Pièges connus

- La sortie de Python est **bufferisée** : `python3 -u` et redirection vers un fichier.
- `pg.evaluate("f()")` sur une fonction qui ouvre un **dialogue** attend sa promesse et bloque : écrire `"f(), 0"`.
- Un **toast** peut recouvrir la cible d'un clic ; attendre qu'il disparaisse ou cliquer ailleurs.
- Deux éléments qui partagent une **classe** (ex. `.rouageDeVue`) trompent un sélecteur : viser un identifiant ou un attribut.
- Ne jamais `pkill -f` un motif présent dans sa propre commande (on se tue soi-même).
- Une animation : mesurer à la fin (`animationend`) plutôt qu'après un délai fixe (cas du test de repli des rituels).
- Une classe avec un niveau en autonomie à l'heure du test : la **languette** du volet s'ajoute au bord des Tableaux et des Rituels.
  Pour un écran qui accueille le volet, essayer aussi sur **deux tiers de page** (`volet_autonomie.py` montre comment l'ouvrir) :
  il ne doit lire ni `innerWidth` ni `100vw`, mais sa propre zone ou `--largeur-de-travail`.
- Le chemin de Chromium change d'une machine à l'autre (`/opt/pw-browsers/chromium-<n>/chrome-linux64/chrome` sous Linux).
- Une bibliothèque importée par un test **doit** figurer dans `tests/requirements.txt` (sinon la validation GitHub échoue
  alors que la machine locale réussit : incident `cryptography` du 6 novembre 2026).

## 4. Tests sans navigateur

| Script | Rôle |
|---|---|
| `tests/garde_fou_couches.py` | redéfinitions entre modules refusées par `build/dependances.mjs` (méthode, `Object.assign` même sur une constante en capitales, fonction ou variable d'un autre module ; rien pour un appel ou un commentaire) et prototypes du navigateur refusés par ESLint (sauf `coeur/mode-leger.js`) ; voix de synthèse refusée par ESLint, dans la page et dans les applis ; une redéfinition ajoutée au vrai code est refusée ; écritures suivies sur toute la chaîne partie d'un nom importé (`X.push()`, `X.splice()`, `X.find(…).m = …`), exceptions nommées en cliquet ; cliquet `html-brut` |
| `tests/garde_fou_plafonds.py` | plafond collant (G1), typage d'office (G2), atelier des applis au régime de `src/` (G6), HTML tamponné (`build/typage.mjs`) et types vagues (`type-vague`, `build/types-vagues.mjs`) : fautes glissées refusées, cas voisins acceptés |

## 5. Tests sur GitHub

- **`.github/workflows/controle-essai.yml` — « Contrôle d'essai »** (dépôt de l'atelier), à chaque envoi sur `essai` et à la
  demande : `python build/verifier.py` sur une machine neuve, puis l'identité et le message de tous les commits d'`essai` que `main`
  n'a pas. Deux minutes et demie. Les fichiers d'actions eux-mêmes sont lus par `tests/logique/actions-github.test.js`. C'est le filet
  d'un commit écrit ou réuni sans les crochets. Aucun scénario : les minutes du dépôt privé sont comptées.

- **`.github/workflows/verifier.yml` — « Vérifier »**, à chaque envoi sur `essai` ou `main` (et à la demande) : la page
  est construite une fois (job « Page construite »), puis jouée par six machines sous Chromium (« Chromium, machine k
  sur 6 » : `python tests/cibles.py --publication --jobs 4 --machine k/6 --compte-rendu …`) et deux sous WebKit (`--moteur webkit
  --jobs 2 --machine k/2`). Un scénario en échec est relancé seul jusqu'à deux fois ; si un test reste rouge sur la machine
  lente de GitHub, on **relance « Vérifier »** (Re-run failed jobs : seuls la machine en échec et le contrôle sont rejoués).
  Artefacts `scenarios-chromium-k` et `scenarios-webkit-k` (14 jours).
- **Aucun scénario perdu** : les travaux **« Scénarios Chromium »** et **« Scénarios WebKit »** relisent les comptes rendus
  de toutes les machines (`--controler DOSSIER`, `tests/repartition.py`) et repartent de la liste entière de `tests/tout.py` (ou de
  `JEU_WEBKIT`) : une machine absente, un scénario oublié, joué deux fois, inconnu ou en échec, et le travail est rouge. Un
  scénario ajouté à `tests/tout.py` est réparti tout seul. Essayer chez soi : `--machine 1/6 --compte-rendu
  /tmp/rendus/1.json`, et ainsi de suite, puis `--controler /tmp/rendus`. Changer le nombre de machines : la ligne `machine: […]`
  de `verifier.yml`, rien d'autre.
- **Le même commit n'est vérifié qu'une fois** : envoyé en même temps sur `essai` et `main`, il lance deux « Vérifier » ; le
  second attend le premier (« Même commit déjà vérifié ? », `site/outils/deja_verifie.py`) et saute ses travaux si le
  premier les a tous réussis. Au moindre doute, et à toute relance à la main, tout est rejoué. Tests :
  `site/outils/tests/test_repartition.py` et `test_deja_verifie.py`.
- **`.github/workflows/publier.yml` — « Publier »** (étiquette `v*`, branche `fabrication`, « Run workflow › essai ») ne
  rejoue pas la suite : le job « « Vérifier » vert sur ce commit » exige que « Vérifier » soit vert sur exactement le même
  commit (`site/outils/exiger_verifier.py`, testé par `site/outils/tests/test_exiger_verifier.py`), puis le job **« Test
  de fumée »** joue `python tests/cibles.py --fumee` (Chromium) et `--fumee --moteur webkit` sur la page fabriquée ici,
  celle qui sera publiée. Artefact `fumee`. Détail : [`PUBLICATION.md`](PUBLICATION.md) § 1.
- **Écrire un scénario de fumée** : seulement des attentes d'état (`jusqua`, `vaut`, `relire`, `wait_for_function`), avec
  un délai large (45 s) : jamais de `wait_for_timeout` qui décide d'un résultat. Avant de l'ajouter à `JEU_FUMEE`
  (`tests/cibles.py`) : `python3 tests/cibles.py MON_SCENARIO --repeter 3 --charge 2 --jobs 2`, sous Chromium **et** avec
  `--moteur webkit`, sans aucun échec. Pas `donnees_dossier` ni les scénarios qui lisent le dossier privé du navigateur
  (OPFS) : le WebKit de Playwright ne l'a pas.
- Pendant le travail, la suite **locale** (`tests/cibles.py`) fait foi : aucun scénario ne tourne sur GitHub à chaque envoi.
