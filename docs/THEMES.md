# Créer un thème pour Glacis — cahier des charges

**En bref.** Un thème donne une **personnalité** à Glacis sans le déguiser : la feuille Seyès, le verre, la police et
les couleurs de l'interface restent ; le thème habille le **fond d'écran** et l'**écran d'accueil**, et pose quelques
détails dans les marges. Ce document dit où un thème peut s'exprimer (zones relues le 20 novembre 2026), ce qui le
rend lisible, ce qui le casse, et comment le contrôler avant de le diffuser :

    python build/verifier-theme.py "Thème - Noël.json" --rendu

Rédigé le 20 novembre 2026 à la demande pour les thèmes qui accompagneront la sortie de Glacis hors bêta.
Complète [`CHARTE_GRAPHIQUE.md`](CHARTE_GRAPHIQUE.md) § 8 ; code : `themes/themes-de-base.js`,
`themes/themes-importes.js`, `themes/themes-dossier.js`, `themes/ornements.css`, `styles/verre.css`.

---

## 1. Ce qu'est un thème

Un fichier `.json` au format `ma-classe-themes` (nom gardé depuis Ma classe), une **collection** d'un ou plusieurs
thèmes, rangée dans `Glacis/themes/`. Glacis le valide entièrement à l'import (`Themes.valider`) : une seule faute de
format et **tout le fichier est refusé** ; ce qui n'est pas prévu est **retiré sans le dire**.

| Clé | Rôle | Où cela se voit |
|---|---|---|
| `bg`, `accent`, `soft`, `motif` | les quatre couleurs (`#rrggbb`) | fond d'écran (dégradés), titres, bouton « Commencer », verres et ombres teintés |
| `forme`, `formes` | petite forme répétée (`point`, `etoile`, `feuille`, `goutte`, `flocon`, `fleur`, `soleil`, ou dessin de la collection) | en grand sur le fond d'écran (`#decoFond`) et autour de l'accueil (`#decoStart`) |
| `fond` | illustration plein écran | derrière toute l'appli (`#themeFond`) et derrière l'écran d'accueil (`#startFond`) |
| `scene` | grande illustration de l'accueil | en bas à droite de l'écran d'accueil, en partie derrière la feuille |
| `mascotte` | petite illustration | en bas à droite de la carte « En ce moment », sous le texte |
| `ornements` | illustrations posées sur des zones | voir § 2 |
| `style` | couleurs de détail (papier, puces, titre…), texture des cartes, `sansFormes` | voir § 4 |
| `nom`, `auteur`, `description` | textes | Réglages › Apparence › Thème |

Un dessin (illustration ou forme) est du **SVG** : formes vectorielles (`path`, `circle`, `rect`…), dégradés, masques.
Glacis le nettoie : balises et attributs permis seulement, aucune feuille de style, aucun texte (`<text>` est retiré),
aucun lien externe.

## 2. Où un thème peut s'exprimer (relevé du 20 novembre 2026)

Relevé dans Chromium sur l'essai 6.0.0-beta.20, à 1920 × 1080 et 1366 × 768, avec un thème « sonde » qui pose un
ornement dans chaque zone, puis en lisant le code. Depuis la barre transparente (11 novembre) et le dock, plusieurs
zones des anciens thèmes ne montrent plus rien.

### 2.1 Les vraies toiles du thème

| Support | État | Usage conseillé |
|---|---|---|
| **Couleurs** (`bg`, `accent`, `soft`, `motif`) | ✅ partout | la première personnalité du thème : elles teintent le fond, les verres, les ombres, les titres |
| **`fond`** | ✅ derrière toute l'appli et l'accueil | **la toile principale** : le sujet dans le bas et les coins, le haut et le centre calmes (§ 4) |
| **zone `start`** (ornements) | ✅ écran d'accueil, autour de la feuille Seyès (la feuille passe devant) | **la vitrine** : c'est là que le thème peut être le plus généreux |
| **`scene`** | ✅ bas droit de l'accueil, en partie derrière la feuille | une seule scène ; sur un petit écran, une partie passe derrière la feuille |
| **formes** du thème | ✅ en grand sur le fond (pâlies) et autour de l'accueil | discrètes ; `style.sansFormes` les retire (le thème Glacis les remplace par ses lignes de cahier) |

### 2.2 Les détails, avec précaution

| Zone | État | Usage conseillé |
|---|---|---|
| `now`, `next`, `frise` | ✅ seulement si le widget est sur l'Accueil ; l'ornement passe **sur le papier de la carte, sous le texte** | **dans un coin** seulement (centre à moins de 15 % d'un bord), petit, jamais `dessus` |
| `journee` | ✅ derrière les widgets de l'Accueil, à travers leur verre | grands éléments très pâles ; chacun place ses widgets où il veut, on ne sait pas ce qui sera devant |
| `mascotte` | ✅ bas droit de « En ce moment », sous le texte et les boutons | à éviter : une activité à texte long passe dessus |
| `side` | ⚠️ dans le dock de navigation, une capsule d'environ 3 rem de large, derrière les tuiles | à éviter |

### 2.3 Zones à ne plus utiliser

| Zone ou clé | Ce qui se passe |
|---|---|
| `top`, `bandeau` | rien ne s'affiche : la barre de menus transparente masque ses ornements (`#top>.thOrn`, `#top>.spacer`) |
| `sep`, `colonne` | rien ne s'affiche : la colonne de l'ancienne navigation est masquée dans le dock |
| `bas` | l'ancienne barre du bas n'existe plus (gardée pour que les anciens fichiers s'importent) |
| `date` | zone minuscule dans la barre fine : l'ornement passe sous le chiffre du jour (il était effacé à chaque changement de date jusqu'à la correction du 20 novembre 2026 ; il est désormais reposé) |
| `nowIc`, `nextIc` | icônes redessinées à chaque activité : l'ornement est reposé depuis le 20 novembre 2026, mais il couvre l'icône |

Ces zones restent acceptées à l'import (anciens fichiers) ; un thème neuf ne les utilise pas. Depuis le 20 novembre
2026, Glacis **avertit à l'import** qu'un fichier vise `top`, `sep`, `bas`, un bandeau ou une colonne.

## 2 bis. Aquarelle cuite (maquette du 20 novembre 2026 ; retenue le 21 novembre 2026 pour tous les thèmes livrés)

**Le style seulement** (aquarelle légère, trait d'encre, couleurs pâles, beaucoup de papier) : rien de
l'univers du livre (personnages, rose, planète, mouton, serpent, aviateur, nom), protégé en France et déposé comme marque.

- **Peindre** : `themes/aquarelle.py`. Un **lavis** = quelques couches transparentes d'une forme déformée au hasard
  (bords effilochés, centre plus chargé) ; les lavis d'un objet passent dans un groupe au filtre « bord » (pigment au
  bord, tremblé, grain) ; le ciel « mouillé dans le mouillé » (taches très floues) ; le **trait d'encre** sépia,
  tremblé, parfois interrompu ; le **papier** (grain, fibres) par-dessus tout. Neige et reflets : le blanc du papier
  gardé (formes opaques couleur papier, hors du filtre). Modèle : `themes/hiver_aquarelle.py`.
- **Cuire** : une illustration qui porte `"cuire": true` garde ses filtres complets à l'import (`BALISES_CUITES`,
  `ATTR_CUITES`). Posée en **fond**, elle est affichée **d'abord à plat** (`Themes.aPlat` : sans filtre, sans grain,
  sans tache très floue), puis **recouverte de son image calculée une seule fois** (`Themes.cuire` : SVG → image →
  toile → WebP, à la taille de l'écran, 2 560 px au plus) ; l'image sert à l'écran d'accueil et au fond, et elle est
  reprise si l'on revient au thème. Mesuré dans Chromium sans carte graphique (conteneur à 2 cœurs) : 0,4 s à 1 366 px,
  0,6 à 0,75 s à 1 920 px ; **à mesurer sur le PC de la classe**.
- **Mode léger** : l'image cuite est masquée, le dessin à plat reste (un ciel de base en dégradé est prévu pour lui).
- **Ornements** (glaçons, rouge-gorge) : jamais de filtre ; lavis et trait d'encre suffisent à leur taille.
- Ailleurs qu'en fond (scène, ornement), un dessin à cuire s'affiche à plat (contrôle : P5).
- **Essai C (21 novembre 2026)** : textures d'aquarelle **sans sujet**
  (papier, lavis de pigment, ciel mouillé), posées sur le dessin cuit (`filtre_textures` : grain de
  pigment là où il y a de la couleur, puis papier ; `feImage`, images `data:` seulement) ; sujets toujours dessinés en
  code. Contrôle : **N7** (attention) au lieu de N6 pour un dessin cuit.
- **Retenu (21 novembre 2026)** : les quatre thèmes livrés sont peints ainsi. Textures dans `themes/textures/`
  (WebP préparés par `preparer.py`, décrits dans son `LISEZ-MOI.md`), partagées : le papier et le
  pigment servent à tous les thèmes, chaque thème a son ciel (ou son mur). « Hiver » est repeint à la main
  (`hiver_aquarelle.py`) ; « Saint-Nicolas », « Village sous la neige » et « Noël au coin du feu » gardent leurs
  dessins de l'atelier, **convertis** par `aquarelle.aquarelliser` (chaque forme colorée devient un lavis, une forme
  presque blanche le blanc du papier, un petit détail reste net, un dégradé est gardé tel quel, les sujets de taille
  moyenne reçoivent un trait d'encre ; `theme_aquarelle` fait le fond cuit et les ornements sans filtre).
- **Dans la page**, chaque texture n'est écrite qu'une fois (`THEMES_TEXTURES`, renvois `glacis-texture:N`) :
  environ 420 Ko de textures et 770 Ko de dessins pour les quatre thèmes. Cuisson mesurée dans Chromium sans carte
  graphique : 0,6 à 1 s à 1 366 px, 0,8 à 1,5 s à 1 920 px (le dessin à plat s'affiche pendant ce temps).

## 3. Donner une personnalité

Un thème réussi se reconnaît **en une seconde, de loin**, sans gêner la lecture. Quatre leviers, dans cet ordre :

1. **Une idée forte**, dite en une phrase (« une guirlande lumineuse et la neige qui tient sur les bords »), plutôt
   que quinze objets. Le contrôle signale plus de 12 ornements par thème.
2. **Une palette** de quatre teintes accordées : un accent assez foncé pour porter du texte blanc, un fond clair, une
   teinte douce, un motif. La palette colore aussi le verre et les ombres : elle suffit à changer l'ambiance.
3. **Le fond d'écran**, la vraie toile : un paysage ou un motif dont le sujet est **en bas et dans les coins**.
4. **L'accueil**, la vitrine : la feuille Seyès reste au centre, le thème l'entoure (ornements `start`, scène).
   Puis **un détail récurrent**, discret, dans un coin de carte (`now`, `next`).

Ce qui **ne change pas** avec le thème, pour que Glacis reste Glacis et que les élèves s'y retrouvent : la feuille
Seyès et son papier, le verre, la police « Glacis Lecture », la couleur de sélection `#2f6fd6`, les pastilles corail,
miel et sauge, les couleurs des matières, les icônes illustrées.

**Style des dessins.** Formes **à plat**, sans contour ou presque, quelques aplats et dégradés doux, coins arrondis :
la même famille que les icônes illustrées et l'icône de Glacis. Un dessin simple se lit mieux au vidéoprojecteur
qu'un dessin riche.

## 4. Lisibilité

| | Règle | Pourquoi | Contrôle |
|---|---|---|---|
| L1 | **Accent ≥ 4,5 : 1** avec le blanc **et** avec le papier `#fffdf8` | texte blanc du bouton « Commencer » et des boutons principaux ; titre « Glacis » et titres sur le papier | C1, C2 (erreur) |
| L2 | Accent ≥ 3 : 1 sur `bg` | un repère de l'accent posé sur le fond se perd | C3 |
| L3 | **Fond clair** de préférence | Glacis gère un fond sombre (texte de la barre en clair, voile), mais au vidéoprojecteur dans une salle éclairée un fond sombre paraît délavé : à vérifier en classe | C4 |
| L4 | Encre ≥ 4,5 : 1 sur `soft` | `soft` sert de fond à du texte (pastilles, teintes) | C5 |
| L4 bis | **`motif` clair** (luminance ≥ 0,55) | `motif` colore le reflet en biais de la feuille d'accueil et le halo du fond : un or soutenu y faisait une traînée sale (maquette de Noël, 20 novembre) | C11 |
| L5 | **L'accent ne ressemble pas aux couleurs qui ont un sens** : sélection `#2f6fd6`, fermer `#ec6a5c`, corbeille `#c62828`, réduire `#f3b64f`, agrandir `#5fae76`, avertissement `#9a5b00` | un Noël à accent rouge ferait douter de ce qui ferme ou supprime : le rouge va dans les **ornements**, l'accent reste vert sapin ou bleu nuit | C6 (écart perçu < 12) |
| L6 | Le **rouge et le vert** ne portent jamais seuls une différence | environ un garçon sur douze voit mal la différence | C7 (protanopie, deutéranopie simulées) |
| L7 | Couleurs de détail (`style`) : chaque texte ≥ 4,5 : 1 sur son fond ; titre de « En ce moment » ≥ 3 : 1 (grand texte) ; papier presque blanc | | C8, C9, C10 |
| L8 | **Rien sous le texte** : ornements dans les coins des cartes, jamais `dessus` sur une carte, texture des cartes presque invisible | ce que les élèves lisent de loin reste net | Z4 |
| L9 | **Zones calmes du fond** : la bande de la barre de menus (5 % du haut), le bord droit (dock) et le centre (cartes, feuille d'accueil) | la barre et le dock sont en verre : un fond agité derrière les rend brouillons ; Glacis pose un voile sur la barre dès qu'un thème a un fond, mais le dock n'en a pas | R1 (avec `--rendu`) |
| L10 | La couleur `bg` ressemble au fond dessiné | Glacis choisit le texte de la barre d'après `bg` | R2 (avec `--rendu`) |
| L11 | **Sobriété** : pas d'effet décoratif continu (charte, § Mouvements) ; une seule scène | plusieurs scènes tournent en fondu sans fin (Glacis l'arrête en mode léger et en mouvement réduit depuis le 20 novembre, pas ailleurs) | Z5 |
| L12 | Classe très décorée : rester mesuré | des études sur les salles très décorées montrent que de jeunes élèves y sont plus distraits : les surfaces de travail restent neutres, le thème vit sur les bords | à l'œil |

## 5. Robustesse : ce qui casse un thème

| | Règle | Ce qui arrive sinon | Contrôle |
|---|---|---|---|
| R1 | **Chaque dessin définit ses propres dégradés et masques** : aucun `url(#…)` vers un identifiant d'un autre dessin | depuis le 20 novembre 2026, Glacis donne à **chaque copie posée** ses propres identifiants (`thm12-ciel`) : un dessin ne peut plus prendre la place d'un élément de Glacis (`date` essayé), ni perdre ses dégradés parce qu'une autre copie est masquée ; en contrepartie, une référence vers un autre dessin ne trouve plus rien | I6 (erreur) |
| R2 | Noms d'identifiants clairs et préfixés par la collection (`noel-ciel`) | utile pour relire le fichier ; obligatoire seulement pour une version de Glacis antérieure à la correction | I1 à I5 (seulement si le moteur n'isole pas les identifiants) |
| R3 | Un dessin à dégradé peut être posé plusieurs fois | chaque copie a ses identifiants | — |
| R4 | **Pas de filtre** (`filter`, flou, turbulence), pas de style `aquarelle` ni `cadre` ; seule exception : un fond « à cuire » (§ 2 bis) | recalculés à chaque image ; lents sur un vieux PC | P4 (erreur), P5, P6 |
| R5 | **Poids** : fichier < 300 Ko (2 Mo au plus) ; < 400 éléments par dessin, < 4 000 en tout ; nombres à 1 ou 2 décimales | toute la collection est chargée au démarrage, et le fond est posé deux fois dans la page | P1, P2, P3 |
| R6 | Seulement des balises et attributs permis ; aucun texte dessiné (`<text>`), aucune feuille de style | Glacis les retire sans prévenir : le dessin perd des morceaux | N4, N5 |
| R7 | Fichier valide de bout en bout (format, couleurs `#rrggbb`, `viewBox`, illustrations, zones, formes connues) | une seule faute et **tout le fichier est refusé** à l'import | F1 à F9 (mêmes règles que `Themes.valider`, vérifié dans Chromium le 20 novembre) |
| R8 | Pas de clé de style que Glacis ignore | elle est retirée sans le dire ; `doux` et `seyes` (le fond du thème Glacis) sont gardés depuis le 20 novembre 2026 | F10 |
| R9 | Les replis restent propres : mode léger, projection contrastée, réduire la transparence, édition Remplaçant, impression | depuis le 20 novembre 2026 : à l'impression, ni fond ni décor ; en projection contrastée, plus d'ornement sur les cartes ni de mascotte ; en mode léger, diaporama arrêté, pas de zoom lent ni de filtre aquarelle. Le fond et les ornements de l'accueil restent dans tous les modes : le thème doit être sobre par lui-même | à l'œil (§ 7) |

## 6. Droits et contenus

- **Les sujets sont dessinés en formes vectorielles**, dans le fichier : aucune photo, aucun sujet en image, aucun
  dessin repris d'un site ou d'une banque d'images (règle de la charte pour tout ce qui est diffusé avec Glacis).
  Contrôle N6 (erreur), N3 (lien externe). **Exception (21 novembre 2026)** : dans un fond « à cuire », des
  **textures sans sujet** (papier, grain de pigment, lavis de ciel ou de mur), qui ne représentent ni œuvre, ni
  auteur, ni sujet ; leur origine est notée dans `themes/textures/LISEZ-MOI.md`
  (contrôle N7, attention).
- **Aucun personnage protégé, logo ni marque**, même redessiné (le renne au nez rouge, les personnages de films ou
  de dessins animés…). Contrôle T3 sur les noms ; **à l'œil** pour les dessins.
- **Laïcité** : aucun symbole religieux, même dans un thème de fête (crèche, ange, étoile de David, croissant, mitre et
  crosse…). Un Noël de Glacis montre la neige, le sapin, les guirlandes, les cadeaux, les lumières d'hiver. Contrôle
  T2 sur les noms et identifiants ; **à l'œil** pour les dessins.
- `auteur` : « Franck VARAULT ». Les dessins sont diffusés sous la licence du code de Glacis.

## 7. Méthode

1. **L'idée** en une phrase, la palette (4 couleurs), le sujet du fond, ce qui entoure l'accueil, le détail récurrent.
2. **Maquette** sur la vraie page (deux pistes contrastées, planche comparative), puis choix d'une piste.
3. **Le fichier** : un générateur `themes/<nom>.py` qui s'appuie sur l'atelier commun `themes/atelier.py` (sapins, houx,
   flocons, guirlandes, maisons…), sur le modèle de `themes/noel.py` ([`../themes/LISEZ-MOI.md`](../themes/LISEZ-MOI.md)) ;
   chaque dessin définit ses propres dégradés.
4. **Contrôle automatique** : `python build/verifier-theme.py fichier.json --rendu --apercus <dossier>` ; zéro erreur ;
   chaque point d'attention gardé est justifié.
5. **Contrôle à l'œil**, captures à l'appui :
   - écran d'accueil et Accueil à **1920 × 1080** et **1366 × 768** (et 1280 × 680 pour l'écran d'accueil) ;
   - un Tableau, un Rituel, Préparer, une fenêtre d'outil : le thème ne gêne aucun écran de travail ;
   - **mode léger**, **projection contrastée**, **édition Remplaçant** ;
   - une activité à texte long dans « En ce moment » (rien dessous) ;
   - **au vidéoprojecteur**, de loin, dans la salle éclairée ;
   - aucun personnage, logo ni symbole religieux dans les dessins.
6. **Diffusion** : seulement après validation.

## 7 bis. Thèmes livrés avec Glacis (20 novembre 2026)

- Un générateur de `themes/` qui définit **`pack_integre()`** fournit une collection **livrée avec Glacis** : `build/construire.py`
  l'appelle, la passe au contrôle (**une erreur arrête la construction**), puis l'insère dans la page (`THEMES_INTEGRES`).
- Dans l'appli, ses thèmes sont proposés dans **« Thèmes de Glacis »**, à côté de Glacis, sans collection à choisir. Ils se
  **masquent** (✕) et se réaffichent comme le thème d'origine ; ils ne se retirent pas et ne s'écrivent pas dans le dossier.
  Leur nom interne est préfixé (`glacis-noel/village`) ; un fichier importé qui prendrait le même nom garde sa place à côté
  (`-perso`).
- **L'import de fichiers reste** (Réglages, dossier `Glacis/themes`) pour les thèmes personnels ou de collègues.
- **Livrés** (ordre du calendrier, `ORDRE` dans chaque générateur) : **« Automne »** (`themes/automne.py`, essai 6.0.0-beta.28), **« Saint-Nicolas »** (`themes/saint_nicolas.py`, sans attribut
  religieux), **« Village sous la neige »** et **« Noël au coin du feu »** (`themes/noel.py`), **« Hiver »** (`themes/hiver.py`) ;
  essais 6.0.0-beta.24 (village) et 6.0.0-beta.25 (les trois autres) ; **peints à l'aquarelle** depuis le 21 novembre 2026
  (§ 2 bis).

## 8. Le contrôle automatique

`build/verifier-theme.py` (bibliothèque standard ; `--rendu` demande `rsvg-convert` et Pillow).

```
python build/verifier-theme.py "Thème - Noël.json"                  # contrôle
python build/verifier-theme.py "Thème - Noël.json" --rendu --apercus sorties/   # + rendu du fond, aperçus PNG
python build/verifier-theme.py --glacis                              # le thème Glacis (référence : aucune remarque)
python build/verifier-theme.py --essai                               # essai du contrôle (cas bons et mauvais)
```

- **ERREUR** : le thème ne se diffuse pas tel quel (code de sortie 1). **ATTENTION** : à regarder ; `--strict` les
  rend bloquantes.
- Les zones, clés de style, balises et attributs permis sont **relus dans `src/themes/`** : le contrôle suit
  l'application. L'état des zones (§ 2) est écrit dans le script : à mettre à jour si une zone change.
- Codes : **F** format, **N** nettoyage des dessins, **I** identifiants, **Z** zones, **C** couleurs, **P** poids et
  lenteur, **T** textes, **R** rendu du fond. Les seuils de R1 (agitation 0,12) sont indicatifs : ils se règlent sur les
  premiers vrais thèmes.
- Le contrôle **lit le code de Glacis** pour savoir si les corrections du § 9 sont là (`Themes.isoler`,
  `TH_ZONES_REDESSINEES`, arrêt du diaporama) et règle ses sévérités en conséquence (I1 à I5, Z2, Z5).
- Dessin à cuire (§ 2 bis) : filtres permis, seuils propres (P2 : 1 500 éléments, erreur à 4 000 ; **P6** : plus de
  60 groupes filtrés) ; **P5** : posé ailleurs qu'en fond ; `--rendu` mesure les zones calmes sur le dessin à plat.
- Vérifié le 20 novembre 2026 : `--essai` (30 cas, 33 depuis la maquette de l'aquarelle) ; le thème Glacis passe sans remarque ; les refus du contrôle
  (F1, F4, F6 à F9, N1) correspondent un à un aux refus de `Themes.valider` dans Chromium.

## 9. Défauts du moteur relevés et corrigés le 20 novembre 2026

Relevés en lisant le code et **reproduits dans Chromium** sur l'essai 6.0.0-beta.20 (sauf l'effacement des ornements
de la zone `date`, lu dans le code), puis **corrigés le même jour**. Le scénario `themes_moteur` les vérifie dans les deux éditions ; il échoue sur l'essai 20.

| | Défaut | Correction (`themes/themes-importes.js`, `themes/themes-de-base.js`, `themes/ornements.css`) |
|---|---|---|
| 🔴 ✅ | Les identifiants des dessins d'un thème entraient dans la page : un fond qui définissait `id="date"` prenait la place de la date | `Themes.isoler` : chaque copie posée (fond, scène, mascotte, ornements, formes, miniatures des Réglages) reçoit ses propres identifiants (`thm12-ciel`) et ses références `url(#…)` |
| 🟠 ✅ | Un dessin posé plusieurs fois répétait ses identifiants : si la première copie était masquée, ses dégradés disparaissaient partout | même correction |
| 🟠 ✅ | `style.doux` et `style.seyes` retirés à l'import | gardés par `Themes.valider` |
| 🟠 ✅ | Plusieurs scènes : fondu enchaîné sans fin, même en mode léger et en mouvement réduit | diaporamas (scène, bandeau, colonne) arrêtés sur la première image si `Mouv.reduit()` ; zoom lent de la scène « droite » coupé |
| 🟠 ✅ | Ornements des zones `date`, `nowIc`, `nextIc` effacés au rendu suivant | reposés aussitôt (`TH_ZONES_REDESSINEES`, observation de ces trois éléments) |
| 🟡 ✅ | Décor du thème inchangé en projection contrastée et à l'impression | impression (et mode impression) : ni fond, ni ornements, ni scène, ni mascotte ; projection contrastée : plus d'ornement sur les cartes ni de mascotte ; mode léger : filtre aquarelle retiré |
| 🟡 ✅ | Zones `top`, `sep`, `bas`, bandeau, colonne acceptées sans rien montrer | avertissement à l'import (`Themes.zonesMuettes`) ; le fichier reste accepté |
| 🟡 | Images matricielles (`<image>` en base 64) acceptées | **gardé** : elles servent aux thèmes personnels (photos) ; le contrôle les refuse pour un thème diffusé avec Glacis (§ 6) |
