/* L'emploi du temps et Excel, petites règles de LECTURE et d'APERÇU d'un classeur : pourquoi une ligne est écartée,
   l'icône et la couleur gardées, une colonne « Active », un champ tel que l'aperçu l'affiche, le signe d'une matière,
   l'emploi du temps à écrire et « l'import ne change rien » ; le nom du fichier Excel (EDT_XLSX, offert par edt-excel.js).
   Couche : fonctions (journee/). Emploie le socle (temps, icônes) et les niveaux des élèves (eleves-et-appel.js) ;
     employé par edt-excel.js (EdtXlsx), qui lit le classeur et montre l'aperçu.
   Données : aucune ; des fonctions pures, vérifiées seules par tests/logique/edt-excel-lecture.test.js.
   Accroches : aucune.
   Pourquoi ainsi : à part, ces règles se vérifient sans ouvrir de classeur, et edt-excel.js garde sa taille. */

import { ICONES } from "../coeur/icones.js";
import { heureTexte, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { presenceEnTexte } from "./presence-en-texte.js";

/** Le nom du fichier Excel de l'emploi du temps, dans le sous-dossier « reglages » du dossier de la classe. */
const EDT_XLSX = "emploi-du-temps.xlsx";

/** Une ligne d'une feuille de l'emploi du temps : on y lit une colonne par son nom (« debut », « du », « active »…).
 *  @typedef {{get: (colonne: string) => import("./edt-excel.js").ValeurDeCase|undefined}} LigneDeTableau */
/** @typedef {import("./edt-excel.js").EmploiDuTemps} EmploiDuTemps */
/** @typedef {import("./edt-excel.js").CreneauImporte} CreneauImporte */
/** Une matière de l'emploi du temps, telle que l'aperçu de l'import la montre.
 *  @typedef {import("./edt-modele.js").TypeDActivite} MatiereImportee */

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
 *  elle va). @param {LigneDeTableau} ligneTableau @param {?string} debutPeriode @param {string} finPeriode « Du » à défaut
 *  @param {?string} jour */
function defautDeLaVariante(ligneTableau, debutPeriode, finPeriode, jour) {
  if (!debutPeriode) return `date « Du » illisible (« ${ligneTableau.get("du")} »)`;
  if (finPeriode < debutPeriode) return "la date « Au » est avant la date « Du »";
  if (!jour) return `jour illisible (« ${ligneTableau.get("jour")} »)`;
  return null;
}

/** Un texte de plus de 48 caractères est coupé (« … ») pour tenir dans une ligne de l'aperçu.
 *  @param {string|number|boolean|object|undefined} texte */
function texteRaccourciPourLApercu(texte) {
  texte = String(texte);
  return texte.length > 48 ? texte.slice(0, 46).trim() + "…" : texte;
}

/** Un champ d'un créneau tel que l'aperçu l'affiche : heure, nom de la matière, « … » pour les autres niveaux, texte
 *  entre guillemets. @param {CreneauImporte} activite
 *  @param {string} k le champ @param {Object<string, MatiereImportee>} types */
function valeurDuChamp(activite, k, types) {
  if (k === "debut" || k === "fin") return heureTexte(minutesDepuisMinuit(activite[k]));
  if (k === "type") return types[activite.type]?.nom || activite.type || "—";
  if (k === "variantesParNiveau") return "…";
  const valeur =
    k === "avec" ? presenceEnTexte(activite, niveauxClasse()) : activite[/** @type {keyof CreneauImporte} */ (k)];
  return valeur ? `« ${texteRaccourciPourLApercu(valeur)} »` : "vide";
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

/** La présence de l'enseignant, telle que Glacis l'a : gardée entière quand le fichier n'a pas de colonne pour elle, ou quand
 *  il dit la même chose qu'avant (sa phrase est plus pauvre que le réglage).
 *  @param {CreneauImporte} activite celle du fichier, complétée sur place @param {CreneauImporte} ancienne
 *  @param {boolean} [sansColonne] */
function garderLaPresence(activite, ancienne, sansColonne) {
  const niveaux = niveauxClasse(),
    inchangee =
      activite.debut === ancienne.debut && presenceEnTexte(activite, niveaux) === presenceEnTexte(ancienne, niveaux);
  if (!sansColonne && !inchangee) return;
  for (const champ of /** @type {Array<"avec"|"enseignant">} */ (["avec", "enseignant"])) {
    delete activite[champ];
    if (ancienne[champ] !== undefined)
      /** @type {Record<string, unknown>} */ (activite)[champ] = structuredClone(ancienne[champ]);
  }
}

/** La couleur d'un type : celle de la feuille, sinon celle qu'il avait déjà (rien s'il n'en a pas).
 *  @param {?string} couleurHex @param {?MatiereImportee} [ancien] */
function couleurGardee(couleurHex, ancien) {
  if (couleurHex) return { couleur: couleurHex };
  return ancien?.couleur ? { couleur: ancien.couleur } : {};
}

/** L'emploi du temps à écrire : celui du fichier ; une grille ne décrit que la semaine type (périodes particulières et
 *  matières de Glacis gardées) ; les réglages propres à Glacis sont gardés.
 *  @param {import("./edt-excel.js").AnalyseDuClasseur} analyse @param {EmploiDuTemps} ancien @param {boolean} grille
 *  @param {string} fichier @param {EmploiDuTemps["fichier"] | null} [dossier] le fichier du dossier lu (nom, date, taille)
 *  @returns {EmploiDuTemps} */
function emploiDuTempsImporte(analyse, ancien, grille, fichier, dossier) {
  /** @type {EmploiDuTemps} */
  const emploiDuTemps = {
    version: 2,
    source: "xlsx",
    jours: structuredClone(analyse.jours),
    variantes: structuredClone(grille ? ancien.variantes || [] : analyse.variantes || []),
    types: structuredClone(grille ? ancien.types || {} : analyse.types || {}),
    alertes: analyse.alertes || [],
    importe: { fichier, quand: new Date().toISOString(), format: analyse.format || "liste" },
  };
  for (const k of /** @type {Array<keyof EmploiDuTemps>} */ (["exporte", "fichier", "remp", "alternance", "cibles"]))
    if (ancien[k] !== undefined) /** @type {Record<string, unknown>} */ (emploiDuTemps)[k] = structuredClone(ancien[k]); // réglages propres à Glacis
  if (dossier) emploiDuTemps.fichier = dossier;
  return emploiDuTemps;
}

/** L'import ne change rien : aucun jour, aucune période, aucun type différent.
 *  @param {import("./edt-excel.js").DiffDeLImport} diff */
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
  EDT_XLSX,
  defautDeLaLigne,
  iconeDuCreneau,
  ligneInactive,
  defautDeLaVariante,
  texteRaccourciPourLApercu,
  valeurDuChamp,
  classeDuType,
  signeDuType,
  garderLaPresence,
  couleurGardee,
  emploiDuTempsImporte,
  diffVide,
};
