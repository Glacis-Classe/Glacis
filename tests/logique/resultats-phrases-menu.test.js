// couvre: resultats/propositions-menu.js resultats/propositions-themes.js resultats/propositions-themes-cp-francais.js
// couvre: resultats/propositions-themes-cp-maths.js resultats/propositions-themes-ce.js resultats/propositions-themes-cm.js
// couvre: resultats/propositions-themes-autres.js resultats/propositions-themes-maternelle.js
// couvre: resultats/propositions-noms.js
/* Le menu « Amorces » des appréciations, et les textes qu'il propose, thème par thème. Une phrase n'est là que si TOUT ce dont
   elle parle a été évalué, à la position qu'elle affirme ; retirer une seule de ces évaluations la fait disparaitre. */
import { bloc, egal, vrai } from "./verifications.mjs";
import {
  CODES,
  competencesDe,
  CONSEILS_DE,
  defautsDeLEnsemble,
  DISCIPLINES,
  domainesDe,
  JAMAIS_CITES,
  LSU,
  MOTS_DU_CP,
  poserLaClasse,
  poserLaGrille,
  SANS_BROUILLON,
  sansInsecables,
  TOUS_LES_THEMES,
} from "./phrases-lues.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { PROG_PAR_ID } from "../../src/resultats/programme-cp.js";
import { PROG_TOUT } from "../../src/resultats/programmes-niveaux.js";
import { AMORCES_G, CONSEILS_NEUTRES, PHRASES_COMMUNES } from "../../src/resultats/propositions-amorces.js";
import { ATTENDUS_JAMAIS_CITES, NOMS_DES_ATTENDUS } from "../../src/resultats/propositions-noms.js";
import { phrasesSansDementi } from "../../src/resultats/propositions-choix.js";
import { conseilsDesThemes, phrasesDesThemes } from "../../src/resultats/propositions-themes.js";
import { TRANCHES } from "../../src/resultats/propositions.js";
import { Resultats } from "../../src/resultats/resultats.js";

const NIVEAUX = ["PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2"];
const ATTENDUS = new Map(PROG_TOUT.map(attendu => [attendu.id, attendu]));
/** Le texte d'un morceau de page, tel qu'il s'affiche. */
const affiche = texte =>
  sansInsecables(texte).replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");
/** Les groupes du menu « Amorces » d'Alice : [{ titre, phrases }]. */
const menu = (rubrique, periode = 1) =>
  [
    ...String(Resultats.amorcesHtml(rubrique, "Alice", periode)).matchAll(
      /<optgroup label="([^"]*)">(.*?)<\/optgroup>/gs
    ),
  ].map(([, titre, options]) => ({
    titre: affiche(titre),
    phrases: [...options.matchAll(/<option>(.*?)<\/option>/gs)].map(([, phrase]) => affiche(phrase)),
  }));
/** Chaque phrase de chaque thème, avec sa position, ses conditions et les attendus de ses notions. */
const PHRASES = TOUS_LES_THEMES.flatMap(({ theme, notions, ...textes }) =>
  CODES.flatMap(position =>
    (textes[position] || []).map(({ phrase, ou: autreCondition, ...condition }) => ({
      theme,
      notions,
      position,
      phrase,
      conditions: autreCondition ? [condition, autreCondition] : [condition],
    }))
  )
);
/** La grille la plus simple qui rend une condition vraie : { attendu → [code] }, un seul attendu par notion (le rang donné). */
const grilleQuiConvient = ({ notions, position }, { sur, reste = [] }, rang = 0) => {
  const attenduDe = notion => notions[notion][rang % notions[notion].length],
    codeDuDebut = reste.length ? "A" : position;
  return new Map([
    ...sur.map(notion => [attenduDe(notion), [codeDuDebut]]),
    ...reste.map(notion => [attenduDe(notion), ["PA"]]),
  ]);
};
/** Vrai si chaque notion d'une phrase garde au moins un attendu évalué (un attendu peut évaluer deux notions). */
const notionsEvaluees = ({ notions }, { sur, reste = [] }, codes) =>
  [...sur, ...reste].every(notion => notions[notion].some(attendu => codes.has(attendu)));
/** Vrai si le thème propose cette phrase pour ces codes. */
const estProposee = ({ theme, phrase }, codes) =>
  phrasesDesThemes(codes).some(groupe => groupe.theme === theme && groupe.phrases.includes(phrase));

bloc("thèmes : chaque notion évalue des attendus qui existent, et sert à une phrase ou à un conseil", () => {
  const defauts = [];
  for (const { theme, notions, conseils, ...textes } of TOUS_LES_THEMES) {
    const phrases = CODES.flatMap(position => textes[position] || []),
      attendus = [...Object.values(notions).flat(), ...conseils.flatMap(({ aussi = [] }) => aussi)],
      inconnus = attendus.filter(id => !ATTENDUS.has(id));
    if (inconnus.length) defauts.push(`${theme} : attendus inconnus ${inconnus}`);
    const employees = new Set(
      [...phrases, ...phrases.flatMap(texte => texte.ou || []), ...conseils].flatMap(
        ({ sur, reste = [], auPlus = {}, auMoins = {} }) => [
          ...sur,
          ...reste,
          ...Object.keys({ ...auPlus, ...auMoins }),
        ]
      )
    );
    for (const notion of new Set([...employees, ...Object.keys(notions)]))
      if (!notions[notion]?.length || !employees.has(notion)) defauts.push(`${theme} : notion « ${notion} »`);
  }
  egal(defauts, []);
});
bloc("thèmes : tout ce dont parle une phrase s'évalue au même niveau, dans la même discipline", () => {
  const rayonDe = id => `${ATTENDUS.get(id).n} ${ATTENDUS.get(id).discipline}`,
    rayons = [...new Set(PROG_TOUT.map(({ id }) => rayonDe(id)))];
  const introuvables = PHRASES.filter(
    ({ notions, conditions }) =>
      !conditions.some(({ sur, reste = [] }) =>
        rayons.some(rayon => [...sur, ...reste].every(notion => notions[notion].some(id => rayonDe(id) === rayon)))
      )
  );
  egal(
    introuvables.map(({ theme, phrase }) => `${theme} : ${phrase}`),
    []
  );
});
bloc("thèmes : chaque phrase se propose, et disparait si une seule de ses notions n'est pas évaluée", () => {
  const jamais = [],
    deTrop = [];
  for (const phrase of PHRASES)
    for (const condition of phrase.conditions)
      for (let rang = 0; rang < 3; rang++) {
        const codes = grilleQuiConvient(phrase, condition, rang);
        if (!estProposee(phrase, codes)) jamais.push(`${phrase.theme}, ${phrase.position} : ${phrase.phrase}`);
        // sans l'une de ses évaluations, une phrase à une seule condition ne se propose plus
        if (phrase.conditions.length === 1)
          for (const attendu of codes.keys()) {
            const moins = new Map([...codes].filter(([id]) => id !== attendu));
            if (!notionsEvaluees(phrase, condition, moins) && estProposee(phrase, moins))
              deTrop.push(`${phrase.phrase} (sans ${attendu})`);
          }
      }
  egal(jamais.slice(0, 5), [], `${jamais.length} phrase(s) jamais proposée(s)`);
  egal(deTrop.slice(0, 5), [], `${deTrop.length} phrase(s) proposée(s) sans évaluation`);
  vrai(PHRASES.length > 600, `${PHRASES.length} phrases`);
});
bloc("thèmes : des codes qui se contredisent sur une notion ne donnent aucune phrase sur elle", () => {
  const phrase = PHRASES.find(({ position, conditions }) => position === "NA" && conditions[0].sur.length === 1),
    [attendu] = phrase.notions[phrase.conditions[0].sur[0]];
  vrai(estProposee(phrase, new Map([[attendu, ["NA"]]])), "pas encore acquis : la phrase est là");
  egal(phrasesDesThemes(new Map([[attendu, ["NA", "A"]]])), [], "pas encore acquis ici, atteint là");
});
bloc("textes : ni devoir écrit ni phrase inachevée, et le CE et le CM n'ont pas les mots du CP", () => {
  const defauts = [];
  for (const { phrase, notions, conditions } of PHRASES) {
    if (!/^(« )?[A-ZÀ-Ý{].*[.!]$/.test(phrase)) defauts.push(`inachevée : ${phrase}`);
    if (/\{(?!en\}|N\})/.test(phrase)) defauts.push(`repère inconnu : ${phrase}`);
    const niveaux = new Set(conditions[0].sur.flatMap(notion => notions[notion]).map(id => ATTENDUS.get(id).n));
    if ([...niveaux].every(niveau => /^C[EM]/.test(niveau)) && MOTS_DU_CP.test(phrase))
      defauts.push(`du CP : ${phrase}`);
  }
  const conseils = [
    ...TOUS_LES_THEMES.flatMap(theme => theme.conseils.map(({ phrase }) => phrase)),
    ...CONSEILS_NEUTRES,
  ];
  for (const conseil of conseils)
    if (/dictée|^(Écrire|Recopier|Copier|Rédiger)/.test(conseil) || !/\.$/.test(conseil))
      defauts.push(`conseil : ${conseil}`);
  egal(defauts, []);
});
/** Hors du CP, les seuls attendus qui ont un nom simple : leur texte officiel parle d'hygiène. */
const NOMMES_HORS_DU_CP = ["ce1-qm17"];
bloc("noms simples : tout le CP en a un, sauf les attendus jamais cités et la vie affective ; aucun en double", () => {
  egal([...ATTENDUS_JAMAIS_CITES].sort(), [...JAMAIS_CITES].sort());
  const sansNom = PROG_TOUT.filter(
    attendu => attendu.n === "CP" && attendu.discipline !== "evar" && !NOMS_DES_ATTENDUS[attendu.id]
  ).map(({ id }) => id);
  egal(sansNom.sort(), JAMAIS_CITES.filter(id => ATTENDUS.get(id).n === "CP").sort());
  egal(
    Object.keys(NOMS_DES_ATTENDUS).filter(id => PROG_PAR_ID[id]?.n !== "CP"),
    NOMMES_HORS_DU_CP,
    "un nom par attendu du CP qui existe, et ceux-là"
  );
  const noms = Object.values(NOMS_DES_ATTENDUS);
  egal(
    noms.filter((nom, rang) => noms.indexOf(nom) !== rang),
    []
  );
  egal(
    noms.filter(nom => /\.$|CGP|graphophon|phonème|^[A-Z][a-z]/.test(nom)),
    [],
    "des mots de tous les jours, en minuscule, sans point"
  );
});

/** Les groupes du menu qui ne sont pas ceux d'un thème. */
const HORS_DES_THEMES = /^(D'après sa réussite|Toute la discipline|Conseils)/;
/** Ce qu'une phrase affirme d'une notion, vérifié sur les codes reçus. « Pas encore » : aucun atteint. « En partie » : aucun « pas
 *  atteint », et au moins un « partiellement ». « Atteint » : tous le sont. « Dépassé » : tous le sont. */
const AFFIRME = {
  NA: codes => codes.includes("NA") && !codes.some(code => /^[AD]$/.test(code)),
  PA: codes => codes.includes("PA") && !codes.includes("NA"),
  A: codes => codes.length > 0 && codes.every(code => /^[AD]$/.test(code)),
  D: codes => codes.length > 0 && codes.every(code => code === "D"),
};
/** Les phrases d'ensemble et les conseils du menu d'une discipline qui ne vont pas avec ses évaluations. */
const defautsHorsDesThemes = (groupes, evaluees, position) => {
  const codes = evaluees.map(({ code }) => code),
    fragiles = evaluees.filter(({ code }) => /^(NA|PA)$/.test(code)),
    conseilsDe = liste => liste.flatMap(({ prog }) => CONSEILS_DE.get(prog) || []).map(sansInsecables);
  // le conseil suit ce qui est fragile, sinon ce qui a été évalué, sinon il est neutre
  const permis = [conseilsDe(fragiles), conseilsDe(evaluees), CONSEILS_NEUTRES].find(liste => liste.length);
  const ensembles = groupes.filter(({ titre }) => /^(D'après sa réussite|Toute la discipline)/.test(titre)),
    conseils = groupes.at(-1).phrases.map(conseil => conseil.replace("en anglais", "{en}"));
  return [
    ...ensembles.flatMap(({ phrases }) => phrases.flatMap(phrase => defautsDeLEnsemble(phrase, position, codes))),
    ...conseils.filter(conseil => !permis.includes(conseil)).map(conseil => `conseil sans rapport : ${conseil}`),
  ];
};
/** Les phrases des thèmes, dans le menu d'une discipline, qui ne vont pas avec ses évaluations ({ …compétence, code }). */
const defautsDesThemes = (groupes, evaluees, discipline) => {
  const defauts = [];
  /* vrai si les codes reçus confirment tout ce que dit la phrase, à sa position, et ne la démentent pas */
  const vraie = ({ notions, position }, { sur, reste = [], encore = [] }) => {
    const codesDe = notion => evaluees.filter(({ prog }) => notions[notion].includes(prog)).map(({ code }) => code);
    const pasEncore = codes => AFFIRME.NA(codes) || AFFIRME.PA(codes);
    return (
      sur.every(notion => AFFIRME[reste.length ? "A" : position](codesDe(notion))) &&
      reste.every(notion => pasEncore(codesDe(notion))) &&
      encore.every(notion => !codesDe(notion).length || pasEncore(codesDe(notion)))
    );
  };
  for (const { titre, phrases } of groupes.filter(({ titre }) => !HORS_DES_THEMES.test(titre))) {
    const [theme] = titre.split(" · ");
    for (const lue of phrases) {
      const modele = PHRASES.filter(
        phrase => phrase.theme === theme && phrase.phrase.replace("{en}", "en anglais").replace("{N}", "Alice") === lue
      );
      if (!modele.some(phrase => phrase.conditions.some(condition => vraie(phrase, condition))))
        defauts.push(`${discipline}, ${evaluees.map(({ prog, code }) => `${prog} ${code}`)} : ${titre} : ${lue}`);
    }
  }
  return defauts;
};
bloc("menu : une espace insécable avant les signes doubles et dans les guillemets", () => {
  poserLaClasse("CP");
  const competences = competencesDe("CP", "maths").concat(competencesDe("CP", "francais"));
  for (const code of CODES) {
    poserLaGrille(
      competences,
      competences.map(() => code)
    );
    for (const rubrique of ["maths", "francais", "g"]) {
      const phrases = [...String(Resultats.amorcesHtml(rubrique, "Alice", 1)).matchAll(/<option>(.*?)<\/option>/gs)];
      egal(
        phrases.map(([, phrase]) => phrase).filter(phrase => /« | [;:!?»]/.test(phrase)),
        []
      );
    }
  }
});
bloc("menu d'une discipline : par thème évalué, à la position atteinte, à chaque niveau", () => {
  const defauts = [];
  let lues = 0;
  for (const niveau of NIVEAUX) {
    poserLaClasse(niveau);
    for (const discipline of DISCIPLINES.filter(cle => cle !== SANS_BROUILLON))
      domainesDe(niveau, discipline).forEach((domaine, rang, domaines) => {
        const competences = [...new Set([...domaine, ...domaines[(rang + 1) % domaines.length]])];
        for (const premier of CODES)
          for (const second of CODES) {
            const codes = competences.map((_, place) => (place % 2 ? premier : second));
            poserLaGrille(competences, codes, LSU);
            const groupes = menu(discipline);
            lues += groupes.length;
            vrai(groupes[0].titre.startsWith("D'après sa réussite ("), groupes[0].titre);
            vrai(/^Conseils (en|dans) /.test(groupes.at(-1).titre), groupes.at(-1).titre);
            const evaluees = competences.map((competence, place) => ({ ...competence, code: codes[place] }));
            defauts.push(
              ...defautsDesThemes(groupes, evaluees, discipline),
              ...defautsHorsDesThemes(groupes, evaluees, Resultats.positionnementRetenu("Alice", discipline, 1))
            );
          }
      });
  }
  egal(defauts.slice(0, 5), [], `${defauts.length} phrase(s) sans rapport avec la grille, sur ${lues} groupes`);
});
bloc(
  "menu de la vie affective : vide à chaque niveau, avec ou sans évaluation, quel que soit le positionnement",
  () => {
    let grilles = 0;
    for (const niveau of NIVEAUX) {
      poserLaClasse(niveau);
      const competences = competencesDe(niveau, SANS_BROUILLON);
      if (!competences.length) continue;
      for (const code of ["", ...CODES])
        for (const choisi of ["", ...CODES]) {
          poserLaGrille(
            competences,
            competences.map(() => code)
          );
          Resultats.appr(1, "Alice", true).positionnements[SANS_BROUILLON] = choisi;
          egal(String(Resultats.amorcesHtml(SANS_BROUILLON, "Alice", 1)), "", `${niveau}, ${code}, ${choisi}`);
          grilles++;
        }
    }
    vrai(grilles >= 100, `${grilles} grilles`);
  }
);
/** Des grilles où deux phrases d'un même thème se démentiraient : [grille, l'une, l'autre]. */
const DEMENTIS = [
  [{ "fr-id1": "NA", "fr-id2": "PA" }, "assembler deux sons connus", "lit les syllabes étudiées"],
  [{ "fr-id2": "NA", "fr-id5": "A" }, "Lire un mot simple est encore difficile", "Les mots déjà vus sont lus"],
  [{ "fr-en3": "NA", "fr-en2": "A" }, "Écrire un mot dicté est encore", "bien écrits en dictée"],
  [{ "fr-dl1": "NA", "fr-dl2": "PA" }, "dire qui est le personnage principal", "reconnait les personnages"],
  [{ "ma-gm7": "NA", "ma-gm8": "PA" }, "Faire une petite somme n'est pas", "payé avec la bonne somme"],
  [{ "ma-gm9": "NA", "ma-gm10": "D" }, "Lire l'heure est encore à apprendre", "3 heures sur l'horloge"],
  [{ "ma-pb1": "PA", "ma-pb2": "NA" }, "quel calcul faire", "où l'on cherche le total sont réussis"],
  [{ "ma-ge6": "NA", "ma-ge7": "A" }, "Tracer un trait droit n'est pas", "trace un carré"],
  [{ "ce1-ma36": "NA", "ce1-ma37": "PA" }, "Compter une somme", "Les sommes sont comptées sans erreur"],
  [{ "ce2-fr2": "PA", "ce2-fr3": "D" }, "mots longs ou nouveaux sont encore", "mots longs ou rares"],
  [
    { "ce2-fr37": "NA", "ce2-fr18": "PA" },
    "encore difficiles à écrire en dictée",
    "Les mots appris sont bien écrits ;",
  ],
  [{ "ce2-ma14": "NA", "ce2-ma11": "PA" }, "Poser une opération n'est pas", "Les additions posées sont justes"],
  [
    { "an-co1": "PA", "an-co2": "A" },
    "comprendre la phrase entière est encore",
    "les phrases apprises {en} sont comprises",
  ],
  [{ "ms-fr16": "NA", "ms-fr18": "PA" }, "taper dans ses mains pour chaque syllabe", "tape dans ses mains"],
];
bloc("thèmes : deux phrases proposées ensemble ne se démentent pas", () => {
  const ensemble = [];
  for (const [grille, ...morceaux] of DEMENTIS) {
    const phrases = phrasesDesThemes(new Map(Object.entries(grille).map(([id, code]) => [id, [code]]))).flatMap(
      groupe => groupe.phrases
    );
    for (const morceau of morceaux)
      vrai(
        PHRASES.some(({ phrase }) => phrase.includes(morceau)),
        `texte changé : ${morceau}`
      );
    if (morceaux.every(morceau => phrases.some(phrase => phrase.includes(morceau)))) ensemble.push(morceaux);
  }
  egal(ensemble, []);
});
bloc("phrases d'ensemble : chaque ouverture en garde une que rien ne dément, et le menu se passe des autres", () => {
  // la grille la plus sévère : une seule évaluation, non atteinte, et un positionnement choisi
  const sures = phrases => phrasesSansDementi(phrases, ["NA"], true);
  for (const { nom, ouvD, ouvG } of TRANCHES) vrai(sures(ouvD).length && sures(ouvG).length, `ouvertures, ${nom}`);
  poserLaClasse("CP");
  const competences = domainesDe("CP", "maths").flat().slice(0, 6);
  poserLaGrille(competences, ["A", "A", "A", "A", "A", "A"]);
  egal(menu("maths").at(-2).phrases[0], "Ce qui a été évalué en mathématiques est acquis.");
  poserLaGrille(competences, ["A", "A", "A", "A", "A", "PA"]);
  vrai(!menu("maths").some(({ titre }) => titre.startsWith("Toute la discipline")), "un point reste fragile");
});
bloc("menu d'une discipline : les conseils suivent ce qui est fragile", () => {
  poserLaClasse("CP");
  const [compter, payer] = ["ma-no1", "ma-gm8"].map(id => competencesDe("CP", "maths").find(({ prog }) => prog === id));
  poserLaGrille([compter, payer], ["A", "NA"]);
  egal(menu("maths").at(-1).phrases, conseilsDesThemes(["ma-gm8"]).map(sansInsecables), "seul « payer » est fragile");
  poserLaGrille([compter, payer], ["A", ""]);
  egal(
    menu("maths").at(-1).phrases,
    conseilsDesThemes(["ma-no1"]).map(sansInsecables),
    "rien de fragile : ce qui est évalué"
  );
});
bloc("menu sans évaluation : rien que des phrases passe-partout, qui ne nomment aucune notion", () => {
  poserLaClasse("CP");
  poserLaGrille(domainesDe("CP", "maths")[0], ["", ""]);
  const groupes = menu("maths"),
    modeles = [...CODES.flatMap(code => PHRASES_COMMUNES[code]), ...CONSEILS_NEUTRES];
  egal(
    groupes.map(({ titre }) => titre),
    [
      "Si NA (objectifs non atteints)",
      "Si PA (partiellement atteints)",
      "Si A (atteints)",
      "Si D (dépassés)",
      "Conseils",
    ]
  );
  egal(
    groupes.flatMap(({ phrases }) => phrases),
    modeles.map(modele => modele.replace("{en}", "en mathématiques"))
  );
});
bloc("menu de la générale : l'entrée au CP au CP, la comparaison à partir de la deuxième période", () => {
  poserLaClasse("CP");
  const competences = domainesDe("CP", "maths")[0].map(competence => ({ ...competence, per: [1, 2] }));
  poserLaGrille(competences, ["A", "A"]);
  const titres = groupes => groupes.map(({ titre }) => titre),
    compare = groupes =>
      groupes.flatMap(({ phrases }) => phrases).some(phrase => phrase.includes("période précédente"));
  vrai(titres(menu("g")).includes("Entrée au CP"), "au CP");
  egal([compare(menu("g", 1)), compare(menu("g", 2))], [false, true]);
  egal(titres(menu("g")).slice(0, 2), ["D'après sa réussite (80 %)", "Bilan · positionnement A"]);
  poserLaClasse("CE1");
  poserLaGrille(competences, ["A", "A"]);
  vrai(!titres(menu("g")).includes("Entrée au CP"), "au CE1");
  // rien d'évalué : l'attitude et les moments de l'année restent proposés
  poserLaGrille(competences, ["", ""]);
  egal(titres(menu("g"))[0], "Attitude · points positifs");
  egal(
    menu("g")[0].phrases,
    AMORCES_G.attitudePlus.map(modele => modele.replace("{N}", "Alice"))
  );
});
bloc("menu : le positionnement choisi par l'enseignant change la discipline et la générale", () => {
  poserLaClasse("CP");
  poserLaGrille(domainesDe("CP", "maths")[0], ["D", "D"]);
  Store.memoire.resultats.appr = { 1: { Alice: { generale: "", disciplines: {}, positionnements: { maths: "PA" } } } };
  egal(menu("maths").at(-2).titre, "Toute la discipline · PA");
  egal(menu("g")[1].titre, "Bilan · positionnement PA");
});
