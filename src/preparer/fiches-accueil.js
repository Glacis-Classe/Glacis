/* FICHES DE PRÉPARATION SUR L'ACCUEIL : la phase en cours (d'après le temps écoulé depuis le début de l'activité, ou
   choisie d'un clic), l'extrait de la fiche dans « En ce moment » (objectif, barre des phases, phase en cours, matériel,
   différenciation) et son bouton, le matériel de l'activité suivante dans « Ensuite », le minuteur d'une phase, et la
   consigne de la phase pour l'écran « Consignes ».
   Couche : fonctions (preparer/). Partie de FichesPrep (fiches-preparation.js), ajoutée par FichesPrep.declarerPartie ;
     emploie le minuteur (outils/), la journée (journee/deroule.js, cours-double.js) et le socle.
   Données : aucune en propre ; lit et écrit les fiches par FichesPrep (Store « fiches »).
   Accroches : aucune ; fiches-preparation.js écoute « journee:rendu » et appelle majAccueil.
   Pourquoi ainsi : ce qui se montre sur l'Accueil forme un tout ; à part, il garde fiches-preparation.js sous les
     1 000 lignes de code. */

import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { etapesConsigne } from "../documents/consignes.js";
import { Autonomie } from "../journee/cours-double.js";
import { etatJournee, tempsActivite } from "../journee/deroule.js";
import { Minuteur } from "../outils/minuteur.js";
import { FichesPrep, fpMin } from "./fiches-preparation.js";

/** @typedef {import("./fiches-preparation.js").Fiche} Fiche */
/** @typedef {import("./fiches-preparation.js").PhaseDeFiche} PhaseDeFiche */
/** @typedef {import("./fiches-preparation.js").MembresDeFichesPrep} MembresDeFichesPrep */
/** @typedef {import("../journee/deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("../journee/deroule.js").ActiviteDuJour} ActiviteDuJour */
/** Ce que l'écran « Consignes » lit de la phase en cours d'une fiche.
 *  @typedef {{fichePreparation: Fiche, k: number, phase: PhaseDeFiche, n: number, etapes: string[], sous: string}} ConsigneDePhase */
/** Les membres que cette partie ajoute à FichesPrep (la phase en cours, l'extrait sur l'Accueil, les consignes).
 *  @typedef {{cle: (fiche: Fiche, seance: ActiviteDuJour, e: EtatDeLaJournee) => string,
 *    phaseAuto: (fiche: Fiche, ecoule: number) => number,
 *    phaseCourante: (fiche: Fiche, seance: ActiviteDuJour, e: EtatDeLaJournee) => number,
 *    restePhase: (fiche: Fiche, seance: ActiviteDuJour, e: EtatDeLaJournee, k: number) => number|null,
 *    allerPhase: (fiche: Fiche, seance: ActiviteDuJour, e: EtatDeLaJournee, k: number|null) => void,
 *    brancherBoutonsPhase: (zone: ElementDePage, fiche: Fiche, activite: ActiviteDuJour) => void,
 *    placerBoutonDeLaFiche: (fiche: Fiche) => void, laisserLaPlaceALaSeance: () => void,
 *    signatureDeLExtrait: (fiche: Fiche, activite: ActiviteDuJour, e: EtatDeLaJournee, k: number, auto: boolean,
 *      reste: number|null) => string,
 *    majAccueil: (e: EtatDeLaJournee) => void, retirerLExtrait: () => void,
 *    minuteur: (phase: PhaseDeFiche, reste: number|null) => void, majEnsuite: (e: EtatDeLaJournee) => void,
 *    consignes: (activite: ActiviteDuJour, seance: ActiviteDuJour, e: EtatDeLaJournee) => ConsigneDePhase|null,
 *    ecrireConsigne: (consigne: ConsigneDePhase, premiere: ActiviteDuJour) => Promise<boolean>}} MembresDeLAccueil */

/** un texte de la fiche, ses retours à la ligne gardés @param {string} texte @returns {string} */
function avecRetours(texte) {
  return html`${String(texte)
    .split("\n")
    .flatMap((/** @type {string} */ ligne, /** @type {number} */ i) => [i ? html`<br>` : "", ligne])}`;
}

/** une phase dans la barre des phases sur l'Accueil : faite, en cours ou à venir @param {PhaseDeFiche} phase @param {number} i @param {number} k @returns {string} */
function boutonDePhaseHtml(phase, i, k) {
  let etat = "";
  if (i === k) etat = " on";
  else if (i < k) etat = " fait";
  const nom = phase.nom || "Phase " + (i + 1);
  const duree = +phase.duree ? " · " + fpMin(+phase.duree) : "";
  const minutes = !!+phase.duree && html`<small>${+phase.duree}'</small>`;
  return html`<button type="button" class="ficheMaintenantPhase${etat}" data-aller-phase="${i}" ${i === k ? html`aria-current="step"` : ""} \
title="${nom}${duree} : afficher cette phase"><i>${i + 1}</i><span>${nom}</span>${minutes}</button>`;
}

/** la barre des phases de la séance, et « Suivre l'horaire » quand on en a choisi une autre @param {Fiche} fiche @param {number} k @param {boolean} auto @returns {string} */
function boutonsDesPhasesHtml(fiche, k, auto) {
  if (!(fiche.phases || []).length) return "";
  const suivre =
    !auto &&
    html`<button type="button" class="accueilSuivreHoraire" data-aller-phase="auto" \
title="Revenir à la phase prévue à cette heure">${svg("actualiser")}<span>Suivre l'horaire</span></button>`;
  const phases = fiche.phases.map((phase, i) => boutonDePhaseHtml(phase, i, k));
  return html`<div class="accueilPhases" role="group" aria-label="Phases de la séance">${phases}
        ${suivre}</div>`;
}

/** le bouton du minuteur d'une phase qui a une durée @returns {string} */
function boutonDuMinuteurHtml() {
  return html`<button type="button" class="accueilMinuteur" title="Minuteur pour cette phase (lancé aussitôt)" aria-label="Minuteur pour cette phase">${svg("minuteur")}</button>`;
}

/** la consigne des élèves pour la phase (le bouton « Consignes » l'affiche en grand) @param {PhaseDeFiche} phase @returns {string} */
function consigneDeLaPhaseHtml(phase) {
  return html`<div class="accueilConsigne" title="La consigne des élèves pour cette phase : le bouton « Consignes » l'affiche en grand">\
${svg("message")}<span>${avecRetours(phase.consigne)}</span></div>`;
}

/** la phase en cours : son nom, sa modalité, ce qu'il en reste, son minuteur, le rôle du maître et la consigne
 *  @param {PhaseDeFiche} phase @param {number} k @param {number|null} reste @param {boolean} auto @param {EtatDeLaJournee} e @returns {string} */
function phaseEnCoursHtml(phase, k, reste, auto, e) {
  const aTerminer = reste != null && auto && !!e.debut && !e.apercu;
  const resteHtml =
    aTerminer &&
    html`<span class="accueilTempsRestant">${reste < 1 ? "à terminer" : `encore ${fpMin(Math.ceil(reste))}`}</span>`;
  const modalites = [phase.modalite, +phase.duree ? fpMin(+phase.duree) : ""].filter(Boolean).join(" · ");
  return html`<div class="accueilPhase"><div class="ficheMaintenantPhaseTitre"><b>${phase.nom || "Phase " + (k + 1)}</b><span>${modalites}</span>
          ${resteHtml}
          ${!!+phase.duree && boutonDuMinuteurHtml()}</div>
        ${phase.role && html`<div class="accueilRole">${avecRetours(phase.role)}</div>`}
        ${phase.consigne && consigneDeLaPhaseHtml(phase)}</div>`;
}

/** l'aide et l'enrichissement prévus par la fiche, repliés @param {Fiche} fiche @returns {string} */
function differenciationHtml(fiche) {
  if (!(fiche.aide || fiche.plus)) return "";
  const aide = fiche.aide && html`<div><b>Pour aider :</b> ${avecRetours(fiche.aide)}</div>`;
  const plus = fiche.plus && html`<div><b>Pour aller plus loin :</b> ${avecRetours(fiche.plus)}</div>`;
  return html`<details class="accueilDifferenciation"><summary>Différenciation</summary>${aide}${plus}</details>`;
}

/** l'extrait de la fiche sur l'Accueil : objectif, phases, phase en cours, matériel (si l'activité n'a pas le sien), différenciation
 *  @param {Fiche} fiche @param {ActiviteDuJour} activite @param {PhaseDeFiche|undefined} phase @param {number} k @param {number|null} reste
 *  @param {boolean} auto @param {EtatDeLaJournee} e @returns {string} */
function extraitDeLaFicheHtml(fiche, activite, phase, k, reste, auto, e) {
  const objectif =
    fiche.objectif &&
    html`<div class="accueilObjectif"><b>Objectif</b><span>${avecRetours(fiche.objectif)}</span></div>`;
  const materiel =
    fiche.materiel &&
    !activite.materiel &&
    html`<div class="accueilMaterielDeLaPhase"><b>Matériel :</b> ${avecRetours(fiche.materiel)}</div>`;
  return html`${objectif}
      ${boutonsDesPhasesHtml(fiche, k, auto)}
      ${phase && phaseEnCoursHtml(phase, k, reste, auto, e)}
      ${materiel}
      ${differenciationHtml(fiche)}`;
}

FichesPrep.declarerPartie(
  /** @type {MembresDeLAccueil & ThisType<MembresDeFichesPrep & MembresDeLAccueil>} */ ({
    /* ----- la phase en cours : d'après le temps écoulé depuis le début de l'activité, ou celle choisie d'un clic ----- */
    cle(fiche, seance, e) {
      return `${texteDeLaDate(e.jour || maintenant())}|${seance.id || e.i}|${fiche.id}`;
    },
    /** La phase de la fiche selon le temps écoulé. @param {Fiche} fiche @param {number} ecoule @returns {number} */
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
    /** La phase en cours dans le créneau. @param {Fiche} fiche @param {ActiviteDuJour} seance @param {EtatDeLaJournee} e @returns {number} */
    phaseCourante(fiche, seance, e) {
      const phases = fiche.phases || [];
      if (!phases.length) return -1;
      if (this.force?.cle === this.cle(fiche, seance, e)) return Math.min(this.force.k, phases.length - 1);
      return e.debut && !e.apercu ? this.phaseAuto(fiche, tempsActivite(seance, e.debut).ecoule) : 0;
    },
    /** minutes qui restent à la phase k (d'après le temps écoulé ; sa durée entière si elle a été choisie à la main)
     *  @param {Fiche} fiche @param {ActiviteDuJour} seance @param {EtatDeLaJournee} e @param {number} k @returns {number|null} */
    restePhase(fiche, seance, e, k) {
      const phases = fiche.phases || [],
        duree = +phases[k]?.duree || 0;
      if (!duree) return null;
      if (this.force?.cle === this.cle(fiche, seance, e) || !e.debut || e.apercu) return duree;
      const fin = phases.slice(0, k + 1).reduce((cumul, phase) => cumul + (+phase.duree || 0), 0);
      return Math.max(0, fin - tempsActivite(seance, e.debut).ecoule);
    },
    /** Montre la phase k de la fiche pour la séance (e : l'état de la journée). @param {Fiche} fiche @param {ActiviteDuJour} seance @param {EtatDeLaJournee} e @param {number|null} k */
    allerPhase(fiche, seance, e, k) {
      const n = (fiche.phases || []).length;
      if (!n) return;
      this.force = k == null ? null : { cle: this.cle(fiche, seance, e), k: Math.max(0, Math.min(n - 1, k)) };
      this.sig = "";
      this.majAccueil(/** @type {EtatDeLaJournee} */ (etatJournee()));
      if (vue === "auto") Autonomie.rendre();
    },

    /** Branche les boutons de phase de l'extrait de fiche (une phase précise, ou la phase automatique).
     *  @param {ElementDePage} zone @param {Fiche} fiche @param {ActiviteDuJour} activite */
    brancherBoutonsPhase(zone, fiche, activite) {
      zone
        .querySelectorAll("[data-aller-phase]")
        .forEach(
          bouton =>
            (bouton.onclick = () =>
              this.allerPhase(
                fiche,
                activite,
                /** @type {EtatDeLaJournee} */ (etatJournee()),
                bouton.dataset.allerPhase === "auto" ? null : +(/** @type {string} */ (bouton.dataset.allerPhase))
              ))
        );
    },
    /** le bouton de la fiche entière, à côté de « Consignes » (les boutons sont redessinés quand l'activité change) @param {Fiche} fiche */
    placerBoutonDeLaFiche(fiche) {
      let zoneBoutons = $("#nowFicheB");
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
        boutonConsignes ? boutonConsignes.before(zoneBoutons) : elementExige("#nowBtns").append(zoneBoutons);
      }
      zoneBoutons.onclick = () => this.ouvrirFenetre(fiche.id);
    },
    /* la description générale de l'emploi du temps laisse la place à la séance ; restent la séance du jour écrite dans
     Préparer et les activités du même moment (une classe à plusieurs niveaux garde ses couloirs) */
    laisserLaPlaceALaSeance() {
      if (elementExige("#now").classList.contains("momentDouble")) return;
      for (const noeud of [...elementExige("#nowDetail").childNodes])
        if (!(noeud.nodeType === 1 && /** @type {Element} */ (noeud).matches(".contenuCreneau, .blocParallele")))
          noeud.remove();
    },
    /** ce qui, s'il change, demande de redessiner l'extrait de la fiche sur l'Accueil
     *  @param {Fiche} fiche @param {ActiviteDuJour} activite @param {EtatDeLaJournee} e @param {number} k @param {boolean} auto @param {number|null} reste @returns {string} */
    signatureDeLExtrait(fiche, activite, e, k, auto, reste) {
      return JSON.stringify([
        fiche.id,
        fiche.modifie,
        k,
        auto,
        this.cle(fiche, activite, e),
        activite.materiel,
        reste == null ? null : Math.ceil(reste),
      ]);
    },
    /** ----- l'Accueil : l'extrait de la fiche dans « En ce moment », le matériel dans « Ensuite » ----- @param {EtatDeLaJournee} e */
    majAccueil(e) {
      this.majEnsuite(e);
      if (!$("#now .nowCorps")) return;
      const activite = /** @type {ActiviteDuJour} */ (e.type === "cours" ? e.plan[e.i] : null),
        fiche = activite ? this.deActivite(activite) : null;
      elementExige("#now").classList.toggle("avecFiche", !!fiche);
      if (!fiche) return this.retirerLExtrait();
      this.placerBoutonDeLaFiche(fiche);
      this.laisserLaPlaceALaSeance();
      const k = this.phaseCourante(fiche, activite, e),
        phase = fiche.phases?.[k],
        reste = phase ? this.restePhase(fiche, activite, e, k) : null,
        auto = this.force?.cle !== this.cle(fiche, activite, e);
      const sig = this.signatureDeLExtrait(fiche, activite, e, k, auto, reste);
      let zone = $("#nowFiche");
      if (zone?.isConnected && sig === this.sig) return;
      this.sig = sig;
      if (!zone) {
        zone = el("div", { id: "nowFiche", class: "nowFiche" });
        elementExige("#nowDetail").after(zone);
      }
      zone.innerHTML = html`${extraitDeLaFicheHtml(fiche, activite, phase, k, reste, auto, e)}`;
      this.brancherBoutonsPhase(zone, fiche, activite);
      const compteMinutes = $(".accueilMinuteur", zone);
      if (compteMinutes) compteMinutes.onclick = () => this.minuteur(phase, reste);
    },
    /* plus de fiche pour l'activité : l'extrait et son bouton disparaissent */
    retirerLExtrait() {
      $("#nowFiche")?.remove();
      $("#nowFicheB")?.remove();
      this.sig = "";
    },
    /** Écrit le temps qui reste dans la phase. @param {PhaseDeFiche} phase @param {number|null} reste */
    minuteur(phase, reste) {
      Minuteur.ouvrir();
      Minuteur.retablir({ manuel: true });
      Minuteur.retablir({ act: phase.nom || "Phase" });
      Minuteur.retablir({ ens: "" });
      Minuteur.regler(Math.max(1, Math.ceil(reste || +phase.duree || 1)) * 60000);
      Minuteur.marcheArret();
    },
    /** Montre la suite de la journée dans l'écran du moment. @param {EtatDeLaJournee} e */
    majEnsuite(e) {
      const conteneur = $("#nextHeure")?.parentElement;
      if (!conteneur) return;
      const n = e.type === "cours" ? e.plan[e.i + 1] : null,
        mat = n ? n.materiel || this.deActivite(n)?.materiel || "" : "";
      /** @type {?(ElementDePage & {_html?: string})} */
      let zone = $("#accueilMaterielSuivant");
      if (!mat) {
        zone?.remove();
        return;
      }
      if (!zone) {
        zone = el("div", { id: "accueilMaterielSuivant", class: "accueilMateriel" });
        conteneur.append(zone);
      }
      const contenu = html`<b>À sortir :</b> ${mat}`;
      if (zone._html !== String(contenu)) {
        zone._html = String(contenu);
        zone.innerHTML = html`${contenu}`;
        zone.title = `Matériel de « ${/** @type {ActiviteDuJour} */ (n).titre} » : ${mat}`;
      }
    },

    /* ----- l'écran « Consignes » (journee/cours-double.js) : la consigne de la phase en cours de la fiche ----- */
    /** a : l'activité montrée (celle du niveau choisi) ; s, e : l'activité du fil principal et l'état de la journée
     *  @param {ActiviteDuJour} activite @param {ActiviteDuJour} seance @param {EtatDeLaJournee} e @returns {ConsigneDePhase|null} */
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
    /** Écrit la consigne de la phase en cours de l'activité dans sa fiche. @param {ConsigneDePhase} consigne @param {ActiviteDuJour} premiere @returns {Promise<boolean>} */
    async ecrireConsigne(consigne, premiere) {
      const texte = await Dialogue.saisir({
        titre: `Consignes : ${consigne.phase.nom || premiere.titre}`,
        multi: true,
        valeur: consigne.phase.consigne || "",
        ok: "Enregistrer",
        aide: "Une consigne par ligne. Elle est enregistrée dans la fiche de préparation de cette séance.",
      });
      if (texte == null) return false;
      this.modifier(consigne.fichePreparation.id, (/** @type {Fiche} */ fiche) => {
        const phase = fiche.phases.find((/** @type {PhaseDeFiche} */ phase) => phase.id === consigne.phase.id);
        if (phase) phase.consigne = texte.trim();
      });
      return true;
    },
  })
);
