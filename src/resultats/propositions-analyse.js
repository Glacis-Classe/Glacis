/* Résultats · propositions : l'analyse de la grille d'un élève et la fabrication du brouillon. Pour une période du
   livret : niveau d'ensemble, domaines ou compétences réussis, ce qui reste à consolider, évolution depuis la période
   précédente, absences, et un conseil qui suit le premier point fragile cité. Chaque proposition dit sur quoi elle s'appuie.
   Couche : fonctions (resultats/), partie de Propositions (voir propositions.js, `declarerPartie`). Emploie coeur/ (la
     typographie), Resultats (la grille, les réglages, les limites du livret), propositions-points.js (les points cités),
     propositions-choix.js (ce qui convient à l'élève), les phrases d'ensemble et les tranches.
   Données : lit la grille de l'élève (Resultats.donnees) ; n'écrit rien : l'enseignant relit et c'est
     appreciations-redaction.js qui l'enregistre.
   Accroches : `Propositions.proposer(e, k, i, essai)` donne un brouillon (appréciation générale « g » ou d'une
     discipline) avec ses raisons ; `analyse`, `phraseEvolution` et `raisonsDiscipline` sont aussi lues par les tests.
   Pourquoi ainsi : le brouillon ne coupe jamais un texte. S'il dépasse la place du livret, il cite moins de points, puis se passe du
     conseil. Sorti de propositions.js (plus de 400 lignes de code) ; il ajoute ses membres à Propositions par declarerPartie,
     comme les écrans s'ajoutent à Resultats. */
import { typographieFrancaise } from "../coeur/temps.js";
import { PROPOS, SEUILS_EVOLUTION_DISCIPLINE } from "./propositions-amorces.js";
import {
  bilanSuivi,
  competencesEvaluees,
  conseilsPourLesPoints,
  disciplinesDeLaGenerale,
  enDiscipline,
  enMaternelle,
  phrasesSansDementi,
  positionDesPhrases,
  reussiteSuivie,
} from "./propositions-choix.js";
import { aUnBrouillon, estCitable } from "./propositions-nommer.js";
import { pointsEvalues, pointsMarquants } from "./propositions-points.js";
import { Propositions, tranche, trancheDesPhrases, TRANCHES } from "./propositions.js";
import { LSU_LIM, Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").DisciplineDeResultats} Discipline */
/** @typedef {import("./resultats.js").BilanDeResultats} Bilan */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** @typedef {import("./propositions.js").ContexteDePhrase} ContexteDePhrase */
/** @typedef {import("./propositions.js").PropositionsComplet} PropositionsComplet */
/** @typedef {import("./propositions.js").Tranche} Tranche */
/** @typedef {import("./propositions-points.js").PointDuBilan} PointDuBilan */
/** Ce que dit la grille d'un élève dans une discipline : son bilan, les codes reçus, tous les points citables (`points`), ceux qui
 *  ressortent (`forts`, `faibles`), le positionnement et la réussite que suivent les phrases (ceux du livret), la discipline dans une
 *  phrase (`dansUnePhrase`), et le nombre de compétences qui comptent sans se citer. @typedef {{bilan: Bilan, position: string,
 *  reussite: number, codes: string[], points: PointDuBilan[], forts: PointDuBilan[], faibles: PointDuBilan[], evol: number | null,
 *  abs: number, dansUnePhrase: string, tues: number}} AnalyseDeDiscipline */
/** L'analyse d'une discipline, avec la discipline. @typedef {{x: Discipline, detail: AnalyseDeDiscipline}} AnalyseParDiscipline */
/** Un point de l'appréciation générale, avec la discipline d'où il vient. @typedef {PointDuBilan & {discipline: AnalyseParDiscipline}} PointDeLaGenerale */
/** Ce que dit la grille d'un élève pour l'appréciation générale, toutes disciplines confondues (sauf celles sans brouillon) : la
 *  réussite calculée (`bilan`) et celle que suivent les phrases (`suivi`, choix de l'enseignant compris), chaque discipline, la
 *  plus belle réussite et le point à revoir d'abord, l'écart avec la période d'avant, les absences, et le nom des disciplines
 *  évaluées dont elle ne parle pas (`ecartees`). @typedef {{bilan: Bilan, suivi: Bilan, analyses: AnalyseParDiscipline[],
 *  top?: PointDeLaGenerale, bas?: PointDeLaGenerale, evol: number | null, abs: number, ecartees: string[]}} LectureDeLaGrille */
/** Une proposition de brouillon, avec ce sur quoi elle s'appuie. @typedef {{texte: string, raisons: string[]}} PropositionDeTexte */
/** Ce qu'un brouillon cite : combien de points forts, de points à consolider ou, si rien ne ressort, de points évalués ; puis
 *  l'évolution et le conseil. @typedef {{forts: number, faibles: number, evalues: number, evolution?: boolean, conseil?: boolean}} EtendueDuBrouillon */
/** Ce que ces membres ajoutent à Propositions (voir propositions.js). @typedef {{
 *    analyse: (e: string, disc: string, i: number) => AnalyseDeDiscipline | null,
 *    disc: (e: string, k: string, i: number, n: number) => PropositionDeTexte | null,
 *    brouillonDeDiscipline: (e: string, analyse: AnalyseDeDiscipline, n: number, etendue: EtendueDuBrouillon) => string,
 *    phraseDesPoints: (points: PointDuBilan[], modeles: {seul: string[], plusieurs: string[]}, n: number) => string,
 *    ceQuiAEteEvalue: (analyse: AnalyseDeDiscipline, cites: PointDuBilan[], n: number) => string,
 *    raisonsDiscipline: (analyse: AnalyseDeDiscipline, bande: Tranche, man: string | undefined, i: number) => string[],
 *    phraseEvolution: (evol: number | null, numeroTranche: number, n: number, seuils: {monte: number, reculFragile: number, recul: number}) => string,
 *    pointsExtremes: (analyses: AnalyseParDiscipline[]) => {top?: PointDeLaGenerale, bas?: PointDeLaGenerale},
 *    nomDansLaGenerale: (point: PointDeLaGenerale) => string,
 *    disciplinesMarquantes: (analyses: AnalyseParDiscipline[], ensemble: number) => {forts: AnalyseParDiscipline[], faibles: AnalyseParDiscipline[]},
 *    enDansLaGenerale: (analyse: AnalyseParDiscipline) => string,
 *    phraseAbsences: (absences: number, evaluations: number) => string,
 *    gen: (e: string, i: number, n: number) => PropositionDeTexte | null,
 *    brouillonGeneral: (e: string, lecture: LectureDeLaGrille, n: number) => string,
 *    raisonsGenerale: (lecture: LectureDeLaGrille, i: number) => string[],
 *    proposer: (e: string, k: string, i: number, essai?: number) => PropositionDeTexte | null}} MembresDeLAnalyse */

/** Ce que cite le brouillon d'une discipline, du plus complet au plus court : le premier qui tient dans le livret est gardé.
 *  @type {EtendueDuBrouillon[]} */
const ETENDUES = [
  { forts: 2, faibles: 2, evalues: 3, evolution: true, conseil: true },
  { forts: 2, faibles: 2, evalues: 3, conseil: true },
  { forts: 1, faibles: 1, evalues: 2, conseil: true },
  { forts: 1, faibles: 1, evalues: 2 },
  { forts: 0, faibles: 1, evalues: 1 },
  { forts: 0, faibles: 0, evalues: 0 },
];
/** Le premier texte qui tient dans la place donnée ; le dernier si aucun ne tient.
 *  @template Version @param {Version[]} versions de la plus complète à la plus courte @param {(version: Version) => string} ecrire
 *  @param {number} place @returns {string} */
function lePlusCompletQuiTient(versions, ecrire, place) {
  let texte = "";
  for (const version of versions) {
    texte = ecrire(version);
    if (texte.length <= place) break;
  }
  return texte;
}

/** Pourquoi des compétences évaluées manquent au brouillon. @param {number} nombre @returns {string} */
const raisonDesTues = nombre =>
  nombre > 1
    ? `${nombre} compétences évaluées comptent sans être citées : elles se disent plutôt de vive voix.`
    : "1 compétence évaluée compte sans être citée : elle se dit plutôt de vive voix.";

/** Pourquoi une discipline évaluée manque à l'appréciation générale. @param {string} nom @returns {string} */
const raisonDuSilence = nom => `${nom} : évaluée, elle n'entre pas dans cette proposition.`;

/** @type {MembresDeLAnalyse & ThisType<PropositionsComplet>} */
const membresDeLAnalyse = {
  /** ce que dit la grille d'un élève dans une discipline, pour une période du livret
   *  @param {string} e
   *  @param {string} disc
   *  @param {number} i
   *  @returns {AnalyseDeDiscipline | null}
   */
  analyse(e, disc, i) {
    const resultats = Resultats,
      competences = resultats.compsLsu(disc, i),
      bilan = resultats.bilanDe(e, competences);
    if (!bilan) return null;
    const evaluees = competencesEvaluees(competences, e),
      citables = evaluees.filter(({ competence }) => estCitable(competence)),
      points = pointsEvalues(citables),
      precedent = i > 1 ? resultats.bilanDe(e, resultats.compsLsu(disc, i - 1)) : null,
      maternelle = enMaternelle(
        e,
        evaluees.map(({ competence }) => competence)
      );
    return {
      bilan,
      position: positionDesPhrases(e, disc, i),
      reussite: reussiteSuivie(e, disc, i, bilan),
      codes: evaluees.map(({ code }) => code),
      points,
      ...pointsMarquants(points, bilan.pourcentage),
      evol: precedent ? bilan.pourcentage - precedent.pourcentage : null,
      abs: competences.filter(({ id }) => resultats.codeDe(id, e) === "Abs").length,
      dansUnePhrase: enDiscipline(disc, maternelle),
      tues: evaluees.length - citables.length,
    };
  },
  /** ---------- appréciation d'une discipline ----------
   *  @param {string} e
   *  @param {string} k
   *  @param {number} i
   *  @param {number} n
   *  @returns {PropositionDeTexte | null}
   */
  disc(e, k, i, n) {
    const analyse = this.analyse(e, k, i);
    if (!analyse) return null;
    const choisi = Resultats.appr(i, e)?.positionnements?.[k];
    return {
      texte: lePlusCompletQuiTient(
        ETENDUES,
        etendue => this.brouillonDeDiscipline(e, analyse, n, etendue),
        LSU_LIM.discipline
      ),
      raisons: this.raisonsDiscipline(analyse, TRANCHES[tranche(analyse.bilan.pourcentage)], choisi, i),
    };
  },
  /** Le brouillon d'une discipline, plus ou moins étendu : ouverture, ce qui est réussi, ce qui est à consolider, évolution et
   *  conseil. Les phrases suivent la réussite (tranches de TRANCHES), sans jamais contredire le positionnement du livret ; le
   *  conseil ne se donne que si le positionnement n'est pas atteint. */
  brouillonDeDiscipline(e, analyse, n, etendue) {
    const { bilan, position, codes, forts, faibles, points } = analyse,
      numeroTranche = trancheDesPhrases(bilan.pourcentage, position),
      contexte = { N: e, en: analyse.dansUnePhrase, dit: false },
      fortsCites = forts.slice(0, etendue.forts),
      faiblesCites = faibles.slice(0, etendue.faibles),
      evaluesCites = points.slice(0, etendue.evalues);
    const ouvertures = phrasesSansDementi(TRANCHES[numeroTranche].ouvD, codes, position !== bilan.positionnement),
      conseils = conseilsPourLesPoints(faiblesCites.length ? faiblesCites : evaluesCites),
      avecConseil = etendue.conseil && ["NA", "PA"].includes(position);
    return [
      this.tpl(ouvertures, n, contexte),
      this.ceQuiAEteEvalue(analyse, evaluesCites, n),
      this.phraseDesPoints(fortsCites, { seul: PROPOS.fortUnique, plusieurs: PROPOS.forts }, n + 1),
      this.phraseDesPoints(faiblesCites, { seul: PROPOS.faibleUnique, plusieurs: PROPOS.faibles }, n + 2),
      etendue.evolution ? this.phraseEvolution(analyse.evol, numeroTranche, n, SEUILS_EVOLUTION_DISCIPLINE) : "",
      avecConseil ? this.tpl(conseils, n, contexte) : "",
    ]
      .filter(Boolean)
      .join(" ");
  },
  /** Une liste de points après deux-points (« Points forts : … ; … ») ; vide s'il n'y en a pas. */
  phraseDesPoints(points, { seul, plusieurs }, n) {
    if (!points.length) return "";
    return this.tpl(points.length > 1 ? plusieurs : seul, n, {}, { L: points.map(({ nom }) => nom).join(" ; ") });
  },
  /** Ce que les évaluations ont porté, quand aucun point fort ni point à consolider ne ressort : le brouillon nomme ce qui a
   *  été évalué, et rien d'autre. Vide s'il y a déjà des points à citer.
   *  @param {AnalyseDeDiscipline} analyse @param {PointDuBilan[]} cites ceux que le brouillon a la place de nommer
   *  @param {number} n @returns {string}
   */
  ceQuiAEteEvalue({ points, forts, faibles }, cites, n) {
    if (forts.length || faibles.length) return "";
    const modeles =
      points.length > cites.length
        ? { seul: PROPOS.evaluesEntreAutres, plusieurs: PROPOS.evaluesEntreAutres }
        : { seul: PROPOS.evalueUnique, plusieurs: PROPOS.evalues };
    return this.phraseDesPoints(cites, modeles, n + 1);
  },
  /** Ce sur quoi s'appuie la proposition d'une discipline : réussite, positionnement, points forts, à consolider,
   *  évolution et absences.
   *  @param {AnalyseDeDiscipline} analyse
   *  @param {Tranche} bande
   *  @param {string | undefined} man
   *  @param {number} i
   *  @returns {string[]}
   */
  raisonsDiscipline(analyse, bande, man, i) {
    const resultats = Resultats,
      position = analyse.bilan.positionnement,
      pluriel = analyse.bilan.n > 1 ? "s" : "",
      choisi = man && man !== analyse.bilan.positionnement ? ` (livret : ${resultats.sig(man)}, choisi)` : "";
    return /** @type {string[]} */ (
      [
        `${analyse.bilan.n} évaluation${pluriel} · réussite ${resultats.pourcentageTexte(analyse.bilan.pourcentage)} (tranche ${bande.nom}) · positionnement ${resultats.sig(position)}${choisi}`,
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
        analyse.tues && raisonDesTues(analyse.tues),
      ].filter(Boolean)
    );
  },
  /** La phrase sur l'évolution depuis la période d'avant : une montée nette, ou un recul net (signalé plus tôt quand
   *  les acquis sont fragiles, tranches 1 à 3) ; rien sinon.
   *  @param {number|null} evol l'écart de réussite avec la période d'avant (null : pas de période d'avant)
   *  @param {number} numeroTranche @param {number} n
   *  @param {{monte: number, reculFragile: number, recul: number}} seuils les écarts qui comptent @returns {string} */
  phraseEvolution(evol, numeroTranche, n, seuils) {
    if (evol == null) return "";
    if (evol >= seuils.monte) return this.pick(PROPOS.monte, n);
    if (evol <= (numeroTranche <= 3 ? seuils.reculFragile : seuils.recul)) return this.pick(PROPOS.baisse, n);
    return "";
  },
  /** La plus belle réussite (top) et le point le plus urgent (bas), au niveau des domaines ou des compétences.
   *  @param {AnalyseParDiscipline[]} analyses
   *  @returns {{top?: PointDeLaGenerale, bas?: PointDeLaGenerale}}
   */
  pointsExtremes(analyses) {
    const { avecD, valeurs } = Resultats.reg();
    const tous = (/** @type {"forts" | "faibles"} */ lesquels) =>
      analyses.flatMap(discipline => discipline.detail[lesquels].map(point => ({ ...point, discipline })));
    const top = tous("forts")
      .filter(({ niveau, moyenne }) => niveau === "D" || (!avecD && moyenne >= valeurs.A / 100))
      .sort(
        (premier, second) => second.moyenne - premier.moyenne || second.evaluees.length - premier.evaluees.length
      )[0];
    const bas = tous("faibles")
      .filter(({ niveau }) => niveau === "NA")
      .sort(
        (premier, second) => premier.moyenne - second.moyenne || second.evaluees.length - premier.evaluees.length
      )[0];
    return { top, bas };
  },
  /** Le nom d'un point dans l'appréciation générale : seul (« la géométrie »), sauf en langue vivante, où « saluer quelqu'un »
   *  ne dirait pas dans quelle langue. */
  nomDansLaGenerale({ nom, discipline }) {
    return discipline.x.k === "anglais" ? `${nom} (${discipline.detail.dansUnePhrase})` : nom;
  },
  /** Les disciplines nettement au-dessus (3 au plus) ou au-dessous (2 au plus) de la réussite d'ensemble, sans contredire
   *  leur positionnement : une discipline que l'enseignant a mise en « non atteint » n'est pas une réussite.
   *  @param {AnalyseParDiscipline[]} analyses l'analyse de chaque discipline (detail.reussite : la réussite suivie)
   *  @param {number} ensemble la réussite de l'élève toutes disciplines confondues (0 à 1)
   *  @returns {{forts: AnalyseParDiscipline[], faibles: AnalyseParDiscipline[]}} */
  disciplinesMarquantes(analyses, ensemble) {
    const reussite = (/** @type {AnalyseParDiscipline} */ analyse) => analyse.detail.reussite;
    const forts = analyses
      .filter(
        analyse =>
          ["A", "D"].includes(analyse.detail.position) &&
          reussite(analyse) >= 0.65 &&
          (reussite(analyse) >= 0.9 || reussite(analyse) >= ensemble + 0.05)
      )
      .sort((premier, second) => reussite(second) - reussite(premier))
      .slice(0, 3);
    const faibles = analyses
      .filter(
        analyse =>
          ["NA", "PA"].includes(analyse.detail.position) &&
          reussite(analyse) < 0.65 &&
          (reussite(analyse) < 0.35 || reussite(analyse) <= ensemble - 0.05)
      )
      .sort((premier, second) => reussite(premier) - reussite(second))
      .slice(0, 2);
    return { forts, faibles };
  },
  /** Une discipline nommée dans l'appréciation générale ; « Autre » n'y est pas « ce domaine », dont rien ne parle.
   *  @param {AnalyseParDiscipline} analyse @returns {string} */
  enDansLaGenerale({ x: discipline, detail }) {
    return discipline.k === "autre" ? "dans les autres activités" : detail.dansUnePhrase;
  },
  /** La phrase sur les absences, quand elles pèsent près d'un tiers des évaluations de la période ; vide sinon.
   *  @param {number} absences @param {number} evaluations le nombre d'évaluations faites @returns {string} */
  phraseAbsences(absences, evaluations) {
    if (!absences || absences < (absences + evaluations) * 0.3) return "";
    return (absences > 1 ? PROPOS.absG : PROPOS.absenceUnique)[0];
  },
  /** ---------- appréciation générale ----------
   *  @param {string} e
   *  @param {number} i
   *  @param {number} n
   *  @returns {PropositionDeTexte | null}
   */
  gen(e, i, n) {
    const resultats = Resultats,
      discs = disciplinesDeLaGenerale(i),
      analyses = /** @type {AnalyseParDiscipline[]} */ (
        discs
          .map(discipline => ({ x: discipline, detail: this.analyse(e, discipline.k, i) }))
          .filter(discipline => discipline.detail)
      );
    if (!analyses.length) return null;
    const bilan = /** @type {BilanDeResultats} */ (
        resultats.bilanDe(
          e,
          discs.flatMap(discipline => resultats.compsLsu(discipline.k, i))
        )
      ),
      suivi = /** @type {BilanDeResultats} */ (bilanSuivi(e, i)),
      extremes = this.pointsExtremes(analyses);
    const prev =
        i > 1
          ? resultats.bilanDe(
              e,
              discs.flatMap(discipline => resultats.compsLsu(discipline.k, i - 1))
            )
          : null,
      evol = prev ? bilan.pourcentage - prev.pourcentage : null;
    /* les absences de toutes les disciplines, même de celles que l'élève a entièrement manquées */
    const abs = discs
      .flatMap(discipline => resultats.compsLsu(discipline.k, i))
      .filter(({ id }) => resultats.codeDe(id, e) === "Abs").length;
    const ecartees = resultats
      .discsLsu(i)
      .filter(({ k: cle }) => !aUnBrouillon(cle) && resultats.bilanDe(e, resultats.compsLsu(cle, i)))
      .map(({ n: nom }) => nom);
    const lecture = { bilan, suivi, analyses, evol, abs, ecartees };
    return {
      texte: lePlusCompletQuiTient(
        [extremes, {}],
        points => this.brouillonGeneral(e, { ...lecture, ...points }, n),
        LSU_LIM.generale
      ),
      raisons: this.raisonsGenerale({ ...lecture, ...extremes }, i),
    };
  },
  /** Le brouillon de l'appréciation générale : ouverture, disciplines réussies, plus belle réussite, disciplines fragiles, point
   *  urgent, évolution, absences et fin. Les phrases suivent les positionnements du livret, choix de l'enseignant compris. */
  brouillonGeneral(e, { bilan, suivi, analyses, top, bas, evol, abs }, n) {
    const numeroTranche = trancheDesPhrases(suivi.pourcentage, suivi.positionnement),
      bande = TRANCHES[numeroTranche],
      contexte = { N: e, dit: false },
      codes = analyses.flatMap(({ detail }) => detail.codes);
    /* disciplines nettement au-dessus ou au-dessous de la réussite d'ensemble */
    const { forts, faibles } = this.disciplinesMarquantes(analyses, suivi.pourcentage);
    const enDisciplines = (/** @type {AnalyseParDiscipline[]} */ liste) =>
      this.liste(liste.map(entree => this.enDansLaGenerale(entree)));
    const ouvertures = phrasesSansDementi(bande.ouvG, codes, suivi.positionnement !== bilan.positionnement);
    return [
      this.tpl(ouvertures, n, contexte),
      forts.length ? this.tpl(PROPOS.fortsG, n + 1, contexte, { L: enDisciplines(forts) }) : "",
      top ? this.tpl(PROPOS.pointeG, n, contexte, { X: this.nomDansLaGenerale(top) }) : "",
      faibles.length ? this.tpl(PROPOS.faiblesG, n + 2, contexte, { L: enDisciplines(faibles) }) : "",
      bas ? this.tpl(PROPOS.prioriteG, n, contexte, { X: this.nomDansLaGenerale(bas) }) : "",
      this.phraseEvolution(evol, numeroTranche, n, { monte: 0.12, reculFragile: -0.12, recul: -0.22 }),
      this.phraseAbsences(abs, codes.length),
      this.pick(bande.finG, n + 1),
    ]
      .filter(Boolean)
      .join(" ");
  },
  /** Ce sur quoi s'appuie la proposition d'appréciation générale : ensemble, chaque discipline, plus belle réussite,
   *  point urgent, évolution et absences. @param {LectureDeLaGrille} lecture @param {number} i @returns {string[]} */
  raisonsGenerale({ bilan, suivi, analyses, top, bas, evol, abs, ecartees }, i) {
    const resultats = Resultats,
      bande = TRANCHES[tranche(bilan.pourcentage)],
      position = suivi.positionnement,
      choisi =
        position === bilan.positionnement ? "" : ` (livret : ${resultats.sig(position)}, d'après vos positionnements)`,
      positionnement = `positionnement ${resultats.sig(bilan.positionnement)}${choisi}`,
      reussite = (/** @type {AnalyseParDiscipline} */ analyse) => analyse.detail.bilan.pourcentage;
    return /** @type {string[]} */ (
      [
        `Ensemble : ${bilan.n} évaluation${bilan.n > 1 ? "s" : ""} · réussite ${resultats.pourcentageTexte(bilan.pourcentage)} (tranche ${bande.nom}) · ${positionnement}`,
        `Par discipline : ${analyses.map(analyse => `${analyse.x.n} ${resultats.pourcentageTexte(reussite(analyse))}`).join(" · ")}`,
        top && `Plus belle réussite : ${top.nom} (${this.enDansLaGenerale(top.discipline)})`,
        bas && `À revoir d'abord : ${bas.nom} (${this.enDansLaGenerale(bas.discipline)})`,
        evol != null && `Depuis ${resultats.perNom(i - 1)} : ${this.evolTxt(evol)} (réussite)`,
        abs && `Absences aux évaluations : ${abs}`,
        ...ecartees.map(raisonDuSilence),
        "À compléter avec vos observations : attitude, participation, autonomie (amorces).",
      ].filter(Boolean)
    );
  },
  /** Le brouillon d'un champ (k : « g » pour la générale, sinon une discipline) et ses raisons, prêts à lire : les espaces
   *  insécables y sont. `essai` donne une autre formulation. Rien si rien n'est évalué, ni pour une discipline sans brouillon.
   *  @param {string} e @param {string} k @param {number} i @param {number} [essai] @returns {PropositionDeTexte | null} */
  proposer(e, k, i, essai = 0) {
    if (!aUnBrouillon(k)) return null;
    const n = this.graine(e + "|" + k + "|" + i) + essai,
      proposition = k === "g" ? this.gen(e, i, n) : this.disc(e, k, i, n);
    return (
      proposition && {
        texte: typographieFrancaise(proposition.texte),
        raisons: proposition.raisons.map(typographieFrancaise),
      }
    );
  },
};

Propositions.declarerPartie(membresDeLAnalyse);
