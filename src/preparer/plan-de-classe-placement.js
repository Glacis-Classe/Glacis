/* PRÉPARER › PLAN DE CLASSE, le placement automatique : chaque essai de placement reçoit un coût (règles non
   respectées, voisins déjà assis ensemble, gauchers mal placés) ; le moins coûteux est gardé.
   Couche : fonctions (preparer/). Membres ajoutés à Plan (Plan.declarerPartie, preparer/plan-de-classe.js).
   Données : écrit les places du plan courant (Plan.sauver, preparer/plans-de-classe.json).
   Accroches : aucune.
   Pourquoi ainsi : le calcul du placement se lit à part du dessin et des réglages. */

import { ModeRemplacant } from "../coeur/edition.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { A4 } from "../documents/fiche-a4.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { PL_MEUBLES } from "./plan-de-classe-donnees.js";
import { Plan } from "./plan-de-classe.js";

/** @typedef {import("./plan-de-classe.js").PlanDeClasse} PlanDeClasse */
/** @typedef {import("./plan-de-classe.js").RegleDePlacement} RegleDePlacement */
/** @typedef {import("./plan-de-classe.js").DonneesDesPlans} DonneesDesPlans */
/** @typedef {import("./plan-de-classe.js").PlaceDuPlan} PlaceDuPlan */
/** @typedef {import("./plan-de-classe.js").MeubleDuPlan} MeubleDuPlan */
/** @typedef {import("./plan-de-classe.js").PlanEntier} PlanEntier */
/** Pour chaque zone de la salle, le rang (de 0 près de la zone à 1 loin) de chaque place ; null si la zone n'existe pas.
 *  @typedef {Object<string, ?Map<PlaceDuPlan, number>>} RangsParZone */
/** Le coût d'un placement et les règles qu'il ne respecte pas. @typedef {{total: number, viol: RegleDePlacement[]}} CoutDuPlacement */
/** Un essai de placement : son coût et l'élève de chaque place. @typedef {CoutDuPlacement & {aff: Array<?string>}} EssaiDePlacement */
/** @typedef {{plan: PlanDeClasse, places: PlaceDuPlan[], listeEleves: string[], fixes: Map<string, number>,
 *    mobiles: number[], rangs: RangsParZone, voisins: Object<string, number>}} ReglagesDEssai */
/** Les membres du plan écrits dans ce fichier (« this » y est le plan entier, avec ses parties).
 *  @typedef {{
 *    zoneRang: (plan: PlanDeClasse, places: PlaceDuPlan[]) => RangsParZone,
 *    cout: (plan: PlanDeClasse, places: PlaceDuPlan[], aff: Array<?string>, rangs: RangsParZone,
 *      histo: Object<string, number>) => CoutDuPlacement,
 *    regleRespectee: (regle: RegleDePlacement, emplacements: Map<string, PlaceDuPlan>, places: PlaceDuPlan[],
 *      aff: Array<?string>, rangs: RangsParZone) => boolean|undefined,
 *    coutDesVoisins: (plan: PlanDeClasse, places: PlaceDuPlan[], aff: Array<?string>,
 *      histo: Object<string, number>) => number,
 *    auto: () => void,
 *    memoireDesVoisins: (places: PlaceDuPlan[]) => DonneesDesPlans,
 *    placesFixes: (plan: PlanDeClasse, places: PlaceDuPlan[]) => Map<string, number>,
 *    essaiDePlacement: (reglages: ReglagesDEssai) => EssaiDePlacement,
 *    ecrirePlacement: (donnees: DonneesDesPlans, plan: PlanDeClasse, places: PlaceDuPlan[], aff: Array<?string>) => void,
 *    annoncerPlacement: (best: CoutDuPlacement) => void}} MembresDuPlacement */

Plan.declarerPartie(
  /** @type {MembresDuPlacement & ThisType<PlanEntier>} */ ({
    /** ----- placement automatique ----- @param {PlanDeClasse} plan @param {PlaceDuPlan[]} places @returns {RangsParZone} */
    zoneRang(plan, places) {
      /** @param {string} type */
      const el_ = type => plan.meubles.find(meuble => meuble.type === type),
        /** @type {RangsParZone} */
        out = {};
      /** Classe les places selon une mesure (0 pour la première, 1 pour la dernière). */
      /** @param {(place: PlaceDuPlan) => number} mesure */
      const rang = mesure => {
        const tri = [...places].sort((premier, second) => mesure(premier) - mesure(second)),
          classement = new Map();
        tri.forEach((place, rang) => classement.set(place, rang / Math.max(1, tri.length - 1)));
        return classement;
      };
      /** @param {string} type @returns {?((place: PlaceDuPlan) => number)} */
      const dist = type => {
        const meuble = el_(type);
        return meuble ? place => Math.hypot(place.x - meuble.x, place.y - meuble.y) : null;
      };
      const distTableau = dist("tableau") || (place => place.y);
      out.devant = rang(distTableau);
      out.fond = new Map([...rang(distTableau)].map(([place, valeur]) => [place, 1 - valeur]));
      for (const zone of ["fenetre", "porte", "bureau"]) {
        const mesureZone = dist(zone);
        out[zone] = mesureZone ? rang(mesureZone) : null;
      }
      return out;
    },
    /** Note le plan : plus le coût est bas, mieux les règles sont respectées.
     *  @param {PlanDeClasse} plan @param {PlaceDuPlan[]} places toutes les places du plan @param {Array<?string>} aff
     *  l'élève de chaque place @param {RangsParZone} rangs le classement des places par zone (zoneRang)
     *  @param {Object<string, number>} histo les voisins déjà vus (« prénom|prénom » → nombre)
     *  @returns {CoutDuPlacement} le coût et les règles non respectées */
    cout(plan, places, aff, rangs, histo) {
      const emplacements = new Map();
      aff.forEach((eleve, rang) => {
        if (eleve) emplacements.set(eleve, places[rang]);
      });
      let total = 0;
      const viol = [];
      for (const regle of plan.regles || []) {
        const respectee = this.regleRespectee(regle, emplacements, places, aff, rangs);
        if (respectee !== false) continue;
        total += regle.force === "obligatoire" ? 1000 : 25;
        viol.push(regle);
      }
      return { total: total + this.coutDesVoisins(plan, places, aff, histo), viol };
    },
    /** Une règle est-elle respectée par ce placement ? true ou false ; undefined quand il n'y a rien à juger (élève
     * absent du plan, second élève absent, zone introuvable dans la salle).
     *  @param {RegleDePlacement} regle @param {Map<string, PlaceDuPlan>} emplacements @param {PlaceDuPlan[]} places @param {Array<?string>} aff
     *  @param {RangsParZone} rangs @returns {boolean|undefined} */
    regleRespectee(regle, emplacements, places, aff, rangs) {
      const premier = emplacements.get(regle.eleve),
        second = regle.autreEleve && emplacements.get(regle.autreEleve);
      if (!premier) return undefined;
      switch (regle.type) {
        case "separer":
          return second ? !this.voisins(premier, second) : undefined;
        case "ensemble":
          return second ? premier.meuble === second.meuble : undefined;
        case "seul":
          return !places.some((place, rang) => aff[rang] && aff[rang] !== regle.eleve && this.voisins(place, premier));
        case "zone":
          return rangs[/** @type {string} */ (regle.zone)]
            ? /** @type {number} */ (
                /** @type {Map<PlaceDuPlan, number>} */ (rangs[/** @type {string} */ (regle.zone)]).get(premier)
              ) <= 0.34
            : undefined;
        case "fixe":
          return premier.meuble.id === regle.meuble && premier.i === regle.rang;
        default:
          return undefined;
      }
    },
    /** Le coût des voisins de table : 6 par fois où deux élèves ont déjà été assis ensemble, 8 quand un gaucher est à
     *  droite d'un droitier sur une table double. @param {PlanDeClasse} plan @param {PlaceDuPlan[]} places @param {Array<?string>} aff @param {Object<string, number>} histo */
    coutDesVoisins(plan, places, aff, histo) {
      const gauchers = plan.gauchers || [];
      let total = 0;
      for (let i = 0; i < places.length; i++)
        for (let j = i + 1; j < places.length; j++) {
          if (!aff[i] || !aff[j] || places[i].meuble !== places[j].meuble) continue;
          total += 6 * (histo[[aff[i], aff[j]].sort().join("|")] || 0);
          if (PL_MEUBLES[places[i].meuble.type].places.length !== 2) continue;
          const [gauche, droite] = places[i].i === 0 ? [i, j] : [j, i];
          if (
            gauchers.includes(/** @type {string} */ (aff[droite])) &&
            !gauchers.includes(/** @type {string} */ (aff[gauche]))
          )
            total += 8;
        }
      return total;
    },
    /** Place les élèves automatiquement selon les règles : quatre essais, chacun amélioré pas à pas (on garde un échange
     *  d'élèves qui baisse le coût, et parfois un qui le monte, de moins en moins souvent) ; le meilleur est enregistré. */
    auto() {
      const plan = structuredClone(this.courant()),
        listeEleves = eleves();
      if (!plan) return;
      const places = this.places(plan);
      const manque = listeEleves.length - places.length;
      if (manque > 0) toast(`Il manque ${manque} place${manque > 1 ? "s" : ""} : ajoutez des tables.`, "warn");
      const donnees = this.memoireDesVoisins(places),
        rangs = this.zoneRang(plan, places),
        fixes = this.placesFixes(plan, places);
      // les places que les règles « fixe » ne retiennent pas : celles où l'on peut déplacer un élève
      const mobiles = places
        .map((_, numeroPlace) => numeroPlace)
        .filter(numeroPlace => ![...fixes.values()].includes(numeroPlace));
      /** @type {?EssaiDePlacement} */
      let best = null;
      for (let essai = 0; essai < 4; essai++) {
        const resultat = this.essaiDePlacement({
          plan,
          places,
          listeEleves,
          fixes,
          mobiles,
          rangs,
          voisins: donnees.voisins,
        });
        if (!best || resultat.total < best.total) best = resultat;
      }
      const meilleur = /** @type {EssaiDePlacement} */ (best);
      this.ecrirePlacement(donnees, plan, places, meilleur.aff);
      this.annoncerPlacement(meilleur);
    },
    /** Les données des plans, avec la mémoire des voisins où le plan actuel compte comme « déjà vu ». @param {PlaceDuPlan[]} places */
    memoireDesVoisins(places) {
      const donnees = structuredClone(this.data());
      donnees.voisins ||= {};
      const deja = places.filter(place => place.nom);
      for (let i = 0; i < deja.length; i++)
        for (let j = i + 1; j < deja.length; j++)
          if (deja[i].meuble === deja[j].meuble) {
            const k = [deja[i].nom, deja[j].nom].sort().join("|");
            donnees.voisins[k] = (donnees.voisins[k] || 0) + 1;
          }
      return donnees;
    },
    /** Les élèves qui gardent leur place (règle « fixe ») : prénom → numéro de la place (-1 si elle n'existe plus). @param {PlanDeClasse} plan @param {PlaceDuPlan[]} places */
    placesFixes(plan, places) {
      return new Map(
        (plan.regles || [])
          .filter(regle => regle.type === "fixe")
          .map(regle => [
            regle.eleve,
            places.findIndex(place => place.meuble.id === regle.meuble && place.i === regle.rang),
          ])
      );
    },
    /** Un essai de placement : un tirage au hasard, puis 6 000 échanges de deux élèves (recuit). @param {ReglagesDEssai} reglages
     *  @returns {EssaiDePlacement} le coût, les règles non respectées et l'élève de chaque place */
    essaiDePlacement({ plan, places, listeEleves, fixes, mobiles, rangs, voisins }) {
      const aff = Array(places.length).fill(null),
        libres = A4.melanger(mobiles);
      fixes.forEach((numeroPlace, eleve) => {
        if (numeroPlace >= 0 && listeEleves.includes(eleve)) aff[numeroPlace] = eleve;
      });
      A4.melanger(
        listeEleves.filter(eleve => !fixes.has(eleve) || /** @type {number} */ (fixes.get(eleve)) < 0)
      ).forEach((eleve, numeroPlace) => {
        if (numeroPlace < libres.length) aff[libres[numeroPlace]] = eleve;
      });
      let coutCourant = this.cout(plan, places, aff, rangs, voisins).total,
        temperature = 30;
      for (let essai = 0; essai < 6000; essai++) {
        const premier = mobiles[A4.hasard(mobiles.length)],
          second = mobiles[A4.hasard(mobiles.length)];
        if (premier === second || (!aff[premier] && !aff[second])) continue;
        [aff[premier], aff[second]] = [aff[second], aff[premier]];
        const n = this.cout(plan, places, aff, rangs, voisins).total;
        if (n <= coutCourant || Math.random() < Math.exp((coutCourant - n) / temperature)) coutCourant = n;
        else [aff[premier], aff[second]] = [aff[second], aff[premier]];
        temperature = Math.max(0.5, temperature * 0.999);
      }
      return { ...this.cout(plan, places, aff, rangs, voisins), aff: [...aff] };
    },
    /** Écrit le placement choisi dans le plan, enregistre et redessine. @param {DonneesDesPlans} donnees @param {PlanDeClasse} plan @param {PlaceDuPlan[]} places @param {Array<?string>} aff */
    ecrirePlacement(donnees, plan, places, aff) {
      const planDonnees = /** @type {PlanDeClasse} */ (donnees.plans.find(autrePlan => autrePlan.id === plan.id));
      planDonnees.meubles.forEach(meuble => (meuble.places = meuble.places.map(() => null)));
      places.forEach((place, numeroPlace) => {
        /** @type {MeubleDuPlan} */ (planDonnees.meubles.find(meuble => meuble.id === place.meuble.id)).places[
          place.i
        ] = aff[numeroPlace];
      });
      planDonnees.maj = new Date().toISOString();
      this.sauver(donnees);
      this.rendreTout();
    },
    /** Dit le résultat : les règles obligatoires impossibles, ou le nombre de souhaits non respectés. @param {CoutDuPlacement} best */
    annoncerPlacement(best) {
      const obligatoires = best.viol.filter(regle => regle.force === "obligatoire");
      if (obligatoires.length && ModeRemplacant.actif())
        return toast("Les règles de l'enseignant ne peuvent pas toutes être respectées ensemble.", "warn", 12000);
      if (obligatoires.length) {
        const phrases = obligatoires.map((regle, rang) => html`${rang ? " ; " : ""}${this.texteRegle(regle)}`);
        return toast(html`Règles impossibles à respecter toutes ensemble : ${phrases}.`, "warn", 12000);
      }
      const nombre = best.viol.length,
        pluriel = nombre > 1 ? "s" : "";
      const souhaits = nombre ? ` (${nombre} souhait${pluriel} non respecté${pluriel})` : "";
      toast(`Plan fait${souhaits}. Relancez pour une autre proposition.`);
    },
  })
);
