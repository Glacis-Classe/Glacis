# Rituels progressifs — version 4.8

La progression en cinq périodes est une proposition pédagogique, pas une
transcription officielle du calendrier des programmes. Elle ne déduit aucun acquis
de la date. Les programmes annuels et les livrets Éduscol restent le cadre ; les
objectifs de toutes les périodes d'un même niveau sont accessibles pour adapter
la programmation de la classe.

**Simplification (novembre 2026) :** la période n'est plus choisie à
l'écran. Elle suit le calendrier (période scolaire en cours) et ne sert que de **conseil** :
objectifs regroupés « Conseillés en période k », nombres proposés par défaut. L'objectif
choisi est **unique** par domaine (il ne change plus avec la période, ce qui évitait des
conflits). En Calcul mental, en Problèmes et dans Explorer un nombre (nombre proposé),
**« Nombres jusqu'à »** limite les nombres utilisés (vide : conseil de la période) pour s'adapter au groupe. La période reste
réglable par programme (`RitProgression.periodeChanger`, séances enregistrées : `periodeFixe`).

**Série toujours complète (16 novembre 2026).** `ritSerieCalculs` (`rituels/progression.js`) construit la série du Calcul
mental et de la fluence « Procédure travaillée » : calculs différents d'abord, avec les nombres demandés ; s'il y en a
moins de 6 (ou moins que le nombre demandé), les nombres s'élargissent par seuils (`RIT_SEUILS`) sans dépasser la fin
d'année du niveau ; un objectif dont les nombres ne dépendent pas de la limite garde les siens ; enfin la série est
complétée par des reprises non voisines (`ritCompleter`). La série porte `jusqua` (plus grand nombre) et `limite`
(limite demandée) : quand `jusqua` dépasse `limite`, l'écran prévient (`.rpLim` : « Nombres jusqu'à 10 » est trop petit
pour cet objectif, cette série va jusqu'à 20). Balayage du 16 novembre : 20 160 séries (6 niveaux, 3 paliers,
5 périodes, limites vide / 5 / 10 / 20 / 50 / 100 / 1 000, tous les objectifs, 6 / 9 / 12 calculs), toutes complètes.

## Utilisation

### Navigation regroupée

Les entrées habituelles sont Calcul mental, Flash Maths, Explorer un nombre,
Lecture flash, Mot et phrase du jour et Problèmes. (« Mon rituel de Maths » et
« Mon rituel de Français », ajoutés en 4.8, ont été retirés à la demande ;
une ancienne séance qui les contenait s'ouvre sans eux.)
Avec ces deux onglets visibles, les libellés Explorer, Lecture et Mot et phrase
sont raccourcis pour conserver la barre sur une ligne ; leur fonction reste identique.

- Dans **Calcul mental**, le menu **Activité** choisit Calcul réfléchi ou Fluence.
- Dans **Explorer un nombre**, le menu **Vue** choisit Cartes ou Fleur. Changer
  de vue conserve le nombre ; « Garder » le conserve pour les deux vues.
  Les anciens verrous distincts sont préservés et signalés s'ils portent sur des
  nombres différents. Les deux présentations restent imprimables.
- Cliquer sur **la date du bandeau** ouvre les activités de date. Elles ont leurs
  propres réponses et un choix de niveau indépendant, sans changer la série ni
  le chronomètre du rituel en arrière-plan. Le calendrier reste accessible.
- **Flash Maths** est visible par défaut en GS/CP. L'engrenage permet de l'activer
  ou le masquer pour chaque niveau ; les autres choix d'onglets restent communs.
- Les anciens choix « Fluence » ou « Fleur » sont redirigés vers leur nouvelle
  entrée. Les séries, les bilans, les cinq périodes et les réglages sont conservés.

### Sauvegarder une séance complète

Dans Rituels, l’**icône de sauvegarde** à droite, près du rouage, enregistre une
séance nommée et colorée. Connecter d’abord le dossier « Glacis » dans Réglages.
Tous les onglets visibles du niveau sélectionné sont réunis dans la séance :
période, objectifs, palier, options, séries de calcul et de fluence, nombre
(cartes et fleur), problème, liste et ordre de lecture, carte Flash en cours,
mot et phrase du jour, rituels Maths et Français au CP. Les contenus des onglets non encore visités sont préparés
à l'enregistrement. La carte Flash suivante reste un nouveau tirage.

Ouvrir le menu **Séances** à gauche, puis cliquer sur un nom pour retrouver la
préparation. Le crayon permet de renommer, changer la couleur ou remplacer la
préparation. La corbeille supprime une séance après confirmation ; une annulation
ne change ni le fichier ni la liste.
Les réponses dévoilées de l'écran sauvegardé sont retrouvées ; un chronomètre
reprend en pause. Les bilans et les objectifs déjà enseignés restent ceux de la
classe au moment de l'ouverture. Le mot et la phrase sont replacés dans la journée
affichée, sans remplacer ses autres informations. Une séance d'un niveau absent
d'un cours multiple est refusée.

Les fichiers `.rituels.json` sont rangés dans **documents/rituels**, inclus dans
les sauvegardes générales. Le menu est commun aux niveaux, avec le niveau
et la période indiqués sous chaque nom. Chaque séance porte sur le niveau sélectionné
lors de son enregistrement.

### Enregistrer une fiche en PDF

À côté d'**Imprimer**, **Enregistrer en PDF** est disponible pour le calcul
réfléchi, la fluence, les cartes du nombre, la fleur et la lecture flash, ainsi
que les problèmes. Il reprend les mêmes options : une ou deux fiches par page,
corrigé quand il est proposé. Valider puis choisir le nom et l'emplacement ; si
le navigateur ne propose pas ce choix, le fichier est téléchargé. Tout se fait
localement. Flash Maths et Mot et phrase n'avaient pas de fiche imprimable et
ne proposent pas d'export PDF dans cet essai.

### Commandes compactes et bandeau des réglages

Les commandes communes ont le même dessin : œil ouvert pour montrer, œil fermé
pour cacher ; cadenas ouvert pour une série libre et fermé pour une série gardée ;
dé jaune ambré pour un nouveau tirage ; imprimante pour imprimer, imprimante + **PDF** pour
exporter. **Suivant** reste une commande courte et chaque bouton a une infobulle
et un nom accessible. Lecture flash et Flash Maths permettent de cacher ce qui
vient d'être montré avec le même bouton d'œil.

La petite **flèche** centrée sous le bandeau l’ouvre ou le replie uniquement au clic
(ou au clavier), avec une animation progressive de la hauteur et de l’opacité.
Un second clic peut inverser le mouvement. La préférence système de réduction
des animations est respectée. Le bandeau ne se ferme pas quand la souris
s’éloigne. Ce choix reste
personnel à l'affichage : une sauvegarde de séance ne le mémorise pas et l'ouverture
d'une ancienne séance ne le modifie pas.

Les onglets, le menu **Séances**, l’icône de sauvegarde et le rouage sont réunis
sur la même ligne. L’icône seule et le rouage restent à droite. La liste défile verticalement si elle est
longue. Un clic extérieur ou Échap ferme le menu ; les flèches du clavier
permettent de parcourir ses commandes sans agir sur le rituel derrière.

### Progression dans l'année

1. Choisir le niveau. La période en cours vient du calendrier (conseil seulement).
2. Choisir l'objectif du calcul ou du problème. La liste regroupe les objectifs
   conseillés par période ; tous restent disponibles. Au besoin, limiter les nombres
   (« Nombres jusqu'à »).
3. Choisir Apprendre, S'entraîner ou Revoir. L'exemple est expliqué en apprentissage,
   facultatif en entraînement, retiré en révision. Pour les problèmes, les aides,
   la représentation et la correction sont des commandes indépendantes.
4. Ouvrir la fiche pédagogique pour indiquer les objectifs déjà enseignés et les
   tables construites. Revoir utilise exclusivement ces objectifs, avec au plus
   trois priorités : À reprendre, À consolider, puis bilans les plus anciens.
5. Renseigner au besoin un bilan collectif. Il est daté et reste distinct d'une
   évaluation individuelle. Un bilan indique qu'un objectif a été enseigné ;
   il ne certifie pas une maîtrise. En révision, il porte sur les objectifs de la série.

Les aides et l'approfondissement gardent le même objectif et le même niveau.
Approfondir demande une justification ou une comparaison ; il n'importe aucun
contenu de la classe supérieure. Avec aide propose des appuis, autorise une trace
ou du matériel et réduit certaines quantités des problèmes complexes.

## Plus grands nombres, d'après le programme (janvier 2027)

`RIT_ANNEE[niveau].n` donne le plus grand nombre proposé par période. Le programme fixe des bornes « au plus tard » au cycle 2
(BO du 31 octobre 2024) et « au plus » au cours moyen (BO n° 16 du 17 avril 2025) :

| Niveau | P1 | P2 | P3 | P4 | P5 | Le texte |
|---|---|---|---|---|---|---|
| CP | 10 | 59 | 100 | 100 | 100 | 59 au plus tard en P2, 100 au plus tard en P3 |
| CE1 | 199 | 1 000 | 1 000 | 1 000 | 1 000 | la centaine dès le début de P1, mille au plus tard en P2 |
| CE2 | 1 999 | 10 000 | 10 000 | 10 000 | 10 000 | au-delà de mille dès le début de P1, 10 000 au plus tard en P2 |
| CM1 | 9 999 | 9 999 | 999 999 | 999 999 | 999 999 | quatre chiffres au plus en P1 et P2 |
| CM2 | 999 999 | 999 999 | 99 999 999 | 999 999 999 | 999 999 999 | six chiffres au plus en P1 et P2 |

Les valeurs 10, 199 et 1 999 de la période 1, et celles du CM2 en période 3, sont des choix de Glacis. Au cours moyen, dès la
période 2, le nombre proposé est tour à tour un grand entier et un décimal (`nombre-de-la-periode.js`).
Les problèmes « fraction d'une quantité » commencent au CM1 (une part : un tiers de 12) ; au CM2, plusieurs parts (deux tiers de 12).

## Exemple CP

| Période proposée | Calcul mental : nouveaux points d'appui | Problèmes : élargissement |
|---|---|---|
| 1 | Petits ajouts/retraits, compléter à 5 | Tout, résultat d'un ajout/retrait |
| 2 | Compléter à 10, doubles | Partie inconnue |
| 3 | Passage par 10, doubles proches | Ajout ou retrait inconnu |
| 4 | Ajouter/retirer une dizaine | État initial, groupes égaux |
| 5 | Compensation pour +9, choix de stratégie | Partages, groupements, deux transformations |

Une nouvelle relation peut être travaillée avec de petits nombres, y compris en
fin d'année. Les plafonds proposés pour les problèmes sont donc distincts de ceux
de numération. Flash Maths, Nombre du jour et Fleur évoluent également dans l'année.
Les représentations de dizaines et les questions du nombre du jour arrivent
progressivement. Les décimaux sont proposés au CM à partir de la période 2, en alternance avec de grands entiers ;
au CE1 et au CE2, une fraction se complète à l'unité, sans calculer la fraction d'une quantité.

## Fluence

Les séries séparent faits additifs, faits multiplicatifs et procédure travaillée.
Le chronomètre est facultatif et retiré en GS. Les égalités multiplicatives ne
contiennent pas d'inconnue ambiguë dans `? × 0 = 0`.
Les repères nationaux de fin d'année ne sont affichés que pour les tâches et durées
correspondantes. Une série limitée à certaines tables n'est pas un étalonnage
national. Une procédure unique en trois minutes n'est pas assimilée au protocole
des calculs variés du programme. La projection et la saisie sur ardoise ajoutent
des contraintes : l'application ne délivre aucun diagnostic automatique.

## Conservation et compatibilité

Les séries sont conservées par rituel, niveau, période, objectif, mode, palier
et sélection des tables. Les objectifs enseignés et bilans restent propres au niveau,
y compris en cours double ou triple. Les préférences existantes ne sont pas effacées.
Les anciens verrous sans période/objectifs sont conservés et consultables dans
la fiche pédagogique ; ils ne s'appliquent plus automatiquement à un nouveau contexte.
Les séries courantes restent imprimables. L'impression d'un problème donne l'énoncé
sans aides ; la correction reste facultative dans la boîte d'impression.

## Sources et statut

- Programmes mathématiques C1/C2 : BO du 31 octobre 2024 ; C3 : BO du 17 avril 2025.
- Éduscol : livrets d'accompagnement par niveau, recommandations résolution de
  problèmes et calcul mental (ressources consultées pour la recherche du 30 octobre).
- Cadres de Vergnaud, travaux sur structures/langage, mémorisation et choix de
  stratégies : synthèse de recherche préalable. Les effets d'études situées ne sont
  pas présentés comme des garanties de gains pour l'application.
- Les cinq périodes, le choix de trois priorités de reprise et les interfaces
  sont des décisions de conception ajustables ; aucune validation expérimentale
  de cette application n'est revendiquée.

## Validation

`tests/rituels_progression.py` couvre début/fin CP, changements de niveau et de
période, modèle facultatif, séries gardées et rechargement, révision réservée aux
objectifs enseignés, calculs générés, banques de problèmes, aides indépendantes,
fluence homogène et cours double. Parcours en deux éditions et deux résolutions.
La liste complète de tests reste dans `tests/tout.py`.
