/* Table de multiplication : trois modes dans l'en-tête de sa fenêtre. « Table » : table de Pythagore, cases cachées,
   tables choisies, flash ; « Bâton » : le bâton des nombres (outils/multiplication-baton.js) ; « Tablette » : une tablette
   de carrés aux quatre apparences (outils/multiplication-tablette.js). Chaque nouveau mode vit dans son module ; la
   fenêtre lui prête son corps et ses réglages gardés.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « multiplication » des préférences : `n`, `tables` (taille, tables choisies), `mode`
     (« table », « baton » ou « tablette »), `baton` ({table}) et `tablette` ({apparence, rangees, colonnes}).
   Accroches : son entrée de OUTILS est inscrite par balance.js ; espaceDessus dit quelle fenêtre reçoit la touche Espace
     (lu par demarrage/demarrage.js). */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Minuteur } from "./minuteur.js";
import { BatonDesNombres } from "./multiplication-baton.js";
import { Tablette } from "./multiplication-tablette.js";

/** Les modes de la fenêtre, dans l'ordre de l'en-tête. */
const MODES = [
  { id: "table", icone: "multi", nom: "Table de Pythagore et Flash" },
  { id: "baton", icone: "baton", nom: "Bâton des nombres" },
  { id: "tablette", icone: "tablette", nom: "Tablette" },
];
/** Les réglages gardés d'un mode, que la fenêtre prête à son module : les lire, en changer quelques champs.
 *  @template Reglages
 *  @typedef {{ lire: () => Reglages, ecrire: (partie: Partial<Reglages>) => void }} ReglagesDuMode */
/** Ce que la fenêtre attend d'un mode autre que la table : ses réglages de départ, se monter, se quitter, ses bulles.
 *  @typedef {{ defauts: object, demonter(): void, bulles(): { sur: string, texte: string }[],
 *    monter(corps: HTMLElement, fenetre: HTMLElement, reglages: ReglagesDuMode<object>): void }} ModuleDeMode */
/** Les réglages gardés de la table de multiplication : jusqu'à quelle table, les tables choisies, le mode, et les
 *  réglages de chaque autre mode (sous son nom).
 *  @typedef {{ n: number, tables: number[], mode: string, [mode: string]: unknown }} PreferencesDeLaTableDeMultiplication */
/** Les modules des modes autres que la table : chacun sait se monter dans la fenêtre, se quitter et dire ses bulles d'aide.
 *  @type {Record<string, ModuleDeMode>} */
const MODULES_DES_MODES = { baton: BatonDesNombres, tablette: Tablette };

/** La table de multiplication : table de Pythagore, cases cachées, tables choisies, flash. `TableMult.ouvrir()` ouvre sa fenêtre. */
const TableMult = {
  /** Les cases cachées de la grille, écrites « ligne x colonne » (par exemple « 3x4 »).
   *  @type {Set<string>} */
  caches: new Set(),
  /** Le nombre dont la ligne et la colonne sont surlignées (sinon null).
   *  @type {?number} */
  surl: null,
  /** La multiplication du Flash en cours : { premier, second } (sinon null).
   *  @type {?{ premier: number, second: number }} */
  question: null,
  /** Vrai quand la réponse du Flash est montrée. */
  montre: false,
  /** Fenêtre de l'outil quand elle est ouverte (sinon null).
   *  @type {?HTMLElement} */
  fenetre: null,
  /** Corps de la dernière fenêtre ouverte. */
  corps: /** @type {HTMLElement | undefined} */ (undefined),
  /** Les modes de l'en-tête de la fenêtre ouverte. */
  modes: /** @type {?import("../coeur/panneaux.js").ModesDePanneau | undefined} */ (undefined),
  /** L'écoute de la touche espace, posée une seule fois. */
  _clavier: /** @type {((evenement: KeyboardEvent) => void) | undefined} */ (undefined),
  /** @returns {PreferencesDeLaTableDeMultiplication} */
  prefs() {
    return { n: 10, tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], mode: "table", ...(Prefs.lire().multiplication || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
   *  @param {(reglages: PreferencesDeLaTableDeMultiplication) => unknown} modification */
  regler(modification) {
    const reglages = this.prefs();
    modification(reglages);
    Prefs.ecrire({ multiplication: reglages });
  },
  /** Ouvre (ou ferme) la fenêtre de la table de multiplication. */
  ouvrir() {
    Panneaux.basculer(
      "multiplication",
      { titre: "Table de multiplication", icone: "multi", largeur: 64, h: 46, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.monterEnTete(panneau);
        this.construire();
      }
    );
  },
  /** l'en-tête dans le gabarit : les modes en icônes, tiroir ⚙ (jusqu'à quelle table) et « ? » ; Flash et les commandes sont
     dans la capsule
   * @param {HTMLElement} panneau
   */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      modes: { liste: MODES, courant: this.prefs().mode, choisir: identifiant => this.choisirMode(identifiant) },
      reglages: { nom: "Réglages de la table", construire: zone => this.dessinerTiroir(zone) },
      aide: () => MODULES_DES_MODES[this.prefs().mode]?.bulles() ?? this.bulles(),
    });
    /** @type {import("../coeur/panneaux.js").TiroirDePanneau} */ (gabarit.tiroir).element.dataset.tour =
      "multiplication.reglages";
    elementExige(".panneauModes", panneau).dataset.tour = "multiplication.modes";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => {
      for (const module of Object.values(MODULES_DES_MODES)) module.demonter();
      this.fenetre = this.modes = null;
    });
  },
  /** Passe à un autre mode (« table », « baton » ou « tablette ») et le garde.
   *  @param {string} identifiant */
  choisirMode(identifiant) {
    this.regler(reglages => (reglages.mode = identifiant));
    this.construire();
  },
  /** Les réglages gardés d'un mode, que la fenêtre prête à son module : `lire()` (avec les réglages de départ du module)
   *  et `ecrire(partie)` (change seulement ces champs).
   * @param {string} identifiant
   * @returns {ReglagesDuMode<object>}
   */
  reglagesDuMode(identifiant) {
    const module = MODULES_DES_MODES[identifiant];
    /** Les réglages déjà gardés de ce mode. @param {PreferencesDeLaTableDeMultiplication} reglages */
    const gardes = reglages => /** @type {object} */ (reglages[identifiant] || {});
    return {
      lire: () => ({ ...module.defauts, ...gardes(this.prefs()) }),
      ecrire: partie => this.regler(reglages => (reglages[identifiant] = { ...gardes(reglages), ...partie })),
    };
  },
  /** Dessine le tiroir des réglages : jusqu'à quelle table aller (5, 10 ou 12).
   *  @param {HTMLElement} zone */
  dessinerTiroir(zone) {
    const n = this.prefs().n;
    zone.innerHTML = html`<div class="titreDeGroupe">Jusqu'à</div><select id="multiplicationChoixTableMaximale" aria-label="Jusqu'à quelle table">${[
      5, 10, 12,
    ].map(
      limite =>
        html`<option${
          limite === n
            ? html` \
selected`
            : ""
        }>${limite}</option>`
    )}</select>`;
    elementExige("#multiplicationChoixTableMaximale", zone).onchange = evenement => {
      this.regler(reglages => {
        reglages.n = +(/** @type {string} */ (/** @type {EventTarget} */ (evenement.target).value));
        reglages.tables = reglages.tables.filter(table => table <= reglages.n);
      });
      this.caches.clear();
      this.surl = null;
      this.construire();
    };
  },
  /** Les bulles d'aide : ce que fait chaque zone et chaque commande. */
  bulles() {
    return [
      {
        sur: "#multiplicationGrille",
        texte:
          "Clic sur une case : la cacher ou la montrer. Clic sur un nombre de la première ligne ou colonne : surligner sa table.",
      },
      { sur: ".multiplicationTables", texte: "Les tables choisies pour Flash et pour « Des trous »." },
      {
        sur: "#multiplicationHasard",
        texte: "Une multiplication au hasard dans les tables choisies (espace : la suivante).",
      },
      { sur: "#multiplicationBoutonTout", texte: "Tout montrer." },
      { sur: "#multiplicationBoutonRien", texte: "Tout cacher." },
      { sur: "#tableTrous", texte: "Cacher une case sur trois, au hasard, dans les tables choisies." },
      { sur: ".boutonReglagesPanneau", texte: "Réglages : jusqu'à quelle table (5, 10 ou 12)." },
    ];
  },
  /** Dessine la fenêtre dans le mode choisi : la table (Pythagore et Flash), le bâton des nombres ou la tablette. */
  construire() {
    if (!this.corps?.isConnected) return;
    const mode = this.prefs().mode;
    for (const module of Object.values(MODULES_DES_MODES)) module.demonter();
    this.modes?.choisir(mode);
    const module = MODULES_DES_MODES[mode];
    if (!module) return this.construireTable();
    const fenetre = /** @type {HTMLElement} */ (this.fenetre);
    Panneaux.capsule(fenetre, ""); // la capsule du mode précédent s'en va, le nouveau mode pose la sienne
    module.monter(this.corps, fenetre, this.reglagesDuMode(mode));
  },
  /** Dessine le mode « Table » : choix des tables, grille, Flash, commandes du bas, touche espace. */
  construireTable() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs(),
      n = preferences.n;
    corps.innerHTML = html`<div class="multiplicationEnsemble">
      <div class="multiplicationBarre multiplicationTables"><span class="small">Tables :</span>${Array.from(
        { length: n },
        (_, i) => i + 1
      ).map(
        table =>
          html`<button class="tablePastille${preferences.tables.includes(table) ? " on" : ""}" data-multiplication-table="${table}">${table}</button>`
      )}</div>
      <div class="multiplicationPrincipal"><div class="multiplicationGrilleZone" id="multiplicationGrille"
        style="--n:${n + 1}"></div><div class="multiplicationFlashZone${this.question ? "" : " hidden"}" id="multiplicationFlash"></div></div></div>`;
    const fenetre = /** @type {HTMLElement} */ (this.fenetre);
    Panneaux.capsule(
      fenetre,
      html`<button type="button" class="boutonPictogramme" id="multiplicationBoutonTout" title="Tout montrer" aria-label="Tout montrer">${svg("oeil")}</button>
       <button type="button" class="boutonPictogramme" id="multiplicationBoutonRien" title="Tout cacher" aria-label="Tout cacher">${svg("cache")}</button>
       <button type="button" class="boutonPictogramme" id="tableTrous" title="Cacher une case sur trois, au hasard, dans les tables choisies" aria-label="Des trous">${svg("de")}</button>
       <button type="button" class="btn actionPrincipale" id="multiplicationHasard" title="Une multiplication au hasard dans les tables choisies (espace : la \
suivante)">${svg("eclair", "iconeSvg iconeDansTexte")}Flash</button>`
    );
    elementExige("#multiplicationBoutonTout", fenetre).onclick = () => {
      this.caches.clear();
      this.grille();
    };
    elementExige("#multiplicationBoutonRien", fenetre).onclick = () => {
      for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) this.caches.add(i + "x" + j);
      this.grille();
    };
    elementExige("#tableTrous", fenetre).onclick = () => {
      this.caches.clear();
      const choisies = this.prefs().tables;
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++)
          if ((choisies.includes(i) || choisies.includes(j)) && Math.random() < 0.34) this.caches.add(i + "x" + j);
      this.grille();
    };
    elementExige("#multiplicationHasard", fenetre).onclick = () => this.flash();
    corps.querySelectorAll("[data-multiplication-table]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(reglages => {
            const k = +(/** @type {string} */ (element.dataset.multiplicationTable));
            reglages.tables = reglages.tables.includes(k)
              ? reglages.tables.filter(table => table !== k)
              : [...reglages.tables, k].sort((premiere, seconde) => premiere - seconde);
          });
          element.classList.toggle("on");
        })
    );
    this.grille();
    this.rendreFlash();
    if (!this._clavier) {
      /** Touche espace : montre la réponse du Flash, puis passe à la multiplication suivante (si la fenêtre est
       *  au-dessus des autres). */
      this._clavier = evenement => {
        if (
          !$("#panneau-multiplication") ||
          !this.question ||
          this.prefs().mode !== "table" ||
          evenement.key !== " " ||
          /** @type {HTMLElement} */ (evenement.target).matches("input,textarea,select") ||
          espaceDessus() !== "multiplication"
        )
          return;
        evenement.preventDefault();
        evenement.stopImmediatePropagation();
        this.montre ? this.flash() : ((this.montre = true), this.rendreFlash(), this.grille());
      };
      document.addEventListener("keydown", this._clavier, true);
    }
  },
  /** l'en-tête d'une table (ligne ou colonne), allumé s'il est choisi
   *  @param {number} numero @returns {MorceauHtml} */
  enTeteHtml(numero) {
    return html`<button class="multiplicationCase enTeteTable${this.surl === numero ? " on" : ""}" data-multiplication-entete="${numero}">${numero}</button>`;
  },
  /** une case de produit ; elle est cachée si elle est dans la liste des cases cachées ; celle du Flash l'est tant que la
     réponse n'est pas montrée
   * @param {number} i
   * @param {number} j
   * @param {?{ premier: number, second: number }} question
   * @returns {MorceauHtml}
   */
  produitHtml(i, j, question) {
    const cle = i + "x" + j,
      cible = question && question.premier === i && question.second === j,
      cache = cible ? !this.montre : this.caches.has(cle);
    // classes de la case : surlignée sur la ligne ou la colonne choisie, « carre » sur la diagonale (i = j), « cible » pour la question du Flash
    const cls = [
      "multiplicationCase",
      "produitTable",
      cache ? "cache" : "",
      this.surl && (i === this.surl || j === this.surl) ? "surl" : "",
      i === j ? "carre" : "",
      cible ? "cible" : "",
    ].join(" ");
    return html`<button class="${cls}" data-multiplication-case="${cle}">${cache ? "" : i * j}</button>`;
  },
  /** Dessine la grille de multiplication : cases cachées, ligne ou colonne surlignée, case du Flash. */
  grille() {
    const plateau = $("#multiplicationGrille", this.corps);
    if (!plateau) return;
    const n = this.prefs().n,
      question = this.question;
    // le coin « × », puis les en-têtes des colonnes
    const cases = [html`<div class="multiplicationCase multiplicationCoin">×</div>`];
    for (let j = 1; j <= n; j++) cases.push(this.enTeteHtml(j));
    // une rangée par table : son en-tête, puis les produits
    for (let i = 1; i <= n; i++) {
      cases.push(this.enTeteHtml(i));
      for (let j = 1; j <= n; j++) cases.push(this.produitHtml(i, j, question));
    }
    plateau.innerHTML = html`${cases}`;
    // un clic sur une case la cache ou la montre
    plateau.querySelectorAll("[data-multiplication-case]").forEach(
      element =>
        (element.onclick = () => {
          const cle = /** @type {string} */ (element.dataset.multiplicationCase);
          this.caches.has(cle) ? this.caches.delete(cle) : this.caches.add(cle);
          this.grille();
        })
    );
    // un clic sur un en-tête surligne sa ligne et sa colonne, un second clic les éteint
    plateau.querySelectorAll("[data-multiplication-entete]").forEach(
      element =>
        (element.onclick = () => {
          const numero = +(/** @type {string} */ (element.dataset.multiplicationEntete));
          this.surl = this.surl === numero ? null : numero;
          this.grille();
        })
    );
  },
  /** Tire une multiplication au hasard dans les tables choisies (jamais deux fois la même de suite) et l'affiche. */
  flash() {
    const choisies = this.prefs().tables,
      n = this.prefs().n;
    if (!choisies.length) return toast("Choisissez au moins une table.", "warn");
    let premier, second;
    do {
      premier = choisies[Math.floor(Math.random() * choisies.length)];
      second = 1 + Math.floor(Math.random() * n);
      if (Math.random() < 0.5) [premier, second] = [second, premier];
    } while (this.question && this.question.premier === premier && this.question.second === second);
    this.question = { premier: premier, second: second };
    this.montre = false;
    this.rendreFlash();
    this.grille();
  },
  /** sous la réponse : un carré se dit, sinon on montre l'autre multiplication qui donne le même produit
   *  @param {number} premier
   *  @param {number} second */
  autreFacon(premier, second) {
    if (premier === second) return "Un carré : " + premier + " fois " + premier + ".";
    return `Aussi : ${second} × ${premier} = ${premier * second}.`;
  },
  /** Dessine le Flash : la multiplication, la réponse cachée ou montrée, le bouton pour continuer. */
  rendreFlash() {
    const carte = $("#multiplicationFlash", this.corps);
    if (!carte) return;
    carte.classList.toggle("hidden", !this.question);
    if (!this.question) return;
    const { premier: premier, second: second } = this.question;
    carte.innerHTML = html`<button class="btn mini multiplicationFermerFlash" title="Fermer le flash">${svg("fermer")}</button><div class="multiplicationQuestion">${premier} \
× ${second} = <b class="${this.montre ? "" : "cache"}">${this.montre ? premier * second : "?"}</b></div>
      ${this.montre ? html`<p class="small">${this.autreFacon(premier, second)}</p>` : ""}
      <button class="btn actionPrincipale"
        id="multiplicationRevele">${this.montre ? html`${svg("suivant", "iconeSvg iconeDansTexte")}Suivante` : html`${svg("oeil", "iconeSvg iconeDansTexte")}Réponse`} <span
          class="small">(espace)</span></button>`;
    elementExige(".multiplicationFermerFlash", carte).onclick = () => {
      this.question = null;
      this.rendreFlash();
      this.grille();
    };
    elementExige("#multiplicationRevele", carte).onclick = () => {
      if (this.montre) this.flash();
      else {
        this.montre = true;
        this.rendreFlash();
        this.grille();
      }
    };
  },
};

/** Espace agit sur la fenêtre du dessus parmi le minuteur, le chronomètre et le flash de la table de multiplication
   (ordre des z-index des fenêtres ; le minuteur détaché dans sa propre fenêtre passe avant). Renvoie "minuteur",
   "chrono", "multiplication" ou null. Le flash de la table lit ce résultat dans son écouteur (ci-dessus), la barre
   d'espace du démarrage aussi (demarrage/demarrage.js). Rangé ici et non dans le démarrage, que personne ne doit
   employer. */
function espaceDessus() {
  /** @param {string} id */
  const empilement = id => {
    const fenetre = document.getElementById(id);
    return fenetre ? +fenetre.style.zIndex || 0 : null;
  };
  const candidats = /** @type {[string, number | null][]} */ ([
    ["minuteur", Minuteur.visible() ? (empilement("panneau-minuteur") ?? Infinity) : null],
    ["chrono", empilement("panneau-chrono")],
    [
      "multiplication",
      TableMult.question && TableMult.prefs().mode === "table" ? empilement("panneau-multiplication") : null,
    ],
  ])
    .filter(/** @returns {ligne is [string, number]} */ ligne => ligne[1] != null)
    .sort((une, autre) => autre[1] - une[1]);
  return candidats.length ? candidats[0][0] : null;
}

export { TableMult, espaceDessus };
