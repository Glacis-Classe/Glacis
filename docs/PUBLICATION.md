# Publication

Ce dépôt publie lui-même Glacis : la page, l'installateur Windows et le paquet Linux (`.deb`) signé, les
fiches de mise à jour et le site
[`glacis-classe.fr`](https://glacis-classe.fr/). Tout passe par l'action **« Publier »**
(`.github/workflows/publier.yml`) ; rien ne part sans une validation dans
l'environnement protégé `publication`.

## 1. Publier une version

Glacis se développe dans un atelier privé. Ce dépôt en reçoit une copie, qu'il fabrique, signe et publie ; le fichier `ORIGINE`
dit de quel contenu elle vient. Dans l'atelier, **une seule commande**, `python3 build/publier.py`, écrit les numéros puis
envoie la copie. Elle se lance deux fois avec le même numéro, et affiche chaque fois ce qui reste à faire.

| | Une bêta | Une correction | Une nouvelle version stable |
|---|---|---|---|
| Numéro | `6.3.0-beta.1` (ou `-rc.1`) | `6.2.2` | `6.3.0` |
| Part de | une branche à jour d'`essai`, qui contient `main` | une branche partie de `main` | une branche à jour d'`essai`, qui contient `main` |
| Branche de ce dépôt | `essai` | `main` | `essai` et `main`, même commit |
| Qui la reçoit | ceux qui cochent « Proposer aussi les versions bêta » | tout le monde | tout le monde |

### La recette, la même pour les trois

Avant de commencer : les outils installés (`npm ci`, et Chromium pour le mode d'emploi), un clone complet de ce dépôt à côté de
l'atelier (`../glacis`), les scénarios verts sur ce qui va sortir, et tout enregistré.

1. **Écrire les textes**, que le responsable du projet valide, et les enregistrer :
   - la note, dans `site/notes/<version>.md` : une ligne `# Titre`, puis un paragraphe par nouveauté. Glacis la montre dans
     Réglages › Mises à jour, et la page de présentation la reprend ;
   - les nouveautés, dans le journal des versions de l'atelier, sous `## À venir`, où chaque lot les a déjà mises. Une nouvelle version stable
     reprend **toutes** celles de ses bêtas, depuis la version stable d'avant : à réécrire sous `## À venir`, que la dernière
     bêta a vidé.
2. **Numéroter** : `python3 build/publier.py 6.2.2 "Titre court"`. La commande écrit le numéro partout et refait le mode
   d'emploi en PDF. Compléter l'entrée du journal, relire, enregistrer, envoyer, avec les lignes qu'elle affiche.
3. **Exporter** : `python3 build/publier.py 6.2.2`. Elle contrôle que tout est envoyé et à jour, prépare la copie, et donne la
   ligne d'envoi vers ce dépôt. Un refus ne touche à rien : corriger dans l'atelier, envoyer, relancer la même ligne.
4. **Étiqueter**, avec le lien affiché : dans Releases, l'étiquette `v6.2.2` et le bouton « Publish release », sans fichier.
   Une version stable s'étiquette sur `main`, une bêta sur `essai`. Inutile d'attendre la fin de « Vérifier » : « Publier »
   l'attend.
5. **Approuver** « Publier » quand il le demande (« Review deployments » › `publication`). Pour une version stable, approuver
   ensuite « Envoyer vers la Forge », qui se propose dès que « Publier » est vert (§ 1 bis) ; rien ne presse.
6. Après une correction, réunir aussitôt `main` dans `essai`, dans l'atelier (`git merge --no-ff origin/main`) : sans cela, la
   bêta suivante est refusée. Si une bêta est déjà sortie, les deux numéros se contredisent : garder celui d'`essai`
   (`src/coeur/version.js`), garder les deux côtés des journaux, puis refaire le mode d'emploi
   (`python3 build/construire.py && python3 build/manuel.py`).

### Une correction urgente : en ligne 35 minutes après

Trois gestes du responsable du projet : demander, étiqueter, approuver. Le reste est la recette ci-dessus, sans attente :

| Minute | Ce qui se passe |
|---|---|
| 0 | La correction et son essai sont prêts ; la note tient en une phrase, validée avec la demande. |
| 0 à 12 | Numéroter, enregistrer, exporter, envoyer. « Vérifier » commence (un quart d'heure). |
| 12 | Étiqueter **tout de suite** : « Publier » fabrique les paquets pendant que « Vérifier » joue les scénarios. |
| 30 | Approuver : la version est en ligne une à deux minutes plus tard. |

Ce qui pourrait retarder ce jour-là a sa réponse : un avis de sécurité sans rapport (§ 6), le paquet Linux qui ne se fabrique
plus (plus bas), un essai instable (« Re-run failed jobs »). Une version fautive déjà en ligne se retire d'abord, ci-dessous.

### Retirer une version en urgence

Moins de cinq minutes, sans nouveau numéro : la version quitte le site, et la précédente y revient.

1. Actions › Publier › Run workflow › branche `main`, `republier-le-site`, et le numéro dans « retirer » (`6.2.2`) ;
   approuver. La Release redevient un brouillon, rien n'est supprimé, et le site annonce la stable d'avant.
2. Plus aucun poste ne se voit proposer la version retirée. **Ceux qui l'ont déjà la gardent** : ils attendent la correction,
   qui prend le numéro suivant (`6.2.3`). Un numéro retiré ne ressert pas, et l'exécution de « Publier » qui l'avait mis en
   ligne ne se relance pas : elle le publierait de nouveau. Si « Envoyer vers la Forge » attend encore, la refuser ; si la
   Forge l'a déjà reçu, elle garde son code jusqu'à la correction.
3. Pour revenir en arrière tout de suite sur un poste : dans le navigateur, « Importer une mise à jour… » avec la page
   d'avant (gardée dans `Glacis/versions/`) ; pour l'application, qui ne recule pas d'elle-même, lancer l'installateur de la
   version d'avant, pris dans sa Release. Les données de la classe restent dans leur dossier.

### Ce que fait « Publier »

L'action vérifie que l'étiquette est bien le numéro de `version.js`, construit la page et la version en ligne,
fabrique l'installateur Windows et, dans un conteneur Ubuntu 22.04, le `.deb` (utilisable sur Ubuntu 22.04
et suivants, Zorin OS 17 et 18, Mint 21 et 22, Debian 12), et, en même temps, **exige que « Vérifier » soit vert sur
exactement ce commit** (voir plus bas), puis **joue un test de fumée** sur la page fabriquée (dans Chromium, puis dans
WebKit), puis attend la validation. Un contrôle en échec arrête tout : rien n'est proposé à la validation.

Après validation, les trois paquets sont signés, la version est **scellée** (§ 2), sa **Release** est préparée en
brouillon, relue, puis publiée (ses fichiers servent aux publications suivantes), les fiches sont signées et le site
est mis en ligne.

Si la mise en ligne échoue après la publication de la Release : ouvrir l'exécution de « Publier » et choisir « Re-run
failed jobs ». La Release déjà publiée est gardée telle quelle. Une version publiée ne se remplace jamais : une
correction prend un nouveau numéro.

Le site montre toujours la dernière version stable, et la dernière pré-version si elle est plus récente. Une pré-version
dépassée par une version stable n'est plus proposée : le canal d'essai annonce alors la version stable.

**Publier une bêta ne change pas les pages du site.** Les pages, leurs images et les outils qui les préparent sont toujours
ceux de la branche `main`, quelle que soit l'étiquette publiée. Une bêta n'y change que ce qui la concerne :

- sa fiche dans `versions.json`, et l'application de son canal (`appli/essai/`) ;
- sa page, à l'adresse `/essai/Glacis` (§ 5) ;
- la démonstration, `/essayer/` : c'est la version en ligne la plus récente, bêta comprise.

Un changement de page ou d'outil du site s'envoie donc sur `main`, puis se publie par « republier-le-site », plus bas ; déjà
sur `main`, il part aussi avec la publication suivante, bêta comprise. Si une bêta demande un site nouveau (sa page range
autrement ses scripts ou appelle une adresse de plus, son paquet contient un fichier de plus), ce changement va **d'abord**
sur `main`. « Publier » l'essaie à blanc avant de créer la Release, et « Publier › essai » sans rien publier.

Après la mise en ligne, `relire-en-ligne.py` relit le site : les fichiers des mises à jour à l'octet près, la version
annoncée, et chaque page, comparée à celle qui vient d'être déposée. Relancer la publication d'une version déjà dépassée
finit donc en rouge, sans dommage : le site annonce la plus récente.

**La preuve de qualité, en deux temps** (décision du 18 décembre 2026 : une publication ne doit plus échouer
parce qu'une machine de GitHub est lente) :

1. **« Vérifier »** (`verifier.yml`) tourne à chaque envoi sur `essai` ou
   `main` (et à la demande : Actions › Vérifier › Run workflow). Il joue tout : la vérification du code (`python
   build/verifier.py`, étape par étape, car ce dépôt n'a pas le contrôle du journal), **toute la suite de
   scénarios dans Chromium** (`python tests/cibles.py --publication`, ce qui est dans `tests/tout.py` sauf
   `HORS_PUBLICATION`) et **le jeu WebKit dans WebKit** (`python tests/cibles.py --moteur webkit`, 30 scénarios), plus
   `cargo audit` et Clippy (§ 6). Les scénarios sont répartis sur huit machines (six pour Chromium, deux pour WebKit) ; les travaux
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
jobs ») : **l'étiquette et la Release ne se recréent pas**. Un vrai échec se corrige dans l'atelier, puis sort sous le numéro
suivant : une étiquette posée ne se déplace pas, et la version arrêtée n'a été proposée à personne.

**Le test de fumée** (job « Test de fumée ») répond à la seule question que « Vérifier » ne peut pas trancher : la page
**réellement fabriquée** par « Publier » (réduction, emballage), celle des installateurs, fonctionne-t-elle ? `python
tests/cibles.py --fumee` joue `JEU_FUMEE` : le scénario `fumee` (la page s'ouvre, l'Accueil affiche ses widgets, les
quatre applis intégrées se lancent dans leur cadre isolé, un PDF et un Word s'ouvrent) et neuf scénarios courts. Tous
**attendent un état, jamais une durée** ; chacun est durci par `--repeter 3 --charge 2` sous Chromium et sous WebKit avant
d'entrer dans le jeu. Le job compare aussi l'empreinte de la page fabriquée à celle que « Vérifier » a jouée
(information : un écart se signale en avertissement, la fumée fait foi). Bilans dans l'artefact `fumee`.

Avant de publier, lancer `python tests/cibles.py --publication` chez soi reste le meilleur moyen d'éviter une surprise.
`--fumee` (une minute) se lance aussi chez soi, après `python build/construire.py`.

**Republier le site** sans nouvelle version (après un changement de `site/` : page de présentation, films…) :
Actions › Publier › Run workflow › branche `main`, `republier-le-site`. Le site est reconstruit à partir des Releases, avec
les pages de `main`. L'environnement `publication` doit accepter la branche `main` (§ 4) : sinon GitHub refuse l'exécution
aussitôt (« not allowed to deploy to publication »), sans rien changer au site.

**Essayer sans rien publier** : un envoi sur la branche `fabrication`, ou Run workflow › `essai`. Toute la chaîne passe (le
commit doit déjà avoir passé « Vérifier », donc venir de `essai` ou de `main`), avec des clés jetables ; rien n'est signé
pour de vrai ni mis en ligne. L'essai relit aussi les versions déjà publiées et contrôle leurs empreintes, comme une vraie
publication, puis prépare le site une seconde fois avec les pages et les outils de `main`. Seul le dépôt dans une Release
(`deposer.py`) n'y passe pas : ses tests le jouent sans réseau.

**Publier sans Linux, en secours.** Si le paquet Linux ne se fabrique plus et qu'une correction presse, ajouter dans
`site/notes/<version>.md` un paragraphe qui commence par « Sans paquet Linux : » et dit la raison aux lecteurs, par
exemple « Sans paquet Linux : il suivra avec la prochaine version. ». L'action saute alors la fabrication du `.deb`. Les
ordinateurs Linux gardent leur version et rien ne leur est proposé (« Vérifier maintenant » y affiche, à tort, qu'aucune
version stable n'est publiée) ; la page Télécharger les envoie vers les Releases. Sans ce paragraphe, un `.deb` manquant
arrête la publication. Le paquet revient avec le numéro suivant, jamais dans la même version. Ce secours couvre une panne de
la fabrication, dans « Publier » ; « Vérifier », lui, relit toujours le code Linux de l'application (Clippy).

## 1 bis. Le dépôt de la Forge

Le dépôt de la [Forge des communs numériques éducatifs](https://forge.apps.education.fr/franckvarault/glacis) est une
copie de ce dépôt : mêmes commits, même branche `main`. Il ne reçoit que les **versions stables** : quand « Publier » a mis
en ligne une version stable, l'action **« Envoyer vers la Forge »** (`.github/workflows/forge.yml`) se propose, et attend que
le responsable du projet l'approuve (« Review deployments » › `forge`). Elle envoie `main` et les étiquettes stables qu'elle
contient, sans jamais forcer. Une bêta ne la déclenche pas. Sans approbation, rien ne part ; on peut la relancer plus tard à
la main : Actions › Envoyer vers la Forge › Run workflow, branche `main`.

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
| `avis_rust.py` | lance `cargo audit`, moins les avis acceptés pour un temps dans `avis-acceptes.json` (§ 6) |
| `controler-politique.py` | avant la mise en ligne, contrôle que la politique de contenu écrite par le site de `main` permet tous les scripts et toutes les adresses dont la version publiée a besoin |
| `relire-en-ligne.py` | après la mise en ligne, relit sur le site `versions.json` et tout ce que téléchargent les mises à jour, et échoue si un octet diffère : un poste refuserait la mise à jour. Relit aussi chaque page, à ce que Cloudflare y ajoute près (§ 5), et contrôle la version annoncée (`--attendue`) |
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
effet ses scripts (protection contre les robots, mesure de fréquentation) à toute page HTML, et y chiffre les adresses de
courriel : Glacis y verrait une autre empreinte que celle de `versions.json` et refuserait la mise à jour. Un fichier texte
est servi tel quel, et compressé. `_headers` l'enregistre sous le nom `Glacis.html`.

**Aucun thème n'est livré dans la page** (depuis la 6.0.1). Les collections qu'on y voit viennent du navigateur ou du
dossier de la classe de celui qui regarde ; publier ne les retire pas : Réglages › Apparence › Thème, « Retirer la
collection ».

## 6. Versions figées, et comment les monter

Les versions de ce tableau ne changent pas d'elles-mêmes : une publication urgente ne découvre pas un outil nouveau. En
échange, elles se montent à la main, **en début de lot et jamais le jour d'une correction urgente**, puis s'essaient
par « Publier › essai » (§ 1), qui fabrique tout sans rien publier. Bougent encore seuls : les correctifs de Node 24 et de
Python 3.12, les paquets `apt`, et ce que GitHub installe d'avance sur ses machines (le compilateur C++ de Windows peut même
y changer de version majeure sous le même nom de machine).

| Quoi | Où c'est écrit | Quand | Comment |
|---|---|---|---|
| Rust | `rust-toolchain.toml`, et nulle part ailleurs | deux fois par an, ou si une bibliothèque l'exige | changer `channel` ([versions](https://blog.rust-lang.org/)), corriger les remarques de Clippy et la mise en forme (`cargo fmt`) |
| Machine Windows | `runs-on: windows-2025` (`publier.yml` et, dans l'atelier, `application-windows.yml`) | quand GitHub annonce son retrait ([liste](https://github.com/actions/runner-images)) | le nom de la suivante, jamais `windows-latest` |
| Machines Linux | `runs-on: ubuntu-24.04` (toutes les actions) | de même | de même |
| Conteneur du `.deb` | `container: ubuntu:22.04@sha256:…` (`publier.yml`) | deux fois par an | `docker pull ubuntu:22.04` donne la nouvelle empreinte. **Garder 22.04** tant que la page Télécharger promet Ubuntu 22.04, Mint 21, Zorin 17 et Debian 12 : un `.deb` fabriqué sur une version plus récente ne s'y lance pas |
| rustup, dans ce conteneur | `publier.yml`, version et empreinte | avec le conteneur | version : `https://static.rust-lang.org/rustup/release-stable.toml` ; empreinte : l'adresse de téléchargement, suivie de `.sha256` |
| Node et Python | `node-version`, `python-version` (toutes les actions), README | quand leur entretien s'arrête (Node 24 : avril 2028 ; Python 3.12 : octobre 2028) | le numéro suivant partout à la fois ; la page doit rester la même. Le conteneur du `.deb` emploie son propre Python |
| cargo-audit | `verifier.yml`, `--version` | avec Rust | la version de [crates.io](https://crates.io/crates/cargo-audit) |
| Outils npm et Python | `package-lock.json`, `tauri/package-lock.json`, `site/outils/signature/` et `site/outils/deploiement/package-lock.json`, `site/outils/exigences.txt`, `tests/requirements.txt`, `tests/exigences-ci.txt` | deux fois par an | `npm install --save-exact <nom>@<version>` dans le dossier ; pour Python, la version et ses empreintes |
| Actions de GitHub | leur commit, étiquette en commentaire | deux fois par an | `git ls-remote https://github.com/<action> refs/tags/<étiquette>` |
| Bibliothèques Rust | `tauri/src-tauri/Cargo.lock` | à chaque avis de sécurité | `cargo update -p <nom>`, puis `python3 build/licences-rust.py` |

**Clippy** relit le Rust de l'application, celui de Linux et celui de Windows : la moindre remarque arrête « Vérifier ».
Chez soi : `cd tauri/src-tauri && cargo clippy --locked --all-targets -- -D warnings`. Pour Windows, ajouter
`--target x86_64-pc-windows-msvc`, après `rustup target add x86_64-pc-windows-msvc` ; `llvm-rc` (paquet `llvm`) suffit.

**Un avis de sécurité le jour d'une correction.** « Vérifier » cherche chaque fois les avis publiés sur les bibliothèques
Rust. Une faille annoncée dans la journée l'arrête, même sans rapport avec la correction (une bibliothèque abandonnée ou
déconseillée s'affiche seulement). D'abord, monter la bibliothèque. Si c'est
impossible, ou trop risqué ce jour-là, lire l'avis, puis l'accepter pour un temps dans `site/outils/avis-acceptes.json` :

```json
[{ "avis": "RUSTSEC-2027-0001", "raison": "pourquoi Glacis peut attendre", "fin": "2027-02-15" }]
```

La fin est à trois mois au plus. Le lendemain de cette date, l'avis arrête de nouveau tout (`site/outils/avis_rust.py`).
