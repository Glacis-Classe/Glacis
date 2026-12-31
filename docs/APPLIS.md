# Applis — lanceur façon « Apps » de macOS (toutes les versions)

**En bref.** Dans l'application Windows seulement, le bouton **« Applis »** de la navigation de droite ouvre un panneau
de verre aux onglets **Applis · Outils · Sites web · Documents** (et des dossiers de « documents » choisis), avec une
recherche et une grille d'icônes, puis l'onglet **Store** : les applis publiées par l'auteur, à installer et mettre à jour
(§ 5). Une appli est une page HTML rangée dans **`Glacis/Applis/`** ; elle s'affiche dans
Glacis et **enregistre ses données dans le dossier de la classe** grâce au **pont** `window.MaClasse`.
Code : `src/applis/applis.js`, `.css`, `src/applis/pont-applis.js` ; côté Rust :
protocole `appli` de `tauri/src-tauri/src/lib.rs`. Scénario : `tests/applis.py`.

---

> **Depuis le 20 novembre 2026, il n'y a plus de Store**. Les applis partagées sont **intégrées à la page** : chaque appli
> de l'atelier (`atelier-applis/`) est construite à chaque fabrication dans `dist/applis/<id>/` (fiche, icône, page),
> puis rangée dans la page par `build/construire.py` (`APPLIS_INTEGREES`). L'onglet **Applis** d'Explorer existe dans toutes les versions (navigateur, iPad, Remplaçant,
> application Windows). Dans un navigateur, l'appli s'ouvre depuis la page (adresse `blob:`, cadre isolé, le pont glissé
> dans sa page) ; dans l'application Windows, Glacis la dépose dans « Applis/<dossier> » (remplacée quand sa version
> change, « donnees » jamais touché) et l'ouvre à l'adresse `appli://`. Sans dossier connecté, le pont garde les
> fichiers de texte d'une appli intégrée dans le navigateur (`glacis-appli:<id>:<chemin>`). **Plusieurs applis peuvent
> rester ouvertes** : chacune garde sa tuile sous « Explorer » dans le dock jusqu'à « Quitter ». Les applis posées à la
> main dans « Glacis/Applis » (applis privées de l'auteur) restent lues par l'application Windows, comme avant.
> **Mettre à jour une appli intégrée** : retoucher ses sources dans l'atelier (version augmentée dans `appli.json`) ;
> la construction suivante de Glacis la reprend d'elle-même, puis publier Glacis.
> Le § 5 ci-dessous (Store) ne décrit plus que l'histoire : le module du Store est retiré ; le catalogue
> `applis.json` du site n'est plus servi (retiré le 17 décembre 2026).

## 1. Pour l'enseignant

| Action | Comment |
|---|---|
| Ouvrir | « Applis » dans la navigation de droite (absent dans le navigateur et sur la clé du remplaçant) |
| Chercher | taper au clavier : la recherche porte sur **tous les onglets allumés** (noms et descriptions, documents jusqu'à 3 niveaux), **mot par mot** et dans n'importe quel ordre, sans accents (« jeu sons » trouve « Jeu des sons ») : chaque mot doit commencer un mot du nom ou de la description, ou, à partir de 3 lettres, se trouver dans le nom ; ce qui est trouvé dans le nom passe avant le reste ; Entrée ouvre le premier résultat, Échap vide la recherche puis ferme |
| Onglets | rouage (protégé par le code s'il existe) : allumer/éteindre Applis, Outils, Sites web, Documents ; **ajouter un dossier de « documents » en onglet** (3 niveaux au plus), l'avancer, le retirer (le dossier n'est jamais supprimé). On peut éteindre « Documents » et ne garder que quelques dossiers |
| Applis | même rouage : afficher/masquer chaque appli ; **Ajouter une appli (dossier)** ou **une page HTML** : copie dans `Glacis/Applis` (les données d'une copie ne remplacent jamais celles de la classe) ; une fenêtre rappelle de n'ajouter que des applis dont on connaît l'auteur et, si l'appli cite un site, demande si elle a droit à Internet (§ 2.4) |
| Lancer | clic sur l'icône : elle grandit jusqu'à la place de l'appli ; barre : Applis (l'appli reste ouverte), Recharger, Bord à bord, Quitter |
| Store | dernier onglet (après les dossiers de documents) : les applis de l'auteur, **Obtenir**, **Mettre à jour**, **Ouvrir**, corbeille pour supprimer (données gardées) ; une tuile de l'onglet Applis porte « Mise à jour » quand le catalogue lu propose une version plus récente (§ 5) |
| Mémoire | réglages dans `prefs.applis` (dossier de la classe, donc synchronisés avec lui) ; dernier onglet ouvert retenu sur ce poste |

## 2. Écrire une appli

```
Glacis/Applis/
├── mon-appli/               ← une appli = un dossier (son nom est l'identifiant de l'appli)
│   ├── index.html           ← page d'entrée (sinon la première page .html, ou « entree » de appli.json)
│   ├── appli.json           ← facultatif : {"nom":"Mon appli", "description":"Lecture", "couleur":"#7048c2", "icone":"icone.png", "entree":"index.html"}
│   ├── icone.png            ← facultatif (ou icone.svg / .webp / .jpg) ; sinon pastille aux initiales
│   ├── sons/…, images/…     ← fichiers de l'appli, liens relatifs ordinaires
│   └── donnees/             ← DONNÉES de l'appli, écrites par le pont (jamais servies par adresse), copiées dans les sauvegardes
└── jeu-des-sons.html        ← une page seule fonctionne aussi (données dans Applis/jeu-des-sons/donnees/)
```

- Les dossiers commençant par `.` ou `_`, et ceux sans page HTML, ne sont pas des applis.
- L'appli est servie à une adresse **à elle** (§ 2.4) : liens relatifs, images, sons, polices, modules JS fonctionnent
  comme sur un site. Elle s'exécute dans un cadre **sandbox** d'une **autre origine** que Glacis : elle ne peut ni lire
  Glacis, ni utiliser les commandes de l'application, ni remplacer la page.
- Son `localStorage` n'est qu'à elle, mais il reste sur ce poste et change si l'on renomme son dossier : pour ce qui
  doit durer, utiliser le pont.

### 2.1 Le pont `window.MaClasse`

Dans la page de l'appli :

```html
<script src="/_ma-classe/pont.js"></script>
<script>
  (async () => {
    if (await MaClasse.pret){                                  // dans Glacis, dossier connecté
      const p = await MaClasse.lireJSON("progres.json", {});    // valeur par défaut si absent
      p.derniereVisite = Date.now();
      await MaClasse.ecrireJSON("progres.json", p);
      await MaClasse.ecrire("voix/ou.webm", blob);              // sous-dossiers créés au besoin
    } else {
      // page ouverte seule (navigateur) : l'appli garde son propre enregistrement
    }
  })();
</script>
```

| Fonction | Rend | Remarque |
|---|---|---|
| `MaClasse.pret` | promesse → vrai / faux | vrai si Glacis répond (3 s au plus) **et** que son dossier est connecté ; `MaClasse.appli` = `{id, nom}` |
| `lire(chemin)` | texte ou `null` | `null` si le fichier n'existe pas |
| `lireOctets(chemin)` | `ArrayBuffer` ou `null` | sons, images |
| `lireJSON(chemin, defaut)` | valeur | `defaut` si absent ou illisible |
| `ecrire(chemin, contenu)` | `true` | texte, `Blob`, `ArrayBuffer` ou tableau d'octets ; 100 Mo au plus ; écriture atomique dans l'application |
| `ecrireJSON(chemin, valeur)` | `true` | |
| `lister(chemin = "")` | `[{nom, dossier}]` | `[]` si le dossier n'existe pas |
| `supprimer(chemin)` | vrai / faux | faux si absent ; un dossier est supprimé avec son contenu |
| `fermer()` | `true` | rouvre le panneau des applis (l'appli reste ouverte derrière) |

- Les chemins sont **relatifs à `Applis/<appli>/donnees/`** ; `..`, `.`, `:` et les caractères interdits par Windows
  sont refusés (erreur). Une appli ne peut **pas** atteindre les données d'une autre.
- **Erreurs** : une erreur non rattrapée de l'appli (exception, promesse rejetée, écouteur de `MaClasse.sur`) est
  signalée par le script à Glacis, qui la note dans **Réglages › Mises à jour, à propos › Journal des erreurs**, avec le
  nom de l'appli (20 au plus par ouverture). Une appli qui ne charge pas le script n'est pas suivie.
- Glacis n'accepte que les messages de **la page de l'appli affichée** ; chaque demande est rattachée à cette appli
  par le cadre qui l'envoie, jamais par le contenu du message.
- Toutes les fonctions sont asynchrones et peuvent échouer (dossier débranché, synchronisation arrêtée) : prévoir un
  `try … catch` et un message à l'élève.
- Protocole (pour une appli qui n'utilise pas ce script) : `parent.postMessage({pont:"ma-classe", n, op, chemin, contenu}, "*")`,
  réponse `{pont:"ma-classe", reponse:n, ok, resultat}` ; opérations `bonjour`, `lire`, `lireOctets`, `ecrire`,
  `lister`, `supprimer`, `fermer`, `barre` (version 2, voir § 2.2), et `erreur` (`{op:"erreur", message, endroit}`,
  sans réponse : Glacis la note dans son journal des erreurs, précédée du nom de l'appli) ; événements de Glacis vers l'appli :
  `{pont:"ma-classe", evenement, donnees}` (« mode », « reglages », « aide »).

### 2.2 Le canevas commun : l'en-tête de l'appli est dans la barre de menus (20 novembre 2026)

Décision (20 novembre 2026 et 17 h 56, piste A de la maquette) : **toutes les applis construites pour
Glacis gardent le même canevas**. Dans Glacis, une appli n'a **pas d'en-tête à elle** :

| Où | Quoi |
|---|---|
| barre de menus de Glacis | l'icône et le nom de l'appli (son **menu** : à propos et crédit, réglages, aide, applis ouvertes, recharger, quitter), ses **modes en onglets**, l'**écrou** (réglages) et **?** (aide) s'ils existent, puis bord à bord et la **croix rouge** |
| haut de la page de l'appli | sa **ligne d'options**, comme celle des Tableaux : les options du mode affiché à gauche (groupes nommés : choisir, afficher), ses actions à droite |

- L'appli déclare son en-tête par le pont : `await MaClasse.barre({modes:[{id, nom, icone}], mode, reglages:"libellé" | null,
  aide:"libellé" | null})` (au plus 6 modes ; `icone` : un nom d'icône de Glacis, sinon pas d'icône ; textes courts) ; elle
  écoute `MaClasse.sur("mode", d => …d.id)`, `MaClasse.sur("reglages", d => …)` et `MaClasse.sur("aide", d => …)` (`d.x` : la
  position du bouton par rapport à son cadre, pour y ouvrir son panneau). Glacis n'insère jamais de HTML venu de l'appli.
- Le **canevas** de l'atelier des applis (`_canevas/canevas.js` et `.css`, son script `canevas.py`, modèle `_modele/`) le fait
  pour l'appli et lui donne les composants de la ligne d'options (sélecteur segmenté qui glisse, pastille à témoin, liste,
  bouton, panneau flottant). Ouverte seule, l'appli montre elle-même ce même en-tête.
- **Aucune voix de synthèse** (décision du 20 novembre 2026, 17 h 41) ; le crédit « Conçu par … » (`auteur` de
  `appli.json`) est dans le menu de l'appli.
- Une appli qui ne déclare rien (page HTML posée à la main) garde son icône et son nom, bord à bord et la croix.

### 2.3 Ajouter ou retirer une appli : le contrat (lot H7, 28 novembre 2026)

Décision du 27 novembre 2026 : chaque appli suit le même canevas, et s'ajoute ou s'enlève sans refondre
l'architecture de Glacis. Une appli livrée avec
Glacis est **une appli de l'atelier**, et rien d'autre : ses sources dans `atelier-applis/_sources/<identifiant>/` (dont
son `construire.py`, qui écrit la page d'un seul tenant), sa fiche et son icône dans `atelier-applis/<identifiant>/`.
À chaque fabrication, `build/applis_atelier.py` construit chaque appli dans `dist/applis/<identifiant>/` (ignoré par
Git ; refait seulement quand l'atelier change) : c'est ce dossier construit que Glacis range dans sa page.

| Pour… | On fait… | On ne touche **à rien d'autre** |
|---|---|---|
| **ajouter** une appli | ses sources et son `construire.py` dans `atelier-applis/_sources/<identifiant>/`, sa fiche `appli.json` et son icône dans `atelier-applis/<identifiant>/` ; puis `python build/construire.py` | aucun module, aucune feuille de style, aucun test de `src/` ni de `build/` |
| **retirer** une appli | supprimer ses deux dossiers de l'atelier ; puis `python build/construire.py` | idem : Explorer › Applis, le dock et le pont se règlent d'eux-mêmes |

- **L'identifiant est le nom du dossier** (minuscules, chiffres, tirets : `labo-signes`). Il nomme les données de l'appli
  (`Applis/<identifiant>/donnees/`, `glacis-appli:<identifiant>:…` dans le navigateur) : il ne change plus.
- **`appli.json`** : `nom`, `version` (« 1.2.0 »), `description`, `couleur` (« #2f4fa8 »), `icone` et `entree` (fichiers du
  dossier), `donnees` (la liste des fichiers que l'appli écrit par le pont, noms simples), `auteur`, `licence` ; en plus :
  `notes` (en mots d'enseignant : elles s'affichent à la mise à jour), `categorie`, `hors_ligne`.
- **Permissions** (audit de sécurité du 3 décembre 2026, constat C3) : toute appli peut passer en plein écran, jouer du
  son, copier dans le presse-papiers et garder l'écran allumé. Le **micro**, la **caméra** et la **lecture du
  presse-papiers** ne sont donnés que si `appli.json` les demande : `"permissions": ["microphone"]` (valeurs permises :
  `microphone`, `camera`, `clipboard-read` ; garde de `build/contrat_applis.py`). Une appli intégrée qui ne demande rien
  n'a rien de plus ; une appli posée à la main dans « Glacis/Applis » dont la fiche ne dit rien garde tout, comme avant
  (`autorisationsDuCadre`, `applis/applis-lancement.js`).
- **`index.html` d'un seul tenant** (styles, scripts, polices et images dans la page), qui charge le pont
  (`<script src="/_ma-classe/pont.js">`) et **déclare son en-tête** par le canevas commun (§ 2.2 : `MaClasse.barre`).
  Jamais de lien vers une autre appli : chaque appli tourne dans son cadre isolé et ne voit que ses données.
- **Le cœur de Glacis ne connaît les applis que par leurs dossiers construits** (`applis_integrees()` de
  `build/construire.py`, puis `Applis.lireApplis()`). Aucun module de `src/` ne cite un identifiant d'appli ; la seule
  ligne qui le ferait (le pictogramme générique `echecs` de `coeur/icones.js`, offert au choix d'une activité) est
  justifiée dans `build/contrat-applis-exceptions.txt`.
- **Deux gardes, à chaque construction** (`build/contrat_applis.py`) : (1) fiche et page conformes à ce qui précède ;
  (2) aucune citation d'une appli hors de son dossier (liste d'exceptions justifiées, qui ne fait que diminuer).
- **Construites à chaque fabrication, jamais recopiées** (`build/applis_atelier.py`) : la page de chaque appli est
  construite depuis l'atelier sur une copie temporaire (le dépôt n'est pas touché), mise en forme par Prettier (la page
  que mesurent les cliquets de lisibilité), puis rangée avec sa fiche et son icône dans `dist/applis/<appli>/`. Une
  empreinte de l'atelier (`dist/applis/.empreinte`) évite de tout refaire quand rien n'a changé ; une construction qui
  échoue **arrête celle de Glacis** en nommant l'appli. Plus rien n'est à recopier : une retouche de l'atelier ne peut
  pas être oubliée.
- **Scénario `contrat_applis`** : sur une copie du dépôt, la page se construit sans l'une des applis de l'atelier ; avec
  une appli minimale ajoutée à l'atelier, l'appli apparaît, s'ouvre et écrit ses données, sans une ligne modifiée dans
  `src/`.
- Les applis personnelles de l'auteur (lecture, vocabulaire, jeux de cartes) restent hors de la page et hors de la
  publication ; elles suivent la même fiche et le même pont. Les sources des applis intégrées vivent dans l'atelier des
  applis, dans ce dépôt : [`atelier-applis/`](../atelier-applis/LISEZ-MOI.md), sous la même licence GPL-3.0-or-later. Une retouche se fait dans l'atelier ; la construction suivante de Glacis la reprend.

### 2.4 Ce qu'une appli peut et ne peut pas faire (application installée)

- **Une adresse par appli** : `http://appli.<cloison>.localhost/<dossier>/<fichier>` sous Windows,
  `appli://<cloison>.localhost/…` sous Linux. La cloison est calculée d'après le nom du dossier, ou de la page seule
  (`tauri/src-tauri/src/cloison.rs`) : une appli ne la devine pas, elle emploie des liens relatifs.
- **Aucune commande de Glacis** : pour l'application, la page d'une appli est une page étrangère. Le pont (§ 2.1) est son
  seul chemin vers le dossier de la classe, et il ne mène qu'à ses propres données.
- **Ses données du navigateur** (`localStorage`, `indexedDB`) ne sont lisibles par aucune autre appli.
- **Internet est fermé** : ni script, ni image, ni envoi vers un site, par la politique de contenu servie avec chaque
  fichier. Pour l'ouvrir : `"internet": true` dans son `appli.json` (adresses `https:` et `wss:`). Pour une appli ajoutée
  par Explorer, c'est la réponse de l'enseignant qui l'écrit, jamais la fiche reçue ; dans un dossier posé à la main, on
  l'écrit soi-même. Une appli livrée avec Glacis n'en a pas besoin (hors ligne par principe).
- **Limite** : cette fermeture arrête une appli ordinaire, pas une appli malveillante décidée à envoyer ce qu'elle a reçu
  (elle peut encore conduire son propre cadre vers un site). D'où le rappel à l'ajout : n'ajouter que des applis dont on
  connaît l'auteur.

## 3. Architecture

| Élément | Où | Rôle |
|---|---|---|
| Bouton | `src/index.html` (`[data-act=applis]`), masqué hors de `html.bureau` | `Applis.basculer()` (`demarrage/demarrage.js`) |
| Panneau | `Applis.construire/ouvrir/fermer/rendre` | `#applis` (z-index 280 : au-dessus de la navigation et des fenêtres, sous les messages et les dialogues) ; onglets en contrôle segmenté `.boutonsSegmentes` (pastille qui glisse, `Glis`) |
| Onglets | `Applis.config()` ← `prefs.applis` = `{base:{documents:false…}, dossiers:[{chemin, nom, actif}], masquees:[id…]}` | localStorage `glacis-applis-onglet` : dernier onglet de ce poste |
| Contenu | `elementsApplis` (dossier `Applis`), `elementsOutils` (`OUTILS` + `OutilsPerso`, réglage « outils masqués » respecté), `elementsSites` (`prefs.liens`, `ouvrirLien`), `elementsDocs` (ouverture comme la fenêtre Documents : `Visionneuse`, `Lecture.ouvrirDoc`, `Tableau.restaurer`) | |
| Vue « appli » | `#vueApplis` (`coeur/vues.js`), navigation repliée (`Navigation.ACTIVITES`) | une seule appli chargée à la fois ; « Applis » la laisse ouverte, « Quitter » la décharge |
| Adresse | `AppliBureau.urlAppli()` (commande `origine_appli`, § 2.4) si `AppliBureau.protocole()` ; sinon (essais) copie de la page seule en `blob:` | |
| Protocole `appli` | `servir_appli` (`lib.rs`) | sert `Applis/…` du dossier retenu, `index.html` d'un dossier, type MIME, `/_ma-classe/pont.js` (intégré à la compilation) ; **refuse** `.`/`..`, fichiers cachés, `:`/`\`, le dossier `donnees` d'une appli, et tout chemin réel hors de `Applis` ; envoie la politique de contenu de l'appli (§ 2.4) |
| Ajout | `Applis.importer` (`applis/applis-ajout.js`) | rappel sur l'auteur, réponse sur Internet notée dans `appli.json` |
| Pont | `Applis.pontMessage/pontAction` ↔ `src/applis/pont-applis.js` | lecture/écriture par `Store.sousDossier(["Applis", <appli>, "donnees", …])`, donc par les adaptateurs `DossierBureau` |

**Mouvements** (coupés par `Mouv.reduit()` : mode léger ou « réduire les animations ») : le panneau sort du bouton
« Applis » (échelle .6 → 1,018 → 1, flou → net, 480 ms) sur un fond qui s'assombrit ; il y rentre à la fermeture
(230 ms) ; les tuiles arrivent l'une après l'autre ; changement d'onglet en glissement latéral ; au lancement, l'icône
grandit jusqu'à la place de l'appli (520 ms) ; « Quitter » réduit la vue en fondu.

## 4. Limites connues

- Essais automatiques faits dans Chromium avec un faux `window.__TAURI__` : le **protocole `appli` lui-même n'est essayé
  que dans l'application compilée** (WebView2). À vérifier sur le PC : chargement d'une appli en dossier (sons, images),
  micro (enregistrement de la voix) dans le cadre, et absence d'accès aux commandes de l'application depuis une appli.
- Le `localStorage` des applis est commun à toutes les applis (voir § 2).
- Pas de glisser-déposer d'applis dans le panneau (fenêtre `dragDropEnabled: false`) : passer par le rouage.
- Store : voir § 5.4.

## 5. Store des applis (10 au 20 novembre 2026 : retiré)

Seules les applis de l'auteur y figurent (décision du 10 novembre : les collègues n'ajoutent pas
leurs propres applis). Catalogue **public** pour commencer : chaque paquet est téléchargeable par qui a l'adresse ; le
chiffrement par phrase d'activation reste une option (§ 5.4).

### 5.1 Pour l'enseignant

| Bouton | Effet |
|---|---|
| **Obtenir** | télécharge le paquet, vérifie son empreinte, l'installe dans `Glacis/Applis/<id>/` (code de protection s'il existe) |
| **Installer** | une appli du même identifiant est déjà dans le dossier sans numéro de version (copie à la main) : remplacement après confirmation, `donnees` gardé |
| **Mettre à jour** | le catalogue propose une version plus grande que celle de `appli.json` : fichiers remplacés, anciens fichiers retirés, **`donnees` gardé** |
| **Ouvrir** | lance l'appli (comme depuis l'onglet Applis) |
| corbeille | retire les fichiers de l'appli, **garde `donnees`** (une réinstallation retrouve tout) |
| **Glacis à mettre à jour** (grisé) | l'appli demande une Glacis plus récente (`maClasseMin`) |
| **Actualiser** | relit le catalogue (sinon gardé 10 minutes) |

Canal : celui des mises à jour (**Réglages › Mises à jour**). En « versions bêta », une appli publiée en bêta (canal technique « essai ») est
proposée avec la marque **Essai** ; sinon sa version publiée. Le catalogue n'est lu qu'à l'ouverture de l'onglet Store.

### 5.2 Publier une appli (procédure retirée)

**Où sont les applis.** Les sources des applis intégrées sont dans l'atelier des applis, sous licence
GPL-3.0-or-later : [`atelier-applis/`](../atelier-applis/LISEZ-MOI.md) dans ce dépôt (sources et `construire.py` de chaque
appli intégrée, `_canevas/`, `_modele/`, tests). Les applis personnelles de l'auteur et leurs dépôts restent privés et hors de
ce dépôt.

**Plus de script de publication.** Les deux anciens scripts de publication vers le Store (celui de Glacis dans `build/` et celui du dépôt `Applis-classe`) ne
servent plus : l'ancien Store est retiré depuis le 1er décembre 2026 et les applis intégrées voyagent avec Glacis. Ils sont
supprimés (17 décembre 2026, accord) ; l'historique Git les garde. Le catalogue `applis.json` n'est plus signé ni servi : `site/applis/`, la fonction de
`signer.py` qui le signait et l'appli d'exemple « Essai du pont » sont supprimés (accord, 17 décembre 2026).

Le paquet est **public** : aucun contenu dont l'auteur n'a pas les droits (par exemple une méthode commerciale recréée),
aucune donnée d'élève.

### 5.3 Format et sécurité

```
applis.json = {"format":"ma-classe-applis", "contenu":"<texte JSON>", "signature":"<Ed25519, base64>"}
contenu     = {"type":"applis", "applis":[{"id", "nom", "description", "couleur", "icone":"data:image/…",
               "canaux":{"stable":{"version", "date", "notes":[…], "maClasseMin"?, "fichier":{"url", "taille", "sha256"}},
                         "essai":{…}}}]}
```

- Signature vérifiée avec `MiseAJour.CLES` ; `type` vérifié (une fiche de versions ne passe pas pour un catalogue).
- Paquet lu par la page (réseau de Windows), **taille et SHA-256** vérifiées, puis décompressé **en mémoire** (`lireZip`
  de `journee/cahier-journal.js`) : 2 000 fichiers et 300 Mo au plus ; refus de tout chemin absolu, avec `\`, `.`, `..`,
  `:`, un fichier caché, ou `donnees` à la racine ; une page HTML à la racine exigée ; `appli.json` du paquet à la version
  annoncée. **Rien n'est écrit tant que ces contrôles ne sont pas passés.**
- Écriture : le dossier `Applis/<id>/` est vidé sauf `donnees`, puis rempli. Une coupure pendant l'écriture laisse une
  appli incomplète : refaire **Mettre à jour** ou **Installer**.
- Le protocole `appli` et le pont restent les seuls accès des applis (§ 3) : une appli du Store n'a pas plus de droits
  qu'une appli copiée à la main.

### 5.4 Limites et suites

- Catalogue public ; **à décider** : paquets chiffrés et phrase d'activation par poste (un frein à la diffusion, pas une
  protection absolue : une appli installée reste un dossier copiable).
- Pas de vérification automatique des mises à jour d'applis : l'onglet Store la fait à son ouverture.
- Les applis privées ne sont pas au catalogue du Store public.
