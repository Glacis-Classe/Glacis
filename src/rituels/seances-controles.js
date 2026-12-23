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
/** Une carte : une question et sa réponse. @param {ValeurLue} serie @returns {boolean} */
const estCarte = serie =>
  estObjet(serie) && typeof serie.question === "string" && ["string", "number"].includes(typeof serie.reponse);
/** Un nombre gardé (n, et décimales facultatives) mal formé. @type {Controle} */
const nombreInvalide = serie =>
  !estObjet(serie) ||
  !Number.isFinite(serie.n) ||
  serie.n < 0 ||
  serie.n > 999999999 ||
  (serie.decimales !== undefined && (!Number.isInteger(serie.decimales) || serie.decimales < 0 || serie.decimales > 3));
/** Vrai si une quantité d'un schéma (le tout, une partie, l'écart…) n'a pas de nombre à montrer. @type {Controle} */
const quantiteInvalide = quantite => !estObjet(quantite) || !Number.isFinite(quantite.valeur);
/** Vrai si une liste de quantités manque, est vide ou contient une quantité mal formée. @type {Controle} */
const quantitesInvalides = quantites =>
  !Array.isArray(quantites) || !quantites.length || quantites.some(quantiteInvalide);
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
      (schema.tout !== undefined && quantiteInvalide(schema.tout)),
  ],
  [
    "mult",
    schema =>
      quantiteInvalide(schema.tout) ||
      quantiteInvalide(schema.part) ||
      !Number.isInteger(schema.n) ||
      schema.n < 1 ||
      schema.n > GROUPES_AU_PLUS,
  ],
]);
/** Un problème mal formé : son énoncé, sa réponse, et chaque schéma (facultatif). @type {Controle} */
const problemeInvalide = probleme =>
  !estObjet(probleme) ||
  typeof probleme.texte !== "string" ||
  typeof probleme.reponse !== "string" ||
  (probleme.schemas !== undefined &&
    (!Array.isArray(probleme.schemas) ||
      probleme.schemas.some(
        (/** @type {ValeurLue} */ schema) => !estObjet(schema) || (SCHEMAS_INVALIDES.get(schema.k)?.(schema) ?? true)
      )));
/** Les réglages Flash mal formés (bornes cohérentes, représentations connues). @type {Controle} */
const flashInvalide = flash =>
  !estObjet(flash) ||
  !Number.isFinite(flash.min) ||
  !Number.isFinite(flash.max) ||
  flash.min < 0 ||
  flash.max < flash.min ||
  flash.max > 999999999 ||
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
  (flash.rangCarte !== undefined && !Number.isInteger(flash.rangCarte));
/** L'affichage de la séance mal formé : cartes vues et fleur. @type {Controle} */
const affichageInvalide = affichage =>
  !estObjet(affichage) ||
  (affichage.cartes && (!estObjet(affichage.cartes) || !Array.isArray(affichage.cartes.vus))) ||
  (affichage.fleur &&
    (!estObjet(affichage.fleur) || !Array.isArray(affichage.fleur.vus) || !Array.isArray(affichage.fleur.ordre)));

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
      ),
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
  [
    "calcul",
    [
      serie =>
        !estObjet(serie) || !Array.isArray(serie.cartes) || !serie.cartes.every(estCarte) || !estCarte(serie.exemple),
      "Calculs incomplets.",
    ],
  ],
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
        cle => reglages[cle] !== undefined && !["string", "number"].includes(typeof reglages[cle])
      ),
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
/** Filtre la question et la réponse d'une carte (une réponse en nombre reste un nombre). @param {ValeurLue} carte */
const filtrerCarte = carte => {
  carte.question = texteFiltre(carte.question);
  if (typeof carte.reponse === "string") carte.reponse = texteFiltre(carte.reponse);
};
/** Filtre, dans des séries déjà contrôlées, les textes que l'écran pose en HTML : les calculs, la fluence et l'énoncé du
 *  problème. Les autres textes (nom, explication, mots…) sont échappés à l'affichage : ils restent tels quels.
 *  @param {Record<string, ValeurLue>} series */
const filtrerMiseEnForme = ({ calcul, fluence, pb: probleme }) => {
  if (calcul) [...calcul.cartes, calcul.exemple].forEach(filtrerCarte);
  fluence?.forEach(filtrerCarte);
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
