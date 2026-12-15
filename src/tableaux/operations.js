/* Tableau « Opérations » : jusqu'à quatre opérations posées, révélées étape par étape (▶ ou espace), avec l'explication
   de chaque étape. Les cases encore cachées peuvent être remplies par les élèves, puis « ✓ Vérifier ».
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages du tableau, section « ops » de prefs.tableau (par Tableau.regler) ; les cases
     remplies restent en mémoire (OpsTab.etats), elles ne s'enregistrent pas.
   Accroches : aucune ; s'inscrit auprès de Tableau comme type « ops » (Tableau.declarerOnglet, Tableau.declarerType).
   Pourquoi ainsi : le calcul et ses étapes sont dans operations-posees.js, le matériel dessiné dans
     operations-illustration.js : ce module ne fait que les montrer. rendrePanneau() et
     options() sont coupés en gabarits (html…) et gestes (brancher…), au texte identique. */
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { Poser } from "./operations-posees.js";
import { Illus } from "./operations-illustration.js";
import { Tableau } from "./tableaux.js";

/** Les opérations posées du tableau Opérations (addition, soustraction, multiplication, division). */
const OPS_TYPES = {
  add: ["Addition", "+"],
  cas: ["Soustraction par dégroupement", "−"],
  comp: ["Soustraction par compensation", "−"],
  mul: ["Multiplication", "×"],
  div: ["Division (avec reste ou décimale)", "÷"],
};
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
   « ,5 » devient « 0,5 », une virgule finale est retirée */
function nombreTape(texte) {
  let nettoye = texte.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const i = nettoye.indexOf(",");
  if (i >= 0) nettoye = nettoye.slice(0, i + 1) + nettoye.slice(i + 1).replace(/,/g, "");
  nettoye = nettoye.replace(/^0+(?=\d)/, "");
  if (nettoye.startsWith(",")) nettoye = "0" + nettoye;
  if (nettoye.endsWith(",")) nettoye = nettoye.slice(0, -1);
  return nettoye;
}
/* un nombre entier tiré au hasard, de min à max compris */
const tirerEntre = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
/* un nombre au hasard qui a ce nombre de chiffres (de 1 à 9 pour un seul chiffre) */
const nombreDeChiffres = chiffres => tirerEntre(chiffres === 1 ? 1 : 10 ** (chiffres - 1), 10 ** chiffres - 1);
/* le second nombre d'une multiplication ou d'une division : de 2 à 9 pour un seul chiffre */
const facteurAuHasard = chiffres => (chiffres === 1 ? tirerEntre(2, 9) : nombreDeChiffres(chiffres));
/* un nombre décimal au hasard : la partie entière, puis k décimales dont la dernière n'est pas 0 */
function decimalAuHasard(chiffres, k) {
  const entier = chiffres === 1 ? tirerEntre(0, 9) : nombreDeChiffres(chiffres);
  if (!k) return String(entier);
  const decimales = Array.from({ length: k }, (_, i) => (i === k - 1 ? tirerEntre(1, 9) : tirerEntre(0, 9)));
  return `${entier},${decimales.join("")}`;
}
/* deux nombres décimaux au hasard pour l'opération des réglages (le premier plus grand pour une soustraction) */
function decimauxAuHasard(reglages) {
  const decimales = () => tirerEntre(Math.max(0, reglages.decimales - 1), reglages.decimales);
  let premier, second;
  if (reglages.operation === "add") {
    premier = decimalAuHasard(reglages.chiffresPremier, reglages.decimales);
    second = decimalAuHasard(reglages.chiffresSecond, decimales());
  } else if (reglages.operation === "cas" || reglages.operation === "comp") {
    for (let n = 0; n < 40; n++) {
      premier = decimalAuHasard(reglages.chiffresPremier, decimales());
      second = decimalAuHasard(Math.min(reglages.chiffresSecond, reglages.chiffresPremier), reglages.decimales);
      if (+premier.replace(",", ".") > +second.replace(",", ".")) break;
    }
    if (+premier.replace(",", ".") <= +second.replace(",", ".")) [premier, second] = [second, premier];
  } else if (reglages.operation === "mul") {
    premier = decimalAuHasard(reglages.chiffresPremier, reglages.decimales);
    second = String(facteurAuHasard(reglages.chiffresSecond));
  } else {
    second = String(facteurAuHasard(reglages.chiffresSecond));
    premier = decimalAuHasard(reglages.chiffresPremier, reglages.decimales);
  }
  return [premier, second];
}
/* une soustraction entière au hasard : le premier nombre plus grand, avec une retenue si possible */
function soustractionAuHasard(reglages) {
  let premier, second;
  for (let essai = 0; essai < 30; essai++) {
    premier = nombreDeChiffres(reglages.chiffresPremier);
    second = nombreDeChiffres(Math.min(reglages.chiffresSecond, reglages.chiffresPremier));
    if (second >= premier) continue;
    const avecRetenue = String(premier)
      .split("")
      .reverse()
      .some((chiffre, j) => +chiffre < Math.floor(second / 10 ** j) % 10);
    if (avecRetenue || essai > 20) break;
  }
  if (second >= premier) [premier, second] = [Math.max(premier, second), Math.min(premier, second)];
  return [premier, second];
}
/* deux nombres entiers au hasard pour l'opération des réglages */
function entiersAuHasard(reglages) {
  if (reglages.operation === "add")
    return [nombreDeChiffres(reglages.chiffresPremier), nombreDeChiffres(reglages.chiffresSecond)];
  if (reglages.operation === "cas" || reglages.operation === "comp") return soustractionAuHasard(reglages);
  if (reglages.operation === "mul")
    return [nombreDeChiffres(reglages.chiffresPremier), facteurAuHasard(reglages.chiffresSecond)];
  const second = facteurAuHasard(reglages.chiffresSecond);
  return [Math.max(second, nombreDeChiffres(reglages.chiffresPremier)), second];
}

/* ce que dit le tableau tant qu'aucune opération n'est posée */
const SANS_OPERATION = "Écrivez deux nombres en haut, puis « Poser », ou « 🎲 » pour une opération au hasard.";
/* « neuf » (en surbrillance) pour ce qui apparaît à l'étape montrée */
const neufSi = estNeuf => (estNeuf ? " neuf" : "");
/* une case montrée de l'opération posée : son chiffre, ses petits nombres (retenues) et ses marques */
function caseMontreeHtml(cellule, position, petit, vis, k) {
  const neuf = neufSi(cellule.et && cellule.et === k);
  const sup =
    cellule.sup && vis(cellule.sup.et)
      ? `<i class="sup${neufSi(cellule.sup.et === k)}">${esc(cellule.sup.texte)}</i>`
      : "";
  const sub =
    cellule.sub && vis(cellule.sub.et)
      ? `<i class="sub${neufSi(cellule.sub.et === k)}">${esc(cellule.sub.texte)}</i>`
      : "";
  const barre = cellule.barre && vis(cellule.barre) ? " barre" : "",
    part = cellule.part && vis(cellule.part) ? " part" : "",
    abs = cellule.abaisse && vis(cellule.abaisse) ? `<i class="abaissementFleche">↓</i>` : "";
  return (
    `<div class="pc ${cellule.cls}${petit}${neuf}${barre}${part}" style="${position}">` +
    `${sup}<span class="valeurDeCellule">${esc(cellule.texte)}</span>${sub}${abs}</div>`
  );
}
/* le numéro de l'étape montrée (« Étape 2 / 5 »), ou le nombre d'étapes avant la première */
const numeroDEtape = (k, nombreEtapes) => (k ? `Étape ${k} / ${nombreEtapes}` : `${nombreEtapes} étapes`);
/* sous l'opération : le numéro de l'étape et, si l'explication est demandée, ce que dit cette étape */
function explicationHtml(reglages, plan, k) {
  const numero = `<span class="operationPoseeEtapeNumero">${numeroDEtape(k, plan.etapes.length)}</span>`;
  if (!reglages.avecExplication) return `<div class="poExp court">${numero}</div>`;
  const texteHtml = k
    ? esc(plan.etapes[k - 1])
    : "Opération posée. ▶ ou espace : étape suivante · ◀ : revenir. Les élèves peuvent aussi remplir les cases vides.";
  return `<div class="poExp">${numero}<span class="operationPoseeEtapeTexte">${texteHtml}</span></div>`;
}

/* « s » au pluriel */
const pluriel = n => (n > 1 ? "s" : "");
/* combien de chiffres on peut écrire dans le deuxième nombre : 3 pour un diviseur, 6 pour une multiplication */
function longueurDuSecond(operation) {
  if (operation === "div") return 3;
  if (operation === "mul") return 6;
  return 10;
}
/* les choix « 1 ch. », « 2 ch. »… d'une liste de nombres de chiffres */
const optionsDeChiffres = (valeurs, choisie) =>
  valeurs
    .map(valeur => `<option value="${valeur}"${valeur === choisie ? " selected" : ""}>${valeur} ch.</option>`)
    .join("");
/* les choix de nombres décimaux pour « Au hasard » */
const optionsDeDecimales = choisie =>
  [1, 2, 3]
    .map(
      valeur =>
        `<option value="${valeur}"${choisie === valeur ? " selected" : ""}>décimaux, ${valeur} ch. après la virgule</option>`
    )
    .join("");
/* addition et soustraction : la case « illustration » (matériel de numération qui suit le calcul) */
function caseIllustrationHtml(reglages) {
  if (!["add", "cas", "comp"].includes(reglages.operation)) return "";
  return (
    `<label class="caseACocher" title="Cubes, barres et plaques qui suivent le calcul (nombres entiers jusqu'à 9 999)">` +
    `<input type="checkbox" id="operationPoseeIllustration"${reglages.avecIllustration ? " checked" : ""}> illustration</label>`
  );
}
/* division : la précision du quotient, les soustractions écrites et la table des multiples */
function reglagesDeDivisionHtml(reglages) {
  if (reglages.operation !== "div") return "";
  return (
    `<label>Quotient <select id="operationPoseeQuotient">${[
      ["0", "entier, avec un reste"],
      ["1", "au dixième"],
      ["2", "au centième"],
      ["3", "au millième"],
    ]
      .map(
        ([valeur, libelle]) =>
          `<option value="${valeur}"${reglages.decimalesDuQuotient === +valeur ? " selected" : ""}>${esc(libelle)}</option>`
      )
      .join("")}</select></label>
        <label class="caseACocher" title="Écrire chaque soustraction sous le dividende (sinon : seulement les restes, calculés de tête)">` +
    `<input type="checkbox" id="operationPoseeSoustractionsPosees"${reglages.posees ? " checked" : ""}> soustractions écrites</label>
        <label class="caseACocher"><input type="checkbox" id="operationPoseeMultiples"${reglages.multiples ? " checked" : ""}> multiples du diviseur</label>`
  );
}
/** Le tableau « Opérations » : jusqu'à quatre opérations posées, montrées étape par étape, cases à remplir et à vérifier. */
const OpsTab = {
  etats: [],
  indiceEnCours: null,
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
  brut() {
    return Prefs.lire().tableau?.ops || {};
  },
  /** La liste des opérations posées du tableau. */
  liste() {
    const donnees = this.brut();
    return donnees.liste?.length
      ? donnees.liste.slice(0, 4)
      : [Object.fromEntries(OPS_PROPRES.map(cle => [cle, donnees[cle] ?? OPS_DEFAUT[cle]]))];
  },
  indiceChoisi() {
    return Math.max(0, Math.min(this.brut().operationChoisie || 0, this.liste().length - 1));
  },
  /** Les réglages de l'opération voulue (la choisie par défaut). */
  reglagesOperation(i = this.indiceEnCours ?? this.indiceChoisi()) {
    const donnees = this.brut();
    return {
      ...OPS_DEFAUT,
      ...Object.fromEntries(Object.entries(donnees).filter(([cle]) => cle in OPS_DEFAUT)),
      ...(this.liste()[i] || {}),
    };
  },
  /** Modifie les réglages de l'opération et redessine. */
  regler(modifier) {
    const i = this.indiceEnCours ?? this.indiceChoisi(),
      reglage = this.reglagesOperation(i);
    modifier(reglage);
    const copie = this.liste().map(operation => ({ ...operation }));
    copie[i] = Object.fromEntries(OPS_PROPRES.map(cle => [cle, reglage[cle]]));
    Tableau.regler(etat => {
      etat.ops = {
        ...etat.ops,
        ...Object.fromEntries(Object.entries(reglage).filter(([cle]) => !OPS_PROPRES.includes(cle))),
        liste: copie,
        operationChoisie: this.indiceChoisi(),
      };
    });
  },
  /** Choisit l'opération voulue et redessine. */
  choisir(i) {
    if (i === this.indiceChoisi()) return;
    Tableau.regler(etat => {
      etat.ops = { ...etat.ops, liste: this.liste(), operationChoisie: i };
    });
    document
      .querySelectorAll("#tbFond .operationPoseePlan")
      .forEach(panneau => panneau.classList.toggle("elementChoisi", +panneau.dataset.operationNumero === i));
    this.options($("#tbOpts"));
    Tableau.outils();
  },
  /* 1 à 4 opérations ; les nouvelles sont tirées au hasard avec les réglages actuels */
  nombreOps(n) {
    const operations = this.liste(),
      ancien = this.indiceChoisi();
    if (n === operations.length) return;
    if (n < operations.length) {
      Tableau.regler(etat => {
        etat.ops = { ...etat.ops, liste: operations.slice(0, n), operationChoisie: Math.min(ancien, n - 1) };
      });
      this.etats = this.etats.slice(0, n);
    } else {
      const base = operations[ancien];
      Tableau.regler(etat => {
        etat.ops = {
          ...etat.ops,
          liste: [...operations, ...Array.from({ length: n - operations.length }, () => ({ ...base }))],
          operationChoisie: ancien,
        };
      });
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
    this.options($("#tbOpts"));
    Tableau.outils();
  },
  /** Construit l'opération à poser d'après les réglages. */
  construireOp() {
    const reglages = this.reglagesOperation(),
      premier = Poser.lire(reglages.premier),
      second = Poser.lire(reglages.second);
    if (!premier || !second) return { erreur: "Écrivez deux nombres (avec une virgule pour les nombres décimaux)." };
    const valeur = nombrePose => nombrePose.v / 10 ** nombrePose.k;
    if (reglages.operation === "add") return Poser.addition(premier, second);
    if (reglages.operation === "cas" || reglages.operation === "comp") {
      if (valeur(premier) < valeur(second))
        return { erreur: "Pour soustraire, le premier nombre doit être le plus grand." };
      return reglages.operation === "cas" ? Poser.cassage(premier, second) : Poser.compensation(premier, second);
    }
    if (reglages.operation === "mul") return Poser.multiplication(premier, second);
    if (reglages.operation === "div") {
      if (second.k && second.v % 10 ** second.k)
        return { erreur: "Le diviseur doit être un nombre entier (on divise un nombre décimal par un nombre entier)." };
      const ecart = Math.round(valeur(second));
      if (ecart < 1) return { erreur: "On ne peut pas diviser par 0." };
      if (!premier.v) return { erreur: "Écrivez un nombre à diviser." };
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
  rendreFond(fond) {
    fond.innerHTML = "";
    fond.classList.add("poFond");
    const operations = this.liste(),
      n = operations.length,
      choisie = this.indiceChoisi();
    fond.innerHTML = `<div class="poMulti n${n}">${operations
      .map(
        (_, i) =>
          `<div class="operationPoseePlan${n > 1 && i === choisie ? " elementChoisi" : ""}" ` +
          `data-operation-numero="${i}">${n > 1 ? `<span class="operationPoseeNumero">${i + 1}</span>` : ""}</div>`
      )
      .join("")}</div>`;
    fond.querySelectorAll(".operationPoseePlan").forEach(panneau => {
      const i = +panneau.dataset.operationNumero;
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
  /** Dessine le panneau d'une opération (cases, traits, illustration). */
  rendrePanneau(fond, i) {
    this.assurer();
    const reglages = this.reglagesOperation(),
      plan = this.plan;
    if (!plan || plan.erreur) {
      fond.insertAdjacentHTML(
        "beforeend",
        `<div class="poVide"><b>${plan?.erreur ? esc(plan.erreur) : SANS_OPERATION}</b></div>`
      );
      return;
    }
    const nombreEtapes = plan.etapes.length,
      k = this.k;
    const tailles = { n: "var(--po)", s: "calc(var(--po) * .5)", bar: ".32rem" };
    const h = this.htmlCases(plan, k) + this.htmlTraits(plan, k);
    const fin =
      k >= nombreEtapes && plan.egalite ? `<div class="operationPoseeEgalite">${esc(plan.egalite)}</div>` : "";
    const grille =
      `<div class="operationPoseeGrille" ` +
      `style="grid-template-columns:repeat(${plan.C}, var(--po));` +
      `grid-template-rows:${plan.lignes.map(ligne => tailles[ligne.h]).join(" ")}">${h}</div>`;
    fond.insertAdjacentHTML(
      "beforeend",
      `<div class="operationPoseeEnsemble"><div class="poZone">` +
        grille +
        `${this.htmlMultiples(reglages)}${this.htmlIllustration(reglages, plan, k)}</div>${fin}
      ${explicationHtml(reglages, plan, k)}</div>`
    );
    this.brancherSaisies(fond, i);
  },
  /* les cases de la grille : montrées jusqu'à l'étape k (la nouvelle en surbrillance), sinon une case à remplir */
  htmlCases(plan, k) {
    const vis = etape => !etape || etape <= k;
    let h = "";
    plan.lignes.forEach((ligne, numeroLigne) => {
      for (const [colonne, cellule] of Object.entries(ligne.cases)) {
        const position = `grid-row:${numeroLigne + 1};grid-column:${+colonne + 1}`,
          petit = ligne.h === "s" ? " pt" : "";
        if (vis(cellule.et)) h += caseMontreeHtml(cellule, position, petit, vis, k);
        else if (cellule.saisie) h += this.caseASaisirHtml(numeroLigne + ":" + colonne, petit, position);
      }
    });
    return h;
  },
  /* une case vide que les élèves remplissent (avec la marque « juste » ou « faux » après vérification) */
  caseASaisirHtml(cle, petit, position) {
    const saisie = this.saisies.get(cle) || "",
      verdict = this.verif.get(cle);
    return (
      `<div class="pc vide${petit}" style="${position}">` +
      (`<input class="champOperationPosee${verdict ? " " + verdict : ""}" ` +
        `aria-label="Chiffre de la case" data-k="${cle}" maxlength="1" inputmode="numeric" ` +
        `value="${esc(saisie)}" autocomplete="off"></div>`)
    );
  },
  /* virgules, traits de l'opération et potence de la division */
  htmlTraits(plan, k) {
    const vis = etape => !etape || etape <= k;
    let h = "";
    for (const trait of plan.deco) {
      if (trait.type === "virg" && vis(trait.et))
        h += `<div class="virguleOperation${trait.et && trait.et === k ? " neuf" : ""}" style="grid-row:${trait.ligne + 1};grid-column:${trait.colonne + 1}">,</div>`;
      if (trait.type === "bar" && vis(trait.et))
        h += `<div class="operationPoseeBarre" style="grid-row:${trait.ligne + 1};grid-column:${trait.colonneDebut + 1}/${trait.colonneFin + 2}"></div>`;
      if (trait.type === "vline")
        h += `<div class="operationPoseeTraitVertical" style="grid-row:${trait.ligneDebut + 1}/${(trait.ligneFin ?? plan.lignes.length - 1) + 2};grid-column:${trait.colonne + 1}"></div>`;
      if (trait.type === "hline")
        h += `<div class="operationPoseeTraitHorizontal" style="grid-row:${trait.ligne + 1};grid-column:${trait.colonneDebut + 1}/${trait.colonneFin + 2}"></div>`;
    }
    return h;
  },
  /* division : la table des multiples du diviseur, à côté de la potence (réglage) */
  htmlMultiples(reglages) {
    return reglages.operation === "div" && reglages.multiples
      ? `<div class="poMult"><b>Multiples de ${parseInt(reglages.second, 10)}</b>${Array.from(
          { length: 9 },
          (_, i) =>
            `<span>${i + 1} × ${parseInt(reglages.second, 10)} ` +
            `= <b>${(i + 1) * parseInt(reglages.second, 10)}</b></span>`
        ).join("")}</div>`
      : "";
  },
  /* addition et soustractions : le matériel de numération de l'étape k (réglage « illustration ») */
  htmlIllustration(reglages, plan, k) {
    if (!(reglages.avecIllustration && ["add", "cas", "comp"].includes(reglages.operation))) return "";
    if (!plan.ill?.init)
      return `<div class="poIll vide">Illustration disponible pour les nombres entiers jusqu'à 9 999.</div>`;
    return `<div class="poIll">${Illus.svg(k ? plan.ill.l[k - 1] : plan.ill.init)}</div>`;
  },
  /* les cases remplies par les élèves : gardées dans l'état de l'opération i, Entrée vérifie */
  brancherSaisies(fond, i) {
    const styles = this.etatCourant();
    fond.querySelectorAll("input.champOperationPosee").forEach(champ => {
      champ.addEventListener("focus", () => champ.select());
      champ.addEventListener("input", () => {
        styles.saisies.set(champ.dataset.k, champ.value.replace(/\D/g, ""));
        styles.verif.delete(champ.dataset.k);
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
  /** Ajuste la taille de chaque opération à la place disponible. */
  ajuster(taille) {
    document.querySelectorAll("#tbFond .operationPoseePlan").forEach(panneau => {
      const zone = $(".poZone", panneau),
        planEl = $(".operationPoseeGrille", panneau),
        cadre = $(".operationPoseeEnsemble", panneau);
      if (!zone || !planEl) return;
      let tailleEff = taille;
      cadre.style.setProperty("--po", tailleEff + "rem");
      const part = $(".poIll", panneau) ? 0.4 : 1;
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
    const fond = $("#tbFond");
    if (fond && Tableau.prefs().type === "ops") this.rendreFond(fond);
    Tableau.outils();
  },
  /** Passe à l'étape voulue. */
  aller(k) {
    if (!this.plan || this.plan.erreur) return;
    this.k = Math.max(0, Math.min(this.plan.etapes.length, k));
    this.rendre();
  },
  /** Vérifie les cases écrites. */
  verifier() {
    if (!this.plan || this.plan.erreur) return;
    let n = 0,
      bons = 0;
    this.plan.lignes.forEach((ligne, numeroLigne) => {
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
  /** Tire une nouvelle opération au hasard. */
  hasard(silence) {
    const reglages = this.reglagesOperation(),
      [premier, second] = reglages.decimales ? decimauxAuHasard(reglages) : entiersAuHasard(reglages);
    this.regler(reglage => {
      reglage.premier = String(premier);
      reglage.second = String(second);
    });
    if (silence) return;
    this.options($("#tbOpts"));
    this.rendre();
  },
  /** Le HTML des options de la barre d'outils. */
  options(dock) {
    if (!dock) return;
    dock.innerHTML = this.htmlOptions();
    this.brancherOptions(dock);
  },
  /* la ligne d'options : nombre d'opérations, type, nombres, « Au hasard », réglages de l'opération choisie */
  htmlOptions() {
    const reglages = this.reglagesOperation(),
      type = OPS_TYPES[reglages.operation];
    const nombreOperations = this.liste().length;
    /* la barre : nombre d'opérations, type, les deux nombres, le hasard, puis explications, illustration, division et taille */
    return (
      `<span class="groupeOptions poNbO" title="Nombre d'opérations au tableau ; cliquez sur une ` +
      `opération pour la choisir : les réglages et les boutons agissent sur elle">` +
      `<span class="small">Opérations</span>` +
      `<span class="boutonsSegmentes">${[1, 2, 3, 4]
        .map(
          valeur =>
            `<button class="btn${valeur === nombreOperations ? " on" : ""}" ` +
            `data-nbo="${valeur}">${valeur}</button>`
        )
        .join("")}</span>${nombreOperations > 1 ? `<b class="poSelN">n° ${this.indiceChoisi() + 1}</b>` : ""}</span>
      <select id="operationPoseeType" aria-label="Opération">${Object.entries(OPS_TYPES)
        .map(
          ([cle, [valeur]]) =>
            `<option value="${cle}"${cle === reglages.operation ? " selected" : ""}>${valeur}</option>`
        )
        .join("")}</select>
      <span class="groupeOptions operationPoseeNombres">` +
      `<input id="operationPoseePremier" value="${esc(reglages.premier)}" inputmode="decimal" maxlength="10" title="${reglages.operation === "div" ? "Dividende" : "Premier nombre"}">` +
      `<b>${type[1]}</b>` +
      (`<input id="operationPoseeSecond" value="${esc(reglages.second)}" inputmode="decimal" ` +
        `maxlength="${longueurDuSecond(reglages.operation)}" ` +
        `title="${reglages.operation === "div" ? "Diviseur" : "Deuxième nombre"}">`) +
      `<button class="btn actionPrincipale" id="operationPoseePoser">Poser</button></span>
      <span class="groupeOptions">${svg("de", "iconeSvg poDe")}<select id="operationPoseeChiffresPremier" title="Chiffres ` +
      `du premier ` +
      (`nombre">${optionsDeChiffres([1, 2, 3, 4, 5, 6], reglages.chiffresPremier)}</select>${type[1]}<select ` +
        `id="operationPoseeChiffresSecond" title="Chiffres `) +
      `du deuxième ` +
      `nombre">${optionsDeChiffres([1, 2, 3], reglages.chiffresSecond)}</select>` +
      `<select id="operationPoseeDecimaux" title="Nombres décimaux pour « Au hasard »">` +
      `<option value="0"${!reglages.decimales ? " selected" : ""}>entiers</option>${optionsDeDecimales(reglages.decimales)}</select>` +
      `<button type="button" class="btnIc" id="operationPoseeHasard" title="Au hasard : deux nombres tirés selon les ` +
      `réglages" aria-label="Au hasard">${svg("de")}</button></span>
      <label class="caseACocher"><input type="checkbox" id="operationPoseeExplications"${reglages.avecExplication ? " checked" : ""}> explications</label>
      ${caseIllustrationHtml(reglages)}
      ${reglagesDeDivisionHtml(reglages)}
      <label>Taille <input type="range" id="operationPoseeTaille" min="2.5" max="8" step="0.25" value="${reglages.taille}"></label>`
    );
  },
  /** Branche les options de la barre d'outils. */
  brancherOptions(dock) {
    dock.querySelectorAll("[data-nbo]").forEach(bouton => (bouton.onclick = () => this.nombreOps(+bouton.dataset.nbo)));
    $("#operationPoseeType", dock).onchange = evenement => {
      this.regler(reglage => {
        reglage.operation = evenement.target.value;
        if (reglage.operation === "div" && +reglage.second > 999) reglage.second = "7";
        if ((reglage.operation === "cas" || reglage.operation === "comp") && +reglage.second > +reglage.premier)
          [reglage.premier, reglage.second] = [reglage.second, reglage.premier];
      });
      this.options(dock);
      this.rendre();
    };
    /** Pose l'opération saisie par l'enseignant. */
    const poser = () => {
      const premier = nombreTape($("#operationPoseePremier", dock).value),
        second = nombreTape($("#operationPoseeSecond", dock).value);
      if (!premier || !second) return toast("Écrivez les deux nombres.", "warn");
      this.regler(reglage => {
        reglage.premier = premier;
        reglage.second = second;
      });
      $("#operationPoseePremier", dock).value = premier;
      $("#operationPoseeSecond", dock).value = second;
      this.rendre();
    };
    $("#operationPoseePoser", dock).onclick = poser;
    ["#operationPoseePremier", "#operationPoseeSecond"].forEach(id =>
      $(id, dock).addEventListener("keydown", evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") poser();
      })
    );
    $("#operationPoseeChiffresPremier", dock).onchange = evenement =>
      this.regler(reglage => (reglage.chiffresPremier = +evenement.target.value));
    $("#operationPoseeChiffresSecond", dock).onchange = evenement =>
      this.regler(reglage => (reglage.chiffresSecond = +evenement.target.value));
    $("#operationPoseeHasard", dock).onclick = () => this.hasard();
    $("#operationPoseeDecimaux", dock).onchange = evenement =>
      this.regler(reglage => (reglage.decimales = +evenement.target.value));
    $("#operationPoseeQuotient", dock)?.addEventListener("change", evenement => {
      this.regler(reglage => (reglage.decimalesDuQuotient = +evenement.target.value));
      this.rendre();
    });
    $("#operationPoseeExplications", dock).onchange = evenement => {
      this.regler(reglage => (reglage.avecExplication = evenement.target.checked));
      this.rendre();
    };
    $("#operationPoseeIllustration", dock)?.addEventListener("change", evenement => {
      this.regler(reglage => (reglage.avecIllustration = evenement.target.checked));
      this.rendre();
    });
    $("#operationPoseeSoustractionsPosees", dock)?.addEventListener("change", evenement => {
      this.regler(reglage => (reglage.posees = evenement.target.checked));
      this.rendre();
    });
    $("#operationPoseeMultiples", dock)?.addEventListener("change", evenement => {
      this.regler(reglage => (reglage.multiples = evenement.target.checked));
      this.rendre();
    });
    $("#operationPoseeTaille", dock).oninput = evenement => this.ajuster(+evenement.target.value);
    $("#operationPoseeTaille", dock).onchange = evenement =>
      this.regler(reglage => (reglage.taille = +evenement.target.value));
  },
  /** Les actions de la barre d'outils. */
  actions() {
    const fabrique = (id, contenuHtml, title, action, actif) => ({ id, contenuHtml, title, faire: action, on: actif }),
      nombreEtapes = this.plan?.etapes?.length || 0,
      k = this.k;
    return [
      {
        ...fabrique("acPoP", "", "Étape précédente (←)", () => this.aller(k - 1)),
        icone: "precedent",
        nom: "Étape précédente",
      },
      fabrique(
        "acPoS",
        k >= nombreEtapes
          ? svg("coche", "iconeSvg iconeDansTexte") + "Terminé"
          : svg("lectureMedia", "iconeSvg iconeDansTexte") + "Étape suivante",
        "Étape suivante (espace ou →)",
        () => this.aller(k + 1)
      ),
      fabrique("acPoT", svg("suivant", "iconeSvg iconeDansTexte") + "Tout", "Montrer toute l'opération", () =>
        this.aller(nombreEtapes)
      ),
      /* « ↺ Effacer » (cases vides) : remplacé par la corbeille commune aux tableaux (tableaux/historique.js) */
      fabrique(
        "acPoV",
        svg("coche", "iconeSvg iconeDansTexte") + "Vérifier",
        "Vérifier les cases remplies par les élèves",
        () => this.verifier()
      ),
    ];
  },
  /** Réagit aux touches du clavier. */
  touche(evenement) {
    if (evenement.key === " " || evenement.key === "ArrowRight") {
      this.aller(this.k + 1);
      return true;
    }
    if (evenement.key === "ArrowLeft") {
      this.aller(this.k - 1);
      return true;
    }
    if (evenement.key === "Home") {
      this.aller(0);
      return true;
    }
    if (evenement.key === "End") {
      this.aller(this.plan?.etapes?.length || 0);
      return true;
    }
    return false;
  },
};
/* ----- raccords : le tableau « Opérations » est remplacé par les opérations posées ----- */
Tableau.declarerOnglet("ops", "Opérations");
Tableau.declarerType("ops", {
  fond: fond => {
    fond.style.removeProperty("--os");
    OpsTab.rendreFond(fond);
  },
  options: dock => OpsTab.options(dock),
  actions: () => OpsTab.actions(),
  touche: evenement => OpsTab.touche(evenement),
});

export { OPS_TYPES, nombreTape, OpsTab };
