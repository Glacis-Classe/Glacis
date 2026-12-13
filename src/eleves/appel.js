/* Appel : onglet à part (matin / après-midi), motifs, retards, validation, historique mensuel modifiable.
   Le fichier du jour (suivi/AAAA-MM-JJ.json) porte appel = { matin: {absents, valide}, apm: {absents, valide} | null,
     motifs: {nom: {motif, note}}, retards: {matin: [], apm: []} }. « absents » du jour (utilisés par le tirage, les
     groupes, la cantine…) = la demi-journée en cours.
   Couche : fonctions (eleves/). Emploie coeur/ (dont rafraichirEntete, coeur/application.js : la barre de menus),
     calendrier/ et, dans eleves/, la cantine, le tirage et le panneau Élèves.
   Données : écrit les sections « appel » et « absents » du fichier du jour par ecrireJour ; l'historique du mois
     relit et corrige ces fichiers (code demandé s'il est défini).
   Accroches : appelDe est lu par journee/rendu.js et l'assistant ; après chaque absence : rafraichirEntete,
     Tirage.rendreTags, Cantine.rendre, rafraichirEleves, puis l'accroche « appel:ecrit » (les rituels redessinent
     l'onglet « présents » s'il est ouvert, rituels/problemes.js) ; un élève absent n'est plus « préparé » au tirage.
   Pourquoi ainsi : boucle écrite avec panneau-eleves.js, tirage.js et cantine.js : l'appel prévient les écrans
     voisins, et ceux-ci lisent les absents (elle fait partie de la grande boucle des écrans, dette connue ; demiCourante est dans eleves-et-appel.js, pour éviter une boucle entre les deux
     modules). */
import { Crochets } from "../coeur/crochets.js";
import { rafraichirEntete } from "../coeur/application.js";
import { $, el, esc } from "../coeur/page.js";
import { dateTexte, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { ajouterJours, Calendrier, dateDuTexte, JOURS_COURTS } from "../calendrier/calendrier.js";
import {
  badgeDuNiveau,
  coursDouble,
  demiCourante,
  duNiveau,
  ecrireJour,
  eleves,
  elevesEntre,
  inscription,
  inscritLe,
  inscritsAuj,
  jour,
  niveauDe,
  niveauxClasse,
  rentree,
} from "./eleves-et-appel.js";
import { Cantine } from "./cantine.js";
import { rafraichirEleves } from "./panneau-eleves.js";
import { Tirage } from "./tirage.js";

const MOTIFS = [
  "Non précisé",
  "Maladie",
  "Rendez-vous médical",
  "Raison familiale",
  "Absence prévenue",
  "Sans nouvelles",
  "Autre",
];
const DEMI = { matin: "Matin", apm: "Après-midi" };
/** L'appel d'un jour sous sa forme actuelle (matin, après-midi, motifs, retards), même pour un ancien fichier qui ne portait que « absents ».
 * @param {object} j le fichier du jour
 * @returns {object} */
function appelDe(j) {
  const appelJour = j?.appel ? structuredClone(j.appel) : appelDUnAncienFichier(j);
  appelJour.matin ||= { absents: [], valide: null };
  appelJour.motifs ||= {};
  appelJour.retards ||= {};
  appelJour.retards.matin ||= [];
  appelJour.retards.apm ||= [];
  return appelJour;
}
/* un ancien fichier du jour ne portait que la liste « absents » : elle vaut pour le matin, et pour l'après-midi
   s'il y a des absents */
function appelDUnAncienFichier(j) {
  const absents = j?.absents || [];
  return {
    matin: { absents: [...absents], valide: null },
    apm: absents.length ? { absents: [...absents], valide: null } : null,
  };
}
/* la demi-journée dont les absents sont « en cours » : celle d'en ce moment aujourd'hui, le matin d'un jour à venir,
   l'après-midi d'un jour passé */
function demiEnCoursLe(date) {
  const jourVise = texteDeLaDate(date),
    aujourdhui = texteDeLaDate(maintenant());
  if (jourVise === aujourdhui) return demiCourante();
  return jourVise > aujourdhui ? "matin" : "apm";
}
/** écrit l'appel d'un jour et recalcule la liste des absents « en cours » */
function ecrireAppel(date, appelJour) {
  const auj = texteDeLaDate(date) === texteDeLaDate(maintenant()),
    demi = demiEnCoursLe(date);
  ecrireJour(
    { appel: appelJour, absents: [...(demi === "apm" && appelJour.apm ? appelJour.apm : appelJour.matin).absents] },
    date
  );
  if (auj) {
    rafraichirEntete();
    Tirage.rendreTags?.();
    Cantine.rendre?.();
    rafraichirEleves();
    Crochets.annoncer("appel:ecrit");
  }
  if ($("#p-apHist")) Appel.rendreHist();
}
/** bascule absent / présent pour la demi-journée en cours (utilisé partout) */
function basculerAbsent(nom, demi = demiCourante()) {
  const date = maintenant(),
    j = structuredClone(jour()),
    appelJour = appelDe(j);
  if (demi === "apm" && !appelJour.apm) appelJour.apm = { absents: [...appelJour.matin.absents], valide: null };
  const x = appelJour[demi],
    i = x.absents.indexOf(nom);
  if (i >= 0) x.absents.splice(i, 1);
  else {
    x.absents.push(nom);
    appelJour.retards[demi] = appelJour.retards[demi].filter(eleve => eleve !== nom);
  }
  if (Tirage.prepare === nom) Tirage.retablir({ prepare: null });
  ecrireAppel(date, appelJour);
}
/* « 12,5 % » (un chiffre après la virgule) ; « — » quand rien n'était possible */
const apPct = (nombreAbsences, nombrePossibles) =>
  nombrePossibles
    ? ((100 * nombreAbsences) / nombrePossibles).toLocaleString("fr-FR", {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
      }) + " %"
    : "—";
/* « lun. 12 » : jour court d'une colonne de la grille */
const apJourCourt = date => `${JOURS_COURTS[(date.getDay() + 6) % 7]} ${date.getDate()}`;
/* « 8 h 05 » */
const apHeure = horodatage => {
  const h = new Date(horodatage);
  return `${h.getHours()} h ${String(h.getMinutes()).padStart(2, "0")}`;
};
/* les deux boutons Matin / Après-midi, celui d'en ce moment marqué « maintenant » */
const apBoutonsDemi = (demi, cour) =>
  Object.entries(DEMI)
    .map(
      ([cle, valeur]) =>
        `<button class="btn${demi === cle ? " on" : ""}" data-demi-journee="${cle}">${valeur}${cle === cour ? ' <span class="etiquetteEnCours">maintenant</span>' : ""}</button>`
    )
    .join("");
/* « du matin » ou « de l'après-midi » */
const apDeLaDemi = demi => (demi === "matin" ? "du matin" : "de l'après-midi");
/* l'appel validé (avec l'heure) ou le bouton pour le valider */
const apBoutonValider = (x, demi, vide) => {
  if (x.valide) return `<span class="cn-statut ok">✓ Appel ${apDeLaDemi(demi)} validé à ${apHeure(x.valide)}</span>`;
  const bloque = vide ? ' disabled title="Aucun élève dans la classe"' : "";
  return `<button class="btn actionPrincipale" id="appelValider"${bloque}>${svg("coche")} Valider l'appel ${apDeLaDemi(demi)}</button>`;
};
/* présents par niveau (cours double seulement) */
const apDecompteNiveaux = (ins, abs) =>
  coursDouble()
    ? `<span class="small">${niveauxClasse()
        .map(niveau => {
          const elevesDuNiveau = duNiveau(ins, niveau);
          return `${niveau} : ${elevesDuNiveau.length - elevesDuNiveau.filter(eleve => abs.includes(eleve)).length}/${elevesDuNiveau.length}`;
        })
        .join(" · ")}</span>`
    : "";
/* un bouton par élève inscrit : absent et en retard marqués */
const apTagsNoms = (ins, abs, ret) =>
  ins
    .map(
      eleve =>
        `<button class="tag${abs.includes(eleve) ? " absent" : ""}${ret.includes(eleve) ? " retard" : ""}" data-n="${esc(eleve)}">${esc(eleve)}${badgeDuNiveau(eleve)}</button>`
    )
    .join("");
/* la liste des motifs d'absence, celui de l'élève choisi */
const apOptionsMotif = choisi =>
  MOTIFS.map(motif => `<option ${choisi === motif ? "selected" : ""}>${esc(motif)}</option>`).join("");
/* un absent par ligne : motif à choisir, bouton « Arrivé·e » */
const apLignesAbsents = (abs, appelJour) =>
  abs
    .map(eleve => {
      const motifs = apOptionsMotif(appelJour.motifs[eleve]?.motif || "Non précisé"),
        horloge = svg("horloge", "iconeSvg iconeDansTexte");
      const arrive = `<button class="btn mini" data-ret="${esc(eleve)}" title="L'élève est arrivé après l'appel">${horloge}Arrivé·e</button>`;
      return `<div class="appelLigneEleve"><b>${esc(eleve)}</b><select data-motif-eleve="${esc(eleve)}">${motifs}</select>
            ${arrive}</div>`;
    })
    .join("");
/* les élèves arrivés en retard : présents, avec un bouton pour annuler le retard */
const apLignesRetards = ret => {
  if (!ret.length) return "";
  const lignes = ret.map(
    eleve =>
      `<div class="appelLigneEleve"><b>${esc(eleve)}</b><span class="small">présent·e, arrivé·e en retard</span><button class="btn mini" data-ann="${esc(eleve)}">Annuler</button></div>`
  );
  return `<h4>En retard (${ret.length})</h4>${lignes.join("")}`;
};
/* le titre de la colonne des absents : leur nombre, « Tout le monde est là ! » ou, sans élève, de quoi en ajouter */
const apTitreAbsents = (ins, abs) => {
  if (!ins.length) {
    const ajouter = `<button class="btn actionPrincipale" id="apEleves">${svg("eleves")}Ajouter les élèves</button>`;
    return `<h4>Aucun élève dans la classe</h4><p class="small">Ajoutez les prénoms pour faire l'appel.</p>${ajouter}`;
  }
  if (!abs.length) return `<h4>Tout le monde est là !</h4>`;
  return `<h4>Absent${abs.length > 1 ? "s" : ""} (${abs.length})</h4>`;
};
/* la barre de l'appel : demi-journées, validation, « Refaire l'appel », présents, prévoir une absence, historique */
const apBarre = ({ demi, cour, x, ins, abs, touche }) => {
  const bulle = "Tout le monde redevient présent pour cette demi-journée, appel à valider de nouveau";
  const refaire = touche
    ? `<button class="btn" id="appelRefaire" title="${bulle}">${svg("actualiser")} Refaire l'appel</button>`
    : "";
  const presents = ins.length ? `<b class="apCpt">${ins.length - abs.length} présents</b>` : "";
  const prevoir = `<button class="btn" id="apPrevoir">${svg("calendrier")}Prévoir une absence…</button>`;
  return `<div class="apBar" data-tour="appel.barre"><div class="groupeTroisBoutons">${apBoutonsDemi(demi, cour)}</div>
        ${apBoutonValider(x, demi, !ins.length)}
        ${refaire}
        <span style="flex:1"></span>${presents}${apDecompteNiveaux(ins, abs)}${prevoir}<button class="btn" id="apHist">Historique…</button></div>`;
};
/* la fenêtre « Prévoir une absence » : élève, dates, moment, motif, note */
function apHtmlPrevoir(noms, debut) {
  const aujourdhui = texteDeLaDate(maintenant()),
    choixEleve = noms.map(eleve => `<option>${esc(eleve)}</option>`).join(""),
    choixMotif = MOTIFS.map(
      motif => `<option${motif === "Absence prévenue" ? " selected" : ""}>${esc(motif)}</option>`
    ).join("");
  const ligneEleve = `<label>Élève <select id="appNom">${choixEleve}</select></label>`,
    champDebut = `<label>Du <input type="date" id="appDebut" min="${aujourdhui}" value="${debut}"></label>`,
    champFin = `<label>Au <input type="date" id="appFin" min="${aujourdhui}" value="${debut}"></label>`;
  const moments = `<option value="jour">Toute la journée</option><option value="matin">Matin</option><option value="apm">Après-midi</option>`,
    ligneMoment = `<label>Moment <select id="appDemi">${moments}</select></label>`,
    ligneMotif = `<label>Motif <select id="appMotif">${choixMotif}</select></label>`,
    ligneNote = `<label>Note <input type="text" id="appNote" placeholder="Facultatif"></label>`;
  const aide = `<p class="small">Seuls les jours de classe sont retenus. L’appel reste à vérifier et à valider le jour venu. Une absence prévue se corrige depuis la grille du mois.</p>`,
    boutons = `<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
  return `<h3>Prévoir une absence</h3>${ligneEleve}<div class="ligne">${champDebut}${champFin}</div>${ligneMoment}${ligneMotif}${ligneNote}${aide}<p id="appErreur" role="alert"></p>${boutons}`;
}
/* les demi-journées à compter pour un jour du registre : aucune s'il est à venir, les deux s'il est passé ;
   aujourd'hui, celles qui ont commencé (8 h 30, 13 h 45) */
function apDemisACompter(date, auj, minutesActuelles) {
  const jourVise = texteDeLaDate(date),
    aujourdhui = texteDeLaDate(auj);
  if (jourVise > aujourdhui) return [];
  if (jourVise < aujourdhui) return ["matin", "apm"];
  const matin = minutesActuelles >= 8 * 60 + 30 ? ["matin"] : [],
    apresMidi = minutesActuelles >= 13 * 60 + 45 ? ["apm"] : [];
  return [...matin, ...apresMidi];
}
/* l'appel d'une demi-journée d'un jour du registre ; un ancien fichier sans appel de l'après-midi reprend le matin */
function apAppelDeLaDemi(x, demiJournee) {
  if (demiJournee !== "apm") return x.appel.matin;
  if (x.appel.apm) return x.appel.apm;
  return x.j?.appel ? null : x.appel.matin;
}
/* « 3 arrivées », « 1 départ » : un nombre et son nom, au pluriel s'il le faut */
const apPluriel = (nombre, mot) => `${nombre} ${mot}${nombre > 1 ? "s" : ""}`;
/* une case de nombre des tableaux du registre (« marque » : une classe de plus) */
const apCellule = (valeur, marque = "") => `<td class="celluleNombreRegistre${marque}">${valeur}</td>`;
/* une case de compte qui s'efface à zéro (« · », grisée) ; « marque » s'il y a un compte (« sm » : sans motif) */
const apCompte = (nombre, marque = "") => apCellule(nombre || "·", nombre ? marque : " zero");
/* une ligne d'en-tête de tableau */
const apEntete = colonnes => `<tr>${colonnes.map(colonne => `<th>${colonne}</th>`).join("")}</tr>`;
/* les chiffres du mois en tête des statistiques : élèves, demi-journées, présences possibles, absences */
function apChiffresDuMois(bilan, jours) {
  const arrivees = bilan.arrivees ? ` · ${apPluriel(bilan.arrivees, "arrivée")}` : "",
    departs = bilan.departs ? ` · ${apPluriel(bilan.departs, "départ")}` : "",
    joursDeClasse = jours.filter(donneesJour => donneesJour.demis.length).length,
    sansAppel = bilan.sansAppel ? ` · ${bilan.sansAppel} sans appel` : "";
  const effectifs = `${bilan.debutMois} au début · ${bilan.finMois} en fin de mois${arrivees}${departs}`;
  const inscrits = `<span><b>${bilan.noms.length}</b>élèves inscrits au mois<small>${effectifs}</small></span>`,
    demis = `<span><b>${bilan.demis}</b>demi-journées de classe<small>${apPluriel(joursDeClasse, "jour")}${sansAppel}</small></span>`,
    possibles = `<span><b>${bilan.possibles}</b>présences possibles<small>en demi-journées</small></span>`;
  const motivees = `${apPluriel(bilan.mot, "motivée")} · ${bilan.sansMotif} sans motif`,
    absences = `<span class="rouge"><b>${bilan.abs}</b>demi-journées d'absence<small>${motivees}</small></span>`,
    absence = `<span class="rouge"><b>${apPct(bilan.abs, bilan.possibles)}</b>d'absence effective</span>`,
    presence = `<span class="vert"><b>${apPct(bilan.possibles - bilan.abs, bilan.possibles)}</b>de présence effective</span>`;
  return `<div class="appelStatistiquesChiffres">${inscrits}
          ${demis}
          ${possibles}
          ${absences}
          ${absence}
          ${presence}</div>`;
}
/* une ligne du tableau par niveau : les totaux des élèves de ce niveau */
function apLigneNiveau(bilan, niveau) {
  const nomsDuNiveau = bilan.noms.filter(eleve => niveauDe(eleve) === niveau),
    totaux = nomsDuNiveau.reduce(
      (cumul, eleve) => {
        const statsEleve = bilan.par[eleve] || {};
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
    apCellule(`<b>${totaux.absences}</b>`),
  ].join("");
  const taux =
    apCellule(apPct(totaux.absences, totaux.possibles)) +
    apCellule(apPct(totaux.possibles - totaux.absences, totaux.possibles));
  return `<tr><td><b>${niveau}</b></td>${apCellule(nomsDuNiveau.length)}${apCellule(totaux.possibles)}${absences}${taux}</tr>`;
}
/* le tableau par niveau des statistiques (cours double) */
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
  const lignes = niveauxClasse()
    .map(niveau => apLigneNiveau(bilan, niveau))
    .join("");
  return `<table class="tableauRegistre appelStatistiquesTableau"><thead>${entete}</thead><tbody>
          ${lignes}</tbody></table>`;
}
/* la période d'inscription d'un élève dans le mois : « tout le mois », « depuis le 12 », « jusqu'au 20 »… */
function apPeriodeInscrite(eleve, debut, fin) {
  const x = inscription(eleve),
    arrive = x.entree > debut;
  if (!arrive && !x.sortie) return "tout le mois";
  const depuis = arrive ? "depuis le " + dateDuTexte(x.entree).getDate() : "";
  if (!(x.sortie && x.sortie <= fin)) return depuis;
  return `${depuis}${arrive ? ", " : ""}jusqu'au ${dateDuTexte(x.sortie).getDate()}`;
}
/* une ligne d'élève des statistiques : inscription, présences possibles, absences, présence effective, retards */
function apLigneStatsEleve(bilan, eleve, debut, fin) {
  const statsEleve = bilan.par[eleve] || { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 },
    periode = apPeriodeInscrite(eleve, debut, fin),
    ancien = !eleves().includes(eleve);
  const presence = apCellule(apPct(statsEleve.possibles - statsEleve.abs, statsEleve.possibles)),
    absences = apCellule(`<b>${statsEleve.abs || "·"}</b>`);
  const debutDeLigne = `<tr class="${ancien ? "ancien" : ""}"><td><b>${esc(eleve)}</b>${badgeDuNiveau(eleve)}</td><td class="small">${periode}</td>`;
  return `${debutDeLigne}${apCellule(statsEleve.possibles)}${apCompte(statsEleve.mot)}
            ${apCompte(statsEleve.sansMotif, " sm")}${absences}${presence}${apCompte(statsEleve.ret)}</tr>`;
}
/* la ligne « Classe » des statistiques : les totaux du mois */
function apLigneStatsClasse(bilan) {
  const totaux = [
    bilan.possibles,
    bilan.mot,
    bilan.sansMotif,
    bilan.abs,
    apPct(bilan.possibles - bilan.abs, bilan.possibles),
    bilan.ret,
  ];
  return `<tr class="apsTot"><td><b>Classe</b></td><td></td>${totaux.map(total => apCellule(`<b>${total}</b>`)).join("")}</tr>`;
}
/* « ✓✓ », « ✓– »… : l'appel validé le matin et l'après-midi ; « — » si l'appel n'a pas été fait */
function apAppelValide(appelJour) {
  if (!appelJour) return "—";
  return `${appelJour.matin.valide ? "✓" : "–"}${appelJour.apm?.valide ? "✓" : "–"}`;
}
/* les choix d'une demi-journée dans la fenêtre de correction ; un jour à venir n'a pas de retard, et « absence prévue » */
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
/* une ligne de la fenêtre de correction : la demi-journée et ses boutons, celui qui est choisi allumé */
function apLigneCorrection(demiJournee, nomDeLaDemi, choisi, futur) {
  const boutons = apChoixDeCorrection(futur).map(
    ([valeur, nomDuChoix]) =>
      `<button class="btn${choisi === valeur ? " on" : ""}" data-demi-journee="${demiJournee}" data-valeur-choisie="${valeur}">${nomDuChoix}</button>`
  );
  return `<div class="ligne"><b style="width:7rem">${nomDeLaDemi}</b><div class="groupeTroisBoutons">${boutons.join("")}</div></div>`;
}
/* la légende des couleurs de la grille du mois */
const LEGENDE_GRILLE =
  `<span class="aphLeg"><i class="abs"></i> absent <i class="prevue"></i> prévu <i class="ret"></i> retard ` +
  `<i class="appelSansAppel"></i> pas d'appel <i class="appelNonInscrit"></i> non inscrit</span>`;
/* les phrases d'aide sous les statistiques et sous la grille du mois */
const AIDE_STATISTIQUES =
  "Tout est compté en demi-journées. Absence motivée : un motif est indiqué (maladie, rendez-vous, raison familiale, " +
  "absence prévenue, autre). Sans motif : « non précisé » ou « sans nouvelles ». Un retard n'est pas une absence. " +
  "Les demi-journées sans appel comptent comme présentes.";
const AIDE_GRILLE =
  "Chaque case : matin à gauche, après-midi à droite. Cliquez sur une case pour corriger le jour ou indiquer le " +
  "motif. Cases bleues : absences prévues, exclues des statistiques avant la date concernée.";
/** L'appel : écran à part, absences, motifs, retards, validation, historique du mois. `Appel.rendre` redessine l'écran, `Appel.renommerEleve` suit un changement de prénom. */
const Appel = {
  /** Un élève renommé (eleves/classe.js) : son nom change dans les absents du jour. @param {(l: string[]) => string[]} remplacer */
  renommerEleve(remplacer) {
    ecrireJour({ absents: remplacer(jour().absents) });
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  demi: null,
  /** Dessine l'onglet Appel : demi-journées, prénoms (absent, en retard), absents et motifs, validation. */
  rendre(zone) {
    this.conteneur = zone = zone || this.conteneur;
    if (!zone?.isConnected) return;
    const date = maintenant(),
      j = jour(),
      appelJour = appelDe(j),
      cour = demiCourante(),
      demi = this.demi || cour;
    const ecole = Calendrier.estEcole(date),
      propose = demi === "apm" && !appelJour.apm,
      x = propose ? { absents: appelJour.matin.absents, valide: null } : appelJour[demi];
    const ins = inscritsAuj(),
      abs = x.absents.filter(eleve => ins.includes(eleve)),
      ret = appelJour.retards[demi].filter(eleve => ins.includes(eleve));
    const touche = !propose && (x.valide || x.absents.length || appelJour.retards[demi].length);
    const horsClasse = ecole
        ? ""
        : `<p class="small">Pas de classe aujourd'hui d'après le calendrier : l'appel reste possible.</p>`,
      proposition = propose
        ? `<p class="apProp">Proposition : les absents du matin. Vérifiez qui est revenu, puis validez.</p>`
        : "";
    zone.innerHTML = `<div class="appelOnglet">
      ${apBarre({ demi, cour, x, ins, abs, touche })}
      ${horsClasse}
      ${proposition}
      <div class="appelColonnes">
        <div class="tags apNoms" id="apNoms">${apTagsNoms(ins, abs, ret)}</div>
        <div class="apAbs" data-tour="appel.retards">
          ${apTitreAbsents(ins, abs)}
          ${apLignesAbsents(abs, appelJour)}
          ${apLignesRetards(ret)}
        </div></div>
</div>`;
    this.brancher(zone, { date: date, demi, cour, ins, abs, ret });
    const ajout = zone.querySelector("#apEleves");
    if (ajout) ajout.onclick = () => Crochets.annoncer("classe:ouvrir");
  },
  /* gestes de l'onglet : demi-journée, prénoms, motif, retard, validation, refaire l'appel, historique, prévoir une absence */
  brancher(zone, { date: date, demi, cour, ins, abs, ret }) {
    /** Applique une modification à l'appel du jour, l'enregistre et redessine l'onglet. */
    const maj_ = modification => {
      const fichierJour = structuredClone(jour()),
        appelCopie = appelDe(fichierJour);
      if (demi === "apm" && !appelCopie.apm) appelCopie.apm = { absents: [...appelCopie.matin.absents], valide: null };
      modification(appelCopie);
      ecrireAppel(date, appelCopie);
      this.rendre();
    };
    zone.querySelectorAll("[data-demi-journee]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.demi = bouton.dataset.demiJournee === cour ? null : bouton.dataset.demiJournee;
          this.rendre();
        })
    );
    zone.querySelectorAll("#apNoms [data-n]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const n = bouton.dataset.n;
          if (ret.includes(n))
            return maj_(appelCopie => (appelCopie.retards[demi] = appelCopie.retards[demi].filter(x => x !== n)));
          basculerAbsent(n, demi);
          this.rendre();
        })
    );
    zone.querySelectorAll("[data-motif-eleve]").forEach(
      menu =>
        (menu.onchange = () =>
          maj_(
            appelCopie =>
              (appelCopie.motifs[menu.dataset.motifEleve] = {
                ...(appelCopie.motifs[menu.dataset.motifEleve] || {}),
                motif: menu.value,
              })
          ))
    );
    zone.querySelectorAll("[data-ret]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj_(appelCopie => {
            const n = bouton.dataset.ret;
            appelCopie[demi].absents = appelCopie[demi].absents.filter(eleve => eleve !== n);
            if (!appelCopie.retards[demi].includes(n)) appelCopie.retards[demi].push(n);
          }))
    );
    zone
      .querySelectorAll("[data-ann]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            maj_(
              appelCopie => (appelCopie.retards[demi] = appelCopie.retards[demi].filter(x => x !== bouton.dataset.ann))
            ))
      );
    $("#appelValider", zone)?.addEventListener("click", () => {
      maj_(appelCopie => (appelCopie[demi].valide = maintenant().toISOString()));
      toast(`Appel ${demi === "matin" ? "du matin" : "de l'après-midi"} validé : ${ins.length - abs.length} présents.`);
    });
    $("#appelRefaire", zone)?.addEventListener("click", async () => {
      if (
        !(await Dialogue.confirmer(
          `Refaire l'appel ${demi === "matin" ? "du matin" : "de l'après-midi"} ? Tout le monde redevient présent et l'appel sera à valider de nouveau.`,
          { ok: "Refaire l'appel" }
        ))
      )
        return;
      maj_(appelCopie => {
        const autre = demi === "matin" ? appelCopie.apm : appelCopie.matin;
        appelCopie[demi] = { absents: [], valide: null };
        appelCopie.retards[demi] = [];
        for (const n of Object.keys(appelCopie.motifs)) if (!autre?.absents.includes(n)) delete appelCopie.motifs[n];
      });
      toast("Appel remis à zéro : cliquez sur les absents puis validez.");
    });
    $("#apHist", zone).onclick = () => this.historique();
    $("#apPrevoir", zone).onclick = () => this.prevoir();
  },
  /* Absence annoncée : mêmes fichiers quotidiens, aucune validation anticipée de l’appel. */
  async prevoir() {
    if (!(await Code.exiger("Prévoir une absence"))) return;
    const debut = texteDeLaDate(ajouterJours(maintenant(), 1)),
      noms = eleves();
    if (!noms.length) return toast("Ajoutez d’abord les élèves dans les réglages.");
    const absence = await Dialogue.ouvrir(apHtmlPrevoir(noms, debut), (dialogue, fermer) => {
      dialogue.classList.add("apPrevoir");
      dialogue.dataset.tour = "appel.prevoir";
      $("#appDebut", dialogue).onchange = () => {
        if ($("#appFin", dialogue).value < $("#appDebut", dialogue).value)
          $("#appFin", dialogue).value = $("#appDebut", dialogue).value;
      };
      $("[data-annuler]", dialogue).onclick = () => fermer(null);
      $("[data-ok]", dialogue).onclick = () => {
        const nom = $("#appNom", dialogue).value,
          debut = $("#appDebut", dialogue).value,
          fin = $("#appFin", dialogue).value,
          dates = [];
        if (
          !debut ||
          !fin ||
          debut < texteDeLaDate(maintenant()) ||
          fin < debut ||
          fin > texteDeLaDate(ajouterJours(dateDuTexte(debut), 366))
        ) {
          $("#appErreur", dialogue).textContent =
            "Choisissez des dates à partir d’aujourd’hui, dans l’ordre, sur un an au maximum.";
          return;
        }
        for (let j = dateDuTexte(debut); texteDeLaDate(j) <= fin; j = ajouterJours(j, 1))
          if (Calendrier.estEcole(j) && inscritLe(nom, texteDeLaDate(j))) dates.push(texteDeLaDate(j));
        if (!dates.length) {
          $("#appErreur", dialogue).textContent = "Aucun jour de classe avec cet élève inscrit dans cette période.";
          return;
        }
        fermer({
          nom,
          dates,
          demi: $("#appDemi", dialogue).value,
          motif: $("#appMotif", dialogue).value,
          note: $("#appNote", dialogue).value.trim(),
        });
      };
    });
    if (!absence) return;
    for (const k of absence.dates) {
      const j = structuredClone((await Store.lireCle("jour:" + k)) || { date: k, absents: [] }),
        appelJour = appelDe(j);
      /* Figer séparément l’après-midi avant de modifier le matin : une absence du matin seul ne déborde pas. */
      appelJour.apm ||= { absents: [...appelJour.matin.absents], valide: null };
      for (const demiJournee of absence.demi === "jour" ? ["matin", "apm"] : [absence.demi]) {
        if (!appelJour[demiJournee].absents.includes(absence.nom)) appelJour[demiJournee].absents.push(absence.nom);
        appelJour[demiJournee].valide = null;
        appelJour.retards[demiJournee] = appelJour.retards[demiJournee].filter(eleve => eleve !== absence.nom);
      }
      appelJour.motifs[absence.nom] = {
        ...(appelJour.motifs[absence.nom] || {}),
        motif: absence.motif,
        ...(absence.note ? { note: absence.note } : {}),
      };
      ecrireAppel(dateDuTexte(k), appelJour);
    }
    this.mois = dateDuTexte(absence.dates[0]);
    this.rendre();
    toast(`Absence prévue enregistrée : ${absence.dates.length} jour${absence.dates.length > 1 ? "s" : ""}.`);
  },
  /* ---------- historique mensuel ---------- */
  mois: null,
  /** Ouvre la fenêtre de l'historique mensuel de l'appel. */
  historique() {
    Panneaux.basculer(
      "apHist",
      { titre: "Historique de l'appel", icone: "eleves", largeur: 90, h: 50, agrandir: true },
      conteneur => {
        this.conteneurHistorique = conteneur;
        this.rendreHist();
      }
    );
  },
  vueH: "grille",
  /* une absence est « motivée » si un motif réel est indiqué */
  motivee: motif => !!motif && motif !== "Non précisé" && motif !== "Sans nouvelles",
  /** Charge les jours de classe du mois (fichier du jour, appel, demi-journées à compter) ; avec « futur », jusqu'à
   *  la fin du mois. */
  async charger(y, mois, futur = false) {
    const auj = maintenant(),
      hmA = auj.getHours() * 60 + auj.getMinutes(),
      jours = [];
    for (
      let date = new Date(y, mois, 1);
      date.getMonth() === mois && (futur || texteDeLaDate(date) <= texteDeLaDate(auj));
      date = ajouterJours(date, 1)
    ) {
      if (!Calendrier.estEcole(date)) continue;
      const j = await Store.lireCle("jour:" + texteDeLaDate(date));
      const prevu = texteDeLaDate(date) > texteDeLaDate(auj),
        demis = apDemisACompter(date, auj, hmA);
      jours.push({
        date: date,
        j,
        prevu,
        appel: j ? appelDe(j) : null,
        fait: !!(j?.appel || j?.absents?.length),
        demis,
      });
    }
    return jours;
  },
  /** L'état d'un élève pour une demi-journée : « abs », « prevue », « ret », « ok », ou « » si l'appel n'a pas été
   *  fait. */
  etat(x, n, demiJournee) {
    if (!x.appel) return "";
    const demiAppel = apAppelDeLaDemi(x, demiJournee);
    if (!demiAppel) return "";
    if (demiAppel.absents.includes(n)) return x.prevu ? "prevue" : "abs";
    if (x.prevu) return "";
    return x.appel.retards[demiJournee].includes(n) ? "ret" : "ok";
  },
  /* statistiques du registre d'appel (en demi-journées) */
  stats(jours, debut, fin) {
    // les élèves de la période, avec un total par élève (par) et des totaux pour la classe
    const noms = elevesEntre(debut, fin),
      par = {};
    let possibles = 0,
      abs = 0,
      mot = 0,
      sm = 0,
      ret = 0,
      sansAppel = 0;
    // les demi-journées de classe déjà commencées ; celles dont l'appel n'est pas fait sont comptées à part (sansAppel)
    for (const x of jours)
      for (const demiJournee of x.demis) {
        if (!x.fait || (demiJournee === "apm" && !x.appel.apm && x.j?.appel)) sansAppel++;
        for (const n of noms) {
          // un élève n'est compté que les jours où il est inscrit (entrée ou sortie en cours de période)
          if (!inscritLe(n, texteDeLaDate(x.date))) continue;
          const statsEleve = (par[n] ||= { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 });
          statsEleve.possibles++;
          possibles++;
          const e = this.etat(x, n, demiJournee);
          // une absence est motivée ou non d'après son motif (sm : sans motif)
          if (e === "abs") {
            statsEleve.abs++;
            abs++;
            if (this.motivee(x.appel.motifs[n]?.motif)) {
              statsEleve.mot++;
              mot++;
            } else {
              statsEleve.sansMotif++;
              sm++;
            }
          }
          if (e === "ret") {
            statsEleve.ret++;
            ret++;
          }
        }
      }
    // les effectifs au début et à la fin de la période
    const inscritsAu = k => noms.filter(eleve => inscritLe(eleve, k)).length;
    return {
      noms,
      par,
      possibles,
      abs,
      mot,
      sansMotif: sm,
      ret,
      sansAppel,
      demis: jours.reduce((somme, donneesJour) => somme + donneesJour.demis.length, 0),
      debutMois: inscritsAu(debut),
      finMois: inscritsAu(jours.length ? texteDeLaDate(jours.at(-1).date) : fin),
      // les arrivées ne comptent pas l'entrée de la rentrée elle-même
      arrivees: noms.filter(
        eleve =>
          inscription(eleve).entree >= debut &&
          inscription(eleve).entree <= fin &&
          inscription(eleve).entree > rentree()
      ).length,
      departs: noms.filter(
        eleve => inscription(eleve).sortie && inscription(eleve).sortie >= debut && inscription(eleve).sortie <= fin
      ).length,
    };
  },
  /** Dessine l'historique du mois (grille ou statistiques) ; un rendu plus récent annule celui qui attend le
   *  chargement. */
  async rendreHist() {
    const conteneur = this.conteneurHistorique;
    if (!conteneur?.isConnected) return;
    const auj = maintenant(),
      rendu = (this._renduHist = (this._renduHist || 0) + 1);
    if (!this.mois) this.mois = new Date(auj.getFullYear(), auj.getMonth(), 1);
    const y = this.mois.getFullYear(),
      mois = this.mois.getMonth(),
      debut = texteDeLaDate(new Date(y, mois, 1)),
      fin = texteDeLaDate(new Date(y, mois + 1, 0));
    const nav = `<div class="enTeteNavigation"><button class="btn" data-m="-1">‹</button><b>${majuscule(MOIS[mois])} ${y}</b><button class="btn" data-m="1">›</button>
      <div class="groupeTroisBoutons">${this.boutonVueHist("grille", "Grille du mois")}${this.boutonVueHist("stats", "Statistiques du mois")}</div>`;
    conteneur.innerHTML = nav + `<span class="small">Chargement…</span></div>`;
    const jours = await this.charger(y, mois, this.vueH === "grille");
    if (!conteneur.isConnected || rendu !== this._renduHist) return;
    const bilan = this.stats(jours, debut, fin);
    const corps =
      this.vueH === "stats" ? this.corpsStats(bilan, jours, debut, fin, auj) : this.corpsGrille(bilan, jours, auj);
    const legendeHtml = this.vueH === "grille" ? LEGENDE_GRILLE : "";
    conteneur.innerHTML = `<div class="appelHistoriqueContenu">${nav}<span style="flex:1"></span>
        ${legendeHtml}
        <button class="btn" id="aphCsv">Télécharger (.csv)</button></div>${corps}</div>`;
    this.brancherHist(conteneur, y, mois, bilan, jours);
  },
  /* le bouton d'une vue de l'historique (grille ou statistiques), allumé si c'est la vue affichée */
  boutonVueHist(vue, nomDuBouton) {
    return `<button class="btn${this.vueH === vue ? " on" : ""}" data-vue-historique="${vue}">${nomDuBouton}</button>`;
  },
  /* statistiques du mois : indicateurs, tableau par niveau (cours double) et tableau par élève */
  corpsStats(bilan, jours, debut, fin, auj) {
    const entete = apEntete([
      "Élève",
      "Inscrit·e",
      "Présences possibles",
      "Absences motivées",
      "Absences sans motif",
      "Total absences",
      "Présence effective",
      "Retards",
    ]);
    const lignes = bilan.noms.map(eleve => apLigneStatsEleve(bilan, eleve, debut, fin)).join(""),
      moisEnCours = texteDeLaDate(auj) <= fin ? " Mois en cours : compté jusqu'à aujourd'hui." : "";
    return `<div class="appelStatistiques">
        ${apChiffresDuMois(bilan, jours)}
        ${coursDouble() ? apTableauNiveaux(bilan) : ""}
        <table class="tableauRegistre appelStatistiquesTableau"><thead>${entete}</thead><tbody>
        ${lignes}
        ${apLigneStatsClasse(bilan)}
        </tbody></table>
        <p class="small">${AIDE_STATISTIQUES}${moisEnCours}</p></div>`;
  },
  /* grille du mois : une case par élève et par jour (matin à gauche, après-midi à droite) */
  corpsGrille(bilan, jours, auj) {
    const joursHtml = jours
      .map(donneesJour => {
        const classe = texteDeLaDate(donneesJour.date) === texteDeLaDate(auj) ? "auj" : "";
        return `<th class="${classe}">${apJourCourt(donneesJour.date)}</th>`;
      })
      .join("");
    const comptes = `<th title="Demi-journées d'absence motivées">Mot.</th><th title="Demi-journées d'absence sans motif">S.m.</th><th title="Retards">Ret.</th>`;
    const lignes = bilan.noms.map(eleve => this.ligneGrille(eleve, bilan, jours)).join(""),
      validees = jours.map(donneesJour => `<td class="small">${apAppelValide(donneesJour.appel)}</td>`).join("");
    return `<div class="appelHistoriqueDefilement"><table class="appelHistoriqueTableau"><thead><tr><th>Élève</th>${joursHtml}${comptes}</tr></thead><tbody>
        ${lignes}
        <tr class="appelHistoriqueLigneValidee"><td class="small">Appel validé</td>${validees}<td></td><td></td><td></td></tr>
        </tbody></table></div>
      <p class="small">${AIDE_GRILLE}</p>`;
  },
  /* une ligne de la grille du mois : l'élève, une case par jour, puis ses absences et retards du mois */
  ligneGrille(eleve, bilan, jours) {
    const statsEleve = bilan.par[eleve] || {};
    const cases = jours.map(donneesJour => this.caseGrille(donneesJour, eleve)).join(""),
      comptes = `${apCompte(statsEleve.mot)}${apCompte(statsEleve.sansMotif, " sm")}${apCompte(statsEleve.ret)}`;
    return `<tr class="${eleves().includes(eleve) ? "" : "ancien"}"><td><b>${esc(eleve)}</b></td>${cases}
          ${comptes}</tr>`;
  },
  /* la case d'un élève pour un jour : matin à gauche, après-midi à droite ; un clic ouvre sa correction */
  caseGrille(donneesJour, eleve) {
    const k = texteDeLaDate(donneesJour.date);
    if (!inscritLe(eleve, k)) {
      const vide = `<i class="appelNonInscrit"></i><i class="appelNonInscrit"></i>`;
      return `<td><span class="appelHistoriqueCase appelNonInscrit" title="Pas encore (ou plus) inscrit·e">${vide}</span></td>`;
    }
    const motifJour = donneesJour.appel?.motifs[eleve]?.motif,
      infobulle = `${esc(eleve)} · ${majuscule(dateTexte(donneesJour.date))}${motifJour ? " · " + motifJour : ""}`;
    // une demi-journée sans appel fait reste grise
    const demis = ["matin", "apm"]
      .map(demiJournee => {
        const etat = (donneesJour.fait && this.etat(donneesJour, eleve, demiJournee)) || "appelSansAppel";
        return `<i class="${etat}"></i>`;
      })
      .join("");
    return `<td><button class="appelHistoriqueCase" data-d="${k}" data-n="${esc(eleve)}" title="${infobulle}">${demis}</button></td>`;
  },
  /* gestes de l'historique : mois précédent ou suivant, grille ou statistiques, correction d'une case, export .csv */
  brancherHist(conteneur, y, mois, bilan, jours) {
    conteneur.querySelectorAll("[data-m]").forEach(
      element =>
        (element.onclick = () => {
          this.mois = new Date(y, mois + +element.dataset.m, 1);
          this.rendreHist();
        })
    );
    conteneur.querySelectorAll("[data-vue-historique]").forEach(
      element =>
        (element.onclick = () => {
          this.vueH = element.dataset.vueHistorique;
          this.rendreHist();
        })
    );
    conteneur
      .querySelectorAll("button.appelHistoriqueCase")
      .forEach(element => (element.onclick = () => this.editer(element.dataset.d, element.dataset.n)));
    $("#aphCsv", conteneur).onclick = () => this.exporterCsv(y, mois, bilan, jours);
  },
  /* télécharge le mois affiché en .csv (statistiques ou grille, selon la vue) */
  exporterCsv(y, mois, bilan, jours) {
    const moisTexte = String(mois + 1).padStart(2, "0"),
      lignes = this.vueH === "stats" ? this.lignesCsvStats(bilan) : this.lignesCsvGrille(bilan, jours);
    const lien = el("a", {
      href: URL.createObjectURL(new Blob(["﻿" + lignes.join("\n")], { type: "text/csv" })),
      download: `appel-${this.vueH === "stats" ? "statistiques-" : ""}${y}-${moisTexte}.csv`,
    });
    lien.click();
  },
  /* lignes du .csv des statistiques : un élève par ligne, puis la classe et les totaux du mois */
  lignesCsvStats(bilan) {
    return [
      [
        "Élève",
        "Niveau",
        "Entrée",
        "Sortie",
        "Présences possibles",
        "Absences motivées",
        "Absences sans motif",
        "Total absences",
        "Présence effective",
        "Retards",
      ].join(";"),
      ...bilan.noms.map(eleve => {
        const statsEleve = bilan.par[eleve] || { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 },
          x = inscription(eleve);
        return [
          eleve,
          niveauDe(eleve),
          x.entree,
          x.sortie || "",
          statsEleve.possibles,
          statsEleve.mot,
          statsEleve.sansMotif,
          statsEleve.abs,
          apPct(statsEleve.possibles - statsEleve.abs, statsEleve.possibles),
          statsEleve.ret,
        ].join(";");
      }),
      [
        "Classe",
        "",
        "",
        "",
        bilan.possibles,
        bilan.mot,
        bilan.sansMotif,
        bilan.abs,
        apPct(bilan.possibles - bilan.abs, bilan.possibles),
        bilan.ret,
      ].join(";"),
      "",
      `Élèves inscrits au mois;${bilan.noms.length}`,
      `Demi-journées de classe;${bilan.demis}`,
      `Présences possibles;${bilan.possibles}`,
      `Absences (demi-journées);${bilan.abs}`,
      `Absence effective;${apPct(bilan.abs, bilan.possibles)}`,
      `Présence effective;${apPct(bilan.possibles - bilan.abs, bilan.possibles)}`,
    ];
  },
  /* lignes du .csv de la grille : un élève par ligne, matin et après-midi de chaque jour */
  lignesCsvGrille(bilan, jours) {
    /** La case d'un élève pour un jour et une demi-journée dans le .csv de la grille : « Absent », « Retard »… */
    const valeur = (x, n, demiJournee) => {
      if (!inscritLe(n, texteDeLaDate(x.date))) return "non inscrit";
      const e = this.etat(x, n, demiJournee);
      if (e === "ret") return "Retard";
      if (e !== "abs" && e !== "prevue") return "";
      const motifDuJour = x.appel.motifs[n]?.motif,
        precision = motifDuJour && motifDuJour !== "Non précisé" ? ` (${motifDuJour})` : "";
      return (e === "prevue" ? "Absence prévue" : "Absent") + precision;
    };
    const lignes = [
      [
        "Élève",
        ...jours.flatMap(donneesJour => [
          `${texteDeLaDate(donneesJour.date)} matin`,
          `${texteDeLaDate(donneesJour.date)} après-midi`,
        ]),
        "Absences motivées",
        "Absences sans motif",
        "Retards",
      ].join(";"),
    ];
    bilan.noms.forEach(eleve => {
      const statsEleve = bilan.par[eleve] || {};
      lignes.push(
        [
          eleve,
          ...jours.flatMap(donneesJour => [valeur(donneesJour, eleve, "matin"), valeur(donneesJour, eleve, "apm")]),
          statsEleve.mot || 0,
          statsEleve.sansMotif || 0,
          statsEleve.ret || 0,
        ].join(";")
      );
    });
    return lignes;
  },
  /* corriger un élève pour un jour donné */
  async editer(k, nom) {
    if (!(await Code.exiger("Corriger l'historique de l'appel"))) return;
    const date = dateDuTexte(k),
      j = structuredClone((await Store.lireCle("jour:" + k)) || { date: k, absents: [] }),
      appelJour = appelDe(j);
    if (!appelJour.apm && texteDeLaDate(date) !== texteDeLaDate(maintenant()))
      appelJour.apm = { absents: [...appelJour.matin.absents], valide: null };
    // ce qui est choisi au départ pour une demi-journée : absent, en retard ou présent
    const valeur = demiJournee => {
      const demiAppel = demiJournee === "apm" ? appelJour.apm : appelJour.matin;
      if (demiAppel?.absents.includes(nom)) return "abs";
      return appelJour.retards[demiJournee].includes(nom) ? "ret" : "ok";
    };
    Panneaux.fermer("apEd");
    Panneaux.ouvrir(
      "apEd",
      { titre: `${nom} · ${majuscule(dateTexte(date))}`, icone: "eleves", largeur: 46, h: 30 },
      conteneur => {
        const choix = { matin: valeur("matin"), apm: valeur("apm") },
          futur = k > texteDeLaDate(maintenant());
        let motif = appelJour.motifs[nom]?.motif || "Non précisé",
          note = appelJour.motifs[nom]?.note || "";
        /** Dessine la fenêtre de correction d'un élève : présent, absent ou en retard, matin et après-midi, motif et
         *  note. */
        const rendre = () => {
          // une ligne par demi-journée (présent, absent, en retard), puis le motif et la note ; pour un jour à venir, il n'y a pas de retard et les mots deviennent « absence prévue »
          const lignes = Object.entries(DEMI)
            .map(([demiJournee, nomDeLaDemi]) => apLigneCorrection(demiJournee, nomDeLaDemi, choix[demiJournee], futur))
            .join("");
          conteneur.innerHTML = `<div class="appelEditionJour">${lignes}
          <div class="ligne"><b style="width:7rem">Motif</b><select id="appelEditionMotif">${apOptionsMotif(motif)}</select></div>
          <div class="ligne"><b style="width:7rem">Note</b><input type="text" id="apeNote" value="${esc(note)}" placeholder="Ex. : certificat médical reçu" style="flex:1"></div>
          <div class="boutonsDialogue"><button class="btn" id="apeAnn">Annuler</button><button class="btn actionPrincipale" id="appelEditionEnregistrer">Enregistrer</button></div></div>`;
          // un clic change le choix, mais garde d'abord le motif et la note déjà tapés : la fenêtre est redessinée
          conteneur.querySelectorAll("[data-demi-journee]").forEach(
            element =>
              (element.onclick = () => {
                motif = $("#appelEditionMotif", conteneur).value;
                note = $("#apeNote", conteneur).value;
                choix[element.dataset.demiJournee] = element.dataset.valeurChoisie;
                rendre();
              })
          );
          $("#apeAnn", conteneur).onclick = () => Panneaux.fermer("apEd");
          // Enregistrer : l'élève est retiré des listes d'absents et de retards, puis remis selon ce qui est choisi
          $("#appelEditionEnregistrer", conteneur).onclick = () => {
            for (const demiJournee of ["matin", "apm"]) {
              // pas d'appel de l'après-midi enregistré : on en crée un (copie de celui du matin) seulement si le choix de l'après-midi change
              if (demiJournee === "apm" && !appelJour.apm) {
                if (choix.apm === valeur("apm")) continue;
                appelJour.apm = { absents: [...appelJour.matin.absents], valide: null };
              }
              const demiAppel = appelJour[demiJournee];
              if (futur) demiAppel.valide = null;
              demiAppel.absents = demiAppel.absents.filter(eleve => eleve !== nom);
              appelJour.retards[demiJournee] = appelJour.retards[demiJournee].filter(eleve => eleve !== nom);
              if (choix[demiJournee] === "abs") demiAppel.absents.push(nom);
              if (choix[demiJournee] === "ret") appelJour.retards[demiJournee].push(nom);
            }
            // le motif et la note ne sont gardés que s'ils disent quelque chose : « Non précisé » sans note efface la ligne
            const motifSaisi = $("#appelEditionMotif", conteneur).value,
              noteSaisie = $("#apeNote", conteneur).value.trim();
            if (motifSaisi !== "Non précisé" || noteSaisie)
              appelJour.motifs[nom] = { motif: motifSaisi, ...(noteSaisie ? { note: noteSaisie } : {}) };
            else delete appelJour.motifs[nom];
            // on écrit le jour, on ferme la fenêtre et on redessine l'historique
            ecrireAppel(date, appelJour);
            Panneaux.fermer("apEd");
            toast(futur ? "Absence prévue corrigée." : "Appel corrigé.");
            this.rendreHist();
          };
        };
        rendre();
      }
    );
  },
};

export { appelDe, ecrireAppel, basculerAbsent, Appel };
