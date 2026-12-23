/* Visionneuse, le lecteur : mise à l'échelle, zoom, pas à pas, dessin d'une page de PDF, barre et menu de zoom (partie de
   Visionneuse).
   Couche : fonctions (documents/). Emploie documents.js (l'objet Visionneuse, auquel ce fichier ajoute ses membres) et le
     socle (préférences, panneaux, vues). Les PDF s'ouvrent en fenêtre (FenDoc) : ce lecteur garde les réglages et les
     raccourcis.
   Données : préférence « docZoom » (zoom retenu) par Visionneuse.retenirZoom.
   Accroches : aucune.
   Pourquoi ainsi : Visionneuse tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par
     « Visionneuse.nom » ou « this », jamais par une importation de ce module (il se charge après documents.js). */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { montrerJournee } from "../coeur/vues.js";
import { Docs, Visionneuse } from "./documents.js";

/** Les paliers de zoom du lecteur (1 = 100 %). */
const ZOOMS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];

/** Un élément de la page déjà construite (il existe : l'écran vient d'être dessiné).
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {HTMLInputElement} */
const element = (selecteur, racine = document) => /** @type {HTMLInputElement} */ ($(selecteur, racine));
/** @typedef {import("./documents.js").MembresDeVisionneuse} MembresDeVisionneuse */
/** Un point de l'écran autour duquel zoomer. @typedef {{x: number, y: number}} Ancre */
/** Les membres que le lecteur ajoute à la visionneuse.
 *  @typedef {{ajuste: (w: number, h: number) => {page: number, largeur: number}, zEffectif: () => number,
 *    echelle: () => number, poser: (e: HTMLElement) => void, majGlisse: () => void,
 *    rendrePdf: (haut?: boolean) => Promise<void>, aller: (n: number) => void,
 *    zoomer: (mode: string, zoom?: ?number, ancre?: ?Ancre) => void, pas: (sens: number, ancre?: Ancre) => void,
 *    zoom: () => void, retenirZoom: () => void, brancherStage: () => void, voisin: (n: number) => void,
 *    menuZoom: () => void, pagesDeLaBarreHtml: (pdf: DocumentPdf) => MorceauHtml,
 *    zoomDeLaBarreHtml: (pourcentage: number) => MorceauHtml, barre: () => void, recadrer: () => void,
 *    fermerDoc: () => void}} MembresDuLecteur */
Visionneuse.declarerPartie(
  /** @type {Partial<MembresDeVisionneuse> & ThisType<MembresDeVisionneuse>} */ ({
    /* échelle d'affichage (pixels écran par unité du document) */
    ajuste(w, h) {
      const scene = /** @type {HTMLElement} */ ($("#sceneDuDocument")),
        largeurDispo = scene.clientWidth - 40,
        hauteurDispo = scene.clientHeight - 110;
      return { page: Math.min(largeurDispo / w, hauteurDispo / h), largeur: largeurDispo / w };
    },
    /** Le zoom réel du document : la page entière, la largeur de l'écran, ou le zoom libre choisi. */
    zEffectif() {
      if (!this.nat) return 1;
      const ajustement = this.ajuste(this.nat.w, this.nat.h);
      if (this.mode === "largeur") return ajustement.largeur / ajustement.page;
      return this.mode === "page" ? 1 : this.facteurZoom;
    },
    /** Les pixels à l'écran par unité du document, au zoom choisi. */
    echelle() {
      const ajustement = this.ajuste(
        /** @type {{w: number, h: number}} */ (this.nat).w,
        /** @type {{w: number, h: number}} */ (this.nat).h
      );
      return ajustement.page * this.zEffectif();
    },
    /** Donne à l'élément (image ou page PDF) sa taille d'affichage selon le zoom. */
    poser(e) {
      const echelle = this.echelle();
      e.style.width = Math.round(/** @type {{w: number, h: number}} */ (this.nat).w * echelle) + "px";
      e.style.height = Math.round(/** @type {{w: number, h: number}} */ (this.nat).h * echelle) + "px";
      this.majGlisse();
    },
    /** Marque la zone d'affichage comme « à glisser » quand le document dépasse de l'écran. */
    majGlisse() {
      const scene = /** @type {HTMLElement} */ ($("#sceneDuDocument"));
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
      const scene = /** @type {HTMLElement} */ ($("#sceneDuDocument"));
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
        scene.replaceChildren(toile);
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
      const scene = /** @type {HTMLElement} */ ($("#sceneDuDocument")),
        image = scene.querySelector("canvas,img");
      if (!image || !this.nat) return;
      const ajustement = this.ajuste(this.nat.w, this.nat.h);
      if (mode === "libre") zoom = Math.min(Math.max(/** @type {number} */ (zoom), 0.3), 6);
      const rectElement = image.getBoundingClientRect(),
        rectScene = scene.getBoundingClientRect();
      const ancreX = ancre?.x ?? rectScene.left + rectScene.width / 2,
        ancreY = ancre?.y ?? rectScene.top + (rectScene.height - 90) / 2;
      const fractionX = (ancreX - rectElement.left) / rectElement.width,
        fractionY = (ancreY - rectElement.top) / rectElement.height;
      this.mode = mode;
      if (mode === "libre") this.facteurZoom = /** @type {number} */ (zoom);
      else this.facteurZoom = mode === "largeur" ? ajustement.largeur / ajustement.page : 1;
      this.poser(image); // agrandissement immédiat (un peu flou)…
      const rectApres = image.getBoundingClientRect();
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
          ? (ZOOMS.find((/** @type {number} */ palier) => palier > zoom * 1.02) ?? 6)
          : ([...ZOOMS].reverse().find((/** @type {number} */ palier) => palier < zoom / 1.02) ?? 0.3);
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
        if (this.mode !== "page") memoire[this.nom] = { mode: this.mode, zoom: +this.facteurZoom.toFixed(3) };
        const cles = Object.keys(memoire);
        while (cles.length > 80) delete memoire[/** @type {string} */ (cles.shift())];
        Prefs.ecrire({ docZoom: memoire });
      }, 800);
    },
    /* glisser pour se déplacer dans un document agrandi · Ctrl + molette (ou pincement du pavé tactile) pour zoomer · double-clic : page entière ↔ largeur */
    brancherStage() {
      const scene = /** @type {ElementDePage & {_branche?: boolean}} */ ($("#sceneDuDocument"));
      // une seule fois : la scène reste en place d'un document à l'autre, un second branchement doublerait les gestes
      if (scene._branche) return;
      scene._branche = true;
      // glisser : on retient où la souris a saisi le document et le défilement de départ (au doigt, le navigateur défile seul)
      /** @type {?{ x: number, y: number, defilementGauche: number, defilementHaut: number }} */
      let prise = null;
      scene.addEventListener("pointerdown", evenement => {
        if (
          evenement.button !== 0 ||
          evenement.pointerType === "touch" ||
          !scene.classList.contains("glisse") ||
          /** @type {HTMLInputElement} */ (evenement.target).closest(".documentMessage")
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
          this.zoomer(Math.abs(zoom - 1) < 0.03 ? "page" : "libre", zoom, {
            x: evenement.clientX,
            y: evenement.clientY,
          });
        },
        { passive: false }
      );
    },
    /** Ouvre le document précédent (n < 0) ou suivant (n > 0) du dossier. */
    voisin(n) {
      if (!this.liste?.length) return;
      const i = this.liste.findIndex(fichier => fichier.nom === this.nom);
      const suivant = this.liste[(i + n + this.liste.length) % this.liste.length];
      /** @type {FichierDeLaClasse} */ (suivant.h)
        .getFile()
        .then((/** @type {File} */ fichier) => this.ouvrirFichier(fichier, this.liste, suivant.nom));
    },
    /** Ouvre ou ferme le menu des tailles de zoom proposées. */
    menuZoom() {
      // un second appel referme le menu s'il est déjà ouvert
      let menu = $(".menuDuZoom");
      if (menu) return menu.remove();
      const zoom = this.zEffectif();
      menu = el(
        "div",
        { class: "menuDuZoom" },
        html`${[0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4].map(
          (/** @type {number} */ palier) =>
            html`<button data-zoom-palier="${palier}" class="${this.mode !== "largeur" && Math.abs(palier - zoom) < 0.01 ? "on" : ""}">${Math.round(palier * 100)} %</button>`
        )}`
      );
      // centrer le menu sous le bouton de pourcentage, sans sortir de la fenêtre à gauche
      element("#vueDocument").append(menu);
      const rectPct = element("#documentZoomPourcentage").getBoundingClientRect(),
        rectVisionneuse = element("#vueDocument").getBoundingClientRect();
      menu.style.left =
        Math.max(8, rectPct.left - rectVisionneuse.left + rectPct.width / 2 - menu.offsetWidth / 2) + "px";
      // choisir une taille : 100 % veut dire « page entière », les autres sont des tailles libres
      menu.querySelectorAll("[data-zoom-palier]").forEach(
        element =>
          (element.onclick = () => {
            const zoomChoisi = Number(element.dataset.zoomPalier);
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
              if (
                menu.isConnected &&
                /** @type {HTMLInputElement} */ (evenement.target).closest(".menuDuZoom,#documentZoomPourcentage")
              )
                return;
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
      const precedente = html`<button id="documentPagePrecedente" ${this.page <= 1 ? html`disabled` : ""} title="Page précédente">${svg("precedent")}</button>`;
      const suivante = html`<button id="documentPageSuivante" ${this.page >= pdf.numPages ? html`disabled` : ""} title="Page suivante">${svg("suivant")}</button>`;
      return html`${precedente}<span class="documentPages">${this.page} / ${pdf.numPages}</span>${suivante}`;
    },
    /* la barre, une fois la taille d'origine connue : moins, curseur, plus, pourcentage, page entière, largeur */
    zoomDeLaBarreHtml(pourcentage) {
      return html`<span class="documentZoom"><button id="visionneuseReduire" title="Réduire (touche moins)">${svg("zoomMoins")}</button>
        <input type="range" id="visionneuseCurseur" min="30" max="500" step="5" value="${Math.min(500, Math.max(30, pourcentage))}" title="Taille du document">
        <button id="visionneuseAgrandir" title="Agrandir (touche plus)">${svg("zoomPlus")}</button>
        <button id="documentZoomPourcentage" class="documentZoomBouton" title="Choisir une taille (100 % = page entière)">${pourcentage} %</button></span>
      <button id="visionneusePage" class="${this.mode === "page" ? "on" : ""}" title="Page entière (touche 0)">${svg("pleinEcran")} Page</button>
      <button id="visionneuseLargeur" class="${this.mode === "largeur" ? "on" : ""}" title="Toute la largeur de l'écran">${svg("flecheDouble")} Largeur</button>`;
    },
    /** Dessine la barre du document : titre, pages, zoom, boutons précédent et suivant, fermeture. */
    barre() {
      // construire la barre : titre, pages (PDF seulement), zoom, voisins, fermeture
      const barreDoc = /** @type {HTMLElement} */ ($("#barreDuDocument"));
      const pdf = this.pdf,
        // les boutons de taille n'apparaissent qu'une fois le document chargé (taille d'origine connue)
        chargee = !!this.nat;
      const zoom = this.zEffectif(),
        pourcentage = Math.round(zoom * 100);
      const plusieurs = /** @type {number} */ (this.liste?.length) > 1;
      const lectureEnCouleur = html`<button id="documentOuvrirEnLecture"
      title="Afficher le texte de ce PDF dans Tableau › Lecture : syllabes en couleur, ponts, lettres muettes"
      >${svg("abc", "iconeSvg iconeDansTexte")}Lecture en couleur</button>`;
      barreDoc.innerHTML = html`${plusieurs ? html`<button id="visionneusePrecedent" title="Document précédent">${svg("precedent")}</button>` : ""}
      <span class="nomDuDocument">${this.nom}</span>
      ${pdf ? this.pagesDeLaBarreHtml(pdf) : ""}
      ${chargee ? this.zoomDeLaBarreHtml(pourcentage) : ""}
      ${pdf && this.dossier ? lectureEnCouleur : ""}
      ${plusieurs ? html`<button id="visionneuseSuivant" title="Document suivant">${svg("suivant")}</button>` : ""}
      <button id="documentFermer" title="Fermer le document">${svg("fermer")}</button>`;
      // brancher les boutons (certains n'existent pas selon le document : d'où « ?. »)
      $("#documentPagePrecedente")?.addEventListener("click", () => this.aller(-1));
      $("#documentPageSuivante")?.addEventListener("click", () => this.aller(1));
      $("#documentOuvrirEnLecture")?.addEventListener("click", () =>
        /** @type {import("./documents.js").LectureDesDocuments} */ (Docs.tableaux.lecture).ouvrirDoc(
          /** @type {string[]} */ (this.dossier),
          this.nom
        )
      );
      $("#visionneusePrecedent")?.addEventListener("click", () => this.voisin(-1));
      $("#visionneuseSuivant")?.addEventListener("click", () => this.voisin(1));
      if (chargee) {
        element("#visionneuseReduire").onclick = () => this.pas(-1);
        element("#visionneuseAgrandir").onclick = () => this.pas(1);
        element("#visionneusePage").onclick = () => this.zoomer("page");
        element("#visionneuseLargeur").onclick = () => this.zoomer("largeur");
        element("#documentZoomPourcentage").onclick = () => this.menuZoom();
        // le curseur : posé sur 100 %, il revient à « page entière »
        const curseur = /** @type {HTMLInputElement} */ ($("#visionneuseCurseur"));
        curseur.oninput = () => {
          const zoomCurseur = +curseur.value / 100;
          element("#documentZoomPourcentage").textContent = curseur.value + " %";
          this.zoomer(Math.abs(zoomCurseur - 1) < 0.001 ? "page" : "libre", zoomCurseur);
        };
        curseur.onchange = () => curseur.blur();
      }
      element("#documentFermer").onclick = () => montrerJournee();
    },
    /* après un changement de taille de l'écran : on garde le même mode */
    recadrer() {
      const e = $("#sceneDuDocument")?.querySelector("canvas,img");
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
      element("#sceneDuDocument").replaceChildren();
      $(".menuDuZoom")?.remove();
      document.body.classList.remove("focus");
    },
  })
);
