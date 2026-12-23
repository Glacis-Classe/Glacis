/* Résultats · appréciations et informations du livret (LSU).
   - Appréciations : la générale (1 500 caractères au plus) et une par discipline (600 au plus), pour chaque élève et
     chaque période du livret. Deux façons d'écrire : élève par élève, ou discipline par discipline pour toute la
     classe. Le positionnement de chaque discipline est calculé d'après la grille (NA, PA, A, D) et peut être corrigé.
   - Informations du livret : école (UAI), classe, directeur ou directrice, enseignant ou enseignante, découpage et
     dates des périodes, INE et accompagnements (PAP, PPRE…) des élèves. Ce sont les informations qu'attend un import
     dans le LSU (notice « LSUN import bilan » V1.22) ; l'export du fichier d'import viendra plus tard.
   Un bilan est complet pour le livret avec une appréciation générale et au moins trois disciplines positionnées.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, actions,
     stockage), calendrier/ (les périodes), eleves/ (la liste de la classe) et propositions.js.
   Données : lit et écrit, dans resultats/resultats.json (Resultats.d et Resultats.ecrire), les appréciations (appr),
     les informations du livret (lsu) et les réglages de la notation (reglages) ; lit « cal » pour les dates des
     périodes ; ne lit que la classe des Réglages.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; déclare l'action « Fin de période » de l'assistant
     (Actions.declarer : dans les cinq derniers jours avant des vacances).
   Pourquoi ainsi : les gros gabarits (écran d'un élève, fenêtre du livret) sont coupés en petites méthodes qui rendent
     chacune un morceau de HTML ; la fenêtre « Réglages des résultats » vit à part, dans reglages-resultats.js. */
import { anneeScolaire, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { RES_DISC } from "./programme-cp.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").DisciplineDeResultats} Discipline */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./resultats.js").LivretLsu} LivretLsu */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats.js").PersonneDuLivret} PersonneDuLivret */
/** Un découpage de l'année dans le livret. @typedef {{lettre: string, n: string, periodes: number[][]}} DecoupageLsu */
/** Un champ d'appréciation : « g » (générale) ou la clé d'une discipline, puis l'élève. @typedef {[string, string]} ChampDAppreciation */
/** Ce que dit la pastille d'un élève : son état (« ok », « mi » ou vide) et son info-bulle. @typedef {{k: string, titre: string}} EtatDEleve */
/** Les bilans complets d'une période. @typedef {{ok: number, aFinir: number, n: number, texte: string}} CompteurDuLivret */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    _essai?: Record<string, number>,
 *    lsu: () => LivretLsu,
 *    decoupe: () => DecoupageLsu,
 *    perNom: (i: number) => string,
 *    perLsuDe: (periode: number) => number,
 *    appr: {(i: number, e: string, creer: true): Appreciation, (i: number, e: string, creer?: false): Appreciation | null},
 *    compsLsu: (disc: string, i: number) => Competence[],
 *    positionnementCalcule: (e: string, disc: string, i: number) => string,
 *    positionnementRetenu: (e: string, disc: string, i: number) => string,
 *    discsLsu: (i: number) => Discipline[],
 *    etatEleve: (e: string, i: number, discs: Discipline[]) => EtatDEleve,
 *    pastille: (e: string, i: number, discs: Discipline[]) => string,
 *    compteur: (i: number, discs: Discipline[]) => CompteurDuLivret,
 *    complet: (e: string, i: number, discs?: Discipline[]) => {generale: boolean, n: number, ok: boolean},
 *    datesCal: () => Array<{debut: string, fin: string}>,
 *    lsuManque: () => string[]}} MembresDesAppreciations */

/** @type {Array<[string, string]>} */
const LSU_ACC = [
  ["PAP", "Plan d'accompagnement personnalisé"],
  ["PAI", "Projet d'accueil individualisé"],
  ["PPRE", "Programme personnalisé de réussite éducative"],
  ["PPS", "Projet personnalisé de scolarisation"],
  ["ULIS", "Unité localisée pour l'inclusion scolaire"],
  ["UPE2A", "Unité pédagogique pour élèves allophones arrivants"],
  ["RASED", "Aide du réseau d'aides spécialisées (RASED)"],
];
/** Les découpages de l'année dans le livret (5 périodes, 3 trimestres, 2 semestres) et les périodes de l'appli (P1 à P5) qui composent chacun. */
/** @type {Record<number, DecoupageLsu>} */
const LSU_DECOUPE = {
  5: { lettre: "P", n: "5 périodes", periodes: [[1], [2], [3], [4], [5]] },
  3: { lettre: "T", n: "3 trimestres", periodes: [[1, 2], [3], [4, 5]] },
  2: {
    lettre: "S",
    n: "2 semestres",
    periodes: [
      [1, 2, 3],
      [4, 5],
    ],
  },
};
/** Le positionnement de chaque niveau dans le livret (NA, PA, A, D, non évalué), tel qu'il s'affiche dans les listes. */
const LSU_POS = {
  NA: "1 · objectifs non atteints",
  PA: "2 · partiellement atteints",
  A: "3 · atteints",
  D: "4 · dépassés",
  NE: "non évalué",
};
/* amorces et propositions : propositions.js */

/** @type {MembresDesAppreciations & ThisType<ResultatsComplet>} */
const membresDesAppreciations = {
  /* ---------- données du livret ---------- */
  lsu() {
    const donnees = this.donnees();
    donnees.lsu ||= /** @type {LivretLsu} */ ({});
    const livret = donnees.lsu;
    if (!LSU_DECOUPE[livret.nombrePeriodes]) livret.nombrePeriodes = 5;
    livret.direction ||= {};
    livret.enseignant ||= {};
    livret.eleves ||= {};
    livret.dates ||= [];
    return livret;
  },
  decoupe() {
    return LSU_DECOUPE[this.lsu().nombrePeriodes];
  },
  perNom(i) {
    return this.decoupe().lettre + i;
  },
  /* période du livret qui contient la période p de l'appli */
  perLsuDe(periode) {
    return this.decoupe().periodes.findIndex(groupe => groupe.includes(periode)) + 1;
  },
  /** Cherche l'appréciation d'un élève pour une période du livret ; `creer` la crée si elle n'existe pas. */
  appr(i, e, creer) {
    const donnees = this.donnees();
    if (!creer) return donnees.appr?.[i]?.[e] || null;
    donnees.appr ||= {};
    donnees.appr[i] ||= {};
    return (donnees.appr[i][e] ||= { generale: "", disciplines: {}, positionnements: {} });
  },
  /** Les compétences d'une discipline qui comptent pour la période du livret (celles sans période comptent
   *  toujours). */
  compsLsu(disc, i) {
    const periodes = this.decoupe().periodes[i - 1] || [];
    return this.donnees().competences.filter(
      competence =>
        competence.disc === disc &&
        (!competence.per?.length || competence.per.some(periode => periodes.includes(periode)))
    );
  },
  positionnementCalcule(e, disc, i) {
    return this.bilanDe(e, this.compsLsu(disc, i))?.positionnement || "";
  },
  positionnementRetenu(e, disc, i) {
    return this.appr(i, e)?.positionnements?.[disc] || this.positionnementCalcule(e, disc, i);
  },
  /* disciplines du livret pour une période : celles qui ont des compétences, ou déjà une appréciation */
  discsLsu(i) {
    const appreciations = Object.values(this.donnees().appr?.[i] || {});
    return RES_DISC.filter(
      discipline =>
        this.compsLsu(discipline.k, i).length ||
        appreciations.some(
          appreciation =>
            appreciation.disciplines?.[discipline.k]?.trim() || appreciation.positionnements?.[discipline.k]
        )
    );
  },
  /* pastille d'un élève : vide = pas fini ; orange = marqué « à finir » par l'enseignant (avec un rappel) ; vert = bilan complet */
  etatEleve(e, i, discs) {
    const appreciation = this.appr(i, e),
      etatComplet = this.complet(e, i, discs);
    if (appreciation?.rappel != null)
      return { k: "mi", titre: `À finir${appreciation.rappel ? " : " + appreciation.rappel : ""}` };
    if (etatComplet.ok)
      return { k: "ok", titre: "Bilan complet : appréciation générale et au moins trois disciplines positionnées" };
    const pluriel = etatComplet.n > 1 ? "s" : "",
      generale = etatComplet.generale ? "écrite" : "à écrire";
    return {
      k: "",
      titre: `Pas fini · appréciation générale : ${generale} · ${etatComplet.n} discipline${pluriel} positionnée${pluriel} (3 au moins)`,
    };
  },
  pastille(e, i, discs) {
    const etat = this.etatEleve(e, i, discs);
    return html`<i class="resultatsEtatAppreciation${etat.k ? " " + etat.k : ""}" title="${etat.titre}"></i>`;
  },
  /** Compte les bilans complets (« ok ») et à finir (« mi ») d'une période. */
  compteur(i, discs) {
    const listeEleves = eleves(),
      etats = listeEleves.map(eleve => this.etatEleve(eleve, i, discs).k),
      nombreOk = etats.filter(etat => etat === "ok").length,
      nombreAFinir = etats.filter(etat => etat === "mi").length;
    return {
      ok: nombreOk,
      aFinir: nombreAFinir,
      n: listeEleves.length,
      texte: `${nombreOk} / ${listeEleves.length} bilans complets${nombreAFinir ? ` · ${nombreAFinir} à finir` : ""}`,
    };
  },
  /** Dit si le bilan d'un élève est complet : appréciation générale écrite et au moins trois disciplines
   *  positionnées. */
  complet(e, i, discs = Resultats.discsLsu(i)) {
    const appreciation = this.appr(i, e),
      generale = !!appreciation?.generale?.trim(),
      n = discs.filter(discipline => {
        const position = this.positionnementRetenu(e, discipline.k, i);
        return position && position !== "NE";
      }).length;
    return { generale, n, ok: generale && n >= 3 };
  },
  /* dates des périodes d'après le calendrier de l'appli (rentrée, vacances, fin d'année) */
  datesCal() {
    let calendrier;
    try {
      calendrier = Calendrier.data();
    } catch {
      calendrier = Store.get("cal");
    }
    /** Ajoute « decalage » jours à une date (AAAA-MM-JJ). */
    const jourDecale = (/** @type {string} */ dateDepart, /** @type {number} */ decalage) => {
      const date = new Date(dateDepart + "T12:00:00");
      date.setDate(date.getDate() + decalage);
      return date.toISOString().slice(0, 10);
    };
    const vacances = (calendrier.vacances || [])
      .filter((/** @type {{nom: string}} */ periode) => !/pont|été/i.test(periode.nom))
      .sort((/** @type {{debut: string}} */ premier, /** @type {{debut: string}} */ second) =>
        premier.debut < second.debut ? -1 : 1
      );
    // une période commence le lendemain des vacances qui la précèdent (la première : à la rentrée)
    const debutDePeriode = (/** @type {number} */ numero) => {
      if (!numero) return calendrier.debut || "";
      return vacances[numero - 1] ? jourDecale(vacances[numero - 1].fin, 1) : "";
    };
    const periodesCal = [0, 1, 2, 3, 4].map(numero => ({
      debut: debutDePeriode(numero),
      fin: vacances[numero] ? jourDecale(vacances[numero].debut, -1) : calendrier.fin || "",
    }));
    return this.decoupe().periodes.map(groupe => ({
      debut: periodesCal[groupe[0] - 1].debut,
      fin: periodesCal[/** @type {number} */ (groupe.at(-1)) - 1].fin,
    }));
  },
  /* ce qui manque pour un import dans le livret */
  lsuManque() {
    const livret = this.lsu(),
      listeEleves = eleves(),
      manques = [];
    if (!/^\d{7}[A-Z]$/.test(livret.uai || "")) manques.push("l'UAI de l'école");
    if (!/^\d+$/.test(String(livret.idBe || ""))) manques.push("l'identifiant de la classe (ONDE)");
    if (!livret.direction.nom || !livret.direction.prenom) manques.push("le directeur ou la directrice");
    if (!livret.enseignant.nom || !livret.enseignant.prenom) manques.push("l'enseignant ou l'enseignante");
    if (this.decoupe().periodes.some((_, indice) => !livret.dates[indice]?.debut || !livret.dates[indice]?.fin))
      manques.push("les dates des périodes");
    const sansIne = listeEleves.filter(eleve => !/^[0-9A-Z]{11}$/.test(livret.eleves[eleve]?.ine || "")).length;
    if (sansIne) manques.push(`l'INE de ${sansIne} élève${sansIne > 1 ? "s" : ""}`);
    return manques;
  },
};
Resultats.declarerPartie(membresDesAppreciations);

/** Fin de période : les lignes sur le livret (bilans complets sur le nombre d'élèves, informations du LSU qui manquent). */
function lignesDuLivret(/** @type {ResultatsComplet} */ resultats, /** @type {number} */ i) {
  const lignes = [],
    compte = resultats.compteur(i, resultats.discsLsu(i));
  if (compte.n && compte.ok < compte.n) {
    const pluriel = compte.ok > 1 ? "s" : "";
    let aFinir = "";
    if (compte.aFinir) aFinir = `, dont ${compte.aFinir} marqué${compte.aFinir > 1 ? "s" : ""} « à finir »`;
    lignes.push(
      `${compte.ok} bilan${pluriel} du livret complet${pluriel} sur ${compte.n} (${resultats.perNom(i)})${aFinir}.`
    );
  }
  const manques = resultats.lsuManque();
  if (manques.length) lignes.push(`Pour l’import dans le LSU, il manque : ${manques.join(", ")}.`);
  return lignes;
}
/** Fin de période : le nombre de compétences de la période qui n'ont encore aucune évaluation. */
function competencesSansEvaluation(/** @type {Donnees} */ donnees, /** @type {number} */ periode) {
  return donnees.competences.filter(
    (/** @type {Competence} */ competence) =>
      (!competence.per?.length || competence.per.includes(periode)) &&
      !Object.values(donnees.evals?.[competence.id] || {}).some(valeur => valeur?.code)
  ).length;
}
/** Fin de période : la phrase sur les compétences jamais évaluées. */
function ligneSansEvaluation(/** @type {number} */ nombre) {
  const pluriel = nombre > 1 ? "s" : "",
    verbe = nombre > 1 ? "n’ont" : "n’a";
  return `${nombre} compétence${pluriel} de la période ${verbe} encore aucune évaluation.`;
}
/** Fin de période : la date des vacances, et ce que feront ensuite les rituels de maths. */
function phraseDesVacances(/** @type {{nom: string, debut: string}} */ vacances) {
  const nomDesVacances = vacances.nom.replace(/^Vacances/, "vacances");
  return (
    `Les ${nomDesVacances} commencent le ${dateTexte(dateDuTexte(vacances.debut))}. ` +
    "Après, les rituels de maths proposeront d’eux-mêmes les objectifs de la période suivante."
  );
}
/** Les gestes de la carte « Fin de période » : vers les appréciations (période du livret), vers la saisie (compétences non évaluées). */
function gestesDeFinDePeriode(/** @type {boolean} */ livret, /** @type {number} */ nombreSansEval) {
  const gestes = [];
  if (livret) gestes.push({ nom: "Appréciations et livret", icone: "bulle", faire: ouvrirResultatsSur("appr") });
  if (nombreSansEval)
    gestes.push({ nom: "Saisir des évaluations", icone: "resultats", faire: ouvrirResultatsSur("saisie") });
  return gestes;
}
/** Un geste de la carte « Fin de période » : ouvre l'onglet Résultats sur l'écran demandé. */
const ouvrirResultatsSur = (/** @type {string} */ nomVue) => async () => {
  await Resultats.ouvrir();
  if (vue === "res" && Resultats.vue !== nomVue) {
    Resultats.choisirVue(nomVue);
    Resultats.rendre();
  }
};

/* ---------- Action de l'assistant (audit de l'assistant) : la fin de période ----------
   Un signal seulement (rien n'est écrit à la place de l'enseignant) : dans les cinq derniers jours de classe avant des
   vacances, ce qui reste pour le livret (bilans complets, informations du LSU) et les compétences de la période sans aucune
   évaluation. Seulement pour qui utilise Résultats ; aucun prénom dans la carte. Les rituels de maths, eux, passent seuls à
   la période suivante (RitProgression.periodeCalendrier). */
Actions.declarer({
  id: "fin-periode",
  rang: 120,
  nom: "Fin de période",
  icone: "bulle",
  priorite: 50,
  description:
    "Dans les cinq derniers jours de classe avant des vacances : rappelle les bilans du livret à finir, les informations du LSU qui manquent et les compétences de la période jamais évaluées.",
  /** Propose un rappel dans les cinq derniers jours de classe avant les vacances : bilans à finir et informations
   *  manquantes. */
  quand(/** @type {{dossier?: unknown, remp?: unknown}} */ situation) {
    if (!situation.dossier || situation.remp) return null;
    const resultats = Resultats,
      donnees = resultats.donnees();
    if (!donnees.competences?.length && !Object.keys(donnees.appr || {}).length) return null;
    const avantVacances = Calendrier.avantVacances(maintenant());
    if (!avantVacances || avantVacances.n < 1 || avantVacances.n > 5) return null;
    const periode = resultats.periodeActuelle(),
      i = resultats.perLsuDe(periode),
      livret = resultats.decoupe().periodes[i - 1]?.at(-1) === periode;
    // le livret n'est rappelé qu'à la dernière période de l'appli d'une période du livret
    const lignes = livret ? lignesDuLivret(resultats, i) : [];
    const nombreSansEval = competencesSansEvaluation(donnees, periode);
    if (nombreSansEval) lignes.push(ligneSansEvaluation(nombreSansEval));
    if (!lignes.length) return null;
    const pluriel = avantVacances.n > 1 ? "s" : "";
    return {
      cle: `fin-periode:${anneeScolaire(maintenant())}:P${periode}`,
      titre: `Fin de la période ${periode} : ${avantVacances.n} jour${pluriel} de classe avant les vacances`,
      raison: lignes.join(" ") + " " + phraseDesVacances(avantVacances.vac),
      gestes: gestesDeFinDePeriode(livret, nombreSansEval),
    };
  },
});

export { LSU_ACC, LSU_DECOUPE, LSU_POS };
