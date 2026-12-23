/* PRÉPARER › STRUCTURE D'ÉCOLE
   Effectifs par niveau, classes (simples ou à plusieurs niveaux), reste à
   répartir, plusieurs scénarios à comparer. Enregistré automatiquement
   dans preparer/structure-ecole.json. Impression de la structure.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), impression par A4.
   Données : propriétaire de preparer/structure-ecole.json (Store « structure », declarerDonnee).
   Accroches : aucune.
   Pourquoi ainsi : proposer0 énumère les combinaisons de classes en profondeur (au plus 6 000 par tolérance), puis
     répartit et note chacune ; ses étapes se passent l'énoncé (P), les bornes (B) et l'état de la recherche (R) au lieu
     de variables partagées . */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { maintenant } from "../coeur/temps.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { Preparer } from "./preparer.js";
import {
  coursDoublesSouhaites,
  evaluer,
  generationDe,
  nommer,
  rangerLesPropositions,
  resumer,
  SE_HORS,
  typesDeClasses,
} from "./structure-ecole-calcul.js";
import { etatDuReste, repartitionDuNiveauHtml, resteAffiche } from "./structure-ecole-html.js";

/** Un niveau du scénario : son nom et son effectif. @typedef {{n: string, effectif: number}} NiveauDeLEcole */
/** Un niveau avec ce qui est déjà réparti dans les classes et ce qui reste.
 *  @typedef {NiveauDeLEcole & {repartis: number, reste: number}} NiveauReparti */
/** Les élèves de chaque niveau dans une classe (niveau → nombre ; un niveau absent n'est pas renseigné).
 *  @typedef {Object<string, number>} RepartitionDeClasse */
/** Une classe du scénario. @typedef {{id: string, nom: string, enseignant: string, repartition?: RepartitionDeClasse}} ClasseDeLEcole */
/** Une classe et son effectif total. @typedef {ClasseDeLEcole & {total: number}} ClasseTotalisee */
/** Les réglages de la recherche de propositions : nombre de classes (n), niveaux par classe (max), minimum par niveau en
 *  cours double (min), allègement (alleger), niveaux jamais en double (seuls), cours doubles souhaités (voulus, avec leur
 *  nombre dans classesVoulues), tri et nombre de propositions montrées (voir).
 *  @typedef {{n: number, max: number, min: number, alleger: number, seuls: string[], voulus: string[],
 *    classesVoulues: Object<string, number>, tri: string, voir: number}} ReglagesDeRecherche */
/** Un scénario : niveaux, classes, seuil d'alerte et réglages de la recherche (absents des anciennes données).
 *  @typedef {{id: string, nom: string, seuil: number, niveaux: NiveauDeLEcole[], classes: ClasseDeLEcole[],
 *    generation?: Partial<ReglagesDeRecherche>, maj?: string}} Scenario */
/** Ce que « structure » garde dans le dossier. @typedef {{scenarios: Scenario[], courant: string|null}} DonneesDeStructure */
/** Le bilan d'un scénario : niveaux et classes avec leurs totaux. @typedef {{niveaux: NiveauReparti[], classes: ClasseTotalisee[],
 *  total: number, totalReparti: number}} BilanDeStructure */
/** Une sorte de classe : de quel niveau à quel niveau (rangs parmi les niveaux présents), à plusieurs niveaux ou non.
 *  @typedef {{debut: number, fin: number, multiniveau: boolean}} TypeDeClasse */
/** Une sorte de classe et le nombre de classes de cette sorte dans une combinaison.
 *  @typedef {TypeDeClasse & {nombreClasses: number}} TypeAvecNombre */
/** Un niveau qui a des élèves : son nom et son effectif. @typedef {{n: string, e: number}} NiveauPresent */
/** Le problème posé à la recherche (niveaux, effectifs, contraintes) ; « trop » devient vrai quand il y a trop de
 *  combinaisons et que la liste est tronquée.
 *  @typedef {{generation: ReglagesDeRecherche, niveaux: NiveauPresent[], L: number, N: number, T: number, E: number[],
 *    mini: number, allegement: number, seuil: number, comptesVoulus: Object<string, number>, TYPES: TypeDeClasse[],
 *    trop: boolean}} ProblemeDeStructure */
/** Les bornes d'une tolérance : effectif minimal et maximal d'une classe, part d'un niveau dans une classe d'un type.
 *  @typedef {{minimum: number, maximum: number, lbT: (type: TypeDeClasse) => number,
 *    ubT: (type: TypeDeClasse) => number}} BornesDeStructure */
/** L'état de la recherche des combinaisons : les combinaisons trouvées, celles déjà vues, la combinaison en cours
 *  (compteurs), le nombre maximal de cours identiques à plusieurs niveaux pour cette passe (lim), l'imposition des
 *  cours doubles souhaités (forcer) et les effectifs cumulés des niveaux (avant).
 *  @typedef {{combis: number[][], dejaVu: Set<string>, compteurs: number[], lim: number, forcer: boolean,
 *    avant: number[]}} RechercheDeStructure */
/** Une structure proposée : les classes (niveau → élèves), leurs totaux, l'écart à l'équilibre, les cours doubles
 *  souhaités obtenus et le décompte des cours doubles, triples et classes lourdes.
 *  @typedef {{classes: Object<string, number>[], totaux: number[], equ: number, voulusOk: string[],
 *    avec: Object<string, number>, manque: number, doubles: number, triples: number, max: number, min: number,
 *    lourdes: number}} PropositionDeStructure */
/** Le résultat de la recherche : les propositions, le nombre d'élèves, un message s'il n'y en a aucune, et « tropDeMotifs »
 *  quand la liste a été tronquée. @typedef {{liste: PropositionDeStructure[], T: number, message?: string,
 *    tropDeMotifs?: boolean}} ResultatDeStructure */

declarerDonnee("structure", "preparer/structure-ecole.json", { scenarios: [], courant: null });
const SE_NIVEAUX = ["TPS", "PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2", "ULIS", "UPE2A"];

/** Une ligne du tableau des niveaux : nom, effectif, réparti, reste, Monter, Descendre, Retirer.
 *  @param {NiveauReparti} niveau @param {number} i @returns {string} */
function ligneDuNiveauHtml(niveau, i) {
  return html`<tr data-niveau-indice="${i}"><td><b>${niveau.n}</b></td><td><input type="number" aria-label="Effectif : ${niveau.n}" min="0" max="400" value="${niveau.effectif || 0}" \
data-eff data-champ-structure="e${i}"></td><td>${niveau.repartis}</td>
            <td><span class="structureReste ${etatDuReste(niveau.reste)}">${resteAffiche(niveau.reste)}</span></td>
            <td class="structureNiveauActions"><button class="btn mini" data-deplacer-niveau="-1" title="Monter">${svg("haut")}</button><button class="btn mini" \
data-deplacer-niveau="1" title="Descendre">${svg("bas")}</button><button class="btn mini" data-retirer title="Retirer ce niveau">${svg("fermer")}</button></td></tr>`;
}

/** Les membres que structure-ecole-recherche.js range dans Structure (par declarerPartie) : les bornes d'une tolérance et
 *  l'énumération des combinaisons de classes.
 *  @typedef {{bornes: (parametres: ProblemeDeStructure, tol: number) => BornesDeStructure | null,
 *    combinaisons: (parametres: ProblemeDeStructure, bornes: BornesDeStructure) => number[][],
 *    niveauOk: (parametres: ProblemeDeStructure, bornes: BornesDeStructure, recherche: RechercheDeStructure,
 *      i: number) => boolean,
 *    bilanOk: (parametres: ProblemeDeStructure, bornes: BornesDeStructure, recherche: RechercheDeStructure,
 *      niveau: number, reste: number) => boolean,
 *    explorer: (parametres: ProblemeDeStructure, bornes: BornesDeStructure, recherche: RechercheDeStructure,
 *      k: number, reste: number) => void}} MembresDeLaRecherche */
/** Les membres propres de Structure, un par un (décrits ici pour que « this » soit connu partout).
 *  @typedef {{declarerPartie: (partie: object) => void,
 *    data: () => DonneesDeStructure, id: () => string, courant: () => Scenario | null,
 *    modifier: (modifier: (scenario: Scenario, donnees: DonneesDeStructure) => void, redessiner?: boolean) => void,
 *    plusTard: () => void, nouveau: (nom: string, base?: Scenario) => Scenario,
 *    bilan: (scenario: Scenario) => BilanDeStructure, nomAuto: (classe: ClasseDeLEcole) => string,
 *    rendre: (zone: HTMLElement) => void, rendreTout: () => void,
 *    htmlTout: (donnees: DonneesDeStructure, scenario: Scenario, bornes: BilanDeStructure, moy: number) => string,
 *    carteDeClasseHtml: (classe: ClasseTotalisee, i: number, scenario: Scenario) => string,
 *    brancherScenarios: (zone: HTMLElement, scenario: Scenario, donnees: DonneesDeStructure) => void,
 *    brancherNiveaux: (zone: HTMLElement, scenario: Scenario) => void,
 *    generationDe: typeof generationDe, voulus: typeof coursDoublesSouhaites, nommer: typeof nommer,
 *    vue: string, proposer: (scenario: Scenario) => ResultatDeStructure,
 *    proposer0: (scenario: Scenario) => ResultatDeStructure,
 *    chercherLesStructures: (parametres: ProblemeDeStructure, allegement: number,
 *      comptesVoulus: Object<string, number>) => Map<string, PropositionDeStructure>,
 *    zone?: HTMLElement, _memo?: {cle: string, R: ResultatDeStructure}, _calc?: ResultatDeStructure}} MembresDuCoeurDeStructure */
/** Les membres que structure-ecole-propositions.js range dans Structure (par declarerPartie) : l'écran des propositions
 *  automatiques, ses boutons et son impression.
 *  @typedef {{htmlPropos: (scenario: Scenario) => string,
 *    carteDePropositionHtml: (proposition: PropositionDeStructure, i: number, comptesVoulus: Object<string, number>,
 *      seuil: number) => string,
 *    reglerGen: (modifier: (generation: ReglagesDeRecherche) => void) => void,
 *    lierPropos: (zone: HTMLElement, scenario: Scenario) => void,
 *    brancherReglagesPropos: (zone: HTMLElement) => void,
 *    brancherChoixPropos: (zone: HTMLElement, scenario: Scenario) => void,
 *    propositionImprimeeHtml: (proposition: PropositionDeStructure, numero: number, seuil: number) => string,
 *    imprimerPropos: (scenario: Scenario) => void}} MembresDesPropositions */
/** Les membres que structure-ecole-classes.js range dans Structure (par declarerPartie) : les gestes sur les cartes
 *  des classes et l'impression de la structure.
 *  @typedef {{brancherClasses: (zone: HTMLElement, scenario: Scenario) => void, imprimer: () => void}} MembresDesClasses */
/** Tout Structure : ses membres et ceux de ses trois parties (la recherche, les propositions, les classes).
 *  @typedef {MembresDuCoeurDeStructure & MembresDeLaRecherche & MembresDesPropositions & MembresDesClasses} MembresDeStructure */

/** Préparer › Structure de l'école : répartir les élèves des niveaux en classes.
 *  @type {MembresDuCoeurDeStructure & ThisType<MembresDeStructure>} */
const Structure = {
  /** Une partie de l'objet écrite dans un autre fichier (structure-ecole-recherche.js : l'énumération des
   *  combinaisons de classes) ajoute ses membres ; elle ne remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Structure.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /* les trois calculs que les scénarios de test appellent par Structure (le calcul vit dans structure-ecole-calcul.js) */
  generationDe(scenario) {
    return generationDe(scenario);
  },
  voulus(generation) {
    return coursDoublesSouhaites(generation);
  },
  nommer(classes) {
    return nommer(classes);
  },
  data() {
    return Store.get("structure");
  },
  id() {
    return Math.random().toString(36).slice(2, 9);
  },
  courant() {
    const donnees = this.data();
    return donnees.scenarios.find(scenario => scenario.id === donnees.courant) || donnees.scenarios[0] || null;
  },
  /** Modifie une copie des données, puis la range et redessine. */
  modifier(modifier, redessiner = true) {
    const donnees = structuredClone(this.data()),
      scenario = donnees.scenarios.find(scenario => scenario.id === (donnees.courant || donnees.scenarios[0]?.id));
    if (!scenario) return;
    modifier(scenario, donnees);
    scenario.maj = new Date().toISOString();
    Store.set("structure", donnees);
    if (redessiner) this.plusTard();
  },
  /* redessiner après que le curseur a changé de case, puis le remettre dans la même case */
  /* on redessine sans perdre le champ (ou le bouton) où se trouve le curseur */
  plusTard() {
    setTimeout(() => {
      const actif = document.activeElement,
        k = /** @type {HTMLElement | null} */ (actif)?.dataset?.champStructure,
        champs = () => [...(this.zone?.querySelectorAll("input,select,button,textarea") || [])],
        n = champs().indexOf(/** @type {HTMLElement} */ (actif));
      this.rendreTout();
      let e = null;
      if (k) e = this.zone?.querySelector(`[data-champ-structure="${CSS.escape(k)}"]`);
      else if (n >= 0) e = champs()[n];
      if (e) {
        e.focus();
        e.select?.();
      }
    }, 0);
  },
  /** Fabrique un scénario de départ à partir d'un autre ou d'un modèle vide. */
  nouveau(nom, base) {
    const donnees = structuredClone(this.data());
    const scenario = base
      ? { ...structuredClone(base), id: this.id(), nom }
      : {
          id: this.id(),
          nom: nom || "Rentrée",
          seuil: 26,
          niveaux: ["CP", "CE1", "CE2", "CM1", "CM2"].map(niveau => ({ n: niveau, effectif: 0 })),
          classes: [],
        };
    donnees.scenarios.push(scenario);
    donnees.courant = scenario.id;
    Store.set("structure", donnees);
    return scenario;
  },
  /* calculs : réparti et reste par niveau, total par classe */
  bilan(scenario) {
    /** @type {Object<string, number>} */
    const repartition = {};
    scenario.classes.forEach(classe =>
      Object.entries(classe.repartition || {}).forEach(([niveau, effectif]) => {
        repartition[niveau] = (repartition[niveau] || 0) + (+effectif || 0);
      })
    );
    const niveauxRepartis = scenario.niveaux.map(niveau => ({
      ...niveau,
      repartis: repartition[niveau.n] || 0,
      reste: (+niveau.effectif || 0) - (repartition[niveau.n] || 0),
    }));
    const classes = scenario.classes.map(classe => ({
      ...classe,
      total: Object.values(classe.repartition || {}).reduce((somme, effectif) => somme + (+effectif || 0), 0),
    }));
    return {
      niveaux: niveauxRepartis,
      classes,
      total: niveauxRepartis.reduce((somme, niveau) => somme + (+niveau.effectif || 0), 0),
      totalReparti: classes.reduce((somme, classe) => somme + classe.total, 0),
    };
  },
  /** Le nom proposé à une classe sans nom : ses niveaux joints par un tiret, sinon « Classe ». */
  nomAuto(classe) {
    const noms = Object.keys(classe.repartition || {}).filter(
      niveau => /** @type {RepartitionDeClasse} */ (classe.repartition)[niveau] !== undefined
    );
    return noms.length ? noms.join("-") : "Classe";
  },
  /** Dessine l'écran dans la zone donnée. */
  rendre(zone) {
    this.zone = zone;
    if (!this.data().scenarios.length)
      this.nouveau(
        "Rentrée " + (maintenant().getMonth() >= 6 ? maintenant().getFullYear() + 1 : maintenant().getFullYear())
      );
    this.rendreTout();
  },
  /** Dessine le bilan, les classes et les propositions. */
  rendreTout() {
    const zone = this.zone;
    if (!zone?.isConnected) return;
    const donnees = this.data(),
      scenario = /** @type {Scenario} */ (this.courant()),
      bornes = this.bilan(scenario),
      moy = bornes.classes.length ? bornes.totalReparti / bornes.classes.length : 0;
    zone.innerHTML = html`${this.htmlTout(donnees, scenario, bornes, moy)}`;
    this.brancherScenarios(zone, scenario, donnees);
    this.brancherNiveaux(zone, scenario);
    if (this.vue === "propos") {
      this.lierPropos(zone, scenario);
      return;
    }
    this.brancherClasses(zone, scenario);
  },
  /* l'écran : scénarios, effectifs par niveau, classes ou structures proposées */
  htmlTout(donnees, scenario, bornes, moy) {
    // deux cartes : à gauche le scénario, les effectifs par niveau et les réglages ; à droite les classes (ou les propositions automatiques)
    const scenarios = donnees.scenarios.map(
      autreScenario =>
        html`<option value="${autreScenario.id}"${autreScenario.id === scenario.id ? html` selected` : ""}>${autreScenario.nom}</option>`
    );
    const niveauxAjoutables = SE_NIVEAUX.filter(
      nomNiveau => !scenario.niveaux.some(niveau => niveau.n === nomNiveau)
    ).map(nomNiveau => html`<option>${nomNiveau}</option>`);
    const imprimerHtml = BarreSortie.imprimer("seImp", "Imprimer la structure", "Structure de l'école");
    const classes = bornes.classes.map((classe, i) => this.carteDeClasseHtml(classe, i, scenario));
    const aucuneClasse = html`<p class="small">Aucune classe : « Ajouter une classe », ou laissez Glacis les proposer (« Propositions automatiques »).</p>`;
    const vueDesClasses = html`<div class="editeurApercuEntete"><span class="small">Tapez le nombre d'élèves de chaque niveau dans chaque classe.</span><span style="flex:1"></span>
          <button class="btn" id="structureAjouterClasse">${svg("ajouter", "iconeSvg iconeDansTexte")}Ajouter une classe</button>${imprimerHtml}</div>
        <div class="structureClasses">${classes.length ? classes : aucuneClasse}</div>`;
    const reste = bornes.total - bornes.totalReparti;
    return html`<div class="structureGrille">
      <div class="card structureFormulaire">
        <div class="editeurLigne"><select id="structureScenario" aria-label="Scénario" style="flex:1">${scenarios}</select>
          <button type="button" class="boutonPictogramme" id="structureNouveau" \
            title="Nouveau scénario vide" aria-label="Nouveau scénario vide">${svg("ajouter")}</button><button type="button" \
class="boutonPictogramme" id="structureDupliquer" title="Copier ce scénario (pour comparer, par ex. 8 ou 9 classes)" \
aria-label="Copier ce scénario (pour comparer, par ex. 8 ou 9 classes)">${svg("dupliquer")}</button><button type="button" class="boutonPictogramme" id="structureRenommer" title="Renommer" \
aria-label="Renommer">${svg("crayonEdit")}</button><button type="button" class="boutonPictogramme danger" id="structureSupprimer" title="Supprimer ce scénario" \
aria-label="Supprimer ce scénario">${svg("corbeille")}</button></div>
        <p class="small planEnregistrementAuto">Enregistré automatiquement${Store.dir ? " dans Glacis/preparer" : ""}.</p>
        <h3>Effectifs par niveau</h3>
        <table class="structureNiveaux"><thead><tr><th>Niveau</th><th>Effectif</th><th>Réparti</th><th>Reste</th><th></th></tr></thead><tbody>
          ${bornes.niveaux.map(ligneDuNiveauHtml)}
        </tbody><tfoot><tr><td>Total</td><td><b>${bornes.total}</b></td><td>${bornes.totalReparti}</td><td><span class="structureReste ${etatDuReste(reste)}">${reste}</span></td><td></td></tr>\
</tfoot></table>
        <div class="editeurLigne"><select id="structureNiveauAjout" aria-label="Niveau à ajouter">${niveauxAjoutables}<option value="*">Autre…</option></select><button class="btn" \
id="structureAjouterNiveau">+ Niveau</button></div>
        <h3>Réglages</h3>
        <div class="editeurLigne"><span>Alerte au-delà de</span><input aria-label="Alerte au-delà de" type="number" min="5" max="40" id="structureSeuilAlerte" data-champ-structure="seuil" \
value="${scenario.seuil || 26}" style="width:4.5rem"> élèves par classe</div>
        <div class="structureResume"><b>${bornes.classes.length}</b> classe${bornes.classes.length > 1 ? "s" : ""} · <b>${bornes.totalReparti}</b> élèves répartis · moyenne \
<b>${moy.toFixed(1).replace(".", ",")}</b> par classe</div>
      </div>
      <div class="card structureRepartition"><div class="structureVue"><button class="btn${this.vue !== "propos" ? " on" : ""}" data-vue="classes">Les classes</button>\
<button class="btn${this.vue === "propos" ? " on" : ""}" data-vue="propos">${svg("eclair", "iconeSvg iconeDansTexte")}Propositions automatiques</button></div>
      ${this.vue === "propos" ? this.htmlPropos(scenario) : vueDesClasses}
      </div></div>`;
  },
  /* une classe : son nom, son effectif, son enseignant, l'effectif de chaque niveau, Avancer, Reculer, Supprimer */
  carteDeClasseHtml(classe, i, scenario) {
    const repartition = scenario.niveaux.map(niveau => repartitionDuNiveauHtml(classe, niveau, i));
    return html`<div class="structureClasse${classe.total > (scenario.seuil || 26) ? " lourd" : ""}" data-classe-indice="${i}">
          <div class="structureClasseEntete"><input class="structureNomDeClasse" data-champ-structure="n${i}" value="${classe.nom || ""}" placeholder="${this.nomAuto(classe)}">\
<span class="structureTotalDeClasse">${classe.total}</span></div>
          <input class="structureEnseignant" data-champ-structure="s${i}" value="${classe.enseignant || ""}" placeholder="Enseignant·e (facultatif)">
          <div class="structureRepartitionChoix">${repartition}</div>
          <div class="structureClasseActions"><button class="btn mini" data-deplacer-classe="-1" title="Avancer">${svg("precedent")}</button><button class="btn mini" \
data-deplacer-classe="1" title="Reculer">${svg("suivant")}</button><button class="btn mini" data-supprimer-classe title="Supprimer cette classe">${svg("fermer")}</button>\
</div></div>`;
  },
  /* choisir, créer, dupliquer, renommer, supprimer un scénario */
  brancherScenarios(zone, scenario, donnees) {
    zone.onkeydown = evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).matches("input,select")) evenement.stopPropagation();
    };
    // changer de scénario : il devient le scénario courant
    elementExige("#structureScenario", zone).onchange = evenement => {
      const copieDonnees = structuredClone(this.data());
      copieDonnees.courant = /** @type {HTMLSelectElement} */ (evenement.target).value;
      Store.set("structure", copieDonnees);
      this.rendreTout();
    };
    // nouveau scénario vide, nommé par l'enseignant (annuler ne crée rien)
    elementExige("#structureNouveau", zone).onclick = async () => {
      const nom = await Dialogue.saisir({
        titre: "Nouveau scénario",
        valeur: "Scénario " + (donnees.scenarios.length + 1),
      });
      if (nom === null) return;
      this.nouveau(nom.trim() || "Scénario");
      this.rendreTout();
    };
    // dupliquer : copie du scénario courant
    elementExige("#structureDupliquer", zone).onclick = () => {
      this.nouveau(scenario.nom + " (copie)", scenario);
      this.rendreTout();
    };
    elementExige("#structureRenommer", zone).onclick = async () => {
      const nom = await Dialogue.saisir({ titre: "Nom du scénario", valeur: scenario.nom });
      if (nom === null || !nom.trim()) return;
      this.modifier(x => {
        x.nom = nom.trim();
      });
    };
    // supprimer après confirmation ; s'il n'en reste aucun, un scénario « Rentrée » est recréé
    elementExige("#structureSupprimer", zone).onclick = async () => {
      if (
        !(await Dialogue.confirmer(html`Supprimer le scénario « ${scenario.nom} » ?`, {
          ok: "Supprimer",
          danger: true,
        }))
      )
        return;
      const copieDonnees = structuredClone(this.data());
      copieDonnees.scenarios = copieDonnees.scenarios.filter(autreScenario => autreScenario.id !== scenario.id);
      copieDonnees.courant = copieDonnees.scenarios[0]?.id || null;
      Store.set("structure", copieDonnees);
      if (!copieDonnees.scenarios.length) this.nouveau("Rentrée");
      this.rendreTout();
    };
  },
  /* les effectifs par niveau, le seuil, les vues */
  brancherNiveaux(zone, scenario) {
    // une ligne par niveau : effectif, monter ou descendre, retirer
    zone.querySelectorAll("tr[data-niveau-indice]").forEach(ligne => {
      const i = +(/** @type {string} */ (ligne.dataset.niveauIndice));
      elementExige("[data-eff]", ligne).onchange = evenement =>
        this.modifier(x => {
          x.niveaux[i].effectif = Math.max(0, +(/** @type {HTMLInputElement} */ (evenement.target).value) || 0);
        });
      ligne.querySelectorAll("[data-deplacer-niveau]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.modifier(x => {
              const k = i + +(/** @type {string} */ (bouton.dataset.deplacerNiveau));
              if (k < 0 || k >= x.niveaux.length) return;
              [x.niveaux[i], x.niveaux[k]] = [x.niveaux[k], x.niveaux[i]];
            }))
      );
      // retirer un niveau : confirmation s'il a des élèves répartis ; ils sont aussi retirés des classes
      elementExige("[data-retirer]", ligne).onclick = async () => {
        const n = scenario.niveaux[i].n;
        if (
          scenario.classes.some(classe => classe.repartition?.[n]) &&
          !(await Dialogue.confirmer(html`Retirer le niveau ${n} ? Ses élèves seront retirés des classes.`, {
            ok: "Retirer",
            danger: true,
          }))
        )
          return;
        this.modifier(x => {
          x.niveaux.splice(i, 1);
          x.classes.forEach(classe => {
            if (classe.repartition) delete classe.repartition[n];
          });
        });
      };
    });
    // ajouter un niveau : choisi dans la liste ou saisi (« Autre… ») ; un niveau déjà présent est ignoré
    elementExige("#structureAjouterNiveau", zone).onclick = async () => {
      /** @type {?string} */
      let n = /** @type {HTMLSelectElement} */ ($("#structureNiveauAjout", zone)).value;
      if (n === "*") {
        n = await Dialogue.saisir({ titre: "Nom du niveau", valeur: "" });
        if (!n?.trim()) return;
        n = n.trim();
      }
      if (scenario.niveaux.some(niveau => niveau.n === n)) return;
      this.modifier(x => {
        x.niveaux.push({ n, effectif: 0 });
      });
    };
    // seuil d'alerte : une classe plus chargée est signalée (5 au moins ; 26 si le champ est vide)
    elementExige("#structureSeuilAlerte", zone).onchange = evenement =>
      this.modifier(x => {
        x.seuil = Math.max(5, +(/** @type {HTMLInputElement} */ (evenement.target).value) || 26);
      });
    zone.querySelectorAll("[data-vue]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.vue = /** @type {string} */ (bouton.dataset.vue);
          this.rendreTout();
        })
    );
  },
  /* ----- PRÉPARER › STRUCTURE D'ÉCOLE › PROPOSITIONS AUTOMATIQUES (anciennement structure-propositions.js) -----
     À partir des effectifs et d'un nombre de classes, Glacis cherche toutes
     les structures possibles (classes simples, cours doubles ou triples de
     niveaux qui se suivent), répartit les élèves au mieux, puis présente les
     meilleures côte à côte. « Utiliser » en fait un nouveau scénario.

     Principe : voir proposer() — combinaisons de types de classes, puis
     répartition des élèves de chaque niveau entre les types qui le contiennent. */
  vue: "classes",
  /* ---------- le calcul ----------
     Une structure = combien de classes de chaque « type » : CE1 seul, CE1-CE2, CE1-CE2-CM1…
     (niveaux qui se suivent). On peut donc avoir 3 CE1-CE2 et 3 CM1-CM2.
     1. On énumère les combinaisons de types (N classes en tout), en écartant tôt celles où
        un niveau ne peut pas être réparti (trop peu ou trop de places pour ses élèves).
     2. Pour chacune, on répartit les élèves de chaque niveau entre les types qui le
        contiennent : on reprend niveau par niveau, élève par élève, là où l'écart à la
        moyenne augmente le moins, jusqu'à ce que plus rien ne bouge.
     3. Les classes d'un même type se partagent leurs élèves à parts égales. */
  /* le calcul peut prendre une seconde : on le garde tant que les données ne changent pas */
  proposer(scenario) {
    const generation = generationDe(scenario),
      cle = JSON.stringify([scenario.niveaux, scenario.seuil, { ...generation, voir: 0 }]);
    if (this._memo?.cle !== cle) this._memo = { cle, R: this.proposer0(scenario) };
    return this._memo.R;
  },
  /* les structures possibles pour le scénario s (calcul ; proposer() le garde en mémoire) : on essaie des tolérances de
     plus en plus larges autour de la moyenne, on énumère les combinaisons de classes (combinaisons), puis on répartit
     les élèves de chacune et on la note (evaluer) */
  proposer0(scenario) {
    const generation = generationDe(scenario),
      niveauxPresents = scenario.niveaux
        .filter(niveau => (+niveau.effectif || 0) > 0 && !SE_HORS.includes(niveau.n))
        .map(niveau => ({ n: niveau.n, e: Math.round(+niveau.effectif) }));
    const nombreNiveaux = niveauxPresents.length,
      nombreClasses = generation.n,
      total = niveauxPresents.reduce((somme, niveau) => somme + niveau.e, 0),
      effectifs = niveauxPresents.map(niveau => niveau.e);
    if (!nombreNiveaux) return { liste: [], T: total, message: "Indiquez d'abord les effectifs par niveau." };
    if (nombreClasses > total) return { liste: [], T: total, message: "Il y a plus de classes que d'élèves." };
    const seul = niveauxPresents.map(niveau => generation.seuls.includes(niveau.n)),
      mini = generation.min,
      allegement = generation.alleger,
      seuil = scenario.seuil || 26;
    const comptesVoulus = coursDoublesSouhaites(generation);
    /* les types possibles, rangés par premier niveau */
    /* pour chaque premier niveau : d'abord les cours à plusieurs niveaux, puis la classe simple (dont le nombre se déduit) */
    const TYPES = typesDeClasses(nombreNiveaux, generation.max, seul);
    /* P : le problème (niveaux, effectifs, contraintes) ; P.trop : trop de combinaisons, la liste est tronquée */
    const parametres = {
      generation,
      niveaux: niveauxPresents,
      L: nombreNiveaux,
      N: nombreClasses,
      T: total,
      E: effectifs,
      mini,
      allegement,
      seuil,
      comptesVoulus: comptesVoulus,
      TYPES,
      trop: false,
    };
    const liste = [...this.chercherLesStructures(parametres, allegement, comptesVoulus).values()];
    rangerLesPropositions(liste, generation.tri);
    if (liste.length) return { liste, T: total, tropDeMotifs: parametres.trop };
    return {
      liste: [],
      T: total,
      message:
        "Aucune structure possible avec ces contraintes : autorisez 3 niveaux par classe, baissez le minimum par niveau ou changez le nombre de classes.",
    };
  },
  /* les structures trouvées, chacune une seule fois (la mieux équilibrée) : on élargit la tolérance tant qu'il y en a
     moins de 8 (ou moins de 4 avec tous les cours doubles souhaités) */
  chercherLesStructures(parametres, allegement, comptesVoulus) {
    const vus = new Map();
    for (const tol of [3 + allegement, 6 + allegement, 10 + allegement, 16 + allegement]) {
      const bornes = this.bornes(parametres, tol);
      if (!bornes) continue;
      for (const combinaison of this.combinaisons(parametres, bornes)) {
        const resultat = evaluer(parametres, bornes, combinaison);
        if (!resultat) continue;
        const sig = combinaison.join(",");
        if (vus.has(sig) && vus.get(sig).equ <= resultat.equ) continue;
        vus.set(sig, resumer(parametres, resultat.classes, resultat.totaux, resultat.equ));
      }
      if (
        vus.size >= 8 &&
        (!Object.keys(comptesVoulus).length || [...vus.values()].filter(proposition => !proposition.manque).length >= 4)
      )
        break;
    }
    return vus;
  },
};
Preparer.declarerOutil("structure", {
  rang: 90,
  nom: "Structure d'école",
  icone: "groupe",
  aide: "Effectifs par niveau et répartition dans les classes, avec plusieurs scénarios. Enregistré automatiquement.",
  /** @param {HTMLElement} zone */
  rendre: zone => Structure.rendre(zone),
});

export { Structure };
