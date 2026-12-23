/* Le cahier journal : les jours préparés lus dans les cahiers journaux Word du dossier (CJ : lecture, réordonner, effacer
   un jour, recaler le bilan d'un jour dont le plan change, garder ce que Word ne porte pas) et la fenêtre « Modifier une
   journée » (EditeurPlan ; ses gestes sont dans editeur-plan-gestes.js).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js), le déroulé (deroule.js : Deroule, EcranJournee), la
     lecture tolérante des fichiers Word (cahier-journal-word.js : lireCahierJournal), l'activité en cours gardée quand
     le plan d'aujourd'hui change (suivi-activite-en-cours.js), les listes de créneaux, le calendrier et les niveaux de
     la classe.
   Données : écrit les jours préparés par EdtDonnees.ecrireCj (Store « cj ») ; lit les fichiers .docx du sous-dossier
     « cahier-journal » ; la section « deroule » d'un jour par Deroule.enregistrer.
   Accroches : écoute « dossier:branche » et l'événement « focus » de la fenêtre (relire les cahiers), Cadence.chaque(600)
     (toutes les 10 min) ; Dossier.declarerSuite (« cahiers »).
   Pourquoi ainsi : la lecture des fichiers Word est dans cahier-journal-word.js et lecture-cahier-journal.js, la
     relecture au retour dans Glacis ici : les modules ne s'importent pas l'un l'autre. L'activité en cours gardée et les
     gestes de la fenêtre sont à part depuis décembre 2026 (sous les 400 lignes de code). */
import { ajouterJours, Calendrier, dateDuTexte, memeJour } from "../calendrier/calendrier.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { esc, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Dossier, Store } from "../coeur/stockage.js";
import {
  dateTexte,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { rendreVueActuelle, vue } from "../coeur/vues.js";
import { coursDouble, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { lireCahierJournal } from "./cahier-journal-word.js";
import { Deroule, EcranJournee } from "./deroule.js";
import {
  assurerIdsCreneaux,
  creneaux,
  EdtDonnees,
  edtType,
  planComplet,
  planDuJour,
  prochainJourDeClasse,
  trierPlan,
  typesActivites,
} from "./edt-modele.js";
import { Creneaux } from "./glisser-creneaux.js";
import { memoriserActivite, realignerDeroule } from "./suivi-activite-en-cours.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** Une entrée du bilan rangée à son activité (i : son rang dans le fil du jour, -1 hors du plan).
 * @typedef {import("./deroule.js").EntreeDuJournal & {i: number}} EntreeRangee */
/** Une activité du plan d'après retrouvée : son créneau et son rang (i). @typedef {{creneau: CreneauDuPlan, i: number}} ActiviteRetrouvee */
/** Cherche dans le plan d'après une activité d'avant, à partir de son rang (seulement parmi celles qui ne sont pas prises).
 * @typedef {function(CreneauDuPlan, number): (ActiviteRetrouvee|undefined)} ChercheurDActivite */
/** Le plan d'un jour à enregistrer : la liste des créneaux, ou {plan, complet} quand elle contient déjà ceux de tous les
 *  niveaux. @typedef {CreneauDuPlan[]|{plan: CreneauDuPlan[], complet?: boolean}} PlanAEnregistrer */
/** Les gestes de la fenêtre « Modifier une journée » (editeur-plan-gestes.js), ajoutés par EditeurPlan.declarerPartie.
 * @typedef {{brancherLignes: function(HTMLElement): void, brancherBoutons: function(HTMLElement): void}} GestesDeLEditeur */

/** la source d'un jour préparé dans Glacis : « Préparé dans Glacis », ou celle d'avant marquée « modifié »
 * @param {string} [src] */
function sourcePrepareeDansGlacis(src) {
  if (!src) return "Préparé dans Glacis";
  return src.includes("modifié") || src.startsWith("Préparé") ? src : src + " (modifié dans Glacis)";
}
/** la source d'une journée modifiée dans la fenêtre « Modifier la journée » @param {string} [src] */
function sourceModifieeDansGlacis(src) {
  if (!src) return "Emploi du temps type modifié dans Glacis";
  return src.includes("modifié") ? src : src + " (modifié dans Glacis)";
}
/* une entrée du bilan après un changement du plan : la même si rien ne bouge, sinon une copie avec le rang et le titre
   de son activité ; pris reçoit les rangs d'après déjà attribués */
/** @param {EntreeRangee} entree @param {CreneauDuPlan[]} avant @param {CreneauDuPlan[]} apres
 *  @param {ChercheurDActivite} chercher @param {Set<number>} pris */
function entreeRecalee(entree, avant, apres, chercher, pris) {
  if (entree.id) {
    const i = apres.findIndex(creneau => creneau.id === entree.id);
    if (i >= 0)
      return i === entree.i && apres[i].titre === entree.titre ? entree : { ...entree, i, titre: apres[i].titre };
    // le plan d'après n'a pas cet identifiant (activité retirée, ou plan sans identifiants)
    return entreeRetrouvee(
      entree,
      avant.find(creneau => creneau.id === entree.id),
      avant,
      chercher,
      pris
    );
  }
  const ancien = avant[entree.i];
  if (!ancien || ancien.titre !== entree.titre) return entree;
  return entreeRetrouvee(entree, ancien, avant, chercher, pris);
}
/** l'entrée d'une activité d'avant (ancien), cherchée dans le plan d'après ; introuvable : hors du plan (rang -1)
 * @param {EntreeRangee} entree @param {CreneauDuPlan|undefined} ancien @param {CreneauDuPlan[]} avant
 * @param {ChercheurDActivite} chercher @param {Set<number>} pris */
function entreeRetrouvee(entree, ancien, avant, chercher, pris) {
  const trouve = ancien && chercher(ancien, entree.i);
  if (!trouve || autreActiviteDAvant(entree, trouve, avant)) return entree.i === -1 ? entree : { ...entree, i: -1 };
  pris.add(trouve.i);
  if (memeActivite(entree, trouve)) return entree;
  const { titre, id } = trouve.creneau;
  return { ...entree, i: trouve.i, titre, ...(id ? { id } : {}) };
}
/** l'activité trouvée porte l'identifiant d'une autre activité d'avant : ce n'est pas celle de l'entrée
 * @param {EntreeRangee} entree @param {ActiviteRetrouvee} trouve @param {CreneauDuPlan[]} avant */
function autreActiviteDAvant(entree, { creneau: { id } }, avant) {
  return entree.id && id && id !== entree.id && avant.some(creneau => creneau.id === id);
}
/** l'activité trouvée a déjà le rang, le titre et l'identifiant de l'entrée
 * @param {EntreeRangee} entree @param {ActiviteRetrouvee} trouve */
function memeActivite(entree, { i, creneau }) {
  return i === entree.i && creneau.titre === entree.titre && (creneau.id || null) === (entree.id || null);
}
/** un cahier journal à lire dans le dossier : un .docx, ni fichier temporaire de Word (« ~$ ») ni fichier caché
 * @param {string} nom @param {EntreeDeLaClasse} h @returns {h is FichierDeLaClasse} */
function estUnCahierJournal(nom, h) {
  return h.kind === "file" && /\.docx$/i.test(nom) && !nom.startsWith("~$") && !nom.startsWith(".");
}
/** Le cahier journal : lire les fichiers Word du dossier (scanner, importerFichier), enregistrer des jours préparés
 *  (enregistrerJours, enregistrerPlan), effacer un jour, recaler son bilan quand son plan change. */
const CahierJournal = {
  /** Relit les cahiers journaux dans un instant (retour sur la page : un fichier a pu changer). */
  scannerBientot() {
    clearTimeout(/** @type {{_fx?: ReturnType<typeof setTimeout>}} */ (this)._fx);
    /** @type {{_fx?: ReturnType<typeof setTimeout>}} */ (this)._fx = setTimeout(() => this.scanner(), 800);
  },
  /** Le plan d'un jour préparé dans Glacis (Préparer › Le jour, la semaine, les fiches, les documents joints) : sa source
   *  dit qu'il a été préparé ou modifié dans Glacis. @param {Date} date @param {CreneauDuPlan[]} plan les créneaux @param {boolean} [complet] le plan entier du jour (tous
   *  niveaux) */
  enregistrerPlan(date, plan, complet) {
    const src = planDuJour(date)?.source;
    this.enregistrerJours(
      { [texteDeLaDate(date)]: complet ? { plan, complet: true } : plan },
      sourcePrepareeDansGlacis(src)
    );
  },
  /** Enregistre le plan de plusieurs jours dans le cahier journal.
   *  @param {Object<string, PlanAEnregistrer>} jours par date « AAAA-MM-JJ » @param {string} source */
  enregistrerJours(jours, source) {
    assurerIdsCreneaux(); // l'emploi du temps a ses identifiants : un jour préparé reprend ceux de ses créneaux
    const copie = structuredClone(Store.get("cj"));
    copie.jours = copie.jours || {};
    const avant = Object.fromEntries(Object.keys(jours).map(cle => [cle, creneaux(dateDuTexte(cle))]));
    /* jours[k] : la liste des créneaux, ou {plan, complet:true} quand elle contient déjà ceux de tous les niveaux.
       Une liste du seul fil principal garde les créneaux propres aux autres niveaux déjà prévus ce jour-là. */
    for (const [k, journee] of Object.entries(jours)) {
      let plan = Array.isArray(journee) ? journee : journee.plan;
      if (
        !(/** @type {{complet?: boolean}} */ (journee).complet) &&
        !plan.some(creneau => creneau.niveau && creneau.niveau !== niveauxClasse()[0])
      ) {
        const premierNiveau = niveauxClasse()[0],
          avant = planComplet(dateDuTexte(k)) || [],
          autres = avant.filter(creneau => creneau.niveau && creneau.niveau !== premierNiveau);
        if (autres.length)
          plan = [...plan, ...structuredClone(autres)].sort(
            (premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)
          );
      }
      /* chaque créneau garde son identifiant ; un créneau qui n'en a pas (cahier journal Word) reprend celui du même créneau prévu ce jour-là */
      copie.jours[k] = {
        plan: Creneaux.ids(trierPlan(plan), planComplet(dateDuTexte(k)) || []),
        source,
        maj: new Date().toISOString(),
      };
    }
    EdtDonnees.ecrireCj(copie, Object.keys(jours)); // noté pour « Annuler », activité en cours gardée, puis ⚓ edt:change (Journée, Préparer, calendrier…)
    for (const k of Object.keys(jours))
      this.recalerJournal(dateDuTexte(k), avant[k], creneaux(dateDuTexte(k))).catch(e => {
        console.warn("bilan", e);
        JournalErreurs.rattrapee(e, "cahier journal : bilan recalé");
      });
  },
  /* journées enregistrées hors de l'ordre des heures (avant la 5.0.1, « ∥+ » et les échanges ne rangeaient pas la liste) :
     remises dans l'ordre, la journée en cours garde son activité, le bilan suit ses activités */
  reordonner() {
    const copie = Store.get("cj"),
      auj = texteDeLaDate(maintenant());
    let n = 0;
    for (const [k, jourPrepare] of Object.entries(copie.jours || {})) {
      const plan = jourPrepare?.plan;
      if (!plan?.length) continue;
      const trie = trierPlan(plan);
      if (trie.every((creneau, i) => creneau === plan[i])) continue;
      if (k === auj) memoriserActivite();
      this.enregistrerJours({ [k]: { plan: structuredClone(trie), complet: true } }, jourPrepare.source);
      n++;
    }
    return n;
  },
  /** revenir à l'emploi du temps pour un jour : la journée en cours garde son activité, le bilan suit ses activités
   *  @param {Date} date */
  effacerJour(date) {
    assurerIdsCreneaux();
    const k = texteDeLaDate(date),
      avant = creneaux(date),
      auj = memeJour(date, maintenant());
    if (auj) memoriserActivite();
    const copie = structuredClone(Store.get("cj"));
    if (copie.jours) delete copie.jours[k];
    EdtDonnees.ecrireCj(copie, [k]);
    this.recalerJournal(date, avant, creneaux(date)).catch(e => {
      console.warn("bilan", e);
      JournalErreurs.rattrapee(e, "cahier journal : bilan recalé");
    });
  },
  /* le bilan d'un jour (deroule.journal) se rattache à chaque activité par son identifiant (entreeBilan, deroule.js) :
     après un changement du plan (activité retirée, déplacée, renommée), chaque entrée reprend le rang et le titre de son activité.
     Une entrée écrite avant les identifiants retrouve son activité par son rang, son titre et son horaire, et en prend l'identifiant.
     Une activité retirée garde sa note hors du plan (rang -1), pour le rapport. */
  /** @param {Date} date @param {?CreneauDuPlan[]} avant @param {?CreneauDuPlan[]} apres */
  async recalerJournal(date, avant, apres) {
    if (!avant?.length || !apres) return;
    const k = Store.cleJour(date),
      auj = memeJour(date, maintenant()),
      j = auj ? jour() : await Store.lireCle(k),
      journal = /** @type {EntreeRangee[]|undefined} */ (j?.deroule?.journal);
    if (!journal?.length) return;
    const pris = new Set(
      journal
        .filter(entree => entree.id)
        .map(entree => apres.findIndex(creneau => creneau.id === entree.id))
        .filter(i => i >= 0)
    );
    /* l'activité d'après qui correspond à l'activité a d'avant (rang i) : même titre et même début, même titre au plus près, même horaire et même matière */
    const chercher = (/** @type {CreneauDuPlan} */ activite, /** @type {number} */ indexDepart) => {
      const candidats = apres.map((creneau, i) => ({ creneau, i })).filter(candidat => !pris.has(candidat.i)),
        loin = (/** @type {ActiviteRetrouvee} */ x) => Math.abs(x.i - indexDepart);
      const memeTitre = candidats.filter(({ creneau }) => creneau.titre === activite.titre);
      return (
        memeTitre.find(({ creneau }) => creneau.debut === activite.debut) ||
        memeTitre.sort((premier, second) => loin(premier) - loin(second))[0] ||
        candidats.find(
          ({ creneau }) =>
            creneau.debut === activite.debut &&
            creneau.type === activite.type &&
            !avant.some(creneauAvant => creneauAvant.titre === creneau.titre)
        )
      );
    };
    const nouveauJournal = journal.map(entree => entreeRecalee(entree, avant, apres, chercher, pris));
    /* une entrée qui ne bouge pas reste le même objet : rien à écrire si toutes sont restées */
    if (nouveauJournal.every((entree, i) => entree === journal[i])) return;
    const jourRelu = auj ? jour() : (await Store.lireCle(k)) || j;
    Deroule.enregistrer({ ...structuredClone(jourRelu.deroule || {}), journal: nouveauJournal }, date);
    /** @type {function(): void} */ (EcranJournee.oublierBilan)();
    if (auj) /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  },
  /* un cahier journal Word ne porte pas tout : documents joints, rituel rattaché, icône choisie, suite reportée.
     À la lecture, chaque activité reconnue (même titre) les reprend de ce qui était prévu ce jour-là. */
  CHAMPS_APP: /** @type {Array<"ressources"|"compte"|"report"|"modifType">} */ ([
    "ressources",
    "compte",
    "report",
    "modifType",
  ]),
  /** Reprend les champs de l'ancien plan qui manquent au nouveau.
   *  @param {CreneauLu[]} nouveaux @param {CreneauDuPlan[]} avant @returns {CreneauLu[]} */
  garderExtras(nouveaux, avant) {
    const pris = new Set(),
      meme = (/** @type {CreneauLu} */ ancien, /** @type {CreneauLu} */ nouveau) =>
        texteDeRecherche(ancien.titre) === texteDeRecherche(nouveau.titre) &&
        (ancien.niveau || "") === (nouveau.niveau || "");
    for (const creneau of nouveaux) {
      let k = avant.findIndex((ancien, i) => !pris.has(i) && meme(ancien, creneau) && ancien.debut === creneau.debut);
      if (k < 0) k = avant.findIndex((ancien, i) => !pris.has(i) && meme(ancien, creneau));
      if (k < 0) continue;
      pris.add(k);
      const ancien = avant[k];
      for (const champ of this.CHAMPS_APP)
        if (ancien[champ] !== undefined && creneau[champ] === undefined)
          /** @type {Record<string, unknown>} */ (creneau)[champ] = structuredClone(ancien[champ]); // recopié sans être lu
      if (ancien.modifType || ancien.type === creneau.type) {
        creneau.type = ancien.type;
        creneau.icone = ancien.icone;
      }
    }
    return nouveaux;
  },
  /** Importe un cahier journal depuis un fichier. @param {File} fichier @param {string} nomSource */
  async importerFichier(fichier, nomSource) {
    try {
      const jours = await lireCahierJournal(await fichier.arrayBuffer(), nomSource || fichier.name);
      const cles = Object.keys(jours).sort();
      if (!cles.length) {
        toast(
          `« ${esc(nomSource)} » : aucune journée reconnue. ` +
            `Chaque jour doit commencer par son titre (ex. « Lundi 2 novembre ») suivi de son tableau.`,
          "warn",
          10000
        );
        return 0;
      }
      for (const [k, journee] of Object.entries(jours))
        this.garderExtras(Array.isArray(journee) ? journee : journee.plan, planComplet(dateDuTexte(k)) || []);
      this.enregistrerJours(/** @type {Object<string, PlanAEnregistrer>} */ (jours), "Cahier journal : " + nomSource);
      /** @type {import("./edt-modele.js").HistoriqueDesPlans} */ (EdtDonnees.historique).oublier({ jours: cles }); // ces jours viennent du fichier Word : les changements d'avant ne s'annulent plus
      toast(
        `Cahier journal lu : ${cles.length} journée${cles.length > 1 ? "s" : ""} ` +
          `(${cles.map(cle => dateTexte(dateDuTexte(cle)).split(" ").slice(0, 2).join(" ")).join(", ")}).`,
        "",
        7000
      );
      return cles.length;
    } catch (e) {
      toast(`Lecture impossible de « ${esc(nomSource)} » : ${esc(/** @type {Error} */ (e).message)}`, "warn", 9000);
      return 0;
    }
  },
  /* les .docx déposés dans cahier-journal/ sont lus automatiquement (s'ils sont nouveaux ou modifiés) */
  async scanner() {
    if (!Store.dir) return;
    try {
      const dossier = await Store.sousDossier(["cahier-journal"], true);
      const copie = Store.get("cj");
      const vus = { ...(copie.imports || {}) };
      let n = 0;
      for await (const [nom, poignee] of dossier.entries()) {
        if (!estUnCahierJournal(nom, poignee)) continue;
        const fichier = await poignee.getFile();
        if (vus[nom] && vus[nom] >= fichier.lastModified) continue;
        if (await this.importerFichier(fichier, nom)) n++;
        vus[nom] = fichier.lastModified;
      }
      if (n || Object.keys(vus).length !== Object.keys(copie.imports || {}).length) {
        const copieJour = structuredClone(Store.get("cj"));
        copieJour.imports = vus;
        EdtDonnees.enregistrerCj(copieJour);
      }
    } catch (e) {
      console.warn("cahier journal", e);
      JournalErreurs.rattrapee(e, "cahier journal : lecture des cahiers déposés");
    }
  },
};
Cadence.chaque(600, () => {
  if (demarre) CahierJournal.scanner();
});
/* le cahier journal Word est relu quand on revient dans Glacis (après l'avoir enregistré dans Word) */
window.addEventListener("focus", () => {
  if (demarre) {
    CahierJournal.scannerBientot();
  }
});
Crochets.sur("dossier:branche", () => {
  try {
    CahierJournal.reordonner();
  } catch (e) {
    console.warn("cahier journal", e);
    JournalErreurs.rattrapee(e, "cahier journal : remise en ordre");
  }
});

/* ---------- Modifier une journée ---------- */
/** La fenêtre « Modifier une journée » : les activités d'un jour, à modifier ligne par ligne, puis Enregistrer. */
const EditeurPlan = {
  /** Le jour modifié (posé par ouvrir avant tout dessin). @type {Date} */
  date: /** @type {Date} */ (/** @type {unknown} */ (null)),
  /** Les activités du jour, telles qu'on les modifie ligne par ligne. @type {CreneauDuPlan[]} */
  lignes: [],
  /** Une partie de l'objet écrite dans un autre fichier (editeur-plan-gestes.js : les gestes de la fenêtre) ajoute ses
   *  membres ; elle ne remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const [nom, membre] of Object.entries(partie)) {
      if (Object.hasOwn(this, nom))
        throw new Error(`EditeurPlan.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[nom] = membre;
    }
  },
  /** Ouvre la fenêtre de modification de la journée. @param {Date} [date] */
  ouvrir(date) {
    const auj = maintenant();
    this.date = date || (Calendrier.estEcole(auj) ? auj : prochainJourDeClasse(auj) || auj);
    this.charger();
    Panneaux.fermer("plan");
    Panneaux.ouvrir("plan", { titre: "Modifier la journée", icone: "crayonEdit", largeur: 76, h: 46 }, bouton => {
      /** @type {{corps?: HTMLElement}} */ (this).corps = bouton;
      this.rendre();
    });
  },
  /** Reprend les activités du jour modifié (sa journée préparée, sinon l'emploi du temps type). */
  charger() {
    this.lignes = structuredClone(planComplet(this.date) || edtType(this.date) || []);
  },
  /** Passe au jour précédent ou suivant. @param {number} sens -1 ou 1 */
  changerJour(sens) {
    let jourVise = new Date(this.date);
    for (let k = 0; k < 30; k++) {
      jourVise = ajouterJours(jourVise, sens);
      if (Calendrier.estEcole(jourVise)) break;
    }
    this.date = jourVise;
    this.charger();
    this.rendre();
  },
  /** Dessine la fenêtre de modification de la journée. */
  rendre() {
    const corps = /** @type {HTMLElement} */ (/** @type {{corps?: HTMLElement}} */ (this).corps),
      plan = planDuJour(this.date);
    corps.innerHTML = html`${this.html(plan)}`;
    corps
      .querySelectorAll(/** @type {"button"} */ ("[data-decalage-jour]"))
      .forEach(
        element => (element.onclick = () => this.changerJour(+(/** @type {string} */ (element.dataset.decalageJour))))
      );
    /* les gestes sont une partie déclarée à côté (editeur-plan-gestes.js) : l'objet ne les montre pas lui-même */
    /** @type {GestesDeLEditeur} */ (/** @type {unknown} */ (this)).brancherLignes(corps);
    /** @type {GestesDeLEditeur} */ (/** @type {unknown} */ (this)).brancherBoutons(corps);
  },
  /* le choix du niveau d'une activité (cours double, ou activité qui a déjà un niveau) */
  /** @param {CreneauDuPlan} creneau */
  niveauDeLaLigneHtml(creneau) {
    if (!(coursDouble() || creneau.niveau)) return "";
    const niveaux = [...new Set([...niveauxClasse(), ...(creneau.niveau ? [creneau.niveau] : [])])];
    const options = niveaux.map(
      valeur => html`<option${creneau.niveau === valeur ? html` selected` : ""}>${valeur}</option>`
    );
    return html`<select data-champ="niveau" class="editeurNiveauCreneau" title="Pour quel niveau ? (toute la classe, ou un seul niveau : \
plusieurs activités peuvent alors avoir lieu en même temps)"><option value="">Tous</option>${options}</select>`;
  },
  /* une ligne de la fenêtre : horaires, niveau, matière, activité, séance, matériel, puis monter, descendre, retirer */
  /** @param {number} i @param {CreneauDuPlan} creneau */
  ligneHtml(i, creneau) {
    const types = Object.entries(typesActivites()).map(
      ([cle, type]) => html`<option value="${cle}" ${creneau.type === cle ? html`selected` : ""}>${type.nom}</option>`
    );
    return html`<div class="ligneCreneauEditeur${creneau.type === "pause" ? " creneauPause" : ""}${creneau.parallele ? " enParallele" : ""}" data-indice="${i}" data-rang-creneau="${i}">
          ${creneau.type === "pause" ? html`<span></span>` : Creneaux.poignee}<input type="time" value="${creneau.debut}" data-champ="debut"><input type="time" value="${creneau.fin}" data-champ="fin">
          ${this.niveauDeLaLigneHtml(creneau)}
          <select data-champ="type">${types}</select>
          <input type="text" value="${creneau.titre}" data-champ="titre" placeholder="Activité">
          <input type="text" value="${creneau.contenu || ""}" data-champ="contenu" placeholder="Séance du jour (facultatif)">
          <input type="text" value="${creneau.materiel || ""}" data-champ="materiel" placeholder="Matériel">
          <button class="btn" data-deplacement="-1" title="Un créneau plus tôt">${svg("haut")}</button>\
<button class="btn" data-deplacement="1" title="Un créneau plus tard">${svg("bas")}</button>\
<button class="btn" data-retirer title="Supprimer">${svg("fermer")}</button></div>`;
  },
  /* la journée : jour précédent et suivant, une ligne par activité (horaires, niveau, matière, titre, séance, matériel),
     les boutons du bas ; p : la journée préparée de ce jour (ou rien : l'emploi du temps type) */
  /** @param {?import("./edt-modele.js").JourPrepare} plan */
  html(plan) {
    const aideDuCoursDoubleHtml = coursDouble()
      ? html`<span class="small">Une activité pour un seul niveau peut avoir lieu en même temps qu'une autre, avec ses propres horaires.</span>`
      : "";
    const lignes = Creneaux.html(this.lignes, (i, creneau) => this.ligneHtml(i, creneau));
    return html`<div class="editeurDeJournee">
      <div class="enTeteNavigation"><button class="btn" data-decalage-jour="-1">‹</button><b>${majuscule(dateTexte(this.date))}</b><button class="btn" data-decalage-jour="1">›</button>
        <span class="small">${plan ? plan.source || "Journée modifiée" : "Emploi du temps type"}</span></div>
      <div class="listeCreneauxEditeur">${lignes}</div>
      <div class="rangeeBoutonsBas">
        <button class="btn" id="boutonAjouterActivite">+ Ajouter une activité</button>${aideDuCoursDoubleHtml}
        <button class="btn" id="boutonImporterCahierJournal">${svg("fichier")} Importer un cahier journal (.docx)…</button>\
<input type="file" id="champFichierCahierJournal" accept=".docx" class="hidden">
        ${plan && html`<button class="btn" id="boutonEmploiDuTempsType">Revenir à l'emploi du temps type</button>`}
        <span style="flex:1"></span>
        <button class="btn" id="boutonAnnulerJournee">Annuler</button><button class="btn actionPrincipale" id="boutonEnregistrerJournee">Enregistrer</button></div></div>`;
  },
  /* la journée écrite, puis la Journée (écran du soir) et l'onglet Préparer se redessinent */
  enregistrer() {
    this.ecrireJour();
    if (vue === "prep") rendreVueActuelle(); // Préparer (sa vue, declarerVue : Preparer.rendre)
  }, // la Journée suit (⚓ edt:change)
  ecrireJour() {
    const liste = this.lignes
      .filter(creneau => creneau.titre.trim() && creneau.debut && creneau.fin)
      .map(creneau => ({ ...creneau, titre: creneau.titre.trim() }))
      .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
    const mauvais = liste.find(creneau => minutesDepuisMinuit(creneau.fin) <= minutesDepuisMinuit(creneau.debut));
    if (mauvais) return toast(`« ${esc(mauvais.titre)} » : l'heure de fin doit être après l'heure de début.`, "warn");
    const chev = Creneaux.conflit(liste);
    const src = planDuJour(this.date)?.source;
    memoriserActivite();
    CahierJournal.enregistrerJours(
      { [texteDeLaDate(this.date)]: { plan: liste, complet: true } },
      sourceModifieeDansGlacis(src)
    );
    realignerDeroule();
    Panneaux.fermer("plan");
    if (chev)
      toast(
        `Journée enregistrée. Attention : « ${esc(chev.titre)} » commence avant la fin d'une autre activité` +
          `${chev.niveau ? " du " + chev.niveau : ""} (pour deux activités en même temps, ` +
          `glissez l'une sur le bord droit de l'autre).`,
        "warn"
      );
    else toast("Journée enregistrée.", "");
  },
};

Dossier.declarerSuite("cahiers", () => CahierJournal.scanner());

export { CahierJournal, EditeurPlan };
