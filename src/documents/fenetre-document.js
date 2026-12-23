/* Document en fenêtre : un PDF (toutes les pages), un Word, une image ou des consignes, dans une fenêtre déplaçable.
   Couche : fonctions (documents/). Emploie documents.js (libelleDocument, Pdf, lireFichierClasse), presentation.js
     (Presentation), consignes.js (étapes et pictogrammes des consignes), word-html.js (docxHtml), tableaux/lecture.js
     (Lecture : « Lire en couleur ») et le socle (Panneaux, Cadence). N'emploie pas journee/.
   Données : aucune qui lui soit propre : lit le fichier qu'on lui donne (document de la visualisation, du dossier
     « documents », consignes d'une activité) ; rien n'est écrit.
   Accroches : Cadence.chaque(10, …) et les événements « visibilitychange », « focus », « pageshow » appellent
     FenDoc.verifierTout (pages PDF redevenues transparentes) ; écoute « taille » et « fermeture » de chaque fenêtre ;
     demarrage/telecommande.js appelle FenDoc.touche (Page suivante / précédente, F5) ; journee/visualisation.js,
     journee/widgets-culture.js et documents.js appellent FenDoc.ouvrir.
   Pourquoi ainsi : un PDF garde l'emplacement de toutes ses pages mais ne dessine les pixels qu'autour de la partie
     visible, un seul rendu à la fois, annulable au zoom (jeton de la fenêtre) ; une page déjà dessinée mais redevenue
     transparente est redessinée ; les pages sont dessinées en mémoire ordinaire et non par la carte graphique
     (relue par ce contrôle, une toile de la carte graphique est recopiée par Chrome et la page clignote).
   Boucle admise avec documents.js et presentation.js : voir documents.js. */
import { Cadence } from "../coeur/cadence.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { etapesConsigne, pictoConsigne } from "./consignes.js";
import { Docs, libelleDocument, lireFichierClasse } from "./documents.js";
import { Presentation } from "./presentation.js";

/* une bulle par bouton de la barre du bas ; un bouton absent (document sans pages, sans liste…) n'a pas de bulle */
const BULLES_DOCUMENT = [
  { sur: '[data-commande-document="prec"]', texte: "Le document précédent de la liste." },
  { sur: '[data-commande-document="pres"]', texte: "Présenter : une page par écran, en plein écran (F5)." },
  { sur: '[data-commande-document="pp"]', texte: "La page précédente." },
  { sur: '[data-commande-document="ps"]', texte: "La page suivante." },
  { sur: '[data-commande-document="moins"]', texte: "Réduit la taille du document." },
  { sur: '[data-commande-document="z0"]', texte: "Revient à la taille d'origine : toute la largeur de la fenêtre." },
  { sur: '[data-commande-document="plus"]', texte: "Agrandit le document." },
  {
    sur: '[data-commande-document="grand"]',
    texte: "Plein cadre : la fenêtre occupe tout l'écran ; un deuxième clic la remet en place.",
  },
  {
    sur: '[data-commande-document="lec"]',
    texte: "Affiche le texte dans Tableau › Lecture : syllabes en couleur, ponts, lettres muettes, fluence.",
  },
  { sur: '[data-commande-document="suiv"]', texte: "Le document suivant de la liste." },
];
/* les infobulles des boutons les plus bavards de la barre */
const PRESENTER = "Présenter : une page par écran, en plein écran (F5)",
  PLEIN_CADRE = "Plein cadre : la fenêtre occupe tout l'écran (un 2e clic la remet en place)",
  AU_TABLEAU = "Afficher le texte dans Tableau › Lecture : syllabes en couleur, ponts, lettres muettes, fluence";
/** @typedef {import("./documents.js").DocumentEnFenetre} DocumentEnFenetre */
/** @typedef {import("./documents.js").EntreeDuDossier} EntreeDuDossier */
/** Une fenêtre de document ouverte : ce qu'elle affiche (`d`), son zoom (`z`), son PDF et les mémos de rendu.
 *  @typedef {{documentOuvert: DocumentEnFenetre, zoom: number, pdf: ?DocumentPdf, panneau: HTMLElement, id: string, jeton?: ?object,
 *    renduPdf?: ?RenduPdf, urls?: string[], nb?: number, page?: number, wordH?: string, wordSauts?: boolean,
 *    verifierPages?: () => boolean}} FenetreDocument */
/** Les documents en fenêtre : PDF (pages dessinées au fil du défilement), Word, image, consignes ; zoom, pages,
 *  présentation, « Lire en couleur ». `FenDoc.ouvrir(d)` ouvre ou ramène la fenêtre du document `d`. Le rendu du PDF, du Word
 *  et de l'image s'écrit dans fenetre-document-rendu.js.
 *  Les membres que fenetre-document-rendu.js ajoute par declarerPartie y sont déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, fenetres: Object<string, FenetreDocument>,
 *    devant: () => FenetreDocument | null, touche: (evenement: KeyboardEvent) => boolean,
 *    cle: (doc: DocumentEnFenetre) => string, libelle: (doc: DocumentEnFenetre) => string,
 *    ouvrir: (doc: DocumentEnFenetre) => Promise<void>, zone: (fenetre: FenetreDocument) => ?HTMLElement,
 *    lireFichier: (doc: DocumentEnFenetre) => Promise<Blob>,
 *    rendre: (fenetre: FenetreDocument, retaille?: boolean) => Promise<unknown>,
 *    rendreConsignes: (fenetre: FenetreDocument, zone: HTMLElement) => void, verifierTout: () => number,
 *    nombreDePages: (fenetre: FenetreDocument) => number, majPage: (fenetre: FenetreDocument) => void,
 *    allerPage: (fenetre: FenetreDocument, sens: number) => void, paginerWord: (fenetre: FenetreDocument) => void,
 *    zoomer: (fenetre: FenetreDocument, k: number) => void, barre: (fenetre: FenetreDocument) => void,
 *    versLecture: (fenetre: FenetreDocument) => Promise<unknown>,
 *    voisin: (fenetre: FenetreDocument, sens: number) => Promise<void>}
 *    & import("./fenetre-document-rendu.js").MembresDuRendu} MembresDeFenDoc */

/** Les documents en fenêtre (voir ci-dessus). */
const FenDoc = /** @type {MembresDeFenDoc & ThisType<MembresDeFenDoc>} */ ({
  /** Une partie de l'objet écrite dans un autre module (fenetre-document-rendu.js) : elle ajoute ses membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`FenDoc.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  /** Les fenêtres ouvertes, par identifiant de document. @type {Object<string, FenetreDocument>} */
  fenetres: {},
  /** La fenêtre de document au premier plan (un PDF ou un document paginé), ou null. @returns {FenetreDocument | null} */
  devant() {
    const devant = [...document.querySelectorAll(".panel[id]:not(.reduit):not(.enReduction)")]
      .filter(panneau => panneau.getClientRects().length)
      .sort((premier, second) => +second.style.zIndex - +premier.style.zIndex)[0];
    return (
      Object.values(this.fenetres).find(fenetre => fenetre.panneau === devant && (fenetre.pdf || fenetre.nb)) || null
    );
  },
  /* télécommande : Page suivante / précédente tourne la page ; F5 lance la présentation */
  /** @param {KeyboardEvent} evenement */
  touche(evenement) {
    const fenetre = this.devant();
    if (!fenetre) return false;
    if (evenement.key === "F5") {
      if (fenetre.pdf) Presentation.ouvrir(fenetre);
      return true;
    }
    this.allerPage(fenetre, evenement.key === "PageDown" ? 1 : -1);
    return true;
  },
  /** Un identifiant court et stable pour un document, calculé d'après son chemin, son nom et son type. */
  /** @param {DocumentEnFenetre} doc */
  cle(doc) {
    let h = 0;
    for (const caractere of (doc.chemin || "") + "|" + (doc.nom || doc.titre || "") + "|" + (doc.type || ""))
      h = (h * 31 + caractere.charCodeAt(0)) | 0;
    return "doc-" + (h >>> 0).toString(36);
  },
  /** @param {DocumentEnFenetre} doc */
  libelle(doc) {
    return libelleDocument(doc);
  },
  /* d : {type:"doc"|"consignes", nom, fichier (Blob) ou chemin (dossier de la classe), texte (consignes), activite, dossier (documents/…), liste} */
  /** @param {DocumentEnFenetre} doc */
  async ouvrir(doc) {
    const id = this.cle(doc);
    const dejaOuvert = panneauOuvert(id);
    if (dejaOuvert) {
      Panneaux.ouvrir(id, {}, () => {});
      Panneaux.devant(dejaOuvert);
      return;
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
      largeurRem = innerWidth / rem,
      hauteurRem = innerHeight / rem;
    const cons = doc.type === "consignes",
      largeurFenetre = Math.min(cons ? 52 : 50, largeurRem - 12),
      h = Math.min(cons ? 42 : 46, hauteurRem - 6);
    const nomIcone = cons ? "note" : "fichier";
    const memo = Panneaux.memoire().doc,
      n = document.querySelectorAll(".panel[id^=panneau-doc-]").length;
    /* rangée à droite, près de la barre (la carte « En ce moment » reste visible) ; les suivantes un peu décalées */
    const x = Math.max(8, (largeurRem - 7.6 - largeurFenetre - n * 1.6) * rem),
      y = Math.min((5.4 + n * 1.6) * rem, Math.max(8, innerHeight - h * rem - 8));
    const panneau = Panneaux.ouvrir(
      id,
      { titre: this.libelle(doc), icone: nomIcone, largeur: largeurFenetre, h, x, y },
      conteneur => {
        conteneur.classList.add("fenetreDocumentCorps");
        conteneur.innerHTML = html`<div class="fenetreDocumentZone"><div class="documentMessage">Ouverture…</div></div><div class="fenetreDocumentBarre"></div>`;
      }
    );
    if (!panneau) return;
    /* le « ? » dit à quoi sert chaque bouton de la barre du bas (charte § 14, article 7) */
    Panneaux.aide(panneau, BULLES_DOCUMENT);
    if (memo && !cons && !n) {
      const w = Math.min(memo.w, innerWidth - 20),
        hauteurMemo = Math.min(memo.h, innerHeight - 20);
      Object.assign(panneau.style, {
        width: w + "px",
        height: hauteurMemo + "px",
        left: Math.min(Math.max(memo.x, 0), innerWidth - 120) + "px",
        top: Math.min(Math.max(memo.y, 0), innerHeight - 60) + "px",
      });
    }
    /** @type {FenetreDocument} */
    const fenetre = (this.fenetres[id] = { documentOuvert: doc, zoom: 1, pdf: null, panneau, id });
    let minuterie = 0;
    panneau.addEventListener("taille", () => {
      clearTimeout(minuterie);
      minuterie = setTimeout(() => this.rendre(fenetre, true), 180);
    });
    panneau.addEventListener("fermeture", () => {
      fenetre.jeton = null;
      fenetre.renduPdf?.cancel();
      fenetre.pdf?.destroy?.();
      this.libererLesImages(fenetre);
      delete this.fenetres[id];
    });
    await this.rendre(fenetre);
  },
  /** @param {FenetreDocument} fenetre */
  zone(fenetre) {
    return $(".fenetreDocumentZone", fenetre.panneau);
  },
  /** Le fichier d'un document : son contenu s'il est déjà là, sinon son accès disque, sinon son chemin dans le
   *  dossier de la classe. */
  /** @param {DocumentEnFenetre} doc */
  async lireFichier(doc) {
    if (doc.fichier instanceof Blob) return doc.fichier;
    if (doc.handle) return doc.handle.getFile();
    return lireFichierClasse(/** @type {string} */ (doc.chemin));
  },
  /** Dessine le document dans sa fenêtre selon son type : consignes, PDF, Word ou image ; « retaille » : la fenêtre
   *  a changé de taille. */
  /** @param {FenetreDocument} fenetre @param {boolean} [retaille] */
  async rendre(fenetre, retaille) {
    const doc = fenetre.documentOuvert,
      zone = this.zone(fenetre);
    if (!zone?.isConnected) return;
    this.barre(fenetre);
    if (doc.type === "consignes") return this.rendreConsignes(fenetre, zone);
    try {
      const nom = doc.nom || "";
      if (/\.pdf$/i.test(nom) || /** @type {Blob|undefined} */ (doc.fichier)?.type === "application/pdf")
        return await this.rendrePdf(fenetre, retaille);
      if (/\.docx$/i.test(nom)) return await this.rendreWord(fenetre, zone, retaille);
      if (/\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(nom)) return await this.rendreImage(fenetre, zone, nom);
      zone.innerHTML = html`<div class="documentMessage">Ce type de fichier ne peut pas être affiché ici.</div>`;
    } catch (e) {
      const deplace = doc.chemin ? " Il a peut-être été déplacé du dossier de la classe." : "";
      zone.innerHTML = html`<div class="documentMessage">Document introuvable ou illisible (${doc.nom || ""}).${deplace}</div>`;
    }
  },
  /* des consignes : une étape par ligne, chacune avec son pictogramme */
  /** @param {FenetreDocument} fenetre @param {HTMLElement} zone */
  rendreConsignes(fenetre, zone) {
    const etapes = etapesConsigne(fenetre.documentOuvert.texte || "");
    const etape = /** @param {string} texteDeLEtape */ texteDeLEtape =>
      html`<li><span class="pictoEtapeAutonomie">${svg(pictoConsigne(texteDeLEtape))}</span><span>${texteDeLEtape}</span></li>`;
    const lignes = etapes.length ? etapes.map(etape) : html`<li class="vide">Pas de consigne écrite.</li>`;
    zone.innerHTML = html`<div class="fenetreDocumentConsigne" style="--vz:${fenetre.zoom}"><ol class="etapesAutonomie">${lignes}</ol></div>`;
  },
  /* toutes les fenêtres PDF : contrôle des pages visibles */
  verifierTout() {
    let n = 0;
    for (const fenetre of Object.values(this.fenetres)) if (fenetre.verifierPages?.()) n++;
    return n;
  },
  /* pages : les dessins d'un PDF ou les feuilles d'un Word (data-page-document) */
  /** @param {FenetreDocument} fenetre */
  nombreDePages(fenetre) {
    return fenetre.pdf?.numPages || fenetre.nb || 0;
  },
  /** Met à jour « page / total » d'après la partie visible. */
  /** @param {FenetreDocument} fenetre */
  majPage(fenetre) {
    const box = $(".fenetreDocumentPdf, .fenetreDocumentWord", fenetre.panneau),
      indicateur = $(".fenetreDocumentPage", fenetre.panneau),
      nombre = this.nombreDePages(fenetre);
    if (!box?.clientHeight || !indicateur || !nombre) return;
    const mid = box.scrollTop + box.clientHeight / 3;
    let n = 1;
    box.querySelectorAll("[data-page-document]").forEach(
      /** @param {HTMLElement} bouton */ bouton => {
        if (bouton.offsetTop <= mid) n = +(bouton.dataset.pageDocument ?? 1);
      }
    );
    fenetre.page = n;
    indicateur.textContent = `${n} / ${nombre}`;
  },
  /** Fait défiler jusqu'à la page suivante (sens > 0) ou précédente. */
  /** @param {FenetreDocument} fenetre @param {number} sens */
  allerPage(fenetre, sens) {
    const box = $(".fenetreDocumentPdf, .fenetreDocumentWord", fenetre.panneau);
    if (!box) return;
    const toilePage = box.querySelector(
      `[data-page-document="${Math.max(1, Math.min(this.nombreDePages(fenetre), (fenetre.page || 1) + sens))}"]`
    );
    if (toilePage) box.scrollTo({ top: toilePage.offsetTop - 16, behavior: "smooth" });
  },
  /* Word : une feuille par page. Avec les sauts notés par Word (ou forcés), on les suit ; sinon on remplit
     des feuilles au format A4 à la largeur affichée (un paragraphe ou un tableau n'est jamais coupé). */
  /** @param {FenetreDocument} fenetre */
  paginerWord(fenetre) {
    const zone = this.zone(fenetre),
      src = $(".fenetreDocumentWord .visualisationWord", /** @type {HTMLElement} */ (zone));
    if (!src) return;
    const blocs = [...src.children],
      /** @type {HTMLElement[]} */
      feuilles = [],
      /** Crée une nouvelle feuille de page Word et l'ajoute à la liste. */
      neuve = () => {
        const feuille = el("div", { class: "visualisationWord visualisationPage", style: `--vz:${fenetre.zoom}` });
        feuilles.push(feuille);
        return feuille;
      };
    let courant = neuve();
    fenetre.wordSauts = !!src.querySelector(".sautDePageWord");
    if (fenetre.wordSauts) {
      for (const bloc of blocs) {
        const sauts = [...bloc.querySelectorAll(".sautDePageWord")].map(saut => saut.dataset.typeSaut);
        if (sauts.some(type => type !== "force") && courant.childElementCount) courant = neuve();
        courant.append(bloc);
        if (sauts.includes("force")) courant = neuve();
      }
    } else if (src.clientWidth) {
      const styleSource = getComputedStyle(src),
        hauteurPage =
          (src.clientWidth * 297) / 210 - parseFloat(styleSource.paddingTop) - parseFloat(styleSource.paddingBottom);
      const hautSource = src.getBoundingClientRect().top,
        position = blocs.map(bloc => {
          const rect = bloc.getBoundingClientRect();
          return [rect.top - hautSource, rect.bottom - hautSource];
        });
      let debut = position[0]?.[0] ?? 0;
      blocs.forEach((bloc, i) => {
        if (courant.childElementCount && position[i][1] - debut > hauteurPage) {
          courant = neuve();
          debut = position[i][0];
        }
        courant.append(bloc);
      });
    } else blocs.forEach(bloc => courant.append(bloc));
    const feuillesGardees = feuilles.filter((feuille, i) => feuille.childElementCount || i === 0);
    feuillesGardees.forEach((feuille, i) => {
      feuille.dataset.pageDocument = String(i + 1);
      feuille.setAttribute("aria-label", `Page ${i + 1} sur ${feuillesGardees.length}`);
    });
    src.replaceWith(...feuillesGardees);
    fenetre.nb = feuillesGardees.length;
    fenetre.page = Math.min(fenetre.page || 1, fenetre.nb);
  },
  /* plus grand (k > 0), plus petit (k < 0), ou taille d'origine (k = 0), entre 40 % et 400 % */
  /** @param {FenetreDocument} fenetre @param {number} k */
  zoomer(fenetre, k) {
    const facteur = k > 0 ? 1.25 : 0.8;
    fenetre.zoom = k === 0 ? 1 : Math.max(0.4, Math.min(4, fenetre.zoom * facteur));
    this.rendre(fenetre, true);
  },
  /* petite barre de verre en bas de la fenêtre : pages, taille, plein cadre, lecture en couleur, documents voisins */
  /** @param {FenetreDocument} fenetre */
  barre(fenetre) {
    const barre = $(".fenetreDocumentBarre", fenetre.panneau);
    if (!barre) return;
    const doc = fenetre.documentOuvert,
      pdf = fenetre.pdf,
      liste = /** @type {number} */ (doc.liste?.length) > 1,
      nombre = this.nombreDePages(fenetre);
    // un bouton de la barre : son pictogramme, puis son libellé s'il en a un
    const bouton =
      /** @param {MorceauHtml} attr @param {string} icone @param {string} tit @param {string} [libelle] */ (
        attr,
        icone,
        tit,
        libelle = ""
      ) =>
        html`<button ${attr} title="${tit}" aria-label="${tit}">${svg(icone)}${libelle && html`<span>${libelle}</span>`}</button>`;
    // les groupes de boutons : présenter, pages, taille, plein cadre, au tableau
    const separation = html`<span class="fenetreDocumentSeparateur"></span>`;
    const presenter = bouton(
      html`data-commande-document="pres" class="fenetreDocumentPresenter"`,
      "presenter",
      PRESENTER,
      "Présenter"
    );
    const numero = html`<span class="fenetreDocumentPage">${fenetre.page || 1} / ${nombre}</span>`;
    const pages = html`${bouton(html`data-commande-document="pp"`, "precedent", "Page précédente")}${numero}${bouton(html`data-commande-document="ps"`, "suivant", "Page suivante")}`;
    const pourcentage = html`<button data-commande-document="z0" class="fenetreDocumentTailleOrigine" title="Taille d'origine (toute la largeur de la fenêtre)"
      >${Math.round(fenetre.zoom * 100)} %</button>`;
    const taille = html`${bouton(html`data-commande-document="moins"`, "zoomMoins", "Plus petit")}${pourcentage}${bouton(html`data-commande-document="plus"`, "zoomPlus", "Plus grand")}`;
    const pleinCadre = bouton(html`data-commande-document="grand"`, "pleinEcran", PLEIN_CADRE);
    const auTableau = bouton(
      html`data-commande-document="lec" class="fenetreDocumentAuTableau"`,
      "abc",
      AU_TABLEAU,
      "Au tableau"
    );
    const precedent = bouton(html`data-commande-document="prec"`, "precedent", "Document précédent"),
      suivant = bouton(html`data-commande-document="suiv"`, "suivant", "Document suivant");
    barre.innerHTML = html`${liste ? precedent : ""}
      ${pdf ? html`${presenter}${separation}` : ""}
      ${nombre ? html`${pages}${separation}` : ""}
      ${taille}
      ${separation}${pleinCadre}
      ${/\.(pdf|docx)$/i.test(doc.nom || "") ? auTableau : ""}
      ${liste ? suivant : ""}`;
    // chaque bouton fait son action
    barre.querySelectorAll("[data-commande-document]").forEach(
      element =>
        (element.onclick = () => {
          const action = element.dataset.commandeDocument;
          if (action === "moins") this.zoomer(fenetre, -1);
          else if (action === "plus") this.zoomer(fenetre, 1);
          else if (action === "z0") this.zoomer(fenetre, 0);
          else if (action === "pres") Presentation.ouvrir(fenetre);
          else if (action === "pp") this.allerPage(fenetre, -1);
          else if (action === "ps") this.allerPage(fenetre, 1);
          else if (action === "grand") {
            Panneaux.agrandir(fenetre.panneau);
            element.classList.toggle("on", fenetre.panneau.classList.contains("grand"));
          } else if (action === "lec") this.versLecture(fenetre);
          else if (action === "prec" || action === "suiv") this.voisin(fenetre, action === "suiv" ? 1 : -1);
        })
    );
    $('[data-commande-document="grand"]', barre)?.classList.toggle("on", fenetre.panneau.classList.contains("grand"));
  },
  /* le texte du document dans Tableau › Lecture (couleurs, fluence) : par son chemin dans le dossier, sinon le fichier lui-même */
  /** @param {FenetreDocument} fenetre */
  async versLecture(fenetre) {
    const doc = fenetre.documentOuvert;
    const lecture = /** @type {import("./documents.js").LectureDesDocuments} */ (Docs.tableaux.lecture); // Tableau › Lecture s'inscrit auprès des documents
    if (doc.dossier) return lecture.ouvrirDoc(doc.dossier, /** @type {string} */ (doc.nom));
    const fichier = await this.lireFichier(doc);
    lecture.ouvrirFichierLibre(new File([fichier], /** @type {string} */ (doc.nom), { type: fichier.type }));
    lecture.ouvrirSource({ type: "fichier", nom: /** @type {string} */ (doc.nom) });
  },
  /** Ouvre le document précédent ou suivant du dossier, dans une nouvelle fenêtre à la place de celle-ci. */
  /** @param {FenetreDocument} fenetre @param {number} sens */
  async voisin(fenetre, sens) {
    const listeDocs = /** @type {EntreeDuDossier[]} */ (fenetre.documentOuvert.liste),
      i = listeDocs.findIndex(doc => doc.nom === fenetre.documentOuvert.nom),
      suivant = listeDocs[(i + sens + listeDocs.length) % listeDocs.length];
    if (!suivant) return;
    Panneaux.fermer(fenetre.id);
    this.ouvrir({
      ...fenetre.documentOuvert,
      nom: suivant.nom,
      fichier: await /** @type {FichierDeLaClasse} */ (suivant.h).getFile(),
    });
  },
});
/* contrôle des pages PDF : au retour sur l'appli (veille, autre fenêtre) et toutes les 10 secondes */
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") FenDoc.verifierTout();
});
addEventListener("focus", () => FenDoc.verifierTout());
addEventListener("pageshow", () => FenDoc.verifierTout());
Cadence.chaque(10, () => FenDoc.verifierTout(), { visible: true });

export { FenDoc };
