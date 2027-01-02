/* Onglet « Résultats » (barre de droite).
   - Saisie (resultats-saisie.js) : tout ce que recouvre « saisir des compétences ». « Évaluer » : une grille élèves ×
     compétences ; un clic fait défiler A → PA → NA → D → Abs → vide ; le clavier marche aussi (A, P, N, D, X) ; un
     clic sur un titre de colonne ouvre la compétence (libellé, domaine, périodes, lien au programme, remplissage,
     ordre, suppression) ; « + » en ajoute une. « Organiser » : la liste des compétences, discipline par discipline.
     Compétences depuis la banque PROG_TOUT (PS → CM2) ou libres.
   - Appréciations (appreciations.js) : générale et par discipline, pour chaque élève et chaque période du livret ;
     positionnements.
   - Bilan : par discipline et par élève (taux de réussite, positionnement NA/PA/A/D, note facultative sur 10 ou 20),
     fiche par élève avec ses appréciations, groupes de besoin par compétence ; impression ; classeur Excel lié
     (resultats-excel.js).
   Protégé par le code, s'il en existe un.
   Couche : fonctions (resultats/). Emploie coeur/ (vues, stockage, dialogues, code, visites, lanceur), eleves/ (la
     liste de la classe), documents/fiche-a4.js (impression) et les banques programme-cp.js et programmes-niveaux.js.
     Ses parties s'ajoutent à Resultats : resultats-saisie.js, propositions.js, appreciations.js, resultats-excel.js.
   Données : déclare resultats (resultats/resultats.json : competences, evals, note, niveaux, appr, lsu, reglages) ;
     Resultats.enregistrer est l'unique point d'écriture (le classeur lié et la configuration de la classe y passent)
     ; lit « cal » (calendrier) pour la période en cours. Les écrans changent une copie de travail (Resultats.donnees),
     enregistrée à chaque changement (Resultats.ecrire) ; elle est reprise dès que le dossier apporte une autre version.
   Accroches : déclare la vue « res » (protégée par le code), la visite guidée « resultats » et la fonction «
     Résultats » du lanceur ; les parties s'ajoutent par declarerPartie (resultats-excel.js y met Resultats.excel) ;
     Resultats.ecrire prévient le classeur Excel ; s'inscrit auprès d'ApresGeste pour redessiner l'écran quand le
     dossier a apporté d'autres résultats, ou quand la liste des élèves ou leur ordre a changé.
   Pourquoi ainsi : le module a été coupé (1 195 lignes de code) : la saisie est partie dans
     resultats-saisie.js, et le lien vers le classeur Excel est inversé (resultats-excel.js s'inscrit ici, ce module
     ne l'emploie plus). Aucune attente avant d'enregistrer : Store groupe déjà les écritures du dossier, et lui seul
     sait garder ce qui attend quand le dossier est rechargé ou que la page se ferme. */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { ApresGeste } from "../coeur/apres-geste.js";
import { Code } from "../coeur/code-protection.js";
import { DonneesFermees } from "../coeur/donnees-fermees.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { ModeRemplacant, modeRestreint } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { Lanceur } from "../coeur/lanceur.js";
import { ongletsDansLaBarre } from "../coeur/onglets.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerDonnee, Dossier, Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { declarerVisite, placerVisite } from "../coeur/visites.js";
import { afficherVue, declarerVue } from "../coeur/vues.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { bullesResultats } from "./aide.js";
import { choisirUnDecoupage, oublierLeDecoupageSuppose, rangerLesAppreciations } from "./decoupages.js";
import { RES_DISC } from "./programme-cp.js";
import { RES_NIV } from "./programmes-niveaux.js";

/** Une discipline de la banque (clé, nom, couleur). @typedef {{k: string, n: string, couleur: string}} DisciplineDeResultats */
/** Une compétence évaluée : son libellé, sa discipline, son domaine, les périodes où elle est travaillée, son lien au
 *  programme (`prog`, `niv`), son coefficient et, en vie affective, le jour de la séance faite avec la classe (`seance`). @typedef {{id: string, disc: string, lib: string, dom?: string,
 *  prog?: string, niv?: string, per?: number[], coef?: number, seance?: string}} Competence */
/** Une observation datée, en maternelle : le jour, et une phrase courte (« » : aucune). @typedef {{date: string, texte: string}} Observation */
/** Le code d'un élève pour une compétence, et le jour où il l'a reçu ; en maternelle, son observation, et un code vide s'il n'a pas de
 *  note d'avant. @typedef {{code: string, date: string, observation?: Observation}} Evaluation */
/** Les réglages de la notation (⚙) : valeur de chaque code en %, seuils du niveau, sigles, libellés, couleurs, coefficients,
 *  périodes calquées sur le livret, langue vivante de la classe (une clé de LANGUES). @typedef {{valeurs: Record<string, number>, seuils: Record<string, number>,
 *  libelles: Record<string, string>, sigles: Record<string, string>, couleurs: Record<string, string>, avecD: boolean,
 *  coef?: boolean, calquer?: boolean, note?: number, langue?: string}} ReglagesDeNotation */
/** L'appréciation d'un élève pour une période du livret : générale, par discipline, positionnements, rappel « à finir », lettre du
 *  découpage où elle a été écrite (« P », « T », « S » ; decoupages.js).
 *  @typedef {{generale: string, disciplines: Record<string, string>, positionnements: Record<string, string>,
 *  rappel?: string | null, decoupage?: string}} Appreciation */
/** Le livret scolaire : le découpage de l'année choisi par l'école (5, 3 ou 2 périodes). @typedef {{nombrePeriodes: number}} LivretLsu */
/** Les résultats enregistrés (resultats/resultats.json). `semestresSupposes` : deux semestres montrés à une classe neuve, sans
 *  être un choix : les compétences qu'elle avait alors (decoupages.js). @typedef {{competences: Competence[],
 *  evals: Record<string, Record<string, Evaluation>>, note: number, niveaux: string[] | null,
 *  appr: Record<string, Record<string, Appreciation>>, lsu: LivretLsu, semestresSupposes?: string[], reglages?: ReglagesDeNotation,
 *  suiviDuClasseur?: import("./resultats-excel-trace.js").SuiviDuClasseur}} DonneesDesResultats */
/** Le bilan d'un ensemble de compétences : nombre de codes comptés, réussite (0 à 1), niveau, note.
 *  @typedef {{n: number, pourcentage: number, positionnement: string, note: number}} BilanDeResultats */
/** Une période proposée : son nom et les périodes de l'appli qu'elle couvre. @typedef {{n: string, periodes: number[]}} PeriodeDeResultats */
/** Ce que les écrans de Résultats rendent à l'onglet (resultats-saisie.js, appreciations.js, reglages-resultats.js,
 *  propositions.js, resultats-excel.js) : tout `Resultats`. @typedef {MembresDeResultats &
 *  import("./resultats-saisie.js").MembresDeLaSaisie & import("./appreciations.js").MembresDesAppreciations & import("./appreciations-ecran.js").MembresDeLEcranDesAppreciations &
 *  import("./appreciations-redaction.js").MembresDeLaRedaction &
 *  import("./propositions-menu.js").MembresDesPropositions & import("./reglages-resultats.js").MembresDesReglages &
 *  import("./resultats-notation.js").MembresDeLaNotation & import("./resultats-competence.js").MembresDeLaCompetence & import("./resultats-pour-tous.js").MembresDePourTous &
 *  import("./resultats-organiser.js").MembresDeLOrganisation & import("./resultats-banque.js").MembresDeLaBanque & import("./resultats-bilan.js").MembresDuBilan &
 *  import("./observations.js").MembresDesObservations & import("./bilan-des-observations.js").MembresDuBilanDesObservations &
 *  {excel: import("./resultats-excel.js").MembresDuClasseur}} ResultatsComplet */
/** Les membres que ce module écrit lui-même (les autres viennent des parties). @typedef {{
 *    choisirVue: (nomVue: string) => void, retablir: (etat: EtatDe<ResultatsComplet>) => void,
 *    declarerPartie: (partie: object) => void,
 *    vue: string, mode: string, disc: string, per: number, sousVue: string, eleve: string | null,
 *    modeAppreciations: string, perA: number, discA: string, copieDeTravail?: DonneesDesResultats,
 *    versionCopiee?: DonneesDesResultats, dossierCopie?: string, ecranPerime: boolean, classeDessinee: string, suivreLeDossier: () => void,
 *    competence: (id: string) => Competence | undefined,
 *    donnees: () => DonneesDesResultats, enregistrer: (donnees: DonneesDesResultats) => void, ecrire: () => void,
 *    id: () => string, discInfo: (k: string) => DisciplineDeResultats, niveaux: () => string[],
 *    badgeNiv: (n?: string) => MorceauHtml | "", periodeActuelle: () => number,
 *    calque: () => boolean, pers: () => PeriodeDeResultats[], perApp: (per?: number) => number[], perCourante: () => number,
 *    perNomLong: (per?: number) => string, comps: (disc: string | null, per?: number) => Competence[],
 *    codeDe: (idCompetence: string, eleve: string) => string,
 *    ouvrir: () => Promise<void>, rendre: () => void, segPer: () => MorceauHtml, boutonsPer: (competence: Competence) => MorceauHtml[],
 *    basculerPer: (per: Set<number>, k: number) => boolean, lierPer: (barre: ElementDePage) => void,
 *    vide: (zone: ElementDePage, titre: string, texte: string) => void}} MembresDeResultats */

declarerDonnee("resultats", "resultats/resultats.json", {
  competences: [],
  evals: {},
  note: 0,
  niveaux: null,
  appr: {},
  lsu: {},
});
/* limites du livret (LSU), en caractères : l'appréciation générale (g) et celle d'une discipline (d) ; lues par les appréciations, les propositions et le classeur Excel */
/** Les limites du livret (LSU), en caractères : l'appréciation générale (`g`) et celle d'une discipline (`d`). */
const LSU_LIM = { generale: 1500, discipline: 600 };
/** Le libellé de chaque code (NA, PA, A, D, Abs) quand les réglages n'en donnent pas d'autre. */
/** @type {Record<string, string>} */
const RES_LIB = {
  NA: "Non atteint",
  PA: "Partiellement atteint",
  A: "Atteint",
  D: "Dépassé",
  Abs: "Absent ou non évalué",
};
/** Les couleurs des codes du modèle « Feu tricolore » (rouge, orange, vert, bleu).
 *  @type {Readonly<Record<string, string>>} */
const COULEURS_FEU_TRICOLORE = Object.freeze({ NA: "#d23b3b", PA: "#e07b00", A: "#1f9a4b", D: "#2f6fd6" });
/* modèles de notation, à choisir dans ⚙ puis à retoucher */
/** Les modèles de notation, à choisir dans ⚙ puis à retoucher : valeur de chaque code, seuils, sigles. */
/** @type {ModeleDeNotation[]} */
const RES_MODELES = [
  {
    nom: "Livret scolaire (LSU)",
    aide: "Non atteint, partiellement atteint, atteint, dépassé",
    sigles: { NA: "NA", PA: "PA", A: "A", D: "D", Abs: "Abs" },
    libelles: {
      NA: "Non atteint",
      PA: "Partiellement atteint",
      A: "Atteint",
      D: "Dépassé",
      Abs: "Absent ou non évalué",
    },
    couleurs: {},
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
  {
    nom: "Acquis, en cours, non acquis",
    aide: "Trois niveaux : NA, EC, A",
    sigles: { NA: "NA", PA: "EC", A: "A", D: "A+", Abs: "Abs" },
    libelles: { NA: "Non acquis", PA: "En cours d'acquisition", A: "Acquis", D: "Expert", Abs: "Absent" },
    couleurs: {},
    valeurs: { NA: 0, PA: 50, A: 100, D: 100 },
    seuils: { PA: 25, A: 75, D: 100 },
    avecD: false,
  },
  {
    nom: "Feu tricolore",
    aide: "Rouge, orange, vert (et bleu)",
    sigles: { NA: "R", PA: "O", A: "V", D: "B", Abs: "Abs" },
    libelles: {
      NA: "Rouge : pas encore",
      PA: "Orange : presque",
      A: "Vert : réussi",
      D: "Bleu : expert",
      Abs: "Absent",
    },
    couleurs: { ...COULEURS_FEU_TRICOLORE },
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
  {
    nom: "Visages",
    aide: "Pour que les élèves lisent leurs propres résultats",
    sigles: { NA: "😟", PA: "😐", A: "🙂", D: "😀", Abs: "Abs" },
    libelles: { NA: "Pas encore", PA: "Presque", A: "Réussi", D: "Très bien réussi", Abs: "Absent" },
    couleurs: {},
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
  {
    nom: "Lettres",
    aide: "D, C, B, A (A = le meilleur)",
    sigles: { NA: "D", PA: "C", A: "B", D: "A", Abs: "Abs" },
    libelles: { NA: "Insuffisant", PA: "Fragile", A: "Satisfaisant", D: "Très bien", Abs: "Absent" },
    couleurs: {},
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    seuils: { PA: 30, A: 65, D: 90 },
    avecD: true,
  },
];

/** Un modèle de notation de la liste RES_MODELES. @typedef {{nom: string, aide: string, sigles: Record<string, string>, libelles: Record<string, string>,
 *  couleurs: Record<string, string>, valeurs: Record<string, number>, seuils: Record<string, number>, avecD: boolean}} ModeleDeNotation */

/** Les trois boutons de droite de la barre des résultats : réglages, classeur Excel, aide. */
function boutonsDeDroiteHtml() {
  const titreReglages = "Réglages des résultats : notation, niveau, coefficients, note, périodes du livret";
  const reglages = html`<button class="rouageDeVue resultatsBoutonReglages" id="resultatsReglages" title="${titreReglages}">${svg("rouage")}</button>`,
    titreExcel = "Lier les résultats à un classeur Excel, importer ou exporter",
    excel = html`<button class="btn boutonMenuDeBarre resultatsBoutonExcel" id="resultatsLierExcel" title="${titreExcel}"><i class="iconeExcel">X</i>Excel</button>`,
    aide = html`<button class="rouageDeVue" id="resultatsBoutonAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>`;
  return html`${reglages}${excel}${aide}`;
}

/** Les élèves dans l'ordre choisi pour Résultats, en un texte à comparer. */
const classeADessiner = () => JSON.stringify(OrdreDesPrenoms.eleves("resultats"));

/** Où retrouver le curseur une fois la grille redessinée : la case où l'on tape les codes au clavier, celle du même élève même s'il a
 *  changé de ligne, ou le bouton « A pour tous » d'une compétence ; « » ailleurs. @param {HTMLElement | null} actif */
function placeDuCurseur(actif) {
  if (!actif) return "";
  const { pourTous, rangCompetence } = actif.dataset,
    ligne = /** @type {HTMLElement | null} */ (actif.closest("[data-ligne-de-l-eleve]")),
    eleve = ligne?.dataset.ligneDeLEleve;
  if (pourTous) return `[data-pour-tous="${CSS.escape(pourTous)}"]`;
  if (!rangCompetence || !eleve) return "";
  return `[data-ligne-de-l-eleve="${CSS.escape(eleve)}"] [data-rang-competence="${rangCompetence}"]`;
}

const RESULTATS = declarerEcranProtege("Résultats des élèves", { refermer: refermerLesResultats });
/** Glacis se verrouille : l'écran affiché demande le code ; caché derrière un autre, il se vide. */
function refermerLesResultats() {
  const conteneur = $("#vueResultats");
  if (conteneur?.classList.contains("hidden")) conteneur.replaceChildren();
  else Resultats.rendre();
}

/** L'onglet Résultats : compétences, évaluations, appréciations, bilan. Les parties écrites ailleurs s'y ajoutent par `Resultats.declarerPartie`. */
const Resultats = /** @type {ResultatsComplet & ThisType<ResultatsComplet>} */ ({
  /** L'écran de Résultats affiché (« saisie », « appreciations », « bilan ») ; ne redessine rien. @param {string} nomVue */
  choisirVue(nomVue) {
    this.vue = nomVue;
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {EtatDe<ResultatsComplet>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie de Resultats écrite dans un autre module (resultats/propositions.js, resultats/appreciations.js) y ajoute ses membres ; elle ne peut pas en remplacer un
   *  (règle « chacun chez soi » : jamais Object.assign(Resultats, …)). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Resultats.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  vue: "saisie",
  mode: "eval",
  disc: "francais",
  per: 0,
  sousVue: "classe",
  eleve: null,
  modeAppreciations: "eleve",
  perA: 0,
  discA: "g",
  /* ---------- données ---------- */
  /** Vrai quand l'écran a été dessiné avec une version des résultats qui n'est plus la bonne. */
  ecranPerime: false,
  /** Les élèves et leur ordre, tels qu'ils étaient au dernier dessin (classeADessiner). */
  classeDessinee: "",
  /** Les résultats, dans une copie de travail qu'on peut changer avant `ecrire`. Elle suit le dossier : dès que Store en a
   *  une autre version (dossier rechargé, autre poste, classe configurée), la copie est refaite. Ne pas garder ce qu'elle
   *  rend pendant une attente (une fenêtre ouverte) : le redemander après, sinon le changement irait dans une copie
   *  abandonnée. */
  donnees() {
    const enregistrees = /** @type {DonneesDesResultats} */ (Store.get("resultats"));
    const enAttente = Dossier.enAttente(),
      etat = `${enAttente} ${Dossier.donneesLues}`;
    if (this.copieDeTravail && this.versionCopiee === enregistrees && this.dossierCopie === etat)
      return this.copieDeTravail;
    this.dossierCopie = etat;
    this.ecranPerime = !!this.copieDeTravail;
    this.versionCopiee = enregistrees;
    const copie = structuredClone(enregistrees);
    choisirUnDecoupage(copie, { enAttente, resultatsLus: Dossier.donneesLues && "resultats" in Store.connus }); // part avec le premier enregistrement ; ouvrir l'écran n'écrit rien
    rangerLesAppreciations(copie);
    return (this.copieDeTravail = copie);
  },
  /** Une compétence de la copie de travail (undefined : supprimée entre-temps, ici ou sur un autre poste). */
  competence(id) {
    return this.donnees().competences.find(competence => competence.id === id);
  },
  /** Enregistre les résultats (resultats/resultats.json) tout de suite : seul point d'écriture de ce fichier ; le
   *  classeur lié (resultats/resultats-excel.js) et la configuration de la classe y passent. @param {object} donnees */
  enregistrer(donnees) {
    const enregistrees = Store.get("resultats");
    oublierLeDecoupageSuppose(/** @type {DonneesDesResultats} */ (donnees), enregistrees, Dossier.enAttente());
    Store.set("resultats", donnees);
  },
  /** Enregistre la copie de travail, sans attendre ; le classeur Excel suit ensuite. */
  ecrire() {
    const version = structuredClone(this.donnees());
    this.enregistrer(version);
    this.versionCopiee = version; // la copie de travail dit la même chose : inutile de la refaire
    this.excel.planifier(); // le classeur Excel suit (resultats-excel.js s'ajoute ici : excel)
  },
  id() {
    return "c" + Math.random().toString(36).slice(2, 9);
  },
  discInfo(k) {
    return RES_DISC.find(discipline => discipline.k === k) || RES_DISC[RES_DISC.length - 1];
  },
  /* niveaux proposés dans la banque : ceux choisis, sinon ceux du nom de la classe (« CP A », « CE1-CE2 »), sinon CP */
  niveaux() {
    const donnees = this.donnees();
    if (donnees.niveaux?.length) return donnees.niveaux;
    const texteClasse = String(Prefs.lire().classe || "").toUpperCase(),
      retenus = RES_NIV.filter(niveau => new RegExp(`(^|[^A-Z0-9])${niveau}($|[^0-9])`).test(texteClasse));
    return retenus.length ? retenus : ["CP"];
  },
  badgeNiv: n => (n ? html`<b class="resultatsNiveau">${n}</b>` : ""),
  /* période courante (1 à 5), d'après les vacances du calendrier */
  periodeActuelle() {
    try {
      const vacances = /** @type {Array<{nom: string, debut: string}>} */ (Store.get("cal").vacances || [])
          .filter((/** @type {{nom: string}} */ periode) => !/pont|été/i.test(periode.nom))
          .sort((/** @type {{debut: string}} */ premiere, /** @type {{debut: string}} */ seconde) =>
            premiere.debut < seconde.debut ? -1 : 1
          ),
        j = texteDeLaDate(maintenant());
      return Math.min(5, 1 + vacances.filter((/** @type {{debut: string}} */ vacance) => vacance.debut <= j).length);
    } catch {
      return 1;
    }
  },
  /* ---------- périodes : P1 à P5, ou celles du livret (T1…, S1…) si on les calque sur la saisie ---------- */
  calque() {
    return !!this.reg().calquer && this.lsu().nombrePeriodes !== 5;
  },
  /** Les périodes proposées : P1 à P5, ou celles du livret (trimestres, semestres) si on les calque. */
  pers() {
    return this.calque()
      ? this.decoupe().periodes.map((periodes, indice) => ({ n: this.perNom(indice + 1), periodes: periodes }))
      : [1, 2, 3, 4, 5].map(numero => ({ n: "P" + numero, periodes: [numero] }));
  },
  perApp(per = Resultats.per) {
    return per ? this.pers()[per - 1]?.periodes || [] : [];
  },
  perCourante() {
    const actuelle = this.periodeActuelle();
    return Math.max(1, this.pers().findIndex(per => per.periodes.includes(actuelle)) + 1);
  },
  /** Le nom long de la période (« période 2 », « trimestre 1 »), ou « toute l'année ». */
  perNomLong(per = Resultats.per) {
    const x = this.pers()[per - 1];
    if (!x) return "toute l'année";
    return (
      /** @type {Record<string, string>} */ ({ P: "période ", T: "trimestre ", S: "semestre " })[x.n[0]] + x.n.slice(1)
    );
  },
  /* compétences d'une discipline (et d'une période : 0 = toutes) */
  comps(disc, per = Resultats.per) {
    const periodes = this.perApp(per);
    return this.donnees().competences.filter(
      competence =>
        (!disc || competence.disc === disc) &&
        (!periodes.length || !competence.per?.length || competence.per.some(periode => periodes.includes(periode)))
    );
  },
  codeDe(cid, e) {
    return this.donnees().evals[cid]?.[e]?.code || "";
  },

  /* ---------- ouverture et cadre ---------- */
  async ouvrir() {
    if (!(await Code.exiger(RESULTATS))) return;
    afficherVue("res");
  },
  /** Redessine l'écran si, depuis le dernier dessin, le dossier a apporté d'autres résultats (rechargement, autre poste), ou si
   *  la liste des élèves ou leur ordre a changé (un départ, un prénom corrigé dans « Élèves de la classe »). Un texte en cours
   *  d'écriture n'est pas interrompu : l'écran se redessine au premier geste fait hors du champ. */
  suivreLeDossier() {
    const conteneur = $("#vueResultats"),
      actif = /** @type {HTMLElement | null} */ (document.activeElement);
    if (!conteneur || conteneur.classList.contains("hidden")) return;
    this.donnees();
    const aJour = !this.ecranPerime && this.classeDessinee === classeADessiner();
    if (aJour || (conteneur.contains(actif) && actif?.matches("input, select, textarea"))) return;
    const place = placeDuCurseur(actif);
    this.rendre();
    if (place) $(place, conteneur)?.focus();
  },
  /** Dessine l'onglet Résultats : barre des vues, puis la saisie, les appréciations ou le bilan. */
  rendre() {
    const conteneur = $("#vueResultats");
    if (!conteneur || conteneur.classList.contains("hidden")) return;
    this.donnees();
    this.ecranPerime = false;
    this.classeDessinee = classeADessiner();
    if (ModeRemplacant.actif()) {
      if (AccesRapides.proprio === "vueResultats") AccesRapides.liberer();
      conteneur.innerHTML = html`${DonneesFermees.html(RESULTATS.nom)}`;
      return DonneesFermees.brancher(conteneur);
    }
    if (!Code.permet()) {
      if (AccesRapides.proprio === "vueResultats") AccesRapides.liberer();
      conteneur.innerHTML = html`<div class="resultatsVerrou card"><p>Les résultats sont protégés par le code.</p><button
        class="btn actionPrincipale" id="resultatsEntrerCode">Entrer le code</button></div>`;
      elementExige("#resultatsEntrerCode", conteneur).onclick = () => this.ouvrir();
      return;
    }
    if (this.vue === "comp") {
      this.vue = "saisie";
      this.mode = "org";
    }
    this.suivreLEcranPourTous();
    this.majCssCodes(); // ancien écran « Compétences » : il fait partie de la saisie
    const vues = { saisie: ["Saisie", "crayon"], appr: ["Appréciations", "bulle"], bilan: ["Bilan", "resultats"] };
    const discs = RES_DISC.filter(discipline =>
      this.donnees().competences.some(competence => competence.disc === discipline.k)
    );
    conteneur.innerHTML = html`<div class="barreDeVue"><nav class="ongletsSegmentes">${Object.entries(vues).map(
      ([cle, [valeur, i]]) =>
        html`<button class="ongletSegmente${this.vue === cle ? " on" : ""}" data-vue-resultats="${cle}">${svg(i)}<span>${valeur}</span></button>`
    )}</nav><span style="flex:1"></span>${boutonsDeDroiteHtml()}</div>
      <div class="preparerSousOnglets" id="resultatsSousOnglets"></div><div class="preparerZone resultatsZone" id="resultatsZoneDeTravail"></div>`;
    conteneur.querySelectorAll("[data-vue-resultats]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.vue = /** @type {string} */ (bouton.dataset.vueResultats);
          this.rendre();
        })
    );
    elementExige("#resultatsLierExcel", conteneur).onclick = () => this.excel.fenetre();
    elementExige("#resultatsReglages", conteneur).onclick = () => this.reglerResultats();
    elementExige("#resultatsBoutonAide", conteneur).onclick = () =>
      elementExige("#resultatsBoutonAide").setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(conteneur, bullesResultats(this.vue)))
      );
    if (!(/** @type {string} */ (conteneur.dataset.aide))) {
      conteneur.dataset.aide = "1";
      conteneur.addEventListener("aide:retiree", () =>
        $("#resultatsBoutonAide")?.setAttribute("aria-pressed", "false")
      );
    }
    /* les trois vues vont dans la barre de menus ; le classeur Excel et le rouage les suivent */
    {
      const barre = /** @type {ElementDePage} */ ($(".barreDeVue", conteneur));
      ongletsDansLaBarre("vueResultats", /** @type {ElementDePage} */ ($(".ongletsSegmentes", barre)), {
        suite: /** @type {never[]} */ (
          /** @type {unknown} */ ([
            $("#resultatsLierExcel", barre),
            $("#resultatsReglages", barre),
            $("#resultatsBoutonAide", barre),
          ])
        ),
        cle: "rv",
      }).dataset.tour = "resultats.barre";
      barre.remove();
    }
    const sousBarre = /** @type {ElementDePage} */ ($("#resultatsSousOnglets", conteneur)),
      zone = /** @type {ElementDePage} */ ($("#resultatsZoneDeTravail", conteneur));
    if (this.vue === "appr") return this.rendreAppr(sousBarre, zone);
    if (this.vue === "bilan") return this.rendreBilan(sousBarre, zone);
    return this.rendreSaisie(sousBarre, zone, discs);
  },
  /** Les boutons de choix de la période (« Toute l'année » puis chaque période). */
  segPer() {
    const liste = this.pers();
    if (this.per > liste.length) this.per = 0;
    const bouton = (/** @type {{n: string}} */ periode, /** @type {number} */ numero) =>
      html`<button class="${this.per === numero ? "on" : ""}" data-per="${numero}">${periode.n}</button>`;
    return html`<div class="segmentsDeBoutons">${[{ n: "Toute l'année" }, ...liste].map(bouton)}</div>`;
  },
  /* boutons de périodes d'une compétence (P1… ou T1… si les périodes du livret sont calquées) */
  boutonsPer(competence) {
    return this.pers().map(
      (per, indice) =>
        html`<button class="btn mini${per.periodes.some(periode => competence.per?.includes(periode)) ? " on" : ""}" data-periode="${indice + 1}">${per.n}</button>`
    );
  },
  /** Ajoute ou retire une période à une compétence ; dit si elle est maintenant cochée. */
  basculerPer(per, k) {
    const periodes = this.pers()[k - 1].periodes,
      actif = periodes.some(periode => per.has(periode));
    periodes.forEach(periode => (actif ? per.delete(periode) : per.add(periode)));
    return !actif;
  },
  /** Branche les boutons de période de la barre. */
  lierPer(barre) {
    barre.querySelectorAll("[data-per]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.per = +(/** @type {string} */ (bouton.dataset.per));
          this.rendre();
        })
    );
  },
  /* écran vide, avec de quoi commencer tout de suite */
  vide(zone, titre, texte) {
    const boutons = html`<button class="btn actionPrincipale" data-ajouter-competence="banque">+ Depuis le programme</button><button
      class="btn" data-ajouter-competence="libre">+ Compétence libre</button>`;
    zone.innerHTML = html`<div class="card seancesVide">${titre ? html`<h3>${titre}</h3>` : ""}<p>${texte}</p><div class="resultatsVideBoutons">${boutons}</div></div>`;
    elementExige('[data-ajouter-competence="banque"]', zone).onclick = () => this.banque();
    elementExige('[data-ajouter-competence="libre"]', zone).onclick = () => this.nouvelleLibre();
  },
});

declarerVisite("resultats", {
  titre: "Résultats",
  icone: "resultats",
  si: () => !modeRestreint(),
  etapes: [
    {
      avant: () => afficherVue("journee"),
      cible: '#side [data-act="resultats"]',
      titre: "L'onglet Résultats",
      texte:
        "Ce que j'évalue et les réussites de chaque élève. S'il existe un code, il est demandé : les résultats ne s'affichent pas par mégarde au tableau.",
    },
    {
      cible: '#side [data-act="resultats"]',
      titre: "Trois écrans",
      texte:
        "Après un clic sur « Résultats », la barre propose trois écrans : Saisie (compétences, puis évaluation d'un clic :" +
        " A, PA, NA, D, Abs), Appréciations (pour le livret) et Bilan (classe, élève ou compétence). La visite ne les" +
        " ouvre pas, pour qu'aucun résultat ne s'affiche devant la classe.",
    },
  ],
});
placerVisite("resultats", "preparer");

ApresGeste.sur(() => Resultats.suivreLeDossier());
declarerVue("res", { rendre: () => Resultats.rendre() });

Lanceur.declarerFonction({
  cle: "f:resultats",
  act: "resultats",
  nom: "Résultats",
  icone: "resultats",
  desc: "Les évaluations, les réussites de chaque élève, les appréciations",
  ouvrir: () => Resultats.ouvrir(),
  rang: 4,
  vueId: "res",
});

export { LSU_LIM, RES_LIB, RES_MODELES, Resultats };
