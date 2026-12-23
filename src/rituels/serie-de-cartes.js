/* La série de cartes d'un rituel (Calcul mental, Fluence, Explorer un nombre, Date) : réglages (nombre, minuteur,
   questions), tirage armé ou non, plan à plastifier, feuille imprimable et corrigé (RitSerie).
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages des séries (section « rituels » des préférences, par ritPrefs et ritRegler).
   Accroches : aucune.
   Pourquoi ainsi : sortie de rituels-multi-niveaux.js, qui ne garde que ce que tout le dossier emploie et n'importe plus
     aucun rituel (voir son en-tête). */

import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";
import { ritImprimer, RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { COULEURS_DES_FICHES } from "./rituels-couleurs.js";
import {
  RIT_LIGNES,
  RIT_SEYES,
  ritColonnes,
  ritCouleurLigne,
  ritCouleurQuestion,
  ritNiveau,
} from "./rituels-multi-niveaux.js";
import { ritPrefs, ritRegler } from "./rituels.js";

/** @typedef {import("./rituels.js").ReglagesGardesDeSerie} ReglagesGardesDeSerie */
/** Les réglages d'une série : nombre d'éléments, minuteur (secondes) et questions choisies par niveau.
 *  @typedef {{n: ?number, minuteur: number, questions: Record<string, string[]>}} ReglagesDeSerie */
/** Ce que la barre d'options d'une série propose : nom et titre du choix du nombre, ses valeurs et son défaut, le bouton
 *  des questions (ce qu'il ouvre) et le minuteur (`false` : pas de minuteur).
 *  @typedef {{nom?: string, titre?: string, valeurs?: number[], defaut?: number, libelles?: Record<string, string>,
 *    questions?: (() => void)|null, minuteur?: boolean}} OptionsDeSerie */
/** Un encadré du plan à plastifier : sa question (déjà en HTML), ses cases, et pour le corrigé les réponses.
 *  @typedef {{question: string, cases?: string[], large?: boolean, reponses?: Array<string|number>, reponse?: string}} Encadre */
/** Ce que la fenêtre du plan à plastifier décrit : le titre, puis une grille de cases réponse (nombre de cases) ou des encadrés.
 *  @typedef {{titre: string, grille?: number, valeurs?: number[], encadres?: Encadre[], centre?: string,
 *    niveau?: string}} DescriptionDePlan */
/** La feuille prête à imprimer. @typedef {{titre: string, page: string, css: string, html: string}} FeuilleAImprimer */
/** Une case de la disposition du plan : un encadré (avec son rang) ou la case du nombre du jour.
 *  @typedef {{type: string, x?: Encadre, i?: number}} CaseDePlan */
/** La fermeture du choix des questions. @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<{defaut?: boolean, questionsCochees?: string[]}>} FermetureDesQuestions */
/** La fermeture du choix du plan. @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<{n: number, deux: boolean}>} FermetureDuPlan */
/** Les membres de la série de cartes.
 *  @typedef {{lancer: Record<string, boolean>, reglages: (id: string) => ReglagesDeSerie,
 *    regler: (id: string, modification: (reglages: ReglagesGardesDeSerie) => void) => void,
 *    brut: (id: string) => ReglagesGardesDeSerie, armer: (id: string) => void, arme: (id: string) => boolean,
 *    questions: (id: string, niveau: string, parDefaut: string[], toutes?: string[]) => string[],
 *    options: (id: string, parametres: OptionsDeSerie) => void,
 *    choisirQuestions: (id: string, niveau: string, choix: {titre: string, listeQuestions: string[][], actives: string[],
 *      parDefaut: string[], hors?: string, apres?: () => void}) => Promise<void>,
 *    plan: (description: DescriptionDePlan) => Promise<void>,
 *    planListe: (titre: string, mots: string[], colonnes: number, niveau?: string) => FeuilleAImprimer,
 *    planSeyes: (titre: string, bandes: Array<[string, number]>, couleurs?: boolean, niveau?: string) => FeuilleAImprimer,
 *    cssPlan: (deux: boolean) => string, feuille: (titre: string, premier: string, deux: boolean, niveau?: string) => FeuilleAImprimer,
 *    planGrille: (titre: string, n: number, deux: boolean) => FeuilleAImprimer,
 *    disposition: (encadres: Encadre[], centre?: string) => {colonnes: number, lignes: number, cases: CaseDePlan[]},
 *    planEncadres: (titre: string, encadres: Encadre[], centre: string|undefined, deux: boolean, niveau?: string) => FeuilleAImprimer,
 *    corrige: (description: {titre: string, grille?: string[], encadres?: Encadre[], centre?: string, valeur?: string},
 *      zone?: ?HTMLElement, retour?: () => void, reglages?: {bouton?: string, entete?: string}) => void}} MembresDeSerie */

/** Une case vide de la grille d'une liste à plastifier : complète la dernière ligne. */
const CASE_VIDE = html`<span></span>`;
const BLANC = couleurDeCharte("blanc");
/** Les couleurs propres aux plans à plastifier : la mention discrète et la réglure Seyès imprimée. */
const COULEURS_DU_PLAN = Object.freeze({
  discret: "#4a5562",
  ligneForte: "#6f8fcf",
  ligneFine: "#b9c8e8",
  colonne: "#d3ddf0",
  marge: "#d6454f",
});
/* ---------- SOCLE COMMUN DES RITUELS EN CARTES ----------
   Calcul mental, Fluence calcul, Nombre du jour et Date du jour partagent :
   · les RÉGLAGES DE LA SÉRIE, dans ritPrefs().series[id] : n (nombre d'éléments : Calcul, Fluence), minuteur (secondes,
     0 : sans ; il part avec chaque « Nouvelle série »), questions[niveau] (questions choisies : Nombre, Date ; absent :
     celles de la période). Calcul mental lit aussi l'ancien emplacement ritPrefs().calcul (emplacement des versions anciennes) ;
   · des CARTES DE COULEURS CLAIRES NUMÉROTÉES (RitCartes, s.lignes) : une couleur par ligne pour une série de calculs,
     une couleur par question pour Nombre et Date (s.lignes = "carte"), pour s'y repérer (« la ligne jaune », « le 5 ») ;
   · le PLAN À PLASTIFIER (RitSerie.plan) : la grille du tableau avec des cases réponse (Calcul, Fluence), ou des encadrés
     numérotés de couleurs différentes, une question par encadré (Nombre, Date) ; sans champ « Prénom », A4 paysage ou deux plans A5 par feuille. */
const RIT_MINUTEURS = [0, 30, 60, 90, 120, 180, 300];
/** Écrit une durée en secondes de façon lisible (« 45 s » ou « 1 min 30 »). @param {number} secondes */
function ritDuree(secondes) {
  if (secondes < 60) return `${secondes} s`;
  return secondes % 60 ? `${Math.floor(secondes / 60)} min ${secondes % 60}` : `${secondes / 60} min`;
}
/** La série de cartes d'un rituel : réglages (nombre, minuteur, questions), tirage armé ou non, plan à plastifier, feuille imprimable et corrigé.
 *  @type {MembresDeSerie & ThisType<MembresDeSerie>} */
const RitSerie = {
  lancer: {},
  /** Les réglages d'une série (nombre d'éléments, minuteur, questions choisies), anciens et nouveaux réunis. @param {string} id */
  reglages(id) {
    const prefs = ritPrefs(),
      reglagesSerie = { ...(id === "calcul" ? prefs.calcul || {} : {}), ...(prefs.series?.[id] || {}) },
      n = Math.round(+(/** @type {number} */ (reglagesSerie.n)));
    return {
      n: n > 0 ? n : null,
      minuteur: RIT_MINUTEURS.includes(+(/** @type {number} */ (reglagesSerie.minuteur)))
        ? +(/** @type {number} */ (reglagesSerie.minuteur))
        : 0,
      questions: reglagesSerie.questions || {},
    };
  },
  /** Modifie les réglages d'une série (la fonction reçoit les réglages) et les enregistre.
   *  @param {string} id @param {(reglages: ReglagesGardesDeSerie) => void} modification */
  regler(id, modification) {
    ritRegler(prefs => {
      prefs.series = { ...(prefs.series || {}) };
      const reglagesSerie = { ...(id === "calcul" ? prefs.calcul || {} : {}), ...(prefs.series[id] || {}) };
      modification(reglagesSerie);
      prefs.series[id] = reglagesSerie;
      if (id === "calcul") delete prefs.calcul;
    });
  },
  /** Les réglages tels qu'enregistrés (autres clés : duree de la Lecture flash, couleurs du Mot du jour…). @param {string} id */
  brut(id) {
    return { ...(ritPrefs().series?.[id] || {}) };
  },
  /** « Nouvelle série » arme le minuteur : armer(id) ; la série suivante le lance (arme(id) le dit, une fois). @param {string} id */
  armer(id) {
    this.lancer[id] = true;
  },
  /** Dit si le minuteur doit partir avec cette série (une seule fois après « Nouvelle série »). @param {string} id */
  arme(id) {
    const etaitArme = !!this.lancer[id];
    this.lancer[id] = false;
    return etaitArme;
  },
  /** Les questions de ce niveau : celles choisies, sinon celles proposées pour la période.
   *  @param {string} id @param {string} niveau @param {string[]} parDefaut @param {string[]} [toutes] */
  questions(id, niveau, parDefaut, toutes = parDefaut) {
    const choisies = this.reglages(id).questions[niveau],
      retenues = Array.isArray(choisies) ? choisies.filter(choisie => toutes.includes(choisie)) : [];
    return retenues.length ? retenues : parDefaut;
  },
  /** La barre d'options (#ritOpts) : nombre d'éléments, questions, minuteur. @param {string} id @param {OptionsDeSerie} parametres */
  options(id, parametres) {
    const zone = $("#optionsDuRituel");
    if (!zone) return;
    const reglagesSerie = this.reglages(id),
      n = reglagesSerie.n && parametres.valeurs?.includes(reglagesSerie.n) ? reglagesSerie.n : parametres.defaut;
    zone.insertAdjacentHTML(
      "beforeend",
      html`${parametres.valeurs ? html`<label title="${parametres.titre || ""}">${parametres.nom} <select id="rituelNombreCartesChoix">${parametres.valeurs.map(valeur => html`<option value="${valeur}"${valeur === n ? html` selected` : ""}>${parametres.libelles?.[valeur] ?? valeur}</option>`)}</select></label>` : ""}${parametres.questions ? html`<button class="btn" id="rituelQuestionsBouton" title="Choisir les questions affichées pour ce niveau">${svg("liste", "iconeSvg iconeDansTexte")}<span>Questions…</span></button>` : ""}${parametres.minuteur !== false ? html`<label title="Un minuteur part avec chaque nouvelle série (le dé)">Minuteur <select id="rituelMinuteurChoix">${RIT_MINUTEURS.map(secondes => html`<option value="${secondes}"${secondes === reglagesSerie.minuteur ? html` selected` : ""}>${secondes ? ritDuree(secondes) : "sans"}</option>`)}</select></label>` : ""}`
    );
    $("#rituelNombreCartesChoix", zone)?.addEventListener("change", evenement => {
      this.regler(id, reglagesSerie => {
        reglagesSerie.n = +(/** @type {HTMLSelectElement} */ (evenement.target).value);
      });
      RitMemo.oublier(id);
      Rituels.rendre();
    });
    $("#rituelMinuteurChoix", zone)?.addEventListener("change", evenement => {
      const secondes = +(/** @type {HTMLSelectElement} */ (evenement.target).value);
      this.regler(id, x => {
        x.minuteur = secondes;
      });
      toast(
        secondes
          ? `Le minuteur (${ritDuree(secondes)}) partira avec la prochaine nouvelle série.`
          : "Les nouvelles séries partent sans minuteur."
      );
    });
    $("#rituelQuestionsBouton", zone)?.addEventListener("click", () =>
      /** @type {() => void} */ (parametres.questions)()
    );
  },
  /** Choisir les questions d'un niveau : listeQuestions = [[clé, libellé]], actives, parDefaut (celles de la période).
   *  @param {string} id @param {string} niveau
   *  @param {{titre: string, listeQuestions: string[][], actives: string[], parDefaut: string[], hors?: string,
   *    apres?: () => void}} choix */
  async choisirQuestions(
    id,
    niveau,
    { titre, listeQuestions: questions, actives, parDefaut, hors, apres = () => Rituels.rendre() }
  ) {
    const reponse = /** @type {?{defaut?: boolean, questionsCochees?: string[]}} */ (
      await Dialogue.ouvrir(
        html`<h3>${svg("liste", "iconeSvg iconeDansTexte")} ${titre} · questions du ${niveau}</h3>
      <p class="small">Les questions cochées s'affichent au tableau, dans cet ordre, chacune avec son numéro et sa couleur ; le plan à plastifier reprend les mêmes encadrés.</p>
      <div class="rituelQuestionsChoix">${questions.map(([question, nom]) => html`<label class="caseACocher"><input type="checkbox" data-question-active="${question}"${actives.includes(question) ? html` checked` : ""}> ${nom}${parDefaut.includes(question) || !hors ? "" : html` <span class="small">(${hors})</span>`}</label>`)}</div>
      <div class="boutonsDialogue"><button class="btn" data-def>Celles de la période</button><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Garder</button></div>`,
        (/** @type {HTMLElement} */ boite, /** @type {FermetureDesQuestions} */ fermer) => {
          elementExige("[data-annuler]", boite).onclick = () => fermer(null);
          elementExige("[data-def]", boite).onclick = () => fermer({ defaut: true });
          elementExige("[data-ok]", boite).onclick = () => {
            const cochees = [...boite.querySelectorAll("[data-question-active]:checked")].map(
              caseCochee => /** @type {string} */ (/** @type {HTMLElement} */ (caseCochee).dataset.questionActive)
            );
            if (!cochees.length) {
              toast("Cochez au moins une question.", "warn");
              return;
            }
            fermer({ questionsCochees: cochees });
          };
        }
      )
    );
    if (!reponse) return;
    this.regler(id, reglagesSerie => {
      reglagesSerie.questions = { ...(reglagesSerie.questions || {}) };
      if (reponse.defaut) delete reglagesSerie.questions[niveau];
      else reglagesSerie.questions[niveau] = /** @type {string[]} */ (reponse.questionsCochees);
    });
    apres();
  },
  /** Le plan à plastifier ; description = {titre, grille:n} (cases réponse) ou {titre, encadres:[{question, cases?, grand?}], centre?}.
   *  @param {DescriptionDePlan} description */
  async plan(description) {
    const reponse = /** @type {?{n: number, deux: boolean}} */ (
      await Dialogue.ouvrir(
        html`<h3>${svg("grille", "iconeSvg iconeDansTexte")} Plan à plastifier : ${description.titre.toLowerCase()}</h3>
      <p class="small">${description.grille ? "La même grille qu'au tableau : des lignes de couleurs et des cases numérotées." : "Les mêmes questions qu'au tableau : un encadré numéroté de couleur par question."} Plastifié, chaque élève y écrit au feutre effaçable, jour après jour ; on corrige ensemble.</p>
      ${description.grille ? html`<label>Nombre de cases <select id="planNombreCases">${(description.valeurs || [4, 5, 6, 7, 8, 9, 10, 11, 12]).map(nombre => html`<option value="${nombre}"${nombre === description.grille ? html` selected` : ""}>${nombre}</option>`)}</select></label>` : ""}
      <label class="caseACocher"><input type="checkbox" id="impressionDeuxPlans"> deux plans par feuille (format A5, à couper)</label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Imprimer</button></div>`,
        (/** @type {HTMLElement} */ boite, /** @type {FermetureDuPlan} */ fermer) => {
          elementExige("[data-annuler]", boite).onclick = () => fermer(null);
          elementExige("[data-ok]", boite).onclick = () =>
            fermer({
              n: +(/** @type {HTMLInputElement|null} */ ($("#planNombreCases", boite))?.value || 0),
              deux: /** @type {HTMLInputElement} */ ($("#impressionDeuxPlans", boite)).checked,
            });
        }
      )
    );
    if (!reponse) return;
    ritImprimer(
      description.grille
        ? this.planGrille(description.titre, reponse.n, reponse.deux)
        : this.planEncadres(
            description.titre,
            /** @type {Encadre[]} */ (description.encadres),
            description.centre,
            reponse.deux,
            description.niveau
          )
    );
  },
  /** Une liste à lire, en lignes de couleurs numérotées, avec le total au bout de chaque ligne (Lecture flash).
   *  @param {string} titre @param {string[]} mots @param {number} colonnes @param {string} [niveau] */
  planListe(titre, mots, colonnes, niveau = ritNiveau()) {
    const lignes = /** @type {string[]} */ ([]);
    for (let i = 0, k = 0; i < mots.length; i += colonnes, k++) {
      const ligne = mots.slice(i, i + colonnes),
        casesVides = Array.from({ length: colonnes - ligne.length }, () => CASE_VIDE);
      lignes.push(
        html`<div class="planLigneCouleur" style="background:${RIT_LIGNES[k % RIT_LIGNES.length]}"><b>${k + 1}</b>${ligne.map(mot => html`<span>${mot}</span>`)}${casesVides}<i>${i + ligne.length}</i></div>`
      );
    }
    const css = `.page.plans{height:276mm}.plan{flex:1;display:flex;flex-direction:column;gap:3mm;min-height:0}
      .planLignes{flex:1;display:flex;flex-direction:column;gap:2mm;min-height:0}.planLigneCouleur{flex:1;max-height:22mm;display:grid;grid-template-columns:9mm repeat(${colonnes},1fr) 12mm;align-items:center;border-radius:3mm;border:1px solid ${COULEURS_DES_FICHES.filet};padding:0 2mm;font-size:${colonnes > 4 ? 18 : 22}pt;font-weight:700}
      .planLigneCouleur b{width:7mm;height:7mm;border-radius:50%;background:${BLANC};border:1.5px solid ${
        COULEURS_DES_FICHES.encre
      };display:flex;align-items:center;justify-content:center;font-size:11pt}
      .planLigneCouleur span{text-align:center}.planLigneCouleur i{font-style:normal;font-size:10pt;color:${COULEURS_DU_PLAN.discret};text-align:right}`;
    return {
      titre: `${titre} · plan à plastifier`,
      page: "A4 portrait",
      css,
      html: String(
        html`<div class="page plans"><div class="plan"><div class="ficheEnTete"><h1>${titre}<span class="ficheNiveau">${niveau}</span></h1></div><div class="planLignes">${lignes}</div></div></div>`
      ),
    };
  },
  /** Des bandes Seyès agrandies aux couleurs ciel, herbe, terre (Mot et phrase du jour) : bandes = [[titre, lignes]].
   *  @param {string} titre @param {Array<[string, number]>} bandes @param {boolean} [couleurs] @param {string} [niveau] */
  planSeyes(titre, bandes, couleurs = true, niveau = ritNiveau()) {
    const interligne = 6,
      largeur = 257,
      pas = 8 * interligne,
      /** Dessine une bande de lignes Seyès de la hauteur demandée. @param {string} nom @param {number} n */
      bande = (/** @type {string} */ nom, /** @type {number} */ n) => {
        const hauteur = 5 * interligne + (n - 1) * pas + 3 * interligne;
        const traits = /** @type {string[]} */ ([]);
        if (couleurs)
          for (let k = 0; k < n; k++) {
            const ligneBase = 4 * interligne + k * pas;
            traits.push(
              html`<rect x="0" y="${ligneBase - 3 * interligne}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.ciel}"/><rect x="0" y="${ligneBase - interligne}" width="${largeur}" height="${interligne}" fill="${RIT_SEYES.herbe}"/><rect x="0" y="${ligneBase}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.terre}"/>`
            );
          }
        for (let y = interligne; y <= hauteur; y += interligne) {
          const fort = Math.round(y / interligne) % 4 === 0;
          traits.push(
            html`<line x1="0" x2="${largeur}" y1="${y}" y2="${y}" stroke="${fort ? COULEURS_DU_PLAN.ligneForte : COULEURS_DU_PLAN.ligneFine}" stroke-width="${fort ? 0.45 : 0.25}"/>`
          );
        }
        for (let x = 4 * interligne; x < largeur; x += 4 * interligne)
          traits.push(
            html`<line x1="${x}" x2="${x}" y1="0" y2="${hauteur}" stroke="${COULEURS_DU_PLAN.colonne}" stroke-width=".25"/>`
          );
        traits.push(
          html`<line x1="${2 * interligne}" x2="${2 * interligne}" y1="0" y2="${hauteur}" stroke="${COULEURS_DU_PLAN.marge}" stroke-width=".5"/>`
        );
        return html`<div class="planSymetrie"><div class="planSymetrieTitre">${nom}</div><svg viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}mm" height="${hauteur}mm">${traits}</svg></div>`;
      };
    const css = `.page.plans{height:188mm}.plan{flex:1;display:flex;flex-direction:column;gap:4mm;min-height:0}.planSymetrie{display:flex;flex-direction:column;gap:1.5mm}.planSymetrieTitre{font-size:13pt;font-weight:700}.planSymetrie svg{border:1px solid ${COULEURS_DES_FICHES.filet};border-radius:3mm;background:${BLANC}}`;
    return {
      titre: `${titre} · plan à plastifier`,
      page: "A4 landscape",
      css,
      html: String(
        html`<div class="page plans"><div class="plan"><div class="ficheEnTete"><h1>${titre}<span class="ficheNiveau">${niveau}</span></h1></div>${bandes.map(([bandeCourante, ligne]) => bande(bandeCourante, ligne))}</div></div>`
      ),
    };
  },
  /** Le style CSS du plan à imprimer (une feuille ou deux plans par feuille). @param {boolean} deux */
  cssPlan(deux) {
    return `.page.plans{height:188mm}.page.plans.pageDeuxFiches{height:276mm}.plan{flex:1;display:flex;flex-direction:column;gap:3mm;min-height:0}
      .page.pageDeuxFiches .plan+.plan{border-top:1.5px dashed ${COULEURS_DES_FICHES.decoupe};padding-top:5mm;margin-top:3mm}
      .grillePlan{flex:1;display:grid;grid-template-columns:repeat(var(--c),1fr);grid-template-rows:repeat(var(--l),1fr);gap:3mm;min-height:0}
      .planCelluleNumerotee{border-radius:4mm;padding:2.5mm 3mm;display:flex;align-items:center;gap:3mm;border:1px solid ${COULEURS_DES_FICHES.filet};min-height:0}
      .planCelluleNumero{font-size:${deux ? 16 : 22}pt;font-weight:700;min-width:${deux ? 8 : 11}mm;text-align:center}
      .caseReponsePlan{flex:1;height:min(100%,${deux ? 24 : 36}mm);background:${BLANC};border:1.5px solid ${COULEURS_DES_FICHES.encre};border-radius:3mm}
      .planExercice{border-radius:4mm;padding:2mm 3mm 3mm;display:flex;flex-direction:column;gap:2mm;border:1px solid ${COULEURS_DES_FICHES.filet};min-height:0}
      .planExercice .planQuestion{display:flex;align-items:center;gap:2.5mm;font-size:${deux ? 10 : 13}pt;font-weight:700;line-height:1.15}
      .planExercice .planQuestion b{flex:none;width:${deux ? 6 : 8}mm;height:${deux ? 6 : 8}mm;border-radius:50%;background:${BLANC};border:1.5px solid ${COULEURS_DES_FICHES.encre};display:flex;align-items:center;justify-content:center;font-size:${deux ? 9 : 12}pt}
      .planExercice .caseReponsePlan{width:100%;height:auto;flex:1;min-height:${deux ? 8 : 12}mm}
      .planCasesReponses{flex:1;display:flex;gap:2mm;min-height:0}.planCasesReponses>span{flex:1;display:flex;flex-direction:column;gap:1mm;font-size:${deux ? 8 : 10}pt;color:${
        COULEURS_DU_PLAN.discret
      }}
      .planCasesReponses>span>i{flex:1;background:${BLANC};border:1.5px solid ${COULEURS_DES_FICHES.encre};border-radius:2.5mm;min-height:${deux ? 7 : 10}mm}
      .planCentre{border:2px solid ${COULEURS_DES_FICHES.encre};border-radius:5mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3mm;padding:3mm;background:${BLANC}}
      .planCentre span{font-size:${deux ? 11 : 15}pt;font-weight:700}.planCentre i{width:85%;flex:1;max-height:${deux ? 30 : 55}mm;border:1.5px dashed ${COULEURS_DES_FICHES.encre};border-radius:4mm}`;
  },
  /** Assemble la feuille imprimable : un plan, ou deux plans par feuille à couper.
   *  @param {string} titre @param {string} premier le plan @param {boolean} deux @param {string} [niveau] */
  feuille(titre, premier, deux, niveau = ritNiveau()) {
    const tete = html`<div class="ficheEnTete"><h1>${titre}<span class="ficheNiveau">${niveau}</span></h1></div>`;
    return {
      titre: `${titre} · plan à plastifier`,
      page: deux ? "A4 portrait" : "A4 landscape",
      css: this.cssPlan(deux),
      html: String(
        html`<div class="page plans${deux ? " pageDeuxFiches" : ""}"><div class="plan">${tete}${premier}</div>${deux ? html`<div class="plan">${tete}${premier}</div>` : ""}</div>`
      ),
    };
  },
  /** La grille du tableau (mêmes colonnes, mêmes couleurs de lignes, mêmes numéros), cases réponse vides.
   *  @param {string} titre @param {number} n @param {boolean} deux */
  planGrille(titre, n, deux) {
    const colonnes = ritColonnes(n),
      lignes = Math.ceil(n / colonnes);
    return this.feuille(
      titre,
      html`<div class="grillePlan" style="--c:${colonnes};--l:${lignes}">${Array.from({ length: n }, (_, i) => html`<div class="planCelluleNumerotee" style="background:${ritCouleurLigne(i, colonnes)}"><span class="planCelluleNumero">${i + 1}</span><span class="caseReponsePlan"></span></div>`)}</div>`,
      deux
    );
  },
  /** La disposition des encadrés, la même sur le plan et sur son corrigé au tableau : une question « large » (écrire en
     lettres) prend deux colonnes sur la première ligne, la case du nombre du jour vient au-dessous ; sans question large, le nombre du jour ouvre la grille. Sans centre : 2 colonnes jusqu'à 4
     questions, sinon 3. Renvoie {cols, lignes, cases:[{type:"boite", x, i} | {type:"centre"}]}
   *  @param {Encadre[]} encadres @param {string} [centre] */
  disposition(encadres, centre) {
    const items = /** @type {Array<{type: string, x: Encadre, i: number}>} */ (
      encadres.map((encadre, i) => ({ type: "boite", x: encadre, i }))
    );
    if (!centre) {
      const colonnes = encadres.length <= 4 ? 2 : 3,
        n = items.reduce((total, boite) => total + (boite.x.large ? 2 : 1), 0);
      return { colonnes, lignes: Math.max(1, Math.ceil(n / colonnes)), cases: items };
    }
    const w = items.find(boite => boite.x.large),
      cases = /** @type {CaseDePlan[]} */ (
        w
          ? (() => {
              const reste = items.filter(boite => boite !== w),
                suivante = reste.shift();
              return [w, ...(suivante ? [suivante] : []), { type: "centre" }, ...reste];
            })()
          : [{ type: "centre" }, ...items]
      );
    const n = cases.reduce((total, boite) => total + (boite.x?.large ? 2 : 1), 0);
    return { colonnes: 3, lignes: Math.max(1, Math.ceil(n / 3)), cases };
  },
  /** Des encadrés numérotés de couleurs différentes, une question par encadré ; centre : la case du nombre du jour.
   *  Chaque question est déjà du HTML : le rituel qui la donne l'écrit et l'échappe.
   *  @param {string} titre @param {Encadre[]} encadres @param {string|undefined} centre @param {boolean} deux @param {string} [niveau] */
  planEncadres(titre, encadres, centre, deux, niveau) {
    const { colonnes, lignes, cases } = this.disposition(encadres, centre);
    const boite = (/** @type {Encadre} */ x, /** @type {number} */ i) => {
      const { question: questionHtml } = x;
      return html`<div class="planExercice" style="background:${ritCouleurQuestion(i + 1)}${x.large ? ";grid-column:span 2" : ""}"><div class="planQuestion"><b>${i + 1}</b><span>${html.brut(questionHtml)}</span></div>${x.cases ? html`<div class="planCasesReponses">${x.cases.map(cellule => html`<span>${cellule}<i></i></span>`)}</div>` : html`<span class="caseReponsePlan"></span>`}</div>`;
    };
    const grille = html`<div class="grillePlan" style="--c:${colonnes};--l:${lignes};grid-auto-flow:row dense">${cases.map(cellule => (cellule.type === "centre" ? html`<div class="planCentre"><span>${centre}</span><i></i></div>` : boite(/** @type {Encadre} */ (cellule.x), /** @type {number} */ (cellule.i))))}</div>`;
    return this.feuille(titre, grille, deux, niveau);
  },
  /* LE CORRIGÉ DU PLAN, au tableau (option « Corrigé ») : la même disposition que le plan, avec seulement ce que les élèves
     devaient y écrire. description = {titre, grille:[réponses]} ou {titre, encadres:[{question, cases?, reps?, rep?, large?}], centre?, valeur?} ;
     zone : la zone (le tableau des rituels par défaut) ; retour : revenir aux cartes */
  /** @param {{titre: string, grille?: string[], encadres?: Encadre[], centre?: string, valeur?: string}} description @param {HTMLElement | null} [zone] @param {() => void} [retour]
   *  @param {{bouton?: string, entete?: string}} [reglages] le texte du bouton de retour et le titre du corrigé */
  corrige(
    description,
    zone = $("#zoneDuRituel"),
    retour = () => Rituels.rendre(),
    { bouton = "Revenir", entete } = {}
  ) {
    if (!zone) return;
    // les réponses, questions et cases du corrigé sont déjà du HTML (chaque rituel les écrit et les échappe)
    /** @type {string} */
    let corps;
    if (description.grille) {
      const n = description.grille.length,
        colonnes = ritColonnes(n);
      corps = html`<div class="seanceCorrigeGrille" style="grid-template-columns:repeat(${colonnes},1fr);grid-template-rows:repeat(${Math.ceil(n / colonnes)},1fr)">${description.grille.map((reponseHtml, i) => html`<div class="seanceCorrigeCarte" style="--lg:${ritCouleurLigne(i, colonnes)}"><span class="seanceCorrigeNumero">${i + 1}</span><b>${html.brut(reponseHtml)}</b></div>`)}</div>`;
    } else {
      const { colonnes, lignes, cases } = this.disposition(
        /** @type {Encadre[]} */ (description.encadres),
        description.centre
      );
      /** Un encadré du corrigé : sa question, puis ses cases (une réponse par case) ou sa réponse unique. */
      const boite = (/** @type {Encadre} */ x, /** @type {number} */ i) => {
        const { question: questionHtml, reponse: reponseUnique, reponses } = x,
          reponseHtml = reponseUnique ?? "";
        const cellules = x.cases?.map((cellule, indice) => {
          const celluleHtml = reponses?.[indice] ?? "";
          return html`<span>${cellule ? html`<small>${cellule}</small>` : ""}<b>${html.brut(celluleHtml)}</b></span>`;
        });
        return html`<div class="seanceCorrigeEnonce" style="--lg:${ritCouleurQuestion(i + 1)}${x.large ? ";grid-column:span 2" : ""}"><div class="seanceCorrigeQuestion"><i>${i + 1}</i><span>${html.brut(questionHtml)}</span></div>${x.cases ? html`<div class="seanceCorrigeCases">${cellules}</div>` : html`<div class="seanceCorrigeReponse"><span>${html.brut(reponseHtml)}</span></div>`}</div>`;
      };
      const valeurHtml = description.valeur ?? "";
      corps = html`<div class="seanceCorrigeGrille" style="grid-template-columns:repeat(${colonnes},1fr);grid-template-rows:repeat(${lignes},1fr);grid-auto-flow:row dense">${cases.map(cellule => (cellule.type === "centre" ? html`<div class="seanceCorrigeCentre"><small>${description.centre}</small><b>${html.brut(valeurHtml)}</b></div>` : boite(/** @type {Encadre} */ (cellule.x), /** @type {number} */ (cellule.i))))}</div>`;
    }
    zone.innerHTML = html`<div class="seanceCorrige"><div class="seanceCorrigeTitre"><b>${svg("coche", "iconeSvg iconeDansTexte")} ${entete || `Corrigé du plan · ${description.titre}`}</b><span style="flex:1"></span><button class="btn actionPrincipale" id="seanceCorrigeBouton">${svg(bouton === "Revenir" ? "precedent" : "suivant", "iconeSvg iconeDansTexte")}<span>${bouton}</span></button></div>${corps}</div>`;
    elementExige("#seanceCorrigeBouton", zone).onclick = () => retour();
  },
};
/* les couleurs claires de la réglure Seyès : ciel (lettres qui montent), herbe (petites lettres), terre (lettres qui descendent) */

export { RitSerie };
