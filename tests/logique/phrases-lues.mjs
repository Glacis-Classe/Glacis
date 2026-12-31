/* Les brouillons d'appréciations, LUS : pour un niveau, chaque attendu seul, chaque mélange de résultats et chaque formulation. Le
   lecteur découpe la phrase entière (ouverture, points cités, évolution, conseil) et doit en reconnaitre chaque morceau : un nom
   de compétence qui n'a pas été évaluée, une compétence à ne jamais citer, un texte coupé ou un repère oublié ne passent pas.
   Le lecteur retrouve lui-même les noms permis et les conseils permis, d'après les textes et la grille ; il n'appelle aucune des
   fonctions qui choisissent les phrases.
   Employé par les essais resultats-phrases*.test.js : un fichier par niveau, pour qu'ils se lancent en même temps et
   finissent largement avant la limite de dix secondes, même quand d'autres scénarios tournent à côté. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { PROG_TOUT } from "../../src/resultats/programmes-niveaux.js";
import { CONSEILS_NEUTRES, DISC_EN, DISC_EN_MATERNELLE, PROPOS } from "../../src/resultats/propositions-amorces.js";
import { NOMS_DES_ATTENDUS, NOMS_DES_DOMAINES } from "../../src/resultats/propositions-noms.js";
import { THEMES_DES_AUTRES_DISCIPLINES } from "../../src/resultats/propositions-themes-autres.js";
import { THEMES_CE } from "../../src/resultats/propositions-themes-ce.js";
import { THEMES_CM } from "../../src/resultats/propositions-themes-cm.js";
import { THEMES_CP_FRANCAIS } from "../../src/resultats/propositions-themes-cp-francais.js";
import { THEMES_CP_MATHS } from "../../src/resultats/propositions-themes-cp-maths.js";
import { THEMES_DE_LA_MATERNELLE } from "../../src/resultats/propositions-themes-maternelle.js";
import { LSU_LIM, RES_MODELES, Resultats } from "../../src/resultats/resultats.js";
import { Propositions, TRANCHES } from "../../src/resultats/propositions.js";
import "../../src/resultats/appreciations.js";
import "../../src/resultats/resultats-competence.js";
import "../../src/resultats/resultats-notation.js";
import "../../src/resultats/propositions-analyse.js";
import "../../src/resultats/propositions-menu.js";

const CODES = ["NA", "PA", "A", "D"];
const [LSU, ACQUIS] = RES_MODELES;
/** Ce qu'un code dit d'une compétence : acquise, ou encore fragile. */
const estAcquis = code => ["A", "D"].includes(code),
  estFragile = code => ["NA", "PA"].includes(code);
const TOUS_LES_THEMES = [
  ...THEMES_DE_LA_MATERNELLE,
  ...THEMES_CP_FRANCAIS,
  ...THEMES_CP_MATHS,
  ...THEMES_CE,
  ...THEMES_CM,
  ...THEMES_DES_AUTRES_DISCIPLINES,
];
/** Les attendus qui ne se citent jamais, écrits ici à part du code. Au CP : confiance en soi, respect des adultes, autonomie,
 *  intégrité, hygiène, intimité, bibliothèque. Ailleurs : l'hygiène (PS, MS), les lieux de lecture (CE2), la puberté et la
 *  reproduction (CM). */
const JAMAIS_CITES = [
  ...["em-3", "em-5", "em-6", "em-10", "em-11", "em-12", "fr-dl5"],
  ...["ps-qm18", "ms-qm18", "ce2-fr16", "cm1-sc16", "cm2-sc11"],
];
/** La seule discipline sans brouillon : l'éducation à la vie affective et relationnelle. */
const SANS_BROUILLON = "evar";
/** Ce qui n'est pas noté dans la grille : l'attitude, l'effort ou une aide apportée. */
const JAMAIS_EVALUE = /motivation|sérieu[xs]|efforts? fourni|participation|attitude|accompagnement|aide personnalisée/i;
/** Des mots du CP (ou de la maternelle) qui n'ont pas leur place dans une phrase écrite pour un niveau plus haut. */
const MOTS_DU_CP = /syllabe|les sons|suite des nombres|petits mots|petites phrases|comptine|dénombr/i;

/* ---------- la classe et la grille d'Alice ---------- */
/** Remplace la grille en mémoire : compétences, codes d'Alice et modèle de notation. */
const poserLaGrille = (competences, codes, modele = LSU) => {
  Store.memoire.resultats = {
    competences,
    evals: Object.fromEntries(codes.map((code, rang) => [competences[rang].id, code ? { Alice: { code } } : {}])),
    note: 0,
    niveaux: null,
    appr: {},
    lsu: {},
    reglages: { valeurs: modele.valeurs, seuils: modele.seuils, avecD: modele.avecD },
  };
};
/** Prépare la classe d'Alice : une classe d'un seul niveau. */
const poserLaClasse = niveau => {
  Store.memoire.eleves = { liste: ["Alice"], niveaux: niveau ? [niveau] : undefined };
  Store.memoire.cal = structuredClone(CAL_DEFAUT);
};
/** Un attendu du programme devenu compétence de la classe, comme par « + Depuis le programme » : sans sa parenthèse finale. */
const enCompetence = attendu => ({
  id: attendu.id,
  disc: attendu.discipline,
  dom: attendu.dom,
  lib: Resultats.court(attendu.titre),
  prog: attendu.id,
  per: [1],
});
/** Toutes les compétences d'une discipline à un niveau. */
const competencesDe = (niveau, discipline) =>
  PROG_TOUT.filter(attendu => attendu.n === niveau && attendu.discipline === discipline).map(enCompetence);
/** Les compétences d'une discipline à un niveau, rangées par domaine (deux au plus par domaine). */
const domainesDe = (niveau, discipline) => {
  const domaines = new Map();
  for (const competence of competencesDe(niveau, discipline)) {
    if (!domaines.has(competence.dom)) domaines.set(competence.dom, []);
    if (domaines.get(competence.dom).length < 2) domaines.get(competence.dom).push(competence);
  }
  return [...domaines.values()];
};
const DISCIPLINES = [...new Set(PROG_TOUT.map(attendu => attendu.discipline))];

/* ---------- ce qu'un brouillon a le droit de dire ---------- */
/** Le texte avec des espaces ordinaires, pour le comparer aux phrases modèles. */
const sansInsecables = texte => texte.replaceAll("\u00a0", " ");
const minuscule = texte => texte.charAt(0).toLowerCase() + texte.slice(1);
const TITRES = new Map(PROG_TOUT.map(({ id, titre }) => [id, titre]));
/** Le nom qu'une compétence doit porter : le nom simple de son attendu, sinon son libellé, entier, entre guillemets. */
const nomAttendu = ({ prog, lib }) => {
  const officiel = TITRES.has(prog) && [TITRES.get(prog), Resultats.court(TITRES.get(prog))].includes(lib);
  if (officiel && NOMS_DES_ATTENDUS[prog]) return NOMS_DES_ATTENDUS[prog];
  const entier = lib.replace(/\.$/, "").replaceAll("« ", "“").replaceAll(" »", "”");
  return `« ${/^[A-ZÀ-Ý]{2}/.test(entier) ? entier : minuscule(entier)} »`;
};
/** Le nom qu'un domaine doit porter : son nom simple, sinon son intitulé. */
const nomDeDomaine = dom => {
  const [principal, precision] = dom.split(/\s+[—–-]\s+/);
  return NOMS_DES_DOMAINES[dom] || minuscule(principal) + (precision ? ` (${minuscule(precision)})` : "");
};
/** Les noms permis, et derrière chacun les évaluations dont il parle : { nom → [{ prog, code }] }. */
const nomsPermis = evaluees => {
  const noms = new Map(),
    ranger = (nom, evaluee) => noms.set(nom, [...(noms.get(nom) || []), evaluee]);
  const citables = evaluees.filter(({ prog }) => !JAMAIS_CITES.includes(prog));
  for (const evaluee of citables) {
    ranger(nomAttendu(evaluee), evaluee);
    // un domaine ne se nomme que si deux de ses compétences au moins sont évaluées ; en enseignement moral et civique, jamais
    if (evaluee.disc !== "emc" && evaluee.dom && citables.filter(({ dom }) => dom === evaluee.dom).length > 1)
      ranger(nomDeDomaine(evaluee.dom), evaluee);
  }
  return noms;
};
/** Les conseils liés à chaque attendu : { identifiant → phrases }. */
const CONSEILS_DE = new Map();
for (const { notions, conseils } of TOUS_LES_THEMES)
  for (const { phrase, sur, aussi = [] } of conseils)
    for (const attendu of [...sur.flatMap(notion => notions[notion]), ...aussi])
      CONSEILS_DE.set(attendu, [...(CONSEILS_DE.get(attendu) || []), phrase]);
/** Les conseils permis d'après les points cités : ceux du premier point fragile qui en a, sinon les conseils neutres. */
const conseilsPermis = (cites, noms) => {
  for (const nom of cites) {
    const fragiles = noms.get(nom).filter(({ code }) => estFragile(code)),
      conseils = fragiles.flatMap(({ prog }) => CONSEILS_DE.get(prog) || []);
    if (conseils.length) return conseils;
  }
  return CONSEILS_NEUTRES;
};

/* ---------- lire un brouillon ---------- */
/** Un lecteur : il avance dans le texte, morceau reconnu après morceau reconnu. */
class Lecteur {
  constructor(texte) {
    this.reste = sansInsecables(texte);
  }
  /** Avance d'un des morceaux donnés, le plus long d'abord ; rend ce morceau, ou « undefined » si aucun n'est là. */
  avancer(morceaux) {
    let trouve;
    for (const mot of morceaux) if (mot.length > (trouve ?? "").length && this.reste.startsWith(mot)) trouve = mot;
    if (trouve !== undefined) this.reste = this.reste.slice(trouve.length);
    return trouve;
  }
  /** Une des phrases modèles, repères remplacés ; rend la phrase lue. */
  phrase(modeles, reperes = {}) {
    const lue = this.avancer(modeles.map(modele => Propositions.remplir(modele, reperes)));
    if (lue !== undefined) this.avancer([" "]);
    return lue;
  }
  /** Une phrase à liste (« Points forts : a ; b. ») : les noms cités, « null » si un nom n'est pas permis, « [] » si la phrase
   *  n'est pas là. */
  liste(modeles, noms) {
    if (!this.avancer(modeles.map(modele => modele.split("{L}")[0]))) return [];
    const cites = [];
    do {
      const nom = this.avancer(noms.keys());
      if (nom === undefined) return null;
      cites.push(nom);
    } while (this.avancer([" ; "]));
    if (!this.avancer(["."])) return null;
    this.avancer([" "]);
    return cites;
  }
}
/** Une discipline dans une phrase (« en français »), au niveau de la classe. */
const enDiscipline = (discipline, niveau) => {
  if (discipline === "anglais") return "en anglais";
  return (/S$/.test(niveau) && DISC_EN_MATERNELLE[discipline]) || DISC_EN[discipline];
};
/** Ce qui cloche dans la mise en forme d'un texte : longueur, repère oublié, fin de phrase, espaces, prénom répété. */
const defautsDeForme = (texte, place) => {
  const defauts = [];
  if (texte.length > place) defauts.push(`${texte.length} caractères`);
  if (/[{}]|undefined|null/.test(texte)) defauts.push("repère oublié");
  if (!/[.!]$/.test(texte)) defauts.push("phrase coupée");
  if (/ [;:?!»]|« /.test(texte)) defauts.push("espace ordinaire devant une ponctuation double");
  if (/\s{2}|\s[,.]/.test(texte)) defauts.push("espaces en trop");
  if ((texte.match(/Alice/g) || []).length > 1) defauts.push("prénom répété");
  return defauts;
};
/** Ce qu'une phrase d'ensemble affirme et que le positionnement ou les codes démentent. */
const defautsDeLEnsemble = (ensemble, position, codes) => {
  const defauts = [];
  if (/dépass|au-delà|excellent/i.test(ensemble) && position !== "D") defauts.push(`« dépassé » pour ${position}`);
  if (/difficultés|fragiles|à reprendre/i.test(ensemble) && estAcquis(position))
    defauts.push(`« difficultés » pour ${position}`);
  if (
    /(objectifs|notions)(?![^.;]*pas encore)[^.;]*(atteints|acquises)|bien maitrisé/i.test(ensemble) &&
    !codes.some(estAcquis)
  )
    defauts.push("« acquis » quand rien ne l'est");
  if (
    /évalués?( \S+)* (est|sont) (acquis|bien maitrisé|atteints|dépassés)(?! dans)/i.test(ensemble) &&
    codes.some(estFragile)
  )
    defauts.push("« tout est acquis » quand un point reste fragile");
  if (/(plusieurs|certaines|quelques|la plupart des|beaucoup de) (notions|points)/i.test(ensemble) && codes.length < 3)
    defauts.push(`« plusieurs notions » pour ${codes.length} évaluation(s)`);
  if (JAMAIS_EVALUE.test(ensemble))
    defauts.push(`« ${ensemble.match(JAMAIS_EVALUE)[0]} » : rien dans la grille ne le dit`);
  return defauts;
};
/** Les points cités que la grille dément, cités deux fois, ou oubliés. `noms` : les noms permis (nomsPermis). */
const defautsDesPoints = ({ evalues, forts, faibles }, noms) => {
  const defauts = [],
    cites = [...evalues, ...forts, ...faibles],
    aUnCode = (nom, ditVrai) => noms.get(nom).some(({ code }) => ditVrai(code));
  if (!forts.every(nom => aUnCode(nom, estAcquis))) defauts.push("un point fort que rien ne dit acquis");
  if (!faibles.every(nom => aUnCode(nom, estFragile))) defauts.push("un point à revoir que rien ne dit fragile");
  if (new Set(cites).size < cites.length) defauts.push("un point cité deux fois");
  if (noms.size && !cites.length) defauts.push("rien n'est cité");
  return defauts;
};
/** Un conseil se donne tant que les objectifs ne sont pas atteints, et seulement alors ; au CE et au CM, pas celui du CP. */
const defautsDuConseil = (conseil, niveau, position) => {
  const defauts = [];
  if (Boolean(conseil) !== estFragile(position)) defauts.push(`conseil « ${conseil} », pour ${position}`);
  if (/^C[EM]/.test(niveau) && MOTS_DU_CP.test(conseil)) defauts.push(`conseil du CP au ${niveau}`);
  return defauts;
};
/** Tous les défauts du brouillon d'une discipline. `situation` : niveau, discipline, évaluations ({ …compétence, code }) et
 *  positionnement. */
const defautsDUneDiscipline = (texte, { niveau, discipline, evaluees, position }) => {
  const lecteur = new Lecteur(texte),
    noms = nomsPermis(evaluees),
    reperes = { N: "Alice", en: enDiscipline(discipline, niveau) };
  // lire dans l'ordre : ouverture, points cités, conseil ; il ne doit rien rester
  const ouverture = lecteur.phrase(
    TRANCHES.flatMap(({ ouvD }) => ouvD),
    reperes
  );
  if (!ouverture) return ["ouverture inconnue"];
  const evalues = lecteur.liste([...PROPOS.evaluesEntreAutres, ...PROPOS.evalueUnique, ...PROPOS.evalues], noms),
    forts = lecteur.liste([...PROPOS.fortUnique, ...PROPOS.forts], noms),
    faibles = lecteur.liste([...PROPOS.faibleUnique, ...PROPOS.faibles], noms);
  if (!evalues || !forts || !faibles) return [`nom qui ne devrait pas être cité : ${lecteur.reste}`];
  const conseil = lecteur.phrase(conseilsPermis(faibles.length ? faibles : evalues, noms), reperes),
    defauts = lecteur.reste ? [`morceau inconnu : ${lecteur.reste}`] : [];
  const codes = evaluees.map(({ code }) => code);
  return [
    ...defauts,
    ...defautsDesPoints({ evalues, forts, faibles }, noms),
    ...defautsDuConseil(conseil || "", niveau, position),
    ...defautsDeLEnsemble(ouverture, position, codes),
  ];
};
/** Tous les défauts d'une appréciation générale, quand une seule discipline est évaluée. */
const defautsDeLaGenerale = (texte, { niveau, discipline, evaluees, position }) => {
  const lecteur = new Lecteur(texte),
    dansUnePhrase = enDiscipline(discipline, niveau),
    langue = discipline === "anglais" ? ` (${dansUnePhrase})` : "",
    noms = new Map([...nomsPermis(evaluees)].map(([nom, derriere]) => [nom + langue, derriere]));
  const phrases = champ => TRANCHES.flatMap(tranche => tranche[champ]),
    enListe = modeles => modeles.map(modele => modele.replace("{X}", "{L}"));
  // lire dans l'ordre : ouverture, discipline réussie, belle réussite, discipline fragile, point à revoir, conclusion
  const ouverture = lecteur.phrase(phrases("ouvG"), { N: "Alice" });
  if (!ouverture) return ["ouverture inconnue"];
  const reussie = lecteur.phrase(PROPOS.fortsG, { N: "Alice", L: dansUnePhrase }),
    forts = lecteur.liste(enListe(PROPOS.pointeG), noms),
    fragile = lecteur.phrase(PROPOS.faiblesG, { L: dansUnePhrase }),
    faibles = lecteur.liste(enListe(PROPOS.prioriteG), noms);
  if (!forts || !faibles) return [`nom qui ne devrait pas être cité : ${lecteur.reste}`];
  if (!lecteur.phrase(phrases("finG")) || lecteur.reste) return [`morceau inconnu : ${lecteur.reste}`];
  const defauts = defautsDesPoints({ evalues: [], forts, faibles }, forts.length + faibles.length ? noms : new Map());
  if ((reussie && !estAcquis(position)) || (fragile && !estFragile(position)))
    defauts.push(`« ${reussie || fragile} », pour ${position}`);
  const codes = evaluees.map(({ code }) => code);
  return [...defauts, ...defautsDeLEnsemble(ouverture, position, codes)];
};

/** Les formulations d'un brouillon se répètent au bout de douze essais : les listes de phrases en ont une à quatre. */
const TOUTES_LES_FORMULATIONS = 12;
/** Le rang de la prochaine formulation lue : d'une grille à l'autre, les essais ne sont pas les mêmes. */
let prochaine = 0;
/** Pose une grille pour une discipline, lit des formulations de ses brouillons (et de la générale) et range les défauts dans
 *  `ennuis`. Rend le nombre de brouillons lus. */
const lireUneGrille = (
  { niveau, discipline, competences, codes, modele = LSU, formulations = TOUTES_LES_FORMULATIONS },
  ennuis
) => {
  poserLaGrille(competences, codes, modele);
  const evaluees = competences.map((competence, rang) => ({ ...competence, code: codes[rang] })),
    situation = { niveau, discipline, evaluees, position: Resultats.positionnementRetenu("Alice", discipline, 1) };
  const depart = prochaine;
  prochaine += formulations;
  let lues = 0;
  for (const rubrique of [discipline, "g"])
    for (let essai = depart; essai < depart + formulations; essai++) {
      const { texte } = Propositions.proposer("Alice", rubrique, 1, essai),
        place = rubrique === "g" ? LSU_LIM.generale : LSU_LIM.discipline,
        lire = rubrique === "g" ? defautsDeLaGenerale : defautsDUneDiscipline;
      lues++;
      for (const defaut of [...defautsDeForme(texte, place), ...lire(texte, situation)])
        if (ennuis.length < 400) ennuis.push(`${niveau}, ${rubrique}, ${codes} : ${defaut} — ${texte}`);
    }
  return lues;
};
/** Une discipline à un niveau : chaque attendu seul ; puis chaque domaine, seul et avec le suivant, avec chaque mélange de deux
 *  codes. */
const lireUneDiscipline = (niveau, discipline, ennuis) => {
  const domaines = domainesDe(niveau, discipline);
  let lues = 0;
  for (const competence of competencesDe(niveau, discipline))
    for (const code of CODES)
      lues += lireUneGrille({ niveau, discipline, competences: [competence], codes: [code] }, ennuis);
  domaines.forEach((domaine, rang) => {
    prochaine++; // un mélange de codes ne tombe pas toujours sur la même formulation
    const melange = [...domaine, ...domaines[(rang + 1) % domaines.length]].filter(
      (competence, place, toutes) => toutes.indexOf(competence) === place
    );
    for (const competences of [domaine, melange])
      for (const premier of CODES)
        for (const second of CODES) {
          const codes = competences.map((_, place) => (place < competences.length / 2 ? premier : second));
          for (const modele of competences === melange ? [LSU, ACQUIS] : [LSU])
            lues += lireUneGrille({ niveau, discipline, competences, codes, modele, formulations: 1 }, ennuis);
        }
  });
  return lues;
};

/** Lit tous les brouillons d'un niveau. @param {string} niveau */
function lireLeNiveau(niveau) {
  bloc(`appréciations de ${niveau} : chaque phrase lue en entier, rien que ce qui a été évalué`, () => {
    const ennuis = [];
    let lues = 0;
    poserLaClasse(niveau);
    for (const discipline of DISCIPLINES)
      if (discipline !== SANS_BROUILLON && domainesDe(niveau, discipline).length)
        lues += lireUneDiscipline(niveau, discipline, ennuis);
    egal([...new Set(ennuis)].slice(0, 6), [], `${ennuis.length} défaut(s) sur ${lues} brouillons`);
    vrai(lues > 10000, `${lues} brouillons lus seulement`);
  });
}

export {
  ACQUIS,
  CODES,
  competencesDe,
  CONSEILS_DE,
  defautsDeLEnsemble,
  DISCIPLINES,
  domainesDe,
  JAMAIS_CITES,
  JAMAIS_EVALUE,
  lireLeNiveau,
  lireUneGrille,
  LSU,
  MOTS_DU_CP,
  poserLaClasse,
  poserLaGrille,
  SANS_BROUILLON,
  sansInsecables,
  TOUS_LES_THEMES,
};
