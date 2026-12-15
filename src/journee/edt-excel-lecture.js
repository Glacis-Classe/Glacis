/* L'emploi du temps et Excel, petites règles de LECTURE et d'APERÇU d'un classeur : pourquoi une ligne est écartée,
   l'icône et la couleur gardées, une colonne « Active », un champ tel que l'aperçu l'affiche, le signe d'une matière,
   l'emploi du temps à écrire et « l'import ne change rien ».
   Couche : fonctions (journee/). Emploie le socle (temps, icônes) et les niveaux des élèves (eleves-et-appel.js) ;
     employé par edt-excel.js (EdtXlsx), qui lit le classeur et montre l'aperçu.
   Données : aucune ; des fonctions pures, vérifiées seules par tests/logique/edt-excel-lecture.test.js.
   Accroches : aucune.
   Pourquoi ainsi : à part, ces règles se vérifient sans ouvrir de classeur, et edt-excel.js garde sa taille. */

import { heureTexte, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { ICONES } from "../coeur/icones.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";

/** pourquoi une ligne est inutilisable : sans nom, heure illisible, fin qui n'est pas après le début (null : elle va) */
function defautDeLaLigne(ligneTableau, debut, fin, titre) {
  if (!titre) return "nom de l'activité manquant";
  if (!debut || !fin) return `heure illisible (« ${!debut ? ligneTableau.get("debut") : ligneTableau.get("fin")} »)`;
  if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut))
    return `la fin (${fin}) n'est pas après le début (${debut})`;
  return null;
}

/** l'icône : celle du tableau si Glacis la connaît, sinon celle du type ou celle devinée d'après le titre */
function iconeDuCreneau(iconeTexte, typeDevine, type, rapport) {
  if (ICONES[iconeTexte]) return iconeTexte;
  if (typeDevine.type === type) return typeDevine.icone;
  return rapport.types[type]?.icone || typeDevine.icone;
}

/** colonne « Active » à non, n, 0 ou false : la ligne de « Variantes » est ignorée */
function ligneInactive(ligneTableau) {
  const active = texteDeRecherche(ligneTableau.get("active"));
  if (active === "non" || active === "n" || active === "0" || active === "false") return true;
  return ligneTableau.get("active") === false;
}

/** pourquoi une ligne de « Variantes » est écartée : date « Du » illisible, « Au » avant « Du », jour illisible (null : elle va) */
function defautDeLaVariante(ligneTableau, debutPeriode, finPeriode, jour) {
  if (!debutPeriode) return `date « Du » illisible (« ${ligneTableau.get("du")} »)`;
  if (finPeriode < debutPeriode) return "la date « Au » est avant la date « Du »";
  if (!jour) return `jour illisible (« ${ligneTableau.get("jour")} »)`;
  return null;
}

/** un texte de plus de 48 caractères est coupé (« … ») pour tenir dans une ligne de l'aperçu */
function texteRaccourciPourLApercu(texte) {
  texte = String(texte);
  return texte.length > 48 ? texte.slice(0, 46).trim() + "…" : texte;
}

/** un champ d'un créneau tel que l'aperçu l'affiche : heure, nom de la matière, « … » pour les autres niveaux, texte entre guillemets */
function valeurDuChamp(activite, k, types) {
  if (k === "debut" || k === "fin") return heureTexte(minutesDepuisMinuit(activite[k]));
  if (k === "type") return types[activite.type]?.nom || activite.type || "—";
  if (k === "variantesParNiveau") return "…";
  return activite[k] ? `« ${texteRaccourciPourLApercu(activite[k])} »` : "vide";
}

/** une matière de l'aperçu : retirée (re), nouvelle (aj) ou modifiée (mo) */
function classeDuType(type) {
  if (type.retire) return "re";
  return type.nouveau ? "aj" : "mo";
}

/** le signe d'une matière de l'aperçu : − retirée, + nouvelle, ~ modifiée */
function signeDuType(type) {
  if (type.retire) return "−";
  return type.nouveau ? "+" : "~";
}

/** « Avec l'enseignant » : tous, ou un niveau */
function avecLEnseignant(avec) {
  if (/deux|tous|ensemble/.test(avec)) return "tous";
  return NIVEAUX.find(niveau => texteDeRecherche(niveau) === avec) || avec.toUpperCase();
}

/** la couleur d'un type : celle de la feuille, sinon celle qu'il avait déjà (rien s'il n'en a pas) */
function couleurGardee(couleurHex, ancien) {
  if (couleurHex) return { couleur: couleurHex };
  return ancien?.couleur ? { couleur: ancien.couleur } : {};
}

/** l'emploi du temps à écrire : celui du fichier ; une grille ne décrit que la semaine type (périodes particulières et
   matières de Glacis gardées) ; les réglages propres à Glacis sont gardés */
function emploiDuTempsImporte(analyse, ancien, grille, fichier, dossier) {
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

/** l'import ne change rien : aucun jour, aucune période, aucun type différent */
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
