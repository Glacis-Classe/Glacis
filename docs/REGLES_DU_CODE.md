# Règles du code de Glacis

Ces règles valent pour **tout** changement, quel que soit son auteur, dans `src/`, les applis intégrées, `build/`, `tests/` et `themes/`.

**En bref.** Chaque règle dit quel outil la vérifie. `python3 build/verifier.py` les lance toutes, et la garde avant
chaque commit aussi ([`GUIDE_DE_SURVIE.md`](GUIDE_DE_SURVIE.md) § 3). Une règle vérifiée ne recule plus : c'est un
**cliquet**, dont le nombre d'écarts permis par fichier ne fait que baisser. Une règle sans outil est tenue à la main et
notée dans le registre des dettes de l'atelier avec l'outil qui manque. Ce document dit ce qui est vrai
aujourd'hui.

## 1. Ce qui ne change jamais pendant une restructuration

Une restructuration, c'est un envoi qui renomme, commente, coupe ou range le code sans rien ajouter.

- **Aucun changement de comportement** : un envoi de restructuration n'ajoute, ne retire et ne corrige rien de visible,
  défauts compris. Un défaut découvert est noté dans le registre des dettes de l'atelier, puis corrigé dans un envoi à part.
- **Interfaces** : formats des fichiers du dossier de la
  classe, pont des applis, fichiers de thèmes et de rituels, fiches signées, commandes de l'application, clés du
  navigateur. Elles ne changent pas dans un envoi de restructuration. Un format enregistré ne se renomme que dans un
  envoi à part, avec sa conversion (`reference/DONNEES.md` § 5 bis, décision du 4 décembre 2026).
- **Preuves** : suite complète verte, tests rapides verts, `python3 tests/dossier_temoin.py` sans différence,
  `python3 tests/captures.py --comparer` sans écran changé, `python3 tests/performance.py --comparer` dans la marge.

## 2. Organisation

| Règle | Vérifiée par |
|---|---|
| **Chaque fichier déclare ce qu'il emprunte et ce qu'il offre** (`import` / `export` standard). Un nom employé sans `import` est refusé ; un `import` en trop, ou pris au mauvais module, aussi ; on n'exporte que ce qu'un autre module emploie, ou qu'un test de logique importe (`tests/logique/`). Les blocs s'écrivent avec `npm run imports` (jamais à la main : l'outil les range toujours de la même façon). | `npm run verifier:code` : ESLint et `build/imports.mjs`, lancés par `tests/logique.py` |
| **Un module ne modifie jamais une variable qu'il importe** : il appelle une fonction du module propriétaire (`oublierDessinJournee()`, `choisirOngletEleves()`, `contexteAudio()`). | ESLint, règle `no-import-assign` |
| **Trois couches** : `coeur/` (le socle) n'emploie rien hors de `coeur/` ; les fonctions (journée, préparer, rituels, tableaux, outils, atelier…) emploient le socle ; l'accompagnement et le démarrage peuvent tout employer, mais **personne ne les emploie**. Pour que le socle agisse sur un écran, **l'écran s'inscrit** auprès du socle (accroches `Crochets`, déclaration d'une vue, d'une action…) : le socle ne l'appelle jamais par son nom. | `build/imports.mjs --verifier`, dans `npm run verifier:code` |
| **Un registre est chargé avant ceux qui s'y inscrivent** : quand un module s'inscrit à son chargement (`declarerVue`, `Lanceur.declarerSource`…), il importe le registre, qu'esbuild exécute donc avant lui. Plus généralement, un nom employé au chargement est importé, et aucun module n'emploie au chargement un module de sa propre boucle (où esbuild ne garantit pas l'ordre). | `build/dependances.mjs --verifier` |
| **La plus grande boucle ne grandit pas** : 4 modules aujourd'hui (les élèves ; la boucle des rituels, 15 modules, est défaite depuis décembre 2026 : l'onglet ne les importe plus, ils s'inscrivent auprès de lui), plafond `PLAFOND_BOUCLE` qui ne fait que descendre. | `build/dependances.mjs --verifier` |
| **Aucune boucle entre dossiers** : si `journee/` emploie `preparer/`, `preparer/` n'emploie pas `journee/`, ni directement ni par un autre dossier. Dans un dossier, une boucle n'est admise que si elle est écrite et justifiée dans l'en-tête des modules concernés ; boucles admises aujourd'hui : élèves (4), documents (3), thèmes (2), boîte à outils et outils de l'enseignant (2), Lecture ↔ Fluence (2). | `build/dependances.mjs --verifier` : les dix-huit dossiers de `src/` (`HORS_BOUCLE`) hors de toute boucle de dossiers |
| **Chacun chez soi** : un module ne modifie jamais un nom, un objet ou une fonction d'un autre module (`X = …`, `X.m = …`, `Object.assign(X, …)`, redéfinition). Il appelle une fonction publique du module propriétaire : une déclaration pour un registre (`declarerDonnee`, `declarerIcones`, `Preparer.declarerOutil`…), une méthode pour un état (`retablir`, `editer`, `choisirVue`…), `declarerPartie` pour une partie d'un objet écrite dans un autre fichier. Seules les parties de l'Atelier écrivent les membres de leur objet à la main : l'exemption est limitée à `OBJETS_A_ETAT_PARTAGE` dans `build/dependances.mjs` ; un autre objet est refusé, et un nouvel objet doit s'inscrire dans cette liste, donc être relu. | `build/dependances.mjs --verifier` (aucune écriture dans un autre module, listes et ensembles compris) ; ESLint (`no-extend-native` et un sélecteur sur `X.prototype.m = …` : une seule exemption, `coeur/mode-leger.js`, sur le navigateur) ; `tests/garde_fou_couches.py` |
| **Un seul propriétaire par donnée** : chaque fichier du dossier de la classe (`reference/DONNEES.md`) est écrit par un seul module ; les autres passent par lui (`Metiers.enregistrer`, `EdtDonnees.enregistrerCj`…). `Store.set("clé", …)` n'apparaît que chez le propriétaire, et **ce qu'on lit ne se modifie pas** (`Store.get`, `Prefs.lire()`, `jour()` : on travaille sur une copie, puis on passe par le propriétaire). Les préférences et les fichiers du jour sont partagés **par sections**, chacune écrite par un seul module qui la nomme en clair : `Prefs.ecrire({ minuteur: … })`, `ecrireJour({ appel: … })`. | `build/donnees.mjs --verifier`, dans `npm run verifier:code` : écritures, modifications de ce qui est lu, sections, et tableau des sections de `reference/DONNEES.md` § 2.1 bis |
| **Pas d'observateur qui redessine après coup** (`MutationObserver`) : réagir à une accroche. Il n'y a plus aucun observateur dans `src/` ; les habillages après coup passent par `coeur/apres-geste.js` ou par une accroche. Exception écrite dans l'en-tête si le navigateur n'offre rien d'autre. | `build/cliquets.py`, mesure « observateur » |
| **Aucune valeur insérée par remplacement de texte** dans le code à la construction : les données de construction (prénoms, thèmes, applis, images) arrivent par un module fabriqué, `coeur/construction.js`. Les repères `@@NOM@@` qui restent dans la page se trouvent chacun **exactement une fois**. | `build/construire.py` : fonction `repere` ; la construction refuse dans `coeur/construction.js` tout autre `import` / `export` et des clés différentes du modèle |
| **La fabrication par esbuild marche** : le programme de la page est fabriqué par esbuild en suivant les seuls `import` (`build/fabriquer.mjs`), chaque module dans sa propre portée, et la page passe la suite. **Les modules JavaScript de `build/modules.txt` sont un inventaire rangé par ordre alphabétique** (sinon la fabrication s'arrête), comme les blocs d'`import` (`build/imports.mjs`) : l'ordre d'exécution, qui en découle, n'est écrit nulle part et rien n'en dépend. Un avertissement d'esbuild arrête la fabrication. | `build/construire.py` ; `npm run verifier:code` : `node build/fabriquer.mjs --verifier` ; `tests/logique.py` : trois dépôts minuscules |
| **Une liste qui se voit ne dépend pas de l'ordre de chargement** : un module qui s'inscrit dans une liste montrée à l'écran y donne son **rang** (outils : `declarerOutils`, sous-onglets de Préparer : `Preparer.declarerOutil`, actions de l'assistant : `Actions.declarer`, fonctions du dock : `Lanceur.declarerFonction`, tutoriels : `AjouterTutoriel.<partie>`, widgets : `Widgets.declarer(type, rang, …)`, thèmes de la banque de l'Atelier : rang du domaine) ; ce qui a besoin de tous les modules attend la fin du chargement ou se calcule à la demande ; un abonné d'accroche qui dépend d'un autre le dit (`Crochets.sur(nom, f, {ordre})`) ; aucun module ne change en se chargeant ce qu'un autre a posé (la page, une liste : c'est au propriétaire de l'écrire). Pourquoi : esbuild exécute un module après ceux qu'il importe ; un `import` ajouté peut changer l'ordre de chargement. La preuve se refait en fabriquant la page dans un autre ordre et en comparant l'état de `window.Glacis` et le plan de la page (inventaire du 17 décembre 2026). | revue |
| **Rien n'est visible de la page, sauf la vitrine** : `window.Glacis` (`demarrage/vitrine.js`), un objet figé écrit par `build/vitrine.py` (jamais à la main), avec les noms qu'emploient les scénarios. Un scénario ne remplace pas une fonction de Glacis (« `toast = …` ») : il observe ce qu'elle fait (une accroche, la page). | `python3 build/vitrine.py --verifier`, dans `npm run verifier:code` |

## 3. Forme

| Règle | Vérifiée par |
|---|---|
| **Mise en forme automatique**, largeur 120 partout : Prettier pour le JavaScript, le CSS et les pages des applis intégrées (`.prettierrc.json` : deux espaces, guillemets doubles), `ruff format` pour le Python de `tests/`, `build/` et `themes/` (`pyproject.toml`), `cargo fmt` pour l'application (`tauri/src-tauri/rustfmt.toml`). On ne met jamais en forme à la main ; on ne mélange jamais une mise en forme et un changement dans le même envoi. | `tests/logique.py` (première étape de la suite) et la validation GitHub ; à la main : `npm run verifier:forme`, `npm run verifier:forme:python`, `cargo fmt --check` |
| **Fonctions courtes** : 80 lignes au plus, une fois mises en forme. C'est un plafond, pas un objectif : la plupart font une dizaine ou une vingtaine de lignes. Une fonction qui fait deux choses est coupée en deux fonctions nommées. | `build/forme-code.mjs` |
| **Modules courts** : 400 lignes de code au plus par fichier de `src/` (règle ESLint `max-lines`, lignes vides et commentaires non comptés ; voir « Plafonds de taille » ci-dessous) ; 1 000 lignes au plus pour le contrôle de `build/forme-code.mjs`, qui vaut aussi pour `build/` et `tests/`. Les modules de **données** (banques de fiches, programmes, œuvres, textes des tutoriels) en sont exemptés ; ils ne contiennent que des données ; leur ligne « Couche » de l'en-tête le dit (« …, données »). Pour `max-lines`, tout fichier dont l'en-tête dit « Couche : …, données » (virgule avant « données ») est exempté **automatiquement** par `build/plafonds-regles.mjs` (`fichiersDeDonnees`), sans liste à tenir ; trois banques le sont en plus par leur nom, avec la raison écrite : `atelier/banque-maths.js`, `atelier/banque-francais.js`, `resultats/programmes-niveaux.js`. | ESLint `max-lines` et `build/plafonds.mjs` ; `build/forme-code.mjs` |
| **Noms clairs, en français**, comme le reste du code. Pas d'abréviation obscure dans un nom nouveau ; les outils de base existants (`$`, `el`, `esc`, `svg`) gardent leur nom et sont décrits dans leur module et dans la table « Noms courts du code » de `docs/GLOSSAIRE.md`. **Pas de nom d'une ou deux lettres de plus** (variable, paramètre, fonction) : `dixiemes` plutôt que `t` ; restent libres `i`, `j`, `k`, `x`, `y`, `dx`, `dy`, `x1`, `y1`, `x2`, `y2`, `w`, `h`, `e`, `n`, `id`, `_`. | cliquet `build/noms.mjs`, mesure `nom-court` |
| **Les lettres libres gardent leur sens** : `x`, `y`, `dx`, `dy` sont des coordonnées, `i`, `j`, `k` des compteurs, `e` une erreur ou un évènement, `n` un nombre, `w`, `h` une largeur et une hauteur. Jamais un élément quelconque d'une liste : `eleves.filter(eleve => eleve.absent)`, pas `eleves.filter(x => x.absent)`. | cliquet `build/noms.mjs`, mesure `lettre-fourre-tout` (ces lettres en paramètre d'un rappel de liste) |
| **Aucune abréviation au début d'un nom nouveau** : `texte` et non `txt`, `nombreEleves` et non `nbEleves`, `bouton` et non `btn`. La liste des abréviations refusées et du mot entier à écrire est `build/abreviations.txt` (on peut y ajouter une ligne ; en retirer une demande l'accord du responsable du projet). | cliquet `build/noms.mjs`, mesure `abreviation` |
| **Les propriétés suivent la même règle que les variables** : une propriété qu'on crée (`{ couleur: 3 }`, `this.fenetre = …`, méthode `rendre()`) a un nom entier, ni trop court (`{ c: 3 }`) ni abrégé (`this.sel`, `this.fen`) ; restent permis les lettres libres, les codes en capitales (`CP`, `PA`) et les petits mots (`ok`, `de`). Les anciennes propriétés se renomment dans un envoi à part, à la main : d'autres modules, les scénarios ou des fichiers enregistrés peuvent les lire ; un format enregistré se renomme avec sa conversion (`reference/DONNEES.md` § 5 bis, décision du 4 décembre 2026). | cliquet `build/noms.mjs`, mesures `propriete-courte` (une ou deux lettres) et `propriete-abregee` (commence par une abréviation de `build/abreviations.txt`) |
| **Les noms posés dans le HTML et les styles suivent la même règle** : une classe CSS (`mtG`), un identifiant (`id="mtRe"`) ou un attribut `data-` (`data-c`) a un nom qui se lit sans ouvrir la feuille de style. Courts, donc comptés : une classe de 4 caractères ou moins, un identifiant de 5 ou moins, la partie après `data-` de 2 ou moins, dans les gabarits et chaînes du JavaScript de `src/` (`class="…"`, `classList`, `className`, `querySelector`, `getElementById`, `dataset`), dans les feuilles `.css` et dans les applis intégrées. Restent permis les mots entiers ou courants listés dans `build/noms-html-admis.txt` (`on`, `ok`, `card`, `nav`…). Un nom compte une fois par fichier. Les anciens noms ne se renomment que dans un envoi à part (le JavaScript, le CSS et les scénarios les lisent ensemble : comparer les captures, `tests/captures.py --comparer`). | cliquet `build/noms.mjs`, mesure `nom-html-court` (détail dans `build/noms-html.mjs`) ; `node build/noms.mjs --noms-html 30` liste les plus employés |
| **Une ligne se lit sans la faire défiler** : 200 caractères au plus. Prettier coupe le code à 120, mais pas une chaîne ni un gabarit HTML : un morceau de page écrit d'un seul tenant se coupe à la main en petites fonctions nommées, une par morceau. Les modules de données en sont exemptés. | cliquet `build/noms.mjs`, mesure `ligne-longue` (détail dans `build/densite.mjs`) |
| **Une condition en une ligne n'en contient pas une autre** : `a ? b : c` se lit, `a ? b : c ? d : e` se déchiffre. Au-delà de deux cas, un `if`, ou une table de correspondance (`{ rectangle: ["Longueur", "Largeur"], … }`). | ESLint `no-nested-ternary` (fichiers de `src/`, plafond par fichier ancien dans `build/plafonds.json`) ; cliquet `build/noms.mjs`, mesure `condition-imbriquee` (garde aussi `build/`, `tests/` et les applis intégrées, et les conditions imbriquées dans la question d'une condition, que la règle ESLint ne voit pas) |
| **Une fonction répond à peu de questions** : moins de 15 embranchements. On compte 1 pour la fonction, plus 1 par `if`, condition en une ligne, boucle, `catch`, `case`, `&&`, `\|\|` ou `??`. Au-delà, on la coupe en petites fonctions nommées. | ESLint `complexity` (plus de 15, fichiers de `src/`, plafond par fichier ancien dans `build/plafonds.json`) ; cliquet `build/noms.mjs`, mesure `fonction-ramifiee` (dès 15, et pour `build/`, `tests/` et les applis intégrées) |
| **Un texte posé dans le HTML passe par `esc()`** (`coeur/page.js`) : un titre, un prénom, un motif d'absence venus des données ou de l'enseignant (`${esc(creneau.titre)}`). Sans lui, un « < » tapé dans un titre casse l'écran ou y glisse du code. Un texte qui vient du code (une constante) peut y passer aussi : cela ne coûte rien. Un nom qui contient déjà du HTML se termine par `Html` (`corpsHtml`). | cliquet `build/noms.mjs`, mesure `texte-non-echappe` (détail et limites dans `build/echappement.mjs`) ; seulement dans les modules de `src/` |
| **Tout nouveau code qui fabrique du HTML passe par ``html`…` ``** (`coeur/page.js`) : ``zone.innerHTML = html`<b>${creneau.titre}</b>` ``. Le gabarit échappe **seul** chaque valeur selon l'endroit où elle tombe (texte, attribut, adresse `href`/`src` en `javascript:` rendue inerte) ; un oubli ne peut donc plus glisser de code. Une liste se pose telle quelle (``${eleves.map(prenom => html`<li>${prenom}</li>`)}``, sans `.join("")`) ; `null`, `undefined` et `false` ne posent rien (sauf dans un attribut : `aria-pressed="false"`). Un HTML écrit dans le code (pictogramme, constante) se pose par `html.brut(svg("de"))`, jamais un texte des données. Parmi les attributs d'une balise (``<input ${coche}>``), seul un morceau ``html`…` `` est accepté ; dans un attribut d'évènement (`onclick`), rien : le gabarit s'arrête sur une erreur. Le morceau rendu n'est pas une chaîne : pour une API qui attend une chaîne (`.includes`, une accroche), ``String(html`…`)``. Prettier ne remet pas en forme le HTML de ces gabarits (`.prettierrc.json`). **L'ancien code y passe au fil des retouches** : un module retouché convertit ses gabarits, avec un relevé du HTML avant et après (identique pour des données ordinaires). Exemples : `coeur/liens-barre.js`, `eleves/tirage.js`. | revue ; `build/echappement.mjs` ne lit pas les gabarits ``html`…` `` (sûrs) et compte dans `texte-non-echappe` tout `html.brut(…)` d'un texte qui ne vient pas du code ; tests `tests/logique/page.test.js` |
| **Le Python et les scripts suivent les mêmes règles** : `build/`, `tests/`, `themes/` (noms, docstring de chaque fonction de 5 lignes ou plus, fonctions de 80 lignes au plus) ; les scripts `.js` et `.mjs` de `build/` et `tests/` et le script des applis intégrées passent par les mêmes mesures que `src/`, et par la limite de 80 lignes par fonction (`build/forme-code.mjs` ; seule l'enveloppe appelée sur place d'un script posé dans une page, comme `tests/repos.js`, n'est pas comptée : chaque fonction qu'elle contient l'est). | cliquets `build/noms-python.py` et `build/noms.mjs` ; `build/forme-code.mjs` pour les scripts |
| **Feuilles de style** : on modifie une règle là où elle est écrite, on ne la redéfinit pas dans une autre feuille ; aucune déclaration écrasée plus loin ; aucun `!important`, aucun z-index en nombre, aucune couleur ni aucun rayon écrits en dur **de plus** (variables `--rf-*` et `--vr-*`). | `build/feuilles-mortes.py --verifier`, dans `npm run verifier:code` ; Stylelint (`build/plafonds-css.mjs`, plafonds dans `build/plafonds.json`, `npm run verifier:code`) |

**Plafonds de taille et de ramification (règles standard d'ESLint, depuis la 6.0.2).** Pour tout fichier de `src/*.js`, en
**erreur** : `max-lines` 400, `complexity` 15, `max-depth` 4, `no-nested-ternary`, `no-empty` (un `catch {}` vide compris :
un commentaire qui dit pourquoi l'échec est sans conséquence le rend permis ; un échec qui cache un problème de données se
note avec `JournalErreurs.rattrapee`). Les fichiers anciens au-dessus d'un seuil sont **gelés à leur valeur mesurée**, dans
`build/plafonds.json` (par exemple `max-lines` 1069 pour un fichier de 1 069 lignes) : `npm run plafonds` régénère ces
valeurs, ne sait que les **baisser** (ou retirer un fichier repassé sous le seuil) et **refuse toute hausse** ; un fichier
nouveau part au seuil standard. Les règles standard sont définies une seule fois dans `build/plafonds-regles.mjs`. Les
cliquets maison `catch-vide` (`build/cliquets.py`) ont été retirés : `no-empty` couvre les mêmes cas. `condition-imbriquee`
et `fonction-ramifiee` (`build/noms.mjs`) sont gardés : ils couvrent aussi `build/`, `tests/` et les applis intégrées, et
comptent autrement que ESLint (par exemple une condition imbriquée dans la question d'une autre, ou une fonction à 15
embranchements exactement). Les écarts de propreté des feuilles de style (`!important`, `z-index` en nombre, couleurs et rayons en dur) sont comptés par Stylelint (`build/plafonds-css.mjs`) et plafonnés par feuille dans le même `build/plafonds.json`.

**Un contrôle qui lit le code le lit mis en forme.** Les contrôles de `build/` (repères de visite, thèmes livrés…)
cherchent des motifs dans le texte du code. Prettier le recoupe sur plusieurs lignes, change `'` en `"`, ajoute des
espaces : un motif qui suppose une écriture précise **cesse de trouver sans le dire** et le contrôle passe à vide. Règle :
un motif accepte les espaces et les sauts de ligne entre ses éléments et les deux guillemets ; avant de le livrer, on
compare ce qu'il trouve sur le code avant et après mise en forme (même résultat, repère par repère). `build/reperes.py`
et `build/verifier-theme.py` suivent cette règle.

## 4. Commentaires

Le code explique **pourquoi** ; le guide `docs/apprendre/` explique **comment fonctionne le langage**.

- **En-tête de chaque module**, sur ce modèle (vérifié par `build/forme-code.mjs` dans chaque dossier de `build/dossiers-faits.txt` : les lignes « Couche », « Données » et « Accroches » sont obligatoires ; « Pourquoi ainsi » s'écrit dès qu'un choix ne se lit pas dans le code) :

  ```js
  /* Minuteur : compte à rebours affiché en fenêtre et sur l'Accueil.
     Couche : fonctions (outils/).
     Données : lit et écrit reglages/preferences.json, section « minuteur » (par Prefs).
     Accroches : émet « minuteur:fin » ; écoute « vue:changee ».
     Pourquoi ainsi : une seule horloge pour toute la page (coeur/cadence.js), pour ne pas réveiller le PC inutilement. */
  ```
- **Chaque fonction offerte aux autres modules** (`export`) a sa description au format standard (JSDoc, commentaire qui
  commence par `/**`, collé à la déclaration ; vérifié par `build/forme-code.mjs`) : ce qu'elle fait, ses paramètres, ce
  qu'elle rend. Un objet ou une constante offerts ont au moins une phrase. Les éditeurs l'affichent au survol.
  ```js
  /** Ouvre le minuteur, réglé sur une durée.
   *  @param {number} ms durée en millisecondes (30 s à 2 h)
   *  @returns {HTMLElement} la fenêtre du minuteur */
  ```
- **Chaque fonction de 5 lignes ou plus qui a un nom** (déclarée, méthode, propriété, variable) est précédée d'un
  commentaire d'une ligne au moins : ce qu'elle fait, et pourquoi quand ce n'est pas évident. Un rappel passé à une autre
  fonction (`liste.forEach(x => …)`) ou posé sur un élément (`bouton.onclick = () => …`) fait partie de celle qui le
  contient. Cliquet `build/noms.mjs`, mesure `fonction-muette` : pas une de plus qu'aujourd'hui, et le plafond descend
  au fil des envois (`node build/noms.mjs --abaisser`).
- **À l'intérieur d'une fonction** : seulement ce qui ne se lit pas dans le code (une décision, un piège du
  navigateur, un choix non évident). Jamais la paraphrase d'une ligne (« on parcourt la liste des élèves »).
- **Une fonction de 40 lignes ou plus dit ses grandes étapes** : au moins un commentaire dans son corps (un titre
  d'étape, « lire les réglages », « dessiner la grille », ou un « pourquoi »). Mieux encore : la couper en fonctions
  nommées. Une fonction qui ne fait que rendre des données (une seule instruction) n'est pas comptée. Cliquet
  `build/noms.mjs` et `build/noms-python.py`, mesure `fonction-sans-etapes`.
- **Un commentaire faux est pire qu'aucun** : qui change le code corrige ses commentaires dans le même envoi.
- **Un commentaire dit ce qui est vrai aujourd'hui**, pas l'histoire : pas de numéro de lot ou d'essai (« lot 11 : avant,
  ce module… »). L'histoire va dans les messages de commit. Une date reste permise
  quand elle cite une source (un arrêté), donne un exemple ou date une décision.
  Cliquet `build/noms.mjs` et `build/noms-python.py`, mesure `commentaire-date`, aussi dans les feuilles de style. Un lot
  cité par une lettre (« lot C ») est compté de la même façon par la mesure `lot-en-lettre`, sauf quand la phrase écrit
  une date (« audit du 11 novembre 2026, lot A » : une source).
- **Aucune mention de l'IA**, aucun prénom d'élève, aucun lien de conversation (règles du dépôt).
- **Chaque script hors de la page** (`tests/`, `build/`, `themes/` : Python, JavaScript) **commence par ce qu'il fait ou vérifie** : docstring en Python, commentaire en JavaScript, quelques lignes, sans le modèle « Couche / Données / Accroches » des modules de `src/` (vérifié par `tests/logique.py`, « en-têtes »). Un module Rust commence par un commentaire `//!` (chemins.rs, appli.rs, lib.rs).

## 4 bis. Documentation et mode d'emploi

La documentation et le mode d'emploi suivent le code **dans le même envoi** (2 décembre 2026), et des outils le vérifient (`build/verifier.py`, donc la garde avant chaque commit).

| Règle | Vérifiée par |
|---|---|
| **Toute fonction visible a sa page dans le mode d'emploi** : un écran, un outil, un tableau, un rituel, un outil de Préparer, un widget, une fonction du dock ou une appli intégrée qu'on ajoute reçoit, dans le même envoi, sa page dans `docs/manuel/chapitres/` (ligne « couvre: ») et ses captures annotées (`docs/manuel/scenes.json`). Une fonction retirée sort de sa page. Format : `docs/manuel/LISEZ-MOI.md`. | `build/verifier-manuel.py` ; les fonctions encore sans page sont dans `build/manuel-autorises.txt`, liste qui ne fait que raccourcir (`--abaisser`) |
| **Une fonction qui change d'apparence ou de gestes** : son chapitre et ses scènes sont corrigés dans le même envoi. | revue ; les captures se refont à la fabrication du PDF |
| **Le PDF suit ses chapitres** : `python3 build/manuel.py` refabrique `docs/manuel/Glacis-mode-d-emploi.pdf` avant chaque publication (essai ou stable) ; le PDF est publié avec la page. | avis de `build/verifier-manuel.py` (empreinte des sources, `docs/manuel/empreinte.txt`) |
| **La documentation de référence dit vrai** : un fichier cité entre accents graves dans `docs/` (hors archives) ou `README.md` existe encore. | `build/documentation-lisible.py` ; écarts d'aujourd'hui dans `build/documentation-autorisee.txt`, liste qui ne fait que raccourcir |
| **Les nombres de la porte d'entrée sont justes** : les modules JavaScript, les feuilles de style et les scénarios comptés dans `README.md` et `docs/GUIDE_DE_SURVIE.md`. Un nombre précédé de « environ » peut s'écarter de 10 % ; un nombre seul est exact. | `build/documentation-lisible.py` |
| **Chaque dossier de `src/` a sa fiche** `LISEZ-MOI.md` : ce qu'il contient, par où commencer la lecture, les modules principaux, ce qu'il ne fait pas. | `build/documentation-lisible.py` (même liste) |

## 5. Tests

- Toute nouvelle logique sans écran (calcul, date, conversion, format) a son **test rapide** (`tests/logique/`).
- Tout nouvel écran ou geste a au moins un **scénario** ; un défaut corrigé reçoit le scénario qui l'aurait vu.
- Aucun test ne dépend du hasard ni de l'heure réelle (graine fixe, heure arrêtée : voir `tests/captures.py`).
- **Une aide qui sert à plusieurs scénarios vit une seule fois dans `tests/commun.py`** (`verifier`, `centre`, `ctr`, `glisser_points`, `jusqua`, `vaut`, `relire`…) ; un scénario ne la redéfinit pas. Une aide qui ne sert qu'à un scénario reste chez lui.
- **Les règles de l'application qui ne dépendent pas de Tauri** (chemins permis, types de fichiers, adresses permises, versions d'installateur) s'écrivent dans `chemins.rs` ou `appli.rs`, qui se testent seuls avec `rustc --test` ; `lib.rs` ne garde que ce qui touche Tauri.
- Prénoms fictifs seulement (Alice, Bruno…).

## 6. Un envoi qui touche tout `src/`

Un envoi qui touche tous les fichiers de `src/` à la fois (mise en forme générale, nom offert renommé partout)
se fait seul, sur une branche à part, quand aucune autre branche ne touche `src/`. Un défaut
qui perd ou abîme des données se corrige dans cet envoi ; les autres dans un envoi à part.

## 7. Outils

| Outil | Rôle | Commande |
|---|---|---|
| Python 3 | construction de la page, scénarios | `python3 build/construire.py` |
| Node (requis pour construire, et pour les tests rapides et l'application) | esbuild et outils de contrôle | `npm ci` une fois (versions fixées dans `package-lock.json`) |
| Prettier | mise en forme du JavaScript, du CSS et des pages des applis intégrées (`src/`, `tests/`, `build/`) | `npm run forme` (mettre en forme), `npm run verifier:forme` (vérifier) |
| ruff 0.16.9 (fixé dans `tests/requirements.txt`) | mise en forme du Python de `tests/`, `build/` et `themes/`, et erreurs de Python (famille `F` : import ou variable inutilisé, nom redéfini) | `npm run forme:python`, `npm run verifier:forme:python` |
| `cargo fmt`, `rustc --test` | mise en forme du Rust de l'application ; tests de `chemins.rs`, `appli.rs`, `ecriture.rs` et `rendu_linux.rs` (lancés par `tests/logique.py`) ; `lib.rs` et `installation.rs` ne se compilent qu'avec Tauri (validation GitHub de l'application) | `cd tauri/src-tauri && cargo fmt` ; `rustc --edition 2021 --test src/appli.rs -o /tmp/appli && /tmp/appli` |
| ESLint | noms inconnus, variable importée modifiée, variables jamais lues (aucune permise : `--max-warnings 0`, tout code mort est retiré) ; taille et ramification : `max-lines`, `complexity`, `max-depth`, `no-nested-ternary`, `no-empty` (§ 3, « Plafonds de taille ») | `npm run verifier:code` |
| `build/plafonds.mjs`, `build/plafonds-regles.mjs`, `build/plafonds.json` | mesure chaque fichier de `src/` avec les règles standard, compte les cas de `no-nested-ternary` et `no-empty`, refuse tout dépassement du plafond du fichier ; `--ecrire` ne fait que baisser les plafonds | `npm run plafonds` (régénérer) ; vérifié par `npm run verifier:code` |
| Stylelint 18.2.0 (`stylelint.config.mjs`, `build/plafonds-css.mjs`) | **propreté des feuilles de style** : couleurs et rayons écrits en dur, `!important`, `z-index` en nombre à partir de 10 ; mesure feuille par feuille par `build/plafonds.mjs`, plafonds dans `build/plafonds.json` (un nombre ne peut que baisser) | `npm run verifier:code` (`npm run plafonds` pour abaisser) |
| TypeScript 6.0.3 (`jsconfig.json`, `jsconfig.strict.json`, `build/typage.mjs`, `build/typage-strict.txt`, `src/coeur/navigateur.d.ts`) | **types du cœur et des écrans** : TypeScript lit le JavaScript de `src/coeur/` et des écrans de `src/journee/`, `entete/`, `calendrier/`, `preparer/`, `accompagnement/`, `atelier/`, `outils/`, `tableaux/`, `resultats/`, `eleves/`, `documents/`, `remplacant/` et `rituels/` (plus `outils/navigateur-outils.d.ts` et `documents/navigateur-documents.d.ts`, qui décrivent des bibliothèques et indicateurs du navigateur ; tous déclarés dans `jsconfig.json`) et ses commentaires JSDoc (`@param`, `@returns`, `@typedef`) sans rien fabriquer (la page ne change pas) ; mode souple : aucune erreur dans tout `coeur/` ; mode strict : aucune erreur dans les modules de `build/typage-strict.txt` (cliquet : un module listé n'en sort plus ; `--ecrire` ajoute ceux qui deviennent propres) ; aucun `@ts-ignore`, `@ts-expect-error` ni `@ts-nocheck` dans `src/` (plafond 0 : un défaut se corrige ou se note dans le registre des dettes de l'atelier) ; ce que le navigateur et l'application ajoutent sans que TypeScript le sache est décrit une fois dans `navigateur.d.ts` | `npm run types` (tsc, messages complets) ; `node build/typage.mjs --mesurer` (erreurs du mode strict par module), `--ecrire` ; vérifié par `npm run verifier:code` et `build/verifier.py` |
| `build/imports.mjs` | écrit ou vérifie les `import` / `export` de chaque module d'après l'emploi réel des noms ; vérifie les trois couches | `npm run imports` (écrire), `npm run verifier:code` (vérifier) |
| `build/modules-standard.mjs` | retire les `import` / `export` : le texte que lisent les analyseurs de `build/` (les gardes de la construction lisent le texte entier ; les tests rapides importent les vrais modules) | — |
| `build/dependances.mjs` | liens exacts entre modules, boucles, couches ; `--verifier` : aucun emploi au chargement dans une boucle, plafond de la plus grande boucle, dossiers hors de toute boucle de dossiers | `npm run dependances` |
| `build/donnees.mjs` | qui écrit chaque fichier du dossier et chaque section des préférences et du jour ; `--verifier` : un seul propriétaire | `npm run donnees` |
| esbuild 0.28.2 (`build/fabriquer.mjs`) | fabrication du programme de la page à partir des `import`, liste des modules rangée vérifiée, programme réduit (« minify », sauf `--lisible`), carte des sources (`dist/Glacis.programme.map`) | `python3 build/construire.py` |
| `build/vitrine.py` | la vitrine `window.Glacis` : `--ajouter NOM…`, `--retirer NOM…`, `--releve FICHIER` (relevé de la suite), `--verifier` | `npm run vitrine` |
| `build/noms.mjs`, `build/noms-html.mjs`, `build/densite.mjs`, `build/echappement.mjs` | quatorze mesures par fichier (`src/`, applis intégrées, scripts `.js` et `.mjs` de `build/` et `tests/`, commentaires des feuilles de style) : noms d'une ou deux lettres, lettres libres prises pour autre chose, propriétés courtes, abréviations (`build/abreviations.txt`), fonctions de 5 lignes ou plus sans commentaire, fonctions de 40 lignes ou plus sans étapes, commentaires qui racontent l'histoire, lots cités par une lettre, noms courts de classes, d'identifiants et d'attributs `data-` du HTML et des styles (`build/noms-html-admis.txt` : noms admis), propriétés abrégées, lignes de plus de 200 caractères, conditions en une ligne imbriquées, fonctions de 15 embranchements ou plus, textes posés dans le HTML sans `esc()` ; plafonds dans `build/noms-autorises.txt`, qui ne font que descendre ; en cas de dépassement, le message dit quoi faire pour chaque mesure | `npm run noms` (résumé), `--module CHEMIN` (détail), `--noms-html N` (les N noms HTML courts les plus employés), `--abaisser` ; `--semer` pour une mesure nouvelle (accord) ; vérifié par `npm run verifier:code` |
| `build/noms-python.py` | la même chose pour le Python de `build/`, `tests/` et `themes/` : noms courts, fonctions sans docstring, fonctions de plus de 80 lignes, fonctions de 40 lignes ou plus sans étapes, commentaires datés, lots cités par une lettre ; plafonds dans `build/noms-python-autorises.txt` | `python3 build/noms-python.py` (résumé), `--module`, `--abaisser` ; `--semer` pour une mesure nouvelle ; vérifié par `npm run verifier:code` |
| `.githooks/pre-commit` | la garde avant chaque commit : lance `build/verifier.py` (ou seulement le contrôle de la documentation si le commit ne touche que des `.md`) et refuse le commit en cas d'échec | une fois par clone : `python3 build/verifier.py --installer-garde` |
| `build/verifier.py` | une seule commande pour savoir si tout va bien : construction, tests rapides et contrôles du code, types du cœur, documentation, mode d'emploi ; `--scenarios` ajoute les scénarios touchés ; bilan en français | `python3 build/verifier.py` |
| `build/verifier-manuel.py` | dresse la liste des fonctions visibles d'après le code et vérifie que chacune a sa page dans le mode d'emploi (§ 4 bis) | `python3 build/verifier-manuel.py` ; `--liste` ; `--abaisser` |
| `build/manuel.py` | fabrique le mode d'emploi en PDF : captures annotées dans la classe de démonstration, puis mise en page A4 (Chromium) | `python3 build/manuel.py` ; `--sans-captures` ; `--scene NOM` |
| `build/documentation-lisible.py` | chemins cités par la documentation de référence, nombres de la porte d'entrée et fiches des dossiers de `src/` (§ 4 bis) | `python3 build/documentation-lisible.py` ; `--abaisser` |
| `build/trouver-module.py` | d'une position (ligne et colonne) de `dist/Glacis.html` citée par une erreur au module et à la ligne de `src/` qui l'ont écrite, par la carte des sources | `python3 build/trouver-module.py 35713:6555` |
| `build/boucles.mjs` | les boucles de modules (composantes fortement connexes), pour `dependances.mjs`, `imports.mjs` et `fabriquer.mjs` | — |
