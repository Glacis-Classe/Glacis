/* La notation de Résultats : ce que vaut chaque code (A, PA, NA, D, Abs), ses sigles et ses couleurs, le niveau qui en
   découle, le bilan d'un élève ou d'une compétence.
   Couche : fonctions (resultats/). Partie de `Resultats` (resultats.js), ajoutée par `declarerPartie`. Emploie
     coeur/ (page, icônes, palette), eleves/ (la liste de la classe).
   Données : lit `resultats.reglages` par `Resultats.reg()` (resultats.js garde l'unique écriture).
   Accroches : `Resultats.reg`, `sig`, `lib`, `cycle`, `niveau`, `bilanDe`, `tauxComp`, `chip`, `teinte`… ; les réglages
     (reglages-resultats.js), la saisie, les appréciations et le classeur Excel s'en servent.
   Pourquoi ainsi : sortie de resultats.js (plus de 400 lignes de code) ; la notation tient ensemble : tout ce qui
     décide de ce que « 80 % » ou « PA » veut dire. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { RES_LIB, Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").ReglagesDeNotation} ReglagesDeNotation */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** @typedef {import("./resultats.js").Competence} Competence */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    reg: () => ReglagesDeNotation, sig: (code: string, reglages?: ReglagesDeNotation) => string,
 *    styleCode: (teinteCode?: string) => string, cssCodes: (reglages?: ReglagesDeNotation) => string, majCssCodes: () => void,
 *    touches: () => Record<string, string>, cycle: () => string[], lib: (code: string) => string,
 *    niveau: (pourcentage: number, reglages?: ReglagesDeNotation) => string,
 *    bilanDe: (eleve: string, competences: Competence[]) => BilanDeResultats | null,
 *    tauxComp: (competence: Competence) => {n: number, pourcentage: number} | null, pourcentageTexte: (taux?: number | null) => string,
 *    noteTxt: (bilan?: Omit<BilanDeResultats, "n"> | null) => string, chip: (code?: string) => string, niveauAvecSigne: (code: string) => string,
 *    teinte: (taux?: number | null) => string, aideNotation: () => string}} MembresDeLaNotation */

/** Les deux couleurs tirées d'une teinte (du rouge, 0, au vert, 120) selon le taux de réussite. */
const COULEURS_DU_TAUX = Object.freeze({
  fond: (/** @type {number} */ teinte) => `hsl(${teinte} 70% 90%)`,
  texte: (/** @type {number} */ teinte) => `hsl(${teinte} 70% 26%)`,
});
/** Le signe de chaque niveau : rond vide, à moitié plein, plein, étoile (coeur/icones.js). @type {Readonly<Record<string, string>>} */
const SIGNES_DES_NIVEAUX = Object.freeze({
  NA: "niveauNonAtteint",
  PA: "niveauPartiel",
  A: "niveauAtteint",
  D: "niveauDepasse",
});
/** L'ordre des codes quand on clique sur une case : A, PA, NA, D, Abs, puis vide. */
const RES_CYCLE = ["A", "PA", "NA", "D", "Abs"];
/* réglages de la notation (⚙) : valeur de chaque code en %, seuils du niveau, coefficients, périodes, langue vivante */
const RES_REG_DEFAUT = {
  valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
  seuils: { PA: 30, A: 65, D: 90 },
  libelles: {},
  sigles: {},
  couleurs: {},
  avecD: true,
  coef: false,
  calquer: false,
  langue: "anglais",
};

/** @type {MembresDeLaNotation & ThisType<ResultatsComplet>} */
const membresDeLaNotation = {
  /* ---------- notation ---------- */
  reg() {
    const reglages = (this.donnees().reglages ||= /** @type {ReglagesDeNotation} */ ({}));
    reglages.valeurs = { ...RES_REG_DEFAUT.valeurs, ...reglages.valeurs };
    reglages.seuils = { ...RES_REG_DEFAUT.seuils, ...reglages.seuils };
    reglages.libelles ||= {};
    reglages.sigles ||= {};
    reglages.couleurs ||= {};
    reglages.avecD ??= true;
    reglages.langue ||= RES_REG_DEFAUT.langue;
    return reglages;
  },
  /* ce qui s'affiche pour un code : son sigle (NA, EC, 🙂…) et sa couleur */
  sig(code, reglages = Resultats.reg()) {
    return reglages.sigles?.[code]?.trim() || code;
  },
  /** Le style d'un code : fond clair et texte foncé tirés de sa couleur. */
  styleCode(teinteCode) {
    return teinteCode
      ? `background:color-mix(in srgb, ${teinteCode} 16%, ${couleurDeCharte("blanc")});color:color-mix(in srgb, ${teinteCode} 82%, ${couleurDeCharte("noir")})`
      : "";
  },
  /** Le CSS qui colore chaque code selon les couleurs choisies dans les réglages. */
  cssCodes(reglages = Resultats.reg()) {
    return Object.entries(reglages.couleurs || {})
      .filter(([, teinteCode]) => teinteCode)
      .map(([code, teinteCode]) => `[data-code-resultat="${code}"]{${this.styleCode(teinteCode)}}`)
      .join("");
  },
  /** Met à jour la feuille de style des couleurs de codes dans la page. */
  majCssCodes() {
    let balise = $("#rsCssCodes");
    if (!balise) {
      balise = el("style", { id: "rsCssCodes" });
      document.head.append(balise);
    }
    balise.textContent = this.cssCodes();
  },
  /* clavier de la grille : 1 à 4 (NA, PA, A, D), X ou 0 (absent), et l'initiale de chaque sigle si elle est unique */
  touches() {
    const reglages = this.reg(),
      /** @type {Record<string, string>} */
      table = { 1: "NA", 2: "PA", 3: "A", 4: "D", x: "Abs", 0: "Abs" },
      codes = this.cycle().filter(code => code !== "Abs");
    const ini = codes.map(code => (this.sig(code, reglages).match(/\p{L}/u)?.[0] || "").toLowerCase());
    if (ini.every(Boolean) && new Set(ini).size === ini.length && !ini.includes("x"))
      codes.forEach((code, i) => (table[ini[i]] = code));
    else Object.assign(table, { a: "A", p: "PA", n: "NA", d: "D" });
    if (!reglages.avecD) {
      for (const k in table) if (table[k] === "D") delete table[k];
    }
    return table;
  },
  cycle() {
    return this.reg().avecD ? RES_CYCLE : RES_CYCLE.filter(code => code !== "D");
  },
  lib(code) {
    return this.reg().libelles?.[code]?.trim() || RES_LIB[code];
  },
  /* niveau d'après la réussite (0 à 1) : les seuils sont réglables */
  niveau(pourcentage, reglages = Resultats.reg()) {
    const pourcent = Math.round(pourcentage * 1e6) / 1e4;
    if (reglages.avecD && pourcent >= reglages.seuils.D) return "D";
    if (pourcent >= reglages.seuils.A) return "A";
    if (pourcent >= reglages.seuils.PA) return "PA";
    return "NA";
  },
  /* bilan d'un ensemble de compétences pour un élève */
  /* réussite = moyenne des valeurs des codes (NA 0 %, PA 40 %…), pondérée par les coefficients s'ils sont activés ;
     le niveau (NA, PA, A, D) découle de cette réussite et des seuils : les deux restent toujours cohérents */
  bilanDe(e, comps) {
    const reglages = this.reg();
    let somme = 0,
      w = 0,
      n = 0;
    for (const competence of comps) {
      const code = this.codeDe(competence.id, e);
      if (!code || code === "Abs" || reglages.valeurs[code] == null) continue;
      const k = reglages.coef ? Math.max(0.1, +(/** @type {number} */ (competence.coef)) || 1) : 1;
      somme += reglages.valeurs[code] * k;
      w += k;
      n++;
    }
    if (!n) return null;
    const pourcentage = somme / w / 100;
    return { n, pourcentage, positionnement: this.niveau(pourcentage, reglages), note: pourcentage };
  },
  /* réussite d'une compétence dans la classe */
  tauxComp(competence) {
    const reglages = this.reg(),
      valeurs = eleves()
        .map(eleve => this.codeDe(competence.id, eleve))
        .filter(code => code && code !== "Abs" && reglages.valeurs[code] != null);
    return valeurs.length
      ? {
          n: valeurs.length,
          pourcentage: valeurs.reduce((cumul, code) => cumul + reglages.valeurs[code], 0) / valeurs.length / 100,
        }
      : null;
  },
  pourcentageTexte: taux => (taux == null ? "" : Math.round(taux * 100) + " %"),
  noteTxt(bilan) {
    const note = this.donnees().note;
    return note && bilan ? (Math.round(bilan.note * note * 2) / 2).toString().replace(".", ",") + "/" + note : "";
  },
  /** La pastille colorée d'un code de résultat (vide si pas de code). */
  chip(code) {
    return code
      ? html`<b class="resultatsPastille" data-code-resultat="${code}" title="${this.lib(code)}">${this.sig(code)}</b>`
      : "";
  },
  /** Un niveau qui se lit sans la couleur : un signe par niveau, puis son sigle (bilan, à l'écran et sur le papier). Un sigle
   *  sans lettre (un visage) est déjà un dessin : il reste seul. */
  niveauAvecSigne(code) {
    const sigle = this.sig(code),
      signe = /\p{L}/u.test(sigle) && SIGNES_DES_NIVEAUX[code];
    return html`<span class="resultatsNiveauSigne" data-code-resultat="${code}" title="${this.lib(code)}">${signe ? svg(signe) : ""}<b>${sigle}</b></span>`;
  },
  /** La couleur de fond (du rouge au vert) selon un taux de réussite. */
  teinte(taux) {
    if (taux == null) return "";
    const h = Math.round(taux * 120);
    return `background:${COULEURS_DU_TAUX.fond(h)};color:${COULEURS_DU_TAUX.texte(h)}`;
  },
  /* ⚙ et légende : ce que valent les codes */
  aideNotation() {
    const reglages = this.reg(),
      sigle = (/** @type {string} */ code) => this.sig(code, reglages);
    const valeurs = this.cycle()
        .filter(code => code !== "Abs")
        .map(code => `${sigle(code)} ${reglages.valeurs[code]} %`)
        .join(", "),
      ponderation = reglages.coef ? ", pondérée par les coefficients" : "",
      seuilD = reglages.avecD ? `, ${sigle("D")} dès ${reglages.seuils.D} %` : "";
    const niveaux = `${sigle("PA")} dès ${reglages.seuils.PA} %, ${sigle("A")} dès ${reglages.seuils.A} %${seuilD}`;
    return `Réussite : moyenne des valeurs (${valeurs}${ponderation}, absences exclues). Niveau : ${niveaux}.`;
  },
};

Resultats.declarerPartie(membresDeLaNotation);
