/* Résultats · propositions : le menu « Amorces » d'un champ d'appréciation. Des phrases toutes prêtes, à reprendre avec ses mots.
   - Une discipline : d'abord les phrases d'ensemble, d'après la réussite ; puis, thème par thème, celles de ce qui a été évalué, à
     la position atteinte dans ce thème ; enfin les phrases passe-partout et les conseils.
   - L'appréciation générale : bilan, attitude, progrès, moments de l'année, suite.
   - La vie affective : rien, comme pour les brouillons (`aUnBrouillon`) ; l'écran n'affiche alors pas le menu.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (page, typographie), eleves/ (le niveau
     d'un élève), propositions-amorces.js et propositions-themes.js (les phrases), propositions-choix.js (ce qui convient à l'élève) et
     propositions-nommer.js (la discipline sans brouillon).
   Données : lit la grille de l'élève (Resultats) ; n'écrit rien : l'enseignant choisit une phrase et l'écran l'insère.
   Accroches : ajoute ses membres à Resultats (declarerPartie) : `amorcesHtml`, qu'affiche appreciations-ecran.js.
   Pourquoi ainsi : une phrase n'apparait que si la grille la confirme ; le menu est donc court, et ne propose rien de faux. Sorti de
     propositions.js (les outils et les phrases d'ensemble). */
import { html } from "../coeur/page.js";
import { typographieFrancaise } from "../coeur/temps.js";
import { niveauDe } from "../eleves/eleves-et-appel.js";
import { AMORCES_G, CONSEILS_NEUTRES, PHRASES_COMMUNES, POS_NOM } from "./propositions-amorces.js";
import {
  bilanSuivi,
  competencesEvaluees,
  disciplinesDeLaGenerale,
  enDiscipline,
  enMaternelle,
  phrasesSansDementi,
  positionDesPhrases,
} from "./propositions-choix.js";
import { aUnBrouillon } from "./propositions-nommer.js";
import { codeFragile, conseilsDesThemes, phrasesDesThemes, POSITIONS } from "./propositions-themes.js";
import { Propositions, trancheDesPhrases, TRANCHES } from "./propositions.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** @typedef {import("./propositions-points.js").Evaluee} Evaluee */
/** Un groupe du menu : son titre et ses phrases modèles. @typedef {{titre: string, phrases: string[]}} GroupeDuMenu */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    amorcesHtml: (k: string, e: string, i: number) => string,
 *    amorcesDEnsemble: (eleve: string, evaluees: Evaluee[], bilan: BilanDeResultats, position: string, generale: boolean) => GroupeDuMenu,
 *    amorcesDeDiscipline: (k: string, eleve: string, i: number, evaluees: Evaluee[]) => GroupeDuMenu[],
 *    amorcesDeLaGenerale: (eleve: string, i: number, evaluees: Evaluee[]) => GroupeDuMenu[],
 *    amorcesDuBilanGeneral: (eleve: string, i: number, evaluees: Evaluee[]) => GroupeDuMenu[]}} MembresDesPropositions */

/** Les codes d'un élève, attendu par attendu : ce que lisent les thèmes. @param {Evaluee[]} evaluees
 *  @returns {import("./propositions-themes.js").CodesParAttendu} */
function codesParAttendu(evaluees) {
  /** @type {import("./propositions-themes.js").CodesParAttendu} */
  const codes = new Map();
  for (const { competence, code } of evaluees)
    if (competence.prog) codes.set(competence.prog, [...(codes.get(competence.prog) || []), code]);
  return codes;
}

/** Les conseils d'une discipline : d'abord sur ce qui est fragile, sinon sur ce qui a été évalué, sinon des conseils neutres.
 *  @param {Evaluee[]} evaluees @returns {string[]} */
function conseilsDuMenu(evaluees) {
  const attendus = (/** @type {Evaluee[]} */ liste) => liste.flatMap(({ competence }) => competence.prog || []),
    surLesFragiles = conseilsDesThemes(attendus(evaluees.filter(({ code }) => codeFragile(code))));
  if (surLesFragiles.length) return surLesFragiles;
  const surLesEvalues = conseilsDesThemes(attendus(evaluees));
  return surLesEvalues.length ? surLesEvalues : CONSEILS_NEUTRES;
}

/** @type {MembresDesPropositions & ThisType<ResultatsComplet>} */
const membresDesPropositions = {
  /** Les options du menu « Amorces » d'un champ (k : « g » pour la générale, sinon une discipline) ; vide en vie affective. */
  amorcesHtml(k, e, i) {
    const generale = k === "g",
      competences = generale
        ? disciplinesDeLaGenerale(i).flatMap(discipline => this.compsLsu(discipline.k, i))
        : this.compsLsu(k, i),
      evaluees = competencesEvaluees(competences, e),
      maternelle = enMaternelle(
        e,
        evaluees.map(({ competence }) => competence)
      ),
      contexte = { N: e, en: generale ? "" : enDiscipline(k, maternelle) };
    const groupes = [
      { titre: "Vos observations", phrases: competences.flatMap(({ id }) => this.observationDe(id, e)?.texte || []) },
      ...(generale ? this.amorcesDeLaGenerale(e, i, evaluees) : this.amorcesDeDiscipline(k, e, i, evaluees)),
    ];
    /* le texte est aussi la valeur insérée : espaces insécables comprises */
    const texte = (/** @type {string} */ modele) => typographieFrancaise(Propositions.remplir(modele, contexte));
    return html`${groupes
      .filter(({ phrases }) => phrases.length)
      .map(
        ({ titre, phrases }) =>
          html`<optgroup label="${texte(titre)}">${phrases.map(phrase => html`<option>${texte(phrase)}</option>`)}</optgroup>`
      )}`;
  },
  /** Le premier groupe du menu : les phrases d'ensemble qui vont avec la réussite de l'élève et son positionnement. */
  amorcesDEnsemble(eleve, evaluees, bilan, position, generale) {
    const tranche = TRANCHES[trancheDesPhrases(bilan.pourcentage, position)];
    return {
      titre: `D'après sa réussite (${this.pourcentageTexte(bilan.pourcentage)})`,
      phrases: phrasesSansDementi(
        generale ? tranche.ouvG : tranche.ouvD,
        evaluees.map(({ code }) => code),
        position !== bilan.positionnement
      ),
    };
  },
  /** Le menu d'une discipline. Tant que rien n'est évalué, seulement des phrases passe-partout, rangées par position. Aucune phrase
   *  pour une discipline sans brouillon (la vie affective). */
  amorcesDeDiscipline(k, eleve, i, evaluees) {
    if (!aUnBrouillon(k)) return [];
    const bilan = this.bilanDe(eleve, this.compsLsu(k, i)),
      position = positionDesPhrases(eleve, k, i),
      codes = evaluees.map(({ code }) => code);
    if (!bilan) {
      const choisies = POSITIONS.filter(code => code === position);
      return [
        ...(choisies.length ? choisies : POSITIONS).map(code => ({
          titre: `Si ${this.sig(code)} (${POS_NOM[code]})`,
          phrases: PHRASES_COMMUNES[code],
        })),
        { titre: "Conseils", phrases: CONSEILS_NEUTRES },
      ];
    }
    return [
      this.amorcesDEnsemble(eleve, evaluees, bilan, position, false),
      ...phrasesDesThemes(codesParAttendu(evaluees)).map(groupe => ({
        titre: `${groupe.theme} · ${this.sig(groupe.position)}`,
        phrases: groupe.phrases,
      })),
      {
        titre: `Toute la discipline · ${this.sig(position)}`,
        phrases: phrasesSansDementi(PHRASES_COMMUNES[position], codes, position !== bilan.positionnement),
      },
      { titre: "Conseils {en}", phrases: conseilsDuMenu(evaluees) },
    ];
  },
  /** Le menu de l'appréciation générale : ce que dit la grille, puis l'attitude, les progrès, les moments de l'année et la suite. */
  amorcesDeLaGenerale(eleve, i, evaluees) {
    const position = bilanSuivi(eleve, i)?.positionnement || "",
      auCp = niveauDe(eleve) === "CP";
    // une phrase qui compare avec la période précédente demande qu'il y en ait une
    const progres = AMORCES_G.progres.filter(phrase => i > 1 || !phrase.includes("période précédente")),
      moments = AMORCES_G.moments.filter(({ quand }) => auCp || quand !== "Entrée au CP");
    // le bilan des autres positions vient en dernier : l'enseignant peut en juger autrement
    const autresBilans = POSITIONS.filter(code => code !== position).map(code => ({
      titre: `Bilan · si ${this.sig(code)} (${POS_NOM[code]})`,
      phrases: AMORCES_G.bilan[code],
    }));
    return [
      ...this.amorcesDuBilanGeneral(eleve, i, evaluees),
      { titre: "Attitude · points positifs", phrases: AMORCES_G.attitudePlus },
      { titre: "Attitude · encore à construire", phrases: AMORCES_G.attitudeMoins },
      { titre: "Progrès", phrases: progres },
      ...moments.map(({ quand, phrases }) => ({ titre: quand, phrases })),
      { titre: "Pour la suite", phrases: AMORCES_G.suite },
      ...autresBilans,
    ];
  },
  /** Les deux premiers groupes de la générale, d'après la grille ; aucun tant que rien n'est évalué. */
  amorcesDuBilanGeneral(eleve, i, evaluees) {
    const bilan = bilanSuivi(eleve, i),
      calcule = this.bilanDe(
        eleve,
        evaluees.map(({ competence }) => competence)
      );
    if (!bilan || !calcule) return [];
    const position = bilan.positionnement,
      codes = evaluees.map(({ code }) => code),
      choisi = position !== calcule.positionnement;
    return [
      this.amorcesDEnsemble(eleve, evaluees, bilan, position, true),
      {
        titre: `Bilan · positionnement ${this.sig(position)}`,
        phrases: phrasesSansDementi(AMORCES_G.bilan[position], codes, choisi),
      },
    ];
  },
};
Resultats.declarerPartie(membresDesPropositions);
