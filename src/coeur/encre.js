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
   Données : clé du navigateur MC + « -encre » (stylo, couleurs, épaisseurs) ; les traits sont gardés par l'hôte de la feuille.
   Accroches : aucune.
   Pourquoi ainsi : les méthodes d'une feuille sont communes (FEUILLE_ENCRE, l'hôte dans this.o) au lieu d'être
     recréées dans une fonction de 225 lignes ; les gestes sont coupés en contact, bouger, lever. */
import { MC } from "./edition.js";
import { $, el } from "./page.js";
import { svg } from "./icones.js";
import { ConversionNoms } from "./conversion-noms.js";
import { JournalErreurs } from "./journal-erreurs.js";

const ENCRE_COULEURS = {
  stylo: ["#1d2733", "#d23b3b", "#2f6fd6", "#2a8f51", "#e0761e", "#7048c2"],
  surligneur: ["#ffd400", "#7ee07e", "#ff8cc6", "#7cc8ff"],
};
const ENCRE_EPAISSEURS = { stylo: [3, 6, 12], surligneur: [16, 28, 44] }; // en pixels, sur un écran de 1080 lignes
const ENCRE_GOMMES = [12, 24, 48]; // rayons, en pixels
/* la palette de la gomme : ses trois tailles, et « Toute l'encre » quand l'écran le permet */
function paletteDeLaGommeHtml(reglage, tout) {
  // une taille de gomme : un rond plus ou moins grand
  const taille = (gomme, i) => {
    const grandeur = ["fine", "moyenne", "large"][i];
    return (
      `<button type="button" class="enTaille${reglage.gomme === i ? " on" : ""}" data-eg="${i}" title="Gomme ${grandeur}" aria-label="Gomme ${grandeur}">` +
      `<i style="width:${8 + i * 7}px;height:${8 + i * 7}px"></i></button>`
    );
  };
  const toutEffacer =
    `<span class="dkMenuSep"></span><button type="button" data-etout title="Effacer toute l'encre de cet écran (Annuler la remet)">` +
    `${svg("corbeille")}Toute l'encre</button>`;
  return ENCRE_GOMMES.map(taille).join("") + (tout ? toutEffacer : "");
}
/* la palette pour écrire : stylo ou surligneur, ses couleurs, ses épaisseurs */
function paletteDeLEcritureHtml(reglage) {
  const mine = reglage.mine,
    k = reglage[mine];
  const mines =
    `<button type="button" data-emine="stylo" class="${mine === "stylo" ? "on" : ""}" title="Stylo">${svg("stylo")}Stylo</button>` +
    `<button type="button" data-emine="surligneur" class="${mine === "surligneur" ? "on" : ""}" title="Surligneur : trait large et transparent">` +
    `${svg("surligner")}Surligneur</button><span class="dkMenuSep"></span>`;
  const couleur = teinte =>
    `<button type="button" class="echantillonCouleur${k.couleur === teinte ? " on" : ""}" data-couleur-encre="${teinte}" style="--sw:${teinte}" ` +
    `title="Cette couleur" aria-label="Couleur"></button>`;
  // une épaisseur : un carré plus ou moins grand (plus grand pour le surligneur)
  const epaisseur = (valeur, i) => {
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
    `<span class="dkMenuSep"></span>` +
    ENCRE_EPAISSEURS[mine].map(epaisseur).join("")
  );
}
/* la gomme : loin de la boîte d'un trait (agrandie de la marge), elle ne peut pas le toucher */
function loinDuTrait(n, x, y, centreX, centreY, marge) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, x(i));
    maxX = Math.max(maxX, x(i));
    minY = Math.min(minY, y(i));
    maxY = Math.max(maxY, y(i));
  }
  return centreX < minX - marge || centreX > maxX + marge || centreY < minY - marge || centreY > maxY + marge;
}
/* Une feuille d'encre (Encre.feuille) : ses méthodes, communes à toutes les feuilles ; `this.o` est l'hôte de la feuille,
   {lire() → traits, ecrire(traits), outil() → "stylo" | "surligneur" | "gomme" | null}. Sorties de Encre.feuille (une fonction de 225 lignes), les données de chaque feuille restant les siennes. */
const FEUILLE_ENCRE = {
  dpr() {
    return Math.min(devicePixelRatio || 1, 2);
  },
  /** Pose les deux toiles de dessin sur un élément. */
  monter(h) {
    if (!this.base) {
      this.base = el("canvas", { class: "enToile", "aria-hidden": "true" });
      this.vif = el("canvas", { class: "enToile enVif", "aria-hidden": "true" });
      this.vue = el("div", { class: "enGommeVue", "aria-hidden": "true" });
      this.brancher();
    }
    if (this.hote !== h) {
      this.hote = h;
      this._ro?.disconnect();
      this._ro = new ResizeObserver(() => this.dessiner());
      this._ro.observe(h);
    }
    if (this.base.parentNode !== h) h.append(this.base, this.vif, this.vue);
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
  taille() {
    const h = this.hote;
    return h ? { w: h.clientWidth, h: h.clientHeight } : { w: 0, h: 0 };
  },
  /* toutes les toiles à la taille de l'hôte, puis tous les traits */
  dessiner(traits = this.travail || this.o.lire()) {
    const toile = this.base,
      { w, h } = this.taille();
    if (!toile || w <= 0 || h <= 0) return; // un hôte caché ne doit rien effacer
    const densite = this.dpr(),
      largeurPx = Math.round(w * densite),
      hauteurPx = Math.round(h * densite);
    for (const x of [this.base, this.vif])
      if (x.width !== largeurPx || x.height !== hauteurPx) {
        x.width = largeurPx;
        x.height = hauteurPx;
      }
    const contexte = toile.getContext("2d");
    contexte.clearRect(0, 0, largeurPx, hauteurPx);
    for (const trait of traits || []) Encre.tracer(contexte, trait, largeurPx, hauteurPx);
    this.dessinerVif();
  },
  /** Redessine la toile du trait en cours. */
  dessinerVif() {
    const toile = this.vif;
    if (!toile?.width) return;
    const contexte = toile.getContext("2d");
    contexte.clearRect(0, 0, toile.width, toile.height);
    for (const e of this.encours.values()) Encre.tracer(contexte, this.trait(e), toile.width, toile.height);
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
  /* la toile du dessus prend le stylet seulement quand un outil est pris */
  majOutil() {
    const out = this.o.outil();
    if (!this.vif) return;
    this.vif.classList.toggle("prend", !!out);
    this.vif.dataset.outil = out || "";
    if (!out) {
      this.vue.classList.remove("on");
      this.encours.clear();
      this.dessinerVif();
    }
  },
  /* le trait fini, tel qu'il est gardé : les points deviennent une seule chaîne */
  trait(e) {
    return {
      outil: e.outil,
      couleur: e.couleur,
      epaisseur: e.epaisseur,
      valeursParPoint: e.valeursParPoint,
      points: e.points.join(","),
    };
  },
  /* position d'un évènement : pixels de l'hôte, puis dix-millièmes */
  pos(evenement) {
    const rect = this.vif.getBoundingClientRect();
    return [evenement.clientX - rect.left, evenement.clientY - rect.top, rect.width, rect.height];
  },
  /** Montre le rond de la gomme sous le pointeur. */
  montrerGomme(evenement) {
    if (this.o.outil() !== "gomme") {
      this.vue.classList.remove("on");
      return;
    }
    const rayonGomme = ENCRE_GOMMES[Encre.reglage().gomme],
      [x, y] = this.pos(evenement);
    Object.assign(this.vue.style, {
      left: x + "px",
      top: y + "px",
      width: 2 * rayonGomme + "px",
      height: 2 * rayonGomme + "px",
    });
    this.vue.classList.add("on");
  },
  /** Dit si le contact vient de la paume de la main (à ignorer). */
  paume(evenement) {
    return (
      evenement.pointerType === "touch" &&
      (this.stylets > 0 || Math.max(evenement.width || 0, evenement.height || 0) > 60)
    );
  },
  /* les gestes sur la toile du dessus : contact, mouvement, fin ; Échap et clics ne passent pas dessous */
  brancher() {
    const toileVive = this.vif;
    toileVive.addEventListener("pointerdown", evenement => this.contact(evenement));
    toileVive.addEventListener("pointermove", evenement => this.bouger(evenement));
    const fin = evenement => this.lever(evenement);
    toileVive.addEventListener("pointerup", fin);
    toileVive.addEventListener("pointercancel", fin);
    toileVive.addEventListener("pointerleave", evenement => {
      if (evenement.pointerType === "mouse") this.vue.classList.remove("on");
    });
    /* un clic d'écriture ne doit pas atteindre ce qui est dessous (page suivante d'une présentation…) */
    for (const typeGeste of ["click", "contextmenu"])
      toileVive.addEventListener(typeGeste, evenement => {
        if (this.o.outil()) {
          evenement.preventDefault();
          evenement.stopPropagation();
        }
      });
  },
  /* un stylet, un doigt ou la souris touche la toile : un trait commence, ou la gomme */
  contact(evenement) {
    const toileVive = this.vif;
    const out = this.o.outil();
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
      this.travail = [...this.o.lire()];
      this.effacer(evenement);
      this.montrerGomme(evenement);
      return;
    }
    /* l'épaisseur choisie est en pixels d'un écran de 1080 lignes : gardée en millièmes de la hauteur, elle suit la taille de l'écran */
    const reglage = Encre.reglage(),
      k = reglage.mine;
    const e = {
      outil: k === "surligneur" ? "h" : "s",
      couleur: reglage[k].couleur,
      epaisseur: Math.round((ENCRE_EPAISSEURS[k][reglage[k].epaisseur] / 1.08) * 10) / 10,
      valeursParPoint: evenement.pointerType === "pen" && k === "stylo" ? 3 : 2,
      points: [],
      der: null,
      stylet: evenement.pointerType === "pen",
    };
    this.encours.set(evenement.pointerId, e);
    this.ajouter(e, evenement);
    this.demander();
  },
  /* le contact bouge : la gomme efface, le trait s'allonge */
  bouger(evenement) {
    this.montrerGomme(evenement);
    if (this.gomme === evenement.pointerId) {
      for (const x of evenement.getCoalescedEvents?.() || [evenement]) this.effacer(x);
      return;
    }
    const e = this.encours.get(evenement.pointerId);
    if (!e) return;
    for (const x of evenement.getCoalescedEvents?.() || [evenement]) this.ajouter(e, x);
    this.demander();
  },
  /* le contact se lève (ou est annulé) : le trait ou l'effacement est enregistré */
  lever(evenement) {
    if (this.gomme === evenement.pointerId) {
      this.gomme = null;
      const travail = this.travail;
      this.travail = null;
      if (travail && JSON.stringify(travail) !== JSON.stringify(this.o.lire())) this.o.ecrire(travail);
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
    const toile = this.base;
    Encre.tracer(toile.getContext("2d"), trait, toile.width, toile.height);
    this.dessinerVif();
    this.o.ecrire([...this.o.lire(), trait]);
  },
  /* un point de plus : lissé, en dix-millièmes ; les points trop proches sont fondus */
  ajouter(e, evenement) {
    const [x, y, w, h] = this.pos(evenement);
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
  /** Efface les traits touchés par la gomme. */
  effacer(evenement) {
    const [x, y, w, h] = this.pos(evenement),
      rayonGomme = ENCRE_GOMMES[Encre.reglage().gomme];
    const n = Encre.gommer(this.travail || [], x, y, rayonGomme, w, h);
    if (n) {
      this.travail = n;
      this.demander();
    }
  },
};

/** L'encre (mode TBI) : réglages du stylo, tracer des traits, gommer, feuille(o) : une feuille d'écriture posée sur un hôte. */
const Encre = {
  cle: MC + "-encre",
  _cache: new Map(),
  /* les réglages des outils, propres au poste */
  reglage() {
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
    const mine = reglage.mine === "surligneur" ? "surligneur" : "stylo",
      borne = (valeur, n) => (Number.isInteger(valeur) && valeur >= 0 && valeur < n ? valeur : 1);
    const couleurDe = k =>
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
    const rect = zone.getBoundingClientRect(),
      depasseADroite = rect.right > innerWidth - 8 ? innerWidth - 8 - rect.right : 0,
      decalage = rect.left < 8 ? 8 - rect.left : depasseADroite;
    if (decalage) zone.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + decalage + "px";
  },
  /* z : la palette ; apres() : redessiner la palette ; toutEffacer() : le bouton « Toute l'encre » */
  brancherPalette(zone, apres, toutEffacer) {
    zone.querySelectorAll("[data-emine]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => (reglage.mine = bouton.dataset.emine));
          apres();
        })
    );
    zone.querySelectorAll("[data-couleur-encre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => {
            reglage[reglage.mine] = { ...reglage[reglage.mine], couleur: bouton.dataset.couleurEncre };
          });
          apres();
        })
    );
    zone.querySelectorAll("[data-epaisseur-encre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => {
            reglage[reglage.mine] = { ...reglage[reglage.mine], epaisseur: +bouton.dataset.epaisseurEncre };
          });
          apres();
        })
    );
    zone.querySelectorAll("[data-eg]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglage => (reglage.gomme = +bouton.dataset.eg));
          apres();
        })
    );
    $("[data-etout]", zone)?.addEventListener("click", () => toutEffacer?.());
  },
  /* points d'un trait (mis en cache : la même chaîne sert à chaque dessin) */
  points(trait) {
    let points = this._cache.get(trait.points);
    if (points) return points;
    points = (trait.points || "").split(",").map(Number);
    if (points.some(valeur => !Number.isFinite(valeur))) points = [];
    if (this._cache.size > 4000) this._cache.clear();
    this._cache.set(trait.points, points);
    return points;
  },
  /* dessine un trait sur un contexte g (W × H pixels de la toile) */
  tracer(contexte, trait, largeurPx, hauteurPx) {
    const points = this.points(trait),
      k = trait.valeursParPoint === 3 ? 3 : 2,
      n = Math.floor(points.length / k);
    if (!n) return;
    const abscisse = i => (points[i * k] * largeurPx) / 1e4,
      ordonnee = i => (points[i * k + 1] * hauteurPx) / 1e4,
      epaisseur = Math.max(0.6, ((+trait.epaisseur || 3) * hauteurPx) / 1000),
      sur = trait.outil === "h";
    contexte.save();
    contexte.strokeStyle = contexte.fillStyle = /^#[0-9a-f]{6}$/i.test(trait.couleur) ? trait.couleur : "#1d2733";
    contexte.globalAlpha = sur ? 0.4 : 1;
    contexte.lineCap = contexte.lineJoin = "round";
    if (n === 1) {
      contexte.beginPath();
      contexte.arc(abscisse(0), ordonnee(0), epaisseur / 2, 0, 2 * Math.PI);
      contexte.fill();
      contexte.restore();
      return;
    }
    // un trait d'épaisseur égale (souris, doigt, surligneur), ou au stylet : chaque morceau a l'épaisseur de son appui
    const milieuX = i => (abscisse(i) + abscisse(i + 1)) / 2,
      milieuY = i => (ordonnee(i) + ordonnee(i + 1)) / 2,
      trace = { n, abscisse, ordonnee, milieuX, milieuY, epaisseur };
    if (k === 2 || sur) this.tracerLisse(contexte, trace);
    else this.tracerAuStylet(contexte, trace, points);
    contexte.restore();
  },
  /* un trait d'épaisseur égale, lissé par des courbes qui passent par le milieu de chaque segment */
  tracerLisse(contexte, { n, abscisse, ordonnee, milieuX, milieuY, epaisseur }) {
    contexte.lineWidth = epaisseur;
    contexte.beginPath();
    contexte.moveTo(abscisse(0), ordonnee(0));
    for (let i = 1; i < n - 1; i++) contexte.quadraticCurveTo(abscisse(i), ordonnee(i), milieuX(i), milieuY(i));
    contexte.lineTo(abscisse(n - 1), ordonnee(n - 1));
    contexte.stroke();
  },
  /* un trait au stylet (trois valeurs par point) : chaque morceau a l'épaisseur de son appui */
  tracerAuStylet(contexte, { n, abscisse, ordonnee, milieuX, milieuY, epaisseur }, points) {
    let departX = abscisse(0),
      departY = ordonnee(0);
    for (let i = 1; i < n; i++) {
      const fin = i === n - 1,
        x1 = fin ? abscisse(i) : milieuX(i),
        y1 = fin ? ordonnee(i) : milieuY(i);
      contexte.lineWidth = epaisseur * Math.max(0.3, Math.min(1.8, (points[i * 3 + 2] || 50) / 50));
      contexte.beginPath();
      contexte.moveTo(departX, departY);
      if (fin) contexte.lineTo(x1, y1);
      else contexte.quadraticCurveTo(abscisse(i), ordonnee(i), x1, y1);
      contexte.stroke();
      departX = x1;
      departY = y1;
    }
  },
  /** Calcule la distance d'un point à un segment. */
  distSegment(pointX, pointY, debutX, debutY, finX, finY) {
    const dx = finX - debutX,
      dy = finY - debutY,
      longueurCarree = dx * dx + dy * dy,
      k = longueurCarree
        ? Math.max(0, Math.min(1, ((pointX - debutX) * dx + (pointY - debutY) * dy) / longueurCarree))
        : 0;
    return Math.hypot(pointX - debutX - k * dx, pointY - debutY - k * dy);
  },
  /* la gomme (centre cx, cy et rayon r en pixels de l'hôte W × H) coupe les traits qu'elle touche ; rend null si rien ne change */
  gommer(traits, centreX, centreY, rayon, largeurPx, hauteurPx) {
    let change = false;
    const resultat = [];
    for (const trait of traits) {
      const restes = this.gommerUnTrait(trait, centreX, centreY, rayon, largeurPx, hauteurPx);
      if (!restes) {
        resultat.push(trait);
        continue;
      }
      change = true;
      resultat.push(...restes);
    }
    return change ? resultat : null;
  },
  /* un trait sous la gomme : null s'il n'est pas touché, sinon les morceaux qui restent (deux points au moins, ou le
     point seul d'un trait d'un seul point) */
  gommerUnTrait(trait, centreX, centreY, rayon, largeurPx, hauteurPx) {
    const points = this.points(trait),
      k = trait.valeursParPoint === 3 ? 3 : 2,
      n = Math.floor(points.length / k),
      margeGomme = rayon + Math.max(0.6, ((+trait.epaisseur || 3) * hauteurPx) / 1000) / 2;
    const x = i => (points[i * k] * largeurPx) / 1e4,
      y = i => (points[i * k + 1] * hauteurPx) / 1e4;
    if (!n || loinDuTrait(n, x, y, centreX, centreY, margeGomme)) return null;
    const { morceaux, touche } = this.morceauxHorsDeLaGomme(n, x, y, { centreX, centreY, margeGomme });
    if (!touche) return null;
    return morceaux
      .filter(morceau => morceau.length > 1 || n === 1)
      .map(morceau => ({ ...trait, points: morceau.flatMap(i => points.slice(i * k, i * k + k)).join(",") }));
  },
  /* les suites de points que la gomme ne touche pas ; un segment qu'elle coupe entre deux points sépare aussi */
  morceauxHorsDeLaGomme(n, x, y, { centreX, centreY, margeGomme }) {
    const dans = i => Math.hypot(x(i) - centreX, y(i) - centreY) <= margeGomme;
    const morceaux = [];
    let morceauCourant = [],
      touche = false;
    for (let i = 0; i < n; i++) {
      const coupe =
        i &&
        !dans(i) &&
        !dans(i - 1) &&
        this.distSegment(centreX, centreY, x(i - 1), y(i - 1), x(i), y(i)) <= margeGomme;
      if (dans(i) || coupe) {
        touche = true;
        if (morceauCourant.length) morceaux.push(morceauCourant);
        morceauCourant = [];
        if (dans(i)) continue;
      }
      morceauCourant.push(i);
    }
    if (morceauCourant.length) morceaux.push(morceauCourant);
    return { morceaux, touche };
  },
  /* une feuille d'encre sur un hôte : o = {lire() → traits, ecrire(traits), outil() → "stylo" | "surligneur" | "gomme" | null} */
  feuille(options) {
    return {
      o: options,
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
    };
  },
};

export { Encre };
