/* Appel, statistiques et grille du mois : les chiffres du registre, les tableaux, la légende, la fenêtre de correction.
   Couche : fonctions (eleves/). Emploie calendrier/ (dateDuTexte, JOURS_COURTS), coeur/ (page, temps) et
     eleves-et-appel.js (niveaux, inscriptions).
   Données : aucune (des fonctions qui fabriquent du HTML ou comptent à partir de ce qu'on leur donne).
   Accroches : aucune.
   Pourquoi ainsi : sortis d'appel.js pour que l'historique (appel-historique.js) et l'écran du jour ne portent pas les
     tableaux ; apDemisACompter, apAppelDeLaDemi, apPct et apPluriel sont testés seuls (tests/logique). */
import { dateDuTexte, JOURS_COURTS } from "../calendrier/calendrier.js";
import { html } from "../coeur/page.js";
import { jourEcrit, texteDeLaDate } from "../coeur/temps.js";
import { badgeDuNiveau, eleves, inscription, niveauDe, niveauxClasse } from "./eleves-et-appel.js";

/** @typedef {import("./eleves-et-appel.js").AppelDuJour} AppelDuJour */
/** @typedef {import("./eleves-et-appel.js").DemiAppel} DemiAppel */
/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** Les compteurs d'absences d'un élève (ou de la classe) sur un mois : demi-journées possibles, absences (dont motivées
 *  et sans motif) et retards.
 *  @typedef {{possibles: number, abs: number, mot: number, sansMotif: number, ret: number}} TotauxDAbsence */
/** Le bilan d'un mois : les élèves de la période, les compteurs de chacun (par), ceux de la classe, les demi-journées de
 *  classe, les effectifs de début et de fin, les arrivées et les départs.
 *  @typedef {TotauxDAbsence & {noms: string[], par: Object<string, TotauxDAbsence>, sansAppel: number, demis: number,
 *    debutMois: number, finMois: number, arrivees: number, departs: number}} BilanDuMois */
/** Un jour de classe du registre : sa date, son fichier, s'il est à venir, son appel, si l'appel est fait et les
 *  demi-journées à compter.
 *  @typedef {{date: Date, j: ?FichierDuJour, prevu: boolean, appel: ?AppelDuJour, fait: boolean, demis: string[]}} JourDeRegistre */

/** « 12,5 % » (un chiffre après la virgule) ; « — » quand rien n'était possible
 *  @param {number} nombreAbsences @param {number} nombrePossibles
 *  @returns {string} */
const apPct = (nombreAbsences, nombrePossibles) =>
  nombrePossibles
    ? ((100 * nombreAbsences) / nombrePossibles).toLocaleString("fr-FR", {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
      }) + " %"
    : "—";
/** « lun. 12 » : jour court d'une colonne de la grille
 *  @param {Date} date
 *  @returns {string} */
const apJourCourt = date => `${JOURS_COURTS[(date.getDay() + 6) % 7]} ${date.getDate()}`;
/** les demi-journées à compter pour un jour du registre : aucune s'il est à venir, les deux s'il est passé ;
   aujourd'hui, celles qui ont commencé (8 h 30, 13 h 45)
 *  @param {Date} date @param {Date} auj @param {number} minutesActuelles
 *  @returns {string[]} */
function apDemisACompter(date, auj, minutesActuelles) {
  const jourVise = texteDeLaDate(date),
    aujourdhui = texteDeLaDate(auj);
  if (jourVise > aujourdhui) return [];
  if (jourVise < aujourdhui) return ["matin", "apm"];
  const matin = minutesActuelles >= 8 * 60 + 30 ? ["matin"] : [],
    apresMidi = minutesActuelles >= 13 * 60 + 45 ? ["apm"] : [];
  return [...matin, ...apresMidi];
}
/** l'appel d'une demi-journée d'un jour du registre ; un ancien fichier sans appel de l'après-midi reprend le matin
 *  @param {JourDeRegistre} x @param {string} demiJournee
 *  @returns {?DemiAppel} */
function apAppelDeLaDemi(x, demiJournee) {
  const appelDuJour = /** @type {AppelDuJour} */ (x.appel);
  if (demiJournee !== "apm") return appelDuJour.matin;
  if (appelDuJour.apm) return appelDuJour.apm;
  return x.j?.appel ? null : appelDuJour.matin;
}
/** « 3 arrivées », « 1 départ » : un nombre et son nom, au pluriel s'il le faut
 *  @param {number} nombre @param {string} mot
 *  @returns {string} */
const apPluriel = (nombre, mot) => `${nombre} ${mot}${nombre > 1 ? "s" : ""}`;
/** une case de nombre des tableaux du registre (« marque » : une classe de plus)
 *  @param {string|number|MorceauHtml} valeur @param {string} [marque]
 *  @returns {string} */
const apCellule = (valeur, marque = "") => html`<td class="celluleNombreRegistre${marque}">${valeur}</td>`;
/** une case de compte qui s'efface à zéro (« · », grisée) ; « marque » s'il y a un compte (« sm » : sans motif)
 *  @param {number|undefined} nombre @param {string} [marque]
 *  @returns {string} */
const apCompte = (nombre, marque = "") => apCellule(nombre || "·", nombre ? marque : " zero");
/** une ligne d'en-tête de tableau
 *  @param {string[]} colonnes
 *  @returns {string} */
const apEntete = colonnes => html`<tr>${colonnes.map(colonne => html`<th>${colonne}</th>`)}</tr>`;
/** les chiffres du mois en tête des statistiques : élèves, demi-journées, présences possibles, absences
 *  @param {BilanDuMois} bilan @param {JourDeRegistre[]} jours
 *  @returns {string} */
function apChiffresDuMois(bilan, jours) {
  const arrivees = bilan.arrivees ? ` · ${apPluriel(bilan.arrivees, "arrivée")}` : "",
    departs = bilan.departs ? ` · ${apPluriel(bilan.departs, "départ")}` : "",
    joursDeClasse = jours.filter(donneesJour => donneesJour.demis.length).length,
    sansAppel = bilan.sansAppel ? ` · ${bilan.sansAppel} sans appel` : "";
  const effectifs = `${bilan.debutMois} au début · ${bilan.finMois} en fin de mois${arrivees}${departs}`;
  const inscrits = html`<span><b>${bilan.noms.length}</b>élèves inscrits au mois<small>${effectifs}</small></span>`,
    demis = html`<span><b>${bilan.demis}</b>demi-journées de classe<small>${apPluriel(joursDeClasse, "jour")}${sansAppel}</small></span>`,
    possibles = html`<span><b>${bilan.possibles}</b>présences possibles<small>en demi-journées</small></span>`;
  const motivees = `${apPluriel(bilan.mot, "motivée")} · ${bilan.sansMotif} sans motif`,
    absences = html`<span class="rouge"><b>${bilan.abs}</b>demi-journées d'absence<small>${motivees}</small></span>`,
    absence = html`<span class="rouge"><b>${apPct(bilan.abs, bilan.possibles)}</b>d'absence effective</span>`,
    presence = html`<span class="vert"><b>${apPct(bilan.possibles - bilan.abs, bilan.possibles)}</b>de présence effective</span>`;
  return html`<div class="appelStatistiquesChiffres">${inscrits}
          ${demis}
          ${possibles}
          ${absences}
          ${absence}
          ${presence}</div>`;
}
/** une ligne du tableau par niveau : les totaux des élèves de ce niveau
 *  @param {BilanDuMois} bilan @param {string} niveau
 *  @returns {string} */
function apLigneNiveau(bilan, niveau) {
  const nomsDuNiveau = bilan.noms.filter(eleve => niveauDe(eleve) === niveau),
    totaux = nomsDuNiveau.reduce(
      (cumul, eleve) => {
        const statsEleve = bilan.par[eleve] || /** @type {Partial<TotauxDAbsence>} */ ({});
        cumul.possibles += statsEleve.possibles || 0;
        cumul.absences += statsEleve.abs || 0;
        cumul.motivees += statsEleve.mot || 0;
        cumul.sansMotif += statsEleve.sansMotif || 0;
        return cumul;
      },
      { possibles: 0, absences: 0, motivees: 0, sansMotif: 0 }
    );
  const absences = [
    apCellule(totaux.motivees),
    apCellule(totaux.sansMotif, totaux.sansMotif ? " sm" : ""),
    apCellule(html`<b>${totaux.absences}</b>`),
  ];
  const taux = html`${apCellule(apPct(totaux.absences, totaux.possibles))}${apCellule(
    apPct(totaux.possibles - totaux.absences, totaux.possibles)
  )}`;
  return html`<tr><td><b>${niveau}</b></td>${apCellule(nomsDuNiveau.length)}${apCellule(totaux.possibles)}${absences}${taux}</tr>`;
}
/** le tableau par niveau des statistiques (cours double)
 *  @param {BilanDuMois} bilan
 *  @returns {string} */
function apTableauNiveaux(bilan) {
  const entete = apEntete([
    "Niveau",
    "Élèves inscrits",
    "Présences possibles",
    "Absences motivées",
    "Absences sans motif",
    "Total absences",
    "Absence effective",
    "Présence effective",
  ]);
  const lignes = niveauxClasse().map(niveau => apLigneNiveau(bilan, niveau));
  return html`<table class="tableauRegistre appelStatistiquesTableau"><thead>${entete}</thead><tbody>
          ${lignes}</tbody></table>`;
}
/** la période d'inscription d'un élève dans le mois : « tout le mois », « depuis le 12 », « jusqu'au 20 »…
 *  @param {string} eleve @param {string} debut @param {string} fin
 *  @returns {string} */
function apPeriodeInscrite(eleve, debut, fin) {
  const x = inscription(eleve),
    arrive = x.entree > debut;
  if (!arrive && !x.sortie) return "tout le mois";
  const depuis = arrive ? "depuis le " + jourEcrit(dateDuTexte(x.entree)) : "";
  if (!(x.sortie && x.sortie <= fin)) return depuis;
  return `${depuis}${arrive ? ", " : ""}jusqu'au ${jourEcrit(dateDuTexte(x.sortie))}`;
}
/** une ligne d'élève des statistiques : inscription, présences possibles, absences, présence effective, retards
 *  @param {BilanDuMois} bilan @param {string} eleve @param {string} debut @param {string} fin
 *  @returns {string} */
function apLigneStatsEleve(bilan, eleve, debut, fin) {
  const statsEleve = bilan.par[eleve] || { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 },
    periode = apPeriodeInscrite(eleve, debut, fin),
    ancien = !eleves().includes(eleve);
  const presence = apCellule(apPct(statsEleve.possibles - statsEleve.abs, statsEleve.possibles)),
    absences = apCellule(html`<b>${statsEleve.abs || "·"}</b>`);
  const debutDeLigne = html`<tr class="${ancien ? "ancien" : ""}"><td><b>${eleve}</b>${badgeDuNiveau(eleve)}</td><td class="small">${periode}</td>`;
  return html`${debutDeLigne}${apCellule(statsEleve.possibles)}${apCompte(statsEleve.mot)}
            ${apCompte(statsEleve.sansMotif, " sm")}${absences}${presence}${apCompte(statsEleve.ret)}</tr>`;
}
/** la ligne « Classe » des statistiques : les totaux du mois
 *  @param {BilanDuMois} bilan
 *  @returns {string} */
function apLigneStatsClasse(bilan) {
  const totaux = [
    bilan.possibles,
    bilan.mot,
    bilan.sansMotif,
    bilan.abs,
    apPct(bilan.possibles - bilan.abs, bilan.possibles),
    bilan.ret,
  ];
  return html`<tr class="appelStatistiquesTotal"><td><b>Classe</b></td><td></td>${totaux.map(total => apCellule(html`<b>${total}</b>`))}</tr>`;
}
/** « ✓✓ », « ✓– »… : l'appel validé le matin et l'après-midi ; « — » si l'appel n'a pas été fait
 *  @param {?AppelDuJour} appelJour
 *  @returns {string} */
function apAppelValide(appelJour) {
  if (!appelJour) return "—";
  return `${appelJour.matin.valide ? "✓" : "–"}${appelJour.apm?.valide ? "✓" : "–"}`;
}
/** les choix d'une demi-journée dans la fenêtre de correction ; un jour à venir n'a pas de retard, et « absence prévue »
 *  @param {boolean} futur
 *  @returns {string[][]} */
function apChoixDeCorrection(futur) {
  if (futur)
    return [
      ["ok", "Pas d’absence prévue"],
      ["abs", "Absence prévue"],
    ];
  return [
    ["ok", "Présent·e"],
    ["abs", "Absent·e"],
    ["ret", "En retard"],
  ];
}
/** une ligne de la fenêtre de correction : la demi-journée et ses boutons, celui qui est choisi allumé
 *  @param {string} demiJournee @param {string} nomDeLaDemi @param {string} choisi @param {boolean} futur
 *  @returns {string} */
function apLigneCorrection(demiJournee, nomDeLaDemi, choisi, futur) {
  const boutons = apChoixDeCorrection(futur).map(
    ([valeur, nomDuChoix]) =>
      html`<button class="btn${choisi === valeur ? " on" : ""}" data-demi-journee="${demiJournee}" data-valeur-choisie="${valeur}">${nomDuChoix}</button>`
  );
  return html`<div class="ligne"><b style="width:7rem">${nomDeLaDemi}</b><div class="groupeTroisBoutons">${boutons}</div></div>`;
}
/** La légende des couleurs de la grille du mois. */
const LEGENDE_GRILLE = html`<span class="appelHistoriqueLegende"><i data-etat-demi="abs"></i> absent <i data-etat-demi="prevue"></i> prévu <i data-etat-demi="ret"></i> retard <i
  data-etat-demi="sansAppel"></i> pas d'appel <i data-etat-demi="pasInscrit"></i> non inscrit</span>`;
/** La phrase d'aide sous les statistiques. */
const AIDE_STATISTIQUES =
  "Tout est compté en demi-journées. Absence motivée : un motif est indiqué (motif donné, raison familiale, " +
  "absence prévenue, autre). Sans motif : « non précisé » ou « sans nouvelles ». Un retard n'est pas une absence. " +
  "Les demi-journées sans appel comptent comme présentes.";
/** La phrase d'aide sous la grille du mois. */
const AIDE_GRILLE =
  "Chaque case : matin à gauche, après-midi à droite. Cliquez sur une case pour corriger le jour ou indiquer le " +
  "motif. Cases bleues : absences prévues, exclues des statistiques avant la date concernée.";

export {
  apPct,
  apJourCourt,
  apDemisACompter,
  apAppelDeLaDemi,
  apPluriel,
  apCompte,
  apEntete,
  apChiffresDuMois,
  apTableauNiveaux,
  apLigneStatsEleve,
  apLigneStatsClasse,
  apAppelValide,
  apLigneCorrection,
  LEGENDE_GRILLE,
  AIDE_STATISTIQUES,
  AIDE_GRILLE,
};
