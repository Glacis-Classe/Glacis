# Licences et crédits

**Glacis – Ma classe** : © 2026-2027 Franck VARAULT, logiciel libre sous licence GNU GPL version 3 ou ultérieure (`GPL-3.0-or-later`,
`LICENSE` à la racine). Documentation et contenus pédagogiques : CC BY-SA 4.0. Les lignes « voir LICENSE » ci-dessous
renvoient à cette licence.

## Dessins propres au projet

| Fichiers | Contenu | Auteur | Licence |
|---|---|---|---|
| `src/coeur/icones.js`, `src/outils/icones-outils.js` | Pictogrammes et tuiles des outils, dessinés en SVG | Franck VARAULT | voir LICENSE |
| `src/outils/monnaie-images.js` (`build/dessiner-monnaie.py`) | Pièces et billets dessinés (pas des reproductions officielles) | Franck VARAULT | voir LICENSE |

**Icône de l'application** (`tauri/icone.svg`, déclinée dans `tauri/icone.png` et `tauri/src-tauri/icons/` ; reprise sur
l'écran d'accueil de la page) : un G cursif bleu sur une feuille Seyès vernie, dessin SVG du projet (© 2026 Franck VARAULT, voir LICENSE).
Le tracé du G vient de la police **Marelle** (licence OFL 1.1, voir plus bas).

## Application de bureau

| Dossier | Composant | Auteur | Licence |
|---|---|---|---|
| `tauri/` | Tauri 2 et ses greffons (dialogues, ouverture, instance unique) et les bibliothèques Rust compilées dans l'application (233 pour Windows, 313 pour Linux) | Tauri Programme within The Commons Conservancy et auteurs des bibliothèques | chacune sa licence : MIT, Apache 2.0, Unicode 3.0, MPL 2.0, BSD 3-Clause, Zlib… — listes et textes complets dans `tauri/src-tauri/licences/` : `licences-rust.txt` (Windows), `licences-rust-linux.txt` (Linux) |
| (dans `webview2-com-sys`) | Chargeur WebView2 de Microsoft (`WebView2LoaderStatic.lib`, Microsoft Edge WebView2 SDK) | Microsoft Corporation | BSD 3-Clause — `tauri/src-tauri/licences/webview2-sdk.txt` |
| `tauri/package.json` | Outil de construction Tauri (`@tauri-apps/cli`) : sert à fabriquer l'installateur, n'est pas dans l'application | Tauri Programme within The Commons Conservancy | MIT ou Apache 2.0 |

Les notices des bibliothèques Rust sont écrites par `python build/licences-rust.py` (outil **cargo-about**, réglé par
`tauri/src-tauri/about.toml` : licences acceptées, toutes compatibles avec la GPL 3) à partir de `Cargo.lock`, une liste
par système. Chacune est **intégrée à l'application** de son système (Réglages › À propos › Licences des composants) et
**installée avec elle** (dossier `licences` de l'installation). `build/construire-appli.py` refuse une liste qui ne
correspond plus à `Cargo.lock` : après toute mise à jour de Tauri ou d'une bibliothèque, relancer
`python build/licences-rust.py` (cargo-about : `cargo install cargo-about --locked --features cli`). Le chargeur WebView2
(version 1.0.3800.47, intégrée par `webview2-com-sys` 0.39.1) n'a pas de fichier de licence dans ce paquet Rust : son
texte (`LICENSE.txt` du paquet NuGet `Microsoft.Web.WebView2`, BSD 3-Clause) a été relevé le 18 novembre 2026 dans un
dépôt qui redistribue le même chargeur (`jchv/go-webview2`, `webviewloader/sdk/LICENSE.txt`), nuget.org n'étant pas
joignable depuis le poste de travail : à comparer avec le paquet 1.0.3800.47 sur un poste qui peut le télécharger : `python build/verifier-licence-webview2.py <paquet .nupkg>` dit si les deux textes sont identiques.

## Composants tiers

| Dossier | Composant | Auteur | Licence |
|---|---|---|---|
| `pdfjs/` | PDF.js 4.10.38 (affichage des PDF ; `pdfjs-dist`, empreinte du paquet vérifiée) ; contient des parties de xpdf et un calcul d'empreinte d'Opera, sous la même licence | Mozilla ; © 1996-2003 Glyph & Cog, LLC ; © 2014 Opera Software ASA | Apache 2.0 — `pdfjs/LICENSE` |
| (dans `pdfjs/pdf.worker.min.mjs`) | **OpenJPEG** (images JPEG 2000 des PDF), compilé par Mozilla avec **Emscripten**, qui y ajoute son code et la bibliothèque C **musl** | Université catholique de Louvain et contributeurs ; Mozilla Foundation ; auteurs d'Emscripten ; Rich Felker et contributeurs | BSD 2-Clause — `pdfjs/LICENSE_OPENJPEG`, `pdfjs/LICENSE_PDFJS_OPENJPEG` ; MIT — `pdfjs/LICENSE_EMSCRIPTEN`, `pdfjs/LICENSE_MUSL` (voir ci-dessous) |
| `pdf-ecriture/pdf-ecriture.min.js` | Cœur de **@cantoo/pdf-lib 2.11.1** (relire et réécrire un PDF ; version entretenue de pdf-lib), avec **fflate** (compression) et **tslib**, regroupés par `build/pdf` ; les tables des polices standard sont retirées | Andrew Dillon et contributeurs, Cantoo ; Arjun Barrett ; Microsoft | MIT, MIT et 0BSD — `pdf-ecriture/LICENCES.txt` |
| `lexique/mots.txt` et `src/lecture/syllabes-lexique.js` | Mots et découpages tirés de la base **Lexique 3.83** (lexique.org), modifiés : voir `lexique/LICENCE.txt` | Boris New, Christophe Pallier et collaborateurs | CC BY-SA 4.0 |
| `polices/glacis-lecture-*.woff2` | **Glacis Lecture** : police de lecture, version modifiée d'**Andika 6.101** (sous-ensemble latin de 232 caractères, renommée ; tracés inchangés) | SIL International (Andika) ; modification : Franck VARAULT | OFL 1.1 — `polices/LICENCE-Glacis-Lecture.txt` (copie exacte de l'`OFL.txt` d'Andika), modifications dans `polices/FONTLOG-Glacis-Lecture.txt` |
| `polices/Marelle-Regular.woff` | Marelle (cursive scolaire), version WOFF de la police d'origine (tables identiques octet pour octet, sans métadonnées ajoutées : non modifiée au sens de la licence) | Ministère de l'Éducation nationale, L. Bourcellier, J. Fabreguettes, R. Wagner | OFL 1.1 — `polices/LICENCE-Marelle.txt` |
| `../classe-de-demonstration/sources/polices/MarelleBaton-Regular.ttf` | Marelle Bâton (cursive scolaire à majuscules bâton), fichier d'origine non modifié ; sert à imprimer les documents de la classe de démonstration, les PDF n'en contiennent que les lettres employées | les mêmes auteurs que Marelle | OFL 1.1 — `LICENCE-Marelle-Baton.txt`, au même endroit |
| `geo/geo.min.js` | d3-geo 3.1.1, **d3-array 3.2.4** (fonctions de calcul utilisées par d3-geo) et topojson-client 3.1.0, regroupés par `build/geo` ; d3-geo contient aussi du code de GeographicLib (Charles Karney, MIT) | Mike Bostock et contributeurs | ISC — `geo/LICENCES.txt` |
| `geo/cartes.json` | Frontières des pays (Natural Earth, mis en forme par world-atlas ; Crimée, Chypre, Somalie et Guyane rattachées par `build/geo/donnees.mjs`, qui coupe aussi la Russie à l'Oural) | Natural Earth ; Mike Bostock | domaine public ; ISC |
| | Régions et départements français (datamaps) | Mark DiMarco | MIT |
| | Noms français des pays, continents et codes de pays (world-countries) : **base de données dérivée, elle-même sous ODbL 1.0** (voir ci-dessous) | Mohammed Le Doze et contributeurs | ODbL 1.0 |
| | Capitales des pays : lieux habités de Natural Earth 5.1.2 (1:10m), extraits par `build/geo/capitales.mjs` (empreinte du fichier vérifiée) ; choix d'une capitale quand il y en a plusieurs, capitales récentes (Gitega, Ciudad de la Paz, Djouba) et noms français : `build/geo/donnees.mjs` | Natural Earth | domaine public |
| | Fleuves, massifs, villes et mers de France : tracés simplifiés | Franck VARAULT | voir LICENSE |
| `polices/glacis-lecture-700.woff2` (tracés) | Chiffres et symboles des pièces et billets de l'outil Monnaie, convertis en tracés par `build/dessiner-monnaie.py` | SIL International (Andika) | OFL 1.1 |
| `modeles/emploi-du-temps.xlsx` | Modèle du classeur d'emploi du temps | Franck VARAULT | voir LICENSE |
| `noto-emoji/` (images de `src/applis/integrees/les-sons/`) | Images des activités de l'appli « Les sons » : émojis Noto (projet noto-emoji), recadrés, réduits à 112 × 112 pixels et enregistrés en WebP | © 2013-2017 Google Inc. et Arjen Nienhuis | Apache 2.0 — `noto-emoji/LICENCE-Noto-Emoji.txt` |

**Mention ODbL** (world-countries) : *Contient des informations issues de world-countries
(https://github.com/mledoze/countries), disponibles sous la licence Open Database License (ODbL) 1.0
(https://opendatacommons.org/licenses/odbl/1-0/).* La table des noms, continents et codes de pays de `geo/cartes.json`
(propriétés `n`, `k` et `i`) est une base de données dérivée de world-countries : elle est diffusée sous l'**ODbL 1.0**, et
non sous la licence de Glacis ; sa fabrication est décrite par `build/geo/donnees.mjs`. La même mention figure dans
Réglages › À propos, dans le champ `sources` de `cartes.json` et dans `geo/LICENCES.txt` (texte complet de l'ODbL).

Ces fichiers sont intégrés tels quels dans « Glacis.html » au moment de la construction. Les textes complets de
leurs licences (`LICENSE`, `polices/LICENCE-*.txt`, `pdfjs/LICENSE*`, `geo/LICENCES.txt`, `banque-cp/SOURCE.md`) sont
aussi intégrés à la page et lisibles dans Réglages › À propos › Licences des composants (`build/construire.py`,
`coeur/licences.js`). Les fonds de `geo/` servent à Préparer › Cartes de géographie et au widget « Où est-ce ? » de l'Accueil (`journee/widgets-culture.js`, sans donnée supplémentaire).

Notices du décodeur JPEG 2000 : le paquet `pdfjs-dist` 4.10.38 contient OpenJPEG sans sa notice. `LICENSE_OPENJPEG` et
`LICENSE_PDFJS_OPENJPEG` sont les fichiers que Mozilla livre depuis la version 5 (paquets 5.0.375, 5.4.149 et 6.5.438 :
mêmes octets) ; le premier est identique au fichier `LICENSE` du code source d'OpenJPEG. `LICENSE_EMSCRIPTEN` et
`LICENSE_MUSL` viennent d'Emscripten 3.1.58 (fichiers `LICENSE` et `system/lib/libc/musl/COPYRIGHT`) ; Mozilla ne dit pas
quelle version a compilé le décodeur. **En changeant de version de PDF.js**, refaire cette liste : les versions récentes
contiennent d'autres composants (qcms, JBIG2, QuickJS), leurs notices sont dans le dossier `wasm/` du paquet.

Pour régénérer `geo/` : `cd build/geo && npm install && node donnees.mjs` (données), `npm run geo` (bibliothèque :
esbuild, mêmes octets que le fichier du dépôt avec les versions fixées dans `package.json`, dont d3-array 3.2.4) et
`node notices.mjs` (`geo/LICENCES.txt` : mentions et textes complets des licences).

Glacis Lecture : la licence d'Andika (SIL Open Font License 1.1) réserve les noms « Andika » et « SIL » ; une version
modifiée, ici réduite aux caractères utiles, ne peut pas les porter. Jusqu'au 18 novembre 2026, la page intégrait le
sous-ensemble « latin » de Google Fonts (`andika-latin-*-normal.woff2`, redistribué par Fontsource, `@fontsource/andika`
5.2.8 à 5.3.0, octets identiques), qui portait encore le nom « Andika » : l'autorisation d'employer un nom réservé est donnée à
Google pour les polices servies par Google Fonts (guide des contributeurs de Google Fonts) et ne s'étend pas aux copies
redistribuées ailleurs. `python build/police-lecture.py Andika-6.101.zip` refait les deux fichiers à partir de l'archive
officielle de SIL (empreintes vérifiées ; mêmes octets à chaque lancement ; paquets `fonttools` et `brotli`).

Marelle : `Marelle-Regular.woff` est la compression WOFF, sans aucune autre modification, de `Marelle-Regular.ttf` (supprimé du dépôt le 4 novembre 2026, toujours dans l'historique Git). Les conditions de la licence pour garder le nom réservé « Marelle » sont décrites sur [openfontlicense.org](https://openfontlicense.org/webfonts-and-reserved-font-names/). Pour la régénérer : `python3 -c "from fontTools.ttLib import TTFont; f = TTFont('Marelle-Regular.ttf', recalcTimestamp=False, recalcBBoxes=False); f.flavor = 'woff'; f.save('Marelle-Regular.woff', reorderTables=False)"` (paquet `fonttools`).

## Thèmes

Glacis ne livre aujourd'hui que son thème d'origine, dessiné en code. Les thèmes de saison à l'aquarelle et leurs
textures, livrés jusqu'à la version 6.0.0, ont été retirés le 13 décembre 2026 (`docs/THEMES.md` § 2 bis).

## Banque d’images CP

Illustrations OpenMoji, CC BY-SA 4.0. Auteurs, provenance et licence : `banque-cp/SOURCE.md` et `banque-cp/LICENSE.txt`.
