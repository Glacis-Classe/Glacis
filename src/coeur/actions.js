/* =====================================================================
   REGISTRE D'ACTIONS (audit de l'assistant, 12 novembre 2026)
   Chaque module déclare ici ce que l'assistant peut proposer ou faire à sa place, comme un tableau déclare son type
   (Tableau.declarerType). L'assistant (accompagnement/assistant.js) lit le registre : il n'a pas à connaître les modules.

     Actions.declarer({
       id, nom, description,        // identifiant stable, nom et phrase du réglage « Ce que l'assistant peut faire »
       rang,                        // place dans la liste des actions (10, 20, 30…) : l'ordre des Réglages
       icone,                       // pictogramme de la carte (IC)
       place:"conseil" | "point",   // une carte parmi les conseils, ou des gestes sous « Le point du jour »
       priorite,                    // comme les conseils : à partir de 55, la carte allume la pastille du robot
       niveaux:["proposer","auto"], // modes permis en plus de « Désactivée » ; "auto" seulement si l'action est sans risque
       defaut:"proposer",
       remplacant:false,            // proposée aussi en remplacement ?
       rappel:false,                // désactivée, la carte reste-t-elle comme simple rappel, avec ses gestes de navigation ?
       quand(s, c),                 // s = Assistant.sonde(), c = contexte de l'assistant (bilan, reprises, documents…)
                                    //   → null, ou {cle?, date?, titre, raison, bouton?, gestes?:[{nom, icone?, faire()}]}
       faire(o, c),                 // l'action elle-même → {texte, donnees?} (ligne du journal), ou null si abandonnée
       annuler(donnees),            // facultatif : défaire, à partir des données notées par faire ; false = refusé (rien n'est défait)
     })

   Trois modes par action (prefs.actions.modes) : « Désactivée » (l'assistant ne la propose pas ; si l'action est aussi un
   rappel, sa carte reste avec ses seuls gestes de navigation), « Proposer » (un clic de l'enseignant la fait, annulable), « Automatique » (faite seule, une
   fois par clé, notée au journal). Le journal « Ce que j'ai fait » (prefs.actions.journal, 40 lignes) ne contient ni
   prénom ni note : un numéro, un texte court, la clé de l'occurrence et de quoi annuler.
   =====================================================================
   Couche : socle (coeur/). Emploie les préférences ; employé par l'assistant et par chaque module qui déclare une action.
   Données : écrit la section « actions » des préférences (modes choisis, journal du jour) : le seul module qui l'écrit.
   Accroches : signale « action:… » quand une action échoue. */
import { Crochets } from "./crochets.js";
import { Prefs } from "./preferences.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Le registre des actions de l'assistant : declarer, liste, trouver, proposees (selon la sonde), faire, annuler, prefs et journal. */
const Actions = {
  MODES: { non: "Désactivée", proposer: "Proposer", auto: "Automatique" },
  liste: [],
  /** Déclare une action automatique. */
  declarer(action) {
    if (!action?.id || !action.nom || typeof action.quand !== "function")
      throw new Error("Action mal déclarée : " + (action?.id || "?"));
    if (this.liste.some(declaree => declaree.id === action.id))
      throw new Error("Action déclarée deux fois : " + action.id);
    this.liste.push({
      description: "",
      icone: "assistant",
      place: "conseil",
      priorite: 50,
      niveaux: ["proposer"],
      defaut: "proposer",
      remplacant: false,
      rappel: false,
      ...action,
    });
    /* rangées par rang (10 la sauvegarde, 20 la cantine…) : l'ordre de la liste des Réglages et, à priorité égale, celui
       des conseils ; il ne dépend pas de l'ordre où les modules se chargent */
    this.liste.sort((premiere, seconde) => premiere.rang - seconde.rang);
  },
  trouver(id) {
    return this.liste.find(action => action.id === id) || null;
  },
  /** Lit les réglages des actions (modes et journal). */
  prefs() {
    const prefs = Prefs.lire().actions || {};
    return {
      modes: { ...(prefs.modes || {}) },
      journal: Array.isArray(prefs.journal) ? prefs.journal.map(entree => ({ ...entree })) : [],
    };
  },
  /** Modifie les réglages des actions puis les enregistre. */
  ecrire(fonction) {
    const reglages = this.prefs();
    fonction(reglages);
    reglages.journal = reglages.journal.slice(-40);
    Prefs.ecrire({ actions: reglages });
  },
  /* le mode en vigueur : celui choisi s'il est permis pour cette action, sinon son mode de départ */
  mode(action) {
    action = typeof action === "string" ? this.trouver(action) : action;
    if (!action) return "non";
    const modeChoisi = this.prefs().modes[action.id];
    return modeChoisi === "non" || action.niveaux.includes(modeChoisi) ? modeChoisi : action.defaut;
  },
  /** Règle le mode d'une action (demander, automatique, jamais). */
  regler(id, mode) {
    const action = this.trouver(id);
    if (!action || !(mode === "non" || action.niveaux.includes(mode))) return;
    this.ecrire(reglages => {
      reglages.modes[id] = mode;
    });
  },
  /* ce que les modules proposent maintenant ; désactivée, une action « rappel » ne garde que ses gestes de navigation */
  async proposees(sujet, contexte) {
    const proposees = [];
    for (const action of this.liste) {
      if (sujet.remp && !action.remplacant) continue;
      const mode = this.mode(action);
      if (mode === "non" && !action.rappel) continue;
      let proposition = null;
      try {
        proposition = await action.quand(sujet, contexte);
      } catch (e) {
        Crochets.signaler("action:" + action.id, e);
      }
      if (!proposition || (mode === "non" && !proposition.gestes?.length)) continue;
      proposees.push({
        ...proposition,
        definition: action,
        id: action.id,
        mode,
        cle: proposition.cle || action.id + ":" + sujet.date,
        date: proposition.date || sujet.date,
      });
    }
    return proposees;
  },
  /* dernière ligne du journal pour cette occurrence (annulée ou non) */
  entree(cle) {
    return this.prefs().journal.findLast(entree => entree.cle === cle) || null;
  },
  duJour(date = maintenant()) {
    const k = texteDeLaDate(date);
    return this.prefs().journal.filter(entree => entree.date && texteDeLaDate(new Date(entree.date)) === k);
  },
  annulable(x) {
    return !x.annule && typeof this.trouver(x.id)?.annuler === "function";
  },
  /** Exécute une action proposée et la note dans le journal. */
  async executer(proposition, contexte, { auto = false } = {}) {
    if (typeof proposition.definition.faire !== "function") return null;
    const resultat = await proposition.definition.faire(proposition, contexte);
    if (!resultat) return null;
    this.ecrire(reglages =>
      reglages.journal.push({
        n: 1 + Math.max(0, ...reglages.journal.map(entree => entree.n || 0)),
        cle: proposition.cle,
        id: proposition.definition.id,
        date: maintenant().toISOString(),
        texte: resultat.texte,
        ...(auto ? { auto: true } : {}),
        ...(resultat.donnees !== undefined ? { donnees: resultat.donnees } : {}),
      })
    );
    return resultat;
  },
  /* annuler une ligne du journal (repérée par son numéro) ; une action faite seule puis annulée n'est pas refaite seule */
  async annuler(n) {
    const x = this.prefs().journal.find(entree => entree.n === +n);
    if (!x || !this.annulable(x)) return false;
    if ((await this.trouver(x.id).annuler(x.donnees)) === false) return false; // l'action a refusé de se défaire (et l'a dit)
    this.ecrire(reglages => {
      const y = reglages.journal.find(ligne => ligne.n === +n);
      if (y) y.annule = true;
    });
    return true;
  },
  /* actions faites seules et pas encore vues dans l'assistant (pastille) */
  nonVues() {
    return this.duJour().filter(entree => entree.auto && !entree.vu && !entree.annule).length;
  },
  /** Marque le journal des actions comme vu. */
  voir() {
    if (this.nonVues())
      this.ecrire(reglages => {
        const k = texteDeLaDate(maintenant());
        for (const x of reglages.journal) if (x.auto && x.date && texteDeLaDate(new Date(x.date)) === k) x.vu = true;
      });
  },
};

export { Actions };
