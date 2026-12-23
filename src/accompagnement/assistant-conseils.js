/* L'assistant, ce qu'il lit et conseille : le contexte du moment (contexte : appel, bilan, préparation, documents joints),
   la sonde de la journée (sonde : ce qui se passe, lu par les actions du registre et par le test « assistant_sonde »), les
   conseils du jour (conseils) et le point du jour (dessinerPoint). Partie de l'objet Assistant (declarerPartie).
   Couche : haut (accompagnement/). Emploie assistant.js (Assistant.declarerPartie), assistant-tutoriels.js (l'écran
     affiché), le registre des actions (coeur/actions.js), la journée, les élèves, le calendrier, Préparer (Apres), les
     rappels, la visualisation des pièces jointes et le socle.
   Données : lit le dossier de la classe (emploi du temps, jours préparés, appel, cantine, rappels) et ouvre les pièces
     jointes pour vérifier qu'elles existent ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorti de assistant.js (plus de 1 000 lignes) ; le volet, ses gestes et le journal des
     actions restent dans assistant.js, qui appelle ces membres par this (aucun import en retour). */

import {
  enPluriel,
  gestesDuPointHtml,
  heureDuPoint,
  ligneDuMoment,
  texteDeLaCantine,
  texteDeLAppel,
  texteDeLaSemaine,
  texteDesDocumentsJoints,
} from "./assistant-conseils-textes.js";
import { AideAssistant } from "./assistant-tutoriels.js";
import { Assistant } from "./assistant.js";
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { svg } from "../coeur/icones.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { appelDe } from "../eleves/appel.js";
import { coursDouble, demiCourante, inscritsAuj, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Rappels } from "../entete/rappels.js";
import { entreeBilan, etatJournee } from "../journee/deroule.js";
import {
  creneaux,
  periodesDu,
  planComplet,
  planDuJour,
  prochainJourDeClasse,
  semaineAB,
} from "../journee/edt-modele.js";
import { sondeEmploiDuTemps } from "../journee/rendu.js";
import { Visu } from "../journee/visualisation.js";
import { Apres } from "../preparer/apres-classe.js";

/** @typedef {import("./assistant.js").ConseilDeAssistant} ConseilDeAssistant */
/** @typedef {import("../coeur/actions.js").PropositionPrete} PropositionPrete */
/** @typedef {import("../eleves/eleves-et-appel.js").AppelDuJour} AppelDuJour */
/** Une activité de l'emploi du temps d'un jour. @typedef {import("../journee/edt-modele.js").CreneauDuPlan} CreneauDuJour */
/** Les pièces jointes d'un jour, comptées. @typedef {{absents: number, inaccessibles: number, total: number}} ResumeDesDocuments */
/** Les pièces jointes vérifiées : le dossier et la clé du calcul, puis un résumé par date. @typedef {{dir: ?DossierDeLaClasse, cle: string,
 *  jours: Record<string, ResumeDesDocuments>}} DocumentsVerifies */
/** Une activité telle que la sonde de l'emploi du temps (journee/rendu.js) la dit.
 *  @typedef {{titre: string, matiere?: ?string, type: string, niveau: ?string, lieu: ?string, intervenant: ?string,
 *    debut: string, fin: string, periode?: ?string}} ActiviteSondee */
/** Ce que la sonde de l'emploi du temps ajoute pendant la classe : l'activité en cours, la suivante, le temps qui reste,
 *  l'avance ou le retard. @typedef {{activite: ActiviteSondee, ensuite: ?ActiviteSondee, commencee: boolean, reste: number,
 *    force?: boolean, avance: number, retard: number}} SondeEnClasse */
/** La sonde de l'emploi du temps : le moment de la journée, la semaine et les périodes ; pendant la classe, le reste.
 *  @typedef {{type: string, jour: string, niveaux: string[], semaine: ?string, periodes: (string | undefined)[]}
 *    & Partial<SondeEnClasse>} SondeDeLEmploiDuTemps */
/** Ce que la sonde sait du jour visé (nombres et lieux, jamais un prénom). @typedef {{date: string, aujourdhui: boolean, activites: number,
 *  debut: number | null, fin: number | null, semaine: ?string, periodes: string[],
 *  ailleurs: Array<{titre?: string, debut: string, lieu: string | null, intervenant: string | null}>}} JourDeLaSonde */
/** Une demi-journée d'appel vue par la sonde : validée ou non, et le nombre d'absents. @typedef {{valide: boolean, absents: number}} DemiSondee */
/** La cantine du jour vue par la sonde : validée ou non, et le nombre de repas (rien si elle n'est pas faite).
 *  @typedef {{valide: boolean, repas: number | null}} CantineSondee */
/** L'état de la journée vu par la sonde : l'appel et la cantine en nombres. @typedef {{inscrits: number, demi: NomDeDemi,
 *  appel: {matin: DemiSondee, apm: ?DemiSondee}, cantine: ?CantineSondee}} EtatDeLaSonde */
/** @typedef {import("../eleves/eleves-et-appel.js").NomDeDemi} NomDeDemi */
/** La sonde : ce que l'assistant sait de la situation. @typedef {{date: string, ecran: import("./assistant-tutoriels.js").EcranDeAssistant,
 *  remp: boolean, dossier: boolean, edt: SondeDeLEmploiDuTemps,
 *  classe: {niveaux: string[], coursDouble: boolean, ecole: boolean}, moment: string, jour: JourDeLaSonde, rappels: number,
 *  etat?: EtatDeLaSonde}} SondeDeAssistant */
/** Ce que les conseils lisent : l'heure, la sonde, puis ce que chaque étape ajoute (appel, bilan, documents, actions proposées).
 *  @typedef {{instant: Date, remp: boolean, dossier: boolean, conseils: never[], sonde: SondeDeAssistant,
 *  actions?: PropositionPrete[], rappels?: number, commence?: boolean, termine?: boolean, demi: NomDeDemi, appel?: boolean,
 *  bilanDate: ?Date, reprises?: number, bilan?: number, bilanPret?: boolean, edtExcel?: boolean, prochain?: Date | null,
 *  prepare?: boolean, sansContenu: number, documents?: DocumentsVerifies}} ContexteConseils */
/** Ajoute un conseil à la liste. @typedef {(regle: string, priorite: number, titre: string, raison: string, bouton: string,
 *  action: string, date?: Date) => number} NoterUnConseil */
/** Les membres que cette partie ajoute à l'Assistant : le contexte, les conseils, la sonde et le point du jour.
 *  @typedef {{contexte: (verifier?: boolean) => Promise<ContexteConseils>,
 *    contexteBilan: (contexte: ContexteConseils, instant: Date) => Promise<void>,
 *    verifierDocuments: (contexte: ContexteConseils, instant: Date, acts: CreneauDuJour[], verifier?: boolean) => Promise<void>,
 *    conseils: (contexte: ContexteConseils) => ConseilDeAssistant[],
 *    conseilsRegistre: (contexte: ContexteConseils, liste: ConseilDeAssistant[]) => void,
 *    conseilsPreparation: (contexte: ContexteConseils, noter: NoterUnConseil) => void,
 *    sonde: (instant?: Date) => SondeDeAssistant, lignesPoint: (contexte: ContexteConseils, sonde: SondeDeAssistant) => string[],
 *    dessinerPoint: (contexte: ContexteConseils) => void,
 *    _gestesPoint: import("../coeur/actions.js").GesteDAction[]}} MembresDesConseils */

/* des activités ont commencé à cette minute de la journée */
/** @param {CreneauDuJour[]} activites @param {number} minutes @returns {boolean} */
function dejaCommence(activites, minutes) {
  return activites.length > 0 && minutes >= Math.min(...activites.map(creneau => minutesDepuisMinuit(creneau.debut)));
}

/* l'appel de la demi-journée en cours est attendu : elle a commencé, la classe n'est pas finie, il n'est pas validé et
   des élèves sont inscrits aujourd'hui */
/** @param {CreneauDuJour[]} activites @param {ContexteConseils} contexte @param {number} minutes @returns {boolean} */
function appelAttendu(activites, contexte, minutes) {
  const demi = activites.filter(
    creneau => (minutesDepuisMinuit(creneau.debut) < 12 * 60 + 45 ? "matin" : "apm") === contexte.demi
  );
  if (!dejaCommence(demi, minutes) || contexte.termine) return false;
  return !appelDe(jour())[contexte.demi]?.valide && inscritsAuj().length > 0;
}

/* une activité (hors pause) dont le contenu n'est pas écrit */
/** @param {CreneauDuJour} creneau @returns {boolean} */
function sansContenu(creneau) {
  return creneau.type !== "pause" && !String(creneau.contenu || "").trim();
}

/* l'entrée du bilan, seulement si elle correspond encore à l'activité : par son identifiant, ou (ancien suivi) par son
   titre */
/** @param {import("../journee/deroule.js").EntreeDuJournal | null | undefined} entree @param {CreneauDuJour} creneau */
function entreeDeLActivite(entree, creneau) {
  if (!entree) return null;
  const memeActivite = entree.id ? entree.id === creneau.id : entree.titre === creneau.titre;
  return memeActivite ? entree : null;
}

/* conseil : des pièces jointes d'un jour sont introuvables ou inaccessibles (aujourd'hui passe avant le prochain jour) */
/** @param {string} date @param {ResumeDesDocuments} resume @param {ContexteConseils} contexte @param {NoterUnConseil} noter */
function conseilDesDocuments(date, resume, contexte, noter) {
  const auj = date === texteDeLaDate(contexte.instant),
    j = dateDuTexte(date);
  noter(
    "documents",
    auj ? 75 : 65,
    auj ? "Vérifier les documents d’aujourd’hui" : "Vérifier les documents du prochain jour",
    `${resume.absents} document${resume.absents > 1 ? "s" : ""} ` +
      `introuvable${resume.absents > 1 ? "s" : ""} et ${resume.inaccessibles} ` +
      `inaccessible${resume.inaccessibles > 1 ? "s" : ""} parmi les pièces ` +
      `jointes ${auj ? "d’aujourd’hui" : "du " + dateTexte(j)}.`,
    "Ouvrir cette journée",
    "preparer",
    j
  );
}

/* le texte du conseil « Préparer » : activités sans contenu, ou journée qui suit encore l'emploi du temps type */
/** @param {ContexteConseils} contexte @returns {string} */
function textePreparation(contexte) {
  if (!contexte.prepare)
    return "Cette journée suit encore l’emploi du temps type ; aucune préparation propre à cette date n’est enregistrée.";
  return `${contexte.sansContenu} activité${contexte.sansContenu > 1 ? "s" : ""} sans contenu écrit. À compléter seulement si cela vous est utile.`;
}

/* le moment de la journée, testé dans cet ordre : pas de classe, après la classe, avant le début, pause, sinon en classe */
/** @param {{type: string, activite?: {type?: string}}} edt @param {import("../journee/deroule.js").EtatDeLaJournee} etat @returns {string} */
function momentDuJour(edt, etat) {
  if (edt.type === "off") return "sansClasse";
  if (edt.type === "apres") return "apres";
  if (etat.avant) return "avant";
  return edt.activite?.type === "pause" ? "pause" : "classe";
}

/* un rappel compté par la sonde : une alarme à venir ou qui sonne, ou (hors remplacement) un rappel actif non archivé */
/** @param {{x: {type?: string, archive?: boolean}, e: string}} rappel @param {boolean} remp @returns {boolean} */
function rappelActif(rappel, remp) {
  if (rappel.x.type === "alarme") return ["sonne", "avenir", "attente"].includes(rappel.e);
  return !remp && !rappel.x.archive && rappel.e === "actif";
}

/* la cantine du jour, en nombres : faite (validée ou non), pas encore faite, ou rien si la classe n'a pas de cantine */
/** @param {import("../eleves/eleves-et-appel.js").FichierDuJour} j @param {{habitudes?: object, inscriptions?: object}} cantine */
function etatDeLaCantine(j, cantine) {
  if (j.cantine) return { valide: !!j.cantine.valide, repas: (j.cantine.liste || []).length };
  const dejaPrevue = Object.keys(cantine.habitudes || {}).length || Object.keys(cantine.inscriptions || {}).length;
  return dejaPrevue ? { valide: false, repas: null } : null;
}

Assistant.declarerPartie({
  /** Lit tout ce dont les conseils ont besoin : l'heure, l'emploi du temps, l'appel, le bilan, les documents et les
   *  actions proposées. @param {boolean} [verifier] @returns {Promise<ContexteConseils>} */
  async contexte(verifier) {
    const instant = maintenant(),
      remp = this.restreint(),
      contexte = /** @type {ContexteConseils} */ ({
        instant: instant,
        remp,
        dossier: !!Store.dir,
        conseils: [],
        sonde: this.sonde(instant),
      });
    contexte.actions = [];
    if (!Store.dir && !remp) return contexte;
    contexte.rappels = contexte.sonde.rappels;
    if (remp) {
      contexte.actions = await Actions.proposees(contexte.sonde, contexte);
      return contexte;
    }
    const creneauxDuJour = /** @type {CreneauDuJour[]} */ (creneaux(instant) || []),
      acts = creneauxDuJour.filter(creneau => creneau.type !== "pause"),
      minutes = instant.getHours() * 60 + instant.getMinutes();
    contexte.commence = dejaCommence(acts, minutes);
    contexte.termine = acts.length > 0 && minutes >= Math.max(...acts.map(creneau => minutesDepuisMinuit(creneau.fin)));
    contexte.demi = demiCourante();
    contexte.appel = appelAttendu(acts, contexte, minutes);
    contexte.bilanDate = contexte.commence
      ? instant
      : /** @type {Date} */ (Apres.dernierJourClasse(ajouterJours(instant, -1)));
    if (contexte.bilanDate && (+instant - +contexte.bilanDate) / 864e5 < 8) await this.contexteBilan(contexte, instant);
    /* emploi du temps lu autrefois dans le fichier Excel, jamais importé ni exporté depuis : le fichier n'est plus
       relu tout seul */
    {
      const e = Store.get("edt");
      contexte.edtExcel = e.source === "xlsx" && !e.importe && !e.exporte;
    }
    contexte.prochain = prochainJourDeClasse(instant);
    if (contexte.prochain) {
      const plan = /** @type {CreneauDuJour[]} */ (planComplet(contexte.prochain) || []);
      contexte.prepare = !!planDuJour(contexte.prochain);
      contexte.sansContenu = plan.filter(sansContenu).length;
    }
    await this.verifierDocuments(contexte, instant, acts, verifier);
    /* les propositions du registre, en dernier : elles lisent ce qui précède (bilan, reprises, documents…) */
    contexte.actions = await Actions.proposees(contexte.sonde, contexte);
    return contexte;
  },
  /* contexte, 1 : le bilan du dernier jour de classe (moins d'une semaine) : reprises, activités sans statut, rapport prêt */
  /** @param {ContexteConseils} contexte @param {Date} instant */
  async contexteBilan(contexte, instant) {
    const jourBilan = await Apres.donneesJour(/** @type {Date} */ (contexte.bilanDate)),
      plan = /** @type {CreneauDuJour[]} */ (creneaux(/** @type {Date} */ (contexte.bilanDate)) || []),
      journalBilan = jourBilan.deroule?.journal || [];
    /* seulement une entrée qui correspond encore à l'activité : par son identifiant, ou (ancien suivi) par son titre */
    const valides = plan
      .map((creneau, i) => ({
        creneau,
        entree: entreeDeLActivite(entreeBilan(journalBilan, creneau, i), creneau),
      }))
      .filter(({ creneau }) => creneau.type !== "pause");
    contexte.reprises = valides.filter(
      ({ entree }) =>
        entree && ["partiel", "nonfait", "passe"].includes(/** @type {string} */ (entree.statut)) && !entree.reporte
    ).length;
    const clos = texteDeLaDate(/** @type {Date} */ (contexte.bilanDate)) < texteDeLaDate(instant) || contexte.termine;
    contexte.bilan = clos ? valides.filter(({ entree }) => !entree?.statut).length : 0;
    contexte.bilanPret = clos && valides.length > 0 && !contexte.bilan; // journée finie, chaque activité a son statut : le rapport peut s'écrire
  },
  /* contexte, 2 : les pièces jointes vérifiées : celles d'aujourd'hui tant que la classe n'est pas finie, puis celles du prochain jour de classe. */
  /** @param {ContexteConseils} contexte @param {Date} instant @param {CreneauDuJour[]} acts @param {boolean} [verifier] */
  async verifierDocuments(contexte, instant, acts, verifier) {
    const jours = /** @type {Date[]} */ (
      [acts.length && !contexte.termine ? instant : null, contexte.prochain].filter(Boolean)
    );
    const docs = jours.map(j => ({
      date: texteDeLaDate(j),
      chemins: [
        ...new Set(
          /** @type {CreneauDuJour[]} */ (planComplet(j) || []).flatMap(creneau =>
            (creneau.ressources || [])
              .filter(ressource => ressource.type === "doc" && ressource.chemin)
              .map(ressource => ressource.chemin)
          )
        ),
      ],
    }));
    const cle = JSON.stringify(docs);
    if (verifier || !this.documents || this.documents.dir !== Store.dir || this.documents.cle !== cle) {
      /** @type {DocumentsVerifies} */
      const resultat = { dir: Store.dir, cle, jours: {} };
      for (const { date, chemins } of docs) {
        const resume = (resultat.jours[date] = { absents: 0, inaccessibles: 0, total: chemins.length });
        for (const chemin of chemins) {
          try {
            await Visu.fichier(/** @type {string} */ (chemin));
          } catch (e) {
            if (/** @type {Error} */ (e).name === "NotFoundError") resume.absents++;
            else resume.inaccessibles++;
          }
        }
      }
      this.documents = resultat;
    }
    contexte.documents = this.documents;
  },
  /** Les conseils du moment, du plus important au moins important. @param {ContexteConseils} contexte @returns {ConseilDeAssistant[]} */
  conseils(contexte) {
    /** @type {ConseilDeAssistant[]} */
    const liste = [],
      /** Ajoute un conseil à la liste (règle, priorité, titre, raison, bouton, action, date). @type {NoterUnConseil} */
      noter = (regle, priorite, titre, raison, bouton, action, date = contexte.instant) =>
        liste.push({
          regle,
          priorite,
          titre,
          raison,
          bouton,
          action,
          date: texteDeLaDate(date),
          cle: regle + ":" + texteDeLaDate(date) + (regle === "appel" ? ":" + contexte.demi : ""),
        });
    /* une nouvelle version : annoncée ici (plus de bandeau depuis le 10 novembre 2026) */
    const version =
      typeof MiseAJour !== "undefined" && MiseAJour.info && MiseAJour.neuve() ? MiseAJour.info.version : null;
    if (version)
      noter(
        "version",
        55,
        `Nouvelle version de Glacis : ${version}`,
        "Elle est prête sur le site des mises à jour ; Réglages › Mises à jour l’installe et montre ses nouveautés.",
        "Voir les mises à jour",
        "majs"
      );
    if (!contexte.dossier && !contexte.remp) {
      noter(
        "dossier",
        100,
        "Relier le dossier de la classe",
        "Sans dossier relié, je ne peux pas vérifier la préparation et le suivi de la classe.",
        "Choisir le dossier…",
        "dossier"
      );
      return liste;
    }
    if (contexte.appel)
      noter(
        "appel",
        90,
        `L’appel ${contexte.demi === "matin" ? "du matin" : "de l’après-midi"} reste à valider`,
        "La demi-journée a commencé et sa validation n’est pas renseignée.",
        "Ouvrir l’appel",
        "appel"
      );
    if (contexte.rappels)
      noter(
        "rappels",
        80,
        `${contexte.rappels} rappel${contexte.rappels > 1 ? "s" : ""} à consulter aujourd’hui`,
        "Des rappels du jour sont en attente dans le panneau Rappels.",
        "Voir les rappels",
        "rappels"
      );
    this.conseilsRegistre(contexte, liste);
    if (contexte.remp) return liste.sort((premier, second) => second.priorite - premier.priorite);
    this.conseilsPreparation(contexte, noter);
    return liste.sort((premier, second) => second.priorite - premier.priorite);
  },
  /* conseils, 1 : les actions du registre placées parmi les conseils : un bouton qui fait (si l'action n'est pas désactivée), des gestes qui ouvrent */
  /** @param {ContexteConseils} contexte @param {ConseilDeAssistant[]} liste */
  conseilsRegistre(contexte, liste) {
    for (const proposition of contexte.actions || []) {
      if (proposition.definition.place !== "conseil") continue;
      const fait =
        proposition.mode !== "non" && typeof proposition.definition.faire === "function" && !!proposition.bouton;
      if (fait || proposition.gestes?.length)
        liste.push({
          regle: proposition.id,
          priorite: proposition.definition.priorite,
          titre: proposition.titre,
          raison: proposition.raison,
          bouton: fait ? proposition.bouton : null,
          gestes: proposition.gestes || [],
          action: "registre",
          icone: proposition.definition.icone,
          proposition,
          date: proposition.date,
          cle: proposition.cle,
        });
    }
  },
  /* conseils, 2 : documents à vérifier, emploi du temps venu d'Excel, prochain jour à préparer ; aujourd'hui (classe
     en cours ou à venir) passe avant le prochain jour : le support manque pour une séance de la journée */
  /** @param {ContexteConseils} contexte @param {NoterUnConseil} noter */
  conseilsPreparation(contexte, noter) {
    for (const [date, resume] of Object.entries(contexte.documents?.jours || {})) {
      if (!resume.absents && !resume.inaccessibles) continue;
      conseilDesDocuments(date, resume, contexte, noter);
    }
    if (contexte.edtExcel)
      noter(
        "edt-excel",
        45,
        "L’emploi du temps se modifie maintenant dans Glacis",
        "Le fichier Excel n’est plus relu tout seul. Dans Préparer › Emploi du temps, « Importer depuis Excel… » le lit" +
          " et montre les changements avant de les appliquer ; « Exporter vers Excel » en garde une copie.",
        "Voir l’emploi du temps",
        "edt",
        contexte.instant
      );
    if (contexte.prochain && (!contexte.prepare || contexte.sansContenu))
      noter(
        "preparation",
        40,
        `Préparer ${dateTexte(contexte.prochain)}`,
        textePreparation(contexte),
        "Ouvrir cette journée",
        "preparer",
        contexte.prochain
      );
  },
  /* SONDE (audit de l'assistant, 12 novembre 2026) : ce que l'assistant sait de la situation, en lecture
     seule et sans attendre : l'écran affiché, le moment de la journée (sondeEmploiDuTemps, jamais l'aperçu d'un autre
     jour), la classe (niveaux, cours double, remplacement), le jour de classe concerné (aujourd'hui, ou le prochain) et,
     pour la classe seulement, l'état du jour (appel, cantine). Des nombres, jamais un prénom. */
  /** @param {Date} [instant] @returns {SondeDeAssistant} */
  sonde(instant = maintenant()) {
    const remp = this.restreint(),
      edt = sondeEmploiDuTemps(instant),
      e = etatJournee(instant);
    const sonde = /** @type {SondeDeAssistant} */ ({
      date: texteDeLaDate(instant),
      ecran: AideAssistant.contexte(),
      remp,
      dossier: !!Store.dir,
      edt,
      classe: { niveaux: niveauxClasse(), coursDouble: coursDouble(), ecole: Calendrier.estEcole(instant) },
    });
    // le moment de la journée, testé dans cet ordre : pas de classe, après la classe, avant le début, pause, sinon en classe
    sonde.moment = momentDuJour(edt, e);
    // le jour visé : aujourd'hui, ou le prochain jour de classe ; les pauses ne comptent pas dans l'amplitude
    const jourVise = dateDuTexte(edt.jour),
      plan = /** @type {CreneauDuJour[]} */ (planComplet(jourVise) || []).filter(activite => activite.type !== "pause"),
      min = plan.map(activite => minutesDepuisMinuit(activite.debut)),
      max = plan.map(activite => minutesDepuisMinuit(activite.fin));
    sonde.jour = {
      date: texteDeLaDate(jourVise),
      aujourdhui: texteDeLaDate(jourVise) === texteDeLaDate(instant),
      activites: plan.length,
      debut: plan.length ? Math.min(...min) : null,
      fin: plan.length ? Math.max(...max) : null,
      semaine: semaineAB(jourVise),
      periodes: periodesDu(jourVise)
        .map((/** @type {{nom?: string}} */ periode) => /** @type {string} */ (periode.nom))
        .filter(Boolean),
      ailleurs: plan
        .filter(activite => activite.lieu || activite.intervenant)
        .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut))
        .map(activite => ({
          titre: activite.titre,
          debut: activite.debut,
          lieu: activite.lieu || null,
          intervenant: activite.intervenant || null,
        })),
    };
    // les alarmes à venir ou qui sonnent, plus, hors remplacement, les autres rappels actifs non archivés (0 sans dossier)
    sonde.rappels = sonde.dossier || remp ? Rappels.aujourdhui().filter(rappel => rappelActif(rappel, remp)).length : 0;
    // l'état de la journée (appel, cantine), en nombres : dossier connecté, hors remplacement, aujourd'hui s'il y a classe
    if (sonde.dossier && !remp && sonde.jour.aujourdhui && plan.length) {
      const j = jour(),
        appel = appelDe(j),
        ins = inscritsAuj(),
        nombrePresents = (/** @type {string[] | undefined} */ liste) =>
          (liste || []).filter(eleve => ins.includes(eleve)).length,
        cantine = Store.get("cantine");
      sonde.etat = {
        inscrits: ins.length,
        demi: demiCourante(),
        appel: {
          matin: { valide: !!appel.matin.valide, absents: nombrePresents(appel.matin.absents) },
          apm: appel.apm ? { valide: !!appel.apm.valide, absents: nombrePresents(appel.apm.absents) } : null,
        },
        cantine: etatDeLaCantine(j, cantine),
      };
    }
    return sonde;
  },
  /* dessinerPoint, 1 : les lignes du point du jour (moment de la journée, semaine et périodes, lieux et intervenants, appel,
     cantine, documents joints, rappels), en HTML */
  /** @param {ContexteConseils} contexte @param {SondeDeAssistant} sonde @returns {string[]} */
  lignesPoint(contexte, sonde) {
    /** @type {string[]} */
    const lignes = [],
      noter = (/** @type {string} */ icone, /** @type {string} */ contenu) =>
        lignes.push(html`<li>${svg(icone)}<span>${contenu}</span></li>`);
    const jourVise = sonde.jour;
    // où en est la journée : pas de classe, avant, après, ou l'activité en cours
    const moment = ligneDuMoment(sonde);
    if (moment) noter(.../** @type {[string, string]} */ (moment));
    // la semaine A ou B et les périodes particulières
    if (jourVise.semaine || jourVise.periodes.length) noter("calendrier", texteDeLaSemaine(jourVise));
    // lieux et intervenants : trois lignes au plus, le reste est résumé en une
    for (const { debut, titre, lieu, intervenant } of jourVise.ailleurs.slice(0, 3))
      noter("groupe", `${heureDuPoint(debut)} · ${titre} : ${[lieu, intervenant].filter(Boolean).join(" · ")}`);
    if (jourVise.ailleurs.length > 3)
      noter(
        "groupe",
        `Et ${enPluriel(jourVise.ailleurs.length - 3, "autre activité")} avec un lieu ou un intervenant.`
      );
    // appel puis cantine, seulement si la sonde a lu l'état de la journée
    if (sonde.etat) {
      noter("eleves", texteDeLAppel(sonde.etat));
      const cantine = sonde.etat.cantine;
      if (cantine) noter("repas", texteDeLaCantine(cantine));
    }
    const documentsJour = contexte.documents?.jours?.[jourVise.date];
    if (documentsJour?.total) noter("dossier", texteDesDocumentsJoints(documentsJour));
    if (sonde.rappels) noter("cloche", `${enPluriel(sonde.rappels, "rappel")} aujourd’hui.`);
    return lignes;
  },
  /* « Le point du jour », en tête des conseils : la situation lue par la sonde, sans rien proposer de faire */
  /** @param {ContexteConseils} contexte */
  dessinerPoint(contexte) {
    const zone = $("#assistantPointSection", /** @type {ElementDePage} */ (this.corps)),
      sonde = contexte.sonde;
    if (!zone) return;
    if (!sonde || (!sonde.dossier && !sonde.remp)) {
      zone.hidden = true;
      zone.replaceChildren();
      return;
    }
    const lignes = this.lignesPoint(contexte, sonde);
    /* gestes du moment déclarés au registre (place « point ») : minuteur jusqu'à la fin, pièces jointes de l'activité… */
    const gestes = (this._gestesPoint = (contexte.actions || [])
      .filter(proposition => proposition.definition.place === "point")
      .flatMap(proposition => proposition.gestes || []));
    zone.hidden = !lignes.length;
    zone.innerHTML = html`<h3>Le point du jour</h3><ul>${lignes}</ul>${gestesDuPointHtml(gestes)}`;
    zone.querySelectorAll("[data-as-point]").forEach(
      element =>
        (element.onclick = () => {
          const geste = this._gestesPoint[+(/** @type {string} */ (element.dataset.asPoint))];
          if (!geste) return;
          this.retour = false;
          Panneaux.fermer("assistant");
          geste.faire();
        })
    );
  },
});
