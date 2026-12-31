/* Appel, morceaux de l'écran du jour : la barre, les boutons, les lignes d'absents et de retards, la fenêtre « Prévoir une absence ».
   Couche : fonctions (eleves/). Emploie coeur/ (page, icônes, temps) et eleves-et-appel.js (niveaux).
   Données : aucune (des fonctions qui fabriquent du HTML à partir de ce qu'on leur donne).
   Accroches : aucune.
   Pourquoi ainsi : sortis d'appel.js pour que l'écran (appel.js) ne garde que ses gestes ; chaque morceau reçoit ce qu'il
     montre et ne lit aucune donnée. « reserve » : les motifs et les autres jours, réservés à l'enseignant, ne sont pas
     montrés à un remplaçant (coeur/droits-acces.js). */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { badgeDuNiveau, coursDouble, duNiveau, niveauxClasse } from "./eleves-et-appel.js";
import { MOTIFS_D_ABSENCE } from "./motifs-de-l-appel.js";

/** @typedef {import("./eleves-et-appel.js").AppelDuJour} AppelDuJour */
/** @typedef {import("./eleves-et-appel.js").DemiAppel} DemiAppel */
/** @typedef {import("./eleves-et-appel.js").NomDeDemi} NomDeDemi */

/** Les deux demi-journées et leur nom. @type {Object<string, string>} */
const DEMI = { matin: "Matin", apm: "Après-midi" };
/** la liste sans cet élève
 *  @param {string[]} liste @param {string} eleve
 *  @returns {string[]} */
const apSans = (liste, eleve) => liste.filter(autre => autre !== eleve);
/** « 8 h 05 »
 *  @param {string} horodatage
 *  @returns {string} */
const apHeure = horodatage => {
  const heure = new Date(horodatage);
  return `${heure.getHours()} h ${String(heure.getMinutes()).padStart(2, "0")}`;
};
/** les deux boutons Matin / Après-midi, celui d'en ce moment marqué « maintenant »
 *  @param {NomDeDemi} demi @param {NomDeDemi} cour
 *  @returns {string[]} */
const apBoutonsDemi = (demi, cour) =>
  Object.entries(DEMI).map(
    ([cle, valeur]) =>
      html`<button class="btn${demi === cle ? " on" : ""}" data-demi-journee="${cle}">${valeur}${cle === cour ? html` <span class="etiquetteEnCours">maintenant</span>` : ""}</button>`
  );
/** « du matin » ou « de l'après-midi »
 *  @param {NomDeDemi} demi
 *  @returns {string} */
const apDeLaDemi = demi => (demi === "matin" ? "du matin" : "de l'après-midi");
/** l'appel validé (avec l'heure) ou le bouton pour le valider
 *  @param {DemiAppel} x @param {NomDeDemi} demi @param {boolean} vide
 *  @returns {string} */
const apBoutonValider = (x, demi, vide) => {
  if (x.valide)
    return html`<span class="cantineStatut ok">✓ Appel ${apDeLaDemi(demi)} validé à ${apHeure(x.valide)}</span>`;
  const bloque = vide ? html` disabled title="Aucun élève dans la classe"` : "";
  return html`<button class="btn actionPrincipale" id="appelValider"${bloque}>${svg("coche")} Valider l'appel ${apDeLaDemi(demi)}</button>`;
};
/** présents par niveau (cours double seulement)
 *  @param {string[]} ins @param {string[]} abs
 *  @returns {string} */
const apDecompteNiveaux = (ins, abs) =>
  coursDouble()
    ? html`<span class="small">${niveauxClasse()
        .map(niveau => {
          const elevesDuNiveau = duNiveau(ins, niveau);
          return `${niveau} : ${elevesDuNiveau.length - elevesDuNiveau.filter(eleve => abs.includes(eleve)).length}/${elevesDuNiveau.length}`;
        })
        .join(" · ")}</span>`
    : "";
/** un bouton par élève inscrit : absent et en retard marqués
 *  @param {string[]} ins @param {string[]} abs @param {string[]} ret
 *  @returns {string[]} */
const apTagsNoms = (ins, abs, ret) =>
  ins.map(
    eleve =>
      html`<button class="tag${abs.includes(eleve) ? " absent" : ""}${ret.includes(eleve) ? " retard" : ""}" data-eleve="${eleve}">${eleve}${badgeDuNiveau(eleve)}</button>`
  );
/** la liste des motifs d'absence, celui de l'élève choisi
 *  @param {string} choisi
 *  @returns {string[]} */
const apOptionsMotif = choisi =>
  MOTIFS_D_ABSENCE.map(motif => html`<option ${choisi === motif ? html`selected` : ""}>${motif}</option>`);
/** La fenêtre qui corrige l'appel d'un élève : ses demi-journées (déjà écrites), son motif, sa note.
 *  @param {string[]} demiesHtml @param {string} motif @param {string} note la note enregistrée @returns {MorceauHtml} */
const apHtmlCorriger = (demiesHtml, motif, note) => html`<div class="appelEditionJour">${demiesHtml}
          <div class="ligne"><b style="width:7rem">Motif</b><select id="appelEditionMotif">${apOptionsMotif(motif)}</select></div>
          <div class="ligne"><b style="width:7rem">Note</b><input type="text" id="appelEditionNote" aria-label="Note" value="${note}" placeholder="Ex. : mot des parents reçu" style="flex:1"></div>
          <div class="boutonsDialogue"><button class="btn" id="appelEditionAnnuler">Annuler</button><button class="btn actionPrincipale" id="appelEditionEnregistrer">Enregistrer</button></div></div>`;
/** un absent par ligne : motif à choisir (réservé à l'enseignant), bouton « Arrivé·e »
 *  @param {string[]} abs @param {AppelDuJour} appelJour @param {boolean} reserve vrai pour un remplaçant
 *  @returns {string[]} */
const apLignesAbsents = (abs, appelJour, reserve) =>
  abs.map(eleve => {
    const choix = apOptionsMotif(appelJour.motifs[eleve]?.motif || "Non précisé"),
      motif = reserve ? "" : html`<select data-motif-eleve="${eleve}">${choix}</select>`,
      horloge = svg("horloge", "iconeSvg iconeDansTexte");
    const arrive = html`<button class="btn mini" data-ret="${eleve}" title="L'élève est arrivé après l'appel">${horloge}Arrivé·e</button>`;
    return html`<div class="appelLigneEleve"><b>${eleve}</b>${motif}
            ${arrive}</div>`;
  });
/** les élèves arrivés en retard : présents, avec un bouton pour annuler le retard
 *  @param {string[]} ret
 *  @returns {string} */
const apLignesRetards = ret => {
  if (!ret.length) return "";
  const lignes = ret.map(
    eleve =>
      html`<div class="appelLigneEleve"><b>${eleve}</b><span class="small">présent·e, arrivé·e en retard</span><button class="btn mini" data-ann="${eleve}">Annuler</button></div>`
  );
  return html`<h4>En retard (${ret.length})</h4>${lignes}`;
};
/** le titre de la colonne des absents : leur nombre, « Tout le monde est là ! » ou, sans élève, de quoi en ajouter
 *  @param {string[]} ins @param {string[]} abs
 *  @returns {string} */
const apTitreAbsents = (ins, abs) => {
  if (!ins.length) {
    const ajouter = html`<button class="btn actionPrincipale" id="appelAjouterEleves">${svg("eleves")}Ajouter les élèves</button>`;
    return html`<h4>Aucun élève dans la classe</h4><p class="small">Ajoutez les prénoms pour faire l'appel.</p>${ajouter}`;
  }
  if (!abs.length) return html`<h4>Tout le monde est là !</h4>`;
  return html`<h4>Absent${abs.length > 1 ? "s" : ""} (${abs.length})</h4>`;
};
/** la barre de l'appel : demi-journées, validation, « Refaire l'appel », présents ; pour l'enseignant, prévoir une absence et
 *  historique
 *  @param {{demi: NomDeDemi, cour: NomDeDemi, x: DemiAppel, ins: string[], abs: string[], touche: boolean|string|number|null, reserve: boolean}} contexte
 *  @returns {string} */
const apBarre = ({ demi, cour, x, ins, abs, touche, reserve }) => {
  const bulle = "Tout le monde redevient présent pour cette demi-journée, appel à valider de nouveau";
  const refaire = touche
    ? html`<button class="btn" id="appelRefaire" title="${bulle}">${svg("actualiser")} Refaire l'appel</button>`
    : "";
  const presents = ins.length ? html`<b class="appelCompteurPresents">${ins.length - abs.length} présents</b>` : "";
  const autresJours = reserve
    ? ""
    : html`<button class="btn" id="appelPrevoir">${svg("calendrier")}Prévoir une absence…</button><button class="btn" id="boutonHistoriqueAppel">Historique…</button>`;
  return html`<div class="appelBarre" data-tour="appel.barre"><div class="groupeTroisBoutons">${apBoutonsDemi(demi, cour)}</div>
        ${apBoutonValider(x, demi, !ins.length)}
        ${refaire}
        <span style="flex:1"></span>${presents}${apDecompteNiveaux(ins, abs)}${autresJours}</div>`;
};
/** la fenêtre « Prévoir une absence » : élève, dates, moment, motif, note
 *  @param {string[]} noms @param {string} debut
 *  @returns {string} */
function apHtmlPrevoir(noms, debut) {
  const aujourdhui = texteDeLaDate(maintenant()),
    choixEleve = noms.map(eleve => html`<option>${eleve}</option>`),
    choixMotif = MOTIFS_D_ABSENCE.map(
      motif => html`<option${motif === "Absence prévenue" ? html` selected` : ""}>${motif}</option>`
    );
  const ligneEleve = html`<label>Élève <select id="appNom">${choixEleve}</select></label>`,
    champDebut = html`<label>Du <input type="date" id="appDebut" min="${aujourdhui}" value="${debut}"></label>`,
    champFin = html`<label>Au <input type="date" id="appFin" min="${aujourdhui}" value="${debut}"></label>`;
  const moments = html`<option value="jour">Toute la journée</option><option value="matin">Matin</option><option value="apm">Après-midi</option>`,
    ligneMoment = html`<label>Moment <select id="appDemi">${moments}</select></label>`,
    ligneMotif = html`<label>Motif <select id="appMotif">${choixMotif}</select></label>`,
    ligneNote = html`<label>Note <input type="text" id="appNote" placeholder="Facultatif"></label>`;
  const aide = html`<p class="small">Seuls les jours de classe sont retenus. L’appel reste à vérifier et à valider le jour venu. Une absence prévue se corrige depuis la grille du mois.</p>`,
    boutons = html`<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
  return html`<h3>Prévoir une absence</h3>${ligneEleve}<div class="ligne">${champDebut}${champFin}</div>${ligneMoment}${ligneMotif}${ligneNote}${aide}<p id="appErreur" role="alert"></p>${boutons}`;
}

export {
  DEMI,
  apSans,
  apTagsNoms,
  apHtmlCorriger,
  apLignesAbsents,
  apLignesRetards,
  apTitreAbsents,
  apBarre,
  apHtmlPrevoir,
};
