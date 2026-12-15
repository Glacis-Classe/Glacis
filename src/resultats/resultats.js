/* Onglet « Résultats » (barre de droite).
   - Saisie (resultats-saisie.js) : tout ce que recouvre « saisir des compétences ». « Évaluer » : une grille élèves ×
     compétences ; un clic fait défiler A → PA → NA → D → Abs → vide ; le clavier marche aussi (A, P, N, D, X) ; un
     clic sur un titre de colonne ouvre la compétence (libellé, domaine, périodes, lien au programme, remplissage,
     ordre, suppression) ; « + » en ajoute une. « Organiser » : la liste des compétences, discipline par discipline.
     Compétences depuis la banque PROG_TOUT (PS → CM2) ou libres.
   - Appréciations (appreciations.js) : générale et par discipline, pour chaque élève et chaque période du livret ;
     positionnements ; informations du LSU.
   - Bilan : par discipline et par élève (taux de réussite, positionnement NA/PA/A/D, note facultative sur 10 ou 20),
     fiche par élève avec ses appréciations, groupes de besoin par compétence ; impression ; classeur Excel lié
     (resultats-excel.js).
   Protégé par le code, s'il en existe un.
   Couche : fonctions (resultats/). Emploie coeur/ (vues, stockage, dialogues, code, visites, lanceur), eleves/ (la
     liste de la classe), documents/fiche-a4.js (impression) et les banques programme-cp.js et programmes-niveaux.js.
     Ses parties s'ajoutent à Resultats : resultats-saisie.js, propositions.js, appreciations.js, resultats-excel.js.
   Données : déclare resultats (resultats/resultats.json : competences, evals, note, niveaux, appr, lsu, reglages) ;
     Resultats.enregistrer est l'unique point d'écriture (le classeur lié et la configuration de la classe y passent)
     ; lit « cal » (calendrier) pour la période en cours.
   Accroches : déclare la vue « res » (protégée par le code), la visite guidée « resultats » et la fonction «
     Résultats » du lanceur ; les parties s'ajoutent par declarerPartie (resultats-excel.js y met Resultats.excel) ;
     Resultats.ecrire prévient le classeur Excel.
   Pourquoi ainsi : le module a été coupé (1 195 lignes de code) : la saisie est partie dans
     resultats-saisie.js, et le lien vers le classeur Excel est inversé (resultats-excel.js s'inscrit ici, ce module
     ne l'emploie plus). */
import { modeRestreint } from "../coeur/edition.js";
import { declarerVisite, placerVisite } from "../coeur/visites.js";
import { $, el, esc } from "../coeur/page.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { afficherVue, declarerVue } from "../coeur/vues.js";
import { A4 } from "../documents/fiche-a4.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { RES_NIV } from "./programmes-niveaux.js";
import { Lanceur } from "../coeur/lanceur.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { ongletsDansLaBarre } from "../coeur/onglets.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { Code } from "../coeur/code-protection.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { bullesResultats } from "./aide.js";

declarerDonnee("resultats", "resultats/resultats.json", {
  competences: [],
  evals: {},
  note: 0,
  niveaux: null,
  appr: {},
  lsu: {},
});
/* limites du livret (LSU), en caractères : l'appréciation générale (g) et celle d'une discipline (d) ; lues par les appréciations, les propositions et le classeur Excel */
/** Les limites du livret (LSU), en caractères : l'appréciation générale (`g`) et celle d'une discipline (`d`). */
const LSU_LIM = { generale: 1500, discipline: 600 };
const RES_CYCLE = ["A", "PA", "NA", "D", "Abs"];
/** Le libellé de chaque code (NA, PA, A, D, Abs) quand les réglages n'en donnent pas d'autre. */
const RES_LIB = {
  NA: "Non atteint",
  PA: "Partiellement atteint",
  A: "Atteint",
  D: "Dépassé",
  Abs: "Absent ou non évalué",
};
/* réglages de la notation (⚙) : valeur de chaque code en %, seuils du niveau, coefficients, périodes */
const RES_REG_DEFAUT = {
  valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
  seuils: { PA: 30, A: 65, D: 90 },
  libelles: {},
  sigles: {},
  couleurs: {},
  avecD: true,
  coef: false,
  calquer: false,
};
/* couleurs d'origine des codes (texte) ; le fond en est une teinte claire */
/** Les couleurs d'origine des codes (texte) ; le fond en est une teinte claire. */
const RES_COUL = { NA: "#b42318", PA: "#9a5b00", A: "#1d7a43", D: "#1f4fa3", Abs: "#5a6470" };
/* modèles de notation, à choisir dans ⚙ puis à retoucher */
/** Les modèles de notation, à choisir dans ⚙ puis à retoucher : valeur de chaque code, seuils, sigles. */
const RES_MODELES = [
  {
    nom: "Livret scolaire (LSU)",
    aide: "Non atteint, partiellement atteint, atteint, dépassé",
    sigles: { NA: "NA", PA: "PA", A: "A", D: "D", Abs: "Abs" },
    libelles: {
      NA: "Non atteint",
      PA: "Partiellement atteint",
      A: "Atteint",
      D: "Dépassé",
      Abs: "Absent ou non évalué",
    },
    couleurs: {},
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
  {
    nom: "Acquis, en cours, non acquis",
    aide: "Trois niveaux : NA, EC, A",
    sigles: { NA: "NA", PA: "EC", A: "A", D: "A+", Abs: "Abs" },
    libelles: { NA: "Non acquis", PA: "En cours d'acquisition", A: "Acquis", D: "Expert", Abs: "Absent" },
    couleurs: {},
    valeurs: { NA: 0, PA: 50, A: 100, D: 100 },
    seuils: { PA: 25, A: 75, D: 100 },
    avecD: false,
  },
  {
    nom: "Feu tricolore",
    aide: "Rouge, orange, vert (et bleu)",
    sigles: { NA: "R", PA: "O", A: "V", D: "B", Abs: "Abs" },
    libelles: {
      NA: "Rouge : pas encore",
      PA: "Orange : presque",
      A: "Vert : réussi",
      D: "Bleu : expert",
      Abs: "Absent",
    },
    couleurs: { NA: "#d23b3b", PA: "#e07b00", A: "#1f9a4b", D: "#2f6fd6" },
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
  {
    nom: "Visages",
    aide: "Pour que les élèves lisent leurs propres résultats",
    sigles: { NA: "😟", PA: "😐", A: "🙂", D: "😀", Abs: "Abs" },
    libelles: { NA: "Pas encore", PA: "Presque", A: "Réussi", D: "Très bien réussi", Abs: "Absent" },
    couleurs: {},
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
  {
    nom: "Lettres",
    aide: "D, C, B, A (A = le meilleur)",
    sigles: { NA: "D", PA: "C", A: "B", D: "A", Abs: "Abs" },
    libelles: { NA: "Insuffisant", PA: "Fragile", A: "Satisfaisant", D: "Très bien", Abs: "Absent" },
    couleurs: {},
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
];

/** La fin de l'aide sous le tableau du bilan de la classe : où sont les réglages, et ce que vaut la note au CP. */
const AIDE_NOTE_DU_BILAN =
  " Réglages : le rouage, en haut à droite. Au CP, le livret scolaire (LSU) attend un positionnement, pas une moyenne :" +
  " la note est un repère personnel.";

/** Les trois boutons de droite de la barre des résultats : réglages, classeur Excel, aide. */
function boutonsDeDroiteHtml() {
  const titreReglages = "Réglages des résultats : notation, niveau, coefficients, note, périodes du livret";
  const reglages = `<button class="ppGear rsRegB" id="resultatsReglages" title="${esc(titreReglages)}">${svg("rouage")}</button>`,
    excel =
      `<button class="btn rsMenuB resultatsBoutonExcel" id="resultatsLierExcel" title="Lier les résultats à un classeur Excel,` +
      ` importer ou exporter"><i class="rsXlI">X</i>Excel</button>`,
    aide = `<button class="ppGear" id="rsAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>`;
  return reglages + excel + aide;
}

/** La feuille de style des pages imprimées du bilan (tableau de la classe, fiche d'un élève, compétences).
 *  @param {string} codes les règles des couleurs des codes choisis (Resultats.cssCodes)
 *  @returns {string} les règles CSS, telles que la fenêtre d'impression les reçoit */
function cssImpressionBilan(codes) {
  return [
    ".resultatsBilanTableau,.rsBCt{width:100%;border-collapse:collapse;font-size:10pt}",
    ".resultatsBilanTableau th,.resultatsBilanTableau td,.rsBCt th,.rsBCt td{border:.3mm solid #b7bec7;padding:1.2mm 1.6mm;text-align:center;vertical-align:middle}",
    "\n      .resultatsBilanTableau th:first-child,.rsBCt td:first-child{text-align:left}",
    ".resultatsBilanTableau thead th{background:#eef1f5}",
    ".resultatsBilanTableau thead th i,.rsBCh i{display:inline-block;width:2.4mm;height:2.4mm;border-radius:50%;margin-right:1mm}",
    "\n      .resultatsBilanTableau small{display:block;font-weight:400;color:#5a6470;font-size:8pt}",
    ".resultatsBilanValeur b{display:block}",
    ".resultatsPastille{display:inline-block;min-width:7mm;padding:.2mm 1mm;border-radius:1mm;font-size:8.5pt;margin-top:.5mm}",
    "\n      .v-NA{background:#fde3e3;color:#b42318}.v-PA{background:#fff1d6;color:#9a5b00}",
    ".v-A{background:#dff3e6;color:#1d7a43}.v-D{background:#dde9fb;color:#1f4fa3}",
    ".v-Abs{background:#eceff3;color:#5a6470}",
    codes,
    "\n      *{-webkit-print-color-adjust:exact;print-color-adjust:exact}",
    ".rsBEH{display:flex;align-items:baseline;gap:5mm;border-bottom:.5mm solid #1d2733;margin-bottom:3mm}",
    ".rsBEH h2{margin:0;font-size:18pt}",
    "\n      .rsBEG{columns:2;column-gap:7mm}.rsBEG section{break-inside:avoid;margin-bottom:4mm}",
    ".rsBEG h3{display:flex;gap:2mm;align-items:center;font-size:12pt;margin:0 0 1.5mm;border-left:1.6mm solid var(--dc);padding-left:2mm}",
    ".rsBEG h3 span{flex:1}",
    "\n      .rsBEG ul{list-style:none;margin:0;padding:0}",
    ".rsBEG li{display:flex;gap:2mm;font-size:9.5pt;padding:.7mm 0;border-bottom:.2mm dotted #c9cfd6}",
    ".rsBEv{min-width:9mm}.rsBEv i{color:#9aa3ad}",
    "\n      .rsApB{margin:1.2mm 0 0;font-size:9.5pt;font-style:italic;white-space:pre-line}",
    ".rsApG{border:.4mm solid #b7bec7;border-radius:2mm;padding:2mm 3mm;margin-top:3mm;break-inside:avoid}",
    ".rsApG h3{margin:0 0 1mm;font-size:12pt}.rsApG h3 small{font-weight:400;color:#5a6470}",
    ".rsApG p{margin:0;font-size:10.5pt;white-space:pre-line}",
    "\n      .rsBar span{display:inline-block;width:22mm;height:3mm;background:#eceff3;border-radius:1mm;vertical-align:middle;margin-right:1.5mm;overflow:hidden}",
    ".rsBar i{display:block;height:100%}.rsNoms{font-size:8.5pt;text-align:left!important}",
    ".rsBCh{font-size:12pt;margin:4mm 0 1.5mm}.small{color:#5a6470}",
  ].join("");
}

/** L'onglet Résultats : compétences, évaluations, appréciations, bilan. Les parties écrites ailleurs s'y ajoutent par `Resultats.declarerPartie`. */
const Resultats = {
  /** L'écran de Résultats affiché (« saisie », « appreciations », « bilan ») ; ne redessine rien. @param {string} v */
  choisirVue(nomVue) {
    this.vue = nomVue;
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie de Resultats écrite dans un autre module (resultats/propositions.js, resultats/appreciations.js) y ajoute ses membres ; elle ne peut pas en remplacer un
   *  (règle « chacun chez soi » : jamais Object.assign(Resultats, …)). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Resultats.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  vue: "saisie",
  mode: "eval",
  disc: "francais",
  per: 0,
  sousVue: "classe",
  eleve: null,
  modeAppreciations: "eleve",
  perA: 0,
  discA: "g",
  /* ---------- données ---------- */
  donnees() {
    return (this.donneesEnMemoire ||= structuredClone(Store.get("resultats")));
  },
  /** Enregistre les résultats (resultats/resultats.json) tout de suite : seul point d'écriture de ce fichier ; le
   *  classeur lié (resultats/resultats-excel.js) et la configuration de la classe y passent. @param {object} d */
  enregistrer(donnees) {
    Store.set("resultats", donnees);
  },
  /** Enregistre les résultats : tout de suite, ou 350 ms plus tard ; le classeur Excel suit ensuite. */
  ecrire(vite) {
    clearTimeout(this.minuterie);
    const enregistrerCopie = () => this.enregistrer(structuredClone(this.donneesEnMemoire));
    if (vite) enregistrerCopie();
    else this.minuterie = setTimeout(enregistrerCopie, 350);
    this.excel.planifier(); // le classeur Excel suit (resultats-excel.js s'ajoute ici : excel)
  },
  id() {
    return "c" + Math.random().toString(36).slice(2, 9);
  },
  discInfo(k) {
    return RES_DISC.find(discipline => discipline.k === k) || RES_DISC[RES_DISC.length - 1];
  },
  /* niveaux proposés dans la banque : ceux choisis, sinon ceux du nom de la classe (« CP A », « CE1-CE2 »), sinon CP */
  niveaux() {
    const donnees = this.donnees();
    if (donnees.niveaux?.length) return donnees.niveaux;
    const texteClasse = String(Prefs.lire().classe || "").toUpperCase(),
      retenus = RES_NIV.filter(niveau => new RegExp(`(^|[^A-Z0-9])${niveau}($|[^0-9])`).test(texteClasse));
    return retenus.length ? retenus : ["CP"];
  },
  badgeNiv: n => (n ? `<b class="rsNiv">${n}</b>` : ""),
  /* période courante (1 à 5), d'après les vacances du calendrier */
  periodeActuelle() {
    try {
      const vacances = (Store.get("cal").vacances || [])
          .filter(periode => !/pont|été/i.test(periode.nom))
          .sort((premiere, seconde) => (premiere.debut < seconde.debut ? -1 : 1)),
        j = texteDeLaDate(maintenant());
      return Math.min(5, 1 + vacances.filter(vacance => vacance.debut <= j).length);
    } catch {
      return 1;
    }
  },
  /* ---------- notation ---------- */
  reg() {
    const reglages = (this.donnees().reglages ||= {});
    reglages.valeurs = { ...RES_REG_DEFAUT.valeurs, ...reglages.valeurs };
    reglages.seuils = { ...RES_REG_DEFAUT.seuils, ...reglages.seuils };
    reglages.libelles ||= {};
    reglages.sigles ||= {};
    reglages.couleurs ||= {};
    reglages.avecD ??= true;
    return reglages;
  },
  /* ce qui s'affiche pour un code : son sigle (NA, EC, 🙂…) et sa couleur */
  sig(code, reglages = this.reg()) {
    return reglages.sigles?.[code]?.trim() || code;
  },
  /** Le style d'un code : fond clair et texte foncé tirés de sa couleur. */
  styleCode(teinteCode) {
    return teinteCode
      ? `background:color-mix(in srgb, ${teinteCode} 16%, #fff);color:color-mix(in srgb, ${teinteCode} 82%, #000)`
      : "";
  },
  /** Le CSS qui colore chaque code selon les couleurs choisies dans les réglages. */
  cssCodes(reglages = this.reg()) {
    return Object.entries(reglages.couleurs || {})
      .filter(([, teinteCode]) => teinteCode)
      .map(([code, teinteCode]) => `.v-${code}{${this.styleCode(teinteCode)}}`)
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
  niveau(pourcentage, reglages = this.reg()) {
    const pourcent = Math.round(pourcentage * 1e6) / 1e4;
    if (reglages.avecD && pourcent >= reglages.seuils.D) return "D";
    if (pourcent >= reglages.seuils.A) return "A";
    if (pourcent >= reglages.seuils.PA) return "PA";
    return "NA";
  },
  /* ---------- périodes : P1 à P5, ou celles du livret (T1…, S1…) si on les calque sur la saisie ---------- */
  calque() {
    return !!this.reg().calquer && this.lsu().nombrePeriodes !== 5;
  },
  /** Les périodes proposées : P1 à P5, ou celles du livret (trimestres, semestres) si on les calque. */
  pers() {
    return this.calque()
      ? this.decoupe().periodes.map((periodes, indice) => ({ n: this.perNom(indice + 1), periodes: periodes }))
      : [1, 2, 3, 4, 5].map(numero => ({ n: "P" + numero, periodes: [numero] }));
  },
  perApp(per = this.per) {
    return per ? this.pers()[per - 1]?.periodes || [] : [];
  },
  perCourante() {
    const actuelle = this.periodeActuelle();
    return Math.max(1, this.pers().findIndex(per => per.periodes.includes(actuelle)) + 1);
  },
  /** Le nom long de la période (« période 2 », « trimestre 1 »), ou « toute l'année ». */
  perNomLong(per = this.per) {
    const x = this.pers()[per - 1];
    if (!x) return "toute l'année";
    return { P: "période ", T: "trimestre ", S: "semestre " }[x.n[0]] + x.n.slice(1);
  },
  /* compétences d'une discipline (et d'une période : 0 = toutes) */
  comps(disc, per = this.per) {
    const periodes = this.perApp(per);
    return this.donnees().competences.filter(
      competence =>
        (!disc || competence.disc === disc) &&
        (!periodes.length || !competence.per?.length || competence.per.some(periode => periodes.includes(periode)))
    );
  },
  val(cid, e) {
    return this.donnees().evals[cid]?.[e]?.code || "";
  },
  /** Enregistre le code d'un élève pour une compétence (un code vide l'efface). */
  poser(cid, e, code) {
    const donnees = this.donnees();
    donnees.evals[cid] ||= {};
    if (code) donnees.evals[cid][e] = { code: code, date: texteDeLaDate(maintenant()) };
    else delete donnees.evals[cid][e];
    this.ecrire();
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
      const code = this.val(competence.id, e);
      if (!code || code === "Abs" || reglages.valeurs[code] == null) continue;
      const k = reglages.coef ? Math.max(0.1, +competence.coef || 1) : 1;
      somme += reglages.valeurs[code] * k;
      w += k;
      n++;
    }
    if (!n) return null;
    const pourcentage = somme / w / 100;
    return { n, pct: pourcentage, pos: this.niveau(pourcentage, reglages), note: pourcentage };
  },
  /* réussite d'une compétence dans la classe */
  tauxComp(competence) {
    const reglages = this.reg(),
      valeurs = eleves()
        .map(eleve => this.val(competence.id, eleve))
        .filter(code => code && code !== "Abs" && reglages.valeurs[code] != null);
    return valeurs.length
      ? {
          n: valeurs.length,
          pct: valeurs.reduce((cumul, code) => cumul + reglages.valeurs[code], 0) / valeurs.length / 100,
        }
      : null;
  },
  pct: taux => (taux == null ? "" : Math.round(taux * 100) + " %"),
  noteTxt(bilan) {
    const note = this.donnees().note;
    return note && bilan ? (Math.round(bilan.note * note * 2) / 2).toString().replace(".", ",") + "/" + note : "";
  },
  /** La pastille colorée d'un code de résultat (vide si pas de code). */
  chip(code) {
    return code
      ? `<b class="resultatsPastille v-${code}" title="${esc(this.lib(code))}">${esc(this.sig(code))}</b>`
      : "";
  },
  /** La couleur de fond (du rouge au vert) selon un taux de réussite. */
  teinte(taux) {
    if (taux == null) return "";
    const h = Math.round(taux * 120);
    return `background:hsl(${h} 70% 90%);color:hsl(${h} 70% 26%)`;
  },

  /* ---------- ouverture et cadre ---------- */
  async ouvrir() {
    if (EnLigne.reservee("resultats")) return; // version en ligne : aucun résultat d'élève
    if (!(await Code.exiger("Résultats des élèves"))) return;
    this.donneesEnMemoire = null;
    afficherVue("res");
  },
  /** Dessine l'onglet Résultats : barre des vues, puis la saisie, les appréciations ou le bilan. */
  rendre() {
    const conteneur = $("#vueResultats");
    if (!conteneur || conteneur.classList.contains("hidden")) return;
    if (Code.defini() && !Code.actif()) {
      if (AccesRapides.proprio === "vueResultats") AccesRapides.liberer();
      conteneur.innerHTML = `<div class="rsVerrou card"><p>Les résultats sont protégés par le code.</p><button class="btn actionPrincipale" id="rsOuvrir">Entrer le code</button></div>`;
      $("#rsOuvrir", conteneur).onclick = () => this.ouvrir();
      return;
    }
    if (this.vue === "comp") {
      this.vue = "saisie";
      this.mode = "org";
    }
    this.majCssCodes(); // ancien écran « Compétences » : il fait partie de la saisie
    const vues = { saisie: ["Saisie", "crayon"], appr: ["Appréciations", "bulle"], bilan: ["Bilan", "resultats"] };
    const discs = RES_DISC.filter(discipline =>
      this.donnees().competences.some(competence => competence.disc === discipline.k)
    );
    conteneur.innerHTML = `<div class="ppBar"><nav class="ppOuts">${Object.entries(vues)
      .map(
        ([cle, [valeur, i]]) =>
          `<button class="ppOut${this.vue === cle ? " on" : ""}" data-vue-resultats="${cle}">${svg(i)}<span>${valeur}</span></button>`
      )
      .join("")}</nav><span style="flex:1"></span>${boutonsDeDroiteHtml()}</div>
      <div class="ppSous" id="rsSous"></div><div class="ppZone rsZone" id="rsZone"></div>`;
    conteneur.querySelectorAll("[data-vue-resultats]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.vue = bouton.dataset.vueResultats;
          this.rendre();
        })
    );
    $("#resultatsLierExcel", conteneur).onclick = () => this.excel.fenetre();
    $("#resultatsReglages", conteneur).onclick = () => this.reglerResultats();
    $("#rsAide", conteneur).onclick = () =>
      $("#rsAide").setAttribute("aria-pressed", String(AideBulles.basculer(conteneur, bullesResultats(this.vue))));
    if (!conteneur.dataset.aide) {
      conteneur.dataset.aide = "1";
      conteneur.addEventListener("aide:retiree", () => $("#rsAide")?.setAttribute("aria-pressed", "false"));
    }
    /* les trois vues vont dans la barre de menus ; le classeur Excel et le rouage les suivent */
    {
      const barre = $(".ppBar", conteneur);
      ongletsDansLaBarre("vueResultats", $(".ppOuts", barre), {
        suite: [$("#resultatsLierExcel", barre), $("#resultatsReglages", barre), $("#rsAide", barre)],
        cle: "rv",
      }).dataset.tour = "resultats.barre";
      barre.remove();
    }
    const sousBarre = $("#rsSous", conteneur),
      zone = $("#rsZone", conteneur);
    if (this.vue === "appr") return this.rendreAppr(sousBarre, zone);
    if (this.vue === "bilan") return this.rendreBilan(sousBarre, zone);
    return this.rendreSaisie(sousBarre, zone, discs);
  },
  /** Les boutons de choix de la période (« Toute l'année » puis chaque période). */
  segPer() {
    const liste = this.pers();
    if (this.per > liste.length) this.per = 0;
    const bouton = (periode, numero) =>
      `<button class="${this.per === numero ? "on" : ""}" data-per="${numero}">${periode.n}</button>`;
    return `<div class="ppSeg">${[{ n: "Toute l'année" }, ...liste].map(bouton).join("")}</div>`;
  },
  /* boutons de périodes d'une compétence (P1… ou T1… si les périodes du livret sont calquées) */
  boutonsPer(competence) {
    return this.pers()
      .map(
        (per, indice) =>
          `<button class="btn mini${per.periodes.some(periode => competence.per?.includes(periode)) ? " on" : ""}" data-p="${indice + 1}">${per.n}</button>`
      )
      .join("");
  },
  /** Ajoute ou retire une période à une compétence ; dit si elle est maintenant cochée. */
  basculerPer(per, k) {
    const periodes = this.pers()[k - 1].periodes,
      actif = periodes.some(periode => per.has(periode));
    periodes.forEach(periode => (actif ? per.delete(periode) : per.add(periode)));
    return !actif;
  },
  /* ⚙ et légende : ce que valent les codes */
  aideNotation() {
    const reglages = this.reg(),
      sigle = code => esc(this.sig(code, reglages));
    const valeurs = this.cycle()
        .filter(code => code !== "Abs")
        .map(code => `${sigle(code)} ${reglages.valeurs[code]} %`)
        .join(", "),
      ponderation = reglages.coef ? ", pondérée par les coefficients" : "",
      seuilD = reglages.avecD ? `, ${sigle("D")} dès ${reglages.seuils.D} %` : "";
    const niveaux = `${sigle("PA")} dès ${reglages.seuils.PA} %, ${sigle("A")} dès ${reglages.seuils.A} %${seuilD}`;
    return `Réussite : moyenne des valeurs (${valeurs}${ponderation}, absences exclues). Niveau : ${niveaux}.`;
  },
  /** Branche les boutons de période de la barre. */
  lierPer(barre) {
    barre.querySelectorAll("[data-per]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.per = +bouton.dataset.per;
          this.rendre();
        })
    );
  },
  /* écran vide, avec de quoi commencer tout de suite */
  vide(zone, titre, texteHtml) {
    const boutons =
      `<button class="btn actionPrincipale" data-ajouter-competence="banque">+ Depuis le programme</button>` +
      `<button class="btn" data-ajouter-competence="libre">+ Compétence libre</button>`;
    zone.innerHTML = `<div class="card rsVide">${titre ? `<h3>${esc(titre)}</h3>` : ""}<p>${texteHtml}</p><div class="rsVideB">${boutons}</div></div>`;
    $('[data-ajouter-competence="banque"]', zone).onclick = () => this.banque();
    $('[data-ajouter-competence="libre"]', zone).onclick = () => this.nouvelleLibre();
  },

  /* ---------- BILAN ---------- */
  rendreBilan(sousBarre, zone) {
    const donnees = this.donnees(),
      listeEleves = eleves(),
      sousVues = { classe: "La classe", eleve: "Un élève", comp: "Par compétence" };
    // garder l'élève affiché s'il est encore dans la classe, sinon prendre le premier
    if (!this.eleve || !listeEleves.includes(this.eleve)) this.eleve = listeEleves[0] || null;
    // la barre du haut : choix de la vue, de la période, de la note et bouton Imprimer
    sousBarre.innerHTML = `<div class="ppSeg">${Object.entries(sousVues)
      .map(
        ([cle, valeur]) =>
          `<button class="${this.sousVue === cle ? "on" : ""}" data-sous-vue-resultats="${cle}">${valeur}</button>`
      )
      .join("")}</div>${this.segPer()}
      <span class="small">Note :</span><div class="ppSeg">${[
        [0, "aucune"],
        [10, "sur 10"],
        [20, "sur 20"],
      ]
        .map(
          ([valeur, libelle]) =>
            `<button class="${donnees.note === valeur ? "on" : ""}" data-note="${valeur}">${esc(libelle)}</button>`
        )
        .join("")}</div>
      <span style="flex:1"></span><button class="btn actionPrincipale" id="resultatsImprimer">${svg("imprimer", "iconeSvg iconeDansTexte")}Imprimer</button>`;
    // brancher les boutons de la barre : chaque clic redessine tout l'onglet
    sousBarre.querySelectorAll("[data-sous-vue-resultats]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.sousVue = bouton.dataset.sousVueResultats;
          this.rendre();
        })
    );
    this.lierPer(sousBarre);
    sousBarre.querySelectorAll("[data-note]").forEach(
      bouton =>
        (bouton.onclick = () => {
          donnees.note = +bouton.dataset.note;
          this.ecrire(true);
          this.rendre();
        })
    );
    $("#resultatsImprimer", sousBarre).onclick = () => this.imprimer();
    // ne garder que les disciplines qui ont au moins une compétence pour la période choisie
    const discs = RES_DISC.filter(discipline => this.comps(discipline.k).length);
    if (!discs.length)
      return (zone.innerHTML = `<div class="card rsVide"><p>Rien à résumer : aucune compétence pour cette sélection.</p></div>`);
    // dessiner la vue choisie : un élève, toutes les compétences une à une, ou (par défaut) la classe entière
    if (this.sousVue === "eleve")
      return (
        (zone.innerHTML = `<div class="card resultatsBilanEleve">${this.htmlEleve(this.eleve, discs, true)}</div>`),
        this.lierEleve(zone, listeEleves)
      );
    if (this.sousVue === "comp")
      return (zone.innerHTML = `<div class="card resultatsBilanCompetences">${this.htmlComp(discs)}</div>`);
    zone.innerHTML = `<div class="card resultatsBilanClasse">${this.htmlClasse(listeEleves, discs)}</div>
      <p class="small resultatsNoteAide">${this.aideNotation()}${donnees.note ? ` Note : la réussite rapportée à ${donnees.note}.` : ""}${esc(AIDE_NOTE_DU_BILAN)}</p>`;
    // un clic sur le nom d'un élève dans le tableau ouvre sa fiche
    zone.querySelectorAll("[data-vue-eleve]").forEach(
      cellule =>
        (cellule.onclick = () => {
          this.sousVue = "eleve";
          this.eleve = cellule.dataset.vueEleve;
          this.rendre();
        })
    );
  },
  /** Une case du tableau de bilan : réussite, niveau et note. */
  cellule(bilan) {
    if (!bilan) return `<td class="resultatsBilanValeur"></td>`;
    const noteHtml = this.donnees().note ? `<small>${this.noteTxt(bilan)}</small>` : "";
    return `<td class="resultatsBilanValeur" style="${this.teinte(bilan.pct)}"><b>${this.pct(bilan.pct)}</b>${this.chip(bilan.pos)}${noteHtml}</td>`;
  },
  /** Le tableau de bilan de la classe : une ligne par élève, une colonne par discipline, puis la moyenne. */
  htmlClasse(listeEleves, discs) {
    const tous = this.comps(null),
      /** Moyenne d'une ligne de bilans (les cases vides sont ignorées). */
      ligneMoy = liste => {
        const valeurs = liste.filter(Boolean);
        if (!valeurs.length) return null;
        const pourcentage = valeurs.reduce((cumul, bilan) => cumul + bilan.pct, 0) / valeurs.length;
        return { pct: pourcentage, note: pourcentage, pos: this.niveau(pourcentage) };
      };
    const titreDiscipline = discipline =>
        `<th><i style="background:${discipline.couleur}"></i>${esc(discipline.n)}<small>${this.comps(discipline.k).length} comp.</small></th>`,
      casesDeLEleve = eleve =>
        discs.map(discipline => this.cellule(this.bilanDe(eleve, this.comps(discipline.k)))).join("") +
        this.cellule(this.bilanDe(eleve, tous)),
      ligneEleve = eleve =>
        `<tr><th class="resultatsLienEleve" data-vue-eleve="${esc(eleve)}">${esc(eleve)}</th>${casesDeLEleve(eleve)}</tr>`,
      moyenneDe = competences => this.cellule(ligneMoy(listeEleves.map(eleve => this.bilanDe(eleve, competences)))),
      moyennes = discs.map(discipline => moyenneDe(this.comps(discipline.k))).join("") + moyenneDe(tous);
    return `<table class="resultatsBilanTableau"><thead><tr><th>Élève</th>${discs.map(titreDiscipline).join("")}<th>Ensemble</th></tr></thead>
      <tbody>${listeEleves.map(ligneEleve).join("")}</tbody>
      <tfoot><tr><th>Moyenne de la classe</th>${moyennes}</tr></tfoot></table>`;
  },
  /** Le bilan d'un élève : ensemble, puis discipline par discipline avec ses compétences. */
  htmlEleve(e, discs, nav) {
    const listeEleves = eleves(),
      i = listeEleves.indexOf(e),
      tous = this.comps(null),
      bilanTotal = this.bilanDe(e, tous),
      periodeLivret = this.per ? this.perLsuDe(this.perApp()[0]) : 0,
      appreciation = periodeLivret ? this.appr(periodeLivret, e) : null;
    const tete = nav ? this.navigationEleveHtml(listeEleves, e, i) : `<h2>${esc(e)}</h2>`,
      ensemble = bilanTotal
        ? `Ensemble : <b>${this.pct(bilanTotal.pct)}</b> ${this.chip(bilanTotal.pos)} ${this.noteTxt(bilanTotal)}`
        : "Pas encore d'évaluation.",
      sections = discs.map(discipline => this.sectionBilanEleveHtml(e, discipline, appreciation)).join(""),
      generale = appreciation?.generale?.trim();
    const blocGenerale = generale
      ? `<div class="rsApG"><h3>Appréciation générale <small>${this.perNom(periodeLivret)}</small></h3><p>${esc(generale)}</p></div>`
      : "";
    return `<div class="rsBEH">${tete}
        <span class="rsBEs">${ensemble}</span></div>
      <div class="rsBEG">${sections}</div>
      ${blocGenerale}`;
  },
  /** Les flèches et la liste qui passent d'un élève à l'autre, en tête du bilan d'un élève. */
  navigationEleveHtml(listeEleves, e, i) {
    const options = listeEleves
      .map(eleve => `<option${eleve === e ? " selected" : ""}>${esc(eleve)}</option>`)
      .join("");
    const precedent = `<button class="btn" data-ev="-1"${i <= 0 ? " disabled" : ""}>${svg("precedent")}</button>`,
      suivant = `<button class="btn" data-ev="1"${i >= listeEleves.length - 1 ? " disabled" : ""}>${svg("suivant")}</button>`;
    return `${precedent}<select id="resultatsChoixEleve">${options}</select>${suivant}`;
  },
  /** Une discipline dans le bilan d'un élève : sa réussite, chaque compétence et l'appréciation de la discipline. */
  sectionBilanEleveHtml(e, discipline, appreciation) {
    const competences = this.comps(discipline.k),
      bilan = this.bilanDe(e, competences),
      remarque = appreciation?.disciplines?.[discipline.k]?.trim();
    const reussite = bilan
      ? `<b>${this.pct(bilan.pct)}</b>${this.chip(bilan.pos)}<small>${this.noteTxt(bilan)}</small>`
      : "";
    const lignes = competences
      .map(competence => {
        const valeur = this.val(competence.id, e);
        return `<li><span class="rsBEv">${valeur ? this.chip(valeur) : "<i>—</i>"}</span><span>${esc(competence.lib)}</span></li>`;
      })
      .join("");
    return `<section style="--dc:${discipline.couleur}"><h3><span>${esc(discipline.n)}</span>${reussite}</h3>
          <ul>${lignes}</ul>${remarque ? `<p class="rsApB">${esc(remarque)}</p>` : ""}</section>`;
  },
  /** Branche la navigation entre élèves du bilan. */
  lierEleve(zone, listeEleves) {
    $("#resultatsChoixEleve", zone).onchange = evenement => {
      this.eleve = evenement.target.value;
      this.rendre();
    };
    zone.querySelectorAll("[data-ev]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const i = listeEleves.indexOf(this.eleve) + +bouton.dataset.ev;
          if (listeEleves[i]) {
            this.eleve = listeEleves[i];
            this.rendre();
          }
        })
    );
  },
  /** Le bilan par compétence : qui a eu quel code, et les élèves non évalués. */
  htmlComp(discs) {
    const listeEleves = eleves();
    return (
      discs
        .map(
          discipline => `<h3 class="rsBCh"><i style="background:${discipline.couleur}"></i>${esc(discipline.n)}</h3><table class="rsBCt">${this.teteBilanCompetencesHtml()}<tbody>
      ${this.comps(discipline.k)
        .map(competence => this.ligneBilanCompetenceHtml(competence, listeEleves))
        .join("")}</tbody></table>`
        )
        .join("") +
      `<p class="small">Les colonnes « ${esc(this.lib("NA"))} » et « ${esc(this.lib("PA"))} » donnent des groupes de besoin tout prêts pour la différenciation.</p>`
    );
  },
  /** La ligne des titres d'un tableau du bilan par compétence. */
  teteBilanCompetencesHtml() {
    const colonne = code => `<th>${this.chip(code)} ${esc(this.lib(code))}</th>`;
    return `<thead><tr><th>Compétence</th><th>Réussite</th>${colonne("NA")}${colonne("PA")}<th>Non évalués</th></tr></thead>`;
  },
  /** Une compétence du bilan : sa réussite en barre, puis qui en est à NA, à PA, et qui n'est pas évalué. */
  ligneBilanCompetenceHtml(competence, listeEleves) {
    const taux = this.tauxComp(competence),
      qui = code => listeEleves.filter(eleve => this.val(competence.id, eleve) === code),
      sans = listeEleves.filter(eleve => !this.val(competence.id, eleve));
    const lien = competence.prog
      ? ` <span class="small" title="${esc(PROG_PAR_ID[competence.prog]?.titre || "")}">🔗</span>`
      : "";
    const barre = taux
      ? `<span><i style="width:${Math.round(taux.pct * 100)}%;${this.teinte(taux.pct)}"></i></span><b>${this.pct(taux.pct)}</b>`
      : "";
    const nonEvalues = sans.length === listeEleves.length ? "tous" : sans.map(esc).join(", ");
    return `<tr><td>${esc(competence.lib)}${lien}</td><td class="rsBar">${barre}</td>
          <td class="rsNoms">${qui("NA").map(esc).join(", ")}</td><td class="rsNoms">${qui("PA").map(esc).join(", ")}</td><td class="rsNoms small">${nonEvalues}</td></tr>`;
  },
  /* ---------- impression, export ---------- */
  titrePer() {
    const titre = this.perNomLong();
    return titre.charAt(0).toUpperCase() + titre.slice(1);
  },
  /** Imprime le bilan choisi (classe, élève ou compétence) en pages A4. */
  imprimer() {
    const listeEleves = eleves(),
      discs = RES_DISC.filter(discipline => this.comps(discipline.k).length);
    if (!discs.length) return;
    const css = cssImpressionBilan(this.cssCodes());
    const tete = titreHtml =>
      `<div class="ficheA4EnTete"><h1>${titreHtml}<small>${esc(this.titrePer())}</small></h1><div class="ficheA4PrenomDate">${esc(dateTexte(maintenant()))}</div></div>`;
    let pages;
    if (this.sousVue === "eleve")
      pages = [A4.page(`${tete("Bilan de " + esc(this.eleve))}${this.htmlEleve(this.eleve, discs, false)}`)];
    else if (this.sousVue === "comp")
      pages = [A4.page(`${tete("Réussite par compétence")}${this.htmlComp(discs)}`, "paysage")];
    else
      pages = [
        A4.page(`${tete("Résultats de la classe")}${this.htmlClasse(listeEleves, discs)}`, "paysage"),
        ...listeEleves.map(eleve => A4.page(`${tete("Bilan de " + esc(eleve))}${this.htmlEleve(eleve, discs, false)}`)),
      ];
    A4.imprimer("Résultats", pages, { orient: this.sousVue === "eleve" ? "portrait" : "paysage", css });
  },
  /** Exporte les résultats en fichier CSV (une ligne par élève, une colonne par compétence). */
  exporter() {
    const listeEleves = eleves(),
      competences = this.comps(null),
      guillemets = texte => `"${String(texte).replace(/"/g, '""')}"`;
    // première ligne : les titres des colonnes (une par compétence, puis la réussite de chaque discipline)
    const lignes = [
      [
        "Élève",
        ...competences.map(competence => `${this.discInfo(competence.disc).n} — ${competence.lib}`),
        ...RES_DISC.filter(discipline => this.comps(discipline.k).length).map(
          discipline => `${discipline.n} : réussite`
        ),
      ]
        .map(guillemets)
        .join(";"),
    ];
    // une ligne par élève : son niveau pour chaque compétence, puis sa réussite par discipline
    listeEleves.forEach(eleve =>
      lignes.push(
        [
          eleve,
          ...competences.map(competence => this.val(competence.id, eleve)),
          ...RES_DISC.filter(discipline => this.comps(discipline.k).length).map(discipline => {
            const bilan = this.bilanDe(eleve, this.comps(discipline.k));
            return bilan ? Math.round(bilan.pct * 100) + " %" : "";
          }),
        ]
          .map(guillemets)
          .join(";")
      )
    );
    // en bas, après une ligne vide : à quel point du programme chaque compétence se rattache
    lignes.push("");
    lignes.push(
      [
        guillemets("Lien au programme"),
        ...competences.map(competence => guillemets(competence.prog ? PROG_PAR_ID[competence.prog]?.titre || "" : "")),
      ].join(";")
    );
    // télécharger : la marque invisible en tête (BOM) fait lire les accents à Excel ; le point-virgule y sépare les colonnes
    const lien = el("a", {
      href: URL.createObjectURL(new Blob(["﻿" + lignes.join("\r\n")], { type: "text/csv;charset=utf-8" })),
      download: `resultats-${this.per ? this.pers()[this.per - 1].n : "annee"}.csv`,
    });
    document.body.append(lien);
    lien.click();
    lien.remove();
  },
};

declarerVisite("resultats", {
  titre: "Résultats",
  icone: "resultats",
  si: () => !modeRestreint(),
  etapes: [
    {
      avant: () => afficherVue("journee"),
      cible: '#side [data-act="resultats"]',
      titre: "L'onglet Résultats",
      texte:
        "Ce que j'évalue et les réussites de chaque élève. S'il existe un code, il est demandé : les résultats ne s'affichent pas par mégarde au tableau.",
    },
    {
      cible: '#side [data-act="resultats"]',
      titre: "Trois écrans",
      texte:
        "Après un clic sur « Résultats », la barre propose trois écrans : Saisie (compétences, puis évaluation d'un clic :" +
        " A, PA, NA, D, Abs), Appréciations (pour le livret) et Bilan (classe, élève ou compétence). La visite ne les" +
        " ouvre pas, pour qu'aucun résultat ne s'affiche devant la classe.",
    },
  ],
});
placerVisite("resultats", "preparer");

declarerVue("res", { rendre: () => Resultats.rendre(), protegee: true });

Lanceur.declarerFonction({
  cle: "f:resultats",
  act: "resultats",
  nom: "Résultats",
  icone: "resultats",
  desc: "Les évaluations, les réussites de chaque élève, les appréciations",
  ouvrir: () => Resultats.ouvrir(),
  rang: 4,
  vueId: "res",
});

export { LSU_LIM, RES_LIB, RES_COUL, RES_MODELES, Resultats };
