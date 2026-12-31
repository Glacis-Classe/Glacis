# lecture/ : les syllabes et la progression de lecture

Ce dossier ne dessine aucun écran : il fournit à la lecture ses **règles et ses listes**, et le **coloriage d'un document**
(PDF, Word, LibreOffice). Il sait couper un mot en syllabes,
repérer les lettres muettes, et dit quels graphèmes (lettres ou groupes de lettres qui font un son) la classe a déjà étudiés.

## Par où commencer la lecture

1. `syllabes.js` : découpe un mot en syllabes (écrites ou orales) et repère les lettres muettes. Les corrections de
   l'enseignant s'écrivent « to-ma-te » (tirets = coupures) et « tem(ps) » (parenthèses = lettres muettes).
2. `graphemes-etudies.js` : la liste, **commune à toute la classe**, des graphèmes et des règles de lecture déjà
   étudiés (donnée `graphemes`, fichier `reglages/graphemes-etudies.json`). C'est le seul module qui l'écrit.
3. `pdf-colorier.js` : donne leurs couleurs (et leurs ponts) aux syllabes d'un PDF, sans toucher à sa mise en page. Il
   enchaîne quatre temps, un module chacun : relever les signes de la page (`pdf-signes.js`), en refaire un texte
   (`pdf-texte.js`), choisir la couleur de chaque lettre (`couleurs-du-texte.js`), réécrire la page (`pdf-reecriture.js`).
4. `word-colorier.js` et `odt-colorier.js` : la même chose pour un `.docx` et un `.odt`. Chacun lit l'encre de chaque passage
   (`word-encres.js`, `odt-encres.js`), puis coupe le texte là où la couleur change (`document-colorie.js`).

## Les modules

| Module | Rôle |
|---|---|
| `syllabes.js` | le calcul : découpage et lettres muettes |
| `syllabes-unites.js` | le calcul, les unités d'un mot (partie de `Syllabes`, par `declarerPartie`) |
| `syllabes-donnees.js` | les listes qu'il emploie : mots irréguliers, lettres finales, voyelles nasales (données seulement) |
| `syllabes-lexique.js` | environ 2 000 mots de plus qui échappent aux règles, et ceux qui se lisent de deux façons (données tirées de Lexique 3.83) |
| `syllabes-blocs.js` | les « blocs Lecture Piano » : feuille, lu-nette, po-li-tesse |
| `mots-connus.js` | les mots dont le découpage a été contrôlé : les autres sont signalés à l'enseignant |
| `syllabaire-donnees.js` | les graphèmes (attaques, voyelles, finales), les règles et l'ordre d'une progression ; le tirage au hasard évite les rencontres que les élèves ne savent pas encore lire |
| `graphemes-etudies.js` | ce que la classe a déjà étudié |
| `couleurs-du-texte.js` | pour chaque caractère d'un texte, la couleur de sa syllabe ou celle des lettres muettes |
| `mots-choisis.js` | les mots que l'enseignant a choisis : un numéro de page ou de paragraphe, un rang, et ce qu'il y pose (couleurs, ponts, les deux) |
| `teintes.js` | une teinte de syllabe : sa couleur, et son trait en noir et blanc (gras ; creux dans un PDF, sur fond gris dans un Word) |
| `pdf-colorier.js` | colorier un PDF : l'enchaînement, et le bilan (lettres coloriées, signes illisibles) |
| `pdf-bibliotheque.js` | ouvrir et enregistrer un PDF, lire ses objets (cœur de @cantoo/pdf-lib, chargé au premier PDF) |
| `pdf-ordres.js` | découper le contenu d'une page en ordres de dessin |
| `pdf-etat.js`, `pdf-encres.js` | suivre la place, la police et l'encre au fil des ordres |
| `pdf-polices.js` | la lettre et la largeur de chaque signe d'une police |
| `pdf-signes.js` | relever chaque lettre écrite, avec sa place et son encre |
| `pdf-texte.js` | remettre les signes bout à bout : espaces et retours à la ligne |
| `pdf-reecriture.js`, `pdf-ponts.js` | réécrire la page avec les couleurs ; dessiner les ponts |
| `pdf-mots.js` | où chaque mot est écrit sur sa page, et les zones à laisser telles quelles |
| `encre-sombre.js` | une encre assez foncée pour être recoloriée, un fond trop foncé, une police de pictogrammes |
| `document-colorie.js` | commun à Word et à LibreOffice : couper le texte, séparer les ponts d'un petit vide, choisir le fond d'une syllabe, tenir le bilan, refaire le fichier |
| `word-colorier.js` | colorier un document Word |
| `word-encres.js`, `word-tableaux.js`, `word-formes.js`, `word-theme.js` | l'encre et le fond d'un passage, d'après ses styles, son tableau, sa forme et le thème du document |
| `odt-colorier.js`, `odt-encres.js` | colorier un document LibreOffice ; l'encre et le fond d'un passage |

## Ce que ce dossier ne fait pas

- Il n'a **aucun écran** : le tableau Lecture et le syllabaire sont dans `tableaux/` (`lecture.js`, `lecture-syllabaire.js`),
  qui emploient ce dossier.
- Il n'ouvre ni n'enregistre aucun fichier de lui-même (sauf la liste des graphèmes étudiés) : des mots entrent, des
  syllabes sortent ; les octets d'un document entrent, ceux du document colorié sortent. L'extraction du texte d'un document est dans `tableaux/lecture-extraire.js`.
