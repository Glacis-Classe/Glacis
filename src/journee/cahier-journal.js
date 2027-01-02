/* Le cahier journal : les jours préparés lus dans les cahiers journaux Word du dossier (CJ : lecture, réordonner, effacer
   un jour, recaler le bilan d'un jour dont le plan change) et la fenêtre « Modifier une journée » (EditeurPlan ; ses gestes sont dans editeur-plan-gestes.js).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js), le déroulé (deroule.js : Deroule, EcranJournee), la
     relecture des fichiers Word (relecture-du-cahier.js, remarques-de-lecture.js), ce que Glacis savait d'un jour
     (connu-du-jour.js), l'activité en cours gardée quand le plan d'aujourd'hui change (suivi-activite-en-cours.js), les
     listes de créneaux, le calendrier et les niveaux de la classe.
   Données : écrit les jours préparés par EdtDonnees.ecrireCj (Store « cj ») ; lit les fichiers .docx du sous-dossier
     « cahier-journal » ; la section « deroule » d'un jour par Deroule.enregistrer.
   Accroches : écoute « dossier:branche » et l'événement « focus » de la fenêtre (relire les cahiers), Cadence.chaque(600)
     (toutes les 10 min) ; Dossier.declarerSuite (« cahiers »).
   Pourquoi ainsi : ce qu'un cahier Word apporte se calcule à part (relecture-du-cahier.js), sans rien écrire ; il s'enregistre
     et se dit ici. L'activité en cours gardée et les gestes de la fenêtre sont à part depuis décembre 2026 (sous les
     400 lignes de code). */
import { ajouterJours, Calendrier, dateDuTexte, memeJour } from "../calendrier/calendrier.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Crochets } from "../coeur/crochets.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { phraseDesNomsChanges, rangerSansRemplacer } from "../coeur/ranger-sans-remplacer.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, majuscule, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { rendreVueActuelle, vue } from "../coeur/vues.js";
import { coursDouble, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { bilanRecale } from "./bilan-recale.js";
import { planConnu } from "./connu-du-jour.js";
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
import { matieresAProposer } from "./matieres-des-programmes.js";
import { sansLaPresencePrevue } from "./reglages-de-la-presence.js";
import {
  cahiersARelire,
  nomEtDate,
  ouvrirLeCahier,
  reprendreLeCahier,
  retenirLeCahier,
} from "./relecture-du-cahier.js";
import { phrasesDesRemarques } from "./remarques-de-lecture.js";
import { memoriserActivite, realignerDeroule } from "./suivi-activite-en-cours.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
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
/** Les cahiers (nom et date) dont la lecture a échoué, dits une fois : ils sont retentés à chaque retour dans Glacis. */
const lecturesImpossibles = new Set();
/** Les cahiers (nom et date) rouverts sans y trouver un autre contenu : inutile de les rouvrir à chaque retour dans Glacis.
 *  @type {Set<string>} */
const cahiersInchanges = new Set();
/** Dit une fois qu'un cahier ne s'ouvre pas ; rien si une version de Glacis d'avant l'avait déjà suivi.
 *  @param {File} fichier @param {Error} erreur */
function direLectureImpossible(fichier, { message }) {
  const { name: nom, lastModified: modif } = fichier,
    { imports, lectures } = Store.get("cj");
  if (lecturesImpossibles.has(nomEtDate(fichier)) || (imports?.[nom] >= modif && !lectures?.[nom])) return;
  lecturesImpossibles.add(nomEtDate(fichier));
  toast(`Lecture impossible de « ${nom} » : ${message}`, "warn", 9000);
}
/** Dit ce qu'une lecture a gardé ou n'a pas compris. @param {import("./remarques-de-lecture.js").Remarque[]} remarques */
function direLesRemarques(remarques) {
  const phrases = phrasesDesRemarques(remarques);
  if (phrases) toast(phrases, "warn", Math.min(40000, 8000 + 50 * phrases.length));
}
/** Le cahier journal : lire les fichiers Word du dossier (scanner, importerEtRanger), enregistrer des jours préparés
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
   *  @param {Object<string, PlanAEnregistrer>} jours par date « AAAA-MM-JJ » @param {string} source
   *  @param {{enseignant?: boolean}} [options] voir EdtDonnees.ecrireCj */
  enregistrerJours(jours, source, options) {
    assurerIdsCreneaux(); // l'emploi du temps a ses identifiants : un jour préparé reprend ceux de ses créneaux
    const copie = structuredClone(Store.get("cj"));
    copie.jours = copie.jours || {};
    const avant = Object.fromEntries(Object.keys(jours).map(cle => [cle, creneaux(dateDuTexte(cle))]));
    /* jours[k] : la liste des créneaux, ou {plan, complet:true} quand elle contient déjà ceux de tous les niveaux.
       Une liste du seul fil principal garde les créneaux propres aux autres niveaux déjà prévus ce jour-là. */
    for (const [k, journee] of Object.entries(jours)) {
      const connu = planConnu(k, options?.enseignant);
      let plan = Array.isArray(journee) ? journee : journee.plan;
      if (
        !(/** @type {{complet?: boolean}} */ (journee).complet) &&
        !plan.some(creneau => creneau.niveau && creneau.niveau !== niveauxClasse()[0])
      ) {
        const premierNiveau = niveauxClasse()[0],
          autres = connu.filter(creneau => creneau.niveau && creneau.niveau !== premierNiveau);
        if (autres.length)
          plan = [...plan, ...structuredClone(autres)].sort(
            (premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)
          );
      }
      /* chaque créneau garde son identifiant ; un créneau qui n'en a pas (cahier journal Word) reprend celui du même créneau prévu ce jour-là */
      copie.jours[k] = {
        plan: sansLaPresencePrevue(Creneaux.ids(trierPlan(plan), connu), edtType(dateDuTexte(k))),
        source,
        maj: new Date().toISOString(),
      };
    }
    EdtDonnees.ecrireCj(copie, Object.keys(jours), options); // noté pour « Annuler », activité en cours gardée, puis ⚓ edt:change (Journée, Préparer, calendrier…)
    for (const k of Object.keys(jours))
      this.recalerJournal(dateDuTexte(k), avant[k], creneaux(dateDuTexte(k))).catch(e => {
        console.warn("bilan", e);
        JournalErreurs.rattrapee(e, "cahier journal : bilan recalé");
      });
  },
  /* journées enregistrées hors de l'ordre des heures (avant la 5.0.1, « ∥+ » et les échanges ne rangeaient pas la liste) :
     remises dans l'ordre, la journée en cours garde son activité, le bilan suit ses activités */
  reordonner() {
    if (ModeRemplacant.actif()) return 0; // les jours de l'enseignant ne s'écrivent pas : à son retour
    const copie = Store.get("cj"),
      auj = texteDeLaDate(maintenant());
    let n = 0;
    for (const [k, jourPrepare] of Object.entries(copie.jours || {})) {
      const plan = jourPrepare?.plan;
      if (!plan?.length) continue;
      const trie = trierPlan(plan);
      if (trie.every((creneau, i) => creneau === plan[i])) continue;
      if (k === auj) memoriserActivite();
      const jours = { [k]: { plan: structuredClone(trie), complet: true } };
      this.enregistrerJours(jours, jourPrepare.source, { enseignant: true });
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
  /* après un changement du plan d'un jour, son bilan suit ses activités (bilan-recale.js) */
  /** @param {Date} date @param {?CreneauDuPlan[]} avant @param {?CreneauDuPlan[]} apres */
  async recalerJournal(date, avant, apres) {
    if (!avant?.length || !apres) return;
    const k = Store.cleJour(date),
      auj = memeJour(date, maintenant()),
      j = auj ? jour() : await Store.lireCle(k),
      journal = /** @type {import("./deroule.js").EntreeDuJournal[]|undefined} */ (j?.deroule?.journal);
    if (!journal?.length) return;
    const aPart = (planComplet(date) || []).filter(creneau => creneau.niveau && creneau.niveau !== niveauxClasse()[0]),
      nouveauJournal = bilanRecale(journal, { avant, apres, aPart });
    /* une entrée qui ne bouge pas reste le même objet : rien à écrire si toutes sont restées */
    if (nouveauJournal.every((entree, i) => entree === journal[i])) return;
    const jourRelu = auj ? jour() : (await Store.lireCle(k)) || j;
    Deroule.enregistrer({ ...structuredClone(jourRelu.deroule || {}), journal: nouveauJournal }, date);
    /** @type {function(): void} */ (EcranJournee.oublierBilan)();
    if (auj) /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  },
  /** Lit un cahier choisi par l'enseignant lui-même : il est suivi en entier, et « Annuler » de Préparer le défait.
   *  @param {File} fichier @param {string} nom
   *  @returns {Promise<?import("./edt-modele.js").LectureDUnCahier>} rien si le cahier n'a donné aucune journée */
  async importer(fichier, nom) {
    if (ModeRemplacant.actif()) return null; // un remplaçant n'importe rien dans la classe de l'enseignant
    try {
      const cahier = await ouvrirLeCahier(fichier, nom, fichier.lastModified);
      assurerIdsCreneaux();
      const repris = reprendreLeCahier(cahier, { toutSuivre: true });
      await /** @type {import("./edt-modele.js").HistoriqueDesPlans} */ (EdtDonnees.historique).lot(
        "Import d'un cahier journal",
        async () => this.enregistrerLesLus(repris.jours)
      );
      direLesRemarques(repris.remarques);
      return Object.keys(repris.jours).length ? repris.lecture : null;
    } catch (e) {
      toast(`Lecture impossible de « ${nom} » : ${/** @type {Error} */ (e).message}`, "warn", 9000);
      return null;
    }
  },
  /** Enregistre les journées qu'un cahier apporte, et les annonce.
   *  @param {import("./relecture-du-cahier.js").CahierRepris["jours"]} jours */
  enregistrerLesLus(jours) {
    const cles = Object.keys(jours).sort();
    for (const cle of cles) this.enregistrerJours({ [cle]: jours[cle] }, jours[cle].source, { enseignant: true });
    if (!cles.length) return;
    const noms = cles.map(cle => dateTexte(dateDuTexte(cle)).split(" ").slice(0, 2).join(" "));
    toast(`Cahier journal lu : ${cles.length} journée${cles.length > 1 ? "s" : ""} (${noms.join(", ")}).`, "", 7000);
  },
  /** Suit un cahier relu tout seul. Pendant un remplacement, ce qu'il faut en dire attend le retour de l'enseignant.
   *  @param {import("./relecture-du-cahier.js").CahierRepris} repris */
  suivre({ jours, remarques }) {
    this.enregistrerLesLus(jours);
    // ces jours viennent du fichier Word : les changements d'avant ne s'annulent plus
    /** @type {import("./edt-modele.js").HistoriqueDesPlans} */ (EdtDonnees.historique).oublier({
      jours: Object.keys(jours),
    });
    if (!ModeRemplacant.actif()) return direLesRemarques(remarques);
    if (remarques.length) this.garderPourLeRetour([...(Store.get("cj").aDire ?? []), ...remarques]);
  },
  /** Retient ce qu'il faudra dire à l'enseignant ; une liste vide l'efface.
   *  @param {import("./remarques-de-lecture.js").Remarque[]} remarques */
  garderPourLeRetour(remarques) {
    const { aDire: _dites, ...cahier } = structuredClone(Store.get("cj"));
    EdtDonnees.enregistrerCj(remarques.length ? { ...cahier, aDire: remarques } : cahier, { enseignant: true });
  },
  /** « Importer un cahier journal » : le fichier est lu, puis copié dans le dossier « cahier-journal » s'il y en a un, sans
   *  remplacer un autre cahier du même nom. La copie est notée comme déjà lue. @param {File} fichier */
  async importerEtRanger(fichier) {
    const lecture = await this.importer(fichier, fichier.name);
    if (!lecture || !Store.dir) return;
    try {
      const range = await rangerSansRemplacer(await Store.sousDossier(["cahier-journal"], true), fichier),
        nomChange = phraseDesNomsChanges([range]);
      this.noterLaLecture(range.nom, range.modif, lecture);
      if (nomChange) toast(`${nomChange} C'est lui qu'il faut modifier désormais.`, "warn", 12000);
    } catch (e) {
      JournalErreurs.rattrapee(e, "cahier journal : copie de " + fichier.name + " dans le dossier");
    }
  },
  /** Note qu'un cahier du dossier est lu : sa date, et ce qu'il disait. @param {string} nom @param {number} modif
   *  @param {import("./edt-modele.js").LectureDUnCahier} [lecture] absente : il dit toujours la même chose */
  noterLaLecture(nom, modif, lecture) {
    const copie = structuredClone(Store.get("cj"));
    copie.imports = { ...copie.imports, [nom]: modif };
    if (lecture) copie.lectures = { ...copie.lectures, [nom]: lecture };
    EdtDonnees.enregistrerCj(copie, { enseignant: true });
  },
  /** Relit tout seul les cahiers déposés dans cahier-journal/, s'ils sont nouveaux ou modifiés. */
  async scanner() {
    if (!Store.dir) return;
    const { aDire } = Store.get("cj");
    if (aDire?.length && !ModeRemplacant.actif()) {
      direLesRemarques(aDire);
      this.garderPourLeRetour([]);
    }
    try {
      const dossier = await Store.sousDossier(["cahier-journal"], true),
        fichiers = await cahiersARelire(dossier, cahiersInchanges);
      for (const fichier of fichiers) await this.relire(fichier);
    } catch (e) {
      console.warn("cahier journal", e);
      JournalErreurs.rattrapee(e, "cahier journal : lecture des cahiers déposés");
    }
  },
  /** Relit un cahier du dossier. Un cahier qui ne s'ouvre pas (copie en cours, fichier abîmé) n'est pas noté : il sera relu.
   *  @param {File} fichier */
  async relire(fichier) {
    const { name: nom, lastModified: modif } = fichier,
      dossier = Store.dir;
    try {
      const cahier = await ouvrirLeCahier(fichier, nom, modif);
      if (Store.dir !== dossier) return; // le dossier d'une autre classe a été relié pendant la lecture
      assurerIdsCreneaux();
      const { imports, lectures } = Store.get("cj"),
        dejaNote = imports?.[nom] >= modif;
      if (lectures?.[nom]?.contenu === cahier.contenu) {
        // une copie plus ancienne ne se note pas : deux postes qui n'ont pas la même date l'écriraient à tour de rôle
        if (dejaNote) cahiersInchanges.add(nomEtDate(fichier));
        else this.noterLaLecture(nom, modif);
        return;
      }
      // déjà suivi par une version de Glacis qui ne retenait pas ce qu'il disait : il n'apporte rien
      if (dejaNote && !lectures?.[nom]) return this.noterLaLecture(nom, modif, retenirLeCahier(cahier));
      const repris = reprendreLeCahier(cahier);
      this.suivre(repris);
      this.noterLaLecture(nom, modif, repris.lecture);
    } catch (erreur) {
      direLectureImpossible(fichier, /** @type {Error} */ (erreur));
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
  cahiersInchanges.clear(); // un autre dossier peut avoir un cahier du même nom et de la même date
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
    const types = matieresAProposer(typesActivites(), creneau.type).map(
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
  /** Le bouton qui efface les changements de ce jour : l'emploi du temps type revient ; en mode remplaçant, le programme
   *  de l'enseignant, que ce mode ne remplace jamais. @param {?import("./edt-modele.js").JourPrepare} plan */
  boutonRevenirHtml(plan) {
    const remplacant = ModeRemplacant.actif(),
      change = remplacant ? TravailRemplacant.programme(texteDeLaDate(this.date)) : plan,
      texte = remplacant ? "Revenir au programme de l'enseignant" : "Revenir à l'emploi du temps type";
    return change ? html`<button class="btn" id="boutonEmploiDuTempsType">${texte}</button>` : "";
  },
  /** Le bouton qui lit un cahier journal Word ; un remplaçant n'importe rien dans la classe de l'enseignant. */
  boutonImporterHtml() {
    if (ModeRemplacant.actif()) return "";
    return html`<button class="btn" id="boutonImporterCahierJournal">${svg("fichier")} Importer un cahier journal (.docx)…</button>\
<input type="file" id="champFichierCahierJournal" accept=".docx" class="hidden">`;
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
        ${this.boutonImporterHtml()}
        ${this.boutonRevenirHtml(plan)}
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
    if (mauvais) return toast(`« ${mauvais.titre} » : l'heure de fin doit être après l'heure de début.`, "warn");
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
        `Journée enregistrée. Attention : « ${chev.titre} » commence avant la fin d'une autre activité` +
          `${chev.niveau ? " du " + chev.niveau : ""} (pour deux activités en même temps, ` +
          `glissez l'une sur le bord droit de l'autre).`,
        "warn"
      );
    else toast("Journée enregistrée.", "");
  },
};

Dossier.declarerSuite("cahiers", () => CahierJournal.scanner());

export { CahierJournal, EditeurPlan };
