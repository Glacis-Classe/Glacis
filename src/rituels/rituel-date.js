/* Date du jour (rituel) : hier, aujourd'hui, demain, jours d'école, rang dans le mois, saison, siècle, date en anglais… ; des
   cartes de questions selon le niveau et le palier.
   Couche : fonctions (rituels/).
   Données : rien d'écrit ; lit le calendrier de la classe (vacances, jours d'école) et la date du jour.
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js, un fichier par rituel ; la série et les cartes viennent du socle.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */

import { ajouterJours, Calendrier } from "../calendrier/calendrier.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { JOURS, maintenant, MOIS } from "../coeur/temps.js";
import { RitCartes } from "./cartes-des-rituels.js";
import { ritNiveau, selonPalier } from "./rituels-multi-niveaux.js";
import { RitSerie } from "./serie-de-cartes.js";

/* ---------- DATE DU JOUR ---------- */
/** Un nombre en chiffres romains. @param {number} n @returns {string} */
const ROMAIN = n =>
  /** @type {[number, string][]} */ ([
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ]).reduce((romain, [valeur, lettres]) => {
    while (n >= valeur) {
      romain += lettres;
      n -= valeur;
    }
    return romain;
  }, "");
/** La saison du jour, avec son article : `jourDeLAnnee` vaut mois × 100 + jour (le 21 décembre : 1221).
 *  @param {number} jourDeLAnnee @returns {string} */
const nomDeLaSaison = jourDeLAnnee => {
  if (jourDeLAnnee >= 1221 || jourDeLAnnee < 320) return "l'hiver";
  if (jourDeLAnnee < 621) return "le printemps";
  return jourDeLAnnee < 922 ? "l'été" : "l'automne";
};
/** Le numéro du jour dans le mois, tel qu'on le dit (« 1er », « 2 »…). @param {Date} date @returns {string|number} */
const numeroDuJour = date => (date.getDate() === 1 ? "1er" : date.getDate());
/** Un rang écrit avec sa terminaison en exposant (« 1er », « 2e »). @param {number} rang @returns {string} */
const ordinal = rang => `${rang}<sup>${rang === 1 ? "er" : "e"}</sup>`;
/** Le rang d'un jour dans son année (1 pour le 1er janvier). On compte de minuit à minuit, en temps universel : ni l'heure
 *  du moment ni l'heure d'été ne décalent le rang. @param {Date} date @returns {number} */
const rangDansLAnnee = date =>
  (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) / 864e5 + 1;
/** Les cartes de la date du jour : chaque question reçoit la date et rend [question, réponse] (rien s'il n'y a pas de réponse).
 *  @type {Record<string, (date: Date) => ?[string, string]>} */
const DATE_CARTES = {
  hier: date => ["Hier, c'était…", JOURS[ajouterJours(date, -1).getDay()]],
  auj: date => [
    "Aujourd'hui, nous sommes…",
    `${JOURS[date.getDay()]} ${numeroDuJour(date)} ${MOIS[date.getMonth()]} ${date.getFullYear()}`,
  ],
  dem: date => ["Demain, ce sera…", JOURS[ajouterJours(date, 1).getDay()]],
  rang: date => {
    const rang = Calendrier.rang(date);
    return rang ? ["Quel jour d'école ?", `le ${ordinal(rang)} jour d'école`] : null;
  },
  /** La saison (hiver, printemps, été, automne) de la date. */
  saison: date => {
    const numeroMois = date.getMonth() + 1,
      j = date.getDate(),
      x = numeroMois * 100 + j;
    return ["Quelle saison ?", nomDeLaSaison(x)];
  },
  chiffres: date => [
    "La date en chiffres",
    `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`,
  ],
  mois: date => ["Le numéro du mois", `${date.getMonth() + 1} (${MOIS[date.getMonth()]})`],
  /** Le temps qu'il reste avant les prochaines vacances (ou depuis les dernières). */
  vac: date => {
    const vacances = Calendrier.avantVacances(date);
    return vacances
      ? [
          "Combien de jours d'école avant les vacances ?",
          vacances.n ? `${vacances.n} jour${vacances.n > 1 ? "s" : ""} d'école` : "Ce sont les vacances !",
        ]
      : null;
  },
  semaine: date => [
    "Dans une semaine, quelle date ?",
    (x => `${JOURS[x.getDay()]} ${numeroDuJour(x)} ${MOIS[x.getMonth()]}`)(ajouterJours(date, 7)),
  ],
  siecle: date => ["Quel siècle ?", `le ${Math.floor((date.getFullYear() - 1) / 100) + 1}<sup>e</sup> siècle`],
  jourAn: date => ["Quel est le rang de ce jour dans l'année ?", `le ${ordinal(rangDansLAnnee(date))} jour`],
  romain: date => [
    "Le siècle en chiffres romains",
    `${ROMAIN(Math.floor((date.getFullYear() - 1) / 100) + 1)}<sup>e</sup> siècle`,
  ],
  /** La date écrite en anglais (jour, mois, année). */
  anglais: date => {
    const texteAnglais = date.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return ["La date en anglais", texteAnglais];
  },
  cent: date => ["Il y a cent ans, c'était l'année…", String(date.getFullYear() - 100)],
  trente: date => [
    "Dans 30 jours, quelle date ?",
    (x => `${numeroDuJour(x)} ${MOIS[x.getMonth()]} ${x.getFullYear()}`)(ajouterJours(date, 30)),
  ],
};
/** Les questions de date proposées à chaque niveau. @type {Record<string, string[]>} */
const DATE_NIV = {
  GS: ["hier", "auj", "dem", "saison"],
  CP: ["hier", "auj", "dem", "rang", "saison"],
  CE1: ["hier", "auj", "dem", "chiffres", "mois", "vac"],
  CE2: ["auj", "chiffres", "vac", "semaine", "siecle", "jourAn"],
  CM1: ["auj", "chiffres", "siecle", "romain", "anglais", "jourAn"],
  CM2: ["auj", "romain", "anglais", "jourAn", "cent", "trente"],
};
/** Date du jour : ses questions s'ouvrent depuis la date, en haut de l'écran (ActivitesDate, rituels/organisation.js) ;
   socle commun des rituels en cartes (RitSerie) : questions choisies par niveau, couleur et numéro, plan à plastifier.
   (RitDate.rendre, l'ancien onglet, n'est plus affiché : RITUELS ne contient plus « date ».) */
/** Les cases à remplir de chaque question du plan. @type {Record<string, string[]>} */
const DATE_CASES = {
  auj: ["jour", "date", "mois", "année"],
  chiffres: ["jour", "mois", "année"],
  mois: ["numéro", "mois"],
};
/** Ce que chaque case du plan contient, pour le corrigé. @type {Record<string, (date: Date) => Array<string|number>>} */
const DATE_REP_CASES = {
  /** La date du jour en entier : jour de la semaine, numéro, mois, année. */
  auj: date => [JOURS[date.getDay()], numeroDuJour(date), MOIS[date.getMonth()], date.getFullYear()],
  /** La date du jour en chiffres : jour, mois, année. */
  chiffres: date => [
    String(date.getDate()).padStart(2, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    date.getFullYear(),
  ],
  mois: date => [date.getMonth() + 1, MOIS[date.getMonth()]],
};
/** Le rituel de la date du jour : questions selon le niveau et le palier, choix, plan à plastifier et corrigé. */
const RitDate = {
  /** Les questions d'un niveau : celles choisies, sinon celles du niveau. @param {string} [niveau] */
  questions(niveau = ritNiveau()) {
    return RitSerie.questions("date", niveau, DATE_NIV[niveau] || DATE_NIV.CP, Object.keys(DATE_CARTES));
  },
  /** Le texte court d'une question de date (pour la liste des questions à choisir). @param {string} k */
  libelle(k) {
    return (
      DATE_CARTES[k](new Date(2026, 10, 9))?.[0] ||
      /** @type {Record<string, string>} */ ({
        rang: "Quel jour d'école ?",
        vac: "Combien de jours d'école avant les vacances ?",
      })[k] ||
      k
    );
  },
  /** Dessine le rituel « Date du jour » : la date du jour et une carte par question. */
  rendre() {
    const date = maintenant();
    elementExige("#optionsDuRituel").innerHTML =
      html`<span class="small">Une question à la fois : les élèves répondent (oral ou ardoise), puis on révèle. Les jours d'école viennent du calendrier.</span>`;
    const cartes = selonPalier(DATE_NIV, 3)
      .map(cle => DATE_CARTES[cle](date))
      .filter(/** @type {(carte: ?[string, string]) => carte is [string, string]} */ (/** @type {unknown} */ (Boolean)))
      .map(([question, reponse]) => ({ question: question, reponse: reponse }));
    RitCartes.monter($("#zoneDuRituel"), {
      tete: html`<div class="rituelDateJour">${JOURS[date.getDay()]} ${numeroDuJour(date)} ${MOIS[date.getMonth()]} ${date.getFullYear()}</div>`,
      cartes,
      colonnes: cartes.length > 4 ? 3 : 2,
      taillePolice: 2,
    });
  },
  /** Ouvre le choix des questions de date pour un niveau. @param {string} [niveau] */
  choisir(niveau = ritNiveau()) {
    const tri = [...new Set([...(DATE_NIV[niveau] || []), ...Object.keys(DATE_CARTES)])];
    return RitSerie.choisirQuestions("date", niveau, {
      titre: "Date du jour",
      listeQuestions: tri.map(cle => [cle, this.libelle(cle)]),
      actives: this.questions(niveau),
      parDefaut: DATE_NIV[niveau] || [],
      hors: "autre niveau",
      apres: () => {},
    });
  },
  /** Imprime le plan à plastifier des questions de date pour un niveau. @param {string} [niveau] */
  plan(niveau = ritNiveau()) {
    return RitSerie.plan({
      titre: "Date du jour",
      encadres: this.questions(niveau).map(question => ({
        question: esc(this.libelle(question)),
        cases: DATE_CASES[question],
        large: question === "auj",
      })),
      niveau,
    });
  },
  /** Le corrigé du plan, dans la zone donnée (fenêtre de la date).
   *  @param {HTMLElement} zone @param {string} [niveau] @param {() => void} [retour] ce qu'il faut faire en quittant le corrigé */
  corrige(zone, niveau = ritNiveau(), retour) {
    const date = maintenant();
    RitSerie.corrige(
      {
        titre: "Date du jour",
        encadres: this.questions(niveau).map(question => {
          const x = DATE_CARTES[question](date);
          return {
            question: esc(this.libelle(question)),
            cases: DATE_CASES[question],
            large: question === "auj",
            reponses: DATE_REP_CASES[question]?.(date),
            reponse: x ? x[1] : "—",
          };
        }),
      },
      zone,
      retour
    );
  },
};

export { DATE_CARTES, DATE_CASES, RitDate };
