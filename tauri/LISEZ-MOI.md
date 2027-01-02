# Application de bureau « Glacis » (Tauri 2)

La même page que dans le navigateur (`dist/Glacis.html`, édition Classe), affichée par une petite
application de bureau, pour **Windows** (installateur NSIS, moteur WebView2) et, depuis le 29 novembre 2026, pour
**Linux** (paquet `.deb` pour Zorin OS, Ubuntu, Debian, Mint ;
moteur WebKitGTK). Même code Rust pour les deux ; ce qui diffère est dit plus bas (« Linux »). Ce qu'elle apporte :

- **dossier « Glacis » retenu** (fichier du profil de l'application) : choisi une fois, il est rebranché tout seul à chaque démarrage, même
  après un redémarrage du PC ou une mise à jour (plus d'autorisation à redonner). S'il est introuvable (synchronisation arrêtée,
  clé débranchée), il n'est jamais recréé vide : l'appli le signale et propose de le choisir ;
- **plein écran de la fenêtre** (touche F) : le bouton « Plein écran » de la barre de droite disparaît ;
  la fenêtre s'ouvre agrandie ;
- **sites** « dans une fenêtre » : une fenêtre de l'application par site (ou le navigateur, bouton
  « Dans le navigateur » de la barre du site, pour les comptes Google) ; une autre adresse du même site s'ouvre dans
  sa fenêtre, la même adresse la ramène telle quelle ;
- **une seule « Glacis » ouverte** : un 2e lancement ramène la fenêtre déjà ouverte.
- **fenêtre sans barre de titre de Windows** (17 novembre 2026, `decorations: false` et `shadow: true` dans
  `tauri.conf.json`) : la page dessine ses pastilles réduire, agrandir, fermer et sa poignée (`src/coeur/cadre-fenetre.js`) ;
  permissions de fenêtre dans `capabilities/default.json` (`minimize`, `toggle-maximize`, `close`, `start-dragging`).
  Une page sans ce module (ou si l'API manque) ne montre pas de pastilles : la coquille et la page partent toujours
  ensemble dans le même installateur. Pour une future version Mac, préférer `titleBarStyle: "Overlay"` (feux natifs).

## Fabriquer l'installateur

**Installateurs publiés (stable et essai)** : fabriqués, signés et publiés par l'action « Publier » de ce dépôt
([`docs/PUBLICATION.md`](../docs/PUBLICATION.md)). Tout fichier intégré par le code Rust (`include_str!`) part dans
l'application : n'y intégrer ni configuration, ni donnée, ni secret.

**Essayer une modification** sans publier : envoi sur la branche `fabrication` ; l'artefact « installateur » contient
`Glacis_<version>_x64-setup.exe`.

Sur un PC Windows (Rust, Node et les outils de compilation C++ de Visual Studio installés) :

    python build/construire-appli.py
    cd tauri && npm ci && npx tauri build --bundles nsis

`package-lock.json` fixe la version et les empreintes de l'outil Tauri ; l'action fabrique par `npm ci --ignore-scripts`.

Sur un ordinateur **Linux** (Ubuntu 22.04 ou plus récent ; paquets `libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev
libxdo-dev libssl-dev`, Rust et Node) :

    python build/construire-appli.py
    cd tauri && npm ci && npm run construire:linux      # = npx tauri build --bundles deb

Résultat : `src-tauri/target/release/bundle/deb/Glacis_<version>_amd64.deb` (≈ 5 Mo : WebKitGTK vient du système).
Pas d'AppImage : trop lourde pour le site (limite de 25 Mo par fichier, `docs/PUBLICATION.md`), décision du
18 décembre 2026 ; le code de l'application sait encore la remplacer sur place (`installation.rs`), sans qu'aucun
paquet n'en soit publié.

## Linux

- **Installer** : double-clic sur le `.deb` (Logiciels de Zorin OS ou d'Ubuntu), ou `sudo apt install ./Glacis_….deb`.
- **Fiche dans la logithèque** : avant l'installation, « Logiciels » (GNOME Software) ne lit que le résumé, la
  description et le site du paquet (`src-tauri/tauri.linux.conf.json`) ; PackageKit répond « unknown » pour la licence
  de tout `.deb`. Après, elle lit la fiche AppStream installée dans `/usr/share/metainfo/` : modèle dans
  `linux/fr.glacis_classe.glacis.metainfo.xml`, complété par `site/outils/fiche_linux.py` (version, nouveautés). Contrôle :
  `appstreamcli validate --no-net linux/fabrique/*.xml`.
- **Numéro du paquet** : pour Debian, `6.1.0-beta.3` est plus récent que `6.1.0`. L'action « Publier » passe donc le `.deb`
  par `site/outils/version_deb.py`, qui écrit `1:6.1.0~beta.3` ; le nom du fichier, la signature et la mise à jour depuis
  Glacis, qui lisent le numéro de Glacis, n'en dépendent pas. Un `.deb` fabriqué à la main garde l'ancien numéro.
- **Dossier retenu** : `~/.config/fr.glacis-classe.glacis/dossier-glacis.txt` ; données du moteur (stockage de la page) :
  `~/.local/share/fr.glacis-classe.glacis/`. La fenêtre de choix du dossier est celle de GTK.
- **Commande `systeme`** : dit à la page le système (`linux`) et le format (`deb`, `appimage`, ou rien pour une
  application lancée depuis `target/`) ; la page choisit alors le paquet de mise à jour (`AppliBureau.clesPlateforme`).
- **Mise à jour** (`src-tauri/src/installation.rs`) : même vérification qu'avec Windows (signature, pas de retour en
  arrière), plus le **format** : le nom de fichier signé doit être celui de l'installation (`chemins::format_signe` :
  un installateur Windows n'est jamais installé sous Linux, ni un `.deb` à la place d'une AppImage). `.deb` : écrit dans
  un dossier temporaire privé (droits 700 : personne d'autre ne peut le remplacer avant l'installation) et installé par
  `pkexec /usr/bin/dpkg -i` (fenêtre du mot de passe d'administrateur) ; AppImage : nouveau fichier écrit à côté, rendu
  exécutable, puis renommé par-dessus l'ancien ; ensuite Glacis se rouvre deux secondes après sa fermeture.
- **Fenêtre blanche : les polices** (`src-tauri/src/polices_linux.rs`) : WebKitGTK tourne en rond, à 100 % d'un
  processeur, dès qu'une police de la liste de fontconfig n'a pas de nom de famille
  ([bogue 325185 de WebKit](https://bugs.webkit.org/show_bug.cgi?id=325185)). Chrome 154 écrit de telles listes dans
  `~/.cache/fontconfig` (format 12, relu comme un format 9 par des liens `*.cache-9`). `regler_les_polices` (lib.rs)
  écrit donc `~/.cache/fr.glacis-classe.glacis/polices/fonts.conf` (mêmes dossiers et mêmes règles que le système, liste
  à part, polices WOFF et WOFF2 de l'ordinateur écartées) et pose `FONTCONFIG_FILE`, sauf si la variable est déjà réglée à la main :
  `FONTCONFIG_FILE=/etc/fonts/fonts.conf glacis` reprend la liste du système.
- **Réglages gardés pour Glacis** (`src-tauri/src/environnement.rs`) : ce que Glacis pose dans son environnement est
  retiré des programmes qu'il lance (navigateur par `xdg-open`, nouvelle version après une mise à jour). Sans cela, un
  Chrome ouvert depuis Glacis écrirait dans la liste de Glacis.
- **Fenêtre vide : le rendu** : le rendu « DMA-BUF » de WebKitGTK laisse la fenêtre vide avec des pilotes graphiques (NVIDIA
  surtout) ; `regler_le_rendu` (lib.rs) le coupe partout
  (`WEBKIT_DISABLE_DMABUF_RENDERER=1`), sauf si la variable est déjà réglée à la main.
- **Secours sans pilote graphique** (`src-tauri/src/rendu_linux.rs`) : sans aucun nœud de rendu dans `/dev/dri`
  (`renderD128`…), aucun pilote graphique n'est chargé (cas de Secure Boot qui refuse le pilote NVIDIA) ; Glacis pose
  alors `WEBKIT_DISABLE_COMPOSITING_MODE`, `WEBKIT_SKIA_ENABLE_CPU_RENDERING` et `LIBGL_ALWAYS_SOFTWARE` (sauf ceux
  déjà réglés) pour tout dessiner par le processeur. Le choix est écrit sur la sortie d'erreur et dans
  `~/.local/share/fr.glacis-classe.glacis/logs/rendu-linux.txt`. `GLACIS_RENDU=logiciel` ou `materiel` impose l'un ou
  l'autre. Tests : `rustc --edition 2021 --test src/rendu_linux.rs -o /tmp/rendu && /tmp/rendu`. Mode d'emploi pour
  l'enseignant (installer, mettre à jour, Secure Boot) : [`../docs/APPLICATION_LINUX.md`](../docs/APPLICATION_LINUX.md).
- **Protocole des applis** : `appli://localhost/…` (et non `http://appli.localhost/` comme sous Windows ; la page choisit
  l'adresse, `AppliBureau.urlAppli`).
- La fenêtre sans barre de titre et ses pastilles fonctionnent comme sous Windows ; l'ombre (`shadow`) n'existe pas
  sous Linux (sans effet).

## À savoir

- `build/construire-appli.py` construit l'édition Classe, la copie dans `tauri/www/index.html` et reporte le
  numéro de `src/coeur/version.js` (4.18 → 4.18.0) ; aucune donnée de classe (config/classe.exemple.json).
- Installation **pour l'utilisateur seulement** (pas de droits d'administrateur). L'installateur n'est pas
  signé : Windows SmartScreen affiche « Windows a protégé votre ordinateur » → « Informations
  complémentaires » → « Exécuter quand même ».
- Les réglages de ce poste (chemin du dossier, mode léger, épingle…) sont gardés dans le profil de
  l'application (`%LOCALAPPDATA%\fr.glacis-classe.glacis`). Les données de la classe restent dans le dossier.
- Commandes Rust : `src-tauri/src/lib.rs` ; leur pendant dans la page : `src/coeur/appli-bureau.js`
  (`AppliBureau`, `DossierBureau`, `FichierBureau`) ; essai sans Windows : `tests/appli_bureau.py`.
- **Sécurité** (lot B, 13 novembre 2026) : commandes de fichiers limitées au dossier retenu et refus d'un installateur
  plus ancien, dans `src-tauri/src/chemins.rs`, module sans dépendance testé seul :
  `cd src-tauri && rustc --edition 2021 --test src/chemins.rs -o /tmp/chemins && /tmp/chemins` ; politique de contenu
  dans `tauri.conf.json`, essayée dans Chromium par `tests/csp_serveur.py` (scénario `csp_application`).
- **Tests de `lib.rs`** : `lib.rs` dépend de Tauri et ne se compile qu'avec lui (validation GitHub de l'application) ; ce
  qui n'en dépend pas est dans des modules testés seuls : `chemins.rs` (dossier retenu, lecteur « E: », versions
  d'installateur, formats de paquet, nom du fichier temporaire d'une écriture, absent ou
  illisible : 13 tests), `appli.rs` (types de fichiers
  servis aux applis, chemins qu'une appli ne peut pas demander, nom des fenêtres de sites, deux sites jamais dans la
  même fenêtre, adresses web permises : 10 tests), `ecriture.rs` (temporaire créé tout neuf, jamais au travers d'un
  lien, confirmé par le disque, remplacement réessayé, rien d'écrasé s'il est refusé : 14 tests), `cloison.rs` (adresse propre à chaque appli, politique de contenu, qui peut
  appeler les commandes : 8 tests), `environnement.rs`, `polices_linux.rs` et `rendu_linux.rs`. `tests/logique.py` les compile avec `rustc --test`
  et lance `rustfmt --check` ; en local : `cd src-tauri && cargo fmt && rustc --edition 2021 --test src/appli.rs -o /tmp/appli && /tmp/appli`.
  La mise en forme suit `src-tauri/rustfmt.toml` (largeur 120, comme Prettier et black).
- **Clippy** relit le Rust de l'application ; une seule remarque arrête l'action « Vérifier » :
  `cd src-tauri && cargo clippy --locked --all-targets -- -D warnings` (Linux : paquets de WebKitGTK ci-dessus, et une
  page dans `tauri/www/index.html`, que `build/construire-appli.py` écrit). Le code de Windows se relit aussi depuis
  Linux : `docs/PUBLICATION.md` § 6. Sans Tauri, pour un module testé seul :
  `clippy-driver --edition 2021 --test src/chemins.rs -o /tmp/chemins`.
- La **version de Rust** est dans `rust-toolchain.toml`, à la racine du dépôt : rustup l'installe de lui-même.
- Essayer une coquille modifiée **sans rien publier** : branche `fabrication` du dépôt public (son action
  fabrique les paquets puis s'arrête, `docs/PUBLICATION.md` § 1 : rien n'est signé ni mis en ligne).
- Icônes : `npx tauri icon icone.png` (dans `tauri/`) régénère `src-tauri/icons/`.

## Mises à jour automatiques

- La page lit `appli/latest.json` à côté de la fiche des versions (au démarrage puis une fois par jour, et par
  Réglages › Mises à jour › Vérifier) et télécharge l'installateur **par le réseau de Windows** (comme le
  navigateur : proxy et certificats d'inspection de l'école compris — le module de mise à jour de Tauri, qui a
  son propre accès réseau, restait bloqué). L'application (`installer_paquet`) **vérifie la signature** (clé
  publique `CLE_MAJ` dans `src-tauri/src/lib.rs`), lance l'installateur en mode passif (`/P /UPDATE /R`) et se
  ferme ; l'installateur relance Glacis. Le dossier et les réglages du poste ne bougent pas.
- Le chemin du dossier « Glacis » est retenu dans `%APPDATA%\fr.glacis-classe.glacis\dossier-glacis.txt`.
- L'installateur est **fabriqué, signé et publié par l'action « Publier »** de ce dépôt
  ([`docs/PUBLICATION.md`](../docs/PUBLICATION.md)) : secrets `TAURI_SIGNING_PRIVATE_KEY` et
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` de l'environnement `publication` (la clé privée n'est dans aucun fichier) ; la
  signature est écrite dans `latest.json`.
- Première installation, ou si la mise à jour échoue (réseau filtré) : la page
  `https://glacis-classe.fr/#appli` propose l'installateur à télécharger ; il s'installe
  par-dessus l'ancienne version.
- Sans le secret, la publication échoue avant toute mise en ligne (le site n'est pas changé).

## Licences des bibliothèques (cargo-about)

L'application contient Tauri et ses bibliothèques Rust : 233 sous Windows (et le chargeur WebView2 de Microsoft), 313
sous Linux. Leurs licences (MIT, Apache 2.0, BSD…) demandent que leur texte et leur mention de droits accompagnent le
programme distribué.

- `python build/licences-rust.py` écrit une liste par système dans `src-tauri/licences/` (`licences-rust.txt` pour
  Windows, `licences-rust-linux.txt` pour Linux) avec **cargo-about** (`cargo install cargo-about --locked --features cli`),
  réglé par `src-tauri/about.toml` (licences acceptées, toutes compatibles avec la GPL 3 : une bibliothèque sous une autre
  licence fait échouer la génération). S'y ajoute, pour Windows, `src-tauri/licences/webview2-sdk.txt` (chargeur WebView2,
  BSD 3-Clause).
- La liste du système est **intégrée** à l'application (commande `licences_rust`, lue dans Réglages › À propos › Licences
  des composants) et **installée** avec elle (`bundle.resources` de `tauri.conf.json`, et de `tauri.linux.conf.json` pour
  Linux : toujours `licences/licences-rust.txt` dans le dossier d'installation).
- L'en-tête de chaque liste porte l'empreinte de `Cargo.lock` (numéro de version de Glacis mis à part) :
  `build/construire-appli.py` refuse une liste qui ne correspond plus. **Après toute mise à jour de Tauri ou d'une
  bibliothèque** (`Cargo.lock` changé) : relancer `python build/licences-rust.py` et committer les deux listes.
