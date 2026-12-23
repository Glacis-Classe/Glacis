/* Résultats · amorces et propositions d'appréciations.
   - Amorces : des phrases toutes prêtes, rangées selon le champ (appréciation générale ou discipline) et selon les
     résultats de l'élève (positionnement NA, PA, A, D) ; puis attitude, progrès, conseils. Formulations neutres
     (aucun accord masculin / féminin). Les textes des amorces et des phrases sont dans propositions-amorces.js ; les tranches de réussite sont ici.
   - Propositions : un brouillon d'appréciation écrit d'après la grille de l'élève pour la période du livret (niveau
     d'ensemble, domaines ou compétences réussis, ce qui reste à consolider, évolution, absences, accompagnement,
     conseil) ; chaque proposition dit sur quoi elle s'appuie ; l'enseignant relit et personnalise : rien n'est écrit
     sans son clic. L'analyse et la fabrication du brouillon sont dans propositions-analyse.js.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ et Resultats (la grille,
     les réglages, les limites du livret).
   Données : lit la grille de l'élève (Resultats.donnees) ; n'écrit rien : l'enseignant relit et c'est
     appreciations-redaction.js qui enregistre.
   Accroches : `Propositions` offre les outils de phrases (graine, pick, liste, tpl, remplir…) et reçoit l'analyse par
     `Propositions.declarerPartie` (propositions-analyse.js : `proposer`, `analyse`…) ; les amorces (posG, amorcesHtml)
     s'ajoutent à Resultats (declarerPartie) et sont affichées par appreciations-ecran.js.
   Pourquoi ainsi : les limites du livret (LSU_LIM) sont lues dans resultats.js : ce module n'emploie plus
     appreciations.js, qui l'emploie (pas de boucle) ; coupé en quatre modules (plus de 700 lignes de code). */
import { html } from "../coeur/page.js";
import { AMORCES_D, AMORCES_G, DISC_EN, POS_NOM } from "./propositions-amorces.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** Une tranche de réussite : ses phrases d'ouverture (discipline, générale) et de conclusion. @typedef {(typeof TRANCHES)[number]} Tranche */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{positionnementGeneral: (e: string, i: number) => string,
 *  amorcesHtml: (k: string, e: string, i: number) => string}} MembresDesPropositions */
/** Ce que les phrases modèles remplacent : {N} le prénom, {en} « en français », {L} la liste, {X} le point cité, et
 *  `dit` (le prénom a déjà été dit). @typedef {{N?: string, en?: string, L?: string, X?: string, dit?: boolean}} ContexteDePhrase */
/** Un domaine d'une liste « en lecture (…) » : son nom et s'il s'agit d'un domaine. @typedef {{nom: string, dom: boolean | string | undefined}} ElementEnPhrase */

/* ---------- phrases des propositions ({N} : prénom, {en} : « en français », {L} : liste) ---------- */
/** tranches de réussite (en %) : chaque tranche a ses phrases d'ouverture et de conclusion */
const TRANCHES = [
  {
    min: 0,
    nom: "moins de 20 %",
    ouvD: [
      "Les apprentissages {en} sont encore très fragiles : les notions de la période ne sont pas installées.",
      "{N} rencontre de grandes difficultés {en} pour le moment.",
      "La période a été très difficile {en} ; un accompagnement renforcé est nécessaire.",
    ],
    ouvG: [
      "Une période très difficile : les apprentissages restent très fragiles dans l'ensemble.",
      "{N} a besoin d'un accompagnement soutenu pour entrer dans les apprentissages.",
      "Les bases ne sont pas encore installées ; une aide personnalisée est indispensable.",
    ],
    finG: [
      "Courage : avec de l'aide et beaucoup de régularité, les progrès viendront.",
      "Un travail régulier, en classe comme à la maison, sera indispensable.",
    ],
  },
  {
    min: 0.2,
    nom: "20 à 35 %",
    ouvD: [
      "Les apprentissages {en} restent fragiles pour le moment.",
      "{N} rencontre encore des difficultés {en}.",
      "Les notions travaillées {en} ne sont pas encore installées.",
    ],
    ouvG: [
      "Une période difficile : les apprentissages restent fragiles.",
      "{N} a besoin d'aide pour installer les apprentissages de la période.",
      "Les bases sont encore fragiles ; l'aide apportée en classe se poursuit.",
    ],
    finG: [
      "Il faut garder confiance : les progrès viendront avec un travail régulier.",
      "Courage : avec de l'aide, les progrès viendront.",
    ],
  },
  {
    min: 0.35,
    nom: "35 à 50 %",
    ouvD: [
      "Les acquisitions {en} sont en cours, mais encore fragiles.",
      "{N} progresse {en}, mais beaucoup de notions restent à consolider.",
      "De premières réussites {en}, encore à consolider.",
    ],
    ouvG: [
      "Une période d'apprentissages en cours : les bases se construisent peu à peu.",
      "{N} progresse, mais plusieurs notions restent fragiles.",
      "Des efforts et de premières réussites, encore fragiles.",
    ],
    finG: ["Il faut poursuivre les efforts avec confiance.", "Un travail régulier permettra de consolider ces acquis."],
  },
  {
    min: 0.5,
    nom: "50 à 65 %",
    ouvD: [
      "Les acquisitions {en} sont en bonne voie.",
      "{N} progresse {en} ; certaines notions restent à consolider.",
      "Des réussites {en}, avec encore quelques fragilités.",
    ],
    ouvG: [
      "Une période encourageante : les acquis se consolident.",
      "{N} progresse ; quelques notions restent à consolider.",
      "Des progrès réels, avec encore quelques fragilités.",
    ],
    finG: ["Il faut poursuivre dans cette voie.", "Encore un peu de régularité, et les acquis seront solides."],
  },
  {
    min: 0.65,
    nom: "65 à 80 %",
    ouvD: [
      "Les attendus de la période {en} sont atteints.",
      "Bon travail {en} : les compétences travaillées sont acquises.",
      "{N} progresse bien {en}.",
    ],
    ouvG: [
      "Une bonne période : les attendus sont atteints dans l'ensemble.",
      "{N} a fait une bonne période.",
      "De bons résultats sur l'ensemble de la période.",
    ],
    finD: ["Il faut continuer ainsi.", "Il faut poursuivre sur cette lancée."],
    finG: ["Il faut continuer ainsi.", "Il faut garder cette belle motivation."],
  },
  {
    min: 0.8,
    nom: "80 à 90 %",
    ouvD: [
      "Très bon travail {en} : les compétences de la période sont bien maîtrisées.",
      "{N} réussit très bien {en}.",
      "Des acquisitions solides {en}.",
    ],
    ouvG: [
      "Une très bonne période : les acquisitions sont solides.",
      "{N} a fait une très bonne période.",
      "Un travail sérieux et de très bons résultats.",
    ],
    finD: ["Très bien, à poursuivre.", "Bravo !"],
    finG: ["Bravo, il faut continuer ainsi.", "Félicitations pour ce travail sérieux."],
  },
  {
    min: 0.9,
    nom: "90 % et plus",
    ouvD: [
      "Excellent travail {en} : les attendus sont dépassés.",
      "{N} réussit avec beaucoup d'aisance {en}.",
      "Très bonnes acquisitions {en}, au-delà des attendus de la période.",
    ],
    ouvG: [
      "Une excellente période : {N} réussit avec aisance dans tous les domaines.",
      "Une très belle période, avec des résultats remarquables.",
      "Un travail de grande qualité tout au long de la période.",
    ],
    finD: ["Bravo !", "Bravo, il faut continuer ainsi."],
    finG: ["Bravo, il faut continuer ainsi !", "Félicitations pour ce beau travail."],
  },
];
/** La tranche de réussite d'un pourcentage (ses phrases d'ouverture et de conclusion). @param {number} pourcentage en % @returns {number} le rang de la tranche dans TRANCHES */
const tranche = pourcentage => {
  let k = 0;
  TRANCHES.forEach((palier, i) => {
    if (pourcentage + 1e-9 >= palier.min) k = i;
  });
  return k;
};
/** @type {MembresDesPropositions & ThisType<ResultatsComplet>} */
const membresDesPropositions = {
  /* positionnement d'ensemble d'un élève sur une période du livret */
  positionnementGeneral(e, i) {
    return (
      this.bilanDe(
        e,
        this.discsLsu(i).flatMap(discipline => this.compsLsu(discipline.k, i))
      )?.positionnement || ""
    );
  },
  /* les amorces d'un champ, rangées : d'abord celles qui correspondent aux résultats de l'élève */
  amorcesHtml(k, e, i) {
    const groupe = (/** @type {string} */ titre, /** @type {string[] | undefined} */ phrases) =>
        phrases?.length
          ? html`<optgroup label="${titre}">${phrases.map((/** @type {string} */ phrase) => html`<option>${phrase}</option>`)}</optgroup>`
          : "",
      positions = ["NA", "PA", "A", "D"];
    /* d'abord les phrases de la tranche de réussite de l'élève (en %) */
    const bilan =
      k === "g"
        ? this.bilanDe(
            e,
            this.discsLsu(i).flatMap(discipline => this.compsLsu(discipline.k, i))
          )
        : this.bilanDe(e, this.compsLsu(k, i));
    const bande = bilan ? TRANCHES[tranche(bilan.pourcentage)] : null,
      enT = DISC_EN[k] || "";
    const ouvertures = k === "g" ? bande?.ouvG : bande?.ouvD;
    const parTranche = bande
      ? groupe(
          `D'après sa réussite (${this.pourcentageTexte(/** @type {BilanDeResultats} */ (bilan).pourcentage)})`,
          /** @type {string[]} */ (ouvertures).map(phrase => phrase.replace(/\{N\}/g, e).replace(/\{en\}/g, enT))
        )
      : "";
    if (k === "g") {
      const position = this.positionnementGeneral(e, i),
        amorces = AMORCES_G;
      const bilanDeLaPosition = position
        ? groupe(`Bilan · positionnement ${this.sig(position)}`, amorces.bilan[position])
        : "";
      const autresPositions = positions
        .filter(autrePosition => autrePosition !== position)
        .map(position => groupe(`Bilan · si ${this.sig(position)} (${POS_NOM[position]})`, amorces.bilan[position]));
      return html`${parTranche}${bilanDeLaPosition}${groupe("Attitude · points positifs", amorces.attitudePlus)}${groupe(
        "Attitude · à améliorer",
        amorces.attitudeMoins
      )}${groupe("Progrès", amorces.progres)}${groupe("Pour la suite", amorces.conseils)}${autresPositions}`;
    }
    const position = this.positionnementRetenu(e, k, i),
      amorcesDisc = AMORCES_D[k] || {},
      discEn = DISC_EN[k] || "",
      pour = (/** @type {string} */ x) => [
        ...(amorcesDisc[x] || []),
        ...AMORCES_D.commun[x].map((/** @type {string} */ phrase) => phrase.replace("{en}", discEn)),
      ];
    const positionnement = positions.includes(position)
      ? groupe(`Positionnement ${this.sig(position)}`, pour(position))
      : "";
    const autresPositions = positions
      .filter(autrePosition => autrePosition !== position)
      .map(position => groupe(`Si ${this.sig(position)} (${POS_NOM[position]})`, pour(position)));
    return html`${parTranche}${positionnement}${groupe(
      `Conseils ${discEn}`,
      amorcesDisc.conseils || AMORCES_D.commun.conseils
    )}${autresPositions}`;
  },
};
Resultats.declarerPartie(membresDesPropositions);

/* ---------- PROPOSITIONS : les outils de phrases ; l'analyse s'y ajoute (propositions-analyse.js) ---------- */
/** Les propositions d'appréciations : un brouillon d'après la grille de l'élève, avec ce sur quoi il s'appuie. `Propositions.proposer(e, k, i)` le fabrique (propositions-analyse.js). */
const outilsDePropositions = {
  /** Une partie de Propositions écrite dans un autre module (resultats/propositions-analyse.js) y ajoute ses membres ;
   *  elle ne peut pas en remplacer un (règle « chacun chez soi »). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Propositions.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Fabrique un nombre à partir d'un texte (même texte, même nombre) pour choisir toujours la même phrase.
   *  @param {string} texte
   *  @returns {number}
   */
  graine(texte) {
    let x = 7;
    for (const lettre of texte) x = (x * 31 + lettre.charCodeAt(0)) >>> 0;
    return x;
  },
  /** @template T @param {T[]} options @param {number} n @returns {T} */
  pick(options, n) {
    return options[((n % options.length) + options.length) % options.length];
  },
  /** @param {string[]} elements @returns {string} */
  liste(elements) {
    return elements.length < 2 ? elements.join("") : elements.slice(0, -1).join(", ") + " et " + elements.at(-1);
  },
  /** Met la première lettre en minuscule, sauf pour un sigle (« EPS » reste « EPS »).
   *  @param {string} texte
   *  @returns {string}
   */
  minus(texte) {
    const premierMot = texte.match(/^\S+/)?.[0] || "";
    return premierMot.length > 1 && premierMot === premierMot.toUpperCase()
      ? texte
      : texte.charAt(0).toLowerCase() + texte.slice(1);
  },
  /** « Lecture — Identifier les mots » → « lecture (identifier les mots) »
   *  @param {string} dom
   *  @returns {string}
   */
  nomDom(dom) {
    const [domaine, precision] = dom.split(/\s+[—–-]\s+/);
    const principal = this.minus(domaine.trim());
    return precision ? `${principal} (${this.minus(precision.trim().replace(/\.$/, ""))})` : principal;
  },
  /** libellé d'une compétence, raccourci et entre guillemets
   *  @param {string} lib
   *  @returns {string}
   */
  nomComp(lib) {
    let court = lib
      .trim()
      .replace(/\.$/, "")
      .replace(/\s*\([^)]*\)$/, "");
    if (court.length > 70) {
      const coupure = court.slice(30, 70).search(/[,;:]/);
      court = coupure >= 0 ? court.slice(0, 30 + coupure) : court.slice(0, court.lastIndexOf(" ", 70));
    }
    return `« ${this.minus(court)} »`;
  },
  /** le domaine commence-t-il par un verbe (« coopérer et s'opposer », « lire à voix haute ») ?
   *  @param {string} texte
   *  @returns {boolean}
   */
  verbe(texte) {
    const w = (texte.match(/^[^\s(]+/)?.[0] || "").toLowerCase();
    return (
      /^(s'|se$)/.test(w) ||
      [
        "lire",
        "écrire",
        "dire",
        "comprendre",
        "produire",
        "construire",
        "apprendre",
        "prendre",
        "faire",
        "conduire",
        "reconnaitre",
        "reconnaître",
        "connaitre",
        "connaître",
        "résoudre",
        "mettre",
        "rendre",
      ].includes(w) ||
      (/(er|ir)$/.test(w) && !["hiver", "premier", "dernier", "loisir", "plaisir", "avenir", "désir"].includes(w))
    );
  },
  /** « en lecture (…) », « dans les quatre opérations », « pour coopérer… », « pour « une compétence » »
   *  @param {ElementEnPhrase} element
   *  @returns {string}
   */
  enPhrase(element) {
    const n = element.nom;
    if (!element.dom) return `pour ${n}`;
    if (/^(les|le|la|l'|des|du)(\s|$)/i.test(n) || /^l'/i.test(n)) return `dans ${n}`;
    return this.verbe(n) ? `pour ${n}` : `en ${n}`;
  },
  /** liste de domaines : « en lecture (identifier les mots, comprendre un texte) et en écriture »
   *  @param {ElementEnPhrase[]} elements
   *  @returns {string}
   */
  listeEn(elements) {
    /** @type {Array<{main?: string, subs?: string[], element?: ElementEnPhrase}>} */
    const groupes = [];
    elements.forEach(element => {
      const parentheses = element.dom && element.nom.match(/^(.*?) \((.*)\)$/),
        groupe = parentheses && groupes.find(groupe => groupe.main === parentheses[1]);
      if (groupe) /** @type {string[]} */ (groupe.subs).push(parentheses[2]);
      else groupes.push(parentheses ? { main: parentheses[1], subs: [parentheses[2]] } : { element });
    });
    return this.liste(
      groupes.map(groupe =>
        groupe.main
          ? this.enPhrase({ dom: true, nom: `${groupe.main} (${/** @type {string[]} */ (groupe.subs).join(", ")})` })
          : this.enPhrase(/** @type {ElementEnPhrase} */ (groupe.element))
      )
    );
  },
  /** une phrase au hasard (stable), sans répéter le prénom
   *  @param {string[]} modeles
   *  @param {number} n
   *  @param {ContexteDePhrase} contexte
   *  @param {ContexteDePhrase} [extra]
   *  @returns {string}
   */
  tpl(modeles, n, contexte, extra = {}) {
    let candidats = contexte.dit ? modeles.filter(modele => !modele.includes("{N}")) : modeles;
    if (!candidats.length) candidats = modeles;
    const modele = this.pick(candidats, n);
    if (modele.includes("{N}")) contexte.dit = true;
    return this.remplir(modele, { ...contexte, ...extra });
  },
  /** L'évolution de la réussite en points (« +12 points »), ou « stable » sous 3 points.
   *  @param {number} x
   *  @returns {string}
   */
  evolTxt(x) {
    const points = Math.round(x * 100);
    if (Math.abs(points) < 3) return "stable";
    return `${points > 0 ? "+" : ""}${points} points`;
  },
  /** Remplace dans une phrase modèle les repères {N}, {en}, {L} et {X} par leurs valeurs.
   *  @param {string} modele
   *  @param {ContexteDePhrase} contexte
   *  @returns {string}
   */
  remplir(modele, contexte) {
    return modele
      .replace(/\{N\}/g, contexte.N || "")
      .replace(/\{en\}/g, contexte.en || "")
      .replace(/\{L\}/g, contexte.L || "")
      .replace(/\{X\}/g, contexte.X || "");
  },
  /** @param {number} x */
  virgule: x => (Math.round(x * 10) / 10).toString().replace(".", ","),
};

/** Propositions tout entier : ses outils (ce module) et l'analyse que propositions-analyse.js y ajoute.
 *  @typedef {typeof outilsDePropositions & import("./propositions-analyse.js").MembresDeLAnalyse} PropositionsComplet */
const Propositions = /** @type {PropositionsComplet} */ (outilsDePropositions);

export { TRANCHES, tranche, Propositions };
