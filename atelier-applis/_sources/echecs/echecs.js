/* =====================================================================
   ÉCHECS — l'appli : jouer dans les règles, ou composer des situations
   (pièces, étoiles à ramasser, règles activées une à une), robot à cinq
   niveaux, flèches et cases colorées au clic droit, notation française.
   D'après l'ancien tableau « Échecs » de l'application (devenue Glacis) :
   le moteur (regles.js) et le robot (robot.js) en viennent ; ici, le cadre
   du tableau (barre d'options, dialogues, enregistrement) est remplacé par
   celui de l'appli.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
const $ = (selecteur, racine = document) => racine.querySelector(selecteur);
/** Protège un texte avant de le mettre dans du HTML : « < », « & » et les guillemets deviennent des signes
 *  inoffensifs. */
const esc = texte =>
  String(texte ?? "").replace(
    /[&<>"']/g,
    caractere => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[caractere]
  );

/* pictogrammes au trait (grille 24, comme ceux de Glacis) : jamais d'émoji dans l'interface */
const ICO = {
  deux: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c3 0 5 1.8 5 4.8"/>',
  robot:
    '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8"/><circle cx="12" cy="3.6" r="1"/><circle cx="9.3" cy="13" r="1.2"/><circle cx="14.7" cy="13" r="1.2"/><path d="M9.5 16.3h5"/>',
  jouer: '<path d="M8 5.5v13l11-6.5z"/>',
  garder: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
  gomme: '<path d="M4.5 14.5l8-8 6 6-6.5 6.5H8z"/><path d="M9 10l6 6M13.5 20H20"/>',
  main: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 6-6 6-2.7 0-4.2-1.2-5.6-3.4L3.5 13.5A1.5 1.5 0 0 1 6 12l2 2.5"/>',
  annuler: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-4"/>',
  recommencer: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
  retourner: '<path d="M8 20V4M5 7l3-3 3 3"/><path d="M16 4v16M13 17l3 3 3-3"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  composer: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  coupe:
    '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8.5 20h7"/>',
  egal: '<circle cx="12" cy="12" r="9"/><path d="M8 10h8M8 14h8"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;

/* ---------- son ---------- */
let audioCtx = null;
/** Joue une suite de notes (fréquence, début, durée, volume) ; sans audio possible, ne fait rien. */
function son(notes) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const instant = audioCtx.currentTime;
    notes.forEach(([frequence, debut, duree, vol = 0.25]) => {
      const oscillateur = audioCtx.createOscillator(),
        gain = audioCtx.createGain();
      oscillateur.type = "sine";
      oscillateur.frequency.value = frequence;
      gain.gain.setValueAtTime(0, instant + debut);
      gain.gain.linearRampToValueAtTime(vol, instant + debut + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, instant + debut + duree);
      oscillateur.connect(gain).connect(audioCtx.destination);
      oscillateur.start(instant + debut);
      oscillateur.stop(instant + debut + duree + 0.05);
    });
  } catch {
    // pas de son possible (navigateur sans audio) : l'appli reste muette
  }
}

/** Les notes jouées après un coup : étoile ramassée (deux notes aiguës), prise (deux notes graves) ou coup simple. */
function notesDuCoup(etoileRamassee, coup) {
  if (etoileRamassee)
    return [
      [988, 0, 0.1, 0.22],
      [1319, 0.1, 0.18, 0.22],
    ];
  if (coup.prise)
    return [
      [300, 0, 0.08, 0.25],
      [200, 0.05, 0.1, 0.2],
    ];
  return [[520, 0, 0.06, 0.18]];
}

/* ---------- message en bas de l'écran ---------- */
function toast(texte, genre) {
  document.querySelector(".toast")?.remove();
  const bulle = document.createElement("div");
  bulle.className = "toast" + (genre === "warn" ? " warn" : "");
  bulle.setAttribute("role", "status");
  bulle.innerHTML = texte;
  document.body.append(bulle);
  setTimeout(() => bulle.remove(), genre === "warn" ? 4500 : 2600);
}

/* ---------- dialogues ---------- */
const Dialogue = {
  /** Ouvre une fenêtre de dialogue contenant ce HTML ; « brancher » reçoit la boîte et la fonction qui la ferme. */
  ouvrir(html, brancher) {
    return new Promise(res => {
      const boite = document.createElement("dialog");
      boite.className = "dlg";
      boite.innerHTML = `<div class="dlgIn">${html}</div>`;
      document.body.append(boite);
      let fini = false;
      /** Ferme la boîte de dialogue et rend la réponse choisie. */
      const fermer = resultat => {
        if (fini) return;
        fini = true;
        boite.close();
        boite.remove();
        res(resultat);
      };
      boite.addEventListener("cancel", evenement => {
        evenement.preventDefault();
        fermer(null);
      });
      boite.addEventListener("pointerdown", evenement => {
        if (evenement.target === boite) fermer(null);
      }); // clic à côté
      brancher(boite, fermer);
      boite.showModal();
    });
  },
  /** Demande un texte à l'enseignant (titre, aide, texte d'exemple) ; rend le texte saisi ou null s'il annule. */
  saisir({ titre, aide, placeholder, ok }) {
    return this.ouvrir(
      `<h3>${esc(titre)}</h3>${aide ? `<p class="small">${esc(aide)}</p>` : ""}<input type="text" id="dlgTxt" maxlength="60" placeholder="${esc(placeholder || "")}">
      <div class="dlgB"><button class="btn" data-x>Annuler</button><button class="btn prim" data-ok>${esc(ok || "Valider")}</button></div>`,
      (boite, fermer) => {
        const i = $("#dlgTxt", boite);
        setTimeout(() => i.focus(), 40);
        $("[data-x]", boite).onclick = () => fermer(null);
        $("[data-ok]", boite).onclick = () => fermer(i.value);
        i.addEventListener("keydown", evenement => {
          if (evenement.key === "Enter") {
            evenement.preventDefault();
            fermer(i.value);
          }
        });
      }
    );
  },
  /** Demande une confirmation (oui ou non) ; rend true si l'enseignant confirme. */
  confirmer({ titre, texte, ok }) {
    return this.ouvrir(
      `<h3>${esc(titre)}</h3><p>${texte}</p><div class="dlgB"><button class="btn" data-x>Annuler</button><button class="btn danger" data-ok>${esc(ok)}</button></div>`,
      (boite, fermer) => {
        $("[data-x]", boite).onclick = () => fermer(false);
        $("[data-ok]", boite).onclick = () => fermer(true);
      }
    );
  },
};

/* ---------- enregistrement : dossier de la classe (pont de Glacis), sinon ce navigateur ---------- */
const Donnees = {
  pont: false,
  CLE: "applis-classe.echecs",
  FICHIER: "echecs.json",
  attente: null,
  minuterie: null,
  alerte: false,
  /** Regarde si le dossier de la classe est disponible (le pont) ; sinon les données restent dans le navigateur. */
  async demarrer() {
    try {
      this.pont = !!(window.MaClasse && (await window.MaClasse.pret));
    } catch {
      this.pont = false;
    }
  },
  /** Lit les réglages et la partie gardés, dans le dossier de la classe ou à défaut dans le navigateur. */
  async lire() {
    try {
      return this.pont ? await MaClasse.lireJSON(this.FICHIER, null) : JSON.parse(localStorage.getItem(this.CLE));
    } catch {
      return null;
    }
  },
  /* écriture regroupée : une seule écriture pour plusieurs changements rapprochés */
  ecrire(valeur) {
    this.attente = valeur;
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.vider(), 350);
  },
  /** Écrit tout de suite ce qui attend d'être enregistré (appelé quand on quitte la page). */
  vider() {
    clearTimeout(this.minuterie);
    const enAttente = this.attente;
    if (!enAttente) return;
    this.attente = null;
    if (this.pont) {
      Promise.resolve()
        .then(() => MaClasse.ecrireJSON(this.FICHIER, enAttente))
        .then(() => {
          this.alerte = false;
        })
        .catch(e => {
          if (!this.alerte)
            toast("Enregistrement impossible dans le dossier de la classe : " + esc(e?.message || e), "warn");
          this.alerte = true;
        });
    } else {
      try {
        localStorage.setItem(this.CLE, JSON.stringify(enAttente));
      } catch {
        // stockage plein ou refusé : tant pis, la partie ne sera pas gardée
      }
    }
  },
};
addEventListener("pagehide", () => Donnees.vider());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) Donnees.vider();
});

/* ---------- pièces et situations ---------- */
const PIECES_SVG = {
  p: `<circle cx="50" cy="27" r="11"/><path d="M40 40c3-2 17-2 20 0l3 6c-4 1-7 3-7 6 0 8 4 17 13 26H31c9-9 13-18 13-26 0-3-3-5-7-6z"/><rect x="24" y="78" width="52" height="10" rx="4"/>`,
  r: `<path d="M27 16h11v8h6v-8h12v8h6v-8h11v20l-7 6v26l7 6v4H27v-4l7-6V42l-7-6z"/><path d="M34 42h32" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  b: `<circle cx="50" cy="12" r="5"/><path d="M50 18c-13 9-19 20-15 31h30c4-11-2-22-15-31z"/><path d="M56 28l-9 11" class="tr"/><path d="M35 49h30l2 6H33z"/><path d="M38 55c0 9-3 16-9 23h42c-6-7-9-14-9-23z"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  n: `<path d="M71 78H30c-1-12 5-20 14-28-6 1-11 4-15 7-4 3-9 1-10-3-1-3 1-6 4-9 6-6 11-12 14-19l1-9 6 6c3-1 6-1 9 0 14 4 22 17 22 32 0 9-2 16-4 23z"/><circle cx="41" cy="33" r="2.6" class="oe"/><path d="M58 30c5 6 8 14 8 24" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  q: `<circle cx="18" cy="28" r="5"/><circle cx="35" cy="20" r="5"/><circle cx="50" cy="16" r="5"/><circle cx="65" cy="20" r="5"/><circle cx="82" cy="28" r="5"/><path d="M19 33l10 31h42l10-31-15 14-1-22-8 20-7-24-7 24-8-20-1 22z"/><path d="M29 64c2 6 0 10-4 14h50c-4-4-6-8-4-14z"/><path d="M30 66h40" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  k: `<path d="M46 6h8v7h7v8h-7v8h-8v-8h-7v-8h7z"/><path d="M50 30c-17 0-27 9-24 21l6 15h36l6-15c3-12-7-21-24-21z"/><path d="M50 30v36" class="tr"/><path d="M32 66c2 5 0 9-4 12h44c-4-3-6-7-4-12z"/><path d="M32 68h36" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
};
/** Ce que la règle « promo » veut dire, en mots (« choix » : le joueur choisit sa pièce). */
const LIBELLE_PROMOTION = { victoire: "pion au bout : victoire", dame: "promotion en dame" };
const NOM_PIECE = { p: "pion", n: "cavalier", b: "fou", r: "tour", q: "dame", k: "roi" };
const pieceSvg = piece =>
  `<svg class="pc ${Moteur.couleurDe(piece)}" viewBox="0 0 100 100">${PIECES_SVG[Moteur.typeDe(piece)]}</svg>`;
const ECH_SITUATIONS = {
  depart: { nom: "Partie complète", fen: Moteur.DEPART, regles: { tour: true } },
  pions: {
    nom: "La bataille des pions",
    fen: "8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1",
    regles: { tour: true, promo: "victoire" },
    aide: "Chacun son tour. Le premier pion qui arrive au bout de l'échiquier gagne.",
  },
  pion: {
    nom: "Le pion : arriver au bout",
    fen: "8/8/8/8/8/8/2P5/8 w - - 0 1",
    etoiles: ["c4", "c6", "c8"],
    regles: { tour: false, promo: "victoire" },
    aide: "Le pion avance tout droit, une case à la fois, jusqu'au bout.",
  },
  tour: {
    nom: "La tour ramasse les étoiles",
    fen: "8/8/8/8/8/8/8/R7 w - - 0 1",
    etoiles: ["a6", "d6", "d2", "h2", "h8"],
    regles: { tour: false },
    aide: "Ramasser toutes les étoiles avec le moins de coups possible.",
  },
  fou: {
    nom: "Le fou ramasse les étoiles",
    fen: "8/8/8/8/8/8/8/2B5 w - - 0 1",
    etoiles: ["a3", "d6", "f8", "h6", "e1"],
    regles: { tour: false },
    aide: "Le fou reste toujours sur les cases de sa couleur.",
  },
  cavalier: {
    nom: "Le cavalier ramasse les étoiles",
    fen: "8/8/8/8/8/8/8/1N6 w - - 0 1",
    etoiles: ["c3", "e4", "d6", "f7", "g5"],
    regles: { tour: false },
    aide: "Le cavalier saute en L : deux cases tout droit, puis une sur le côté.",
  },
  dame: {
    nom: "La dame ramasse les étoiles",
    fen: "8/8/8/8/8/8/8/3Q4 w - - 0 1",
    etoiles: ["d5", "a8", "h5", "b3", "g7"],
    regles: { tour: false },
    aide: "La dame va comme la tour et comme le fou.",
  },
  roi: {
    nom: "Le roi ramasse les étoiles",
    fen: "8/8/8/8/8/8/8/4K3 w - - 0 1",
    etoiles: ["e3", "c4", "f5", "d7"],
    regles: { tour: false },
    aide: "Le roi avance d'une seule case, dans tous les sens.",
  },
  tourPions: {
    nom: "La tour contre les pions",
    fen: "8/2p1p1p1/8/8/8/8/8/R7 w - - 0 1",
    regles: { tour: true, promo: "victoire" },
    aide: "La tour gagne si elle prend tous les pions ; les pions gagnent si l'un d'eux arrive au bout.",
  },
  fouPions: {
    nom: "Le fou contre les pions",
    fen: "8/1p3p2/8/8/8/8/8/2B5 w - - 0 1",
    regles: { tour: true, promo: "victoire" },
    aide: "Le fou gagne s'il prend tous les pions ; les pions gagnent si l'un d'eux arrive au bout.",
  },
  matDame: {
    nom: "Mater avec la dame",
    fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1",
    regles: { tour: true },
    aide: "Roi et dame contre roi : repousser le roi noir sur le bord, puis le mater.",
  },
  matTours: {
    nom: "Mater avec deux tours",
    fen: "8/8/8/4k3/8/8/8/R3K2R w - - 0 1",
    regles: { tour: true },
    aide: "L'escalier : les deux tours poussent le roi noir rangée après rangée.",
  },
  vide: {
    nom: "Échiquier vide (à composer)",
    fen: "8/8/8/8/8/8/8/8 w - - 0 1",
    regles: { tour: false },
    mode: "placer",
  },
};
const ECH_DEFAUT = {
  mode: "jouer",
  situation: "depart",
  regles: { ...Moteur.REGLES },
  coups: true,
  controle: false,
  coord: true,
  sens: "w",
  perso: [],
  partie: null,
};

const Echecs = {
  P: null,
  s: null,
  init: null,
  hist: [],
  etoiles: new Set(),
  sel: null,
  dernier: null,
  cases: new Map(),
  fleches: [],
  fin: null,
  outil: "P",
  glisse: null,
  droit: null,
  attentePromo: null,
  /* réglages et partie en cours, gardés dans echecs.json */
  normaliser(piece) {
    piece = piece && typeof piece === "object" ? piece : {};
    const x = { ...ECH_DEFAUT, ...piece, regles: { ...ECH_DEFAUT.regles, ...(piece.regles || {}) } };
    if (!Array.isArray(x.perso)) x.perso = [];
    x.perso = x.perso.filter(
      situationEnregistree =>
        situationEnregistree &&
        typeof situationEnregistree.id === "string" &&
        typeof situationEnregistree.fen === "string"
    );
    if (x.mode !== "placer") x.mode = "jouer";
    if (x.sens !== "b") x.sens = "w";
    return x;
  },
  prefs() {
    return this.P || (this.P = this.normaliser(null));
  },
  regler(modification) {
    modification(this.prefs());
    Donnees.ecrire(this.P);
  },
  R() {
    return this.prefs().regles;
  },
  /* ----- situation ----- */
  situation(k) {
    return ECH_SITUATIONS[k] || this.prefs().perso.find(x => x.id === k) || ECH_SITUATIONS.depart;
  },
  /** Choisit une situation : retient ses règles et son mode, puis démarre la partie. */
  charger(k) {
    const situation = this.situation(k);
    this.regler(x => {
      x.situation = k;
      x.regles = { ...Moteur.REGLES, ...(situation.regles || {}) };
      x.mode = situation.mode || "jouer";
    });
    this.demarrer({ fen: situation.fen, etoiles: situation.etoiles || [] });
  },
  /** Démarre une partie sur la situation donnée : position remise, étoiles remises, coups effacés. */
  demarrer(init) {
    this.arreterBot();
    this.init = init;
    this.s = Moteur.lireFen(init.fen);
    this.etoiles = new Set((init.etoiles || []).map(Moteur.indiceDeCase));
    this.hist = [];
    this.sel = null;
    this.dernier = null;
    this.fin = null;
    this.attentePromo = null;
    this.effacerAnnot();
    this.sauver();
    this.rendre();
    this.botJouer();
  },
  /** Garde la partie en cours (position, coups joués, étoiles) pour la retrouver à la prochaine ouverture. */
  sauver() {
    this.regler(
      x =>
        (x.partie = {
          init: this.init,
          fen: Moteur.fen(this.s),
          etoiles: [...this.etoiles].map(Moteur.nomDeCase),
          sans: this.hist.map(h => h.san),
          dernier: this.dernier,
        })
    );
  },
  /** S'assure qu'une partie est prête : reprend la partie gardée, sinon charge la situation choisie. */
  assurer() {
    if (this.s) return;
    const partieEnregistree = this.prefs().partie;
    if (partieEnregistree?.fen) {
      try {
        this.init = partieEnregistree.init;
        this.s = Moteur.lireFen(partieEnregistree.fen);
        this.etoiles = new Set((partieEnregistree.etoiles || []).map(Moteur.indiceDeCase));
        this.dernier = partieEnregistree.dernier || null;
        this.hist = (partieEnregistree.sans || []).map(san => ({ san, ancien: true }));
        this.verifierFin();
        return;
      } catch {
        // partie enregistrée illisible : on repart de la situation choisie
      }
    }
    const situation = this.situation(this.prefs().situation);
    this.init = { fen: situation.fen, etoiles: situation.etoiles || [] };
    this.s = Moteur.lireFen(situation.fen);
    this.etoiles = new Set((situation.etoiles || []).map(Moteur.indiceDeCase));
  },
  effacerAnnot() {
    this.cases = new Map();
    this.fleches = [];
  },
  /* ----- mise en place de la page ----- */
  monter() {
    const zone = $("#zone");
    zone.innerHTML = `<div class="ech"><div class="echPlat"><div class="echCap" id="echCapH"></div><div class="echB" id="echB" aria-label="Échiquier"></div><div class="echCap" id="echCapB"></div></div><div class="echSide" id="echSide"></div></div>`;
    this.assurer();
    this.brancherPlateau($("#echB"));
    new ResizeObserver(() => this.dimensionner()).observe(zone);
    document.addEventListener("keydown", evenement => {
      if (this.touche(evenement)) evenement.preventDefault();
    });
    this.rendreBarre();
    this.dimensionner();
    this.rendre();
    setTimeout(() => this.botJouer(), 300);
  },
  /** Règle la taille de l'échiquier d'après la place libre ; sur un écran étroit, le panneau passe sous
   *  l'échiquier. */
  dimensionner() {
    const zone = $("#zone"),
      e = $(".ech");
    if (!zone || !e) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
      largeur = zone.clientWidth;
    const etroit = largeur < 52 * rem;
    document.body.classList.toggle("etroit", etroit);
    e.classList.toggle("col", etroit);
    const brut = etroit
      ? Math.min(largeur - 2 * rem, 40 * rem)
      : Math.min(zone.clientHeight - 5.6 * rem, largeur - 27.5 * rem);
    e.style.setProperty("--plat", Math.floor(Math.max(200, brut) / 8) * 8 + "px");
  },
  vers(k) {
    return this.prefs().sens === "w" ? k : 63 - k;
  },
  /** Les coups légaux de la pièce choisie (ou aucun si rien n'est choisi ou si la partie est finie). */
  coupsSel() {
    if (this.sel == null || this.fin) return [];
    const piece = this.s.b[this.sel];
    if (!piece) return [];
    const regles = this.R();
    return Moteur.legaux(this.s, regles, this.sel, regles.tour ? null : Moteur.couleurDe(piece));
  },
  /** Les classes CSS d'une case : couleur, dernier coup, sélection, roi en échec, case contrôlée, annotation. */
  classesDeCase(i, contexte) {
    const { placer, roiEchec, ctrl } = contexte;
    const clair = (Moteur.colonneDe(i) + Moteur.rangeeDe(i)) % 2 === 0;
    const dernierCoup = !placer && this.dernier && (this.dernier.de === i || this.dernier.a === i);
    return [
      "sq",
      clair ? "l" : "d",
      dernierCoup ? "der" : "",
      this.sel === i ? "sel" : "",
      roiEchec.includes(i) ? "echec" : "",
      ctrl.has(i) ? "ctrl" : "",
      this.cases.has(i) ? "an-" + this.cases.get(i) : "",
    ]
      .filter(Boolean)
      .join(" ");
  },
  /** Le point (déplacement possible) ou l'anneau (prise) posé sur une case où la pièce choisie peut aller. */
  htmlDuCoupPossible(i, piece, cibles) {
    if (!cibles.has(i)) return "";
    return `<b class="${piece || cibles.get(i).ep ? "pr" : "pt"}"></b>`;
  },
  /** Le code HTML de la case affichée en position k (0 = en haut à gauche) : coordonnées, étoile, pièce, coup possible. */
  htmlDeCase(k, contexte) {
    const { preferences, etat, cibles } = contexte;
    const i = this.vers(k),
      piece = etat.b[i],
      colonneAffichee = k % 8,
      rangeeAffichee = Math.floor(k / 8);
    const chiffre = preferences.coord && colonneAffichee === 0 ? `<i class="crd r">${8 - Moteur.rangeeDe(i)}</i>` : "";
    const lettre =
      preferences.coord && rangeeAffichee === 7 ? `<i class="crd f">${"abcdefgh"[Moteur.colonneDe(i)]}</i>` : "";
    const etoile = this.etoiles.has(i) ? `<span class="etl">★</span>` : "";
    const possible = preferences.coups ? this.htmlDuCoupPossible(i, piece, cibles) : "";
    return `<div class="${this.classesDeCase(i, contexte)}" data-i="${i}">${chiffre}${lettre}
        ${etoile}${piece ? pieceSvg(piece) : ""}${possible}</div>`;
  },
  /** Dessine tout l'échiquier : cases, pièces, coups possibles, flèches, puis les pièces prises et le panneau de
   *  côté. */
  rendre() {
    const plateauHtml = $("#echB");
    if (!plateauHtml) return;
    const preferences = this.prefs(),
      etat = this.s,
      placer = preferences.mode === "placer";
    const coups = placer ? [] : this.coupsSel(),
      cibles = new Map(coups.map(coup => [coup.a, coup]));
    const ctrl =
      !placer && preferences.controle && this.sel != null ? new Set(Moteur.controle(etat, this.sel)) : new Set();
    const roiEchec =
      !placer && etat.b.some(Boolean)
        ? ["w", "b"].filter(couleur => Moteur.enEchec(etat, couleur)).map(couleur => Moteur.roi(etat, couleur))
        : [];
    let h = "";
    for (let k = 0; k < 64; k++) h += this.htmlDeCase(k, { preferences, etat, placer, cibles, ctrl, roiEchec });
    h += `<svg class="echFl" viewBox="0 0 800 800">${this.fleches.map(({ de, a }) => this.fleche(de, a)).join("")}</svg>`;
    if (this.attentePromo) h += this.htmlPromo();
    plateauHtml.innerHTML = h;
    plateauHtml.querySelectorAll("[data-pr]").forEach(
      x =>
        (x.onpointerdown = evenement => {
          evenement.stopPropagation();
          const coup = this.attentePromo;
          this.attentePromo = null;
          this.executer({ ...coup, promo: x.dataset.pr });
        })
    );
    const eff = $("#echEff");
    if (eff) eff.hidden = !this.fleches.length && !this.cases.size;
    this.rendreCaptures();
    this.rendreCote();
  },
  centre(i) {
    const k = this.vers(i);
    return [(k % 8) * 100 + 50, Math.floor(k / 8) * 100 + 50];
  },
  /** Dessine une flèche d'annotation d'une case de départ à une case d'arrivée (code SVG). */
  fleche(de, a) {
    const [x1, y1] = this.centre(de),
      [x2, y2] = this.centre(a),
      dx = x2 - x1,
      dy = y2 - y1,
      longueur = Math.hypot(dx, dy),
      unitaireX = dx / longueur,
      unitaireY = dy / longueur;
    const finX = x2 - unitaireX * 30,
      finY = y2 - unitaireY * 30,
      departX = x1 + unitaireX * 22,
      departY = y1 + unitaireY * 22;
    const trait = `<line x1="${departX}" y1="${departY}" x2="${finX}" y2="${finY}" class="flL"/>`;
    const pointe = `<path d="M${x2 - unitaireX * 8} ${y2 - unitaireY * 8}L${finX - unitaireY * 24} ${finY + unitaireX * 24}L${finX + unitaireY * 24} ${finY - unitaireX * 24}Z" class="flT"/>`;
    return trait + pointe;
  },
  /** Le choix de la pièce de promotion, posé près de la case d'arrivée du pion. */
  htmlPromo() {
    const coup = this.attentePromo,
      couleur = Moteur.couleurDe(this.s.b[coup.de]),
      k = this.vers(coup.a),
      x = k % 8,
      haut = Math.floor(k / 8) < 4;
    const bouton = type =>
      `<button data-pr="${type}" title="${NOM_PIECE[type]}">${pieceSvg(couleur === "w" ? type.toUpperCase() : type)}</button>`;
    const boutons = ["q", "r", "b", "n"].map(bouton).join("");
    return `<div class="echPromo" style="left:${x * 12.5}%;${haut ? "top:0" : "bottom:0"}">${boutons}</div>`;
  },
  /** Les pièces prises de chaque couleur (pièces de départ moins pièces restantes ; les promotions ne comptent pas comme prises). */
  piecesPrises() {
    const pris = { w: [], b: [] };
    const depart = Moteur.lireFen(this.init?.fen || Moteur.DEPART).b.filter(Boolean),
      actuelles = this.s.b.filter(Boolean);
    for (const couleur of ["w", "b"]) {
      // pièces de la couleur qui ont disparu (promotions comptées à part)
      const compter = pieces => {
        const nombres = {};
        pieces
          .filter(piece => Moteur.couleurDe(piece) === couleur)
          .forEach(piece => (nombres[Moteur.typeDe(piece)] = (nombres[Moteur.typeDe(piece)] || 0) + 1));
        return nombres;
      };
      const auDepart = compter(depart),
        maintenant = compter(actuelles);
      for (const type of ["q", "r", "b", "n", "p"]) {
        let disparues = (auDepart[type] || 0) - (maintenant[type] || 0);
        if (type === "p") {
          const promues = ["q", "r", "b", "n"].reduce(
            (total, autre) => total + Math.max(0, (maintenant[autre] || 0) - (auDepart[autre] || 0)),
            0
          );
          disparues -= promues;
        }
        for (let numero = 0; numero < disparues; numero++) pris[couleur].push(type);
      }
    }
    return pris;
  },
  /** Affiche, de chaque côté de l'échiquier, les pièces prises et l'avantage de matériel. */
  rendreCaptures() {
    const capturesHaut = $("#echCapH"),
      capturesBas = $("#echCapB");
    if (!capturesHaut || !capturesBas) return;
    if (this.prefs().mode === "placer") {
      capturesHaut.innerHTML = capturesBas.innerHTML = "";
      return;
    }
    const valeurs = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 },
      pris = this.piecesPrises();
    const materiel = couleur =>
        this.s.b
          .filter(piece => piece && Moteur.couleurDe(piece) === couleur)
          .reduce((total, piece) => total + valeurs[Moteur.typeDe(piece)], 0),
      diff = materiel("w") - materiel("b");
    const ligne = (couleur, avance) =>
      `${pris[couleur].map(type => `<span class="cp">${pieceSvg(couleur === "w" ? type.toUpperCase() : type)}</span>`).join("")}${avance > 0 ? `<b class="cpN">+${avance}</b>` : ""}`;
    const bas = this.prefs().sens === "w" ? "w" : "b",
      haut = bas === "w" ? "b" : "w";
    capturesBas.innerHTML = ligne(haut, bas === "w" ? diff : -diff); // sous l'échiquier : ce que le joueur du bas a pris
    capturesHaut.innerHTML = ligne(bas, bas === "w" ? -diff : diff);
  },
  /* le panneau de côté, avec la partie « robot » quand on joue */
  rendreCote() {
    this.dessinerCote();
    const panneau = $("#echSide");
    if (!panneau || this.prefs().mode === "placer") return;
    const ref = $(".echCoups", panneau);
    if (!ref) return;
    ref.insertAdjacentHTML("beforebegin", this.htmlBot());
    this.brancherBot(panneau);
  },
  /* le rappel des règles de la partie (affiché par « ? ») */
  resumeRegles() {
    const regles = this.R();
    return [
      regles.tour ? "chacun son tour" : "sans tour",
      regles.doublePas ? "pion : 1 ou 2 cases au départ" : "pion : 1 case",
      regles.roque ? "roque" : "",
      regles.ep ? "prise en passant" : "",
      LIBELLE_PROMOTION[regles.promo] || "promotion au choix",
    ]
      .filter(Boolean)
      .join(" · ");
  },
  /** Le panneau de côté en mode « composer une situation » : palette de pièces, trait, départ, vider, jouer, garder. */
  dessinerComposition(panneau) {
    const etat = this.s;
    const outils = ["K", "Q", "R", "B", "N", "P", "k", "q", "r", "b", "n", "p"];
    panneau.innerHTML = `<div class="echT">${ico("composer")} Composer une situation</div>
      <div class="echPal">${outils.map(lettre => `<button class="${this.outil === lettre ? "on" : ""}" data-o="${lettre}" title="${NOM_PIECE[lettre.toLowerCase()]} ${lettre === lettre.toUpperCase() ? "blanc" : "noir"}">${pieceSvg(lettre)}</button>`).join("")}
        <button class="${this.outil === "*" ? "on" : ""}" data-o="*" title="Étoile à ramasser"><span class="etl">★</span></button>
        <button class="${this.outil === "x" ? "on" : ""}" data-o="x" title="Gomme : retirer une pièce ou une étoile" aria-label="Gomme">${ico("gomme")}</button>
        <button class="${this.outil === "m" ? "on" : ""}" data-o="m" title="Main : déplacer les pièces librement (les sortir de l'échiquier pour les enlever)" aria-label="Main">${ico("main")}</button></div>
      <p class="small">Choisissez une pièce, puis cliquez sur les cases. Re-clic : la pièce est retirée.</p>
      <div class="echL"><span>Trait aux</span><span class="seg"><button class="btn${etat.t === "w" ? " on" : ""}" data-t="w">Blancs</button><button class="btn${etat.t === "b" ? " on" : ""}" data-t="b">Noirs</button></span></div>
      <div class="echBt"><button class="btn" id="echDep">Position de départ</button><button class="btn" id="echVid">Vider</button></div>
      <button class="btn prim echGo" id="echJouer">${ico("jouer")} Jouer cette situation</button>
      <button class="btn" id="echGarde">${ico("garder")} Garder cette situation…</button>`;
    panneau.querySelectorAll("[data-o]").forEach(
      x =>
        (x.onclick = () => {
          this.outil = x.dataset.o;
          this.rendreCote();
        })
    );
    panneau.querySelectorAll("[data-t]").forEach(
      x =>
        (x.onclick = () => {
          this.s.t = x.dataset.t;
          this.rendreCote();
        })
    );
    $("#echDep", panneau).onclick = () => {
      this.s = Moteur.lireFen(Moteur.DEPART);
      this.etoiles.clear();
      this.rendre();
    };
    $("#echVid", panneau).onclick = () => {
      this.s = Moteur.lireFen("8/8/8/8/8/8/8/8 w - - 0 1");
      this.etoiles.clear();
      this.rendre();
    };
    $("#echJouer", panneau).onclick = () => this.versJouer();
    $("#echGarde", panneau).onclick = () => this.garder();
  },
  /** La ligne « Aux Blancs de jouer », « Échec ! » ou le message de fin de partie. */
  htmlDuTrait(regles, echec) {
    const etat = this.s;
    if (this.fin) return `<div class="echFin">${this.fin}</div>`;
    if (!regles.tour) return `<div class="echTrait"><i class="libre"></i>Déplacements libres (sans tour)</div>`;
    return `<div class="echTrait"><i class="${etat.t}"></i>Aux <b>${etat.t === "w" ? "Blancs" : "Noirs"}</b> de jouer${echec ? ` · <b class="rouge">Échec !</b>` : ""}</div>`;
  },
  /** La liste des coups joués : deux par ligne (blancs, noirs) avec tour, un par ligne sans tour. */
  htmlListeDesCoups(regles) {
    const sans = this.hist.map(h => h.san);
    if (!regles.tour)
      return sans.map((x, k) => `<span class="mn">${k + 1}.</span><span class="l2">${esc(x)}</span>`).join("");
    let liste = "";
    const debut = this.init && Moteur.lireFen(this.init.fen).t === "b" ? 1 : 0,
      lignes = debut ? ["…", ...sans] : sans;
    for (let k = 0; k < lignes.length; k += 2)
      liste += `<span class="mn">${k / 2 + 1}.</span><span>${esc(lignes[k])}</span><span>${esc(lignes[k + 1] || "")}</span>`;
    return liste;
  },
  /** Le compteur « ★ 2 / 5 étoiles · 7 coups » des mini-jeux d'étoiles (rien s'il n'y a pas d'étoile). */
  htmlDesEtoiles() {
    const nbEt = (this.init?.etoiles || []).length,
      nbCoups = this.hist.length;
    if (!nbEt) return "";
    return `<div class="echEt">★ ${nbEt - this.etoiles.size} / ${nbEt} étoiles · ${nbCoups} coup${nbCoups > 1 ? "s" : ""}</div>`;
  },
  /** Dessine le panneau de côté : titre, tour de jeu, étoiles, liste des coups et boutons (ou la palette en mode «
   *  composer »). */
  dessinerCote() {
    const panneau = $("#echSide");
    if (!panneau) return;
    const preferences = this.prefs(),
      regles = preferences.regles,
      situation = this.situation(preferences.situation),
      etat = this.s;
    if (preferences.mode === "placer") {
      this.dessinerComposition(panneau);
      return;
    }
    const echec = regles.tour && etat.b.some(Boolean) && Moteur.enEchec(etat, etat.t);
    const liste = this.htmlListeDesCoups(regles);
    panneau.innerHTML = `<div class="echT">${esc(this.init?.nom || situation.nom)}</div>
      ${this.htmlDuTrait(regles, echec)}
      ${this.htmlDesEtoiles()}
      ${situation.aide && !this.init?.nom ? `<p class="echAide">${esc(situation.aide)}</p>` : ""}
      <div class="echCoups" id="echCoups">${liste || '<span class="small">Les coups joués s\'écrivent ici.</span>'}</div>
      <div class="echBt"><button class="btn echIc" id="echAnn" title="Annuler le dernier coup (flèche ←)" aria-label="Annuler le dernier coup"${this.hist.some(h => !h.ancien) ? "" : " disabled"}>${ico("annuler")}</button><button class="btn" id="echRec" title="Revenir au début de la situation">${ico("recommencer")} Recommencer</button></div>
`;
    $("#echAnn", panneau).onclick = () => this.annuler();
    $("#echRec", panneau).onclick = () => this.demarrer(this.init);
    const zoneCoups = $("#echCoups", panneau);
    zoneCoups.scrollTop = zoneCoups.scrollHeight;
  },
  /* ----- souris : clic, glisser, clic droit (annotations) ----- */
  caseSous(x, y) {
    const e = document.elementFromPoint(x, y)?.closest?.(".sq");
    return e && $("#echB")?.contains(e) ? +e.dataset.i : null;
  },
  /** Branche la souris sur l'échiquier : clic, glisser-déposer, clic droit pour les flèches et les cases colorées. */
  brancherPlateau(plateauHtml) {
    plateauHtml.addEventListener("contextmenu", evenement => evenement.preventDefault());
    plateauHtml.addEventListener("pointerdown", evenement => {
      if (evenement.target.closest(".echPromo")) return;
      const i = this.caseSous(evenement.clientX, evenement.clientY);
      if (i == null) return;
      if (evenement.button === 2) {
        this.droit = i;
        return;
      }
      if (evenement.button !== 0) return;
      if (this.attentePromo) {
        this.attentePromo = null;
        this.rendre();
        return;
      }
      this.prefs().mode === "placer" ? this.clicPlacer(i, evenement) : this.clicJouer(i, evenement);
    });
    plateauHtml.addEventListener("pointerup", evenement => {
      if (evenement.button === 2 && this.droit != null) {
        const a = this.caseSous(evenement.clientX, evenement.clientY),
          de = this.droit;
        this.droit = null;
        if (a == null) return;
        const coul = this.couleurDAnnotation(evenement);
        if (a === de) {
          this.cases.get(de) === coul ? this.cases.delete(de) : this.cases.set(de, coul);
        } else {
          const k = this.fleches.findIndex(fleche => fleche.de === de && fleche.a === a);
          k >= 0 ? this.fleches.splice(k, 1) : this.fleches.push({ de, a });
        }
        this.rendre();
      }
    });
  },
  /** La couleur d'une annotation : Maj bleu, Ctrl jaune, Alt vert, sinon rouge. */
  couleurDAnnotation(evenement) {
    if (evenement.shiftKey) return "b";
    if (evenement.ctrlKey) return "j";
    return evenement.altKey ? "v" : "r";
  },
  /** La pièce de cette case peut-elle être déplacée maintenant (pas pendant que le robot joue, bon camp seulement)
   *  ? */
  peutBouger(i) {
    if (this.reflexion || this.botTour()) return false; // le robot réfléchit ou c'est à lui
    const piece = this.s.b[i];
    if (!piece || this.fin) return false;
    return !this.R().tour || Moteur.couleurDe(piece) === this.s.t;
  },
  /** Un clic en mode jeu : jouer un coup vers cette case, ou choisir la pièce, ou tout désélectionner. */
  clicJouer(i, evenement) {
    const coup = this.coupsSel().find(x => x.a === i);
    if (coup) {
      this.coup(coup);
      return;
    }
    if (this.peutBouger(i)) {
      this.effacerAnnot();
      this.sel = i;
      this.rendre();
      this.glisser(i, evenement, a => {
        const coupChoisi = this.coupsSel().find(x => x.a === a);
        if (coupChoisi) this.coup(coupChoisi);
      });
    } else {
      this.sel = null;
      this.effacerAnnot();
      this.rendre();
    }
  },
  /* pièce qui suit la souris */
  glisser(i, evenement, lacher) {
    const sqEl = $(`#echB .sq[data-i="${i}"]`),
      svgP = sqEl?.querySelector(".pc");
    if (!svgP) return;
    const rectangle = sqEl.getBoundingClientRect(),
      fant = svgP.cloneNode(true);
    fant.classList.add("echGl");
    fant.style.width = fant.style.height = rectangle.width + "px";
    document.body.append(fant);
    svgP.style.opacity = ".35";
    let bouge = false;
    const departX = evenement.clientX,
      departY = evenement.clientY;
    const place = e => {
      fant.style.left = e.clientX - rectangle.width / 2 + "px";
      fant.style.top = e.clientY - rectangle.height / 2 + "px";
    };
    place(evenement);
    fant.style.display = "none";
    /** Fait suivre la souris à la pièce que l'on glisse. */
    const deplacerLaPiece = e => {
      if (!bouge && Math.hypot(e.clientX - departX, e.clientY - departY) > 6) {
        bouge = true;
        fant.style.display = "";
      }
      if (bouge) place(e);
    };
    /** Quand on lâche la pièce : joue le coup si la case d'arrivée est permise, sinon la pièce revient. */
    const finDuGlisser = e => {
      document.removeEventListener("pointermove", deplacerLaPiece);
      document.removeEventListener("pointerup", finDuGlisser);
      document.removeEventListener("pointercancel", finDuGlisser);
      fant.remove();
      svgP.style.opacity = "";
      if (bouge && e.type === "pointerup") {
        const a = this.caseSous(e.clientX, e.clientY);
        if (a !== i) lacher(a);
      }
    };
    document.addEventListener("pointermove", deplacerLaPiece);
    document.addEventListener("pointerup", finDuGlisser);
    document.addEventListener("pointercancel", finDuGlisser);
  },
  /** Joue un coup : propose la promotion au choix si le pion arrive au bout, sinon l'exécute. */
  coup(coup) {
    const regles = this.R(),
      autres = this.coupsSel().filter(x => x.a === coup.a && x.promo);
    if (autres.length) {
      if (regles.promo === "dame") return this.executer({ ...coup, promo: "q" });
      this.attentePromo = { ...coup };
      return this.rendre();
    }
    this.executer(coup);
  },
  /** Exécute un coup : met à jour la position, les étoiles, le son, la fin de partie, l'enregistrement, puis laisse
   *  jouer le robot. */
  executer(coup) {
    const regles = this.R(),
      etat = this.s,
      piece = etat.b[coup.de],
      san = Moteur.san(etat, coup, { ...regles, tour: true });
    this.hist.push({ s: etat, etoiles: new Set(this.etoiles), dernier: this.dernier, san, fin: this.fin });
    this.s = Moteur.jouer(etat, coup);
    this.dernier = { de: coup.de, a: coup.a };
    this.sel = null;
    this.effacerAnnot();
    if (!regles.tour) this.s.t = etat.t; // sans tour : le trait ne change pas
    let gain = false;
    if (this.etoiles.has(coup.a)) {
      this.etoiles.delete(coup.a);
      gain = true;
    }
    son(notesDuCoup(gain, coup));
    this.verifierFin(coup, piece);
    this.sauver();
    this.rendre();
    this.botJouer(); // le robot répond
  },
  /** Les pièces de cette couleur sur l'échiquier. */
  nombreDePieces(couleur) {
    return this.s.b.filter(x => x && Moteur.couleurDe(x) === couleur).length;
  },
  /** La fin d'un mini-jeu : pion arrivé au bout, toutes les étoiles ramassées, plus de pièce adverse. Rend { texte, fete } ou null. */
  finDeMiniJeu(coup, piece, regles) {
    const nbEt = (this.init?.etoiles || []).length;
    if (
      coup &&
      regles.promo === "victoire" &&
      Moteur.typeDe(piece) === "p" &&
      (Moteur.rangeeDe(coup.a) === 0 || Moteur.rangeeDe(coup.a) === 7)
    )
      return {
        texte: `${ico("coupe")} Les <b>${Moteur.couleurDe(piece) === "w" ? "Blancs" : "Noirs"}</b> gagnent : un pion est arrivé au bout !`,
        fete: true,
      };
    if (nbEt && !this.etoiles.size)
      return {
        texte: `<span class="etl">★</span> Toutes les étoiles sont ramassées en <b>${this.hist.length} coup${this.hist.length > 1 ? "s" : ""}</b> !`,
        fete: true,
      };
    return this.finParPlusDePieceAdverse();
  },
  /** Mini-jeu sans roi : le camp qui n'a plus aucune pièce a perdu. Rend { texte, fete } ou null. */
  finParPlusDePieceAdverse() {
    const aucunRoi = ["w", "b"].every(couleur => Moteur.roi(this.s, couleur) < 0);
    const departAvecDeuxCamps = ["w", "b"].every(couleur =>
      Moteur.lireFen(this.init?.fen || Moteur.DEPART).b.some(x => x && Moteur.couleurDe(x) === couleur)
    );
    if (!aucunRoi || !departAvecDeuxCamps) return null;
    for (const couleur of ["w", "b"])
      if (!this.nombreDePieces(couleur))
        return {
          texte: `${ico("coupe")} Les <b>${couleur === "w" ? "Noirs" : "Blancs"}</b> gagnent : il n'y a plus de pièce adverse !`,
          fete: true,
        };
    return null;
  },
  /** Le camp qui a le trait n'a aucun coup : mat, pat ou plus de pièce mobile. Rend { texte, fete } ou null. */
  finParManqueDeCoups(regles) {
    const etat = this.s;
    if (Moteur.legaux(etat, regles).length || !this.nombreDePieces(etat.t)) return null;
    if (Moteur.enEchec(etat, etat.t))
      return {
        texte: `${ico("coupe")} <b>Échec et mat !</b> Les ${etat.t === "w" ? "Noirs" : "Blancs"} gagnent.`,
        fete: true,
      };
    if (Moteur.roi(etat, etat.t) >= 0)
      return {
        texte: `${ico("egal")} <b>Pat</b> : le roi n'est pas en échec mais aucun coup n'est possible. Partie nulle.`,
        fete: false,
      };
    return { texte: `Les ${etat.t === "w" ? "Blancs" : "Noirs"} ne peuvent plus bouger.`, fete: false };
  },
  /** Les parties nulles : matériel insuffisant, 50 coups sans prise ni pion, même position trois fois. Rend { texte, fete } ou null. */
  finParNulle() {
    const etat = this.s;
    const deuxRois = ["w", "b"].every(couleur => Moteur.roi(etat, couleur) >= 0);
    if (deuxRois && Moteur.insuffisant(etat))
      return { texte: `${ico("egal")} Partie nulle : il ne reste pas assez de pièces pour mater.`, fete: false };
    if (etat.h >= 100)
      return { texte: `${ico("egal")} Partie nulle : 50 coups sans prise ni mouvement de pion.`, fete: false };
    const cle = Moteur.fen(etat, true),
      fois = this.hist.filter(h => h.s && Moteur.fen(h.s, true) === cle).length + 1;
    if (fois >= 3)
      return { texte: `${ico("egal")} Partie nulle : la même position est revenue trois fois.`, fete: false };
    return null;
  },
  /** Cherche si la partie est finie (mini-jeu gagné, mat, pat, nulle) et prépare le message de fin. */
  verifierFin(coup, piece) {
    const regles = this.R();
    this.fin = null;
    const fin =
      this.finDeMiniJeu(coup, piece, regles) ||
      (regles.tour ? this.finParManqueDeCoups(regles) || this.finParNulle() : null);
    if (!fin) return;
    this.fin = fin.texte;
    if (fin.fete) this.fete();
  },
  /** Petite musique de victoire. */
  fete() {
    son([
      [784, 0, 0.15, 0.25],
      [988, 0.15, 0.15, 0.25],
      [1175, 0.3, 0.3, 0.25],
    ]);
  },
  /* annuler : contre le robot, on annule aussi sa réponse (deux coups) */
  annuler() {
    this.arreterBot();
    this.annulerCoup();
    const reglagesRobot = this.bot();
    if (
      reglagesRobot.actif &&
      this.R().tour &&
      this.s.t === reglagesRobot.couleur &&
      this.hist.length &&
      !this.hist.at(-1).ancien
    )
      this.annulerCoup();
    this.rendre();
    this.botJouer();
  },
  /** Reprend le dernier coup joué (position, étoiles, dernier coup) comme avant. */
  annulerCoup() {
    const h = this.hist.at(-1);
    if (!h || h.ancien) return;
    this.hist.pop();
    this.s = h.s;
    this.etoiles = h.etoiles;
    this.dernier = h.dernier;
    this.fin = null;
    this.sel = null;
    this.attentePromo = null;
    this.effacerAnnot();
    this.verifierFin();
    this.sauver();
    this.rendre();
  },
  /* ----- composer ----- */
  clicPlacer(i, evenement) {
    const outil = this.outil,
      plateau = this.s.b;
    if (outil === "m") {
      if (!plateau[i]) return;
      this.glisser(i, evenement, a => {
        const piece = plateau[i];
        plateau[i] = null;
        if (a != null) {
          plateau[a] = piece;
          this.etoiles.delete(a);
        }
        this.rendre();
      });
      return;
    }
    if (outil === "x") {
      plateau[i] = null;
      this.etoiles.delete(i);
    } else if (outil === "*") {
      this.etoiles.has(i) ? this.etoiles.delete(i) : (this.etoiles.add(i), (plateau[i] = null));
    } else {
      if (plateau[i] === outil) plateau[i] = null;
      else {
        if ((outil === "K" || outil === "k") && plateau.includes(outil)) plateau[plateau.indexOf(outil)] = null; // un seul roi par couleur
        if ((outil === "P" || outil === "p") && (Moteur.rangeeDe(i) === 0 || Moteur.rangeeDe(i) === 7))
          return toast("Un pion ne peut pas être sur la première ou la dernière rangée.", "warn");
        plateau[i] = outil;
        this.etoiles.delete(i);
      }
    }
    this.rendre();
  },
  /** Les droits de roque d'une situation composée : permis seulement si le roi et la tour sont sur leur case de
   *  départ. */
  droitsRoque() {
    const plateau = this.s.b;
    this.s.c = {
      K: plateau[60] === "K" && plateau[63] === "R",
      Q: plateau[60] === "K" && plateau[56] === "R",
      k: plateau[4] === "k" && plateau[7] === "r",
      q: plateau[4] === "k" && plateau[0] === "r",
    };
    this.s.ep = null;
  },
  /** Passe du mode « composer » au mode « jouer » avec la situation composée, si elle est possible. */
  versJouer() {
    this.droitsRoque();
    const adv = this.s.t === "w" ? "b" : "w";
    if (this.R().tour && Moteur.enEchec(this.s, adv))
      return toast("Position impossible : le roi qui ne joue pas est déjà en échec.", "warn");
    this.regler(x => (x.mode = "jouer"));
    this.demarrer({
      fen: Moteur.fen(this.s),
      etoiles: [...this.etoiles].map(Moteur.nomDeCase),
      nom: "Situation composée",
    });
    this.rendreBarre();
  },
  /** Garde la situation composée sous un nom, pour la retrouver dans la liste des situations. */
  async garder() {
    const nom = await Dialogue.saisir({
      titre: "Garder cette situation",
      aide: "Elle apparaîtra dans la liste « Situation », avec les règles actuelles.",
      placeholder: "Ex. : La tour et les 3 étoiles",
      ok: "Garder",
    });
    if (!nom?.trim()) return;
    this.droitsRoque();
    const id = "p" + Date.now().toString(36),
      regles = this.R();
    this.regler(x => {
      x.perso = [
        ...x.perso,
        {
          id,
          nom: nom.trim(),
          fen: Moteur.fen(this.s),
          etoiles: [...this.etoiles].map(Moteur.nomDeCase),
          regles: { ...regles },
        },
      ];
      x.situation = id;
    });
    toast(`Situation « ${esc(nom.trim())} » gardée.`);
    this.rendreBarre();
    this.rendreCote();
  },
  /** Supprime une situation gardée, après confirmation, et revient à la partie complète. */
  async supprimerPerso() {
    const preferences = this.prefs(),
      situationPerso = preferences.perso.find(x => x.id === preferences.situation);
    if (!situationPerso) return;
    const confirme = await Dialogue.confirmer({
      titre: "Supprimer cette situation ?",
      texte: `« ${esc(situationPerso.nom)} » sera retirée de la liste « Vos situations ».`,
      ok: "Supprimer",
    });
    if (!confirme) return;
    this.regler(x => (x.perso = x.perso.filter(y => y.id !== situationPerso.id)));
    this.charger("depart");
    this.rendreBarre();
  },
  /* ----- canevas commun des applis de Glacis (20 novembre 2026) : les modes, les règles (réglages) sont dans
     l'en-tête, c'est-à-dire la barre de menus de Glacis (ou l'en-tête de la page ouverte seule) ; la ligne d'options
     porte la situation et l'affichage à gauche, les actions à droite ----- */
  choisirMode(id) {
    if (id === this.prefs().mode) return;
    if (id === "jouer") return this.versJouer();
    this.arreterBot();
    this.regler(y => (y.mode = "placer"));
    this.sel = null;
    this.attentePromo = null;
    this.rendreBarre();
    this.rendre();
  },
  /** Dessine la barre de commandes : situation, mode, aides à cocher, retourner l'échiquier, règles. */
  rendreBarre() {
    const zoneOptions = $("#options"),
      zoneDroite = $("#droite");
    if (!zoneOptions) return;
    const preferences = this.prefs(),
      sel = preferences.situation,
      perso = preferences.perso.some(situationPerso => situationPerso.id === sel);
    Canevas.mode(preferences.mode);
    zoneOptions.innerHTML = `<label class="cvG"><span class="cvNom">Situation</span><select class="cvSel" id="echSit"><optgroup label="Situations">${Object.entries(
      ECH_SITUATIONS
    )
      .map(([k, definition]) => `<option value="${k}"${k === sel ? " selected" : ""}>${esc(definition.nom)}</option>`)
      .join("")}</optgroup>
        ${preferences.perso.length ? `<optgroup label="Vos situations">${preferences.perso.map(situationPerso => `<option value="${esc(situationPerso.id)}"${situationPerso.id === sel ? " selected" : ""}>${esc(situationPerso.nom)}</option>`).join("")}</optgroup>` : ""}</select></label>
      ${perso ? `<button type="button" class="cvBtn" id="echSup" title="Retirer cette situation de « Vos situations »">Retirer</button>` : ""}
      <span class="cvG"><span class="cvNom">Afficher</span>
        <label class="cvPast"><input type="checkbox" id="echCp"${preferences.coups ? " checked" : ""}>coups possibles</label>
        <label class="cvPast" title="Les cases que la pièce choisie attaque"><input type="checkbox" id="echCt"${preferences.controle ? " checked" : ""}>cases contrôlées</label>
        <label class="cvPast"><input type="checkbox" id="echCo"${preferences.coord ? " checked" : ""}>coordonnées</label></span>`;
    zoneDroite.innerHTML = `<button type="button" class="cvBtn" id="echEff" title="Effacer les flèches et les cases colorées (clic droit sur l'échiquier pour en tracer)"${this.fleches.length || this.cases.size ? "" : " hidden"}>${ico("fermer")} Flèches</button>
      <button type="button" class="cvBtn" id="echRet" title="Tourner l'échiquier (voir du côté des Noirs)">${ico("retourner")} Retourner l'échiquier</button>`;
    $("#echSit", zoneOptions).onchange = evenement => {
      this.charger(evenement.target.value);
      this.rendreBarre();
    };
    $("#echSup", zoneOptions)?.addEventListener("click", () => this.supprimerPerso());
    /** Branche une case à cocher d'aide : le réglage est gardé et l'échiquier redessiné. */
    const caseACocher = (id, k) =>
      ($(id, zoneOptions).onchange = evenement => {
        this.regler(x => (x[k] = evenement.target.checked));
        this.rendre();
      });
    caseACocher("#echCp", "coups");
    caseACocher("#echCt", "controle");
    caseACocher("#echCo", "coord");
    $("#echRet", zoneDroite).onclick = () => {
      this.regler(x => (x.sens = x.sens === "w" ? "b" : "w"));
      this.rendre();
    };
    $("#echEff", zoneDroite).onclick = () => {
      this.effacerAnnot();
      this.rendre();
    };
  },
  /** La fenêtre des règles de la partie (chacun son tour, roque, prise en passant, promotion). */
  async dialogueRegles() {
    const regles = this.R();
    const reponse = await Dialogue.ouvrir(
      `<h3>Règles du jeu</h3><p class="small">Activez les règles au fur et à mesure qu'elles sont apprises. L'échec, le mat et le pat s'appliquent dès que les deux rois sont sur l'échiquier.</p>
      <div class="echRg">
        <label><input type="checkbox" id="rgT"${regles.tour ? " checked" : ""}><span><b>Chacun son tour</b> <span class="small">(décoché : on déplace les pièces librement, pour les exercices)</span></span></label>
        <label><input type="checkbox" id="rgD"${regles.doublePas ? " checked" : ""}><span><b>Le pion peut avancer de 2 cases</b> à son premier coup</span></label>
        <label><input type="checkbox" id="rgE"${regles.ep ? " checked" : ""}><span><b>Prise en passant</b></span></label>
        <label><input type="checkbox" id="rgR"${regles.roque ? " checked" : ""}><span><b>Roque</b></span></label>
        <label class="ligne"><b>Pion arrivé au bout</b> <select id="rgP"><option value="choix"${regles.promo === "choix" ? " selected" : ""}>il se transforme : on choisit la pièce</option><option value="dame"${regles.promo === "dame" ? " selected" : ""}>il devient une dame</option><option value="victoire"${regles.promo === "victoire" ? " selected" : ""}>il fait gagner la partie (mini-jeu)</option></select></label>
      </div>
      <p class="astuce">Clic droit sur l'échiquier : une case colorée (clic sur place) ou une flèche (en glissant). Avec Maj : bleu, Ctrl : jaune, Alt : vert. Flèche ← : annuler le dernier coup.</p>
      <div class="dlgB"><button class="btn" data-x>Annuler</button><button class="btn prim" data-ok>Appliquer</button></div>`,
      (boite, fermer) => {
        $("[data-x]", boite).onclick = () => fermer(null);
        $("[data-ok]", boite).onclick = () =>
          fermer({
            tour: $("#rgT", boite).checked,
            doublePas: $("#rgD", boite).checked,
            ep: $("#rgE", boite).checked,
            roque: $("#rgR", boite).checked,
            promo: $("#rgP", boite).value,
          });
      }
    );
    if (!reponse) return;
    this.arreterBot();
    this.regler(x => (x.regles = reponse));
    this.sel = null;
    this.verifierFin();
    this.sauver();
    this.rendre();
    this.botJouer();
  },
  /** Raccourcis clavier : flèche gauche ou Ctrl+Z annule, Échap désélectionne ; rend true si la touche a servi. */
  touche(evenement) {
    if (document.querySelector("dialog[open]") || evenement.target.closest?.("input, select, textarea")) return false;
    if (
      this.prefs().mode === "jouer" &&
      (evenement.key === "ArrowLeft" ||
        ((evenement.ctrlKey || evenement.metaKey) && evenement.key.toLowerCase() === "z"))
    ) {
      this.annuler();
      return true;
    }
    if (evenement.key === "Escape" && (this.sel != null || this.attentePromo)) {
      this.sel = null;
      this.attentePromo = null;
      this.rendre();
      return true;
    }
    return false;
  },
  /* ----- le robot adversaire (moteur : robot.js) ----- */
  reflexion: false,
  botId: 0,
  _w: null,
  bot() {
    return { actif: false, niveau: 1, couleur: "b", ...(this.prefs().bot || {}) };
  },
  /** Modifie les réglages du robot (actif, niveau, couleur), les garde et relance sa réflexion. */
  reglerBot(modification) {
    this.regler(x => {
      x.bot = { ...this.bot() };
      modification(x.bot);
    });
  },
  /** Est-ce au robot de jouer maintenant ? */
  botTour() {
    const reglagesRobot = this.bot();
    return (
      reglagesRobot.actif &&
      this.R().tour &&
      !this.fin &&
      this.s &&
      this.s.t === reglagesRobot.couleur &&
      this.prefs().mode === "jouer"
    );
  },
  /** Rend le Worker du robot (créé au premier appel), ou false si le navigateur ne sait pas en faire. */
  travailleur() {
    if (this._w !== null) return this._w;
    try {
      const src = `const Moteur = (${fabriqueMoteur.toString()})();\n${chercherCoup.toString()}\nonmessage = e => postMessage({id:e.data.id, m:chercherCoup(Moteur, e.data.fen, e.data.R, e.data.niveau)});`;
      this._w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    } catch (e) {
      console.warn("robot : pas de Worker", e);
      this._w = false;
    }
    return this._w;
  },
  /** Fait jouer le robot quand c'est son tour : il cherche un coup en arrière-plan, puis le joue. */
  botJouer() {
    if (!this.botTour() || this.reflexion) return;
    this.reflexion = true;
    this.sel = null;
    this.rendreCote();
    const id = ++this.botId,
      debutDuTemps = Date.now(),
      fen = Moteur.fen(this.s),
      regles = this.R(),
      niveau = this.bot().niveau;
    /** Quand le coup est trouvé : le joue (après une courte pause) si la partie n'a pas changé entre-temps. */
    const fini = coup => {
      if (id !== this.botId) return;
      setTimeout(
        () => {
          if (id !== this.botId) return;
          this.reflexion = false;
          const coupChoisi =
            coup &&
            Moteur.legaux(this.s, this.R()).find(
              x => x.de === coup.de && x.a === coup.a && (x.promo || null) === (coup.promo || null)
            );
          if (coupChoisi) this.executer(coupChoisi);
          else this.rendreCote();
        },
        Math.max(0, 650 - (Date.now() - debutDuTemps))
      );
    };
    const w = this.travailleur();
    if (w) {
      w.onmessage = e => {
        if (e.data.id === id) fini(e.data.m);
      };
      w.onerror = e => {
        console.warn(e);
        this._w = false;
        fini(chercherCoup(Moteur, fen, regles, niveau));
      };
      w.postMessage({ id, fen, R: regles, niveau });
    } else setTimeout(() => fini(chercherCoup(Moteur, fen, regles, niveau)), 30);
  },
  arreterBot() {
    this.botId++;
    this.reflexion = false;
  },
  /** Le HTML des réglages du robot (jouer contre lui, niveau, couleur). */
  htmlBot() {
    const reglagesRobot = this.bot();
    if (!this.R().tour)
      return `<p class="small echBotOff">${ico("robot")} Le robot joue seulement quand « chacun son tour » est activé (Règles du jeu).</p>`;
    return `<div class="echBot"><div class="echL"><span>Adversaire</span><span class="seg"><button class="btn${reglagesRobot.actif ? "" : " on"}" data-bot="0">${ico("deux")} Deux joueurs</button><button class="btn${reglagesRobot.actif ? " on" : ""}" data-bot="1">${ico("robot")} Le robot</button></span></div>
      ${
        reglagesRobot.actif
          ? `<div class="echL"><select id="echNiv">${NIVEAUX_BOT.map(([n, nom, description]) => `<option value="${n}"${reglagesRobot.niveau === n ? " selected" : ""}>${nom} : ${description}</option>`).join("")}</select></div>
        <div class="echL"><span>Il joue les</span><span class="seg"><button class="btn${reglagesRobot.couleur === "b" ? " on" : ""}" data-bc2="b">Noirs</button><button class="btn${reglagesRobot.couleur === "w" ? " on" : ""}" data-bc2="w">Blancs</button></span></div>
        ${this.reflexion ? `<div class="echRefl">${ico("robot")} Le robot réfléchit<span class="pts"><i>.</i><i>.</i><i>.</i></span></div>` : ""}`
          : ""
      }</div>`;
  },
  /** Branche les boutons du robot : actif ou non, niveau, couleur. */
  brancherBot(panneau) {
    panneau.querySelectorAll("[data-bot]").forEach(
      x =>
        (x.onclick = () => {
          this.reglerBot(reglage => (reglage.actif = x.dataset.bot === "1"));
          this.arreterBot();
          this.rendreCote();
          this.botJouer();
        })
    );
    $("#echNiv", panneau)?.addEventListener("change", evenement => {
      this.reglerBot(reglage => (reglage.niveau = +evenement.target.value));
      this.arreterBot();
      this.rendreCote();
      this.botJouer();
    });
    panneau.querySelectorAll("[data-bc2]").forEach(
      x =>
        (x.onclick = () => {
          this.reglerBot(reglage => (reglage.couleur = x.dataset.bc2));
          if ((x.dataset.bc2 === "w") !== (this.prefs().sens === "b"))
            this.regler(y => (y.sens = x.dataset.bc2 === "w" ? "b" : "w")); // le joueur humain en bas
          this.arreterBot();
          this.rendre();
          this.botJouer();
        })
    );
  },
};

/* « ? » : le rappel des règles de la partie, et les gestes utiles (panneau du canevas, sous le bouton) */
function ouvrirAide(pos) {
  Canevas.panneau(
    `<h3>Les règles de cette partie</h3>
    <p>${esc(Echecs.resumeRegles())}.</p>
    <p class="cvNote">On change les règles avec l'écrou. Pour jouer : cliquer une pièce puis sa case d'arrivée, ou la glisser.<br>Clic droit sur l'échiquier : une case colorée (clic sur place) ou une flèche (en glissant). Avec Maj : bleu, Ctrl : jaune, Alt : vert. Flèche ← : annuler le dernier coup.</p>`,
    pos
  );
}

/* ---------- démarrage ---------- */
(async () => {
  await Donnees.demarrer();
  Echecs.P = Echecs.normaliser(await Donnees.lire());
  document.body.dataset.enregistrement = Donnees.pont ? "classe" : "navigateur";
  await Canevas.monter({
    nom: "Échecs",
    icone: document.getElementById("iconeEchecs")?.innerHTML || "",
    modes: [
      { id: "jouer", nom: "Jouer", icone: "lectureMedia" },
      { id: "placer", nom: "Composer", icone: "crayonEdit" },
    ],
    mode: Echecs.prefs().mode,
    surMode: id => Echecs.choisirMode(id),
    reglages: { libelle: "Règles du jeu", ouvrir: () => Echecs.dialogueRegles() },
    aide: { libelle: "Aide", ouvrir: pos => ouvrirAide(pos) },
  });
  const credit = document.querySelector(".cvCredit");
  if (credit)
    credit.title = Donnees.pont
      ? "Parties et situations enregistrées dans le dossier de la classe."
      : "Ouverte hors de Glacis : parties et situations enregistrées dans ce navigateur.";
  Echecs.monter();
})();
