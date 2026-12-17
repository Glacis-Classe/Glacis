/* Le déroulé de la journée : où en est-on (etatJournee), l'activité en cours que l'enseignant valide (Deroule), l'aperçu
   d'un autre jour (Apercu), le menu d'une activité de la liste, le bilan de chaque activité (entreeBilan, noterBilan).
   Couche : fonctions (journee/), le modèle de la journée. Emploie le plan du jour (edt-modele.js), le jour de l'élève
     (eleves/ : jour, ecrireJour), le calendrier, le minuteur (libellés automatiques) et le socle (le mode remplaçant :
     ModeRemplacant). L'écran de la journée (rendu.js), le bilan de Préparer (preparer/apres-classe.js), le rapport de
     la semaine et le mode remplaçant s'y inscrivent (EcranJournee) ; ce module ne les importe pas.
   Données : écrit la section « deroule » des fichiers du jour (suivi/AAAA-MM-JJ.json, par ecrireJour : Deroule.enregistrer,
     seul point d'écriture) ; lit les autres jours par leur fichier.
   Accroches : aucune ; appelle les inscrits d'EcranJournee (rendre, oublier, oublierBilan, apresFin).
   Pourquoi ainsi : le déroulé faisait redessiner la journée et le bilan en les important, et ils l'importaient aussi ; l'écran s'inscrit désormais, comme les vues auprès du socle. */
import { ajouterJours, memeJour } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { EDITION, ModeRemplacant } from "../coeur/edition.js";
import { toast } from "../coeur/messages.js";
import { el, html } from "../coeur/page.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { maintenant, minutesDepuisMinuit, plage } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { ecrireJour, jour } from "../eleves/eleves-et-appel.js";
import { creneaux, prochainJourDeClasse } from "./edt-modele.js";
import { Minuteur } from "../outils/minuteur.js";

/* ---------- Déroulé de la journée : L'ENSEIGNANT VALIDE chaque activité ----------
   Stocké dans suivi/AAAA-MM-JJ.json : deroule = { cur, journal[] } (les anciens champs i, debut et force sont ignorés).
   cur, le POINTEUR, est l'activité en cours : {i, id?, titre, depuis, ancre?, avant?}, ou {fin:true, depuis, avant?}.
   · Il est posé à la première observation de la journée commencée (Deroule.ancrer, à chaque tour de boucle) sur l'activité
     que l'horaire indique, avec son heure de début. Avant cela (et pour un autre jour), l'horaire décide, comme avant.
   · Ensuite SEULE une validation le fait avancer : « Valider » (carte « En ce moment », touche Page suivante, assistant),
     la case de l'activité en cours cochée dans la journée, « Tout est fait jusqu'ici ». Valider note l'activité faite
     (sauf si elle a déjà un statut) et passe à la suivante ; depuis = l'heure de la validation (le temps prévu en part).
   · Les pauses n'ont rien à valider : le pointeur posé sur une pause passe tout seul à l'activité suivante à la fin de la
     pause (elle commence alors à la fin de la pause) ; « Suivante » pendant une pause commence l'activité tout de suite.
   · « Précédente » et « C'est l'activité en cours » posent le pointeur à la main ; une activité reprise perd sa coche ✓.
     Décocher l'activité qu'on vient de valider (cur.avant) y revient, avec son heure de début.
   · La journée est finie quand la dernière activité est validée, ou FIN_GRACE minutes après la fin prévue de la journée.
   L'horaire de l'emploi du temps reste une indication : temps prévu, avance ou retard, proposition de l'assistant
   (action « valider », après le délai de prefs.transition.delai minutes au-delà du temps prévu). */
const FIN_GRACE = 15;
/** Les statuts d'une activité dans le bilan : faite, en partie, pas faite, créneau passé (pictogramme, nom, classe). */
const STATUTS = {
  fait: { icone: "✓", nom: "Faite", cls: "st-fait" },
  partiel: { icone: "½", nom: "Faite en partie", cls: "st-partiel" },
  nonfait: { icone: "✕", nom: "Pas faite", cls: "st-nonfait" },
  passe: { icone: "↷", nom: "Créneau passé", cls: "st-passe" },
};
/** L'ENTRÉE DU BILAN d'une activité s (rang i dans le fil principal du jour) : celle qui porte son identifiant.
   Une entrée écrite avant les identifiants (sans id) se retrouve comme avant : même rang et même titre, puis même rang.
   Une entrée dont l'activité a quitté la journée garde son identifiant : elle ne passe pas à l'activité qui prend son rang. */
function entreeBilan(donneesJour, creneau, i) {
  if (!donneesJour?.length || !creneau) return null;
  if (creneau.id) {
    const e = donneesJour.find(entree => entree.id === creneau.id);
    if (e) return e;
  }
  const anc = creneau.id ? donneesJour.filter(entree => !entree.id) : donneesJour; // une activité sans identifiant : par son rang, comme avant
  return (
    anc.find(entree => entree.i === i && entree.titre === creneau.titre) || anc.find(entree => entree.i === i) || null
  );
}
/** écrire l'entrée du bilan d'une activité (créée au besoin) : elle prend l'identifiant et le rang de l'activité */
function noterBilan(donneesJour, creneau, i, action) {
  let x = entreeBilan(donneesJour, creneau, i);
  if (!x) {
    x = { i, titre: creneau.titre, prevu: plage(creneau) };
    donneesJour.push(x);
  }
  if (creneau.id) x.id = creneau.id;
  x.i = i;
  action?.(x);
  return x;
}
/** L'ÉCRAN DE LA JOURNÉE ET LE BILAN DE PRÉPARER s'inscrivent ici (ce module n'importe ni rendu.js ni l'écran « Après
 *  la classe », qui l'importent) : le déroulé, l'aperçu et le cahier journal les font
   redessiner sans les connaître. rendu.js déclare rendre et oublier, Préparer (preparer/apres-classe.js) oublierBilan ;
   rapport.js et le mode remplaçant déclarent ce qui suit chaque geste une fois la journée finie (declarerFin). Dans la
   page construite, tous sont inscrits avant le premier geste. */
const EcranJournee = {
  /* redessiner la journée (force : même si rien ne semble avoir changé) */
  rendre: null,
  /* la redessiner en entier au prochain rendu */
  oublier: null,
  /* le bilan du jour (Préparer › Le jour) se redessine en entier au prochain rendu */
  oublierBilan: null,
  apresFin: [],
  /** L'écran de la journée et le bilan s'inscrivent. @param {{rendre?: function(boolean): void, oublier?: function(): void, oublierBilan?: function(): void}} e */
  declarer(e) {
    for (const k of ["rendre", "oublier", "oublierBilan"]) if (e[k]) this[k] = e[k];
  },
  /** Ce qu'il faut faire après chaque geste du déroulé, une fois la journée finie (le rapport de la semaine, le message du
   *  remplaçant), dans l'ordre des inscriptions. @param {function(): void} fonction */
  declarerFin(fonction) {
    this.apresFin.push(fonction);
  },
};
/* le rang de l'activité du pointeur : par son identifiant, puis par son rang s'il a gardé son titre, puis par son titre */
function rangDuPointeur(courant, plan) {
  let i = courant.id ? plan.findIndex(creneau => creneau.id === courant.id) : -1;
  if (
    i < 0 &&
    Number.isInteger(courant.i) &&
    plan[courant.i] &&
    (!courant.titre || plan[courant.i].titre === courant.titre)
  )
    i = courant.i;
  if (i < 0 && courant.titre) i = plan.findIndex(creneau => creneau.titre === courant.titre);
  return i;
}

/* les pauses passées s'effacent seules : l'activité qui suit commence à la fin de la pause */
function sauterLesPausesPassees(plan, i, debut, minutes, date) {
  while (i < plan.length && plan[i].type === "pause" && minutes >= minutesDepuisMinuit(plan[i].fin)) {
    const finActivite = aLHeure(date, plan[i].fin);
    if (finActivite > debut) debut = finActivite;
    i++;
  }
  return { i, debut };
}

/* pas d'ancrage du pointeur en aperçu, pendant une réinitialisation, dossier connu mais pas encore relié, ni quand
   Glacis est ouvert sur un autre poste */
function ancrageSuspendu() {
  return Apercu.date || Store.gele || (!Store.dir && Dossier.relie()) || Dossier.autrePoste();
}

/* l'ancien pointeur, gardé pour revenir en arrière (null s'il n'y en avait pas) */
function pointeurDAvant(enCours) {
  if (enCours && !enCours.fin)
    return {
      i: enCours.i,
      ...(enCours.id ? { id: enCours.id } : {}),
      titre: enCours.titre,
      depuis: enCours.depuis,
    };
  if (enCours?.fin) return { fin: true, depuis: enCours.depuis };
  return null;
}

/* le pointeur posé sur le créneau k, ou sur la fin de la journée */
function pointeurSur(plan, k, depuis) {
  if (k >= plan.length) return { fin: true, depuis: depuis.toISOString() };
  return { i: k, ...(plan[k].id ? { id: plan[k].id } : {}), titre: plan[k].titre, depuis: depuis.toISOString() };
}

/** Le déroulé d'aujourd'hui : l'activité en cours (le pointeur, ancrer, resoudre), les gestes de l'enseignant
 *  (valider, precedente, aller, passer, rattraper, horaire, statut, note) et le seul point d'écriture de la section «
 *  deroule » (enregistrer). */
const Deroule = {
  /* en aperçu d'un autre jour (Apercu), rien n'est lu ni noté */
  etat() {
    return Apercu.date
      ? { i: Apercu.i, debut: null, journal: [] }
      : jour().deroule || { i: 0, debut: null, journal: [] };
  },
  /* l'entrée du bilan d'aujourd'hui pour l'activité s, de rang i */
  entree(i, creneau, date = this.etat()) {
    return Apercu.date ? null : entreeBilan(date.journal, creneau || creneaux(maintenant())?.[i], i);
  },
  /** Le déroulé d'un jour (activité en cours, bilan) : seul point d'écriture de la section « deroule » des fichiers du
   *  jour ; le cahier journal (activité recalée après un changement du plan) et le bilan (preparer/apres-classe.js) y passent.
   *  @param {object} etatDeroule le déroulé complet @param {Date} date le jour (aujourd'hui par défaut ; un autre jour : déjà lu) */
  enregistrer(etatDeroule, date = maintenant()) {
    ecrireJour({ deroule: etatDeroule }, date);
  },
  /** Modifie le déroulé du jour puis l'enregistre. */
  modifier(action) {
    const suivi = structuredClone(jour().deroule) || { i: 0, debut: null, journal: [] };
    action(suivi);
    this.enregistrer(suivi);
    EcranJournee.rendre(true);
    Minuteur.libellesAuto();
    if (etatJournee().type === "apres") EcranJournee.apresFin.forEach(fonction => fonction());
  },
  /** Écrit une ligne dans le journal du déroulé. */
  noter(suivi, i, creneau, statut, extra = {}) {
    const ancien = entreeBilan(suivi.journal, creneau, i) || {},
      base = { i, ...(creneau.id ? { id: creneau.id } : {}), titre: creneau.titre, prevu: plage(creneau) };
    suivi.journal = (suivi.journal || []).filter(entree => entree !== ancien);
    if (statut) suivi.journal.push({ ...ancien, ...base, statut, ...extra });
    else if (ancien.note || ancien.noteRemplacant)
      suivi.journal.push({
        ...base,
        ...(ancien.note ? { note: ancien.note } : {}),
        ...(ancien.noteRemplacant ? { noteRemplacant: ancien.noteRemplacant } : {}),
      });
  },
  /* ----- le pointeur ----- */
  /* où est le pointeur dans le plan du jour : {i, debut} (i = sl.length : journée finie), ou null s'il ne s'y retrouve plus
     (activité retirée du plan : l'horaire reprend la main, Deroule.ancrer repose le pointeur) */
  resoudre(courant, plan, date = maintenant()) {
    if (!courant || !plan?.length) return null;
    if (courant.fin) return { i: plan.length, debut: null };
    let i = rangDuPointeur(courant, plan);
    if (i < 0) return null;
    const minutes = date.getHours() * 60 + date.getMinutes();
    let debut = courant.depuis ? new Date(courant.depuis) : aLHeure(date, plan[i].debut);
    ({ i, debut } = sauterLesPausesPassees(plan, i, debut, minutes, date));
    if (plan[i]?.type === "pause")
      debut = minutes >= minutesDepuisMinuit(plan[i].debut) ? aLHeure(date, plan[i].debut) : null;
    return { i, debut };
  },
  /* poser le pointeur sur le créneau k (k = sl.length : la journée est finie) ; l'ancien est gardé (cur.avant) pour revenir
     en arrière en décochant l'activité validée par erreur ; « depuis » : heure de début, maintenant par défaut */
  pointer(suivi, plan, k, depuis = maintenant()) {
    const avant = pointeurDAvant(suivi.enCours);
    suivi.enCours = pointeurSur(plan, k, depuis);
    if (avant) suivi.enCours.avant = avant;
    delete suivi.force;
    delete suivi.i;
    delete suivi.debut;
  },
  /* la première fois qu'on voit la journée commencée, le pointeur se pose sur l'activité de l'horaire (boucle de
     demarrage.js). Jamais en aperçu, ni pendant une réinitialisation, ni dossier connu mais pas encore relié (le jour lu
     plus tard ne doit pas être écrasé), ni quand Glacis est ouvert sur un autre poste (écritures automatiques suspendues) */
  ancrer() {
    if (ancrageSuspendu()) return false;
    const date = maintenant(),
      plan = creneaux(date);
    if (!plan?.length) return false;
    const courant = this.etat().enCours;
    if (courant && this.resoudre(courant, plan, date)) return false;
    const e = etatJournee(date);
    if (e.type !== "cours" || e.avant || e.apercu) return false;
    const creneau = plan[e.i],
      etatDeroule = { journal: [], ...structuredClone(jour().deroule || {}) };
    etatDeroule.enCours = {
      i: e.i,
      ...(creneau.id ? { id: creneau.id } : {}),
      titre: creneau.titre,
      depuis: (e.debut || date).toISOString(),
      ancre: true,
    };
    delete etatDeroule.force;
    delete etatDeroule.i;
    delete etatDeroule.debut;
    this.enregistrer(etatDeroule);
    return true;
  },
  /* la prochaine activité à faire après le créneau k : on saute celles qui ont déjà un statut (cochées d'avance) */
  apres(suivi, plan, k) {
    let n = k + 1;
    while (n < plan.length && plan[n].type !== "pause" && entreeBilan(suivi.journal, plan[n], n)?.statut) n++;
    return n;
  },
  /* ----- les gestes ----- */
  /* VALIDER l'activité en cours : notée faite (sauf statut déjà donné), puis la suivante ; pendant une pause : l'activité
     qui suit commence tout de suite. statut null : passer sans rien noter (assistant en mode « Automatique ») */
  valider(statut = "fait") {
    if (Apercu.date) return Apercu.action("suivante", []);
    const e = etatJournee();
    if (e.type !== "cours" || e.apercu) return null;
    const plan = e.sl,
      creneau = plan[e.i];
    let fait = null;
    this.modifier(suivi => {
      suivi.journal ||= [];
      if (creneau.type !== "pause" && statut && !entreeBilan(suivi.journal, creneau, e.i)?.statut) {
        this.noter(suivi, e.i, creneau, statut);
        fait = creneau;
      }
      this.pointer(suivi, plan, this.apres(suivi, plan, e.i));
    });
    return { s: creneau, i: e.i, note: !!fait };
  },
  suivante() {
    return this.valider();
  },
  /* avant la classe : commencer la première activité tout de suite */
  demarrer() {
    if (Apercu.date) return Apercu.action("demarrer", []);
    const e = etatJournee();
    if (e.type !== "cours" || !e.avant) return EcranJournee.rendre(true);
    this.modifier(suivi => this.pointer(suivi, e.sl, e.i));
  },
  /** Passe à l'activité suivante. */
  passer() {
    if (Apercu.date) return Apercu.action("passer", []);
    const e = etatJournee();
    if (e.type !== "cours") return;
    const plan = e.sl;
    this.modifier(suivi => {
      if (plan[e.i].type !== "pause") this.noter(suivi, e.i, plan[e.i], "passe");
      this.pointer(suivi, plan, this.apres(suivi, plan, e.i));
    });
  },
  /* reprendre l'activité i : le pointeur y revient (avec son heure de début si on vient de la valider), sa coche ✓ s'en va */
  reprendre(i, depuis) {
    const plan = creneaux(maintenant());
    if (!plan?.[i]) return;
    this.modifier(suivi => {
      suivi.journal ||= [];
      const creneau = plan[i],
        avant = suivi.enCours?.avant,
        retour = avant && !avant.fin && this.resoudre(avant, plan)?.i === i;
      const x = entreeBilan(suivi.journal, creneau, i);
      if (x?.statut === "fait") this.noter(suivi, i, creneau, null);
      this.pointer(suivi, plan, i, depuis || (retour && avant.depuis ? new Date(avant.depuis) : maintenant()));
    });
  },
  /** Revient à l'activité précédente. */
  precedente() {
    if (Apercu.date) return Apercu.action("precedente", []);
    const e = etatJournee(),
      plan = e.sl;
    if (!plan?.length || !["cours", "apres"].includes(e.type)) return;
    let k = (e.type === "apres" ? plan.length : e.i) - 1;
    while (k >= 0 && plan[k].type === "pause") k--;
    if (k >= 0) this.reprendre(k);
  },
  aller(i) {
    if (Apercu.date) return Apercu.action("aller", [i]);
    this.reprendre(i);
  },
  forcer(i) {
    this.aller(i);
  },
  /* « Tout est fait jusqu'ici » : les activités de l'activité en cours jusqu'à celle de l'horaire sont notées faites (sauf
     statut déjà donné), le pointeur rejoint l'horaire, à l'heure prévue de son activité */
  rattraper() {
    if (Apercu.date) return Apercu.action("horaire", []);
    const e = etatJournee();
    if (e.type !== "cours" || e.apercu || e.ih <= e.i) return null;
    const plan = e.sl,
      notees = [],
      moment = maintenant();
    this.modifier(suivi => {
      suivi.journal ||= [];
      for (let k = e.i; k < e.ih && k < plan.length; k++)
        if (plan[k].type !== "pause" && !entreeBilan(suivi.journal, plan[k], k)?.statut) {
          this.noter(suivi, k, plan[k], "fait");
          notees.push(plan[k].id || k);
        }
      this.pointer(
        suivi,
        plan,
        e.ih,
        e.ih < plan.length && minutesDepuisMinuit(plan[e.ih].debut) <= moment.getHours() * 60 + moment.getMinutes()
          ? aLHeure(moment, plan[e.ih].debut)
          : moment
      );
    });
    return notees;
  },
  /* revenir à l'activité de l'horaire : en retard, « Tout est fait jusqu'ici » ; en avance, on reprend l'activité prévue */
  horaire() {
    if (Apercu.date) return Apercu.action("horaire", []);
    const e = etatJournee();
    if (e.type !== "cours" || e.apercu) return null;
    if (e.ih > e.i) return this.rattraper();
    if (e.ih < e.i) {
      const moment = maintenant(),
        h = aLHeure(moment, e.sl[e.ih].debut);
      this.reprendre(e.ih, h <= moment ? h : moment);
    } // à l'heure prévue de l'activité
    return null;
  },
  /* la case d'une activité : son statut ; cocher l'activité en cours la valide (le pointeur avance) ; décocher celle
     qu'on vient de valider y revient */
  statut(i, creneau, nouveauStatut) {
    if (Apercu.date) return Apercu.action("statut", [i, creneau, nouveauStatut]);
    const e = etatJournee(),
      plan = e.sl || [];
    this.modifier(suivi => {
      this.noter(suivi, i, creneau, nouveauStatut);
      if (e.apercu || !["cours", "apres"].includes(e.type)) return;
      if (nouveauStatut) this.avancerPointeur(suivi, plan, e, i, creneau);
      else this.rendrePointeur(suivi, plan, e, i);
    });
  },
  /* activité cochée : si c'est celle en cours, le pointeur passe à la suivante */
  avancerPointeur(suivi, plan, etat, i, creneau) {
    if (etat.type === "cours" && i === etat.i && creneau.type !== "pause")
      this.pointer(suivi, plan, this.apres(suivi, plan, i));
  },
  /* activité décochée : si c'est celle qu'on vient de valider, le pointeur y revient */
  rendrePointeur(suivi, plan, etat, i) {
    const avant = suivi.enCours?.avant;
    if (!avant || avant.fin || (etat.type !== "apres" && i >= etat.i) || this.resoudre(avant, plan)?.i !== i) return;
    this.pointer(suivi, plan, i, avant.depuis ? new Date(avant.depuis) : maintenant());
  },
  /** Demande puis enregistre une note sur l'activité. */
  async note(i, creneau) {
    if (Apercu.date) return Apercu.action("note", [i, creneau]);
    const champ = ModeRemplacant.actif() ? "noteRemplacant" : "note";
    if (!ModeRemplacant.actif() && !(await Code.exiger("Notes de l'enseignant"))) return;
    const e = this.entree(i, creneau);
    const texte = await Dialogue.saisir({
      titre: `Note : ${creneau.titre}`,
      aide: ModeRemplacant.actif()
        ? "Elle sera transmise à l'enseignant dans le rapport."
        : "Elle apparaîtra dans le rapport de la semaine.",
      valeur: e?.[champ] || "",
      multi: true,
      placeholder: "Ex. : fin de la combinatoire à reprendre",
    });
    if (texte === null) return;
    this.modifier(suivi => {
      suivi.journal ||= [];
      if (!texte.trim() && !entreeBilan(suivi.journal, creneau, i)) return;
      noterBilan(suivi.journal, creneau, i, x => {
        x[champ] = texte.trim();
        if (!x[champ]) delete x[champ];
      });
    });
  },
};
/** aperçu d'un autre jour préparé, comme en classe (bouton « 👁 Autre jour ») : rien n'est enregistré */
const Apercu = {
  date: null,
  i: 0,
  depuis: 0,
  /** Ouvre l'aperçu du déroulé pour une date. */
  ouvrir(date) {
    let x = new Date(date);
    if (!creneaux(x)?.length) x = prochainJourDeClasse(x);
    if (!x) return toast("Aucun jour de classe à montrer.", "warn");
    this.date = x;
    this.i = 0;
    this.depuis = Date.now();
    EcranJournee.oublier();
    if (vue === "journee") EcranJournee.rendre(true);
    else afficherVue("journee");
  },
  /** Ferme l'aperçu du déroulé. */
  fermer() {
    this.date = null;
    EcranJournee.oublier();
    EcranJournee.oublierBilan();
    EcranJournee.rendre(true);
  },
  /** Passe au jour précédent ou suivant. */
  changerJour(sens) {
    let y = new Date(this.date);
    for (let k = 0; k < 60; k++) {
      y = ajouterJours(y, sens);
      if (creneaux(y)?.length) break;
    }
    this.date = y;
    this.i = 0;
    EcranJournee.oublier();
    EcranJournee.rendre(true);
  },
  /** Va directement à une activité. */
  aller(i) {
    const n = creneaux(this.date)?.length || 1;
    this.i = Math.max(0, Math.min(i, n - 1));
    EcranJournee.oublier();
    EcranJournee.rendre(true);
  },
  /** Lance une action sur l'activité. */
  action(nom, argument) {
    const plan = creneaux(this.date) || [];
    if (nom === "suivante" || nom === "passer") {
      if (this.i + 1 >= plan.length) return toast("C'est la dernière activité de cette journée (aperçu).");
      return this.aller(this.i + 1);
    }
    if (nom === "precedente") return this.aller(this.i - 1);
    if (nom === "aller" || nom === "forcer") return this.aller(argument[0]);
    if (nom === "statut" || nom === "note")
      return toast("Aperçu : rien n'est noté. Quittez l'aperçu pour revenir à la vraie journée.");
    EcranJournee.rendre(true);
  },
};
/** menu d'une activité de la liste : la Journée ne fait que suivre la journée ;
   le bilan et les changements se font dans l'onglet Préparer (sauf la note du remplaçant) */
function menuActivite(evenement, plan, i) {
  if (Apercu.date) return Apercu.aller(i);
  document.querySelector(".menuAct")?.remove();
  const e = etatJournee(),
    creneau = plan[i],
    entree = Deroule.entree(i, creneau),
    menu = el("div", { class: "menuAct" });
  menu.innerHTML = html`<div class="mh"><b>${creneau.titre}</b><span class="small">${plage(creneau)}</span></div>`;
  /** Ajoute un bouton au menu de l'activité. */
  const bouton = (texte, action, actif) => {
    const boutonMenu = el("button", { class: "btn" + (actif ? " on" : "") }, texte);
    boutonMenu.onclick = () => {
      menu.remove();
      action();
    };
    menu.append(boutonMenu);
  };
  if (e.type !== "cours" || i !== e.i) bouton("▶ C'est l'activité en cours", () => Deroule.aller(i));
  if (ModeRemplacant.actif())
    bouton(`✎ ${entree?.noteRemplacant ? "Modifier la note" : "Laisser une note à l'enseignant"}`, () =>
      Deroule.note(i, creneau)
    );
  else if (EDITION !== "remplacant")
    menu.append(el("p", { class: "small mhAide" }, "Bilan, notes et changements : onglet « Préparer »."));
  document.body.append(menu);
  const rect = menu.getBoundingClientRect();
  menu.style.left = Math.min(evenement.clientX, innerWidth - rect.width - 12) + "px";
  menu.style.top = Math.min(evenement.clientY, innerHeight - rect.height - 12) + "px";
  setTimeout(
    () =>
      document.addEventListener("pointerdown", function fermer(evenementFermer) {
        if (!menu.contains(/** @type {Node} */ (evenementFermer.target))) {
          menu.remove();
          document.removeEventListener("pointerdown", fermer);
        }
      }),
    0
  );
}
const aLHeure = (date, h) => {
  const [heures, minutes] = String(h).split(":").map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), heures, minutes);
};
/* aperçu d'un autre jour : il tient lieu de journée, mais s'arrête de lui-même au bout de 30 minutes (rend null alors,
   ou si ce jour n'a pas de plan) */
function etatDeLApercu() {
  if (Date.now() - Apercu.depuis > 30 * 60000) {
    Apercu.date = null;
    EcranJournee.oublier();
    return null;
  }
  const plan = creneaux(Apercu.date);
  if (!plan?.length) return null;
  const i = Math.min(Apercu.i, plan.length - 1);
  return {
    type: "cours",
    sl: plan,
    jour: Apercu.date,
    i,
    ih: i,
    debut: null,
    force: false,
    avant: false,
    apercu: true,
  };
}
/* journée finie : dernière activité validée, ou 15 min (FIN_GRACE) après la fin prévue, sauf pointeur posé après ce délai */
function journeeFinieAuPointeur(pointe, plan, courant, minutes, date) {
  const fin = Math.max(...plan.map(creneau => minutesDepuisMinuit(creneau.fin))),
    dep = courant.depuis ? new Date(courant.depuis) : null;
  return (
    pointe.i >= plan.length ||
    (minutes >= fin + FIN_GRACE &&
      !(dep && memeJour(dep, date) && dep.getHours() * 60 + dep.getMinutes() >= fin + FIN_GRACE))
  );
}
/** où en est la journée : hors classe (off), en cours (cours), finie (apres) ; sans date, un aperçu ouvert depuis moins de
   30 min montre son jour. Aujourd'hui, l'activité en cours est celle du POINTEUR (validations de l'enseignant, voir plus
   haut) ; sans pointeur (journée pas encore observée, autre jour), celle de l'horaire. ih : l'activité de l'horaire ;
   force : le pointeur n'est pas sur l'activité de l'horaire (en avance ou en retard) ; avant : la classe n'a pas commencé. */
function etatJournee(date) {
  if (Apercu.date && date === undefined) {
    const etat = etatDeLApercu();
    if (etat) return etat;
  }
  // journée réelle : le plan du jour et l'activité que l'horaire indique
  if (date === undefined) date = maintenant();
  const plan = creneaux(date);
  if (!plan || !plan.length) return { type: "off", jour: prochainJourDeClasse(date) };
  const minutes = date.getHours() * 60 + date.getMinutes();
  let indexCourant = plan.findIndex(creneau => minutes < minutesDepuisMinuit(creneau.fin));
  if (indexCourant < 0) indexCourant = plan.length;
  const apres = () => ({ type: "apres", sl: plan, jour: date, demain: prochainJourDeClasse(date), ih: indexCourant });
  // le pointeur de l'enseignant (activité validée) passe avant l'horaire, mais seulement pour aujourd'hui
  const courant = memeJour(date, maintenant()) ? Deroule.etat().enCours : null,
    pointe = courant ? Deroule.resoudre(courant, plan, date) : null;
  if (pointe) {
    if (journeeFinieAuPointeur(pointe, plan, courant, minutes, date)) return apres();
    return {
      type: "cours",
      sl: plan,
      jour: date,
      i: pointe.i,
      ih: indexCourant,
      debut: pointe.debut,
      force: pointe.i !== indexCourant,
      avant: false,
      pointeur: true,
    };
  }
  // pas de pointeur : l'horaire décide seul de l'activité en cours
  if (indexCourant >= plan.length) return apres();
  const debut =
    minutes >= minutesDepuisMinuit(plan[indexCourant].debut) ? aLHeure(date, plan[indexCourant].debut) : null;
  return {
    type: "cours",
    sl: plan,
    jour: date,
    i: indexCourant,
    ih: indexCourant,
    debut,
    force: false,
    avant: minutes < minutesDepuisMinuit(plan[0].debut),
  };
}
/** temps prévu, écoulé et restant pour l'activité en cours (en minutes)
 *  @param {{debut: string, fin: string}} creneau @param {number} debut l'heure de départ de l'activité (millisecondes) */
function tempsActivite(creneau, debut) {
  const prevu = minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut);
  if (!debut) return { prevu, ecoule: 0, reste: prevu };
  const ecoule = (maintenant().getTime() - debut) / 60000;
  return { prevu, ecoule, reste: prevu - ecoule };
}
/** activité prévue à cette heure par l'emploi du temps (simple rappel) */
function indexHoraire(plan, date = maintenant()) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return plan.findIndex(
    creneau => minutes >= minutesDepuisMinuit(creneau.debut) && minutes < minutesDepuisMinuit(creneau.fin)
  );
}
/** La couleur d'un type d'activité : la variable CSS --c-<type> (rituel par défaut). @param {string} type @returns {string} */
const couleur = type => `var(--c-${type || "rituel"})`;

export {
  STATUTS,
  entreeBilan,
  noterBilan,
  EcranJournee,
  Deroule,
  Apercu,
  menuActivite,
  etatJournee,
  tempsActivite,
  indexHoraire,
  couleur,
};
