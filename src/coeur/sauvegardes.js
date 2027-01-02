/* =====================================================================
   SAUVEGARDES : copie des fichiers de données dans sauvegardes/AAAA-MM-JJ_HHhMM/
   =====================================================================
   Couche : socle (coeur/). Emploie le stockage, les dialogues, les préférences et les parties de ce sujet (lecture, ménage,
     restauration, fichiers) ; employé par les Réglages et la réinitialisation.
   Données : écrit le sous-dossier « sauvegardes » du dossier de la classe et les préférences « derniereSauvegarde » et
     « sauvegardeDocuments ».
   Accroches : déclare une action au registre (coeur/actions.js) ; Sauvegarde.declarerMiseEnGarde : ce qu'un autre module veut dire
     avant une restauration. */
import { Actions } from "./actions.js";
import { montrerReglages } from "./application.js";
import { DialogueProtege } from "./dialogue-protege.js";
import { Empreinte } from "./empreinte.js";
import { FormatDossier } from "./format-dossier.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { el, html } from "./page.js";
import { quelquesChemins, raisonDeLaPanne } from "./pannes-du-dossier.js";
import { Prefs } from "./preferences.js";
import { ajouterLesAnnexes, applisOuvertes, fermerLesApplis, lireLesAnnexes } from "./sauvegardes-annexes.js";
import {
  aGarder,
  cheminValide,
  dateDuNom,
  estDuPoste,
  libelle,
  neContientRien,
  nomValide,
  racines,
} from "./sauvegardes-fichiers.js";
import { avecLHeritage, cheminsRefaits, lancerLesSuites } from "./sauvegardes-heritage.js";
import { cheminsAbimes, contientIntact, dossiersDeSauvegarde, lireLaSauvegarde } from "./sauvegardes-lecture.js";
import {
  copiesDuDossier,
  effacerLaSauvegarde,
  heureDuDossier,
  nettoyerLesSauvegardes,
  SAUVEGARDES_GARDEES,
} from "./sauvegardes-menage.js";
import { reprendreBasculeInterrompue } from "./sauvegardes-reprise.js";
import {
  basculer,
  oublierPreparation,
  patienter,
  preparer,
  RestaurationEnSuspens,
  seuleFenetre,
} from "./sauvegardes-restauration.js";
import { HorsLigne } from "./stockage-navigateur.js";
import { Dossier, Store } from "./stockage.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Un fichier à copier : son chemin dans le dossier de la classe et le fichier. @typedef {{chemin: string, h: FichierDeLaClasse}} FichierASauvegarder */
/** @typedef {import("./sauvegardes-lecture.js").ManifesteDeSauvegarde} ManifesteDeSauvegarde */

/** Ce qu'un module veut dire avant qu'on restaure une sauvegarde : rend une phrase (html`…`), ou « » s'il n'a rien à dire.
 *  @typedef {(nom: string) => Promise<string>} MiseEnGarde */

/** Le texte de ces octets, si c'est un fichier de données lisible ; sinon null. @param {Uint8Array} octets */
function donneeLisible(octets) {
  const texte = new TextDecoder().decode(octets);
  try {
    JSON.parse(texte);
    return texte;
  } catch {
    return null;
  }
}

/** Les octets d'un fichier, tels qu'ils sont en ce moment. @param {FichierASauvegarder["h"]} fichier */
const octetsDe = async fichier => new Uint8Array(await (await fichier.getFile()).arrayBuffer());

/** Vrai si une sauvegarde a ce fichier intact. @param {string} chemin */
const dejaSauvegarde = async chemin => (await dossiersDeSauvegarde()).some(copie => contientIntact(copie, chemin));

/** Quand la dernière sauvegarde a été faite ; null : aucune, ou une date à venir (l'horloge de l'ordinateur était fausse ce jour-là ;
 *  la croire arrêterait les sauvegardes jusque-là). @returns {Date|null} */
function dateDeLaDerniere() {
  const date = new Date(Prefs.lire().derniereSauvegarde ?? NaN);
  return date.getTime() <= maintenant().getTime() + 86400000 ? date : null;
}

/** Couvre la page pendant une restauration : ce qu'on y changerait serait remplacé l'instant d'après. Rend de quoi la découvrir. */
function couvrirLaPage() {
  const phrase = html`<p>Restauration en cours. Ne fermez pas Glacis.</p>`,
    fenetre = el("div", { class: "fenetreDialogue", role: "status", tabindex: "-1" }, phrase),
    voile = el("div", { class: "fondDeDialogue" });
  voile.append(fenetre);
  document.body.append(voile);
  fenetre.focus();
  return () => voile.remove();
}

/** Les sauvegardes du dossier de la classe : faire, liste, libelle, restaurer ; une par semaine, les 8 dernières gardées. */
const Sauvegarde = {
  GARDER: SAUVEGARDES_GARDEES,
  /** Vrai si la case « Inclure les documents » est cochée. */
  documentsInclus() {
    return Prefs.lire().sauvegardeDocuments === true;
  },
  /** Coche ou décoche « Inclure les documents ». @param {boolean} oui */
  inclureDocuments(oui) {
    Prefs.ecrire({ sauvegardeDocuments: !!oui });
  },
  /** Fabrique le nom d'une sauvegarde d'après la date et l'heure. @param {string} [prefixe] @param {Date} [date] */
  nom(prefixe = "", date = maintenant()) {
    const heure = [date.getHours(), date.getMinutes(), date.getSeconds()].map(nombre =>
        String(nombre).padStart(2, "0")
      ),
      h = [...heure, String(date.getMilliseconds()).padStart(3, "0")].join("-"); // « 14-05-09-042 »
    return prefixe + texteDeLaDate(date) + "_" + h + "_" + Math.random().toString(36).slice(2, 7);
  },
  /** Écrit le nom d'une sauvegarde en mots (sauvegardes-fichiers.js). */
  libelle,
  /** Liste tous les fichiers à sauvegarder (documents : avec les documents de l'enseignant). @param {boolean} [documents]
   *  @param {string[]} [dossiers] ceux où les chercher */
  async fichiers(documents = false, dossiers = racines(documents)) {
    /** @type {FichierASauvegarder[]} */
    const out = [];
    /** Parcourt un dossier et ses sous-dossiers. @param {DossierDeLaClasse} dir @param {string} chemin */
    const parcourir = async (dir, chemin) => {
      for await (const [nom, entree] of dir.entries()) {
        if (nom.startsWith(".")) continue;
        if (entree.kind === "file" && aGarder(nom, documents) && !estDuPoste(chemin + nom))
          out.push({ chemin: chemin + nom, h: entree });
        else if (entree.kind === "directory") await parcourir(entree, chemin + nom + "/");
      }
    };
    for (const racine of dossiers) {
      let dir;
      try {
        dir = await Store.sousDossier(racine.split("/"), false);
      } catch (e) {
        if (/** @type {Error} */ (e).name === "NotFoundError") continue;
        throw e;
      }
      await parcourir(dir, racine + "/");
    }
    return out.sort((premier, second) => premier.chemin.localeCompare(second.chemin));
  },
  /** Fait une sauvegarde complète. @param {string} [nom] @param {boolean} [conserverIllisibles] @param {{documents?: boolean}} [options]
   *  @returns {Promise<boolean>} */
  async faire(nom, conserverIllisibles = false, options = {}) {
    return !!(await this.copie(nom, conserverIllisibles, options));
  },
  /** La même, qui rend les annexes restées dehors (sauvegardes-annexes.js), ou null si la sauvegarde a échoué.
   *  @param {string} [nom] @param {boolean} [conserverIllisibles]
   *  @param {{documents?: boolean, annexes?: ?string[], dossiers?: string[]}} [options] annexes : seulement celles-ci, quel
   *    que soit leur poids ; dossiers : seulement ceux-ci (avec documents : leurs fichiers Word, Excel…)
   *  @returns {Promise<?string[]>} */
  async copie(
    nom,
    conserverIllisibles = false,
    { documents = /** @type {boolean} */ (Sauvegarde.documentsInclus()), annexes = null, dossiers } = {}
  ) {
    if (!Store.dir) return null;
    const date = maintenant();
    nom = nom || this.nom();
    let cree = false;
    /** @type {ManifesteDeSauvegarde} */
    const manifeste = { version: 1, date: date.toISOString(), restaurable: true, documents, fichiers: [] },
      attentes = conserverIllisibles ? [] : [...Store.REPRISES]; // avant une restauration, l'état exact de cet instant
    try {
      const parent = await this.dossierPourSauvegarder(nom);
      await parent.getDirectoryHandle(nom, { create: true });
      cree = true;
      await Store.ecrire(`sauvegardes/${nom}/_en-cours.json`, JSON.stringify({ version: 1, date: date.toISOString() }));
      for (const fichier of await this.fichiers(documents, dossiers))
        await this.copier(nom, fichier, manifeste, { conserverIllisibles, attentes });
      if (!manifeste.fichiers.length) throw new Error("Aucune donnée à sauvegarder.");
      // Le manifeste vient après tous les fichiers de la classe : une copie interrompue reste incomplète.
      await Store.ecrire(`sauvegardes/${nom}/_sauvegarde.json`, JSON.stringify(manifeste));
    } catch (erreur) {
      // une sauvegarde à moitié écrite est effacée ; si elle ne peut pas l'être, la liste l'ignore (pas de manifeste)
      if (cree)
        await this.effacer(nom).catch(refus =>
          JournalErreurs.rattrapee(refus, "sauvegardes : copie incomplète à effacer")
        );
      toast("Sauvegarde impossible : " + raisonDeLaPanne(erreur), "warn");
      return null;
    }
    const dehors = await ajouterLesAnnexes(nom, manifeste, annexes);
    if (!nom.startsWith("avant")) await this.apresUneSauvegarde(date, manifeste, dehors);
    return dehors;
  },
  /** Une sauvegarde ordinaire est faite : sa date est retenue, ce qu'il lui manque est dit, les plus anciennes partent. Rien
   *  de tout cela ne peut la rendre mauvaise : une panne ici est seulement notée. Une copie « avant… » ne passe pas par là :
   *  elle garde l'état exact du dossier, les préférences comprises, et n'efface rien pendant une restauration.
   *  @param {Date} date @param {ManifesteDeSauvegarde} manifeste @param {string[]} dehors les annexes qui n'y sont pas */
  async apresUneSauvegarde(date, manifeste, dehors) {
    if (manifeste.illisibles)
      toast(
        "Sauvegarde faite, sauf ce qui est abîmé ou vide, copié tel quel à côté : " +
          quelquesChemins(manifeste.illisibles.map(({ chemin }) => chemin)) +
          ".",
        "warn",
        12000
      );
    if (dehors.length)
      toast(
        "Sauvegarde faite, sans ces fichiers de vos applis ou de vos thèmes, illisibles ou trop lourds (50 Mo en tout) : " +
          quelquesChemins(dehors) +
          ".",
        "warn",
        12000
      );
    try {
      Prefs.ecrire({ derniereSauvegarde: date.toISOString() });
      await Store.vider();
      await this.nettoyer();
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "sauvegardes : ménage après une sauvegarde");
    }
  },
  /** Refuse une sauvegarde qui ne pourrait pas être complète (nom invalide ou déjà pris, modifications pas encore
   *  écrites) ; sinon rend le dossier « sauvegardes ». @param {string} nom */
  async dossierPourSauvegarder(nom) {
    if (!nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
    let toutEcrit = await Store.vider();
    // une modification faite pendant l'écriture (les thèmes, au premier choix du dossier) attend son tour : on l'écrit
    // aussi, au lieu de la prendre pour un échec ; cinq passages au plus, si l'on modifie sans arrêt
    for (let passage = 1; toutEcrit && Store.attente.size && passage < 5; passage++) toutEcrit = await Store.vider();
    if (!toutEcrit || Store.attente.size || HorsLigne.liste().length)
      throw new Error(
        "Des modifications restent à enregistrer. Attendez leur enregistrement ou reconnectez le dossier avant de sauvegarder."
      );
    const parent = await Store.sousDossier(["sauvegardes"], true);
    try {
      await parent.getDirectoryHandle(nom);
      throw new Error("Ce nom de sauvegarde existe déjà.");
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "NotFoundError") throw e;
    }
    return parent;
  },
  /** Copie un fichier dans la sauvegarde, octet pour octet, et l'inscrit au manifeste (taille, empreinte). Un fichier de
   *  données abîmé y est copié aussi, mais à part (illisibles) : il n'empêche ni de sauver ni de restaurer les autres. Dans une
   *  copie de sécurité (conserverIllisibles), il compte comme les autres, et la copie n'est pas proposée à la restauration.
   *  Dans une sauvegarde ordinaire, un fichier de zéro octet n'a rien à garder (créé, jamais rempli), sauf si une autre l'a
   *  encore plein. Rempli de zéros ou d'espaces, il a été abîmé par une coupure : c'est dit.
   *  @param {string} nom @param {FichierASauvegarder} fichier @param {ManifesteDeSauvegarde} manifeste
   *  @param {{conserverIllisibles: boolean, attentes: number[]}} options attentes : celles qui restent avant de croire un fichier
   *    abîmé, pour toute la copie (la synchronisation est peut-être en train de l'écrire) */
  async copier(nom, { chemin, h }, manifeste, { conserverIllisibles, attentes }) {
    let octets = await octetsDe(h);
    /** Les octets relus ; ceux d'avant si le fichier est absent un instant (la synchronisation le remplace). */
    const relire = () => octetsDe(h).catch(() => octets);
    const estAbime = () => /\.json$/i.test(chemin) && donneeLisible(octets) === null;
    for (; estAbime() && attentes.length; octets = await relire())
      await patienter(/** @type {number} */ (attentes.shift()));
    const abime = estAbime();
    if (abime && neContientRien(octets) && (conserverIllisibles || (!octets.length && !(await dejaSauvegarde(chemin)))))
      return;
    await Store.ecrire(`sauvegardes/${nom}/${chemin}`, octets);
    const inscrit = { chemin, taille: octets.length, sha256: await Empreinte.sha256(octets) };
    if (abime && !conserverIllisibles) (manifeste.illisibles ??= []).push(inscrit);
    else manifeste.fichiers.push(inscrit);
    if (abime && conserverIllisibles) manifeste.restaurable = false;
  },
  /** Liste les sauvegardes qui peuvent se restaurer, de la plus récente à la plus ancienne. */
  async liste() {
    if (!Store.dir) return [];
    try {
      const heure = maintenant().getTime();
      return (await dossiersDeSauvegarde())
        .filter(sauvegarde => sauvegarde.restaurable)
        .map(({ nom, date }) => ({ nom, date: date || dateDuNom(nom, heure) || 0 })) // sans manifeste : celle de son nom
        .sort((premier, second) => second.date - premier.date || second.nom.localeCompare(premier.nom))
        .map(sauvegarde => sauvegarde.nom);
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "sauvegardes : liste");
      return [];
    }
  },
  /** Lit et vérifie le contenu d'une sauvegarde (sauvegardes-lecture.js). */
  contenu: lireLaSauvegarde,
  /** Toutes les copies du dossier, avec le jour où chacune partira ; en effacer une ; effacer celles dont l'heure est venue
   *  (sauvegardes-menage.js). */
  copies: copiesDuDossier,
  effacer: effacerLaSauvegarde,
  nettoyer: nettoyerLesSauvegardes,
  /** Fait la sauvegarde automatique si elle est due. */
  async auto() {
    if (!Store.dir) return;
    const date = maintenant(),
      derniere = dateDeLaDerniere();
    const age = derniere ? (date.getTime() - derniere.getTime()) / 86400000 : 99;
    try {
      if (age >= 7 || (date.getDay() === 5 && (!derniere || texteDeLaDate(derniere) !== texteDeLaDate(date)))) {
        if (await this.faire()) console.info("Sauvegarde automatique faite");
      }
    } finally {
      /** @type {{autoFaite?: DossierDeLaClasse | null}} */ (this).autoFaite = Store.dir;
    } // l'assistant attend ce premier passage avant de parler d'une sauvegarde en retard
  },
  /** Ce que les modules veulent dire avant une restauration. @type {MiseEnGarde[]} */
  misesEnGarde: [],
  /** Un module inscrit ce qu'il faut dire avant de restaurer une sauvegarde. @param {MiseEnGarde} miseEnGarde */
  declarerMiseEnGarde(miseEnGarde) {
    this.misesEnGarde.push(miseEnGarde);
  },
  /** La question d'une restauration, avec ce que les modules ont à en dire. Une mise en garde qui échoue n'empêche pas de
   *  restaurer. @param {string} nom */
  async questionAvantDeRestaurer(nom) {
    const phrases = await Promise.all(
      this.misesEnGarde.map(miseEnGarde =>
        miseEnGarde(nom).catch(erreur => {
          JournalErreurs.rattrapee(erreur, "restauration : mise en garde");
          return "";
        })
      )
    );
    const fermeture = applisOuvertes().length ? " Les applis ouvertes seront fermées." : "";
    return html`Remplacer les données actuelles par la sauvegarde du <b>${libelle(nom)}</b> ?<br><span
      class="small">Une copie de l'état actuel est faite avant, au cas où.${fermeture}</span>${phrases.map(phrase => phrase && html`<br><br>${phrase}`)}`;
  },
  /* jours écoulés depuis la dernière sauvegarde réussie (null : aucune) */
  age() {
    const derniere = dateDeLaDerniere();
    return derniere && (maintenant().getTime() - derniere.getTime()) / 864e5;
  },
  /** Restaure une sauvegarde, après confirmation ; ce qui reste d'aujourd'hui (le code de protection), et ce que Glacis refait
   *  ensuite (le classeur Excel des résultats) : sauvegardes-heritage.js. @param {string} nom
   *  @returns {Promise<boolean|undefined>} undefined : l'enseignant renonce */
  async restaurer(nom) {
    if (!Store.dir) return false;
    const question = await this.questionAvantDeRestaurer(nom);
    if (!(await DialogueProtege.confirmer(question, { ok: "Restaurer", danger: true }))) return;
    const decouvrir = couvrirLaPage();
    await lancerLesSuites("avant");
    try {
      const dehors = await seuleFenetre(() => this.remettreEnPlace(nom));
      if (!dehors) return false;
      Store.oublierLesJours(); // les autres sont relus, pas les jours passés déjà ouverts
      await Dossier.recharger().then(
        () =>
          dehors.length
            ? toast(
                `Sauvegarde restaurée, sauf ces fichiers, restés comme ils étaient : ${quelquesChemins(dehors)}.`,
                "warn",
                12000
              )
            : toast("Sauvegarde restaurée."),
        () => toast("La sauvegarde est restaurée dans le dossier, mais Glacis n'a pas pu le relire.", "warn", 12000)
      );
      return true;
    } finally {
      await lancerLesSuites("apres");
      decouvrir();
    }
  },
  /** Restaurer : vérification, préparation à côté, copie de sécurité de l'état actuel, bascule (étapes et reprise :
   *  sauvegardes-restauration.js). Rend les fichiers restés comme ils étaient ; null, et dit pourquoi, si les données d'avant
   *  sont toujours là. @param {string} nom @returns {Promise<?string[]>} */
  async remettreEnPlace(nom) {
    let commencee = false;
    try {
      const fichiers = await avecLHeritage((await this.contenu(nom)).filter(fichier => !estDuPoste(fichier.chemin))),
        documents = fichiers.some(({ chemin }) => !cheminValide(chemin)), // même un texte, rangé dans « documents »
        avant = this.nom("avant-restauration_", new Date(heureDuDossier(await dossiersDeSauvegarde()))),
        numero = fichiers.find(fichier => fichier.chemin === FormatDossier.CHEMIN);
      if (numero && FormatDossier.plusRecent(FormatDossier.numero(String(numero.contenu))))
        throw new Error("elle vient d'une version plus récente de Glacis. Mettez Glacis à jour, puis recommencez.");
      const { intactes, abimees } = await lireLesAnnexes(nom);
      await preparer([...fichiers, ...intactes]);
      fermerLesApplis();
      const refaits = documents ? [] : cheminsRefaits(); // avec les documents, la copie les a déjà
      const dehors = await this.copie(avant, true, {
        documents,
        annexes: [...intactes.map(({ chemin }) => chemin), ...refaits],
      });
      if (!dehors) throw new Error("La copie de sécurité a échoué : restauration annulée.");
      const annexes = intactes.filter(({ chemin }) => !dehors.includes(chemin)); // sans copie, une annexe n'est pas remplacée
      await Store.aSonTour(async () => {
        // refusé pendant la préparation, il attend dans le navigateur, et serait versé par-dessus les données restaurées
        if (HorsLigne.liste().length)
          throw new Error(
            "un changement tout récent n'a pas pu s'enregistrer. Vérifiez l'accès au dossier, puis recommencez"
          );
        commencee = true;
        const carnet = {
          sauvegarde: nom,
          avant,
          documents,
          fichiers: fichiers.map(({ chemin, sha256 }) => ({ chemin, sha256 })),
          annexes: annexes.map(({ chemin, sha256 }) => ({ chemin, sha256 })),
        };
        await basculer(carnet);
        Store.oublierCeQuiAttend(); // changé pendant la bascule : ces données viennent d'être remplacées
      });
      return [...(await cheminsAbimes(nom)), ...abimees, ...dehors.filter(chemin => !refaits.includes(chemin))];
    } catch (erreur) {
      if (erreur instanceof RestaurationEnSuspens) {
        Dossier.debrancher(
          new Error(
            `la restauration s'est arrêtée en route (${erreur.message}). Elle sera terminée ou annulée à la prochaine connexion`
          )
        );
        return null;
      }
      await oublierPreparation().catch(refus => JournalErreurs.rattrapee(refus, "sauvegardes : préparation à effacer"));
      const suite = commencee ? ". Les données d'avant ont été remises en place." : "";
      toast("Restauration impossible : " + raisonDeLaPanne(erreur) + suite, "warn", 12000);
      return null;
    }
  },
};

/* ---------- Action de l'assistant (audit de l'assistant) : une sauvegarde en retard ----------
   Glacis sauvegarde seule à l'ouverture du dossier (Sauvegarde.auto) ; resté ouvert plusieurs jours, ou après un échec,
   le dossier peut passer une semaine sans copie. Sans risque : une sauvegarde ne change aucune donnée (automatique permis). */
Actions.declarer({
  id: "sauvegarde",
  rang: 10,
  nom: "Sauvegarde en retard",
  icone: "dossier",
  priorite: 45,
  niveaux: ["proposer", "auto"],
  description:
    "Quand la dernière sauvegarde du dossier date de plus de sept jours : en fait une (dossier « sauvegardes », les huit dernières sont gardées).",
  /** Dit quand proposer une sauvegarde. */
  quand(sujet) {
    if (
      !sujet.dossier ||
      sujet.remp ||
      /** @type {{autoFaite?: DossierDeLaClasse | null}} */ (Sauvegarde).autoFaite !== Store.dir
    )
      return null;
    const anciennete = Sauvegarde.age();
    if (anciennete !== null && anciennete < 7) return null;
    const cle = "sauvegarde:" + sujet.date;
    if (Actions.entree(cle)) return null;
    return {
      cle,
      titre:
        anciennete === null
          ? "Aucune sauvegarde du dossier"
          : `Dernière sauvegarde il y a ${Math.floor(anciennete)} jours`,
      bouton: "Sauvegarder maintenant",
      raison:
        "Une sauvegarde copie les données de la classe dans le dossier « sauvegardes » ; Réglages › Dossier et sauvegardes " +
        "permet d’en restaurer une. Elle se fait d’habitude seule à l’ouverture du dossier et le vendredi.",
      gestes: [{ nom: "Voir les sauvegardes", faire: () => montrerReglages("dossier") }],
    };
  },
  /** Fait la sauvegarde proposée. */
  async faire() {
    /* une sauvegarde qui vient d'échouer n'est pas retentée à chaque minute (mode automatique) */
    if (Date.now() - (this._essai || 0) < 10 * 60e3) {
      toast("Une sauvegarde vient d’échouer : nouvel essai possible dans quelques minutes.", "warn");
      return null;
    }
    this._essai = Date.now();
    if (!(await Sauvegarde.faire())) return null;
    this._essai = 0;
    return { texte: "Sauvegarde du dossier faite (dossier « sauvegardes »)" };
  },
});

Dossier.declarerSuite("sauvegarde", () => Sauvegarde.auto()); // après chaque branchement du dossier
Dossier.declarerPrealable("restauration", () => seuleFenetre(reprendreBasculeInterrompue)); // avant de lire les données

export { Sauvegarde };
