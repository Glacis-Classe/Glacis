/* Documents : le panneau « Documents » (dossier « documents » de la classe), le lecteur PDF (pdf.js) et la visionneuse.
   Couche : fonctions (documents/). Emploie documents/fenetre-document.js (FenDoc : ouvrir un fichier en fenêtre) et le
     socle (montrerJournee) ; les tableaux s'y inscrivent (Docs.declarerTableaux : Tableau.restaurer,
     Lecture pour ouvrir un texte à lire en couleur), documents/ n'important plus tableaux/ ; le socle (norm ; la vue
     affichée redessinée : rendreVueActuelle). Employé par journee/, tableaux/, demarrage/ et accompagnement/ ;
     lireFichierClasse (un fichier du dossier par son chemin).
   Données : lit et écrit (import par copie) le sous-dossier « documents » du dossier de la classe, sur trois niveaux ;
     préférence « docZoom » (zoom retenu par document, Visionneuse) ; l'index des fichiers (Docs.index) est refait à chaque
     branchement du dossier et sert de « Matériel » aux séances.
   Accroches : déclare la vue « doc » (declarerVue : fermer la visionneuse en la quittant) ; Dossier.declarerSuite
     (« documents » : réindexer au branchement) ; Panneaux.basculer ouvre le panneau ; écoute le redimensionnement de la
     fenêtre (recadrer la visionneuse).
   Pourquoi ainsi : (1) la bibliothèque pdf.js est rangée comme texte dans la page et n'est exécutée qu'à la première
     ouverture d'un PDF (Pdf.charger) : le démarrage ne la paie pas ; (2) PDF, images et Word s'ouvrent en fenêtre
     (FenDoc, depuis la 4.6) ; l'écran #vDoc et le reste de la Visionneuse ne servent plus que par d'anciens chemins, à
     retirer ; (3) libelleDocument est rangé ici pour que la présentation n'emploie pas la
     fenêtre qui l'ouvre.
   Boucle admise avec fenetre-document.js et presentation.js : le panneau ouvre un document en fenêtre
     (FenDoc.ouvrir), la fenêtre lit le PDF et le libellé ici (Pdf, libelleDocument) et lance la présentation, qui lit le
     même libellé ; piste : ranger Pdf et libelleDocument dans un module à part. */
import { Crochets } from "../coeur/crochets.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html, imageIntegree, paquetDeLaPage } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { declarerVue, montrerJournee, rendreVueActuelle, vue } from "../coeur/vues.js";
import { FenDoc } from "./fenetre-document.js";

/** Les extensions d'images que le panneau Documents montre et que la visionneuse ouvre. */
const EXT_IMG = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;
/** L'extension d'un PDF. */
const EXT_PDF = /\.pdf$/i;
/* un document Word : cité par le matériel d'une séance, il s'ouvre en fenêtre comme un PDF */
const EXT_WORD = /\.docx$/i;
/** Le lecteur PDF (pdf.js) : charger la bibliothèque à la première ouverture, ouvrir un PDF depuis son contenu. `Pdf.ouvrir(buffer)` rend le document pdf.js. */
const Pdf = {
  pret: false,
  _charge: null,
  /* La bibliothèque pdf.js (4.10.38 depuis le 14 novembre 2026, 345 Ko) est rangée comme texte dans la page et n'est
     exécutée qu'à la première ouverture d'un PDF : le démarrage ne la paie pas. Depuis la version 4, c'est un module :
     il s'exécute après coup (promesse) et annonce « pdfjs:pret » par sa dernière ligne (build/construire.py). Le texte
     est ensuite retiré de la page pour ne pas garder deux copies en mémoire. */
  charger() {
    if (window.pdfjsLib) return Promise.resolve(true);
    if (!document.getElementById("pdfLib")) return Promise.resolve(false); // page pas encore lue jusqu'au bout : rien n'est retenu, on réessaiera
    return (this._charge ||= new Promise(fin => {
      const src = document.getElementById("pdfLib");
      if (!src) return fin(false);
      /** Termine le chargement de pdf.js : arrête la minuterie, retire la balise et rend le résultat (vrai si le
       *  lecteur est prêt). */
      const fini = reussi => {
        clearTimeout(minuterie);
        removeEventListener("pdfjs:pret", pret);
        if (reussi) src.remove();
        else this._charge = null;
        fin(reussi);
      };
      const pret = () => fini(!!window.pdfjsLib),
        minuterie = setTimeout(() => fini(!!window.pdfjsLib), 15000);
      addEventListener("pdfjs:pret", pret);
      try {
        const balise = document.createElement("script");
        balise.type = "module";
        balise.textContent = src.textContent;
        document.head.append(balise);
      } catch (e) {
        console.warn("pdf.js", e);
        JournalErreurs.rattrapee(e, "documents : chargement de pdf.js");
        fini(false);
      }
    }));
  },
  /** Charge le lecteur PDF (pdf.js) et son fil de travail, une seule fois ; faux si le lecteur est absent. */
  async init() {
    if (this.pret) return true;
    if (!(await this.charger())) return false;
    try {
      // le fil est rangé compressé dans la page : décompressé ici, une fois (paquetDeLaPage retire sa balise)
      const code = await paquetDeLaPage("pdfWorker"),
        url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      pdfjsLib.GlobalWorkerOptions.workerSrc = url;
      /* Le lecteur lit les PDF dans un fil à part (worker) créé ici : ouverte depuis le disque (file://), la page n'a
         pas d'origine et pdf.js, en créant lui-même ce fil, échouait puis lisait les PDF sur le fil principal, plus
         lentement. Un fil « module » y échoue aussi : le fil de pdf.js 4 est rangé en script classique (construire.py). */
      try {
        pdfjsLib.GlobalWorkerOptions.workerPort = new Worker(url);
      } catch (e) {
        console.warn("pdf.js : lecture sur le fil principal", e);
      }
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "documents : préparation de pdf.js");
    }
    return (this.pret = true);
  },
  async ouvrir(buffer) {
    if (!(await this.init())) throw new Error("lecteur PDF absent");
    return await pdfjsLib.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
  },
};
/* le panneau : les deux champs de fichier cachés, derrière « Importer » et « Ouvrir » */
const CHAMPS_DE_FICHIER = html`<input type="file" id="documentsImporterFichiers" class="hidden" multiple
  accept=".pdf,image/*,.docx,.odt,.txt"><input type="file" id="documentsOuvrirFichier" class="hidden"
  accept=".pdf,image/*,.docx,.odt,.txt">`;
/* le panneau : la phrase d'un dossier vide */
const DOSSIER_VIDE = html`<span class="small">Ce dossier est vide. Importez des fichiers, ou déposez-les dans le dossier « documents » de \
« Glacis ».</span>`;
/* la vignette d'un texte à lire en couleur : son genre, puis trois syllabes en couleur */
function vignetteDeTexteHtml(nomDuFichier) {
  let genre = "TXT";
  if (/\.odt$/i.test(nomDuFichier)) genre = "ODT";
  if (/\.docx$/i.test(nomDuFichier)) genre = "W";
  return html`<span class="documentVignetteTexte"><b>${genre}</b><i class="c0">syl</i><i class="c1">la</i><i class="c0">bes</i></span>`;
}
/* la vignette d'une tuile : un dossier, un tableau, un PDF, un texte à lire ; une image reçoit la sienne plus tard */
function vignetteDeLaTuileHtml(nomDuFichier, dossier, tableau, lecture) {
  if (dossier) return html.brut(svg("dossier"));
  if (tableau) return html.brut(svg("tableau"));
  if (EXT_PDF.test(nomDuFichier)) return html`<span style="font-size:1.4rem;font-weight:700;color:#c0392b">PDF</span>`;
  if (lecture) return vignetteDeTexteHtml(nomDuFichier);
  return "";
}
/** Le panneau « Documents » : parcourir le dossier « documents » de la classe (sous-dossiers, images, PDF, textes,
 *  tableaux), importer des fichiers, indexer les PDF et images pour le « Matériel » des séances. */
const Docs = {
  chemin: [],
  urls: [],
  /* ce qui ouvre un texte à lire en couleur (Tableau › Lecture : lecture, les extensions qu'elle lit : extLecture) et un
     tableau enregistré (restaurer) : les tableaux s'y inscrivent (declarerTableaux) pour que documents/ n'importe
     pas tableaux/ */
  tableaux: { lecture: null, extLecture: null, restaurer: null },
  /** Inscription des tableaux : Tableau › Lecture et la reprise d'un tableau enregistré (tableaux/lecture.js,
   *  tableaux/tableaux.js, au chargement). @param {{lecture?: object, extLecture?: RegExp, restaurer?: function(object): void}} ajouts */
  declarerTableaux(ajouts) {
    Object.assign(this.tableaux, ajouts);
  },
  /* documents liés aux séances (colonne « Matériel ») : les PDF, documents Word et images de documents/, sur 3 niveaux */
  index: [],
  /** Dresse la liste des PDF, documents Word et images du dossier « documents » (3 niveaux au plus), pour les documents liés aux
   *  séances. */
  async indexer() {
    if (!Store.dir) return (this.index = []);
    const out = [];
    /** Parcourt un dossier : range les PDF et images, et descend dans les sous-dossiers (jusqu'au niveau 3). */
    const parcourir = async (dir, chemin, prof) => {
      for await (const [nom, h] of dir.entries()) {
        if (nom.startsWith(".")) continue;
        if (h.kind === "file" && (EXT_PDF.test(nom) || EXT_IMG.test(nom) || EXT_WORD.test(nom)))
          out.push({ nom, base: texteDeRecherche(nom.replace(/\.[^.]+$/, "")), h, chemin: chemin + nom });
        else if (h.kind === "directory" && prof < 3) await parcourir(h, chemin + nom + "/", prof + 1);
      }
    };
    try {
      await parcourir(await Store.sousDossier(["documents"], true), "", 0);
    } catch (e) {
      JournalErreurs.rattrapee(e, "documents : lecture du dossier");
    }
    this.index = out;
    if (vue === "journee") rendreVueActuelle(); // la Journée redessinée (sa vue, declarerVue : rendreJournee(true))
    return out;
  },
  async dossierCourant() {
    return await Store.sousDossier(["documents", ...this.chemin], true);
  },
  /** Ouvre le panneau « Documents ». */
  ouvrirPanneau() {
    if (EnLigne.reservee("documents")) return; // version en ligne : aucun dossier de la classe
    Panneaux.basculer("documents", { titre: "Documents", icone: "dossier", largeur: 62, h: 32 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
  },
  liberer() {
    this.urls.forEach(adresse => URL.revokeObjectURL(adresse));
    this.urls = [];
  },
  /** Dessine le dossier courant : fil d'Ariane, boutons d'import, tuiles et vignettes. */
  async rendre() {
    const conteneur = this.corps;
    if (!conteneur || !conteneur.isConnected) return;
    // rendre au navigateur les adresses temporaires des images de l'affichage précédent
    this.liberer();
    // les boutons d'ouverture et d'import, communs aux deux cas (dossier connecté ou non)
    const actions = html`<div class="docAct">
        ${Store.dir ? html`<button class="btn actionPrincipale" id="dcImport">${html.brut(svg("dossier"))} Importer des fichiers ici…</button>` : ""}
        <button class="btn" id="dcOuvrir">${html.brut(svg("fichier"))} Ouvrir un fichier sans l'importer…</button>
        <span class="small">PDF, images, et textes à lire en couleur (Word, LibreOffice)</span></div>
      ${CHAMPS_DE_FICHIER}`;
    // sans dossier connecté : un message et le bouton des Réglages, mais on peut quand même ouvrir un fichier
    if (!Store.dir) {
      const explication = html`<p class="small">Le dossier « ${DOSSIER_NOM} » n'est pas connecté : connectez-le dans Réglages pour retrouver vos documents ici.</p>`;
      const reglages = html`<div class="docAct"><button class="btn actionPrincipale" id="dcReglages">${html.brut(svg("rouage"))} Ouvrir les Réglages</button></div>`;
      conteneur.innerHTML = html`${explication}${reglages}${actions}`;
      this.brancher(conteneur);
      $("#dcReglages", conteneur).onclick = () => Crochets.annoncer("reglages:ouvrir");
      return;
    }
    // le dossier courant : fil d'Ariane (chemin cliquable), tuiles, puis boutons
    const etape = (nomDossier, i) => html`› <button data-c="${i}">${nomDossier}</button>`;
    const crumbs = html`<div class="crumbs"><button data-c="-1">${html.brut(svg("dossier"))} documents</button>${this.chemin.map(etape)}</div>`;
    const items = await this.lireDossier();
    conteneur.innerHTML = html`${crumbs}<div class="documentsVignettes" id="dcListe">${items.length ? "" : DOSSIER_VIDE}</div>${actions}`;
    const liste = $("#dcListe", conteneur),
      vignettesPdf = [];
    // chaque tuile s'affiche tout de suite ; une image reçoit sa vignette dès que son fichier est lu, un PDF est mis de côté
    for (const entree of items) {
      const tuile = this.tuile(entree, items);
      const dossier = entree.h.kind === "directory";
      liste.append(tuile);
      if (!dossier && EXT_IMG.test(entree.nom)) {
        entree.h
          .getFile()
          .then(fichier => {
            const adresse = URL.createObjectURL(fichier);
            this.urls.push(adresse);
            $(".vignetteImage", tuile).innerHTML = html`<img src="${adresse}" alt="">`;
          })
          .catch(() => {});
      }
      if (!dossier && EXT_PDF.test(entree.nom)) vignettesPdf.push({ entree: entree, tuile: tuile });
    }
    // les vignettes PDF en dernier, une à une : la liste est déjà utilisable pendant qu'elles se dessinent
    this.brancher(conteneur);
    await this.vignettesPdf(vignettesPdf);
  },
  /* les dossiers, images, PDF, textes à lire et tableaux du dossier courant, dossiers d'abord */
  async lireDossier() {
    const items = [];
    try {
      const dossierOuvert = await this.dossierCourant();
      for await (const [nom, h] of dossierOuvert.entries()) {
        if (nom.startsWith(".")) continue;
        if (
          h.kind === "directory" ||
          EXT_IMG.test(nom) ||
          EXT_PDF.test(nom) ||
          this.tableaux.extLecture?.test(nom) ||
          /\.tableau\.json$/i.test(nom)
        )
          items.push({ nom, h });
      }
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "documents : liste du dossier");
    }
    // les dossiers d'abord, puis par nom (« 2 » avant « 10 »)
    const rang = entree => (entree.h.kind === "directory" ? 0 : 1);
    items.sort(
      (premier, second) =>
        rang(premier) - rang(second) || premier.nom.localeCompare(second.nom, "fr", { numeric: true })
    );
    return items;
  },
  /* la tuile d'un dossier ou d'un fichier : sa vignette, ce qu'un clic en fait (ouvrir le dossier, le tableau, le texte à lire, le document) */
  tuile(entree, items) {
    const dossier = entree.h.kind === "directory";
    const tab = /\.tableau\.json$/i.test(entree.nom),
      lect = !dossier && /\.(odt|txt|md)$/i.test(entree.nom); // le Word (.docx) et le PDF s'ouvrent en fenêtre
    const tuile = el(
      "button",
      { class: "entreeDocument" + (dossier ? " dossier" : "") },
      html`<div class="vignetteImage">${vignetteDeLaTuileHtml(entree.nom, dossier, tab, lect)}</div><div
        class="nm">${entree.nom.replace(/\.tableau\.json$/i, "").replace(/\.[^.]+$/, "")}</div>`
    );
    tuile.title = entree.nom;
    if (dossier)
      tuile.onclick = () => {
        this.chemin.push(entree.nom);
        this.rendre();
      };
    else if (tab)
      tuile.onclick = async () => {
        try {
          const data = JSON.parse(await (await entree.h.getFile()).text());
          Panneaux.fermer("documents");
          this.tableaux.restaurer(data);
        } catch {
          toast("Ce tableau est illisible.", "warn");
        }
      };
    else if (lect) {
      tuile.onclick = () => {
        Panneaux.fermer("documents");
        this.tableaux.lecture.ouvrirDoc([...this.chemin], entree.nom);
      };
      tuile.title = entree.nom + " · s'ouvre dans Tableau › Lecture (syllabes en couleur)";
    } else
      tuile.onclick = async () => {
        Visionneuse.dossier = [...this.chemin];
        Visionneuse.ouvrirFichier(
          await entree.h.getFile(),
          items.filter(
            item => item.h.kind === "file" && !/\.tableau\.json$/i.test(item.nom) && !/\.(odt|txt|md)$/i.test(item.nom)
          ),
          entree.nom
        );
      };
    // vignette d'un tableau : seulement une image intégrée (le fichier a pu venir d'ailleurs : imageIntegree, coeur/temps.js)
    if (tab)
      entree.h
        .getFile()
        .then(fichier => fichier.text())
        .then(contenu => {
          const source = imageIntegree(JSON.parse(contenu)?.dessin);
          if (source)
            $(".vignetteImage", tuile).replaceChildren(
              Object.assign(el("img", { alt: "", style: "background:#fff" }), { src: source })
            );
        })
        .catch(() => {});
    return tuile;
  },
  /* vignettes PDF, une à la fois (la première page de chaque PDF) */
  async vignettesPdf(liste) {
    for (const { entree: it, tuile: t } of liste) {
      // vignettes PDF, une à la fois
      if (!t.isConnected) break;
      try {
        const pdf = await Pdf.ouvrir(await (await it.h.getFile()).arrayBuffer());
        const page = await pdf.getPage(1);
        const vp0 = page.getViewport({ scale: 1 }),
          echelle = 260 / vp0.width,
          vueRendu = page.getViewport({ scale: echelle });
        const toile = document.createElement("canvas");
        toile.width = vueRendu.width;
        toile.height = vueRendu.height;
        await page.render({ canvasContext: toile.getContext("2d"), viewport: vueRendu }).promise;
        toile.style.cssText = "width:100%;height:100%;object-fit:contain";
        const zoneVignette = $(".vignetteImage", t);
        zoneVignette.innerHTML = "";
        zoneVignette.append(toile);
        pdf.destroy();
      } catch (e) {
        console.warn("vignette", it.nom, e);
        JournalErreurs.rattrapee(e, "documents : vignette d'un PDF");
      }
    }
  },
  /** Branche les boutons du panneau : fil d'Ariane, import de fichiers, ouverture d'un fichier sans l'importer. */
  brancher(conteneur) {
    // fil d'Ariane : un clic coupe le chemin à ce niveau et redessine
    conteneur.querySelectorAll("[data-c]").forEach(
      element =>
        (element.onclick = () => {
          this.chemin = this.chemin.slice(0, +element.dataset.c + 1);
          this.rendre();
        })
    );
    // le bouton d'import n'existe que si le dossier est connecté ; les deux boutons ouvrent le sélecteur de fichiers caché
    $("#dcImport", conteneur)?.addEventListener("click", () => $("#documentsImporterFichiers", conteneur).click());
    $("#dcOuvrir", conteneur).onclick = () => $("#documentsOuvrirFichier", conteneur).click();
    // ouvrir sans importer : le fichier ne vient pas du dossier de la classe, la visionneuse ne sait pas où il est (pas de « Lecture en couleur »)
    $("#documentsOuvrirFichier", conteneur).onchange = evenement => {
      const fichier = evenement.target.files[0];
      if (!fichier) return;
      Visionneuse.dossier = null;
      if (/\.(odt|txt|md)$/i.test(fichier.name)) {
        Panneaux.fermer("documents");
        Docs.tableaux.lecture.ouvrirFichierLibre(fichier);
        Docs.tableaux.lecture.ouvrirSource({ type: "fichier", nom: fichier.name });
      } else Visionneuse.ouvrirFichier(fichier, null, fichier.name);
    };
    // importer : copier chaque fichier choisi dans le dossier courant, puis redessiner pour le montrer
    $("#documentsImporterFichiers", conteneur).onchange = async evenement => {
      const fichiers = [...evenement.target.files];
      if (!fichiers.length) return;
      try {
        const dossierOuvert = await this.dossierCourant();
        for (const fichier of fichiers) {
          const h = await dossierOuvert.getFileHandle(fichier.name, { create: true });
          const w = await h.createWritable();
          await w.write(fichier);
          await w.close();
        }
        toast(
          `${fichiers.length} fichier${fichiers.length > 1 ? "s importés" : " importé"} dans « documents${this.chemin.length ? "/" + esc(this.chemin.join("/")) : ""} ».`
        );
      } catch (e) {
        toast("Import impossible : " + esc(e.message), "warn");
      }
      this.rendre();
    };
  },
};

const ZOOMS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
/** La visionneuse de PDF et d'images : ouvrir un fichier (en fenêtre), page, zoom, pas à pas. Gardée surtout pour ses réglages et ses raccourcis ; l'écran #vDoc est à retirer. */
const Visionneuse = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  pdf: null,
  page: 1,
  mode: "page",
  z: 1,
  url: null,
  nom: "",
  liste: null,
  rendu: null,
  nat: null,
  /* zoom : « page » (page entière), « largeur » (toute la largeur) ou « libre » (z = 1 → page entière, 2 → deux fois plus grand) */
  /* PDF, images et Word s'ouvrent en fenêtre (FenDoc, coeur/fenetres.js, depuis la 4.6) ; jusqu'au 13 novembre 2026,
     ce comportement était posé par-dessus depuis coeur/fenetres.js (couche que la garde ne voyait pas). L'écran #vDoc
     et le reste de la Visionneuse ne servent plus que par d'anciens chemins : à retirer. */
  async ouvrirFichier(fichier, liste, nom) {
    Panneaux.fermer("documents");
    return FenDoc.ouvrir({
      type: "doc",
      nom: nom || fichier.name,
      fichier,
      liste: liste?.filter(fichier => !/\.(odt|txt|md)$/i.test(fichier.nom)),
      dossier: this.dossier ? [...this.dossier] : null,
    });
  },
  /* échelle d'affichage (pixels écran par unité du document) */
  ajuste(w, h) {
    const scene = $("#docStage"),
      largeurDispo = scene.clientWidth - 40,
      hauteurDispo = scene.clientHeight - 110;
    return { page: Math.min(largeurDispo / w, hauteurDispo / h), largeur: largeurDispo / w };
  },
  /** Le zoom réel du document : la page entière, la largeur de l'écran, ou le zoom libre choisi. */
  zEffectif() {
    if (!this.nat) return 1;
    const ajustement = this.ajuste(this.nat.w, this.nat.h);
    if (this.mode === "largeur") return ajustement.largeur / ajustement.page;
    return this.mode === "page" ? 1 : this.z;
  },
  echelle() {
    const ajustement = this.ajuste(this.nat.w, this.nat.h);
    return ajustement.page * this.zEffectif();
  },
  /** Donne à l'élément (image ou page PDF) sa taille d'affichage selon le zoom. */
  poser(e) {
    const echelle = this.echelle();
    e.style.width = Math.round(this.nat.w * echelle) + "px";
    e.style.height = Math.round(this.nat.h * echelle) + "px";
    this.majGlisse();
  },
  /** Marque la zone d'affichage comme « à glisser » quand le document dépasse de l'écran. */
  majGlisse() {
    const scene = $("#docStage");
    requestAnimationFrame(() =>
      scene.classList.toggle(
        "glisse",
        scene.scrollHeight > scene.clientHeight + 2 || scene.scrollWidth > scene.clientWidth + 2
      )
    );
  },
  /** Dessine la page courante du PDF (nette selon l'écran) en gardant la position de défilement ; « haut » revient
   *  en haut de page. */
  async rendrePdf(haut) {
    if (!this.pdf) return;
    const scene = $("#docStage");
    const n = this.page;
    const page = await this.pdf.getPage(n);
    const vp0 = page.getViewport({ scale: 1 });
    this.nat = { w: vp0.width, h: vp0.height };
    const echelle = this.echelle(),
      largeurCanvas = Math.round(vp0.width * echelle),
      hauteurCanvas = Math.round(vp0.height * echelle);
    /* netteté : jusqu'à 2 pixels réels par pixel affiché, sans dépasser ~24 millions de pixels */
    const dpr = Math.max(
      0.5,
      Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2, Math.sqrt(24e6 / (largeurCanvas * hauteurCanvas)))
    );
    const vueRendu = page.getViewport({ scale: echelle * dpr });
    const toile = document.createElement("canvas");
    toile.width = Math.floor(vueRendu.width);
    toile.height = Math.floor(vueRendu.height);
    toile.style.width = largeurCanvas + "px";
    toile.style.height = hauteurCanvas + "px";
    this.rendu?.cancel?.();
    const rendu = (this.rendu = page.render({ canvasContext: toile.getContext("2d"), viewport: vueRendu }));
    try {
      await rendu.promise;
    } catch {
      return;
    }
    if (n !== this.page || !this.pdf) return;
    const ancien = scene.querySelector("canvas");
    const defilGauche = scene.scrollLeft,
      defilHaut = scene.scrollTop;
    if (ancien) ancien.replaceWith(toile);
    else {
      scene.innerHTML = "";
      scene.append(toile);
    }
    if (haut) scene.scrollTo(scene.scrollLeft, 0);
    else {
      scene.scrollLeft = defilGauche;
      scene.scrollTop = defilHaut;
    }
    this.majGlisse();
    this.barre();
  },
  /** Passe à une autre page du PDF (n pages en plus ou en moins). */
  aller(n) {
    if (!this.pdf) return;
    const nouvellePage = Math.min(Math.max(1, this.page + n), this.pdf.numPages);
    if (nouvellePage !== this.page) {
      this.page = nouvellePage;
      this.rendrePdf(true);
    }
  },
  /* change le zoom en gardant sous le pointeur (ou au centre) le même endroit du document */
  zoomer(mode, zoom, ancre) {
    const scene = $("#docStage"),
      e = scene.querySelector("canvas,img");
    if (!e || !this.nat) return;
    const ajustement = this.ajuste(this.nat.w, this.nat.h);
    if (mode === "libre") zoom = Math.min(Math.max(zoom, 0.3), 6);
    const rectElement = e.getBoundingClientRect(),
      rectScene = scene.getBoundingClientRect();
    const ancreX = ancre?.x ?? rectScene.left + rectScene.width / 2,
      ancreY = ancre?.y ?? rectScene.top + (rectScene.height - 90) / 2;
    const fractionX = (ancreX - rectElement.left) / rectElement.width,
      fractionY = (ancreY - rectElement.top) / rectElement.height;
    this.mode = mode;
    if (mode === "libre") this.z = zoom;
    else this.z = mode === "largeur" ? ajustement.largeur / ajustement.page : 1;
    this.poser(e); // agrandissement immédiat (un peu flou)…
    const rectApres = e.getBoundingClientRect();
    if (mode === "page") scene.scrollTo(0, 0);
    else if (mode === "largeur" && !ancre)
      scene.scrollTo(0, Math.max(0, scene.scrollTop + rectApres.top + fractionY * rectApres.height - ancreY));
    else {
      scene.scrollLeft += rectApres.left + fractionX * rectApres.width - ancreX;
      scene.scrollTop += rectApres.top + fractionY * rectApres.height - ancreY;
    }
    clearTimeout(this._net);
    if (this.pdf) this._net = setTimeout(() => this.rendrePdf(), 160); // …puis redessiné net
    this.retenirZoom();
    this.barre();
  },
  /** Un cran de zoom en plus ou en moins, autour du point de l'écran donné. */
  pas(sens, ancre) {
    const zoom = this.zEffectif();
    const n =
      sens > 0
        ? (ZOOMS.find(palier => palier > zoom * 1.02) ?? 6)
        : ([...ZOOMS].reverse().find(palier => palier < zoom / 1.02) ?? 0.3);
    this.zoomer(Math.abs(n - 1) < 0.001 ? "page" : "libre", n, ancre);
  },
  zoom() {
    this.zoomer(this.mode === "page" ? "largeur" : "page");
  },
  /** Retient le zoom de ce document (les 80 derniers), un instant après le dernier changement. */
  retenirZoom() {
    clearTimeout(this._memo);
    this._memo = setTimeout(() => {
      const memoire = { ...(Prefs.lire().docZoom || {}) };
      delete memoire[this.nom];
      if (this.mode !== "page") memoire[this.nom] = { mode: this.mode, zoom: +this.z.toFixed(3) };
      const cles = Object.keys(memoire);
      while (cles.length > 80) delete memoire[cles.shift()];
      Prefs.ecrire({ docZoom: memoire });
    }, 800);
  },
  /* glisser pour se déplacer dans un document agrandi · Ctrl + molette (ou pincement du pavé tactile) pour zoomer · double-clic : page entière ↔ largeur */
  brancherStage() {
    const scene = /** @type {ElementDePage & {_branche?: boolean}} */ ($("#docStage"));
    // une seule fois : la scène reste en place d'un document à l'autre, un second branchement doublerait les gestes
    if (scene._branche) return;
    scene._branche = true;
    // glisser : on retient où la souris a saisi le document et le défilement de départ (au doigt, le navigateur défile seul)
    let prise = null;
    scene.addEventListener("pointerdown", evenement => {
      if (
        evenement.button !== 0 ||
        evenement.pointerType === "touch" ||
        !scene.classList.contains("glisse") ||
        evenement.target.closest(".docMsg")
      )
        return;
      prise = {
        x: evenement.clientX,
        y: evenement.clientY,
        defilementGauche: scene.scrollLeft,
        defilementHaut: scene.scrollTop,
      };
      scene.setPointerCapture(evenement.pointerId);
    });
    scene.addEventListener("pointermove", evenement => {
      if (!prise) return;
      scene.scrollLeft = prise.defilementGauche - (evenement.clientX - prise.x);
      scene.scrollTop = prise.defilementHaut - (evenement.clientY - prise.y);
    });
    // relâcher ou perdre le pointeur : la prise est terminée
    const fin = () => (prise = null);
    scene.addEventListener("pointerup", fin);
    scene.addEventListener("pointercancel", fin);
    // double-clic : bascule entre page entière et pleine largeur (vers la largeur, le zoom se centre sur le point cliqué)
    scene.addEventListener("dblclick", evenement => {
      if (!scene.querySelector("canvas,img")) return;
      this.zoomer(
        this.mode === "page" ? "largeur" : "page",
        null,
        this.mode === "page" ? { x: evenement.clientX, y: evenement.clientY } : null
      );
    });
    // Ctrl + molette : zoom du document ; « passive: false » (plus bas) permet de bloquer le zoom de toute la page
    scene.addEventListener(
      "wheel",
      evenement => {
        if (!evenement.ctrlKey || !scene.querySelector("canvas,img")) return;
        evenement.preventDefault();
        const zoom =
          this.zEffectif() *
          Math.exp(
            -Math.max(-100, Math.min(100, evenement.deltaMode ? evenement.deltaY * 33 : evenement.deltaY)) * 0.0025
          );
        this.zoomer(Math.abs(zoom - 1) < 0.03 ? "page" : "libre", zoom, { x: evenement.clientX, y: evenement.clientY });
      },
      { passive: false }
    );
  },
  /** Ouvre le document précédent (n < 0) ou suivant (n > 0) du dossier. */
  voisin(n) {
    if (!this.liste?.length) return;
    const i = this.liste.findIndex(fichier => fichier.nom === this.nom);
    const suivant = this.liste[(i + n + this.liste.length) % this.liste.length];
    suivant.h.getFile().then(fichier => this.ouvrirFichier(fichier, this.liste, suivant.nom));
  },
  /** Ouvre ou ferme le menu des tailles de zoom proposées. */
  menuZoom() {
    // un second appel referme le menu s'il est déjà ouvert
    let menu = $(".zMenu");
    if (menu) return menu.remove();
    const zoom = this.zEffectif();
    menu = el(
      "div",
      { class: "zMenu" },
      html`${[0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4].map(
        palier =>
          html`<button data-zoom-palier="${palier}" class="${this.mode !== "largeur" && Math.abs(palier - zoom) < 0.01 ? "on" : ""}">${Math.round(palier * 100)} %</button>`
      )}`
    );
    // centrer le menu sous le bouton de pourcentage, sans sortir de la fenêtre à gauche
    $("#vueDocument").append(menu);
    const rectPct = $("#documentZoomPourcentage").getBoundingClientRect(),
      rectVisionneuse = $("#vueDocument").getBoundingClientRect();
    menu.style.left =
      Math.max(8, rectPct.left - rectVisionneuse.left + rectPct.width / 2 - menu.offsetWidth / 2) + "px";
    // choisir une taille : 100 % veut dire « page entière », les autres sont des tailles libres
    menu.querySelectorAll("[data-zoom-palier]").forEach(
      element =>
        (element.onclick = () => {
          const zoomChoisi = +element.dataset.zoomPalier;
          this.zoomer(zoomChoisi === 1 ? "page" : "libre", zoomChoisi);
          menu.remove();
        })
    );
    // un appui ailleurs referme le menu ; un appui dans le menu le laisse ouvert et garde l'écouteur, qui se retire
    // dès que le menu est fermé (par un choix, par le bouton de pourcentage ou par cet appui ailleurs)
    setTimeout(
      () =>
        document.addEventListener(
          "pointerdown",
          function fermerSiAilleurs(evenement) {
            if (menu.isConnected && evenement.target.closest(".zMenu,#documentZoomPourcentage")) return;
            menu.remove();
            document.removeEventListener("pointerdown", fermerSiAilleurs, true);
          },
          true
        ),
      0
    );
  },
  /* la barre d'un PDF : page précédente, « 3 / 12 », page suivante */
  pagesDeLaBarreHtml(pdf) {
    const precedente = html`<button id="documentPagePrecedente" ${this.page <= 1 ? html`disabled` : ""} title="Page précédente">${html.brut(svg("precedent"))}</button>`;
    const suivante = html`<button id="documentPageSuivante" ${this.page >= pdf.numPages ? html`disabled` : ""} title="Page suivante">${html.brut(svg("suivant"))}</button>`;
    return html`${precedente}<span class="documentPages">${this.page} / ${pdf.numPages}</span>${suivante}`;
  },
  /* la barre, une fois la taille d'origine connue : moins, curseur, plus, pourcentage, page entière, largeur */
  zoomDeLaBarreHtml(pourcentage) {
    return html`<span class="documentZoom"><button id="dvMoins" title="Réduire (touche moins)">${html.brut(svg("zoomMoins"))}</button>
        <input type="range" id="dvRange" min="30" max="500" step="5" value="${Math.min(500, Math.max(30, pourcentage))}" title="Taille du document">
        <button id="dvPlus" title="Agrandir (touche plus)">${html.brut(svg("zoomPlus"))}</button>
        <button id="documentZoomPourcentage" class="documentZoomBouton" title="Choisir une taille (100 % = page entière)">${pourcentage} %</button></span>
      <button id="dvPage" class="${this.mode === "page" ? "on" : ""}" title="Page entière (touche 0)">${html.brut(svg("pleinEcran"))} Page</button>
      <button id="dvLarg" class="${this.mode === "largeur" ? "on" : ""}" title="Toute la largeur de l'écran">${html.brut(svg("flecheDouble"))} Largeur</button>`;
  },
  /** Dessine la barre du document : titre, pages, zoom, boutons précédent et suivant, fermeture. */
  barre() {
    // construire la barre : titre, pages (PDF seulement), zoom, voisins, fermeture
    const barreDoc = $("#docBar");
    const pdf = this.pdf,
      // les boutons de taille n'apparaissent qu'une fois le document chargé (taille d'origine connue)
      chargee = !!this.nat;
    const zoom = this.zEffectif(),
      pourcentage = Math.round(zoom * 100);
    const plusieurs = this.liste?.length > 1;
    const lectureEnCouleur = html`<button id="documentOuvrirEnLecture"
      title="Afficher le texte de ce PDF dans Tableau › Lecture : syllabes en couleur, ponts, lettres muettes"
      >${html.brut(svg("abc", "iconeSvg iconeDansTexte"))}Lecture en couleur</button>`;
    barreDoc.innerHTML = html`${plusieurs ? html`<button id="dvPrec" title="Document précédent">${html.brut(svg("precedent"))}</button>` : ""}
      <span class="nm">${this.nom}</span>
      ${pdf ? this.pagesDeLaBarreHtml(pdf) : ""}
      ${chargee ? this.zoomDeLaBarreHtml(pourcentage) : ""}
      ${pdf && this.dossier ? lectureEnCouleur : ""}
      ${plusieurs ? html`<button id="dvSuiv" title="Document suivant">${html.brut(svg("suivant"))}</button>` : ""}
      <button id="documentFermer" title="Fermer le document">${html.brut(svg("fermer"))}</button>`;
    // brancher les boutons (certains n'existent pas selon le document : d'où « ?. »)
    $("#documentPagePrecedente")?.addEventListener("click", () => this.aller(-1));
    $("#documentPageSuivante")?.addEventListener("click", () => this.aller(1));
    $("#documentOuvrirEnLecture")?.addEventListener("click", () =>
      Docs.tableaux.lecture.ouvrirDoc(this.dossier, this.nom)
    );
    $("#dvPrec")?.addEventListener("click", () => this.voisin(-1));
    $("#dvSuiv")?.addEventListener("click", () => this.voisin(1));
    if (chargee) {
      $("#dvMoins").onclick = () => this.pas(-1);
      $("#dvPlus").onclick = () => this.pas(1);
      $("#dvPage").onclick = () => this.zoomer("page");
      $("#dvLarg").onclick = () => this.zoomer("largeur");
      $("#documentZoomPourcentage").onclick = () => this.menuZoom();
      // le curseur : posé sur 100 %, il revient à « page entière »
      const curseur = $("#dvRange");
      curseur.oninput = () => {
        const zoomCurseur = +curseur.value / 100;
        $("#documentZoomPourcentage").textContent = curseur.value + " %";
        this.zoomer(Math.abs(zoomCurseur - 1) < 0.001 ? "page" : "libre", zoomCurseur);
      };
      curseur.onchange = () => curseur.blur();
    }
    $("#documentFermer").onclick = () => montrerJournee();
  },
  /* après un changement de taille de l'écran : on garde le même mode */
  recadrer() {
    const e = $("#docStage")?.querySelector("canvas,img");
    if (!e || !this.nat) return this.barre();
    this.poser(e);
    if (this.pdf) this.rendrePdf();
    else this.barre();
  },
  /** Ferme le document : annule le dessin en cours, libère le PDF et vide la zone d'affichage. */
  fermerDoc() {
    clearTimeout(this._net);
    this.rendu?.cancel?.();
    this.pdf?.destroy?.();
    this.pdf = null;
    this.nat = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    $("#docStage").innerHTML = "";
    $(".zMenu")?.remove();
    document.body.classList.remove("focus");
  },
};
let _redim;
window.addEventListener("resize", () => {
  clearTimeout(_redim);
  _redim = setTimeout(() => {
    if (vue === "doc") Visionneuse.recadrer();
  }, 200);
});

declarerVue("doc", { quitter: () => Visionneuse.fermerDoc() });

Dossier.declarerSuite("documents", () => Docs.indexer());

/** Le nom d'un document ouvert en fenêtre ou présenté : son nom sans extension, ou le titre de consignes (avec leur
 *  activité). Rangé ici (avant : FenDoc.libelle, documents/fenetre-document.js),
 *  pour que la présentation n'emploie pas la fenêtre qui l'ouvre. @param {object} doc @returns {string} */
function libelleDocument(doc) {
  if (doc.type !== "consignes") return (doc.nom || "Document").replace(/\.[^.]+$/, "");
  return (doc.titre || "Consignes") + (doc.activite ? " · " + doc.activite : "");
}

/** Un fichier du dossier de la classe, d'après son chemin (« documents/journee/fiche.pdf ») : la visualisation, la fenêtre
 *  des documents et l'assistant ouvrent ainsi un document joint (dans journee/visualisation.js, Visu.fichier,
 *  autrefois). @param {string} chemin @returns {Promise<File>} (rejeté si le fichier n'existe pas) */
async function lireFichierClasse(chemin) {
  const parts = chemin.split("/"),
    nom = parts.pop();
  const dossierDocuments = await Store.sousDossier(parts, false);
  return (await dossierDocuments.getFileHandle(nom)).getFile();
}

export { EXT_IMG, EXT_PDF, Pdf, Docs, Visionneuse, libelleDocument, lireFichierClasse };
