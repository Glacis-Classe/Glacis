/* Préparer › Ma journée, un jour : d'où vient son plan, le bilan de la veille, la barre du bilan, un jour sans classe.
   Couche : fonctions (preparer/). Sorti de ma-journee.js sans rien changer ; fonctions libres, sans état.
   Données : lit l'emploi du temps et les jours préparés (journee/edt-modele.js) ; n'écrit rien.
   Accroches : aucune. */
import { ajouterJours, Calendrier, memeJour } from "../calendrier/calendrier.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { dateTexte, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { creneaux, periodesDu, planDuJour, prochainJourDeClasse } from "../journee/edt-modele.js";
import { Apres } from "./apres-classe.js";
import { EdtPeriodes } from "./edt-periodes.js";

/** @typedef {import("../journee/deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {{iconeHtml: string, texte: string, cls: string}} SourceDuJour d'où vient le plan d'un jour */

/** d'où vient le plan d'un jour (pictogrammes dessinés, comme le reste de l'appli, 11 novembre 2026)
 *  @param {Date} jourDate @returns {SourceDuJour} */
const sourceJour = jourDate => {
  const plan = planDuJour(jourDate);
  if (!plan) return { iconeHtml: svg("calendrier"), texte: "Emploi du temps", cls: "sourceEmploiTemps" };
  const source = plan.source || "";
  return /^Cahier journal/.test(source)
    ? { iconeHtml: svg("word"), texte: "Cahier journal Word", cls: "sourceWord" }
    : { iconeHtml: svg("cahierJ"), texte: "Préparé", cls: "sourcePreparee" };
};

/** la journée de classe a commencé (ou est finie), hors aperçu @param {EtatDeLaJournee} etat @returns {boolean} */
function classeCommencee(etat) {
  return !etat.apercu && (etat.type === "apres" || (etat.type === "cours" && !etat.avant));
}

/** quand on prépare le jour de classe qui suit le dernier (moins d'une semaine après), le bilan de ce dernier jour
 *  @param {Date} jourDate @param {Date} auj @param {EtatDeLaJournee} etat @returns {Date|null} */
function bilanDuJourPrecedent(jourDate, auj, etat) {
  const commence = Calendrier.estEcole(auj) && creneaux(auj)?.length && classeCommencee(etat);
  const dernier = commence ? auj : Apres.dernierJourClasse(ajouterJours(auj, -1));
  const suivant = dernier && prochainJourDeClasse(dernier);
  const memeSemaine = (+auj - Number(dernier)) / 864e5 < 8;
  if (dernier && suivant && texteDeLaDate(suivant) === texteDeLaDate(jourDate) && memeSemaine) return dernier;
  return null;
}

/** le bilan d'un jour passé garde les notes de l'enseignant : un remplaçant ne voit que le sien, celui d'aujourd'hui
 *  @param {Date} dateBilan @param {Date} auj @returns {boolean} */
function bilanReserve(dateBilan, auj) {
  return ModeRemplacant.actif() && !memeJour(dateBilan, auj);
}

/** la barre repliable du bilan, au-dessus de la préparation du jour ; un bilan réservé à l'enseignant le dit
 *  @param {Date} dateBilan @param {Date} auj @param {boolean} ouvert @returns {string} */
function barreDuBilanHtml(dateBilan, auj, ouvert) {
  const jour = memeJour(dateBilan, auj) ? "Aujourd'hui" : majuscule(dateTexte(dateBilan));
  if (bilanReserve(dateBilan, auj))
    return html`<div class="preparerBilanBarre">${svg("verrou")}<b>Bilan · ${jour}</b><span class="small">Réservé à l'enseignant.</span></div>`;
  return html`<div class="preparerBilanBarre"><b>Bilan · ${jour}</b><span class="small" id="preparerBilanEtat"></span><button class="btn" id="preparerBilanBascule" aria-controls="apresClasseBilan" \
aria-expanded="${String(ouvert)}">${ouvert ? "Masquer" : "Afficher"} le bilan</button></div>`;
}

/** un jour sans classe : on peut passer au jour de classe d'avant ou d'après @param {Date} jourDate @returns {string} */
function jourSansClasseHtml(jourDate) {
  const libelle = Calendrier.defaut(jourDate)?.libelle;
  return html`<div class="journeeEntete"><h2><button class="btn nav" data-jour-preparation="-1">‹</button> ${majuscule(dateTexte(jourDate))} <button class="btn nav" \
data-jour-preparation="1">›</button></h2></div><p class="small">Pas de classe ce jour-là${libelle ? " : " + libelle : ""}.</p>`;
}

/** sous le nom d'un jour : d'où vient son plan, ses étiquettes et, s'il suit l'emploi du temps, ses périodes
 *  @param {Date} jourDate @param {SourceDuJour} src @param {import("../calendrier/calendrier.js").Etiquette[]} tags @returns {string} */
function sousLeJourHtml(jourDate, src, tags) {
  const periodesHtml =
    src.cls === "sourceEmploiTemps"
      ? periodesDu(jourDate)
          .map(periode => EdtPeriodes.tag(periode))
          .join(" ")
      : "";
  const tagsHtml = tags.map(etiquette => Calendrier.tagHtml(etiquette)).join(" ");
  return html`<span class="grilleSourceDuJour"><span class="preparerSource ${src.cls}" title="${src.texte}">${src.iconeHtml}</span>\
${html.brut(tagsHtml)}${html.brut(periodesHtml)}</span>`;
}

export {
  sourceJour,
  classeCommencee,
  bilanDuJourPrecedent,
  bilanReserve,
  barreDuBilanHtml,
  jourSansClasseHtml,
  sousLeJourHtml,
};
