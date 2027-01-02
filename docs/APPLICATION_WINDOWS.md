# Application de bureau : Windows et Linux (Tauri 2)

> Depuis le 29 novembre 2026, la même coquille donne aussi l'**application Linux** (paquet `.deb`, moteur
> WebKitGTK) : ce document garde son nom, ce qui est propre à Linux est au § 7 et dans `tauri/LISEZ-MOI.md` › Linux.

**En bref.** L'application « Glacis » pour Windows affiche **la même page** que le navigateur (`dist/Glacis.html`,
édition Classe) dans une fenêtre **WebView2**, avec une petite partie en Rust pour ce qu'une page ne sait pas faire :
**retenir le dossier** de la classe et y lire/écrire, choisir ce dossier, plein écran, ouvrir des sites, **installer une
mise à jour signée**. Rien d'autre ne diffère : la page détecte l'application par `AppliBureau.actif`. Le mode d'emploi de
fabrication est dans [`../tauri/LISEZ-MOI.md`](../tauri/LISEZ-MOI.md) ; ce document en décrit l'architecture.

---

## 1. Fichiers

| Fichier | Rôle |
|---|---|
| `tauri/src-tauri/src/lib.rs` | commandes Rust (≈ 250 lignes), clé publique `CLE_MAJ`, greffons |
| `tauri/src-tauri/src/main.rs` | point d'entrée (appelle `run()`) |
| `tauri/src-tauri/src/installation.rs` | installer une mise à jour déjà vérifiée selon le format de l'application : installateur Windows (`/P /UPDATE /R`), `.deb` (`pkexec dpkg -i`, dossier temporaire privé), AppImage (remplacement du fichier) ; format de cette installation (`format_installe`) |
| `tauri/src-tauri/tauri.conf.json` | identifiant `fr.glacis-classe.glacis`, fenêtre `main` (1366 × 768 minimum 1024 × 640, **agrandie**, glisser-déposer coupé), `withGlobalTauri`, NSIS **par utilisateur** en français, `createUpdaterArtifacts: false` |
| `tauri/src-tauri/capabilities/default.json` | permissions `core:default` pour la fenêtre **`main` seulement** : les fenêtres de sites n'ont accès à aucune commande |
| `tauri/src-tauri/Cargo.toml` | dépendances : `tauri` 2, `tauri-plugin-dialog`, `-opener`, `-single-instance`, `serde`, `minisign-verify`, `base64`, `percent-encoding` ; profil `release` optimisé en taille |
| `tauri/package.json` | `@tauri-apps/cli` 2.12.4 (construction seulement) |
| `tauri/icone.svg`, `tauri/icone.png`, `tauri/src-tauri/icons/` | icône Glacis : le dessin d'origine est `icone.svg` (G cursif sur une feuille Seyès vernie) ; `icone.png` (1024 px) et les tailles de `icons/` en sont tirés (`rsvg-convert`, puis `.ico` à 16, 24, 32, 48, 64 et 256 px) ; crédit dans `vendor/LICENCES.md` |
| `tauri/src-tauri/about.toml`, `tauri/src-tauri/licences/` | licences de Tauri, des bibliothèques Rust et du chargeur WebView2 : `licences-rust.txt` (Windows) et `licences-rust-linux.txt`, écrites par `build/licences-rust.py` (cargo-about), chacune intégrée à l'application de son système (commande `licences_rust`, Réglages › À propos) et installée (`bundle.resources`) ; refusées par `construire-appli.py` si elles ne correspondent plus à `Cargo.lock` |
| dossier `www` de `tauri/` (ignoré, créé à la construction) | page copiée par `build/construire-appli.py` |
| `src/coeur/appli-bureau.js` | pendant côté page : `AppliBureau`, `DossierBureau`, `FichierBureau`, `EcritureBureau` |
| `tests/appli_bureau.py` | simulation sans Windows (faux `window.__TAURI__`) |
| `tests/applis.py` | panneau Applis et pont des applis, simulés sans Windows |
| `.github/workflows/application-windows.yml` | fabrication d'essai sous Windows, **à la demande** seulement |
| `.github/workflows/publier.yml` | action « Publier » du dépôt public : fabrique, signe et publie les installateurs (`docs/PUBLICATION.md`) |

Les numéros de `tauri.conf.json` et `Cargo.toml` du dépôt (5.0.0) ne font pas foi : `construire-appli.py` y écrit la
version de `src/coeur/version.js` au moment de construire.

## 2. Commandes Rust (`invoke`)

Depuis le lot B de l'audit de sécurité (13 novembre 2026), les six commandes de fichiers (`lister`, `infos`, `lire`,
`ecrire`, `creer_dossier`, `supprimer`) n'agissent **que dans le dossier retenu** (`src/chemins.rs`, `dans_racine`) :
chemin absolu, sans `..`, sans `:` après le lecteur, commençant par le dossier retenu (majuscules indifférentes) ; puis,
sur le disque, le plus proche parent existant, liens et jonctions résolus, reste dans ce dossier. Hors du dossier :
erreur (`infos` répond « rien »). Un disque qui ne répond pas est aussi une erreur, jamais « rien » (`chemins::nature`)
: la page crée ce qui manque, elle attend ce qui ne répond pas. Le dossier lui-même n'est jamais supprimé, ni recréé s'il est introuvable.

| Commande | Arguments | Effet |
|---|---|---|
| `lister` | `chemin` | noms et nature des entrées d'un dossier |
| `infos` | `chemin` | `{dossier, taille, modif}` ou rien si absent |
| `lire` | `chemin` | octets bruts du fichier |
| `ecrire` | en-tête `chemin` (encodé), corps = octets | écriture **atomique** (fichier temporaire `.<nom>.ecriture`, nommé par `chemins::chemin_temporaire` et toujours créé tout neuf, jamais au travers d'un lien ; **confirmé par le disque**, `sync_all` ; puis renommage, réessayé trois fois : `ecriture::ecrire_a_la_place`). Un renommage refusé pour de bon est une erreur : l'ancien fichier n'est pas touché, le nouveau reste à côté, la page garde la donnée et réessaie. Un fichier neuf n'est jamais créé vide (`DossierBureau.getFileHandle`) |
| `creer_dossier` | `chemin` | crée **un** dossier (le parent doit exister : un dossier « Glacis » absent n'est jamais recréé vide) |
| `supprimer` | `chemin`, `recursif` | fichier ou dossier du dossier retenu, jamais le dossier retenu lui-même |
| `choisir_dossier` | — | fenêtre de Windows ; le choix est **retenu** dans `%APPDATA%\fr.glacis-classe.glacis\dossier-glacis.txt` |
| `dossier_retenu` | — | chemin retenu |
| `origine_appli` | `nom` | le début de l'adresse d'une appli, d'après son nom dans « Applis » (`src/cloison.rs`) |
| `reprendre_dossier` | `chemin` | poste équipé avant que l'application retienne le dossier (chemin gardé par la page seule ; essai 5.2.34 : sans lui, les applis du Store ne trouvaient pas le dossier) : la page le transmet au démarrage ; retenu **une fois**, seulement si aucun dossier ne l'est encore, si le chemin est complet et s'il contient un sous-dossier `reglages` (lot B) ; jamais de remplacement ; rend vrai si c'est le dossier retenu |
| `plein_ecran` | `etat` (vrai, faux ou rien = bascule) | rend l'état d'avant |
| `ouvrir_url` | `url` (http/https seulement) | navigateur de l'ordinateur (comptes Google, téléchargements) |
| `ouvrir_site` | `url`, `titre` | fenêtre de l'application par site (`site-<hôte>`, « . » écrit « _ » : deux sites, deux fenêtres), rouverte si elle existe ; une autre adresse du même site y est ouverte (la même adresse ramène la fenêtre telle quelle) |
| `installer_paquet` | en-têtes `signature`, `version` ; corps = paquet | vérifie la signature Minisign avec `CLE_MAJ`, **refuse un paquet plus ancien** que l'application (version lue dans le nom de fichier du commentaire signé, `timestamp:…\tfile:Glacis_<v>_x64-setup….exe`) et **un paquet d'un autre format** que l'installation (`.exe`, `.deb`, `.AppImage` : `chemins::format_signe`), puis installe (`installation.rs`) et ferme l'application, qui se rouvre |
| `systeme` | — | `{nom, architecture, format}` : `windows`/`linux`, `x86_64`, `nsis`/`deb`/`appimage` (ou rien : application lancée hors d'une installation) ; la page en tire le nom de plateforme de la fiche (`AppliBureau.clesPlateforme`) et le mot « Windows » ou « Linux » des textes (`AppliBureau.nomSysteme`) |

Greffon `single-instance` : un second lancement ramène la fenêtre déjà ouverte.

**Protocole `appli`** (`register_uri_scheme_protocol`, `servir_appli`) : sert les applis HTML du dossier
`Glacis/Applis`, chacune à **son adresse** (`http://appli.<cloison>.localhost/<appli>/<fichier>` sous Windows ;
`appli://<cloison>.localhost/` ailleurs ; la page la demande par la commande `origine_appli`, règle dans
`src/cloison.rs`) et le pont `/_ma-classe/pont.js` (`src/applis/pont-applis.js`, intégré par `include_str!`). Refusés : `.`/`..`, fichiers
cachés, `:` et `\`, le dossier `donnees` d'une appli, tout chemin réel hors de `Applis`. Aucune commande n'est
accessible aux applis (§ 6). Détails : [`APPLIS.md`](APPLIS.md).

## 3. Côté page

- `AppliBureau.actif = !!window.__TAURI__?.core?.invoke` ; `html.bureau` est posé au démarrage.
- **Dossier** : `Dossier.choisir()` → `AppliBureau.choisirDossier()` ; au démarrage, `AppliBureau.dossierRetenu()`
  (fichier du profil ; à défaut, l'ancien `localStorage` `glacis-bureau-dossier`, adopté une fois par
  `reprendre_dossier`, qui ne le retient que s'il contient `reglages` ; sinon l'accueil propose « Choisir le dossier ») ; `Dossier.brancher` refuse un chemin
  introuvable (`NotFoundError`) au lieu de le recréer.
- **Adaptateurs** : `DossierBureau` et `FichierBureau` offrent les méthodes des poignées du navigateur
  (`getDirectoryHandle`, `getFileHandle`, `entries`, `removeEntry`, `getFile`, `createWritable`, `queryPermission`…) :
  `Store`, Documents, Sauvegardes, Lecture, thèmes… ne voient pas la différence. **Tout nouvel accès aux fichiers** passe
  par ces adaptateurs.
- **Plein écran** : bouton de la barre masqué, touche F conservée ; **sites** : « dans une fenêtre » de l'application ou
  « Dans le navigateur » ; **mises à jour** : `MiseAJour.verifier` lit `appli/latest.json` ou `appli/essai/latest.json`.

## 4. Mise à jour automatique

1. La page télécharge la fiche et l'installateur par le **réseau de Windows** (WebView2) : proxy et certificats
   d'inspection de l'école sont respectés (le module de mise à jour de Tauri, qui a son propre accès réseau, restait
   bloqué : c'est pourquoi il n'est pas utilisé, `createUpdaterArtifacts: false`).
2. La page passe les octets et la signature de `latest.json` à `installer_paquet`.
3. Rust vérifie la signature avec `CLE_MAJ` (refus sinon), lance l'installateur NSIS en mode passif et quitte ;
   l'installateur relance Glacis. Le dossier retenu et les réglages du poste ne bougent pas.
4. La signature est **produite à la publication** par le dépôt public (le script `signer-appli.py` du dépôt public, secret
   `TAURI_SIGNING_PRIVATE_KEY`) : voir `PUBLICATION.md`.

À ne pas confondre : cette signature de **mise à jour** n'est pas une signature d'**éditeur** Windows. L'installateur
n'étant pas signé par un certificat de code, SmartScreen affiche « Windows a protégé votre ordinateur » à la première
installation (« Informations complémentaires » → « Exécuter quand même »).

## 5. Fabriquer

- **Installateurs publiés** : fabriqués par l'action « Publier » de ce dépôt (job « Application Windows », sur
  `windows-2025`) : `construire-appli.py` (page de l'édition Classe dans `index.html` du dossier `www` de `tauri/`, fabriqué et ignoré par Git, numéro reporté aussi
  dans `Cargo.lock`) → outil Tauri par `npm ci --ignore-scripts` (`tauri/package-lock.json`, versions et empreintes
  fixées) → `npx tauri build --bundles nsis -- --locked` (rien d'autre que `Cargo.lock`). L'installateur est ensuite
  signé et publié avec la page : voir [`PUBLICATION.md`](PUBLICATION.md).
- **Essayer une modification** sans rien publier : un envoi sur la branche `fabrication` (ou Actions › Publier › Run
  workflow › `essai`) fabrique l'installateur et le garde 3 jours comme artefact « installateur ».
- **Poste Windows** (Rust, Node, outils C++ de Visual Studio) :
  `python build/construire-appli.py && cd tauri && npm ci && npx tauri build --bundles nsis`.

## 6. Sécurité

- Les fenêtres de **sites** n'ont aucune permission (capacité limitée à `main`) et **restent sur le web** (lot A de
  l'audit de sécurité, 1er décembre 2026) : `ouvrir_site` refuse `localhost` et `*.localhost`, et la fenêtre refuse
  toute navigation vers ces adresses (`on_navigation`, règle `site_web_permis` de `src/appli.rs`). Sans cette garde,
  un lien ou un script du site pouvait conduire sa fenêtre vers `http://tauri.localhost` ou `http://appli.localhost`,
  adresses que Tauri tient pour « locales ».
- `ouvrir_url` et `ouvrir_site` n'acceptent que `http`/`https`.
- `installer_paquet` refuse une version mal formée, toute signature invalide et un installateur plus ancien que
  l'application (pas de retour en arrière vers une version signée mais vulnérable).
- **Commandes de fichiers limitées au dossier retenu** (lot B, 13 novembre 2026, § 2) : même un code glissé dans la page
  ne pourrait rien lire, écrire ni supprimer ailleurs sur l'ordinateur. Tests : `rustc --test src/chemins.rs`
  (dans `tauri/src-tauri`) et `tests/appli_bureau.py` (le faux système applique la même règle et vérifie que la page
  ne sort jamais du dossier).
- **Politique de contenu** (`app.security.csp` de `tauri.conf.json`) : scripts de la page seulement (Tauri ajoute à
  la compilation l'empreinte SHA-256 de chaque `<script>` non vide, dont le texte de pdf.js recréé à la première
  ouverture d'un PDF) : **un attribut d'événement injecté (`<img onerror>`) ne s'exécute pas** ; styles en ligne
  permis (`dangerousDisableAssetCspModification: ["style-src"]`, sans quoi Tauri y ajouterait un nonce qui bloquerait
  les attributs `style`) ; images, polices, sons : la page, `data:` et `blob:` ; réseau : la page, l'IPC de Tauri
  (`ipc:`, `http://ipc.localhost`) et `https://glacis-classe.fr` seulement (une adresse de mise à jour réglée à la
  main ailleurs ne répondrait plus) ; cadres : sites `http:`/`https:`, applis (`appli:`, ou `http:` sous Windows),
  classe de démonstration (`'self'`), `blob:` ; fil de pdf.js : `blob:` ; ni `object` ni `eval`. Vérifiée dans Chromium
  par `tests/csp_serveur.py` (même politique, mêmes empreintes) : scénario `csp_application` et suite complète servie
  sous la politique. La page porte aussi la sienne (`build/politique_page.py`) : les deux s'appliquent ensemble, donc
  **une source ajoutée ici doit l'être aussi dans `src/index.html`** (le scénario `csp_page` le vérifie).
- **Liste des commandes dans `build.rs`** (`AppManifest`, lot A de l'audit de sécurité, 1er décembre 2026 ; remplace
  l'écart gardé le 13 novembre) : sans elle, Tauri laissait **toute page servie par l'application** (fenêtre de site
  ramenée sur une adresse locale, appli ouverte seule dans une fenêtre) appeler `lister`, `lire`, `ecrire`, `supprimer`…,
  la capacité « `main` seulement » ne couvrant que les fonctions de Tauri. Désormais chaque commande a sa permission
  `allow-<commande>`, donnée à la seule fenêtre `main` (`capabilities/default.json`). **Ajouter une commande** : la
  mettre dans `generate_handler!` (`src/lib.rs`), dans `COMMANDES` (`build.rs`) et sa permission dans
  `capabilities/default.json` ; `build.rs` arrête la compilation sur tout oubli, avec le message qui dit quoi corriger.
  Les permissions sont fabriquées dans `src-tauri/permissions/autogenerated/` (ignoré par Git).
- **Applis enfermées** (23 décembre 2026, `src/cloison.rs`) : WebView2 donne à tous les cadres de la fenêtre de quoi
  appeler les commandes, et Tauri tient pour siennes les pages de `http://appli.localhost`, le nom exact du protocole.
  Chaque appli a donc une adresse que Tauri ne reconnaît pas, et l'ancienne adresse commune ne sert plus rien. Seconde
  barrière : `commandes_de_glacis` refuse toute commande dont l'en-tête `Origin` n'est pas la page de Glacis. Chaque
  fichier d'appli part avec sa politique de contenu (Internet fermé sauf `"internet": true`), et la fenêtre principale
  ne peut plus quitter Glacis sous Windows (`garde_de_la_fenetre`). **Ne jamais servir de page à un nom qui soit
  exactement celui d'un protocole enregistré.** Essai : une page d'appli qui appelle `systeme` doit rester sans réponse.
- **Dossier `donnees` des applis** (lot A, 1er décembre 2026) : refusé dans l'adresse (y compris `donnees.` et
  `donnees%20`, que Windows ramène à `donnees`) **et** sur le chemin réel du fichier (noms courts `DONNEE~1`, liens) :
  `acces_refuse` de `src/appli.rs`, appliquée deux fois par `servir_appli`.
- Ne jamais charger un contenu distant dans la fenêtre `main`.

## 7. Linux (29 novembre 2026) et macOS

**Linux : fait** (Windows et Linux).

- **Format** : `.deb` (Zorin OS, Ubuntu, Debian, Mint : petit, WebKitGTK fourni par le système, se met à jour avec le
  mot de passe d'administrateur). Plus d'AppImage depuis le 18 décembre 2026 (80 Mo : le site de Cloudflare Pages refuse
  les fichiers de plus de 25 Mo ; le code de `installation.rs` sait encore la remplacer sur place, sans paquet publié).
  Fabriqué par le dépôt public dans un conteneur **Ubuntu 22.04** : utilisable sur Ubuntu 22.04
  et suivants (Zorin OS 17 et 18, Mint 21 et 22, Debian 12…).
- **Fiche `latest.json`** : une plateforme par paquet, `windows-x86_64`, `linux-x86_64-deb`
  (une version de secours peut sortir sans paquet Linux : [`PUBLICATION.md`](PUBLICATION.md) § 1) ; noms
  `Glacis_<v>_amd64.deb` (`-essai` avant l'extension pour le canal d'essai). Une
  application Linux qui ne trouve pas son paquet dans la fiche n'a rien à installer (« à jour »).
- **Code** : aucune autre différence dans `lib.rs` (`app_config_dir` donne `~/.config/fr.glacis-classe.glacis/`) ;
  installation des mises à jour par format (`installation.rs`) ; WebKitGTK sans rendu DMA-BUF (fenêtre vide sinon sur bien des ordinateurs) ;
  rendu logiciel automatique sans pilote graphique (`rendu_linux.rs`) ; liste de polices propre à Glacis (`polices_linux.rs`). Mode d'emploi pour l'enseignant :
  [`APPLICATION_LINUX.md`](APPLICATION_LINUX.md).
- **Essayé le 29 novembre 2026** sur Ubuntu 24.04 (même base que Zorin OS 18), dans un écran virtuel : le `.deb` et
  l'AppImage (alors publiée) démarrent, rebranchent le dossier retenu, écrivent les données de la classe, affichent l'Accueil, les
  Tableaux, Explorer et l'appli Échecs (protocole `appli://`) ; fenêtre sans barre de titre avec ses pastilles.
- **Essayé sur un vrai poste** (Zorin OS, carte NVIDIA) en décembre 2026 : fenêtre blanche, d'abord attribuée à Secure
  Boot, qui refusait le pilote NVIDIA ; elle l'était encore une fois le pilote réparé. La cause était la liste commune
  des polices (23 décembre) : Glacis s'affiche avec une liste neuve.
- **Reste à vérifier sur un vrai poste** (Zorin OS 18, version candidate) : impression, export PDF, Word,
  fluidité, polices, glisser-déposer, plein écran, mise à jour réelle des deux formats, choix du dossier (fenêtre GTK).

**macOS** : page HTML seulement pour la 6.0 (décision du 22 novembre 2026). Il faudrait WKWebView, une fiche
`darwin-aarch64`, la signature et la notarisation d'Apple (compte développeur payant).
