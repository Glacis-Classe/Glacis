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
import { Fenetres } from "../coeur/fenetres.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerOutils } from "./outils.js";

/** Les réglages gardés : jusqu'où va le tableau (59, 79, 99 ou 100) et son premier nombre (0 ou 1).
 *  @typedef {{max: number, debut: number}} ReglagesDuTableauDesNombres */
/** La fenêtre, les réglages et la grille : les membres écrits dans ce module.
 *  @typedef {{declarerPartie: (partie: PartieDObjet<TableauDesNombres>) => void, corps: ElementDePage,
 *    fenetre: ?HTMLElement, modes: ?import("../coeur/panneaux.js").ModesDePanneau,
 *    tiroir: ?import("../coeur/panneaux.js").TiroirDePanneau, _ro?: ResizeObserver,
 *    caches: Set<number>, couleurs: Map<number, string>, mode: string, couleur: string, mystere: ?number,
 *    tuiles: number[], leurres: ?{n: number, voisins: number[]}, croix: ?number, croixVoir: boolean,
 *    croixLevee: boolean, prefs: () => ReglagesDuTableauDesNombres,
 *    regler: (modification: (reglages: ReglagesDuTableauDesNombres) => unknown) => void,
 *    lignes: () => (number | null)[][], nombres: () => number[], ouvrir: () => void,
 *    monterEnTete: (fenetre: HTMLElement) => void, dessinerTiroir: (tiroir: HTMLElement) => void,
 *    bulles: () => {sur: string, texte: string}[], construire: () => void, capsuleHtml: () => MorceauHtml,
 *    paletteHtml: () => MorceauHtml | "", croixHtml: () => MorceauHtml | "",
 *    brancherReglages: (corps: HTMLElement) => void, brancherActions: (corps: HTMLElement) => void,
 *    suivreTaille: (corps: HTMLElement) => void, nettoyer: () => void, grille: () => void,
 *    contenu: (n: number) => string, caseHtml: (nombre: ?number) => MorceauHtml, cellule: (n: number) => MorceauHtml,
 *    basculer: (nombres: number[]) => void, clic: (n: number) => void,
 *    position: (n: number) => {rangee: number, colonne: number},
 *    cellEl: (n: ?number) => ?ElementDePage}} MembresDuTableauDesNombres */
/** Le tableau des nombres entier, avec ses deux modes écrits à part.
 *  @typedef {MembresDuTableauDesNombres & import("./tableau-nombres-croix.js").MembresDeLaCroix
 *    & import("./tableau-nombres-puzzle.js").MembresDuPuzzle} TableauDesNombres */

const TN_COULEURS = [
  ["#ffd84d", "jaune"],
  ["#8fd9a0", "vert"],
  ["#8cc4ff", "bleu"],
  ["#ffa8c8", "rose"],
  ["#ffb36b", "orange"],
];
/** un bouton de la capsule, en icône, allumé s'il est actif
 *  @param {MorceauHtml} att l'attribut qui le désigne (id="…")
 *  @param {string} nom
 *  @param {string} icone
 *  @param {boolean} [actif] */
const boutonDeCapsule = (att, nom, icone, actif) =>
  html`<button type="button" class="boutonPictogramme${actif ? " on" : ""}" ${att} title="${nom}" aria-label="${nom}">${svg(icone)}</button>`;
/** Le tableau des nombres (outil) : cases à colorier, à cacher, à révéler. */
const TabNombres = /** @type {TableauDesNombres} */ (
  /** @satisfies {MembresDuTableauDesNombres & ThisType<TableauDesNombres>} */ ({
    /** La croix et le puzzle sont écrits dans outils/tableau-nombres-croix.js et tableau-nombres-puzzle.js : ils ajoutent leurs membres ici, sans en remplacer un. */
    declarerPartie(partie) {
      for (const nom of Object.keys(partie)) {
        if (Object.hasOwn(this, nom))
          throw new Error(`TabNombres.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[nom] =
          /** @type {Record<string, unknown>} */ (partie)[nom];
      }
    },
    /** Le corps de la fenêtre, posé à son ouverture : rien ne se dessine avant. */
    corps: /** @type {ElementDePage} */ (/** @type {unknown} */ (null)),
    /** La fenêtre et les pièces de son en-tête (null quand elle est fermée).
     *  @type {?HTMLElement} */
    fenetre: null,
    /** @type {?import("../coeur/panneaux.js").ModesDePanneau} */
    modes: null,
    /** @type {?import("../coeur/panneaux.js").TiroirDePanneau} */
    tiroir: null,
    /** Les nombres cachés.
     *  @type {Set<number>} */
    caches: new Set(),
    /** Les nombres coloriés et leur couleur.
     *  @type {Map<number, string>} */
    couleurs: new Map(),
    mode: "cacher",
    couleur: TN_COULEURS[0][0],
    /** Le nombre mystère (sinon null).
     *  @type {?number} */
    mystere: null,
    /* séance seulement : étiquettes du puzzle (valeurs) et leurres du nombre mystère ; centre de la croix, croix seule visible, croix soulevée */
    /** @type {number[]} */
    tuiles: [],
    /** Les voisins proposés avec le nombre mystère « n ».
     *  @type {?{n: number, voisins: number[]}} */
    leurres: null,
    /** Le nombre au centre de la croix (sinon null).
     *  @type {?number} */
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
    /** Modifie les réglages (« modification » reçoit leur objet) et les enregistre.
     */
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
    /** l'en-tête dans le gabarit : le rôle du clic en icônes, la corbeille (effacer les couleurs), le tiroir ⚙ (limite et premier nombre) et « ? » ; les actions sont dans la capsule
     */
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
      /** @type {import("../coeur/panneaux.js").TiroirDePanneau} */ (gabarit.tiroir).element.dataset.tour =
        "tabnombres.reglages";
      this.modes = gabarit.modes;
      this.tiroir = gabarit.tiroir;
      // à la fermeture, la fenêtre et ses éléments sont oubliés
      fenetre.addEventListener("fermeture", () => (this.fenetre = this.modes = this.tiroir = null));
    },
    /** le tiroir : jusqu'où va le tableau, et par quel nombre commence la première ligne
     * */
    dessinerTiroir(tiroir) {
      const preferences = this.prefs();
      // un bouton par limite, allumé sur celle du tableau
      /** @param {number} limite */
      const boutonDeLimite = limite =>
        html`<button class="btn${preferences.max === limite ? " on" : ""}" data-max="${limite}" title="Nombres jusqu'à ${limite}">≤ ${limite}</button>`;
      tiroir.innerHTML = html`<div class="titreDeGroupe">Jusqu'à</div><span class="boutonsSegmentes" role="group" aria-label="Jusqu'à">${[59, 79, 99, 100].map(boutonDeLimite)}</span>
      <div class="titreDeGroupe">Premier nombre</div><span class="boutonsSegmentes" role="group" aria-label="Premier nombre">${[
        [0, "dès 0"],
        [1, "dès 1"],
      ].map(
        ([valeurDebut, libelle]) =>
          html`<button class="btn${preferences.debut === valeurDebut ? " on" : ""}" data-deb="${valeurDebut}" title="La première ligne commence à ${valeurDebut}">${libelle}</button>`
      )}</span>`;
      this.brancherReglages(tiroir);
    },
    /** Les bulles d'aide : l'élément visé et ce que l'on peut y faire. */
    bulles() {
      return [
        {
          sur: ".panneauModes",
          texte:
            "Ce que fait un clic sur un nombre : le cacher, le colorier, placer une étiquette, ou promener la croix.",
        },
        {
          sur: "#tableauNombresGrille",
          texte: "Un clic sur un nombre ; un clic sur un en-tête cache toute sa ligne ou sa colonne.",
        },
        {
          sur: "#tableauNombresMystere",
          texte: "Un nombre au hasard est remplacé par « ? » : à trouver, puis clic pour le montrer.",
        },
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
      corps.innerHTML = html`<div class="tableauNombresEnsemble">
        <div class="tableauNombresZone"><div class="tableauNombresCasesGrille" id="tableauNombresGrille"></div><div class="tableauNombresCroix" id="tableauNombresCroixZone"></div></div>
        <div class="tableauNombresReserveEtiquettes" id="tableauNombresReserve" role="group" aria-label="Étiquettes à placer" hidden></div>
        <div class="tableauNombresInformation" id="tableauNombresInformationZone" aria-live="polite"></div></div>`;
      Panneaux.capsule(/** @type {HTMLElement} */ (this.fenetre), this.capsuleHtml());
      this.modes?.choisir(this.mode);
      this.tiroir?.rendre();
      this.brancherActions(/** @type {HTMLElement} */ (this.fenetre));
      this.suivreTaille(corps);
      this.grille();
    },
    /* la capsule : le nombre mystère (action principale), cacher et montrer ; selon le mode, les couleurs ou la croix */
    capsuleHtml() {
      const bouton = boutonDeCapsule;
      return html`<button class="btn actionPrincipale" id="tableauNombresMystere" title="Un nombre au hasard est remplacé par « ? » : à trouver, puis clic pour le \
montrer">${svg("de", "iconeSvg iconeDansTexte")}Nombre mystère</button>
      ${bouton(html`id="tableauNombresHasard"`, "Cacher au hasard : dix nombres", "casesCachees")}${bouton(html`id="tableauNombresToutCacher"`, "Tout cacher", "cache")}\
${bouton(html`id="tableauNombresToutMontrer"`, "Tout montrer", "oeil")}${this.paletteHtml()}${this.croixHtml()}`;
    },
    /* en mode « colorier » : les couleurs à choisir */
    paletteHtml() {
      if (this.mode !== "colorier") return "";
      /** @param {string[]} donnees */
      const couleur = ([teinte, nom]) =>
        html`<button class="tableauNombresCouleur${this.couleur === teinte ? " on" : ""}" data-coul="${teinte}" style="--c:${teinte}" title="${nom}" aria-label="Colorier en ${nom}"></button>`;
      return html`<span class="filet"></span><span class="tableauNombresCouleurs">${TN_COULEURS.map(couleur)}</span>`;
    },
    /* en mode « croix » : ne voir que la croix, ou soulever la croix pour voir ses nombres */
    croixHtml() {
      if (this.mode !== "croix") return "";
      const lever = boutonDeCapsule(
        html`id="tableauNombresLever"`,
        this.croixLevee
          ? "Reposer la croix"
          : "Soulever la croix pour voir ses nombres (un appui sur la croix fait de même)",
        this.croixLevee ? "cache" : "oeil",
        this.croixLevee
      );
      return html`<span class="filet"></span><button type="button" class="valeur${this.croixVoir ? " on" : ""}" id="tableauNombresBoutonCroix" aria-pressed="${String(this.croixVoir)}"
      title="Seule la croix est \
visible : le reste du tableau est caché (sinon, la croix cache ses cinq nombres : les retrouver avec +1, −1, +10, −10)">${svg("oeil", "iconeSvg iconeDansTexte")}Ne voir que la \
croix</button>
          ${this.croixVoir ? "" : lever}`;
    },
    /** Branche les réglages du tiroir : jusqu'où va le tableau, début à 0 ou 1.
     * */
    brancherReglages(corps) {
      corps.querySelectorAll("[data-max]").forEach(
        element =>
          (element.onclick = () => {
            this.regler(y => (y.max = +(/** @type {string} */ (element.dataset.max))));
            this.nettoyer();
            this.construire();
          })
      );
      corps.querySelectorAll("[data-deb]").forEach(
        element =>
          (element.onclick = () => {
            this.regler(y => (y.debut = +(/** @type {string} */ (element.dataset.deb))));
            this.nettoyer();
            this.construire();
          })
      );
    },
    /** Branche les boutons de la capsule : modes, cacher au hasard, tout montrer…
     * */
    brancherActions(corps) {
      // nombre mystère : tiré au hasard parmi les nombres encore visibles
      elementExige("#tableauNombresMystere", corps).onclick = () => {
        const visibles = this.nombres().filter(nombre => !this.caches.has(nombre));
        if (!visibles.length) return;
        this.mystere = visibles[Math.floor(Math.random() * visibles.length)];
        this.leurres = null;
        this.grille();
      };
      // cacher dix nombres encore visibles, tirés au hasard ; le nombre mystère est retiré
      elementExige("#tableauNombresHasard", corps).onclick = () => {
        const visibles = this.nombres()
          .filter(nombre => !this.caches.has(nombre))
          .sort(() => Math.random() - 0.5)
          .slice(0, 10);
        visibles.forEach(visible => this.caches.add(visible));
        this.mystere = null;
        this.grille();
      };
      // tout cacher, puis tout montrer : les couleurs ne changent pas et le nombre mystère est retiré dans les deux cas
      elementExige("#tableauNombresToutCacher", corps).onclick = () => {
        this.nombres().forEach(nombre => this.caches.add(nombre));
        this.mystere = null;
        this.grille();
      };
      elementExige("#tableauNombresToutMontrer", corps).onclick = () => {
        this.caches.clear();
        this.mystere = null;
        this.grille();
      };
      // la couleur choisie sert au mode Colorier
      corps.querySelectorAll("[data-coul]").forEach(
        element =>
          (element.onclick = () => {
            this.couleur = /** @type {string} */ (element.dataset.coul);
            this.construire();
          })
      );
      // croix : bascule entre « la croix cache ses cinq nombres » et « seule la croix est visible » ; elle est reposée
      $("#tableauNombresBoutonCroix", corps)?.addEventListener("click", () => {
        this.croixVoir = !this.croixVoir;
        this.croixLevee = false;
        this.construire();
      });
      $("#tableauNombresLever", corps)?.addEventListener("click", () => this.soulever());
    },
    /** la croix suit la taille de la zone
     * */
    suivreTaille(corps) {
      this._ro?.disconnect();
      this._ro = new ResizeObserver(() => {
        if (corps.isConnected) this.placerCroix();
      });
      this._ro.observe(/** @type {ElementDePage} */ ($(".tableauNombresZone", corps)));
    },
    /** Retire de ce qui est caché ou colorié les nombres qui ne sont plus dans le tableau. */
    nettoyer() {
      const existants = new Set(this.nombres());
      for (const nombre of [...this.caches]) if (!existants.has(nombre)) this.caches.delete(nombre);
      for (const nombre of [...this.couleurs.keys()]) if (!existants.has(nombre)) this.couleurs.delete(nombre);
      if (!existants.has(/** @type {number} */ (this.mystere))) this.mystere = null;
    },
    /** Redessine la grille des nombres, colonne par colonne. */
    grille() {
      const grille = $("#tableauNombresGrille", this.corps);
      if (!grille) return;
      const rangees = this.lignes(),
        { debut } = this.prefs();
      const unites = Array.from({ length: 10 }, (_, k) => (debut + k) % 10);
      // la grille : en-têtes de colonnes (chiffre des unités), puis chaque ligne avec son en-tête
      grille.style.setProperty("--lig", String(rangees.length));
      grille.innerHTML = html`<button class="tableauNombresEntete tableauNombresCoin" title="Tout montrer" aria-label="Tout montrer" data-tout>${svg("oeil", "iconeSvg")}</button>${unites.map(
        (chiffre, indice) =>
          html`<button class="tableauNombresEntete" data-col="${indice}" title="Cacher ou montrer la colonne des nombres terminés par ${chiffre}">${chiffre}</button>`
      )}
      ${rangees.map(
        (row, i) =>
          html`<button class="tableauNombresEntete" data-lig="${i}" title="Cacher ou montrer la ligne de ${row[0]} \
à ${row.filter(nombre => nombre != null).at(-1)}">${row[0]}</button>${row.map(nombre => this.caseHtml(nombre))}`
      )}`;
      // un clic sur une case, une ligne ou une colonne la cache ou la montre
      grille
        .querySelectorAll("[data-nombre-case]")
        .forEach(cellule => (cellule.onclick = () => this.clic(+(/** @type {string} */ (cellule.dataset.nombreCase)))));
      grille
        .querySelectorAll("[data-lig]")
        .forEach(
          element =>
            (element.onclick = () =>
              this.basculer(rangees[+(/** @type {string} */ (element.dataset.lig))].filter(rangee => rangee != null)))
        );
      grille
        .querySelectorAll("[data-col]")
        .forEach(
          element =>
            (element.onclick = () =>
              this.basculer(
                rangees
                  .map(rangee => rangee[+(/** @type {string} */ (element.dataset.col))])
                  .filter(rangee => rangee != null)
              ))
        );
      elementExige("[data-tout]", grille).onclick = () => {
        this.caches.clear();
        this.mystere = null;
        this.grille();
      };
      this.majReserve();
      this.placerCroix();
      this.majInfo();
    },
    /** ce qu'une case montre : « ? » (mystère), rien (cachée, ou voilée par la croix), sinon son nombre
     * */
    contenu(n) {
      if (this.mystere === n) return "?";
      return this.caches.has(n) || this.voile(n) ? "" : String(n);
    },
    /** une case de la grille : vide au bout d'une ligne courte, sinon la cellule de son nombre
     * */
    caseHtml(nombre) {
      return nombre == null ? html`<span class="tableauNombresCase vide"></span>` : this.cellule(nombre);
    },
    /** Le HTML d'une cellule : caché, voilé, mystère ou colorié.
     * */
    cellule(n) {
      const cache = this.caches.has(n),
        myst = this.mystere === n,
        voile = this.voile(n),
        teinte = this.couleurs.get(n);
      return html`<button class="tableauNombresCase${cache ? " cache" : ""}${voile ? " voile" : ""}${myst ? " myst" : ""}" data-nombre-case="${n}" style="${teinte ? `--fc:${teinte}` : ""}"
      aria-label="${cache || myst || voile ? "nombre caché" : n}">${this.contenu(n)}</button>`;
    },
    /** tout caché → tout montrer ; sinon tout cacher
     * */
    basculer(nombres) {
      const tous = nombres.every(nombre => this.caches.has(nombre));
      nombres.forEach(nombre => (tous ? this.caches.delete(nombre) : this.caches.add(nombre)));
      if (nombres.includes(/** @type {number} */ (this.mystere))) this.mystere = null;
      this.grille();
    },
    /** Un clic sur le nombre « n » : son effet dépend du mode (croix, mystère, colorier, cacher).
     * */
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
    /** La rangée et la colonne d'un nombre dans la grille. */
    position(n) {
      const debut = this.prefs().debut;
      return { rangee: Math.floor((n - debut) / 10), colonne: (n - debut) % 10 };
    },
    /** La case affichée d'un nombre. */
    cellEl(n) {
      return $(`#tableauNombresGrille [data-nombre-case="${n}"]`, this.corps);
    },
  })
);
declarerOutils({
  id: "tabnombres",
  rang: 120,
  nom: "Tableau des nombres",
  icone: "tabNombres",
  desc: "Les nombres par dizaines jusqu'à 59, 79, 99 ou 100 : cacher, colorier, lignes et colonnes",
  ouvrir: () => TabNombres.ouvrir(),
});

export { TabNombres };
