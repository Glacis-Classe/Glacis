/* Monnaie : pièces et billets en euros à poser sur le tapis, échanger, casser, payer un prix.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « monnaie » des préférences (centimes, total affiché).
   Accroches : s'inscrit dans OUTILS (id « monnaie ») ; images de monnaie-images.js ; mouvements de coeur/physique.js et
     de coeur/animations.js ; PIECES est aussi lu par rituels/fleur-des-nombres.js.
   Pourquoi ainsi (demandes et décisions d'origine) :
   · total affiché ou caché · « Un prix » à payer, vérifier, solution
   · « Sans prix » : on peut quitter « Un prix » et revenir au tapis libre ; le total
     retrouve l'affichage d'avant (retenu dans totalAvant) ;
   Monnaie « vivante » (17 novembre 2026, outils « vivants ») :
   · une pièce ou un billet lâché sur le tapis tombe et rebondit un peu (Physique.tomber) ;
   · échange (B.O. du 31 octobre 2024, cycle 2 : « dix pièces de 1 € ont la même valeur qu'un billet de 10 € ») :
     « Échanger » (10 pièces ou billets identiques de valeur v deviennent 1 de valeur 10 v, quand il existe : 1 c → 10 c,
     10 c → 1 €, 1 € → 10 €, 10 € → 100 €…) et « Casser » (l'inverse ; double clic sur un billet ou une pièce aussi) ; les
     10 éléments filent un à un jusqu'à la place du nouveau billet (Mouv.apparier, Physique.rejoindre, comme « Faire
     un paquet » des tableaux), la casse fait l'inverse ; le total ne change pas, et la phrase d'échange le rappelle ;
   · un échange impossible (moins de 10 identiques, pas de valeur dix fois plus grande, rien à casser) secoue les
     éléments (Physique.secouer) et dit pourquoi ;
   · le tapis est mis à jour élément par élément (rien n'est réécrit), pour que les mouvements ne soient pas coupés. */
import { svg } from "../coeur/icones.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { armer, echangeables } from "./monnaie-echange.js";
import { annuler, ecouterCtrlZ, majBoutonAnnuler, retenir } from "./monnaie-historique.js";
import { decomposer, nouveauPrix, quitterPrix, solution, verifier } from "./monnaie-prix.js";
import {
  ajouter,
  brancherReserve,
  dessinerTapis,
  ranger,
  rendreTapis,
  retirerPiece,
  suivreTapis,
  taille,
} from "./monnaie-tapis.js";
import { declarerOutils } from "./outils.js";

/** Une pièce ou un billet : `valeur` en centimes (20000 pour 200 €) ; pour une pièce, `diametre` en millimètres et
 *  `matiere` (le métal) ; pour un billet, sa largeur `w` et sa hauteur `h` en millimètres.
 *  @typedef {{ valeur: number, diametre?: number, matiere?: string, w?: number, h?: number }} PieceDeMonnaie */

/** Une pièce ou un billet posé sur le tapis : son numéro, sa valeur en centimes et sa place ; « dernierClic » et
 *  « minuterieDuRetrait » servent à distinguer un clic (retire) de deux clics rapprochés (casse).
 *  @typedef {{ id: number, valeur: number, x: number, y: number, dernierClic?: number,
 *    minuterieDuRetrait?: ReturnType<typeof setTimeout> }} PieceDuTapis */
/** @typedef {import("./monnaie-tapis.js").DepartDeChute} DepartDeChute */
/** @typedef {import("../coeur/panneaux.js").TiroirDePanneau} TiroirDePanneau */
/** Les réglages de la monnaie (prefs.monnaie) : les centimes, le total affiché, les billets de 200 € et 500 €.
 *  @typedef {{ centimes: boolean, total: boolean, grands?: boolean }} PreferencesDeMonnaie */
/** La Monnaie, telle que ses modules (échanges, prix, tapis) la reçoivent. « echelle » : celle du
 *  tapis, « elements » : les éléments des pièces par numéro, « solutionEnCours » : la solution en train de se poser.
 *  @typedef {{ tapis: PieceDuTapis[], prix: number | null, totalAvant: boolean | null, verdict: string, prochainNumero: number,
 *    outil: "echange" | "casse" | null, note: string, elements: Map<number, HTMLElement>,
 *    zoneDessinee: HTMLElement | null, pixelsParMillimetre: number, echelle?: number, corps?: HTMLElement,
 *    fenetre?: HTMLElement | null, tiroir?: TiroirDePanneau | null, solutionEnCours?: object, observateurDuTapis?: ResizeObserver,
 *    prefs(): PreferencesDeMonnaie,
 *    regler(modification: (reglages: PreferencesDeMonnaie) => void): void,
 *    ouvrir(): void,
 *    monterEnTete(fenetre: HTMLElement): void,
 *    vider(): void,
 *    dessinerTiroir(tiroir: HTMLElement): void,
 *    bulles(): { sur: string, texte: string }[],
 *    teteAvecUnPrixHtml(bouton: BoutonDeCapsule): string,
 *    capsuleHtml(preferences: PreferencesDeMonnaie): string,
 *    modele(valeur: number): PieceDeMonnaie,
 *    toutesPieces(): PieceDeMonnaie[],
 *    ecrireSomme(centimes: number): string,
 *    nomDeValeur(valeur: number): string,
 *    dessin(piece: PieceDeMonnaie, dimensions?: (string | number)[]): string,
 *    total(): number,
 *    boutonDeReserveHtml(piece: PieceDeMonnaie): string,
 *    construireOutil(): void,
 *    dispo(): PieceDeMonnaie[],
 *    construire(): void,
 *    decomposer(somme: number): number[],
 *    echangeables(): number[],
 *    dessinerTapis(): void,
 *    retirerPiece(piece: PieceDuTapis): void,
 *    taille(modele: PieceDeMonnaie): number[],
 *    ajouter(valeur: number, x?: number, y?: number, depart?: DepartDeChute): PieceDuTapis | undefined,
 *    rendreTapis(): void }} OutilMonnaie */
/** Un bouton de la capsule en icône : ses attributs, son nom (infobulle), son pictogramme, allumé ou non.
 *  @typedef {(att: string, nom: string, icone: string, actif?: boolean) => string} BoutonDeCapsule */

/** Les pièces et billets en euros, du plus petit au plus grand. @type {PieceDeMonnaie[]} */
const PIECES = [
  { valeur: 1, diametre: 16.25, matiere: "cuivre" },
  { valeur: 2, diametre: 18.75, matiere: "cuivre" },
  { valeur: 5, diametre: 21.25, matiere: "cuivre" },
  { valeur: 10, diametre: 19.75, matiere: "or" },
  { valeur: 20, diametre: 22.25, matiere: "or" },
  { valeur: 50, diametre: 24.25, matiere: "or" },
  { valeur: 100, diametre: 23.25, matiere: "e1" },
  { valeur: 200, diametre: 25.75, matiere: "e2" },
  { valeur: 500, w: 120, h: 62 },
  { valeur: 1000, w: 127, h: 67 },
  { valeur: 2000, w: 133, h: 72 },
  { valeur: 5000, w: 140, h: 77 },
  { valeur: 10000, w: 147, h: 77 },
  { valeur: 20000, w: 153, h: 82 },
  { valeur: 50000, w: 160, h: 82 },
];

/** L'outil Monnaie : pièces et billets à glisser, compter une somme. */
const Monnaie = /** @type {OutilMonnaie} */ (
  /** @satisfies {OutilMonnaie & ThisType<OutilMonnaie>} */ ({
    tapis: [],
    prix: null,
    totalAvant: null,
    verdict: "",
    prochainNumero: 1,
    outil: null,
    note: "",
    elements: new Map(), // les éléments des pièces, par numéro ; repart à vide quand la zone du tapis est recréée
    zoneDessinee: null,
    prefs() {
      return { centimes: false, total: true, ...(Prefs.lire().monnaie || {}) };
    },
    /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
    regler(modification) {
      const reglages = this.prefs();
      modification(reglages);
      Prefs.ecrire({ monnaie: reglages });
    },
    /** Ouvre (ou ferme) la fenêtre de la monnaie. */
    ouvrir() {
      Panneaux.basculer(
        "monnaie",
        { titre: "Monnaie", icone: "monnaie", largeur: 78, h: 48, agrandir: true },
        (corps, fenetre) => {
          this.corps = corps;
          this.monterEnTete(fenetre);
          this.construire();
        }
      );
    },
    /** l'en-tête dans le gabarit : ↶, la corbeille (vider le tapis), le tiroir ⚙ (centimes, billets de 200 € et 500 €) et « ? » ; les actions sont dans la capsule */
    monterEnTete(fenetre) {
      this.fenetre = fenetre;
      const gabarit = Panneaux.gabarit(fenetre, {
        corbeille: { nom: "Vider le tapis", id: "mnVid", clic: () => this.vider() },
        reglages: { nom: "Réglages de la monnaie", construire: tiroir => this.dessinerTiroir(tiroir) },
        aide: () => this.bulles(),
      });
      const boutonAnnuler = el(
        "button",
        {
          type: "button",
          class: "boutonPictogramme",
          id: "monnaieAnnuler",
          title: "Annuler le dernier geste (Ctrl+Z)",
          "aria-label": "Annuler le dernier geste",
        },
        svg("annuler")
      );
      boutonAnnuler.onclick = () => annuler(this);
      /** @type {HTMLElement} */ (gabarit.corbeille).before(boutonAnnuler);
      majBoutonAnnuler(this);
      this.tiroir = gabarit.tiroir;
      fenetre.addEventListener("fermeture", () => (this.fenetre = this.tiroir = null));
    },
    /** Vide le tapis : plus aucune pièce ni aucun billet, ni verdict ; ↶ remet tout. */
    vider() {
      if (this.tapis.length) retenir(this);
      this.solutionEnCours = undefined;
      this.tapis = [];
      this.verdict = "";
      this.note = "";
      this.rendreTapis();
      elementExige("#monnaieVerdict", this.corps).replaceChildren();
    },
    /** le tiroir : les centimes (pièces de 1 à 50 c) et les gros billets */
    dessinerTiroir(tiroir) {
      const preferences = this.prefs();
      tiroir.innerHTML = html`<div class="titreDeGroupe">Pièces et billets</div>
      <label class="caseACocher" title="Pièces de 1, 2, 5, 10, 20 et 50 centimes"><input type="checkbox" id="monnaieCentimes"${preferences.centimes ? html` checked` : ""}> centimes</label>
      <label class="caseACocher" title="Billets de 200 € et de 500 €"><input type="checkbox" id="monnaieGrandsBillets"${preferences.grands ? html` checked` : ""}> 200 € et 500 €</label>`;
      elementExige("#monnaieCentimes", tiroir).onchange = evenement => {
        this.regler(reglages => (reglages.centimes = /** @type {HTMLInputElement} */ (evenement.target).checked));
        quitterPrix(this);
      };
      elementExige("#monnaieGrandsBillets", tiroir).onchange = evenement => {
        this.regler(reglages => (reglages.grands = /** @type {HTMLInputElement} */ (evenement.target).checked));
        this.construire();
      };
    },
    /** Les bulles d'aide : l'élément visé et ce que l'on peut y faire. */
    bulles() {
      return [
        { sur: "#monnaieReserveZone", texte: "Un clic, ou glisser vers le tapis, pose une pièce ou un billet." },
        {
          sur: "#tapisDeMonnaie",
          texte:
            "Tirer une pièce pour la déplacer ; un clic, ou la glisser vers la réserve, la retire ; double clic : la casser.",
        },
        { sur: "#monnaiePrix", texte: "Un prix au hasard : le payer avec les pièces et les billets." },
        { sur: "#monnaieEchanger", texte: "Échanger : 10 pièces ou billets identiques contre 1 qui vaut autant." },
        { sur: "#monnaieCasser", texte: "Casser : 1 pièce ou billet contre 10 plus petits qui valent autant." },
        { sur: "#monnaieRanger", texte: "Ranger le tapis : billets en haut, pièces dessous, par valeur." },
        { sur: "#monnaieBasculeTotal", texte: "Montrer ou cacher le total du tapis." },
        { sur: "#monnaieAnnuler", texte: "Annuler le dernier geste (Ctrl+Z)." },
        { sur: "#mnVid", texte: "Vider le tapis : ↶ remet tout." },
        { sur: ".boutonReglagesPanneau", texte: "Réglages : centimes, billets de 200 € et 500 €." },
      ];
    },
    /** avec un prix à payer : Vérifier, puis un autre prix, la solution, quitter le prix */
    teteAvecUnPrixHtml(bouton) {
      const verifierHtml = html`<button class="btn actionPrincipale" id="monnaieVerifier" title="Vérifier le paiement">${svg("coche", "iconeSvg iconeDansTexte")}Vérifier</button>`;
      const autrePrixHtml = bouton(html`id="monnaiePrix"`, "Un autre prix au hasard", "de");
      const solutionHtml = bouton(
        html`id="monnaieSolution"`,
        "Solution : la façon de payer avec le moins de pièces et de billets",
        "ampoule"
      );
      const sortirHtml = bouton(
        html`id="monnaieSortirPrix"`,
        "Quitter le prix : revenir au tapis libre, avec le total comme avant",
        "annuler"
      );
      return html`${verifierHtml}
        ${autrePrixHtml}${solutionHtml}${sortirHtml}`;
    },
    /** la capsule : un prix (ou, avec un prix, Vérifier) en action principale ; les autres commandes en icônes */
    capsuleHtml(preferences) {
      /** @type {BoutonDeCapsule} */
      const bouton = (att, nom, icone, actif) =>
        html`<button type="button" class="boutonPictogramme${actif ? " on" : ""}" ${att} title="${nom}" aria-label="${nom}">${svg(icone)}</button>`;
      const prix = this.prix != null;
      const tete = prix
        ? this.teteAvecUnPrixHtml(bouton)
        : html`<button class="btn actionPrincipale" id="monnaiePrix" title="Un prix au hasard : le payer avec les pièces et les billets">${svg("de", "iconeSvg iconeDansTexte")}Un \
prix</button>`;
      const echangerHtml = bouton(
        html`id="monnaieEchanger"`,
        "Échanger : 10 pièces ou billets identiques contre 1 pièce ou 1 billet qui vaut autant",
        "paquet"
      );
      const casserHtml = bouton(
        html`id="monnaieCasser"`,
        "Casser : 1 pièce ou 1 billet contre 10 plus petits qui valent autant (double clic aussi)",
        "casser"
      );
      const rangerHtml = bouton(
        html`id="monnaieRanger"`,
        "Ranger le tapis : billets en haut, pièces dessous, par valeur",
        "liste"
      );
      const totalAffiche = preferences.total;
      const basculeHtml = bouton(
        html`id="monnaieBasculeTotal"`,
        totalAffiche ? "Total affiché : cliquer pour le cacher" : "Total caché : cliquer pour l'afficher",
        totalAffiche ? "oeil" : "cache",
        totalAffiche
      );
      return html`${tete}<span class="filet"></span>
      ${echangerHtml}${casserHtml}${rangerHtml}
      ${basculeHtml}`;
    },
    /** La pièce ou le billet de cette valeur (en centimes), parmi toutes celles qui existent ; undefined s'il n'existe pas. */
    modele(valeur) {
      return /** @type {PieceDeMonnaie} */ (PIECES.find(piece => piece.valeur === valeur));
    },
    toutesPieces() {
      return PIECES.filter(piece => this.prefs().centimes || piece.valeur >= 100);
    },
    /** Écrit une somme en centimes : « 12 € 50 » (les centimes ne s'écrivent que s'il y en a). */
    ecrireSomme(centimes) {
      const euros = Math.floor(centimes / 100),
        reste = centimes % 100;
      if (!(this.prefs().centimes || reste)) return `${euros} €`;
      return `${euros} €${reste ? " " + String(reste).padStart(2, "0") : ""}`;
    },
    nomDeValeur(valeur) {
      return valeur >= 100 ? `${valeur / 100} €` : `${valeur} c`;
    },
    /** Le dessin (image) d'une pièce ou d'un billet, à l'échelle du tapis (ou aux dimensions données, en pixels). */
    dessin(piece, dimensions = Monnaie.taille(piece).map(valeur => valeur.toFixed(1))) {
      const source = /** @type {Record<number, string>} */ (MONNAIE_IMG)[piece.valeur];
      if (!source) return html``;
      const [largeur, hauteur] = dimensions;
      return html`<img class="monnaieImage${piece.w ? " billet" : ""}" src="${source}" alt="${this.nomDeValeur(piece.valeur)}" draggable="false" width="${largeur}" height="${hauteur}">`;
    },
    total() {
      return this.tapis.reduce((somme, tapis) => somme + tapis.valeur, 0);
    },
    /** un bouton de la réserve : la pièce ou le billet, dessiné à une taille fixe */
    boutonDeReserveHtml(piece) {
      // une pièce (sans largeur) a toujours son diamètre
      const dimensions = piece.w
        ? ["74", "40"]
        : [/** @type {number} */ (piece.diametre) * 2.2, /** @type {number} */ (piece.diametre) * 2.2];
      return html`<button class="monnaieBoutonPiece" data-valeur-piece="${piece.valeur}" title="Ajouter ${this.nomDeValeur(piece.valeur)}">${this.dessin(piece, dimensions)}</button>`;
    },
    /** Dessine toute la fenêtre : prix à payer, total, tapis, réserve et commandes du bas. */
    construireOutil() {
      const corps = this.corps;
      if (!corps?.isConnected) return;
      const preferences = this.prefs();
      const prixHtml =
        this.prix != null ? html`<div class="monnaieAPayer">À payer : <b>${this.ecrireSomme(this.prix)}</b></div>` : "";
      corps.innerHTML = html`<div class="monnaieEnsemble">
      <div class="monnaieHaut">${prixHtml}<div class="monnaieTotalBloc" id="monnaieTotal"></div><div class="monnaieVerdictBloc"
        id="monnaieVerdict">${this.verdict}</div><div class="monnaieMessage" id="monnaieMessageZone"
        aria-live="polite"></div></div>
      <div class="monnaieTapisZone" id="tapisDeMonnaie"></div>
      <div class="monnaieReserve" id="monnaieReserveZone">${this.dispo().map(piece => this.boutonDeReserveHtml(piece))}</div></div>`;
      Panneaux.capsule(/** @type {HTMLElement} */ (this.fenetre), this.capsuleHtml(preferences));
      const fenetre = /** @type {HTMLElement} */ (this.fenetre);
      elementExige("#monnaieBasculeTotal", fenetre).onclick = () => {
        this.regler(reglages => (reglages.total = !reglages.total));
        this.construire();
      };
      elementExige("#monnaiePrix", fenetre).onclick = () => nouveauPrix(this);
      $("#monnaieSortirPrix", fenetre)?.addEventListener("click", () => quitterPrix(this));
      $("#monnaieVerifier", fenetre)?.addEventListener("click", () => verifier(this));
      $("#monnaieSolution", fenetre)?.addEventListener("click", () => solution(this));
      elementExige("#monnaieRanger", fenetre).onclick = () => ranger(this);
      elementExige("#monnaieEchanger", fenetre).onclick = () => armer(this, "echange");
      elementExige("#monnaieCasser", fenetre).onclick = () => armer(this, "casse");
      this.rendreTapis();
    },
    /* ----- l'échelle du tapis et la taille des pièces ----- */
    pixelsParMillimetre: 4.2,
    dispo() {
      const grands = this.prefs().grands;
      return this.toutesPieces().filter(piece => grands || piece.valeur <= 10000);
    },
    /** Construit la fenêtre, puis branche le suivi de sa taille et la réserve. */
    construire() {
      this.construireOutil();
      const corps = this.corps;
      if (!corps?.isConnected) return;
      suivreTapis(this, corps);
      brancherReserve(this, corps);
    },
    /** Relais vers decomposer() de monnaie-prix.js. */
    decomposer(somme) {
      return decomposer(this, somme);
    },
    /** Relais vers echangeables() de monnaie-echange.js. */
    echangeables() {
      return echangeables(this);
    },
    /** Relais vers dessinerTapis() de monnaie-tapis.js. */
    dessinerTapis() {
      return dessinerTapis(this);
    },
    /** Relais vers retirerPiece() de monnaie-tapis.js. */
    retirerPiece(piece) {
      return retirerPiece(this, piece);
    },
    /** Relais vers taille() de monnaie-tapis.js. */
    taille(modele) {
      return taille(this, modele);
    },
    /** Relais vers ajouter() de monnaie-tapis.js (valeur en centimes). */
    ajouter(valeur, x, y, depart) {
      return ajouter(this, valeur, x, y, depart);
    },
    /** Relais vers rendreTapis() de monnaie-tapis.js. */
    rendreTapis() {
      return rendreTapis(this);
    },
  })
);

ecouterCtrlZ(Monnaie);
declarerOutils({
  id: "monnaie",
  rang: 90,
  nom: "Monnaie",
  icone: "monnaie",
  desc: "Pièces et billets en euros, payer un prix",
  ouvrir: () => Monnaie.ouvrir(),
});

export { PIECES, Monnaie };
