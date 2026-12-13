/* Maquette du syllabaire (3 décembre 2026) : les graphèmes, les règles de lecture et la progression.
   Ce qu'il montre : quels graphèmes peuvent ouvrir une syllabe (attaques), la porter (voyelles) ou la fermer (finales),
     et quelles rencontres ne se lisent pas comme on les a apprises (« ci », « ge », « el », « onr ») : le tirage au
     hasard les évite, le classeur les signale.
   Données : aucune lue ni écrite ; les graphèmes cochés au départ sont ceux d'une classe de CP au 3 décembre.
   Pourquoi ainsi : un syllabaire de classe ne doit jamais faire lire une syllabe que les élèves ne savent pas encore
     décoder ; les règles sont donc écrites ici, à côté des listes, et pas cachées dans l'interface.
   Où il ira : un module de données `lecture/syllabaire-donnees.js`, lu par le mode Syllabaire du tableau Lecture. */

/** Les graphèmes qui ouvrent une syllabe (une consonne ou un digramme qui se lit comme une consonne). */
const ATTAQUES = [
  "l",
  "r",
  "f",
  "j",
  "v",
  "ch",
  "p",
  "t",
  "b",
  "d",
  "m",
  "n",
  "gn",
  "z",
  "s",
  "c",
  "k",
  "qu",
  "g",
  "gu",
  "ph",
  "h",
];

/** Les groupes de deux consonnes (« fr », « pl »…) : proposés quand les deux lettres sont cochées et les groupes aussi. */
const GROUPES = ["fr", "fl", "pr", "pl", "tr", "br", "bl", "dr", "cr", "cl", "gr", "gl", "vr"];

/** Les graphèmes qui portent le son de la syllabe : voyelles et graphèmes de voyelle (« ou », « an », « eau »…). */
const VOYELLES = [
  "a",
  "é",
  "i",
  "o",
  "u",
  "e",
  "y",
  "è",
  "ê",
  "ou",
  "eu",
  "oi",
  "on",
  "an",
  "en",
  "in",
  "un",
  "ui",
  "oin",
  "ai",
  "ei",
  "au",
  "eau",
  "œu",
  "ien",
  "ain",
];

/** Les consonnes qui ferment une syllabe et s'entendent (« al », « sac », « bol ») ; « t », « d » ou « x » restent
 *  souvent muets en fin de mot : ils ne sont pas proposés. */
const FINALES = ["l", "r", "f", "s", "c", "p", "b"];

/** Les consonnes qu'on peut faire durer (« fffa ») : l'aide pour fusionner, à proposer d'abord aux élèves fragiles. */
const SONS_LONGS = ["l", "r", "f", "j", "v", "ch", "m", "n", "z", "s"];

/** Les syllabes que le tirage ne propose jamais (mots grossiers ou moqueurs) ; la liste pourra se compléter. */
const SYLLABES_A_EVITER = ["cu", "cul", "con", "pet", "caca", "pipi", "zizi", "cucu"];

/** Les graphèmes cochés au départ de la maquette : ceux qu'une classe de CP sait lire au 3 décembre 2026. */
const COCHES_DE_LA_CLASSE = [
  "a",
  "i",
  "y",
  "o",
  "u",
  "e",
  "é",
  "è",
  "l",
  "f",
  "ch",
  "s",
  "m",
  "r",
  "n",
  "v",
  "j",
  "z",
  "p",
  "t",
  "c",
  "b",
  "d",
  "g",
];

/** L'ordre du guide « Pour enseigner la lecture et l'écriture au CP » (Éduscol, 2019) : le choix « Cocher jusqu'à… »
 *  coche d'un coup tout ce qui vient avant l'étape choisie. Une classe qui suit une autre méthode coche à la main. */
const PROGRESSION_EDUSCOL = [
  { titre: "a", graphemes: ["a"] },
  { titre: "é", graphemes: ["é"] },
  { titre: "i, y", graphemes: ["i", "y"] },
  { titre: "o", graphemes: ["o"] },
  { titre: "u", graphemes: ["u"] },
  { titre: "l", graphemes: ["l"] },
  { titre: "r", graphemes: ["r"] },
  { titre: "f", graphemes: ["f"] },
  { titre: "j", graphemes: ["j"] },
  { titre: "ou", graphemes: ["ou"] },
  { titre: "e", graphemes: ["e"] },
  { titre: "eu", graphemes: ["eu"] },
  { titre: "fr, fl… (groupes)", graphemes: ["groupes"] },
  { titre: "v", graphemes: ["v"] },
  { titre: "ch", graphemes: ["ch"] },
  { titre: "p", graphemes: ["p"] },
  { titre: "t", graphemes: ["t"] },
  { titre: "b", graphemes: ["b"] },
  { titre: "d", graphemes: ["d"] },
  { titre: "m", graphemes: ["m"] },
  { titre: "n", graphemes: ["n"] },
  { titre: "gn", graphemes: ["gn"] },
  { titre: "z", graphemes: ["z"] },
  { titre: "s", graphemes: ["s"] },
  { titre: "c, k, qu", graphemes: ["c", "k", "qu"] },
  { titre: "g, gu", graphemes: ["g", "gu"] },
  { titre: "un", graphemes: ["un"] },
  { titre: "an, en", graphemes: ["an", "en"] },
  { titre: "on", graphemes: ["on"] },
  { titre: "in", graphemes: ["in"] },
  { titre: "oi", graphemes: ["oi"] },
  { titre: "oin", graphemes: ["oin"] },
  { titre: "ui", graphemes: ["ui"] },
  { titre: "œu", graphemes: ["œu"] },
  { titre: "è, ê", graphemes: ["è", "ê"] },
  { titre: "e + consonne (el, er…)", graphemes: ["e-ferme"] },
  { titre: "ai, ei", graphemes: ["ai", "ei"] },
  { titre: "au, eau", graphemes: ["au", "eau"] },
  { titre: "h", graphemes: ["h"] },
  { titre: "ph", graphemes: ["ph"] },
  { titre: "c, g devant e, i (ce, gi)", graphemes: ["c-doux"] },
  { titre: "ain, ein", graphemes: ["ain"] },
  { titre: "ien", graphemes: ["ien"] },
];

/** Les voyelles qui adoucissent « c » et « g » (« ci » se lit [si], « ge » [je]). */
const VOYELLES_DOUCES = /^(e|é|è|ê|i|y)/;

/** Vrai si la voyelle est faite de plusieurs lettres qui sonnent comme une seule voyelle « longue » (nasales et
 *  « ien », « oin ») : après elle, une consonne finale ne se lit plus comme on l'a apprise (« onr », « anl »). */
function voyelleSansFinale(voyelle) {
  return ["on", "an", "en", "in", "un", "oin", "ien", "ain", "eau", "œu"].includes(voyelle);
}

/** Dit pourquoi une syllabe ne se lit pas comme les élèves l'ont appris, ou rend une chaîne vide si elle se lit bien.
 *  @param {{attaque?: string, voyelle: string, finale?: string}} syllabe @param {Set<string>} coches les graphèmes et
 *  règles cochés @returns {string} la raison, en mots d'enseignant */
function raisonDIllisibilite(syllabe, coches) {
  const { attaque = "", voyelle, finale = "" } = syllabe;
  const derniere = attaque.slice(-1);
  if (
    (derniere === "c" || derniere === "g") &&
    attaque !== "gu" &&
    VOYELLES_DOUCES.test(voyelle) &&
    !coches.has("c-doux")
  )
    return `« ${derniere} » devant « ${voyelle[0]} » se lit [${derniere === "c" ? "s" : "j"}]`;
  if (attaque === "gu" && !VOYELLES_DOUCES.test(voyelle)) return "« gu » ne s'écrit que devant e, i, y";
  if (attaque === "qu" && voyelle.startsWith("u")) return "« qu » ne s'écrit pas devant « u »";
  if (finale && voyelle === "e" && !coches.has("e-ferme")) return "« e » suivi d'une consonne se lit [è]";
  if (finale && voyelle === "é") return "« é » ne se ferme pas par une consonne (on écrit « è »)";
  if (finale && voyelleSansFinale(voyelle)) return `« ${voyelle} » ne se ferme pas par une consonne`;
  return "";
}

/** Vrai si la syllabe (ou le mot inventé) est dans la liste des syllabes à éviter.
 *  @param {string[]} morceaux les graphèmes, dans l'ordre @returns {boolean} */
function syllabeAEviter(morceaux) {
  return SYLLABES_A_EVITER.includes(morceaux.join(""));
}
