/* Résultats · propositions : l'analyse de la grille d'un élève et la fabrication du brouillon. Pour une période du
   livret : niveau d'ensemble, domaines ou compétences réussis, ce qui reste à consolider, évolution depuis la période
   précédente, absences, accompagnement. Chaque proposition dit sur quoi elle s'appuie.
   Couche : fonctions (resultats/), partie de Propositions (voir propositions.js, `declarerPartie`). Emploie Resultats
     (la grille, les réglages, les limites du livret), les amorces et les tranches.
   Données : lit la grille de l'élève (Resultats.donnees) ; n'écrit rien : l'enseignant relit et c'est
     appreciations-redaction.js qui l'enregistre.
   Accroches : `Propositions.proposer(e, k, i, essai)` donne un brouillon (appréciation générale « g » ou d'une
     discipline) avec ses raisons ; `analyse`, `phraseEvolution` et `raisonsDiscipline` sont aussi lues par les tests.
   Pourquoi ainsi : sortie de propositions.js (plus de 400 lignes de code) ; elle ajoute ses membres à Propositions
     par declarerPartie, comme les écrans s'ajoutent à Resultats. */
import { AMORCES_D, DISC_EN, PROPOS, SEUILS_EVOLUTION_DISCIPLINE } from "./propositions-amorces.js";
import { Propositions, tranche, TRANCHES } from "./propositions.js";
import { LSU_LIM, Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").DisciplineDeResultats} Discipline */
/** @typedef {import("./resultats.js").BilanDeResultats} Bilan */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./propositions.js").ContexteDePhrase} ContexteDePhrase */
/** @typedef {import("./propositions.js").PropositionsComplet} PropositionsComplet */
/** @typedef {import("./propositions.js").Tranche} Tranche */
/** Un point du bilan d'une discipline : un domaine ou une compétence, sa moyenne (0 à 1) et son niveau.
 *  @typedef {{nom: string, moy: number, dom: boolean, n: number, niveau?: string, en?: string}} PointDuBilan */
/** Ce que dit la grille d'un élève dans une discipline. @typedef {{bilan: Bilan, forts: PointDuBilan[], faibles: PointDuBilan[],
 *  evol: number | null, abs: number, nEv: number}} AnalyseDeDiscipline */
/** L'analyse d'une discipline, avec la discipline. @typedef {{x: Discipline, detail: AnalyseDeDiscipline}} AnalyseParDiscipline */
/** Une proposition de brouillon, avec ce sur quoi elle s'appuie. @typedef {{texte: string, raisons: string[]}} PropositionDeTexte */
/** Ce que ces membres ajoutent à Propositions (voir propositions.js). @typedef {{
 *    analyse: (e: string, disc: string, i: number) => AnalyseDeDiscipline | null,
 *    disc: (e: string, k: string, i: number, n: number) => PropositionDeTexte | null,
 *    finEtDetailDiscipline: (analyse: AnalyseDeDiscipline, bande: Tranche, k: string, position: string, n: number) => {fin: string, detail: string},
 *    raisonsDiscipline: (analyse: AnalyseDeDiscipline, bande: Tranche, man: string | undefined, i: number) => string[],
 *    phraseEvolution: (evol: number | null, numeroTranche: number, n: number, seuils: {monte: number, reculFragile: number, recul: number}) => string,
 *    pointsExtremes: (analyses: AnalyseParDiscipline[]) => {top?: PointDuBilan, bas?: PointDuBilan},
 *    pointUrgent: (bas: PointDuBilan) => string,
 *    disciplinesMarquantes: (analyses: AnalyseParDiscipline[], ensemble: number) => {forts: AnalyseParDiscipline[], faibles: AnalyseParDiscipline[]},
 *    gen: (e: string, i: number, n: number) => PropositionDeTexte | null,
 *    raisonsGenerale: (lecture: {bilan: Bilan, bande: Tranche, position: string, analyses: AnalyseParDiscipline[], top?: PointDuBilan,
 *      bas?: PointDuBilan, evol: number | null, abs: number, acc: string[]}, i: number) => string[],
 *    proposer: (e: string, k: string, i: number, essai?: number) => PropositionDeTexte | null}} MembresDeLAnalyse */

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
    const evaluees = competences
        .map(competence => ({ competence, valeur: resultats.codeDe(competence.id, e) }))
        .filter(competence => competence.valeur && competence.valeur !== "Abs"),
      abs = competences.filter(competence => resultats.codeDe(competence.id, e) === "Abs").length;
    /** @type {Map<string, Array<{competence: Competence, valeur: string}>>} */
    const doms = new Map();
    evaluees.forEach(evaluee => {
      const k = evaluee.competence.dom?.trim() || "";
      if (!doms.has(k)) doms.set(k, []);
      /** @type {Array<unknown>} */ (doms.get(k)).push(evaluee);
    });
    /** Un point du bilan : une compétence ou un domaine, sa moyenne et son niveau. @type {Array<{nom: string, moy: number, dom: boolean, n: number, niveau?: string}>} */
    const items = [];
    const parDom = [...doms.keys()].filter(Boolean).length >= 2;
    const valeur = (/** @type {string} */ note) => (resultats.reg().valeurs[note] ?? 0) / 100,
      moy = (/** @type {Array<{valeur: string}>} */ moyenne) =>
        moyenne.reduce((/** @type {number} */ cumul, resultat) => cumul + valeur(resultat.valeur), 0) / moyenne.length;
    const point = (/** @type {Competence} */ competence, /** @type {number} */ moyenne) => ({
      nom: this.nomComp(competence.lib),
      moy: moyenne,
      dom: false,
      n: 1,
    });
    if (parDom)
      for (const [k, liste] of doms) {
        if (k && liste.length >= 2) items.push({ nom: this.nomDom(k), moy: moy(liste), dom: true, n: liste.length });
        else liste.forEach(resultat => items.push(point(resultat.competence, valeur(resultat.valeur))));
      }
    else evaluees.forEach(evaluee => items.push(point(evaluee.competence, valeur(evaluee.valeur))));
    items.forEach(item => (item.niveau = resultats.niveau(item.moy)));
    /* points forts et points à consolider, relatifs au niveau de l'élève */
    const forts = items
      .filter(
        item =>
          ["A", "D"].includes(/** @type {string} */ (item.niveau)) &&
          (item.niveau === "D" || item.moy >= bilan.pourcentage + 0.08)
      )
      .sort((premier, second) => second.moy - premier.moy || second.n - premier.n);
    const faibles = items
      .filter(
        item =>
          ["NA", "PA"].includes(/** @type {string} */ (item.niveau)) &&
          (item.niveau === "NA" || item.moy <= bilan.pourcentage - 0.08)
      )
      .sort((premier, second) => premier.moy - second.moy || second.n - premier.n);
    /* une compétence non atteinte au sein d'un domaine réussi mérite d'être citée */
    if (parDom)
      evaluees
        .filter(
          evaluee =>
            evaluee.valeur === "NA" &&
            evaluee.competence.dom?.trim() &&
            /** @type {unknown[]} */ (doms.get(evaluee.competence.dom.trim())).length >= 2
        )
        .forEach(evaluee => {
          if (
            !faibles.some(faible => faible.nom === this.nomDom(/** @type {string} */ (evaluee.competence.dom).trim()))
          )
            faibles.push({ ...point(evaluee.competence, valeur("NA")), niveau: "NA" });
        });
    const precedent = i > 1 ? resultats.bilanDe(e, resultats.compsLsu(disc, i - 1)) : null;
    return {
      bilan,
      forts,
      faibles,
      evol: precedent ? bilan.pourcentage - precedent.pourcentage : null,
      abs,
      nEv: evaluees.length,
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
    const resultats = Resultats,
      analyse = this.analyse(e, k, i);
    if (!analyse) return null;
    /* les phrases suivent le pourcentage de réussite (tranches de TRANCHES), pas seulement le positionnement */
    const man = resultats.appr(i, e)?.positionnements?.[k],
      position = analyse.bilan.positionnement,
      discEn = DISC_EN[k] || "",
      numeroTranche = tranche(analyse.bilan.pourcentage),
      bande = TRANCHES[numeroTranche];
    /** @type {ContexteDePhrase} */
    let contexte;
    /** Écrit la phrase d'une liste de points : avec des noms de domaines ou avec des compétences, selon ce que
     *  contient la liste. */
    const phrase = (
      /** @type {PointDuBilan[]} */ elements,
      /** @type {string[]} */ avecEn,
      /** @type {string[]} */ deuxPoints,
      x = 0
    ) => {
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
   *  ni point à consolider à citer.
   *  @param {AnalyseDeDiscipline} analyse
   *  @param {Tranche} bande
   *  @param {string} k
   *  @param {string} position
   *  @param {number} n
   *  @returns {{fin: string, detail: string}}
   */
  finEtDetailDiscipline(analyse, bande, k, position, n) {
    const fin = bande.finD
      ? this.pick(bande.finD, n)
      : this.pick(AMORCES_D[k]?.conseils || AMORCES_D.commun.conseils, n + 3);
    const detail =
      !analyse.forts.length && !analyse.faibles.length ? this.pick(AMORCES_D[k]?.[position] || [], n + 1) || "" : "";
    return { fin, detail };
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
   *  @returns {{top?: PointDuBilan, bas?: PointDuBilan}}
   */
  pointsExtremes(analyses) {
    const resultats = Resultats;
    const top = analyses
      .flatMap(analyse =>
        analyse.detail.forts
          .filter(
            force => force.niveau === "D" || (!resultats.reg().avecD && force.moy >= resultats.reg().valeurs.A / 100)
          )
          .map(force => ({ ...force, en: DISC_EN[analyse.x.k] }))
      )
      .sort((premier, second) => second.moy - premier.moy || second.n - premier.n)[0];
    const bas = analyses
      .flatMap(analyse =>
        analyse.detail.faibles
          .filter(faible => faible.niveau === "NA")
          .map(faible => ({ ...faible, en: DISC_EN[analyse.x.k] }))
      )
      .sort((premier, second) => premier.moy - second.moy || second.n - premier.n)[0];
    return { top, bas };
  },
  /** Le point le plus urgent dans une phrase : un domaine se nomme seul, une compétence avec sa discipline.
   *  @param {PointDuBilan} bas
   *  @returns {string}
   */
  pointUrgent(bas) {
    return bas.dom ? bas.nom : `${bas.nom} ${bas.en}`;
  },
  /** Les disciplines nettement au-dessus (3 au plus) ou au-dessous (2 au plus) de la réussite d'ensemble.
   *  @param {AnalyseParDiscipline[]} analyses l'analyse de chaque discipline (detail.bilan.pourcentage : sa réussite)
   *  @param {number} ensemble la réussite de l'élève toutes disciplines confondues (0 à 1)
   *  @returns {{forts: AnalyseParDiscipline[], faibles: AnalyseParDiscipline[]}} */
  disciplinesMarquantes(analyses, ensemble) {
    const reussite = (/** @type {AnalyseParDiscipline} */ analyse) => analyse.detail.bilan.pourcentage;
    const forts = analyses
      .filter(
        analyse => reussite(analyse) >= 0.65 && (reussite(analyse) >= 0.9 || reussite(analyse) >= ensemble + 0.05)
      )
      .sort((premier, second) => second.detail.bilan.pourcentage - premier.detail.bilan.pourcentage)
      .slice(0, 3);
    const faibles = analyses
      .filter(analyse => reussite(analyse) < 0.65 && (reussite(analyse) < 0.35 || reussite(analyse) <= ensemble - 0.05))
      .sort((premier, second) => premier.detail.bilan.pourcentage - second.detail.bilan.pourcentage)
      .slice(0, 2);
    return { forts, faibles };
  },
  /** ---------- appréciation générale ----------
   *  @param {string} e
   *  @param {number} i
   *  @param {number} n
   *  @returns {PropositionDeTexte | null}
   */
  gen(e, i, n) {
    const resultats = Resultats,
      discs = resultats.discsLsu(i),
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
      position = bilan.positionnement,
      numeroTranche = tranche(bilan.pourcentage),
      bande = TRANCHES[numeroTranche],
      contexte = { N: e, dit: false };
    /* disciplines nettement au-dessus ou au-dessous de la réussite d'ensemble */
    const { forts, faibles } = this.disciplinesMarquantes(analyses, bilan.pourcentage);
    const enDisciplines = (/** @type {AnalyseParDiscipline[]} */ liste) =>
      this.liste(liste.map(entree => DISC_EN[entree.x.k]));
    const { top, bas } = this.pointsExtremes(analyses);
    const prev =
        i > 1
          ? resultats.bilanDe(
              e,
              discs.flatMap(discipline => resultats.compsLsu(discipline.k, i - 1))
            )
          : null,
      evol = prev ? bilan.pourcentage - prev.pourcentage : null;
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
   *  point urgent, évolution, absences et accompagnement.
   *  @param {{bilan: Bilan, bande: Tranche, position: string, analyses: AnalyseParDiscipline[], top?: PointDuBilan,
   *    bas?: PointDuBilan, evol: number | null, abs: number, acc: string[]}} lecture @param {number} i @returns {string[]} */
  raisonsGenerale({ bilan, bande, position, analyses, top, bas, evol, abs, acc }, i) {
    const resultats = Resultats,
      reussite = (/** @type {AnalyseParDiscipline} */ analyse) => analyse.detail.bilan.pourcentage;
    return /** @type {string[]} */ (
      [
        `Ensemble : ${bilan.n} évaluations · réussite ${resultats.pourcentageTexte(bilan.pourcentage)} (tranche ${bande.nom}) · positionnement ${resultats.sig(position)}`,
        `Par discipline : ${analyses.map(analyse => `${analyse.x.n} ${resultats.pourcentageTexte(reussite(analyse))}`).join(" · ")}`,
        top && `Plus belle réussite : ${top.nom} (${top.en})`,
        bas && `Le plus urgent : ${bas.nom} (${bas.en})`,
        evol != null && `Depuis ${resultats.perNom(i - 1)} : ${this.evolTxt(evol)} (réussite)`,
        abs && `Absences aux évaluations : ${abs}`,
        acc.length && `Accompagnement : ${acc.join(", ")}`,
        "À compléter avec vos observations : attitude, participation, autonomie (amorces).",
      ].filter(Boolean)
    );
  },
  /** @param {string} e @param {string} k @param {number} i @param {number} [essai] @returns {PropositionDeTexte | null} */
  proposer(e, k, i, essai = 0) {
    const n = this.graine(e + "|" + k + "|" + i) + essai;
    return k === "g" ? this.gen(e, i, n) : this.disc(e, k, i, n);
  },
};

Propositions.declarerPartie(membresDeLAnalyse);
