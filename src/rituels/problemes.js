/* RITUEL DE PROBLÈMES (B.O. 2024 : au moins dix problèmes par semaine, dont des
   problèmes oraux à l'énoncé bref, réponse sur l'ardoise).
   Démarche en 4 phases : Comprendre · Modéliser (schéma en barres) · Calculer · Répondre.
   Énoncés générés : parties-tout, transformations, comparaison, multiplication
   et partage, deux étapes, monnaie. Les prénoms sont ceux de la classe.
   Couche : fonctions (rituels/) ; les profils de niveau du cours double par profils-niveaux.js (avant, ils étaient dans
     journee/cours-double.js).
   Données : lit et écrit les réglages des problèmes (prefs.rituels.problemes, par ritPrefs et ritRegler) ; lit les
     prénoms de la classe (eleves, horsTirage).
   Accroches : reçoit du registre (Probleme.inscrire) le tirage (RitProblemes) et la manipulation (PbManip), qu'il
     n'importe pas ; écoute « eleve:efface » (l'énoncé en cours est retiré au sort).
   Pourquoi ainsi : énoncés, données et dessins sont sortis dans problemes-enonces.js, problemes-donnees.js et
     problemes-dessins.js ; l'onglet Rituels, le Flash Maths et le mot et la phrase du jour, qui étaient
     ici, ont leur fichier (onglet-rituels.js, rituel-flash.js, rituel-mot.js).
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { Crochets } from "../coeur/crochets.js";
import { melanger } from "../coeur/hasard.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { eleves, horsTirage } from "../eleves/eleves-et-appel.js";
import { RitCommandes } from "./commandes.js";
import { ritImprimerCartes, RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { PB_CATS, PB_NOMS_TYPES, PB_OBJETS } from "./problemes-donnees.js";
import { contexteEnonce, ENONCES } from "./problemes-enonces.js";
import { RitProgression } from "./progression.js";
import { nombreALaFrancaise, ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { choix, PB_DEFAUT, pbPrefs, ritRegler } from "./rituels.js";

/** @typedef {import("./garder-imprimer.js").ConteneurDeBoutons} ConteneurDeBoutons */
/** @typedef {import("./rituels.js").ReglagesDesProblemes} ReglagesDesProblemes */
/** @typedef {import("./progression.js").ConfigDeProgression} ConfigDeProgression */
/** @typedef {import("./progression-problemes.js").MembresDuTirage} MembresDuTirage */
/** @typedef {import("./problemes-dessins.js").SchemaDeProbleme} SchemaDeProbleme */
/** Un problème affiché : l'énoncé fabriqué (Enonce) ou tiré (ProblemePose), avec son type, sa catégorie et son objectif.
 *  @typedef {Partial<import("./progression-problemes.js").ProblemePose> & Partial<import("./problemes-enonces-outils.js").Enonce>
 *    & {texte: string, reponse: string, typeProbleme?: string, categorie?: string, objectif?: string}} ProblemeAffiche */
/** Les aides ouvertes du problème affiché : comprendre, schema, manipuler, correction. @typedef {Record<string, boolean|undefined>} AidesOuvertes */
/** Ce que les problèmes appellent sans l'importer : le tirage et la manipulation (voir « inscrits »).
 *  @typedef {{tirage: MembresDuTirage, manipulation: {groupes: (probleme: ProblemeAffiche) => object[],
 *    monter: (zone: ?HTMLElement, probleme: ProblemeAffiche) => void}}} ProblemesInscrits */
/** Les membres du rituel de problèmes ; ceux que problemes-dessins.js ajoute par declarerPartie y sont déclarés
 *  aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, retablir: (etat: EtatDe<MembresDeProbleme>) => void,
 *    inscrits: ProblemesInscrits, inscrire: <N extends "tirage"|"manipulation">(nom: N, valeur: ProblemesInscrits[N]) => void,
 *    tirerPourObjectifs: (ids: string[]) => ProblemeAffiche|undefined,
 *    problemeGardeHorsAffichage: (ids: string[]) => ProblemeAffiche|undefined,
 *    problemeCourant: ?ProblemeAffiche|undefined, phase: number, nombreTires: number, aides?: AidesOuvertes,
 *    progressionCle?: string, prefs: () => ReglagesDesProblemes,
 *    regler: (modification: (prefs: Partial<ReglagesDesProblemes>) => void) => void,
 *    prenoms: (n: number) => string[], generer: () => void, fabriquer: (typeForce?: ?string, maxForce?: ?number) => void,
 *    rendre: () => void, afficher: () => void,
 *    etapesHtml: (contexte: {aides: AidesOuvertes, ill: boolean, illOn: boolean, man: boolean}) => string,
 *    schemasHtml: (contexte: {probleme: ProblemeAffiche, illOn: boolean, sol: boolean}) => string,
 *    correctionHtml: (probleme: ProblemeAffiche) => string,
 *    carteHtml: (contexte: {probleme: ProblemeAffiche, aides: AidesOuvertes, config: ConfigDeProgression,
 *      illOn: boolean, man: boolean}) => string,
 *    suivant: () => void, precedent: () => void} & import("./problemes-dessins.js").MembresDuDessin} MembresDeProbleme */

/** Le rituel de problèmes : fabrication d'un énoncé, schéma en barres, démarche en quatre phases (comprendre, modéliser, calculer, répondre), affichage. */
const Probleme = /** @type {MembresDeProbleme & ThisType<MembresDeProbleme>} */ ({
  /** Le dessin des problèmes est écrit dans rituels/problemes-dessins.js : il ajoute ses membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Probleme.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeProbleme>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Ce que les problèmes appellent sans l'importer, inscrit au chargement par ceux qui les importent (sinon, boucle) :
   *  tirage (le tirage d'un problème selon l'objectif : progression-problemes.js), manipulation (les objets à manipuler :
   *  problemes-manipuler.js). */
  inscrits: /** @type {ProblemesInscrits} */ (/** @type {unknown} */ ({ tirage: null, manipulation: null })),
  /** Inscrit ce que les problèmes appellent.
   *  @template {"tirage"|"manipulation"} N @param {N} nom @param {ProblemesInscrits[N]} valeur */
  inscrire(nom, valeur) {
    this.inscrits[nom] = valeur;
  },
  /** Un problème tiré pour l'un des objectifs, pris au hasard (le tirage selon l'objectif : progression-problemes.js).
   *  @param {string[]} ids */
  tirerPourObjectifs(ids) {
    return this.inscrits.tirage.tirer(choix(ids));
  },
  /** Le problème gardé en mémoire, sinon un nouveau tiré pour l'un des objectifs, sans changer le problème affiché (une
   *  séance enregistrée le garde pour plus tard) : l'état du rituel est remis comme avant. @param {string[]} ids */
  problemeGardeHorsAffichage(ids) {
    const avant = { problemeCourant: this.problemeCourant, nombreTires: this.nombreTires, phase: this.phase };
    try {
      return RitMemo.prendre("pb", RitProgression.scope("pb"), () => this.tirerPourObjectifs(ids));
    } finally {
      this.retablir(avant);
    }
  },
  problemeCourant: null,
  phase: 0,
  nombreTires: 0,
  /** Les réglages des problèmes. */
  prefs() {
    return pbPrefs();
  },
  /** Modifie les réglages des problèmes (sauvegardés avec ceux des rituels).
   *  @param {(prefs: Partial<ReglagesDesProblemes>) => void} modification */
  regler(modification) {
    ritRegler(prefs => {
      prefs.problemes = { ...PB_DEFAUT, ...(prefs.problemes || {}) };
      modification(prefs.problemes);
    });
  },
  /** Tire n prénoms au hasard : ceux de la classe (hors absents tirés) ou une liste de secours. @param {number} n */
  prenoms(n) {
    const classe = this.prefs().prenoms ? eleves().filter(eleve => !horsTirage().includes(eleve)) : [];
    const base = classe.length >= n ? classe : ["Tom", "Lila", "Sami", "Inès", "Noé", "Jade"];
    return melanger(base).slice(0, n);
  },
  /* ---------- génération ---------- */
  /* un problème parmi les objectifs de la période (progression-problemes.js) */
  generer() {
    const ids = RitProgression.candidats("problemes");
    if (!ids.length) {
      this.problemeCourant = null;
      return;
    }
    this.problemeCourant = this.tirerPourObjectifs(ids);
    this.phase = 0;
    this.aides = {};
    this.nombreTires++;
    RitMemo.poser("pb", RitProgression.scope("pb"), this.problemeCourant);
  },
  /* génération d'origine : un type (choisi ou au hasard) et une limite des nombres ; les énoncés sont écrits dans
     problemes-enonces.js, un par type. @param {?string} [typeForce] @param {?number} [maxForce] */
  fabriquer(typeForce = null, maxForce = null) {
    const reglagesProbleme = this.prefs(),
      cats = reglagesProbleme.cats.filter((/** @type {string} */ categorie) => PB_CATS[categorie]);
    if (!cats.length) cats.push("pt");
    const types = cats.flatMap((/** @type {string} */ categorie) => PB_CATS[categorie].types);
    let type,
      ess = 0;
    if (typeForce && PB_NOMS_TYPES[typeForce]) type = typeForce;
    else
      do {
        type = choix(types);
      } while (type === this.problemeCourant?.typeProbleme && types.length > 1 && ess++ < 10);
    const maximum = Math.max(5, maxForce ?? reglagesProbleme.max),
      [prenomA, prenomB] = this.prenoms(2),
      objet = choix(PB_OBJETS);
    const probleme = (Object.hasOwn(ENONCES, type) ? ENONCES[type] : ENONCES.prixTotal)(
      contexteEnonce(prenomA, prenomB, objet, maximum)
    );
    if (!Object.hasOwn(ENONCES, type)) type = "prixTotal";
    this.problemeCourant = {
      ...probleme,
      pictogramme: probleme.pictogramme || (type.startsWith("prix") ? "€" : objet.pictogramme),
      typeProbleme: type,
      categorie: cats.find((/** @type {string} */ categorie) => PB_CATS[categorie].types.includes(type)),
    };
    this.phase = 0;
    this.nombreTires++;
  },
  /* ---------- affichage ---------- */
  /** Dessine le rituel : le choix des objectifs, la zone du problème et ses commandes. */
  rendre() {
    const progression = RitProgression,
      config = progression.config(),
      ids = progression.candidats("problemes");
    elementExige("#optionsDuRituel").innerHTML = html`${progression.selectObjectif("problemes")}`;
    progression.brancherObjectif("problemes");
    if (!ids.length) {
      progression.vide("problemes");
      return;
    }
    const cle = RitMemo.cle("pb");
    if (this.progressionCle !== cle || !this.problemeCourant) {
      this.progressionCle = cle;
      this.problemeCourant = RitMemo.prendre("pb", progression.scope("pb"), () => this.tirerPourObjectifs(ids));
      this.phase = 0;
      this.aides = {};
    }
    // la zone : la carte du problème, ses étapes, puis les commandes (imprimer, nouveau problème)
    elementExige("#zoneDuRituel").innerHTML =
      html`<div class="problemesEcran"><div class="carteProbleme" id="emplacementCarteProbleme"></div><div class="problemesBas"><div class="problemesEtapes" id="problemeEtapesZone"></div><span style="flex:1"></span><span id="problemeGarderZone"></span>${RitCommandes.imprimer("pbImprimer")}${RitCommandes.html(
        "de",
        "Nouveau problème",
        {
          id: "pbSuiv",
          texte: "Nouveau problème",
          classe: "actionPrincipale",
        }
      )}</div></div>`;
    elementExige("#pbSuiv").onclick = () => {
      if (RitMemo.verrou("pb")) return;
      this.generer();
      this.afficher();
    };
    elementExige("#problemeGarderZone").innerHTML = html`${RitMemo.boutons("pb")}`;
    RitMemo.brancher(/** @type {HTMLElement} */ ($("#problemeGarderZone")), "pb", () => Rituels.rendre());
    /** @type {HTMLButtonElement} */ ($("#pbSuiv")).disabled = !!RitMemo.verrou("pb");
    elementExige("#pbImprimer").onclick = () =>
      ritImprimerCartes({
        titre: "Problème · " + ritNiveau() + " · période " + config.periode,
        consigne: "Cherche, puis vérifie ta réponse.",
        cartes: [
          {
            question: /** @type {ProblemeAffiche} */ (this.problemeCourant).texte,
            reponse: esc(/** @type {ProblemeAffiche} */ (this.problemeCourant).reponse),
          },
        ],
      });
    this.afficher();
    progression.fiche("problemes");
  },
  /** Affiche le problème : énoncé, boutons d'aide (comprendre, schéma, manipuler, correction) et schéma éventuel. */
  afficher() {
    if (!$("#emplacementCarteProbleme") || !this.problemeCourant) return;
    const probleme = this.problemeCourant,
      aides = /** @type {AidesOuvertes} */ (this.aides || {}),
      config = RitProgression.config();
    /* « Illustrer » : une option des schémas (gardée d'un problème à l'autre), qui montre aussi la représentation ;
       « Manipuler » : les objets de l'illustration sur un tapis (rituels/problemes-manipuler.js), pour ce problème ;
       la correction complète le schéma (quantité cherchée écrite et, illustrée, dessinée), et le montre illustré */
    const ill = this.illustrable(probleme),
      illOn = ill && !!this.prefs().illustrer,
      man = ill && this.inscrits.manipulation.groupes(probleme).length > 0;
    elementExige("#problemeEtapesZone").innerHTML = html`${this.etapesHtml({ aides, ill, illOn, man })}`;
    /** @type {ConteneurDeBoutons} */ ($("#problemeEtapesZone")).querySelectorAll("[data-aide]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.aides = {
            ...aides,
            [/** @type {string} */ (bouton.dataset.aide)]: !aides[/** @type {string} */ (bouton.dataset.aide)],
          };
          this.phase = +(/** @type {string} */ (bouton.dataset.phaseProbleme));
          this.afficher();
        })
    );
    elementExige("#boutonIllustrationProbleme").onclick = () => {
      const voir = !(illOn && aides.schema);
      this.regler(prefs => (prefs.illustrer = voir));
      if (voir && !aides.schema) {
        this.aides = { ...aides, schema: true };
        this.phase = Math.max(this.phase, 2);
      }
      this.afficher();
    };
    elementExige("#boutonManipulationProbleme").onclick = () => {
      this.aides = { ...aides, manipuler: !aides.manipuler };
      this.afficher();
    };
    elementExige("#emplacementCarteProbleme").innerHTML =
      html`${this.carteHtml({ probleme, aides, config, illOn, man })}`;
    if (man && aides.manipuler) this.inscrits.manipulation.monter($("#problemeManipulationZone"), probleme);
  },
  /** Les boutons d'étapes : aide, représentation, illustrer, manipuler, correction.
   *  @param {{aides: AidesOuvertes, ill: boolean, illOn: boolean, man: boolean}} contexte `ill` : le problème a une illustration ;
   *    `illOn` : l'option « Illustrer » est choisie ; `man` : il y a des objets à manipuler
   *  @returns {string} un morceau html`…` */
  etapesHtml({ aides, ill, illOn, man }) {
    const etape = (/** @type {[string, string]} */ [cle, nom], /** @type {number} */ rang) =>
      html`<button class="btn${aides[cle] ? " on" : ""}" data-phase-probleme="${rang + 1}" data-aide="${cle}" aria-pressed="${!!aides[cle]}">${nom}</button>`;
    return html`${etape(["comprendre", "Aide"], 0)}${etape(["schema", "Représentation"], 1)}<button class="btn${illOn && aides.schema ? " on" : ""}" id="boutonIllustrationProbleme" aria-pressed="${illOn && !!aides.schema}"${ill ? "" : html` disabled`} title="${ill ? "Dessiner les objets de l’énoncé dans les barres du schéma (les quantités connues)" : "Pas d’illustration pour ce problème"}">Illustrer</button><button class="btn${man && aides.manipuler ? " on" : ""}" id="boutonManipulationProbleme" aria-pressed="${man && !!aides.manipuler}"${man ? "" : html` disabled`} title="${man ? "Manipuler les objets de l’énoncé : déplacer, faire des paquets de 10, casser" : "Pas d’objets à manipuler pour ce problème"}">Manipuler</button>${etape(["correction", "Correction"], 2)}`;
  },
  /** Les schémas du problème (ou, à défaut, la consigne de représentation) et, avec la correction, le dessin des quantités.
   *  @param {{probleme: ProblemeAffiche, illOn: boolean, sol: boolean}} contexte @returns {string} un morceau html`…` */
  schemasHtml({ probleme, illOn, sol }) {
    if (!probleme.schemas?.length)
      return html`<div class="progressionRepresentation">${probleme.representation || "Propose un dessin ou un schéma qui rend visibles les relations."}</div>`;
    const schemasHtml = probleme.schemas
      .map(schema => this.schema(/** @type {SchemaDeProbleme} */ (schema), illOn ? this.illu(probleme) : "", sol))
      .join("");
    return html.brut(schemasHtml);
  },
  /** Les calculs, la réponse et la vérification de la correction.
   *  @param {ProblemeAffiche} probleme @returns {string} un morceau html`…` */
  correctionHtml(probleme) {
    const calculs =
      probleme.calcSol ||
      probleme.calculs?.map((/** @type {string} */ calcul) =>
        calcul.replaceAll("?", nombreALaFrancaise(/** @type {number} */ (probleme.resultat)))
      ) ||
      [];
    return html`<div class="problemeCalculs">${calculs.map((/** @type {string} */ calcul, /** @type {number} */ rang) => html`${rang ? html`<i>puis / ou</i>` : ""}<span>${calcul}</span>`)}</div><div class="problemeReponse">${probleme.reponse}</div><div class="problemeVerification">${probleme.verification || "Que représente le résultat ? Vérifie les calculs et conserve les unités."}</div><p class="small">Une démarche possible ; d'autres procédures correctes peuvent être discutées.</p>`;
  },
  /** La carte du problème : énoncé, aide, schémas, zone de manipulation, correction et consignes du mode.
   *  @param {{probleme: ProblemeAffiche, aides: AidesOuvertes, config: ConfigDeProgression, illOn: boolean, man: boolean}} contexte
   *  @returns {string} un morceau html`…` */
  carteHtml({ probleme, aides, config, illOn, man }) {
    const voirSch = aides.schema || (aides.correction && illOn);
    // l'énoncé est déjà du HTML : ses nombres sont en gras (rituels/problemes-enonces.js)
    const enonceHtml = probleme.texte;
    return html`<div class="problemeTexte">${html.brut(enonceHtml)}</div>
      ${aides.comprendre ? html`<div class="problemeAide">${probleme.aide || "Raconte la situation. Quelles quantités connais-tu ? Quelle quantité cherches-tu ?"}</div>` : ""}
      ${voirSch ? html`<div class="problemeSchemas">${this.schemasHtml({ probleme, illOn, sol: !!aides.correction })}</div>` : ""}
      ${man && aides.manipuler ? html`<div class="problemeManipulation" id="problemeManipulationZone"></div>` : ""}
      ${aides.correction ? this.correctionHtml(probleme) : ""}
      ${config.mode === "apprendre" ? html`<p class="small">Cherchons ensemble. Les aides restent à dévoiler selon les besoins.</p>` : ""}
      ${ritPalier() === "expert" ? html`<div class="progressionAppui">Explique pourquoi ta réponse convient. Peux-tu vérifier autrement ?</div>` : ""}`;
  },
  /** Passe à l'étape suivante du problème, ou à un nouveau problème après la correction. */
  suivant() {
    if (!this.problemeCourant) {
      this.generer();
    } else if (this.phase >= 3) {
      if (!RitMemo.verrou("pb")) this.generer();
    } else {
      this.phase++;
      const k = ["", "comprendre", "schema", "correction"][this.phase];
      this.aides = { ...this.aides, [k]: true };
    }
    this.afficher();
  },
  /** Revient à l'étape précédente du problème. */
  precedent() {
    if (this.phase > 0) {
      const k = ["", "comprendre", "schema", "correction"][this.phase];
      this.aides = { ...this.aides, [k]: false };
      this.phase--;
    }
    this.afficher();
  },
});

/* l'énoncé tiré au sort peut nommer cet élève : il s'oublie, à tous les niveaux. Un énoncé gardé par le cadenas reste, comme les
   autres textes de l'enseignant ; « Chercher un prénom » le montre */
Crochets.sur("eleve:efface", () => {
  RitMemo.oublierPartout("pb");
  Probleme.retablir({ problemeCourant: null });
});

export { Probleme };
