/* Prise en main : les premières étapes utiles après l'installation.
   · un bouton « Prise en main » sur l'écran d'accueil, à côté de « Je suis remplaçant·e », tant qu'une étape reste à faire
     et que l'enseignant ne l'a pas écarté ; il démarre Glacis et ouvre la fenêtre ;
   · la fenêtre liste les étapes : relier le dossier, la classe et les élèves, l'emploi du temps, l'apparence, le mode TBI,
     le code de protection, l'aide ; ce qui est déjà fait est coché tout seul (dossier relié, élèves saisis…) ; « Me
     montrer » lance le tutoriel de l'étape (il désigne les vraies commandes, sans rien changer) ; « C'est fait » coche
     une étape qui ne se devine pas (thème choisi, pas de TBI) ;
   · en tête, le tutoriel vivant : la semaine de la classe de démonstration, à faire soi-même (tutoriel-vivant.js) ;
   · elle se rouvre depuis l'assistant (onglet Apprendre) et depuis les Réglages › Aide et raccourcis.
   Couche : haut (accompagnement/). Emploie le socle (Panneaux, Prefs, Store, Code, ModeTBI, vues), les élèves, l'emploi
     le catalogue des tutoriels (AideAssistant), la démonstration et les Réglages (ouvrirRubriqueReglages).
   Données : écrit la section « priseEnMain » des préférences ({faits: [étapes cochées à la main], ecartee: vrai}).
   Accroches : s'inscrit auprès du catalogue des tutoriels (AideAssistant.declarerPriseEnMain : une entrée en tête de
     l'onglet Apprendre) ; demarrage/demarrage.js branche le bouton de l'écran d'accueil. */
import { AideAssistant } from "./assistant-tutoriels.js";
import { TUTO_VIVANT } from "./classes-quittees.js";
import { Demonstration } from "./demonstration.js";
import { ouvrirRubriqueReglages } from "./reglages.js";
import { Code } from "../coeur/code-protection.js";
import { DEMO } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";

/** Une étape de la prise en main. @typedef {{id: string, titre: string, texte: string, tuto?: string, rubrique?: string,
 *  fait?: () => boolean}} EtapeDePriseEnMain */
/** Ce que la prise en main retient : les étapes cochées à la main, et si le bouton de l'accueil est écarté. @typedef {{faits: string[], ecartee: boolean}} EtatDePriseEnMain */
/** Les membres de la prise en main. @typedef {{ETAPES: EtapeDePriseEnMain[], corps?: ElementDePage | null,
 *  etat: () => EtatDePriseEnMain, boutonFaitHtml: (etape: EtapeDePriseEnMain) => string,
 *  fait: (etape: EtapeDePriseEnMain) => boolean, reste: () => number, cocher: (id: string, oui?: boolean) => void,
 *  ecarter: () => void, boutonAccueil: () => void, ouvrir: () => void, rendre: () => void,
 *  montrer: (id: string) => void}} MembresDePriseEnMain */

/* les étapes : titre, ce qu'on y fait, le tutoriel qui le montre, et comment savoir qu'elle est faite */
/** @type {EtapeDePriseEnMain[]} */
const ETAPES = [
  {
    id: "dossier",
    titre: "Relier le dossier de la classe",
    texte:
      "Toutes les données de la classe vivent dans un dossier « Glacis » de votre ordinateur (ou d'un dossier synchronisé). Relié une fois, il est retrouvé à chaque ouverture.",
    tuto: "reglages-dossier",
    fait: () => !!Store.dir,
  },
  {
    id: "classe",
    titre: "Nommer la classe et saisir les élèves",
    texte: "Réglages › La classe : le nom, le ou les niveaux, puis la liste des élèves (collée d'un tableur ou tapée).",
    tuto: "reglages-classe",
    fait: () => eleves().length > 0,
  },
  {
    id: "edt",
    titre: "Construire l'emploi du temps",
    texte:
      "Préparer › Emploi du temps : la semaine type, à la main ou importée d'Excel. La Journée et le cahier journal s'en servent.",
    tuto: "emploi-temps",
    fait: () => Object.values(Store.get("edt")?.jours || {}).some(jourEdt => jourEdt?.length),
  },
  {
    id: "apparence",
    titre: "Choisir l'apparence",
    texte:
      "Réglages › Apparence : le thème, la projection contrastée pour le vidéoprojecteur et le mode léger pour un PC ancien.",
    tuto: "reglages-theme",
  },
  {
    id: "tbi",
    titre: "Mode TBI / ENI, si la classe a un tableau interactif",
    texte:
      "Réglages › Apparence › Affichage : « Mode TBI / ENI (sur ce poste) ». À cocher sur le PC relié au tableau interactif : écrire au stylet dans les Tableaux et par-dessus les autres écrans.",
    tuto: "reglages-tbi",
    fait: () => ModeTBI.actif(),
  },
  {
    id: "code",
    titre: "Protéger Résultats et Réglages par un code",
    texte:
      "Réglages › Code de protection : un code à quatre chiffres garde les résultats et les réglages quand le PC est en libre accès.",
    rubrique: "code",
    fait: () => Code.defini(),
  },
  {
    id: "aide",
    titre: "Savoir où trouver de l'aide",
    texte:
      "L'ampoule, au bord gauche, ouvre l'assistant : des tutoriels pour chaque écran (onglet Apprendre) et une recherche (Ctrl K). Le « ? » de chaque fenêtre explique ses boutons.",
    tuto: "assistant-actions",
  },
];

/** L'invitation au tutoriel vivant ; rien dans la démonstration, où l'on y est déjà. */
const invitationHtml = () =>
  DEMO
    ? ""
    : html`<div class="priseEnMainVivant"><div><b>Apprendre en faisant</b>
        <p>Une semaine dans une classe inventée : l'appel, une dizaine au tableau, une séance à créer et à lier… Glacis montre où toucher, vous faites. Rien ne change dans votre classe.</p></div>
        <button type="button" class="btn actionPrincipale" id="priseEnMainVivant">${svg("cible")} Ouvrir le tutoriel vivant</button></div>`;

/** La prise en main : `ouvrir()` (la fenêtre), `reste()` (étapes à faire), `boutonAccueil()` (le bouton de l'écran d'accueil). */
/** @type {MembresDePriseEnMain & ThisType<MembresDePriseEnMain>} */
const PriseEnMain = {
  ETAPES,
  etat: () => ({ faits: [], ecartee: false, ...(Prefs.lire().priseEnMain || {}) }),
  /* « C'est fait » ou « À refaire » ; rien pour une étape que Glacis voit faite sans qu'elle ait été cochée */
  boutonFaitHtml(etape) {
    const cochee = this.etat().faits.includes(etape.id);
    if (etape.fait && !cochee) return "";
    return html`<button type="button" class="btn" data-pem-fait="${etape.id}">${cochee ? "À refaire" : "C'est fait"}</button>`;
  },
  /** Dit si une étape est faite : cochée à la main, ou détectée par sa propre vérification. */
  fait(e) {
    try {
      return this.etat().faits.includes(e.id) || !!e.fait?.();
    } catch {
      return false;
    }
  },
  reste() {
    return ETAPES.filter(etape => !this.fait(etape)).length;
  },
  /** Coche (ou décoche) une étape et la redessine. */
  cocher(id, oui = true) {
    const etatActuel = this.etat(),
      faits = etatActuel.faits.filter(fait => fait !== id);
    if (oui) faits.push(id);
    Prefs.ecrire({ priseEnMain: { ...etatActuel, faits } });
    this.rendre();
  },
  /** N'affiche plus le bouton de prise en main sur l'écran d'accueil, et ferme la fenêtre. */
  ecarter() {
    Prefs.ecrire({ priseEnMain: { ...this.etat(), ecartee: true } });
    Panneaux.fermer("priseEnMain");
    this.boutonAccueil();
  },
  /* le bouton de l'écran d'accueil : seulement s'il reste à faire, hors classe de démonstration et mode remplaçant */
  boutonAccueil() {
    const bouton = $("#btnStartGuide");
    if (bouton)
      bouton.classList.toggle("hidden", DEMO || Remplacant.restreint() || this.etat().ecartee || !this.reste());
  },
  /** Ouvre la fenêtre de prise en main. */
  ouvrir() {
    Panneaux.ouvrir("priseEnMain", { titre: "Prise en main", icone: "ampoule", largeur: 40, h: 46 }, corps => {
      this.corps = corps;
      this.rendre();
    });
  },
  /** Dessine la liste des étapes, avec leurs boutons « Me montrer » et « C'est fait ». */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const n = ETAPES.length,
      nombreFaits = n - this.reste();
    corps.innerHTML = html`${invitationHtml()}<div class="priseEnMainTete"><b>${nombreFaits} / ${n}</b> étapes faites. Chaque « Me montrer » désigne les vraies commandes, sans rien changer.</div>
      <ol class="priseEnMainListe">${ETAPES.map(
        etape => html`<li class="priseEnMainEtape${this.fait(etape) ? " fait" : ""}" data-pem="${etape.id}">
          <span class="priseEnMainCoche" aria-hidden="true">${this.fait(etape) ? svg("coche") : ""}</span>
          <div><b>${etape.titre}</b><p>${etape.texte}</p>
            <div class="priseEnMainBoutons"><button type="button" class="btn"
              data-pem-voir="${etape.id}">${svg("lectureMedia")} Me montrer</button>${this.boutonFaitHtml(etape)}</div></div></li>`
      )}</ol>
      <div class="priseEnMainPied"><button type="button" class="btn" id="priseEnMainEcarter">Ne plus proposer sur l'écran d'accueil</button></div>`;
    corps
      .querySelectorAll("[data-pem-voir]")
      .forEach(element => (element.onclick = () => this.montrer(/** @type {string} */ (element.dataset.pemVoir))));
    corps
      .querySelectorAll("[data-pem-fait]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.cocher(
              /** @type {string} */ (element.dataset.pemFait),
              !this.etat().faits.includes(/** @type {string} */ (element.dataset.pemFait))
            ))
      );
    elementExige("#priseEnMainEcarter", corps).onclick = () => this.ecarter();
    const vivant = $("#priseEnMainVivant", corps);
    if (vivant) vivant.onclick = () => Demonstration.ouvrir(TUTO_VIVANT);
  },
  /** Montre une étape : lance son tutoriel ou ouvre la bonne rubrique des réglages. */
  montrer(id) {
    const e = ETAPES.find(etape => etape.id === id);
    if (!e) return;
    if (e.tuto) AideAssistant.lancer(e.tuto);
    else if (e.rubrique) ouvrirRubriqueReglages(e.rubrique);
  },
};

AideAssistant.declarerPriseEnMain(PriseEnMain);

export { PriseEnMain };
