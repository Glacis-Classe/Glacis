# Publication

Ce dépôt publie lui-même Glacis : la page, l'installateur Windows et les paquets Linux (`.deb`, AppImage) signés, les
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
   fabrique l'installateur Windows et, sur une machine Ubuntu 22.04, le `.deb` et l'AppImage (utilisables sur Ubuntu 22.04
   et suivants, Zorin OS 17 et 18, Mint 21 et 22, Debian 12), et, en même temps, **exige que « Vérifier » soit vert sur
   exactement ce commit** (voir plus bas), puis **joue un test de fumée** sur la page fabriquée (dans Chromium, puis dans
   WebKit), puis attend la validation (« Review deployments » › `publication`). Un contrôle en échec arrête tout : rien
   n'est proposé à la validation.
5. Après validation : les trois paquets sont signés, la **Release** de la version est créée (ses fichiers servent aux
   publications suivantes), les fiches sont signées et le site est mis en ligne.

Le site montre toujours la dernière version stable, et la dernière pré-version si elle est plus récente. Une pré-version
dépassée par une version stable n'est plus proposée : le canal d'essai annonce alors la version stable.

**La preuve de qualité, en deux temps** (décision du 18 décembre 2026 : une publication ne doit plus échouer
parce qu'une machine de GitHub est lente) :

1. **« Vérifier »** (`verifier.yml`) tourne à chaque envoi sur `essai` ou
   `main` (et à la demande : Actions › Vérifier › Run workflow). Il joue tout : la vérification du code (`python
   build/verifier.py`, étape par étape, car ce dépôt n'a pas le contrôle du journal), **toute la suite de
   scénarios dans Chromium** (`python tests/cibles.py --publication`, ce qui est dans `tests/tout.py` sauf
   `HORS_PUBLICATION`) et **le jeu WebKit dans WebKit** (`python tests/cibles.py --moteur webkit`, 29 scénarios), plus
   `cargo audit`. Un scénario en échec est relancé seul jusqu'à deux fois ; un bilan et la sortie de chaque échec
   restent 14 jours (artefacts `scenarios-chromium` et `scenarios-webkit`).
2. **« Publier »** n'en rejoue rien. Son job « « Vérifier » vert sur ce commit » (`site/outils/exiger_verifier.py`) lit
   l'API de GitHub : il faut une exécution de « Vérifier » **terminée en succès sur exactement le commit étiqueté**, avec
   ses travaux « Scénarios Chromium » et « Scénarios WebKit » réussis (un commit vérifié avant leur arrivée est refusé).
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
Actions › Publier › Run workflow › `republier-le-site`. Le site est reconstruit à partir des Releases.

**Essayer sans rien publier** : un envoi sur la branche `fabrication`, ou Run workflow › `essai`. Toute la chaîne passe
(le commit doit déjà avoir passé « Vérifier », donc venir de `essai` ou de `main`), avec des clés jetables ; rien n'est
signé pour de vrai ni mis en ligne.

## 2. Ce que contient une Release

| Fichier | Contenu |
|---|---|
| `Glacis.html` | la page (édition Classe), construite par `build/construire.py` |
| `fiche.json` | numéro, date, titre, notes, taille et empreinte SHA-256 de la page |
| `latest.json` | la fiche de l'application, avec la signature de chaque paquet (`windows-x86_64`, `linux-x86_64-deb`, `linux-x86_64-appimage`) |
| `Glacis_<version>_x64-setup.exe` | l'installateur Windows (`-essai` à la fin du nom pour une pré-version) |
| `Glacis_<version>_amd64.deb` | le paquet Linux pour Zorin OS, Ubuntu, Debian, Mint (`-essai` avant l'extension pour une pré-version) |
| `Glacis_<version>_amd64.AppImage` | le fichier Linux pour toutes les distributions (idem). **Reste dans la Release** : trop gros pour le site (voir ci-dessous) |
| `essayer.zip` | la version en ligne et ses aperçus (versions stables seulement) |

**Limite du site : 25 Mio par fichier.** Cloudflare Pages refuse tout fichier plus gros (« Pages only supports files up to
25 MiB », arrêt de la mise en ligne, constaté le 18 décembre 2026 avec l'AppImage de 80 Mio). `assembler.py` ne dépose donc
sur le site que les paquets sous `LIMITE_FICHIER_SITE` (`regles.py`) et retire des `latest.json` du site la plateforme d'un
paquet trop gros : l'AppImage reste dans la Release (à télécharger à la main), et Glacis, installé en AppImage, ne se met pas
à jour tout seul (la fiche n'a rien à lui proposer). L'installateur Windows ne peut pas être exclu : trop gros, l'assemblage
s'arrête. Une mise à jour automatique de l'AppImage demanderait un autre hébergement des gros fichiers (R2 de Cloudflare, par
exemple) et une adresse de plus dans la politique de contenu de l'application, donc un nouvel installateur : décision.

## 3. Les outils (`site/outils/`)

| Script | Rôle |
|---|---|
| `regles.py` | règles communes : canal, ordre des versions, noms des paquets de chaque plateforme (`PAQUETS`) |
| `paquet.py` | réunit la page, l'installateur Windows, le `.deb` et l'AppImage (`--deb`, `--appimage`), les notes et la version en ligne en un paquet de version |
| `signer-appli.py` | signe chaque paquet de l'application (Minisign, outil Tauri fixé dans `site/outils/signature/`) et revérifie chaque signature comme l'application, avec la clé `CLE_MAJ` de `tauri/src-tauri/src/lib.rs` (le nom signé dit le format : l'application n'installe que celui sous lequel elle a été installée) |
| `releases.py` | télécharge les paquets des versions en ligne depuis les Releases |
| `assembler.py` | range les paquets dans `site/` (`stable/`, `essai/`, `entrees/`, `appli/`, `essayer/`) |
| `signer.py` | signe `versions.json` et `applis.json` (Ed25519) et prépare `site/_site/`, avec la politique de contenu de chaque page (`_headers`) |
| `chiffres.py` | écrit dans la page de présentation la version, le poids de l'installateur et les nombres d'outils |
| `vitrine/` | films et captures de la page de présentation ([`site/outils/vitrine/LISEZ-MOI.md`](../site/outils/vitrine/LISEZ-MOI.md)) |

Tests : `python -m unittest discover -s site/outils/tests` (sans réseau). Les dossiers rangés par `assembler.py` sont
fabriqués : ignorés par Git.

## 4. Clés et secrets

Les secrets n'existent que dans l'environnement `publication` (Settings › Environments) : étiquettes `v*` seulement,
validation du responsable du projet avant chaque exécution.

| Secret | Sert à | Clé publique correspondante |
|---|---|---|
| `MAJ_CLE_PRIVEE` (Ed25519, base64 de 32 octets) | signer `versions.json` et `applis.json` | liste `CLES` de `src/coeur/mises-a-jour.js` |
| `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | signer l'installateur (Minisign) | `CLE_MAJ` de `tauri/src-tauri/src/lib.rs` |
| `CLOUDFLARE_API_TOKEN` (« Cloudflare Pages : Edit ») et `CLOUDFLARE_ACCOUNT_ID` | mettre en ligne (projet Pages `glacis-classe`) | — |

**Changer une clé** se fait en deux temps : publier d'abord une version qui accepte la nouvelle clé publique (encore
signée avec l'ancienne), attendre qu'elle soit installée, puis seulement remplacer le secret. Pour les fiches, la liste
`CLES` accepte plusieurs clés ; `signer.py` refuse de signer si la clé du secret n'est pas acceptée par chaque page
publiée (celle du dépôt et celle en ligne). Pour l'installateur, `CLE_MAJ` est unique : pendant le passage, l'ancienne
clé publique s'écrit dans `site/outils/cle-precedente.txt`, que `signer-appli.py` accepte aussi.

GitHub ne laisse jamais relire un secret : chaque clé privée se garde aussi hors de GitHub (gestionnaire de mots de
passe, clé USB).

## 5. Le site

`site/` contient la page de présentation (`index.html`, `vitrine/`), la page « introuvable », les en-têtes de Cloudflare
Pages (`_headers`) et le catalogue des applis (`applis/`). Ajouter une page au site : l'écrire dans `site/`, puis
l'ajouter à la liste `PAGES` de `site/outils/regles.py` (elle reçoit la politique de contenu du bloc `__PAGE__`).
