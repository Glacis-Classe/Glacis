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
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { etapesConsigne, pictoConsigne } from "./consignes.js";
import { Docs, libelleDocument, lireFichierClasse, Pdf } from "./documents.js";
import { Presentation } from "./presentation.js";
import { docxHtml } from "./word-html.js";

/* Le pinceau d'une page de PDF : la page est dessinée en mémoire ordinaire, pas par la carte graphique.
   Piège du navigateur : une toile tenue par la carte graphique que l'on relit (contrôle des pages perdues, toutes les
   10 secondes) est recopiée une fois par Chrome (et par l'application Windows) en mémoire ordinaire, et la page clignote
   à l'écran ; la carte graphique peut aussi perdre son dessin (veille, écran branché). En mémoire ordinaire dès le
   départ, la page n'a ni l'un ni l'autre. L'option ne compte qu'au premier appel de getContext sur la toile. */
function pinceauDePage(toile) {
  return toile.getContext("2d", { willReadFrequently: true });
}

/* Vrai si le coin d'une page déjà dessinée est redevenu transparent (dessin perdu) */
function pageEffacee(toile) {
  const x = Math.min(4, toile.width - 1),
    y = Math.min(4, toile.height - 1);
  return pinceauDePage(toile).getImageData(x, y, 1, 1).data[3] === 0;
}

/* une bulle par bouton de la barre du bas ; un bouton absent (document sans pages, sans liste…) n'a pas de bulle */
const BULLES_DOCUMENT = [
  { sur: '[data-fd="prec"]', texte: "Le document précédent de la liste." },
  { sur: '[data-fd="pres"]', texte: "Présenter : une page par écran, en plein écran (F5)." },
  { sur: '[data-fd="pp"]', texte: "La page précédente." },
  { sur: '[data-fd="ps"]', texte: "La page suivante." },
  { sur: '[data-fd="moins"]', texte: "Réduit la taille du document." },
  { sur: '[data-fd="z0"]', texte: "Revient à la taille d'origine : toute la largeur de la fenêtre." },
  { sur: '[data-fd="plus"]', texte: "Agrandit le document." },
  {
    sur: '[data-fd="grand"]',
    texte: "Plein cadre : la fenêtre occupe tout l'écran ; un deuxième clic la remet en place.",
  },
  {
    sur: '[data-fd="lec"]',
    texte: "Affiche le texte dans Tableau › Lecture : syllabes en couleur, ponts, lettres muettes, fluence.",
  },
  { sur: '[data-fd="suiv"]', texte: "Le document suivant de la liste." },
];
/* les infobulles des boutons les plus bavards de la barre */
const PRESENTER = "Présenter : une page par écran, en plein écran (F5)",
  PLEIN_CADRE = "Plein cadre : la fenêtre occupe tout l'écran (un 2e clic la remet en place)",
  AU_TABLEAU = "Afficher le texte dans Tableau › Lecture : syllabes en couleur, ponts, lettres muettes, fluence";
/** Une fenêtre de document ouverte : ce qu'elle affiche (`d`), son zoom (`z`), son PDF et les mémos de rendu.
 *  @typedef {{d: *, z: number, pdf: *, p: HTMLElement, id: string, jeton?: *, renduPdf?: *, urls?: string[],
 *    nb?: number, page?: number, wordH?: string, wordSauts?: boolean, verifierPages?: function(): *}} FenetreDocument */
/** Les documents en fenêtre : PDF (pages dessinées au fil du défilement), Word, image, consignes ; zoom, pages,
 *  présentation, « Lire en couleur ». `FenDoc.ouvrir(d)` ouvre ou ramène la fenêtre du document `d`. */
const FenDoc = {
  /** Les fenêtres ouvertes, par identifiant de document. @type {Object<string, FenetreDocument>} */
  fenetres: {},
  /** La fenêtre de document au premier plan (un PDF ou un document paginé), ou null. @returns {FenetreDocument | null} */
  devant() {
    const devant = [...document.querySelectorAll(".panel[id]:not(.reduit):not(.enReduction)")]
      .filter(panneau => panneau.getClientRects().length)
      .sort((premier, second) => +second.style.zIndex - +premier.style.zIndex)[0];
    return Object.values(this.fenetres).find(fenetre => fenetre.p === devant && (fenetre.pdf || fenetre.nb)) || null;
  },
  /* télécommande : Page suivante / précédente tourne la page ; F5 lance la présentation */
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
  cle(doc) {
    let h = 0;
    for (const caractere of (doc.chemin || "") + "|" + (doc.nom || doc.titre || "") + "|" + (doc.type || ""))
      h = (h * 31 + caractere.charCodeAt(0)) | 0;
    return "doc-" + (h >>> 0).toString(36);
  },
  libelle(doc) {
    return libelleDocument(doc);
  },
  /* d : {type:"doc"|"consignes", nom, fichier (Blob) ou chemin (dossier de la classe), texte (consignes), activite, dossier (documents/…), liste} */
  async ouvrir(doc) {
    const id = this.cle(doc);
    if (document.getElementById("p-" + id)) {
      Panneaux.ouvrir(id, {}, () => {});
      Panneaux.devant(document.getElementById("p-" + id));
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
      n = document.querySelectorAll(".panel[id^=p-doc-]").length;
    /* rangée à droite, près de la barre (la carte « En ce moment » reste visible) ; les suivantes un peu décalées */
    const x = Math.max(8, (largeurRem - 7.6 - largeurFenetre - n * 1.6) * rem),
      y = Math.min((5.4 + n * 1.6) * rem, Math.max(8, innerHeight - h * rem - 8));
    const panneau = Panneaux.ouvrir(
      id,
      { titre: this.libelle(doc), icone: nomIcone, largeur: largeurFenetre, h, x, y },
      conteneur => {
        conteneur.classList.add("fenetreDocumentCorps");
        conteneur.innerHTML = html`<div class="fdZone"><div class="docMsg">Ouverture…</div></div><div class="fdBar"></div>`;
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
    const fenetre = (this.fenetres[id] = { d: doc, z: 1, pdf: null, p: panneau, id });
    let minuterie = 0;
    panneau.addEventListener("taille", () => {
      clearTimeout(minuterie);
      minuterie = setTimeout(() => this.rendre(fenetre, true), 180);
    });
    panneau.addEventListener("fermeture", () => {
      fenetre.jeton = null;
      fenetre.renduPdf?.cancel();
      fenetre.pdf?.destroy?.();
      (fenetre.urls || []).forEach(adresse => URL.revokeObjectURL(adresse));
      delete this.fenetres[id];
    });
    await this.rendre(fenetre);
  },
  zone(fenetre) {
    return $(".fdZone", fenetre.p);
  },
  /** Le fichier d'un document : son contenu s'il est déjà là, sinon son accès disque, sinon son chemin dans le
   *  dossier de la classe. */
  async lireFichier(doc) {
    if (doc.fichier instanceof Blob) return doc.fichier;
    if (doc.handle) return doc.handle.getFile();
    return lireFichierClasse(doc.chemin);
  },
  /** Dessine le document dans sa fenêtre selon son type : consignes, PDF, Word ou image ; « retaille » : la fenêtre
   *  a changé de taille. */
  async rendre(fenetre, retaille) {
    const doc = fenetre.d,
      zone = this.zone(fenetre);
    if (!zone?.isConnected) return;
    this.barre(fenetre);
    if (doc.type === "consignes") return this.rendreConsignes(fenetre, zone);
    try {
      const nom = doc.nom || "";
      if (/\.pdf$/i.test(nom) || doc.fichier?.type === "application/pdf")
        return await this.rendrePdf(fenetre, retaille);
      if (/\.docx$/i.test(nom)) return await this.rendreWord(fenetre, zone, retaille);
      if (/\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(nom)) return await this.rendreImage(fenetre, zone, nom);
      zone.innerHTML = html`<div class="docMsg">Ce type de fichier ne peut pas être affiché ici.</div>`;
    } catch (e) {
      const deplace = doc.chemin ? " Il a peut-être été déplacé du dossier de la classe." : "";
      zone.innerHTML = html`<div class="docMsg">Document introuvable ou illisible (${doc.nom || ""}).${deplace}</div>`;
    }
  },
  /* des consignes : une étape par ligne, chacune avec son pictogramme */
  rendreConsignes(fenetre, zone) {
    const etapes = etapesConsigne(fenetre.d.texte || "");
    const etape = texteDeLEtape =>
      html`<li><span class="pictoEtapeAutonomie">${html.brut(svg(pictoConsigne(texteDeLEtape)))}</span><span>${texteDeLEtape}</span></li>`;
    const lignes = etapes.length ? etapes.map(etape) : html`<li class="vide">Pas de consigne écrite.</li>`;
    zone.innerHTML = html`<div class="fdCons" style="--vz:${fenetre.z}"><ol class="etapesAutonomie">${lignes}</ol></div>`;
  },
  /* un PDF : ouvert une seule fois, puis ses pages dessinées au fil du défilement */
  async rendrePdf(fenetre, retaille) {
    if (!fenetre.pdf) {
      if (!(await Pdf.charger())) throw new Error("lecteur PDF absent");
      fenetre.pdf = await Pdf.ouvrir(await (await this.lireFichier(fenetre.d)).arrayBuffer());
      this.barre(fenetre);
    }
    return await this.pdf(fenetre, retaille);
  },
  /* un Word : découpé en pages, celles notées par Word, sinon au format A4 à la largeur de la fenêtre */
  async rendreWord(fenetre, zone, retaille) {
    if (retaille && fenetre.wordSauts) {
      zone.querySelectorAll(".vzPage").forEach(element => element.style.setProperty("--vz", fenetre.z));
      return;
    }
    const box0 = $(".fdWord", zone),
      position = box0 && box0.scrollHeight ? box0.scrollTop / box0.scrollHeight : 0;
    fenetre.wordH ??= await docxHtml(await (await this.lireFichier(fenetre.d)).arrayBuffer());
    const documentHtml = fenetre.wordH; // déjà en HTML : chaque texte du .docx y est échappé (word-html.js)
    zone.innerHTML = html`<div class="vzWordF fdWord"><div class="vzWord" style="--vz:${fenetre.z}">${html.brut(documentHtml)}</div></div>`;
    this.paginerWord(fenetre);
    const box = $(".fdWord", zone);
    box.scrollTop = position * box.scrollHeight;
    box.onscroll = () => this.majPage(fenetre);
    this.panoramique(box);
    this.barre(fenetre);
    this.majPage(fenetre);
  },
  /* une image : posée une fois, puis seulement agrandie ou réduite (× zoom) */
  async rendreImage(fenetre, zone, nom) {
    let image = $(".fdImg img", zone);
    if (!image) {
      const adresse = URL.createObjectURL(await this.lireFichier(fenetre.d));
      (fenetre.urls ||= []).push(adresse);
      zone.innerHTML = html`<div class="fdImg"><img src="${adresse}" alt="${nom}"></div>`;
      image = $(".fdImg img", zone);
    }
    image.style.width = 100 * fenetre.z + "%";
    this.panoramique($(".fdImg", zone));
  },
  /* toutes les pages, l'une sous l'autre, à la largeur de la fenêtre (× zoom) ; nettes après chaque changement de taille */
  async pdf(fenetre, retaille) {
    fenetre.renduPdf?.cancel();
    const zone = this.zone(fenetre),
      anc = $(".fdPdf", zone),
      part = anc ? anc.scrollTop / Math.max(1, anc.scrollHeight) : 0;
    /* position horizontale : gardée au zoom (au milieu la première fois) */
    const partX =
      anc && anc.scrollWidth > anc.clientWidth ? (anc.scrollLeft + anc.clientWidth / 2) / anc.scrollWidth : 0.5;
    const box = el("div", { class: "vzPdf fdPdf" }),
      largeurPages = Math.max(160, (zone.clientWidth - 34) * fenetre.z),
      jeton = (fenetre.jeton = {});
    if (!anc) zone.innerHTML = "";
    let peinture = null;
    const pages = await this.preparerPages(fenetre, zone, box, largeurPages, jeton, () => peinture.relancer());
    if (!pages) return;
    if (anc) anc.replaceWith(box);
    else zone.append(box);
    if (part) box.scrollTop = part * box.scrollHeight;
    if (box.scrollWidth > box.clientWidth) box.scrollLeft = partX * box.scrollWidth - box.clientWidth / 2;
    this.panoramique(box);
    peinture = this.installerPeinture(fenetre, zone, box, pages, jeton);
    this.majPage(fenetre);
    await peinture.peindre();
  },
  /* un canevas par page, à la bonne taille ; null si le zoom a changé ou la fenêtre s'est fermée pendant la préparation */
  async preparerPages(fenetre, zone, box, largeurPages, jeton, relancer) {
    const pages = [];
    for (let n = 1; n <= fenetre.pdf.numPages; n++) {
      if (fenetre.jeton !== jeton || !zone.isConnected) return null;
      const pagePdf = await fenetre.pdf.getPage(n),
        vueUnitaire = pagePdf.getViewport({ scale: 1 }),
        echelle = largeurPages / vueUnitaire.width,
        dpr = Math.min(2, Math.max(1.25, window.devicePixelRatio || 1)),
        vueRendue = pagePdf.getViewport({ scale: echelle * dpr });
      if (fenetre.jeton !== jeton || !zone.isConnected) return null;
      const toile = document.createElement("canvas");
      toile.width = toile.height = 0;
      toile.style.width = Math.round(largeurPages) + "px";
      toile.style.height = Math.round(vueUnitaire.height * echelle) + "px";
      toile.dataset.p = String(n);
      /* la carte graphique peut « perdre » les dessins (veille, écran branché, mémoire) : la page restaurée est redessinée */
      toile.addEventListener("contextrestored", () => {
        if (fenetre.jeton !== jeton) return;
        toile.width = toile.height = 0;
        relancer();
      });
      pages.push({ toile: toile, page: pagePdf, vue: vueRendue });
      box.append(toile);
    }
    return pages;
  },
  /* peint les pages proches de la partie visible, une à la fois, au défilement ; renvoie { peindre, relancer } */
  installerPeinture(fenetre, zone, box, pages, jeton) {
    // Garder les emplacements de toutes les pages, mais les pixels seulement
    // autour de la partie visible. Un seul rendu à la fois, annulable au zoom.
    let enCours = false,
      encore = false;
    /** Peint les pages proches de la partie visible, une à la fois, tant que la partie visible change. */
    const peindre = async () => {
      encore = true;
      if (enCours) return;
      enCours = true;
      try {
        do {
          encore = false;
          for (const { toile: toile, page: pagePdf, vue: vueRendue } of pages) {
            if (fenetre.jeton !== jeton || !zone.isConnected || !box.clientHeight) return;
            const haut = box.scrollTop - box.clientHeight,
              bas = box.scrollTop + box.clientHeight * 2;
            if (toile.offsetTop + toile.offsetHeight < haut || toile.offsetTop > bas) {
              toile.width = toile.height = 0;
              continue;
            }
            if (toile.width) continue;
            toile.width = Math.floor(vueRendue.width);
            toile.height = Math.floor(vueRendue.height);
            const rendu = (fenetre.renduPdf = pagePdf.render({
              canvasContext: pinceauDePage(toile),
              viewport: vueRendue,
            }));
            try {
              await rendu.promise;
            } catch (e) {
              if (fenetre.jeton !== jeton || !zone.isConnected) return;
              throw e;
            } finally {
              if (fenetre.renduPdf === rendu) fenetre.renduPdf = null;
            }
          }
        } while (encore);
      } finally {
        enCours = false;
      }
    };
    /** Relance la peinture et signale une page PDF qui ne s'affiche pas. */
    const relancer = () =>
      peindre().catch(e => {
        if (fenetre.jeton === jeton && zone.isConnected) {
          console.warn("page PDF", e);
          JournalErreurs.rattrapee(e, "documents : page PDF non affichée");
          toast("Impossible d'afficher cette page du PDF.", "warn");
        }
      });
    box.onscroll = () => {
      this.majPage(fenetre);
      relancer();
    };
    /* garde-fou : une page déjà dessinée mais redevenue transparente (dessin perdu) est redessinée */
    fenetre.verifierPages = () => {
      if (fenetre.jeton !== jeton || enCours || !zone.isConnected || !box.clientHeight) return false;
      let perdu = false;
      for (const { toile: toile } of pages) {
        if (
          !toile.width ||
          toile.offsetTop + toile.offsetHeight < box.scrollTop ||
          toile.offsetTop > box.scrollTop + box.clientHeight
        )
          continue;
        if (pageEffacee(toile)) {
          toile.width = toile.height = 0;
          perdu = true;
        }
      }
      if (perdu) relancer();
      return perdu;
    };
    return { peindre, relancer };
  },
  /* glisser à la main (souris ou stylet ; au doigt, le défilement natif suffit) un document plus grand que sa fenêtre,
     dans les deux sens ; un simple clic reste un clic */
  panoramique(box) {
    if (!box || box.dataset.pano) return;
    box.dataset.pano = "1";
    /** Marque la zone « panoramique » quand le document dépasse (on peut alors le faire glisser à la main). */
    const maj = () =>
      box.classList.toggle(
        "panoramique",
        box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1
      );
    maj();
    if (window.ResizeObserver) new ResizeObserver(maj).observe(box);
    box.addEventListener("pointerdown", e => {
      if (
        e.pointerType === "touch" ||
        e.button !== 0 ||
        e.target.closest("button,a,input,select,textarea,[contenteditable]")
      )
        return;
      if (box.scrollWidth <= box.clientWidth + 1 && box.scrollHeight <= box.clientHeight + 1) return;
      const departX = e.clientX,
        departY = e.clientY,
        departGauche = box.scrollLeft,
        departHaut = box.scrollTop;
      let parti = false;
      /** Fait glisser le document avec le pointeur. */
      const bouge = evenement => {
        const dx = evenement.clientX - departX,
          dy = evenement.clientY - departY;
        if (!parti && Math.hypot(dx, dy) < 4) return;
        if (!parti) {
          parti = true;
          box.classList.add("glisse");
          try {
            box.setPointerCapture(e.pointerId);
          } catch {
            // pointeur déjà relâché : le glissé continue sans capture
          }
        }
        box.scrollLeft = departGauche - dx;
        box.scrollTop = departHaut - dy;
        evenement.preventDefault();
      };
      /** Termine le glissement : retire les écouteurs posés au début. */
      const fin = () => {
        box.classList.remove("glisse");
        box.removeEventListener("pointermove", bouge);
        box.removeEventListener("pointerup", fin);
        box.removeEventListener("pointercancel", fin);
      };
      box.addEventListener("pointermove", bouge);
      box.addEventListener("pointerup", fin);
      box.addEventListener("pointercancel", fin);
    });
  },
  /* toutes les fenêtres PDF : contrôle des pages visibles */
  verifierTout() {
    let n = 0;
    for (const fenetre of Object.values(this.fenetres)) if (fenetre.verifierPages?.()) n++;
    return n;
  },
  /* pages : les dessins d'un PDF ou les feuilles d'un Word (data-p) */
  nbPages(fenetre) {
    return fenetre.pdf?.numPages || fenetre.nb || 0;
  },
  /** Met à jour « page / total » d'après la partie visible. */
  majPage(fenetre) {
    const box = $(".fdPdf, .fdWord", fenetre.p),
      indicateur = $(".fenetreDocumentPage", fenetre.p),
      nombre = this.nbPages(fenetre);
    if (!box?.clientHeight || !indicateur || !nombre) return;
    const mid = box.scrollTop + box.clientHeight / 3;
    let n = 1;
    box.querySelectorAll("[data-p]").forEach(bouton => {
      if (bouton.offsetTop <= mid) n = +bouton.dataset.p;
    });
    fenetre.page = n;
    indicateur.textContent = `${n} / ${nombre}`;
  },
  /** Fait défiler jusqu'à la page suivante (sens > 0) ou précédente. */
  allerPage(fenetre, sens) {
    const box = $(".fdPdf, .fdWord", fenetre.p);
    if (!box) return;
    const toilePage = box.querySelector(
      `[data-p="${Math.max(1, Math.min(this.nbPages(fenetre), (fenetre.page || 1) + sens))}"]`
    );
    if (toilePage) box.scrollTo({ top: toilePage.offsetTop - 16, behavior: "smooth" });
  },
  /* Word : une feuille par page. Avec les sauts notés par Word (ou forcés), on les suit ; sinon on remplit
     des feuilles au format A4 à la largeur affichée (un paragraphe ou un tableau n'est jamais coupé). */
  paginerWord(fenetre) {
    const zone = this.zone(fenetre),
      src = $(".fdWord .vzWord", zone);
    if (!src) return;
    const blocs = [...src.children],
      feuilles = [],
      /** Crée une nouvelle feuille de page Word et l'ajoute à la liste. */
      neuve = () => {
        const feuille = el("div", { class: "vzWord vzPage", style: `--vz:${fenetre.z}` });
        feuilles.push(feuille);
        return feuille;
      };
    let courant = neuve();
    fenetre.wordSauts = !!src.querySelector(".dxSaut");
    if (fenetre.wordSauts) {
      for (const bloc of blocs) {
        const sauts = [...bloc.querySelectorAll(".dxSaut")].map(x => x.dataset.t);
        if (sauts.some(type => type !== "p") && courant.childElementCount) courant = neuve();
        courant.append(bloc);
        if (sauts.includes("p")) courant = neuve();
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
      feuille.dataset.p = i + 1;
      feuille.setAttribute("aria-label", `Page ${i + 1} sur ${feuillesGardees.length}`);
    });
    src.replaceWith(...feuillesGardees);
    fenetre.nb = feuillesGardees.length;
    fenetre.page = Math.min(fenetre.page || 1, fenetre.nb);
  },
  /* plus grand (k > 0), plus petit (k < 0), ou taille d'origine (k = 0), entre 40 % et 400 % */
  zoomer(fenetre, k) {
    const facteur = k > 0 ? 1.25 : 0.8;
    fenetre.z = k === 0 ? 1 : Math.max(0.4, Math.min(4, fenetre.z * facteur));
    this.rendre(fenetre, true);
  },
  /* petite barre de verre en bas de la fenêtre : pages, taille, plein cadre, lecture en couleur, documents voisins */
  barre(fenetre) {
    const barre = $(".fdBar", fenetre.p);
    if (!barre) return;
    const doc = fenetre.d,
      pdf = fenetre.pdf,
      liste = doc.liste?.length > 1,
      nombre = this.nbPages(fenetre);
    // un bouton de la barre : son pictogramme, puis son libellé s'il en a un
    const bouton = (attr, icone, tit, libelle = "") =>
      html`<button ${attr} title="${tit}" aria-label="${tit}">${html.brut(svg(icone))}${libelle && html`<span>${libelle}</span>`}</button>`;
    // les groupes de boutons : présenter, pages, taille, plein cadre, au tableau
    const separation = html`<span class="fdSep"></span>`;
    const presenter = bouton(html`data-fd="pres" class="fdPres"`, "presenter", PRESENTER, "Présenter");
    const numero = html`<span class="fenetreDocumentPage">${fenetre.page || 1} / ${nombre}</span>`;
    const pages = html`${bouton(html`data-fd="pp"`, "precedent", "Page précédente")}${numero}${bouton(html`data-fd="ps"`, "suivant", "Page suivante")}`;
    const pourcentage = html`<button data-fd="z0" class="fdPct" title="Taille d'origine (toute la largeur de la fenêtre)"
      >${Math.round(fenetre.z * 100)} %</button>`;
    const taille = html`${bouton(html`data-fd="moins"`, "zoomMoins", "Plus petit")}${pourcentage}${bouton(html`data-fd="plus"`, "zoomPlus", "Plus grand")}`;
    const pleinCadre = bouton(html`data-fd="grand"`, "pleinEcran", PLEIN_CADRE);
    const auTableau = bouton(html`data-fd="lec" class="fdLec"`, "abc", AU_TABLEAU, "Au tableau");
    const precedent = bouton(html`data-fd="prec"`, "precedent", "Document précédent"),
      suivant = bouton(html`data-fd="suiv"`, "suivant", "Document suivant");
    barre.innerHTML = html`${liste ? precedent : ""}
      ${pdf ? html`${presenter}${separation}` : ""}
      ${nombre ? html`${pages}${separation}` : ""}
      ${taille}
      ${separation}${pleinCadre}
      ${/\.(pdf|docx)$/i.test(doc.nom || "") ? auTableau : ""}
      ${liste ? suivant : ""}`;
    // chaque bouton fait son action
    barre.querySelectorAll("[data-fd]").forEach(
      element =>
        (element.onclick = () => {
          const action = element.dataset.fd;
          if (action === "moins") this.zoomer(fenetre, -1);
          else if (action === "plus") this.zoomer(fenetre, 1);
          else if (action === "z0") this.zoomer(fenetre, 0);
          else if (action === "pres") Presentation.ouvrir(fenetre);
          else if (action === "pp") this.allerPage(fenetre, -1);
          else if (action === "ps") this.allerPage(fenetre, 1);
          else if (action === "grand") {
            Panneaux.agrandir(fenetre.p);
            element.classList.toggle("on", fenetre.p.classList.contains("grand"));
          } else if (action === "lec") this.versLecture(fenetre);
          else if (action === "prec" || action === "suiv") this.voisin(fenetre, action === "suiv" ? 1 : -1);
        })
    );
    $('[data-fd="grand"]', barre)?.classList.toggle("on", fenetre.p.classList.contains("grand"));
  },
  /* le texte du document dans Tableau › Lecture (couleurs, fluence) : par son chemin dans le dossier, sinon le fichier lui-même */
  async versLecture(fenetre) {
    const doc = fenetre.d;
    const lecture = Docs.tableaux.lecture; // Tableau › Lecture s'inscrit auprès des documents
    if (doc.dossier) return lecture.ouvrirDoc(doc.dossier, doc.nom);
    const fichier = await this.lireFichier(doc);
    lecture.ouvrirFichierLibre(new File([fichier], doc.nom, { type: fichier.type }));
    lecture.ouvrirSource({ type: "fichier", nom: doc.nom });
  },
  /** Ouvre le document précédent ou suivant du dossier, dans une nouvelle fenêtre à la place de celle-ci. */
  async voisin(fenetre, sens) {
    const listeDocs = fenetre.d.liste,
      i = listeDocs.findIndex(doc => doc.nom === fenetre.d.nom),
      suivant = listeDocs[(i + sens + listeDocs.length) % listeDocs.length];
    if (!suivant) return;
    Panneaux.fermer(fenetre.id);
    this.ouvrir({ ...fenetre.d, nom: suivant.nom, fichier: await suivant.h.getFile() });
  },
};
/* contrôle des pages PDF : au retour sur l'appli (veille, autre fenêtre) et toutes les 10 secondes */
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") FenDoc.verifierTout();
});
addEventListener("focus", () => FenDoc.verifierTout());
addEventListener("pageshow", () => FenDoc.verifierTout());
Cadence.chaque(10, () => FenDoc.verifierTout(), { visible: true });

export { FenDoc };
