# Application de bureau « Glacis » (Tauri 2)

La même page que dans le navigateur (`dist/Glacis.html`, édition Classe), affichée par une petite
application Windows. Ce qu'elle apporte :

- **dossier « Glacis » retenu** (fichier du profil de l'application) : choisi une fois, il est rebranché tout seul à chaque démarrage, même
  après un redémarrage du PC ou une mise à jour (plus d'autorisation à redonner). S'il est introuvable (Google Drive arrêté,
  clé débranchée), il n'est jamais recréé vide : l'appli le signale et propose de le choisir ;
- **plein écran de la fenêtre** (touche F) : le bouton « Plein écran » de la barre de droite disparaît ;
  la fenêtre s'ouvre agrandie ;
- **sites** « dans une fenêtre » : une fenêtre de l'application par site (ou le navigateur, bouton
  « Dans le navigateur » de la barre du site, pour les comptes Google) ;
- **une seule « Glacis » ouverte** : un 2e lancement ramène la fenêtre déjà ouverte.
- **fenêtre sans barre de titre de Windows** (17 novembre 2026, `decorations: false` et `shadow: true` dans
  `tauri.conf.json`) : la page dessine ses pastilles réduire, agrandir, fermer et sa poignée (`src/coeur/cadre-fenetre.js`) ;
  permissions de fenêtre dans `capabilities/default.json` (`minimize`, `toggle-maximize`, `close`, `start-dragging`).
  Une page sans ce module (ou si l'API manque) ne montre pas de pastilles : la coquille et la page partent toujours
  ensemble dans le même installateur. Pour une future version Mac, préférer `titleBarStyle: "Overlay"` (feux natifs).

## Fabriquer l'installateur

**Installateurs publiés (stable et essai)** : fabriqués par le dépôt public `ma-classe-versions` à la publication
(décision du 9 novembre 2026, minutes GitHub du dépôt privé limitées). `build/publier-appli.py` y dépose la **coquille**
(`package.json`, `src-tauri/` sans `target/`, et les fichiers de la page que `lib.rs` intègre par `include_str!`) ; son
action l'assemble avec la page publiée sur le même canal. Tout fichier intégré par le code Rust **part donc dans le
dépôt public** : n'y intégrer ni configuration, ni donnée, ni secret (le script refuse `config/`, `dist/`, `tests/`).

**Essayer une modification de la coquille** sans publier : onglet **Actions › Application Windows › Run workflow** de ce
dépôt (à la demande seulement ; une minute Windows compte double). L'artefact « Glacis - installateur Windows »
contient `Glacis_<version>_x64-setup.exe`.

Sur un PC Windows (Rust, Node et les outils de compilation C++ de Visual Studio installés) :

    python build/construire-appli.py
    cd tauri && npm ci && npx tauri build --bundles nsis

`package-lock.json` fixe la version et les empreintes de l'outil Tauri ; il part avec la coquille dans le dépôt public
(`build/publier-appli.py`), qui fabrique par `npm ci --ignore-scripts` (lot C de l'audit de sécurité).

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
- **Tests de `lib.rs`** (lot 14, 26 novembre 2026) : `lib.rs` dépend de Tauri et ne se compile qu'avec lui (validation GitHub de
  l'application) ; ce qui n'en dépend pas est dans deux modules testés seuls : `chemins.rs` (dossier retenu, lecteur « E: »,
  versions d'installateur : 8 tests) et `appli.rs` (types de fichiers servis aux applis, chemins qu'une appli ne peut pas
  demander, nom des fenêtres de sites, adresses web permises : 7 tests). `tests/logique.py` les compile avec `rustc --test`
  et lance `rustfmt --check` ; en local : `cd src-tauri && cargo fmt && rustc --edition 2021 --test src/appli.rs -o /tmp/appli && /tmp/appli`.
  La mise en forme suit `src-tauri/rustfmt.toml` (largeur 120, comme Prettier et black).
- Essayer une coquille modifiée **sans rien publier** : branche `dev/fabrication-<sujet>` du dépôt public (son action
  fabrique l'installateur des deux canaux puis s'arrête : rien n'est signé ni mis en ligne).
- Icônes : `npx tauri icon icone.png` (dans `tauri/`) régénère `src-tauri/icons/`.

## Mises à jour automatiques

- La page lit `appli/latest.json` à côté de la fiche des versions (au démarrage puis une fois par jour, et par
  Réglages › Mises à jour › Vérifier) et télécharge l'installateur **par le réseau de Windows** (comme le
  navigateur : proxy et certificats d'inspection de l'école compris — le module de mise à jour de Tauri, qui a
  son propre accès réseau, restait bloqué). L'application (`installer_paquet`) **vérifie la signature** (clé
  publique `CLE_MAJ` dans `src-tauri/src/lib.rs`), lance l'installateur en mode passif (`/P /UPDATE /R`) et se
  ferme ; l'installateur relance Glacis. Le dossier et les réglages du poste ne bougent pas.
- Le chemin du dossier « Glacis » est retenu dans `%APPDATA%\fr.glacis-classe.glacis\dossier-glacis.txt`.
- L'installateur est **fabriqué à la publication par le dépôt public** (`outils/fabriquer-appli.py`), à partir de la
  coquille déposée par `build/publier-appli.py` et de la page du canal (`<canal>/Glacis.html`, déjà publiée par
  `build/publier-version.py`). Les anciennes branches `appli-paquets` et `appli-paquets-essai` ne sont plus écrites.
- La **signature** se fait à la publication, dans le dépôt public `ma-classe-versions` (secret
  `TAURI_SIGNING_PRIVATE_KEY` de ce dépôt, sans mot de passe, à côté de `MAJ_CLE_PRIVEE` ; la clé privée n'est
  dans aucun fichier) : son action signe l'installateur et écrit la signature dans `latest.json`.
- **Publier** (seulement avec l'accord du responsable du projet, juste après `build/publier-version.py` du même canal) :

      python build/publier-appli.py <dossier ma-classe-versions> [--canal essai]
      (puis commit et envoi dans ma-classe-versions : son action fabrique, signe et publie)

- Première installation, ou si la mise à jour échoue (réseau filtré) : la page
  `https://glacis-classe.fr/#appli` propose l'installateur à télécharger ; il s'installe
  par-dessus l'ancienne version.
- Sans le secret dans `ma-classe-versions`, la publication de l'application échoue (le site n'est pas changé).

## Licences des bibliothèques (cargo-about)

L'application contient Tauri et quelque 230 bibliothèques Rust (et le chargeur WebView2 de Microsoft) : leurs licences
(MIT, Apache 2.0, BSD…) demandent que leur texte et leur mention de droits accompagnent le programme distribué.

- `python build/licences-rust.py` écrit `src-tauri/licences/licences-rust.txt` avec **cargo-about**
  (`cargo install cargo-about --locked --features cli`), réglé par `src-tauri/about.toml` (cible Windows seulement,
  licences acceptées, toutes compatibles avec la GPL 3 : une bibliothèque sous une autre licence fait échouer la
  génération). S'y ajoute `src-tauri/licences/webview2-sdk.txt` (chargeur WebView2, BSD 3-Clause).
- Le fichier est **intégré** à l'application (commande `licences_rust`, lue dans Réglages › À propos › Licences des
  composants) et **installé** avec elle (`bundle.resources` de `tauri.conf.json` : `licences/licences-rust.txt` dans le
  dossier d'installation).
- Son en-tête porte l'empreinte de `Cargo.lock` (numéro de version de Glacis mis à part) : `build/construire-appli.py`
  et `build/publier-appli.py` refusent un fichier qui ne correspond plus. **Après toute mise à jour de Tauri ou d'une
  bibliothèque** (`Cargo.lock` changé) : relancer `python build/licences-rust.py` et committer le fichier.
