/* Séances : les contrôles d'une séance lue dans un fichier, et le filtre de ses textes mis en forme.
   · Contrôles : un tableau de [message, test] par partie de la séance (en-tête, réglages, affichage) ; le premier test
     vrai lève son message. L'ordre des contrôles est celui d'origine, donc le même premier message d'erreur.
   · Filtre (filtrerMiseEnForme) : les calculs et les énoncés sont gardés en HTML et posés tels quels à l'écran ; seules
     les balises que Glacis y écrit lui-même passent, toute autre devient du texte.
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit : juge une séance déjà lue (seances.js la lit dans son fichier).
   Accroches : aucune.
   Pourquoi ainsi : coupé de seances.js pour que chaque fichier se lise en entier ; un fichier venu d'un collègue peut
     contenir n'importe quoi : chaque valeur est donc reçue sans forme connue (ValeurLue). Le filtre compare des textes,
     sans analyser le HTML : une liste fermée de balises suffit, et rien n'est à deviner. */
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import { FLR_PETALES } from "./fleur-des-nombres.js";
import { RIT_CALCULS, RIT_PROBLEMES } from "./progression-banque.js";
import { PALIERS } from "./rituels-multi-niveaux.js";
import { RITUELS } from "./rituels-registre.js";
import { REPS } from "./rituels.js";

/** Une valeur lue dans le fichier d'une séance, ou gardée avec elle : de forme quelconque tant qu'elle n'est pas
 *  contrôlée (un fichier venu d'un collègue peut contenir n'importe quoi). @typedef {*} ValeurLue */
/** Un contrôle : reçoit une valeur lue dans un fichier et dit si elle est invalide.
 *  @typedef {(valeur: ValeurLue) => boolean} Controle */

/** Un objet simple (ni liste ni null), comme on en attend d'une séance enregistrée.
 *  @param {ValeurLue} valeur @returns {boolean} */
const estObjet = valeur => !!valeur && typeof valeur === "object" && !Array.isArray(valeur);

/* Contrôles d'une séance lue dans un fichier : un tableau de [message, test], le premier test vrai lève son message.
   L'ordre des contrôles est celui d'origine, donc le même premier message d'erreur. */
/** Lève le message du premier test vrai.
 *  @param {ValeurLue} serie @param {Array<[string, Controle]>} controles */
const controler = (serie, controles) => {
  for (const [message, invalide] of controles) if (invalide(serie)) throw new Error(message);
};
/** Vrai si la valeur manque : beaucoup de champs sont facultatifs. @param {ValeurLue} valeur @returns {boolean} */
const absente = valeur => valeur === undefined || valeur === null;
/** Un texte facultatif qui n'en est pas un. @type {Controle} */
const texteInvalide = valeur => !absente(valeur) && typeof valeur !== "string";
/** Un « oui ou non » facultatif qui n'en est pas un. @type {Controle} */
const ouiNonInvalide = valeur => !absente(valeur) && typeof valeur !== "boolean";
/** Un nombre facultatif qui n'en est pas un. @type {Controle} */
const nombreSimpleInvalide = valeur => !absente(valeur) && !Number.isFinite(valeur);
/** Une liste facultative qui n'en est pas une, ou dont un élément est mal formé.
 *  @param {Controle} elementInvalide @returns {Controle} */
const listeInvalide = elementInvalide => valeur =>
  !absente(valeur) && (!Array.isArray(valeur) || valeur.some(elementInvalide));
/** Vrai si un des champs décrits est mal formé. Un champ non décrit n'est lu nulle part : il est ignoré.
 *  @param {ValeurLue} valeur l'objet lu @param {Record<string, Controle>} champs le test de chaque champ */
const champsInvalides = (valeur, champs) => Object.entries(champs).some(([cle, invalide]) => invalide(valeur[cle]));

/** Ce qui accompagne, au besoin, la question et la réponse d'une carte. @type {Record<string, Controle>} */
const CHAMPS_DE_CARTE = { explication: texteInvalide, trou: ouiNonInvalide, objectif: texteInvalide };
/** Une carte : une question et sa réponse. @param {ValeurLue} serie @returns {boolean} */
const estCarte = serie =>
  estObjet(serie) &&
  typeof serie.question === "string" &&
  ["string", "number"].includes(typeof serie.reponse) &&
  !champsInvalides(serie, CHAMPS_DE_CARTE);
/** Un nombre gardé (n, et décimales facultatives) mal formé. @type {Controle} */
const nombreInvalide = serie =>
  !estObjet(serie) ||
  !Number.isFinite(serie.n) ||
  serie.n < 0 ||
  serie.n > 999999999 ||
  (serie.decimales !== undefined && (!Number.isInteger(serie.decimales) || serie.decimales < 0 || serie.decimales > 3));
/** Le plus grand nombre d'un schéma, comme pour le nombre du jour. */
const QUANTITE_AU_PLUS = 999999999;
/** Ce qui accompagne, au besoin, la valeur d'une quantité. @type {Record<string, Controle>} */
const CHAMPS_DE_QUANTITE = {
  inconnue: ouiNonInvalide,
  barre: ouiNonInvalide,
  etiquette: texteInvalide,
  n: texteInvalide,
};
/** Vrai si une quantité d'un schéma (le tout, une partie, l'écart…) n'a pas de nombre à montrer. @type {Controle} */
const quantiteInvalide = quantite =>
  !estObjet(quantite) ||
  !Number.isFinite(quantite.valeur) ||
  quantite.valeur < 0 ||
  quantite.valeur > QUANTITE_AU_PLUS ||
  champsInvalides(quantite, CHAMPS_DE_QUANTITE);
/** Vrai si une liste de quantités manque, est vide ou contient une quantité mal formée. @type {Controle} */
const quantitesInvalides = quantites =>
  !Array.isArray(quantites) || !quantites.length || quantites.some(quantiteInvalide);
/** Vrai si une comparaison ne peut pas se dessiner : rien à comparer, ou un écart plus grand que les deux quantités.
 *  @param {ValeurLue} schema un schéma dont les quantités sont déjà contrôlées */
const comparaisonImpossible = schema => {
  const plusGrande = Math.max(...schema.comparees.map((/** @type {{valeur: number}} */ quantite) => quantite.valeur));
  return plusGrande === 0 || schema.ecart.valeur > plusGrande;
};
/** Le plus grand nombre de groupes égaux dessinés dans un schéma. */
const GROUPES_AU_PLUS = 1000;
/** Pour chaque forme de schéma en barres (parties-tout, comparaison, groupes égaux), le test qui le dit mal formé.
 *  @type {Map<string, Controle>} */
const SCHEMAS_INVALIDES = new Map([
  ["pt", schema => quantiteInvalide(schema.tout) || quantitesInvalides(schema.parties)],
  [
    "comp",
    schema =>
      quantitesInvalides(schema.comparees) ||
      schema.comparees.length !== 2 ||
      quantiteInvalide(schema.ecart) ||
      (schema.tout !== undefined && quantiteInvalide(schema.tout)) ||
      comparaisonImpossible(schema),
  ],
  [
    "mult",
    schema =>
      quantiteInvalide(schema.tout) ||
      quantiteInvalide(schema.part) ||
      !Number.isInteger(schema.n) ||
      schema.n < 1 ||
      schema.n > GROUPES_AU_PLUS ||
      ouiNonInvalide(schema.nombreInconnu),
  ],
]);
/** Un schéma mal formé, ou d'une forme inconnue. @type {Controle} */
const schemaInvalide = schema => !estObjet(schema) || (SCHEMAS_INVALIDES.get(schema.k)?.(schema) ?? true);
/** Une quantité de l'énoncé et son dessin ([4, "🍎"]) mal formée. @type {Controle} */
const quantiteDessineeInvalide = quantite =>
  !Array.isArray(quantite) || !Number.isFinite(quantite[0]) || typeof quantite[1] !== "string";
/** Ce qui accompagne, au besoin, l'énoncé et la réponse d'un problème. @type {Record<string, Controle>} */
const CHAMPS_DE_PROBLEME = {
  schemas: listeInvalide(schemaInvalide),
  quantites: listeInvalide(quantiteDessineeInvalide),
  calculs: listeInvalide(calcul => typeof calcul !== "string"),
  calcSol: listeInvalide(calcul => typeof calcul !== "string"),
  pictogramme: texteInvalide,
  aide: texteInvalide,
  representation: texteInvalide,
  verification: texteInvalide,
  unite: texteInvalide,
  typeProbleme: texteInvalide,
  categorie: texteInvalide,
  objectif: texteInvalide,
  resultat: nombreSimpleInvalide,
  suite: ouiNonInvalide,
};
/** Un problème mal formé : son énoncé, sa réponse, et ce qui les accompagne. @type {Controle} */
const problemeInvalide = probleme =>
  !estObjet(probleme) ||
  typeof probleme.texte !== "string" ||
  typeof probleme.reponse !== "string" ||
  champsInvalides(probleme, CHAMPS_DE_PROBLEME);
/** Une série de calculs mal formée : ses cartes, son exemple, le nom de l'objectif et ses limites. @type {Controle} */
const calculInvalide = serie =>
  !estObjet(serie) ||
  !Array.isArray(serie.cartes) ||
  !serie.cartes.every(estCarte) ||
  !estCarte(serie.exemple) ||
  champsInvalides(serie, { nom: texteInvalide, jusqua: nombreSimpleInvalide, limite: nombreSimpleInvalide });
/** Les réglages Flash mal formés (bornes cohérentes, représentations connues). @type {Controle} */
const flashInvalide = flash =>
  !estObjet(flash) ||
  !Number.isFinite(flash.min) ||
  !Number.isFinite(flash.max) ||
  flash.min < 0 ||
  flash.max < flash.min ||
  flash.max > 999999999 ||
  nombreSimpleInvalide(flash.duree) ||
  !Array.isArray(flash.representations) ||
  !flash.representations.length ||
  flash.representations.some((/** @type {string} */ reponse) => !REPS[reponse]);
/** La carte Flash en cours mal formée : nombre, phase, série et rang. @type {Controle} */
const carteFlashInvalide = flash =>
  !estObjet(flash) ||
  (flash.n !== null && (!Number.isFinite(flash.n) || !REPS[flash.representation])) ||
  !["vide", "montre", "cache", "reponse", "fin"].includes(flash.phase) ||
  (flash.serie !== undefined &&
    (!Array.isArray(flash.serie) ||
      flash.serie.some(
        (/** @type {ValeurLue} */ etape) => !estObjet(etape) || !Number.isFinite(etape.n) || !REPS[etape.representation]
      ))) ||
  (flash.rangCarte !== undefined && !Number.isInteger(flash.rangCarte)) ||
  texteInvalide(flash.representation) ||
  nombreSimpleInvalide(flash.cartesMontrees);
/** Un groupe de champs facultatif, mal formé s'il n'est pas un objet ou si l'un de ses champs l'est.
 *  @param {Record<string, Controle>} champs @returns {Controle} */
const groupeInvalide = champs => valeur => !!valeur && (!estObjet(valeur) || champsInvalides(valeur, champs));
/** Une liste obligatoire de noms (les pétales de la fleur). @type {Controle} */
const nomsInvalides = noms => !Array.isArray(noms) || noms.some(nom => typeof nom !== "string");
/** Ce qui était affiché quand la séance a été enregistrée : l'onglet, les cartes vues et leur chrono, la fleur, l'étape et
 *  les aides du problème, le mot lu. @type {Record<string, Controle>} */
const CHAMPS_DE_L_AFFICHAGE = {
  onglet: texteInvalide,
  cartes: groupeInvalide({
    vus: vus => !Array.isArray(vus) || vus.some(rang => !Number.isInteger(rang)),
    chrono: groupeInvalide({ reste: nombreSimpleInvalide }),
  }),
  fleur: groupeInvalide({ vus: nomsInvalides, ordre: nomsInvalides }),
  problemes: groupeInvalide({
    phase: nombreSimpleInvalide,
    aides: aides => !!aides && (!estObjet(aides) || Object.values(aides).some(ouiNonInvalide)),
  }),
  lecture: groupeInvalide({ i: nombreSimpleInvalide, phase: texteInvalide }),
};
/** L'affichage de la séance mal formé. @type {Controle} */
const affichageInvalide = affichage => !estObjet(affichage) || champsInvalides(affichage, CHAMPS_DE_L_AFFICHAGE);

/** Une liste de choix ({domaine: objectif}) facultative et mal formée. @type {Controle} */
const choixInvalides = choix => !absente(choix) && (!estObjet(choix) || Object.values(choix).some(texteInvalide));
/** Un texte ou un nombre facultatif qui n'est ni l'un ni l'autre. @type {Controle} */
const texteOuNombreInvalide = valeur => texteInvalide(valeur) && nombreSimpleInvalide(valeur);
/** Les réglages facultatifs de la progression, en plus de la période, du mode et des tables.
 *  @type {Record<string, Controle>} */
const CHAMPS_DE_LA_PROGRESSION = {
  periodeFixe: ouiNonInvalide,
  objectifs: choixInvalides,
  choix: choixInvalides,
  objectifsParPeriode: periodes =>
    !absente(periodes) && (!estObjet(periodes) || Object.values(periodes).some(choixInvalides)),
  limite: texteOuNombreInvalide,
  fluDuree: nombreSimpleInvalide,
  calcFormat: texteInvalide,
  fluTache: texteInvalide,
  explorerVue: texteInvalide,
  procedure: texteInvalide,
};

/** Le format, le niveau, la progression et les rituels montrés. @type {Array<[string, Controle]>} */
const CONTROLES_ENTETE = [
  [
    "Séance incompatible ou incomplète.",
    seance =>
      !estObjet(seance) ||
      seance.format !== "ma-classe-rituels" ||
      seance.version !== 1 ||
      !NIVEAUX.includes(seance.niveau) ||
      !estObjet(seance.configuration) ||
      ![1, 2, 3, 4, 5].includes(seance.configuration.periode) ||
      !estObjet(seance.reglages) ||
      !estObjet(seance.series) ||
      !estObjet(seance.verrous) ||
      !Array.isArray(seance.visibles) ||
      !seance.visibles.length ||
      seance.visibles.some((/** @type {string} */ id) => !RITUELS.some(rituel => rituel.id === id)),
  ],
  [
    "Réglages de progression invalides.",
    seance =>
      !["apprendre", "entrainer", "revoir"].includes(seance.configuration.mode) ||
      !Array.isArray(seance.configuration.tables) ||
      !seance.configuration.tables.length ||
      seance.configuration.tables.some(
        (/** @type {number} */ table) => !Number.isInteger(table) || table < 2 || table > 10
      ) ||
      champsInvalides(seance.configuration, CHAMPS_DE_LA_PROGRESSION),
  ],
  [
    "Palier invalide.",
    seance => seance.reglages.palier && !PALIERS.some(palier => palier[0] === seance.reglages.palier),
  ],
  [
    "Objectif inconnu.",
    seance =>
      Object.values(seance.configuration.objectifsParPeriode || {}).some(
        (/** @type {Record<string, string>} */ objectifs) =>
          Object.entries(objectifs).some(
            ([dom, id]) =>
              !(
                /** @type {Record<string, Record<string, unknown>>} */ ({
                  calcul: RIT_CALCULS,
                  problemes: RIT_PROBLEMES,
                })[dom]?.[id]
              )
          )
      ),
  ],
];
/* les séries gardées (cartes, nombres, problème, mots) : chaque série connue a son test ; null = pas de série */
/** Pour chaque série, la fonction qui la dit mal formée et le message d'erreur. @type {Map<string, [Controle, string]>} */
const SERIES_INVALIDES = new Map([
  ["calcul", [calculInvalide, "Calculs incomplets."]],
  ["fluence", [serie => !Array.isArray(serie) || !serie.every(estCarte), "Série incomplète."]],
  ["nombre", [nombreInvalide, "Nombre invalide."]],
  ["fleur", [nombreInvalide, "Nombre invalide."]],
  ["pb", [problemeInvalide, "Problème incomplet."]],
  [
    "lecture",
    [
      serie =>
        !estObjet(serie) ||
        !Array.isArray(serie.mots) ||
        serie.mots.some((/** @type {ValeurLue} */ mot) => typeof mot !== "string"),
      "Liste de mots invalide.",
    ],
  ],
]);
/** Lève l'erreur de la première série inconnue ou mal formée. @param {Record<string, ValeurLue>} series */
const controlerSeries = series => {
  for (const [id, serie] of Object.entries(series)) {
    if (!SERIES_INVALIDES.has(id)) throw new Error("Rituel inconnu.");
    const [invalide, message] = /** @type {[Controle, string]} */ (SERIES_INVALIDES.get(id));
    if (serie !== null && invalide(serie)) throw new Error(message);
  }
};
/** La présence des séries pour les rituels montrés : vrai s'il en manque. @type {Map<string, (series: Record<string, ValeurLue>) => boolean>} */
const MANQUANTS = new Map([
  ["calcul", series => !("calcul" in series) || !Array.isArray(series.fluence)],
  ["nombre", series => !series.nombre || !series.fleur],
  ["pb", series => !("pb" in series)],
  ["lecture", series => !series.lecture],
]);
/** Les réglages des rituels : Flash (obligatoire), sources du nombre, mots, sons, listes de lecture, pétales. @type {Array<[string, Controle]>} */
const CONTROLES_REGLAGES = [
  ["Réglages Flash invalides.", reglages => flashInvalide(reglages.flash)],
  [
    "Source du nombre invalide.",
    reglages =>
      ["sourceDuNombre", "sourceDeLaFleur"].some(
        cle => reglages[cle] !== undefined && !["auto", "choisi", "jours"].includes(reglages[cle])
      ),
  ],
  [
    "Texte de réglage invalide.",
    reglages =>
      ["nombreChoisi", "nombreChoisiPourLaFleur", "motsOutils"].some(
        cle => reglages[cle] === null || texteOuNombreInvalide(reglages[cle])
      ) || champsInvalides(reglages, { onglet: texteInvalide, verifier: ouiNonInvalide, flCoeur: ouiNonInvalide }),
  ],
  [
    "Liste de sons invalide.",
    reglages =>
      reglages.sonsVus !== undefined &&
      (!Array.isArray(reglages.sonsVus) ||
        reglages.sonsVus.some((/** @type {ValeurLue} */ sonsVu) => typeof sonsVu !== "string")),
  ],
  [
    "Liste de lecture invalide.",
    reglages =>
      reglages.lfListes !== undefined &&
      (!estObjet(reglages.lfListes) || Object.values(reglages.lfListes).some(serie => typeof serie !== "string")),
  ],
  [
    "Pétales invalides.",
    reglages =>
      reglages.flOff !== undefined &&
      (!estObjet(reglages.flOff) ||
        Object.values(reglages.flOff).some(
          (/** @type {ValeurLue} */ serie) =>
            !Array.isArray(serie) ||
            serie.some((/** @type {string} */ cle) => !(/** @type {Record<string, unknown>} */ (FLR_PETALES)[cle]))
        )),
  ],
];
/** L'affichage de la séance (cartes vues, fleur), la carte Flash, le mot et la phrase du jour. @type {Array<[string, Controle]>} */
const CONTROLES_AFFICHAGE = [
  ["Affichage de séance invalide.", seance => seance.affichage && affichageInvalide(seance.affichage)],
  ["Carte Flash invalide.", seance => carteFlashInvalide(seance.flash)],
  [
    "Mot ou phrase invalide.",
    seance =>
      !estObjet(seance.mot) ||
      ["mot", "phrase"].some(cle => seance.mot[cle] !== undefined && typeof seance.mot[cle] !== "string"),
  ],
];

/** Les classes que Glacis pose sur une balise d'un calcul ou d'un énoncé, et leur nom d'aujourd'hui : une séance
 *  enregistrée par une ancienne version porte encore l'ancien nom. @type {Map<string, string>} */
const CLASSES_DE_MISE_EN_FORME = new Map([
  ["rituelEquationTrou", "rituelEquationTrou"],
  ["eqT", "rituelEquationTrou"],
  ["problemeNombreGras", "problemeNombreGras"],
  ["pbN", "problemeNombreGras"],
]);
/** Une balise que Glacis écrit (<b>, <i>, avec au plus une classe, ou leur fermeture), sinon un « < » ou un « > ». */
const BALISE_OU_CHEVRON = /<([bi])(?: class=(["'])([\w-]+)\2)?>|<\/[bi]>|[<>]/g;

/** Un texte mis en forme venu d'un fichier, sans rien qui puisse agir : les balises de Glacis restent, tout autre « < »
 *  ou « > » s'affiche comme un signe. Un texte déjà filtré ressort identique. @param {string} texte @returns {string} */
const texteFiltre = texte =>
  texte.replace(BALISE_OU_CHEVRON, (lue, balise, guillemet, classe) => {
    if (lue === "<") return "&lt;";
    if (lue === ">") return "&gt;";
    if (!classe) return lue;
    const classeConnue = CLASSES_DE_MISE_EN_FORME.get(classe);
    return classeConnue ? `<${balise} class=${guillemet}${classeConnue}${guillemet}>` : `<${balise}>`;
  });
/** Filtre la question et la réponse d'une carte (une réponse en nombre reste un nombre). L'explication d'un calcul n'est
 *  pas filtrée ici : c'est un texte ordinaire, échappé à l'affichage (ritCarteCalcul). @param {ValeurLue} carte */
const filtrerCarte = carte => {
  carte.question = texteFiltre(carte.question);
  if (typeof carte.reponse === "string") carte.reponse = texteFiltre(carte.reponse);
};
/** Filtre une carte de fluence : tous ses textes sont posés en HTML, l'explication comprise. @param {ValeurLue} carte */
const filtrerCarteDeFluence = carte => {
  filtrerCarte(carte);
  if (carte.explication) carte.explication = texteFiltre(carte.explication);
};
/** Filtre, dans des séries déjà contrôlées, les textes que l'écran pose en HTML : les calculs, la fluence et l'énoncé du
 *  problème. Les autres textes (nom, mots, aide…) sont échappés à l'affichage : ils restent tels quels.
 *  @param {Record<string, ValeurLue>} series */
const filtrerMiseEnForme = ({ calcul, fluence, pb: probleme }) => {
  if (calcul) [...calcul.cartes, calcul.exemple].forEach(filtrerCarte);
  fluence?.forEach(filtrerCarteDeFluence);
  if (probleme) probleme.texte = texteFiltre(probleme.texte);
};

export {
  estObjet,
  controler,
  CONTROLES_ENTETE,
  controlerSeries,
  MANQUANTS,
  CONTROLES_REGLAGES,
  CONTROLES_AFFICHAGE,
  filtrerMiseEnForme,
};
