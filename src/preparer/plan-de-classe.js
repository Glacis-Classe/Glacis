/* PRÉPARER › PLAN DE CLASSE
   Salle à l'échelle (cm), meubles à glisser et tourner, élèves à glisser,
   placement automatique avec des règles, plusieurs plans, enregistrement
   automatique (preparer/plans-de-classe.json), impression, image, étiquettes.
   Ce fichier : les données des plans (plans, meubles, places), le dessin de la salle et ses gestes, la barre ;
   le formulaire, les gestes (tirer un meuble ou un prénom), le placement automatique et les sorties sont des
   parties (plan-de-classe-formulaire.js, -gestes.js, -placement.js, -sorties.js : Plan.declarerPartie).
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil) ; emploie les élèves (eleves()).
   Données : propriétaire de preparer/plans-de-classe.json (Store « plans », declarerDonnee).
   Accroches : aucune. */
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Dialogue } from "../coeur/dialogues.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { vue } from "../coeur/vues.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { eleves, encoreUnEleve } from "../eleves/eleves-et-appel.js";
import { dessinDuPlan } from "./plan-de-classe-dessin.js";
import { dispositionDuModele } from "./plan-de-classe-disposition.js";
import { PL_MEUBLES } from "./plan-de-classe-donnees.js";
import { nettoyerPlanImporte } from "./plan-de-classe-import.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./plan-de-classe-donnees.js").PlanDeClasse} PlanDeClasse */
/** @typedef {import("./plan-de-classe-donnees.js").MeubleDuPlan} MeubleDuPlan */
/** @typedef {import("./plan-de-classe-donnees.js").RegleDePlacement} RegleDePlacement */
/** @typedef {import("./plan-de-classe-formulaire.js").MembresDuFormulaire} MembresDuFormulaire */
/** @typedef {import("./plan-de-classe-gestes.js").MembresDesGestes} MembresDesGestes */
/** @typedef {import("./plan-de-classe-placement.js").MembresDuPlacement} MembresDuPlacement */
/** @typedef {import("./plan-de-classe-sorties.js").MembresDesSorties} MembresDesSorties */
/** Ce que le fichier « plans » enregistre : les plans, le plan courant, la mémoire des voisins (« prénom|prénom » →
 *  nombre de fois côte à côte). @typedef {{plans: PlanDeClasse[], courant: ?string, voisins: Object<string, number>}} DonneesDesPlans */
/** Une place assise du plan : son meuble, son rang sur le meuble, sa position dans la salle et l'élève qui l'occupe.
 *  @typedef {{meuble: MeubleDuPlan, i: number, x: number, y: number, nom: ?string}} PlaceDuPlan */
/** D'où vient l'élève qu'on glisse : de la liste (null) ou d'une place. @typedef {?{meuble: string, i: number}} OrigineDeLEleve */
/** Les membres du plan écrits dans ce fichier (« this » y est le plan entier, avec ses parties).
 *  @typedef {{
 *    mode: string, meubleChoisi: ?string, zone: ?ElementDePage, gauchersOuverts: boolean, _clav?: boolean,
 *    declarerPartie: (partie: object) => void,
 *    data: () => DonneesDesPlans,
 *    sauver: (donnees: DonneesDesPlans) => void,
 *    courant: () => ?PlanDeClasse,
 *    modifier: (action: (plan: PlanDeClasse, donnees: DonneesDesPlans) => void, redessiner?: boolean) => void,
 *    id: () => string,
 *    planDuFichier: (texte: string) => PlanDeClasse,
 *    planImporte: (brut: import("./plan-de-classe-import.js").ValeurDuFichier) => PlanDeClasse,
 *    nouveau: (nom?: string, modele?: string) => PlanDeClasse,
 *    modele: (type: string, salle: {largeur: number, profondeur: number}, n: number) => MeubleDuPlan[],
 *    places: (plan: PlanDeClasse) => PlaceDuPlan[],
 *    voisins: (premier: PlaceDuPlan, second: PlaceDuPlan) => boolean,
 *    placesLibres: (plan: PlanDeClasse) => number,
 *    nonPlaces: (plan: PlanDeClasse) => string[],
 *    svgHtml: (plan: PlanDeClasse, options?: {ecran?: boolean}) => string,
 *    rendre: (zone: ElementDePage) => void,
 *    rendreTout: () => void,
 *    barre: () => void,
 *    outilsDuModeHtml: (meuble?: MeubleDuPlan) => string,
 *    compteDesPlacesHtml: (plan: ?PlanDeClasse) => string,
 *    action: (commande: string) => Promise<void>|void,
 *    brancherListes: (formulaire: ElementDePage) => void,
 *    dessin: () => void,
 *    touche: (evenement: KeyboardEvent) => void}} MembresDuPlan */
/** @typedef {MembresDuPlan & MembresDuFormulaire & MembresDesGestes & MembresDuPlacement & MembresDesSorties} PlanEntier */

declarerDonnee("plans", "preparer/plans-de-classe.json", { plans: [], courant: null, voisins: {} });
/** Préparer › Plan de classe : les tables, les élèves et leurs places. */
const Plan = /** @type {PlanEntier} */ (
  /** @type {MembresDuPlan & ThisType<PlanEntier>} */ ({
    mode: "eleves",
    meubleChoisi: null,
    zone: null,
    gauchersOuverts: false,
    /** Ajoute au plan de classe les membres d'une partie écrite dans un autre fichier (plan-de-classe-formulaire.js,
     *  -placement.js, -sorties.js) ; une partie ajoute, elle ne remplace pas. @param {object} partie */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k)) throw new Error(`Plan.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
      }
    },
    data() {
      return Store.get("plans");
    },
    /** @param {DonneesDesPlans} donnees */
    sauver(donnees) {
      Store.set("plans", donnees);
    },
    courant() {
      const donnees = this.data();
      return donnees.plans.find(plan => plan.id === donnees.courant) || donnees.plans[0] || null;
    },
    /** Modifie une copie des données, puis la range et redessine. @param {(plan: PlanDeClasse, donnees: DonneesDesPlans) => void} action @param {boolean} [redessiner] */
    modifier(action, redessiner = true) {
      const donnees = structuredClone(this.data()),
        plan = donnees.plans.find(plan => plan.id === (donnees.courant || donnees.plans[0]?.id));
      if (!plan) return;
      action(plan, donnees);
      plan.maj = new Date().toISOString();
      this.sauver(donnees);
      if (redessiner) this.rendreTout();
    },
    id() {
      return Math.random().toString(36).slice(2, 9);
    },
    /** Le plan d'un fichier exporté (« Fichier du plan », { maClassePlan, plan }) : un fichier écrit avec les anciens noms
     *  courts (« salle: { l, p } ») est d'abord relu avec les noms entiers (coeur/noms-des-formats.js, source
     *  « fichier:plan »), puis recopié champ par champ par planImporte. @param {string} texte @returns {PlanDeClasse} */
    planDuFichier(texte) {
      const fichier = ConversionNoms.convertir("fichier:plan", JSON.parse(texte)).valeur;
      return this.planImporte(fichier?.plan);
    },
    /** Fichier de plan (« Ouvrir un fichier ») : recopié champ par champ, nombres bornés, types pris dans les listes de l'appli
     (plan-de-classe-import.js). Erreur si ce n'est pas un plan.
     *  @param {import("./plan-de-classe-import.js").ValeurDuFichier} brut @returns {PlanDeClasse} */
    planImporte(brut) {
      return nettoyerPlanImporte(brut, () => this.id());
    },
    /** Fabrique un nouveau plan de classe à partir d'un modèle de disposition. @param {string} [nom] @param {string} [modele] */
    nouveau(nom, modele = "doubles") {
      const donnees = structuredClone(this.data()),
        /** @type {PlanDeClasse} */
        plan = {
          id: this.id(),
          nom: nom || `Plan ${donnees.plans.length + 1}`,
          salle: { largeur: 900, profondeur: 700 },
          meubles: [],
          regles: [],
          gauchers: [],
          police: "script",
        };
      plan.meubles = this.modele(modele, plan.salle, eleves().length || 22);
      donnees.plans.push(plan);
      donnees.courant = plan.id;
      this.sauver(donnees);
      return plan;
    },
    /** ----- modèles de disposition (tableau en haut) ----- @param {string} type @param {{largeur: number, profondeur: number}} salle @param {number} n */
    modele(type, salle, n) {
      return dispositionDuModele(type, salle, n, () => this.id());
    },
    /** ----- géométrie ----- @param {PlanDeClasse} plan @returns {PlaceDuPlan[]} */
    places(plan) {
      /** @type {PlaceDuPlan[]} */
      const out = [];
      plan.meubles.forEach(meuble => {
        const gabarit = PL_MEUBLES[meuble.type],
          angle = (meuble.rotation * Math.PI) / 180;
        gabarit.places.forEach(([placeX, placeY], i) =>
          out.push({
            meuble: meuble,
            i,
            x: meuble.x + placeX * Math.cos(angle) - placeY * Math.sin(angle),
            y: meuble.y + placeX * Math.sin(angle) + placeY * Math.cos(angle),
            nom: meuble.places[i] || null,
          })
        );
      });
      return out;
    },
    /** @param {PlaceDuPlan} premier @param {PlaceDuPlan} second */
    voisins(premier, second) {
      return premier.meuble === second.meuble || Math.hypot(premier.x - second.x, premier.y - second.y) < 80;
    },
    /** @param {PlanDeClasse} plan */
    placesLibres(plan) {
      return this.places(plan).filter(place => !place.nom).length;
    },
    /** Les élèves qui n'ont pas encore de place. @param {PlanDeClasse} plan */
    nonPlaces(plan) {
      const nomsPlaces = new Set(
        this.places(plan)
          .map(place => place.nom)
          .filter(Boolean)
      );
      return eleves().filter(eleve => !nomsPlaces.has(eleve));
    },
    /** ----- dessin ----- @param {PlanDeClasse} plan @param {{ecran?: boolean}} [options] */
    svgHtml(plan, options) {
      return String(dessinDuPlan(plan, { ...options, meubleChoisi: this.meubleChoisi }));
    },
    /** ----- écran ----- @param {ElementDePage} zone */
    rendre(zone) {
      this.zone = zone;
      if (!this.data().plans.length) this.nouveau("Mon plan de classe");
      // la page : le formulaire, la barre, le plan et ses boutons de sortie
      const imprimerHtml = BarreSortie.imprimer("plImp", "Imprimer le plan", "Plan de classe", { prim: false });
      zone.innerHTML = html`<div class="grillePlan"><div class="card planFormulaire" id="planClasseFormulaire"></div><div \
class="card planApercu"><div class="planBarreOutils" id="planBarre"></div><div class="planZoneDuDessin" \
id="planClasseZone"></div>
      <div class="planBas">${imprimerHtml}<button class="btn" id="planImagePng">${svg("exporter", "iconeSvg iconeDansTexte")}Image (PNG)</button><button class="btn" \
id="planEtiquettes">${svg("etiquette", "iconeSvg iconeDansTexte")}Étiquettes prénoms</button>
        <span style="flex:1"></span><button class="btn mini" id="planExporter" \
title="Fichier de ce plan, à rouvrir sur un autre ordinateur">${svg("exporter", "iconeSvg iconeDansTexte")}Fichier du plan</button><button class="btn mini" \
id="planOuvrirFichier">${svg("importer", "iconeSvg iconeDansTexte")}Ouvrir un fichier</button><input type="file" id="planImporter" accept=".json" class="hidden"></div></div></div>`;
      // les sorties : imprimer, image, étiquettes, fichier du plan (l'enregistrer, en ouvrir un)
      elementExige("#plImp", zone).onclick = () => this.imprimer();
      elementExige("#planImagePng", zone).onclick = () => this.png();
      elementExige("#planEtiquettes", zone).onclick = () => this.etiquettes();
      elementExige("#planExporter", zone).onclick = () => {
        const plan = /** @type {PlanDeClasse} */ (this.courant()),
          sesRegles = ModeRemplacant.actif() ? { regles: [] } : {}; // celles de l'enseignant ne partent pas avec un remplaçant
        telechargerFichier(
          new Blob([JSON.stringify({ maClassePlan: 1, plan: { ...plan, ...sesRegles } }, null, 2)], {
            type: "application/json",
          }),
          `Plan de classe - ${plan.nom}.json`
        );
      };
      elementExige("#planOuvrirFichier", zone).onclick = () => elementExige("#planImporter", zone).click();
      elementExige("#planImporter", zone).onchange = async evenement => {
        const fichier = /** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)[0];
        if (!fichier) return;
        try {
          const planLu = this.planDuFichier(await fichier.text());
          const donnees = structuredClone(this.data());
          donnees.plans.push(planLu);
          donnees.courant = planLu.id;
          this.sauver(donnees);
          this.rendreTout();
          toast(`Plan « ${planLu.nom} » ouvert.`);
        } catch {
          toast("Ce fichier n'est pas un plan de classe.", "warn");
        }
      };
      this.rendreTout();
    },
    /** Redessine la barre, le plan et le formulaire. */
    rendreTout() {
      if (!this.zone?.isConnected) return;
      this.formulaire();
      this.barre();
      this.dessin();
    },
    /** Dessine la barre d'outils du plan. */
    barre() {
      const barre = /** @type {ElementDePage} */ ($("#planBarre", /** @type {ElementDePage} */ (this.zone))),
        plan = this.courant(),
        meuble = plan?.meubles.find(candidat => candidat.id === this.meubleChoisi);
      barre.innerHTML = html`<div class="segmentsDeBoutons"><button class="${this.mode === "eleves" ? "on" : ""}" \
data-mode-plan="eleves">${svg("personne", "iconeSvg iconeDansTexte")}Placer les élèves</button><button class="${this.mode === "meubles" ? "on" : ""}" \
data-mode-plan="meubles">${svg("main", "iconeSvg iconeDansTexte")}Déplacer les meubles</button></div>
      ${this.outilsDuModeHtml(meuble)}
      <span style="flex:1"></span><span class="small">${this.compteDesPlacesHtml(plan)}</span>`;
      barre.querySelectorAll("[data-mode-plan]").forEach(
        element =>
          (element.onclick = () => {
            this.mode = /** @type {string} */ (element.dataset.modePlan);
            if (this.mode === "eleves") this.meubleChoisi = null;
            this.barre();
            this.dessin();
          })
      );
      barre
        .querySelectorAll("[data-action-meuble]")
        .forEach(
          element => (element.onclick = () => this.action(/** @type {string} */ (element.dataset.actionMeuble)))
        );
    },
    /** au milieu de la barre : les gestes du meuble choisi, ou une aide selon le mode @param {MeubleDuPlan} [meuble] */
    outilsDuModeHtml(meuble) {
      if (this.mode !== "meubles")
        return html`<span class="small">Tirez un prénom (à gauche ou dans le plan) vers une place ; sur une place occupée, les deux élèves s'échangent.</span>`;
      if (!meuble)
        return html`<span class="small">Cliquez sur un meuble pour le choisir, tirez-le pour le déplacer.</span>`;
      const renommer =
        !PL_MEUBLES[meuble.type].places.length &&
        html`<button class="btn mini" data-action-meuble="nom">Renommer</button>`;
      const tourner = svg("actualiser");
      return html`<b>${meuble.label || PL_MEUBLES[meuble.type].nom}</b><button class="btn mini" data-action-meuble="rot" title="Tourner d'un quart de tour (touche R)">${tourner} Tourner</button>\
<button class="btn mini" data-action-meuble="rot45">${tourner} 45°</button><button class="btn mini" data-action-meuble="dup">Dupliquer</button>${renommer}<button class="btn mini" \
data-action-meuble="sup">${svg("fermer")} Supprimer</button>`;
    },
    /** à droite de la barre : combien d'élèves sont placés et combien de places restent libres @param {?PlanDeClasse} plan */
    compteDesPlacesHtml(plan) {
      if (!plan) return "";
      const places = this.places(plan).filter(place => place.nom).length;
      const libres = this.placesLibres(plan);
      return `${places} élève${places > 1 ? "s" : ""} placé${places > 1 ? "s" : ""} · ${libres} place${libres > 1 ? "s" : ""} libre${libres > 1 ? "s" : ""}`;
    },
    /** Réagit à une commande de la barre (renommer, copier, supprimer…). @param {string} commande */
    async action(commande) {
      const plan = this.courant(),
        meuble = plan?.meubles.find(candidat => candidat.id === this.meubleChoisi);
      if (!meuble) return;
      if (commande === "nom") {
        const nom = await Dialogue.saisir({
          titre: "Nom du meuble",
          valeur: meuble.label || PL_MEUBLES[meuble.type].nom,
        });
        if (nom === null) return;
        return this.modifier(brouillon => {
          /** @type {MeubleDuPlan} */ (brouillon.meubles.find(existant => existant.id === meuble.id)).label =
            nom.trim();
        });
      }
      this.modifier(brouillon => {
        const k = brouillon.meubles.findIndex(existant => existant.id === meuble.id),
          x = brouillon.meubles[k];
        if (commande === "rot") x.rotation = (x.rotation + 90) % 360;
        if (commande === "rot45") x.rotation = (x.rotation + 45) % 360;
        if (commande === "dup") {
          const copie = { ...structuredClone(x), id: this.id(), x: x.x + 40, y: x.y + 40 };
          copie.places = copie.places.map(() => null);
          brouillon.meubles.push(copie);
          this.meubleChoisi = copie.id;
        }
        if (commande === "sup") {
          brouillon.meubles.splice(k, 1);
          this.meubleChoisi = null;
        }
      });
    },
    /** retirer une règle, gauchers, écriture, élèves à placer (glisser) @param {ElementDePage} formulaire */
    brancherListes(formulaire) {
      formulaire.querySelectorAll("[data-supprimer-regle]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.modifier(brouillon => {
              brouillon.regles.splice(+(/** @type {string} */ (bouton.dataset.supprimerRegle)), 1);
            }))
      );
      // chaque geste redessine le formulaire : la liste qu'on est en train de cocher reste ouverte
      const gauchers = /** @type {HTMLDetailsElement} */ (elementExige(".planGauchers", formulaire));
      gauchers.addEventListener("toggle", () => (this.gauchersOuverts = gauchers.open));
      formulaire.querySelectorAll("[data-gaucher]").forEach(
        bouton =>
          (bouton.onchange = () => {
            const n = /** @type {string} */ (bouton.dataset.gaucher);
            if (bouton.checked && !encoreUnEleve(n)) return this.rendreTout();
            this.modifier(brouillon => {
              brouillon.gauchers = bouton.checked
                ? [...new Set([...(brouillon.gauchers || []), n])]
                : (brouillon.gauchers || []).filter(eleve => eleve !== n);
            });
          })
      );
      formulaire.querySelectorAll("[data-cle-reglage]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.modifier(brouillon => {
              /** @type {Record<string, unknown>} */ (brouillon)[/** @type {string} */ (bouton.dataset.cleReglage)] =
                bouton.dataset.valeurReglage;
            }))
      );
      formulaire
        .querySelectorAll(".planPastilleEleve")
        .forEach(puce =>
          puce.addEventListener("pointerdown", evenement =>
            this.tirerEleve(evenement, /** @type {string} */ (puce.dataset.elevePlan), null)
          )
        );
    },
    /** Dessine le plan et branche les gestes sur les meubles et les places. */
    dessin() {
      const zone = $("#planClasseZone", /** @type {ElementDePage} */ (this.zone)),
        plan = this.courant();
      if (!zone || !plan) return;
      // dessiner le plan ; les gestes dépendent ensuite du mode : « meubles » (déplacer les meubles) ou « eleves » (déplacer les élèves)
      zone.innerHTML = html`${dessinDuPlan(plan, { ecran: true, meubleChoisi: this.meubleChoisi })}`;
      zone.classList.toggle("meubles", this.mode === "meubles");
      const elementSvg = /** @type {SVGSVGElement} */ (/** @type {unknown} */ ($("svg", zone)));
      // mode meubles : saisir un meuble pour le tirer
      elementSvg.querySelectorAll(".planMeuble").forEach(groupe =>
        groupe.addEventListener("pointerdown", evenement => {
          if (this.mode === "meubles")
            this.tirerMeuble(evenement, /** @type {string} */ (groupe.dataset.meuble), elementSvg);
        })
      );
      // mode élèves : saisir une place occupée pour déplacer l'élève (une place vide ne se saisit pas)
      elementSvg.querySelectorAll(".planPlace").forEach(groupe =>
        groupe.addEventListener("pointerdown", evenement => {
          if (this.mode !== "eleves") return;
          const meuble = plan.meubles.find(meuble => meuble.id === groupe.dataset.meuble),
            n = meuble?.places[+(/** @type {string} */ (groupe.dataset.placePlan))];
          if (n && meuble)
            this.tirerEleve(evenement, n, {
              meuble: meuble.id,
              i: +(/** @type {string} */ (groupe.dataset.placePlan)),
            });
        })
      );
      // raccourcis clavier, posés une seule fois ; l'écoute passe avant celle des raccourcis généraux (R ouvre les Rituels)
      if (!this._clav) {
        this._clav = true;
        document.addEventListener("keydown", evenement => this.touche(evenement), true);
      }
    },
    /** R tourne le meuble choisi, Suppr le retire (outil Plan, mode meubles, hors champ de saisie et sans Ctrl, Alt ni
     *  Méta) ; la touche prise n'arrive pas aux raccourcis généraux. @param {KeyboardEvent} evenement */
    touche(evenement) {
      const avecModificateur = evenement.ctrlKey || evenement.metaKey || evenement.altKey;
      const commande = new Map([
        ["r", "rot"],
        ["delete", "sup"],
      ]).get(evenement.key.toLowerCase());
      if (!commande || avecModificateur || vue !== "prep" || Preparer.outil !== "plan") return;
      if (
        this.mode !== "meubles" ||
        !this.meubleChoisi ||
        /** @type {Element} */ (evenement.target).matches("input,textarea,select")
      )
        return;
      evenement.preventDefault();
      evenement.stopPropagation();
      this.action(commande);
    },
  })
);
Preparer.declarerOutil("plan", {
  rang: 80,
  nom: "Plan de classe",
  icone: "planClasse",
  aide: "La salle à l'échelle : meubles, élèves, règles de placement. Tout est enregistré automatiquement.",
  rendre: zone => Plan.rendre(zone),
});

export { Plan };
