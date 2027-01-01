# journee/ : l'Accueil, la journée et l'emploi du temps (le modèle)

C'est l'écran qu'on a sous les yeux toute la journée : l'**Accueil** (une grille de widgets : « En ce moment », « Ensuite »,
Journée, Horloge, Date…), le **déroulé de la journée** (où en est-on, quelle activité valider), et le **modèle** de l'emploi du
temps (types d'activités, plan d'un jour, semaines A et B, périodes particulières). On y trouve aussi les cahiers journaux
Word et le rapport de la semaine.

## Par où commencer la lecture

1. `deroule.js` : le **déroulé** (`etatJournee`, `Deroule`) : le modèle de la journée, sans écran ; les gestes de
   l'enseignant (valider, passer, reprendre…) en sont une partie, écrite dans `gestes-du-deroule.js`. En cours double, chaque
   niveau a sa place : `avance-par-niveau.js` (où il en est), `gestes-par-niveau.js` (ses gestes), `bilan-par-niveau.js` (ses
   activités à noter). Avec l'enseignant ou en autonomie : `presence-enseignant.js` lit le réglage de chaque niveau,
   `reglages-de-la-presence.js` l'écrit, `presence-en-texte.js` le met en toutes lettres pour Word et Excel, et `relais.js`
   annonce le passage d'un niveau à l'autre. La **séance** d'une activité se lit par `seance-preparee.js` : écrite dans le cahier
   journal, ou venue d'une fiche de préparation, dont les phases deviennent les étapes ; `seance-suivie.js` y ajoute ce qui est
   coché et le temps qui passe.
2. `rendu.js` : l'écran de la journée (la barre de menus, « En ce moment », « Ensuite », le widget Journée) ; les pièces
   des cartes sont dans `carte-moment.js`. Le widget Journée est dans `journee-affichee.js` : `demi-journee.js` range le jour
   en rangées, `cellule-de-la-journee.js` dit ce que montre une activité, `liste-journee.js` (debout) ou `bandeau-journee.js`
   (couché) l'écrit, `activite-depliee.js` l'ouvre, `taille-de-la-journee.js` cherche la plus grande taille qui tient.
3. `widgets.js` : le moteur de l'Accueil, une grille de 4 × 4 cases ; chaque widget se **déclare** (`Widgets.declarer`) dans
   `widgets-types.js` et les modules `widgets-*.js` ; `widgets-installer.js` installe la grille une fois tous déclarés.

## Les modules principaux

| Module                                                                                                                                                                                       | Rôle                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edt-modele.js`                                                                                                                                                                              | le modèle de l'emploi du temps, **sans écran** (`EdtDonnees`) ; propriétaire de `reglages/emploi-du-temps.json` et de `cahier-journal/journees.json`                                                       |
| `edt-excel.js`, `edt-excel-grille.js`, `edt-excel-export.js`, `feuilles-excel-edt.js`, `edt-reglages.js`                                                                                     | l'emploi du temps et Excel (import et export à la demande ; lecture d'une grille à jours en colonnes) ; la section « Fichier Excel » des Réglages                                                          |
| `cahier-journal.js`, `editeur-plan-gestes.js`, `suivi-activite-en-cours.js`, `lecture-cahier-journal.js`, `cahier-journal-word.js`, `action-cahier-journal.js`, `archives-cahier-journal.js` | lire les cahiers journaux Word, modifier une journée (en gardant l'activité en cours), créer le fichier de la semaine, archiver les journées passées                                                       |
| `cours-double.js`, `consignes-a-montrer.js`, `consignes-du-jour.js`, `ecrire-les-consignes.js`, `morceaux-des-consignes.js`, `volet-d-autonomie.js`                                                                                               | les consignes en grand pour les élèves qui travaillent seuls : l'écran, ce qu'il faut montrer (sans écran), celles du jour, les écrire, les mêmes à côté des Tableaux et des Rituels (le volet)                                                                     |
| `configuration-classe.js`                                                                                                                                                                    | le choix du niveau de la classe                                                                                                                                                                            |
| `pieces-jointes.js`, `visualisation.js`, `seances-liees.js`                                                                                                                                  | documents, consignes, sites, séances et fiches joints à une activité ; leur ouverture                                                                                                                      |
| `journee-faites.js`, `rapport.js`                                                                                                                                                            | le rapport de la journée et de la semaine                                                                                                                                                                  |
| `glisser-creneaux.js`, `identifiants-creneaux.js`                                                                                                                                            | glisser les créneaux dans les listes, garder leurs identifiants                                                                                                                                            |
| `carte-moment.js`, `activites-du-moment.js`, `progression-activite.js`, `lignage.js`, `action-valider.js`                                                                                    | les cartes « En ce moment » et « Ensuite », le lieu et les documents d'une activité, le temps de l'activité (fin annoncée, à valider), le calage sur les lignes Seyès, l'action « Valider » de l'assistant |
| `widgets-classe.js`, `widgets-culture.js`, `widgets-francais.js`, `widgets-niveaux.js`                                                                                                       | les widgets : outils de la classe, culture et découverte, mot et phrase du jour, rituels de tous niveaux                                                                                                   |
| `culture-ephemeride.js`, `culture-oeuvres.js`                                                                                                                                                | les données de deux widgets (faits du jour, œuvres du domaine public)                                                                                                                                      |

## Ce que ce dossier ne fait pas

- Il n'a **pas d'écran pour modifier** l'emploi du temps ni les journées préparées : cela se fait dans **Préparer**
  (`preparer/`), pour que la projection reste propre. `journee/` n'en tient que le modèle. Seul l'Accueil se modifie
  (« Modifier l'accueil » : déplacer, redimensionner, retirer, ajouter un widget).
- Il ne connaît pas le bilan de fin de journée de Préparer (`preparer/apres-classe.js`) : celui-ci s'inscrit auprès de
  `deroule.js` (`EcranJournee`), qui ne l'importe pas.
- Il ne dessine pas les fiches ni les tableaux : il les ouvre.
- `edt-modele.js` est « le bas du dossier » : les autres modules s'appuient sur lui.
