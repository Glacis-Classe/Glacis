/* FICHES DE PRÉPARATION SIMPLIFIÉES (demande du 12 novembre 2026)
   Une fiche décrit une séance : titre, matière, objectif, matériel, déroulement en phases (durée, modalité,
   ce que fait l'enseignant, consigne pour les élèves), différenciation, bilan.
   · Préparer › Ma journée › « Fiches de préparation » (à côté de Le jour, La semaine, Emploi du temps) : la liste des
     fiches, l'éditeur avec son aperçu A4, l'impression et l'enregistrement en PDF (documents/export-pdf.js).
   · Une fiche se lie à une activité comme un document joint (s.ress : {type:"fiche", id, nom}), depuis la fiche
     (« Lier à une activité ») ou depuis l'activité (« Joindre › Fiche », Le jour, La semaine, Emploi du temps).
   · « En ce moment » (Accueil) et l'écran « Consignes » lisent la même fiche : l'extrait suit la phase en cours
     (d'après le temps écoulé, ou choisie d'un clic) ; « Consignes » montre en grand la consigne de cette phase.
     Sans fiche liée, tous deux gardent leur fonctionnement d'avant (description de l'activité, consignes du jour).
   · « Ensuite » rappelle le matériel de l'activité suivante.
   Les fiches sont rangées dans preparer/fiches-de-preparation.json (Store « fiches »).
   Couche : fonctions (preparer/) ; emploie Annuler, A4, le calendrier, les élèves, le minuteur (outils/), les consignes
     (documents/consignes.js) et la journée (journee/cours-double.js, deroule.js, edt-modele.js, cahier-journal.js,
     widgets.js) ; Préparer (ouvrir, rendre). La visualisation et les consignes en autonomie (journee/) les montrent :
     les fiches s'y inscrivent (Visu.declarerFiches, Autonomie.declarerFiches  ; elles n'importent pas ce module).
   Données : propriétaire de preparer/fiches-de-preparation.json (Store « fiches », declarerDonnee) ; écrit le lien d'une
     fiche dans l'emploi du temps (EdtDonnees.ecrireEdt) ou dans un jour préparé (CJ.enregistrerPlan).
   Accroches : écoute « journee:rendu » (« En ce moment ») et « edt:change ». */
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc } from "../coeur/page.js";
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  MOIS,
  plage,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { vue } from "../coeur/vues.js";
import { etapesConsigne } from "../documents/consignes.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { Minuteur } from "../outils/minuteur.js";
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { EdtDonnees, planComplet, prochainJourDeClasse, typesActivites } from "../journee/edt-modele.js";
import { couleur, etatJournee, tempsActivite } from "../journee/deroule.js";
import { Autonomie } from "../journee/cours-double.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { Preparer } from "./preparer.js";
import { Annuler } from "./annuler.js";
import { Widgets } from "../journee/widgets.js";
import { Visu } from "../journee/visualisation.js";

declarerDonnee("fiches", "preparer/fiches-de-preparation.json", { fiches: [] });
const FP_PHASES = [
  "Rappel",
  "Découverte",
  "Recherche",
  "Manipulation",
  "Mise en commun",
  "Institutionnalisation",
  "Entraînement",
  "Bilan",
];
const FP_MODALITES = ["Collectif", "Individuel", "Binômes", "Groupes", "Ateliers"];
/* les quatre phases d'une séance d'apprentissage, proposées d'un clic dans une fiche vide */
const FP_QUATRE = [
  ["Découverte", "Collectif"],
  ["Manipulation", "Binômes"],
  ["Institutionnalisation", "Collectif"],
  ["Entraînement", "Individuel"],
];
const fpMin = minutes => (minutes >= 60 ? heureTexte(minutes) : `${minutes} min`);

/** Les fiches de préparation : liste, éditeur, aperçu A4, liens aux activités, extrait sur l'Accueil et consignes. */
const FichesPrep = {
  courante: null,
  filtre: "",
  filtreMat: "",
  force: null,
  sig: "",
  zone: null,

  /* ----- les données ----- */
  liste() {
    return Store.get("fiches").fiches || [];
  },
  /** La fiche d'identifiant id, ou undefined. @param {string} id @returns {object|undefined} */
  trouver(id) {
    return this.liste().find(fiche => fiche.id === id) || null;
  },
  nouvelId(prefixe) {
    return prefixe + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },
  /** Fabrique une fiche neuve à partir d'une base. */
  nouvelle(base = {}) {
    return {
      id: this.nouvelId("f"),
      titre: "",
      type: "francais",
      seance: "",
      objectif: "",
      competence: "",
      materiel: "",
      phases: [],
      aide: "",
      plus: "",
      bilan: "",
      cree: texteDeLaDate(maintenant()),
      ...base,
    };
  },
  phase(nom = "", modalite = "Collectif") {
    return { id: this.nouvelId("p"), nom, duree: "", modalite, role: "", consigne: "" };
  },
  /** Range la fiche (nouvelle ou modifiée) dans les données. */
  enregistrer(fiche) {
    const donnees = structuredClone(Store.get("fiches")),
      liste = (donnees.fiches = donnees.fiches || []),
      i = liste.findIndex(existante => existante.id === fiche.id),
      n = { ...fiche, modifie: Date.now() };
    if (i >= 0) liste[i] = n;
    else liste.push(n);
    Store.set("fiches", donnees);
    this.majFenetre();
    return n;
  },
  /** Modifie la fiche voulue avec la fonction donnée. */
  modifier(id, action) {
    const copie = structuredClone(this.trouver(id));
    if (!copie) return null;
    action(copie);
    return this.enregistrer(copie);
  },
  total(fiche) {
    return (fiche.phases || []).reduce((total, phase) => total + (+phase.duree || 0), 0);
  },
  matiere(fiche) {
    return typesActivites()[fiche.type] || { nom: "Activité", icone: "etoile" };
  },
  /* la fiche liée à une activité (la première de ses pièces jointes) */
  lien(activite) {
    return (
      (activite?.ressources || []).find(ressource => ressource.type === "fiche" && this.trouver(ressource.id)) || null
    );
  },
  deActivite(activite) {
    const ressource = this.lien(activite);
    return ressource ? this.trouver(ressource.id) : null;
  },

  /* ----- où une fiche est utilisée : jours préparés (du plus récent au plus ancien) et emploi du temps ----- */
  usages(id) {
    const usages = [],
      utilise = activite =>
        (activite.ressources || []).some(ressource => ressource.type === "fiche" && ressource.id === id);
    for (const [k, j] of Object.entries(Store.get("cj").jours || {}))
      (j.plan || []).forEach((activite, i) => {
        if (utilise(activite)) usages.push({ quoi: "jour", date: k, i, activite });
      });
    for (const [j, planJour] of Object.entries(Store.get("edt").jours || {}))
      (planJour || []).forEach((activite, i) => {
        if (utilise(activite)) usages.push({ quoi: "type", jour: j, i, activite });
      });
    return usages.sort((premier, second) => (second.date || "").localeCompare(premier.date || ""));
  },
  /** Écrit où la fiche est utilisée (jour et créneau). */
  usageTexte(usage) {
    if (usage.quoi === "type") return `Chaque ${usage.jour} · ${usage.activite.titre}`;
    const dateIso = dateDuTexte(usage.date);
    return `${majuscule(JOURS[dateIso.getDay()])} ${dateIso.getDate() === 1 ? "1er" : dateIso.getDate()} ${MOIS[dateIso.getMonth()]} · ${usage.activite.titre}`;
  },
  /* écrire les pièces jointes d'une activité (un jour préparé ou l'emploi du temps) */
  async ecrireRess(usage, action) {
    if (usage.quoi === "type") {
      if (!(await Code.exiger("Emploi du temps"))) return false;
      const e = structuredClone(Store.get("edt")),
        activite = e.jours?.[usage.jour]?.[usage.i];
      if (!activite) return false;
      activite.ressources = action(activite.ressources || []);
      if (!activite.ressources.length) delete activite.ressources;
      await Annuler.lot(`Fiche de « ${usage.activite.titre} » (emploi du temps)`, () => EdtDonnees.ecrireEdt(e));
      return true;
    }
    const dateIso = dateDuTexte(usage.date),
      plan = structuredClone(planComplet(dateIso) || []),
      activite = plan[usage.i];
    if (!activite) return false;
    activite.ressources = action(activite.ressources || []);
    if (!activite.ressources.length) delete activite.ressources;
    await Annuler.lot(`Fiche de « ${activite.titre} » (${dateTexte(dateIso)})`, () =>
      CahierJournal.enregistrerPlan(dateIso, plan, true)
    );
    return true;
  },
  /** Détache la fiche de ce créneau. */
  async delier(id, usage) {
    return this.ecrireRess(usage, ressources =>
      ressources.filter(ressource => !(ressource.type === "fiche" && ressource.id === id))
    );
  },
  /* lier la fiche à une activité : elle remplace la fiche déjà liée à cette activité */
  async lier(fiche, usage) {
    return this.ecrireRess(usage, ressources => [
      ...ressources.filter(ressource => ressource.type !== "fiche"),
      { type: "fiche", id: fiche.id, nom: fiche.titre || "Fiche de préparation" },
    ]);
  },
  /** Supprime la fiche (après confirmation). */
  async supprimer(id) {
    const fiche = this.trouver(id);
    if (!fiche) return false;
    const usages = this.usages(id);
    if (
      !(await Dialogue.confirmer(
        `Supprimer la fiche « ${esc(fiche.titre || "Sans titre")} » ?${usages.length ? `<br><span class="small">Elle est liée à ${usages.length} activité${usages.length > 1 ? "s" : ""} : ces liens seront retirés.</span>` : ""}`,
        { ok: "Supprimer", danger: true }
      ))
    )
      return false;
    for (const x of usages.filter(usage => usage.quoi === "jour")) await this.delier(id, x);
    for (const x of usages.filter(usage => usage.quoi === "type")) if (!(await this.delier(id, x))) return false;
    const donnees = structuredClone(Store.get("fiches"));
    donnees.fiches = (donnees.fiches || []).filter(autre => autre.id !== id);
    Store.set("fiches", donnees);
    if (this.courante === id) this.courante = null;
    Panneaux.fermer("fiche");
    return true;
  },
  /** Fait une copie de la fiche. */
  dupliquer(id) {
    const fiche = this.trouver(id);
    if (!fiche) return null;
    const n = this.enregistrer({
      ...structuredClone(fiche),
      id: this.nouvelId("f"),
      titre: `${fiche.titre || "Fiche"} (copie)`,
      bilan: "",
      cree: texteDeLaDate(maintenant()),
      phases: (fiche.phases || []).map(phase => ({ ...phase, id: this.nouvelId("p") })),
    });
    return n;
  },
  /* une fiche neuve, préremplie d'après une activité (titre, matière, matériel, durée) */
  pourActivite(activite) {
    const texte = [activite.titre, activite.contenu].filter(Boolean).join(" : ");
    return this.nouvelle({
      titre: texte,
      type: typesActivites()[activite.type] && activite.type !== "pause" ? activite.type : "francais",
      materiel: activite.materiel || "",
      ...(activite.niveau ? { niveau: activite.niveau } : {}),
    });
  },

  /** ----- joindre une fiche à une activité (Préparer : Le jour, La semaine, Emploi du temps) ; rend la pièce jointe ou null ----- */
  async choisir(activite) {
    const liste = [...this.liste()].sort(
      (premiere, seconde) =>
        (seconde.type === activite.type) - (premiere.type === activite.type) ||
        (seconde.modifie || 0) - (premiere.modifie || 0)
    );
    const k = await Dialogue.ouvrir(
      `<h3>Fiche de préparation : ${esc(activite.titre)}</h3>
      <p class="small">« En ce moment » et l'écran « Consignes » de l'Accueil liront cette fiche pendant l'activité.</p>
      <button type="button" class="btn actionPrincipale fpChN" data-k="nouvelle">${svg("ajouter")}<span>Nouvelle fiche pour cette activité</span></button>
      ${liste.length ? `<h4 class="fpChT">Ou une fiche déjà écrite</h4><div class="slListe fpChL">${liste.map(fiche => `<button type="button" class="slChoix" data-k="${esc(fiche.id)}"><i style="--c:${couleur(fiche.type)}">${svg(this.matiere(fiche).icone)}</i><span>${esc(fiche.titre || "Sans titre")}</span></button>`).join("")}</div>` : ""}
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        dialogue.querySelectorAll("[data-k]").forEach(bouton => (bouton.onclick = () => fermer(bouton.dataset.k)));
      }
    );
    if (!k) return null;
    let fiche = k === "nouvelle" ? this.enregistrer(this.pourActivite(activite)) : this.trouver(k);
    if (!fiche) return null;
    if (k === "nouvelle") this.aOuvrir = fiche.id; // l'éditeur s'ouvre une fois la fiche jointe (Ressources.ajouterA)
    return { type: "fiche", id: fiche.id, nom: fiche.titre || "Fiche de préparation" };
  },
  /** après « Joindre › Fiche » : une fiche neuve s'ouvre dans l'éditeur */
  apresJoindre() {
    const id = this.aOuvrir;
    this.aOuvrir = null;
    if (id) this.editer(id);
  },
  /** Ouvre la fiche pour l'éditer. */
  editer(id) {
    this.courante = id;
    Panneaux.fermer("fiche");
    Preparer.ouvrir("fiches");
    if (vue === "prep") Preparer.rendre();
  },

  /* ----- la phase en cours : d'après le temps écoulé depuis le début de l'activité, ou celle choisie d'un clic ----- */
  cle(fiche, seance, e) {
    return `${texteDeLaDate(e.jour || maintenant())}|${seance.id || e.i}|${fiche.id}`;
  },
  /** La phase de la fiche selon le temps écoulé. */
  phaseAuto(fiche, ecoule) {
    const phases = fiche.phases || [];
    if (!phases.length) return -1;
    let cumul = 0;
    for (let k = 0; k < phases.length; k++) {
      cumul += +phases[k].duree || 0;
      if (ecoule < cumul) return k;
    }
    return phases.some(phase => +phase.duree) ? phases.length - 1 : 0;
  },
  /** La phase en cours dans le créneau. */
  phaseCourante(fiche, seance, e) {
    const phases = fiche.phases || [];
    if (!phases.length) return -1;
    if (this.force?.cle === this.cle(fiche, seance, e)) return Math.min(this.force.k, phases.length - 1);
    return e.debut && !e.apercu ? this.phaseAuto(fiche, tempsActivite(seance, e.debut).ecoule) : 0;
  },
  /* minutes qui restent à la phase k (d'après le temps écoulé ; sa durée entière si elle a été choisie à la main) */
  restePhase(fiche, seance, e, k) {
    const phases = fiche.phases || [],
      duree = +phases[k]?.duree || 0;
    if (!duree) return null;
    if (this.force?.cle === this.cle(fiche, seance, e) || !e.debut || e.apercu) return duree;
    const fin = phases.slice(0, k + 1).reduce((cumul, phase) => cumul + (+phase.duree || 0), 0);
    return Math.max(0, fin - tempsActivite(seance, e.debut).ecoule);
  },
  /** Montre la phase k de la fiche f pour l'activité s (e : l'état de la journée). @param {object} f @param {object} s @param {object} e @param {number} k */
  allerPhase(fiche, seance, e, k) {
    const n = (fiche.phases || []).length;
    if (!n) return;
    this.force = k == null ? null : { cle: this.cle(fiche, seance, e), k: Math.max(0, Math.min(n - 1, k)) };
    this.sig = "";
    this.majAccueil(etatJournee());
    if (vue === "auto") Autonomie.rendre();
  },

  /** Branche les boutons de phase de l'extrait de fiche (une phase précise, ou la phase automatique). */
  brancherBoutonsPhase(zone, fiche, activite) {
    zone
      .querySelectorAll("[data-aller-phase]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            this.allerPhase(
              fiche,
              activite,
              etatJournee(),
              bouton.dataset.allerPhase === "auto" ? null : +bouton.dataset.allerPhase
            ))
      );
  },
  /** ----- l'Accueil : l'extrait de la fiche dans « En ce moment », le matériel dans « Ensuite » ----- */
  majAccueil(e) {
    this.majEnsuite(e);
    const corps = $("#now .nowCorps");
    if (!corps) return;
    let zone = $("#nowFiche");
    const activite = e.type === "cours" ? e.sl[e.i] : null,
      fiche = activite ? this.deActivite(activite) : null;
    $("#now").classList.toggle("avecFiche", !!fiche);
    /* le bouton de la fiche entière, à côté de « Consignes » (les boutons sont redessinés quand l'activité change) */
    let zoneBoutons = $("#nowFicheB");
    if (!fiche) {
      zone?.remove();
      zoneBoutons?.remove();
      this.sig = "";
      return;
    }
    if (!zoneBoutons) {
      zoneBoutons = el(
        "button",
        {
          class: "btn",
          id: "nowFicheB",
          title: "Ouvrir la fiche de préparation de la séance",
          "aria-label": "Fiche de préparation",
        },
        svg("fichePrep")
      );
      const boutonConsignes = $('#nowBtns [aria-label="Consignes en grand"]') || $("#nowBtns .btn.actionPrincipale");
      boutonConsignes ? boutonConsignes.before(zoneBoutons) : $("#nowBtns").append(zoneBoutons);
    }
    zoneBoutons.onclick = () => this.ouvrirFenetre(fiche.id);
    /* la description générale de l'emploi du temps laisse la place à la séance ; restent la séance du jour écrite dans
       Préparer et les activités du même moment (une classe à plusieurs niveaux garde ses couloirs) */
    if (!$("#now").classList.contains("momentDouble"))
      for (const n of [...$("#nowDetail").childNodes])
        if (!(n.nodeType === 1 && n.matches(".contenuCreneau, .blocParallele"))) n.remove();
    const k = this.phaseCourante(fiche, activite, e),
      phase = fiche.phases?.[k],
      reste = phase ? this.restePhase(fiche, activite, e, k) : null,
      auto = this.force?.cle !== this.cle(fiche, activite, e);
    const sig = JSON.stringify([
      fiche.id,
      fiche.modifie,
      k,
      auto,
      this.cle(fiche, activite, e),
      activite.materiel,
      reste == null ? null : Math.ceil(reste),
    ]);
    if (zone?.isConnected && sig === this.sig) return;
    this.sig = sig;
    if (!zone) {
      zone = el("div", { id: "nowFiche", class: "nowFiche" });
      $("#nowDetail").after(zone);
    }
    const lignes = texte => esc(texte).replace(/\n/g, "<br>");
    zone.innerHTML = `${fiche.objectif ? `<div class="nfObj"><b>Objectif</b><span>${lignes(fiche.objectif)}</span></div>` : ""}
      ${
        (fiche.phases || []).length
          ? `<div class="nfPhases" role="group" aria-label="Phases de la séance">${fiche.phases.map((phase, i) => `<button type="button" class="ficheMaintenantPhase${i === k ? " on" : i < k ? " fait" : ""}" data-aller-phase="${i}" ${i === k ? 'aria-current="step"' : ""} title="${esc(phase.nom || "Phase " + (i + 1))}${+phase.duree ? " · " + fpMin(+phase.duree) : ""} : afficher cette phase"><i>${i + 1}</i><span>${esc(phase.nom || "Phase " + (i + 1))}</span>${+phase.duree ? `<small>${+phase.duree}'</small>` : ""}</button>`).join("")}
        ${auto ? "" : `<button type="button" class="nfAuto" data-aller-phase="auto" title="Revenir à la phase prévue à cette heure">${svg("actualiser")}<span>Suivre l'horaire</span></button>`}</div>`
          : ""
      }
      ${
        phase
          ? `<div class="nfPhase"><div class="ficheMaintenantPhaseTitre"><b>${esc(phase.nom || "Phase " + (k + 1))}</b><span>${[phase.modalite, +phase.duree ? fpMin(+phase.duree) : ""].filter(Boolean).map(esc).join(" · ")}</span>
          ${reste != null && auto && e.debut && !e.apercu ? `<span class="nfReste">${reste < 1 ? "à terminer" : `encore ${fpMin(Math.ceil(reste))}`}</span>` : ""}
          ${+phase.duree ? `<button type="button" class="nfMin" title="Minuteur pour cette phase (lancé aussitôt)" aria-label="Minuteur pour cette phase">${svg("minuteur")}</button>` : ""}</div>
        ${phase.role ? `<div class="nfRole">${lignes(phase.role)}</div>` : ""}
        ${phase.consigne ? `<div class="nfCons" title="La consigne des élèves pour cette phase : le bouton « Consignes » l'affiche en grand">${svg("message")}<span>${lignes(phase.consigne)}</span></div>` : ""}</div>`
          : ""
      }
      ${fiche.materiel && !activite.materiel ? `<div class="nfMat"><b>Matériel :</b> ${lignes(fiche.materiel)}</div>` : ""}
      ${fiche.aide || fiche.plus ? `<details class="nfDiff"><summary>Différenciation</summary>${fiche.aide ? `<div><b>Pour aider :</b> ${lignes(fiche.aide)}</div>` : ""}${fiche.plus ? `<div><b>Pour aller plus loin :</b> ${lignes(fiche.plus)}</div>` : ""}</details>` : ""}`;
    this.brancherBoutonsPhase(zone, fiche, activite);
    const compteMinutes = $(".nfMin", zone);
    if (compteMinutes) compteMinutes.onclick = () => this.minuteur(phase, reste);
  },
  /** Écrit le temps qui reste dans la phase. */
  minuteur(phase, reste) {
    Minuteur.ouvrir();
    Minuteur.retablir({ manuel: true });
    Minuteur.retablir({ act: phase.nom || "Phase" });
    Minuteur.retablir({ ens: "" });
    Minuteur.regler(Math.max(1, Math.ceil(reste || +phase.duree || 1)) * 60000);
    Minuteur.marcheArret();
  },
  /** Montre la suite de la journée dans l'écran du moment. */
  majEnsuite(e) {
    const conteneur = $("#nextHeure")?.parentElement;
    if (!conteneur) return;
    const n = e.type === "cours" ? e.sl[e.i + 1] : null,
      mat = n ? n.materiel || this.deActivite(n)?.materiel || "" : "";
    let zone = $("#nextMat");
    if (!mat) {
      zone?.remove();
      return;
    }
    if (!zone) {
      zone = el("div", { id: "nextMat", class: "nextMat" });
      conteneur.append(zone);
    }
    const html = `<b>À sortir :</b> ${esc(mat)}`;
    if (zone._html !== html) {
      zone._html = html;
      zone.innerHTML = html;
      zone.title = `Matériel de « ${n.titre} » : ${mat}`;
    }
  },

  /* ----- l'écran « Consignes » (journee/cours-double.js) : la consigne de la phase en cours de la fiche ----- */
  /** a : l'activité montrée (celle du niveau choisi) ; s, e : l'activité du fil principal et l'état de la journée */
  consignes(activite, seance, e) {
    const fiche = this.deActivite(activite);
    if (!fiche || !(fiche.phases || []).length) return null;
    const k = this.phaseCourante(fiche, seance, e),
      phase = fiche.phases[k];
    return {
      fichePreparation: fiche,
      k,
      phase,
      n: fiche.phases.length,
      etapes: etapesConsigne(phase.consigne),
      sous: [phase.nom || `Phase ${k + 1}`, phase.modalite].filter(Boolean).join(" · "),
    };
  },
  /** Écrit la consigne c de la phase en cours de l'activité a dans sa fiche. @param {string} c @param {object} a */
  async ecrireConsigne(consigne, premiere) {
    const texte = await Dialogue.saisir({
      titre: `Consignes : ${consigne.phase.nom || premiere.titre}`,
      multi: true,
      valeur: consigne.phase.consigne || "",
      ok: "Enregistrer",
      aide: "Une consigne par ligne. Elle est enregistrée dans la fiche de préparation de cette séance.",
    });
    if (texte == null) return false;
    this.modifier(consigne.fichePreparation.id, fiche => {
      const phase = fiche.phases.find(phase => phase.id === consigne.phase.id);
      if (phase) phase.consigne = texte.trim();
    });
    return true;
  },

  /** ----- la fiche en fenêtre (depuis « En ce moment », le widget « Journée », une activité de Préparer) ----- */
  ouvrirFenetre(id) {
    const fiche = this.trouver(id);
    if (!fiche) return toast("Fiche de préparation introuvable : elle a peut-être été supprimée.", "warn");
    const ancien = document.getElementById("p-fiche");
    if (ancien && ancien.dataset.fiche !== id) Panneaux.fermer("fiche");
    const panneau = Panneaux.ouvrir(
      "fiche",
      { titre: "Fiche de préparation", icone: "fichePrep", largeur: 46, h: 46 },
      (barre, panneau) => {
        panneau.dataset.fiche = id;
        barre.classList.add("fpFen");
        if (!Widgets.restreint())
          Panneaux.action(panneau, {
            icone: "crayonEdit",
            nom: "Modifier la fiche (Préparer › Fiches de préparation)",
            clic: () => this.editer(id),
          });
        const zone = el("div", { class: "fpFenZ" });
        barre.append(zone);
        this.apercu(zone, this.trouver(id));
      }
    );
    return panneau;
  },
  /* une fenêtre ouverte suit sa fiche */
  majFenetre() {
    const panneau = document.getElementById("p-fiche"),
      zone = panneau && $(".fpFenZ", panneau);
    if (!zone) return;
    const fiche = this.trouver(panneau.dataset.fiche);
    if (fiche) this.apercu(zone, fiche);
    else Panneaux.fermer("fiche");
  },

  /** ----- l'écran de Préparer : la liste, puis l'éditeur d'une fiche et son aperçu ----- */
  rendre(zone, barre) {
    this.zone = zone;
    zone.classList.add("ficheZoneEcran");
    if (this.courante && !this.trouver(this.courante)) this.courante = null;
    if (this.courante) this.rendreEditeur(zone, barre);
    else this.rendreListe(zone, barre);
  },
  /** Crée une fiche vide et l'ouvre. */
  creer() {
    const fiche = this.enregistrer(
      this.nouvelle(this.filtreMat && typesActivites()[this.filtreMat] ? { type: this.filtreMat } : {})
    );
    this.courante = fiche.id;
    Preparer.rendre();
    setTimeout(() => $("#fpTitre")?.focus(), 60);
  },
  /** Vrai si la fiche est de la matière choisie (s'il y en a une) et contient le texte cherché (titre, objectif,
   *  séance, matériel). */
  passeLeFiltre(fiche, requete) {
    const texte = texteDeRecherche([fiche.titre, fiche.objectif, fiche.seance, fiche.materiel].join(" "));
    return (!this.filtreMat || fiche.type === this.filtreMat) && (!requete || texte.includes(requete));
  },
  /** Dessine la liste des fiches. */
  rendreListe(zone, barre) {
    const tous = this.liste(),
      types = typesActivites();
    barre.innerHTML = `<button class="btn actionPrincipale" id="fpNouv">${svg("ajouter", "iconeSvg iconeDansTexte")}Nouvelle fiche</button>`;
    $("#fpNouv", barre).onclick = () => this.creer();
    if (!tous.length) {
      zone.innerHTML = `<div class="card fpVide"><span class="fpVideI">${svg("fichePrep")}</span><h2>Pas encore de fiche de préparation</h2>
        <p>Une fiche décrit une séance : son objectif, le matériel, les phases avec leur durée et la consigne des élèves, la différenciation et le bilan.</p>
        <p class="small">Liée à une activité, elle s'affiche dans « En ce moment » sur l'Accueil, phase par phase, et le bouton « Consignes » montre en grand la consigne de la phase en cours. Elle s'imprime ou s'enregistre en PDF.</p>
        <button class="btn actionPrincipale" id="fpNouv2">${svg("ajouter", "iconeSvg iconeDansTexte")}Écrire ma première fiche</button></div>`;
      $("#fpNouv2", zone).onclick = () => this.creer();
      return;
    }
    const presents = [...new Set(tous.map(fiche => fiche.type))].filter(type => types[type]);
    if (this.filtreMat && !presents.includes(this.filtreMat)) this.filtreMat = "";
    zone.innerHTML = `<div class="ficheListeEntete"><h2>Fiches de préparation <small>${tous.length}</small></h2><span style="flex:1"></span>
        <input type="search" id="ficheRecherche" placeholder="Chercher une fiche" aria-label="Chercher une fiche" value="${esc(this.filtre)}">
        <select id="ficheFiltreMatiere" aria-label="Matière"><option value="">Toutes les matières</option>${presents.map(type => `<option value="${esc(type)}"${this.filtreMat === type ? " selected" : ""}>${esc(types[type].nom)}</option>`).join("")}</select></div>
      <div class="fpGrille" id="fpGrille"></div>`;
    /** Dessine les cartes des fiches selon le filtre. */
    const dessiner = () => {
      const requete = texteDeRecherche(this.filtre), // filtrer par matière et par texte, puis les dernières modifiées d'abord
        liste = tous
          .filter(fiche => this.passeLeFiltre(fiche, requete))
          .sort((premiere, seconde) => (seconde.modifie || 0) - (premiere.modifie || 0));
      const cartes = $("#fpGrille", zone);
      cartes.innerHTML =
        liste
          .map(fiche => {
            const usages = this.usages(fiche.id),
              total = this.total(fiche),
              n = (fiche.phases || []).length;
            return `<div class="fpCarte" data-identifiant-fiche="${esc(fiche.id)}" style="--c:${couleur(fiche.type)}" tabindex="0" role="button" aria-label="Ouvrir la fiche ${esc(fiche.titre || "sans titre")}">
          <span class="ficheCarteIcone">${svg(this.matiere(fiche).icone)}</span>
          <div class="ficheCarteTitre"><b>${esc(fiche.titre || "Sans titre")}</b><span>${esc(this.matiere(fiche).nom)}${fiche.seance ? ` · ${esc(fiche.seance)}` : ""}${n ? ` · ${n} phase${n > 1 ? "s" : ""}` : ""}${total ? ` · ${fpMin(total)}` : ""}</span>
            <small class="${usages.length ? "lie" : ""}">${usages.length ? `${svg("lien")} ${esc(this.usageTexte(usages[0]))}${usages.length > 1 ? ` (+ ${usages.length - 1})` : ""}` : "Pas encore liée à une activité"}</small></div>
          <span class="ficheCarteActions"><button type="button" class="btn mini" data-dup title="Dupliquer cette fiche" aria-label="Dupliquer">${svg("dupliquer")}</button><button type="button" class="btn mini" data-sup title="Supprimer cette fiche" aria-label="Supprimer">${svg("corbeille")}</button></span></div>`;
          })
          .join("") || `<p class="small fpRien">Aucune fiche ne correspond.</p>`;
      cartes.querySelectorAll(".fpCarte").forEach(carte => {
        const id = carte.dataset.identifiantFiche,
          ouvrir = () => {
            this.courante = id;
            Preparer.rendre();
          };
        carte.onclick = evenement => {
          if (!evenement.target.closest("button")) ouvrir();
        };
        carte.onkeydown = evenement => {
          if ((evenement.key === "Enter" || evenement.key === " ") && evenement.target === carte) {
            evenement.preventDefault();
            ouvrir();
          }
        };
        $("[data-dup]", carte).onclick = () => {
          this.dupliquer(id);
          Preparer.rendre();
        };
        $("[data-sup]", carte).onclick = async () => {
          if (await this.supprimer(id)) Preparer.rendre();
        };
      });
    };
    dessiner();
    const champ = $("#ficheRecherche", zone);
    champ.oninput = () => {
      this.filtre = champ.value;
      dessiner();
    };
    champ.onkeydown = evenement => evenement.stopPropagation();
    $("#ficheFiltreMatiere", zone).onchange = evenement => {
      this.filtreMat = evenement.target.value;
      dessiner();
    };
  },
  /** Dessine l'éditeur d'une fiche. */
  rendreEditeur(zone, barre) {
    const id = this.courante;
    barre.innerHTML = `<button class="btn" id="ficheDupliquer" title="Dupliquer cette fiche" aria-label="Dupliquer cette fiche">${svg("dupliquer")}</button><button class="btn" id="ficheSupprimer" title="Supprimer cette fiche" aria-label="Supprimer cette fiche">${svg("corbeille")}</button>
      <button class="btn" id="fpRetour" title="Revenir à la liste des fiches">${svg("precedent", "iconeSvg iconeDansTexte")}Toutes les fiches</button>`;
    $("#fpRetour", barre).onclick = () => {
      this.courante = null;
      Preparer.rendre();
    };
    $("#ficheDupliquer", barre).onclick = () => {
      const n = this.dupliquer(id);
      if (n) {
        this.courante = n.id;
        Preparer.rendre();
      }
    };
    $("#ficheSupprimer", barre).onclick = async () => {
      if (await this.supprimer(id)) Preparer.rendre();
    };
    zone.innerHTML = `<div class="editeurDisposition ficheGrille"><div class="card editeurFormulaire fpForm" id="fpForm"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="fpInfo"></b><span style="flex:1"></span>
      ${BarreSortie.imprimer("fpImp", "Imprimer", this.trouver(id).titre || "Fiche de préparation")}</div><div class="meZone a4Zone" id="fpApercu"></div></div></div>`;
    $("#fpImp", zone).onclick = () => {
      const fiche = this.trouver(id);
      A4.imprimer(fiche.titre || "Fiche de préparation", this.pages(fiche), { css: this.CSS });
    };
    this.formulaire();
    this.majApercu();
  },
  /* le formulaire : chaque champ s'enregistre en quittant ; l'aperçu suit la frappe */
  formulaire() {
    const zone = this.zone,
      form = zone && $("#fpForm", zone),
      fiche = this.trouver(this.courante);
    if (!form || !fiche) return;
    const types = Object.entries(typesActivites()).filter(([cle]) => cle !== "pause"),
      usages = this.usages(fiche.id),
      total = this.total(fiche);
    form.innerHTML = this.htmlFormulaire(fiche, types, usages, total);
    this.brancherSaisie(form, fiche);
    this.brancherPhases(form, fiche, usages);
  },
  /* le formulaire de la fiche : titre, matière, objectif, matériel, phases, différenciation, bilan, activités liées */
  htmlFormulaire(fiche, types, usages, total) {
    const zone = (k, valeur, indication, rows = 2) =>
      `<textarea data-champ-fiche="${k}" rows="${rows}" placeholder="${esc(indication)}">${esc(valeur || "")}</textarea>`;
    return `<label class="ficheChamp ficheChampTitre"><span>Titre de la séance</span><input type="text" id="fpTitre" data-champ-fiche="titre" value="${esc(fiche.titre)}" placeholder="Ex. : Le son [ou], découverte"></label>
      <div class="fpLigne"><label class="ficheChamp"><span>Matière</span><select data-champ-fiche="type">${types.map(([type, x]) => `<option value="${esc(type)}"${fiche.type === type ? " selected" : ""}>${esc(x.nom)}</option>`).join("")}</select></label>
        <label class="ficheChamp"><span>Séance</span><input type="text" data-champ-fiche="seance" value="${esc(fiche.seance)}" placeholder="Ex. : séance 2 sur 5"></label>
        ${
          coursDouble()
            ? `<label class="ficheChamp"><span>Niveau</span><select data-champ-fiche="niveau"><option value="">Tous</option>${niveauxClasse()
                .map(niveau => `<option${fiche.niveau === niveau ? " selected" : ""}>${esc(niveau)}</option>`)
                .join("")}</select></label>`
            : ""
        }</div>
      <label class="ficheChamp"><span>Objectif <small>ce que les élèves apprennent</small></span>${zone("objectif", fiche.objectif, "À la fin de la séance, les élèves savent…")}</label>
      <label class="ficheChamp"><span>Compétence du programme <small>facultatif</small></span><input type="text" data-champ-fiche="competence" value="${esc(fiche.competence)}" placeholder="Ex. : identifier des mots de manière de plus en plus aisée"></label>
      <label class="ficheChamp"><span>Matériel</span>${zone("materiel", fiche.materiel, "Ardoises, étiquettes, fichier page 24…", 1)}</label>
      <h3>Déroulement <small id="fpTotal">${total ? `${fpMin(total)} en tout` : ""}</small></h3>
      <div class="fpPhases" id="fpPhases">${(fiche.phases || [])
        .map(
          (phase, i) => `<div class="fichePhase" data-identifiant-phase="${esc(phase.id)}">
        <div class="fpPhH"><i>${i + 1}</i><input type="text" data-champ-phase="nom" list="fpNoms" value="${esc(phase.nom)}" placeholder="Nom de la phase" aria-label="Nom de la phase ${i + 1}">
          <label class="ficheDuree" title="Durée de la phase, en minutes"><input type="number" data-champ-phase="duree" min="0" max="180" step="1" value="${esc(phase.duree)}" aria-label="Durée en minutes"><span>min</span></label>
          <select data-champ-phase="modalite" aria-label="Modalité de travail">${["", ...FP_MODALITES, ...(phase.modalite && !FP_MODALITES.includes(phase.modalite) ? [phase.modalite] : [])].map(modalite => `<option value="${esc(modalite)}"${(phase.modalite || "") === modalite ? " selected" : ""}>${esc(modalite || "Modalité")}</option>`).join("")}</select>
          <span class="fpPhB"><button type="button" class="btn mini" data-deplacer-phase="-1" title="Monter cette phase" aria-label="Monter"${i ? "" : " disabled"}>${svg("haut")}</button><button type="button" class="btn mini" data-deplacer-phase="1" title="Descendre cette phase" aria-label="Descendre"${i < fiche.phases.length - 1 ? "" : " disabled"}>${svg("bas")}</button><button type="button" class="btn mini" data-supprimer-phase title="Retirer cette phase" aria-label="Retirer la phase">${svg("corbeille")}</button></span></div>
        <div class="fpPhC"><label><span>Ce que je fais</span><textarea data-champ-phase="role" rows="2" placeholder="Déroulé, questions posées, points de vigilance…">${esc(phase.role)}</textarea></label>
          <label><span>Consigne pour les élèves</span><textarea data-champ-phase="consigne" rows="2" placeholder="Une consigne par ligne : elle s'affiche en grand avec le bouton « Consignes »">${esc(phase.consigne)}</textarea></label></div></div>`
        )
        .join("")}</div>
      <datalist id="fpNoms">${FP_PHASES.map(phase => `<option value="${phase}">`).join("")}</datalist>
      <div class="fpPhAdd"><button type="button" class="btn" id="fpAddP">${svg("ajouter", "iconeSvg iconeDansTexte")}Ajouter une phase</button>${(fiche.phases || []).length ? "" : `<button type="button" class="btn" id="fpQuatre" title="Découverte, manipulation, institutionnalisation, entraînement">${svg("liste", "iconeSvg iconeDansTexte")}Les quatre phases d'une séance</button>`}</div>
      <h3>Différenciation</h3>
      <div class="fpLigne"><label class="ficheChamp"><span>Pour aider</span>${zone("aide", fiche.aide, "Étayage : groupe avec l'adulte, support allégé, matériel…")}</label>
        <label class="ficheChamp"><span>Pour aller plus loin</span>${zone("plus", fiche.plus, "Enrichissement : défi, tâche plus complexe, tutorat…")}</label></div>
      <h3>Bilan <small>après la séance</small></h3>
      <label class="ficheChamp">${zone("bilan", fiche.bilan, "Ce qui a marché, ce qui est à reprendre, les élèves à revoir…")}</label>
      <h3>Activités liées</h3>
      <div class="fpLiens">${usages.map((usage, i) => `<span class="fpLien">${svg(usage.quoi === "type" ? "calendrier" : "cahierJ")}<span>${esc(this.usageTexte(usage))}</span><button type="button" data-delier-usage="${i}" title="Retirer ce lien" aria-label="Retirer ce lien">${svg("fermer")}</button></span>`).join("") || `<span class="small">Cette fiche n'est liée à aucune activité : « En ce moment » ne peut pas encore l'afficher.</span>`}
        <button type="button" class="btn" id="fpLier">${svg("lien", "iconeSvg iconeDansTexte")}Lier à une activité</button></div>`;
  },
  /* la saisie : Échap, hauteur des zones de texte, total des durées, enregistrement à chaque changement */
  brancherSaisie(form, fiche) {
    form.onkeydown = evenement => {
      if (evenement.key !== "Escape") evenement.stopPropagation();
    };
    const ajuster = champ => {
      champ.style.height = "auto";
      champ.style.height = champ.scrollHeight + 2 + "px";
    };
    form.querySelectorAll("textarea").forEach(champ => {
      ajuster(champ);
      champ.addEventListener("input", () => ajuster(champ));
    });
    form.addEventListener("input", () => {
      const n = this.lireFormulaire(form, fiche),
        totalApres = this.total(n);
      $("#fpTotal", form).textContent = totalApres ? `${fpMin(totalApres)} en tout` : "";
      clearTimeout(this._ap);
      this._ap = setTimeout(() => this.majApercu(n), 250);
    });
    form.addEventListener("change", () => {
      this.garderFormulaire(form, fiche);
      this.majApercu();
    });
  },
  /* les phases (ajouter, les quatre phases, monter, descendre, retirer) et les liens aux activités */
  brancherPhases(form, fiche, usages) {
    /** Applique un changement aux phases, puis redessine. */
    const refaire = action => {
      this.garderFormulaire(form, fiche);
      this.modifier(fiche.id, action);
      this.formulaire();
      this.majApercu();
    };
    $("#fpAddP", form).onclick = () => {
      refaire(x => x.phases.push(this.phase()));
      const champsNom = form.querySelectorAll('.fichePhase [data-champ-phase="nom"]');
      champsNom[champsNom.length - 1]?.focus();
    };
    const boutonQuatre = $("#fpQuatre", form);
    if (boutonQuatre)
      boutonQuatre.onclick = () =>
        refaire(x => {
          x.phases = FP_QUATRE.map(([phase, minutes]) => this.phase(phase, minutes));
        });
    form.querySelectorAll(".fichePhase").forEach(ligne => {
      const pid = ligne.dataset.identifiantPhase;
      $("[data-supprimer-phase]", ligne).onclick = () =>
        refaire(x => {
          x.phases = x.phases.filter(phase => phase.id !== pid);
        });
      ligne.querySelectorAll("[data-deplacer-phase]").forEach(
        bouton =>
          (bouton.onclick = () =>
            refaire(x => {
              const i = x.phases.findIndex(phase => phase.id === pid),
                j = i + +bouton.dataset.deplacerPhase;
              if (i < 0 || j < 0 || j >= x.phases.length) return;
              [x.phases[i], x.phases[j]] = [x.phases[j], x.phases[i]];
            }))
      );
    });
    form.querySelectorAll("[data-delier-usage]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          this.garderFormulaire(form, fiche);
          if (await this.delier(fiche.id, usages[+bouton.dataset.delierUsage])) {
            this.formulaire();
          }
        })
    );
    $("#fpLier", form).onclick = async () => {
      const n = this.garderFormulaire(form, fiche);
      if (await this.dialogueLier(n)) this.formulaire();
    };
  },
  /* la fiche telle qu'elle est écrite à l'écran (les champs en cours de frappe compris) */
  lireFormulaire(form, fiche) {
    const n = structuredClone(this.trouver(fiche.id));
    form.querySelectorAll("[data-champ-fiche]").forEach(champ => {
      n[champ.dataset.champFiche] =
        champ.dataset.champFiche === "titre" || champ.tagName === "SELECT"
          ? champ.value.trim()
          : champ.value.replace(/\s+$/, "");
    });
    if (!n.niveau) delete n.niveau;
    form.querySelectorAll(".fichePhase").forEach(ligne => {
      const phase = n.phases.find(phase => phase.id === ligne.dataset.identifiantPhase);
      if (!phase) return;
      ligne.querySelectorAll("[data-champ-phase]").forEach(champ => {
        const k = champ.dataset.champPhase;
        phase[k] =
          k === "duree"
            ? champ.value === ""
              ? ""
              : Math.max(0, Math.min(180, Math.round(+champ.value) || 0))
            : champ.value.replace(/\s+$/, "");
      });
    });
    return n;
  },
  /* enregistre la fiche écrite à l'écran si elle a changé ; rend la fiche */
  garderFormulaire(form, fiche) {
    const n = this.lireFormulaire(form, fiche),
      ancienne = this.trouver(fiche.id),
      { modifie: _dateAvant, ...x } = ancienne,
      { modifie: _dateApres, ...y } = n;
    if (JSON.stringify(x) === JSON.stringify(y)) return ancienne;
    return this.enregistrer(n);
  },
  /* « Lier à une activité » : un jour de classe, puis une de ses activités */
  async dialogueLier(fiche) {
    const defaut = prochainJourDeClasse(ajouterJours(maintenant(), -1)) || maintenant();
    const reponse = await Dialogue.ouvrir(
      `<h3>Lier la fiche à une activité</h3><p class="small">Pendant cette activité, « En ce moment » et l'écran « Consignes » liront la fiche « ${esc(fiche.titre || "Sans titre")} ».</p>
      <label>Jour <input type="date" id="ficheLierJour" value="${texteDeLaDate(defaut)}"></label> <label>Activité <select id="ficheLierActivite"></select></label>
      <p class="small">Pour qu'une fiche revienne chaque semaine, joignez-la à l'activité dans « Emploi du temps » (Joindre › Fiche).</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Lier</button></div>`,
      (dialogue, fermer) => {
        /** Remplit la liste des créneaux où lier la fiche. */
        const remplir = () => {
          const x = dateDuTexte($("#ficheLierJour", dialogue).value),
            seances = ((x && planComplet(x)) || [])
              .map((seance, i) => ({ seance, i }))
              .filter(entree => entree.seance.type !== "pause");
          const pref =
            seances.find(seance => seance.seance.type === fiche.type && !this.lien(seance.seance)) ||
            seances.find(seance => seance.seance.type === fiche.type);
          $("#ficheLierActivite", dialogue).innerHTML = seances.length
            ? seances
                .map(
                  seance =>
                    `<option value="${seance.i}"${pref === seance ? " selected" : ""}>${plage(seance.seance)} · ${esc(seance.seance.titre)}${seance.seance.niveau ? ` (${esc(seance.seance.niveau)})` : ""}</option>`
                )
                .join("")
            : `<option value="">Pas de classe ce jour-là</option>`;
        };
        remplir();
        $("#ficheLierJour", dialogue).onchange = remplir;
        dialogue.addEventListener("keydown", evenement => evenement.stopPropagation());
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () => {
          const x = $("#ficheLierJour", dialogue).value,
            i = $("#ficheLierActivite", dialogue).value;
          if (!x || i === "") return toast("Choisissez un jour de classe et une activité.", "warn");
          fermer({ date: x, i: +i });
        };
      }
    );
    if (!reponse) return false;
    const seance = planComplet(dateDuTexte(reponse.date))?.[reponse.i];
    if (!seance) return false;
    return this.lier(fiche, { quoi: "jour", date: reponse.date, i: reponse.i, activite: seance });
  },

  /* ----- la fiche en A4 : aperçu, impression, PDF ----- */
  CSS: `.ficheTete{display:flex;align-items:stretch;gap:5mm;border-bottom:1.6px solid #1d2733;padding-bottom:3mm;margin-bottom:4mm}
.ficheTeteMatiere{flex:none;display:flex;align-items:center;justify-content:center;min-width:26mm;max-width:40mm;padding:1.5mm 3mm;border-radius:3mm;color:#fff;font-weight:700;font-size:11pt;text-align:center;line-height:1.15;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ficheTete h1{flex:1;font-size:18pt;margin:0;line-height:1.15;align-self:center}.ficheTete h1 small{display:block;font-size:10.5pt;font-weight:400;color:#5a6470;margin-top:1mm}
.ficheTeteDate{flex:none;align-self:center;text-align:right;font-size:10pt;color:#5a6470;line-height:1.35}
.ficheBloc{margin-bottom:3.5mm;font-size:11.5pt;line-height:1.35}
.ficheBloc>b,.ficheBlocTitre{display:block;font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;color:#5a6470;font-weight:700;margin-bottom:.8mm}
.fpObj{border:1.3px solid #1d2733;border-radius:2.5mm;padding:2.5mm 3.5mm}
.fpObj .fpComp{margin-top:1.5mm;font-size:10.5pt;color:#3a4654}
.fpTab{width:100%;border-collapse:collapse;font-size:10.5pt;line-height:1.3;margin-bottom:3.5mm;table-layout:fixed}
.fpTab th{font-size:9pt;text-transform:uppercase;letter-spacing:.05em;color:#5a6470;text-align:left;padding:1.2mm 2mm;border-bottom:1.3px solid #1d2733}
.fpTab td{vertical-align:top;padding:2mm;border-bottom:.8px solid #c3c9cf}
.fpTab .c1{width:46mm}.fpTab .ficheColonneRole{width:42%}
.fpTab td.c1 b{display:block;font-size:10pt;overflow-wrap:anywhere}.fpTab td.c1 span{display:block;color:#5a6470;font-size:9.5pt;margin-top:.6mm}
.fpTab td.ficheColonneConsigne{background:#f3f5f8;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.fpDeux{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.fpDeux b{display:block;font-size:10pt;color:#3a4654;margin-bottom:.5mm}
.ficheLigneBilan{border-bottom:1px dotted #9aa3ad;height:8mm}
.fpVideT{color:#9aa3ad;font-style:italic}`,
  /** La couleur d'impression selon le type de fiche. */
  couleurImp(type) {
    return (
      getComputedStyle(document.documentElement)
        .getPropertyValue("--c-" + (type || "rituel"))
        .trim() || "#56687b"
    );
  },
  /* les blocs de la fiche, dans l'ordre : l'en-tête, les informations, le déroulement (une ligne par phase), la fin */
  blocs(fiche) {
    const ligneHtml = texte => esc(texte || "").replace(/\n/g, "<br>"),
      matiere = this.matiere(fiche),
      total = this.total(fiche),
      usage = this.usages(fiche.id).find(usage => usage.quoi === "jour");
    const quand = usage
      ? (() => {
          const dateIso = dateDuTexte(usage.date);
          return `${majuscule(dateTexte(dateIso))}<br>${plage(usage.activite)}`;
        })()
      : "";
    const sous = [fiche.seance, fiche.niveau || (coursDouble() ? "" : niveauxClasse()[0]), total ? fpMin(total) : ""]
      .filter(Boolean)
      .map(esc)
      .join(" · ");
    const tete = `<div class="ficheTete"><div class="ficheTeteMatiere" style="background:${this.couleurImp(fiche.type)}">${esc(matiere.nom)}</div><h1>${esc(fiche.titre || "Fiche de préparation")}${sous ? `<small>${sous}</small>` : ""}</h1>${quand ? `<div class="ficheTeteDate">${quand}</div>` : ""}</div>`;
    const avant = [tete];
    if (fiche.objectif || fiche.competence)
      avant.push(
        `<div class="ficheBloc fpObj"><b>Objectif</b>${ligneHtml(fiche.objectif) || `<span class="fpVideT">à préciser</span>`}${fiche.competence ? `<div class="fpComp"><b>Compétence du programme :</b> ${ligneHtml(fiche.competence)}</div>` : ""}</div>`
      );
    if (fiche.materiel) avant.push(`<div class="ficheBloc"><b>Matériel</b>${ligneHtml(fiche.materiel)}</div>`);
    const lignes = (fiche.phases || []).map(
      (phase, i) =>
        `<tr><td class="c1"><b>${i + 1}. ${esc(phase.nom || "Phase")}</b><span>${[+phase.duree ? fpMin(+phase.duree) : "", phase.modalite].filter(Boolean).map(esc).join(" · ")}</span></td><td class="ficheColonneRole">${ligneHtml(phase.role)}</td><td class="ficheColonneConsigne">${ligneHtml(phase.consigne)}</td></tr>`
    );
    const apres = [];
    if (fiche.aide || fiche.plus)
      apres.push(
        `<div class="ficheBloc"><div class="ficheBlocTitre">Différenciation</div><div class="fpDeux"><div><b>Pour aider</b>${ligneHtml(fiche.aide)}</div><div><b>Pour aller plus loin</b>${ligneHtml(fiche.plus)}</div></div></div>`
      );
    apres.push(
      `<div class="ficheBloc"><b>Bilan</b>${fiche.bilan ? ligneHtml(fiche.bilan) : `<div class="ficheLigneBilan"></div><div class="ficheLigneBilan"></div><div class="ficheLigneBilan"></div>`}</div>`
    );
    return { avant, lignes, apres };
  },
  TETE_TAB: `<thead><tr><th class="c1">Phase</th><th class="ficheColonneRole">Ce que je fais</th><th class="ficheColonneConsigne">Consigne pour les élèves</th></tr></thead>`,
  /* mise en pages : les blocs sont mesurés à la largeur d'une page A4, puis répartis (le tableau se coupe entre deux phases) */
  pages(fiche) {
    const { avant, lignes, apres } = this.blocs(fiche),
      tab = lignes =>
        lignes.length ? `<table class="fpTab">${this.TETE_TAB}<tbody>${lignes.join("")}</tbody></table>` : "";
    const mesure = el("div");
    mesure.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none";
    mesure.innerHTML = `<style>${A4.CSS}${this.CSS}.fpMes .pageA4{height:auto;overflow:visible}</style><div class="fpMes"><section class="pageA4">${avant.map(bloc => `<div data-bloc>${bloc}</div>`).join("")}${tab(lignes)}${apres.map(bloc => `<div data-bloc>${bloc}</div>`).join("")}</section></div>`;
    document.body.append(mesure);
    /** Mesure la hauteur d'un élément. */
    const haut = x => {
      const rect = x.getBoundingClientRect(),
        styleCalcule = getComputedStyle(x.firstElementChild || x);
      return rect.height + (parseFloat(styleCalcule.marginBottom) || 0);
    };
    const hautBlocs = [...mesure.querySelectorAll("[data-bloc]")].map(haut),
      hautLignes = [...mesure.querySelectorAll(".fpTab tbody tr")].map(ligne => ligne.getBoundingClientRect().height),
      hautEntete = mesure.querySelector(".fpTab thead")?.getBoundingClientRect().height || 0;
    const pixelsParMm = 96 / 25.4,
      hauteurUtile = (297 - 22 - 7) * pixelsParMm; // hauteur utile : la page moins ses marges et le pied
    mesure.remove();
    const pages = [[]];
    let h = 0;
    const page = () => {
        pages.push([]);
        h = 0;
      },
      /** Place un bloc dans la page. */
      poser = (html, x) => {
        if (h && h + x > hauteurUtile) page();
        pages[pages.length - 1].push(html);
        h += x;
      };
    avant.forEach((bloc, i) => poser(bloc, hautBlocs[i]));
    let lot = [];
    /** Vide la page en cours. */
    const vider = () => {
      if (lot.length) {
        pages[pages.length - 1].push(tab(lot));
        lot = [];
        h += 3.5 * pixelsParMm;
      }
    };
    lignes.forEach((ligne, i) => {
      const besoin = hautLignes[i] + (lot.length ? 0 : hautEntete);
      if (h && h + besoin > hauteurUtile) {
        vider();
        page();
      }
      if (!lot.length) h += hautEntete;
      lot.push(ligne);
      h += hautLignes[i];
    });
    vider();
    apres.forEach((bloc, i) => poser(bloc, hautBlocs[avant.length + i]));
    const n = pages.length;
    return pages.map((page, i) =>
      A4.page(
        `${page.join("")}<div class="a4Pied">Fiche de préparation${fiche.titre ? " · " + esc(fiche.titre) : ""}${n > 1 ? ` · page ${i + 1} sur ${n}` : ""}</div>`
      )
    );
  },
  /* aperçu à l'échelle de la zone (chaque zone garde son propre suivi de taille) */
  apercu(zone, fiche) {
    const pages = this.pages(fiche);
    zone.classList.add("a4Zone");
    zone.innerHTML = `<style>${A4.CSS}${this.CSS}</style><div class="a4Pile">${pages.join("")}</div>`;
    const pile = $(".a4Pile", zone),
      ajuster = () => {
        if (!pile.isConnected) return zone._ro?.disconnect();
        pile.style.zoom = Math.max(0.2, Math.min(1.4, (zone.clientWidth - 40) / ((210 * 96) / 25.4)));
      };
    ajuster();
    zone._ro?.disconnect();
    zone._ro = new ResizeObserver(ajuster);
    zone._ro.observe(zone);
    return pages.length;
  },
  /** Redessine l'aperçu de la fiche. */
  majApercu(fiche = this.trouver(this.courante)) {
    const zone = this.zone && $("#fpApercu", this.zone);
    if (!zone || !fiche) return;
    const haut = zone.scrollTop,
      n = this.apercu(zone, fiche),
      total = this.total(fiche);
    zone.scrollTop = haut;
    $("#fpInfo", this.zone).textContent =
      `${(fiche.phases || []).length} phase${(fiche.phases || []).length > 1 ? "s" : ""}${total ? ` · ${fpMin(total)}` : ""} · ${n} page${n > 1 ? "s" : ""}`;
    const bouton = $("#fpImp", this.zone);
    if (bouton) bouton.dataset.pdfNom = fiche.titre || "Fiche de préparation";
  },
};
/* l'Accueil se redessine (chaque seconde quand il est affiché) : l'extrait de la fiche suit la phase en cours */
Crochets.sur("journee:rendu", e => FichesPrep.majAccueil(e));
/* une fiche ou un lien a changé : la fenêtre ouverte et la liste suivent */
Crochets.sur("edt:change", () => {
  FichesPrep.sig = "";
});

/* la visualisation (le titre d'une fiche jointe, l'ouvrir) et les consignes en autonomie (la consigne de la phase en
   cours) montrent les fiches sans importer Préparer */
Visu.declarerFiches(FichesPrep);
Autonomie.declarerFiches(FichesPrep);

export { FichesPrep };
