# Guide de survie

**C'est la seule porte d'entrée pour qui débute** : lisez ce guide en premier, il renvoie ensuite à tout le reste
(`README.md`, `LISEZ-MOI.md` et le guide de reprise s'adressent à d'autres lecteurs).

**En bref.** Ce qu'il faut savoir faire seul, sans aide : installer les outils, fabriquer la page, vérifier que tout va
bien, voir ce qui a changé, annuler, et que faire quand quelque chose casse. Une page, en français simple ; les mots
marqués d'un ↗ sont expliqués dans le [glossaire](GLOSSAIRE.md#mots-du-métier). Écrit le 29 novembre 2026 pour un Mac
(la classe utilise un PC Windows, mais on développe sur le Mac).

> Les étapes 1 à 3 ont été essayées sur une machine Linux, **pas encore sur le Mac** : notez
> ce qui coince, c'est ainsi qu'on améliore ce guide.

Toutes les commandes se tapent dans le **Terminal** (Applications › Utilitaires › Terminal), dans le dossier du
dépôt ↗ : `cd` suivi du chemin du dossier, par exemple `cd ~/Documents/Glacis`.

## 1. Installer les outils (une fois)

| Outil | À quoi il sert | Comment l'installer |
|---|---|---|
| **Git** ↗ | garder l'historique et revenir en arrière | taper `git --version` : le Mac propose de l'installer s'il manque |
| **Python 3** | les scripts de fabrication et de test | installateur de python.org (pas Homebrew : `pip` y est bloqué) |
| **Node.js** | les outils de fabrication et de contrôle | installateur « LTS » de nodejs.org |
| **Chrome** ou **Edge** | ouvrir la page (Safari ne sait pas relier un dossier) | site de Google ou de Microsoft |

Puis, une fois, dans le dossier du dépôt :

```
npm ci                                                  # les outils de contrôle (dossier node_modules/, ignoré par Git)
python3 -m pip install -r tests/requirements.txt       # Playwright, black, cryptography
python3 -m playwright install chromium                 # le navigateur des scénarios de test
git config user.name "Franck VARAULT"                  # votre nom dans chaque commit ↗
git config user.email "ADRESSE"                       # voir ci-dessous
```

Pour `ADRESSE` : sur GitHub, menu de votre photo › **Settings › Emails**, case « Keep my email addresses private » :
GitHub affiche une adresse privée à recopier entre les guillemets. Elle garde votre vraie adresse hors de l'historique.

Le dépôt lui-même se récupère une fois avec `git clone` suivi de son adresse (bouton vert « Code » sur GitHub).

## 2. Fabriquer la page et l'ouvrir

```
python3 build/construire.py                     # quelques secondes : dist/Glacis.html
open -a "Google Chrome" dist/Glacis.html        # l'ouvrir (Mac)
```

Sous Windows : `start chrome dist\Glacis.html` (ou double-clic sur le fichier). Sous Linux : `xdg-open dist/Glacis.html`.

Pour essayer sans toucher à votre vraie classe : **Assistant › Apprendre › Classe de démonstration** (une classe
fictive, rien n'est enregistré). Ne reliez jamais le dossier de votre vraie classe à une page en cours de travail.

**La version en ligne** (la page d'essai pour le site, sans fichiers ni prénoms) :

```
python3 build/manuel.py                         # une fois : les captures que montrent les fonctions grisées
python3 build/construire.py --en-ligne          # dist/en-ligne/index.html et son dossier apercus/
```

Pour l'ouvrir, ouvrez `dist/en-ligne/index.html` comme la page ordinaire. Pour la déposer dans le dépôt du site
(dossier `essayer/`, sans rien publier) : `python3 build/publier-en-ligne.py ../ma-classe-versions`.

## 3. Vérifier que tout va bien

```
python3 build/verifier.py               # moins d'une minute ; « Tout va bien. » à la fin (suivi d'un conseil)
python3 build/verifier.py --scenarios   # en plus, les scénarios qui passent par les fichiers modifiés (plusieurs minutes)
```

Le bilan dit ce qui ne va pas et quoi faire. La suite complète (`python3 tests/cibles.py --tous` : environ 145 scénarios dans un
vrai navigateur, environ une heure sur un ordinateur à 2 processeurs) ne se lance qu'avant une publication.

**La garde avant chaque commit** ↗ (à activer une fois par dossier du dépôt) :

```
python3 build/verifier.py --installer-garde   # ensuite, chaque « git commit » lance d'abord la vérification
```

Un commit qui casserait la page, les règles du code ou la documentation est alors refusé, avec le bilan qui dit quoi
corriger (moins d'une minute ; une seconde si le commit ne touche que la documentation). Ne contournez jamais cette garde
(`git commit --no-verify`) sans en avoir parlé : c'est elle qui protège la classe d'une page cassée.

**Le mode d'emploi** (PDF imprimable, `docs/manuel/Glacis-mode-d-emploi.pdf`) se refabrique avant chaque
publication, ou après avoir changé un chapitre :

```
python3 build/manuel.py                 # captures annotées puis PDF (quelques minutes, il faut Chromium)
python3 build/manuel.py --sans-captures # le PDF seul, avec les captures déjà prises
python3 build/verifier-manuel.py --liste  # chaque fonction de Glacis et la page qui la décrit
```

Une fonction ajoutée sans sa page dans le mode d'emploi est refusée par la vérification : écrire sa page
(`docs/manuel/LISEZ-MOI.md` dit comment).

## 4. Voir ce qui a changé

```
git status                 # les fichiers modifiés, pas encore enregistrés
git diff                   # le détail : lignes retirées en « - », ajoutées en « + »
git log --oneline -10      # les dix derniers commits ↗ de la branche ↗
```

## 5. Annuler

| Situation | Commande | Ce qui se passe |
|---|---|---|
| Un fichier modifié, pas encore enregistré | `git restore src/outils/chronometre.js` | le fichier redevient comme au dernier commit |
| Tout ce qui n'est pas encore enregistré | `git restore .` | **perdu** : tout redevient comme au dernier commit |
| Un commit déjà fait (même envoyé sur GitHub) | `git revert <numéro>` | un nouveau commit qui fait l'inverse ; rien n'est effacé |

Le numéro d'un commit est le code de 7 caractères de `git log --oneline` : on tape par exemple `git revert 56efc9a`,
sans les chevrons `< >`. Ne jamais taper `git push --force` ni
`git reset --hard` : ces commandes effacent l'historique.

## 6. Travailler sans risque

1. Partir de la branche d'intégration à jour : `git fetch origin` (récupérer ce qui a changé sur GitHub), puis
   `git switch -c franck/mon-sujet origin/essai` (créer sa branche à partir de `essai` telle qu'elle est sur GitHub ;
   `origin` est le nom de GitHub pour Git).
2. Modifier, fabriquer (§ 2), vérifier (§ 3).
3. Enregistrer : `git status` (voir ce qui a changé), `git add` suivi du chemin de chaque fichier voulu (par exemple
   `git add docs/GLOSSAIRE.md`), puis `git commit -m "Ce que j'ai fait, en une phrase"`. On nomme les fichiers un à un
   pour ne jamais emporter par erreur un fichier qu'on ne voulait pas.
4. Envoyer sur GitHub : `git push -u origin franck/mon-sujet`. Rien n'est publié : la branche attend.

On ne travaille jamais directement sur `main` ni sur `essai` ; elles ne reçoivent que des fusions ↗ vérifiées.

## 7. Où sont les données de la classe

Jamais dans le dépôt. Elles sont dans le dossier « Glacis » choisi au premier lancement (par exemple synchronisé avec
Google Drive) ; les prénoms facultatifs de `config/classe.local.json` restent sur l'ordinateur (Git les ignore). Une
page fabriquée avec des prénoms ne se partage jamais.

## 8. Quand quelque chose casse

| Ce qu'on voit | Que faire |
|---|---|
| Une erreur dans Glacis | **Réglages › Mises à jour, à propos › Journal des erreurs** : copier le message. S'il cite `Glacis.html:64840`, taper `python3 build/trouver-module.py 64840` : le module et la ligne en cause ([leçon 2](apprendre/2-diagnostiquer.md)) |
| `build/verifier.py` échoue | lire l'étape en ✗ et son conseil ; si on ne comprend pas, annuler (§ 5) |
| Une publication échoue | rien n'est cassé chez les utilisateurs : le site garde sa dernière version réussie. Ne rien forcer ; lire `VERSIONS_ET_PUBLICATION.md` § 7 E et § 9 |
| On ne sait plus où on en est | `git status`, puis `git log --oneline -5` ; tant que rien n'est envoyé, tout peut s'annuler |

Pour aller plus loin, dans cet ordre : le [parcours d'apprentissage](apprendre/LISEZ-MOI.md) (trois leçons avec
exercices), le [glossaire](GLOSSAIRE.md) quand un mot vous arrête (Git, outils et mots du web), puis le
guide de reprise (la façon de travailler de l'atelier, à plusieurs).
