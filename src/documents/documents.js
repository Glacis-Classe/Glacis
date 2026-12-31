/* Documents : le panneau « Documents » (dossier « documents » de la classe), le lecteur PDF (pdf.js) et la visionneuse.
   Couche : fonctions (documents/). Emploie documents/fenetre-document.js (FenDoc : ouvrir un fichier en fenêtre) et le
     socle (montrerJournee) ; les tableaux s'y inscrivent (Docs.declarerTableaux : Tableau.restaurer,
     Lecture pour ouvrir un texte à lire en couleur), documents/ n'important plus tableaux/ ; Docs s'écrit aussi dans
     documents-tuiles.js et Visionneuse dans visionneuse-lecteur.js (declarerPartie) ; le socle (norm ; la vue
     affichée redessinée : rendreVueActuelle). Employé par journee/, tableaux/, demarrage/ et accompagnement/ ;
     lireFichierClasse (un fichier du dossier par son chemin).
   Données : lit et écrit (import par copie) le sous-dossier « documents » du dossier de la classe, sur trois niveaux ;
     préférence « docZoom » (zoom retenu par document, écrite par visionneuse-lecteur.js) ; l'index des fichiers (Docs.index) est refait à chaque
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
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html, paquetDeLaPage } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { phraseDesNomsChanges, rangerSansRemplacer } from "../coeur/ranger-sans-remplacer.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { declarerVue, rendreVueActuelle, vue } from "../coeur/vues.js";
import { FenDoc } from "./fenetre-document.js";

/** Les extensions d'images que le panneau Documents montre et que la visionneuse ouvre. */
const EXT_IMG = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;
/** L'extension d'un PDF. */
const EXT_PDF = /\.pdf$/i;
/* un document Word : cité par le matériel d'une séance, il s'ouvre en fenêtre comme un PDF */
const EXT_WORD = /\.docx$/i;
/** Une entrée de l'index des documents : son nom, sa base de recherche, sa poignée et son chemin.
 *  @typedef {{nom: string, base: string, h: FichierDeLaClasse, chemin: string}} EntreeDocument */
/** Une entrée du dossier affiché : un fichier ou un sous-dossier, et son nom.
 *  @typedef {{nom: string, h: EntreeDeLaClasse}} EntreeDuDossier */
/** Ce que Tableau › Lecture offre aux documents (ouvrir un fichier du dossier ou un fichier libre).
 *  @typedef {{ouvrirDoc: (chemin: string[], nom: string) => unknown, ouvrirFichierLibre: (fichier: File) => unknown,
 *    ouvrirSource: (source: import("../tableaux/lecture.js").SourceDeLecture) => unknown}} LectureDesDocuments */
/** Ce que les tableaux inscrivent auprès des documents : la lecture, les extensions qu'elle lit et la reprise d'un tableau.
 *  @typedef {{lecture: ?LectureDesDocuments, extLecture: ?RegExp, restaurer: ?(donnees: object) => void}} TableauxInscrits */
/** Un document à ouvrir en fenêtre : un fichier (Blob, accès disque ou chemin dans le dossier de la classe) ou des consignes.
 *  @typedef {{type: string, nom?: string, titre?: string, fichier?: Blob|string, handle?: FichierDeLaClasse, chemin?: string,
 *    texte?: string, activite?: string, dossier?: ?string[], liste?: ?EntreeDuDossier[]}} DocumentEnFenetre */

/** Le lecteur PDF (pdf.js) : charger la bibliothèque à la première ouverture, ouvrir un PDF depuis son contenu. `Pdf.ouvrir(buffer)` rend le document pdf.js, `Pdf.fermer(pdf)` le referme. */
const Pdf = {
  /** Vrai quand pdf.js et son fil de travail sont prêts. */
  pret: false,
  /** Le chargement de pdf.js, tant qu'il est en cours. @type {?Promise<boolean>} */
  _charge: null,
  /* La bibliothèque pdf.js (4.10.38 depuis le 14 novembre 2026, 345 Ko) est rangée comme texte dans la page et n'est
     exécutée qu'à la première ouverture d'un PDF : le démarrage ne la paie pas. Depuis la version 4, c'est un module :
     il s'exécute après coup (promesse) et annonce « pdfjs:pret » par sa dernière ligne (build/construire.py). Le texte
     est ensuite retiré de la page pour ne pas garder deux copies en mémoire. */
  charger() {
    if (window.pdfjsLib) return Promise.resolve(true);
    if (!document.getElementById("bibliothequePdf")) return Promise.resolve(false); // page pas encore lue jusqu'au bout : rien n'est retenu, on réessaiera
    return (this._charge ||= new Promise(fin => {
      const src = document.getElementById("bibliothequePdf");
      if (!src) return fin(false);
      /** Termine le chargement de pdf.js : arrête la minuterie, retire la balise et rend le résultat (vrai si le
       *  lecteur est prêt). */
      const fini = /** @param {boolean} reussi */ reussi => {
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
      // l'adresse du fil vit autant que la page, sans revokeObjectURL : pdf.js relit ce fil à chaque PDF ouvert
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
  /** La dernière ouverture ou fermeture demandée. @type {Promise<unknown>} */
  _derniere: Promise.resolve(),
  /** Fait une ouverture ou une fermeture après les précédentes : tous les PDF se partagent un fil de travail, et pdf.js
   *  refuse d'en ouvrir un pendant qu'un autre se ferme.
   *  @template Resultat @param {() => Promise<Resultat>} faire @returns {Promise<Resultat>} */
  aSonTour(faire) {
    const tour = this._derniere.then(faire);
    this._derniere = tour.catch(() => {}); // la panne est dite à qui l'a demandé, pas au suivant
    return tour;
  },
  /** @param {ArrayBuffer} buffer */
  async ouvrir(buffer) {
    if (!(await this.init())) throw new Error("lecteur PDF absent");
    return await this.aSonTour(
      () => pdfjsLib.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise
    );
  },
  /** Ferme un PDF ouvert et rend sa mémoire. @param {{destroy: () => unknown}} pdf */
  fermer(pdf) {
    this.aSonTour(async () => pdf.destroy()).catch(erreur =>
      JournalErreurs.rattrapee(erreur, "documents : PDF mal fermé")
    );
  },
};
/* le panneau : les deux champs de fichier cachés, derrière « Importer » et « Ouvrir » */
const CHAMPS_DE_FICHIER = html`<input type="file" id="documentsImporterFichiers" class="hidden" multiple
  accept=".pdf,image/*,.docx,.odt,.txt"><input type="file" id="documentsOuvrirFichier" class="hidden"
  accept=".pdf,image/*,.docx,.odt,.txt">`;
/* le panneau : la phrase d'un dossier vide */
const DOSSIER_VIDE = html`<span class="small">Ce dossier est vide. Importez des fichiers, ou déposez-les dans le dossier « documents » de \
« Glacis ».</span>`;
/** Les membres du panneau Documents ; ceux que les tuiles ajoutent par declarerPartie y sont déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, chemin: string[], urls: string[], corps: ?HTMLElement,
 *    tableaux: TableauxInscrits, declarerTableaux: (ajouts: Partial<TableauxInscrits>) => void, index: EntreeDocument[],
 *    indexer: () => Promise<EntreeDocument[]>, dossierCourant: () => Promise<DossierDeLaClasse>, ouvrirPanneau: () => void,
 *    liberer: () => void, rendre: () => Promise<void>, brancher: (conteneur: HTMLElement) => void}
 *    & import("./documents-tuiles.js").MembresDesTuiles} MembresDeDocs */

/** Le panneau « Documents » : parcourir le dossier « documents » de la classe (sous-dossiers, images, PDF, textes,
 *  tableaux), importer des fichiers, indexer les PDF et images pour le « Matériel » des séances. */
const Docs = /** @type {MembresDeDocs & ThisType<MembresDeDocs>} */ ({
  /** Une partie de l'objet écrite dans un autre module (documents-tuiles.js) : elle ajoute ses membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`Docs.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  /** Les noms des sous-dossiers ouverts, du premier au dernier. @type {string[]} */
  chemin: [],
  /** Les adresses temporaires des vignettes affichées. @type {string[]} */
  urls: [],
  /** Le conteneur du panneau, une fois ouvert. @type {?HTMLElement} */
  corps: null,
  /* ce qui ouvre un texte à lire en couleur (Tableau › Lecture : lecture, les extensions qu'elle lit : extLecture) et un
     tableau enregistré (restaurer) : les tableaux s'y inscrivent (declarerTableaux) pour que documents/ n'importe
     pas tableaux/ */
  /** @type {TableauxInscrits} */
  tableaux: { lecture: null, extLecture: null, restaurer: null },
  /** Inscription des tableaux : Tableau › Lecture et la reprise d'un tableau enregistré (tableaux/lecture.js,
   *  tableaux/tableaux.js, au chargement). @param {Partial<TableauxInscrits>} ajouts */
  declarerTableaux(ajouts) {
    Object.assign(this.tableaux, ajouts);
  },
  /* documents liés aux séances (colonne « Matériel ») : les PDF, documents Word et images de documents/, sur 3 niveaux */
  /** @type {EntreeDocument[]} */
  index: [],
  /** Dresse la liste des PDF, documents Word et images du dossier « documents » (3 niveaux au plus), pour les documents liés aux
   *  séances. */
  async indexer() {
    if (!Store.dir) return (this.index = []);
    /** @type {EntreeDocument[]} */
    const out = [];
    /** Parcourt un dossier : range les PDF et images, et descend dans les sous-dossiers (jusqu'au niveau 3). */
    const parcourir =
      /** @param {DossierDeLaClasse} dir @param {string} chemin @param {number} prof @returns {Promise<void>} */ async (
        dir,
        chemin,
        prof
      ) => {
        for await (const [nom, poignee] of dir.entries()) {
          if (nom.startsWith(".")) continue;
          if (poignee.kind === "file" && (EXT_PDF.test(nom) || EXT_IMG.test(nom) || EXT_WORD.test(nom)))
            out.push({ nom, base: texteDeRecherche(nom.replace(/\.[^.]+$/, "")), h: poignee, chemin: chemin + nom });
          else if (poignee.kind === "directory" && prof < 3) await parcourir(poignee, chemin + nom + "/", prof + 1);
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
    Panneaux.basculer("documents", { titre: "Documents", icone: "dossier", largeur: 62, h: 32 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
  },
  liberer() {
    this.urls.forEach((/** @type {string} */ adresse) => URL.revokeObjectURL(adresse));
    this.urls = [];
  },
  /** Dessine le dossier courant : fil d'Ariane, boutons d'import, tuiles et vignettes. */
  async rendre() {
    const conteneur = this.corps;
    if (!conteneur || !conteneur.isConnected) return;
    // rendre au navigateur les adresses temporaires des images de l'affichage précédent
    this.liberer();
    // les boutons d'ouverture et d'import, communs aux deux cas (dossier connecté ou non)
    const actions = html`<div class="documentsActions">
        ${Store.dir && !Store.dir.lectureSeule ? html`<button class="btn actionPrincipale" id="documentsImporter">${svg("dossier")} Importer des fichiers ici…</button>` : ""}
        <button class="btn" id="documentsOuvrirSansImporter">${svg("fichier")} Ouvrir un fichier sans l'importer…</button>
        <span class="small">PDF, images, et textes à lire en couleur (Word, LibreOffice)</span></div>
      ${CHAMPS_DE_FICHIER}`;
    // sans dossier connecté : un message et le bouton des Réglages, mais on peut quand même ouvrir un fichier
    if (!Store.dir) {
      const explication = html`<p class="small">Le dossier « ${DOSSIER_NOM} » n'est pas connecté : connectez-le dans Réglages pour retrouver vos documents ici.</p>`;
      const reglages = html`<div class="documentsActions"><button class="btn actionPrincipale" id="documentsOuvrirReglages">${svg("rouage")} Ouvrir les Réglages</button></div>`;
      conteneur.innerHTML = html`${explication}${reglages}${actions}`;
      this.brancher(conteneur);
      elementExige("#documentsOuvrirReglages", conteneur).onclick = () => Crochets.annoncer("reglages:ouvrir");
      return;
    }
    // le dossier courant : fil d'Ariane (chemin cliquable), tuiles, puis boutons
    const etape = /** @param {string} nomDossier @param {number} i */ (nomDossier, i) =>
      html`› <button data-rang-dossier="${i}">${nomDossier}</button>`;
    const crumbs = html`<div class="cheminDossiers"><button data-rang-dossier="-1">${svg("dossier")} documents</button>${this.chemin.map(etape)}</div>`;
    const items = await this.lireDossier();
    conteneur.innerHTML = html`${crumbs}<div class="documentsVignettes" id="documentsListe">${items.length ? "" : DOSSIER_VIDE}</div>${actions}`;
    const liste = /** @type {ElementDePage} */ ($("#documentsListe", conteneur));
    /** @type {Array<{entree: EntreeDuDossier, tuile: HTMLElement}>} */
    const vignettesPdf = [];
    // chaque tuile s'affiche tout de suite ; une image reçoit sa vignette dès que son fichier est lu, un PDF est mis de côté
    for (const entree of items) {
      const tuile = this.tuile(entree, items);
      const dossier = entree.h.kind === "directory";
      liste.append(tuile);
      if (!dossier && EXT_IMG.test(entree.nom)) {
        /** @type {FichierDeLaClasse} */ (entree.h)
          .getFile()
          .then(
            /** @param {File} fichier */ fichier => {
              const adresse = URL.createObjectURL(fichier);
              this.urls.push(adresse);
              elementExige(".vignetteImage", tuile).innerHTML = html`<img src="${adresse}" alt="">`;
            }
          )
          .catch(() => {});
      }
      if (!dossier && EXT_PDF.test(entree.nom)) vignettesPdf.push({ entree: entree, tuile: tuile });
    }
    // les vignettes PDF en dernier, une à une : la liste est déjà utilisable pendant qu'elles se dessinent
    this.brancher(conteneur);
    await this.vignettesPdf(vignettesPdf);
  },
  /** Branche les boutons du panneau : fil d'Ariane, import de fichiers, ouverture d'un fichier sans l'importer. */
  /** @param {HTMLElement} conteneur */
  brancher(conteneur) {
    // fil d'Ariane : un clic coupe le chemin à ce niveau et redessine
    conteneur.querySelectorAll("[data-rang-dossier]").forEach(
      /** @param {HTMLElement} element */ element =>
        (element.onclick = () => {
          this.chemin = this.chemin.slice(0, +(element.dataset.rangDossier ?? 0) + 1);
          this.rendre();
        })
    );
    // le bouton d'import n'existe que si le dossier est connecté ; les deux boutons ouvrent le sélecteur de fichiers caché
    $("#documentsImporter", conteneur)?.addEventListener("click", () =>
      elementExige("#documentsImporterFichiers", conteneur).click()
    );
    elementExige("#documentsOuvrirSansImporter", conteneur).onclick = () =>
      elementExige("#documentsOuvrirFichier", conteneur).click();
    // ouvrir sans importer : le fichier ne vient pas du dossier de la classe, la visionneuse ne sait pas où il est (pas de « Lecture en couleur »)
    elementExige("#documentsOuvrirFichier", conteneur).onchange = /** @param {Event} evenement */ evenement => {
      const fichier = /** @type {HTMLInputElement} */ (evenement.target).files?.[0];
      if (!fichier) return;
      Visionneuse.dossier = null;
      if (/\.(odt|txt|md)$/i.test(fichier.name)) {
        Panneaux.fermer("documents");
        Docs.tableaux.lecture?.ouvrirFichierLibre(fichier);
        Docs.tableaux.lecture?.ouvrirSource({ type: "fichier", nom: fichier.name });
      } else Visionneuse.ouvrirFichier(fichier, null, fichier.name);
    };
    // importer : copier chaque fichier choisi dans le dossier courant (sans en remplacer un), puis redessiner pour le montrer
    elementExige("#documentsImporterFichiers", conteneur).onchange = async (
      /** @param {Event} evenement */ evenement
    ) => {
      const fichiers = [.../** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)];
      if (!fichiers.length) return;
      try {
        const dossierOuvert = await this.dossierCourant();
        /** @type {import("../coeur/ranger-sans-remplacer.js").FichierRange[]} */
        const ranges = [];
        for (const fichier of fichiers) ranges.push(await rangerSansRemplacer(dossierOuvert, fichier));
        const nomsChanges = phraseDesNomsChanges(ranges),
          compte = `${fichiers.length} fichier${fichiers.length > 1 ? "s importés" : " importé"} dans « ${["documents", ...this.chemin].join("/")} ».`;
        toast(compte);
        if (nomsChanges) toast(nomsChanges, "warn", 9000);
      } catch (e) {
        toast("Import impossible : " + /** @type {Error} */ (e).message, "warn");
      }
      this.rendre();
    };
  },
});

/** Les membres de la visionneuse ; ceux que le lecteur ajoute par declarerPartie y sont déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, retablir: (etat: EtatDe<MembresDeVisionneuse>) => void, pdf: ?DocumentPdf,
 *    page: number, mode: string, facteurZoom: number, url: ?string, nom: string, liste: ?EntreeDuDossier[], rendu: ?RenduPdf,
 *    nat: ?{w: number, h: number}, dossier?: ?string[], _net?: ReturnType<typeof setTimeout>,
 *    _memo?: ReturnType<typeof setTimeout>,
 *    ouvrirFichier: (fichier: File, liste: ?EntreeDuDossier[], nom: string) => Promise<void>}
 *    & import("./visionneuse-lecteur.js").MembresDuLecteur} MembresDeVisionneuse */

/** La visionneuse de PDF et d'images : ouvrir un fichier (en fenêtre), page, zoom, pas à pas. Gardée surtout pour ses réglages et ses raccourcis ; l'écran #vDoc est à retirer. */
const Visionneuse = /** @type {MembresDeVisionneuse & ThisType<MembresDeVisionneuse>} */ ({
  /** Une partie de l'objet écrite dans un autre module (visionneuse-lecteur.js) : elle ajoute ses membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`Visionneuse.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {EtatDe<MembresDeVisionneuse>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  pdf: null,
  page: 1,
  mode: "page",
  facteurZoom: 1,
  url: null,
  nom: "",
  liste: null,
  rendu: null,
  nat: null,
  /* zoom : « page » (page entière), « largeur » (toute la largeur) ou « libre » (z = 1 → page entière, 2 → deux fois plus grand) */
  /* PDF, images et Word s'ouvrent en fenêtre (FenDoc, coeur/fenetres.js, depuis la 4.6) ; jusqu'au 13 novembre 2026,
     ce comportement était posé par-dessus depuis coeur/fenetres.js (couche que la garde ne voyait pas). L'écran #vDoc
     et le reste de la Visionneuse ne servent plus que par d'anciens chemins : à retirer. */
  /** @param {File} fichier @param {?EntreeDuDossier[]} liste @param {string} nom @returns {Promise<void>} */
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
});
/** @type {ReturnType<typeof setTimeout>|undefined} */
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
 *  pour que la présentation n'emploie pas la fenêtre qui l'ouvre. @param {DocumentEnFenetre} doc @returns {string} */
function libelleDocument(doc) {
  if (doc.type !== "consignes") return (doc.nom || "Document").replace(/\.[^.]+$/, "");
  return (doc.titre || "Consignes") + (doc.activite ? " · " + doc.activite : "");
}

/** Un fichier du dossier de la classe, d'après son chemin (« documents/journee/fiche.pdf ») : la visualisation, la fenêtre
 *  des documents et l'assistant ouvrent ainsi un document joint (dans journee/visualisation.js, Visu.fichier,
 *  autrefois). @param {string} chemin @returns {Promise<File>} (rejeté si le fichier n'existe pas) */
async function lireFichierClasse(chemin) {
  const parts = chemin.split("/"),
    nom = /** @type {string} */ (parts.pop());
  const dossierDocuments = await Store.sousDossier(parts, false);
  return (await dossierDocuments.getFileHandle(nom)).getFile();
}

export { EXT_IMG, EXT_PDF, Pdf, Docs, Visionneuse, libelleDocument, lireFichierClasse };
