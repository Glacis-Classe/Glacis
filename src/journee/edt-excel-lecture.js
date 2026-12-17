/* L'emploi du temps et Excel, petites règles de LECTURE et d'APERÇU d'un classeur : pourquoi une ligne est écartée,
   l'icône et la couleur gardées, une colonne « Active », un champ tel que l'aperçu l'affiche, le signe d'une matière,
   l'emploi du temps à écrire et « l'import ne change rien ».
   Couche : fonctions (journee/). Emploie le socle (temps, icônes) et les niveaux des élèves (eleves-et-appel.js) ;
     employé par edt-excel.js (EdtXlsx), qui lit le classeur et montre l'aperçu.
   Données : aucune ; des fonctions pures, vérifiées seules par tests/logique/edt-excel-lecture.test.js.
   Accroches : aucune.
   Pourquoi ainsi : à part, ces règles se vérifient sans ouvrir de classeur, et edt-excel.js garde sa taille. */

import { ICONES } from "../coeur/icones.js";
import { heureTexte, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";

/** Une ligne d'une feuille de l'emploi du temps : on y lit une colonne par son nom (« debut », « du », « active »…).
 *  @typedef {{get: (colonne: string) => *}} LigneDeTableau */
/** Une matière de l'emploi du temps, telle que l'aperçu de l'import la montre.
 *  @typedef {{nom?: string, icone?: string, couleur?: string, retire?: boolean, nouveau?: boolean}} MatiereImportee */

/** Pourquoi une ligne est inutilisable : sans nom, heure illisible, fin qui n'est pas après le début (null : elle va).
 *  @param {LigneDeTableau} ligneTableau @param {?string} debut @param {?string} fin @param {string} titre */
function defautDeLaLigne(ligneTableau, debut, fin, titre) {
  if (!titre) return "nom de l'activité manquant";
  if (!debut || !fin) return `heure illisible (« ${!debut ? ligneTableau.get("debut") : ligneTableau.get("fin")} »)`;
  if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut))
    return `la fin (${fin}) n'est pas après le début (${debut})`;
  return null;
}

/** L'icône : celle du tableau si Glacis la connaît, sinon celle du type ou celle devinée d'après le titre.
 *  @param {string} iconeTexte @param {{type: string, icone: string}} typeDevine @param {string} type
 *  @param {{types: Object<string, MatiereImportee>}} rapport */
function iconeDuCreneau(iconeTexte, typeDevine, type, rapport) {
  if (ICONES[iconeTexte]) return iconeTexte;
  if (typeDevine.type === type) return typeDevine.icone;
  return rapport.types[type]?.icone || typeDevine.icone;
}

/** Colonne « Active » à non, n, 0 ou false : la ligne de « Variantes » est ignorée. @param {LigneDeTableau} ligneTableau */
function ligneInactive(ligneTableau) {
  const active = texteDeRecherche(ligneTableau.get("active"));
  if (active === "non" || active === "n" || active === "0" || active === "false") return true;
  return ligneTableau.get("active") === false;
}

/** Pourquoi une ligne de « Variantes » est écartée : date « Du » illisible, « Au » avant « Du », jour illisible (null :
 *  elle va). @param {LigneDeTableau} ligneTableau @param {?string} debutPeriode @param {string} finPeriode @param {*} jour */
function defautDeLaVariante(ligneTableau, debutPeriode, finPeriode, jour) {
  if (!debutPeriode) return `date « Du » illisible (« ${ligneTableau.get("du")} »)`;
  if (finPeriode < debutPeriode) return "la date « Au » est avant la date « Du »";
  if (!jour) return `jour illisible (« ${ligneTableau.get("jour")} »)`;
  return null;
}

/** Un texte de plus de 48 caractères est coupé (« … ») pour tenir dans une ligne de l'aperçu. @param {*} texte */
function texteRaccourciPourLApercu(texte) {
  texte = String(texte);
  return texte.length > 48 ? texte.slice(0, 46).trim() + "…" : texte;
}

/** Un champ d'un créneau tel que l'aperçu l'affiche : heure, nom de la matière, « … » pour les autres niveaux, texte
 *  entre guillemets. @param {Object<string, *>} activite @param {string} k le champ @param {Object<string, MatiereImportee>} types */
function valeurDuChamp(activite, k, types) {
  if (k === "debut" || k === "fin") return heureTexte(minutesDepuisMinuit(activite[k]));
  if (k === "type") return types[activite.type]?.nom || activite.type || "—";
  if (k === "variantesParNiveau") return "…";
  return activite[k] ? `« ${texteRaccourciPourLApercu(activite[k])} »` : "vide";
}

/** Une matière de l'aperçu : retirée (re), nouvelle (aj) ou modifiée (mo). @param {MatiereImportee} type */
function classeDuType(type) {
  if (type.retire) return "re";
  return type.nouveau ? "aj" : "mo";
}

/** Le signe d'une matière de l'aperçu : − retirée, + nouvelle, ~ modifiée. @param {MatiereImportee} type */
function signeDuType(type) {
  if (type.retire) return "−";
  return type.nouveau ? "+" : "~";
}

/** « Avec l'enseignant » : tous, ou un niveau. @param {string} avec */
function avecLEnseignant(avec) {
  if (/deux|tous|ensemble/.test(avec)) return "tous";
  return NIVEAUX.find(niveau => texteDeRecherche(niveau) === avec) || avec.toUpperCase();
}

/** La couleur d'un type : celle de la feuille, sinon celle qu'il avait déjà (rien s'il n'en a pas).
 *  @param {?string} couleurHex @param {?MatiereImportee} [ancien] */
function couleurGardee(couleurHex, ancien) {
  if (couleurHex) return { couleur: couleurHex };
  return ancien?.couleur ? { couleur: ancien.couleur } : {};
}

/** L'emploi du temps à écrire : celui du fichier ; une grille ne décrit que la semaine type (périodes particulières et
 *  matières de Glacis gardées) ; les réglages propres à Glacis sont gardés.
 *  @param {Object<string, *>} analyse @param {Object<string, *>} ancien @param {boolean} grille
 *  @param {string} fichier @param {string} [dossier] @returns {Object<string, *>} */
function emploiDuTempsImporte(analyse, ancien, grille, fichier, dossier) {
  /** @type {Object<string, *>} */
  const e = {
    version: 2,
    source: "xlsx",
    jours: structuredClone(analyse.jours),
    variantes: structuredClone(grille ? ancien.variantes || [] : analyse.variantes || []),
    types: structuredClone(grille ? ancien.types || {} : analyse.types || {}),
    alertes: analyse.alertes || [],
    importe: { fichier, quand: new Date().toISOString(), format: analyse.format || "liste" },
  };
  for (const k of ["exporte", "fichier", "remp", "alternance", "cibles"])
    if (ancien[k] !== undefined) e[k] = structuredClone(ancien[k]); // réglages propres à Glacis
  if (dossier) e.fichier = dossier;
  return e;
}

/** L'import ne change rien : aucun jour, aucune période, aucun type différent. @param {{jours: Array<{ajouts: *[],
 *  retraits: *[], modifs: *[]}>, variantes: {ajouts: *[], retraits: *[], modifs: *[]}, types: *[]}} diff */
function diffVide(diff) {
  return (
    diff.jours.every(
      donneesJour => !donneesJour.ajouts.length && !donneesJour.retraits.length && !donneesJour.modifs.length
    ) &&
    !diff.variantes.ajouts.length &&
    !diff.variantes.retraits.length &&
    !diff.variantes.modifs.length &&
    !diff.types.length
  );
}

export {
  defautDeLaLigne,
  iconeDuCreneau,
  ligneInactive,
  defautDeLaVariante,
  texteRaccourciPourLApercu,
  valeurDuChamp,
  classeDuType,
  signeDuType,
  avecLEnseignant,
  couleurGardee,
  emploiDuTempsImporte,
  diffVide,
};
