/* Deux phrases du livret peuvent-elles être proposées ensemble ? Ce module cherche, sans rien deviner, tous les couples d'un même
   thème où l'une au moins dit qu'il reste à apprendre (NA, PA) : ce sont ceux qui risquent de se démentir devant une famille.
   `resultats-phrases-couples.test.js` les compare à ceux qu'on a déjà lus (couples-relus.mjs). */
import { CODES, TOUS_LES_THEMES } from "./phrases-lues.mjs";
import { PROG_TOUT } from "../../src/resultats/programmes-niveaux.js";

const NIVEAU = new Map(PROG_TOUT.map(({ id, n: niveau }) => [id, niveau]));
/** Ce que demande une position à une notion : les codes permis, et ceux dont il faut au moins un. */
const DEMANDES = {
  NA: { permis: ["NA", "PA"], ilEnFaut: ["NA"] },
  PA: { permis: ["PA", "A", "D"], ilEnFaut: ["PA"] },
  reussie: { permis: ["A", "D"], ilEnFaut: ["A", "D"] },
  D: { permis: ["D"], ilEnFaut: ["D"] },
};
/** Toutes les façons de prendre un élément dans chaque liste. */
const combinaisons = listes =>
  listes.reduce((debuts, liste) => debuts.flatMap(debut => liste.map(element => [...debut, element])), [[]]);

/** Ce que demandent des bornes : seulement des codes permis, sans rien exiger (la notion peut ne pas être évaluée). */
const demandesDesBornes = (bornes, permis) =>
  Object.entries(bornes).map(([notion, limite]) => ({ notion, permis: permis(CODES.indexOf(limite)) }));

/** Les façons de rendre une phrase vraie : pour chacune, la liste de ce qui est demandé à chaque notion. */
function facons(position, { sur, reste = [], auPlus = {}, auMoins = {} }) {
  const demandeDuDebut = reste.length || position === "A" ? "reussie" : position;
  const fixes = [
    ...sur.map(notion => ({ notion, ...DEMANDES[demandeDuDebut] })),
    ...demandesDesBornes(auPlus, rang => CODES.slice(0, rang + 1)),
    ...demandesDesBornes(auMoins, rang => CODES.slice(rang)),
  ];
  return combinaisons(reste.map(notion => ["NA", "PA"].map(code => ({ notion, ...DEMANDES[code] })))).map(restes => [
    ...fixes,
    ...restes,
  ]);
}

/** Vrai si une grille d'un niveau remplit toutes ces demandes. `attendusDe` : les attendus d'une notion à ce niveau. */
function grillePossible(demandes, attendusDe) {
  const permisPour = new Map();
  for (const { notion, permis } of demandes)
    for (const id of attendusDe(notion))
      permisPour.set(
        id,
        (permisPour.get(id) || CODES).filter(code => permis.includes(code))
      );
  // chaque demande choisit un attendu qui la prouve ; deux demandes ne peuvent pas prendre au même deux codes différents
  const besoins = demandes.filter(({ ilEnFaut }) => ilEnFaut);
  /** Vrai si les demandes, à partir de ce rang, trouvent chacune leur attendu sans contredire les codes déjà donnés. */
  const satisfaire = (rang, codes) => {
    if (rang === besoins.length) return true;
    const { notion, ilEnFaut } = besoins[rang];
    return attendusDe(notion).some(id =>
      (codes.has(id) ? [codes.get(id)] : permisPour.get(id)).some(
        code => ilEnFaut.includes(code) && satisfaire(rang + 1, new Map(codes).set(id, code))
      )
    );
  };
  return satisfaire(0, new Map());
}

/** Vrai si deux phrases d'un thème peuvent paraitre ensemble chez un élève, à l'un des niveaux. Chacune : { position, phrase }. */
function vontEnsemble(notions, premiere, seconde) {
  const niveaux = new Set(
    Object.values(notions)
      .flat()
      .map(id => NIVEAU.get(id))
  );
  const conditions = ({ phrase }) => [phrase, phrase.ou].filter(Boolean);
  return [...niveaux].some(niveau => {
    const attendusDe = notion => notions[notion].filter(id => NIVEAU.get(id) === niveau);
    return combinaisons([conditions(premiere), conditions(seconde)]).some(([une, autre]) =>
      combinaisons([facons(premiere.position, une), facons(seconde.position, autre)]).some(([debut, fin]) =>
        grillePossible([...debut, ...fin], attendusDe)
      )
    );
  });
}

/** Les couples d'un thème qui peuvent paraitre ensemble : { phrase qui dit « à apprendre » → [phrases de même rang ou plus avancées] }. */
function couplesDuTheme({ notions, ...theme }) {
  const phrases = CODES.flatMap(position => (theme[position] || []).map(phrase => ({ position, phrase })));
  return Object.fromEntries(
    phrases
      .map((fragile, place) => [
        fragile,
        phrases.slice(place + 1).filter(suivante => vontEnsemble(notions, fragile, suivante)),
      ])
      .filter(([{ position }, suivantes]) => (position === "NA" || position === "PA") && suivantes.length)
      .map(([{ phrase }, suivantes]) => [phrase.phrase, suivantes.map(suivante => suivante.phrase.phrase)])
  );
}

/** Tous les couples, thème par thème, dans l'ordre des thèmes : [{ theme, couples }]. */
const tousLesCouples = () =>
  TOUS_LES_THEMES.map(theme => ({ theme: theme.theme, couples: couplesDuTheme(theme) })).filter(
    ({ couples }) => Object.keys(couples).length
  );

export { couplesDuTheme, tousLesCouples, vontEnsemble };
