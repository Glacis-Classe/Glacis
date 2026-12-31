# Publication

Ce dépôt publie lui-même Glacis : la page, l'installateur Windows et le paquet Linux (`.deb`) signé, les
fiches de mise à jour et le site
[`glacis-classe.fr`](https://glacis-classe.fr/). Tout passe par l'action **« Publier »**
(`.github/workflows/publier.yml`) ; rien ne part sans une validation dans
l'environnement protégé `publication`.

## 1. Publier une version

1. Changer le numéro dans `src/coeur/version.js`.
2. Écrire les notes dans `site/notes/<version>.md` : une ligne `# Titre`, puis un paragraphe par nouveauté. Ce sont
   elles que Glacis montre dans Réglages › Mises à jour, et que la page de présentation reprend.
3. Commit, puis étiquette :
   - **version stable** : `vX.Y.Z` sur un commit de `main` (par exemple `v6.0.1`) ;
   - **pré-version** (canal d'essai, « Proposer aussi les versions bêta ») : `vX.Y.Z-beta.N` ou `vX.Y.Z-rc.N`, sur
     n'importe quelle branche (en pratique `essai`).
4. L'action vérifie que l'étiquette est bien le numéro de `version.js`, construit la page et la version en ligne,
   fabrique l'installateur Windows et, sur une machine Ubuntu 22.04, le `.deb` (utilisable sur Ubuntu 22.04
   et suivants, Zorin OS 17 et 18, Mint 21 et 22, Debian 12), et, en même temps, **exige que « Vérifier » soit vert sur
   exactement ce commit** (voir plus bas), puis **joue un test de fumée** sur la page fabriquée (dans Chromium, puis dans
   WebKit), puis attend la validation (« Review deployments » › `publication`). Un contrôle en échec arrête tout : rien
   n'est proposé à la validation.
5. Après validation : les trois paquets sont signés, la version est **scellée** (§ 2), sa **Release** est préparée en
   brouillon, relue, puis publiée (ses fichiers servent aux publications suivantes), les fiches sont signées et le site
   est mis en ligne.

Si la mise en ligne échoue après la publication de la Release : ouvrir l'exécution de « Publier » et choisir « Re-run
failed jobs ». La Release déjà publiée est gardée telle quelle. Une version publiée ne se remplace jamais : une
correction prend un nouveau numéro.

Le site montre toujours la dernière version stable, et la dernière pré-version si elle est plus récente. Une pré-version
dépassée par une version stable n'est plus proposée : le canal d'essai annonce alors la version stable.

**La preuve de qualité, en deux temps** (décision du 18 décembre 2026 : une publication ne doit plus échouer
parce qu'une machine de GitHub est lente) :

1. **« Vérifier »** (`verifier.yml`) tourne à chaque envoi sur `essai` ou
   `main` (et à la demande : Actions › Vérifier › Run workflow). Il joue tout : la vérification du code (`python
   build/verifier.py`, étape par étape, car ce dépôt n'a pas le contrôle du journal), **toute la suite de
   scénarios dans Chromium** (`python tests/cibles.py --publication`, ce qui est dans `tests/tout.py` sauf
   `HORS_PUBLICATION`) et **le jeu WebKit dans WebKit** (`python tests/cibles.py --moteur webkit`, 30 scénarios), plus
   `cargo audit`. Les scénarios sont répartis sur huit machines (six pour Chromium, deux pour WebKit) ; les travaux
   « Scénarios Chromium » et « Scénarios WebKit » ne sont verts que si chaque scénario de la suite a été joué une fois et a
   réussi (`tests/repartition.py`). Un scénario en échec est relancé seul jusqu'à deux fois ; un bilan et la sortie de chaque échec
   restent 14 jours (artefacts `scenarios-chromium-1` à `-6`, `scenarios-webkit-1` et `-2`).
   Le **même commit** envoyé sur `essai` et `main` n'est vérifié qu'une fois (`site/outils/deja_verifie.py`) : la seconde
   exécution attend la première et ne saute ses travaux que si la première les a tous réussis, sur ce commit exact, depuis
   moins de 24 heures. Échec, annulation, exécution introuvable ou trop longue, panne de GitHub : tout est rejoué. « Run
   workflow » et « Re-run all jobs » rejouent toujours tout.
2. **« Publier »** n'en rejoue rien. Son job « « Vérifier » vert sur ce commit » (`site/outils/exiger_verifier.py`) lit
   l'API de GitHub : il faut une exécution de « Vérifier » **terminée en succès sur exactement le commit étiqueté**, avec
   ses travaux « Scénarios Chromium » et « Scénarios WebKit » réussis (un commit vérifié avant leur arrivée est refusé, une
   exécution aux travaux sautés aussi : c'est l'autre, celle qui a tout joué, qui compte).
   Une exécution en cours est attendue (2 h au plus) ; une exécution absente est attendue 5 minutes, puis la publication
   s'arrête en disant quoi faire.

**Si « Vérifier » est rouge à cause d'un test instable** : Actions › Vérifier › l'exécution en échec › « Re-run failed
jobs » (ou Run workflow sur `essai`). Quand elle est verte, ouvrir l'exécution de « Publier » et la relancer (« Re-run all
jobs ») : **l'étiquette et la Release ne se recréent pas**. Un vrai échec se corrige dans l'atelier, puis un nouvel
export.

**Le test de fumée** (job « Test de fumée ») répond à la seule question que « Vérifier » ne peut pas trancher : la page
**réellement fabriquée** par « Publier » (réduction, emballage), celle des installateurs, fonctionne-t-elle ? `python
tests/cibles.py --fumee` joue `JEU_FUMEE` : le scénario `fumee` (la page s'ouvre, l'Accueil affiche ses widgets, les
quatre applis intégrées se lancent dans leur cadre isolé, un PDF et un Word s'ouvrent) et neuf scénarios courts. Tous
**attendent un état, jamais une durée** ; chacun est durci par `--repeter 3 --charge 2` sous Chromium et sous WebKit avant
d'entrer dans le jeu. Le job compare aussi l'empreinte de la page fabriquée à celle que « Vérifier » a jouée
(information : un écart se signale en avertissement, la fumée fait foi). Bilans dans l'artefact `fumee`.

Avant de publier, lancer `python tests/cibles.py --publication` chez soi reste le meilleur moyen d'éviter une surprise.
`--fumee` (une minute) se lance aussi chez soi, après `python build/construire.py`.

**Au quotidien** : exporter vers `essai`, attendre que « Vérifier » soit vert (une demi-heure environ), créer l'étiquette,
valider « Publier ». Créer l'étiquette avant la fin de « Vérifier » marche aussi : « Publier » attend.

**Republier le site** sans nouvelle version (après un changement de `site/` : page de présentation, films…) :
Actions › Publier › Run workflow › branche `main`, `republier-le-site`. Le site est reconstruit à partir des Releases, avec
les pages de `main`. L'environnement `publication` doit accepter la branche `main` (§ 4) : sinon GitHub refuse l'exécution
aussitôt (« not allowed to deploy to publication »), sans rien changer au site.

**Essayer sans rien publier** : un envoi sur la branche `fabrication`, ou Run workflow › `essai`. Toute la chaîne passe
(le commit doit déjà avoir passé « Vérifier », donc venir de `essai` ou de `main`), avec des clés jetables ; rien n'est
signé pour de vrai ni mis en ligne. L'essai relit aussi les versions déjà publiées et contrôle leurs empreintes, comme une
vraie publication. Seul le dépôt dans une Release (`deposer.py`) n'y passe pas : ses tests le jouent sans réseau.

## 1 bis. Le dépôt de la Forge

Le dépôt de la [Forge des communs numériques éducatifs](https://forge.apps.education.fr/franckvarault/glacis) est une
copie de ce dépôt : mêmes commits, même branche `main`. Il ne reçoit que les **versions stables**, et rien ne s'y
envoie tout seul : après la publication d'une version stable, la personne qui tient le projet lance **Actions › Envoyer
vers la Forge › Run workflow**, branche `main` (`.github/workflows/forge.yml`). L'action envoie `main` et les étiquettes
stables qu'elle contient, sans jamais forcer.

**À préparer une fois** :

1. sur la Forge, dans le projet : Paramètres › Jetons d'accès, un jeton du projet au rôle « Mainteneur » (Maintainer),
   avec le seul droit `write_repository` ; noter sa date de fin, il faudra alors le remplacer ;
2. sur GitHub : Settings › Environments › New environment, nommé `forge`, limité à la branche `main`, avec validation du
   responsable du projet ; y ranger le jeton dans le secret `JETON_FORGE`.

**Depuis un poste**, si l'action ne joint pas la Forge (même jeton, demandé comme mot de passe) :

```
git clone https://github.com/Glacis-Classe/Glacis.git glacis      # une fois
cd glacis
git remote add forge https://forge.apps.education.fr/franckvarault/glacis.git   # une fois
git fetch origin --tags
git push forge origin/main:main        # la branche main, telle quelle (jamais de --force)
git push forge vX.Y.Z                  # l'étiquette de la version, par exemple v6.1.0
```

Si la Forge refuse l'envoi (`rejected`, `non-fast-forward`), c'est qu'un commit a été fait directement sur la Forge :
ne pas forcer, le reprendre d'abord dans l'atelier. L'envoi relance la page de présentation (`.gitlab-ci.yml`, GitLab
Pages). Les pré-versions (`-beta`, `-rc`) et la branche `essai` restent sur GitHub.

## 2. Ce que contient une Release

| Fichier | Contenu |
|---|---|
| `Glacis.html` | la page (édition Classe), construite par `build/construire.py` |
| `fiche.json` | numéro, date, titre, notes, taille et empreinte SHA-256 de la page |
| `latest.json` | la fiche de l'application, avec la signature de chaque paquet (`windows-x86_64`, `linux-x86_64-deb`) |
| `Glacis_<version>_x64-setup.exe` | l'installateur Windows (`-essai` à la fin du nom pour une pré-version) |
| `Glacis_<version>_amd64.deb` | le paquet Linux pour Zorin OS, Ubuntu, Debian, Mint (`-essai` avant l'extension pour une pré-version) |
| `essayer.zip` | la version en ligne et ses aperçus ; les bêtas en ont une depuis la 6.2.0-beta.3 |
| `sceau.json` | le sceau : version, commit publié, taille et empreinte SHA-256 de chaque autre fichier, signés |

**Le sceau.** Chaque publication reprend les versions déjà en ligne depuis leurs Releases. Elle contrôle d'abord que leurs
fichiers sont exactement ceux qui ont été publiés : signature du sceau, numéro de version, liste et empreinte des
fichiers. Au premier écart, tout s'arrête avant la signature des fiches, et le message nomme le fichier en cause. **Ne rien
ajouter ni remplacer à la main dans une Release publiée** : un fichier de plus arrête aussi la publication suivante.

Les versions 6.0.1 et 6.1.0-beta.3 datent d'avant le sceau. Leurs empreintes, relevées le 23 décembre 2026 et comparées à
une reconstruction depuis leur étiquette, sont dans `site/outils/versions-sans-sceau.json`. Cette liste est fermée : toute
autre version doit être scellée.

**Releases non modifiables** (réglage « immutable releases » de GitHub) : ne pas l'activer tant que l'étiquette se crée
dans la page Releases. Cette page publie aussitôt une Release vide, que l'action repasse en brouillon pour la remplir ;
avec ce réglage, elle ne le pourrait plus.

**Limite du site : 25 Mio par fichier.** Cloudflare Pages refuse tout fichier plus gros (« Pages only supports files up to
25 MiB », arrêt de la mise en ligne, constaté le 18 décembre 2026 avec une AppImage de 80 Mio). C'est pourquoi Linux n'a
que le `.deb` (décision, 18 décembre 2026 : « On ne propose que le deb »). Par sécurité, `assembler.py` ne dépose
sur le site que les paquets sous `LIMITE_FICHIER_SITE` (`regles.py`) et retire du `latest.json` du site la plateforme d'un
paquet plus gros, qui reste dans la Release (l'application ne télécharge que depuis `glacis-classe.fr`) ; un installateur
Windows trop gros arrête l'assemblage.

## 3. Les outils (`site/outils/`)

| Script | Rôle |
|---|---|
| `regles.py` | règles communes : canal, ordre des versions, noms des paquets de chaque plateforme (`PAQUETS`) |
| `paquet.py` | réunit la page, l'installateur Windows et le `.deb` (`--deb`), les notes et la version en ligne en un paquet de version |
| `fiche_linux.py` | écrit la fiche que lisent les logithèques de Linux (licence, public, nouveautés de la version), mise dans le `.deb` ; appelé par `build/construire-appli.py` |
| `version_deb.py` | réécrit le numéro du `.deb` dans l'ordre de Linux (`1:6.1.0~beta.4` avant `1:6.1.0`), avant la signature ; ne jamais retirer le « 1: » |
| `signer-appli.py` | signe chaque paquet de l'application (Minisign, outil Tauri fixé dans `site/outils/signature/`) et revérifie chaque signature comme l'application, avec la clé `CLE_MAJ` de `tauri/src-tauri/src/lib.rs` (le nom signé dit le format : l'application n'installe que celui sous lequel elle a été installée) |
| `sceau.py` | scelle un paquet de version et contrôle le sceau d'un paquet relu (Ed25519, clé des fiches) |
| `deposer.py` | dépose le paquet scellé dans la Release : brouillon, relecture, contrôle, publication |
| `releases.py` | télécharge les paquets des versions en ligne depuis les Releases et contrôle leur sceau |
| `assembler.py` | contrôle le sceau des paquets, puis les range dans `site/` (`stable/`, `essai/`, `entrees/`, `appli/`), et dans `essayer/` la version en ligne de la plus récente qui en a une, bêta ou stable |
| `signer.py` | signe `versions.json` et `applis.json` (Ed25519) et prépare `site/_site/`, avec la politique de contenu de chaque page (`_headers`), l'empreinte de la feuille de style et du script dans leur adresse (`page.css?v=…` : Cloudflare les fait garder quatre heures par les navigateurs, une page neuve s'afficherait sinon avec l'ancienne mise en forme) et, quand la stable a rattrapé la bêta, la redirection de `/essai/` vers `/stable/` (`_redirects`) |
| `chiffres.py` | écrit dans les pages de présentation (liste `PAGES`) la version, le poids, le lien et l'empreinte de l'installateur, le lien du `.deb` de Linux (`telecharger.html`), les applis (`index.html`) et les nombres d'outils ; chaque repère unique ne doit figurer qu'une fois sur l'ensemble du site |
| `relire-en-ligne.py` | après la mise en ligne, relit sur le site `versions.json` et tout ce que téléchargent les mises à jour, et échoue si un octet diffère : un poste refuserait la mise à jour |
| `vitrine/` | films et captures de la page de présentation ([`site/outils/vitrine/LISEZ-MOI.md`](../site/outils/vitrine/LISEZ-MOI.md)) |

Tests : `python -m unittest discover -s site/outils/tests` (sans réseau). Les dossiers rangés par `assembler.py` sont
fabriqués : ignorés par Git.

## 4. Clés et secrets

Les secrets de publication n'existent que dans l'environnement `publication` (Settings › Environments) : étiquettes `v*`
et branche `main` (pour republier le site) seulement, validation du responsable du projet avant chaque exécution. Le jeton de la Forge (`JETON_FORGE`) a son propre
environnement, `forge` (§ 1 bis) : il n'approche jamais les clés de signature.

| Secret | Sert à | Clé publique correspondante |
|---|---|---|
| `MAJ_CLE_PRIVEE` (Ed25519, base64 de 32 octets) | signer `versions.json` et `applis.json`, sceller chaque version | liste `CLES` de `src/coeur/mises-a-jour.js` |
| `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | signer l'installateur (Minisign) | `CLE_MAJ` de `tauri/src-tauri/src/lib.rs` |
| `CLOUDFLARE_API_TOKEN` (« Cloudflare Pages : Edit ») et `CLOUDFLARE_ACCOUNT_ID` | mettre en ligne (projet Pages `glacis-classe`) | — |

**Changer une clé** se fait en deux temps : publier d'abord une version qui accepte la nouvelle clé publique (encore
signée avec l'ancienne), attendre qu'elle soit installée, puis seulement remplacer le secret. Pour les fiches, la liste
`CLES` accepte plusieurs clés ; `signer.py` refuse de signer si la clé du secret n'est pas acceptée par chaque page
publiée (celle du dépôt et celle en ligne). Pour l'installateur, `CLE_MAJ` est unique : pendant le passage, l'ancienne
clé publique s'écrit dans `site/outils/cle-precedente.txt`, que `signer-appli.py` accepte aussi.

Le sceau d'une version est accepté tant que la clé qui l'a signé figure dans `CLES` : ne retirer une ancienne clé qu'une
fois les versions en ligne (la stable et la bêta) scellées avec la nouvelle. S'il faut la retirer sans attendre,
contrôler ces versions, puis inscrire leurs empreintes dans `versions-sans-sceau.json` et enlever `sceau.json` de leurs
Releases.

GitHub ne laisse jamais relire un secret : chaque clé privée se garde aussi hors de GitHub (gestionnaire de mots de
passe, clé USB).

## 5. Le site

`site/` contient les pages de présentation (`index.html`, `prise-en-main.html`, `le-projet.html`,
`sous-le-capot.html`, `telecharger.html`, `fiche-direction.html`, qui s'imprime en une feuille recto verso, et leurs images
et films dans `vitrine/`), la page « introuvable », les en-têtes de Cloudflare
Pages (`_headers`) et le catalogue des applis (`applis/`). Ajouter une page au site : l'écrire dans `site/`, puis
l'ajouter à la liste `PAGES` de `site/outils/regles.py` (elle reçoit la politique de contenu du bloc `__PAGE__`).

**L'adresse de la bêta**, `glacis-classe.fr/essai/Glacis`, se met à jour toute seule à chaque bêta publiée. Quand la
version stable a rattrapé la bêta, le dossier `essai/` n'est plus publié : `signer.py` écrit alors un fichier
`_redirects` qui mène à la page stable, jusqu'à la bêta suivante. La règle n'existe jamais en même temps qu'une bêta :
Cloudflare Pages suit une redirection même quand le fichier demandé existe.

**L'application reste hors des moteurs de recherche** (`X-Robots-Tag: noindex` dans `_headers`, pour `essayer/`, `stable/` et
`essai/`) : ses pages portent toutes le même titre et sortiraient à la place de l'accueil.

**La page à télécharger est `Glacis.txt`**, à côté de `Glacis.html` dans `stable/` et `essai/`. Les deux ont les mêmes
octets : la première sert à la mise à jour et au lien de téléchargement, la seconde s'ouvre en ligne. Cloudflare ajoute en
effet ses scripts (protection contre les robots, mesure de fréquentation) à toute page HTML : Glacis y verrait une autre
empreinte que celle de `versions.json` et refuserait la mise à jour. Un fichier texte est servi tel quel, et compressé.
`_headers` l'enregistre sous le nom `Glacis.html`.

**Aucun thème n'est livré dans la page** (depuis la 6.0.1). Les collections qu'on y voit viennent du navigateur ou du
dossier de la classe de celui qui regarde ; publier ne les retire pas : Réglages › Apparence › Thème, « Retirer la
collection ».
