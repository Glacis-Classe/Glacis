/* Nombre du jour (rituel) : un nombre tiré dans la plage du niveau et de la période, des cartes de questions selon le niveau
   (lettres, décomposition, encadrement, double, moitié…) et le palier.
   Couche : fonctions (rituels/).
   Données : lit la progression (RitProgression.contexte : plus grand nombre de la période) et les réglages des rituels ;
     écrit le nombre gardé (RitMemo) et les réglages du nombre (par ritRegler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js, un fichier par rituel.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */

import { Calendrier } from "../calendrier/calendrier.js";
import { nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { lectureDuDecimal } from "../outils/numeration-aides.js";
import { NUM_DEC } from "../outils/numeration-noms.js";
import { RitCartes } from "./cartes-des-rituels.js";
import { RitFleur } from "./fleur-des-nombres.js";
import { ritImprimerCartes, RitMemo } from "./garder-imprimer.js";
import { nombreDeLaPeriode } from "./nombre-de-la-periode.js";
import { Rituels } from "./onglet-rituels.js";
import { RitOrganisation } from "./organisation.js";
import { motAccorde } from "./problemes-enonces-outils.js";
import { RIT_QUESTIONS_NOMBRE } from "./progression-banque.js";
import { RitProgression } from "./progression.js";
import { nombreALaFrancaise } from "./rituels-multi-niveaux.js";
import { ritPrefs, ritRegler } from "./rituels.js";
import { RitSerie } from "./serie-de-cartes.js";

/** @typedef {import("./calculs-cp-bo.js").ContexteDeCalcul} ContexteDeCalcul */
/** @typedef {import("./serie-de-cartes.js").Encadre} Encadre */
/** Une carte du nombre du jour : sa question, la réponse attendue, son numéro dans la liste des questions et son nom.
 *  @typedef {{question: string, reponse: string, numero: number, k?: string}} CarteDeNombre */
/** Les membres du rituel du nombre du jour.
 *  @typedef {{retablir: (etat: EtatDe<MembresDuNombre>) => void, n: ?number, cle: ?string, preparer: () => {n: number, decimales?: number},
 *    cartes: (n: number, contexte?: ContexteDeCalcul) => CarteDeNombre[], questions: (contexte?: ContexteDeCalcul) => string[],
 *    libelle: (k: string) => string, choisir: () => Promise<void>,
 *    plan: (contexte?: ContexteDeCalcul, dec?: boolean) => Promise<void>,
 *    encadres: (contexte: ContexteDeCalcul, dec: boolean, n?: number) => Encadre[],
 *    corrige: (n: number, contexte?: ContexteDeCalcul) => void, rendre: () => void, rendreCartes: () => void}} MembresDuNombre */

/** Un nombre suivi d'un mot accordé (« 1 dizaine », « 12 dizaines »). @param {number} nombre @param {string} mot au pluriel */
const nombreEtMot = (nombre, mot) => `${nombreALaFrancaise(nombre)} ${motAccorde(nombre, mot)}`;
/** Les cartes du nombre du jour, par niveau (questions et réponses attendues).
 *  @type {Record<string, (n: number) => ?[string, string]>} */
const NB_CARTES = {
  lettres: n => ["Écris-le en lettres", nombreEnLettres(n)],
  avap: n => ["Le nombre d'avant, le nombre d'après", `${nombreALaFrancaise(n - 1)} et ${nombreALaFrancaise(n + 1)}`],
  du: n => [
    "Dizaines et unités",
    `${Math.floor(n / 10)} dizaine${Math.floor(n / 10) > 1 ? "s" : ""} et ${n % 10} unité${n % 10 > 1 ? "s" : ""}`,
  ],
  dessin: n => [
    "Dessine-le en barres de dix et en cubes",
    `<span class="rituelNombreDessin">${"<i class='barreDizaine'></i>".repeat(Math.min(10, Math.floor(n / 10)))}${"<i class='cubeUnite'></i>".repeat(n % 10)}</span>`,
  ],
  /** Décompose un nombre en milliers, centaines, dizaines et unités : 1 234 = 1 000 + 200 + 30 + 4. */
  decomp: n => {
    const chiffres = String(n),
      morceaux = [...chiffres].map((chiffre, i) => +chiffre * 10 ** (chiffres.length - 1 - i)).filter(Boolean);
    return ["Décompose-le", `${nombreALaFrancaise(n)} = ${morceaux.map(nombreALaFrancaise).join(" + ")}`];
  },
  // toutes les centaines, et non le seul chiffre des centaines : 1 234, c'est 12 c, 3 d, 4 u
  cdu: n => ["Centaines, dizaines, unités", `${Math.floor(n / 100)} c, ${Math.floor(n / 10) % 10} d, ${n % 10} u`],
  nbDiz: n => ["Combien de dizaines en tout ?", nombreEtMot(Math.floor(n / 10), "dizaines")],
  nbCent: n => ["Combien de centaines en tout ?", nombreEtMot(Math.floor(n / 100), "centaines")],
  pair: n => ["Pair ou impair ?", n % 2 ? "impair" : "pair"],
  pm10: n => ["+ 10 et − 10", `${nombreALaFrancaise(n + 10)} et ${nombreALaFrancaise(n - 10)}`],
  pm100: n => ["+ 100 et − 100", `${nombreALaFrancaise(n + 100)} et ${nombreALaFrancaise(n - 100)}`],
  pm1000: n => ["+ 1 000 et − 1 000", `${nombreALaFrancaise(n + 1000)} et ${nombreALaFrancaise(n - 1000)}`],
  encD: n => [
    "Encadre-le entre deux dizaines",
    `${nombreALaFrancaise(Math.floor(n / 10) * 10)} ≤ ${nombreALaFrancaise(n)} < ${nombreALaFrancaise(Math.floor(n / 10) * 10 + 10)}`,
  ],
  encC: n => [
    "Encadre-le entre deux centaines",
    `${nombreALaFrancaise(Math.floor(n / 100) * 100)} ≤ ${nombreALaFrancaise(n)} < ${nombreALaFrancaise(Math.floor(n / 100) * 100 + 100)}`,
  ],
  arrC: n => ["Arrondis-le à la centaine", nombreALaFrancaise(Math.round(n / 100) * 100)],
  arrM: n => ["Arrondis-le au millier", nombreALaFrancaise(Math.round(n / 1000) * 1000)],
  double: n => ["Son double", nombreALaFrancaise(2 * n)],
  moitie: n => (n % 2 ? null : ["Sa moitié", nombreALaFrancaise(n / 2)]),
  /** Lit un nombre par classes (milliers, millions…) : « 12 345 » donne « 12 milliers 345 unités ». */
  classes: n => {
    const groupes = n.toLocaleString("fr-FR").split(/\s| | /);
    const noms = ["unités simples", "mille", "millions", "milliards"];
    return [
      "Lis-le par classes",
      groupes.map((groupe, i) => `<b>${groupe}</b> ${motAccorde(+groupe, noms[groupes.length - 1 - i])}`).join(" · "),
    ];
  },
  x10: n => ["× 10 et × 100", `${nombreALaFrancaise(n * 10)} et ${nombreALaFrancaise(n * 100)}`],
  d10: n => ["÷ 10 et ÷ 100", `${nombreALaFrancaise(n / 10)} et ${nombreALaFrancaise(n / 100)}`],
  mult: n => [
    "Multiple de 2 ? de 5 ? de 10 ?",
    ["2", "5", "10"].map(diviseur => `${diviseur} : ${n % +diviseur ? "non" : "oui"}`).join(" · "),
  ],
  arrMil: n => ["Arrondis-le au million", nombreALaFrancaise(Math.round(n / 1e6) * 1e6)],
};
/** Au-delà de ce nombre, la question « Son double » n'est pas posée à ce niveau (pas de limite aux autres niveaux).
 *  @type {Record<string, number>} */
const NOMBRE_MAXIMUM_DU_DOUBLE = { GS: 5, CP: 10, CE1: 49 };
/** Les questions qui n'ont pas de bonne réponse pour ce nombre : retirer dix à un nombre plus petit que dix, dessiner plus
 *  de dix barres (le dessin s'arrête à dix). @param {number} n @returns {Record<string, boolean>} */
const questionsSansReponse = n => ({ pm10: n < 10, pm100: n < 100, pm1000: n < 1000, dessin: n >= 110 });
/** Les cases à remplir dans l'encadré d'une question, sur le plan à plastifier. @type {Record<string, string[]>} */
const NB_CASES = {
  avap: ["avant", "après"],
  du: ["dizaines", "unités"],
  cdu: ["centaines", "dizaines", "unités"],
  pm10: ["+ 10", "− 10"],
  pm100: ["+ 100", "− 100"],
  pm1000: ["+ 1 000", "− 1 000"],
  x10: ["× 10", "× 100"],
  d10: ["÷ 10", "÷ 100"],
  encD: ["", "", ""],
  encC: ["", "", ""],
  pair: ["pair", "impair"],
};
/** Les réponses des cases, pour le corrigé du plan. @type {Record<string, (n: number) => Array<string|number>>} */
const NB_REP_CASES = {
  avap: n => [nombreALaFrancaise(n - 1), nombreALaFrancaise(n + 1)],
  du: n => [Math.floor(n / 10), n % 10],
  cdu: n => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10],
  pm10: n => [nombreALaFrancaise(n + 10), nombreALaFrancaise(n - 10)],
  pm100: n => [nombreALaFrancaise(n + 100), nombreALaFrancaise(n - 100)],
  pm1000: n => [nombreALaFrancaise(n + 1000), nombreALaFrancaise(n - 1000)],
  x10: n => [nombreALaFrancaise(n * 10), nombreALaFrancaise(n * 100)],
  d10: n => [nombreALaFrancaise(n / 10), nombreALaFrancaise(n / 100)],
  // encadrer le nombre entre deux dizaines
  encD: n => [
    nombreALaFrancaise(Math.floor(n / 10) * 10),
    "≤ " + nombreALaFrancaise(n) + " <",
    nombreALaFrancaise(Math.floor(n / 10) * 10 + 10),
  ],
  // encadrer le nombre entre deux centaines
  encC: n => [
    nombreALaFrancaise(Math.floor(n / 100) * 100),
    "≤ " + nombreALaFrancaise(n) + " <",
    nombreALaFrancaise(Math.floor(n / 100) * 100 + 100),
  ],
  pair: n => (n % 2 ? ["", "✓"] : ["✓", ""]),
};
/** Les questions du nombre du jour proposées à chaque niveau. @type {Record<string, string[]>} */
const NB_NIV = {
  GS: ["avap", "dessin"],
  CP: ["lettres", "du", "decomp", "avap", "pm10", "dessin"],
  CE1: ["lettres", "cdu", "decomp", "avap", "pm10", "pm100", "encD", "pair"],
  CE2: ["lettres", "decomp", "nbCent", "pm100", "pm1000", "encC", "arrC", "pair", "double"],
  CM1: ["lettres", "classes", "decomp", "pm1000", "arrM", "x10", "mult", "moitie"],
  CM2: ["lettres", "classes", "decomp", "arrM", "arrMil", "d10", "mult", "double"],
};
/** Le plus grand nombre de chiffres après la virgule : au-delà des millièmes, les rangs n'ont plus de nom dans Glacis. */
const DECIMALES_MAXIMUM = 3;
/** Les chiffres écrits après la virgule (3,05 : « 05 » ; 82,1 : « 1 »), sans les zéros inutiles de la fin.
 *  @param {number} x un nombre décimal @returns {string} */
const chiffresApresLaVirgule = x => x.toFixed(DECIMALES_MAXIMUM).split(".")[1].replace(/0+$/, "");
/** Les questions du nombre décimal du jour (CM2 expert). @type {Array<(x: number) => [string, string]>} */
const NB_DEC = [
  x => {
    const { enUnites, avecVirgule } = lectureDuDecimal(Math.floor(x), chiffresApresLaVirgule(x));
    return ["Écris-le en lettres", `${enUnites} <small>ou ${avecVirgule}</small>`];
  },
  x => {
    const decimales = chiffresApresLaVirgule(x);
    return [
      "Partie entière, partie décimale",
      `${Math.floor(x)} et ${+decimales} ${motAccorde(+decimales, NUM_DEC[decimales.length - 1])}`,
    ];
  },
  x => ["Le chiffre des dixièmes", chiffresApresLaVirgule(x)[0]],
  x => {
    const denominateur = 10 ** chiffresApresLaVirgule(x).length;
    return ["En fraction décimale", `${Math.round(x * denominateur)}/${denominateur}`];
  },
  x => ["Encadre-le entre deux entiers", `${Math.floor(x)} &lt; ${nombreALaFrancaise(x)} &lt; ${Math.floor(x) + 1}`],
  x => ["Arrondis-le à l'unité", String(Math.round(x))],
  // divisé par 10, le nombre a un chiffre de plus après la virgule : nombreALaFrancaise l'arrondirait
  x => [
    "× 10 et ÷ 10",
    [x * 10, x / 10]
      .map(resultat => resultat.toLocaleString("fr-FR", { maximumFractionDigits: DECIMALES_MAXIMUM + 1 }))
      .join(" et "),
  ],
];
/** Le rituel du nombre du jour : un nombre, des questions selon le niveau et le palier, cartes, plan et corrigé.
 *  @type {MembresDuNombre & ThisType<MembresDuNombre>} */
const RitNombre = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDuNombre>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  n: null,
  cle: null,
  /** Choisit le nombre du jour (proposé, au jour du mois ou choisi), gardé tant que rien ne change. @returns {{n: number, decimales?: number}} */
  preparer() {
    const prefs = ritPrefs(),
      src = prefs.sourceDuNombre || "auto";
    return RitMemo.prendre("nombre", RitOrganisation.cleNombre("nombre"), () => {
      const contexte = RitProgression.contexte(),
        propose = nombreDeLaPeriode(contexte, RitProgression.limite());
      if (src === "auto") return propose;
      let { n } = propose;
      if (src === "jours" && ["GS", "CP"].includes(contexte.niveau) && Calendrier.rang(maintenant()))
        n = Calendrier.rang(maintenant());
      if (src === "choisi") {
        const saisie = Number(
          String(prefs.nombreChoisi || "")
            .replace(/\s/g, "")
            .replace(",", ".")
        );
        // le nombre affiché a trois décimales au plus : les réponses portent sur ce nombre-là
        if (Number.isFinite(saisie) && saisie >= 0 && saisie <= 999999999) n = +saisie.toFixed(DECIMALES_MAXIMUM);
      }
      return { n };
    });
  },
  /** Les questions du nombre du jour, selon le niveau et la période (onglet Rituels et widget « Nombre du jour » de l'Accueil).
   *  @param {number} n @param {ContexteDeCalcul} [contexte] @returns {CarteDeNombre[]} */
  cartes(n, contexte = RitProgression.contexte()) {
    /* chaque carte garde son numéro (numero) dans la liste des questions : même numéro et même couleur que sur le plan, même
       quand une question ne convient pas à ce nombre (+ 10 et − 10 sous 10…) */
    const ids = this.questions(contexte)
      .map((question, i) => ({ k: question, numero: i + 1 }))
      .filter(
        ({ k: question }) =>
          !(
            /** @type {Record<string, boolean>} */ ({
              ...questionsSansReponse(n),
              double: n > (NOMBRE_MAXIMUM_DU_DOUBLE[contexte.niveau] ?? Infinity),
              moitie: contexte.niveau === "CE1" && n > 100,
            })[question]
          )
      );
    if (!Number.isInteger(n))
      return NB_DEC.slice(0, contexte.periode === 2 ? 5 : 7).map((fabrique, i) => {
        const [question, reponse] = fabrique(n);
        return { question, reponse, numero: i + 1 };
      });
    return ids
      .map(({ k: cle, numero }) => {
        const x = NB_CARTES[cle]?.(n);
        return /** @type {?CarteDeNombre} */ (x ? { question: x[0], reponse: x[1], numero, k: cle } : null);
      })
      .filter(/** @type {(carte: ?CarteDeNombre) => carte is CarteDeNombre} */ (/** @type {unknown} */ (Boolean)));
  },
  /** Les questions du niveau : celles choisies (socle commun), sinon celles de la période. @param {ContexteDeCalcul} [contexte] */
  questions(contexte = RitProgression.contexte()) {
    const questionsNiveau = RIT_QUESTIONS_NOMBRE[contexte.niveau] || RIT_QUESTIONS_NOMBRE.CP;
    return RitSerie.questions("nombre", contexte.niveau, questionsNiveau.slice(0, contexte.periode).flat(), [
      ...new Set([...questionsNiveau.flat(), ...(NB_NIV[contexte.niveau] || [])]),
    ]);
  },
  /** Le libellé d'une question (sa consigne, lue sur un exemple). @param {string} k @returns {string} */
  libelle(k) {
    return (NB_CARTES[k]?.(24) || NB_CARTES[k]?.(48) || [k])[0];
  },
  /** Ouvre la sélection des questions posées sur le nombre du jour. */
  choisir() {
    const contexte = RitProgression.contexte(),
      questionsNiveau = RIT_QUESTIONS_NOMBRE[contexte.niveau] || RIT_QUESTIONS_NOMBRE.CP,
      tri = [...new Set([...questionsNiveau.flat(), ...(NB_NIV[contexte.niveau] || [])])];
    return RitSerie.choisirQuestions("nombre", contexte.niveau, {
      titre: "Nombre du jour",
      listeQuestions: tri.map(cle => [cle, this.libelle(cle)]),
      actives: this.questions(contexte),
      parDefaut: questionsNiveau.slice(0, contexte.periode).flat(),
      hors: "pas encore dans la période",
    });
  },
  /** Le plan à plastifier : le nombre du jour au milieu, un encadré numéroté de couleur par question.
   *  @param {ContexteDeCalcul} [contexte] @param {boolean} [dec] */
  plan(contexte = RitProgression.contexte(), dec = false) {
    return RitSerie.plan({
      titre: "Nombre du jour",
      encadres: this.encadres(contexte, dec),
      centre: "Le nombre du jour",
    });
  },
  /** Les encadrés du plan ; avec un nombre n, les réponses (corrigé).
   *  @param {ContexteDeCalcul} contexte @param {boolean} dec @param {number} [n] @returns {Encadre[]} */
  encadres(contexte, dec, n) {
    if (dec)
      return NB_DEC.slice(0, contexte.periode === 2 ? 5 : 7).map((fabrique, i) => ({
        question: fabrique(12.5)[0],
        large: i === 0,
        ...(n != null ? { reponse: fabrique(n)[1] } : {}),
      }));
    return this.questions(contexte).map(question => {
      const encadre = {
        question: this.libelle(question),
        cases: NB_CASES[question],
        large: ["lettres", "classes"].includes(question),
      };
      if (n == null) return encadre;
      const carte = NB_CARTES[question]?.(n);
      if (!carte || questionsSansReponse(n)[question])
        return { ...encadre, reponse: "—", reponses: encadre.cases?.map(() => "—") };
      return encadre.cases
        ? { ...encadre, reponses: NB_REP_CASES[question]?.(n) ?? [] }
        : { ...encadre, reponse: carte[1] };
    });
  },
  /** Les réponses attendues pour la fiche corrigée, avec ou sans le nombre du jour. @param {number} n @param {ContexteDeCalcul} [contexte] */
  corrige(n, contexte = RitProgression.contexte()) {
    RitSerie.corrige({
      titre: "Nombre du jour",
      encadres: this.encadres(contexte, !Number.isInteger(n), n),
      centre: "Le nombre du jour",
      valeur: nombreALaFrancaise(n),
    });
  },
  /** Dessine le rituel : en cartes, ou en fleur selon la vue choisie (organisation). */
  rendre() {
    RitOrganisation.vueNombre() === "fleur" ? RitFleur.rendre() : this.rendreCartes();
    RitOrganisation.format(
      "reVue",
      [
        ["cartes", "Cartes"],
        ["fleur", "Fleur"],
      ],
      RitOrganisation.vueNombre(),
      vueChoisie => RitOrganisation.changerVue(vueChoisie)
    );
    const chips = $("#optionsDuRituel .fleurPastilles");
    if (chips) {
      const petales = el("details", { class: "fleurPetales" }, html`<summary>Pétales</summary>`);
      chips.before(petales);
      petales.append(chips);
    }
  },
  /** Dessine le rituel « Nombre du jour » en cartes : options, nombre, cartes de questions. */
  rendreCartes() {
    const progression = RitProgression,
      contexte = progression.contexte(),
      prefs = ritPrefs(),
      src = prefs.sourceDuNombre || "auto";
    elementExige("#optionsDuRituel").innerHTML =
      html`<label>Nombre <select id="nombreSource"><option value="auto"${src === "auto" ? html` selected` : ""}>Proposé pour la période</option>${["GS", "CP"].includes(contexte.niveau) ? html`<option value="jours"${src === "jours" ? html` selected` : ""}>Jours d'école</option>` : ""}<option value="choisi"${src === "choisi" ? html` selected` : ""}>Choisi</option></select></label>${src === "choisi" ? html`<input id="nombreValeur" type="text" value="${prefs.nombreChoisi || ""}" aria-label="Nombre choisi" style="width:8rem">` : ""}`;
    elementExige("#nombreSource").onchange = e => {
      ritRegler(reglages => (reglages.sourceDuNombre = /** @type {HTMLSelectElement} */ (e.target).value));
      Rituels.rendre();
    };
    $("#nombreValeur")?.addEventListener("change", e => {
      ritRegler(reglages => (reglages.nombreChoisi = /** @type {HTMLInputElement} */ (e.target).value.trim()));
      RitMemo.oublier("nombre");
      Rituels.rendre();
    });
    const x = this.preparer();
    this.n = x.n;
    const n = x.n;
    const cartes = this.cartes(n, contexte),
      minuteur = RitSerie.reglages("nombre").minuteur,
      lance = RitSerie.arme("nombre") && minuteur > 0;
    RitSerie.options("nombre", { questions: Number.isInteger(n) ? () => this.choisir() : null });
    RitCartes.monter(/** @type {HTMLElement} */ ($("#zoneDuRituel")), {
      tete: html`<div class="rituelNombreGrand">${nombreALaFrancaise(n)}</div>`,
      cartes,
      taillePolice: 1.9,
      memo: "nombre",
      lignes: "carte",
      chrono: lance ? { duree: minuteur } : null,
      plan: () => this.plan(contexte, !Number.isInteger(n)),
      corrige: () => this.corrige(n, contexte),
      /** Tire un nouveau nombre du jour et redessine. */
      regen: () => {
        RitMemo.oublier("nombre");
        RitSerie.armer("nombre");
        Rituels.rendre();
      },
      // les cartes du nombre du jour, à imprimer
      imprimer: () =>
        ritImprimerCartes({
          titre: "Nombre du jour",
          consigne: "Complète.",
          cartes,
          tete: html`<p>${nombreALaFrancaise(n)}</p>`,
        }),
    });
    if (lance) RitCartes.chrono();
  },
};

export { NB_CARTES, NB_CASES, RitNombre };
