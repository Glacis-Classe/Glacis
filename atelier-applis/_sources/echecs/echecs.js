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
// les petits outils communs des applis (voir l'en-tête de _canevas/canevas.js)
const { chercher, html, poser, poserAvant, toast, Dialogue } = Canevas;

/* pictogrammes au trait (grille 24, comme ceux de Glacis) : jamais d'émoji dans l'interface */
const ICO = {
  deux: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c3 0 5 1.8 5 4.8"/>',
  robot:
    '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8"/>' +
    '<circle cx="12" cy="3.6" r="1"/><circle cx="9.3" cy="13" r="1.2"/>' +
    '<circle cx="14.7" cy="13" r="1.2"/><path d="M9.5 16.3h5"/>',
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
const ico = nom => html`<svg class="iconeBouton" viewBox="0 0 24 24" aria-hidden="true">${html.brut(ICO[nom])}</svg>`;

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
            toast("Enregistrement impossible dans le dossier de la classe : " + (e?.message || e), "warn");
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
  r: `<path d="M27 16h11v8h6v-8h12v8h6v-8h11v20l-7 6v26l7 6v4H27v-4l7-6V42l-7-6z"/><path d="M34 42h32" class="traitInterne"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  b:
    '<circle cx="50" cy="12" r="5"/><path d="M50 18c-13 9-19 20-15 31h30c4-11-2-22-15-31z"/>' +
    '<path d="M56 28l-9 11" class="traitInterne"/><path d="M35 49h30l2 6H33z"/>' +
    '<path d="M38 55c0 9-3 16-9 23h42c-6-7-9-14-9-23z"/>' +
    '<rect x="22" y="78" width="56" height="10" rx="4"/>',
  n:
    '<path d="M71 78H30c-1-12 5-20 14-28-6 1-11 4-15 7-4 3-9 1-10-3-1-3 1-6 4-9 6-6 11-12 14-19l1-9 6 6c3-1 6-1 9 0 14 4 22 17 22 32 0 9-2 16-4 23z"/>' +
    '<circle cx="41" cy="33" r="2.6" class="oeilPiece"/>' +
    '<path d="M58 30c5 6 8 14 8 24" class="traitInterne"/>' +
    '<rect x="22" y="78" width="56" height="10" rx="4"/>',
  q:
    '<circle cx="18" cy="28" r="5"/><circle cx="35" cy="20" r="5"/><circle cx="50" cy="16" r="5"/>' +
    '<circle cx="65" cy="20" r="5"/><circle cx="82" cy="28" r="5"/>' +
    '<path d="M19 33l10 31h42l10-31-15 14-1-22-8 20-7-24-7 24-8-20-1 22z"/>' +
    '<path d="M29 64c2 6 0 10-4 14h50c-4-4-6-8-4-14z"/><path d="M30 66h40" class="traitInterne"/>' +
    '<rect x="22" y="78" width="56" height="10" rx="4"/>',
  k:
    '<path d="M46 6h8v7h7v8h-7v8h-8v-8h-7v-8h7z"/>' +
    '<path d="M50 30c-17 0-27 9-24 21l6 15h36l6-15c3-12-7-21-24-21z"/>' +
    '<path d="M50 30v36" class="traitInterne"/><path d="M32 66c2 5 0 9-4 12h44c-4-3-6-7-4-12z"/>' +
    '<path d="M32 68h36" class="traitInterne"/><rect x="22" y="78" width="56" height="10" rx="4"/>',
};
/** Ce que la règle « promo » veut dire, en mots (« choix » : le joueur choisit sa pièce). */
const LIBELLE_PROMOTION = { victoire: "pion au bout : victoire", dame: "promotion en dame" };
const NOM_PIECE = { p: "pion", n: "cavalier", b: "fou", r: "tour", q: "dame", k: "roi" };
const pieceSvg = piece =>
  html`<svg class="pieceEchecs" data-couleur="${Moteur.couleurDe(piece)}" viewBox="0 0 100 100">${html.brut(PIECES_SVG[Moteur.typeDe(piece)])}</svg>`;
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

/* La partie enregistrée garde le dernier coup sous ses noms d'origine, « de » et « a » (« à ») : les changer rendrait
   illisible la partie déjà gardée. Ces deux fonctions font le passage avec « depart » et « arrivee ». */
const dernierCoupAEnregistrer = coup => coup && { de: coup.depart, a: coup.arrivee };
const dernierCoupLu = coup => (coup ? { depart: coup.de, arrivee: coup.a } : null);

const Echecs = {
  preferencesChargees: null,
  etat: null,
  init: null,
  hist: [],
  etoiles: new Set(),
  selection: null,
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
    const preferences = { ...ECH_DEFAUT, ...piece, regles: { ...ECH_DEFAUT.regles, ...(piece.regles || {}) } };
    if (!Array.isArray(preferences.perso)) preferences.perso = [];
    preferences.perso = preferences.perso.filter(
      situationEnregistree =>
        situationEnregistree &&
        typeof situationEnregistree.id === "string" &&
        typeof situationEnregistree.fen === "string"
    );
    if (preferences.mode !== "placer") preferences.mode = "jouer";
    if (preferences.sens !== "b") preferences.sens = "w";
    return preferences;
  },
  prefs() {
    return this.preferencesChargees || (this.preferencesChargees = this.normaliser(null));
  },
  regler(modification) {
    modification(this.prefs());
    Donnees.ecrire(this.preferencesChargees);
  },
  reglesActives() {
    return this.prefs().regles;
  },
  /* ----- situation ----- */
  situation(k) {
    return ECH_SITUATIONS[k] || this.prefs().perso.find(situation => situation.id === k) || ECH_SITUATIONS.depart;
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
    this.etat = Moteur.lireFen(init.fen);
    this.etoiles = new Set((init.etoiles || []).map(Moteur.indiceDeCase));
    this.hist = [];
    this.selection = null;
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
      preferences =>
        (preferences.partie = {
          init: this.init,
          fen: Moteur.notationFen(this.etat),
          etoiles: [...this.etoiles].map(Moteur.nomDeCase),
          sans: this.hist.map(coupJoue => coupJoue.san),
          dernier: dernierCoupAEnregistrer(this.dernier),
        })
    );
  },
  /** S'assure qu'une partie est prête : reprend la partie gardée, sinon charge la situation choisie. */
  assurer() {
    if (this.etat) return;
    const partieEnregistree = this.prefs().partie;
    if (partieEnregistree?.fen) {
      try {
        this.init = partieEnregistree.init;
        this.etat = Moteur.lireFen(partieEnregistree.fen);
        this.etoiles = new Set((partieEnregistree.etoiles || []).map(Moteur.indiceDeCase));
        this.dernier = dernierCoupLu(partieEnregistree.dernier);
        this.hist = (partieEnregistree.sans || []).map(san => ({ san, ancien: true }));
        this.verifierFin();
        return;
      } catch {
        // partie enregistrée illisible : on repart de la situation choisie
      }
    }
    const situation = this.situation(this.prefs().situation);
    this.init = { fen: situation.fen, etoiles: situation.etoiles || [] };
    this.etat = Moteur.lireFen(situation.fen);
    this.etoiles = new Set((situation.etoiles || []).map(Moteur.indiceDeCase));
  },
  effacerAnnot() {
    this.cases = new Map();
    this.fleches = [];
  },
};

/** Ajoute à Echecs les méthodes d'un autre fichier : l'objet reste UN seul, « this » y est toujours Echecs. */
Echecs.declarerPartie = partie => Object.assign(Echecs, partie);
