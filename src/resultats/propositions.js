/* Résultats · amorces et propositions d'appréciations.
   - Amorces : des phrases toutes prêtes, rangées selon le champ (appréciation générale ou discipline) et selon les
     résultats de l'élève (positionnement NA, PA, A, D) ; puis attitude, progrès, conseils. Formulations neutres
     (aucun accord masculin / féminin).
   - Propositions : un brouillon d'appréciation écrit d'après la grille de l'élève pour la période du livret : niveau
     d'ensemble, domaines ou compétences réussis, ce qui reste à consolider, évolution depuis la période précédente,
     absences, accompagnement, conseil. Chaque proposition dit sur quoi elle s'appuie ; l'enseignant relit et
     personnalise : rien n'est écrit sans son clic.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ et Resultats (la grille,
     les réglages, les limites du livret).
   Données : lit la grille de l'élève (Resultats.d) ; n'écrit rien : l'enseignant relit et c'est appreciations.js qui
     enregistre.
   Accroches : Propositions.proposer(e, k, i) donne un brouillon (appréciation générale ou d'une discipline) avec ses
     raisons ; les amorces (posG, amorcesHtml) s'ajoutent à Resultats (declarerPartie) et sont affichées par
     appreciations.js.
   Pourquoi ainsi : les limites du livret (LSU_LIM) sont lues dans resultats.js : ce module n'emploie plus
     appreciations.js, qui l'emploie (pas de boucle). */
import { html } from "../coeur/page.js";
import { LSU_LIM, Resultats } from "./resultats.js";

const DISC_EN = {
  francais: "en français",
  maths: "en mathématiques",
  qlm: "en Questionner le monde",
  sciences: "en sciences",
  hg: "en histoire-géographie",
  emc: "en enseignement moral et civique",
  eps: "en EPS",
  anglais: "en langue vivante",
  arts: "en arts",
  evar: "en éducation à la vie affective",
  autre: "dans ce domaine",
};
const POS_NOM = { NA: "objectifs non atteints", PA: "partiellement atteints", A: "atteints", D: "dépassés" };

/* ---------- amorces de l'appréciation générale ---------- */
const AMORCES_G = {
  bilan: {
    NA: [
      "Une période difficile : les apprentissages restent fragiles et demandent un accompagnement.",
      "Les bases ne sont pas encore installées ; l'aide apportée en classe se poursuit.",
      "Une période où les apprentissages ont été difficiles, mais les efforts sont là.",
    ],
    PA: [
      "Une période d'apprentissages en cours : les bases se construisent.",
      "Des progrès réels, avec encore des fragilités à consolider.",
      "Une période encourageante : il faut poursuivre les efforts.",
    ],
    A: [
      "Une bonne période : les attendus sont atteints dans l'ensemble.",
      "Une période de travail sérieux et régulier.",
      "De bons résultats, obtenus grâce à un travail régulier.",
    ],
    D: [
      "Une excellente période : les acquisitions sont solides dans tous les domaines.",
      "Une très belle période, avec des résultats remarquables.",
      "Un travail de grande qualité tout au long de la période.",
    ],
  },
  attitudePlus: [
    "Le comportement en classe est agréable et la participation active.",
    "Une grande curiosité et un réel plaisir d'apprendre.",
    "L'écoute et l'attention en classe sont de qualité.",
    "Le travail est soigné et les consignes sont bien suivies.",
    "Une belle autonomie dans le travail.",
    "Une attitude bienveillante envers les camarades.",
  ],
  attitudeMoins: [
    "L'attention en classe doit encore progresser.",
    "Il faut prendre davantage confiance en soi et oser participer.",
    "Le soin apporté au travail doit encore progresser.",
    "Les règles de vie de la classe doivent être mieux respectées.",
    "Le travail doit être fait avec plus de calme et de concentration.",
    "L'autonomie dans le travail reste à construire.",
  ],
  progres: [
    "Les progrès depuis le début de l'année sont nets.",
    "De beaux progrès ; il faut garder cette motivation.",
    "Les efforts fournis commencent à porter leurs fruits.",
    "Une belle évolution depuis la période précédente.",
  ],
  conseils: [
    "Il faut continuer ainsi.",
    "Il faut garder cette belle motivation pour la suite.",
    "Un travail régulier à la maison, en particulier la lecture quotidienne, aidera à progresser.",
    "Il faut poursuivre les efforts avec confiance.",
    "Un accompagnement personnalisé est mis en place pour consolider les apprentissages.",
  ],
};
/* ---------- amorces par discipline : selon le positionnement, et conseils ---------- */
const AMORCES_D = {
  commun: {
    NA: [
      "Les apprentissages {en} restent fragiles pour le moment.",
      "Des difficultés persistent {en} : un accompagnement est mis en place.",
    ],
    PA: [
      "Les acquisitions {en} sont en cours ; certaines notions restent à consolider.",
      "Des progrès sont visibles {en} ; il faut poursuivre les efforts.",
    ],
    A: [
      "Les compétences travaillées {en} sont acquises.",
      "Bon travail {en} : les attendus de la période sont atteints.",
    ],
    D: [
      "Très bonnes acquisitions {en}, au-delà des attendus.",
      "Excellent travail {en} : les compétences sont maîtrisées avec aisance.",
    ],
    conseils: ["Un entraînement régulier aidera à progresser.", "Il faut continuer ainsi."],
  },
  francais: {
    NA: [
      "Le code alphabétique n'est pas encore installé : la combinatoire reste difficile.",
      "La lecture de syllabes et de mots simples demande encore beaucoup d'aide.",
      "L'écriture des sons étudiés reste fragile.",
    ],
    PA: [
      "Le déchiffrage progresse, mais reste lent sur les mots nouveaux.",
      "Les sons étudiés sont reconnus ; la fusion des syllabes est à consolider.",
      "La copie et l'encodage demandent encore de l'attention.",
    ],
    A: [
      "Les sons étudiés sont connus et le déchiffrage se met en place.",
      "La lecture de mots et de petites phrases est assurée.",
      "La compréhension des textes lus à voix haute est bonne.",
    ],
    D: [
      "La lecture est déjà fluide et la compréhension fine.",
      "Les sons sont maîtrisés : les mots nouveaux sont déchiffrés avec aisance.",
      "Les productions écrites sont riches et soignées.",
    ],
    conseils: [
      "Relire chaque soir les sons et les mots de la semaine aidera beaucoup.",
      "Lire à voix haute quelques minutes chaque jour renforcera la fluidité.",
      "Écrire de petits mots sous la dictée, à la maison, consolidera l'encodage.",
      "Partager des lectures d'histoires développera le vocabulaire et la compréhension.",
    ],
  },
  maths: {
    NA: [
      "La construction du nombre reste fragile : le dénombrement demande encore de l'aide.",
      "La suite des nombres n'est pas encore stable.",
      "Les problèmes restent difficiles à se représenter.",
    ],
    PA: [
      "Le dénombrement progresse ; la décomposition des nombres est à consolider.",
      "Les calculs simples sont en cours d'acquisition.",
      "La résolution de problèmes demande encore un accompagnement.",
    ],
    A: [
      "Les nombres étudiés sont bien connus et les calculs simples réussis.",
      "La résolution de problèmes simples est en bonne voie.",
      "Le travail en géométrie est soigné et précis.",
    ],
    D: [
      "Une très bonne aisance avec les nombres et le calcul mental.",
      "Les problèmes sont résolus avec méthode et rapidité.",
      "Les nombres sont maîtrisés bien au-delà de ce qui est étudié en classe.",
    ],
    conseils: [
      "Compter, ranger et comparer des objets au quotidien aidera beaucoup.",
      "Jouer à des jeux de société avec des dés renforcera le calcul.",
      "Réciter la suite des nombres, en avant et en arrière, sera utile.",
      "S'entraîner au calcul mental quelques minutes par jour consolidera les acquis.",
    ],
  },
  qlm: {
    NA: [
      "Les notions abordées restent difficiles à mobiliser.",
      "Le vocabulaire pour décrire le monde qui l'entoure est encore à construire.",
    ],
    PA: [
      "Les connaissances se construisent ; le vocabulaire spécifique est à consolider.",
      "Les observations sont intéressantes mais encore peu précises.",
    ],
    A: [
      "Les observations sont pertinentes et les notions étudiées sont acquises.",
      "Une bonne participation aux expériences et aux découvertes.",
    ],
    D: [
      "Une grande curiosité et des connaissances solides.",
      "Des observations précises et des questions pertinentes.",
    ],
    conseils: [
      "Observer la nature, le temps qui passe et les objets du quotidien nourrira la curiosité.",
      "Nommer et classer ce que l'on observe enrichira le vocabulaire.",
    ],
  },
  sciences: {
    NA: ["La démarche scientifique reste difficile à suivre."],
    PA: ["Les connaissances se construisent ; les observations sont à préciser."],
    A: ["Les notions scientifiques étudiées sont acquises et la démarche est bien suivie."],
    D: ["Une démarche d'investigation rigoureuse et une grande curiosité."],
    conseils: ["Observer, manipuler et poser des questions au quotidien nourrira la curiosité scientifique."],
  },
  hg: {
    NA: ["Les repères de temps et d'espace restent fragiles."],
    PA: ["Les repères se construisent ; ils sont à consolider."],
    A: ["Les repères de temps et d'espace étudiés sont acquis."],
    D: ["Des repères solides et un réel intérêt pour l'histoire et la géographie."],
    conseils: ["Lire des cartes, des plans et des frises ensemble aidera à mieux se repérer."],
  },
  emc: {
    NA: ["Le respect des règles de vie de la classe reste à construire."],
    PA: ["Les règles communes sont connues ; leur respect demande encore des rappels."],
    A: ["Les règles de vie sont respectées et la participation aux échanges est positive."],
    D: ["Une attitude exemplaire et une écoute remarquable des autres."],
    conseils: ["Il faut continuer à écouter les autres et à prendre la parole à son tour."],
  },
  eps: {
    NA: ["Les activités physiques demandent encore un accompagnement : la confiance en soi est à construire."],
    PA: ["Les progrès sont réels ; la coordination et le respect des règles des jeux sont à consolider."],
    A: ["Une bonne participation et des progrès dans les activités proposées."],
    D: ["Une très grande aisance motrice et un bel esprit d'équipe."],
    conseils: ["Bouger chaque jour (vélo, jeux de ballon, course) aidera à progresser."],
  },
  anglais: {
    NA: ["La compréhension des consignes simples dans la langue étudiée reste difficile."],
    PA: ["Quelques mots et expressions sont mémorisés ; la prise de parole est à encourager."],
    A: ["Les comptines et le vocabulaire étudiés sont bien mémorisés."],
    D: ["Une très bonne prononciation et une participation enthousiaste."],
    conseils: ["Écouter des comptines et de petites histoires dans la langue étudiée aidera beaucoup."],
  },
  arts: {
    NA: ["Les productions sont encore peu investies."],
    PA: ["Les productions progressent ; il faut oser davantage."],
    A: ["Des productions soignées et une bonne participation en chant."],
    D: ["Une grande créativité et un vrai sens artistique."],
    conseils: ["Dessiner, chanter et découvrir des œuvres en famille nourrira l'imagination."],
  },
  evar: {
    NA: ["Exprimer ses émotions et respecter celles des autres reste difficile."],
    PA: ["Les émotions sont de mieux en mieux nommées."],
    A: ["Les émotions sont reconnues et les autres respectés."],
    D: ["Une grande attention aux autres et une belle capacité à dire ce qui est ressenti."],
    conseils: ["Mettre des mots sur les émotions du quotidien aidera à les comprendre."],
  },
};
/** Les écarts de réussite qui font parler d'une évolution dans l'appréciation d'une discipline : un recul n'est signalé
 *  que s'il est net, ou si les acquis sont fragiles. */
const SEUILS_EVOLUTION_DISCIPLINE = { monte: 0.15, reculFragile: -0.15, recul: -0.25 };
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
/** La tranche de réussite d'un pourcentage (ses phrases d'ouverture et de conclusion). @param {number} pourcentage en % @returns {object} */
const tranche = pourcentage => {
  let k = 0;
  TRANCHES.forEach((palier, i) => {
    if (pourcentage + 1e-9 >= palier.min) k = i;
  });
  return k;
};
const PROPOS = {
  fortsEn: ["{N} est particulièrement à l'aise {L}.", "Les réussites sont nettes {L}.", "Belles réussites {L}."],
  fortsComp: ["Points forts : {L}.", "Belles réussites : {L}.", "{N} réussit bien : {L}."],
  faiblesEn: [
    "Des efforts restent à fournir {L}.",
    "Le travail doit se poursuivre {L}.",
    "Les acquis restent à consolider {L}.",
  ],
  faiblesComp: ["À consolider : {L}.", "Points à retravailler : {L}.", "Il faut encore consolider : {L}."],
  monte: [
    "Les progrès depuis la période précédente sont nets.",
    "Belle progression par rapport à la période précédente.",
  ],
  baisse: [
    "Les résultats sont un peu en retrait par rapport à la période précédente : restons attentifs.",
    "Un léger recul par rapport à la période précédente, à surveiller.",
  ],
  fortsG: ["Les réussites sont nettes {L}.", "Les résultats sont particulièrement bons {L}.", "{N} est à l'aise {L}."],
  pointeG: ["Belle réussite, notamment {X}.", "Mention particulière {X}."],
  faiblesG: [
    "Les efforts sont à poursuivre {L}.",
    "Il faudra consolider les acquis {L}.",
    "Le travail doit se poursuivre {L}.",
  ],
  prioriteG: ["En priorité, il faudra consolider : {X}.", "Point à travailler en priorité : {X}."],
  absG: ["Plusieurs absences lors des évaluations rendent ce bilan partiel."],
  accG: ["L'accompagnement mis en place ({L}) l'aide à progresser.", "L'accompagnement proposé ({L}) se poursuit."],
};

Resultats.declarerPartie({
  /* positionnement d'ensemble d'un élève sur une période du livret */
  posG(e, i) {
    return (
      this.bilanDe(
        e,
        this.discsLsu(i).flatMap(discipline => this.compsLsu(discipline.k, i))
      )?.pos || ""
    );
  },
  /* les amorces d'un champ, rangées : d'abord celles qui correspondent aux résultats de l'élève */
  amorcesHtml(k, e, i) {
    const groupe = (titre, phrases) =>
        phrases?.length
          ? html`<optgroup label="${titre}">${phrases.map(phrase => html`<option>${phrase}</option>`)}</optgroup>`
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
    const bande = bilan ? TRANCHES[tranche(bilan.pct)] : null,
      enT = DISC_EN[k] || "";
    const ouvertures = k === "g" ? bande?.ouvG : bande?.ouvD;
    const parTranche = bande
      ? groupe(
          `D'après sa réussite (${this.pct(bilan.pct)})`,
          ouvertures.map(phrase => phrase.replace(/\{N\}/g, e).replace(/\{en\}/g, enT))
        )
      : "";
    if (k === "g") {
      const position = this.posG(e, i),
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
    const position = this.posDe(e, k, i),
      amorcesDisc = AMORCES_D[k] || {},
      discEn = DISC_EN[k] || "",
      pour = x => [...(amorcesDisc[x] || []), ...AMORCES_D.commun[x].map(phrase => phrase.replace("{en}", discEn))];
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
});

/* ---------- PROPOSITIONS : lire la grille d'un élève et en tirer un brouillon ---------- */
/** Les propositions d'appréciations : un brouillon d'après la grille de l'élève, avec ce sur quoi il s'appuie. `Propositions.proposer(e, k, i)` le fabrique. */
const Propositions = {
  /** Fabrique un nombre à partir d'un texte (même texte, même nombre) pour choisir toujours la même phrase. */
  graine(texte) {
    let x = 7;
    for (const lettre of texte) x = (x * 31 + lettre.charCodeAt(0)) >>> 0;
    return x;
  },
  pick(options, n) {
    return options[((n % options.length) + options.length) % options.length];
  },
  liste(elements) {
    return elements.length < 2 ? elements.join("") : elements.slice(0, -1).join(", ") + " et " + elements.at(-1);
  },
  /** Met la première lettre en minuscule, sauf pour un sigle (« EPS » reste « EPS »). */
  minus(texte) {
    const premierMot = texte.match(/^\S+/)?.[0] || "";
    return premierMot.length > 1 && premierMot === premierMot.toUpperCase()
      ? texte
      : texte.charAt(0).toLowerCase() + texte.slice(1);
  },
  /* « Lecture — Identifier les mots » → « lecture (identifier les mots) » */
  nomDom(dom) {
    const [domaine, precision] = dom.split(/\s+[—–-]\s+/);
    const principal = this.minus(domaine.trim());
    return precision ? `${principal} (${this.minus(precision.trim().replace(/\.$/, ""))})` : principal;
  },
  /* libellé d'une compétence, raccourci et entre guillemets */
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
  /* le domaine commence-t-il par un verbe (« coopérer et s'opposer », « lire à voix haute ») ? */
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
  /* « en lecture (…) », « dans les quatre opérations », « pour coopérer… », « pour « une compétence » » */
  enPhrase(element) {
    const n = element.nom;
    if (!element.dom) return `pour ${n}`;
    if (/^(les|le|la|l'|des|du)(\s|$)/i.test(n) || /^l'/i.test(n)) return `dans ${n}`;
    return this.verbe(n) ? `pour ${n}` : `en ${n}`;
  },
  /* liste de domaines : « en lecture (identifier les mots, comprendre un texte) et en écriture » */
  listeEn(elements) {
    const groupes = [];
    elements.forEach(element => {
      const parentheses = element.dom && element.nom.match(/^(.*?) \((.*)\)$/),
        groupe = parentheses && groupes.find(groupe => groupe.main === parentheses[1]);
      if (groupe) groupe.subs.push(parentheses[2]);
      else groupes.push(parentheses ? { main: parentheses[1], subs: [parentheses[2]] } : { element });
    });
    return this.liste(
      groupes.map(groupe =>
        groupe.main
          ? this.enPhrase({ dom: true, nom: `${groupe.main} (${groupe.subs.join(", ")})` })
          : this.enPhrase(groupe.element)
      )
    );
  },
  /* une phrase au hasard (stable), sans répéter le prénom */
  tpl(modeles, n, contexte, extra = {}) {
    let candidats = contexte.dit ? modeles.filter(modele => !modele.includes("{N}")) : modeles;
    if (!candidats.length) candidats = modeles;
    const modele = this.pick(candidats, n);
    if (modele.includes("{N}")) contexte.dit = true;
    return this.remplir(modele, { ...contexte, ...extra });
  },
  /** L'évolution de la réussite en points (« +12 points »), ou « stable » sous 3 points. */
  evolTxt(x) {
    const points = Math.round(x * 100);
    if (Math.abs(points) < 3) return "stable";
    return `${points > 0 ? "+" : ""}${points} points`;
  },
  /** Remplace dans une phrase modèle les repères {N}, {en}, {L} et {X} par leurs valeurs. */
  remplir(modele, contexte) {
    return modele
      .replace(/\{N\}/g, contexte.N || "")
      .replace(/\{en\}/g, contexte.en || "")
      .replace(/\{L\}/g, contexte.L || "")
      .replace(/\{X\}/g, contexte.X || "");
  },
  virgule: x => (Math.round(x * 10) / 10).toString().replace(".", ","),

  /* ce que dit la grille d'un élève dans une discipline, pour une période du livret */
  analyse(e, disc, i) {
    const resultats = Resultats,
      competences = resultats.compsLsu(disc, i),
      bilan = resultats.bilanDe(e, competences);
    if (!bilan) return null;
    const evaluees = competences
        .map(competence => ({ competence, valeur: resultats.val(competence.id, e) }))
        .filter(competence => competence.valeur && competence.valeur !== "Abs"),
      abs = competences.filter(competence => resultats.val(competence.id, e) === "Abs").length;
    const doms = new Map();
    evaluees.forEach(evaluee => {
      const k = evaluee.competence.dom?.trim() || "";
      if (!doms.has(k)) doms.set(k, []);
      doms.get(k).push(evaluee);
    });
    /** Un point du bilan : une compétence ou un domaine, sa moyenne et son niveau. @type {Array<{nom: string, moy: number, dom: boolean, n: number, niv?: string}>} */
    const items = [];
    const parDom = [...doms.keys()].filter(Boolean).length >= 2;
    const valeur = note => (resultats.reg().valeurs[note] ?? 0) / 100,
      moy = moyenne => moyenne.reduce((cumul, resultat) => cumul + valeur(resultat.valeur), 0) / moyenne.length;
    if (parDom)
      for (const [k, liste] of doms) {
        if (k && liste.length >= 2) items.push({ nom: this.nomDom(k), moy: moy(liste), dom: true, n: liste.length });
        else
          liste.forEach(resultat =>
            items.push({ nom: this.nomComp(resultat.competence.lib), moy: valeur(resultat.valeur), dom: false, n: 1 })
          );
      }
    else
      evaluees.forEach(evaluee =>
        items.push({ nom: this.nomComp(evaluee.competence.lib), moy: valeur(evaluee.valeur), dom: false, n: 1 })
      );
    items.forEach(item => (item.niv = resultats.niveau(item.moy)));
    /* points forts et points à consolider, relatifs au niveau de l'élève */
    const forts = items
      .filter(item => ["A", "D"].includes(item.niv) && (item.niv === "D" || item.moy >= bilan.pct + 0.08))
      .sort((premier, second) => second.moy - premier.moy || second.n - premier.n);
    const faibles = items
      .filter(item => ["NA", "PA"].includes(item.niv) && (item.niv === "NA" || item.moy <= bilan.pct - 0.08))
      .sort((premier, second) => premier.moy - second.moy || second.n - premier.n);
    /* une compétence non atteinte au sein d'un domaine réussi mérite d'être citée */
    if (parDom)
      evaluees
        .filter(
          evaluee =>
            evaluee.valeur === "NA" &&
            evaluee.competence.dom?.trim() &&
            doms.get(evaluee.competence.dom.trim()).length >= 2
        )
        .forEach(evaluee => {
          if (!faibles.some(faible => faible.nom === this.nomDom(evaluee.competence.dom.trim())))
            faibles.push({ nom: this.nomComp(evaluee.competence.lib), moy: valeur("NA"), niv: "NA", dom: false, n: 1 });
        });
    const precedent = i > 1 ? resultats.bilanDe(e, resultats.compsLsu(disc, i - 1)) : null;
    return {
      bilan,
      forts,
      faibles,
      evol: precedent ? bilan.pct - precedent.pct : null,
      abs,
      nEv: evaluees.length,
    };
  },
  /* ---------- appréciation d'une discipline ---------- */
  disc(e, k, i, n) {
    const resultats = Resultats,
      analyse = this.analyse(e, k, i);
    if (!analyse) return null;
    /* les phrases suivent le pourcentage de réussite (tranches de TRANCHES), pas seulement le positionnement */
    const man = resultats.appr(i, e)?.positionnements?.[k],
      position = analyse.bilan.pos,
      discEn = DISC_EN[k] || "",
      numeroTranche = tranche(analyse.bilan.pct),
      bande = TRANCHES[numeroTranche];
    let contexte;
    /** Écrit la phrase d'une liste de points : avec des noms de domaines ou avec des compétences, selon ce que
     *  contient la liste. */
    const phrase = (elements, avecEn, deuxPoints, x = 0) => {
      if (!elements.length) return "";
      if (elements.every(element => !element.dom))
        return this.tpl(deuxPoints, n + x, contexte, { L: this.liste(elements.map(element => element.nom)) });
      return this.tpl(avecEn, n + x, contexte, { L: this.listeEn(elements) });
    };
    const { fin, detail } = this.finEtDetailDiscipline(analyse, bande, k, position, n);
    /* un recul n'est signalé que s'il est net, ou si les acquis sont fragiles */
    const evol = this.phraseEvolution(analyse.evol, numeroTranche, n, SEUILS_EVOLUTION_DISCIPLINE);
    let nombreForts = 2,
      nombreFaibles = 2,
      texte = "";
    for (const etape of [0, 1, 2, 3]) {
      if (etape === 2) {
        nombreForts = 1;
        nombreFaibles = 1;
      }
      contexte = { N: e, en: discEn, dit: false };
      const parts = [
        this.tpl(bande.ouvD, n, contexte),
        detail,
        phrase(analyse.forts.slice(0, nombreForts), PROPOS.fortsEn, PROPOS.fortsComp, 1),
        phrase(analyse.faibles.slice(0, nombreFaibles), PROPOS.faiblesEn, PROPOS.faiblesComp, 2),
        etape < 1 ? evol : "",
        etape < 3 ? fin : "",
      ];
      texte = parts.filter(Boolean).join(" ");
      if (texte.length <= LSU_LIM.discipline) break;
    }
    return { texte: texte.slice(0, LSU_LIM.discipline), raisons: this.raisonsDiscipline(analyse, bande, man, i) };
  },
  /** La phrase de fin d'une appréciation de discipline (conseil), et la phrase de détail quand il n'y a ni point fort
   *  ni point à consolider à citer. */
  finEtDetailDiscipline(analyse, bande, k, position, n) {
    const fin = bande.finD
      ? this.pick(bande.finD, n)
      : this.pick(AMORCES_D[k]?.conseils || AMORCES_D.commun.conseils, n + 3);
    const detail =
      !analyse.forts.length && !analyse.faibles.length ? this.pick(AMORCES_D[k]?.[position] || [], n + 1) || "" : "";
    return { fin, detail };
  },
  /** Ce sur quoi s'appuie la proposition d'une discipline : réussite, positionnement, points forts, à consolider,
   *  évolution et absences. */
  raisonsDiscipline(analyse, bande, man, i) {
    const resultats = Resultats,
      position = analyse.bilan.pos,
      pluriel = analyse.bilan.n > 1 ? "s" : "",
      choisi = man && man !== analyse.bilan.pos ? ` (livret : ${resultats.sig(man)}, choisi)` : "";
    return [
      `${analyse.bilan.n} évaluation${pluriel} · réussite ${resultats.pct(analyse.bilan.pct)} (tranche ${bande.nom}) · positionnement ${resultats.sig(position)}${choisi}`,
      analyse.forts.length &&
        `Points forts : ${analyse.forts
          .slice(0, 3)
          .map(fort => fort.nom)
          .join(" ; ")}`,
      analyse.faibles.length &&
        `À consolider : ${analyse.faibles
          .slice(0, 3)
          .map(faible => faible.nom)
          .join(" ; ")}`,
      analyse.evol != null && `Depuis ${resultats.perNom(i - 1)} : ${this.evolTxt(analyse.evol)} (réussite)`,
      analyse.abs && `Absences aux évaluations : ${analyse.abs}`,
    ].filter(Boolean);
  },
  /** La phrase sur l'évolution depuis la période d'avant : une montée nette, ou un recul net (signalé plus tôt quand
   *  les acquis sont fragiles, tranches 1 à 3) ; rien sinon.
   *  @param {number|null} evol l'écart de réussite avec la période d'avant (null : pas de période d'avant)
   *  @param {{monte: number, reculFragile: number, recul: number}} seuils les écarts qui comptent */
  phraseEvolution(evol, numeroTranche, n, seuils) {
    if (evol == null) return "";
    if (evol >= seuils.monte) return this.pick(PROPOS.monte, n);
    if (evol <= (numeroTranche <= 3 ? seuils.reculFragile : seuils.recul)) return this.pick(PROPOS.baisse, n);
    return "";
  },
  /** La plus belle réussite (top) et le point le plus urgent (bas), au niveau des domaines ou des compétences. */
  pointsExtremes(analyses) {
    const resultats = Resultats;
    const top = analyses
      .flatMap(analyse =>
        analyse.detail.forts
          .filter(
            force => force.niv === "D" || (!resultats.reg().avecD && force.moy >= resultats.reg().valeurs.A / 100)
          )
          .map(force => ({ ...force, en: DISC_EN[analyse.x.k] }))
      )
      .sort((premier, second) => second.moy - premier.moy || second.n - premier.n)[0];
    const bas = analyses
      .flatMap(analyse =>
        analyse.detail.faibles
          .filter(faible => faible.niv === "NA")
          .map(faible => ({ ...faible, en: DISC_EN[analyse.x.k] }))
      )
      .sort((premier, second) => premier.moy - second.moy || second.n - premier.n)[0];
    return { top, bas };
  },
  /** Le point le plus urgent dans une phrase : un domaine se nomme seul, une compétence avec sa discipline. */
  pointUrgent(bas) {
    return bas.dom ? bas.nom : `${bas.nom} ${bas.en}`;
  },
  /** Les disciplines nettement au-dessus (3 au plus) ou au-dessous (2 au plus) de la réussite d'ensemble.
   *  @param {object[]} analyses l'analyse de chaque discipline (detail.bilan.pct : sa réussite)
   *  @param {number} ensemble la réussite de l'élève toutes disciplines confondues (0 à 1) */
  disciplinesMarquantes(analyses, ensemble) {
    const reussite = analyse => analyse.detail.bilan.pct;
    const forts = analyses
      .filter(
        analyse => reussite(analyse) >= 0.65 && (reussite(analyse) >= 0.9 || reussite(analyse) >= ensemble + 0.05)
      )
      .sort((premier, second) => second.detail.bilan.pct - premier.detail.bilan.pct)
      .slice(0, 3);
    const faibles = analyses
      .filter(analyse => reussite(analyse) < 0.65 && (reussite(analyse) < 0.35 || reussite(analyse) <= ensemble - 0.05))
      .sort((premier, second) => premier.detail.bilan.pct - second.detail.bilan.pct)
      .slice(0, 2);
    return { forts, faibles };
  },
  /* ---------- appréciation générale ---------- */
  gen(e, i, n) {
    const resultats = Resultats,
      discs = resultats.discsLsu(i),
      analyses = discs
        .map(discipline => ({ x: discipline, detail: this.analyse(e, discipline.k, i) }))
        .filter(discipline => discipline.detail);
    if (!analyses.length) return null;
    const bilan = resultats.bilanDe(
        e,
        discs.flatMap(discipline => resultats.compsLsu(discipline.k, i))
      ),
      position = bilan.pos,
      numeroTranche = tranche(bilan.pct),
      bande = TRANCHES[numeroTranche],
      contexte = { N: e, dit: false };
    /* disciplines nettement au-dessus ou au-dessous de la réussite d'ensemble */
    const { forts, faibles } = this.disciplinesMarquantes(analyses, bilan.pct);
    const enDisciplines = liste => this.liste(liste.map(entree => DISC_EN[entree.x.k]));
    const { top, bas } = this.pointsExtremes(analyses);
    const prev =
        i > 1
          ? resultats.bilanDe(
              e,
              discs.flatMap(discipline => resultats.compsLsu(discipline.k, i - 1))
            )
          : null,
      evol = prev ? bilan.pct - prev.pct : null;
    const abs = analyses.reduce((cumul, analyse) => cumul + analyse.detail.abs, 0),
      nEv = analyses.reduce((cumul, analyse) => cumul + analyse.detail.nEv, 0);
    const acc = (resultats.lsu().eleves[e]?.acc || []).filter(code => ["PAP", "PPRE", "RASED", "UPE2A"].includes(code));
    const parts = [
      this.tpl(bande.ouvG, n, contexte),
      forts.length ? this.tpl(PROPOS.fortsG, n + 1, contexte, { L: enDisciplines(forts) }) : "",
      top ? this.tpl(PROPOS.pointeG, n, contexte, { X: this.enPhrase(top) }) : "",
      faibles.length ? this.tpl(PROPOS.faiblesG, n + 2, contexte, { L: enDisciplines(faibles) }) : "",
      bas ? this.tpl(PROPOS.prioriteG, n, contexte, { X: this.pointUrgent(bas) }) : "",
      this.phraseEvolution(evol, numeroTranche, n, { monte: 0.12, reculFragile: -0.12, recul: -0.22 }),
      abs && abs >= (abs + nEv) * 0.3 ? PROPOS.absG[0] : "",
      acc.length ? this.remplir(this.pick(PROPOS.accG, n), { L: acc.join(", ") }) : "",
      this.pick(bande.finG, n + 1),
    ];
    const raisons = this.raisonsGenerale({ bilan, bande, position, analyses, top, bas, evol, abs, acc }, i);
    return { texte: parts.filter(Boolean).join(" ").slice(0, LSU_LIM.generale), raisons };
  },
  /** Ce sur quoi s'appuie la proposition d'appréciation générale : ensemble, chaque discipline, plus belle réussite,
   *  point urgent, évolution, absences et accompagnement. */
  raisonsGenerale({ bilan, bande, position, analyses, top, bas, evol, abs, acc }, i) {
    const resultats = Resultats,
      reussite = analyse => analyse.detail.bilan.pct;
    return [
      `Ensemble : ${bilan.n} évaluations · réussite ${resultats.pct(bilan.pct)} (tranche ${bande.nom}) · positionnement ${resultats.sig(position)}`,
      `Par discipline : ${analyses.map(analyse => `${analyse.x.n} ${resultats.pct(reussite(analyse))}`).join(" · ")}`,
      top && `Plus belle réussite : ${top.nom} (${top.en})`,
      bas && `Le plus urgent : ${bas.nom} (${bas.en})`,
      evol != null && `Depuis ${resultats.perNom(i - 1)} : ${this.evolTxt(evol)} (réussite)`,
      abs && `Absences aux évaluations : ${abs}`,
      acc.length && `Accompagnement : ${acc.join(", ")}`,
      "À compléter avec vos observations : attitude, participation, autonomie (amorces).",
    ].filter(Boolean);
  },
  proposer(e, k, i, essai = 0) {
    const n = this.graine(e + "|" + k + "|" + i) + essai;
    return k === "g" ? this.gen(e, i, n) : this.disc(e, k, i, n);
  },
};

export { TRANCHES, tranche, Propositions };
