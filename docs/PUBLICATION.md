# Publication

Ce dépôt publie lui-même Glacis : la page, l'installateur Windows et les paquets Linux (`.deb`, AppImage) signés, les
fiches de mise à jour et le site
[`glacis-classe.fr`](https://glacis-classe.fr/). Tout passe par l'action **« Publier »**
([`.github/workflows/publier.yml`](../.github/workflows/publier.yml)) ; rien ne part sans une validation dans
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
   et suivants, Zorin OS 17 et 18, Mint 21 et 22, Debian 12), et, en même temps, **fait passer les tests de l'appli** à la
   page construite (dans Chromium, puis dans WebKit : voir plus bas), puis attend la validation (« Review deployments » ›
   `publication`). Un test en échec arrête tout : rien n'est proposé à la validation.
5. Après validation : les trois paquets sont signés, la **Release** de la version est créée (ses fichiers servent aux
   publications suivantes), les fiches sont signées et le site est mis en ligne.

Le site montre toujours la dernière version stable, et la dernière pré-version si elle est plus récente. Une pré-version
dépassée par une version stable n'est plus proposée : le canal d'essai annonce alors la version stable.

**Les tests de chaque version** : `python tests/cibles.py --publication` (job « Tests de l'appli »), c'est-à-dire
toute la suite de `tests/tout.py` sauf les scénarios de `HORS_PUBLICATION` (dans `tests/cibles.py`, chacun avec sa
raison : `inventaire`, près d'une heure, et `metiers_historique`, au tirage parfois faux). Quatre scénarios à la fois ;
un scénario en échec est relancé seul jusqu'à deux fois. Le bilan (`publication.log`) et la sortie complète de chaque
échec restent 14 jours dans l'artefact « tests » de l'action : c'est la preuve que la version a passé ses tests.
Avant de publier, lancer `python tests/cibles.py --publication` chez soi évite une surprise.

**Les tests sous WebKit** (job « Tests WebKit ») : sous Linux, Glacis tourne dans WebKitGTK, pas dans Chromium. L'action
joue donc aussi le jeu de 29 scénarios de `JEU_WEBKIT` (`tests/cibles.py`) dans le WebKit de Playwright, le moteur de
test le plus proche : `python tests/cibles.py --moteur webkit` (détail : `docs/TESTS.md`, « Scénarios sous WebKit »). Deux
scénarios à la fois. Un échec arrête aussi la publication ; le bilan est dans l'artefact « tests-webkit ».

**À chaque envoi sur `essai` ou `main`**, l'action légère [`verifier.yml`](../.github/workflows/verifier.yml) lance
les étapes de `python build/verifier.py` (page construite, tests rapides et contrôles du code, types, documentation,
mode d'emploi ; une par une, car ce dépôt n'a pas `build/verifier-documentation.py`) et
`cargo audit` sur `tauri/src-tauri/Cargo.lock` (base RustSec : une dépendance Rust à faille connue la met en rouge).
Elle ne joue pas les scénarios du navigateur, réservés à la publication.

**Republier le site** sans nouvelle version (après un changement de `site/` : page de présentation, films…) :
Actions › Publier › Run workflow › `republier-le-site`. Le site est reconstruit à partir des Releases.

**Essayer sans rien publier** : un envoi sur la branche `fabrication`, ou Run workflow › `essai`. Toute la chaîne passe,
avec des clés jetables ; rien n'est signé pour de vrai ni mis en ligne.

## 2. Ce que contient une Release

| Fichier | Contenu |
|---|---|
| `Glacis.html` | la page (édition Classe), construite par `build/construire.py` |
| `fiche.json` | numéro, date, titre, notes, taille et empreinte SHA-256 de la page |
| `latest.json` | la fiche de l'application, avec la signature de chaque paquet (`windows-x86_64`, `linux-x86_64-deb`, `linux-x86_64-appimage`) |
| `Glacis_<version>_x64-setup.exe` | l'installateur Windows (`-essai` à la fin du nom pour une pré-version) |
| `Glacis_<version>_amd64.deb` | le paquet Linux pour Zorin OS, Ubuntu, Debian, Mint (`-essai` avant l'extension pour une pré-version) |
| `Glacis_<version>_amd64.AppImage` | le fichier Linux pour toutes les distributions (idem) |
| `essayer.zip` | la version en ligne et ses aperçus (versions stables seulement) |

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
