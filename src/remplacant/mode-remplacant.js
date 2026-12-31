/* Le mode remplaçant : l'enseignant se fait remplacer dans SA classe, avec ses données, moins celles qui évaluent ou qui
   concernent la vie privée d'un élève. Entrer, retrouver ses gestes dans la barre de menus, sortir avec le code.
   Couche : fonctions (remplacant/). Emploie le socle (le passage d'un mode à l'autre : passage-remplacant.js ; le code ;
     « Données fermées »), le panneau du remplaçant et « Pendant votre absence » ; employé par demarrage/ (les deux boutons
     de l'écran de départ, le bouton #chipRemp), les Réglages et l'assistant.
   Données : aucune ici : le mode (coeur/edition.js), le travail du remplaçant (coeur/travail-remplacant.js), la notice
     (notice-rangee.js) et le message (message.js) sont écrits par leurs modules.
   Accroches : « storage », « pageshow », « focus », « visibilitychange » et Cadence.chaque(1) : une autre fenêtre de Glacis a engagé ou
     quitté le mode ; le message à la fin de la journée, inscrit auprès du déroulé (EcranJournee.declarerFin) ; la sortie, auprès de
     « Données fermées » ; « rafraichir » (le bouton du haut suit le mode).
   Pourquoi ainsi : c'est une couche posée sur la page de la classe (et non plus une édition à part, 12 novembre 2026). Une
     seule table dit ce qui est ouvert (coeur/droits-acces.js) ; ce module n'en connaît rien et n'en décide rien. Le mode
     dure, même si Glacis est fermé puis rouvert, jusqu'à ce que l'enseignant le quitte ; et il vaut pour toutes les fenêtres
     de ce poste : chacune fait le passage entier, sans quoi l'une montrerait encore ce que l'autre vient de fermer. */
import { demarre, demarrer, toutRafraichir } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DonneesFermees } from "../coeur/donnees-fermees.js";
import { EcransProteges } from "../coeur/ecrans-proteges.js";
import { EDITION, ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { ouvrirMenuFlottant } from "../coeur/menu-flottant.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { engagerLeMode, quitterLeMode } from "../coeur/passage-remplacant.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { montrerJournee } from "../coeur/vues.js";
import { EditeurPlan } from "../journee/cahier-journal.js";
import { EcranJournee } from "../journee/deroule.js";
import { PanneauRemplacant } from "./panneau-remplacant.js";
import { RetourDeLEnseignant } from "./retour-enseignant.js";

/** Le mode remplaçant de la classe : `Remplacant.actif` dit s'il est en cours ; `demarrer()` l'engage ; `entrer()` laisse
 *  l'enseignant commencer (son code) ; `quitter()` rend Glacis à l'enseignant ; `infos(onglet)` ouvre le panneau
 *  (« accueil », « notice », « mode » ou « message »). */
const Remplacant = {
  /** Vrai tant que le mode est engagé sur ce poste. */
  get actif() {
    return ModeRemplacant.actif();
  },
  /** Une classe restreinte : l'édition Remplaçant ou le mode remplaçant de la classe (conseils, tutoriels et visites
   *  qui touchent la classe privée sont écartés). L'assistant (Assistant.restreint), les visites guidées et la prise en main la lisent ici. */
  restreint() {
    return EDITION === "remplacant" || this.actif;
  },
  /** « Je suis remplaçant·e » : engage le mode, démarre la classe, puis ouvre l'accueil du remplaçant. */
  async demarrer() {
    await this.confierLaClasse();
    if (demarre) toutRafraichir();
    else demarrer();
    setTimeout(() => this.infos("accueil"), 400);
  },
  /** Ferme ce que l'enseignant avait ouvert, en gardant pour lui le texte qu'il écrivait, puis engage le mode.
   *  @param {boolean} [suite] une autre fenêtre l'a déjà engagé */
  async confierLaClasse(suite = false) {
    if (this.actif) return;
    await engagerLeMode({ fermerLesEcrans: () => Code.fermerLesEcrans(), suite });
    EcransProteges.refermerTout(); // les écrans qui se redessinent le font avec les règles du mode
    this.montrerLeMode();
  },
  /** Une autre fenêtre de Glacis a engagé ou quitté le mode : celle-ci fait le même passage, et reste verrouillée si la classe a un
   *  code. @returns {?Promise<void>} le passage en cours, ou null */
  suivreLesAutresFenetres() {
    if (!this._passage && ModeRemplacant.changeAilleurs())
      this._passage = this.passerCommeLAutre()
        .catch(erreur => Crochets.signaler("mode remplaçant", erreur))
        .finally(() => (this._passage = null));
    return this._passage;
  },
  /** Le passage que suit suivreLesAutresFenetres. @type {?Promise<void>} */
  _passage: null,
  /** Fait dans cette fenêtre ce qu'une autre vient de faire. */
  async passerCommeLAutre() {
    if (this.actif) {
      Code.finirLaSaisie(); // ce que le remplaçant écrivait ici
      await this.rendreLaClasse(true);
    } else {
      await this.confierLaClasse(true);
      if (demarre) toutRafraichir();
    }
    if (!demarre) this.preparerLEcranDeDepart();
  },
  /** « Commencer » : l'enseignant ouvre sa classe. Son code, s'il en a un ; sinon, une question si un remplacement est en
   *  cours. Faux : on reste sur l'écran de départ. @returns {Promise<boolean>} */
  async entrer() {
    if (Code.defini()) {
      if (!Code.actif() && !(await Code.demander("Ouvrir la classe", "Code de l'enseignant, à 4 chiffres.")))
        return false;
    } else if (
      this.actif &&
      !(await Dialogue.confirmer("Un remplacement est en cours. Le terminer et ouvrir la classe de l'enseignant ?", {
        ok: "Terminer le remplacement",
      }))
    )
      return false;
    if (this.actif) await this.rendreLaClasse();
    return true;
  },
  /** « Quitter le mode remplaçant » et « J'ai le code » : la même question, puis ce que l'enseignant a manqué. */
  async quitter() {
    if (!(await this.entrer())) return false;
    montrerJournee();
    this.montrerLeRetour();
    return true;
  },
  /** Ferme les fenêtres ouvertes par le remplaçant et rend toutes ses données à l'enseignant.
   *  @param {boolean} [suite] une autre fenêtre les lui a déjà rendues */
  async rendreLaClasse(suite = false) {
    document.querySelectorAll('[id^="panneau-"]').forEach(panneau => Panneaux.fermer(panneau.id.slice(8)));
    document.querySelector(".remplacantBulle")?.remove();
    await quitterLeMode(suite);
    this.montrerLeMode();
  },
  /** L'écran de départ dit qui entre par où : un cadenas sur « Commencer » s'il y a un code, et ce qu'ouvre « Je suis
   *  remplaçant·e ». */
  preparerLEcranDeDepart() {
    const code = Code.defini(),
      bouton = $("#btnStart"),
      note = $("#startRempNote");
    if (bouton) bouton.innerHTML = html`${code ? svg("verrou") : ""}Commencer`;
    if (!note) return;
    if (this.actif) note.textContent = "Un remplacement est en cours : ce bouton le reprend.";
    else
      note.textContent = code
        ? "Toute la journée, sans les données sensibles. Aucun code."
        : "Toute la journée. Les données sensibles sont masquées.";
  },
  /** « Pendant votre absence », s'il y a quelque chose à voir. */
  montrerLeRetour() {
    if (!this.actif && TravailRemplacant.aRevoir().length) RetourDeLEnseignant.ouvrir();
  },
  /** Le bouton du haut et les écrans suivent le mode : le menu du remplaçant, ou ce que l'enseignant n'a pas encore vu. */
  montrerLeMode() {
    const bouton = $("#chipRemp"),
      aRevoir = !this.actif && TravailRemplacant.aRevoir().length > 0;
    document.body.classList.toggle("modeRemp", this.actif);
    if (!bouton) return;
    bouton.classList.toggle("hidden", !this.actif && !aRevoir);
    bouton.title = this.actif ? "Notice, message et journée du remplaçant" : "Ce qui s'est passé pendant votre absence";
    elementExige(".barreTexte", bouton).textContent = aRevoir ? "Pendant votre absence" : "Remplaçant·e";
  },
  /** Un clic sur le bouton du haut : le menu du remplaçant, ou « Pendant votre absence » pour l'enseignant.
   *  @param {HTMLElement} bouton */
  ouvrirLeMenu(bouton) {
    document.querySelector(".remplacantBulle")?.remove();
    if (!this.actif) return RetourDeLEnseignant.ouvrir();
    /** @type {Array<{icone: string, texte: string, faire: () => unknown}>} */
    const lignes = [
      { icone: "personne", texte: "Pour commencer", faire: () => this.infos("accueil") },
      { icone: "fichier", texte: "Notice de la classe", faire: () => this.infos("notice") },
      { icone: "message", texte: "Message à l'enseignant", faire: () => this.infos("message") },
      { icone: "crayon", texte: "Modifier la journée", faire: () => EditeurPlan.ouvrir() },
      { icone: "grille", texte: "Utiliser Glacis", faire: () => this.infos("mode") },
      { icone: "verrou", texte: "Quitter le mode remplaçant", faire: () => this.quitter() },
    ];
    const menu = ouvrirMenuFlottant({
      classe: "menuRemplacant",
      nom: "Remplacement",
      contenu: html`${lignes.map(({ icone, texte }, rang) => html`<button type="button" class="ligneDeMenu" role="menuitem" data-rang="${rang}">${svg(icone)}<span>${texte}</span></button>`)}`,
      repere: bouton.getBoundingClientRect(),
      bouton,
    });
    menu.addEventListener("click", evenement => {
      const ligne = /** @type {?HTMLElement} */ (/** @type {HTMLElement} */ (evenement.target).closest(".ligneDeMenu"));
      if (!ligne) return;
      menu.hidePopover();
      lignes[Number(ligne.dataset.rang)].faire();
    });
  },
  /** Ouvre le panneau du remplaçant sur « accueil », « notice », « mode » ou « message ». @param {string} [onglet] */
  infos(onglet) {
    PanneauRemplacant.ouvrir(onglet);
  },
};

DonneesFermees.declarerSortie(() => Remplacant.quitter());
Crochets.sur("rafraichir", () => Remplacant.montrerLeMode());
/* l'autre fenêtre le dit tout de suite ; une fenêtre qui dormait l'apprend à son réveil, avant ses propres tâches */
for (const reveil of ["storage", "pageshow", "focus"])
  addEventListener(reveil, () => Remplacant.suivreLesAutresFenetres());
document.addEventListener("visibilitychange", () => Remplacant.suivreLesAutresFenetres());
Cadence.chaque(1, () => Remplacant.suivreLesAutresFenetres(), { sansAttendre: true });
/* la journée finie, le remplaçant reçoit le message de fin après chaque geste (journee/deroule.js, Deroule.modifier) ;
   la journée n'importe pas ce module : c'est lui qui s'inscrit auprès d'elle */
EcranJournee.declarerFin(() => {
  if (Remplacant.actif) setTimeout(() => Remplacant.infos("message"), 900);
});

export { Remplacant };
