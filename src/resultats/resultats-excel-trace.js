/* Résultats ↔ classeur Excel : la trace. Chaque classeur écrit par Glacis porte, dans une feuille cachée, la marque de ce
   qu'il contenait à ce moment-là. En le relisant, Glacis sait ainsi quelles cases ont été changées dans Excel, même si le
   classeur est une vieille copie ou vient d'un autre ordinateur.
   Couche : fonctions (resultats/). Emploie coeur/empreinte.js ; le reste lui est donné en argument.
   Données : la feuille « Suivi Glacis » du classeur ; `resultats.suiviDuClasseur` (resultats/resultats.json) : la clé secrète
     des empreintes, ce que Glacis a déjà repris de chaque exemplaire du classeur (`copies`), et les saisies d'Excel qui restent à
     vérifier (`aVerifier`, resultats-excel-a-verifier.js).
   Accroches : aucune.
   Pourquoi ainsi : la trace est dans le classeur, et non dans le navigateur, pour qu'une copie en retard dise elle-même d'où
     elle part. Elle ne contient ni prénom ni note : seulement des empreintes, impossibles à relire sans la clé, qui reste
     dans le dossier de la classe. Un classeur envoyé à quelqu'un, dont on a effacé des lignes, ne trahit donc rien. */
import { Empreinte } from "../coeur/empreinte.js";

/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats-xlsx.js").FeuilleXlsx} FeuilleXlsx */
/** @typedef {import("./resultats-excel-a-verifier.js").SaisieAVerifier} SaisieAVerifier */
/** Les lignes lues de chaque feuille du classeur, rangées par nom de feuille. @typedef {Record<string, unknown[][]>} FeuillesLues */
/** Ce que Glacis a déjà lu d'un exemplaire du classeur : pour chaque case, les valeurs reprises (de la plus ancienne à la dernière) et
 *  celles mises à vérifier ; la compétence créée pour chaque colonne ajoutée ; `quand` : la date du dernier fichier où l'on a lu
 *  du neuf ; `oublie`, vrai si Glacis a depuis oublié ce qu'il en avait repris (un élève a été effacé). Cases et valeurs sont des
 *  empreintes.
 *  @typedef {{marque: string, quand: number, reprises: Record<string, string[]>, refusees: Record<string, string[]>,
 *    colonnes: Record<string, string>, oublie?: true}} CopieSuivie */
/** Le suivi enregistré avec les résultats. @typedef {{cle: string, copies: CopieSuivie[], aVerifier: SaisieAVerifier[]}} SuiviDuClasseur */
/** La trace lue dans un classeur : `verifiee` si elle vient bien de cette grille de résultats ; `sigles`, ceux du jour où il
 *  a été écrit. @typedef {{marque: string, verifiee: boolean, sigles: Map<string, string>, valeurs: Map<string, string>}} TraceDuClasseur */

/** Le nom de la feuille cachée qui porte la trace. */
const FEUILLE_DE_LA_TRACE = "Suivi Glacis";
const EXPLICATION =
  "Feuille de service de Glacis : elle dit quelles cases ont été changées dans Excel. Elle ne contient ni prénom ni résultat. " +
  "Gardez-la telle quelle.";
/** La longueur des empreintes : assez pour que deux repères ne se confondent pas, assez court pour un classeur léger. */
const LONGUEUR_DU_REPERE = 12,
  LONGUEUR_DE_LA_VALEUR = 8,
  LONGUEUR_D_UN_JETON = LONGUEUR_DU_REPERE + LONGUEUR_DE_LA_VALEUR;
/** Une case d'Excel garde 32 767 caractères au plus : la trace est coupée en morceaux de mille cinq cents jetons. */
const JETONS_PAR_CASE = 1500;
/** Le nombre d'exemplaires du classeur dont Glacis se souvient : un Excel resté ouvert en réenregistre un ancien. */
const COPIES_SUIVIES = 5;

/** Les empreintes déjà calculées : d'une écriture à l'autre, presque aucune case ne change. @type {Map<string, string>} */
const empreintesConnues = new Map();
/** L'empreinte courte de plusieurs textes. @param {number} longueur @param {string[]} textes */
function empreinteCourte(longueur, ...textes) {
  const contenu = JSON.stringify(textes);
  let empreinte = empreintesConnues.get(contenu);
  if (!empreinte) {
    if (empreintesConnues.size > 50_000) empreintesConnues.clear();
    empreinte = Empreinte.secours(contenu);
    empreintesConnues.set(contenu, empreinte);
  }
  return empreinte.slice(0, longueur);
}
/** L'empreinte d'un repère. @param {string} cle @param {string} repere */
const jetonDuRepere = (cle, repere) => empreinteCourte(LONGUEUR_DU_REPERE, cle, repere);
/** L'empreinte d'une valeur, propre à sa case (deux élèves qui ont « A » n'ont pas la même) ; « » pour une case vide.
 *  @param {string} cle @param {string} repere @param {string} valeur */
const jetonDeLaValeur = (cle, repere, valeur) => valeur && empreinteCourte(LONGUEUR_DE_LA_VALEUR, cle, repere, valeur);

/** Vrai pour un objet dont toutes les valeurs passent cet essai. @param {unknown} objet @param {(valeur: unknown) => boolean} essai */
const estUnDictionnaire = (objet, essai) => !!objet && typeof objet === "object" && Object.values(objet).every(essai);
/** Vrai pour un texte. @param {unknown} valeur */
const estUnTexte = valeur => typeof valeur === "string";
/** Vrai si cet exemplaire suivi a la forme attendue : sinon, Glacis l'oublie. @param {CopieSuivie | null} copie */
const estUneCopieSuivie = copie =>
  estUnTexte(copie?.marque) &&
  Number.isFinite(copie?.quand) &&
  estUnDictionnaire(copie?.reprises, Array.isArray) &&
  estUnDictionnaire(copie?.refusees, Array.isArray) &&
  estUnDictionnaire(copie?.colonnes, estUnTexte);
/** Le suivi du classeur dans ces résultats, créé avec une clé neuve s'il n'y en a pas. Ce qui n'y a pas la forme attendue est écarté : un
 *  suivi abîmé ne doit pas empêcher de lire le classeur. @param {Donnees} donnees @returns {SuiviDuClasseur} */
function suiviDuClasseur(donnees) {
  const recu = donnees.suiviDuClasseur,
    suivi = /** @type {SuiviDuClasseur} */ (recu && typeof recu === "object" && !Array.isArray(recu) ? recu : {}),
    { cle, copies, aVerifier } = suivi,
    cleNeuve = () =>
      [...crypto.getRandomValues(new Uint8Array(16))].map(octet => octet.toString(16).padStart(2, "0")).join("");
  donnees.suiviDuClasseur = suivi;
  suivi.cle = cle && estUnTexte(cle) ? cle : cleNeuve();
  suivi.copies = Array.isArray(copies) ? copies.filter(estUneCopieSuivie) : [];
  suivi.aVerifier = Array.isArray(aVerifier)
    ? aVerifier.filter(saisie => [saisie?.eleve, saisie?.lieu, saisie?.excel].every(estUnTexte))
    : [];
  return suivi;
}
/** L'exemplaire du classeur qui porte cette marque ; à noter dans le suivi (`retenirLaCopie`) dès qu'on y reprend quelque chose.
 *  @param {SuiviDuClasseur} suivi @param {string} marque @returns {CopieSuivie} */
const copieDeCetteMarque = (suivi, marque) =>
  suivi.copies.find(copie => copie.marque === marque) || {
    marque,
    quand: 0,
    reprises: {},
    refusees: {},
    colonnes: {},
  };
/** Note dans cet exemplaire ce qu'une de ses cases vient d'apprendre ; rend faux s'il n'y a rien à en retenir.
 *  @param {string} cle @param {CopieSuivie} copie @param {{repere: string, place: string, valeur: string}} caseLue
 *  @param {{prise?: string, refusee?: boolean}} suite la valeur que Glacis partage maintenant avec elle ; vrai si sa valeur est à vérifier */
function noterLaCase(cle, copie, { repere, place, valeur }, { prise, refusee }) {
  const jetonDeLaPlace = jetonDuRepere(cle, place);
  if (prise) (copie.reprises[jetonDeLaPlace] ||= []).push(jetonDeLaValeur(cle, repere, prise));
  if (refusee) (copie.refusees[jetonDeLaPlace] ||= []).push(jetonDeLaValeur(cle, repere, valeur));
  return !!(prise || refusee);
}
/** Garde cet exemplaire en tête du suivi ; les plus anciens sont oubliés. @param {SuiviDuClasseur} suivi @param {CopieSuivie} copie */
function retenirLaCopie(suivi, copie) {
  suivi.copies = [copie, ...suivi.copies.filter(autre => autre !== copie)].slice(0, COPIES_SUIVIES);
}

/** Cet exemplaire, une fois oublié ce que Glacis en a repris case par case ; sa marque reste : s'il revient, on sait qu'on ne sait plus.
 *  @param {CopieSuivie} copie @returns {CopieSuivie} */
const exemplaireOublie = ({ marque, quand, colonnes }) =>
  /** @type {CopieSuivie} */ ({ marque, quand, reprises: {}, refusees: {}, colonnes, oublie: true });

/** La feuille cachée qui porte la trace de ce que Glacis écrit.
 *  @param {{cle: string, marque: string, sigles: [string, string][], contenu: {repere: string, valeur: string, horsDuClasseur?: boolean}[]}} ecrit la clé, la marque de cet
 *    exemplaire, les sigles du jour (sigle, code) et ce qui est écrit, case par case
 *  @returns {FeuilleXlsx} */
function feuilleDeLaTrace({ cle, marque, sigles, contenu }) {
  const jetons = contenu
    .filter(({ valeur, horsDuClasseur }) => valeur && !horsDuClasseur)
    .map(({ repere, valeur }) => jetonDuRepere(cle, repere) + jetonDeLaValeur(cle, repere, valeur));
  const lignesDeJetons = [];
  for (let debut = 0; debut < jetons.length; debut += JETONS_PAR_CASE)
    lignesDeJetons.push(["cases", jetons.slice(debut, debut + JETONS_PAR_CASE).join("")]);
  return {
    nom: FEUILLE_DE_LA_TRACE,
    cachee: true,
    largeurs: [12, 60],
    lignes: [
      [EXPLICATION],
      ["format", "1"],
      ["grille", empreinteCourte(16, cle)],
      ["marque", marque],
      ...sigles.map(([sigle, code]) => ["sigle", sigle, code]),
      ...lignesDeJetons,
    ],
  };
}
/** La trace d'un classeur relu, ou null s'il n'en a pas (écrit par une ancienne version, ou fabriqué ailleurs).
 *  @param {FeuillesLues} feuilles @param {string} cle celle de cette grille de résultats @returns {TraceDuClasseur | null} */
function traceDuClasseur(feuilles, cle) {
  const lignes = (feuilles[FEUILLE_DE_LA_TRACE] || []).map(ligne => ligne.map(String));
  const valeurDe = (/** @type {string} */ titre) => lignes.find(ligne => ligne[0] === titre)?.[1] ?? "";
  const marque = valeurDe("marque").slice(0, 60);
  if (!marque) return null;
  const verifiee = valeurDe("format") === "1" && valeurDe("grille") === empreinteCourte(16, cle),
    jetons = lignes.filter(ligne => ligne[0] === "cases").flatMap(ligne => ligne[1]?.match(/[0-9a-f]{20}/g) || []);
  return {
    marque,
    verifiee,
    sigles: new Map(lignes.filter(ligne => ligne[0] === "sigle").map(ligne => [ligne[1], ligne[2]])),
    valeurs: new Map(
      jetons.map(jeton => [jeton.slice(0, LONGUEUR_DU_REPERE), jeton.slice(LONGUEUR_DU_REPERE, LONGUEUR_D_UN_JETON)])
    ),
  };
}

export {
  FEUILLE_DE_LA_TRACE,
  jetonDuRepere,
  jetonDeLaValeur,
  suiviDuClasseur,
  copieDeCetteMarque,
  noterLaCase,
  retenirLaCopie,
  exemplaireOublie,
  feuilleDeLaTrace,
  traceDuClasseur,
};
