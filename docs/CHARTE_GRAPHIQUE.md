# Charte graphique — cahier des charges visuel

**En bref.** Interface **« douce et arrondie »**, inspirée d'Apple (macOS), **lisible de loin** au vidéoprojecteur.
Depuis le 11 novembre 2026 (direction **« verre »**, § 1.5) : **le thème est un fond d'écran** ; ce qui flotte dessus
est en **verre** (barre de menus fine et transparente, dock de navigation, dock des tableaux, assistant, fenêtres, cartes
de l'Accueil) ; les **surfaces de travail restent opaques** (feuille des tableaux, lignages, textes à lire de loin).
**Une seule couleur de sélection** (bleu `#2f6fd6`), la couleur du **thème** (`--accent`) pour l'ambiance et les titres,
**pictogrammes au trait** d'une bibliothèque unique, police **Glacis Lecture** (Andika), cursive **Marelle**. Tout doit rester juste
avec tous les thèmes, en mode léger, en projection contrastée et à 1366 × 768.
Depuis le 27 novembre 2026, l'**ergonomie commune** (§ 14) : un seul canevas de fenêtre, des icônes qui parlent à la
place des boutons écrits, une seule action principale, les réglages rares dans un tiroir, l'aide posée sur l'écran,
et **aucune fonction perdue** en harmonisant.

> **Sources de vérité, dans l'ordre :** le code (`src/styles/charte.css`, `src/styles/verre.css`, `src/styles/design.css`,
> `src/coeur/acces-rapides.css`, `src/coeur/navigation.css`, `src/coeur/verre-liquide.css`, `src/coeur/icones.js`,
> `src/coeur/animations.js`), puis ce document (historique des changements au § 12).
> La même charte s'applique aux autres applis de classe de l'auteur (applis du Store, applis privées) ; elle ne concerne pas les
> **supports imprimés pour les élèves**, qui ont leur propre charte (livret A5, Andika/Marelle).

---

## 0. Le contexte d'usage décide de tout

| Contrainte | Conséquence |
|---|---|
| Vidéoprojecteur 1080p, écran dupliqué, salle éclairée, élèves de 6-7 ans au fond | contrastes francs, texte jamais minuscule, une seule chose importante à la fois |
| PC Windows 11 de classe, parfois ancien | mode léger sans flou ni animation ; une seule minuterie |
| Pilotage au clavier et au pavé tactile depuis le fond de la classe | cibles ≥ 44 px, raccourcis clavier, télécommande de présentation |
| Écrans de contrôle : **1920 × 1080** et **1366 × 768** | rien ne déborde, rien ne passe sur trois lignes, aucun défilement horizontal |
| Écran moins large (iPad en paysage, petit portable) | l'interface garde la taille qu'elle a sur 1366 × 768 (plancher de la taille de base, `styles/base.css`) ; seul un écran bas la réduit encore |
| Navigateur Edge/Chrome ou WebView2 (application Windows) | Chromium seulement : `color-mix`, `backdrop-filter`, `popover`, `:has` disponibles |

## 1. Variables

### 1.1 Thème (changent avec le thème choisi) — `styles/base.css`, `themes/`

| Variable | Rôle | Valeur de référence (ancien thème Classique ; Glacis : voir § 8) |
|---|---|---|
| `--bg` | fond de la page | `#eef4fb` |
| `--paper` | papier des cartes | `#fffdf8` |
| `--ink` / `--muted` | texte / texte secondaire | `#1d2733` / `#5c6876` |
| `--accent` | couleur d'ambiance du thème (titres, jour de la date, repères) | `#2a62c4` |
| `--soft` | teinte douce associée | `#dfe8f8` |
| `--motif` | petites formes décoratives | `#8fb2ea` |
| `--ok` | réussite | `#2e9e5b` |
| `--sey` | interligne de la réglure Seyès à l'écran | `2.1rem` |

**Couleurs des matières** (cartes de la Journée, emploi du temps) : `--c-rituel #56687b` · `--c-francais #2f6fd6` ·
`--c-maths #d9601f` · `--c-eps #2a8f51` · `--c-anglais #0b8f8f` · `--c-musique #b83c86` · `--c-arts #c7486c` ·
`--c-qlm #7048c2` · `--c-emc #b07a14` · `--c-pause #8a919b`. Elles ne changent pas avec le thème.

**Couleurs des statuts du bilan** (`journee/journee-faites.css`, 24 décembre 2026) : `--statut-fait` vert (`--ok`) ·
`--statut-partiel` orange `#d9891f` · `--statut-revoir` violet `#7048c2` · `--statut-nonfait` rouge (`--rf-manque`) ·
`--statut-passe` gris `#7a838e`. Les mêmes dans la Journée et le bilan de Préparer, un peu plus foncées dans le fichier
Word ; toujours avec leur signe, jamais la couleur seule. À l'écran, ce signe est **dessiné** (`signeDuStatut` : `coche`,
`revoir`, `fermer`, `sauter` ; « ½ » reste écrit) ; dans les rapports et le fichier Word, il est écrit (✓ ½ ↻ ✕ ↷).

### 1.2 Charte de présentation (novembre 2026) — `styles/charte.css`

| Variable | Valeur | Usage |
|---|---|---|
| `--rf-texte` / `--rf-texte2` | `#202b37` / `#596575` | texte principal / secondaire des surfaces de la charte |
| `--rf-papier` | `#fffdf8` | cartes de travail, **opaques** |
| `--rf-blanc` | `#fff` | blanc pur : texte sur une couleur pleine, carte claire, reflet du verre (16 décembre 2026 : remplace les `#fff` écrits en dur, même valeur) |
| `--rf-noir` | `#000` | noir pur : assombrissement d'une couleur et ombre neutre, toujours par `color-mix(in srgb, var(--rf-noir) N%, transparent)` (20 décembre 2026, lot 2N : remplace `rgba(0, 0, 0, N)`, même rendu) |
| `--rf-ombre-brune` | `#1e1914` | brun très sombre des ombres du verre, posé à faible opacité par `color-mix` (lot 2N : remplace `rgba(30, 25, 20, N)`) |
| `--rf-ombre-chaude` | `#3c2814` | brun chaud des ombres du papier, posé à faible opacité par `color-mix` (lot 2N : remplace `rgba(60, 40, 20, N)`) |
| `--rf-en-ligne` | `#28c840` | vert vif du voyant « connecté » de l'Accueil (lot 2N : remplace 5 `#28c840`) |
| `--rf-ivoire` | `#fffaf1` | ivoire du verre, écrit une fois : `--rf-verre` et `--rf-verre-fort` le mélangent, le mode léger le pose plein |
| `--rf-fermer-survol`, `--rf-agrandir-survol`, `--rf-reduire-survol`, `--rf-reduire-symbole` | `#dd5546`, `#4d9a63`, `#e5a232`, `#6b4500` | pastilles des fenêtres survolées, et symbole brun de la pastille miel (22 décembre 2026) |
| `--rf-rouage-survol` | `#f4f1ea` | rouage « Choisir les outils » survolé |
| `--rf-ombre-goutte`, `--rf-ombre-goutte-legere` | `--rf-encre` à 35 % / 18 % | ombre des gouttes de verre (`styles/composants.css` § 0) |
| `--rf-verre`, `--rf-verre-fort` | `--rf-ivoire` à 84 % / 94 % | heure du plein écran de travail, lecteur audio ; les barres et docks utilisent `--vr-*` (§ 1.5) |
| `--rf-sel`, `--rf-sel-doux` | `#2f6fd6`, bleu à 12 % | **la seule couleur de sélection** : écran affiché, bouton enfoncé, focus |
| `--rf-trait` | `rgba(32,43,55,.08)` | filets |
| `--rf-ombre`, `--rf-ombre-l` | ombres brunes douces | **une** ombre par surface flottante |
| `--rf-r-xl` / `-l` / `-m` / `-s` | 28 / 20 / 14 / 10 px | **quatre rayons** (`--rf-r-rond` : la pilule) |
| `--rf-r-tuile` | `23%` | coin d'une tuile d'icône (dock, accueil, outils, applis) : il suit la taille de la tuile |
| `--rf-trait-fort` | `rgba(32,43,55,.18)` | contour d'un champ, d'une pastille |
| `--rf-t-1` … `--rf-t-6` | `max(.72rem, 13px)`, `max(.85rem, 13px)`, `1rem`, `1.15rem`, `1.45rem`, `2rem` | **six tailles de texte** ; les deux petites ne descendent jamais sous 13 px (§ 2) |
| `--rf-h-s` / `-m` / `-l` | `max(1.8rem, 32px)` / `max(2.2rem, 36px)` / `max(2.8rem, 44px)` | **trois hauteurs de commande** : compacte, courante, grande (36, 44, 56 px à 1920 × 1080 ; § 13) |
| `--rf-z-contenu`, `-vue`, `-panneau`, `-barre`, `-objet`, `-fenetre`, `-incrustation`, `-aide`, `-menu`, `-dialogue`, `-dessus` | 1, 20, 50, 60, 70, 300, 400, 650, 9999, 10000, 2147483000 | **onze plans d'empilement**, du plus bas au plus haut (valeurs de l'ancien empilement, ordre inchangé). Tout `z-index` de 10 ou plus passe par un plan, avec au besoin un écart : `calc(var(--rf-z-barre) + 1)`. Un `z-index` local de 0 à 9 (un enjolivement au-dessus de son voisin dans le même composant) reste libre. Cliquet `plan` = 0 |
| `--rf-flou` | `blur(16px) saturate(1.15)` | verre (aucun en mode léger) |
| `--rf-anim` | `200ms cubic-bezier(.2,.7,.3,1)` | transitions |
| `--rf-nav` | `5rem` | largeur réservée au dock de navigation (7,2 rem avant le 11 novembre 2026) |
| `--bm-h` | `max(1.85rem, 30px)` | hauteur de la barre de menus (2,5 rem dans l'essai 5.2.16) |

**Couleurs d'interface** (23 décembre 2026). Vingt-trois couleurs écrites à la main dans quatre feuilles ou plus ont
maintenant un nom, choisi pour leur sens ; aucune valeur n'a changé et aucune teinte n'a été fondue avec sa voisine. On
prend celle dont le **sens** convient, pas la plus proche à l'œil.

| Variable | Valeur | Quand la prendre |
|---|---|---|
| `--rf-encre` | `#1d2733` | encre foncée d'un texte ou d'un trait posé sur du papier blanc, la même dans tous les thèmes |
| `--rf-texte-aide` | `#5b6570` | texte gris d'une aide, d'une astuce ou d'une légende |
| `--rf-texte-cache` | `#b9bfc6` | nombre ou heure encore caché, chronomètre fini |
| `--rf-alerte` | `#d23b3b` | signal rouge : pastille, trait ou contour d'une absence, d'un retard, d'une erreur |
| `--rf-alerte-texte` | `#a8323a` | texte rouge d'une erreur, d'une absence, d'un retrait |
| `--rf-alerte-fond` | `#fdecec` | fond rose très pâle d'une alerte |
| `--rf-faux-fond` | `#fde3e3` | fond rose d'une réponse fausse ou d'une case en erreur |
| `--rf-manque` | `#c0392b` | état « non » : dossier débranché, activité non faite, élèves absents |
| `--rf-retirer` | `#b3261e` | commande qui retire ou efface, écrite en rouge |
| `--rf-danger-fort` | `#b02a2a` | fond plein et contour du bouton qui supprime |
| `--rf-juste` | `#1d8a4b` | réponse juste, départ : trait ou contour vert |
| `--rf-juste-texte` | `#1d7a43` | texte vert d'une réponse juste ou d'une réussite |
| `--rf-repere` | `#e0761e` | orange qui attire l'œil : à faire, élément choisi d'un plan, mode aperçu, remplaçant |
| `--rf-repere-fond` | `#fff4e0` | fond orange très pâle d'un résultat ou d'un message mis en avant |
| `--rf-surligne` | `#ffd34d` | jaune vif de l'élément choisi ou de la cible où déposer |
| `--rf-case-designee` | `#f2b705` | contour jaune d'or de la case désignée (nombre mystère, colonne allumée) |
| `--rf-avis` | `#fff8e1` | fond crème d'un encadré d'explication ou du mot de l'enseignant |
| `--rf-avis-trait` | `#e9c45a` | contour doré de cet encadré |
| `--rf-guide` | `#f9bfd2` | rose dragée de ce qui guide dans la démonstration (halo, bulle, jour choisi) ; aucun autre écran |
| `--rf-guide-texte` | `#5c1f3a` | prune : texte et contour posés sur ce rose |
| `--rf-note` | `#fff8d6` | papier jaune d'un rappel |
| `--rf-contour-case` | `#9aa3ad` | contour gris d'une case ou d'un tableau |
| `--rf-hachure` | `#e6e9ed` | case barrée, cache, zone hors du travail |
| `--rf-fond-calme` | `#f3f5f8` | en-tête d'un tableau, rappel déjà fait |
| `--rf-fond-vide` | `#eef0f2` | emplacement vide : image absente, jour sans classe, plan |

Restent hors de cette liste : `#2e9e5b` (c'est `--ok`), `#56687b`, `#d9601f` et `#2a8f51` (couleurs des matières,
`--c-rituel`, `--c-maths`, `--c-eps`, que l'enseignant peut changer), et `#1d5fd0`, le bleu des syllabes et des jetons : un
code de couleurs pour les élèves, pas de l'interface.

**Palette commune pour le JavaScript et l'impression** (20 décembre 2026, `coeur/palette.js`). Les couleurs du tableau
ci-dessus restent écrites une seule fois, ici ; le code ne les recopie pas. Un style posé par le code ou un dessin SVG de
la page écrit `couleurDeCharte("texte")` (`var(--rf-texte)`, qui suit le thème) ; un canvas, qui ne lit pas les
variables, demande `couleurCalculee("sel")` ; une page d'impression ou une fenêtre à part pose `feuilleDeCharte()` en tête
de sa feuille (une règle `:root` des couleurs calculées) et écrit ensuite `var(--rf-…)` comme les feuilles de Glacis.
Une couleur ajoutée à la charte s'ajoute aussi à `COULEURS_DE_LA_CHARTE` (le test `tests/logique/palette.test.js`
compare les deux listes).

### 1.3 Composants « doux et arrondi » (version 4.0) — `styles/design.css`

| Variable | Valeur | Usage |
|---|---|---|
| `--r-l` / `--r-m` / `--r-s` | 1,5 rem / 1 rem / 0,7 rem | grands panneaux / lignes et cartes internes / champs |
| `--teinte`, `--teinte2` | accent à 9 % / 16 % dans du blanc | fond tonal des boutons / survol, bouton allumé |
| `--trait` (et `--line`) | accent à 14 % | contours fins |
| `--ombre`, `--ombre-haute` | ombres **teintées de l'accent** | cartes / éléments au-dessus |

### 1.4 Verre des fenêtres (12 novembre 2026 : le verre dense du § 1.5) — `coeur/verre-liquide.css`

Une seule recette de verre : les fenêtres reprennent `--vr-verre-dense` et `--vr-flou` (§ 1.5). À 18 % (version 4.9), le
texte d'aide tombait à 3,0 : 1, et à 1,1 : 1 au-dessus d'un bouton sombre ; il est maintenant à 4,6 : 1 au pire.

| Variable | Valeur | Remarque |
|---|---|---|
| `--verre-fond` | `var(--vr-verre-dense)` (papier à **86 %**) | alias posé sur `body` ; opaque en projection contrastée, en mode léger et avec « réduire la transparence » |
| `--verre-filtre` | `var(--vr-flou)` | aucun en projection contrastée (fenêtre opaque) et en mode léger |
| `--verre-controle` / `--verre-champ` | 66 % / 86 % | boutons et champs posés sur le verre |
| `--verre-ombre` | `--vr-arete`, contour accent à 12 %, `--vr-ombre` | |

Texte secondaire d'une fenêtre (`.small`) : `--rf-texte2`.

**Règle :** aucune couleur figée pour un élément de structure ; tout dérive de `--accent`, `--soft`, `--bg`, `--paper`
ou des `--rf-*` par `color-mix(in srgb, …)`. Exceptions admises : couleurs de matières, couleurs sémantiques des
boutons de fenêtre (§ 4), couleurs des contenus montrés aux élèves (numération, monnaie, réglures).

### 1.5 Verre (11 novembre 2026) — `styles/verre.css`

Direction retenue le 11 novembre 2026 (une interface transparente et fine, qui fait ressortir les thèmes, navigation
en verre comme sur Mac) : **le thème est un fond d'écran**
(cinq dégradés tirés de `--motif`, `--accent`, `--soft`, `--bg`, et les formes du thème en grand dans `#decoFond`) ;
la barre de menus, le dock de navigation, le dock des tableaux, l'assistant et les cartes sont des **verres** posés dessus.

| Variable | Valeur | Usage |
|---|---|---|
| `--vr-verre` | blanc à 46 % | barre, docks, capsules, languettes |
| `--vr-verre-fort` | papier à 62 % | cartes de l'Accueil (du texte s'y lit) |
| `--vr-cadre` | papier à 84 %, **sans flou** | cadres des écrans de travail (Tableaux, Rituels, Préparer…) : un flou sur tout l'écran ralentirait les tracés |
| `--vr-verre-dense` | papier à **86 %** | fenêtres (§ 1.4), assistant, étiquettes de survol : on y lit du texte |
| `--vr-flou` | `blur(22px) saturate(1.7)` | aucun en mode léger |
| `--vr-arete` | arête claire en haut, liseré intérieur, reflet en bas | tout verre |
| `--vr-ombre` | ombre portée teintée de l'accent | tout verre qui flotte |

**Restent opaques** : la feuille des tableaux, les lignages, les textes de lecture, la carte Seyès de l'Accueil, tout ce
que les élèves lisent de loin. Mode léger, projection contrastée, « réduire la transparence » : verres opaques, sans
flou.

**Texte posé sur le fond d'écran (barre de menus).** `adapterLaBarre` (`themes/contraste-barre.js`) choisit le texte à
chaque changement de thème : **clair** (`body.barreTexteClair`) si le thème le demande (`style.texteEntete` clair) ou si son fond
est sombre ; **voile** derrière la barre (`body.barreVoile`, `--bm-voile`) si le texte n'atteint pas 4,5 : 1 sur l'une des
teintes du fond ou si le thème a une image de fond. Les thèmes d'origine n'ont ni l'un ni l'autre. Les illustrations de
l'ancienne colonne des thèmes importés restent à adapter.

## 2. Typographie

- **Six tailles de texte** (`--rf-t-1` à `--rf-t-6`, § 1.2) pour tout texte nouveau ; **jamais moins de 13 px** à
  l'écran, y compris sur un portable de 1366 × 768 où 1 rem ne vaut que 14 px (les aperçus de fiches à imprimer, à
  l'échelle de la page, ne sont pas concernés).
- **Glacis Lecture** partout, en 400 et 700, intégrée en WOFF2 : c'est **Andika** (SIL, OFL), conçue pour les lecteurs
  débutants (a et g scolaires, I/l distincts), réduite aux caractères latins et **renommée** comme le veut sa licence
  (noms réservés « Andika » et « SIL » ; 18 novembre 2026, `build/police-lecture.py`). Mêmes tracés : rien ne change à
  l'écran. Dans le code, écrire `"Glacis Lecture"` (CSS, SVG, `canvas`), jamais « Andika ». Ne pas introduire d'autre
  police d'interface.
- **Marelle** (Éduscol, OFL), cursive scolaire, en WOFF : modèles d'écriture, lignages, étiquettes cursives. Au niveau
  CP, les **majuscules sont en bâtons** (tracées par `Ecriture`, `coeur/ecriture-cursive.js`), le reste en cursive.
- Tailles : titres d'écran ≈ `clamp(1.45rem, 1.6vw, 2.05rem)` en 800 ; texte courant ≥ 1 rem ; petites étiquettes en
  gras, **en minuscules** (jamais en CAPITALES), couleur du thème ou gris doux.
- Libellés courts, sans ambiguïté entre deux boutons voisins (« Masquer » plutôt que « Cacher » à côté de « Cache »).

## 3. Mise en page

- **Grille** (`#app`, `styles/charte.css`) : la **barre de menus** en haut, sur toute la largeur (`--bm-h`, 1,85 rem), la page au
  centre, le dock de navigation à droite sous la barre (`--rf-nav`, 5 rem), une simple marge en bas (0,9 rem) depuis la 5.2.9 (plus de barre d'état).
- **Pastilles des fenêtres** (17 novembre 2026, palette propre à Glacis, plus douce et distincte de celle de macOS) :
  fermer en **corail** `#ec6a5c` (survol `#dd5546`), réduire en **miel** `#f3b64f` (survol `#e5a232`, signe `#6b4500`),
  agrandir en **sauge** `#5fae76` (survol `#4d9a63`) ; le corail sert aussi aux boutons fermer ronds (applis, widgets,
  emploi du temps). Règles communes : `coeur/fenetres.css` (miel, corail) et `styles/design.css` (sauge).
- **Fenêtre de l'application Windows** (17 novembre 2026, `coeur/cadre-fenetre.*`) : plus de barre de titre de Windows ;
  le fond du thème monte jusqu'au bord haut. Au bout de la barre de menus, après l'heure, trois **pastilles** de
  `max(1.05rem, 16px)` espacées de 0,6 rem, aux couleurs des fenêtres de l'appli : réduire (jaune), agrandir ou restaurer
  (vert), fermer (rouge) ; signe au survol du groupe, pastille qui grossit (× 1,14) au survol ; zone cliquable sur toute la
  hauteur de la barre et jusqu'au bord droit pour Fermer. La barre sert de poignée (souris seulement). Plein écran : pas de
  pastilles. Windows 11 garde l'ombre et les coins arrondis de la fenêtre.
- **Écrans arrondis** : chaque écran (Tableaux, Rituels, Préparer, Résultats, sites, documents…) s'affiche dans un grand
  cadre arrondi et ombré, comme les cartes de l'Accueil. En plein écran de travail, il repasse bord à bord.
- **Accueil** (ancienne Journée, 5.2.9) : **grille magnétique 4 × 4** de widgets aux **tailles fixes** (petit, moyen,
  grand), comme l'écran d'accueil de l'iPad ; écart de 1,1 rem ; chaque widget est une carte de **verre dépoli** (`--vr-verre-fort`,
  `--rf-r-xl`, arête et ombre de verre, § 1.5), sauf la feuille Seyès, opaque. La feuille Seyès « En ce moment » reste la pièce maîtresse de la disposition de départ.
  Titre « Jeudi 5 novembre » ; « Autre jour », « Rapport du jour » et « Rapport de la semaine » en trois icônes dont le nom
  vient au survol (25 décembre 2026).
- **« Modifier l'accueil »** : petit bouton rond en verre, en bas à droite, qui montre son nom au survol ; en
  modification, chaque widget reçoit un **voile en pointillés** de la couleur du thème (nom en pastille, contrôle
  segmenté Petit · Moyen · Grand façon Apple, rond rouge `#ff5f57` pour retirer, à droite), une barre-pilule en verre en
  bas (Ajouter un widget · Disposition de départ · Terminé) ; glisser : case d'arrivée en pointillés (rouge si refus),
  les autres widgets glissent vers leur nouvelle place ; pas d'animation continue (pas de « tremblement »).
- **Outils de la classe sur l'Accueil** (2e lot) : cartes de la charte ; Raccourcis = grille d'icônes façon iPad
  (les tuiles `apIc` de l'écran Applis, nom dessous) ; **Post-it** = seule carte colorée (jaune `#fff1a1`, rose, bleu,
  vert ; coin haut droit plus arrondi, pastilles de couleur au survol en haut à droite) ; Minuteur = anneau de la couleur
  choisie dans le minuteur ; Tirage = prénom en grand, couleur accent ; Métiers = pictogramme en pastille teintée,
  métier en petit gris, prénoms en gras, absent barré ; Rappels = heure en accent, rappel fait ou vu barré et pâli,
  alarme qui sonne en rouge (liseré rouge, sans clignotement). Fenêtre « Ajouter un widget » : deux colonnes, deux
  groupes titrés, une teinte par widget sur sa tuile.
- **Widgets de tous niveaux** (3e lot, 12 novembre 2026) : en-tête commun (titre, pastille « CM2 · P2 » en accent doux,
  petits boutons-pilules) ; nombre du jour en très grand, couleur accent ; questions en pilules tonales, réponse en accent
  plein une fois montrée ; Devoirs et J'ai fini en listes (puces ou pastilles numérotées), écriture dans le widget
  (champ arrondi, « Terminé ») ; Agenda : date en petit gras accent, étiquettes du calendrier, compte avant les vacances
  en pied. Les teintes des tuiles de la galerie sont dérivées de l'accent (`oklch(from var(--accent) …)`), pas figées.
- **Widgets « Culture et découverte »** (13 novembre 2026) : même en-tête (titre, pastille du niveau, « Autre »
  et petits boutons-pilules) ; Ce jour-là : date et année en gras accent en tête de phrase, « Il y a N ans » en pilule
  tonale (calcul séparé par un filet accent), domaine en pastille au trait ; guillemets et ponctuation haute liés par des
  espaces insécables ; Où est-ce ? : carte aux couleurs du thème (mer et terres en mélange doux de l'accent sur le papier,
  frontières grises, lieu à trouver en accent plein, point entouré d'un halo qui pulse doucement, arrêté en mode léger
  et en mouvement réduit), nom en gras sur halo papier ; Œuvre du jour : vignette teintée du type (pictogramme dessiné,
  jamais d'image fournie), titre en gras, auteur · date · lieu en gris, questions numérotées en accent ; l'image de
  l'enseignant remplace la vignette. Aucune couleur ni aucun rayon écrits en dur dans `journee/widgets-culture.css`.
- **Fiche de préparation dans « En ce moment »** (refait le 25 décembre 2026 : les phases ont le dessin des étapes, § 14) : le
  numéro se coche, le titre dit la phase et sa modalité (« Manipulation · binômes »), la durée est au bout. La phase ouverte ajoute
  le rôle de l'enseignant, la consigne des élèves (bulle au trait, gras accent), « encore 4 min » à la place de la durée et un
  minuteur rond ; « Phase en cours » apparaît quand on en regarde une autre. Pas de bande de pilules ni de second objectif. La
  fiche entière s'ouvre par le pictogramme `fichePrep`. « Ensuite » : « À sortir : … » en gris sous l'horaire.
- **Préparer › Fiches de préparation** : bouton pilule séparé des trois niveaux par un filet, plein (sélection) quand il
  est ouvert ; liste en cartes teintées par la matière (liseré à gauche, pastille de la matière, lien en gras) ; éditeur
  en deux colonnes (formulaire, aperçu A4), phases en blocs sur piste grise, numéro en pastille. Fiche A4 : pastille de la
  matière, titre, date de la séance liée, objectif encadré, tableau « Phase · Ce que je fais · Consigne pour les élèves »
  (colonne des consignes grisée), différenciation en deux colonnes, bilan (lignes pointillées s'il est vide).
- **Pastille « en ce moment → ensuite »** (remplace la barre d'état du bas, 5.2.9) : dans la **barre de menus**, avant les
  accès rapides ; pilule discrète, activité en gras, flèche accent, activité suivante, barre de temps de 3 px (rouge si
  dépassement) ; réduite à l'activité en cours quand la barre manque de place ; cachée sur l'Accueil quand « En ce
  moment » y est.
- **Bandeaux d'options** (Tableaux, Rituels — `coeur/barres.js`, `styles/barres.css`) : au plus **deux lignes** ;
  des **groupes nommés** (Niveau · Afficher · Nombre…) ; les réglages rares derrière un rouage « Réglages » qui ouvre
  une fenêtre ; cases à cocher remplacées par des **pastilles à allumer** (pilule blanche, puis pleine accent).
- **Onglets** (`coeur/onglets.js`) : pour les **Tableaux** et les **Rituels**, les onglets sont **dans la barre de
  menus** (§ 5), suivis de « Séances », de l'enregistrement et de l'écrou ; sous la barre, une **ligne d'options** fine
  pour l'onglet affiché. Noms courts toujours pour les Tableaux (Blanc, Lignages…), seulement en manque de place pour les
  Rituels. **Préparer** et **Résultats** gardent leurs onglets dans l'écran (contrôle segmenté).
- **Options viables** : chaque option reste utilisable dans le contexte choisi ; changer de niveau règle tout d'un coup ;
  une même donnée pilote tous ses affichages (ex. le nombre de la Numération).

## 4. Composants

| Composant | Règle | Référence |
|---|---|---|
| **Bouton** | pilule (`99rem`), fond tonal `--teinte`, liseré `inset 0 0 0 1px var(--trait)`, pas de gros contour gris ; principal (`.actionPrincipale`) plein accent, texte blanc ; **trois tailles** et pictogramme dessiné devant le nom (§ 13) | `styles/design.css`, `styles/composants.css` |
| **Bouton double** (`.boutonDouble`, 24 décembre 2026) | l'action attendue et, collée à elle, une flèche qui ouvre les autres façons de la faire (« Valider » et « Noter autrement ») ; une seule pilule pleine en deux parties, séparées d'un filet clair |
| **Menu flottant** (`.menuFlottant`, `.ligneDeMenu`, `coeur/menu-flottant.css`, 24 décembre 2026) | petite fenêtre de verre dense près d'un bouton ou du clic : dessin, nom, et dessous ce que le choix veut dire ; lignes de 44 px, ↑ ↓ Début Fin Échap ; ligne cochée cerclée de `--rf-sel` |
| **Contrôle segmenté** (choix, onglets) | piste grise `rgba(118,118,128,.13)`, choix actif en pastille blanche ombrée qui **glisse** ; pictogramme actif couleur du thème ; **44 px en tout**, 36 px dans un bandeau d'options (§ 13) | `styles/composants.css`, `animations.js` (`Glis`) |
| **Champ** | **un seul champ** (texte, nombre, date, liste, zone de texte) : 44 px, rayon `--rf-r-m`, contour `--rf-trait-fort`, fond blanc, chevron dessiné pour les listes, focus `--rf-sel` ; compact (36 px, rayon `--rf-r-s`) dans une liste serrée ou un tableau (§ 13) | `styles/composants.css` |
| **Carte** | rayon `--rf-r-xl`, sans bordure ; **Accueil** : verre dépoli (`--vr-verre-fort`, flou) ; **cadre d'un écran de travail** (Tableaux, Rituels, Préparer, Résultats) : `--vr-cadre`, translucide **sans flou** (un flou plein écran ralentit les tracés) ; carte de travail à l'intérieur : papier opaque `--rf-papier` | `charte.css`, `verre.css` |
| **Fenêtre volante** (outils, élèves, appel, cantine, documents, réglages, liste des sites) | **verre** (§ 1.4) : fond translucide flouté, arête du haut éclairée, liseré lumineux, bords givrés, ombre douce, reflet radial qui suit la souris ; **titre centré** posé sur le verre, sans bandeau ; icône du titre **identique** à celle du bouton qui l'ouvre | `coeur/verre-liquide.css` et `coeur/verre-liquide.js`, `coeur/panneaux.js` |
| **Boutons d'une fenêtre** | **à droite** (choix retenu, même si Apple les met à gauche) : pastilles rondes, symbole blanc visible. **Deux gabarits, sans exception** (12 novembre 2026) : fenêtre ordinaire : agrandir vert `#28c840` puis fermer rouge `#ff5f57` au bout (`agrandir` vaut `true` par défaut) ; fenêtre **minimale** (outils, documents) : réduire jaune `#febc2e` puis fermer rouge. Une **action propre** à la fenêtre (choisir les outils, détacher le minuteur) va **à gauche du titre** : `Panneaux.action(p, {icone, nom, clic})`, bouton rond `.boutonEnTetePanneau` | `design.css`, `coeur/fenetres.css`, `coeur/panneaux.js` |
| **Fenêtre minimale** | sans bande de titre : petite poignée au centre du haut, deux pastilles ; réduite en **pastille** en bas de l'écran, qui reste d'un écran à l'autre | `coeur/fenetres.js` |
| **Petite fenêtre flottante** (sites…) | même verre ; ouverture avec un léger élan depuis le bouton ; fermeture par un clic à côté ou Échap | `liens-barre.js` |
| **Dialogue** | `Dialogue` : fond voilé, carte centrée, Annuler à gauche, action principale à droite (`.actionPrincipale`) | `coeur/dialogues.js` |
| **Message** (`toast`) | depuis le 10 novembre 2026, seuls les avertissements (`warn`, bandeau orangé) s'affichent, en bas, avec « OK » ; dire quoi faire. Pas de bandeau noir d'information : l'interface montre d'elle-même le résultat d'un geste | `coeur/stockage.js` |
| **Grille horaire** (Préparer › Emploi du temps, La semaine) | axe des heures commun ; cartes teintées de la couleur de la matière, liseré gauche plein (pointillé : en même temps ∥), hauteur selon la durée avec un minimum lisible ; récréations et pause méridienne en **bandes rayées** qui traversent les jours ; jour courant en pastille pleine de l'accent, trait « maintenant » ; chevauchement **en rouge** ; panneau d'édition à droite en **verre** (opaque en mode léger) ; activité visée par un glisser cerclée de l'accent (tiers droit : liseré « en même temps ») ; boutons ⧉ et « + » en pastilles à côté du nom du jour ; pas de vue en liste ; **périodes particulières** : barre en contrôle segmenté (nom en gras, jour et dates en petit ; périodes terminées pâlies, montrées par le bouton « Terminées (n) »), activité d'une période au liseré pointillé de l'accent (nom de la période en bas à droite dans La semaine), activités de l'année en fond pâle et pointillé sous une période, étiquette pleine de l'accent dans le calendrier ; **lot 6** : sous la grille, une bande de pastilles (matière, couleur, durée ; écart aux horaires officiels seulement à la demande, vert si juste, orangé sinon) avec les boutons « Horaires officiels » et « Total » en tête ; lieu et intervenant en petit bleu sur les grandes cartes ; badge « A/B » discret de l'accent ; impression A4 paysage sur le même axe, cartes teintées, pictogrammes en tuiles pour l'affichage de classe ; fin d'activité annoncée par une **lueur fixe** de la barre et de la carte « En ce moment » (pas d'animation continue) | `preparer/edt-grille.js`, `preparer/edt-grille.css`, `preparer/edt-horaires.js`, `preparer/edt-impression.js` |
| **Le jour, dans Préparer** (11 novembre 2026 ; le widget « Journée » a sa propre ligne depuis le 25 décembre 2026) | **les mêmes cartes que la grille** : fond teinté de la matière (12 %), liseré gauche plein de sa couleur (pointillé : en même temps), petite tuile d'icône, horaire « 9 h 00 – 9 h 40 » en gris à côté du titre ; pauses en **bandes rayées** de l'accent ; activité ouverte dans le panneau **entourée de l'accent** ; description en gris sous le titre, champs « Séance du jour » et « Matériel » en verre léger teinté, « Documents joints » en pastilles ; pictogrammes dessinés, aucun émoji | `journee/journee.css`, `preparer/preparer.css` |
| **Le widget « Journée »** (25 décembre 2026) | **une demi-journée en grand**, l'autre sur une ligne. Heure à gauche, cellule teintée de la matière (sans liseré), tuile, titre, durée en gris ; ce qui est fini pâlit et maigrit, l'activité en cours est entourée de l'accent (3 px) avec son étape, l'heure qu'il est en pastille rouge. **Une seule mesure** (`--taille-journee`) règle tout : la plus grande où rien ne défile ; titres de 21 à 37 px à un niveau, jamais de texte sous 13 px. Une colonne par niveau ; trait plein au bas d'une cellule : l'enseignant est avec ce niveau. **Bandeau** : la même chose couchée, une ligne par niveau, une activité finie ou une pause réduite à sa case ou à son dessin. Toucher une activité la déplie sur place (au-dessus du bandeau, en verre dense) : étapes, matériel, quatre boutons de statut à la couleur du bilan, celui qui est donné est plein | `journee/journee-affichee.css`, `journee/bandeau-journee.css` |
| **Grille d'outils** | façon iPad : grande tuile, nom dessous, description dans l'infobulle seulement ; tuiles qui apparaissent l'une après l'autre | `outils/outils.js`, `coeur/icones-outils.js` |
| **Dock des tableaux** | palette en **verre** (`--vr-verre`, flou, arête claire), **tuiles mates** (pas de reflet ni de grossissement) ; contour sombre et point sous l'outil allumé ; petite languette de verre (poignée bleue quand un outil est allumé) ; **épinglé, il survole le tableau** sans réduire sa zone utile (11 novembre 2026) ; chaque tableau a **son** dock (lignages : Surligneur, Règle, Remplir, Gomme ; Numération : Faire un paquet, Casser ; Géométrie : Crayon, Gomme, Règle, Équerre, Compas, Figures, zoom) avec une **palette au-dessus de l'outil pris** (style commun `.menuDuDock`) ; sélectionner se fait sans outil | `tableaux/dock.css`, `tableaux/outils-lignes.*` |
| **Menu « Séances »** | même menu natif (`popover`) dans les Rituels et chaque Tableau, **dans la barre de menus** à la suite des onglets, suivi de l'**enregistrement** et de l'**écrou** (choix des onglets) ; dans le menu : ouvrir, modifier, supprimer | `rituels/seances.js`, `tableaux/pages-enregistrees.js` |
| **↶ ↷ et corbeille des tableaux** | trois boutons ronds (2,15 rem), **seuls** au bout de la ligne d'options de chaque tableau, en haut à droite (`#tableauPageDroite`) : même place sur chaque tableau, jamais à la ligne ; l'enregistrement et l'écrou sont dans la barre de menus (11 novembre 2026) ; ↶ ↷ grisés quand il n'y a rien à annuler ou rétablir ; **corbeille rouge** (#c62828, fond rosé au survol) qui supprime tout sans confirmation. Plus aucun bouton texte « Tout effacer », « Vider » ou « ↺ 0 ». Préparer a les mêmes ↶ ↷ ronds (5.2.18) | `tableaux/historique.*` |
| **Panneau « Comment je fais ? »** (rituel de calcul, 14 décembre 2026) | bouton `.btn.grand.actionPrincipale` près de l'objectif ; panneau **papier opaque** (`--rf-papier`, rayon `--rf-r-xl`) sur un voile clair **sans flou** (mode léger compris), par-dessus les cartes seulement ; textes en grand pour le fond de la classe (phrase à dire 2 rem, calculs 2,3 rem) ; bandeau « Je regarde » orangé doux (`--rf-reduire`), phrase sur `--soft`, mots-clés en `--accent` ; jetons des boîtes de 10 : départ `--rf-fermer`, ajout `--rf-sel`, retrait hachuré ; résultat sur fond `--ok` ; « Attention » en `--rf-danger` | `rituels/procedure-panneau.js`, `rituels/rituels.css` |

## 5. Navigation et barre de menus (refonte du 4 novembre 2026, version 4.18 ; barre de menus du 11 novembre 2026)

- **Navigation : un dock de verre, à droite** (`coeur/navigation.js`, `.css` ; 11 novembre 2026, d'après le Dock du
  Mac) : capsule de verre centrée en hauteur. **Ordre du 14 novembre 2026** (demande : reprendre en partie le
  principe du Dock de macOS) : **Accueil · Rituels · Tableaux** (fixes) / **Explorer** (fixe), **les deux derniers
  ouverts** (jusqu'au 20 novembre 2026 ; depuis : **les applis ouvertes**, jusqu'à « Quitter », un point quand elles attendent derrière) / **les épinglés** (Élèves, Préparer, Résultats au départ : un groupe, comme Accueil · Rituels · Tableaux ;
  filet du 20 novembre 2026) / dans l'application Windows le lecteur audio réduit à ses commandes, ailleurs
  (version web, remplaçant) **Plein écran à la place du lecteur**, et **Réglages**. Trois filets.
  - **derniers ouverts et épinglés** (`coeur/lanceur.js`) : un outil, une appli ou une fonction (Élèves, Préparer,
    Résultats, grille des Outils). Un nouvel ouvert **remplace le plus ancien des deux, l'autre ne bouge pas** (les tuiles
    ne sautent pas sous la souris) ; un épinglé n'occupe jamais une place de dernier ouvert. **Épingler ou retirer** :
    clic droit (ou touche Menu) sur une tuile du dock ou d'Explorer, petit menu de verre « Garder dans le dock » /
    « Retirer du dock ». Épinglés par défaut : **Élèves, Préparer, Résultats** (`prefs.dock.epingles`, avec la classe) ;
    derniers ouverts : ce poste. Tout ce qui se retire se retrouve dans **Explorer** (onglets Fonctions, Outils, Applis),
    où une petite épingle marque ce qui est gardé ; les raccourcis (E, S, T, O) ouvrent toujours la fonction ;
  - **beaucoup de tuiles sur un petit écran** : le dock ne déborde pas, ses tuiles rétrécissent (`body.navDense`) ;
  - **tuiles illustrées** (§ 6.2 : une icône dessinée par rubrique, fonds et silhouettes différents), qui grossissent
    un peu au survol ; **nom au survol** ou au clavier (`data-nom`), dans une bulle de verre à gauche de la tuile ;
  - écran affiché : **plaque de verre clair** derrière la tuile et **point** au bord du dock ; fenêtre ouverte (Outils,
    Élèves…) : le point seul ;
  - **visible** sur l'Accueil, Préparer et Résultats ; **replié** pendant Tableaux, Rituels, documents, sites,
    consignes en grand : une languette « Menu » au bord droit le fait revenir **par-dessus** la page (le tableau n'est
    ni redessiné ni redimensionné) ; pas d'ouverture au survol pendant un tracé ; fermeture 600 ms après la sortie ;
  - **épingle** : le garde visible partout (préférence **de ce poste**, `localStorage` `glacis-nav-epinglee`) ;
  - **épinglé, chaque tuile porte son nom dessous** (`body.navNoms`, 12 px au moins, verre `--vr-verre-fort`, largeur
    réservée `--rf-nav` portée à 84 px au moins) : un collègue ou un remplaçant n'a pas à mémoriser les couleurs ;
    l'étiquette de survol ne montre alors que la touche. Si le dock ne tient plus en hauteur, il garde ses tuiles seules ;
  - l'ancienne zone d'illustration du thème a disparu : le thème vit sur le fond d'écran (§ 1.5).
- **Barre de menus** (`coeur/acces-rapides.js`, `.css` ; demandes du 11 novembre 2026, d'après la barre de menus
  du Mac) : **fine** (`--bm-h`, 1,85 rem, au moins 30 px) et **transparente**, toujours visible, le texte posé sur le
  fond d'écran du thème. Elle remplace les languettes « Accès rapides » (poignée, survol, heure épinglée), supprimées.
  - **à gauche** : « Glacis » et le nom de l'écran ; pendant les **Tableaux**, les **Rituels**, **Préparer** et les
    **Résultats** (ces deux derniers depuis le 12 novembre 2026, lot C de l'audit), leurs **onglets** (icône + nom, sans
    piste ; l'onglet affiché en **capsule de verre**), puis, selon l'écran, le menu « Séances », l'**enregistrement**, le
    classeur **Excel** des résultats et l'écrou du choix des onglets. Quand la place manque, les noms se raccourcissent
    (« Journée », « Écriture », « Plan », « École ») ; l'écran lui-même commence par sa ligne d'options ;
  - **à droite** : la pastille « en ce moment → ensuite » (capsule de verre), puis les **accès rapides en icônes**, en
    groupes séparés par un filet : le **projecteur** (lampe torche), à part ; **ce qu'on ouvre** (documents, sites) ; **ce
    qui renseigne** (rappels, présents, cantine : icône + nombre) ; enfin la **date courte** (« Jeu. 5 nov. », la date
    entière dans l'infobulle) et l'**heure**. En **mode TBI**, le projecteur quitte la barre (capsule du bas ou dock) ;
  - **icônes à l'encre et au lavis** (30 décembre 2026) : trait de la couleur du thème (`--bm-encre` : l'accent, ou le blanc sur un
    fond sombre) et voile de la même encre dans leurs surfaces (§ 6.1), comme l'enregistrement et l'impression à gauche.
    **La couleur vive est réservée aux signaux** : cloche jaune (note du jour) ou rouge clignotante (alarme), point
    orange (appel à valider), projecteur allumé en bleu de sélection ;
  - **noms courts** des onglets des Tableaux (Blanc, Lignages…) ; quand la place manque, la barre se resserre par paliers :
    noms courts des rituels et pastille réduite (`.barreResserree`), puis seul l'onglet affiché garde son nom (`.barreTresResserree`), puis la pastille et la date s'effacent (`.barreEtroite`, tablette ou fenêtre étroite) ;
  - sous la barre, la **ligne d'options** de l'écran ; sur les Tableaux, il n'y reste à droite que **↶ ↷ et la corbeille**
    (`#tableauPageDroite`) ;
  - plein écran de travail (`body.focus`) : la barre disparaît, il ne reste que l'heure, en languette ; thème importé :
    teinte légère de la couleur d'en-tête, pastilles colorées du thème conservées sur les icônes ; texte clair et voile
    selon le fond (§ 1.5) ;
  - **cibles** (12 novembre 2026) : la barre reste fine, mais chaque accès rapide fait **2,2 rem de large** (44 px en
    1080p) et sa zone cliquable (pseudo-élément `::before`) part du **bord haut de l'écran** et descend à 2,2 rem ; les
    onglets et « Séances » répondent sur toute la hauteur de la barre. Nom de l'écran en `--rf-texte` (7,9 : 1).
- **Éléments secondaires** (sites…) : un simple pictogramme qui n'apparaît que s'il y a du contenu.
- **Préparer et Résultats** (audit du 11 novembre 2026, lot A) : leur cadre commence à droite de la tête du robot de l'assistant
  (`left:4.3rem`, `accompagnement/assistant.css`), qui ne masque plus de libellé ; outils de Préparer en `.4rem .6rem` pour tenir sur
  une ligne. Nom au survol de la navigation suivi de la touche du raccourci (« Préparer · E »).
- **↶ ↷ de Préparer** : les deux boutons ronds des Tableaux (`.historiqueDuTableau`, `.boutonHistoriqueDuTableau`), sans corbeille ; infobulle « Annuler : … » /
  « Rétablir : … ». Trait « maintenant » de la grille horaire **sous** les activités (il ne barre plus leur titre).
- **Aide des raccourcis** (Réglages › Aide et raccourcis) : grille touche / action, deux paires par ligne, touches en `kbd`.
  Les douze touches modifiables sont des boutons (`.reglagesTouche`) : survol et focus entourés de bleu (`--rf-sel`), touche
  changée soulignée de bleu, touche en attente « … » qui pulse doucement ; puis « Touches fixes » sous un intertitre.
- **Anneau de focus unique** (12 novembre 2026, `styles/verre.css`) : `3px solid var(--rf-sel)` pour tout ce qui se clique
  (boutons, onglets, liens, pastilles) ; chaque composant ne règle que son décalage (`outline-offset`). Les champs de
  saisie gardent leur propre marque.
- **Étiquette de survol** (`coeur/etiquettes.js`) : tout bouton sans texte visible montre son nom (`title`, sinon
  `aria-label`) dans une étiquette de verre dense, après 350 ms au survol, tout de suite au clavier. Un bouton-pictogramme
  doit donc toujours avoir un `title` ou un `aria-label` court et clair.
- **Activités passées de l'Accueil** : titre en `--rf-texte2` sur un fond pâli, sans transparence (plus de 4,5 : 1).

## 6. Icônes

### 6.1 Pictogrammes d'interface — `coeur/icones.js` (source unique)

- Objet `IC` (143 noms au 6 novembre 2026, dont des alias historiques conservés pour les données enregistrées :
  `maison`, `rituel`, `tableau`, `eleves`, `ecran` = `pleinEcran`, `crayonEdit` = `crayon`…).
- **Grille 24 × 24, trait seul** `currentColor`, épaisseur **1,8**, extrémités et jonctions **arrondies** ; mêmes tracés
  dans les onglets, les outils et les fenêtres.
- **Lavis** (30 décembre 2026) : une surface de classe `lavis` reste vide dans un bouton ordinaire ; un voile de la couleur du trait la
  teinte (16 %) là où l'icône est seule et doit se voir de loin : barre du haut, capsule du mode TBI, tuiles mates du dock
  (`styles/base.css`). Un seul tracé pour toutes les places. Le **feutre** (`stylo`, pointe ronde et son trait) veut dire
  écrire à l'encre, la **lampe torche** (`projecteur`) éclairer une partie de l'écran : mêmes dessins partout.
- Utilisation : `svg(nom)` dans un bouton (pictogramme décoratif, `aria-hidden` ; le nom accessible est celui du
  bouton) ; `icone(nom)` signale une seule fois un nom inconnu dans la console et ne dessine rien.
- **Ajouter** une icône : uniquement dans `IC`, dessinée sur la même grille ; vérifier qu'elle ne ressemble à aucune
  autre (le minuteur est un minuteur de classe carré à disque, le chronomètre est rond). `DOCK_ICONES` et `ONG_IC` ne
  font que **choisir** des noms d'`IC`.
- **Un seul dessin par sens** : deux noms pour un même dessin deviennent un alias (`ANCIENS_NOMS`, dans `icones.js`), gardé
  parce que des données enregistrées citent l'ancien nom (un site, un créneau) ; dans le code, écrire le nom du dessin.
- **Pas d'emoji dans les commandes**, ni dans un titre, une aide ou un rappel : `svg("cloche")`, `svg("epingle")`,
  `svg("balai")`… Un `<option>` et un texte d'attente (`placeholder`) ne peuvent pas contenir de dessin : ils restent
  écrits, sans emoji. Exceptions : symboles qui font partie du contenu montré aux élèves (opérations, droite graduée,
  problèmes, consignes d'une fiche) et emojis choisis par l'enseignant (modèle de notation « Visages »).

### 6.2 Icônes illustrées : une seule gamme — `coeur/icones-gamme.js`, `coeur/icones-illustrees.js`

Gamme validée le **29 décembre 2026**. Constat : chaque icône avait son fond et sa manière ; prises ensemble, elles ne
disaient pas « Glacis ». Elles reprennent maintenant l'icône du logiciel : une feuille Seyès, un trait d'encre.

- **Ce qui est commun**, écrit une seule fois dans `icones-gamme.js` : la **page de cahier** (papier crème, réglure bleue,
  marge rouge, reflet en biais), le **trait d'encre** `#2f4fa8` de 2,5 sur une grille de **64**, bouts et angles ronds, et
  **cinq crayons** (corail, miel, sauge, ciel, lilas) avec le papier. La tuile garde son arrondi (≈ 23 %) et son ombre
  (`styles/design-fenetres.css` › `.outIllu`). Les lignes fines du cahier s'effacent sur une petite tuile (dock, titre, liste).
- **La forme dit la famille** :

| Famille | Forme | Où |
|---|---|---|
| Outils, Réglages, Plein écran | page de cahier | `ICONES_ILLUSTREES`, et chaque outil qui déclare la sienne |
| Essentielles : Rituels, Tableaux, Élèves, Atelier, Préparer, Résultats, Documents | page de cahier **avec un dos**, d'une couleur propre à chacune (`dos`) | `ICONES_ILLUSTREES` |
| Accueil et Explorer | deux **repères**, sur fond clair (`fond`) : les widgets dans un cadre, la mosaïque | `ICONES_ILLUSTREES` |
| Applis (Échecs, La dizaine cachée, Labo des signes, Les sons) | **couverture** colorée, réglure et marge blanches | `atelier-applis/<appli>/icone.svg` |
| Métiers des élèves | **gommette ronde** pastel à bord blanc, réservée à eux | `eleves/metiers-images.js` |

- **Ce qui change** d'une icône à l'autre : son **objet**, un seul, assez gros pour se lire à 28 px. Deux icônes n'ont
  jamais la même silhouette. L'objet dit ce que fait la fonction : Conversion montre une règle, une masse et un bécher ;
  Comparer, « 7 > 4 » ; la Table de multiplication, une grille avec un « × ». Le crayon n'est que dans Préparer.
- Le **calendrier** montre le jour du mois. Le dégradé du cadre de l'Accueil est écrit dans `index.html`, une seule fois,
  car l'icône est posée plusieurs fois dans la page.
- La même tuile sert partout : dock de navigation, grille des Outils, Explorer, et **en petit devant le titre** de la
  fenêtre qu'elle ouvre, Explorer compris.
- **Ajouter** une icône : une entrée `{dessin}` dans `ICONES_ILLUSTREES` (ou `declarerIconesIllustrees` dans le module de
  l'outil), écrite avec les aides de la gamme (`traitDEncre`, `formeCernee`, `disqueCerne`…) ; la page et le reflet sont
  posés par `tuileIllustree`. La comparer aux autres à 104, 46 et 28 px. `tests/logique/gamme-des-icones.test.js` refuse
  une couleur hors de la gamme, deux dessins pareils, deux dos de la même couleur, une encre peu lisible (rapport d'au
  moins 3 sur le pastel d'une gommette).
- Les **tuiles mates** du dock des Tableaux (pictogramme blanc d'`IC` sur une couleur) restent dans `coeur/icones-outils.js` (`DOCK_ICONES`, `tuileOutil`) : ce sont des commandes, pas des applications.
  Numération : « Faire un paquet » vert, « Casser » orange, « Colorier » rose framboise (`#d1497b`, pinceau ; sa palette
  de 8 pastilles et « D'origine » au-dessus de l'outil, comme celle du paquet).
- **Refusés** : rendus 3D « synthétiques » et images de synthèse dans une appli diffusée. Les
  icônes sont donc dessinées en SVG dans le code : nettes à toute taille, sans poids ni droit d'image.

### 6.3 Pictogrammes des matières : `journee/dessins-des-matieres.js`

Validés avec la gamme le **29 décembre 2026**. Un dessin par matière, par domaine et par sous-domaine des programmes, de la
maternelle au CM2, au **trait** comme ceux du § 6.1 (grille 24, `currentColor` ; une petite surface pleine porte
`fill="currentColor"`).

- **Automatique d'abord** : l'intitulé du créneau donne le dessin le plus précis (« Dictée », « La monnaie », « Le temps ») ;
  la matière seule donne le sien ; un intitulé inconnu donne l'étoile. Rien n'est à choisir d'ordinaire.
- **Un choix à la main reste**, même si le titre change : palette ouverte par le pictogramme du panneau d'une activité.
- **La tuile** (`journee/tuile-de-matiere.css`) garde la couleur de la matière, comme une page de cahier : marge blanche à
  gauche et reflet en biais (10 % de blanc, pas plus : au-delà, le dessin perd son contraste) ; des lignes sur les plus
  grandes (à partir de 54 px) ; **rien d'autre que la couleur sous 28 px**, ni en projection contrastée, ni à l'impression.
- **Ajouter** un dessin : le tracé dans `dessins-des-matieres.js`, sa place et ses mots dans `arbre-des-matieres.js`, un
  intitulé exact dans `intitules-des-programmes.js`. `tests/logique/edt-matieres.test.js` refuse un nom sans dessin, un dessin
  sans usage, un intitulé qui change de matière.

### 6.4 Pièces et billets — `build/dessiner-monnaie.py`

- Dessins **en aplats** avec un contour sombre de 5 à 6 (sur 180 pour une pièce), comme dans un fichier de maths ; chiffres tracés de Glacis Lecture (Andika) gras.
- Pièces : cuivre (1 à 5 c), or (10 à 50 c) avec un filet ; 1 € à couronne dorée et cœur blanc, 2 € à couronne argentée et cœur doré ; un reflet blanc en haut à gauche.
- Billets : fond blanc à gauche, panneau de couleur au bord ondulé (gris 5, rouge 10, bleu 20, orange 50, vert 100, jaune 200, violet 500), deux bandes grises, petit rectangle bleu, grande valeur dans le panneau, petite valeur en bas à gauche, **monument inventé** en aplat sombre.
- Jamais de reproduction des pièces et billets officiels (ni drapeau, ni étoiles, ni signature, ni texte).

## 7. Mouvements — `coeur/animations.js`

- **Vues** : la nouvelle vue apparaît en fondu en glissant de 0,9 rem (320 ms, `Mouv.doux`).
- **Dock de navigation** : la tuile survolée grossit un peu (×1,13, léger ressort) et montre son nom ; replié, il glisse
  depuis le bord droit (translation horizontale seulement : il reste à la même hauteur d'un écran à l'autre).
- **Fenêtres** : elles **sortent de leur tuile** du dock de navigation et **y rentrent** à la fermeture ; ouverture
  « liquide » : échelle `.7/.62 → 1.035/.97 → .99/1.015 → 1` en ≈ 560 ms (`Mouv.ressort`, léger rebond).
- **Contrôles segmentés** : la pastille glisse d'un choix à l'autre (`Glis`).
- **Dialogues, menus, messages** : petit élan à l'arrivée. **Tuiles d'outils** : l'une après l'autre.
- **Paquets de dix** : Tableaux › Numération (`tableaux/manipulation.js` : « Faire un paquet », « Casser ») et outil
  Tableau de numération en mode Matériel (`outils/numeration.js` : « 10 font 1 », « 1 font 10 »). Les 10 éléments filent
  un à un (260 ms chacun, 20 à 22 ms d'écart, petit saut près du départ) à leur place exacte dans le dessin du rang
  supérieur (`Manip.places`, `Numeration.places`), puis il apparaît ; la casse fait l'inverse. Réglages et trajet
  communs dans `Mouv` (`apparier`, `trajet`, `filer`). Les copies qui filent (`.mnpG`, `.numerationCopieVolante`) sont fixes au-dessus de
  la page ; l'état est enregistré tout de suite.
  Quand le paquet garde les couleurs (20 novembre 2026), chaque élément file vers la place que lui donne l'ordre de
  lecture (`Manip.ordrePaquet`), celle où sa couleur restera ; à la casse, l'élément i sort de la place i.
- **Outils à manipuler** (`coeur/physique.js`, 17 novembre 2026) : un mouvement **dit quelque chose de mathématique**,
  jamais décoratif. Ressort amorti pour ce qui cherche son équilibre (fléau de la Balance des nombres : raideur 5,
  amortissement .3 ; poids en pendules : 6,5 et .18), tous menés par une seule boucle d'images. Gestes communs : **chute**
  (l'objet monte un peu au-dessus de sa place, tombe, s'écrase à 118 × 78 % et rebondit, 420 ms ; 560 ms s'il vient de
  loin) et **accueil** (la place ondule, 620 ms) ; **secousse de refus** (aller-retour horizontal amorti de 9 px, environ
  7 par seconde, 420 ms : boîte pleine, crochet plein) ; **aimantation** (l'objet rejoint sa place en la dépassant
  d'environ 15 %, 480 ms). Secousse et aimantation s'ajoutent à la transformation de l'objet. Rien en mode léger.
- **Tableau de numération, mode Matériel** (lot 2, 17 novembre 2026) : une **réserve** sous le tableau (cube, barre,
  plaque, gros cube, aux couleurs des colonnes, avec leur valeur) ; le bloc glissé **tombe à sa place** (chute avec
  rebond) et la colonne **l'accueille** ; pendant le geste, la colonne visée s'entoure de `--rf-sel`. **Refus** : un bloc
  lâché dans une colonne qui n'est pas la sienne secoue la colonne et dit pourquoi (message court) ; un bloc pris dans le
  tableau **revient à sa place** en s'y calant (aimantation). **Casse** : un bloc glissé dans la colonne juste à sa droite
  (barre → unités, plaque → dizaines, gros cube → centaines) joue « 1 font 10 » (le bloc, puis ses 10 blocs qui filent à
  leur place). **Retrait** : un bloc du tableau lâché hors du tableau rapetisse et disparaît ; rendu à la réserve, elle
  l'accueille. **10ᵉ bloc** d'une colonne (une seule fois) : la colonne s'encadre en `--rf-sel`, le bouton « 10 font 1 »
  se gonfle (puis reste en bleu plein tant que la colonne a 10 blocs ou plus) et la réserve écrit la proposition ; le
  groupement n'est jamais automatique. Pas de boucle : tout repose sur des animations qui s'arrêtent d'elles-mêmes.
- **Balance à plateaux et Monnaie** (lot 1 des outils « vivants », 17 novembre 2026). Balance : le fléau est un ressort
  amorti (raideur 5, amortissement .4 : il dépasse d'un quart environ et se pose en 3 s), l'aiguille est solidaire ; chaque
  plateau est un pendule amorti (6,5 ; .18) poussé par le fléau et un ressort vertical (13 ; .3) qui l'enfonce d'une dizaine
  de pixels au choc ; un objet lâché tombe de l'endroit où il a été lâché (au moins 70 unités du dessin), rebondit (×.42 à chaque
  contact) et le fléau ne le compte qu'à son premier contact ; plateau plein : secousse de refus. Rien n'est réécrit pendant le
  mouvement. Monnaie : chute avec rebond d'une pièce lâchée (`Physique.tomber`) ; **échange** : les 10 pièces ou billets filent
  un à un (260 ms, 22 ms d'écart, petit saut) jusqu'à leur place dans le nouveau billet (5 × 2), qui apparaît ensuite ; la casse
  fait l'inverse (le billet s'efface, 10 plus petits jaillissent de sa place, 20 ms d'écart) ; le total reste affiché et fixe,
  il ondule à la fin ; échange refusé : secousse des éléments de cette valeur. Les piles prêtes à l'échange sont entourées
  (fixe, rien ne clignote). Rien en mode léger.
- **Droite graduée et Tableau des nombres** (lot 3 des outils vivants, 17 novembre 2026) : le **pion** (coccinelle dessinée, pointe sur la graduation) suit le doigt le long de la droite puis **se cale** sur la graduation la plus proche en la dépassant un peu (`aimanter`) ; un **bond** (glisser d'une graduation à l'autre, ou deux clics) : aperçu pointillé avec sa valeur en direct, l'arc se dessine en 380 à 700 ms pendant que le pion **saute le long de l'arc** (même courbe que l'arc tracé, ralenti aux extrémités), puis se tasse à l'arrivée (118 × 78 %, 300 ms) ; **étiquette juste** : elle se cale (`aimanter`, la case ondule avec `accueillir` dans le Tableau), **fausse** : la graduation ou la case se secoue et l'étiquette revient à la réserve en ressort ; **une seule petite vague** quand tout est replacé (nombres de la droite : 9 px, 420 ms ; cases du tableau : ×1,09, en diagonale). **Croix** du Tableau : elle suit le doigt, voile en direct les cases qu'elle recouvre, se cale sur la case la plus proche ; un appui la soulève (légère montée de 0,5 rem) et fait apparaître les écarts −10, −1, +1, +10. Rien ne bouge en mode léger.
- **Sobriété** : les animations répondent à une action ; aucun effet décoratif continu. Seule exception : le point
  « En ce moment » qui pulse. Les alertes clignotantes (rappel rouge) restent, même en mode léger.
- **Accessibilité** : `Mouv.reduit()` est vrai avec `prefers-reduced-motion` **ou** en mode léger ; les mouvements sont
  alors coupés. En mode léger, `Element.prototype.animate` (remplacé par `coeur/mode-leger.js`) mène toute animation
  directement à son état final et signale sa fin, pour que le code qui l'attend continue.
- Pas de réfraction SVG (`backdrop-filter: url()`) : essayée, rendu instable, écartée.

## 8. Thèmes

- **Thème d'origine** (`themes/themes-de-base.js`) : **Glacis** seul depuis le 18 novembre 2026 (décision :
  les onze anciens thèmes de saison sont retirés). Fond du site vitrine : crème `#f7f4ec`, accent `#2f4fa8` (bleu de
  l'icône), bleu pâle `#e6edfb` / `#cfe3ff` ; clés de style `doux` (éclat de papier en haut à gauche, halo bleu en bas
  à droite, dégradé) et `seyes` (lignes de cahier très discrètes, effacées vers les bords), utilisables aussi par les
  thèmes importés (gardées à l'import depuis le 20 novembre 2026). Un poste qui avait choisi un ancien thème passe sur Glacis. Le thème se **choisit à la main** (le thème tournant selon le mois a été abandonné en
  octobre 2026 ; l'ancien réglage « selon le mois » est figé à la lecture).
- **Thèmes importés** (`themes/themes-importes.js`, `themes/themes-dossier.js`) : collections `.json` rangées dans
  `Glacis/themes/`, avec **fond**, **scène** de l'accueil, **ornements** posés sur des zones, **style** (papier,
  puces, titre…) et masques. **Créer un thème : [`THEMES.md`](THEMES.md)** (20 novembre 2026) : zones encore visibles
  (fond, accueil `start`, coins des cartes `now` / `next` / `frise`, fond de l'Accueil `journee`) et zones à ne plus
  utiliser (`top`, `sep`, `bas`, `date`, `nowIc`, `nextIc`, bandeau, colonne), personnalité, lisibilité, robustesse,
  droits, contrôle automatique `build/verifier-theme.py`. **Thèmes livrés avec Glacis** (depuis le 20 novembre 2026) : proposés
  dans « Thèmes de Glacis » à côté de Glacis, masquables, construits depuis `themes/*.py` (`pack_integre`) ; **aucun livré depuis le 13 décembre 2026** (les cinq
  thèmes à l'aquarelle et leurs textures ont été retirés : `docs/THEMES.md` § 2 bis et § 7 bis).
- Un nouvel élément suit le style de ses voisins **y compris les styles de thème** (ex. pastilles colorées) : vérifier
  l'harmonie avec un **thème importé décoré**, pas seulement avec Glacis.
- Depuis le 11 novembre 2026, chaque thème d'origine a son **fond d'écran** (§ 1.5) ; l'ancienne zone d'illustration de la navigation a disparu.
- **Thèmes importés, à reprendre** : leur couleur de barre teinte légèrement le dock et la barre de menus ; texte de la
  barre clair et voile selon leur fond (§ 1.5). Depuis le 20 novembre 2026 ([`THEMES.md`](THEMES.md) § 9) : chaque copie d'un
  dessin a ses propres identifiants (`isolerLesIdentifiants`, `themes/identifiants-dessins.js`) ; à l'impression, ni fond ni décor ; en projection contrastée, aucun
  ornement sur les cartes ; en mode léger et mouvement réduit, scènes fixes ; zones sans effet signalées à l'import.

## 9. Modes d'affichage

| Mode | Déclencheur | Effet attendu |
|---|---|---|
| **Mode léger** (`body.leger`) | Réglages › Apparence › Affichage, par poste (`glacis-leger`) ; proposé une fois si ≤ 4 cœurs ou ≤ 4 Go | aucun flou ni reflet, fenêtres et verres `--vr-*` opaques, ombres simplifiées, aucune animation ni transition ; clignotements d'alerte conservés |
| **Projection contrastée** (`body.projectionContrastee`) | Réglages › Apparence › Affichage | thème conservé, fonds et repères plus francs, verre à 94 %, cartes et cadres opaques |
| **Mouvement réduit** | réglage du système | animations coupées |
| **Réduire la transparence** | réglage du système | verre à 96 %, verres `--vr-*` opaques, sans flou |
| **Application Windows** (`html.bureau`) | `AppliBureau.actif` | bouton « Plein écran » masqué (touche F conservée), fenêtre agrandie |
| **Édition Remplaçant** | `EDITION === "remplacant"` | boutons masqués (appel, cantine, Préparer…) : vérifier qu'il ne reste ni filet en double ni trou |

## 10. Contraintes permanentes

- **Crédit** « Conçu par Franck VARAULT » et mention de droits (accueil, Réglages › À propos) : toujours visibles.
  « À propos » ne mentionne plus l’aide de l’IA (décision du 15 novembre 2026 : seulement la page de présentation du dépôt public), sans nom
  de fournisseur ou de modèle ni signature de co-écriture d’assistant (décision du 7 novembre 2026).
- **Laïcité** : aucun symbole religieux (thèmes de fêtes compris). **Droits d'auteur** : jamais de personnage protégé,
  de logo ou d'œuvre reproduits, même « dans le style de ».
- **Images** : pictogrammes dessinés en SVG ; illustrations sous licence libre documentée dans `vendor/LICENCES.md`
  (la branche 5.0.3 ajoute OpenMoji, CC BY-SA 4.0) ; aucune image obtenue hors du projet dans les thèmes livrés.
- **Données d'élèves** : aucune capture d'écran avec de vrais prénoms dans le dépôt ni dans une maquette partagée.

## 11. Méthode et contrôles avant livraison

1. Regarder l'existant **à 1920 × 1080 et à 1366 × 768** (captures).
2. Changement d'apparence important : **maquette d'abord** (un écran et un bandeau) sur une branche à part, sans
   toucher à la version officielle ; livrer le HTML et une planche d'aperçu avec un résumé court des choix.
3. Itérer selon les retours en classe, puis étendre à toute l'appli.
4. Avant chaque livraison : suite de tests complète, **aucune erreur JavaScript**, un **thème décoré** (ex. Automne,
   Carnaval) et un **thème importé**, la **lisibilité sur le fond d'écran** (texte de la barre de menus, cartes), le **mode léger**, la **projection contrastée**, l'**édition Remplaçant**, le **contraste** et le **focus
   clavier** visibles.
5. Publier seulement après validation (voir Publication).

## 12. Le skill `design-glacis` (ancien `design-applis-classe`)

Principaux changements depuis la version 4.2 :

| Avant | Depuis | Aujourd'hui |
|---|---|---|
| 24 hauteurs de bouton, 19 allures de champ, cases à cocher du navigateur dans Préparer, émojis dans les commandes, onglets de Préparer et de Résultats dans l'écran | essai 5.2.20 | **composants communs** : trois hauteurs, un champ, une pastille, un sélecteur segmenté, pictogrammes dessinés, onglets dans la barre de menus, plancher de 13 px (§ 13) |
| verre des fenêtres : papier à 50 %, puis à 18 % (`blur(14px) saturate(1.2) brightness(1.02)`, version 4.9) | essai 5.2.19 | **verre dense** commun avec l'assistant : papier à **86 %**, `--vr-flou` (§ 1.4) |
| cibles de la barre de menus : au moins 26 px | essai 5.2.19 | dessin inchangé, **zone cliquable** de 2,2 rem jusqu'au bord haut de l'écran (§ 5) |
| boutons de fenêtre variables ; nom des tuiles au survol seulement ; plusieurs anneaux de focus | essai 5.2.19 | deux gabarits et action à gauche du titre (§ 4) ; nom sous les tuiles du dock épinglé (§ 5) ; anneau de focus unique et étiquettes de survol (§ 5) |
| barre de droite en verre teinté du thème, écran affiché en pastille blanche, fenêtre ouverte en anneau | 4.18 | **dock de verre** à tuiles colorées, plaque claire et point (§ 5) |
| bandeau de la date avec flèche en onglet, puis languettes « Accès rapides » | 4.18, puis 5.2.16 | **barre de menus** fine et transparente (§ 5) |
| barre d'état du bas en pilule de verre | 5.2.9 | pastille « en ce moment → ensuite » dans la barre de menus (§ 3) |
| zone d'illustration du thème dans la barre latérale | essai 5.2.17 | **fond d'écran du thème** (§ 1.5) |
| fond uni, cartes opaques | essai 5.2.17 | cartes de l'Accueil en verre dépoli, cadres d'écran translucides sans flou (§ 1.5, § 4) |
| boutons des fenêtres vert + rouge | 4.6 | vrai pour les fenêtres ordinaires ; fenêtres minimales : **jaune** réduire + rouge fermer (§ 4) |
| implémentation de référence 4.2 | 5.0.2 | le code de la branche `essai` (puis `main`) |

## 13. Composants communs (lot C de l'audit, 12 novembre 2026) — `styles/composants.css`

**En bref.** Une feuille d'écran ne donne plus de taille à un bouton ni à un champ : elle hérite du composant commun.
`styles/composants.css` est chargée après les feuilles des écrans ; pour un contexte particulier, on ajoute son nom à
l'une des listes de cette feuille (compacte, grande), on ne réécrit pas une taille ailleurs.

| Composant | Règle |
|---|---|
| **Bouton d'en-tête des fenêtres** (`.panneauEntete button`, lot P des dettes, 20 décembre 2026) | dessiné **une seule fois**, en tête de `styles/composants.css` (§ 0) : carré arrondi `--rf-r-rond` de 2,3 × 2,1 rem sur `--teinte2`, pictogramme `--accent`, au moins 32 px ; dans une fenêtre de verre, verre blanc à 45 % et liseré. Les pastilles fermer, agrandir et réduire et le rouage « Choisir les outils » gardent leurs teintes de survol dans leurs feuilles (`styles/design-fenetres.css`, `coeur/fenetres.css`, `styles/design.css`), faute de variable de charte pour ces teintes |
| **Bouton à texte** (`.btn`) | **courant : 44 px**, texte `--rf-t-3` ; **compact : 36 px**, texte `--rf-t-2` (`.btn.mini`, bandeaux d'options, barres fines d'un outil, listes) ; **grand : 56 px**, texte `--rf-t-4` (`.btn.grand` et l'action que l'on touche **au tableau, devant la classe** : rituels, appel, cantine, minuteur, numération, droite graduée). Sur une bande sombre : `.btn.surSombre` (papier plein) ; un nom et son complément dessous : `.btn.enEtages`. **Éteint** (`disabled`) : estompé à 45 %, à sa place, règle commune de `styles/composants.css` ; ne pas en écrire une autre. Sur un écran de 1366 × 768 : au moins 36, 32 et 44 px |
| **Hors gabarit, voulu** (revu au § 14 : « Tirer au sort » entre dans le gabarit) | les gestes vedettes (« Tirer au sort », « Démarrer » du chronomètre, boutons de la carte « En ce moment »), les tuiles, le pavé du code, les flèches (`.nav`) et les liens (`.lien`) gardent leur dessin |
| **Champ** | 44 px, rayon `--rf-r-m`, contour 1 px `--rf-trait-fort`, fond blanc, texte `--rf-t-3` ; liste déroulante : chevron dessiné, dans une place réservée à droite (`--place-de-la-fleche`, posée par la règle commune : ne pas écrire de `padding` sur un `select`) ; **compact** (36 px, rayon `--rf-r-s`) dans une liste serrée ou un tableau ; **grand** à côté de grands boutons (numération) ; dans une fenêtre, le fond suit le verre (§ 1.4). Les champs d'élève (cases d'opération, tableau de numération) et les titres modifiables (minuteur, chronomètre) ne sont pas des champs de formulaire : classe `.champBrut` ou classes existantes |
| **Pastille** (case à cocher dans son étiquette) | la même dans les bandeaux, les fenêtres et Préparer : pilule blanche de 36 px, contour `--rf-trait-fort`, rond vide ; cochée : pleine `--accent`, texte blanc ; **désactivée** : jamais pleine, estompée, point gris si elle est cochée. Écrire `<label class="ck"><input type="checkbox"> nom</label>`. Exceptions gardées : cases « fait » de la journée (`.caseDeLigneFaite`), listes des notes, choix des outils (`.ligneOutil`), interrupteurs (`.boutonBascule`) |
| **Sélecteur segmenté** (`.boutonsSegmentes`, `.segmentsDeBoutons`, `.ongletsEnPiste`) | piste `--piste` en pilule, **44 px en tout** (36 px dans un bandeau d'options), choix en pastille blanche ombrée, **sans contour** ; la zone sensible de chaque choix va jusqu'au bord de la piste ; `.large` pour une série qui passe à la ligne |
| **Onglets d'un écran** | dans la **barre de menus** (§ 5) pour les Tableaux, les Rituels, Préparer et les Résultats : `ongletsDansLaBarre()` (`coeur/onglets.js`). Les Réglages gardent leur liste de rubriques à gauche (autre composant : une liste, pas des onglets) |
| **Pictogramme devant un nom** | `svg("nom", "ic icT")` : dessiné, de la couleur du texte ; **pas d'émoji dans une commande** (les émojis restent permis dans les contenus d'élève et les thèmes) ; un bouton sans texte prend aussi un pictogramme (`svg("fermer")`, `svg("crayonEdit")`, `svg("haut")`…), plus un symbole typographique (✕, ✎, ↑, lot D) |
| **Pièces jointes d'une activité** (lot D) | bouton pilule de verre au bout d'une activité du widget « Journée » (trombone + nombre) ; liste en verre dense, ouverte **au-dessous** du bouton, ou **au-dessus** faute de place ; chaque ligne : tuile (couleur de la séance pour une séance liée), nom, nature |
| **Petits textes** | jamais sous **13 px** : une taille inférieure à .92 rem s'écrit `max(X rem, 13px)` ; pour un texte nouveau, `--rf-t-1` ou `--rf-t-2` |
| **Bandeau d'options** | deux lignes au plus ; une liste longue se resserre (`max-width`), son choix reste lisible en l'ouvrant |

**Mot et phrase du jour (Accueil, 13 novembre 2026).** Mots de la phrase en boutons pilules arrondis (`--rf-r-m`) ; marque d'analyse = pastille
numérotée (compter, `--accent`) ou soulignement épais teinté avec le nom écrit sous le mot en minuscules (verbe : `--accent` ; sujet et
complément : teintes dérivées de l'accent par `oklch(from var(--accent) … h + 130 / + 250)`), légende courte en puces ; le mot du jour en cursive
Marelle sur Seyès (grande taille). Feuille `journee/widgets-francais.css` : aucune couleur ni rayon en dur.

**Garde de contrôle.** Stylelint (`build/plafonds-css.mjs`) compte, dans chaque feuille, les couleurs et les rayons
écrits « en dur » ; `build/plafonds.json` garde ces nombres, qui ne peuvent que **diminuer** (cliquet). `npm run
verifier:code` refuse une feuille qui en contient davantage ; une feuille nouvelle part de zéro. Après un nettoyage :
`npm run plafonds`. État au 12 novembre 2026 : 1 680 couleurs et 440 rayons en dur dans
51 feuilles.

## 14. Ergonomie commune : un canevas, des icônes qui parlent (harmonisation, 27 novembre 2026)

**En bref.** Maquette validée le 27 novembre 2026 (piste A) ; mise en œuvre en dix lots (H0 à H9, achevés le
29 novembre 2026 : § 14.14). Elle complète la direction « verre » (§ 1.5, § 5)
et les composants communs (§ 13) ; elle s'applique **partout** (Glacis, ses fenêtres, outils, rituels, tableaux,
Préparer, Résultats, Atelier, réglages, assistant, applis intégrées et canevas des applis, applis élèves et pages HTML
liées) et **à tous** (l'auteur et tout futur contributeur). Elle ne couvre ni les supports
imprimés des élèves ni le dessin des thèmes, qui gardent leurs propres règles.

### 14.1 Les treize articles

0. **Aucune fonction perdue** (27 novembre 2026). Harmoniser ne retire rien : chaque
   fonction d'aujourd'hui garde un chemin aussi court ou plus court. Chaque lot commence par l'**inventaire relevé dans le
   code** et sa **table de correspondance** (fonction, place aujourd'hui, place demain) ; le scénario `inventaire`
   (lot H0) actionne chaque fonction de la liste avant et après le lot et compare ; une fonction absente ou changée
   bloque la réunion. Une fonction ne s'enlève que sur décision explicite, écrite dans le message du commit.
1. **Un canevas, partout.** En-tête de toute fenêtre, outil ou appli : **à gauche** la tuile du dock et le nom (le titre
   centré disparaît) ; **au milieu** les modes en icônes (choix segmenté) ; **à droite** ↶ ↷ et la corbeille, puis ⚙
   et ?, puis les pastilles, fermer au bout. **↶ ↷ seulement là où l'annulation existe** : jamais un bouton sans effet
   (l'Atelier la reçoit au lot H6). Le contenu sur une feuille opaque (`--rf-papier`, rayon `--rf-r-l`) posée dans le verre.
2. **Une icône, un sens.** Pictogrammes de la seule bibliothèque `IC` (`coeur/icones.js`) et du **lexique** (§ 14.2) :
   un pictogramme n'a qu'un sens, un sens n'a qu'un pictogramme. Aucun émoji ni symbole typographique dans une commande.
3. **Le mot quand l'icône ne suffit pas.** Restent écrits : l'action principale, les valeurs (« CP », « ≤ 20 »,
   « Compléter à 10 »), les choix sans image évidente (« Lire », « Placer »), les noms d'écrans et les prénoms. Jamais de
   bouton écrit pour une action du lexique.
4. **On agit sur l'objet.** Une valeur se change là où elle s'affiche (toucher, glisser, pas-à-pas) ; pas de champ
   « de… pas… » au-dessus de l'objet qu'il règle, **sauf** à garder aussi l'ancien chemin dans le tiroir (article 0).
5. **Une seule action principale**, en bas au centre dans une capsule de verre, pleine de l'accent, icône et mot ; les
   autres actions en icônes à côté d'elle, celles d'un mode n'apparaissant qu'avec ce mode. **Sur les Tableaux, le dock
   tient lieu de capsule** : l'outil qui peut agir s'allume et dit son nom (ex. « Faire un paquet » avec 10 éléments
   choisis). **« Tirer au sort » entre dans le gabarit** ; restent hors gabarit, voulus : le grand affichage du
   chronomètre, la carte « En ce moment », le pavé du code, les tuiles (§ 13 mis à jour).
6. **Les réglages rares dans le tiroir.** ⚙ fait glisser un tiroir dans la fenêtre même (fermé par un clic à côté ou
   Échap) ; plus de fenêtre de réglages séparée pour un outil.
7. **L'aide se pose sur l'écran.** « ? » pose des bulles numérotées (miel) sur les commandes, une phrase chacune ; plus
   de phrase d'aide grise sous un outil. Chaque icône donne son nom et sa touche au survol, ou par un appui long au TBI.
8. **Les mêmes composants** : bouton-icône (36 px, cible 44 px ; états repos, survol, allumé, inactif, focus), action
   principale, choix segmenté, valeur touchable, pas-à-pas, pastille à allumer, curseur, capsule, tiroir, bulle,
   infobulle, pastilles de fenêtre : un modèle chacun dans `styles/composants.css` (**complété**, pas refait).
9. **Les mêmes valeurs** : variables `--rf-*` et `--vr-*` seulement ; couleurs et rayons en dur, `!important` et plans
   (`z-index`) **à la baisse à chaque lot** (cliquets), jusqu'à zéro.
10. **Lisible de loin, utilisable par tous** : texte jamais sous 13 px, cibles de 44 px, focus visible, contraste 4,5 : 1
    (**symboles des pastilles de fenêtre foncés**, fin du symbole blanc), clavier complet, mouvements vraisemblables et
    sobres par `coeur/physique.js` (rebonds de la monnaie et de la boîte de 10 adoucis), coupés en mode léger et avec
    « animations réduites ».
11. **L'identité Glacis** : crème, bleu d'encre, une seule couleur de sélection, Glacis Lecture, verre pour ce qui flotte,
    papier pour ce qu'on lit ; crédit « Conçu par Franck VARAULT » ; aucune mention de l'IA dans l'appli ; laïcité ;
    aucune voix de synthèse.
12. **Rien n'entre sans la charte** : un écran nouveau ou retouché passe la liste de contrôle (§ 14.3) ; une exception
    se décide explicitement et s'écrit dans le message du commit.

### 14.2 Le lexique (un sens par pictogramme)

| Pictogramme `IC` | Sens unique |
|---|---|
| `annuler`, `retablir` | annuler, rétablir |
| `corbeille` (rouge `#c62828`) | tout effacer |
| `de` | au hasard (nouvelle série, nouveau tirage, tirer au sort, cacher 5 nombres) |
| `oeil` / `cache` | montrer / cacher |
| `mystere` *(à ajouter, H0)* | nombre ou réponse mystère |
| `rouage` | réglages rares (tiroir) |
| `aide` | bulles d'aide sur l'écran |
| `imprimer`, `pdf` | imprimer, enregistrer en PDF |
| `coche` | fait, réussi, corrigé |
| `grille` | vue d'ensemble, plan |
| `cloche` | rappel, alarme |
| `presents` | l'appel du jour (`eleves` : la classe) |
| `stylo`, `projecteur` | écrire par-dessus l'écran, éclairer une partie de l'écran |
| `son`, `muet`, `micro`, `note` | son, son coupé, micro, musique |
| `trombone`, `lien` | document joint, compétence liée au programme |
| `balai` | recommencer à neuf (nouvelle classe) |
| `precedent`, `suivant` | précédent, suivant, décaler |
| `lectureMedia`, `pauseMedia` | démarrer, mettre en pause |
| `ajouter`, `moins` | ajouter, retirer (pas-à-pas) |
| `loupe` | **rechercher seulement** |
| `zoomPlus`, `zoomMoins` | agrandir, rapetisser, zoomer, dézoomer |
| `verrou` | figer, garder |
| `epingle` | garder visible, garder au dock |
| `dupliquer`, `importer` | dupliquer, importer un fichier |

Ajoutés à `IC` au lot H0 : `mystere`, `points`, `bonds` (modes de la Droite graduée), `lune` (après-midi),
`paliers` (trois marches : avec aide, en autonomie, approfondir) ; `nombres` existait déjà. Conséquences : l'œil ne veut jamais dire
« lire » ; l'onglet Problèmes quitte la loupe (`puzzle`).

Ajoutés au lot H2 : `drapeau`, `contenance` (Conversion), `bande` (Fractions) et `casesCachees` (Tableau des nombres) ; `deverrou` accompagne `verrou` (caler / lâcher le fléau).

### 14.3 Liste de contrôle (avant de réunir un écran)

1. **Inventaire avant/après : aucune fonction perdue** (scénario `inventaire` vert).
2. Commandes à leurs places (§ 14.1, articles 1 et 5).
3. Aucun bouton écrit pour une action du lexique ; aucun émoji ni symbole dans une commande.
4. Aucune phrase d'aide sous l'outil : bulles du « ? ».
5. Une seule action principale ; ↶ ↷ seulement s'ils annulent vraiment.
6. Réglages rares dans le tiroir ⚙.
7. Captures à 1920 et 1366 de large, sans débordement ; autre accent et thème importé ; mode léger ; projection contrastée.
8. Construction : cliquets des valeurs, des composants, des émojis, des pictogrammes et des observateurs verts.
9. Aucun `MutationObserver` : réagir à une accroche (`zone:redessinee`, `tableau:rendu`…) ou, pour regarder après un geste, à `ApresGeste`.
10. Un nouvel écran qui change de représentation d'une commande adapte le geste et le lecteur de l'inventaire, jamais la valeur attendue.

### 14.4 Décisions prises sur la maquette (27 novembre 2026)

Piste A (barre d'icônes) plutôt que B (palette au bord) ; ↶ ↷ seulement là où l'annulation existe, annulation ajoutée à
l'Atelier ; sur les Tableaux, le dock tient lieu de capsule ; pastilles à symbole foncé ; « Tirer au sort » dans le
gabarit ; titre des fenêtres à gauche avec sa tuile ; vieux PC et vidéoprojecteur mesurés en classe après le lot H1 ;
paliers en marches ; bilan des rituels en trois pastilles (corail, miel, sauge) avec leur nom au survol ; Préparer :
« Imprimer » propose la fiche, le corrigé ou les deux, l'œil montre le corrigé dans l'aperçu ; aucune fonction perdue.

### 14.5 Ce que le lot H0 a posé (27 novembre 2026)

| Pièce | Où | Règle |
|---|---|---|
| **Bouton-icône** `.boutonPictogramme` | `styles/composants.css` § 6 | 36 px dessinés, 44 px sensibles ; repos, survol (accent à 9 %), allumé (`.on` ou `aria-pressed`, papier et `--rf-sel`), inactif (35 %), focus ; `.danger` pour la corbeille ; dans un `.boutonsSegmentes`, un mode en icône ; toujours un `aria-label` |
| **Valeur touchable** `.valeur`, **pas-à-pas** `.pasApas` | § 7 | pilule tonale de l'accent ; `.pasApas` = deux `.boutonPictogramme` autour d'un `<b>` |
| **Capsule d'action** `.capsule` | § 8 | verre dense en bas au centre ; une `.btn.actionPrincipale` (icône et mot), le reste en `.boutonPictogramme`, filets `.filet` |
| **Tiroir de réglages** `.tiroirReglages` (`.ouvert`) | § 9 | glisse depuis la droite dans la fenêtre ; groupes nommés `.titreDeGroupe` ; sans mouvement si l'on réduit les animations |
| **Bulles d'aide** `.aideVoile`, `.bulleAide` (`.num`) | § 10 | bulle d'encre, numéro miel (`--rf-aide`) |
| **Couleurs-signaux** | `styles/charte.css` | `--rf-fermer`, `--rf-reduire`, `--rf-agrandir`, `--rf-aide`, `--rf-danger` (mêmes valeurs qu'avant) ; employées par les pastilles et la corbeille au lieu de couleurs écrites en dur (15 valeurs en dur de moins au total) |
| **Pastilles à symbole foncé** | `styles/design.css`, `coeur/fenetres.css`, `coeur/cadre-fenetre.css` | symbole `--rf-texte` sur corail, miel et sauge |
| **Cliquets** | `build/cliquets.py` | `emoji` (symboles et émojis sur une ligne qui fabrique une commande), `pictogramme` (dessin d'icône ou `IC.x =` hors de `coeur/icones.js`), `bouton` (forme de bouton hors de `styles/composants.css`) ; partis de l'état du 27 novembre (52, 14 et 36 modules), ils ne peuvent que baisser |
| **Inventaire des fonctions** | `tests/inventaire.py`, `docs/TESTS.md` § 1 nonies | article 0 de la charte |

### 14.6 Ce que le lot H1 a posé (27 novembre 2026) : les fenêtres

Gabarit d'en-tête généré par `Panneaux` (`coeur/panneaux.js`) : **tuile et nom à gauche**, puis les modes, puis à droite les
pastilles ; trois aides communes, appelées par la fenêtre qui en a besoin.

| Aide | Appel | Rôle |
|---|---|---|
| `Panneaux.modes(p, modes, actif, choisir)` | Élèves | les modes en icônes dans l'en-tête (le nom seulement sur le mode affiché) ; les identifiants `data-e` sont gardés |
| `Panneaux.capsule(p, …)` | Élèves | les actions de la fenêtre dans la capsule du bas |
| `Panneaux.tiroir(p, {nom, construire})` | Élèves (règles des groupes) | l'écrou ⚙ ouvre un tiroir dans la fenêtre ; Échap le ferme avant la fenêtre |
| `Panneaux.aide(p, bulles)` | Élèves, Appel | le « ? » pose une bulle numérotée par commande (`coeur/aide-bulles.js`, `AideBulles`) ; Échap les retire |

Appliqué à : **Élèves** (tirage, groupes, métiers ; les phrases d'aide deviennent des bulles ; les règles des groupes
passent de la fenêtre « Règles des groupes » au tiroir ⚙), **Appel** (phrase d'aide → bulles), **Explorer** (onglets en icônes
dans l'en-tête, nom sur l'onglet affiché ; ⚙ et « ? » en boutons-icônes ; la phrase du clic droit devient une bulle), **barre
des sites** (Recharger et fermer en boutons-icônes). Les segments de valeurs (taille des groupes, nombre de tirages) restent
des segments : les remplacer perdait la lecture d'un coup d'œil (article 0).

**Restent pour la suite** : les bulles « ? » des rubriques de Réglages, de Cantine et des
fenêtres de documents, et la **mesure sur le PC de la classe et au vidéoprojecteur**, qui reste à faire avant le lot H2.

### 14.7 Ce que le lot H2 a posé (27 novembre 2026) : les outils

**Fenêtres d'outils dans le gabarit.** Une fenêtre minimale (outil) qui appelle une aide de `Panneaux` reçoit la classe
`gabarit` : une vraie ligne d'en-tête remplace la poignée centrée (tuile et nom à gauche, modes, puis `Panneaux.commandes`
— corbeille, ↶ ↷ seulement si l'annulation existe —, l'écrou, le « ? », les pastilles réduire et fermer). Le contenu est sur
une feuille opaque (`--rf-papier`, `--rf-r-l`).

| Outil | Modes (en-tête) | Corbeille | Tiroir ⚙ | Sur l'objet | Capsule |
|---|---|---|---|---|---|
| Droite graduée | Nombres, Points, Bonds, Zoom, Pion, Étiquettes | tout effacer | début, pas, graduations, nombres écrits | début (valeur touchable), pas (pas-à-pas) | ‹ Nombre mystère › ; selon le mode : nombre du pion, cacher 5 nombres, dézoomer |
| Balance à plateaux | Masses, Égalités | vider les plateaux | — | Totaux, Masses des objets / Valeur du ? (bascules à l'œil, sous la balance) | — (les jetons sont l'action) |
| Tableau de numération | Chiffres, Matériel | vider | niveau, colonnes, décimales, classes, couleurs | cases, titres de colonnes, réserve, ± des colonnes | nombre, Placer, dé ; Chiffres : ligne + et − ; Matériel : en vrac, tout grouper |

| Fractions | — | — (la réserve se vide à la main) | forme, grille, dénominateurs | parts (clic), dénominateur (valeur touchable) | comparer, parts coloriées (pas-à-pas), bande/cercle |
| Tableau des nombres | — | couleurs | limite et début de la grille | rôle du clic (icônes) | — |
| Monnaie | — | vider le tapis | centimes, pièces et billets proposés | le tapis | rendre la monnaie, échanger, vérifier |
| Chrono, horloge, thermomètre, conversion, multiplication, calendrier | modes de l'outil | selon l'outil | réglages rares | valeur touchable | actions de l'outil |
| Minuteur (fenêtre, fenêtre flottante, widget de l'Accueil) | — | — (↶ : Recommencer, dans la capsule) | durées, ajustement fin, disque ou cadran 60 min, couleur, son ; refermé au démarrage | chiffres (taper la durée), part colorée du cadran | − 1 min, Démarrer / Pause, + 1 min, Recommencer |
| Boîtes de 10, Balance des nombres, Triangle, Réglettes | — | tout enlever | boîtes (pas-à-pas), forme, couleurs des jetons ; opérations (Triangle) ; boîte et voir (Réglettes) | les jetons, poids, nombres et réglettes eux-mêmes | Boîtes : montrer le nombre ; Balance : caler, écrire l'égalité ; Triangle : au hasard (action principale), rouler ×2, retourner, cacher ; Réglettes : escalier (principale), comparer, calculs, écrire |

**Les quatre outils à manipuler** partagent un seul gabarit dans `Manipuler` (`monterEnTete`, `bulles`, `acts`) : chaque
outil ne décrit que ses `actions()` (`id`, `icone`, `nom`, `title`, `prim`) et ses `options()` ; ↶ et la corbeille sont
dans la ligne d'en-tête, les options dans le tiroir ⚙, les actions dans la capsule et la bulle de chaque commande dans le
« ? ». Les anciennes barres (`.mpBarre`, `.mpOpts`, `.mpActs`, `.mpHisto`) n'existent plus.

Les phrases d'aide grises (sous la droite, sous les jetons, sous le tableau, dans la réserve) sont devenues des bulles du
« ? ». Inventaire (tous à l'identique, anciens chemins compris) : Droite 27 fonctions, Balance 14, Numération 39,
Boîtes de 10 17, Balance des nombres 12, Triangle 20, Réglettes 18 ; s'y ajoutent les chemins nouveaux (aide, réglages,
début touché et pas-à-pas de la droite), qui donnent le même état que les anciens.

### 14.8 Ce que le lot H3 a posé (28 novembre 2026) : les six rituels

**Commandes communes.** Calcul, Flash, Explorer un nombre (cartes et fleur), Lecture flash, Mot et phrase du jour et
Problèmes produisent leurs boutons avec `RitCommandes` (`html`, `imprimer`, `regler`, `texte` : module feuille, sans
observateur) : `.boutonPictogramme` au pictogramme du lexique (œil, verrou, précédent/suivant, dé, imprimer, PDF, grille, correction),
nom accessible et `aria-pressed` pour l'état. Le bouton principal est le seul plein (« Suivant », « Nouveau problème »).
Les observateurs de `rituels/commandes.js` et `rituels/pdf.js` n'existent plus : `pdf.js` écoute un clic délégué sur
`#vueRituels` (`.ritPdf`).

**Le « ? ».** Un bouton `#rituelAide` en haut à droite de la ligne d'options ; `bullesRituel(onglet, vue)` (`rituels/aide.js`)
donne une bulle au niveau, au palier et à chaque commande visible. Les phrases d'aide grises (Fleur, Lecture) sont devenues
des bulles. L'onglet Problèmes prend le puzzle, la loupe étant réservée à la recherche.

**Choix laissés ouverts.** Les commandes du bas ne sont pas posées dans une capsule de verre ; les réglages des rituels
gardent leur chevron « Replier » (pas de tiroir ⚙) ; le plan et le corrigé sont des icônes seules (nom dans l'infobulle).

### 14.9 Ce que le lot H4 a posé (28 novembre 2026) : Préparer et Résultats

**Barre de sortie commune.** Les neuf outils qui préparent une fiche (Modèles d'écriture, Graphisme, Conjugaison,
Horloges, Cartes, Compteurs, Plan de classe, Structure de l'école, Fiches de préparation) posent leurs commandes de sortie
avec `BarreSortie` (`documents/barre-sortie.js`, module feuille) : « Imprimer » reste le seul bouton écrit (pictogramme +
mot, plein) ; le corrigé forme un petit groupe d'icônes (repère, œil = case à cocher dans un `.boutonPictogramme`, imprimer, PDF) ;
le dé « Nouveau tirage » et le PDF sont des `.boutonPictogramme`. Le bouton PDF suit toujours son bouton « Imprimer ». L'observateur de
`documents/export-pdf.js` n'existe plus : un clic délégué sur `.pdfB[data-pdf-pour]` appelle `ExportPdf.enregistrer`. Le nom
proposé pour le fichier PDF est désormais celui de l'outil (« Horloges », « Plan de classe »…).

**Le « ? ».** Un bouton `#ppAide` (Préparer) et `#resultatsBoutonAide` (Résultats) dans la barre de menus, à droite de l'écrou ;
`bullesPreparer(outil, onglet)` (`preparer/aide.js`) et `bullesResultats(vue)` (`resultats/aide.js`) donnent une bulle à
chaque commande qui s'explique. Les phrases grises sous la barre des outils et sous l'aperçu sont devenues des bulles ; il ne
reste plus de ligne grise dans les sorties, seulement dans les réglages propres à un outil.

**Choix laissés ouverts.** Ma journée (onglets jour/semaine/type, emploi du temps, Word, Importer) garde son habillage, sauf
sa phrase grise ; les autres boutons écrits du Plan et de la Structure (image, étiquettes, fichier, ouvrir) sont conservés ;
Résultats n'a besoin que du « ? » (« Imprimer » y était déjà le bouton plein).

### 14.10 Ce que le lot H5 a posé (28 novembre 2026) : les Tableaux

**Actions du lexique en icônes.** Dans la ligne d'options, « Masquer » / « Montrer » (œil), « Mystère » (`mystere`), « Image ou
PDF » (`importer`), « Au hasard » (dé) et l'étape précédente des Opérations sont des `.boutonPictogramme` : le nom reste dans l'infobulle
et dans `aria-label`, les identifiants (`#acCache`, `#acMyst`, `#acImg`, `#poAl`, `#acPoP`) ne changent pas. `dockActionsHaut`
(`tableaux/actions.js`) dessine une action `{ic, nom}` en bouton-icône ; Masquer/Montrer porte `aria-pressed`.

**Le « ? ».** Un bouton `#boutonAideDuTableau` à côté de l'écrou ; `bullesTableau(type)` (`tableaux/aide.js`) pose une bulle sur chaque
commande du tableau affiché, sur ↶ ↷ avec la corbeille et sur la languette du dock. La phrase grise du bas de la Géométrie
(prendre, tourner, sélectionner, retirer un instrument) est devenue des bulles sur « Aimant », « Tourner » et « Retirer » ;
l'élément `.geoAide` n'existe plus.

**Bande numérique.** Quand le dock est épinglé, la bande se pose au-dessus de lui et les cases du tableau de numération se
resserrent d'autant ; le dock simplement ouvert (au survol) passe par-dessus, le temps de choisir.

**Plusieurs nombres dans la Numération** (24 décembre 2026). Une couleur dit à **quel nombre** appartient un élément, dizaines
et unités confondues ; les colonnes gardent leurs couleurs de rang dans leurs titres seulement. Couleurs proposées dans
l'ordre orange, violet, vert, rose, encre et jaune, en sautant celles des colonnes affichées. D'office, tous les
nombres partagent le **fond blanc** : leur couleur seule les distingue, et la ligne qu'on vise en glissant un élément se
marque. Séparés, un **couloir** par nombre, à sa hauteur dans le tableau : fond teinté, liseré plein à gauche, contour plus fort
pour le nombre qu'on règle ; légende (nombre
et collection en mots) à droite. Les rangs sont alignés d'un couloir à l'autre, la case est la même partout. Dans la
barre d'options, un bouton à bascule, « Séparer ». « Additionner » est un outil du dock (tuile turquoise) ; tant qu'il n'y a qu'un nombre, sa tuile
est **grise** et dit, au survol et au toucher, ce qui lui manque (1er janvier 2027).

**Choix laissés ouverts.** L'Accueil, déjà conforme, n'est pas touché ; « Tourner » et « Retirer » (Géométrie) restent des
boutons écrits (aucune icône du lexique) ; la bande jaune des étapes des Opérations est conservée (c'est l'explication de
l'opération, pas une phrase d'aide) ; « Poser » reste le bouton plein des Opérations.

### 14.11 Ce que le lot H6 a posé (28 novembre 2026) : l'Atelier

**Annulation.** L'Atelier a désormais ↶ ↷ (`atelier/atelier-historique.js`), dans la barre, à gauche du zoom, inactifs
quand il n'y a rien à annuler ou à rétablir ; Ctrl + Z, Ctrl + Y (ou Ctrl + Maj + Z). Tout changement de la fiche compte :
frappe (un mot à la fois ; Ctrl + Z pendant l'écriture termine l'écriture), éléments posés, glissés, agrandis, supprimés,
pages, mise en forme, réglages. Ne comptent pas : le zoom, la page affichée, l'élément choisi, l'enregistrement. L'historique
(60 pas) repart de zéro quand une autre fiche s'ouvre.

**Le « ? ».** `#atelierAideBouton` dans la barre (`atelier/atelier-aide.js`) : dix bulles posées sur de petites cibles (un titre, le
premier élément de la page) ; sur de grandes zones, elles se recouvraient. Les phrases grises de l'écran (volet « Insérer »,
réglages de la page, texte choisi) y sont passées ; restent dans le volet de droite les informations (format, grille) et
les phrases propres à un élément choisi (lignes, cases, icône aimantée), comme au lot H4.

**Pages et zoom.** « + Page » devient un bouton-icône (`ajouter`) au bout des vignettes : « Imprimer · PDF » reste la seule
action principale ; ‹ › et « Dupliquer » (`dupliquer`) deviennent des boutons-icônes ; « Supprimer » reste écrit (la
corbeille du lexique veut dire « tout effacer ») ; le zoom passe en boutons-icônes.

**Choix laissés ouverts.** « Enregistrer », « Fiches », « Grille », « Choisir une image… » et « Coller une image » restent
écrits ; les phrases d'aide propres à un élément restent dans ses réglages.

### 14.12 Ce que le lot H7 a posé (28 novembre 2026) : les applis intégrées

**Contrat d'appli.** Une appli livrée avec Glacis est une appli de l'atelier (`atelier-applis/`), construite à chaque
fabrication ; l'ajouter ou la retirer ne demande aucune ligne dans `src/` (`APPLIS.md` § 2.3). Deux gardes à la construction (`build/contrat_applis.py`) et le
scénario `contrat_applis` (ajout et retrait sur une copie du dépôt) la tiennent.

**Échecs.** Mêmes règles que le reste de Glacis : plus d'émojis ni de flèches écrites dans les commandes (👥 🤖 💾 🧽 ✋ ▶ ↶ ↺ ⇅ ✕
et les emojis des niveaux du robot et des messages de fin), des pictogrammes au trait de la grille 24 (`ico()`, propres à la
page, car l'appli est dans un cadre isolé) ; « Annuler » (↶) devient un bouton-icône (article 3) ; le rappel des règles, phrase
grise sous les boutons, passe dans le « ? » de la barre (article 7). Les étoiles ★ du jeu sont gardées : ce sont des éléments
de la partie, pas des commandes.

**Labo des signes.** Déjà conforme (barre, ligne d'options, « ? », une seule action principale « Voir ») : non touché.

**Choix laissés ouverts.** « Recommencer », « Retourner l'échiquier », « Position de départ », « Vider », « Jouer cette
situation » (bouton principal) et « Garder cette situation… » restent écrits avec un pictogramme : le lexique n'a pas d'icône
pour ces actions. Les phrases d'exercice des situations (« Le fou reste toujours sur les cases de sa couleur ») sont du contenu
pour l'élève : gardées. Les sources d'Échecs vivent aussi dans l'atelier des applis ([`atelier-applis/`](../atelier-applis/LISEZ-MOI.md)) : la retouche y reste à recopier.

### 14.13 Ce que le lot H8 a posé (29 novembre 2026) : le dernier rangement

**Pictogrammes.** Les symboles écrits dans les commandes (✕ ↑ ↓ ◀ ▶ ✓ ✎ ↺ ↻ ■ 🔗 ⏱ ★ ☰ 📄 📂 🗃 ↩ ↪ ⤢ ↔ ⏮ ⏭ ⌫, les « − » et « + » de pas)
passent aux pictogrammes de `coeur/icones.js`, selon le lexique du § 14.2 (`fermer`, `haut`, `bas`, `precedent`, `suivant`,
`crayonEdit`, `coche`, `actualiser`, `stop`, `lectureMedia`, `lien`, `chrono`, `etoile`, `liste`, `fichier`, `dossier`,
`moins`, `ajouter`, `gomme`…). Les touches de raccourci écrites dans les infobulles sont dites en mots (« flèche gauche »).
Restent écrits : les signes de calcul (`+ 1 min`, `A−`, `+ et −`), le contenu des élèves et les flèches de texte courant.
Le cliquet `emoji` passe de 119 symboles (43 modules) à 9 (5 modules).

**Plus aucun observateur de mutations.** `coeur/barres.js` et `coeur/animations.js` (la pastille qui glisse) regardent après
un geste de l'utilisateur ou une accroche de dessin, par le nouveau `coeur/apres-geste.js` ; `coeur/etiquettes.js` suit le
`title` du seul bouton survolé ; `themes/themes-importes.js` rattache ses ornements sur l'accroche `zone:redessinee`.

**Feuilles de style.** Règles mortes de `base.css` retirées (14), `!important` redondants retirés là où la capture reste
identique au pixel près. Le reste est à faire.

### 14.14 Bilan de l'harmonisation et règles pour la suite (29 novembre 2026, lot H9)

**Mise en œuvre achevée** : les lots H0 à H8 sont réunis dans `essai` (27 au 29 novembre 2026) ; le lot H9 reporte les
décisions dans la charte. Rien n'est publié : la
publication attend une phrase explicite du responsable du projet.

| Lot | Ce qu'il a rangé |
|---|---|
| H0 | inventaire des fonctions, composants communs (§ 14.5), cliquets `emoji`, `pictogramme`, `bouton` |
| H1 | fenêtres (Élèves, Appel, Explorer, Réglages, documents, sites) : en-tête à gauche, tiroir ⚙, bulles « ? » |
| H2 | boîte à outils, Minuteur en trois formes, gestes rangés dans `coeur/physique.js` |
| H3 | les six rituels |
| H4 | Préparer et Résultats : barre de sortie commune |
| H5 | Tableaux : le dock tient lieu de capsule |
| H6 | Atelier, qui reçoit l'annulation ↶ ↷ |
| H7 | applis intégrées et contrat d'appli |
| H8 | émojis restants, plus aucun observateur, feuilles de style rangées |

**Chiffres de départ et d'arrivée** (cliquets `build/cliquets.py`, `build/cliquets-autorises.txt`) : émojis dans les
commandes 142 → 9 ; observateurs de mutations 7 → 0 ; `!important` 172 → 163 ; pictogrammes hors de `coeur/icones.js`
18 → 17 ; règles de boutons faites à part 269 → 259 ; fonctions de l'inventaire : plus de 960, aucune perdue.

**Règles pour la suite** (à tenir par tout assistant) :

1. Un écran nouveau ou retouché suit les treize articles (§ 14.1), le lexique (§ 14.2) et la liste de contrôle (§ 14.3).
2. Aucun symbole ni émoji dans une commande : un pictogramme de `coeur/icones.js` (`svg("nom")`). Restent écrits les
   signes de calcul (`+ 1 min`, `− 5 min`, `A−`, `+ et −`), car ce sont des mathématiques, et le contenu destiné aux élèves.
3. Aucun observateur de mutations : le cliquet `observateur` est à zéro et ne peut plus monter. On réagit à une accroche
   (`coeur/crochets.js`, par exemple `zone:redessinee`) ou, pour regarder après un geste, à `ApresGeste.sur(f)`.
4. (Règle confirmée le 29 novembre 2026.) `!important` seulement pour un repli (mouvements réduits, mode léger, impression) ; jamais pour gagner contre une règle
   écrite par soi-même. Un `!important` ne se retire qu'après comparaison de captures à 1920 et 1366 (`tests/captures.py --comparer`).
5. Un lot d'harmonisation ne relève jamais à nouveau l'inventaire existant : on change le geste et le lecteur, pas la valeur.
6. (Règle confirmée le 29 novembre 2026.) Les nouvelles captures de référence se refont à la fin d'un lot (`tests/captures.py --reference`).

**Ce qui reste ouvert** : les boutons écrits faute d'icône au lexique (« Tourner »,
« Retirer », « Recommencer », « Enregistrer »…), les `!important` restants, la mesure sur le PC de classe et au
vidéoprojecteur, les écrans sans inventaire.


### 14.15 Lot 1 de l'audit d'interface (30 novembre 2026) : tailles et cibles

- **Taille de base** (`styles/base.css`) : `min(max(1366px / 96, 100vw / 96), 100vh / 54)`. Sur un écran moins large que
  1366 px, l'interface ne rétrécit plus (textes de moins de 13 px : environ 1 000 → 18 sur iPad en paysage, comme à 1366) ;
  la hauteur garde le dernier mot (l'écran est dessiné pour 54 rem de haut), donc un écran bas (1280 × 680, navigateur
  sur un PC de 768 px) reste plus petit, comme avant.
- **Fenêtres bornées à l'écran** (`coeur/panneaux.js`, `tailleOrigine`) : la taille d'origine ne dépasse plus l'écran
  (8 px de marge de chaque côté).
- **Cible de 44 px** (`--rf-cible`, `styles/composants.css` section 11) : une zone invisible centrée autour des petites
  commandes (pastilles des fenêtres, ↶ ↷ et corbeille des tableaux, fermer d'Explorer, épingle du dock, repli des réglages
  d'un rituel ; flèche du choix de couleur de l'Atelier en hauteur seulement). Le dessin ne change pas ; l'écart entre deux
  voisins s'élargit juste assez (12 px entre deux pastilles de 32 px) pour que deux zones ne se chevauchent pas.
- **Barre de menus** : onglets et « Séances » jamais dessinés sous 26 px (24 px à 1366 auparavant).
- **Captures** (`tests/captures.py --comparer`) : 46 écrans changés de 0,05 à 0,22 % des pixels, tous par l'écart des
  boutons d'en-tête des fenêtres ; aucun autre changement à 1920 et 1366.

### 14.16 Lot 2 de l'audit d'interface (1er décembre 2026) : clavier et états vides

- **Le focus entre dans la fenêtre qui s'ouvre** (`coeur/panneaux.js`, `entrer`) : Tab parcourt ses commandes au lieu de
  traverser tout l'écran (42 tabulations jusqu'au Minuteur → 0). Un champ en cours de saisie garde le focus ; Échap
  rend toujours le focus au bouton d'origine. Pas d'anneau sur la fenêtre elle-même (`.panel:focus`).
- **Anneau de focus des cases** (`styles/composants.css` section 3, `journee/journee-faites.css`) : 2 px `--rf-sel`, décalé
  de 2 px, sur les cases nues (Réglages, Minuteur), les pastilles et le carré dessiné d'« Activité faite ».
- **Classe sans élèves** : l'Appel dit « Aucun élève dans la classe », désactive « Valider » et propose « Ajouter les
  élèves » ; le Tirage et le widget Tirage de l'Accueil le disent aussi (plus de « Tout le monde est là ! » ni de « 0 présents »).
  L'ouverture passe par l'accroche `classe:ouvrir` (aucun nouvel import).
- **Documents sans dossier** : bouton « Ouvrir les Réglages » (accroche `reglages:ouvrir`).
- Relevé au clavier : aucune languette repliée n'est atteignable hors écran ; les seuls focus invisibles étaient les cases
  natives rendues transparentes (« Activité faite »), qui ont maintenant leur anneau sur le carré dessiné.

### 14.17 Lot 3 de l'audit d'interface (1er décembre 2026) : contraste et noms

- **Contraste** : nombres écrits de Comparer en `#1d5fd0` et `#b85c00` (l'orange `#f6902c` ne sert plus qu'aux barres : 2,3 : 1
  sur le papier, 4,5 : 1 maintenant) ; numéros des jours sans école du Calendrier en `#5f6a76` (2,3 → 4,8 : 1) ; description des
  séances de Préparer › Le jour plus foncée que `--muted`. Mesure : 189 → 181 textes sous le seuil à 1366, tous écrans ; les restes
  sont surtout sur les verres de l'Accueil (à décider avec le fond, pas par la couleur du texte).
- **Objets de la Balance dessinés** (`outils/balance-objets.js`, aplats sur grille de 24) : plus d'émojis, dont le rendu change
  selon le système ; l'émoji reste l'identifiant de l'objet posé. Flèches de la bande numérique : pictogrammes `precedent` et
  `suivant`, avec un nom pour les lecteurs d'écran.
- **Noms accessibles** : plus aucun champ ni bouton sans nom au relevé (61 champs et 2 boutons avant) : Numération, Conversion,
  opérations posées, Flash, et les écrans de Préparer (Graphisme, Horloges, Compteurs, Cartes, Plan, Structure, Écriture).
- **Atelier** : le titre de la fiche grandit avec son texte (`field-sizing`, 13 à 24 rem) ; « Mathématiques » ne passe plus sous la
  flèche du choix de domaine.

### 14.18 Écran bas et tablette en portrait (1er janvier 2027)

- **Jamais sous 13 px, même sur un écran bas** : sous 702 px de haut, la taille de base passe sous 13 px. Le texte courant
  (`body`, `--rf-t-3`) et toute taille de 0,8 à 1,03 rem s'écrivent donc `max(…rem, 13px)`, les pastilles de niveau `max(0.72em, 13px)`. Reste à 11 px : le nom des petits meubles,
  dans le dessin du plan de classe. À 1366 × 768 et au-delà, presque rien
  ne change à l'écran.
- **Tablette en portrait, ou fenêtre étroite** : troisième palier de la barre de menus (`.barreEtroite`), dès que les onglets
  débordent encore au deuxième ; dans une carte « En ce moment » étroite,
  l'horaire reste d'un seul tenant et la durée de l'étape en cours s'efface, la frise la montre.
- **Contraste de l'Accueil, mesuré de nouveau** (Glacis, 1366 × 768, tous les widgets) : plus aucun texte sous 4,5 : 1 (3 : 1
  pour les grands), sauf la nature d'une œuvre, foncée à cette occasion.

## Assistant (essai 5.0.4 ; habillage « verre » du 11 novembre 2026)

Tête de robot seule, dessinée dans `IC.assistant`, dépassant du bord gauche sans texte visible
(cible visible d’au moins 44 px), dans une **goutte de verre** (`--vr-verre`, arête claire). Bulle en **verre liquide
dense** (`--vr-verre-dense`, flou 28 px, rayon 1,6 rem, sans pointe), dépliée depuis
le bord au survol de souris sans déplacer le focus ni redimensionner le tableau. Onglets et filtres en **pilules**
(piste sombre translucide, choix en goutte claire) ; champ de recherche en pilule ; cartes en **plaques de verre clair**
sans contour, avec une tuile d'icône à la couleur du thème (`styles/verre.css`). Préparer et Résultats commencent à
droite de la tête (5.2.18). Repli 600 ms
après la sortie, annulé au retour ou pendant une saisie ; aucun survol pendant un tracé.
Clic/toucher ou Entrée ouvrent et gardent la bulle ; l’épingle permet de revenir au survol.
Fermeture par croix à droite, Échap (focus rendu au robot) ou clic extérieur.
En-tête court, onglets segmentés, recherche et filtres fixes ; seule la liste de cartes
défile. Bulle centrée en hauteur, limitée au viewport, sans occuper toute la hauteur comme un
volet. Rayons et texte `--rf-*`, verre `--vr-*` (opaque en mode léger et en projection contrastée), commandes de 44 px. Dépliage coupé par
`Mouv.reduit()` ; aucun mouvement de fond ou nouvelle notification.
Les tutoriels gardent leur voile, repère réel et pointeur ; navigation précédent/suivant et Quitter.
**Pastille** (12 novembre 2026) : petit rond `--rf-sel` en haut à droite de la tête, chiffre `--rf-t-1` en gras couleur
papier, liseré papier de 2 px ; écrit par la feuille de style (`content:attr(data-signal)`), le bouton reste sans texte.
Même chiffre en pilule (`.assistantCompte`) sur l'onglet « Conseils ». Ni animation ni son. **Le point du jour** : encart
`--rf-sel-doux`, rayon `--rf-r-m`, liste à pictogrammes `--rf-sel`, texte `--rf-t-2`.
**Classe de démonstration** (lot 5, 12 novembre 2026) : bouton clair pleine largeur au pied de l'onglet Apprendre
(`.assistantDemonstration`, `--rf-h-m`) ; cadre plein écran `.demoFond` (`--rf-z-dessus`) ; **ruban** `.demoRuban` en bas à gauche, pilule
sombre (`--rf-texte` sur `--rf-papier` inversés), boutons clairs de `--rf-h-s`, au-dessus du voile d'un tutoriel et sous sa
bulle. Sur les tableaux, il s'arrête avant la languette du dock (texte sur deux lignes si la place manque) et s'efface tant que
le dock est ouvert. Il montre les cinq jours de la semaine et la classe CP-CE1 en boutons à étages (`.btn.surSombre.enEtages` : le nom, l'heure, un
cran par geste ; le jour affiché est en `--rf-guide`, `aria-pressed`), « n sur 27 », « À neuf » et la sortie ; sur les écrans pleins
(tableaux, rituels, documents, applis), il se réduit au titre, au compte et à la sortie ; il s'efface
pendant « Modifier l'accueil », dont la barre est au même endroit.
**Tutoriel vivant** (25 décembre 2026, piste « La semaine sert de plateau », choisie) : **bulle** `.tutoVivant` papier
opaque, rayon `--rf-r-l`, posée au-dessus du ruban, à gauche ; elle passe à droite si elle cache le bouton à toucher,
ou ce que le geste donne à voir (`aVoir`), et monte au-dessus de ce bouton s'il est en bas. Pendant une étape de l'Assistant,
elle ne garde que sa phrase rose ; sous une fenêtre à boutons, le ruban s'efface. Phrase rose : 17 px au moins. **Accueil et fin** : au centre de l'écran, sur un voile, grands boutons (`.btn.grand`).
**Tout ce qui guide est en rose dragée cerné de prune** (`--rf-guide`, `--rf-guide-texte`), choisi le 31 décembre
2026 : le bleu se confondait avec les boutons de Glacis. Le geste
à faire est sur un rose très pâle, avec la tuile illustrée de l'écran où il se fait et une phrase sur fond `--rf-guide` qui dit où toucher ; le
geste réussi est sur fond vert pâle, avec son **tampon** `.tutoTampon` (rond double, pictogramme du geste ; pointillé tant qu'il
reste à faire). **Halo** `.tutoHalo` : un trait rose cerné de prune autour du seul bouton à toucher, coupé au bord de la bulle, qui bat doucement (fixe si les
mouvements sont réduits) et laisse passer les clics. **« Une classe inventée »** : encadré jaune pâle, trois lignes, dès l'accueil,
et par le titre du ruban ensuite. Ni points, ni chronomètre, ni son. **Étape à essayer** : encart `.tourEssai` sur `--rf-sel-doux` (« À vous : … »), cerné de `--rf-sel` et suivi de
« C'est fait. » une fois le geste réussi ; le voile est percé sur la zone à cliquer.
**Accès directs de la recherche** (lot 4) : sous le titre « Aller à », des lignes `.assistantAller` de `--rf-h-l` sur fond
`--rf-sel-doux`, pictogramme `--rf-sel`, nom en gras et étiquette de la source en `--rf-t-2`, sur une ligne chacune.
**Actions** (lot 2, 12 novembre 2026) : sur une carte, le bouton plein fait l'action, les **gestes** (`.assistantGestes`, boutons
clairs de `--rf-h-m`) ouvrent l'écran concerné ; sous le point du jour, gestes en petites pilules (`--rf-h-s`, pictogramme
et libellé sur une ligne). **Journal** « Ce que j'ai fait aujourd'hui » (`.assistantJournal`) : encart au trait `--rf-trait`,
heure en gras, ligne annulée barrée et grise, bouton « Annuler » de `--rf-h-s`. **Réglage** (`.assistantReglage`) : une ligne par
action, nom et pictogramme `--rf-sel`, phrase en `--rf-t-2`, sélecteur segmenté commun (`.boutonsSegmentes`). Une fenêtre de dialogue
ouverte pendant que la bulle est dépliée se centre à droite de la bulle (au-dessus d'elle sous 1280 px de large).
CSS propriétaire : `accompagnement/assistant.css` ; la démonstration et son tutoriel : `accompagnement/demonstration.css` ; habillage
de verre : `styles/verre.css`.


## Ajustements des tableaux et de l’appel — essai du 7 novembre 2026

- Géométrie (10 novembre 2026) : six tuiles mates (Crayon, Gomme, Règle, Équerre, Compas, Figures) et le zoom − 100 % +. Palette du Crayon : pastille du gris crayonné en premier, plus large et texturée, puis les couleurs ; palettes de longueurs (10, 15, 20 cm) et d’écartement du compas. Instruments transparents, ronds de rotation discrets mais toujours visibles (curseur de rotation), main sur le reste de l’instrument, croix rouge de retrait ; cadre de sélection en pointillés bleus. Icônes `equerre`, `compas`, `flecheTrace`, `deplacer`, `figures`, `zoomMoins`, `zoomPlus` dans `IC` uniquement.
- Tableau blanc (10 novembre 2026, complété le 24 décembre) : « Écrire » et « Effacer », un filet, « Cache » et « Pointeur », un filet, puis Bulle d’écriture, Banque d’images et Flèches ; pas de Dessiner. Poignée du cache : pictogramme `hautBas` et « Glisser ». Bulles comme de petites fenêtres : papier blanc, bordure fine, barre ivoire de déplacement avec poignée, A− A+ et croix discrètes (rouge au survol), réglure en fond comme le tableau avec lignages, coin d’agrandissement. Flèches : pointes pleines, poignées blanches cerclées de bleu, poignée jaune en losange (courbure, coude). Palette des flèches : `selectionLibre`… et `flecheSimple`, `flecheDouble`, `flecheCourbe`, `flecheCoude` dans `IC`. Cadre et sélection en `--rf-sel` ; les options Texte, Étiquettes, Image/PDF restent en haut.
- Historique d’appel : fenêtre et contenu opaques (`--rf-papier`) pour garder la grille lisible sur tout fond ; cases conservées, bleu pour les absences prévues. Autres panneaux inchangés.


### Ajustements du 8 novembre 2026

Les tracés guidés de géométrie sont posés à l’extérieur des instruments, avec un écart visible d’environ deux pixels d’écran après prise en compte des épaisseurs du contour et du stylo. Les traits sont rendus au-dessus des instruments. La gomme ne peint pas en blanc : elle retire localement l’encre, ce qui conserve le papier, les réglures et le thème sous les traits et les remplissages. Les outils d’écriture ont un curseur figurant leur mine ; sur tous les tableaux, un cercle discret sous la souris montre le diamètre réel de la gomme. L’aperçu ne bloque aucun geste et disparaît en quittant la surface ou l’outil. Le générateur Figures présente dimensions en centimètres du tableau, aperçu, couleur, remplissage et affichage facultatif des mesures ; il remplace le sélecteur de figures du bandeau supérieur.

Les figures sélectionnées de géométrie reprennent les prises discrètes des instruments : centre pour déplacer, sommets ou extrémités pour tourner. Les petites figures gardent des poignées déportées pour rester saisissables. Les prises restent utilisables hors du masque de gomme ; elles disparaissent en dessinant ou en quittant la sélection.

Chaque figure géométrique posée garde la même petite croix rouge de retrait que les instruments, hors de ses traits et annotations. La croix suit la rotation et reste utilisable après gommage ; l’aperçu du générateur n’en affiche pas. Les traits libres continuent à se gommer localement.

## Mode TBI/ENI — encre et surcouche (17 novembre 2026)

- **Dock des tableaux** : en mode TBI (et toujours sur le Tableau blanc), le groupe « Écrire » (tuile sarcelle `#0f8a8a`, stylo) et « Effacer » (tuile ardoise
  `#5a6470`, gomme) ouvre le dock, suivi d'un filet ; la palette au-dessus de l'outil pris suit les `.menuDuDock` du dock
  (pilules Stylo / Surligneur, pastilles de couleur, épaisseurs en points noirs croissants). Le dock reste sorti tant
  qu'un outil d'encre est pris.
- **Surcouche** : barre en verre (`--vr-verre`, `--vr-arete`, `--vr-ombre`, flou `--vr-flou`, opaque en mode léger),
  tuiles mates comme le dock (Écrire, Effacer, Toucher — tuile brune `#8a6d3b`, main), puis ↶ ↷, corbeille rouge, place de
  la barre et fermer en boutons ronds ; elle se place à gauche (par défaut), au centre ou à droite, sans jamais faire
  sortir sa palette de l'écran.
- **Capsule** (30 décembre 2026) : pilule de verre en bas à gauche, à portée de main au tableau, avec deux icônes à l'encre et au
  lavis : le **feutre** (écrire par-dessus l'écran) et la **lampe torche** (projecteur, allumé en bleu de sélection) ; elle suit
  la présentation d'un PDF ; absente sur les Tableaux (le dock a « Écrire » et, après « Pointeur », « Projecteur », tuile
  bronze `#b7791f`), pendant la surcouche et à l'impression.
- **Encre** : six couleurs de stylo (noir, rouge, bleu, vert, orange, violet), quatre de surligneur (jaune, vert, rose,
  bleu, à 40 % d'opacité) ; épaisseurs choisies pour un écran de 1080 lignes et proportionnelles à la hauteur de l'écran.

## Réglettes Cuisenaire (outil du menu Outils, 17 novembre 2026)

- **Couleurs** : celles des boîtes du commerce, pour que l'écran ressemble au matériel de la classe : 1 blanche
  `#f4efe3` (bois clair), 2 rouge `#d9262f`, 3 vert clair `#62bd46`, 4 rose `#d863a6`, 5 jaune `#f6cd2c`, 6 vert foncé
  `#17733a`, 7 noire `#2b2b2e`, 8 marron `#8b5527`, 9 bleue `#2c5ec6`, 10 orange `#f17a1c` (`RG.coul` de
  `outils/reglettes.js`, posées par le script en `--rc`) ; nombre foncé sur les réglettes claires (1, 3, 5, 10), blanc
  sur les autres (`--rt`).
- **Relief** : dégradé vertical (haut éclairci à 58 % de blanc, bas assombri), liseré intérieur d'un pixel, petite ombre
  portée ; marques d'unités en option (trait d'un pixel à chaque unité). Coins arrondis à 14 % de l'unité.
- **Mouvement** (ressorts et gestes communs de `coeur/physique.js`) : l'objet pris se soulève (échelle 1,06, ombre élargie), suit le doigt par un ressort amorti et penche
  (9° au plus) selon l'endroit où on le tient et la direction du geste ; à la pose, il glisse (ressort un peu plus
  souple, léger dépassement), se tasse (`scale(1.03, .82)` puis `(.99, 1.05)`, 320 ms) et pousse ses voisines de 5 px (`Physique.aimanter`) ; une place refusée secoue la réglette (`Physique.secouer`).
  Silhouette de pose en pointillés de sa couleur ; écarts hachurés en `--rf-sel`. Mouvements réduits : tout se pose
  d'un coup.

## Icône et nom (passage à Glacis, 18 novembre 2026)

- **Icône** : un G cursif bleu (`#2f4fa8`, tracé de la police Marelle) posé sur une ligne épaisse d'une feuille Seyès vernie
  (papier crème, réglure bleue, marge rouge, reflet en biais) ; dessin d'origine `tauri/icone.svg`, coins arrondis à 23 %.
- **Écran d'accueil** (piste « Feuille de cahier » retenue le 18 novembre 2026, `styles/accueil.css`) :
  - **fond** : celui de glacis-classe.fr (éclat de papier en haut à gauche, halo `--motif` en bas à droite, dégradé
    `--bg` → `--soft`, lignes de cahier effacées vers les bords avec le style de thème `seyes`) ; plus de halos de
    couleur derrière la carte ;
  - **carte** : une **feuille Seyès vernie**, opaque (`--rf-papier`), marge rouge (`--acc-marge`, `#e06b7a`, la seule couleur
    fixe), grosses lignes tous les 2 rem et lignes fines tous les 0,5 rem tirées de `--accent`, reflet en biais
    (`--motif`) comme sur l'icône ; arrondi `--rf-r-xl`, ombre teintée ; pas de flou ;
  - **contenu** : l'icône (dessinée dans la page), « Glacis » en lettres de lecture, « **Ma classe** » en **cursive Marelle**
    dessous, la date, puis « Commencer » en pilule pleine de l'accent et les boutons secondaires en pilules tonales ;
    l'édition Remplaçant pose sa pastille (en lettres droites) à droite de « Ma classe » ;
  - **crédit** : une ligne discrète au bas de l'écran (plus de bandeau sur toute la largeur) ;
  - **nouvelle version** (19 novembre 2026) : une ligne en pilule tonale (`--accent` à 9 % dans `--rf-papier`, liseré de
    l'accent) sous les boutons, « Nouvelle version X disponible » avec le pictogramme de mise à jour, « Plus tard » en
    bouton tonal et « Installer maintenant » en bouton plein ; texte jamais sous 13 px (`max(13px, …)`), cachée dès
    « Commencer » (`#accueilMiseAJour`).
- **Nom** : « Glacis – Ma classe » en entier sur l'accueil, dans le titre de la fenêtre et dans À propos ; « Glacis » seul
  dans la barre de menus et dans les phrases.

## Plusieurs niveaux en même temps (20 novembre 2026)

- **Emploi du temps** : une colonne par niveau dans chaque jour ; le nom du niveau en tête de colonne est un bouton (« + » au
  survol : une activité de ce niveau à la fin du jour) ; « + Colonne » dans le coin de la grille (menu en verre : ajouter,
  retirer). Sur une carte d'une ligne, **le titre passe avant tout** : l'horaire (écrit sur l'axe) s'efface d'abord, puis le
  nom des niveaux (écrit en tête du jour) ; le titre entier de chaque niveau est dans la bulle (25 décembre 2026).
- **« En ce moment »** (refait le 24 décembre 2026) : une carte blanche par niveau, côte à côte : pastille du niveau, pictogramme
  et titre de l'activité, « avec l'enseignant » (bord accent) ou bouton « Autonomie » ; dessous, la feuille de route du niveau.
  Trois colonnes demandent toute la largeur : dans une carte étroite, un onglet par niveau. Troisième niveau : pastille
  bleu-vert, tirée de `--rf-juste` et de l'accent.
- **Une colonne se suffit** (24 décembre 2026) : sous le titre, le temps du niveau et sa frise ; en bas, « Précédente » (flèche
  seule), « Valider CP » et sa flèche. En avance : « 6 min d'avance » en vert `--ok`. En attente : la colonne dit qui elle
  attend et pourquoi, montre ce qui vient ; « Commencer sans attendre » reste un bouton secondaire. Quand la place manque, le mot
  « Valider » puis l'horaire disparaissent avant que rien ne soit coupé ; les textes se bornent à la largeur de leur colonne
  (`cqi`), jamais sous 13 px. « Tout valider » n'apparaît que si les niveaux sont au même créneau.
- **Avec l'enseignant ou en autonomie** (25 décembre 2026) : une seule règle partout, **plein = avec l'enseignant**, pâle = en
  autonomie, dans l'accent. Panneau de Préparer : une frise par niveau à l'échelle du temps, toutes alignées, un repère à glisser
  de 5 en 5 minutes ; dessous, une phrase dit où est l'enseignant. Cartes de la grille : trait plein au bord de la voie d'un
  niveau, le temps que l'enseignant est avec lui ; chaque titre reste dans la voie de son niveau, sous son nom. Feuille de route : un personnage au bout de chaque étape. En-tête d'« En ce moment » : le relais annoncé en texte,
  puis en bouton plein quand c'est l'heure ; carte étroite : « Relais vers les CE1 ». Rien de réglé : aucun de ces signes.
- **Le volet** (25 décembre 2026, `coeur/volet.css`) : une zone calme à côté de l'écran de travail, un tiers de la page (620 px sur
  1920), deux tiers pour l'écran ; deux zones au plus, jamais de séparateur à glisser. Une feuille de papier **opaque**
  (`--rf-papier`, `--vr-ombre`), sans verre ni flou : elle se lit du fond de la classe. Consignes de 44 px à 30 px sur un écran de
  1920 (`--taille-consigne`, de 2,2 à 1,5 rem) ; si elles ne tiennent toujours pas, le volet le dit et propose d'agrandir. Commandes en
  pictogrammes, en bas, jamais au-dessus des consignes. Masqué : une **languette** au bord, du côté du volet, plus basse que
  « Menu » et « Outils », écrite comme eux de bas en haut ; 2,1 rem de large au plus, pour ne couvrir aucune commande (les écrans
  en posent à partir de 2,3 rem du bord), et retirée en plein écran de travail. Un écran qui accueille le volet lit sa largeur dans `--largeur-de-travail`, jamais dans `100vw`.
- **« Ensuite »** : une ligne par niveau (pastille, pictogramme, titre) quand leurs suites diffèrent, sinon la carte ordinaire.
- **Feuille de route** (24 décembre 2026) : tout est proportionnel à `--taille-seance` (de 1 à 1,8 rem, la plus grande qui tient) ;
  numéro cerclé qui devient une coche `--ok` ; étape en cours sur l'accent plein, texte blanc, détail en entier, les autres sur
  une ligne ; durée à droite ; critères de réussite et matériel en gris. « Valider » reste à droite ; en « Large », les boutons
  montent dans la ligne du haut.
- **Widget Journée** : la ligne d'un moment partagé range les activités par niveau, une colonne chacun (pastille du niveau
  à gauche) ; une seule activité : titre sur deux lignes ; plusieurs : une ligne chacune, l'heure de début devant le titre.
- **Calque de chronobiologie** : jauge de 8 px le long de chaque jour (vert `--ok` forte, ambre de l'EMC moyenne, gris des
  pauses faible), les cartes se décalent de 13 px pour la laisser voir ; pastille ronde de la même couleur dans « Le jour ».

## Applis, Explorer et boîte à outils (20 novembre 2026)

- **Une appli : un seul en-tête, celui de Glacis ; le même canevas pour toutes** (20 novembre 2026, piste A : une croix rouge pour quitter) :
  la barre de menus devient la barre de l'appli : son icône (1,3 rem) et son nom en gras avec un chevron (son menu, le menu
  des tuiles du dock `.navMenu` avec un « à propos » en tête : icône, nom, version, « Conçu par … »), un filet, ses
  **modes en onglets** (les pilules `.ongletSegmente` des tableaux, icône de Glacis + nom), un filet, l'écrou des **réglages** et
  **?** de l'aide (seulement s'ils existent), un filet, Bord à bord et la **croix rouge** ronde (corail `#ec6a5c`,
  `.explorerFermer`). Plus d'Explorer ni de Recharger dans la barre (Explorer est dans le dock, Recharger dans le menu de
  l'appli). L'appli commence par sa **ligne d'options** (pilule papier comme celle des Tableaux ; options du mode à
  gauche en groupes nommés, actions à droite) ; ses réglages et son aide s'ouvrent en panneau de verre sous le bouton.
  Composants communs dans le canevas de l'atelier des applis (`_canevas/`) : `.canevasLigneOptions`, `.canevasSelecteur` (choix blanc qui
  glisse), `.canevasPastille` (pastille à témoin), `.canevasListe`, `.canevasBouton`, `.canevasPanneau`. Bord à bord : une capsule de verre pend du
  haut de l'écran, à gauche de l'heure (« Sortir du bord à bord » et la croix rouge).
- **Explorer, « Choisir »** : bouton discret sous la grille (rouage) ; en mode choix, bandeau `--rf-sel-doux` avec « Terminé »
  en bouton plein, pastille ronde sur chaque tuile (pleine `--rf-sel` et coche : affiché ; vide : masqué), tuiles masquées à
  38 %.
- **Boîte à outils : un tiroir et sa poignée** (20 novembre 2026, piste C : un effet de poignée de tiroir, le menu des outils se déroule depuis le bord
  de l'écran) : la languette « Outils » (`#boiteOutilsPoignee`) a le verre et la largeur de celle de l'assistant, juste dessous,
  son logo en couleur (caisse rouge ouverte, règle bleue, crayon jaune : `ICONES_ILLUSTREES.boiteOutils`) et le mot
  « Outils » écrit de bas en haut, comme la languette « Menu » du bord droit. Elle est la poignée du tiroir
  (`.panel.tiroir`, `Panneaux.ouvrir(…, {tiroir:true})`) : un clic, la touche O, ou la tirer vers la droite le fait sortir
  du bord gauche sur toute la hauteur sous la barre de menus (coins droits arrondis, ni agrandi ni déplacé) ; la poignée
  reste collée à son bord et le suit ; l'ampoule s'efface pendant ce temps. Il rentre quand on prend un outil, quand on
  touche ailleurs, par Échap, par un clic sur la poignée ou en la repoussant vers le bord (sauf « garder ouvert »,
  l'épingle). Pictogramme au trait `IC.boiteOutils` redessiné sur le même modèle (caisse, règle, crayon).
- **Atelier** : icône illustrée `ICONES_ILLUSTREES.atelier` (fiche d'exercices penchée : titre bleu, droite graduée,
  carré orange, disque jaune, triangle vert, lignes ; ciseaux à anneaux rouges ; fond turquoise, pour ne ressembler ni au
  cahier rouge de Préparer ni à l'équerre des Outils). Écran : barre d'options (format, grille, nom, Enregistrer, Fiches,
  zoom, Imprimer en bouton plein), trois colonnes en cartes papier (palette, page à l'échelle sur fond neutre avec la barre
  des vignettes, réglages), sélection et poignée `--rf-sel`, grille en points `--rf-sel` à 50 % ; la fiche elle-même est
  en noir sur blanc (elle s'imprime) ; depuis le 21 novembre 2026, un **ruban** en carte papier entre la barre et les
  colonnes, comme un traitement de texte : groupes séparés d'un filet (`--rf-trait`) et nommés dessous (`--rf-t-1`),
  boutons-icônes transparents à hauteur `--rf-h-m` (allumés en `--rf-sel-doux` cerné de `--rf-sel`, grisés à 35 % quand
  ils ne servent pas), boutons doubles pour les couleurs (la dernière couleur en barre sous la lettre, la flèche ouvre le
  menu des pastilles), groupe « Cases » montré seulement pour un tableau ou une opération. Imagier de l'Atelier (lot E) : dessins au trait
  foncé (`#2b2b2b`, 3 % du côté), coins arrondis, couleurs douces et franches, pas d'ombre ; version « à colorier »
  au seul trait ; frises et graphiques aux couleurs pastel des tableaux.
- **Explorer** : onglets Applis (applis, puis fonctions de Glacis), Outils, Sites web, Documents ; plus d'onglet Fonctions.
- **Écran d'accueil, problème au démarrage** : message en gras sous les boutons (`.note.demarrageProbleme`), jamais une fenêtre.
