/* Outils à manipuler : les Boîtes de 10, et le cadre commun de la Balance des nombres, du Triangle des opérations et
   des Réglettes.
   Couche : fonctions (outils/). Emploie aussi tableaux/ (Tableau.oublierManipuler : le tableau blanc oublie la
     fenêtre quand elle se vide).
   Données : lit et écrit la section « manipuler » des préférences ; mpPrefs borne les réglages relus.
   Accroches : les trois autres outils s'inscrivent ici (Manipuler.declarerOutil) ; Manipuler.glisser est le
     glisser-déposer employé aussi par la droite graduée, le tableau des nombres et le tableau de numération.
   Pourquoi ainsi (demandes et décisions d'origine) :
   OUTILS À MANIPULER : trois fenêtres d'outil
   indépendantes, à glisser-déposer au doigt ou à la souris :
   · Boîtes de 10 (ce module) : des jetons de couleur à glisser depuis la réserve dans les cases ; le jeton « tombe »
     dans sa case (petite chute, puis il s'écrase et rebondit) ; boîtes en ligne de 10 ou en double colonne de 5 ;
     plusieurs couleurs de jetons ; un jeton lâché ailleurs dans la fenêtre y reste, un jeton remis dans la réserve
     disparaît ; un clic sur une pile remplit la case libre suivante.
   · Balance des nombres (outils/balance-nombres.js) : un poids accroché au crochet n vaut n ; le fléau penche et oscille
     comme une vraie balance (ressort amorti), les poids se balancent ; « Caler » tient le fléau à l'horizontale.
   · Triangle des opérations (outils/triangle-operations.js) : un nombre sur chaque sommet ; rouler le triangle fait
     tourner les symboles (a + b = c ; b = c − a ; c − a = b) ; le retourner échange les deux parties.
   · Réglettes Cuisenaire (outils/reglettes.js, ajoutées le soir du 17 novembre) : réglettes de 1 à 10 aux couleurs du
     commerce, posées sur un tapis d'unités, aimantées bout à bout en trains ; comparer, escalier, règle graduée.
   Commun (Manipuler) : la fenêtre (Panneaux : ligne de réglages, actions, ↶ et « Tout enlever »), le glisser-déposer
   (Manipuler.glisser : copie fixe .manipulerCopieFlottante qui suit le doigt ou la souris ; un appui sans déplacement est un clic),
   l'état prefs.manipuler = {boites:{n, forme, couleurs, cases, libres, voir}, balance:{…}, triangle:{…}, reglettes:{…}} (couleurs :
   numéros dans MP_COUL ; cases : n tableaux de 10 numéros de couleur ou null ; libres : [{x, y, couleur}] en fractions de la
   zone) et l'historique ↶ de chaque outil (Ctrl+Z dans sa fenêtre). */
import { Fenetres } from "../coeur/fenetres.js";
import { declarerIcones, svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { identifiantDuPanneau, panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { MP_ZONE } from "./manipuler-bulles.js";
import { elementSousLeDoigt, glisserUnElement } from "./manipuler-glisser.js";
import { bornerLaBalance, bornerLesBoites, bornerLeTriangle, MP_COUL } from "./manipuler-reglages.js";
import { declarerOutils } from "./outils.js";
import { Tableau } from "../tableaux/tableaux.js";

declarerIcones({
  manipuler:
    '<circle cx="6.5" cy="6.5" r="3"/><circle cx="6.5" cy="17.5" r="3"/><path d="M17 3.5 21.5 11h-9z"/><path d="M13 15h8M13 19h8"/>',
  boitesDix:
    '<rect x="2.5" y="7.5" width="19" height="9" rx="1.6"/><path d="M6.3 7.5v9M10.1 7.5v9M13.9 7.5v9M17.7 7.5v9"/>' +
    '<circle cx="4.4" cy="12" r="1.1" fill="currentColor"/><circle cx="8.2" cy="12" r="1.1" fill="currentColor"/>',
  triangleOps: '<path d="M12 3.5 21.5 19.5h-19z"/><path d="M10 14.5h4M12 12.5v4"/>',
  balanceNb:
    '<path d="M12 5v14M8 20h8M3 8h18"/><path d="M6 8v3M18 8v5"/><rect x="4" y="11" width="4" height="4" rx="1"/><rect x="16" y="13" width="4" height="4" rx="1"/>',
});
/** @typedef {import("../coeur/panneaux.js").TiroirDePanneau} TiroirDePanneau */
/** @typedef {import("./manipuler-reglages.js").PreferencesDeBoites} PreferencesDeBoites */
/** @typedef {import("./manipuler-reglages.js").PreferencesDeBalance} PreferencesDeBalance */
/** @typedef {import("./manipuler-reglages.js").PreferencesDeTriangle} PreferencesDeTriangle */
/** @typedef {import("./reglettes.js").PreferencesDeReglettes} PreferencesDeReglettes */
/** @typedef {import("./manipuler-boites.js").MembresDesBoites} MembresDesBoites */

/** Les quatre outils de la fenêtre, par leur nom dans les préférences.
 *  @typedef {"boites" | "balance" | "triangle" | "reglettes"} NomDOutil */
/** Les réglages des quatre outils (prefs.manipuler).
 *  @typedef {{boites: PreferencesDeBoites, balance: PreferencesDeBalance, triangle: PreferencesDeTriangle,
 *    reglettes: PreferencesDeReglettes}} ReglagesDeManipuler */
/** Les mêmes réglages tels qu'un fichier les donne : tout peut manquer.
 *  @typedef {{boites?: Partial<PreferencesDeBoites>, balance?: Partial<PreferencesDeBalance>,
 *    triangle?: Partial<PreferencesDeTriangle>, reglettes?: Partial<PreferencesDeReglettes>} | undefined} ReglagesRelus */
/** Un bouton de la capsule d'un outil : « prim » pour l'action principale (écrite en toutes lettres), « on » s'il est
 *  allumé, « faire » au clic.
 *  @typedef {{id: string, icone: string, nom: string, title: string, prim?: boolean, on?: boolean,
 *    faire: () => void}} ActionDOutil */
/** Ce qu'un outil de la fenêtre offre à Manipuler : « rendre » le dessine dans le fond donné ; le reste est facultatif
 *  (réglages du tiroir, boutons de la capsule, départ, reprise après ↶, après « Tout enlever », touches du clavier).
 *  @typedef {{rendre(fond: ElementDePage): void, options?(tiroir: HTMLElement): void, actions?(): ActionDOutil[],
 *    quitter?(): void, reprendre?(): void, apresVider?(): void,
 *    touche?(evenement: KeyboardEvent): boolean | void}} OutilDeManipulation */
/** La fonction qui borne les réglages relus des réglettes (les autres outils sont bornés par manipuler-reglages.js).
 *  @typedef {(relus: Partial<PreferencesDeReglettes> | undefined) => PreferencesDeReglettes} BornageDesReglettes */
/** La fenêtre d'un outil : identifiant du panneau, rang, nom et pictogramme dans le menu Outils, taille d'ouverture.
 *  @typedef {{id: string, rang: number, nom: string, icone: string, desc: string, largeur: number,
 *    h: number}} FenetreDOutil */
/** La fenêtre commune et le glisser-déposer : les signatures de ses membres.
 *  @typedef {{reglagesLus: ReglagesDeManipuler | null, preferencesBrutes: unknown, historique: Record<NomDOutil, string[]>,
 *    declarerOutil(id: NomDOutil, objet: OutilDeManipulation, normaliser?: BornageDesReglettes): void,
 *    outilInscrit(outil: NomDOutil): OutilDeManipulation,
 *    lireReglages(): ReglagesDeManipuler,
 *    contenu(outil: NomDOutil, reglages?: ReglagesDeManipuler): object,
 *    regler(modification: (reglages: ReglagesDeManipuler) => void): void,
 *    actif: NomDOutil | null,
 *    clavier(evenement: EvenementSur<HTMLElement, KeyboardEvent>): void,
 *    fond(outil: NomDOutil): ElementDePage | null,
 *    trouver(outil: NomDOutil, selection: string): ElementDePage | null,
 *    ouvert(outil: NomDOutil): boolean,
 *    ouvrir(outil: NomDOutil): void,
 *    tiroirs: Partial<Record<NomDOutil, TiroirDePanneau>>,
 *    fenetre(outil: NomDOutil): ElementDePage | null,
 *    monterEnTete(outil: NomDOutil, fenetre: HTMLElement): void,
 *    bulles(outil: NomDOutil): {sur: string, texte: string}[],
 *    rendre(outil: NomDOutil): void,
 *    barre(outil: NomDOutil): void,
 *    acts(outil: NomDOutil): void,
 *    majHistorique(outil: NomDOutil): void,
 *    annuler(outil: NomDOutil): void,
 *    vider(outil: NomDOutil): void,
 *    glisser(evenement: PointerEvent, geste: import("./manipuler-glisser.js").GesteDeGlisser): void,
 *    sous(x: number, y: number): Element | null}} MembresDeManipuler */
/** Les Boîtes de 10 : les membres écrits ici (les autres viennent de manipuler-boites.js).
 *  @typedef {{declarerPartie(partie: PartieDObjet<Boites10Entier>): void,
 *    lireReglages(): PreferencesDeBoites,
 *    regler(modification: (reglages: PreferencesDeBoites) => void): void,
 *    jetonHtml(teinte: number, cls?: string, attrs?: string, style?: string): string,
 *    caseDeBoiteHtml(teinte: number | null, boite: number, indice: number): string}} MembresDeBaseDeBoites10 */
/** Les Boîtes de 10 entières. @typedef {MembresDeBaseDeBoites10 & MembresDesBoites} Boites10Entier */

/** les quatre fenêtres (id du panneau, nom et pictogramme dans le menu Outils, taille d'ouverture en rem)
 *  @type {Record<NomDOutil, FenetreDOutil>} */
const MP_FEN = {
  boites: {
    id: "boitesDix",
    rang: 140, // place dans la liste des outils
    nom: "Boîtes de 10",
    icone: "boitesDix",
    desc: "Jetons de couleur à glisser dans les cases",
    largeur: 64,
    h: 40,
  },
  balance: {
    id: "balanceNb",
    rang: 150, // place dans la liste des outils
    nom: "Balance des nombres",
    icone: "balanceNb",
    desc: "Un poids sur 3 et un sur 5 équilibrent un poids sur 8",
    largeur: 60,
    h: 42,
  },
  triangle: {
    id: "triangleOps",
    rang: 160, // place dans la liste des outils
    nom: "Triangle des opérations",
    icone: "triangleOps",
    desc: "Le faire rouler : + et −, × et ÷, place du signe =",
    largeur: 64,
    h: 42,
  },
  reglettes: {
    id: "reglettes",
    rang: 170, // place dans la liste des outils
    nom: "Réglettes Cuisenaire",
    icone: "reglettes",
    desc: "Les nombres de 1 à 10 en longueurs de couleur : trains, écarts, escalier",
    largeur: 70,
    h: 44,
  },
};
/** les trois autres outils de la fenêtre (balance, triangle, réglettes) s'y inscrivent à leur chargement :
   Manipuler.declarerOutil(id, objet, normaliser) ; « boites » est écrit ici
 * @type {Partial<Record<NomDOutil, {objet: OutilDeManipulation, normaliser?: BornageDesReglettes}>>}
 */
const OUTILS_INSCRITS = {};
/** Réglages de départ des outils à manipuler (Boîtes de 10, Balance des nombres, Triangle, Réglettes), par outil.
 *  @type {ReglagesDeManipuler} */
const MP_DEFAUT = {
  boites: { n: 2, forme: "ligne", couleurs: [0, 1], cases: [], libres: [], voir: false },
  balance: { gauche: [], droite: [], cale: false, voir: true },
  triangle: { ops: "add", valeurs: [null, null, null], rotation: 0, estRetourne: 0, autre: "" },
  reglettes: {
    reglettes: [],
    gamme: 10,
    afficherNombres: true,
    unites: false,
    quad: true,
    regle: false,
    calc: false,
    comparer: false,
  },
};
/** réglages relus et bornés (un fichier de séance peut venir d'ailleurs)
 *  @param {ReglagesRelus} reglages
 *  @returns {ReglagesDeManipuler}
 */
function mpPrefs(reglages) {
  reglages = reglages && typeof reglages === "object" ? reglages : {};
  // chaque outil part de ses réglages par défaut, complétés par ceux du fichier
  const reglBoites = { ...MP_DEFAUT.boites, ...(reglages.boites || {}) },
    reglBalance = { ...MP_DEFAUT.balance, ...(reglages.balance || {}) },
    reglTriangle = { ...MP_DEFAUT.triangle, ...(reglages.triangle || {}) };
  bornerLesBoites(reglBoites);
  bornerLaBalance(reglBalance);
  bornerLeTriangle(reglTriangle);
  // les réglettes ont leur propre bornage, inscrit par l'outil lui-même
  return {
    boites: reglBoites,
    balance: reglBalance,
    triangle: reglTriangle,
    // les Réglettes sont toujours inscrites quand on lit les réglages (outils/reglettes.js, chargé avec la page)
    reglettes: /** @type {{normaliser: BornageDesReglettes}} */ (OUTILS_INSCRITS.reglettes).normaliser(
      reglages.reglettes
    ),
  };
}
/** un bouton de la capsule d'un outil : l'action principale avec son nom, les autres en icône
 *  @param {ActionDOutil} action */
const boutonDActionHtml = action => {
  const allume = action.on ? " on" : "";
  if (action.prim)
    return html`<button type="button" class="btn actionPrincipale${allume}" id="${action.id}" title="${action.title}">${svg(action.icone, "iconeSvg iconeDansTexte")}${action.nom}</button>`;
  return html`<button type="button" class="boutonPictogramme${allume}" id="${action.id}" title="${action.title}" aria-label="${action.nom}">${svg(action.icone)}</button>`;
};
/** La fenêtre commune des outils à manipuler, et leur glisser-déposer. `Manipuler.declarerOutil` y inscrit un outil ; `Manipuler.glisser` déplace un élément au doigt ou à la souris. */
const Manipuler = /** @type {MembresDeManipuler} */ (
  /** @satisfies {MembresDeManipuler & ThisType<MembresDeManipuler>} */ ({
    reglagesLus: null,
    preferencesBrutes: undefined,
    historique: { boites: [], balance: [], triangle: [], reglettes: [] },
    /** Un outil de la fenêtre s'inscrit : son objet, et (réglettes) la fonction qui borne ses réglages relus d'un fichier. */
    declarerOutil(id, objet, normaliser) {
      if (OUTILS_INSCRITS[id]) throw new Error(`Manipuler : l'outil « ${id} » est déjà inscrit`);
      OUTILS_INSCRITS[id] = { objet, normaliser };
    },
    outilInscrit(outil) {
      // les quatre outils sont inscrits au chargement de la page : la recherche trouve toujours
      return outil === "boites" ? Boites10 : /** @type {OutilDeManipulation} */ (OUTILS_INSCRITS[outil]?.objet);
    },
    /* réglages relus et bornés (un fichier de séance peut venir d'ailleurs ; anciennes versions : prefs.tableau) */
    lireReglages() {
      const toutesPrefs = Prefs.lire(),
        raw = toutesPrefs.manipuler ?? toutesPrefs.tableau?.manipuler;
      if (!this.reglagesLus || raw !== this.preferencesBrutes) {
        this.reglagesLus = mpPrefs(raw);
        this.preferencesBrutes = raw;
      }
      return this.reglagesLus;
    },
    /** ce que ↶ remet (pas l'affichage du nombre ou de l'égalité, ni les couleurs de la réserve) */
    contenu(outil, reglages = Manipuler.lireReglages()) {
      if (outil === "boites") {
        const { n, forme, cases, libres } = reglages.boites;
        return { n, forme, cases, libres };
      }
      if (outil === "balance") {
        const { gauche, droite, cale } = reglages.balance;
        return { gauche, droite, cale };
      }
      if (outil === "reglettes") return { reglettes: reglages.reglettes.reglettes };
      const { valeurs, rotation, estRetourne, ops } = reglages.triangle;
      return { valeurs, rotation, estRetourne, ops };
    },
    /** Modifie les réglages (« modification » reçoit leur objet), garde de quoi annuler (↶) et enregistre. */
    regler(modification) {
      const reglages = this.lireReglages(),
        /** @type {Record<string, string>} */
        avant = {};
      for (const outil in MP_FEN)
        avant[outil] = JSON.stringify(this.contenu(/** @type {NomDOutil} */ (outil), reglages));
      modification(reglages);
      const changes = /** @type {NomDOutil[]} */ (Object.keys(MP_FEN)).filter(
        outil => JSON.stringify(this.contenu(outil, reglages)) !== avant[outil]
      );
      changes.forEach(outil => {
        this.historique[outil].push(avant[outil]);
        if (this.historique[outil].length > 80) this.historique[outil].shift();
      });
      const relus = mpPrefs(reglages); // relu et borné (ex. une boîte de plus : ses 10 cases vides)
      Prefs.ecrire({ manipuler: relus });
      Tableau.oublierManipuler();
      this.preferencesBrutes = Prefs.lire().manipuler;
      this.reglagesLus = this.preferencesBrutes === relus ? relus : null;
      changes.forEach(outil => this.majHistorique(outil));
    },
    /* le clavier (flèches du triangle, Ctrl+Z) va à la fenêtre touchée en dernier, tant qu'on n'a pas touché ailleurs */
    actif: null,
    /** Le clavier : Ctrl+Z annule, et l'outil actif reçoit ses touches (flèches du triangle). */
    clavier(evenement) {
      const outil = this.actif;
      if (!outil || !this.ouvert(outil) || evenement.target.closest?.("input, textarea, select, [contenteditable]"))
        return;
      if ((evenement.ctrlKey || evenement.metaKey) && !evenement.shiftKey && evenement.key.toLowerCase() === "z") {
        evenement.preventDefault();
        evenement.stopImmediatePropagation();
        this.annuler(outil);
        return;
      }
      if (
        !evenement.ctrlKey &&
        !evenement.metaKey &&
        !evenement.altKey &&
        this.outilInscrit(outil).touche?.(evenement)
      ) {
        evenement.preventDefault();
        evenement.stopImmediatePropagation();
      }
    },
    /* la fenêtre d'un outil */
    /** cherché dans la fenêtre vivante : la copie qui joue la sortie d'une fenêtre fermée (coeur/animations.js) garde les
     identifiants de son contenu pendant 200 ms : sans cette recherche, une réouverture immédiate se dessinerait dans l'ancienne copie */
    fond(outil) {
      const fond = panneauOuvert(MP_FEN[outil].id)?.querySelector("#mpF-" + outil);
      return fond?.isConnected ? fond : null;
    },
    trouver(outil, selection) {
      return this.fond(outil)?.querySelector(selection) ?? null;
    },
    ouvert(outil) {
      return !!this.fond(outil);
    },
    /** Ouvre (ou ferme) la fenêtre de l'outil « outil ». */
    ouvrir(outil) {
      const fenetreDef = MP_FEN[outil],
        definition = this.outilInscrit(outil);
      Fenetres.declarerMini(fenetreDef.id); // fenêtre d'outil (coeur/fenetres.js, chargé après ce module) : poignée, réduire, charte des outils
      Panneaux.basculer(
        fenetreDef.id,
        {
          titre: fenetreDef.nom,
          icone: fenetreDef.icone,
          largeur: fenetreDef.largeur,
          h: fenetreDef.h,
          agrandir: true,
        },
        (corps, fenetre) => {
          corps.classList.add("manipulerCorps");
          corps.style.setProperty("--cd", MP_COUL[0]);
          corps.innerHTML = html`<div class="manipulerFond mp-${outil}" id="mpF-${outil}"></div>`;
          this.monterEnTete(outil, fenetre);
          fenetre.addEventListener("fermeture", () => {
            definition.quitter?.();
            delete this.tiroirs[outil];
            if (this.actif === outil) this.actif = null;
          });
          this.actif = outil;
          this.rendre(outil);
        }
      );
    },
    tiroirs: {},
    fenetre(outil) {
      return panneauOuvert(MP_FEN[outil].id);
    },
    /** l'en-tête dans le gabarit : ↶ et la corbeille (tout enlever), le tiroir ⚙ des réglages de l'outil (s'il en a) et « ? » ; les actions sont dans la capsule */
    monterEnTete(outil, fenetre) {
      const definition = this.outilInscrit(outil);
      Panneaux.commandes(
        fenetre,
        `<button type="button" class="boutonPictogramme manipulerAnnuler" title="Annuler (Ctrl+Z)" aria-label="Annuler">${svg("annuler")}</button>` +
          `<button type="button" class="boutonPictogramme danger manipulerVider" title="Tout enlever (annuler remet tout)" aria-label="Tout enlever">${svg("corbeille")}</button>`
      );
      /** @type {HTMLElement} */ (fenetre.querySelector(".manipulerAnnuler")).onclick = () => this.annuler(outil);
      /** @type {HTMLElement} */ (fenetre.querySelector(".manipulerVider")).onclick = () => this.vider(outil);
      if (definition.options)
        this.tiroirs[outil] = Panneaux.tiroir(fenetre, {
          nom: "Réglages de l'outil",
          construire: tiroir => {
            tiroir.replaceChildren();
            /** @type {Required<OutilDeManipulation>} */ (definition).options(tiroir);
          },
        });
      Panneaux.aide(fenetre, () => this.bulles(outil));
    },
    /** une bulle par commande : la zone de l'outil, ses actions, ↶, la corbeille et l'écrou */
    bulles(outil) {
      const actions = this.outilInscrit(outil).actions?.() || [];
      return [
        MP_ZONE[outil],
        ...actions.map(action => ({ sur: "#" + action.id, texte: action.title })),
        { sur: ".manipulerAnnuler", texte: "Annuler le dernier geste (Ctrl+Z)." },
        { sur: ".manipulerVider", texte: "Tout enlever : ↶ remet tout." },
        ...(this.tiroirs[outil] ? [{ sur: ".boutonReglagesPanneau", texte: "Réglages de l'outil." }] : []),
      ];
    },
    /** redessine l'outil et sa ligne de réglages */
    rendre(outil) {
      const fond = this.fond(outil);
      if (!fond) return;
      this.outilInscrit(outil).rendre(fond);
      this.barre(outil);
    },
    barre(outil) {
      this.tiroirs[outil]?.rendre();
      this.acts(outil);
    },
    /** la capsule : les actions de l'outil (la première marquée « prim » en action principale, les autres en icônes) */
    acts(outil) {
      const fenetre = this.fenetre(outil);
      if (!fenetre) return;
      const actions = this.outilInscrit(outil).actions?.() || [];
      Panneaux.capsule(fenetre, html`${actions.map(boutonDActionHtml)}`);
      actions.forEach(action => {
        const bouton = /** @type {?HTMLElement} */ (fenetre.querySelector("#" + action.id));
        if (bouton) bouton.onclick = () => action.faire();
      });
      this.majHistorique(outil);
    },
    majHistorique(outil) {
      const boutonAnnuler = /** @type {?HTMLButtonElement} */ (this.fenetre(outil)?.querySelector(".manipulerAnnuler"));
      if (boutonAnnuler) boutonAnnuler.disabled = !this.historique[outil].length;
    },
    /** ↶ : remet l'état d'avant la dernière modification de l'outil. */
    annuler(outil) {
      const ancien = this.historique[outil].pop();
      if (!ancien) return;
      const reglages = this.lireReglages();
      Object.assign(reglages[outil], JSON.parse(ancien));
      Prefs.ecrire({ manipuler: reglages });
      this.reglagesLus = null;
      this.outilInscrit(outil).reprendre?.();
      this.rendre(outil);
    },
    /** Tout enlever : vide l'outil (avec de quoi annuler). */
    vider(outil) {
      this.regler(reglages => {
        if (outil === "boites") {
          reglages.boites.cases = reglages.boites.cases.map(rangee => rangee.map(() => null));
          reglages.boites.libres = [];
        } else if (outil === "balance") {
          reglages.balance.gauche = [];
          reglages.balance.droite = [];
        } else if (outil === "reglettes") reglages.reglettes.reglettes = [];
        else reglages.triangle.valeurs = [null, null, null];
      });
      this.outilInscrit(outil).apresVider?.();
      this.outilInscrit(outil).reprendre?.();
      this.rendre(outil);
    },
    /** Le glisser-déposer commun (voir manipuler-glisser.js) : relais, car d'autres outils l'appellent par Manipuler. */
    glisser(evenement, geste) {
      return glisserUnElement(evenement, geste);
    },
    /** La cible sous le doigt. */
    sous(x, y) {
      return elementSousLeDoigt(x, y);
    },
  })
);

/* ---------- Boîtes de 10 ---------- */
// le dessin et les gestes (manipuler-boites.js) sont ajoutés au chargement par declarerPartie : d'où le passage par unknown
/** Les boîtes de 10 jetons (outil de manipulation, dans Manipuler). */
const Boites10 = /** @type {Boites10Entier} */ (
  /** @type {unknown} */ (
    /** @satisfies {MembresDeBaseDeBoites10 & ThisType<Boites10Entier>} */ ({
      /** Le dessin, les gestes et les réglages des boîtes sont écrits dans outils/manipuler-boites.js : il ajoute ses membres ici, sans en remplacer un. */
      declarerPartie(partie) {
        for (const nom of Object.keys(partie)) {
          if (Object.hasOwn(this, nom))
            throw new Error(`Boites10.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
          /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[nom] =
            /** @type {Record<string, unknown>} */ (partie)[nom];
        }
      },
      lireReglages() {
        return Manipuler.lireReglages().boites;
      },
      regler(modification) {
        Manipuler.regler(reglages => modification(reglages.boites));
      },
      /** ordre de remplissage d'une boîte : de gauche à droite (ligne), colonne après colonne (double colonne de 5) */
      jetonHtml(teinte, cls = "", attrs = "", style = "") {
        return html`<i class="manipulerJeton${cls}" style="--j:${MP_COUL[teinte]}${style}"${attrs}></i>`;
      },
      /** une case d'une boîte : vide, ou avec son jeton (qu'on peut reprendre) */
      caseDeBoiteHtml(teinte, boite, indice) {
        const jeton =
          teinte == null
            ? ""
            : this.jetonHtml(teinte, "", html` data-boite-numero="${boite}" data-case-numero="${indice}"`);
        return html`<div class="manipulerCase" data-case-numero="${indice}">${jeton}</div>`;
      },
    })
  )
);

addEventListener(
  "pointerdown",
  evenement => {
    const id = /** @type {EventTarget} */ (evenement.target).closest?.(".panel")?.id;
    Manipuler.actif =
      /** @type {NomDOutil[]} */ (Object.keys(MP_FEN)).find(outil => identifiantDuPanneau(MP_FEN[outil].id) === id) ||
      null;
  },
  true
);
addEventListener(
  "keydown",
  evenement => Manipuler.clavier(/** @type {EvenementSur<HTMLElement, KeyboardEvent>} */ (evenement)),
  true
);
/* ---------- raccord : le menu Outils (après le Tableau de numération) ---------- */
declarerOutils(
  ...Object.entries(MP_FEN).map(([outil, fenetreDef]) => ({
    id: fenetreDef.id,
    rang: fenetreDef.rang,
    nom: fenetreDef.nom,
    icone: fenetreDef.icone,
    desc: fenetreDef.desc,
    ouvrir: () => Manipuler.ouvrir(/** @type {NomDOutil} */ (outil)),
  }))
);

export { MP_DEFAUT, Manipuler, Boites10 };
