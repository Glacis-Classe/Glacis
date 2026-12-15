/* Tableau des nombres : les nombres rangés par dizaines, dix par ligne.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « tabNombres » des préférences (limite, début) ; ce qui est caché ou colorié est de
     la séance.
   Accroches : s'inscrit dans OUTILS (id « tabnombres ») ; mouvements de coeur/physique.js et de coeur/animations.js ;
     Manipuler.glisser ; fenêtre réductible (Fenetres.declarerMini).
   Pourquoi ainsi (demandes et décisions d'origine) :
   · Limite : jusqu'à 59, 79, 99 ou 100 ; commencer à 0 ou à 1 (dès 1 jusqu'à 100 : dix lignes pleines ;
     dès 0 jusqu'à 100 : 100 est seul sur sa onzième ligne).
   · Clic sur un nombre : le cacher / le montrer, ou le colorier (selon le mode).
   · Clic sur l'en-tête d'une ligne ou d'une colonne : cacher / montrer toute la ligne
     (une dizaine) ou toute la colonne (un chiffre des unités).
   · Nombre mystère, cacher au hasard, tout cacher / tout montrer, effacer les couleurs.
   Seuls les réglages (limite, début) sont gardés ; ce qui est caché ou colorié est celui de la séance.
   Outil « vivant » (17 novembre 2026, outils « vivants » ; mouvements de coeur/physique.js) :
   · Puzzle : les nombres cachés deviennent des étiquettes mélangées dans une réserve, à glisser à leur place : juste,
     l'étiquette se cale avec un petit rebond de la case (aimanter + accueillir) ; faux, la case se secoue et l'étiquette
     retourne à la réserve (refus) ; quand tout est replacé, la grille fait une seule petite vague. Le nombre mystère
     a son étiquette parmi trois voisines (± 1, ± 10).
   · Croix : une fenêtre en croix (n au centre, n − 1, n + 1, n − 10, n + 10) qu'on promène sur le tableau ; lâchée, elle se
     cale sur une case (aimanter). Par défaut elle CACHE ses cinq nombres, à retrouver avec +1, −1, +10, −10 ; un appui
     la soulève (les nombres et leurs écarts apparaissent) ; « Ne voir que la croix » inverse : le reste du tableau
     est caché. Un clic sur une case y amène la croix. Rien ne bouge en mode léger ou avec « réduire les animations ». */
import { $, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerOutils } from "./outils.js";
import { Fenetres } from "../coeur/fenetres.js";
import { Manipuler } from "./manipuler.js";

const TN_COULEURS = [
  ["#ffd84d", "jaune"],
  ["#8fd9a0", "vert"],
  ["#8cc4ff", "bleu"],
  ["#ffa8c8", "rose"],
  ["#ffb36b", "orange"],
];
/* un bouton de la capsule, en icône, allumé s'il est actif */
const boutonDeCapsule = (att, nom, icone, actif) =>
  `<button type="button" class="btnIc${actif ? " on" : ""}" ${att} title="${esc(nom)}" aria-label="${esc(nom)}">` +
  `${svg(icone)}</button>`;
/** Le tableau des nombres (outil) : cases à colorier, à cacher, à révéler. */
const TabNombres = {
  caches: new Set(),
  couleurs: new Map(),
  mode: "cacher",
  couleur: TN_COULEURS[0][0],
  mystere: null,
  /* séance seulement : étiquettes du puzzle (valeurs) et leurres du nombre mystère ; centre de la croix, croix seule visible, croix soulevée */
  tuiles: [],
  leurres: null,
  croix: null,
  croixVoir: false,
  croixLevee: false,
  /** Les réglages du tableau, relus et bornés (limite 59, 79, 99 ou 100 ; début à 0 ou 1). */
  prefs() {
    const enregistres = Prefs.lire().tabNombres || {};
    return {
      max: [59, 79, 99, 100].includes(+enregistres.max) ? +enregistres.max : 99,
      debut: enregistres.debut === 1 ? 1 : 0,
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    Prefs.ecrire({ tabNombres: x });
  },
  /* les nombres affichés, par lignes de dix : de 0 à 9, 10 à 19… (ou de 1 à 10, 11 à 20… en commençant à 1) */
  lignes() {
    const { max, debut } = this.prefs(),
      rangees = [];
    for (let debutRangee = debut; debutRangee <= max; debutRangee += 10)
      rangees.push(Array.from({ length: 10 }, (_, k) => (debutRangee + k <= max ? debutRangee + k : null)));
    return rangees;
  },
  /** Tous les nombres affichés, sans les cases vides. */
  nombres() {
    return this.lignes()
      .flat()
      .filter(ligne => ligne != null);
  },
  /** Ouvre (ou ferme) la fenêtre du tableau des nombres. */
  ouvrir() {
    if (typeof Fenetres !== "undefined") Fenetres.declarerMini("tabnombres");
    Panneaux.basculer(
      "tabnombres",
      { titre: "Tableau des nombres", icone: "tabNombres", largeur: 62, h: 46, agrandir: true },
      (corps, fenetre) => {
        this.corps = corps;
        this.monterEnTete(fenetre);
        this.construire();
      }
    );
  },
  /* l'en-tête dans le gabarit : le rôle du clic en icônes, la corbeille (effacer les couleurs), le tiroir ⚙ (limite et premier nombre) et « ? » ; les actions sont dans la capsule */
  monterEnTete(fenetre) {
    this.fenetre = fenetre;
    // le gabarit commun des fenêtres construit l'en-tête : les quatre modes, la corbeille, le tiroir de réglages et l'aide
    const gabarit = Panneaux.gabarit(fenetre, {
      modes: {
        liste: [
          { id: "cacher", icone: "oeil", nom: "Cacher : un clic cache ou montre un nombre" },
          {
            id: "colorier",
            icone: "pinceau",
            nom: "Colorier : un clic colorie un nombre (un 2e clic enlève la couleur)",
          },
          {
            id: "puzzle",
            icone: "puzzle",
            nom: "Puzzle : les nombres cachés deviennent des étiquettes à glisser à leur place",
          },
          {
            id: "croix",
            icone: "croix",
            nom: "Croix : cinq cases à promener sur le tableau : n, n − 1, n + 1, n − 10, n + 10",
          },
        ],
        courant: this.mode,
        // changer de mode redessine toute la fenêtre
        choisir: id => {
          this.mode = id;
          this.construire();
        },
      },
      // la corbeille n'efface que les couleurs : les nombres cachés restent cachés
      corbeille: {
        nom: "Effacer les couleurs",
        id: "tnEff",
        clic: () => {
          this.couleurs.clear();
          this.grille();
        },
      },
      reglages: { nom: "Réglages du tableau", construire: tiroir => this.dessinerTiroir(tiroir) },
      aide: () => this.bulles(),
    });
    gabarit.tiroir.element.dataset.tour = "tabnombres.reglages";
    this.modes = gabarit.modes;
    this.tiroir = gabarit.tiroir;
    // à la fermeture, la fenêtre et ses éléments sont oubliés
    fenetre.addEventListener("fermeture", () => (this.fenetre = this.modes = this.tiroir = null));
  },
  /* le tiroir : jusqu'où va le tableau, et par quel nombre commence la première ligne */
  dessinerTiroir(tiroir) {
    const preferences = this.prefs();
    // un bouton par limite, allumé sur celle du tableau
    const boutonDeLimite = limite =>
      `<button class="btn${preferences.max === limite ? " on" : ""}" data-max="${limite}" ` +
      `title="Nombres jusqu'à ${limite}">≤ ${limite}</button>`;
    tiroir.innerHTML =
      `<div class="grpNom">Jusqu'à</div>` +
      `<span class="boutonsSegmentes" role="group" aria-label="Jusqu'à">${[59, 79, 99, 100].map(boutonDeLimite).join("")}</span>
      <div class="grpNom">Premier nombre</div><span class="boutonsSegmentes" role="group" aria-label="Premier nombre">${[
        [0, "dès 0"],
        [1, "dès 1"],
      ]
        .map(
          ([valeurDebut, libelle]) =>
            `<button class="btn${preferences.debut === valeurDebut ? " on" : ""}" data-deb="${valeurDebut}" title="La première ligne commence à ${valeurDebut}">${esc(libelle)}</button>`
        )
        .join("")}</span>`;
    this.brancherReglages(tiroir);
  },
  /** Les bulles d'aide : l'élément visé et ce que l'on peut y faire. */
  bulles() {
    return [
      {
        sur: ".pModes",
        texte:
          "Ce que fait un clic sur un nombre : le cacher, le colorier, placer une étiquette, ou promener la croix.",
      },
      {
        sur: "#tableauNombresGrille",
        texte: "Un clic sur un nombre ; un clic sur un en-tête cache toute sa ligne ou sa colonne.",
      },
      { sur: "#tnMyst", texte: "Un nombre au hasard est remplacé par « ? » : à trouver, puis clic pour le montrer." },
      { sur: "#tableauNombresHasard", texte: "Cacher dix nombres au hasard." },
      { sur: "#tableauNombresToutCacher", texte: "Tout cacher." },
      { sur: "#tableauNombresToutMontrer", texte: "Tout montrer (les couleurs restent)." },
      { sur: "#tnEff", texte: "Effacer les couleurs (les nombres cachés restent cachés)." },
      {
        sur: ".boutonReglagesPanneau",
        texte: "Réglages : jusqu'à quel nombre va le tableau, et par quel nombre commence la première ligne.",
      },
    ];
  },
  /** Dessine toute la fenêtre : tableau, réserve, phrase et commandes du bas. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    corps.classList.add("tableauNombresCorps");
    corps.innerHTML = `<div class="tableauNombresEnsemble">
        <div class="tnZone"><div class="tnGrille" id="tableauNombresGrille"></div><div class="tableauNombresCroix" id="tableauNombresCroixZone"></div></div>
        <div class="tnRes" id="tableauNombresReserve" role="group" aria-label="Étiquettes à placer" hidden></div>
        <div class="tnInfo" id="tnInfo" aria-live="polite"></div></div>`;
    Panneaux.capsule(this.fenetre, this.capsuleHtml());
    this.modes?.choisir(this.mode);
    this.tiroir?.rendre();
    this.brancherActions(this.fenetre);
    this.suivreTaille(corps);
    this.grille();
  },
  /* la capsule : le nombre mystère (action principale), cacher et montrer ; selon le mode, les couleurs ou la croix */
  capsuleHtml() {
    const bouton = boutonDeCapsule;
    return (
      `<button class="btn actionPrincipale" id="tnMyst" ` +
      `title="Un nombre au hasard est remplacé par « ? » : à trouver, puis clic pour le montrer">` +
      `${svg("de", "iconeSvg iconeDansTexte")}Nombre mystère</button>
      ` +
      bouton('id="tableauNombresHasard"', "Cacher au hasard : dix nombres", "casesCachees") +
      bouton('id="tableauNombresToutCacher"', "Tout cacher", "cache") +
      bouton('id="tableauNombresToutMontrer"', "Tout montrer", "oeil") +
      this.paletteHtml() +
      this.croixHtml()
    );
  },
  /* en mode « colorier » : les couleurs à choisir */
  paletteHtml() {
    if (this.mode !== "colorier") return "";
    const couleur = ([teinte, nom]) =>
      `<button class="tableauNombresCouleur${this.couleur === teinte ? " on" : ""}" data-coul="${teinte}" ` +
      `style="--c:${teinte}" title="${esc(nom)}" aria-label="Colorier en ${esc(nom)}"></button>`;
    return `<span class="filet"></span><span class="tnCoul">${TN_COULEURS.map(couleur).join("")}</span>`;
  },
  /* en mode « croix » : ne voir que la croix, ou soulever la croix pour voir ses nombres */
  croixHtml() {
    if (this.mode !== "croix") return "";
    const lever = boutonDeCapsule(
      'id="tableauNombresLever"',
      this.croixLevee
        ? "Reposer la croix"
        : "Soulever la croix pour voir ses nombres (un appui sur la croix fait de même)",
      this.croixLevee ? "cache" : "oeil",
      this.croixLevee
    );
    return (
      `<span class="filet"></span><button type="button" class="valeur${this.croixVoir ? " on" : ""}" id="tnCxVoir" ` +
      `aria-pressed="${this.croixVoir}" title="Seule la croix est visible : le reste du tableau est caché (sinon, la ` +
      `croix cache ses cinq nombres : les retrouver avec +1, −1, +10, −10)">` +
      `${svg("oeil", "iconeSvg iconeDansTexte")}Ne voir que la croix</button>
          ${this.croixVoir ? "" : lever}`
    );
  },
  /** Branche les réglages du tiroir : jusqu'où va le tableau, début à 0 ou 1. */
  brancherReglages(corps) {
    corps.querySelectorAll("[data-max]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(y => (y.max = +element.dataset.max));
          this.nettoyer();
          this.construire();
        })
    );
    corps.querySelectorAll("[data-deb]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(y => (y.debut = +element.dataset.deb));
          this.nettoyer();
          this.construire();
        })
    );
  },
  /** Branche les boutons de la capsule : modes, cacher au hasard, tout montrer… */
  brancherActions(corps) {
    // nombre mystère : tiré au hasard parmi les nombres encore visibles
    $("#tnMyst", corps).onclick = () => {
      const visibles = this.nombres().filter(nombre => !this.caches.has(nombre));
      if (!visibles.length) return;
      this.mystere = visibles[Math.floor(Math.random() * visibles.length)];
      this.leurres = null;
      this.grille();
    };
    // cacher dix nombres encore visibles, tirés au hasard ; le nombre mystère est retiré
    $("#tableauNombresHasard", corps).onclick = () => {
      const visibles = this.nombres()
        .filter(nombre => !this.caches.has(nombre))
        .sort(() => Math.random() - 0.5)
        .slice(0, 10);
      visibles.forEach(visible => this.caches.add(visible));
      this.mystere = null;
      this.grille();
    };
    // tout cacher, puis tout montrer : les couleurs ne changent pas et le nombre mystère est retiré dans les deux cas
    $("#tableauNombresToutCacher", corps).onclick = () => {
      this.nombres().forEach(nombre => this.caches.add(nombre));
      this.mystere = null;
      this.grille();
    };
    $("#tableauNombresToutMontrer", corps).onclick = () => {
      this.caches.clear();
      this.mystere = null;
      this.grille();
    };
    // la couleur choisie sert au mode Colorier
    corps.querySelectorAll("[data-coul]").forEach(
      element =>
        (element.onclick = () => {
          this.couleur = element.dataset.coul;
          this.construire();
        })
    );
    // croix : bascule entre « la croix cache ses cinq nombres » et « seule la croix est visible » ; elle est reposée
    $("#tnCxVoir", corps)?.addEventListener("click", () => {
      this.croixVoir = !this.croixVoir;
      this.croixLevee = false;
      this.construire();
    });
    $("#tableauNombresLever", corps)?.addEventListener("click", () => this.soulever());
  },
  /* la croix suit la taille de la zone */
  suivreTaille(corps) {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => {
      if (corps.isConnected) this.placerCroix();
    });
    this._ro.observe($(".tnZone", corps));
  },
  /** Retire de ce qui est caché ou colorié les nombres qui ne sont plus dans le tableau. */
  nettoyer() {
    const existants = new Set(this.nombres());
    for (const n of [...this.caches]) if (!existants.has(n)) this.caches.delete(n);
    for (const n of [...this.couleurs.keys()]) if (!existants.has(n)) this.couleurs.delete(n);
    if (!existants.has(this.mystere)) this.mystere = null;
  },
  /** Redessine la grille des nombres, colonne par colonne. */
  grille() {
    const grille = $("#tableauNombresGrille", this.corps);
    if (!grille) return;
    const rangees = this.lignes(),
      { debut } = this.prefs();
    const unites = Array.from({ length: 10 }, (_, k) => (debut + k) % 10);
    // la grille : en-têtes de colonnes (chiffre des unités), puis chaque ligne avec son en-tête
    grille.style.setProperty("--lig", rangees.length);
    grille.innerHTML =
      `<button class="tableauNombresEntete tnCoin" title="Tout montrer" aria-label="Tout ` +
      `montrer" data-tout>${svg("oeil", "iconeSvg")}</button>${unites
        .map(
          (chiffre, indice) =>
            `<button class="tableauNombresEntete" ` +
            `data-col="${indice}" ` +
            `title="Cacher ou montrer la colonne des nombres terminés par ${chiffre}">${chiffre}</button>`
        )
        .join("")}
      ${rangees
        .map(
          (row, i) =>
            `<button class="tableauNombresEntete" data-lig="${i}" ` +
            `title="Cacher ou montrer la ligne de ${row[0]} à ${row.filter(nombre => nombre != null).at(-1)}">` +
            `${row[0]}</button>${row.map(nombre => this.caseHtml(nombre)).join("")}`
        )
        .join("")}`;
    // un clic sur une case, une ligne ou une colonne la cache ou la montre
    grille
      .querySelectorAll("[data-nombre-case]")
      .forEach(cellule => (cellule.onclick = () => this.clic(+cellule.dataset.nombreCase)));
    grille
      .querySelectorAll("[data-lig]")
      .forEach(
        element =>
          (element.onclick = () => this.basculer(rangees[+element.dataset.lig].filter(rangee => rangee != null)))
      );
    grille
      .querySelectorAll("[data-col]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.basculer(rangees.map(rangee => rangee[+element.dataset.col]).filter(rangee => rangee != null)))
      );
    $("[data-tout]", grille).onclick = () => {
      this.caches.clear();
      this.mystere = null;
      this.grille();
    };
    this.majReserve();
    this.placerCroix();
    this.majInfo();
  },
  /* ce qu'une case montre : « ? » (mystère), rien (cachée, ou voilée par la croix), sinon son nombre */
  contenu(n) {
    if (this.mystere === n) return "?";
    return this.caches.has(n) || this.voile(n) ? "" : String(n);
  },
  /* une case de la grille : vide au bout d'une ligne courte, sinon la cellule de son nombre */
  caseHtml(nombre) {
    return nombre == null ? `<span class="tableauNombresCase vide"></span>` : this.cellule(nombre);
  },
  /** Le HTML d'une cellule : caché, voilé, mystère ou colorié. */
  cellule(n) {
    const cache = this.caches.has(n),
      myst = this.mystere === n,
      voile = this.voile(n),
      teinte = this.couleurs.get(n);
    return (
      `<button class="tableauNombresCase${cache ? " cache" : ""}${voile ? " voile" : ""}${myst ? " myst" : ""}" ` +
      `data-nombre-case="${n}" style="${teinte ? `--fc:${teinte}` : ""}" ` +
      `aria-label="${cache || myst || voile ? "nombre caché" : n}">${this.contenu(n)}</button>`
    );
  },
  /* tout caché → tout montrer ; sinon tout cacher */
  basculer(nombres) {
    const tous = nombres.every(nombre => this.caches.has(nombre));
    nombres.forEach(nombre => (tous ? this.caches.delete(nombre) : this.caches.add(nombre)));
    if (nombres.includes(this.mystere)) this.mystere = null;
    this.grille();
  },
  /** Un clic sur le nombre « n » : son effet dépend du mode (croix, mystère, colorier, cacher). */
  clic(n) {
    if (this.mode === "croix") return this.amenerCroix(n);
    if (this.mystere === n) {
      this.mystere = null;
      return this.grille();
    }
    if (this.mode === "colorier") {
      this.couleurs.get(n) === this.couleur ? this.couleurs.delete(n) : this.couleurs.set(n, this.couleur);
    } else this.caches.has(n) ? this.caches.delete(n) : this.caches.add(n);
    this.grille();
  },
  pos(n) {
    const debut = this.prefs().debut;
    return { rangee: Math.floor((n - debut) / 10), colonne: (n - debut) % 10 };
  },
  cellEl(n) {
    return $(`#tableauNombresGrille [data-nombre-case="${n}"]`, this.corps);
  },

  /* ---------- puzzle : les nombres cachés deviennent des étiquettes mélangées ---------- */
  /* trois voisins du nombre mystère (± 1, ± 10 : les nombres des régularités), jamais le bon ni un nombre caché */
  leurresMyst() {
    if (this.mystere == null) return [];
    if (!this.leurres || this.leurres.n !== this.mystere) {
      const existants = new Set(this.nombres()),
        mystere = this.mystere;
      this.leurres = {
        n: mystere,
        voisins: [mystere - 10, mystere - 1, mystere + 1, mystere + 10]
          .filter(valeur => existants.has(valeur) && !this.caches.has(valeur))
          .sort(() => Math.random() - 0.5)
          .slice(0, 3),
      };
    }
    return this.leurres.voisins;
  },
  /** Les nombres attendus parmi les étiquettes : cachés, mystère et ses trois voisins. */
  attendues() {
    const attendus = new Set(this.caches);
    if (this.mystere != null) {
      attendus.add(this.mystere);
      this.leurresMyst().forEach(leurre => attendus.add(leurre));
    }
    return attendus;
  },
  /** Met à jour la réserve des étiquettes à placer. */
  majReserve() {
    const reserve = $("#tableauNombresReserve", this.corps);
    if (!reserve) return;
    const attendus = this.attendues();
    this.tuiles = this.tuiles.filter(tuile => attendus.has(tuile));
    for (const x of attendus)
      if (!this.tuiles.includes(x)) this.tuiles.splice(Math.floor(Math.random() * (this.tuiles.length + 1)), 0, x);
    const montre = this.mode === "puzzle" && this.tuiles.length > 0;
    reserve.hidden = !montre;
    reserve.innerHTML = montre
      ? `<span class="tnResN">À placer</span>` +
        this.tuiles
          .map(
            tuile =>
              `<button type="button" class="tableauNombresEtiquette" data-v="${tuile}" aria-label="Étiquette ${tuile}">${tuile}</button>`
          )
          .join("")
      : "";
    reserve.querySelectorAll(".tableauNombresEtiquette").forEach(
      etiquette =>
        (etiquette.onpointerdown = evenement => {
          const x = +etiquette.dataset.v,
            cadre = etiquette.getBoundingClientRect();
          Manipuler.glisser(evenement, {
            html: `<span class="tableauNombresEtiquette">${x}</span>`,
            w: cadre.width,
            h: cadre.height,
            depart: () => etiquette.classList.add("pris"),
            annule: () => etiquette.classList.remove("pris"),
            bouge: e => this.viser(e.clientX, e.clientY),
            poser: (ecranX, ecranY) => {
              this.viser();
              return this.poserEtiquette(x, etiquette, ecranX, ecranY);
            },
          });
        })
    );
  },
  /* la case visée par le doigt s'éclaire */
  viser(ecranX, ecranY) {
    this.corps.querySelectorAll(".tableauNombresCase.vise").forEach(cellule => cellule.classList.remove("vise"));
    if (ecranX == null) return;
    Manipuler.sous(ecranX, ecranY)?.closest?.(".tableauNombresCase[data-nombre-case]")?.classList.add("vise");
  },
  /* juste : l'étiquette se cale (aimanter) et la case ondule (accueillir) ; faux : la case se secoue, l'étiquette retourne à la réserve */
  poserEtiquette(x, tuile, ecranX, ecranY) {
    const cel = Manipuler.sous(ecranX, ecranY)?.closest?.(".tableauNombresCase[data-nombre-case]"),
      n = cel ? +cel.dataset.nombreCase : null,
      avant = this.tuiles.length;
    if (n !== x || !(this.caches.has(n) || this.mystere === n)) {
      if (cel) Physique.secouer(cel, { amplitude: 7 });
      const cadre = tuile.getBoundingClientRect();
      tuile.classList.remove("pris");
      Physique.aimanter(tuile, ecranX - (cadre.left + cadre.width / 2), ecranY - (cadre.top + cadre.height / 2));
      return true;
    }
    if (this.mystere === n) this.mystere = null;
    else this.caches.delete(n);
    this.grille();
    const cellule = this.cellEl(n),
      cadre = cellule.getBoundingClientRect();
    Physique.aimanter(cellule, ecranX - (cadre.left + cadre.width / 2), ecranY - (cadre.top + cadre.height / 2));
    Physique.accueillir(cellule);
    if (avant > 0 && !this.tuiles.length) this.vague();
    return true;
  },
  /* tout est replacé : une seule petite vague, en diagonale, sur la grille */
  vague() {
    Physique.vague(this.corps.querySelectorAll("#tableauNombresGrille .tableauNombresCase[data-nombre-case]"), {
      forme: "gonfle",
      retard: cellule => {
        const position = this.pos(+cellule.dataset.nombreCase);
        return (position.rangee + position.colonne) * 26;
      },
    });
  },

  /* ---------- fenêtre en croix : n au centre, n − 1, n + 1, n − 10, n + 10 ---------- */
  /* les centres possibles : les quatre voisins existent, dans le tableau et sur les mêmes lignes et colonnes */
  centres() {
    const { debut, max } = this.prefs();
    return this.nombres().filter(nombre => {
      const colonne = this.pos(nombre).colonne;
      return colonne >= 1 && colonne <= 8 && nombre - 10 >= debut && nombre + 10 <= max;
    });
  },
  /* le centre possible le plus proche de n (dans le plan lignes × colonnes) */
  procheCentre(n) {
    const centres = this.centres();
    if (!centres.length) return null;
    const position = this.pos(n);
    return centres.reduce(
      (meilleur, candidat) => {
        const autre = this.pos(candidat),
          ecart = (autre.rangee - position.rangee) ** 2 + (autre.colonne - position.colonne) ** 2;
        return ecart < meilleur.distance ? { nombre: candidat, distance: ecart } : meilleur;
      },
      { nombre: centres[0], distance: Infinity }
    ).nombre;
  },
  /* la croix, remise sur un centre possible si les réglages (limite, début) ont changé */
  croixN() {
    const centres = this.centres();
    if (!centres.length) return null;
    if (!centres.includes(this.croix)) {
      const { debut, max } = this.prefs();
      this.croix = this.procheCentre(this.croix ?? Math.round((debut + max) / 2));
    }
    return this.croix;
  },
  casesCroix(n = this.croixN()) {
    return n == null ? [] : [n - 10, n - 1, n, n + 1, n + 10];
  },
  /* une case est voilée par la croix (elle cache ses cinq cases, soulevée elle ne cache plus) ou par son contraire (« ne voir que la croix ») */
  voile(n) {
    if (this.mode !== "croix" || this.croixN() == null) return false;
    const dans = this.casesCroix().includes(n);
    return this.croixVoir ? !dans : dans && !this.croixLevee;
  },
  /* met à jour le voile des cases sans redessiner la grille (la croix se promène) */
  majVoiles() {
    this.corps.querySelectorAll("#tableauNombresGrille .tableauNombresCase[data-nombre-case]").forEach(cellule => {
      const n = +cellule.dataset.nombreCase,
        voile = this.voile(n);
      cellule.classList.toggle("voile", voile);
      cellule.textContent = this.contenu(n);
      cellule.setAttribute(
        "aria-label",
        this.caches.has(n) || this.mystere === n || voile ? "nombre caché" : String(n)
      );
    });
  },
  /* dessine la croix : cinq blocs posés sur les cinq cases ; depuis = {dx, dy} : elle arrive en ressort de ce décalage */
  placerCroix({ depuis } = {}) {
    const zoneCroix = $("#tableauNombresCroixZone", this.corps);
    if (!zoneCroix) return;
    const n = this.mode === "croix" ? this.croixN() : null;
    if (n == null) {
      zoneCroix.innerHTML = "";
      return;
    }
    const cadreZone = zoneCroix.getBoundingClientRect(),
      levee = this.croixLevee && !this.croixVoir;
    const blocs = [
      [n - 10, "−10"],
      [n - 1, "−1"],
      [n, ""],
      [n + 1, "+1"],
      [n + 10, "+10"],
    ]
      .map(([numero, texte]) => {
        const cadre = this.cellEl(numero)?.getBoundingClientRect();
        if (!cadre) return "";
        return (
          `<div class="tnCxB${numero === n ? " centre" : ""}" ` +
          `style="left:${cadre.left - cadreZone.left}px;top:${cadre.top - cadreZone.top}px;width:${cadre.width}px;height:${cadre.height}px">${levee && texte ? `<i>${esc(texte)}</i>` : ""}</div>`
        );
      })
      .join("");
    zoneCroix.innerHTML = `<div class="tnCxP${levee ? " levee" : ""}${this.croixVoir ? " seule" : ""}">${blocs}</div>`;
    const croix = zoneCroix.firstElementChild;
    croix.onpointerdown = evenement => this.glisserCroix(evenement);
    if (depuis) Physique.aimanter(croix, depuis.dx, depuis.dy);
  },
  /* un clic sur une case amène la croix sur cette case (ou la plus proche possible) */
  amenerCroix(n) {
    const centre = this.procheCentre(n);
    if (centre == null || centre === this.croixN()) return;
    const cadreAvant = this.cellEl(this.croix)?.getBoundingClientRect(),
      cadreApres = this.cellEl(centre)?.getBoundingClientRect();
    this.croix = centre;
    this.majVoiles();
    this.placerCroix(
      cadreAvant && cadreApres
        ? { depuis: { dx: cadreAvant.left - cadreApres.left, dy: cadreAvant.top - cadreApres.top } }
        : {}
    );
    this.majInfo();
  },
  /* promener la croix : elle suit le doigt, les cases qu'elle voile changent en direct ; lâchée, elle se cale sur la case la plus proche (aimanter).
     Un appui sans déplacement la soulève ou la repose. */
  glisserCroix(evenement) {
    if (evenement.button > 0) return;
    evenement.preventDefault();
    const zoneCroix = $("#tableauNombresCroixZone", this.corps),
      croix = zoneCroix.firstElementChild,
      cadreGrille = $("#tableauNombresGrille", this.corps).getBoundingClientRect();
    if (!croix) return;
    const centres = this.centres(),
      positions = new Map(
        centres.map(candidat => {
          const cadre = this.cellEl(candidat).getBoundingClientRect();
          return [candidat, { x: cadre.left + cadre.width / 2, y: cadre.top + cadre.height / 2 }];
        })
      );
    const cadresBlocs = [...croix.children].map(bloc => bloc.getBoundingClientRect()),
      limites = {
        l: Math.min(...cadresBlocs.map(cadre => cadre.left)),
        r: Math.max(...cadresBlocs.map(cadre => cadre.right)),
        t: Math.min(...cadresBlocs.map(cadre => cadre.top)),
        b: Math.max(...cadresBlocs.map(cadre => cadre.bottom)),
      };
    const positionDepart = positions.get(this.croixN()),
      departX = evenement.clientX,
      departY = evenement.clientY;
    let parti = false,
      decalageX = 0,
      decalageY = 0,
      proche = this.croix;
    /** Pendant le geste : la croix suit la souris (le glissement ne commence qu'au-delà de 6 pixels). */
    const bouge = e => {
      if (!parti) {
        if (Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
        parti = true;
        croix.getAnimations().forEach(animation => animation.cancel());
        croix.classList.add("pris");
      }
      decalageX = Math.max(cadreGrille.left - limites.l, Math.min(cadreGrille.right - limites.r, e.clientX - departX));
      decalageY = Math.max(cadreGrille.top - limites.t, Math.min(cadreGrille.bottom - limites.b, e.clientY - departY));
      croix.style.transform = `translate(${decalageX}px, ${decalageY}px)`;
      let best = proche,
        ecartMin = Infinity;
      for (const [candidat, position] of positions) {
        const ecart = Math.hypot(
          position.x - (positionDepart.x + decalageX),
          position.y - (positionDepart.y + decalageY)
        );
        if (ecart < ecartMin) {
          ecartMin = ecart;
          best = candidat;
        }
      }
      if (best !== proche) {
        proche = best;
        this.croix = best;
        this.majVoiles();
        this.majInfo();
      }
    };
    /** Fin du geste : la croix se cale sur le centre le plus proche. */
    const fin = e => {
      removeEventListener("pointermove", bouge);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      if (!parti) {
        if (e.type === "pointerup") this.soulever();
        return;
      }
      const positionArrivee = positions.get(proche);
      this.croix = proche;
      this.placerCroix({
        depuis: {
          dx: positionDepart.x + decalageX - positionArrivee.x,
          dy: positionDepart.y + decalageY - positionArrivee.y,
        },
      }); // elle se cale sur la case
    };
    addEventListener("pointermove", bouge);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },
  /* soulever la croix : ses nombres et leurs écarts apparaissent ; la reposer les cache de nouveau */
  soulever() {
    if (this.croixVoir) return;
    this.croixLevee = !this.croixLevee;
    this.construire();
    if (!Mouv.reduit())
      this.corps
        .querySelectorAll(".tnCxB")
        .forEach(bloc =>
          bloc.animate(
            [
              { transform: "translateY(0)" },
              { transform: `translateY(${this.croixLevee ? -0.5 : -0.2}rem)` },
              { transform: "none" },
            ],
            { duration: 360, easing: "ease-out" }
          )
        );
  },
  /* la phrase sous le tableau : de quoi parler des régularités (+1, −1, +10, −10) */
  majInfo() {
    const e = $("#tnInfo", this.corps);
    if (!e) return;
    const n = this.mode === "croix" ? this.croixN() : null;
    let texte = "";
    if (this.mode === "puzzle")
      texte = this.tuiles.length
        ? "Glisser chaque étiquette à sa place dans le tableau."
        : "Cacher des nombres (clic, « Cacher au hasard »), puis les remettre avec les étiquettes.";
    else if (this.mode === "croix") {
      if (n == null) texte = "Pas de croix possible avec ces réglages (il faut au moins trois lignes).";
      else if (this.croixVoir) texte = "Seule la croix est visible : quels sont les autres nombres du tableau ?";
      else
        texte = this.croixLevee
          ? `Au centre ${n} · avant (−1) ${n - 1} · après (+1) ${n + 1} · au-dessus (−10) ${n - 10} · au-dessous (+10) ${n + 10}`
          : "Quels sont les cinq nombres cachés par la croix ? Appui sur la croix pour vérifier.";
    }
    e.textContent = texte;
  },
};
declarerOutils({
  id: "tabnombres",
  rang: 120,
  nom: "Tableau des nombres",
  icone: "tabNombres",
  desc: "Les nombres par dizaines jusqu'à 59, 79, 99 ou 100 : cacher, colorier, lignes et colonnes",
  ouvrir: () => TabNombres.ouvrir(),
});

export { TabNombres };
