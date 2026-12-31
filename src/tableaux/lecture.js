/* Tableau « Lecture » : un document Word, LibreOffice, PDF ou texte,
   syllabes en couleur, ponts sous les syllabes, lettres muettes grisées.
   Double-clic sur un mot : corriger son découpage (gardé pour toujours).
   « Suivre » : un surligneur avance mot à mot avec les flèches.
   Couche : fonctions (tableaux/) ; découpe en syllabes par lecture/syllabes.js ; normalise les noms par le socle (norm,
     coeur/temps.js ).
   Données : lit les documents du dossier de la classe (Documents, par Store) ; lit et écrit ses réglages (prefs.tableau.lecture,
     par Tableau.regler) et les découpages corrigés (section « syllabes » des préférences).
   Accroches : s'inscrit auprès des documents (Docs.declarerTableaux : « Lire en couleur ») et auprès de Tableau
     comme type « lecture » (declarerOnglet, declarerType).
   Pourquoi ainsi : l'extraction du texte des documents est dans lecture-extraire.js ; le choix du document, la ligne
     d'options et le dock, les corrections et la navigation par pages sont dans lecture-choix.js, lecture-options.js,
     lecture-corrections.js et lecture-pages.js, le document lui-même colorié dans lecture-document.js : des fonctions libres qui reçoivent cet objet, que Lecture appelle par
     de petits délégués (les noms offerts aux autres modules restent ceux de Lecture).
   Boucle admise avec fluence.js : la fluence est une partie de ce tableau (ses boutons, son chronomètre sur le texte
     affiché) ; chacun emploie l'autre, ce qui est écrit dans les deux en-têtes (règles du code, § 2). */
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { Docs } from "../documents/documents.js";
import { syllabesDuTexte } from "../lecture/syllabes-blocs.js";
import { Fluence } from "./fluence.js";
import { choisirUnDocument, ouvrirLaSource, ouvrirUnDocument, saisirUnTexte } from "./lecture-choix.js";
import { corrigerUnMot, listerLesCorrections } from "./lecture-corrections.js";
import { poserLesTeintes } from "./lecture-couleurs.js";
import { cleDuDocument } from "./lecture-document-choix.js";
import { rendreLeDocument, toucheDeLaVueDocument } from "./lecture-document.js";
import { extraireParagraphes } from "./lecture-extraire.js";
import { actionsDeLecture, optionsDeLecture } from "./lecture-options.js";
import { brancherLesPages, montrerPage, sectionsDeLaPage, touchePages, unePageALaFois } from "./lecture-pages.js";
import { Syllabaire } from "./lecture-syllabaire.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("../lecture/syllabes.js").Unite} Unite */
/** Le document lu : un texte tapé (« texte »), un fichier de l'ordinateur (« fichier », sans dossier) ou un document du
 *  dossier « documents » (« doc », avec son chemin). @typedef {{type: "texte" | "fichier" | "doc", nom?: string, chemin?: string[]}} SourceDeLecture */
/** Un document du dossier « documents » que le tableau sait lire. @typedef {{chemin: string[], nom: string}} DocumentLisible */
/** Les réglages du tableau Lecture (prefs.tableau.lecture), enregistrés avec le tableau. couleurs : combien se suivent (2 ou
 *  3), 0 pour aucune ; alternance : combien il y en avait avant de passer à aucune.
 *  @typedef {{mode: "ecrites" | "orales", blocs?: boolean, couleurs: number, ponts: boolean, muettes: boolean, eFinal: boolean,
 *    police: string, taille: number, interligne: number, source: SourceDeLecture | null, texte: string, vue: string,
 *    affichage?: string, zoom?: number, alternance?: number,
 *    impression?: "couleur" | "noir", teintes?: import("./lecture-couleurs.js").TeintesDeLecture, recents?: DocumentLisible[], positions?: Record<string, number>,
 *    syllabaire?: import("./lecture-syllabaire.js").ReglagesDuSyllabaire}} ReglagesDeLecture */
/** Un bouton du dock du tableau (nom, titre, geste, allumé ou non).
 *  @typedef {{id: string, contenu: string, title: string, faire: () => void, on?: boolean}} ActionDeLecture */
/** Ce que Lecture garde d'un tour à l'autre : le texte lu, le suivi mot à mot, la page affichée (un autre module le remet
 *  d'un coup par « retablir »). @typedef {{cache: {cle: string | null, paras: Paragraphe[] | null},
 *    fichierLibre: File | null, suivi: boolean, curseur: number, jeton: number, pageAct: number, som: boolean,
 *    docCle: string | null | undefined, _rafD?: number, _memoD?: ReturnType<typeof setTimeout>}} EtatDeLecture */
/** Un paragraphe du texte lu. @typedef {import("./lecture-extraire.js").Paragraphe} Paragraphe */
/** Les options d'une page à afficher à la fois (montrerPage) : revenir en haut, défiler doucement, mettre le surligneur au
 *  premier mot, retenir la position. @typedef {{haut?: boolean, doux?: boolean, curseur?: boolean, memo?: boolean}} OptionsDePage */
/** Les membres de Lecture : l'état, puis les gestes (certains vivent dans lecture-choix.js, lecture-options.js,
 *  lecture-corrections.js et lecture-pages.js, qui reçoivent Lecture en premier argument).
 *  @typedef {EtatDeLecture & {
 *    ouvrirFichierLibre: (fichier: File) => void, retablir: (etat: Partial<EtatDeLecture>) => void,
 *    reglages: () => ReglagesDeLecture, regler: (modifier: (reglages: ReglagesDeLecture) => void) => void,
 *    corrections: () => Record<string, string>, cle: (src: SourceDeLecture | null) => string | null,
 *    extraire: (fichier: File) => Promise<Paragraphe[]>, tasser: (lignes: Paragraphe[]) => Paragraphe[],
 *    fichierSource: (src: SourceDeLecture) => Promise<File | null>, paragraphes: () => Promise<Paragraphe[] | null>,
 *    sylHtml: (syllabes: Unite[], k: number, couleurs: number) => string,
 *    motHtml: (mot: string, syl: Unite[][], i: number) => string,
 *    texteHtml: (paras: Paragraphe[]) => string, classes: (reglages: ReglagesDeLecture) => string,
 *    rendreFond: (fond: HTMLElement) => Promise<void>, dessinerFond: (fond: HTMLElement) => Promise<void>,
 *    rafraichir: () => void, majClasses: () => void, enSyllabaire: () => boolean,
 *    enDocument: () => boolean, appliquer: (page: HTMLElement) => void, fluence: () => typeof Fluence,
 *    lister: () => Promise<DocumentLisible[]>, choisir: () => Promise<void>, saisir: () => Promise<void>,
 *    ouvrirDoc: (chemin: string[] | undefined, nom: string) => void, ouvrirSource: (src: SourceDeLecture) => void,
 *    options: (conteneur: HTMLElement) => void, actions: () => ActionDeLecture[],
 *    corriger: (mot: string) => Promise<void>, listeCorrections: () => Promise<void>,
 *    basculerSuivi: () => void, aller: (i: number, defiler?: boolean) => void,
 *    allerMot: (i: number, defiler?: boolean) => void, touche: (evenement: KeyboardEvent) => boolean,
 *    toucheDuSuivi: (k: string) => boolean, toucheDeDefilement: (k: string) => boolean, toucheDeTaille: (k: string) => boolean,
 *    secs: () => HTMLElement[], parPage: () => boolean, montrerPage: (i: number, option?: OptionsDePage) => void,
 *    touchePages: (evenement: KeyboardEvent) => boolean, brancherPages: (fond: HTMLElement) => void}} MembresDeLecture */

/** Les réglages du tableau tant que l'enseignant n'a rien choisi. @type {ReglagesDeLecture} */
const LEC_DEFAUT = {
  mode: "ecrites",
  couleurs: 2,
  ponts: true,
  muettes: true,
  eFinal: true,
  police: "script",
  taille: 3,
  interligne: 2.2,
  source: null,
  texte: "",
  vue: "page",
};
/** Extensions des documents que le tableau Lecture sait lire. */
const EXT_LECT = /\.(docx|odt|pdf|txt|md)$/i;
Tableau.declarerOnglet("lecture", "Lecture", { ...LEC_DEFAUT });

/** Le tableau Lecture : document ou texte en syllabes de couleur, ponts, lettres muettes, suivi mot à mot, pages, corrections.
 *  @type {MembresDeLecture & ThisType<MembresDeLecture>} */
const Lecture = {
  /** Un document hors du dossier de la classe à lire au tableau : il remplace le précédent. */
  ouvrirFichierLibre(fichier) {
    this.fichierLibre = fichier;
    this.cache = { cle: null, paras: null };
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). */
  retablir(etat) {
    Object.assign(this, etat);
  },
  cache: { cle: null, paras: null },
  fichierLibre: null,
  suivi: false,
  curseur: -1,
  jeton: 0,
  reglages() {
    return Tableau.prefs().lecture;
  },
  regler(modifier) {
    Tableau.regler(etat => modifier(/** @type {ReglagesDeLecture} */ (etat.lecture)));
  },
  corrections() {
    return Prefs.lire().syllabes || {};
  },
  /** Clé qui identifie un document source (pour retrouver sa position de lecture). */
  cle(src) {
    return cleDuDocument(src);
  },
  /* ----- lecture des fichiers ----- */
  /** Les paragraphes d'un document, sans ligne vide en trop. */
  async extraire(fichier) {
    return this.tasser(await extraireParagraphes(fichier));
  },
  /** Pas plus d'une ligne vide d'affilée. */
  tasser(lignes) {
    /** @type {Paragraphe[]} */
    const out = [];
    /** Le dernier paragraphe rangé (le tableau n'est pas vide quand on l'appelle). @returns {Paragraphe} */
    const dernier = () => /** @type {Paragraphe} */ (out.at(-1));
    for (const paragraphe of lignes) {
      if (paragraphe.page) {
        while (out.length && !dernier().texte && !dernier().page) out.pop();
        if (!out.length) continue;
        if (dernier().page) out.pop();
        out.push(paragraphe);
        continue;
      }
      if (!paragraphe.texte && (!out.length || !dernier().texte)) continue;
      out.push(paragraphe);
    }
    while (out.length && !dernier().texte) out.pop();
    return out;
  },
  /** Ouvre le fichier du document source. */
  async fichierSource(src) {
    if (src.type === "fichier") return this.fichierLibre?.name === src.nom ? this.fichierLibre : null;
    const dossier = await Store.sousDossier(["documents", ...(src.chemin || [])], false);
    return await (await dossier.getFileHandle(/** @type {string} */ (src.nom))).getFile();
  },
  /** Lit les paragraphes du texte choisi. */
  async paragraphes() {
    const reglages = this.reglages(),
      src = reglages.source;
    if (!src) return null;
    if (src.type === "texte")
      return this.tasser((reglages.texte || "").split(/\r?\n/).map(ligne => ({ texte: ligne.trim() })));
    const cle = this.cle(src);
    if (this.cache.cle === cle) return this.cache.paras;
    const fichier = await this.fichierSource(src);
    if (!fichier) throw new Error("fichier introuvable : rouvrez-le avec « Document… »");
    const paras = await this.extraire(fichier);
    this.cache = { cle, paras };
    return paras;
  },
  /* ----- rendu ----- */
  /** Le HTML d'une syllabe : ses lettres muettes et son e final grisés, couleur selon son rang. */
  sylHtml(syllabes, k, couleurs) {
    /** Le HTML d'une lettre : muette, e final ou ordinaire. @param {Unite} x @returns {string} */
    const lettre = x => {
      if (x.k === "M") return html`<span class="lettreMuette">${x.texte}</span>`;
      if (x.k === "E") return html`<span class="lettreEFinal">${x.texte}</span>`;
      return x.texte;
    };
    const sonores = syllabes.map(syllabe => syllabe.k !== "M"),
      premier = sonores.indexOf(true),
      dernier = sonores.lastIndexOf(true),
      cls = `syllabeLecture c${couleurs ? k % couleurs : 0}`;
    if (premier < 0) return html`<span class="${cls}">${syllabes.map(lettre)}</span>`;
    return html`<span class="${cls}">${syllabes.slice(0, premier).map(lettre)}<span class="lectureSyllabe">${syllabes
      .slice(premier, dernier + 1)
      .map(lettre)}</span>${syllabes.slice(dernier + 1).map(lettre)}</span>`;
  },
  /** Le HTML d'un mot : ses syllabes en couleur. */
  motHtml(mot, syl, i) {
    const couleurs = this.reglages().couleurs;
    return html`<span class="lectureMot" data-rang-mot="${i}" data-mot="${mot}">${syl.map((syllabe, indice) => this.sylHtml(syllabe, indice, couleurs))}</span>`;
  },
  /** Le HTML du texte lu, mot par mot et syllabe par syllabe. */
  texteHtml(paras) {
    const reglages = this.reglages(),
      oral = reglages.mode === "orales",
      cor = this.corrections();
    let numeroMot = 0,
      numeroTexte = 0,
      numeroParagraphe = 0;
    // un saut de ligne dans le texte devient une balise <br>
    /** Le texte entre deux mots, avec ses sauts de ligne. @param {string} sep */
    const separateurHtml = sep => sep.split("\n").flatMap((ligne, rang) => (rang ? [html`<br>`, ligne] : [ligne]));
    return html`<section class="lectureSection" data-lecture-page="1">${paras.map(par => {
      if (par.page) {
        return html`</section><section class="lectureSection" data-lecture-page="${par.page}"><div class="lecturePageEtiquette">page ${par.page}</div>`;
      }
      /** les jetons du texte : un mot et ses syllabes, ou un séparateur
       *  @type {({ mot: string, syl: import("../lecture/syllabes.js").Syllabe[], sep?: undefined } | { sep: string, mot?: undefined, syl?: undefined })[]} */
      const toks = syllabesDuTexte(par.texte, { oral, blocs: reglages.blocs, corrections: cor });
      const inner = html`${toks.map(morceau =>
        morceau.sep != null ? separateurHtml(morceau.sep) : this.motHtml(morceau.mot, morceau.syl, numeroMot++)
      )}`;
      const classes = (par.titre ? " paragrapheTitre" : "") + (par.centre ? " paragrapheCentre" : "");
      const numeroHtml = html` data-lecture-paragraphe="${numeroParagraphe++}"`;
      const titreHtml = par.titre ? html` data-lecture-titre="${numeroTexte++}"` : "";
      return html`<p class="lectureParagraphe${classes}"${numeroHtml}${titreHtml}>${String(inner) ? inner : html.brut("&nbsp;")}</p>`;
    })}</section>`;
  },
  /** Les classes de la page lue : police, ponts, lettres muettes, e final, couleurs. */
  classes(reglages) {
    return `zoneTexteLecture pol-${reglages.police}${reglages.ponts ? " ponts" : ""}${reglages.muettes ? " muettes" : ""}${reglages.eFinal ? " efin" : ""}${reglages.couleurs ? "" : " noir"}`;
  },
  /* le fond complet : la page, puis le chronomètre de fluence et la navigation par pages */
  async rendreFond(fond) {
    if (this.enSyllabaire()) return Syllabaire.rendreFond(fond);
    if (this.enDocument()) await rendreLeDocument(this, fond);
    else {
      await this.dessinerFond(fond);
      Fluence.brancherPage(fond);
    }
    this.brancherPages(fond);
  },
  /** Dessine le texte lu et rétablit la position de lecture. */
  async dessinerFond(fond) {
    // jeton : chaque dessin prend un numéro ; si un autre dessin commence pendant l'attente du document, celui-ci s'arrête
    const reglages = this.reglages(),
      j = ++this.jeton;
    fond.classList.add("lectureFond");
    const page = el("div");
    this.appliquer(page);
    fond.append(page);
    // pas de document : un écran d'accueil propose de choisir un fichier ou de taper un texte
    if (!reglages.source) {
      page.classList.add("vide");
      page.innerHTML = html`<div class="lectureVide"><b>Lecture en couleur</b
        ><p>Ouvrez un document Word, LibreOffice, PDF ou texte rangé dans « documents », ou tapez un texte : les syllabes s'affichent en couleur, avec les ponts et les lettres muettes.</p>
        <div class="lectureVueBoutons"><button class="btn actionPrincipale" id="lectureOuvrir">${svg("dossier", "iconeSvg iconeDansTexte")}Choisir un document</button><button
          class="btn" id="lectureTexteLibre">${svg("crayonEdit", "iconeSvg iconeDansTexte")}Taper ou coller un texte</button></div></div>`;
      elementExige("#lectureOuvrir", page).onclick = () => this.choisir();
      elementExige("#lectureTexteLibre", page).onclick = () => this.saisir();
      return;
    }
    // message d'attente pendant la lecture du document
    page.innerHTML = html`<p class="small lectureAttente">Lecture du document…</p>`;
    // lecture du document : en cas d'échec, un message d'erreur avec le bouton « Choisir un document »
    /** @type {Paragraphe[] | null} */
    let paras;
    try {
      paras = await this.paragraphes();
    } catch (e) {
      if (j !== this.jeton) return;
      page.innerHTML = html`<div class="lectureVide"><b>Impossible d'afficher ce document</b><p>${/** @type {Error} */ (e).message}</p><div class="lectureVueBoutons"><button
        class="btn actionPrincipale" id="lectureOuvrir">${svg("dossier", "iconeSvg iconeDansTexte")}Choisir un document</button></div></div>`;
      elementExige("#lectureOuvrir", page).onclick = () => this.choisir();
      return;
    }
    // pendant la lecture, un autre dessin a pu commencer ou la page être retirée : on s'arrête
    if (j !== this.jeton || !page.isConnected) return;
    page.innerHTML = html`${this.texteHtml(paras || [])}`;
    // suivi actif : un clic sur un mot y place le curseur ; un double clic ouvre la correction du mot (rien pendant le dessin sur le tableau)
    page.addEventListener("click", evenement => {
      const mot = /** @type {HTMLElement | null} */ (
        /** @type {HTMLElement} */ (evenement.target).closest(".lectureMot")
      );
      if (!mot || Tableau.dessin) return;
      if (this.suivi) {
        this.aller(+(/** @type {string} */ (mot.dataset.rangMot)));
      }
    });
    page.addEventListener("dblclick", evenement => {
      const mot = /** @type {HTMLElement | null} */ (
        /** @type {HTMLElement} */ (evenement.target).closest(".lectureMot")
      );
      if (!mot || Tableau.dessin) return;
      getSelection()?.removeAllRanges();
      this.corriger(/** @type {string} */ (mot.dataset.mot));
    });
    // suivi actif : il reprend au mot du curseur
    if (this.suivi) this.aller(Math.max(0, this.curseur), false);
  },
  /** Redessine le texte en gardant la position de lecture. */
  rafraichir() {
    const fond = $("#surfaceDuTableau");
    if (!fond || Tableau.prefs().type !== "lecture") return;
    const defile = fond.scrollTop;
    fond.replaceChildren();
    this.rendreFond(fond).then(() => {
      fond.scrollTop = defile;
    });
  },
  /** Met à jour les options d'affichage de la page (couleurs, majuscules…). */
  majClasses() {
    const page = $("#surfaceDuTableau .lectureFeuille");
    if (!page) return;
    if (this.enDocument()) this.rafraichir();
    else this.appliquer(page);
  },
  /** Donne à la page d'un texte ses classes, ses couleurs, sa taille et son interligne. */
  appliquer(page) {
    const reglages = this.reglages();
    page.className = "lectureFeuille " + this.classes(reglages);
    poserLesTeintes(page, reglages);
    page.style.setProperty("--lt", reglages.taille + "rem");
    page.style.setProperty("--li", String(reglages.interligne));
  },
  /** Vrai si le tableau montre le syllabaire au lieu du texte. @returns {boolean} */
  enSyllabaire() {
    return this.reglages().affichage === "syllabaire";
  },
  /** Vrai si le tableau montre le document lui-même au lieu de son texte. @returns {boolean} */
  enDocument() {
    return this.reglages().affichage === "document";
  },
  /** Le suivi à voix haute, que les modules nés de ce fichier demandent ici : ils ne peuvent pas l'importer (la fluence importe
   *  déjà le tableau Lecture : ce serait une boucle de plus). @returns {typeof Fluence} */
  fluence() {
    return Fluence;
  },
  /* ----- choix du document ----- */
  /** Les documents que le tableau sait lire dans le dossier « documents » (jusqu'à quatre niveaux de sous-dossiers). */
  async lister() {
    /** @type {DocumentLisible[]} */
    const out = [];
    /** Parcourt un dossier et liste les documents qu'il contient.
     *  @param {DossierDeLaClasse} dossier @param {string[]} chemin @param {number} prof @returns {Promise<void>} */
    const parcourir = async (dossier, chemin, prof) => {
      for await (const [nom, poignee] of dossier.entries()) {
        if (nom.startsWith(".")) continue;
        if (poignee.kind === "directory" && prof < 4) await parcourir(poignee, [...chemin, nom], prof + 1);
        else if (poignee.kind === "file" && EXT_LECT.test(nom)) out.push({ chemin, nom });
      }
    };
    try {
      await parcourir(await Store.sousDossier(["documents"], true), [], 0);
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "lecture : liste des documents");
    }
    return out.sort((premier, second) =>
      [...premier.chemin, premier.nom]
        .join("/")
        .localeCompare([...second.chemin, second.nom].join("/"), "fr", { numeric: true })
    );
  },
  /* ----- suivi mot à mot ----- */
  basculerSuivi() {
    this.suivi = !this.suivi;
    if (this.suivi) this.aller(Math.max(0, this.curseur));
    else $("#surfaceDuTableau .lectureMot.on")?.classList.remove("on");
    Tableau.outils();
  },
  /** Va au mot numéro i (en faisant défiler la page si demandé). */
  aller(i, defiler = true) {
    {
      /* page par page : aller à un mot d'une autre page affiche cette page */
      const mots = document.querySelectorAll("#surfaceDuTableau .lectureMot");
      if (mots.length && this.parPage()) {
        const j = Math.max(0, Math.min(mots.length - 1, i)),
          k = this.secs().indexOf(/** @type {HTMLElement} */ (mots[j].closest(".lectureSection")));
        if (k >= 0 && k !== this.pageAct) this.montrerPage(k);
      }
    }
    this.allerMot(i, defiler);
  },
  /** Surligne le mot i (sans changer de page). */
  allerMot(i, defiler = true) {
    const mots = document.querySelectorAll("#surfaceDuTableau .lectureMot");
    if (!mots.length) return;
    i = Math.max(0, Math.min(mots.length - 1, i));
    this.curseur = i;
    document.querySelectorAll("#surfaceDuTableau .lectureMot.on").forEach(mot => mot.classList.remove("on"));
    const motEl = mots[i];
    motEl.classList.add("on");
    if (defiler) {
      const fond = /** @type {HTMLElement} */ ($("#surfaceDuTableau")),
        rectMot = motEl.getBoundingClientRect(),
        rectFond = fond.getBoundingClientRect();
      if (rectMot.bottom > rectFond.bottom - rectFond.height * 0.15 || rectMot.top < rectFond.top + 10)
        fond.scrollBy({ top: rectMot.top - rectFond.top - rectFond.height * 0.35, behavior: "smooth" });
    }
  },
  /** Réagit aux touches du clavier (suivant, précédent, taille). */
  touche(evenement) {
    if (this.enSyllabaire()) return Syllabaire.touche(evenement);
    if (this.touchePages(evenement)) return true; // pages et sommaire
    if (this.enDocument()) return toucheDeLaVueDocument(this, evenement);
    if (Fluence.actif && Fluence.touche(evenement)) return true; // chronomètre de fluence
    const k = evenement.key;
    if (this.suivi && this.toucheDuSuivi(k)) return true;
    return this.toucheDeDefilement(k) || this.toucheDeTaille(k);
  },
  /** Les touches du surligneur : → ou espace pour avancer, ← pour revenir, Début, Échap pour arrêter. */
  toucheDuSuivi(k) {
    if (k === "ArrowRight" || k === " ") this.aller(this.curseur + 1);
    else if (k === "ArrowLeft") this.aller(this.curseur - 1);
    else if (k === "Home") this.aller(0);
    else if (k === "Escape") this.basculerSuivi();
    else return false;
    return true;
  },
  /** Les flèches haut et bas, Page suivante et Page précédente font défiler le texte. */
  toucheDeDefilement(k) {
    const fond = $("#surfaceDuTableau");
    if (k === "ArrowDown" || k === "PageDown") {
      fond?.scrollBy({ top: fond.clientHeight * (k === "PageDown" ? 0.85 : 0.25), behavior: "smooth" });
      return true;
    }
    if (k === "ArrowUp" || k === "PageUp") {
      fond?.scrollBy({ top: -fond.clientHeight * (k === "PageUp" ? 0.85 : 0.25), behavior: "smooth" });
      return true;
    }
    return false;
  },
  /** « + » et « - » grossissent ou rapetissent le texte. */
  toucheDeTaille(k) {
    if (k !== "+" && k !== "=" && k !== "-") return false;
    const reglages = this.reglages();
    const taille = Math.round(Math.max(1.4, Math.min(7, reglages.taille + (k === "-" ? -0.2 : 0.2))) * 10) / 10;
    this.regler(x => (x.taille = taille));
    this.majClasses();
    const champ = /** @type {HTMLInputElement | null} */ ($("#lectureTaille"));
    if (champ) champ.value = String(taille);
    return true;
  },
  /* ----- gestes rangés dans d'autres modules : ils reçoivent cet objet en premier argument ----- */
  /** Ouvre la fenêtre pour choisir le texte à lire (lecture-choix.js). */
  choisir() {
    return choisirUnDocument(this);
  },
  /** Demande un texte à lire et l'affiche (lecture-choix.js). */
  saisir() {
    return saisirUnTexte(this);
  },
  /** Ouvre un document du dossier et le garde parmi les récents (lecture-choix.js). */
  ouvrirDoc(chemin, nom) {
    ouvrirUnDocument(this, chemin, nom);
  },
  /** Ouvre la source choisie : texte tapé, fichier ou document (lecture-choix.js). */
  ouvrirSource(src) {
    ouvrirLaSource(this, src);
  },
  /** La ligne d'options du tableau (lecture-options.js). */
  options(conteneur) {
    optionsDeLecture(this, conteneur);
  },
  /** Les actions proposées dans le dock de lecture (lecture-options.js). */
  actions() {
    return actionsDeLecture(this);
  },
  /** Ouvre la correction du découpage d'un mot (lecture-corrections.js). */
  corriger(mot) {
    return corrigerUnMot(this, mot);
  },
  /** Ouvre la liste des corrections de syllabes déjà notées (lecture-corrections.js). */
  listeCorrections() {
    return listerLesCorrections(this);
  },
  /** Les pages du texte affiché (lecture-pages.js). */
  secs() {
    return sectionsDeLaPage();
  },
  /** Vrai quand une seule page du texte est affichée à la fois (lecture-pages.js). */
  parPage() {
    return unePageALaFois(this);
  },
  /** Affiche la page i du texte (lecture-pages.js). */
  montrerPage(i, option) {
    montrerPage(this, i, option);
  },
  /** Réagit aux touches de changement de page (lecture-pages.js). */
  touchePages(evenement) {
    return touchePages(this, evenement);
  },
  /** Branche le défilement et les pages du texte (lecture-pages.js). */
  brancherPages(fond) {
    return brancherLesPages(this, fond);
  },
  /* ----- navigation dans un long document (une page à la fois, sommaire, page retenue) ----- */
  pageAct: 0,
  som: false,
  docCle: undefined,
};
/* ----- raccords avec le tableau ----- */
Tableau.declarerType("lecture", {
  prefs: reglages => ({
    ...LEC_DEFAUT,
    .../** @type {Partial<ReglagesDeLecture>} */ (reglages.tableau?.lecture || {}),
  }),
  fond: (/** @type {HTMLElement} */ fond) => Lecture.rendreFond(fond),
  options: (/** @type {HTMLElement} */ conteneur) => Lecture.options(conteneur),
  actions: () => Lecture.actions(),
  touche: (/** @type {KeyboardEvent} */ evenement) => Lecture.touche(evenement),
});

/* « Lire en couleur » depuis les documents (panneau, visionneuse, fenêtre d'un document) : inscription */
Docs.declarerTableaux({ lecture: Lecture, extLecture: EXT_LECT });

export { EXT_LECT, Lecture };
