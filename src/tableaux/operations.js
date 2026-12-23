/* Tableau « Opérations » : jusqu'à quatre opérations posées, révélées étape par étape (▶ ou espace), avec l'explication
   de chaque étape. Les cases encore cachées peuvent être remplies par les élèves, puis « ✓ Vérifier ».
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages du tableau, section « ops » de prefs.tableau (par Tableau.regler) ; les cases
     remplies restent en mémoire (OpsTab.etats), elles ne s'enregistrent pas.
   Accroches : aucune ; s'inscrit auprès de Tableau comme type « ops » (Tableau.declarerOnglet, Tableau.declarerType).
   Pourquoi ainsi : le calcul et ses étapes sont dans operations-posees.js, le matériel dessiné dans
     operations-illustration.js : ce module ne fait que les montrer. rendrePanneau() et
     options() sont coupés en gabarits (html…) et gestes (brancher…), au texte identique. */
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { actionsDeLOperation, toucheDeLOperation } from "./operations-actions.js";
import {
  casesDeLaGrille,
  explicationHtml,
  illustrationDeLEtape,
  multiplesDuDiviseur,
  SANS_OPERATION,
  traitsDeLaGrille,
} from "./operations-grille.js";
import { decimauxAuHasard, entiersAuHasard } from "./operations-hasard.js";
import { brancherOptions, optionsDeLaBarre } from "./operations-options.js";
import { Poser } from "./operations-posees.js";
import { Tableau } from "./tableaux.js";

/** Les cinq opérations : addition, soustraction par dégroupement (« cas »), par compensation (« comp »), multiplication,
 *  division. @typedef {"add"|"cas"|"comp"|"mul"|"div"} TypeOperation */
/** Les réglages d'une opération du tableau : ses nombres, ce qu'on en montre, la taille d'écriture.
 *  @typedef {{operation: TypeOperation, premier: string, second: string, chiffresPremier: number,
 *    chiffresSecond: number, decimales: number, decimalesDuQuotient: number, avecExplication: boolean, posees: boolean,
 *    multiples: boolean, avecIllustration: boolean, taille: number}} ReglagesOperation */
/** Ce qui est propre à chacune des opérations du tableau (les autres réglages sont communs).
 *  @typedef {Pick<ReglagesOperation, "operation"|"premier"|"second"|"decimalesDuQuotient"|"posees"|"multiples"|"avecIllustration">} OperationPropre */
/** La section « ops » telle qu'enregistrée (prefs.tableau.ops) : les réglages communs, la liste des opérations (une à
 *  quatre) et celle qui est choisie ; tout peut manquer. @typedef {Partial<ReglagesOperation> & {liste?: OperationPropre[],
 *    operationChoisie?: number}} OpsEnregistres */
/** Ce que ce tableau emploie des réglages du tableau (Tableau.regler). @typedef {{ops: OpsEnregistres}} ReglagesDuTableau */
/** Ce que montre un panneau : l'opération posée, ou la raison pour laquelle elle ne peut pas l'être.
 *  @typedef {PlanSansErreur | {erreur: string}} PlanOuErreur */
/** L'état en mémoire d'une opération (rien ne s'enregistre) : son plan, l'étape montrée, les chiffres écrits par les élèves
 *  et leur vérification, la clé du calcul. @typedef {{plan: PlanOuErreur|null|undefined, k: number,
 *    saisies: Map<string, string>, verif: Map<string, string>, cle: string|null}} EtatOperation */
/** @typedef {import("./operations-posees-base.js").Nombre} Nombre */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */
/** Une opération posée, avant d'avoir regardé si une erreur la remplace. @typedef {PlanPose & {erreur?: undefined}} PlanSansErreur */
/** Une opération de la barre d'actions. @typedef {{id: string, contenuHtml: string, title: string, faire: () => void,
 *    on?: boolean, icone?: string, nom?: string}} ActionOperation */

/** Les opérations posées du tableau Opérations (addition, soustraction, multiplication, division).
 *  @type {Record<TypeOperation, [string, string]>} */
const OPS_TYPES = {
  add: ["Addition", "+"],
  cas: ["Soustraction par dégroupement", "−"],
  comp: ["Soustraction par compensation", "−"],
  mul: ["Multiplication", "×"],
  div: ["Division (avec reste ou décimale)", "÷"],
};
/** @type {ReglagesOperation} */
const OPS_DEFAUT = {
  operation: "add",
  premier: "478",
  second: "356",
  chiffresPremier: 3,
  chiffresSecond: 2,
  decimales: 0,
  decimalesDuQuotient: 0,
  avecExplication: true,
  posees: true,
  multiples: false,
  avecIllustration: false,
  taille: 5,
};
/* jusqu'à 4 opérations au tableau : chacune a ses nombres (OPS_PROPRES) ; les autres réglages sont communs.
   Les boutons (étapes, vérifier, au hasard…) agissent sur l'opération sélectionnée. */
/** @type {Array<keyof ReglagesOperation>} */
const OPS_PROPRES = [
  "operation",
  "premier",
  "second",
  "decimalesDuQuotient",
  "posees",
  "multiples",
  "avecIllustration",
];
/** un nombre tapé dans « Poser » : chiffres et une seule virgule (le point en devient une), sans zéro inutile devant,
   « ,5 » devient « 0,5 », une virgule finale est retirée. @param {string} texte */
function nombreTape(texte) {
  let nettoye = texte.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const i = nettoye.indexOf(",");
  if (i >= 0) nettoye = nettoye.slice(0, i + 1) + nettoye.slice(i + 1).replace(/,/g, "");
  nettoye = nettoye.replace(/^0+(?=\d)/, "");
  if (nettoye.startsWith(",")) nettoye = "0" + nettoye;
  if (nettoye.endsWith(",")) nettoye = nettoye.slice(0, -1);
  return nettoye;
}

/** « s » au pluriel. @param {number} n */
const pluriel = n => (n > 1 ? "s" : "");
/** Le tableau « Opérations » : jusqu'à quatre opérations posées, montrées étape par étape, cases à remplir et à vérifier. */
const OpsTab = {
  etats: /** @type {EtatOperation[]} */ ([]),
  indiceEnCours: /** @type {number|null} */ (null),
  /** L'état de l'opération en cours (ou de la choisie), créé à la première demande. @returns {EtatOperation} */
  etatCourant() {
    const i = this.indiceEnCours ?? this.indiceChoisi();
    return (this.etats[i] ||= { plan: null, k: 0, saisies: new Map(), verif: new Map(), cle: null });
  },
  get plan() {
    return this.etatCourant().plan;
  },
  set plan(valeur) {
    this.etatCourant().plan = valeur;
  },
  get k() {
    return this.etatCourant().k;
  },
  set k(valeur) {
    this.etatCourant().k = valeur;
  },
  get saisies() {
    return this.etatCourant().saisies;
  },
  set saisies(valeur) {
    this.etatCourant().saisies = valeur;
  },
  get verif() {
    return this.etatCourant().verif;
  },
  set verif(valeur) {
    this.etatCourant().verif = valeur;
  },
  get cle() {
    return this.etatCourant().cle;
  },
  set cle(valeur) {
    this.etatCourant().cle = valeur;
  },
  /** Les réglages enregistrés de la section « ops » (rien ne les complète). @returns {OpsEnregistres} */
  brut() {
    return Prefs.lire().tableau?.ops || {};
  },
  /** La liste des opérations posées du tableau. @returns {OperationPropre[]} */
  liste() {
    const donnees = this.brut();
    return donnees.liste?.length
      ? donnees.liste.slice(0, 4)
      : [
          /** @type {OperationPropre} */ (
            Object.fromEntries(OPS_PROPRES.map(cle => [cle, donnees[cle] ?? OPS_DEFAUT[cle]]))
          ),
        ];
  },
  /** Le numéro de l'opération choisie, ramené dans la liste. @returns {number} */
  indiceChoisi() {
    return Math.max(0, Math.min(this.brut().operationChoisie || 0, this.liste().length - 1));
  },
  /** Les réglages de l'opération voulue (la choisie par défaut). @param {number} [i] @returns {ReglagesOperation} */
  reglagesOperation(i) {
    i ??= this.indiceEnCours ?? this.indiceChoisi(); // pas en valeur par défaut : TypeScript n'y connaît pas encore « this »
    const donnees = this.brut();
    return /** @type {ReglagesOperation} */ ({
      ...OPS_DEFAUT,
      ...Object.fromEntries(Object.entries(donnees).filter(([cle]) => cle in OPS_DEFAUT)),
      ...(this.liste()[i] || {}),
    });
  },
  /** Modifie les réglages de l'opération et redessine. @param {(reglage: ReglagesOperation) => void} modifier */
  regler(modifier) {
    const i = this.indiceEnCours ?? this.indiceChoisi(),
      reglage = this.reglagesOperation(i);
    modifier(reglage);
    const copie = this.liste().map(operation => ({ ...operation }));
    copie[i] = /** @type {OperationPropre} */ (Object.fromEntries(OPS_PROPRES.map(cle => [cle, reglage[cle]])));
    Tableau.regler(
      /** @param {ReglagesDuTableau} etat */ etat => {
        etat.ops = {
          ...etat.ops,
          ...Object.fromEntries(
            Object.entries(reglage).filter(
              ([cle]) => !OPS_PROPRES.includes(/** @type {keyof ReglagesOperation} */ (cle))
            )
          ),
          liste: copie,
          operationChoisie: this.indiceChoisi(),
        };
      }
    );
  },
  /** Choisit l'opération voulue et redessine. @param {number} i */
  choisir(i) {
    if (i === this.indiceChoisi()) return;
    Tableau.regler(
      /** @param {ReglagesDuTableau} etat */ etat => {
        etat.ops = { ...etat.ops, liste: this.liste(), operationChoisie: i };
      }
    );
    document
      .querySelectorAll("#surfaceDuTableau .operationPoseePlan")
      .forEach(panneau =>
        panneau.classList.toggle(
          "elementChoisi",
          +(/** @type {string} */ (/** @type {HTMLElement} */ (panneau).dataset.operationNumero)) === i
        )
      );
    this.options($("#zoneOptionsDuTableau"));
    Tableau.outils();
  },
  /** 1 à 4 opérations ; les nouvelles sont tirées au hasard avec les réglages actuels. @param {number} n */
  nombreOps(n) {
    const operations = this.liste(),
      ancien = this.indiceChoisi();
    if (n === operations.length) return;
    if (n < operations.length) {
      Tableau.regler(
        /** @param {ReglagesDuTableau} etat */ etat => {
          etat.ops = { ...etat.ops, liste: operations.slice(0, n), operationChoisie: Math.min(ancien, n - 1) };
        }
      );
      this.etats = this.etats.slice(0, n);
    } else {
      const base = operations[ancien];
      Tableau.regler(
        /** @param {ReglagesDuTableau} etat */ etat => {
          etat.ops = {
            ...etat.ops,
            liste: [...operations, ...Array.from({ length: n - operations.length }, () => ({ ...base }))],
            operationChoisie: ancien,
          };
        }
      );
      for (let i = operations.length; i < n; i++) {
        this.indiceEnCours = i;
        try {
          this.hasard(true);
        } finally {
          this.indiceEnCours = null;
        }
      }
    }
    Tableau.fond(Tableau.prefs());
    this.options($("#zoneOptionsDuTableau"));
    Tableau.outils();
  },
  /** Construit l'opération à poser d'après les réglages. @returns {PlanOuErreur|undefined} */
  construireOp() {
    const reglages = this.reglagesOperation(),
      premier = Poser.lire(reglages.premier),
      second = Poser.lire(reglages.second);
    if (!premier || !second) return { erreur: "Écrivez deux nombres (avec une virgule pour les nombres décimaux)." };
    /** @param {Nombre} nombrePose */
    const valeur = nombrePose => nombrePose.valeur / 10 ** nombrePose.k;
    if (reglages.operation === "add") return Poser.addition(premier, second);
    if (reglages.operation === "cas" || reglages.operation === "comp") {
      if (valeur(premier) < valeur(second))
        return { erreur: "Pour soustraire, le premier nombre doit être le plus grand." };
      return reglages.operation === "cas" ? Poser.cassage(premier, second) : Poser.compensation(premier, second);
    }
    if (reglages.operation === "mul") return Poser.multiplication(premier, second);
    if (reglages.operation === "div") {
      if (second.k && second.valeur % 10 ** second.k)
        return { erreur: "Le diviseur doit être un nombre entier (on divise un nombre décimal par un nombre entier)." };
      const ecart = Math.round(valeur(second));
      if (ecart < 1) return { erreur: "On ne peut pas diviser par 0." };
      if (!premier.valeur) return { erreur: "Écrivez un nombre à diviser." };
      return Poser.division(premier, ecart, { posees: reglages.posees, decimales: reglages.decimalesDuQuotient });
    }
  },
  /** Prépare l'opération à poser si elle n'existe pas encore. */
  assurer() {
    const reglages = this.reglagesOperation(),
      cle = [reglages.operation, reglages.premier, reglages.second, reglages.posees, reglages.decimalesDuQuotient].join(
        "|"
      );
    if (cle !== this.cle) {
      this.cle = cle;
      this.plan = this.construireOp();
      this.k = 0;
      this.saisies = new Map();
      this.verif = new Map();
    }
  },
  /* ----- rendu ----- */
  /** Dessine les opérations du tableau dans son fond. @param {HTMLElement} fond */
  rendreFond(fond) {
    fond.replaceChildren();
    fond.classList.add("operationPoseeFond");
    const operations = this.liste(),
      n = operations.length,
      choisie = this.indiceChoisi();
    fond.innerHTML = html`<div class="operationPoseeMulti" data-nombre-operations="${n}">${operations.map(
      (_, i) =>
        html`<div class="operationPoseePlan${n > 1 && i === choisie ? " elementChoisi" : ""}" data-operation-numero="${i}">${
          n > 1 ? html`<span class="operationPoseeNumero">${i + 1}</span>` : ""
        }</div>`
    )}</div>`;
    fond.querySelectorAll(".operationPoseePlan").forEach(panneau => {
      const i = +(/** @type {string} */ (panneau.dataset.operationNumero));
      this.indiceEnCours = i;
      try {
        this.rendrePanneau(panneau, i);
      } finally {
        this.indiceEnCours = null;
      }
      if (n > 1) panneau.addEventListener("pointerdown", () => this.choisir(i));
    });
    this.ajuster(this.reglagesOperation().taille);
  },
  /** Dessine le panneau d'une opération (cases, traits, illustration). @param {HTMLElement} fond @param {number} i */
  rendrePanneau(fond, i) {
    this.assurer();
    const reglages = this.reglagesOperation(),
      /* l'erreur éventuelle est traitée juste dessous : au-delà, c'est une opération posée */
      plan = /** @type {PlanSansErreur} */ (this.plan);
    if (!plan || plan.erreur) {
      fond.insertAdjacentHTML(
        "beforeend",
        html`<div class="operationPoseeVide"><b>${plan?.erreur ? plan.erreur : SANS_OPERATION}</b></div>`
      );
      return;
    }
    const nombreEtapes = plan.etapes.length,
      k = this.k;
    const tailles = { n: "var(--po)", petite: "calc(var(--po) * .5)", bar: ".32rem" };
    const casesHtml = casesDeLaGrille(plan, k, this.etatCourant()) + traitsDeLaGrille(plan, k),
      multiplesHtml = multiplesDuDiviseur(reglages),
      illustrationHtml = illustrationDeLEtape(reglages, plan, k);
    const fin = k >= nombreEtapes && plan.egalite ? html`<div class="operationPoseeEgalite">${plan.egalite}</div>` : "";
    const grille = html`<div class="operationPoseeGrille"
      style="grid-template-columns:repeat(${plan.C}, var(--po));grid-template-rows:${plan.lignes.map(ligne => tailles[ligne.h]).join(" ")}">${html.brut(casesHtml)}</div>`;
    fond.insertAdjacentHTML(
      "beforeend",
      html`<div class="operationPoseeEnsemble"><div class="operationPoseeZone">${grille}${html.brut(multiplesHtml)}${html.brut(illustrationHtml)}</div>${fin}
      ${html.brut(explicationHtml(reglages, plan, k))}</div>`
    );
    this.brancherSaisies(fond, i);
  },
  /** Les cases remplies par les élèves : gardées dans l'état de l'opération i, Entrée vérifie.
   *  @param {HTMLElement} fond @param {number} i */
  brancherSaisies(fond, i) {
    const styles = this.etatCourant();
    /** @type {NodeListOf<HTMLInputElement>} */ (fond.querySelectorAll("input.champOperationPosee")).forEach(champ => {
      champ.addEventListener("focus", () => champ.select());
      champ.addEventListener("input", () => {
        styles.saisies.set(/** @type {string} */ (champ.dataset.caseSaisie), champ.value.replace(/\D/g, ""));
        styles.verif.delete(/** @type {string} */ (champ.dataset.caseSaisie));
        champ.classList.remove("ok", "faux");
      });
      champ.addEventListener("keydown", evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") {
          this.choisir(i);
          this.verifier();
        }
      });
    });
  },
  /** Ajuste la taille de chaque opération à la place disponible. @param {number} taille */
  ajuster(taille) {
    document.querySelectorAll("#surfaceDuTableau .operationPoseePlan").forEach(panneau => {
      const zone = $(".operationPoseeZone", panneau),
        planEl = $(".operationPoseeGrille", panneau),
        cadre = /** @type {HTMLElement} */ ($(".operationPoseeEnsemble", panneau));
      if (!zone || !planEl) return;
      let tailleEff = taille;
      cadre.style.setProperty("--po", tailleEff + "rem");
      const part = $(".operationPoseeDessin", panneau) ? 0.4 : 1;
      requestAnimationFrame(() => {
        let n = 0;
        while (
          tailleEff > 1.2 &&
          n++ < 80 &&
          (planEl.scrollWidth > zone.clientWidth * part - 8 || planEl.offsetHeight > zone.clientHeight - 8)
        ) {
          tailleEff -= 0.2;
          cadre.style.setProperty("--po", tailleEff + "rem");
        }
      });
    });
  },
  /** Redessine le tableau des opérations. */
  rendre() {
    const fond = $("#surfaceDuTableau");
    if (fond && Tableau.prefs().type === "ops") this.rendreFond(fond);
    Tableau.outils();
  },
  /** Passe à l'étape voulue. @param {number} k */
  aller(k) {
    if (!this.plan || this.plan.erreur) return;
    this.k = Math.max(0, Math.min(/** @type {PlanPose} */ (this.plan).etapes.length, k));
    this.rendre();
  },
  /** Vérifie les cases écrites. */
  verifier() {
    if (!this.plan || this.plan.erreur) return;
    let n = 0,
      bons = 0;
    /** @type {PlanPose} */ (this.plan).lignes.forEach((ligne, numeroLigne) => {
      for (const [colonne, cellule] of Object.entries(ligne.cases)) {
        const key = numeroLigne + ":" + colonne,
          saisie = this.saisies.get(key);
        if (!cellule.saisie || !saisie || (cellule.et && cellule.et <= this.k)) continue;
        n++;
        const juste = saisie === cellule.texte;
        if (juste) bons++;
        this.verif.set(key, juste ? "ok" : "faux");
      }
    });
    if (!n) return toast("Aucune case remplie à vérifier.", "warn");
    this.rendre();
    toast(
      bons === n
        ? `Tout est juste (${n} case${pluriel(n)}) !`
        : `${bons} case${pluriel(bons)} juste${pluriel(bons)} sur ${n}.`
    );
  },
  /** Tire une nouvelle opération au hasard. @param {boolean} [silence] */
  hasard(silence) {
    const reglages = this.reglagesOperation(),
      [premier, second] = reglages.decimales ? decimauxAuHasard(reglages) : entiersAuHasard(reglages);
    this.regler(reglage => {
      reglage.premier = String(premier);
      reglage.second = String(second);
    });
    if (silence) return;
    this.options($("#zoneOptionsDuTableau"));
    this.rendre();
  },
  /** Le HTML des options de la barre d'outils. @param {HTMLElement|null} dock */
  options(dock) {
    if (!dock) return;
    dock.innerHTML = html`${optionsDeLaBarre(this.reglagesOperation(), this.liste().length, this.indiceChoisi(), OPS_TYPES)}`;
    brancherOptions(this, dock, nombreTape);
  },
  /** Les actions de la barre d'outils. @returns {ActionOperation[]} */
  actions() {
    return actionsDeLOperation(this);
  },
  /** Réagit aux touches du clavier. @param {KeyboardEvent} evenement */
  touche(evenement) {
    return toucheDeLOperation(this, evenement);
  },
};
/* ----- raccords : le tableau « Opérations » est remplacé par les opérations posées ----- */
Tableau.declarerOnglet("ops", "Opérations");
Tableau.declarerType("ops", {
  fond: /** @param {HTMLElement} fond */ fond => {
    fond.style.removeProperty("--os");
    OpsTab.rendreFond(fond);
  },
  options: /** @param {HTMLElement|null} dock */ dock => OpsTab.options(dock),
  actions: () => OpsTab.actions(),
  touche: /** @param {KeyboardEvent} evenement */ evenement => OpsTab.touche(evenement),
});

export { OPS_TYPES, nombreTape, OpsTab };
