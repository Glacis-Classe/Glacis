# preparer/ : préparer la journée, la semaine et les fiches

L'onglet **Préparer** réunit tout ce qui se modifie en dehors de la projection : « Ma journée » (Le jour, La semaine,
l'emploi du temps en grille horaire, le cahier journal), les **fiches de préparation**, et des **outils** qui fabriquent des
fiches à imprimer (modèles d'écriture, graphisme, conjugaison, horloges, cartes, compteurs de réussite, plan de classe,
structure de l'école).

## Par où commencer la lecture

1. `preparer.js` : l'onglet et le **registre des outils** (`Preparer.declarerOutil`) : chaque outil s'y inscrit.
2. `ma-journee.js` : l'écran « Ma journée » (`Preparer.declarerJournee`).
3. `edt-grille.js` : la grille horaire (son axe, ses places, ses cartes et ses colonnes dans `edt-grille-axe.js`, `-places.js`, `-cartes.js`, `-colonnes.js` ; gestes dans `edt-grille-gestes.js`, `-bandes.js` et `-ajouts.js` ; panneau d'édition dans `edt-grille-panneau.js`, `-panneau-actions.js`, `-matiere.js` et `-presence.js`, avec l'enseignant ou en autonomie).

## Les modules principaux

| Module | Rôle |
|---|---|
| `apres-classe.js` (ses parties `apres-classe-reports.js` et `apres-classe-preparation.js`, son module `apres-classe-html.js`) | « Le jour » : le bilan de la journée finie, la préparation du jour suivant, les reports (`Apres`) |
| `edt-semaine.js`, `edt-periodes.js`, `edt-horaires.js`, `edt-chrono.js`, `edt-impression.js` | la semaine, les périodes particulières, le volume horaire et les horaires officiels, le calque de chronobiologie, l'impression de l'emploi du temps |
| `edition-creneaux.js`, `ressources.js`, `annuler.js` | modifier un créneau sur la carte ; joindre des ressources à une activité ; annuler les 20 derniers changements |
| `fiches-preparation.js` (et ses modules `fiches-liste.js`, `fiches-editeur.js`, `fiches-saisie.js`, `fiches-impression.js`, `bilan-de-la-fiche.js`) | les fiches de préparation simplifiées (`FichesPrep`) |
| `fiches-accueil.js` | les fiches vues de la journée : une phase devient une étape de la séance ; la consigne d'une phase réécrite depuis l'Accueil |
| `modeles-ecriture.js` (et ses modules `modeles-ecriture-dessin.js`, `-donnees.js`), `graphisme.js` (et ses données `graphisme-donnees.js`), `conjugaison.js` (et ses modules `conjugaison-donnees.js`, `-moteur.js`, `-choix.js`, `-fiche.js`), `horloges.js`, `cartes.js` (et ses modules `cartes-geographie.js`, `-dessin.js`, `-formulaire.js`), `compteurs.js`, `compteurs-formes.js`, `compteurs-dessin.js` | les générateurs de fiches ; chacun est un outil de Préparer |
| `plan-de-classe.js` (ses parties `plan-de-classe-formulaire.js`, `-placement.js`, `-prenoms.js`, `-sorties.js`, et ses modules `-donnees.js`, `-dessin.js`, `-disposition.js`, `-import.js`), `structure-ecole.js` (ses parties `structure-ecole-recherche.js`, `-propositions.js`, `-classes.js`, et ses modules `-calcul.js`, `-html.js`) | le plan de la salle ; les effectifs et les scénarios de répartition |
| `aide.js` | les bulles du « ? » de Préparer |

## Ce que ce dossier ne fait pas

- Il ne tient pas le **modèle** de l'emploi du temps ni l'écran de la journée : c'est `journee/`
  (`journee/edt-modele.js`). Préparer y écrit par ses fonctions publiques (« chacun chez soi »).
- Il ne contient pas les pièces d'impression communes (aperçu A4, barre de sortie, PDF) : elles sont dans `documents/`.
- `preparer.js` ne connaît que ses outils : la grille horaire est dessinée par `edt-grille.js`, qui est employée par
  « Ma journée », pas par l'onglet.
