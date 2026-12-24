# Contribuer à Glacis – Ma classe

Glacis est un logiciel de classe conçu et développé par un enseignant de CP, **Franck VARAULT**. Il est partagé sur
La Forge des communs numériques éducatifs pour que d'autres enseignants puissent l'utiliser, le lire et le signaler
quand quelque chose ne va pas.

## Ce qui est bienvenu

- **Les signalements** : une erreur, un bouton qui ne répond pas, un texte qui n'est pas clair, une fonction qui
  manque pour votre classe. Ouvrez un ticket avec le modèle « Signalement » ou « Idée » ; ils sont lus et classés.
- **Les retours d'usage** : ce qui marche bien en classe, sur quel poste, avec quel vidéoprojecteur.
- **Les corrections de fautes** dans les textes et la documentation, proposées dans un ticket (copiez la phrase et sa
  correction).
- **Les relectures critiques** : si vous lisez le code et repérez une faiblesse (sécurité, enregistrement des données,
  application Windows), décrivez-la dans un ticket, même brièvement. Une faille se signale en ticket confidentiel (voir
  plus bas).

## Ce qui n'est pas accepté pour le moment

**Les contributions de code** (demandes de fusion) ne sont pas acceptées pour le moment. Glacis est jeune et je le
développe seul : je veux encore le piloter selon mes choix pédagogiques et essayer moi-même chaque changement en classe
avant de le publier. C'est aussi une aventure que j'ai envie de mener à ma façon et un projet personnel auquel je tiens.
Une demande de fusion sera fermée avec un remerciement, sans jugement sur sa qualité. Ce choix pourra changer : cette
page en sera alors mise à jour.

Vous pouvez néanmoins **copier le dépôt et le modifier pour vous**, dans le cadre de la licence (fichier
[`LICENSE`](LICENSE)). Le nom « Glacis » et son usage sont encadrés par [`MARQUE.md`](MARQUE.md).

## Noyau garanti et écrans évolutifs

Glacis distingue ce qui doit rester stable de ce qui peut évoluer. Les chemins sont ceux de `src/` ; le détail est dans
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

| Partie | Dossiers de `src/` | Engagement |
|---|---|---|
| **Noyau garanti** : Accueil, Tableaux, Rituels, Outils, Élèves, Calendrier, Documents, Préparer, Remplaçant, Lecture | `journee/` (la journée et l'Accueil), `tableaux/`, `rituels/`, `outils/`, `eleves/`, `calendrier/`, `documents/`, `preparer/`, `remplacant/`, `lecture/` | La **stabilité passe d'abord** : on y corrige sans changer ce que l'enseignant a appris, un fichier enregistré avec une version se relit avec la suivante, un changement de gestes ou de format s'annonce dans les notes de version et se prouve par les scénarios avant d'être publié. |
| **Écrans évolutifs** : Atelier, Résultats, Applis, Thèmes, Accompagnement | `atelier/`, `resultats/`, `applis/` (et les applis intégrées), `themes/`, `accompagnement/` (assistant, tutoriels, Réglages) | Ils **évoluent plus vite** : fonctions, présentations et contenus peuvent changer d'une version à l'autre, y compris leur disposition, tant que les données déjà enregistrées restent lisibles. |

Le socle (`coeur/`, `demarrage/`) porte les deux parties.

Un signalement sur le noyau garanti est traité en premier ; une idée pour un écran évolutif a plus de chances d'être retenue.

## Bien signaler un problème

Un signalement utile permet de retrouver le problème sans vous poser de questions. Indiquez :

1. **la version** de Glacis (Réglages › À propos) ;
2. **où vous l'utilisez** : application Windows ou page ouverte dans un navigateur (lequel ?), système, vidéoprojecteur ou
   écran ;
3. **ce que vous avez fait**, étape par étape, **ce qui s'est passé** et **ce que vous attendiez** ;
4. une **capture d'écran** si elle aide.

**Ne mettez jamais de données réelles d'élèves** (prénoms, résultats, photos) dans un ticket : un ticket est lu par
tous. Utilisez des prénoms inventés ou masquez-les sur la capture.

Pour une **faille de sécurité** (accès à des données qui devraient rester privées, par exemple), cochez « ticket
confidentiel » en l'ouvrant, ou écrivez à la personne qui tient le projet sans publier les détails.

## Pour comprendre le dépôt

Si vous voulez lire le code, commencez par le [`README.md`](README.md) (sa partie « Construire et vérifier » : installer,
construire, vérifier, annuler), puis par le [parcours d'apprentissage](docs/apprendre/LISEZ-MOI.md).

La vérification du dépôt applique aussi des règles de forme propres à ce projet (noms, commentaires, taille des
fonctions). Si vous modifiez une copie pour vous, vous n'êtes pas tenu de les suivre : la garde avant commit est
facultative.
