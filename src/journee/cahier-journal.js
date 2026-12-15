/* Le cahier journal : les jours préparés lus dans les cahiers journaux Word du dossier (CJ : lecture, réordonner, effacer
   un jour, recaler le bilan d'un jour dont le plan change, garder ce que Word ne porte pas), l'activité en cours gardée
   quand le plan d'aujourd'hui change (memoriserActivite, realignerDeroule) et la fenêtre « Modifier une journée »
   (EditeurPlan).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js), le déroulé (deroule.js : Deroule, EcranJournee), la
     lecture tolérante des fichiers Word (cahier-journal-word.js : lireCahierJournal), les listes de créneaux, le
     calendrier et les niveaux de la classe ; s'inscrit auprès du modèle (EdtDonnees.declarerSuivi).
   Données : écrit les jours préparés par EdtDonnees.ecrireCj (Store « cj ») ; lit les fichiers .docx du sous-dossier
     « cahier-journal » ; la section « deroule » d'un jour par Deroule.enregistrer.
   Accroches : écoute « dossier:branche » et l'événement « focus » de la fenêtre (relire les cahiers), Cadence.chaque(600)
     (toutes les 10 min) ; Dossier.declarerSuite (« cahiers »).
   Pourquoi ainsi : texteNoeud, paragraphes et heures (lecture des fichiers Word) sont dans cahier-journal-word.js, et la
     relecture au retour dans Glacis ici : les deux modules ne s'importent pas l'un l'autre. */
import { Crochets } from "../coeur/crochets.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { $, esc } from "../coeur/page.js";
import {
  dateTexte,
  heureVers,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { rendreVueActuelle, vue } from "../coeur/vues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { ajouterJours, Calendrier, dateDuTexte, memeJour } from "../calendrier/calendrier.js";
import { coursDouble, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Creneaux, GlisserC } from "./glisser-creneaux.js";
import {
  assurerIdsCreneaux,
  creneaux,
  devinerType,
  EdtDonnees,
  edtType,
  planComplet,
  planDuJour,
  prochainJourDeClasse,
  trierPlan,
  typesActivites,
} from "./edt-modele.js";
import { Deroule, EcranJournee, etatJournee } from "./deroule.js";
import { lireCahierJournal } from "./cahier-journal-word.js";

/* la source d'un jour préparé dans Glacis : « Préparé dans Glacis », ou celle d'avant marquée « modifié » */
function sourcePrepareeDansGlacis(src) {
  if (!src) return "Préparé dans Glacis";
  return src.includes("modifié") || src.startsWith("Préparé") ? src : src + " (modifié dans Glacis)";
}
/* la source d'une journée modifiée dans la fenêtre « Modifier la journée » */
function sourceModifieeDansGlacis(src) {
  if (!src) return "Emploi du temps type modifié dans Glacis";
  return src.includes("modifié") ? src : src + " (modifié dans Glacis)";
}
/* une entrée du bilan après un changement du plan : la même si rien ne bouge, sinon une copie avec le rang et le titre
   de son activité ; pris reçoit les rangs d'après déjà attribués */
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
/* l'entrée d'une activité d'avant (ancien), cherchée dans le plan d'après ; introuvable : hors du plan (rang -1) */
function entreeRetrouvee(entree, ancien, avant, chercher, pris) {
  const trouve = ancien && chercher(ancien, entree.i);
  if (!trouve || autreActiviteDAvant(entree, trouve, avant)) return entree.i === -1 ? entree : { ...entree, i: -1 };
  pris.add(trouve.i);
  if (memeActivite(entree, trouve)) return entree;
  return { ...entree, i: trouve.i, titre: trouve.s.titre, ...(trouve.s.id ? { id: trouve.s.id } : {}) };
}
/* l'activité trouvée porte l'identifiant d'une autre activité d'avant : ce n'est pas celle de l'entrée */
function autreActiviteDAvant(entree, trouve, avant) {
  return entree.id && trouve.s.id && trouve.s.id !== entree.id && avant.some(creneau => creneau.id === trouve.s.id);
}
/* l'activité trouvée a déjà le rang, le titre et l'identifiant de l'entrée */
function memeActivite(entree, trouve) {
  return trouve.i === entree.i && trouve.s.titre === entree.titre && (trouve.s.id || null) === (entree.id || null);
}
/* un cahier journal à lire dans le dossier : un .docx, ni fichier temporaire de Word (« ~$ ») ni fichier caché */
function estUnCahierJournal(nom, h) {
  return h.kind === "file" && /\.docx$/i.test(nom) && !nom.startsWith("~$") && !nom.startsWith(".");
}
/** Le cahier journal : lire les fichiers Word du dossier (scanner, importerFichier), enregistrer des jours préparés
 *  (enregistrerJours, enregistrerPlan), effacer un jour, recaler son bilan quand son plan change. */
const CahierJournal = {
  /** Relit les cahiers journaux dans un instant (retour sur la page : un fichier a pu changer). */
  scannerBientot() {
    clearTimeout(this._fx);
    this._fx = setTimeout(() => this.scanner(), 800);
  },
  /** Le plan d'un jour préparé dans Glacis (Préparer › Le jour, la semaine, les fiches, les documents joints) : sa source
   *  dit qu'il a été préparé ou modifié dans Glacis. @param {Date} d @param {object[]} plan les créneaux @param {boolean} [complet] le plan entier du jour (tous
   *  niveaux) */
  enregistrerPlan(date, plan, complet) {
    const src = planDuJour(date)?.source;
    this.enregistrerJours(
      { [texteDeLaDate(date)]: complet ? { plan, complet: true } : plan },
      sourcePrepareeDansGlacis(src)
    );
  },
  /** Enregistre le plan de plusieurs jours dans le cahier journal. */
  enregistrerJours(jours, source) {
    assurerIdsCreneaux(); // l'emploi du temps a ses identifiants : un jour préparé reprend ceux de ses créneaux
    const copie = structuredClone(Store.get("cj"));
    copie.jours = copie.jours || {};
    const avant = Object.fromEntries(Object.keys(jours).map(cle => [cle, creneaux(dateDuTexte(cle))]));
    /* jours[k] : la liste des créneaux, ou {plan, complet:true} quand elle contient déjà ceux de tous les niveaux.
       Une liste du seul fil principal garde les créneaux propres aux autres niveaux déjà prévus ce jour-là. */
    for (const [k, x] of Object.entries(jours)) {
      let plan = Array.isArray(x) ? x : x.plan;
      if (!x.complet && !plan.some(creneau => creneau.niveau && creneau.niveau !== niveauxClasse()[0])) {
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
    for (const [k, x] of Object.entries(copie.jours || {})) {
      const plan = x?.plan;
      if (!plan?.length) continue;
      const trie = trierPlan(plan);
      if (trie.every((creneau, i) => creneau === plan[i])) continue;
      if (k === auj) memoriserActivite();
      this.enregistrerJours({ [k]: { plan: structuredClone(trie), complet: true } }, x.source);
      n++;
    }
    return n;
  },
  /* revenir à l'emploi du temps pour un jour : la journée en cours garde son activité, le bilan suit ses activités */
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
  async recalerJournal(date, avant, apres) {
    if (!avant?.length || !apres) return;
    const k = Store.cleJour(date),
      auj = memeJour(date, maintenant()),
      j = auj ? jour() : await Store.lireCle(k),
      journal = j?.deroule?.journal;
    if (!journal?.length) return;
    const pris = new Set(
      journal
        .filter(entree => entree.id)
        .map(entree => apres.findIndex(creneau => creneau.id === entree.id))
        .filter(i => i >= 0)
    );
    /* l'activité d'après qui correspond à l'activité a d'avant (rang i) : même titre et même début, même titre au plus près, même horaire et même matière */
    const chercher = (activite, indexDepart) => {
      const candidats = apres.map((creneau, i) => ({ s: creneau, i })).filter(candidat => !pris.has(candidat.i)),
        loin = x => Math.abs(x.i - indexDepart);
      return (
        candidats.find(candidat => candidat.s.titre === activite.titre && candidat.s.debut === activite.debut) ||
        candidats
          .filter(candidat => candidat.s.titre === activite.titre)
          .sort((premier, second) => loin(premier) - loin(second))[0] ||
        candidats.find(
          candidat =>
            candidat.s.debut === activite.debut &&
            candidat.s.type === activite.type &&
            !avant.some(creneauAvant => creneauAvant.titre === candidat.s.titre)
        )
      );
    };
    const nouveauJournal = journal.map(entree => entreeRecalee(entree, avant, apres, chercher, pris));
    /* une entrée qui ne bouge pas reste le même objet : rien à écrire si toutes sont restées */
    if (nouveauJournal.every((entree, i) => entree === journal[i])) return;
    const jourRelu = auj ? jour() : (await Store.lireCle(k)) || j;
    Deroule.enregistrer({ ...structuredClone(jourRelu.deroule || {}), journal: nouveauJournal }, date);
    EcranJournee.oublierBilan();
    if (auj) EcranJournee.rendre(true);
  },
  /* un cahier journal Word ne porte pas tout : documents joints, rituel rattaché, icône choisie, suite reportée.
     À la lecture, chaque activité reconnue (même titre) les reprend de ce qui était prévu ce jour-là. */
  CHAMPS_APP: ["ressources", "compte", "report", "modifType"],
  /** Reprend les champs de l'ancien plan qui manquent au nouveau. */
  garderExtras(nouveaux, avant) {
    const pris = new Set(),
      meme = (ancien, nouveau) =>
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
          creneau[champ] = structuredClone(ancien[champ]);
      if (ancien.modifType || ancien.type === creneau.type) {
        creneau.type = ancien.type;
        creneau.icone = ancien.icone;
      }
    }
    return nouveaux;
  },
  /** Importe un cahier journal depuis un fichier. */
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
      for (const [k, x] of Object.entries(jours))
        this.garderExtras(Array.isArray(x) ? x : x.plan, planComplet(dateDuTexte(k)) || []);
      this.enregistrerJours(jours, "Cahier journal : " + nomSource);
      EdtDonnees.historique.oublier({ jours: cles }); // ces jours viennent du fichier Word : les changements d'avant ne s'annulent plus
      toast(
        `Cahier journal lu : ${cles.length} journée${cles.length > 1 ? "s" : ""} ` +
          `(${cles.map(cle => dateTexte(dateDuTexte(cle)).split(" ").slice(0, 2).join(" ")).join(", ")}).`,
        "",
        7000
      );
      return cles.length;
    } catch (e) {
      toast(`Lecture impossible de « ${esc(nomSource)} » : ${esc(e.message)}`, "warn", 9000);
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
      for await (const [nom, h] of dossier.entries()) {
        if (!estUnCahierJournal(nom, h)) continue;
        const fichier = await h.getFile();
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

/* garde l'activité en cours après une modification du plan d'aujourd'hui : on la retrouve par son identifiant (à défaut
   par son titre) et le pointeur de la journée (deroule.cur, journee/deroule.js) la suit à son nouveau rang, avec son
   heure de début */
let _actAvant = null;
/** Retient l'activité en cours avant un changement de plan. */
function memoriserActivite() {
  const e = etatJournee(),
    creneau = e.type === "cours" && !e.apercu && e.pointeur ? e.sl[e.i] : null;
  _actAvant = creneau ? { id: creneau.id, titre: creneau.titre, debut: e.debut } : null;
}
/* le rang de l'activité retenue dans le plan : par son identifiant, à défaut par son titre (-1 : disparue) */
function rangDeLActivite(plan, avant) {
  let i = avant.id ? plan.findIndex(creneau => creneau.id === avant.id) : -1;
  if (i < 0) i = plan.findIndex(creneau => creneau.titre === avant.titre);
  return i;
}
/* le pointeur de la journée est déjà en face de l'activité (même rang, même titre, même identifiant) */
function dejaEnFace(courant, creneau, i) {
  return courant.i === i && courant.titre === creneau.titre && (courant.id || null) === (creneau.id || null);
}
/** Remet le déroulé en face des activités après un changement de plan. */
function realignerDeroule() {
  const avant = _actAvant;
  _actAvant = null;
  if (!avant) return;
  const plan = creneaux(maintenant());
  if (!plan) return;
  const i = rangDeLActivite(plan, avant);
  const etatDeroule = structuredClone(jour().deroule),
    courant = etatDeroule?.enCours;
  if (i < 0 || !courant || courant.fin) return;
  if (dejaEnFace(courant, plan[i], i)) return;
  etatDeroule.enCours = {
    ...courant,
    i,
    titre: plan[i].titre,
    depuis: avant.debut ? avant.debut.toISOString() : courant.depuis,
  };
  if (plan[i].id) etatDeroule.enCours.id = plan[i].id;
  else delete etatDeroule.enCours.id;
  delete etatDeroule.force;
  Deroule.enregistrer(etatDeroule);
}

/* l'emploi du temps et les jours préparés s'écrivent par EdtDonnees (edt-modele.js), qui appelle ce suivi autour de
   l'écriture du plan d'aujourd'hui (edt-modele.js n'importe pas ce module) */
EdtDonnees.declarerSuivi({ memoriser: memoriserActivite, realigner: realignerDeroule });

/* ---------- Modifier une journée ---------- */
/** La fenêtre « Modifier une journée » : les activités d'un jour, à modifier ligne par ligne, puis Enregistrer. */
const EditeurPlan = {
  date: null,
  lignes: [],
  /** Ouvre la fenêtre de modification de la journée. */
  ouvrir(date) {
    const auj = maintenant();
    this.date = date || (Calendrier.estEcole(auj) ? auj : prochainJourDeClasse(auj) || auj);
    this.charger();
    Panneaux.fermer("plan");
    Panneaux.ouvrir("plan", { titre: "Modifier la journée", icone: "crayonEdit", largeur: 76, h: 46 }, bouton => {
      this.corps = bouton;
      this.rendre();
    });
  },
  charger() {
    this.lignes = structuredClone(planComplet(this.date) || edtType(this.date) || []);
  },
  /** Passe au jour précédent ou suivant. */
  changerJour(sens) {
    let x = new Date(this.date);
    for (let k = 0; k < 30; k++) {
      x = ajouterJours(x, sens);
      if (Calendrier.estEcole(x)) break;
    }
    this.date = x;
    this.charger();
    this.rendre();
  },
  /** Dessine la fenêtre de modification de la journée. */
  rendre() {
    const corps = this.corps,
      plan = planDuJour(this.date);
    corps.innerHTML = this.html(plan);
    corps
      .querySelectorAll("[data-decalage-jour]")
      .forEach(element => (element.onclick = () => this.changerJour(+element.dataset.decalageJour)));
    this.brancherLignes(corps);
    this.brancherBoutons(corps);
  },
  /* le choix du niveau d'une activité (cours double, ou activité qui a déjà un niveau) */
  niveauDeLaLigneHtml(creneau) {
    if (!(coursDouble() || creneau.niveau)) return "";
    const niveaux = [...new Set([...niveauxClasse(), ...(creneau.niveau ? [creneau.niveau] : [])])];
    return (
      `<select data-champ="niveau" class="epNiv" title="Pour quel niveau ? (toute la classe, ou un seul niveau : ` +
      `plusieurs activités peuvent alors avoir lieu en même temps)"><option value="">Tous</option>` +
      `${niveaux.map(valeur => `<option${creneau.niveau === valeur ? " selected" : ""}>${valeur}</option>`).join("")}</select>`
    );
  },
  /* une ligne de la fenêtre : horaires, niveau, matière, activité, séance, matériel, puis monter, descendre, retirer */
  ligneHtml(i, creneau) {
    return (
      `<div class="ligneCreneauEditeur${creneau.type === "pause" ? " pz" : ""}${creneau.parallele ? " pll" : ""}" data-indice="${i}" data-ci="${i}">
          ${creneau.type === "pause" ? "<span></span>" : Creneaux.poignee}<input type="time" value="${creneau.debut}" data-champ="debut">` +
      `<input type="time" value="${creneau.fin}" data-champ="fin">
          ${this.niveauDeLaLigneHtml(creneau)}
          <select data-champ="type">${Object.entries(typesActivites())
            .map(
              ([cle, type]) =>
                `<option value="${cle}" ${creneau.type === cle ? "selected" : ""}>${esc(type.nom)}</option>`
            )
            .join("")}</select>
          <input type="text" value="${esc(creneau.titre)}" data-champ="titre" placeholder="Activité">
          <input type="text" value="${esc(creneau.contenu || "")}" data-champ="contenu" placeholder="Séance du jour (facultatif)">
          <input type="text" value="${esc(creneau.materiel || "")}" data-champ="materiel" placeholder="Matériel">
          <button class="btn" data-deplacement="-1" title="Un créneau plus tôt">${svg("haut")}</button>` +
      `<button class="btn" data-deplacement="1" title="Un créneau plus tard">${svg("bas")}</button>` +
      `<button class="btn" data-x title="Supprimer">${svg("fermer")}</button></div>`
    );
  },
  /* la journée : jour précédent et suivant, une ligne par activité (horaires, niveau, matière, titre, séance, matériel),
     les boutons du bas ; p : la journée préparée de ce jour (ou rien : l'emploi du temps type) */
  html(plan) {
    const aideDuCoursDoubleHtml = coursDouble()
      ? `<span class="small">Une activité pour un seul niveau peut avoir lieu en même temps qu'une autre, ` +
        `avec ses propres horaires.</span>`
      : "";
    return (
      `<div class="ep">
      <div class="enTeteNavigation"><button class="btn" data-decalage-jour="-1">‹</button><b>${majuscule(dateTexte(this.date))}</b><button class="btn" data-decalage-jour="1">›</button>
        <span class="small">${plan ? esc(plan.source || "Journée modifiée") : "Emploi du temps type"}</span></div>
      <div class="listeCreneauxEditeur">${Creneaux.html(this.lignes, (i, creneau) => this.ligneHtml(i, creneau))}</div>
      <div class="rangeeBoutonsBas">
        <button class="btn" id="boutonAjouterActivite">+ Ajouter une activité</button>${aideDuCoursDoubleHtml}
        <button class="btn" id="boutonImporterCahierJournal">${svg("fichier")} Importer un cahier journal (.docx)…</button>` +
      `<input type="file" id="champFichierCahierJournal" accept=".docx" class="hidden">
        ${plan ? `<button class="btn" id="epType">Revenir à l'emploi du temps type</button>` : ""}
        <span style="flex:1"></span>
        <button class="btn" id="boutonAnnulerJournee">Annuler</button><button class="btn actionPrincipale" id="boutonEnregistrerJournee">Enregistrer</button></div></div>`
    );
  },
  /* chaque ligne : ses champs, retirer, monter ou descendre d'un créneau ; glisser une ligne */
  brancherLignes(zone) {
    zone.querySelectorAll(".ligneCreneauEditeur").forEach(ligne => {
      const i = +ligne.dataset.indice;
      ligne.querySelectorAll("[data-champ]").forEach(saisie =>
        saisie.addEventListener("change", () => {
          const champ = saisie.dataset.champ;
          this.lignes[i][champ] = saisie.value;
          if (champ === "niveau" && !saisie.value) delete this.lignes[i].niveau;
          if (champ === "type") {
            this.lignes[i].icone = typesActivites()[saisie.value].icone;
            this.rendre();
          }
          if (champ === "titre" && !this.lignes[i].modifType) {
            const devine = devinerType(saisie.value);
            this.lignes[i].type = devine.type;
            this.lignes[i].icone = devine.icone;
            ligne.querySelector("[data-champ=type]").value = devine.type;
          }
        })
      );
      $("[data-x]", ligne).onclick = () => {
        this.lignes.splice(i, 1);
        this.rendre();
      };
      ligne.querySelectorAll("[data-deplacement]").forEach(
        element =>
          (element.onclick = () => {
            const nouveauPlan = Creneaux.cran(structuredClone(this.lignes), i, +element.dataset.deplacement);
            if (nouveauPlan) {
              this.lignes = nouveauPlan;
              this.rendre();
            }
          })
      );
    });
    GlisserC.brancher($(".listeCreneauxEditeur", zone), {
      lire: () => this.lignes,
      /** Enregistre le plan modifié. */
      ecrire: (nouveauPlan, message) => {
        this.lignes = nouveauPlan;
        this.rendre();
        toast(message);
      },
    });
  },
  /* ajouter une activité, annuler, enregistrer, revenir à l'emploi du temps type, importer un cahier journal Word */
  brancherBoutons(zone) {
    // « Ajouter » : la nouvelle ligne commence quand la dernière finit (8 h 30 s'il n'y en a pas), pour 30 minutes
    $("#boutonAjouterActivite", zone).onclick = () => {
      const der = this.lignes[this.lignes.length - 1];
      const deb = der ? der.fin : "08:30";
      this.lignes.push({
        debut: deb,
        fin: heureVers(minutesDepuisMinuit(deb) + 30),
        titre: "",
        type: "rituel",
        icone: "etoile",
        detail: "",
      });
      this.rendre();
      zone.querySelector(".ligneCreneauEditeur:last-child [data-champ=titre]")?.focus();
    };
    // Annuler ferme le panneau sans rien changer ; Enregistrer écrit le plan du jour
    $("#boutonAnnulerJournee", zone).onclick = () => Panneaux.fermer("plan");
    $("#boutonEnregistrerJournee", zone).onclick = () => this.enregistrer();
    // « Revenir au type » : efface les changements de ce jour, après confirmation
    $("#epType", zone)?.addEventListener("click", async () => {
      if (
        !(await Dialogue.confirmer("Effacer les modifications de ce jour et revenir à l'emploi du temps type ?", {
          ok: "Revenir au type",
        }))
      )
        return;
      CahierJournal.effacerJour(this.date);
      this.charger();
      this.rendre();
    });
    $("#boutonImporterCahierJournal", zone).onclick = () => {
      if (EnLigne.reservee("cahier-journal")) return;
      $("#champFichierCahierJournal", zone).click();
    };
    $("#champFichierCahierJournal", zone).onchange = async evenement => {
      const fichier = evenement.target.files[0];
      if (!fichier) return;
      memoriserActivite();
      // import réussi et dossier connecté : le fichier est aussi copié dans « cahier-journal »
      if ((await CahierJournal.importerFichier(fichier, fichier.name)) && Store.dir) {
        try {
          const h = await (
            await Store.sousDossier(["cahier-journal"], true)
          ).getFileHandle(fichier.name, { create: true });
          const w = await h.createWritable();
          await w.write(fichier);
          await w.close();
          const copie = structuredClone(Store.get("cj"));
          // copie notée comme déjà lue, à une date un peu dans le futur : le scan du dossier ne la réimportera pas
          copie.imports = { ...(copie.imports || {}), [fichier.name]: Date.now() + 5000 };
          EdtDonnees.enregistrerCj(copie);
        } catch (e) {
          JournalErreurs.rattrapee(e, "cahier journal : copie de " + fichier.name + " dans le dossier");
        }
      }
      this.charger();
      this.rendre();
    };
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
