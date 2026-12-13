# Application Windows (Tauri 2)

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
| `tauri/src-tauri/tauri.conf.json` | identifiant `fr.glacis-classe.glacis`, fenêtre `main` (1366 × 768 minimum 1024 × 640, **agrandie**, glisser-déposer coupé), `withGlobalTauri`, NSIS **par utilisateur** en français, `createUpdaterArtifacts: false` |
| `tauri/src-tauri/capabilities/default.json` | permissions `core:default` pour la fenêtre **`main` seulement** : les fenêtres de sites n'ont accès à aucune commande |
| `tauri/src-tauri/Cargo.toml` | dépendances : `tauri` 2, `tauri-plugin-dialog`, `-opener`, `-single-instance`, `serde`, `minisign-verify`, `base64`, `percent-encoding` ; profil `release` optimisé en taille |
| `tauri/package.json` | `@tauri-apps/cli` 2.12.4 (construction seulement) |
| `tauri/icone.svg`, `tauri/icone.png`, `tauri/src-tauri/icons/` | icône Glacis : le dessin d'origine est `icone.svg` (G cursif sur une feuille Seyès vernie) ; `icone.png` (1024 px) et les tailles de `icons/` en sont tirés (`rsvg-convert`, puis `.ico` à 16, 24, 32, 48, 64 et 256 px) ; crédit dans `vendor/LICENCES.md` |
| `tauri/src-tauri/about.toml`, `tauri/src-tauri/licences/` | licences de Tauri, des bibliothèques Rust et du chargeur WebView2 : `licences-rust.txt` écrit par `build/licences-rust.py` (cargo-about), intégré (commande `licences_rust`, Réglages › À propos) et installé (`bundle.resources`) ; refusé par `construire-appli.py` et `publier-appli.py` s'il ne correspond plus à `Cargo.lock` |
| dossier `www` de `tauri/` (ignoré, créé à la construction) | page copiée par `build/construire-appli.py` |
| `src/coeur/appli-bureau.js` | pendant côté page : `AppliBureau`, `DossierBureau`, `FichierBureau`, `EcritureBureau` |
| `tests/appli_bureau.py` | simulation sans Windows (faux `window.__TAURI__`) |
| `tests/applis.py` | panneau Applis et pont des applis, simulés sans Windows |
| `.github/workflows/application-windows.yml` | fabrication d'essai sur `windows-latest`, **à la demande** seulement |
| `build/publier-appli.py` | dépose la coquille (`tauri/package.json`, `tauri/src-tauri/` sans `target/`, et les fichiers de la page que le code Rust intègre par `include_str!`, comme `src/applis/pont-applis.js`) et `latest.json` dans le dépôt public, qui fabrique l'installateur publié |

Les numéros de `tauri.conf.json` et `Cargo.toml` du dépôt (5.0.0) ne font pas foi : `construire-appli.py` y écrit la
version de `src/coeur/version.js` au moment de construire.

## 2. Commandes Rust (`invoke`)

Depuis le lot B de l'audit de sécurité (13 novembre 2026), les six commandes de fichiers (`lister`, `infos`, `lire`,
`ecrire`, `creer_dossier`, `supprimer`) n'agissent **que dans le dossier retenu** (`src/chemins.rs`, `dans_racine`) :
chemin absolu, sans `..`, sans `:` après le lecteur, commençant par le dossier retenu (majuscules indifférentes) ; puis,
sur le disque, le plus proche parent existant, liens et jonctions résolus, reste dans ce dossier. Hors du dossier :
erreur (`infos` répond « rien »). Le dossier lui-même n'est jamais supprimé, ni recréé s'il est introuvable.

| Commande | Arguments | Effet |
|---|---|---|
| `lister` | `chemin` | noms et nature des entrées d'un dossier |
| `infos` | `chemin` | `{dossier, taille, modif}` ou rien si absent |
| `lire` | `chemin` | octets bruts du fichier |
| `ecrire` | en-tête `chemin` (encodé), corps = octets | écriture **atomique** (fichier temporaire `.<nom>.ecriture` puis renommage) |
| `creer_dossier` | `chemin` | crée **un** dossier (le parent doit exister : un dossier « Glacis » absent n'est jamais recréé vide) |
| `supprimer` | `chemin`, `recursif` | fichier ou dossier du dossier retenu, jamais le dossier retenu lui-même |
| `choisir_dossier` | — | fenêtre de Windows ; le choix est **retenu** dans `%APPDATA%\fr.glacis-classe.glacis\dossier-glacis.txt` |
| `dossier_retenu` | — | chemin retenu |
| `reprendre_dossier` | `chemin` | poste équipé avant que l'application retienne le dossier (chemin gardé par la page seule ; essai 5.2.34 : sans lui, les applis du Store ne trouvaient pas le dossier) : la page le transmet au démarrage ; retenu **une fois**, seulement si aucun dossier ne l'est encore, si le chemin est complet et s'il contient un sous-dossier `reglages` (lot B) ; jamais de remplacement ; rend vrai si c'est le dossier retenu |
| `plein_ecran` | `etat` (vrai, faux ou rien = bascule) | rend l'état d'avant |
| `ouvrir_url` | `url` (http/https seulement) | navigateur de l'ordinateur (comptes Google, téléchargements) |
| `ouvrir_site` | `url`, `titre` | fenêtre de l'application par site (`site-<hôte>`), rouverte si elle existe |
| `installer_paquet` | en-têtes `signature`, `version` ; corps = installateur | vérifie la signature Minisign avec `CLE_MAJ`, **refuse un installateur plus ancien** que l'application (version lue dans le nom de fichier du commentaire signé, `timestamp:…\tfile:Glacis_<v>_x64-setup….exe`), écrit l'installateur dans le dossier temporaire, le lance (`/P /UPDATE /R`) et ferme l'application |

Greffon `single-instance` : un second lancement ramène la fenêtre déjà ouverte.

**Protocole `appli`** (`register_uri_scheme_protocol`, `servir_appli`) : sert les applis HTML du dossier
`Glacis/Applis` à l'adresse `http://appli.localhost/<appli>/<fichier>` (Windows ; `appli://localhost/` ailleurs) et le
pont `/_ma-classe/pont.js` (`src/applis/pont-applis.js`, intégré par `include_str!`). Refusés : `.`/`..`, fichiers
cachés, `:` et `\`, le dossier `donnees` d'une appli, tout chemin réel hors de `Applis`. Origine distincte de la page et
cadre `sandbox` : aucune commande n'est accessible aux applis. Détails : [`APPLIS.md`](APPLIS.md).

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
   `TAURI_SIGNING_PRIVATE_KEY`) : voir `VERSIONS_ET_PUBLICATION.md`.

À ne pas confondre : cette signature de **mise à jour** n'est pas une signature d'**éditeur** Windows. L'installateur
n'étant pas signé par un certificat de code, SmartScreen affiche « Windows a protégé votre ordinateur » à la première
installation (« Informations complémentaires » → « Exécuter quand même »).

## 5. Fabriquer

- **Installateurs publiés** (depuis le 9 novembre 2026) : fabriqués par le dépôt **public** `ma-classe-versions`, dont
  les minutes GitHub ne sont pas limitées. `build/publier-appli.py --canal stable|essai` y copie la coquille dans
  `coquille/<canal>/` ; l'action « Publier les mises à jour » (le script `fabriquer-appli.py` du dépôt public `ma-classe-versions`) met la page publiée du canal
  dans `www/index.html`, reporte la version (aussi dans `Cargo.lock`), installe l'outil Tauri par `npm ci --ignore-scripts`
  (`tauri/package-lock.json`, versions et empreintes fixées, copié avec la coquille depuis le lot C de l'audit de sécurité),
  compile (`npx tauri build --bundles nsis -- --locked` : rien d'autre que `Cargo.lock`), garde la fabrication en cache
  tant que coquille et page ne changent pas, puis signe et publie. La page de l'installateur est donc **exactement**
  celle du canal. Une branche `dev/fabrication-*` du dépôt public fabrique sans rien publier.
- **Essai d'une coquille dans le dépôt privé** : « Run workflow » (Actions › Application Windows), à la demande seulement
  (une minute Windows compte double dans le quota). Étapes : Python 3.12 → `construire-appli.py` (numéro reporté aussi
  dans `Cargo.lock`) → Node 24 → Rust stable (cache) → `npm ci --ignore-scripts` → `npx tauri build --bundles nsis --
  --locked` ; artefact « Glacis - installateur Windows » (3 jours). Actions désignées par leur commit (Node 24).
  Les branches `appli-paquets` et `appli-paquets-essai` ne sont plus écrites (historique).
- **Poste Windows** (Rust, Node, outils C++ de Visual Studio) :
  `python build/construire-appli.py && cd tauri && npm ci && npx tauri build --bundles nsis`.
- Les artefacts GitHub ne sont pas téléchargeables depuis certaines machines de travail des assistants (hôte de stockage
  refusé par le proxy) : c'était la raison d'être des branches de paquets. Depuis que le dépôt public fabrique et publie
  lui-même l'installateur, aucun artefact n'a plus à être téléchargé.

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
  main ailleurs ne répondrait plus) ; cadres : sites `http:`/`https:`, applis (`appli:`, `http://appli.localhost`),
  classe de démonstration (`'self'`), `blob:` ; fil de pdf.js : `blob:` ; ni `object` ni `eval`. Vérifiée dans Chromium
  par `tests/csp_serveur.py` (même politique, mêmes empreintes) : scénario `csp_application` et suite complète servie
  sous la politique.
- **Liste des commandes dans `build.rs`** (`AppManifest`, lot A de l'audit de sécurité, 1er décembre 2026 ; remplace
  l'écart gardé le 13 novembre) : sans elle, Tauri laissait **toute page servie par l'application** (fenêtre de site
  ramenée sur une adresse locale, appli ouverte seule dans une fenêtre) appeler `lister`, `lire`, `ecrire`, `supprimer`…,
  la capacité « `main` seulement » ne couvrant que les fonctions de Tauri. Désormais chaque commande a sa permission
  `allow-<commande>`, donnée à la seule fenêtre `main` (`capabilities/default.json`). **Ajouter une commande** : la
  mettre dans `generate_handler!` (`src/lib.rs`), dans `COMMANDES` (`build.rs`) et sa permission dans
  `capabilities/default.json` ; `build.rs` arrête la compilation sur tout oubli, avec le message qui dit quoi corriger.
  Les permissions sont fabriquées dans `src-tauri/permissions/autogenerated/` (ignoré par Git).
- **Dossier `donnees` des applis** (lot A, 1er décembre 2026) : refusé dans l'adresse (y compris `donnees.` et
  `donnees%20`, que Windows ramène à `donnees`) **et** sur le chemin réel du fichier (noms courts `DONNEE~1`, liens) :
  `acces_refuse` de `src/appli.rs`, appliquée deux fois par `servir_appli`.
- Ne jamais charger un contenu distant dans la fenêtre `main`.

## 7. Linux et macOS (novembre 2026)

- **Tauri** sait produire des paquets Linux (WebKitGTK) et macOS (WKWebView) ; le Rust actuel est portable (chemins,
  dialogues, fenêtres), sauf `installer_paquet` (arguments NSIS propres à Windows) et le chemin `%APPDATA%` (Tauri fournit
  l'équivalent de chaque système par `app_config_dir`).
- **Ce qui ne suit pas tout seul** : la page compte sur Chromium (WebView2). WebKit n'a ni `showDirectoryPicker` (sans
  objet dans l'application, qui passe par Rust) ni certaines fonctions récentes ; il faudrait tester `color-mix`,
  `backdrop-filter`, `popover`, `CompressionStream`, `documentPictureInPicture` (repli existant), pdf.js et l'export PDF.
- **À prévoir** : une action de fabrication par système, une fiche `latest.json` par plateforme (`linux-x86_64`,
  `darwin-aarch64`…), un mode d'installation des mises à jour propre à chaque système, la signature/notarisation Apple
  pour macOS. Rien n'est commencé.
