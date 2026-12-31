// couvre: resultats/propositions-themes.js resultats/propositions-themes-cp-francais.js resultats/propositions-themes-cp-maths.js
// couvre: resultats/propositions-themes-ce.js resultats/propositions-themes-cm.js resultats/propositions-themes-autres.js
// couvre: resultats/propositions-themes-maternelle.js
/* Les phrases du livret lues comme une famille les lirait : ensemble, dans un même menu, puis une à une. */
import { bloc, egal, vrai } from "./verifications.mjs";
import { couplesDuTheme, tousLesCouples } from "./couples-de-phrases.mjs";
import { COUPLES_RELUS } from "./couples-relus.mjs";
import { CODES, JAMAIS_CITES, JAMAIS_EVALUE, TOUS_LES_THEMES } from "./phrases-lues.mjs";
import { PHRASES_DEMENTIES } from "./phrases-dementies.mjs";
import { PROG_TOUT } from "../../src/resultats/programmes-niveaux.js";
import { phrasesDesThemes } from "../../src/resultats/propositions-themes.js";

const NIVEAU = new Map(PROG_TOUT.map(({ id, n: niveau }) => [id, niveau]));

/** Les couples d'une liste, écrits d'un seul tenant pour les comparer. */
const enLignes = liste =>
  liste.flatMap(([theme, couples]) =>
    Object.entries(couples).flatMap(([fragile, avancees]) =>
      avancees.map(avancee => `${theme} | ${fragile} | ${avancee}`)
    )
  );
/** Un thème inventé : deux notions, une phrase qui dit « pas encore » de l'une, une qui dit « réussi » de l'autre. */
const themeInvente = garde => ({
  notions: { lettres: ["fr-cu1"], mots: ["fr-cu2"], ensemble: ["fr-cu1", "fr-cu2"] },
  NA: [{ phrase: "Pas encore.", sur: ["lettres"], ...(garde ? { auPlus: { mots: "PA" } } : {}) }],
  A: [{ phrase: "Réussi.", sur: ["mots"] }],
});

bloc("couples de phrases : la recherche trouve ce que propose le menu, et suit les gardes", () => {
  egal(couplesDuTheme(themeInvente(false)), { "Pas encore.": ["Réussi."] });
  egal(couplesDuTheme(themeInvente(true)), {});
  egal(couplesDuTheme({ ...themeInvente(false), A: [{ phrase: "Réussi.", sur: ["mots", "ensemble"] }] }), {});
});
/** Les couples que propose vraiment le menu pour un thème, à un niveau : toutes les grilles possibles, jouées une à une. */
function couplesDuMenu(theme, attendus) {
  const positionDe = new Map(CODES.flatMap(code => (theme[code] || []).map(({ phrase }) => [phrase, code]))),
    vus = new Set();
  for (let numero = 0; numero < 5 ** attendus.length; numero++) {
    const codes = attendus.map((_, rang) => ["", ...CODES][Math.floor(numero / 5 ** rang) % 5]),
      grille = new Map(attendus.map((id, rang) => [id, [codes[rang]].filter(Boolean)]));
    const lues = phrasesDesThemes(grille)
      .filter(groupe => groupe.theme === theme.theme)
      .flatMap(({ phrases }) => phrases)
      .filter(phrase => positionDe.has(phrase));
    for (const [place, fragile] of lues.entries())
      if (["NA", "PA"].includes(positionDe.get(fragile)))
        for (const suivante of lues.slice(place + 1)) vus.add(`${theme.theme} | ${fragile} | ${suivante}`);
  }
  return vus;
}
bloc("couples de phrases : la recherche dit la même chose que toutes les grilles des petits thèmes", () => {
  const defauts = [];
  let joues = 0;
  for (const theme of TOUS_LES_THEMES) {
    const attendus = [...new Set(Object.values(theme.notions).flat())],
      parNiveau = Object.values(Object.groupBy(attendus, id => NIVEAU.get(id)));
    if (parNiveau.some(liste => liste.length > 4)) continue;
    const vus = new Set(parNiveau.flatMap(liste => [...couplesDuMenu(theme, liste)])),
      trouves = new Set(enLignes([[theme.theme, couplesDuTheme(theme)]]));
    defauts.push(
      ...[...vus].filter(couple => !trouves.has(couple)).map(couple => `échappe à la recherche : ${couple}`),
      ...[...trouves].filter(couple => !vus.has(couple)).map(couple => `trouvé à tort : ${couple}`)
    );
    joues++;
  }
  egal(defauts, []);
  vrai(joues > 80, `${joues} thèmes`);
});
bloc("couples de phrases : chacun a été relu, aucune phrase n'en dément une autre", () => {
  const trouves = enLignes(tousLesCouples().map(({ theme, couples }) => [theme, couples])),
    relus = enLignes(COUPLES_RELUS);
  egal(
    trouves.filter(couple => !relus.includes(couple)),
    [],
    "à lire, puis à ajouter dans couples-relus.mjs ou à empêcher"
  );
  egal(
    relus.filter(couple => !trouves.includes(couple)),
    [],
    "à retirer de couples-relus.mjs : ne parait plus"
  );
  vrai(trouves.length > 100, `${trouves.length} couples`);
});
/** Vrai si une phrase, donnée par son début, parait pour ces résultats : [[attendu, code]]. */
const parait = (resultats, debut) =>
  phrasesDesThemes(new Map(resultats.map(([id, code]) => [id, [code]])))
    .flatMap(({ phrases }) => phrases)
    .some(phrase => phrase.replace("{N} ", "").startsWith(debut));
bloc("phrases des thèmes : ce qu'un résultat voisin dément ne se dit plus", () => {
  const defauts = [];
  for (const [grille, debut] of PHRASES_DEMENTIES) {
    const codes = grille.split(", ").map(resultat => resultat.split(" "));
    if (!parait(codes.slice(0, -1), debut)) defauts.push(`${grille} : absente même sans ${codes.at(-1)[0]} : ${debut}`);
    if (parait(codes, debut)) defauts.push(`${grille} : encore là : ${debut}`);
  }
  egal(defauts, []);
});
/** Des phrases qui affirment deux choses : la grille qui les confirme toutes (le dernier attendu porte la seconde), et leur début. */
const DEUX_AFFIRMATIONS = [
  ["fr-id6 D, fr-id2 D", "Les mots sont lus vite"],
  ["fr-lv5 A, fr-lv3 A", "lit à voix haute un texte préparé, en s'arrêtant"],
  ["fr-vo7 A, fr-vo1 A", "connait les mots étudiés et les réutilise"],
  ["fr-vo4 A, fr-vo1 A", "Les mots étudiés sont connus et bien classés"],
  ["fr-vo7 D, fr-vo6 D, fr-vo1 D", "emploie des mots précis"],
  ["ma-cm1 A, ma-cm7 A", "connait les additions étudiées et s'en sert"],
  ["ma-gm8 A, ma-gm7 A", "compte une somme en euros, paie"],
  ["ma-ge5 A, ma-ge4 A", "nomme les formes étudiées"],
  ["sc-t2 A, sc-t1 A", "Les objets fabriqués sont reconnus et reliés"],
  ["ge-3 A, ge-6 A", "se repère sur un plan et reconnait"],
  ["em-9 D, em-4 D", "explique, avec ses propres exemples, pourquoi un droit"],
  ["ep-23 A, ep-22 A", "joue en suivant les règles"],
  ["ce1-fr6 A, ce1-fr7 A, ce1-fr5 A", "lit à voix haute un texte préparé sans buter"],
  ["ce1-fr25 D, ce1-fr26 D, ce1-fr24 D", "copie un long texte"],
  ["ce1-fr44 A, ce1-fr38 A", "Les mots étudiés sont compris et réutilisés"],
  ["ce1-ma17 A, ce1-ma18 A, ce1-ma20 A", "Les tables étudiées sont connues et utilisées"],
  ["cm1-fr32 A, cm1-fr29 A", "comprend et emploie les mots étudiés"],
  ["ma-pb1 A, ma-pb2 PA", "Les problèmes à une étape sont réussis ; ceux à deux étapes"],
  ["ma-pb3 A, ma-pb2 NA", "Les problèmes à une étape sont réussis ; ceux à deux étapes"],
  ["ma-gm10 A, ma-gm9 PA", "Les moments de la journée sont reliés à une heure ; lire cette heure"],
];
bloc("phrases des thèmes : une phrase qui affirme deux choses attend les deux évaluations", () => {
  const defauts = [];
  for (const [grille, debut] of DEUX_AFFIRMATIONS) {
    const codes = grille.split(", ").map(resultat => resultat.split(" "));
    if (!parait(codes, debut)) defauts.push(`${grille} : absente : ${debut}`);
    if (parait(codes.slice(0, -1), debut)) defauts.push(`${grille} : parait sans ${codes.at(-1)[0]} : ${debut}`);
  }
  egal(defauts, []);
});
bloc("phrases des thèmes : ni jugement, ni « il » ou « elle », et le ton de leur position", () => {
  const defauts = [];
  const RESTE_A_APPRENDRE =
    /encore (à|difficile)|(est|sont|demandent?) encore|à apprendre|à travailler|prochaine étape/i;
  for (const { theme, conseils, notions, ...textes } of TOUS_LES_THEMES) {
    const lues = CODES.flatMap(position => (textes[position] || []).map(({ phrase }) => ({ position, phrase })));
    for (const { position, phrase } of lues) {
      const refuser = raison => defauts.push(`${theme}, ${position} : ${raison} : ${phrase}`);
      if (JAMAIS_EVALUE.test(phrase)) refuser("juge ce qui n'est pas évalué");
      if (/(^|[.;] )(il|elle) (?!faut |reste )|\{N\} (est|reste|semble|a été) /i.test(phrase))
        refuser("oblige à choisir le masculin ou le féminin");
      const resteAApprendre = RESTE_A_APPRENDRE.test(phrase);
      if (/^(A|D)$/.test(position) && resteAApprendre) refuser("dit « pas encore » d'une réussite");
      if (position === "NA" && !/(Prochaine étape|À travailler d'abord) : /.test(phrase))
        refuser("ne donne pas de prochaine étape");
      if (position === "PA" && !resteAApprendre && !/reste|encore/.test(phrase)) refuser("ne dit pas ce qui reste");
    }
    if (new Set(lues.map(({ phrase }) => phrase)).size < lues.length) defauts.push(`${theme} : une phrase en double`);
  }
  egal(defauts, []);
});
bloc("conseils et phrases : rien ne part d'un attendu intime", () => {
  const conseilles = TOUS_LES_THEMES.flatMap(({ notions, conseils }) =>
    conseils.flatMap(({ sur, aussi = [] }) => [...sur.flatMap(notion => notions[notion]), ...aussi])
  );
  egal(
    JAMAIS_CITES.filter(id => conseilles.includes(id)),
    []
  );
});
