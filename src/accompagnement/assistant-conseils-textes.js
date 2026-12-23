/* L'assistant, les phrases du point du jour : ce qui se passe en ce moment, les périodes, la semaine, l'appel, la
   cantine, les documents joints, les gestes du moment.
   Couche : haut (accompagnement/). Emploie le calendrier, les élèves, la journée et le socle ; employé par assistant-conseils.js.
   Données : aucune : ne fait que mettre en phrases ce qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : sorti de assistant-conseils.js pour tenir sous 400 lignes de code ; ce sont des fonctions pures de texte. */

import { dateDuTexte } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { dateTexte, heureTexte, minutesDepuisMinuit } from "../coeur/temps.js";

/** @typedef {import("./assistant-conseils.js").SondeDeAssistant} SondeDeAssistant */
/** La sonde de l'emploi du temps pendant la classe : l'activité en cours y est. @typedef {import("./assistant-conseils.js").SondeDeLEmploiDuTemps
 *  & import("./assistant-conseils.js").SondeEnClasse} EnCeMoment */

/** une heure du point du jour, donnée en minutes ou en « HH:MM » */
/** @param {number | string | null} x */
function heureDuPoint(x) {
  return heureTexte(typeof x === "number" ? x : minutesDepuisMinuit(/** @type {string} */ (x)));
}

/** « 1 rappel », « 3 rappels » */
function enPluriel(/** @type {number} */ n, /** @type {string} */ mot) {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

/** la ligne du moment de la journée [icône, html] : pas de classe, avant, après, ou l'activité en cours (rien sinon) */
/** @param {SondeDeAssistant} sonde @returns {?[string, string]} */
function ligneDuMoment(sonde) {
  const e = sonde.edt,
    jourVise = sonde.jour;
  if (sonde.moment === "sansClasse") {
    if (!jourVise.activites) return ["calendrier", "Pas de classe aujourd’hui."];
    return [
      "calendrier",
      html`Pas de classe aujourd’hui. Prochain jour de classe : <b>${dateTexte(dateDuTexte(jourVise.date))}</b>, \
de ${heureDuPoint(jourVise.debut)} à ${heureDuPoint(jourVise.fin)}.`,
    ];
  }
  if (sonde.moment === "avant")
    return [
      "horloge",
      html`La classe commence à <b>${heureDuPoint(jourVise.debut)}</b>${e.activite ? ` : ${e.activite.titre}` : ""}.`,
    ];
  if (sonde.moment === "apres") return ["horloge", `La classe est terminée pour aujourd’hui.`];
  if (e.activite) return ["horloge", texteEnCeMoment(/** @type {EnCeMoment} */ (e))];
  return null;
}

/* l'avance ou le retard sur l'horaire, quand l'enseignant a avancé lui-même dans la journée */
/** @param {EnCeMoment} e */
function decalageTexte(e) {
  if (!(e.force && e.avance)) return "";
  return ` Vous avez ${enPluriel(Math.abs(e.avance), "activité")} ${e.avance < 0 ? "de retard" : "d’avance"} sur l’horaire.`;
}

/* l'activité en cours : jusqu'à quand, temps dépassé, avance ou retard, et la suivante */
/** @param {EnCeMoment} e */
function texteEnCeMoment(e) {
  return html`En ce moment : <b>${e.activite.titre}</b>, \
jusqu’à ${heureDuPoint(e.activite.fin)}${e.reste > 0 ? ` (encore ${e.reste} min)` : ""}.\
${e.commencee && e.retard >= 5 ? ` Le temps prévu est dépassé de ${e.retard} min.` : ""}${decalageTexte(e)}\
${e.ensuite ? ` Ensuite : ${e.ensuite.titre} à ${heureDuPoint(e.ensuite.debut)}.` : ""}`;
}

/* les périodes particulières du jour (rien s'il n'y en a pas) */
/** @param {string[]} periodes */
function texteDesPeriodes(periodes) {
  if (!periodes.length) return "";
  return html`Période${periodes.length > 1 ? "s" : ""} particulière${periodes.length > 1 ? "s" : ""} : <b>${periodes.join(", ")}</b>.`;
}

/** la semaine A ou B et les périodes particulières */
/** @param {import("./assistant-conseils.js").JourDeLaSonde} jourVise */
function texteDeLaSemaine(jourVise) {
  const semaine = jourVise.semaine ? `Semaine ${jourVise.semaine}.` : "";
  const periodes = texteDesPeriodes(jourVise.periodes);
  return html`${semaine}${semaine && periodes ? " " : ""}${periodes}`;
}

/* l'appel d'une demi-journée : validé (présents sur inscrits) ou à valider (absences déjà notées) */
function texteDUneDemiJournee(
  /** @type {?{valide?: boolean, absents: number}} */ appelDemi,
  /** @type {string} */ nom,
  /** @type {number} */ inscrits
) {
  if (appelDemi?.valide) {
    const presents = inscrits - appelDemi.absents;
    return `${nom} validé (${presents} présent${presents > 1 ? "s" : ""} sur ${inscrits})`;
  }
  if (!appelDemi?.absents) return `${nom} à valider`;
  return `${nom} à valider, ${enPluriel(appelDemi.absents, "absence")} déjà notée${appelDemi.absents > 1 ? "s" : ""}`;
}

/** l'appel du matin, et celui de l'après-midi quand il a commencé ou qu'il existe */
/** @param {import("./assistant-conseils.js").EtatDeLaSonde} etat */
function texteDeLAppel(etat) {
  const appel = etat.appel;
  const apresMidi =
    etat.demi === "apm" || appel.apm
      ? ` ; ${texteDUneDemiJournee(appel.apm || { absents: appel.matin.absents, valide: false }, "après-midi", etat.inscrits)}`
      : "";
  return `Appel : ${texteDUneDemiJournee(appel.matin, "matin", etat.inscrits)}${apresMidi}.`;
}

/** la cantine : validée, pas encore faite, ou notée à valider */
/** @param {import("./assistant-conseils.js").CantineSondee} cantine */
function texteDeLaCantine(cantine) {
  if (cantine.valide) return `Cantine validée : ${cantine.repas} repas.`;
  return cantine.repas == null ? "Cantine : pas encore faite." : `Cantine : ${cantine.repas} repas notés, à valider.`;
}

/** les pièces jointes du jour : combien, et combien sont à vérifier */
/** @param {import("./assistant-conseils.js").ResumeDesDocuments} documentsJour */
function texteDesDocumentsJoints(documentsJour) {
  const aVerifier = documentsJour.absents + documentsJour.inaccessibles;
  if (aVerifier) return `${enPluriel(documentsJour.total, "document joint")} : ${aVerifier} à vérifier.`;
  return `${enPluriel(documentsJour.total, "document joint")}${documentsJour.total > 1 ? ", tous trouvés." : ", trouvé."}`;
}

/** les gestes du moment (place « point ») en boutons, sous le point du jour */
/** @param {import("../coeur/actions.js").GesteDAction[]} gestes */
function gestesDuPointHtml(gestes) {
  if (!gestes.length) return "";
  return html`<div class="assistantGestes assistantGestesDuPoint">${gestes.map(
    (geste, /** @type {number} */ indice) =>
      html`<button class="btn" data-as-point="${indice}">${geste.icone && html`${svg(geste.icone)} `}${geste.nom}</button>`
  )}</div>`;
}

export {
  heureDuPoint,
  enPluriel,
  ligneDuMoment,
  texteDeLaSemaine,
  texteDeLAppel,
  texteDeLaCantine,
  texteDesDocumentsJoints,
  gestesDuPointHtml,
};
