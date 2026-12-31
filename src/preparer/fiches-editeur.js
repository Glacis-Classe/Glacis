/* FICHES DE PRÉPARATION : L'ÉDITEUR (formulaire, phases, liens aux activités)
   Le formulaire d'une fiche (titre, matière, objectif, matériel, phases, différenciation, bilan), les boutons des phases
   (ajouter, monter, descendre, retirer) et la fenêtre « Lier à une activité ». Ce que l'on tape s'enregistre par
   fiches-saisie.js.
   Couche : fonctions (preparer/) ; emploie le calendrier, les classes (niveaux) et la journée (plan d'un jour) ; reçoit les
     fiches de préparation (FichesPrep) en premier argument : il n'importe pas fiches-preparation.js (qui l'emploie).
   Données : aucune en propre ; écrit par FichesPrep (modifier, lier, delier) et par fiches-saisie.js.
   Accroches : aucune.
   Pourquoi ainsi : sorti de fiches-preparation.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; les fonctions reçoivent FichesPrep au lieu de « this » pour rester des fonctions libres, typées sans objet-partie. */
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { maintenant, plage, texteDeLaDate } from "../coeur/temps.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { planComplet, prochainJourDeClasse } from "../journee/edt-modele.js";
import { brancherLeBilan, champDuBilanHtml } from "./bilan-de-la-fiche.js";
import { ficheALEcran, garderLaSaisie, montrerCeQuiArrive } from "./fiches-saisie.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./fiches-preparation.js").Fiche} Fiche */
/** @typedef {import("./fiches-preparation.js").PhaseDeFiche} PhaseDeFiche */
/** @typedef {import("./fiches-saisie.js").SaisieDeFiche} SaisieDeFiche */
/** @typedef {import("./fiches-preparation.js").UsageDeFiche} UsageDeFiche */
/** @typedef {import("./fiches-preparation.js").ActiviteLiee} ActiviteLiee */
/** @typedef {import("./fiches-preparation.js").MembresDeFichesPrep} MembresDeFichesPrep */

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
const FP_MODALITES = ["Collectif", "Individuel", "Binômes", "Groupes", "Ateliers", "Autonomie"];
/* les quatre phases d'une séance d'apprentissage, proposées d'un clic dans une fiche vide */
const FP_QUATRE = [
  ["Découverte", "Collectif"],
  ["Manipulation", "Binômes"],
  ["Institutionnalisation", "Collectif"],
  ["Entraînement", "Individuel"],
];
/** Les modalités de travail proposées pour une phase (et la sienne si elle a été écrite autrement).
 *  @param {PhaseDeFiche} phase @returns {string} */
function optionsDesModalitesHtml(phase) {
  const autre = phase.modalite && !FP_MODALITES.includes(phase.modalite) ? [phase.modalite] : [];
  return html`${["", ...FP_MODALITES, ...autre].map(
    modalite =>
      html`<option value="${modalite}"${(phase.modalite || "") === modalite ? html` selected` : ""}>\
${modalite || "Modalité"}</option>`
  )}`;
}

/** Le bouton qui pose les quatre phases d'une séance dans une fiche qui n'en a pas encore. @returns {string} */
function boutonDesQuatrePhasesHtml() {
  return html`<button type="button" class="btn" id="ficheQuatrePhases" title="Découverte, manipulation, institutionnalisation, entraînement">\
${svg("liste", "iconeSvg iconeDansTexte")}Les quatre phases d'une séance</button>`;
}

/** Une phase dans l'éditeur : nom, durée, modalité, Monter, Descendre, Retirer, ce que je fais et la consigne.
 *  @param {PhaseDeFiche} phase @param {number} i @param {Fiche} fiche @returns {string} */
function phaseDeLEditeurHtml(phase, i, fiche) {
  return html`<div class="fichePhase" data-identifiant-phase="${phase.id}">
      <div class="fichePhaseEntete"><i>${i + 1}</i>\
<input type="text" data-champ-phase="nom" list="fichePhasesNoms" value="${phase.nom}" placeholder="Nom de la phase" aria-label="Nom de la phase ${i + 1}">
        <label class="ficheDuree" title="Durée de la phase, en minutes">\
<input type="number" data-champ-phase="duree" min="0" max="180" step="1" value="${phase.duree}" aria-label="Durée en minutes"><span>min</span></label>
        <select data-champ-phase="modalite" aria-label="Modalité de travail">${optionsDesModalitesHtml(phase)}</select>
        <span class="fichePhaseBoutons">\
<button type="button" class="btn mini" data-deplacer-phase="-1" title="Monter cette phase" aria-label="Monter"${i ? "" : html` disabled`}>${svg("haut")}</button>\
<button type="button" class="btn mini" data-deplacer-phase="1" title="Descendre cette phase" \
aria-label="Descendre"${i < fiche.phases.length - 1 ? "" : html` disabled`}>${svg("bas")}</button>\
<button type="button" class="btn mini" data-supprimer-phase title="Retirer cette phase" aria-label="Retirer la phase">${svg("corbeille")}</button></span></div>
      <div class="fichePhaseContenu"><label><span>Ce que je fais</span>\
<textarea data-champ-phase="role" rows="2" placeholder="Déroulé, questions posées, points de vigilance…">${phase.role}</textarea></label>
        <label><span>Consigne pour les élèves</span>\
<textarea data-champ-phase="consigne" rows="2" placeholder="Une consigne par ligne : elle s'affiche en grand avec le bouton « Consignes »">${phase.consigne}</textarea></label></div></div>`;
}
/** Les activités où la fiche est liée, chacune avec son bouton pour retirer le lien.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {UsageDeFiche[]} usages @returns {string} */
function liensDeLEditeurHtml(fiches, usages) {
  /** @param {UsageDeFiche} usage @param {number} i */
  const lienHtml = (usage, i) =>
    html`<span class="ficheLienActivite">${svg(usage.quoi === "type" ? "calendrier" : "cahierJ")}<span>${fiches.usageTexte(usage)}</span>\
<button type="button" data-delier-usage="${i}" title="Retirer ce lien" aria-label="Retirer ce lien">${svg("fermer")}</button></span>`;
  return html`${
    usages.length
      ? usages.map(lienHtml)
      : html`<span class="small">Cette fiche n'est liée à aucune activité : « En ce moment » ne peut pas encore l'afficher.</span>`
  }`;
}
/** Le formulaire de la fiche : titre, matière, objectif, matériel, phases, différenciation, bilan, activités liées.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {Fiche} fiche @param {[string, {nom: string, icone: string}][]} types @param {UsageDeFiche[]} usages
 *  @param {number} total @returns {string} */
function formulaireDeFicheHtml(fiches, fiche, types, usages, total) {
  /** @param {string} k @param {string} valeur @param {string} indication @param {number} [rows] */
  const zone = (k, valeur, indication, rows = 2) =>
    html`<textarea data-champ-fiche="${k}" rows="${rows}" placeholder="${indication}">${valeur || ""}</textarea>`;
  return html`<label class="ficheChamp ficheChampTitre"><span>Titre de la séance</span>\
<input type="text" id="ficheTitreChamp" data-champ-fiche="titre" value="${fiche.titre}" placeholder="Ex. : Le son [ou], découverte"></label>
    <div class="ficheLigneMatiere"><label class="ficheChamp"><span>Matière</span>\
<select data-champ-fiche="type">${types.map(([type, matiere]) => html`<option value="${type}"${fiche.type === type ? html` selected` : ""}>${matiere.nom}</option>`)}</select></label>
      <label class="ficheChamp"><span>Séance</span><input type="text" data-champ-fiche="seance" value="${fiche.seance}" placeholder="Ex. : séance 2 sur 5"></label>
      ${
        coursDouble()
          ? html`<label class="ficheChamp"><span>Niveau</span><select data-champ-fiche="niveau"><option value="">Tous</option>${niveauxClasse().map(
              niveau => html`<option${fiche.niveau === niveau ? html` selected` : ""}>${niveau}</option>`
            )}</select></label>`
          : ""
      }</div>
    <label class="ficheChamp"><span>Objectif <small>ce que les élèves apprennent</small></span>${zone("objectif", fiche.objectif, "À la fin de la séance, les élèves savent…")}</label>
    <label class="ficheChamp"><span>Compétence du programme <small>facultatif</small></span>\
<input type="text" data-champ-fiche="competence" value="${fiche.competence}" placeholder="Ex. : identifier des mots de manière de plus en plus aisée"></label>
    <label class="ficheChamp"><span>Matériel</span>${zone("materiel", fiche.materiel, "Ardoises, étiquettes, fichier page 24…", 1)}</label>
    <h3>Déroulement <small id="ficheDureeTotale">${total ? `${fiches.dureeTexte(total)} en tout` : ""}</small></h3>
    <div class="fichePhases" id="fichePhasesListe">${(fiche.phases || []).map((phase, i) =>
      phaseDeLEditeurHtml(phase, i, fiche)
    )}</div>
    <datalist id="fichePhasesNoms">${FP_PHASES.map(phase => html`<option value="${phase}">`)}</datalist>
    <div class="fichePhaseAjouter"><button type="button" class="btn" id="ficheAjouterPhase">${svg("ajouter", "iconeSvg iconeDansTexte")}Ajouter \
une \
phase</button>${(fiche.phases || []).length ? "" : boutonDesQuatrePhasesHtml()}</div>
    <h3>Différenciation</h3>
    <div class="ficheLigneMatiere"><label class="ficheChamp"><span>Pour aider</span>${zone("aide", fiche.aide, "Étayage : groupe avec l'adulte, support allégé, matériel…")}</label>
      <label class="ficheChamp"><span>Pour aller plus loin</span>${zone("plus", fiche.plus, "Enrichissement : défi, tâche plus complexe, tutorat…")}</label></div>
    <h3>Bilan <small>après la séance</small></h3>
    <label class="ficheChamp">${champDuBilanHtml(fiche.bilan)}</label>
    <h3>Activités liées</h3>
    <div class="ficheLiensActivites">${liensDeLEditeurHtml(fiches, usages)}
      <button type="button" class="btn" id="ficheBoutonLier">${svg("lien", "iconeSvg iconeDansTexte")}Lier à une activité</button></div>`;
}
/** La saisie : Échap, hauteur des zones de texte, total des durées, enregistrement à chaque changement. Le formulaire se
 *  redessine dans le même cadre : ses gestes se remplacent (on…), ils ne s'ajoutent pas à ceux du dessin d'avant.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {ElementDePage} form @param {SaisieDeFiche} saisie */
function brancherSaisie(fiches, form, saisie) {
  form.onkeydown = evenement => {
    if (evenement.key !== "Escape") evenement.stopPropagation();
  };
  /** @param {HTMLElement} champ */
  const ajuster = champ => {
    champ.style.height = "auto";
    champ.style.height = champ.scrollHeight + 2 + "px";
  };
  form.querySelectorAll("textarea").forEach(champ => {
    ajuster(champ);
    champ.addEventListener("input", () => ajuster(champ));
  });
  form
    .querySelectorAll("input, textarea, select")
    .forEach(champ => champ.addEventListener("blur", () => montrerCeQuiArrive(fiches, form, saisie)));
  form.oninput = () => {
    const n = ficheALEcran(fiches, form, saisie);
    if (!n) return;
    const totalApres = fiches.total(n);
    elementExige("#ficheDureeTotale", form).textContent = totalApres ? `${fiches.dureeTexte(totalApres)} en tout` : "";
    clearTimeout(fiches._ap);
    fiches._ap = setTimeout(() => fiches.majApercu(n), 250);
  };
  brancherLeBilan(fiches, form);
  form.onchange = () => {
    garderLaSaisie(fiches, form, saisie);
    fiches.majApercu();
  };
}
/** Les phases (ajouter, les quatre phases, monter, descendre, retirer) et les liens aux activités.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {ElementDePage} form
 *  @param {SaisieDeFiche} saisie @param {UsageDeFiche[]} usages */
function brancherPhases(fiches, form, saisie, usages) {
  /** Applique un changement aux phases de la fiche telle qu'elle est maintenant, puis redessine ; si elle n'existe plus,
   *  Préparer revient à la liste et le dit. @param {(fiche: Fiche) => void} action */
  const refaire = action => {
    if (!garderLaSaisie(fiches, form, saisie)) return Preparer.plusTard();
    fiches.modifier(saisie.fiche.id, action);
    fiches.formulaire();
    fiches.majApercu();
  };
  elementExige("#ficheAjouterPhase", form).onclick = () => {
    refaire(x => x.phases.push(fiches.phase()));
    const champsNom = form.querySelectorAll('.fichePhase [data-champ-phase="nom"]');
    champsNom[champsNom.length - 1]?.focus();
  };
  const boutonQuatre = $("#ficheQuatrePhases", form);
  if (boutonQuatre)
    boutonQuatre.onclick = () =>
      refaire(x => {
        // des phases écrites entre-temps sur un autre poste restent : le formulaire redessiné les montre
        if (x.phases.length) return;
        x.phases = FP_QUATRE.map(([phase, minutes]) => fiches.phase(phase, minutes));
      });
  form.querySelectorAll(".fichePhase").forEach(ligne => {
    const pid = ligne.dataset.identifiantPhase;
    elementExige("[data-supprimer-phase]", ligne).onclick = () =>
      refaire(x => {
        x.phases = x.phases.filter(phase => phase.id !== pid);
      });
    ligne.querySelectorAll("[data-deplacer-phase]").forEach(
      bouton =>
        (bouton.onclick = () =>
          refaire(x => {
            const i = x.phases.findIndex(phase => phase.id === pid),
              j = i + +(/** @type {string} */ (bouton.dataset.deplacerPhase));
            if (i < 0 || j < 0 || j >= x.phases.length) return;
            [x.phases[i], x.phases[j]] = [x.phases[j], x.phases[i]];
          }))
    );
  });
  form.querySelectorAll("[data-delier-usage]").forEach(
    bouton =>
      (bouton.onclick = async () => {
        if (!garderLaSaisie(fiches, form, saisie)) return Preparer.plusTard();
        await fiches.delier(saisie.fiche.id, usages[+(/** @type {string} */ (bouton.dataset.delierUsage))]);
        fiches.formulaire();
      })
  );
  elementExige("#ficheBoutonLier", form).onclick = async () => {
    const fiche = garderLaSaisie(fiches, form, saisie);
    if (!fiche) return Preparer.plusTard();
    if (await dialogueLier(fiches, fiche)) fiches.formulaire();
  };
}
/** « Lier à une activité » : un jour de classe, puis une de ses activités.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {Fiche} fiche @returns {Promise<boolean>} */
async function dialogueLier(fiches, fiche) {
  const defaut = prochainJourDeClasse(ajouterJours(maintenant(), -1)) || maintenant();
  /** Les activités du jour choisi, telles que la liste les montre. @type {ActiviteLiee[]} */
  let proposees = [];
  const reponse = await Dialogue.ouvrir(
    html`<h3>Lier la fiche à une activité</h3><p class="small">Pendant cette activité, « En ce moment » et l'écran « Consignes » liront la fiche « ${fiche.titre || "Sans titre"} ».</p>
    <label>Jour <input type="date" id="ficheLierJour" value="${texteDeLaDate(defaut)}"></label> <label>Activité <select id="ficheLierActivite"></select></label>
    <p class="small">Pour qu'une fiche revienne chaque semaine, joignez-la à l'activité dans « Emploi du temps » (Joindre › Fiche).</p>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Lier</button></div>`,
    /** @param {ElementDePage} dialogue @param {(reponse: ?{date: string, activite: ActiviteLiee}) => void} fermer */
    (dialogue, fermer) => {
      /** Remplit la liste des créneaux où lier la fiche. */
      const remplir = () => {
        const x = dateDuTexte(/** @type {HTMLInputElement} */ ($("#ficheLierJour", dialogue)).value);
        proposees = /** @type {ActiviteLiee[]} */ ((x && planComplet(x)) || []).filter(({ type }) => type !== "pause");
        const pref =
          proposees.find(seance => seance.type === fiche.type && !fiches.lien(seance)) ||
          proposees.find(seance => seance.type === fiche.type);
        elementExige("#ficheLierActivite", dialogue).innerHTML = proposees.length
          ? html`${proposees.map(
              (seance, rang) =>
                html`<option value="${rang}"${pref === seance ? html` selected` : ""}>${plage(seance)} · \
${seance.titre}${seance.niveau && html` (${seance.niveau})`}</option>`
            )}`
          : html`<option value="">Pas de classe ce jour-là</option>`;
      };
      remplir();
      elementExige("#ficheLierJour", dialogue).onchange = remplir;
      dialogue.addEventListener("keydown", evenement => evenement.stopPropagation());
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      elementExige("[data-ok]", dialogue).onclick = () => {
        const date = /** @type {HTMLInputElement} */ ($("#ficheLierJour", dialogue)).value,
          activite = proposees[/** @type {HTMLSelectElement} */ ($("#ficheLierActivite", dialogue)).selectedIndex];
        if (!date || !activite) return toast("Choisissez un jour de classe et une activité.", "warn");
        fermer({ date, activite });
      };
    }
  );
  return !!reponse && fiches.lier(fiche, { quoi: "jour", ...reponse });
}

export { formulaireDeFicheHtml, brancherSaisie, brancherPhases };
