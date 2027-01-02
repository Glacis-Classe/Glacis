/* Résultats · appréciations et périodes du livret.
   - Appréciations : la générale (1 500 caractères au plus) et une par discipline (600 au plus), pour chaque élève et
     chaque période du livret. Deux façons d'écrire : élève par élève, ou discipline par discipline pour toute la
     classe. Le positionnement de chaque discipline est calculé d'après la grille (NA, PA, A, D) et peut être corrigé.
   - Périodes du livret : le découpage de l'année choisi par l'école (5 périodes, 3 trimestres, 2 semestres).
   Un bilan est complet pour le livret avec une appréciation générale et au moins trois disciplines positionnées.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (actions, messages,
     page), calendrier/ (les vacances) et eleves/ (la liste de la classe).
   Données : lit et écrit, dans resultats/resultats.json (Resultats.d et Resultats.ecrire), les appréciations (appr),
     le découpage du livret (lsu) et les réglages de la notation (reglages).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; déclare l'action « Fin de période » de l'assistant
     (Actions.declarer : dans les cinq derniers jours avant des vacances).
   Pourquoi ainsi : l'écran vit à part, dans appreciations-ecran.js, et la fenêtre « Réglages des résultats » dans
     reglages-resultats.js. Glacis n'envoie rien au livret scolaire unique : il ne demande donc ni l'INE, ni les
     accompagnements, ni les noms de l'école ; ce qu'une ancienne version avait enregistré est effacé par
     informations-lsu-retirees.js. */
import { anneeScolaire, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { eleves, estUnEleve } from "../eleves/eleves-et-appel.js";
import { cleDeLaPeriode, lettreDuDecoupage, LSU_DECOUPE, textesDesAutresDecoupages } from "./decoupages.js";
import { RES_DISC } from "./programme-cp.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").DisciplineDeResultats} Discipline */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./resultats.js").LivretLsu} LivretLsu */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./decoupages.js").DecoupageLsu} DecoupageLsu */
/** Un champ d'appréciation : « g » (générale) ou la clé d'une discipline, puis l'élève. @typedef {[string, string]} ChampDAppreciation */
/** Ce que dit la pastille d'un élève : son état (« ok », « mi » ou vide) et son info-bulle. @typedef {{k: string, titre: string}} EtatDEleve */
/** Les bilans complets d'une période. @typedef {{ok: number, aFinir: number, n: number, texte: string}} CompteurDuLivret */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    _essai?: Record<string, number>,
 *    lsu: () => LivretLsu,
 *    decoupe: () => DecoupageLsu,
 *    perNom: (i: number) => string,
 *    perLsuDe: (periode: number) => number,
 *    appr: {(i: number | string, e: string, creer: true): Appreciation, (i: number | string, e: string, creer?: false): Appreciation | null},
 *    compsLsu: (disc: string, i: number) => Competence[],
 *    positionnementCalcule: (e: string, disc: string, i: number) => string,
 *    positionnementRetenu: (e: string, disc: string, i: number) => string,
 *    discsLsu: (i: number) => Discipline[],
 *    etatEleve: (e: string, i: number, discs: Discipline[]) => EtatDEleve,
 *    pastille: (e: string, i: number, discs: Discipline[]) => string,
 *    compteur: (i: number, discs: Discipline[]) => CompteurDuLivret,
 *    complet: (e: string, i: number, discs?: Discipline[]) => {generale: boolean, n: number, ok: boolean}}} MembresDesAppreciations */

/** Le positionnement de chaque niveau dans le livret (NA, PA, A, D, non évalué), tel qu'il s'affiche dans les listes. */
const LSU_POS = {
  NA: "1 · objectifs non atteints",
  PA: "2 · partiellement atteints",
  A: "3 · atteints",
  D: "4 · dépassés",
  NE: "non évalué",
};
/** Écrit un texte dans un champ d'appréciation, seulement s'il y tient en entier : une phrase coupée partirait telle quelle dans
 *  le livret. Sinon, le champ ne change pas et un message dit combien de place il manque. Le texte passe par l'annulation du
 *  navigateur : Ctrl+Z dans la case remet ce qui était écrit.
 *  @param {HTMLTextAreaElement} zoneTexte @param {string} texte tout le contenu voulu @returns {boolean} le texte est écrit */
function ecrireDansLeChamp(zoneTexte, texte) {
  const enTrop = texte.length - zoneTexte.maxLength;
  if (enTrop > 0) {
    const pluriel = enTrop > 1 ? "s" : "";
    toast(
      `Cette phrase ne tient pas dans le champ (${zoneTexte.maxLength} caractères au plus) : ${enTrop} caractère${pluriel} de trop. Raccourcissez votre texte, puis recommencez.`,
      "warn",
      7000
    );
    return false;
  }
  zoneTexte.focus();
  zoneTexte.select();
  if (!document.execCommand("insertText", false, texte)) {
    zoneTexte.value = texte;
    zoneTexte.oninput?.(new InputEvent("input"));
  }
  return true;
}
/* amorces : propositions-menu.js ; propositions : propositions-analyse.js */

/** @type {MembresDesAppreciations & ThisType<ResultatsComplet>} */
const membresDesAppreciations = {
  /* ---------- données du livret ---------- */
  lsu() {
    return this.donnees().lsu;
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
  /** Cherche l'appréciation d'un élève pour une période du livret : son numéro, ou son nom (« P1 »), qui la désigne encore si un
   *  autre poste change de découpage pendant qu'on écrit ; `creer` : c'est pour y écrire, elle est créée si elle n'existe pas et dit
   *  son découpage. Pour un prénom qui n'est plus celui d'un élève, celle qui est rendue n'entre pas dans les résultats : ce
   *  qu'on y écrit s'oublie. */
  appr(i, e, creer) {
    const donnees = this.donnees(),
      [, lettre, numero] = /^([PTS])(\d)$/.exec(String(i)) || [],
      cle = lettre ? cleDeLaPeriode(donnees, lettre, Number(numero)) : i,
      existante = donnees.appr?.[cle]?.[e] || null;
    if (!creer) return existante;
    const decoupage = lettre || lettreDuDecoupage(donnees);
    if (existante) return Object.assign(existante, { decoupage });
    /** @type {Appreciation} */
    const nouvelle = { generale: "", disciplines: {}, positionnements: {}, decoupage };
    if (!estUnEleve(e)) return nouvelle;
    donnees.appr ||= {};
    donnees.appr[cle] ||= {};
    return (donnees.appr[cle][e] = nouvelle);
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
  /* disciplines du livret pour une période : celles qui ont des compétences, ou déjà une appréciation (dans un autre découpage aussi :
     elle se relit sous le champ) */
  discsLsu(i) {
    const appreciations = Object.values(this.donnees().appr?.[i] || {});
    return RES_DISC.filter(
      discipline =>
        this.compsLsu(discipline.k, i).length ||
        appreciations.some(
          appreciation =>
            appreciation.disciplines?.[discipline.k]?.trim() || appreciation.positionnements?.[discipline.k]
        ) ||
        eleves().some(eleve => textesDesAutresDecoupages(this.donnees(), i, eleve, discipline.k).length)
    );
  },
  /* pastille d'un élève : vide = pas fini ; orange = marqué « à finir » par l'enseignant (avec un rappel) ; vert = bilan complet */
  etatEleve(e, i, discs) {
    const appreciation = this.appr(i, e),
      etatComplet = this.complet(e, i, discs),
      observe = this.nombreObservations(e, this.donnees().competences) > 0, // en maternelle
      positionnees = observe ? "positionnées ou observées" : "positionnées";
    if (appreciation?.rappel != null)
      return { k: "mi", titre: `À finir${appreciation.rappel ? " : " + appreciation.rappel : ""}` };
    if (etatComplet.ok)
      return { k: "ok", titre: `Bilan complet : appréciation générale et au moins trois disciplines ${positionnees}` };
    const disciplines =
        etatComplet.n > 1 ? `disciplines ${positionnees}` : `discipline ${positionnees.replaceAll("ées", "ée")}`,
      generale = etatComplet.generale ? "écrite" : "à écrire";
    return {
      k: "",
      titre: `Pas fini · appréciation générale : ${generale} · ${etatComplet.n} ${disciplines} (3 au moins)`,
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
   *  positionnées, ou observées en maternelle. */
  complet(e, i, discs = Resultats.discsLsu(i)) {
    const appreciation = this.appr(i, e),
      generale = !!appreciation?.generale?.trim(),
      n = discs.filter(discipline => {
        const position = this.positionnementRetenu(e, discipline.k, i);
        return (position && position !== "NE") || this.nombreObservations(e, this.compsLsu(discipline.k, i));
      }).length;
    return { generale, n, ok: generale && n >= 3 };
  },
};
Resultats.declarerPartie(membresDesAppreciations);

/** Fin de période : la ligne sur le livret (bilans complets sur le nombre d'élèves), vide quand tous le sont. */
function ligneDuLivret(/** @type {ResultatsComplet} */ resultats, /** @type {number} */ i) {
  const compte = resultats.compteur(i, resultats.discsLsu(i));
  if (compte.ok === compte.n) return "";
  const pluriel = compte.ok > 1 ? "s" : "";
  let aFinir = "";
  if (compte.aFinir) aFinir = `, dont ${compte.aFinir} marqué${compte.aFinir > 1 ? "s" : ""} « à finir »`;
  return `${compte.ok} bilan${pluriel} du livret complet${pluriel} sur ${compte.n} (${resultats.perNom(i)})${aFinir}.`;
}
/** Fin de période : le nombre de compétences de la période qui n'ont encore ni évaluation, ni observation, ni séance faite. */
function competencesSansEvaluation(/** @type {Donnees} */ donnees, /** @type {number} */ periode) {
  return donnees.competences.filter(
    (/** @type {Competence} */ competence) =>
      (!competence.per?.length || competence.per.includes(periode)) &&
      !competence.seance &&
      !Object.values(donnees.evals?.[competence.id] || {}).some(valeur => valeur?.code || valeur?.observation)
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
   vacances, les bilans du livret qui restent à finir et les compétences de la période sans aucune évaluation. Seulement
   pour qui utilise Résultats ; aucun prénom dans la carte. Les rituels de maths, eux, passent seuls à la période suivante
   (RitProgression.periodeCalendrier). */
Actions.declarer({
  id: "fin-periode",
  rang: 120,
  nom: "Fin de période",
  icone: "bulle",
  priorite: 50,
  description:
    "Dans les cinq derniers jours de classe avant des vacances : rappelle les bilans du livret à finir et les " +
    "compétences de la période jamais évaluées.",
  /** Propose un rappel dans les cinq derniers jours de classe avant les vacances : bilans à finir et compétences jamais
   *  évaluées. */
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
    const lignes = [livret ? ligneDuLivret(resultats, i) : ""].filter(Boolean);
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

export { LSU_POS, ecrireDansLeChamp };
