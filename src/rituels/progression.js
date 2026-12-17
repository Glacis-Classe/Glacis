/* Rituels : période proposée, objectif enseigné et aides sont indépendants.
   Couche : fonctions (rituels/).
   Données : lit et écrit prefs.rituels.progression (par niveau : période, objectifs enseignés, bilans, tables, par ritPrefs et ritRegler) ; lit le calendrier de la classe (Store « cal ») pour la période conseillée.
   Accroches : écoute « profils:quitte » (sauvegarde la progression du profil qu'on quitte).
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { $, esc, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RIT_ANNEE, RIT_CALCULS, RIT_PROBLEMES } from "./progression-banque.js";
import {
  egTrou,
  nombreALaFrancaise,
  representationsConseillees,
  ritNiveau,
  ritPalier,
} from "./rituels-multi-niveaux.js";
import { alea, choix, ritPrefs, ritRegler } from "./rituels.js";

const RIT_MATHS = ["calcul", "pb", "fluence", "flash", "nombre", "fleur"];
/** L'ordre de reprise des objectifs selon leur bilan collectif : « à reprendre » d'abord, puis « à consolider », puis le reste. */
const RANG_DES_ETATS = { reprendre: 0, consolider: 1 };
/** La progression des rituels : période, objectifs enseignés, bilans collectifs, tables et aides, indépendants les uns des autres. */
const RitProgression = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  actif: null,
  initialise: false,
  /* La période n'est plus choisie à l'écran : elle suit le calendrier (période scolaire en cours) et sert de conseil
     (objectifs conseillés, nombres proposés). Elle reste réglable par programme (séances enregistrées, tests) : periodeFixe. */
  periodeCalendrier() {
    try {
      const vacances = (Store.get("cal").vacances || [])
          .filter(vacances => !/pont|été/i.test(vacances.nom))
          .sort((premiere, seconde) => (premiere.debut < seconde.debut ? -1 : 1)),
        j = texteDeLaDate(maintenant());
      return Math.max(1, Math.min(5, 1 + vacances.filter(vacance => vacance.debut <= j).length));
    } catch {
      return 1;
    }
  },
  /** La configuration de progression d'un niveau : mode, objectifs, tables, période (celle du calendrier si elle
   *  n'est pas fixée). */
  config(n = ritNiveau()) {
    const reglages = ritPrefs().progression?.[n] || {};
    return {
      mode: "entrainer",
      objectifs: {},
      enseignes: {},
      bilans: {},
      tables: [2, 5, 10],
      ...reglages,
      periode: reglages.periodeFixe ? Math.max(1, Math.min(5, +reglages.periode || 1)) : this.periodeCalendrier(),
    };
  },
  /** Modifie la configuration de progression du niveau (la fonction reçoit la configuration) et l'enregistre. */
  modifier(modification) {
    const n = ritNiveau();
    ritRegler(prefs => {
      prefs.progression = { ...(prefs.progression || {}) };
      const config = structuredClone(this.config(n)),
        periodeAvant = config.periode;
      modification(config);
      if (config.periode !== periodeAvant) config.periodeFixe = true;
      if (!config.periodeFixe) delete config.periode;
      prefs.progression[n] = config;
    });
  },
  /* limite des nombres (calcul mental, fluence, problèmes) : vide = conseil de la période */
  limite() {
    const limite = +this.config().limite;
    return Number.isFinite(limite) && limite >= 5 ? Math.floor(limite) : null;
  },
  /** Les nombres écrits dans un texte (pour vérifier qu'ils respectent la limite). */
  nombresDe(x) {
    return (
      String(x ?? "")
        .replace(/<[^>]*>/g, " ")
        .replace(/(\d)\s(?=\d{3}\b)/g, "$1")
        .match(/\d+(?:[.,]\d+)?/g)
        ?.map(texte => +texte.replace(",", ".")) || []
    );
  },
  respecte(...textes) {
    const limite = this.limiteActive;
    return !limite || textes.every(texte => this.nombresDe(texte).every(nombre => nombre <= limite));
  },
  annee() {
    return RIT_ANNEE[ritNiveau()] || RIT_ANNEE.CP;
  },
  periode() {
    return this.config().periode;
  },
  ids(domaine) {
    return [...new Set(this.annee()[domaine].flat())];
  },
  catalogue(domaine) {
    return domaine === "calcul" ? RIT_CALCULS : RIT_PROBLEMES;
  },
  /* un seul objectif choisi par domaine (plus d'objectif différent selon la période) ; ancien choix par période en repli */
  objectif(domaine) {
    const config = this.config(),
      ids = this.ids(domaine),
      id = config.choix?.[domaine] ?? config.objectifsParPeriode?.[config.periode]?.[domaine];
    return ids.includes(id) ? id : this.annee()[domaine][config.periode - 1][0];
  },
  /** Le contexte de la période : niveau, nombres maximum, tables, aide. */
  contexte() {
    const config = this.config(),
      annee = this.annee(),
      limite = this.limiteActive,
      max = limite || annee.n[config.periode - 1];
    return {
      niveau: ritNiveau(),
      periode: config.periode,
      max,
      pbMax: limite || annee.pb[config.periode - 1],
      limite,
      tables: config.tables?.length ? config.tables : [2],
      aide: ritPalier() === "etaye",
    };
  },
  /* génère sous la limite choisie : plusieurs essais, puis le dernier tirage */
  sousLimite(generation) {
    const avant = this.limiteActive;
    this.limiteActive = this.limite();
    try {
      return generation();
    } finally {
      this.limiteActive = avant;
    }
  },
  /** La part de la clé de scope() qui vient du choix de l'enseignant : l'objectif du calcul ou des problèmes, ou la tâche de
   *  fluence (avec l'objectif du calcul pour les procédures) ; rien pour les autres rituels. */
  choixDeLaPortee(id, config) {
    if (id === "calcul") return this.objectif("calcul");
    if (id === "pb") return this.objectif("problemes");
    if (id !== "fluence") return "";
    return (config.fluTache || "addition") + (config.fluTache === "procedure" ? "|" + this.objectif("calcul") : "");
  },
  /** La clé qui change quand la progression d'un rituel change (pour renouveler la série gardée). */
  scope(id) {
    const config = this.config(),
      pratique = ["calcul", "pb"].includes(id),
      choix = this.choixDeLaPortee(id, config);
    return RIT_MATHS.includes(id)
      ? [
          config.periode + (["calcul", "pb", "fluence"].includes(id) && this.limite() ? "≤" + this.limite() : ""),
          pratique ? config.mode : "",
          choix,
          ["calcul", "fluence"].includes(id) ? config.tables.join(",") : "",
          pratique && config.mode === "revoir"
            ? Object.keys(config.enseignes)
                .filter(cle => config.enseignes[cle])
                .sort()
                .join(",")
            : "",
        ].join("|")
      : "";
  },
  enseignements(domaine) {
    const config = this.config();
    return this.ids(domaine).filter(id => config.enseignes[domaine + ":" + id]);
  },
  /** Les objectifs candidats pour un domaine : celui de la période, ou ceux à revoir (les plus fragiles d'abord). */
  candidats(domaine) {
    const config = this.config();
    if (config.mode !== "revoir") return [this.objectif(domaine)];
    return this.enseignements(domaine)
      .sort((idA, idB) => {
        const x = config.bilans[domaine + ":" + idA],
          y = config.bilans[domaine + ":" + idB],
          rang = bilan => RANG_DES_ETATS[bilan?.etat] ?? 2;
        return rang(x) - rang(y) || String(x?.date || "").localeCompare(y?.date || "");
      })
      .slice(0, 3);
  },
  /** Garde les réglages du rituel pour cette période de ce niveau. */
  sauvegarder() {
    if (!this.actif) return;
    ritRegler(prefs => {
      prefs.progressionReglages = {
        ...(prefs.progressionReglages || {}),
        [this.actif]: {
          flash: structuredClone(prefs.flash),
          sourceDuNombre: prefs.sourceDuNombre,
          nombreChoisi: prefs.nombreChoisi,
          sourceDeLaFleur: prefs.sourceDeLaFleur,
          nombreChoisiPourLaFleur: prefs.nombreChoisiPourLaFleur,
          verifier: prefs.verifier,
        },
      };
    });
  },
  /** Applique les réglages gardés pour la période et le niveau actuels (en gardant ceux d'avant). */
  appliquer() {
    // les réglages sont gardés par couple « niveau | période »
    const cle = ritNiveau() + "|" + this.periode();
    if (this.actif === cle) return;
    // au premier passage, si une progression est déjà en place, on la garde telle quelle sans toucher aux réglages
    if (!this.initialise) {
      this.initialise = true;
      const prefs = ritPrefs();
      if (prefs.progressionActive === cle || prefs.progression?.[ritNiveau()]) {
        this.actif = cle;
        ritRegler(x => (x.progressionActive = cle));
        return;
      }
    }
    // garder les réglages de la période quittée avant d'appliquer ceux de la nouvelle
    this.sauvegarder();
    this.actif = cle;
    const contexte = this.contexte(),
      memorise = ritPrefs().progressionReglages?.[cle];
    ritRegler(prefs => {
      prefs.progressionActive = cle;
      // les réglages d'avant la progression ne sont gardés qu'une seule fois
      if (!prefs.progressionAvant)
        prefs.progressionAvant = {
          niveau: ritNiveau(),
          flash: structuredClone(prefs.flash),
          sourceDuNombre: prefs.sourceDuNombre,
          nombreChoisi: prefs.nombreChoisi,
          sourceDeLaFleur: prefs.sourceDeLaFleur,
          nombreChoisiPourLaFleur: prefs.nombreChoisiPourLaFleur,
        };
      // des réglages déjà gardés pour cette période sont remis ; sinon on part de nombres jusqu'au maximum conseillé, avec des représentations adaptées à leur taille
      if (memorise) {
        Object.assign(prefs, memorise);
        prefs.flash = { ...prefs.flash, ...memorise.flash };
      } else {
        prefs.flash = {
          ...prefs.flash,
          min: 0,
          max: contexte.max,
          representations: representationsConseillees(contexte.max),
        };
        prefs.sourceDuNombre = "auto";
        prefs.sourceDeLaFleur = "auto";
        prefs.nombreChoisi = "";
        prefs.nombreChoisiPourLaFleur = "";
        prefs.verifier = ["GS", "CP"].includes(contexte.niveau);
      }
    });
    // les tirages en cours sont oubliés : ils seront refaits avec les nouveaux réglages
    Rituels.oublierTirage("nombre");
    Rituels.oublierTirage("probleme");
    Rituels.oublierTirage("phaseDuProbleme");
  },
  /** Change la période de la progression et la fixe. */
  periodeChanger(periode) {
    this.sauvegarder();
    this.modifier(config => (config.periode = +periode));
    this.actif = null;
    this.appliquer();
    Rituels.rendre();
  },
  /** La liste déroulante des objectifs d'un domaine. */
  selectObjectif(domaine) {
    const config = this.config(),
      cat = this.catalogue(domaine),
      id = this.objectif(domaine);
    return html`<label>Objectif <select id="rpObjectif">${this.annee()[domaine].map(
      (ids, indice) =>
        html`<optgroup label="Conseillés en période ${indice + 1}${indice + 1 === config.periode ? " · période en cours" : ""}">${ids.map(idPropose => html`<option value="${idPropose}"${idPropose === id ? html` selected` : ""}>${cat[idPropose].nom}</option>`)}</optgroup>`
    )}</select></label>`;
  },
  /** Branche la liste des objectifs : un choix change l'objectif et redessine. */
  brancherObjectif(domaine) {
    $("#rpObjectif")?.addEventListener("change", evenement => {
      this.modifier(config => {
        config.choix = { ...(config.choix || {}), [domaine]: evenement.target.value };
      });
      Rituels.rendre();
    });
  },
  /** Les contrôles de la progression : limite des nombres et mode d'entraînement. */
  controles() {
    if (!RIT_MATHS.includes(ritPrefs().onglet)) return;
    const zone = $("#ritOpts"),
      config = this.config();
    if (!zone) return;
    // la limite des nombres ne concerne que le calcul et les problèmes ; le conseil de la période sert de repère
    const lim = ["calcul", "pb"].includes(ritPrefs().onglet),
      annee = this.annee(),
      conseil = ritPrefs().onglet === "pb" ? annee.pb[config.periode - 1] : annee.n[config.periode - 1];
    // le champ « Nombres jusqu'à » et le choix « Pratique » (absent en fluence)
    zone.insertAdjacentHTML(
      "afterbegin",
      html`${lim ? html`<label title="Les calculs et les problèmes restent sous ce nombre. Vide : conseil de la période en cours (${conseil}).">Nombres jusqu'à <input type="number" id="rpLimite" min="5" max="1000000" step="1" inputmode="numeric" value="${this.limite() ?? ""}" placeholder="${conseil}" style="width:6.5rem"></label>` : ""}
      ${
        ["calcul", "pb"].includes(ritPrefs().onglet) &&
        !(ritPrefs().onglet === "calcul" && config.calcFormat === "fluence")
          ? html`<label>Pratique <select id="rpMode">${[
              ["apprendre", "Apprendre"],
              ["entrainer", "S'entraîner"],
              ["revoir", "Revoir"],
            ].map(
              ([valeur, libelle]) =>
                html`<option value="${valeur}"${config.mode === valeur ? html` selected` : ""}>${libelle}</option>`
            )}</select></label>`
          : ""
      }`
    );
    const champLimite = $("#rpLimite");
    if (champLimite) {
      champLimite.addEventListener("keydown", evenement => evenement.stopPropagation());
      // une limite valide (5 ou plus) est gardée, sinon on la retire et le conseil de la période s'applique ; les séries sont oubliées pour être refaites
      champLimite.addEventListener("change", () => {
        const saisie = Math.floor(+champLimite.value);
        this.modifier(x => {
          if (Number.isFinite(saisie) && saisie >= 5) x.limite = saisie;
          else delete x.limite;
        });
        RitMemo.oublier("calcul");
        RitMemo.oublier("fluence");
        RitMemo.oublier("pb");
        Rituels.oublierTirage("probleme");
        Rituels.rendre();
      });
    }
    $("#rpMode")?.addEventListener("change", evenement => {
      this.modifier(config => (config.mode = evenement.target.value));
      Rituels.rendre();
    });
  },
  /** Dessine la fiche de progression d'un domaine : objectifs, enseignés, tables, bilans. */
  fiche(domaine) {
    const zone = $("#ritZone"),
      cat = this.catalogue(domaine),
      id = this.objectif(domaine),
      config = this.config(),
      objectif = cat[id],
      key = domaine + ":" + id;
    if (!zone) return;
    // la fiche reste ouverte ou fermée comme avant le redessin
    const ouvert = !!zone.querySelector(".rpFiche[open]");
    zone.querySelectorAll(".rpFiche,.rpBilan").forEach(element => element.remove());
    zone.classList.add("progressif");
    // en « Revoir », le bilan porte sur tous les objectifs de la reprise, sinon sur l'objectif courant ; l'état n'est montré que s'il est le même pour tous
    const types = this.ids(domaine),
      bilanIds = config.mode === "revoir" ? this.candidats(domaine) : [id],
      etat = etatCommun(config.bilans, domaine, bilanIds);
    // la fiche pédagogique repliable, puis la ligne du bilan collectif
    zone.insertAdjacentHTML(
      "beforeend",
      html`<details class="rpFiche"${ouvert ? html` open` : ""}><summary>Progression · ${ritNiveau()} · conseils de la période ${config.periode} · fiche pédagogique</summary>
      <p>Repères proposés à ajuster aux apprentissages de la classe. La période en cours (d'après le calendrier) n'est qu'un conseil et ne valide aucun acquis : tous les objectifs restent sélectionnables. « Nombres jusqu'à » limite les nombres pour s'adapter au groupe.</p>
      <p><b>Prérequis :</b> ${objectif.pre} <b>Relance :</b> ${objectif.conseil || (domaine === "calcul" ? "Faire expliquer un calcul choisi, puis vérifier par une autre démarche." : "Faire reformuler la relation entre les quantités avant de choisir un calcul.")}</p>
      <p><b>Point de vigilance :</b> ${domaine === "calcul" ? "Distinguer fait non mémorisé, erreur de numération et procédure encore fragile." : "Distinguer compréhension de l'histoire, relation construite, calcul et interprétation du résultat."}</p>
      <p>« Revoir » propose jusqu'à trois objectifs déjà enseignés, en donnant priorité à ceux à reprendre puis aux bilans les plus anciens. Le bilan collectif porte sur les objectifs de la reprise.</p>
      ${ritPrefs().progressionAvant?.niveau === ritNiveau() ? html`<p class="small">Réglage Flash avant cet essai : de ${ritPrefs().progressionAvant.flash.min} à ${ritPrefs().progressionAvant.flash.max}. Le réglage actuel reste modifiable dans Flash Maths.</p>` : ""}
      ${Object.entries(RitMemo.verrous()).some(([cle, verrou]) => !cle.startsWith("[") && verrou.niveau === ritNiveau()) ? html`<button class="btn" id="rpAnciennes">Consulter les anciennes séries gardées</button>` : ""}
      <div class="rpEnseignes"><b>Objectifs déjà enseignés · utilisés dans « Revoir »</b>${types.map(type => html`<label class="caseACocher"><input type="checkbox" data-enseigne="${type}"${config.enseignes[domaine + ":" + type] ? html` checked` : ""}>${cat[type].nom}</label>`)}</div>
      ${domaine === "calcul" ? html`<fieldset class="rpTables"><legend>Tables déjà construites pour les révisions</legend>${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(table => html`<label class="caseACocher"><input type="checkbox" data-table="${table}"${config.tables.includes(table) ? html` checked` : ""}>${table}</label>`)}</fieldset>` : ""}
      </details><div class="rpBilan"><span title="${bilanIds.map(bilanId => cat[bilanId].nom).join(" · ")}">Bilan collectif · ${config.mode === "revoir" ? `${bilanIds.length} objectif(s) de cette reprise` : objectif.nom}</span>${[
        ["reprendre", "À reprendre"],
        ["consolider", "À consolider"],
        ["aise", "À l'aise"],
      ].map(
        ([valeur, libelle]) =>
          html`<button class="btn mini${etat === valeur ? " on" : ""}" data-bilan="${valeur}"${bilanIds.length ? "" : html` disabled`}>${libelle}</button>`
      )}${config.bilans[key] ? html`<span class="small">${config.bilans[key].date}</span>` : ""}</div>`
    );
    this.brancherFiche(zone, domaine, bilanIds, config);
  },
  /* les cases « déjà enseigné », les tables, les boutons de bilan collectif et les anciennes séries de la fiche */
  brancherFiche(zone, domaine, bilanIds, config) {
    // une case « déjà enseigné » : en « Revoir », la liste des reprises change tout de suite
    zone.querySelectorAll("[data-enseigne]").forEach(
      caseObjectif =>
        (caseObjectif.onchange = () => {
          this.modifier(
            config => (config.enseignes[domaine + ":" + caseObjectif.dataset.enseigne] = caseObjectif.checked)
          );
          if (config.mode === "revoir") Rituels.rendre();
        })
    );
    // une table au moins doit rester cochée : la dernière est recochée d'office
    zone.querySelectorAll("[data-table]").forEach(
      caseTable =>
        (caseTable.onchange = () => {
          const tables = [...zone.querySelectorAll("[data-table]:checked")].map(
            caseCochee => +caseCochee.dataset.table
          );
          if (!tables.length) {
            caseTable.checked = true;
            return;
          }
          this.modifier(config => (config.tables = tables));
          Rituels.rendre();
        })
    );
    // un bilan s'applique à tous les objectifs de la reprise et les compte comme enseignés ; la série est tirée à nouveau
    zone.querySelectorAll("[data-bilan]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.modifier(config => {
            bilanIds.forEach(bilanId => {
              const k = domaine + ":" + bilanId;
              config.bilans[k] = {
                etat: bouton.dataset.bilan,
                date: texteDeLaDate(maintenant()),
                periode: config.periode,
              };
              config.enseignes[k] = true;
            });
          });
          RitMemo.oublier(domaine === "calcul" ? "calcul" : "pb");
          if (domaine === "problemes") Rituels.oublierTirage("probleme");
          Rituels.rendre();
        })
    );
    $("#rpAnciennes")?.addEventListener("click", () => this.anciennesSeries());
  },
  /* la fenêtre qui consulte les séries gardées avant la nouvelle progression (même niveau) */
  anciennesSeries() {
    const anciennes = Object.entries(RitMemo.verrous()).filter(
      ([cle, verrou]) => !cle.startsWith("[") && verrou.niveau === ritNiveau()
    );
    Dialogue.ouvrir(
      `<h3>Anciennes séries · ${ritNiveau()}</h3><p>Elles sont conservées ici. Elles ne remplacent pas les séries de la nouvelle progression.</p>${anciennes
        .map(([ancienne, verrou]) => {
          const serie = verrou.data,
            cartes = Array.isArray(serie) ? serie : serie.cartes || [];
          return `<details><summary>${esc(serie.nom || ancienne)}</summary>${cartes.length ? cartes.map(carte => `<p>${carte.question} · ${carte.reponse}</p>`).join("") : `<p>${esc(serie.n != null ? nombreALaFrancaise(serie.n) : (serie.mots || []).join(", "))}</p>`}</details>`;
        })
        .join("")}<div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>Fermer</button></div>`,
      (boite, fermer) => ($("[data-ok]", boite).onclick = () => fermer(true))
    );
  },
  /** Message affiché quand aucun objectif n'est coché (la fiche s'ouvre pour en choisir). */
  vide(domaine) {
    $("#ritZone").innerHTML =
      html`<div class="flVide">Choisis dans la fiche les objectifs déjà enseignés pour préparer leurs reprises.</div>`;
    this.fiche(domaine);
  },
};

/** L'état du bilan collectif quand il est le même pour tous les objectifs de la reprise, sinon null.
 *  @param {Record<string, {etat: string}>} bilans @param {string} domaine @param {string[]} bilanIds
 *  @returns {?string} */
function etatCommun(bilans, domaine, bilanIds) {
  const premier = bilans[domaine + ":" + bilanIds[0]]?.etat;
  const identique = bilanIds.every(bilanId => bilans[domaine + ":" + bilanId]?.etat === premier);
  return bilanIds.length && identique ? premier : null;
}

/** La carte de calcul prête à afficher : question (avec des jetons d'appui jusqu'à 20), réponse en gras, valeur.
 * @param {{question: string, reponse: *, trou?: boolean, explication?: string}} carte
 * @param {boolean} [appui=false] ajoute des jetons groupés par cinq
 * @returns {{question: string, reponse: string, explication: string, val: *}} */
function ritCarteCalcul(carte, appui = false) {
  const reponse = nombreALaFrancaise(carte.reponse),
    phraseReponse = carte.trou
      ? carte.question.replace("…", `<b>${reponse}</b>`)
      : `${carte.question} = <b>${reponse}</b>`;
  const trouve = carte.question.match(/^(\d+)\s*[+−]/),
    n = trouve ? +trouve[1] : null;
  const support =
    appui && n != null && n <= 20
      ? `<span class="rpJetons" aria-label="${n} jetons groupés par cinq">${Array.from({ length: n }, (_, i) => `<i${i % 5 === 0 && i ? ' class="groupe"' : ""}></i>`).join("") || "0"}</span>`
      : "";
  return {
    question: (carte.trou ? carte.question : `${carte.question} = …`) + support,
    reponse: phraseReponse,
    explication: esc(carte.explication),
    val: carte.reponse,
  };
}

/* Fluence : séries homogènes et repères rattachés à la tâche exacte. */
/** Le plus grand nombre des additions à trou : le maximum de la progression en GS et en CP jusqu'à la période 2, 20 sinon.
 *  @param {{niveau: string, periode: number, max: number}} contexte @returns {number} */
const limiteDesAdditions = contexte => {
  if (contexte.niveau === "GS") return contexte.max;
  return contexte.niveau === "CP" && contexte.periode <= 2 ? contexte.max : 20;
};
/** Une série de fluence : des égalités à trou d'une même tâche, sans doublon.
 * @param {string} tache "addition", "multiplication" ou "procedure"
 * @param {object} contexte contexte de la progression
 * @param {number} [n] nombre d'égalités
 * @returns {object[]}
 */
function ritSerieFluence(tache, contexte, n) {
  const nombreCartes = n || (ritPalier() === "etaye" ? 12 : 24),
    out = [],
    vus = new Set();
  let essais = 0;
  while (out.length < nombreCartes && essais++ < 400) {
    let x;
    if (tache === "addition") {
      const limite = limiteDesAdditions(contexte),
        nombre = alea(0, Math.min(10, limite)),
        autre = alea(0, Math.min(10, limite - nombre));
      x = egTrou(nombre, "+", autre, nombre + autre, alea(0, 2));
    } else if (tache === "multiplication") {
      const table = choix(contexte.tables),
        multiplicateur = alea(0, 10),
        position = multiplicateur === 0 ? 2 : alea(0, 2);
      x = egTrou(table, "×", multiplicateur, table * multiplicateur, position);
    } else break;
    if (vus.has(x.question)) continue;
    vus.add(x.question);
    out.push(x);
  }
  /* procédure travaillée : la même série complète que le calcul réfléchi (ritSerieCalculs) */
  if (tache === "procedure")
    return ritSerieCalculs([RitProgression.objectif("calcul")], contexte, nombreCartes).cartes.map(carte =>
      ritCarteCalcul(carte)
    );
  return ritCompleter(out, nombreCartes);
}

/* Nombre et fleur : même rituel, nombres et questions évoluant dans l'année. */

/* limite des nombres : générateurs de calcul, fluence et problèmes sous la limite choisie */
for (const defaut of Object.values(RIT_CALCULS)) {
  const generateur = defaut.generateur;
  /** Tire un exemple de cette procédure avec la limite du contexte. */
  defaut.generateur = function (contexte) {
    let x;
    for (let k = 0; k < 40; k++) {
      x = generateur.call(this, contexte);
      if (RitProgression.respecte(x.question, x.reponse)) return x;
    }
    return x;
  };
}

/* ---------- Série toujours complète. Trois règles, pour tous les niveaux :
   1. on tire d'abord des calculs différents avec les nombres demandés (« Nombres jusqu'à », sinon le conseil de la période) ;
   2. s'il y en a moins de 6 (ou moins que le nombre demandé), les nombres s'élargissent par seuils, sans dépasser la fin
      d'année du niveau, jusqu'à en avoir assez ; un objectif dont les nombres ne dépendent pas de la limite (compléter à
      100, multiplier par 25…) garde les siens ;
   3. quand l'objectif n'a pas assez de calculs différents (compléter à 5 : six calculs possibles), la série est complétée
      par des reprises, jamais deux fois de suite le même calcul.
   La série dit jusqu'où vont ses nombres (jusqua) et la limite demandée (limite) : l'écran prévient quand elle est dépassée. */
const RIT_SEUILS = [10, 20, 30, 50, 70, 100, 200, 300, 500, 700, 1000, 2000, 5000, 10000, 100000, 1000000];
/** Mélange une liste (copie mélangée au hasard). */
const ritMelanger = liste => {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = alea(0, i);
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
};
/* complète une série trop courte par des reprises de ses propres éléments (jamais deux fois de suite le même) */
function ritCompleter(serie, nombreCartes) {
  const base = [...serie],
    out = base.slice(0, nombreCartes);
  while (out.length < nombreCartes && base.length) {
    const tour = ritMelanger(base);
    if (tour.length > 1 && tour[0].question === out.at(-1)?.question) [tour[0], tour[1]] = [tour[1], tour[0]];
    for (const x of tour) {
      if (out.length >= nombreCartes) break;
      out.push({ ...x });
    }
  }
  return out;
}
/** Une série de calculs pour des objectifs, dans les nombres de la période.
 * @param {string[]} ids objectifs de calcul
 * @param {object} contexte contexte de la progression
 * @param {number} nombreCartes nombre de cartes
 * @returns {{cartes: object[], exemple: *, jusqua: number, limite: *}} la série, son exemple et la limite des nombres
 */
function ritSerieCalculs(ids, contexte, nombreCartes) {
  const progression = RitProgression,
    lim = progression.limiteActive,
    fin = Math.max(contexte.max, (RIT_ANNEE[contexte.niveau] || RIT_ANNEE.CP).n[4]),
    besoin = Math.min(nombreCartes, 6);
  /* les calculs différents obtenus avec des nombres jusqu'à m ; strict : seulement ceux qui respectent m */
  const tirer = (limite, strict) => {
    const contexteTirage = { ...contexte, max: limite, limite: lim ? limite : contexte.limite },
      pool = new Map();
    progression.limiteActive = lim ? limite : null;
    for (let k = 0; k < 30 * nombreCartes && pool.size < nombreCartes; k++) {
      const id = choix(ids),
        x = RIT_CALCULS[id].generateur(contexteTirage);
      if (pool.has(x.question) || (strict && lim && !progression.respecte(x.question, x.reponse))) continue;
      pool.set(x.question, { ...x, objectif: id });
    }
    return { contexte: contexteTirage, pool: [...pool.values()] };
  };
  try {
    let tirage = null;
    for (const seuil of [contexte.max, ...RIT_SEUILS.filter(valeur => valeur > contexte.max && valeur <= fin)]) {
      const essai = tirer(seuil, true);
      if (!tirage || essai.pool.length > tirage.pool.length) tirage = essai;
      if (tirage.pool.length >= besoin) break;
    }
    if (!tirage.pool.length) tirage = tirer(contexte.max, false);
    progression.limiteActive = lim ? tirage.contexte.max : null;
    const cartes = ritCompleter(ritMelanger(tirage.pool), nombreCartes),
      exemple = RIT_CALCULS[
        ids.includes(progression.objectif("calcul")) ? progression.objectif("calcul") : ids[0]
      ].generateur(tirage.contexte);
    const jusqua = Math.max(
      0,
      ...cartes.flatMap(carte => [
        ...progression.nombresDe(carte.question),
        ...progression.nombresDe(String(carte.reponse)),
      ])
    );
    return { cartes, exemple: exemple, jusqua, limite: lim || null };
  } finally {
    progression.limiteActive = lim;
  }
}

/* le cours double change de niveau (journee/cours-double.js) : la progression du niveau quitté est enregistrée */
Crochets.sur("profils:quitte", () => {
  RitProgression.sauvegarder();
  RitProgression.retablir({ actif: null });
});

export { RitProgression, ritCarteCalcul, ritSerieFluence, ritSerieCalculs };
