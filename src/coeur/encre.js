/* =====================================================================
   ENCRE — écrire au stylet, au doigt ou à la souris.
   Moteur commun aux Tableaux (tableaux/encre-tableaux.js : encre gardée avec le tableau) et à la surcouche des
   autres écrans (tableaux/surcouche.js : encre gardée le temps de la session).
   · Une « feuille » = deux toiles posées sur un élément hôte : la toile des traits finis et, au-dessus, celle des
     traits en cours (redessinée à chaque image). Seule la seconde prend le stylet, et seulement quand un outil est pris.
   · Chaque contact est suivi à part (pointerId) : deux élèves écrivent ensemble. Pendant qu'un stylet écrit, le doigt
     n'écrit pas ; un contact très large (une paume posée) est ignoré.
   · Un trait : {outil:"s" stylo | "h" surligneur, couleur, epaisseur (millièmes de la hauteur de l'hôte),
     valeursParPoint:2 ou 3, points:"x,y,x,y…" ou "x,y,w,…"} ; x et y en dix-millièmes de la largeur et de la hauteur de l'hôte, w = pression du
     stylet (50 = appui moyen), seulement pour un stylet (valeursParPoint:3). Les points sont lissés, puis tracés en courbes.
   · La gomme coupe les traits sous son cercle (les morceaux restent) ; l'aperçu du cercle suit le stylet.
   · Les réglages des outils (mine, couleur, épaisseur, taille de la gomme) sont ceux du poste (navigateur).
   =====================================================================
   Couche : socle (coeur/). Emploie temps.js et les icônes ; employé par la surcouche d'écriture et les tableaux (mode TBI).
   Données : clé du navigateur PREFIXE_DES_CLES + « -encre » (stylo, couleurs, épaisseurs) ; les traits sont gardés par l'hôte de la feuille.
   Accroches : aucune.
   Pourquoi ainsi : les méthodes d'une feuille sont communes (FEUILLE_ENCRE, le propriétaire des traits dans this.proprietaire) au lieu d'être
     recréées dans une fonction de 225 lignes ; les gestes sont coupés en contact, bouger, lever. */
import { COULEURS_COMMUNES } from "./coeur-couleurs.js";
import { ConversionNoms } from "./conversion-noms.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { gommerTraits, tracerTrait } from "./encre-traits.js";
import { svg } from "./icones.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { $, el } from "./page.js";

/** Les deux sortes de mine. @typedef {"stylo" | "surligneur"} MineDEncre */
/** Les réglages d'une mine : sa couleur et le rang de son épaisseur. @typedef {{couleur: string, epaisseur: number}} ReglageDUneMine */
/** Les réglages des outils d'encre, propres au poste : la mine prise, ses réglages, le rang de la gomme.
 *  @typedef {{mine: MineDEncre, stylo: ReglageDUneMine, surligneur: ReglageDUneMine, gomme: number}} ReglageDeLEncre */
/** Le propriétaire des traits d'une feuille : lire, écrire, et l'outil pris (« stylo », « surligneur », « gomme » ou aucun).
 *  @typedef {{lire: () => TraitEncre[], ecrire: (traits: TraitEncre[]) => void, outil: () => ?string}} ProprietaireDesTraits */
/** Un contact (doigt, stylet, souris) qui trace un trait : le trait en cours, avec son dernier point lissé (der).
 *  @typedef {{outil: string, couleur: string, epaisseur: number, valeursParPoint: number, points: number[], der: ?number[],
 *    stylet: boolean}} ContactEnCours */
/** Les traits d'une feuille, tels qu'ils sont gardés. @typedef {import("./encre-traits.js").TraitEncre} TraitEncre */

/** @type {Record<MineDEncre, string[]>} */
const ENCRE_COULEURS = {
  stylo: [
    COULEURS_COMMUNES.encre,
    COULEURS_COMMUNES.rouge,
    COULEURS_COMMUNES.bleu,
    COULEURS_COMMUNES.vert,
    COULEURS_COMMUNES.orange,
    COULEURS_COMMUNES.violet,
  ],
  surligneur: ["#ffd400", "#7ee07e", "#ff8cc6", "#7cc8ff"],
};
/** @type {Record<MineDEncre, number[]>} */
const ENCRE_EPAISSEURS = { stylo: [3, 6, 12], surligneur: [16, 28, 44] }; // en pixels, sur un écran de 1080 lignes
const ENCRE_GOMMES = [12, 24, 48]; // rayons, en pixels
/** La palette de la gomme : ses trois tailles, et « Toute l'encre » quand l'écran le permet.
 *  @param {ReglageDeLEncre} reglage @param {boolean} tout */
function paletteDeLaGommeHtml(reglage, tout) {
  // une taille de gomme : un rond plus ou moins grand
  const taille = (/** @type {number} */ gomme, /** @type {number} */ i) => {
    const grandeur = ["fine", "moyenne", "large"][i];
    return (
      `<button type="button" class="enTaille${reglage.gomme === i ? " on" : ""}" data-gomme="${i}" title="Gomme ${grandeur}" aria-label="Gomme ${grandeur}">` +
      `<i style="width:${8 + i * 7}px;height:${8 + i * 7}px"></i></button>`
    );
  };
  const toutEffacer =
    `<span class="separateurMenuDuDock"></span><button type="button" data-etout title="Effacer toute l'encre de cet écran (Annuler la remet)">` +
    `${svg("corbeille")}Toute l'encre</button>`;
  return ENCRE_GOMMES.map(taille).join("") + (tout ? toutEffacer : "");
}
/** La palette pour écrire : stylo ou surligneur, ses couleurs, ses épaisseurs. @param {ReglageDeLEncre} reglage */
function paletteDeLEcritureHtml(reglage) {
  const mine = reglage.mine,
    k = reglage[mine];
  const mines =
    `<button type="button" data-emine="stylo" class="${mine === "stylo" ? "on" : ""}" title="Stylo">${svg("stylo")}Stylo</button>` +
    `<button type="button" data-emine="surligneur" class="${mine === "surligneur" ? "on" : ""}" title="Surligneur : trait large et transparent">` +
    `${svg("surligner")}Surligneur</button><span class="separateurMenuDuDock"></span>`;
  const couleur = (/** @type {string} */ teinte) =>
    `<button type="button" class="echantillonCouleur${k.couleur === teinte ? " on" : ""}" data-couleur-encre="${teinte}" style="--sw:${teinte}" ` +
    `title="Cette couleur" aria-label="Couleur"></button>`;
  // une épaisseur : un carré plus ou moins grand (plus grand pour le surligneur)
  const epaisseur = (/** @type {number} */ valeur, /** @type {number} */ i) => {
    const grosseur = ["fine", "moyenne", "épaisse"][i],
      cote = mine === "stylo" ? 6 + i * 4 : 10 + i * 4;
    return (
      `<button type="button" class="enTaille${k.epaisseur === i ? " on" : ""}" data-epaisseur-encre="${i}" title="Épaisseur ${grosseur}" aria-label="Épaisseur ${grosseur}">` +
      `<i style="width:${cote}px;height:${cote}px"></i></button>`
    );
  };
  return (
    mines +
    ENCRE_COULEURS[mine].map(couleur).join("") +
    `<span class="separateurMenuDuDock"></span>` +
    ENCRE_EPAISSEURS[mine].map(epaisseur).join("")
  );
}
/** Les données propres à chaque feuille d'encre : son propriétaire, son hôte, ses toiles (base : les traits finis ; vif : le
 *  trait en cours), les contacts en cours, le nombre de stylets posés, le contact de la gomme, la copie des traits que la
 *  gomme travaille, l'image demandée, l'observateur de taille, le rond de la gomme (vue).
 *  @typedef {{proprietaire: ProprietaireDesTraits, hote: ?HTMLElement, base: ?HTMLCanvasElement,
 *    vif: ?HTMLCanvasElement, encours: Map<number, ContactEnCours>, stylets: number, gomme: ?number,
 *    travail: ?TraitEncre[], _img: number, _ro: ?ResizeObserver, vue: ?HTMLElement}} DonneesDeLaFeuille */
/** Les méthodes communes à toutes les feuilles (décrites une à une plus bas).
 *  @typedef {{dpr: () => number, monter: (h: HTMLElement) => void, detacher: () => void,
 *    taille: () => {w: number, h: number}, dessiner: (traits?: ?TraitEncre[]) => void, dessinerVif: () => void,
 *    demander: () => void, majOutil: () => void, trait: (contact: ContactEnCours) => TraitEncre,
 *    placeDe: (evenement: PointerEvent) => number[], montrerGomme: (evenement: PointerEvent) => void,
 *    paume: (evenement: PointerEvent) => boolean, brancher: () => void, contact: (evenement: PointerEvent) => void,
 *    bouger: (evenement: PointerEvent) => void, lever: (evenement: PointerEvent) => void,
 *    ajouter: (contact: ContactEnCours, evenement: PointerEvent) => void,
 *    effacer: (evenement: PointerEvent) => void}} MethodesDeLaFeuille */
/** Une feuille d'encre, posée sur un hôte. @typedef {DonneesDeLaFeuille & MethodesDeLaFeuille} FeuilleDEncre */

/** Une feuille d'encre (Encre.feuille) : ses méthodes, communes à toutes les feuilles ; `this.proprietaire` est le propriétaire des traits (lire, écrire, outil pris),
   {lire() → traits, ecrire(traits), outil() → "stylo" | "surligneur" | "gomme" | null}. Sorties de Encre.feuille (une fonction de 225 lignes), les données de chaque feuille restant les siennes.
 *  @type {MethodesDeLaFeuille & ThisType<FeuilleDEncre>} */
const FEUILLE_ENCRE = {
  /** La densité de pixels de l'écran, au plus 2. */
  dpr() {
    return Math.min(devicePixelRatio || 1, 2);
  },
  /** Pose les deux toiles de dessin sur un élément. @param {HTMLElement} h */
  monter(h) {
    if (!this.base) {
      this.base = el("canvas", { class: "enToile", "aria-hidden": "true" });
      this.vif = el("canvas", { class: "enToile enVivant", "aria-hidden": "true" });
      this.vue = el("div", { class: "enGommeVue", "aria-hidden": "true" });
      this.brancher();
    }
    if (this.hote !== h) {
      this.hote = h;
      this._ro?.disconnect();
      this._ro = new ResizeObserver(() => this.dessiner());
      this._ro.observe(h);
    }
    if (this.base.parentNode !== h)
      h.append(this.base, /** @type {HTMLElement} */ (this.vif), /** @type {HTMLElement} */ (this.vue));
    this.majOutil();
    this.dessiner();
  },
  /** Retire les toiles de dessin. */
  detacher() {
    this._ro?.disconnect();
    this._ro = null;
    this.hote = null;
    [this.base, this.vif, this.vue].forEach(calque => calque?.remove());
    this.encours.clear();
  },
  /** La taille de l'hôte, en pixels. */
  taille() {
    const h = this.hote;
    return h ? { w: h.clientWidth, h: h.clientHeight } : { w: 0, h: 0 };
  },
  /** Met toutes les toiles à la taille de l'hôte, puis dessine tous les traits. @param {?TraitEncre[]} [traits] */
  dessiner(traits) {
    if (traits === undefined) traits = this.travail || this.proprietaire.lire(); // (pas de `this` dans une valeur par défaut)
    const toile = this.base,
      { w, h } = this.taille();
    if (!toile || w <= 0 || h <= 0) return; // un hôte caché ne doit rien effacer
    const densite = this.dpr(),
      largeurPx = Math.round(w * densite),
      hauteurPx = Math.round(h * densite);
    for (const calque of /** @type {HTMLCanvasElement[]} */ ([this.base, this.vif]))
      if (calque.width !== largeurPx || calque.height !== hauteurPx) {
        calque.width = largeurPx;
        calque.height = hauteurPx;
      }
    const contexte = /** @type {CanvasRenderingContext2D} */ (toile.getContext("2d"));
    contexte.clearRect(0, 0, largeurPx, hauteurPx);
    for (const trait of traits || []) Encre.tracer(contexte, trait, largeurPx, hauteurPx);
    this.dessinerVif();
  },
  /** Redessine la toile du trait en cours. */
  dessinerVif() {
    const toile = this.vif;
    if (!toile?.width) return;
    const contexte = /** @type {CanvasRenderingContext2D} */ (toile.getContext("2d"));
    contexte.clearRect(0, 0, toile.width, toile.height);
    for (const contact of this.encours.values()) Encre.tracer(contexte, this.trait(contact), toile.width, toile.height);
  },
  /** Demande un nouveau dessin à la prochaine image. */
  demander() {
    if (!this._img)
      this._img = requestAnimationFrame(() => {
        this._img = 0;
        if (this.travail) this.dessiner();
        else this.dessinerVif();
      });
  },
  /** La toile du dessus prend le stylet seulement quand un outil est pris. */
  majOutil() {
    const out = this.proprietaire.outil();
    if (!this.vif) return;
    this.vif.classList.toggle("prend", !!out);
    this.vif.dataset.outil = out || "";
    if (!out) {
      /** @type {HTMLElement} */ (this.vue).classList.remove("on");
      this.encours.clear();
      this.dessinerVif();
    }
  },
  /** Le trait fini, tel qu'il est gardé : les points deviennent une seule chaîne. @param {ContactEnCours} e */
  trait(e) {
    return {
      outil: e.outil,
      couleur: e.couleur,
      epaisseur: e.epaisseur,
      valeursParPoint: e.valeursParPoint,
      points: e.points.join(","),
    };
  },
  /** La position d'un évènement : pixels de l'hôte, puis taille de l'hôte. @param {PointerEvent} evenement */
  placeDe(evenement) {
    const rect = /** @type {HTMLCanvasElement} */ (this.vif).getBoundingClientRect();
    return [evenement.clientX - rect.left, evenement.clientY - rect.top, rect.width, rect.height];
  },
  /** Montre le rond de la gomme sous le pointeur. @param {PointerEvent} evenement */
  montrerGomme(evenement) {
    if (this.proprietaire.outil() !== "gomme") {
      /** @type {HTMLElement} */ (this.vue).classList.remove("on");
      return;
    }
    const rayonGomme = ENCRE_GOMMES[Encre.reglage().gomme],
      [x, y] = this.placeDe(evenement);
    Object.assign(/** @type {HTMLElement} */ (this.vue).style, {
      left: x + "px",
      top: y + "px",
      width: 2 * rayonGomme + "px",
      height: 2 * rayonGomme + "px",
    });
    /** @type {HTMLElement} */ (this.vue).classList.add("on");
  },
  /** Dit si le contact vient de la paume de la main (à ignorer). @param {PointerEvent} evenement */
  paume(evenement) {
    return (
      evenement.pointerType === "touch" &&
      (this.stylets > 0 || Math.max(evenement.width || 0, evenement.height || 0) > 60)
    );
  },
  /** Branche les gestes sur la toile du dessus : contact, mouvement, fin ; Échap et clics ne passent pas dessous. */
  brancher() {
    const toileVive = /** @type {HTMLCanvasElement} */ (this.vif);
    toileVive.addEventListener("pointerdown", evenement => this.contact(evenement));
    toileVive.addEventListener("pointermove", evenement => this.bouger(evenement));
    const fin = (/** @type {PointerEvent} */ evenement) => this.lever(evenement);
    toileVive.addEventListener("pointerup", fin);
    toileVive.addEventListener("pointercancel", fin);
    toileVive.addEventListener("pointerleave", evenement => {
      if (evenement.pointerType === "mouse") /** @type {HTMLElement} */ (this.vue).classList.remove("on");
    });
    /* un clic d'écriture ne doit pas atteindre ce qui est dessous (page suivante d'une présentation…) */
    for (const typeGeste of ["click", "contextmenu"])
      toileVive.addEventListener(typeGeste, evenement => {
        if (this.proprietaire.outil()) {
          evenement.preventDefault();
          evenement.stopPropagation();
        }
      });
  },
  /** Un stylet, un doigt ou la souris touche la toile : un trait commence, ou la gomme. @param {PointerEvent} evenement */
  contact(evenement) {
    const toileVive = /** @type {HTMLCanvasElement} */ (this.vif);
    const out = this.proprietaire.outil();
    if (!out || (evenement.pointerType === "mouse" && evenement.button !== 0) || this.paume(evenement)) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    try {
      toileVive.setPointerCapture(evenement.pointerId);
    } catch (e) {
      JournalErreurs.rattrapee(e, "encre : contact non suivi");
    }
    if (evenement.pointerType === "pen") this.stylets++;
    if (out === "gomme") {
      this.gomme = evenement.pointerId;
      this.travail = [...this.proprietaire.lire()];
      this.effacer(evenement);
      this.montrerGomme(evenement);
      return;
    }
    /* l'épaisseur choisie est en pixels d'un écran de 1080 lignes : gardée en millièmes de la hauteur, elle suit la taille de l'écran */
    const reglage = Encre.reglage(),
      k = reglage.mine;
    /** @type {ContactEnCours} */
    const contact = {
      outil: k === "surligneur" ? "h" : "s",
      couleur: reglage[k].couleur,
      epaisseur: Math.round((ENCRE_EPAISSEURS[k][reglage[k].epaisseur] / 1.08) * 10) / 10,
      valeursParPoint: evenement.pointerType === "pen" && k === "stylo" ? 3 : 2,
      points: [],
      der: null,
      stylet: evenement.pointerType === "pen",
    };
    this.encours.set(evenement.pointerId, contact);
    this.ajouter(contact, evenement);
    this.demander();
  },
  /** Le contact bouge : la gomme efface, le trait s'allonge. @param {PointerEvent} evenement */
  bouger(evenement) {
    this.montrerGomme(evenement);
    if (this.gomme === evenement.pointerId) {
      for (const evenementIntermediaire of evenement.getCoalescedEvents?.() || [evenement])
        this.effacer(evenementIntermediaire);
      return;
    }
    const e = this.encours.get(evenement.pointerId);
    if (!e) return;
    for (const evenementIntermediaire of evenement.getCoalescedEvents?.() || [evenement])
      this.ajouter(e, evenementIntermediaire);
    this.demander();
  },
  /** Le contact se lève (ou est annulé) : le trait ou l'effacement est enregistré. @param {PointerEvent} evenement */
  lever(evenement) {
    if (this.gomme === evenement.pointerId) {
      this.gomme = null;
      const travail = this.travail;
      this.travail = null;
      if (travail && JSON.stringify(travail) !== JSON.stringify(this.proprietaire.lire()))
        this.proprietaire.ecrire(travail);
      this.dessiner();
      if (evenement.pointerType === "pen") this.stylets = Math.max(0, this.stylets - 1);
      return;
    }
    const e = this.encours.get(evenement.pointerId);
    if (!e) return;
    this.encours.delete(evenement.pointerId);
    if (e.stylet) this.stylets = Math.max(0, this.stylets - 1);
    if (evenement.type === "pointercancel" || !e.points.length) {
      this.dessinerVif();
      return;
    }
    const trait = this.trait(e);
    const toile = /** @type {HTMLCanvasElement} */ (this.base);
    Encre.tracer(/** @type {CanvasRenderingContext2D} */ (toile.getContext("2d")), trait, toile.width, toile.height);
    this.dessinerVif();
    this.proprietaire.ecrire([...this.proprietaire.lire(), trait]);
  },
  /** Un point de plus : lissé, en dix-millièmes ; les points trop proches sont fondus. @param {ContactEnCours} e @param {PointerEvent} evenement */
  ajouter(e, evenement) {
    const [x, y, w, h] = this.placeDe(evenement);
    if (!w || !h) return;
    let pointX = x,
      pointY = y;
    if (e.der) {
      const lissage = e.stylet ? 0.75 : 0.6;
      pointX = e.der[0] + (x - e.der[0]) * lissage;
      pointY = e.der[1] + (y - e.der[1]) * lissage;
      if (Math.hypot(pointX - e.der[0], pointY - e.der[1]) < 1.2) return;
    }
    e.der = [pointX, pointY];
    e.points.push(
      Math.round((Math.max(0, Math.min(w, pointX)) / w) * 1e4),
      Math.round((Math.max(0, Math.min(h, pointY)) / h) * 1e4)
    );
    if (e.valeursParPoint === 3)
      e.points.push(Math.round(Math.max(0.05, Math.min(1, evenement.pressure || 0.5)) * 100));
  },
  /** Efface les traits touchés par la gomme. @param {PointerEvent} evenement */
  effacer(evenement) {
    const [x, y, w, h] = this.placeDe(evenement),
      rayonGomme = ENCRE_GOMMES[Encre.reglage().gomme];
    const n = Encre.gommer(this.travail || [], x, y, rayonGomme, w, h);
    if (n) {
      this.travail = n;
      this.demander();
    }
  },
};

/** Les membres de l'encre (voir plus bas, un à un).
 *  @typedef {{cle: string, reglage: () => ReglageDeLEncre, regler: (fonction: (reglage: ReglageDeLEncre) => void) => void,
 *    htmlPalette: (outil: string, tout: boolean) => string, placerPalette: (zone: HTMLElement, tuile: HTMLElement) => void,
 *    brancherPalette: (zone: HTMLElement, apres: () => void, toutEffacer?: () => void) => void,
 *    tracer: (contexte: CanvasRenderingContext2D, trait: TraitEncre, largeurPx: number, hauteurPx: number) => void,
 *    gommer: typeof gommerTraits, feuille: (options: ProprietaireDesTraits) => FeuilleDEncre}} MembresDeLEncre */
/** L'encre (mode TBI) : réglages du stylo, tracer des traits, gommer, feuille(options) : une feuille d'écriture posée sur un hôte.
 *  @type {MembresDeLEncre & ThisType<MembresDeLEncre>} */
const Encre = {
  cle: PREFIXE_DES_CLES + "-encre",
  /* les réglages des outils, propres au poste */
  reglage() {
    /** @type {*} un réglage relu du navigateur : chaque valeur est vérifiée ci-dessous */
    let reglage = {};
    try {
      // un réglage écrit avec les anciens noms courts est relu avec les nouveaux (coeur/conversion-noms.js)
      reglage = ConversionNoms.convertir(
        "navigateur:encre",
        JSON.parse(localStorage.getItem(this.cle) || "{}") || {}
      ).valeur;
    } catch {
      reglage = {};
    }
    /** @type {MineDEncre} */
    const mine = reglage.mine === "surligneur" ? "surligneur" : "stylo",
      borne = (/** @type {number} */ valeur, /** @type {number} */ n) =>
        Number.isInteger(valeur) && valeur >= 0 && valeur < n ? valeur : 1;
    const couleurDe = (/** @type {MineDEncre} */ k) =>
      ENCRE_COULEURS[k].includes(reglage[k]?.couleur) ? reglage[k].couleur : ENCRE_COULEURS[k][0];
    return {
      mine,
      stylo: { couleur: couleurDe("stylo"), epaisseur: borne(reglage.stylo?.epaisseur, 3) },
      surligneur: { couleur: couleurDe("surligneur"), epaisseur: borne(reglage.surligneur?.epaisseur, 3) },
      gomme: borne(reglage.gomme, 3),
    };
  },
  /** Modifie les réglages de l'encre puis les enregistre. */
  regler(fonction) {
    const reglage = this.reglage();
    fonction(reglage);
    try {
      localStorage.setItem(this.cle, JSON.stringify(reglage));
    } catch (e) {
      JournalErreurs.rattrapee(e, "encre : réglages des outils non gardés");
    }
  },
  /* la palette au-dessus de l'outil pris : « ecrire » (stylo ou surligneur, couleurs, épaisseurs) ou « gomme » (tailles) */
  htmlPalette(outil, tout) {
    const reglage = this.reglage();
    return outil === "gomme" ? paletteDeLaGommeHtml(reglage, tout) : paletteDeLEcritureHtml(reglage);
  },
  /* la palette au-dessus du milieu de sa tuile, sans jamais sortir de l'écran (barre placée tout à gauche ou tout à droite) */
  placerPalette(zone, tuile) {
    zone.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
    /* la feuille par-dessus l'écran s'arrête au volet : sa palette aussi */
    const rect = zone.getBoundingClientRect(),
      feuille = zone.closest(".surcoucheCouche")?.getBoundingClientRect(),
      bordGauche = (feuille?.left ?? 0) + 8,
      bordDroit = (feuille?.right ?? innerWidth) - 8,
      depasseADroite = Math.min(0, bordDroit - rect.right),
      decalage = rect.left < bordGauche ? bordGauche - rect.left : depasseADroite;
    if (decalage) zone.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + decalage + "px";
  },
  /* z : la palette ; apres() : redessiner la palette ; toutEffacer() : le bouton « Toute l'encre » */
  brancherPalette(zone, apres, toutEffacer) {
    zone.querySelectorAll("[data-emine]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => (reglage.mine = /** @type {MineDEncre} */ (bouton.dataset.emine)));
          apres();
        })
    );
    zone.querySelectorAll("[data-couleur-encre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => {
            reglage[reglage.mine] = {
              ...reglage[reglage.mine],
              couleur: /** @type {string} */ (bouton.dataset.couleurEncre),
            };
          });
          apres();
        })
    );
    zone.querySelectorAll("[data-epaisseur-encre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => {
            reglage[reglage.mine] = {
              ...reglage[reglage.mine],
              epaisseur: +(/** @type {string} */ (bouton.dataset.epaisseurEncre)),
            };
          });
          apres();
        })
    );
    zone.querySelectorAll("[data-gomme]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => (reglage.gomme = +(/** @type {string} */ (bouton.dataset.gomme))));
          apres();
        })
    );
    $("[data-etout]", zone)?.addEventListener("click", () => toutEffacer?.());
  },
  /* dessine un trait sur un contexte (largeur × hauteur pixels de la toile) ; la gomme coupe les traits qu'elle touche
     (encre-traits.js) */
  tracer(contexte, trait, largeurPx, hauteurPx) {
    tracerTrait(contexte, trait, largeurPx, hauteurPx, ENCRE_COULEURS.stylo[0]);
  },
  gommer: gommerTraits,
  /* une feuille d'encre sur un hôte : options = {lire() → traits, ecrire(traits), outil() → "stylo" | "surligneur" | "gomme" | null} */
  feuille(options) {
    return /** @type {FeuilleDEncre} */ ({
      proprietaire: options,
      hote: null,
      base: null,
      vif: null,
      encours: new Map(),
      stylets: 0,
      gomme: null,
      travail: null,
      _img: 0,
      _ro: null,
      vue: null,
      ...FEUILLE_ENCRE,
    });
  },
};

export { Encre };
