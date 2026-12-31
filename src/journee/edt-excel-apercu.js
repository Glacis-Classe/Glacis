/* L'emploi du temps et Excel, l'APERÇU DE L'IMPORT : jour par jour, les activités ajoutées (+), retirées (−) ou
   modifiées (~) ; les périodes particulières et les matières qui changent ; les lignes à vérifier ; une matière
   devinée d'après le nom se confirme ou se change ici ; rien ne change avant « Appliquer ».
   Couche : fonctions (journee/). Membres de EdtXlsx (edt-excel.js), qui les reprend à sa création ; emploie la lecture
     des lignes (edt-excel-lecture.js : valeurDuChamp, classeDuType, signeDuType) et le socle.
   Données : aucune ; montre l'emploi du temps lu et ses différences (rapprocher, edt-excel.js).
   Accroches : aucune.
   Pourquoi ainsi : l'aperçu forme un tout ; à part, il garde edt-excel.js sous les 400 lignes de code (décembre 2026).
     Ses membres restent ceux de EdtXlsx : qui importe edt-excel.js les a tous, comme avant. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { dateTexte, heureTexte, majuscule, minutesDepuisMinuit } from "../coeur/temps.js";
import { classeDuType, EDT_XLSX, signeDuType, valeurDuChamp } from "./edt-excel-lecture.js";
import { changerLaMatiere } from "./pictogramme-du-creneau.js";

/** @typedef {import("./edt-excel.js").EdtXlsxEntier} EdtXlsxEntier */
/** @typedef {import("./edt-excel.js").DiffDeLImport} DiffDeLImport */
/** @typedef {import("./edt-excel.js").EmploiDuTemps} EmploiDuTemps */
/** @typedef {import("./edt-excel.js").CreneauImporte} CreneauImporte */
/** @typedef {import("./edt-excel.js").ModificationLue} ModificationLue */
/** @typedef {import("./edt-excel.js").AlerteDeLecture} AlerteDeLecture */
/** @typedef {import("./edt-excel-lecture.js").MatiereImportee} MatiereImportee */
/** Ce qu'il faut pour écrire les lignes de l'aperçu : le nom de chaque champ, la valeur d'un champ telle qu'on la
 *  montre, une ligne (classe, signe, activité, suite), la matière devinée à confirmer.
 *  @typedef {{NOMS: Object<string, string>, valeur: (activite: CreneauImporte, k: string) => string,
 *    ligne: (classeCss: string, signe: string, activite: CreneauImporte, apres?: string) => string,
 *    devine: (activite: CreneauImporte) => string}} OutilsDeLApercu */
/** Les membres de EdtXlsx écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{apercu: (e: EmploiDuTemps, diff: DiffDeLImport, fichier: ?File) => Promise<boolean>,
 *    apercuOutils: (diff: DiffDeLImport, types: Object<string, MatiereImportee>) => OutilsDeLApercu,
 *    apercuJours: (diff: DiffDeLImport, types: Object<string, MatiereImportee>) => {corps: string, nombreChangements: number},
 *    apercuAutres: (diff: DiffDeLImport) => string,
 *    apercuHtml: (e: EmploiDuTemps, diff: DiffDeLImport, fichier: ?File, corps: string, nombreChangements: number) =>
 *      string}} MembresDeLApercu */

/** la phrase des matières devinées d'après le nom (rien s'il n'y en a pas) @param {DiffDeLImport} diff */
function matieresDevineesHtml(diff) {
  if (!diff.devines.length) return "";
  const nombre = diff.devines.length;
  return html`<p class="small matieresDevineesApercu">${nombre} \
matière${nombre > 1 ? "s" : ""} devinée${nombre > 1 ? "s" : ""} d'après le nom \
(cadre pointillé) : ✓ pour confirmer, ou choisissez la bonne.</p>`;
}

/** les lignes à vérifier (20 au plus), ouvertes quand le fichier change quelque chose
 * @param {AlerteDeLecture[]} alertes @param {DiffDeLImport} diff */
function alertesDeLApercuHtml(alertes, diff) {
  if (!alertes.length) return "";
  const pluriel = alertes.length > 1 ? "s" : "";
  const lignes = alertes
    .slice(0, 20)
    .map(premier => html`<li>${premier.feuille}${premier.n ? `, ligne ${premier.n}` : ""} : ${premier.message}</li>`);
  return html`<details class="reglagesAlerte alerteApercuImport"${diff.vide ? "" : html` open`}><summary>\
<b>${alertes.length} ligne${pluriel} à vérifier</b> (ignorée${pluriel} ou devinée${pluriel})</summary><ul>${lignes}</ul></details>`;
}

/** les boutons de l'aperçu : Fermer s'il n'y a rien à changer, sinon Annuler et Appliquer
 * @param {DiffDeLImport} diff @param {number} nombreChangements */
function boutonsDeLApercuHtml(diff, nombreChangements) {
  if (diff.vide)
    return html`<span style="flex:1"></span><button class="btn actionPrincipale" data-annuler>Fermer</button>`;
  return html`<button class="btn" data-annuler>Annuler</button><span style="flex:1"></span>\
<button class="btn actionPrincipale" data-ok>Appliquer (${nombreChangements} changement${nombreChangements > 1 ? "s" : ""})</button>`;
}

/** les champs d'une activité qui changent, en une phrase : « début : 08:30 → 09:00 · titre : … → … », et ce que
 *  l'import garde @param {ModificationLue} modification @param {Object<string, string>} noms
 *  @param {OutilsDeLApercu["valeur"]} valeur */
function changementsDuChamp(modification, noms, valeur) {
  const champs = modification.champs
    .map(champ => `${noms[champ]} : ${valeur(modification.ancienne, champ)} → ${valeur(modification.activite, champ)}`)
    .join(" · ");
  const gardes =
    modification.garde && modification.champs.includes("titre") ? " · description et documents gardés" : "";
  return champs + gardes;
}

/** L'aperçu de l'import (membres de EdtXlsx) ; « satisfies » vérifie les membres, et leur « this » est EdtXlsx entier. */
const APERCU_DE_L_IMPORT = /** @type {MembresDeLApercu} */ (
  /** @satisfies {MembresDeLApercu & ThisType<EdtXlsxEntier>} */ ({
    /* l'aperçu des différences : rend true (« Appliquer ») ou false ; une matière devinée se confirme ou se change ici */
    apercu(e, diff, fichier) {
      const types = this.typesComplets(e.types);
      const { corps: corpsJours, nombreChangements } = this.apercuJours(diff, types);
      const corps = html`${corpsJours}${this.apercuAutres(diff)}`;
      const fenetreHtml = this.apercuHtml(e, diff, fichier, corps, nombreChangements);
      return DialogueProtege.ouvrir(
        fenetreHtml,
        (/** @type {HTMLElement} */ dialogue, /** @type {(reponse: boolean) => void} */ fermer) => {
          dialogue.classList.add("dialogueApercuImport");
          /** Valide l'aperçu de l'import. */
          const confirmer = (/** @type {string} */ k) => {
            const x = diff.devines[+k],
              valeur = /** @type {HTMLSelectElement} */ ($(`[data-dv-sel="${k}"]`, dialogue)).value;
            if (valeur !== x.activite.type) changerLaMatiere(x.activite, { type: valeur, modifType: true });
            elementExige(`[data-matiere-devinee="${k}"]`, dialogue).classList.add("ok");
          };
          dialogue
            .querySelectorAll(/** @type {"select"} */ ("[data-dv-sel]"))
            .forEach(
              selecteur => (selecteur.onchange = () => confirmer(/** @type {string} */ (selecteur.dataset.dvSel)))
            );
          dialogue
            .querySelectorAll(/** @type {"button"} */ ("[data-dv-ok]"))
            .forEach(second => (second.onclick = () => confirmer(/** @type {string} */ (second.dataset.dvOk))));
          elementExige("[data-annuler]", dialogue).onclick = () => fermer(false);
          const bouton = $("[data-ok]", dialogue);
          if (bouton) {
            bouton.onclick = () => fermer(true);
            setTimeout(() => bouton.focus(), 30);
          }
        }
      ).then(valide => !!valide);
    },
    /* les lignes de l'aperçu : une activité ajoutée (+), retirée (−) ou modifiée (~), avec sa matière devinée à confirmer */
    apercuOutils(diff, types) {
      const horaires = (/** @type {CreneauImporte} */ activite) =>
        `${heureTexte(minutesDepuisMinuit(activite.debut))} – ${heureTexte(minutesDepuisMinuit(activite.fin))}`;
      const NOMS = {
        debut: "début",
        fin: "fin",
        titre: "titre",
        type: "matière",
        icone: "icône",
        detail: "détail",
        niveau: "niveau",
        variantesParNiveau: "autres niveaux",
        avec: "avec l'enseignant",
      };
      const valeur = (/** @type {CreneauImporte} */ activite, /** @type {string} */ k) =>
        valeurDuChamp(activite, k, types);
      const dev = new Map(diff.devines.map((devine, indice) => [devine.activite, indice]));
      /** Une ligne de l'aperçu : sa classe, son signe (+, −, ~), l'horaire et le titre de l'activité, puis la suite. */
      const ligne = (
        /** @type {string} */ classeCss,
        /** @type {string} */ signe,
        /** @type {CreneauImporte} */ activite,
        apres = ""
      ) =>
        html`<li class="${classeCss}"><b>${signe}</b><span class="horairesApercuImport">${horaires(activite)}</span>\
<span class="titreApercuImport">${activite.titre}${activite.niveau ? html` <small>(${activite.niveau})</small>` : ""}</span>${apres}</li>`;
      /** Propose un type d'activité deviné d'après le titre. */
      const devine = (/** @type {CreneauImporte} */ activite) => {
        const k = dev.get(activite);
        if (k == null) return "";
        const options = Object.entries(types).map(
          ([creneau, libelle]) =>
            html`<option value="${creneau}"${creneau === activite.type ? html` selected` : ""}>${libelle.nom}</option>`
        );
        return html`<span class="devinetteImport" data-matiere-devinee="${k}" title="Matière devinée d'après le nom : confirmez-la ou choisissez-en une autre">\
<select data-dv-sel="${k}" aria-label="Matière de « ${activite.titre} »">${options}</select>\
<button class="btn mini" data-dv-ok="${k}" title="Confirmer cette matière">${svg("coche")}</button></span>`;
      };
      return { NOMS, valeur, ligne, devine };
    },
    /* jour par jour : ce qui change (corps) et le nombre de changements (nbCh) */
    apercuJours(diff, types) {
      const { NOMS, valeur, ligne, devine } = this.apercuOutils(diff, types);
      // pour chaque jour : une phrase s'il est inchangé, sinon la liste des activités ajoutées, retirées ou modifiées
      const sections = [];
      let nombreChangements = 0;
      for (const jour of diff.jours) {
        const n = jour.ajouts.length + jour.retraits.length + jour.modifs.length;
        nombreChangements += n;
        if (!n) {
          sections.push(
            html`<p class="aucunChangementApercuImport"><b>${majuscule(jour.j)}</b> : aucun changement (${jour.memes} activité${jour.memes > 1 ? "s" : ""}).</p>`
          );
          continue;
        }
        // résumé chiffré du jour, par exemple « 2 ajoutées · 1 modifiée »
        const parts = [
          jour.ajouts.length && `${jour.ajouts.length} ajoutée${jour.ajouts.length > 1 ? "s" : ""}`,
          jour.retraits.length && `${jour.retraits.length} retirée${jour.retraits.length > 1 ? "s" : ""}`,
          jour.modifs.length && `${jour.modifs.length} modifiée${jour.modifs.length > 1 ? "s" : ""}`,
          jour.memes && `${jour.memes} inchangée${jour.memes > 1 ? "s" : ""}`,
        ]
          .filter(Boolean)
          .join(" · ");
        // lignes du jour : « + » ajoutée, « − » retirée, « ~ » modifiée, rangées par heure de début
        const items = [
          ...jour.ajouts.map(activite => ({ activite, h: ligne("aj", "+", activite, devine(activite)) })),
          ...jour.retraits.map(activite => ({ activite, h: ligne("re", "−", activite) })),
          ...jour.modifs.map(morceaux => ({
            activite: morceaux.activite,
            h: ligne("mo", "~", morceaux.activite, html`<small>${changementsDuChamp(morceaux, NOMS, valeur)}</small>`),
          })),
        ].sort(
          (premier, second) => minutesDepuisMinuit(premier.activite.debut) - minutesDepuisMinuit(second.activite.debut)
        );
        sections.push(
          html`<section class="jourApercuImport"><h4>${majuscule(jour.j)} <span class="small">${parts}</span></h4><ul>${items.map(i => i.h)}</ul></section>`
        );
      }
      return { corps: html`${sections}`, nombreChangements };
    },
    /* les périodes particulières et les matières qui changent */
    apercuAutres(diff) {
      const sections = [];
      const diffVariantes = diff.variantes,
        nombreVariantes = diffVariantes.ajouts.length + diffVariantes.retraits.length + diffVariantes.modifs.length;
      // « 12 oct. » : le jour et le mois d'une date écrite « AAAA-MM-JJ »
      const jourEtMois = (/** @type {string} */ date) => dateTexte(dateDuTexte(date)).split(" ").slice(1, 3).join(" ");
      if (nombreVariantes) {
        const lignes = /** @type {Array<[string, string, import("./edt-excel.js").VarianteImportee]>} */ ([
          ...diffVariantes.ajouts.map(variante => ["aj", "+", variante]),
          ...diffVariantes.retraits.map(variante => ["re", "−", variante]),
          ...diffVariantes.modifs.map(variante => ["mo", "~", variante]),
        ]).map(
          ([classeCss, signe, variante]) =>
            html`<li class="${classeCss}"><b>${signe}</b><span class="titreApercuImport">${variante.nom}</span>\
<small>${variante.jour === "tous" ? "tous les jours" : variante.jour} · \
du ${jourEtMois(variante.du)} au ${jourEtMois(variante.au)}</small></li>`
        );
        sections.push(
          html`<section class="jourApercuImport"><h4>Périodes particulières</h4><ul>${lignes}</ul></section>`
        );
      }
      if (diff.types.length) {
        const lignes = diff.types.map(
          type =>
            html`<li class="${classeDuType(type)}"><b>${signeDuType(type)}</b><span class="titreApercuImport">${type.type.nom}</span>\
${type.type.couleur ? html`<i class="couleurApercuImport" style="background:${type.type.couleur}"></i>` : ""}</li>`
        );
        sections.push(html`<section class="jourApercuImport"><h4>Matières</h4><ul>${lignes}</ul></section>`);
      }
      return html`${sections}`;
    },
    /* la fenêtre de l'aperçu : le fichier, ce qui change, les lignes à vérifier, Annuler et Appliquer */
    apercuHtml(e, diff, fichier, corps, nombreChangements) {
      const alertes = e.alertes || [];
      const nombreActivites = Object.values(e.jours).reduce((premier, ligne) => premier + ligne.length, 0),
        nombreJours = Object.keys(e.jours).length;
      return html`<h3>Importer l'emploi du temps : aperçu</h3>
      <p class="small">« ${fichier?.name || EDT_XLSX} » \
· ${diff.format === "grille" ? "grille (jours en colonnes)" : "modèle de Glacis"} · ${nombreJours} \
jour${nombreJours > 1 ? "s" : ""}, ${nombreActivites} activité${nombreActivites > 1 ? "s" : ""}.
        ${diff.vide ? "" : "Rien ne change avant « Appliquer ». Les activités retrouvées gardent ce qui a été ajouté dans Glacis (description, documents joints, rituel rattaché)."}
        ${diff.format === "grille" ? " Une grille ne décrit que la semaine : les périodes particulières et les couleurs des matières de Glacis sont gardées." : ""}</p>
      ${diff.vide ? html`<p class="apercuImportVide">${svg("coche")} Aucune différence : l'emploi du temps de Glacis est déjà celui de ce fichier.</p>` : ""}
      ${matieresDevineesHtml(diff)}
      ${alertesDeLApercuHtml(alertes, diff)}
      ${diff.vide ? "" : html`<div class="corpsApercuImport">${corps}</div>`}
      <div class="boutonsDialogue">${boutonsDeLApercuHtml(diff, nombreChangements)}</div>`;
    },
  })
);

export { APERCU_DE_L_IMPORT };
