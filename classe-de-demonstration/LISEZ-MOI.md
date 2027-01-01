# La classe de démonstration

Une classe de CP **entièrement inventée**, avec sa semaine du 9 au 13 novembre 2026, et une classe de **CM1-CM2**, la même semaine dans la même
école (`cm1-cm2/`). C'est la classe choisie à l'ouverture qui s'ouvre dans
l'Assistant (« Classe de démonstration ») et dans la page d'essai du site. **Aucun élève, aucune école, aucun résultat
n'est réel** ; aucun texte ne vient d'un manuel ou d'une œuvre protégée.

La classe est rangée ici **comme un vrai dossier Glacis** : mêmes dossiers, mêmes noms, mêmes formats
(`docs/reference/DONNEES.md`). On peut donc copier `dossier/` ailleurs, l'ouvrir avec Glacis et s'en servir.

| Dossier                                                      | Contenu                                                                                                                                                                                                                           |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dossier/`                                                   | la classe **avant** cette semaine : 24 élèves, plan de classe, emploi du temps, calendrier, fiches de préparation, cahier journal des quatre jours, suivi des jours passés, résultats, documents, tableaux et rituels enregistrés |
| `semaine/AAAA-MM-JJ/`                                        | pour chaque jour de classe, les fichiers **tels qu'ils sont ce soir-là** (appel, cantine, activités faites, notes, bilan)                                                                                                         |
| `cours-double/AAAA-MM-JJ/`                                   | la même classe **à deux niveaux**, le lundi suivant : seulement ce qui change, rubrique par rubrique (niveaux, emploi du temps, journée, suivi à 9 h 35) ; le reste vient de `dossier/`                                           |
| `<une autre classe>/dossier/`, `<une autre classe>/semaine/` | une autre classe à choisir à l'ouverture (`cm1-cm2/`), rangée de la même façon ; ses documents se dessinent dans son propre `sources/documents/` ; le nom du dossier est celui de la clé `classe` de ses gestes                   |
| `tutoriel-vivant.json`                                       | les gestes à faire pendant cette semaine : un jour, une heure, une consigne, où toucher, ce qui prouve que c'est réussi                                                                                                           |
| `sources/`                                                   | les pages HTML des documents imprimables, leur charte et `fabriquer.py`, qui les imprime en PDF                                                                                                                                   |

## Comment Glacis s'en sert

`build/construire.py` range `dossier/`, `semaine/`, `cours-double/` et les autres classes dans la page, compressés (paquet `paquet-classe-de-demonstration`).
À l'ouverture, `src/accompagnement/classe-de-demonstration.js` les pose dans un dossier **en mémoire**. Le ruban du bas
mène aux jours de la semaine, chacun à son heure, puis à la classe CP-CE1. Mercredi 11 novembre est férié : on y évalue
de chez soi, sans fichier du jour. La classe à deux niveaux s'ouvre dans une **copie** du dossier : en revenant à la semaine, le
visiteur retrouve la sienne.

**Une seule version de chaque jour est écrite : celle du soir.** Le matin s'en déduit, en ne gardant que ce qui est déjà
fini à cette heure. Pour changer une journée, il suffit donc de changer son fichier dans `semaine/`.

## Le tutoriel vivant

Des gestes à faire soi-même dans la classe, du plus simple (lundi) au plus précis (vendredi), puis à deux niveaux. Ils sont tous dans
`tutoriel-vivant.json` : le programme ne connaît aucun écran, il lit cette liste. **Pour suivre une nouvelle version de Glacis, on
change donc la liste, pas le programme.** Un geste s'écrit ainsi :

| Clé                               | Sens                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `jour`                      | son nom court ; son jour (l'heure est dans `jours`)                                                                                                                                                                                                                                                                                                                                         |
| `apres`                           | facultatif : le geste à réussir avant lui (« La lier » attend « Créer une séance »)                                                                                                                                                                                                                                                                                                         |
| `titre`, `consigne`, `decouverte` | ce qu'on lit : le geste, la situation, ce qu'il apprend une fois réussi                                                                                                                                                                                                                                                                                                                     |
| `tuile`, `icone`                  | la tuile illustrée de l'écran (`coeur/icones-illustrees.js`) et le pictogramme du tampon (`coeur/icones.js`)                                                                                                                                                                                                                                                                                |
| `pas`                             | les boutons du chemin, **du départ à l'arrivée** : `cible` (sélecteur CSS) et `geste` (la phrase). Le halo entoure le dernier qui se touche ; `:not(.on)` fait disparaître une étape déjà faite ; `apresPreuves: 1` garde une étape pour après la première preuve ; `zones: 2` la réserve aux pages où le volet tient à côté de l'écran, `zones: 1` aux plus étroites (vidéoprojecteur 4:3) |
| `aVoir`                           | facultatif : ce que la bulle ne doit pas cacher pendant et après le geste (sélecteur CSS)                                                                                                                                                                                                                                                                                                   |
| `reussite`                        | les preuves, dans l'ordre : `toucher` (on a touché cet élément), `voir` (il est à l'écran), `apparait` (il y en a un de plus)                                                                                                                                                                                                                                                               |

**Une autre classe** a son tutoriel dans `autresClasses` : `classe` (le nom de son dossier), `nom`, `resume`, ses `jours` et ses `gestes`. Un
geste qui existe au CP s'écrit `{ "reprend": "appel" }`, suivi seulement de ce qui change. Dans le texte d'`accueil`, `{nombre}` devient le nombre de gestes de la classe, en lettres. Passer d'une classe à l'autre rouvre la page ;
chacune se retrouve comme le visiteur l'a laissée, jusqu'à ce qu'il ferme l'onglet.

`retours` dit quoi faire quand aucun bouton du chemin ne se touche (fermer la fenêtre, ouvrir le menu). À chaque version :
`python3 tests/cibles.py tutoriel_vivant` joue tous les gestes et nomme celui qui ne marche plus ; `python3 tests/logique.py`
vérifie que la liste se tient. En ligne, une phrase corrigée paraît dès que le site est republié
(`docs/CONSTRUCTION_ET_EDITIONS.md`).

## Les choix pédagogiques

- **Lecture** : progression du guide _Pour enseigner la lecture et l'écriture au CP_ (Éduscol). Fin de période 1 acquise ;
  « v » le lundi et le mardi, « ch » le jeudi et le vendredi. Le découpage par semaine n'est pas dans le guide. Tout
  texte destiné aux élèves se lit avec les seuls sons étudiés ; les lettres muettes sont en gris.
- **Français et mathématiques** : programmes du _Bulletin officiel_ du 31 octobre 2024. Nombres jusqu'à 59, groupements par
  dix, une dizaine de problèmes dans la semaine.
- **Le temps, la matière** : programmes de CP en vigueur à la rentrée 2026 (histoire-géographie et enseignement moral et
  civique, _Bulletin officiel_ du 28 mai 2026 ; sciences et technologie, 11 juin 2026). Au CP, on reconnait l'eau solide et l'eau
  liquide ; observer la glace qui fond est au programme du CE1.
- **Emploi du temps** : semaine de quatre jours, 8 h 30 à 16 h 30, volumes proches de l'arrêté des horaires. Mercredi
  11 novembre est férié.
- **CP-CE1** : douze des mêmes prénoms, à l'aise en lecture, passent en CE1 ; quatre créneaux du matin ont deux activités, l'enseignant alterne.
  « p » vient après « ch » dans le guide d'Éduscol ; avoir au présent, problèmes, addition posée : programme de cycle 2 de 2024.
- **CM1-CM2, les programmes ne sont pas les mêmes pour les deux niveaux en 2026-2027.** Français et mathématiques : _Bulletin officiel_ 16 du
  17 avril 2025, pour les deux. Histoire-géographie et EPS : CM1, BO 22 du 28 mai 2026 ; CM2, BO 31 du 30 juillet 2020. Sciences : CM1, BO 24 du
  11 juin 2026 ; CM2, BO 25 du 22 juin 2023. Langues : CM1, BO 12 du 19 mars 2026 ; CM2, BO 31 de 2020. Source : « Enseigner au cycle 3 » (Éduscol).
- **CM1-CM2, l'organisation** : les deux niveaux ont toujours une activité à la même heure, et l'enseignant en mène une (`avec`). Sciences
  (1 h 30) et arts (1 h 10, musique comprise) restent sous les deux heures hebdomadaires de l'arrêté du 9 novembre 2015 : l'histoire et la
  géographie, une commémoration et une évaluation prennent plus de place cette semaine-là, d'autres semaines compensent.
- **CM1-CM2, les textes** : _Le Loup et le Chien_ (La Fontaine) et la lettre de Jules Ferry aux instituteurs (17 novembre 1883, un extrait)
  sont du domaine public. La fable est relue sur Vikidia ; l'extrait de la lettre est comparé mot à mot aux textes de vie-publique.fr et de
  info.gouv.fr. Loi de 1833 : article 9, toute commune, seule ou avec ses voisines, entretient une école primaire.
- **Chaque séance liée** à sa fiche de préparation, à son document et à son tableau quand elle en a un.

## Modifier la classe

- **Une donnée** (élève, activité, note) : changer le fichier `.json`, puis `python3 build/construire.py`.
- **Un document** : changer sa page dans `sources/documents/`, puis `python3 classe-de-demonstration/sources/fabriquer.py
"nom du document"` (paquets `playwright`, `fonttools` et `brotli`). L'outil s'arrête si une page déborde. Le PDF
  se range dans le dépôt : la construction ne lance pas de navigateur.
- **Un tableau, un rituel** : l'enregistrer depuis Glacis et déposer le fichier dans `dossier/documents/`.
- **Contrôler** : `python3 tests/logique.py` (les fiches, documents et tableaux cités existent, le matin se déduit du
  soir), puis `python3 tests/cibles.py assistant_demonstration version_en_ligne tutoriel_vivant`.

Garder ces fichiers légers : tout ce qui est ici voyage dans la page de Glacis (une cinquantaine de Ko au plus par PDF, sans photo).

## Licences

Les textes, fiches et documents sont publiés sous la licence de Glacis (`LICENSE`). Les petits dessins viennent
d'**OpenMoji** (CC BY-SA 4.0, voir `vendor/banque-cp/SOURCE.md`) et sont crédités au pied des pages ; l'écriture cursive est
la police **Marelle Bâton** du ministère de l'Éducation nationale (licence OFL 1.1, `sources/polices/`).
