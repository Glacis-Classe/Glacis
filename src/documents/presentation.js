/* Mode présentation des PDF : une présentation enregistrée en PDF se projette page par page, en plein écran, sur fond noir.
     suivante : → ↓ Page suivante (télécommande) Espace Entrée, ou clic sur la page
     précédente : ← ↑ Page précédente Retour arrière, ou clic sur le quart gauche
     Début / Fin : première / dernière page · un numéro puis Entrée : aller à cette page
     N : écran noir · L : pointeur · M : miniatures · Échap : quitter (retour à la fenêtre, même page)
   Couche : fonctions (documents/). Emploie documents.js (libelleDocument) et le socle (AppliBureau, Panneaux).
   Données : aucune ; la page suivante est préparée à l'avance pour un changement immédiat.
   Accroches : Panneaux.garderEchap (Échap quitte la présentation avant de fermer une fenêtre) ; écoute « resize » et
     « fullscreenchange » tant qu'elle est ouverte ; ouverte par le bouton « Présenter » de la fenêtre du PDF ou F5
     (documents/fenetre-document.js) ; tableaux/surcouche.js, demarrage/telecommande.js et accompagnement/assistant.js
     lisent Presentation.actif.
   Pourquoi ainsi : dans l'application de bureau, la fenêtre passe aussi en plein écran (AppliBureau.pleinEcran) et en
     ressort à la fermeture, sauf si elle y était déjà.
   Boucle admise avec documents.js et fenetre-document.js : voir documents.js. */
import { AppliBureau } from "../coeur/appli-bureau.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { libelleDocument } from "./documents.js";

/** Le mode présentation : un PDF projeté page par page en plein écran (clavier, télécommande, clic, miniatures).
 *  `Presentation.ouvrir(f)` présente la fenêtre `f` ; `Presentation.actif` dit si elle est ouverte. */
const Presentation = {
  actif: false,
  pdf: null,
  n: 1,
  f: null,
  ov: null,
  cache: new Map(),
  saisie: "",
  _cacher: 0,
  _jeton: 0,
  /** Ouvre la présentation plein écran d'un PDF, à la page où se trouvait sa fenêtre. */
  ouvrir(fenetre) {
    if (this.actif || !fenetre?.pdf) return;
    this.f = fenetre;
    this.pdf = fenetre.pdf;
    this.n = Math.min(fenetre.page || 1, fenetre.pdf.numPages);
    this.cache.clear();
    this.saisie = "";
    this.actif = true;
    const ecran = (this.ov = el("div", {
      id: "prsMode",
      class: "prsMode",
      tabindex: "-1",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Présentation : " + libelleDocument(fenetre.d),
    }));
    ecran.innerHTML = html`<canvas class="presentationToile" aria-hidden="true"></canvas><div class="prNoir" aria-hidden="true"></div><div class="prPtr" aria-hidden="true"></div>
      <div class="prNum" aria-live="polite"></div><div class="prMini" hidden></div>
      <div class="prBar" role="toolbar" aria-label="Commandes de la présentation">
        <button data-action-presentation="prec" title="Page précédente (flèche gauche)" aria-label="Page précédente">${html.brut(svg("precedent"))}</button>
        <span class="presentationPageNumero"></span>
        <button data-action-presentation="suiv" title="Page suivante (flèche droite)" aria-label="Page suivante">${html.brut(svg("suivant"))}</button>
        <span class="prSep"></span>
        <button data-action-presentation="mini" title="Miniatures (M)" aria-label="Miniatures" aria-pressed="false">${html.brut(svg("grille"))}</button>
        <button data-action-presentation="noir" title="Écran noir (N)" aria-label="Écran noir" aria-pressed="false">${html.brut(svg("ecranNoir"))}</button>
        <button data-action-presentation="ptr" title="Pointeur (L)" aria-label="Pointeur" aria-pressed="false">${html.brut(svg("pointeur"))}</button>
        <span class="prSep"></span>
        <button data-action-presentation="fin" title="Quitter la présentation (Échap)" aria-label="Quitter la présentation">${html.brut(svg("fermer"))}</button>
      </div>`;
    document.body.append(ecran);
    ecran.querySelectorAll("[data-action-presentation]").forEach(
      bouton =>
        (bouton.onclick = evenement => {
          evenement.stopPropagation();
          this.action(bouton.dataset.actionPresentation);
        })
    );
    ecran.addEventListener("keydown", evenement => this.clavier(evenement));
    ecran.addEventListener("pointermove", evenement => this.bouger(evenement));
    ecran.addEventListener("click", evenement => {
      if (evenement.target.closest(".prBar,.prMini")) return;
      evenement.clientX < innerWidth / 4 ? this.aller(this.n - 1) : this.aller(this.n + 1);
    });
    ecran.addEventListener("contextmenu", evenement => {
      evenement.preventDefault();
      this.aller(this.n - 1);
    });
    ecran.addEventListener(
      "wheel",
      evenement => {
        if (evenement.target.closest(".prMini")) return;
        evenement.preventDefault();
        if (Math.abs(evenement.deltaY) > 20) this.aller(this.n + Math.sign(evenement.deltaY));
      },
      { passive: false }
    );
    this._taille = () => {
      this.cache.clear();
      this.afficher();
    };
    addEventListener("resize", this._taille);
    this._plein = () => {
      if (!document.fullscreenElement && this.actif && this._etaitPlein) this.fermer();
      this._etaitPlein = !!document.fullscreenElement;
    };
    document.addEventListener("fullscreenchange", this._plein);
    this._etaitPlein = false;
    ecran.requestFullscreen?.().catch(() => {});
    if (AppliBureau.actif)
      AppliBureau.pleinEcran(true).then(avant => {
        this._bureauAvant = avant;
      }); // application : la fenêtre aussi
    ecran.focus();
    this.afficher();
    this.bouger();
  },
  /** Ferme la présentation et ramène la fenêtre du document à la même page. */
  fermer() {
    if (!this.actif) return;
    this.actif = false;
    this._jeton++;
    removeEventListener("resize", this._taille);
    document.removeEventListener("fullscreenchange", this._plein);
    if (document.fullscreenElement === this.ov) document.exitFullscreen?.().catch(() => {});
    if (AppliBureau.actif && !this._bureauAvant) AppliBureau.pleinEcran(false);
    this.ov?.remove();
    this.ov = null;
    this.cache.clear();
    clearTimeout(this._cacher);
    /* retour à la fenêtre du document, à la même page */
    const fenetre = this.f;
    this.f = null;
    this.pdf = null;
    if (fenetre?.p?.isConnected) {
      const toile = fenetre.p.querySelector(`canvas[data-p="${this.n}"]`),
        box = $(".fdPdf", fenetre.p);
      if (toile && box) box.scrollTop = toile.offsetTop - 16;
      fenetre.p.querySelector('[data-fd="pres"]')?.focus();
    }
  },
  /** Exécute la commande d'un bouton de la barre : page précédente ou suivante, écran noir, pointeur, miniatures,
   *  fin. */
  action(commande) {
    if (commande === "prec") this.aller(this.n - 1);
    else if (commande === "suiv") this.aller(this.n + 1);
    else if (commande === "noir") this.basculer("noir");
    else if (commande === "ptr") this.basculer("ptr");
    else if (commande === "mini") this.miniatures();
    else if (commande === "fin") this.fermer();
  },
  /** Allume ou éteint un état de l'écran (« noir » ou « ptr ») et marque le bouton correspondant ; rend le nouvel
   *  état. */
  basculer(classe, force) {
    const actif = this.ov.classList.toggle(classe, force),
      bouton = $(`[data-action-presentation="${classe}"]`, this.ov);
    bouton?.setAttribute("aria-pressed", String(actif));
    bouton?.classList.toggle("on", actif);
    return actif;
  },
  /** Les touches de la présentation : pages (flèches, Entrée, numéro tapé), écran noir, pointeur, miniatures,
   *  Échap. */
  clavier(evenement) {
    const k = evenement.key;
    evenement.stopPropagation(); // pas de raccourci de l'appli (B : tableau…) pendant la présentation
    if (evenement.ctrlKey || evenement.metaKey || evenement.altKey) return;
    const mini = !this.ov.querySelector(".prMini").hidden;
    if (/^[0-9]$/.test(k)) {
      this.saisie = (this.saisie + k).slice(-4);
      this.montrerNum(`Page ${this.saisie}…`);
      evenement.preventDefault();
      return;
    }
    if (k === "Enter" && this.saisie) {
      const n = +this.saisie;
      this.saisie = "";
      this.aller(n);
      evenement.preventDefault();
      return;
    }
    this.saisie = "";
    if (k === "Escape") {
      evenement.preventDefault();
      return this.echap(mini);
    }
    if (mini && ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Enter", " "].includes(k)) return; // les miniatures se parcourent comme des boutons
    const action = this.actionDeLaTouche(k);
    if (!action) return;
    evenement.preventDefault();
    return action();
  },
  /* Échap ferme d'abord les miniatures, puis l'écran noir, puis la présentation */
  echap(mini) {
    if (mini) return this.miniatures(false);
    if (this.ov.classList.contains("noir")) return this.basculer("noir", false);
    return this.fermer();
  },
  /* ce que fait une touche : changer de page, écran noir, pointeur, miniatures (rien pour une autre touche) */
  actionDeLaTouche(k) {
    const minuscule = k.toLowerCase();
    if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) return () => this.aller(this.n + 1);
    if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) return () => this.aller(this.n - 1);
    if (k === "Home") return () => this.aller(1);
    if (k === "End") return () => this.aller(this.pdf.numPages);
    if (minuscule === "n" || minuscule === "b" || k === ".") return () => this.basculer("noir");
    if (minuscule === "l") return () => this.basculer("ptr");
    if (minuscule === "m") return () => this.miniatures();
    return null;
  },
  /* la barre apparaît au mouvement de la souris, puis s'efface ; le pointeur suit la souris */
  bouger(evenement) {
    const ecran = this.ov;
    if (!ecran) return;
    if (evenement) {
      const pointeur = $(".prPtr", ecran);
      pointeur.style.translate = `${evenement.clientX}px ${evenement.clientY}px`;
    }
    ecran.classList.add("barre");
    clearTimeout(this._cacher);
    this._cacher = setTimeout(() => {
      if (!ecran.matches(":has(.prBar:hover, .prBar:focus-within)")) ecran.classList.remove("barre");
    }, 2500);
  },
  /** Affiche un instant un message au centre (par exemple le numéro de page tapé). */
  montrerNum(texte) {
    const zoneNumero = $(".prNum", this.ov);
    zoneNumero.textContent = texte;
    zoneNumero.classList.add("vu");
    clearTimeout(this._num);
    this._num = setTimeout(() => zoneNumero.classList.remove("vu"), 1200);
  },
  /** Va à la page demandée (ramenée entre 1 et la dernière page) et la dessine. */
  aller(n) {
    if (!this.actif) return;
    n = Math.max(1, Math.min(this.pdf.numPages, n | 0 || 1));
    if (n === this.n && this._dessine === n) return;
    this.n = n;
    this.basculer("noir", false);
    this.afficher();
  },
  /* taille de la page à l'écran : toute la place, sans déformer */
  mesure(pagePdf) {
    const vueUnitaire = pagePdf.getViewport({ scale: 1 }),
      largeur = innerWidth,
      hauteur = innerHeight,
      ratio = Math.min(largeur / vueUnitaire.width, hauteur / vueUnitaire.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1),
      k = Math.min(ratio * dpr, 8192 / Math.max(vueUnitaire.width, vueUnitaire.height));
    return {
      vue: pagePdf.getViewport({ scale: k }),
      w: Math.round(vueUnitaire.width * ratio),
      h: Math.round(vueUnitaire.height * ratio),
    };
  },
  /** Dessine la page n hors écran, à la taille de l'écran ; la garde en mémoire avec ses voisines (±2 pages). */
  async rendu(n) {
    if (this.cache.has(n)) return this.cache.get(n);
    const promesse = (async () => {
      const pagePdf = await this.pdf.getPage(n),
        mesures = this.mesure(pagePdf),
        toile = document.createElement("canvas");
      toile.width = Math.floor(mesures.vue.width);
      toile.height = Math.floor(mesures.vue.height);
      await pagePdf.render({ canvasContext: toile.getContext("2d"), viewport: mesures.vue }).promise;
      return { toile: toile, w: mesures.w, h: mesures.h };
    })();
    this.cache.set(n, promesse);
    promesse.catch(() => this.cache.delete(n));
    /* on ne garde que les pages proches */
    for (const k of this.cache.keys()) if (Math.abs(k - this.n) > 2) this.cache.delete(k);
    return promesse;
  },
  /** Affiche la page courante et prépare la suivante. */
  async afficher() {
    const ecran = this.ov;
    if (!ecran) return;
    const n = this.n,
      jeton = ++this._jeton,
      total = this.pdf.numPages;
    $(".presentationPageNumero", ecran).textContent = `${n} / ${total}`;
    $('[data-action-presentation="prec"]', ecran).disabled = n <= 1;
    $('[data-action-presentation="suiv"]', ecran).disabled = n >= total;
    this.miniActive();
    try {
      const resultat = await this.rendu(n);
      if (jeton !== this._jeton || !this.actif) return;
      const toile = /** @type {HTMLCanvasElement} */ ($(".presentationToile", ecran)),
        x = toile.getContext("2d");
      toile.width = resultat.toile.width;
      toile.height = resultat.toile.height;
      x.drawImage(resultat.toile, 0, 0);
      toile.style.width = resultat.w + "px";
      toile.style.height = resultat.h + "px";
      this._dessine = n;
      if (n < total) this.rendu(n + 1).catch(() => {}); // la suivante, prête à l'avance
    } catch (e) {
      if (jeton === this._jeton) toast("Impossible d'afficher cette page du PDF.", "warn");
    }
  },
  /* bandeau de miniatures, dessinées une fois en petit */
  async miniatures(force) {
    // montrer ou cacher le bandeau (sans consigne, on bascule) et l'état du bouton M
    const zoneMiniatures = $(".prMini", this.ov),
      bouton = $('[data-action-presentation="mini"]', this.ov);
    const affiche = force ?? zoneMiniatures.hidden;
    zoneMiniatures.hidden = !affiche;
    bouton.setAttribute("aria-pressed", String(affiche));
    bouton.classList.toggle("on", affiche);
    // bandeau caché : le focus revient à l'écran de présentation (la miniature qui l'avait disparaît avec le bandeau)
    if (!affiche) {
      this.ov.focus();
      return;
    }
    // première ouverture seulement : un bouton par page, remplis ensuite (le bandeau garde ses miniatures)
    if (!zoneMiniatures.childElementCount) {
      const total = this.pdf.numPages;
      zoneMiniatures.innerHTML = html`${Array.from(
        { length: total },
        (_, i) =>
          html`<button data-n="${i + 1}" aria-label="Page ${i + 1}"><canvas></canvas><span>${i + 1}</span></button>`
      )}`;
      zoneMiniatures.querySelectorAll("[data-n]").forEach(
        element =>
          (element.onclick = evenement => {
            evenement.stopPropagation();
            this.aller(+element.dataset.n);
            this.miniatures(false);
          })
      );
      // dessiner les miniatures une à une, en tâche de fond ; on s'arrête si la présentation est fermée ou change de PDF
      const pdf = this.pdf;
      (async () => {
        for (let i = 1; i <= total; i++) {
          if (!this.actif || this.pdf !== pdf) return;
          const pagePdf = await pdf.getPage(i),
            vueUnitaire = pagePdf.getViewport({ scale: 1 }),
            vueMiniature = pagePdf.getViewport({ scale: 160 / vueUnitaire.width }),
            toile = /** @type {HTMLCanvasElement | null} */ (zoneMiniatures.querySelector(`[data-n="${i}"] canvas`));
          if (!toile) return;
          toile.width = Math.floor(vueMiniature.width);
          toile.height = Math.floor(vueMiniature.height);
          await pagePdf
            .render({ canvasContext: toile.getContext("2d"), viewport: vueMiniature })
            .promise.catch(() => {});
        }
      })().catch(() => {});
    }
    // mettre en valeur la page courante et lui donner le focus pour naviguer aux flèches
    this.miniActive();
    zoneMiniatures.querySelector(`[data-n="${this.n}"]`)?.focus();
  },
  /** Marque dans le bandeau de miniatures la page courante. */
  miniActive() {
    const zoneMiniatures = this.ov && $(".prMini", this.ov);
    if (!zoneMiniatures) return;
    zoneMiniatures
      .querySelectorAll("[data-n]")
      .forEach(element => element.classList.toggle("on", +element.dataset.n === this.n));
  },
};

Panneaux.garderEchap(() => Presentation.actif);

export { Presentation };
