/* Ce que la lecture d'un cahier journal Word a à dire, réuni en un seul message : ce que Glacis a gardé, ce qu'il n'a pas
   compris. Rien quand tout va bien.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie le calendrier et le socle (temps.js) ; employé par la
     relecture d'un cahier (relecture-du-cahier.js, reprise-du-cahier.js, completer-cahier-journal.js).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : chaque étape note ce qu'elle voit sans rien écrire elle-même ; un même fait sur trois activités fait une
     phrase, pas trois messages. Aucune phrase ne cite un document joint ni un texte de séance : elle peut être projetée. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { dateTexte, majuscule } from "../coeur/temps.js";

/** Ce dont il s'agit. @typedef {"aucuneJournee"|"remplacant"|"ancien"|"remplacee"|"dispute"|"gardee"|"changement"|
 *    "sansHoraire"|"tableau"|"sansTitre"|"largeur"|"horaire"|"horaireChoisi"|"presence"|"colonne"} SorteDeRemarque */
/** Une remarque : sa sorte, le jour « AAAA-MM-JJ » (vide : tout le cahier) et ce qu'elle nomme.
 *  @typedef {{sorte: SorteDeRemarque, jour: string, quoi: string}} Remarque */

/** Une remarque à dire. @param {SorteDeRemarque} sorte @param {string} jour @param {string} [quoi] @returns {Remarque} */
const remarque = (sorte, jour, quoi = "") => ({ sorte, jour, quoi });

/** « Jeudi 5 novembre » @param {string} jour « AAAA-MM-JJ » */
const nomDuJour = jour => majuscule(dateTexte(dateDuTexte(jour)).split(" ").slice(0, 3).join(" "));

/** La phrase de chaque sorte, dans l'ordre où elles se lisent : d'abord ce qui n'est pas lu. jour : « Jeudi 5 novembre » ; quoi :
 *  ce que nomment les remarques réunies ; plusieurs : il y en a plus d'une.
 *  @type {Record<SorteDeRemarque, (jour: string, quoi: string, plusieurs: boolean) => string>} */
const PHRASES = {
  aucuneJournee: (_jour, quoi) =>
    `${quoi} : aucune journée reconnue. Chaque jour doit commencer par son titre (ex. « Lundi 2 novembre »), ` +
    `suivi de son tableau.`,
  tableau: jour =>
    `${jour} : les titres des colonnes ne sont pas compris, le tableau n'est pas lu. Remettez ceux de Glacis : ` +
    `« Horaire », « Activité », « Séance du jour », « Matériel »…`,
  sansTitre: jour => `${jour} : une ligne sans nom d'activité n'est pas lue.`,
  sansHoraire: (jour, quoi, plusieurs) =>
    plusieurs
      ? `${jour} : ${quoi} n'ont pas d'horaire clair, elles ne sont pas reprises.`
      : `${jour} : ${quoi} n'a pas d'horaire clair, elle n'est pas reprise.`,
  remplacant: jour =>
    `${jour} : votre programme suit le Word ; la journée du remplaçant reste affichée jusqu'à votre choix, ` +
    `dans « Pendant votre absence ».`,
  ancien: (jour, quoi, plusieurs) =>
    plusieurs
      ? `${jour} : ${quoi} sont plus anciens que le cahier déjà suivi ; ce qu'ils disent de différent n'est pas repris.`
      : `${jour} : ${quoi} est plus ancien que le cahier déjà suivi ; ce qu'il dit de différent n'est pas repris.`,
  remplacee: (jour, quoi) => `${jour} : le Word remplace ce qui était déjà préparé : ${quoi}.`,
  dispute: (jour, quoi) =>
    `${jour} : le Word et Glacis ne disent pas la même chose pour ${quoi} ; ce qui est dans Glacis est gardé.`,
  gardee: (jour, quoi, plusieurs) =>
    plusieurs
      ? `${jour} : ${quoi} ne sont pas dans le Word, mais étaient déjà préparées : elles sont gardées.`
      : `${jour} : ${quoi} n'est pas dans le Word, mais était déjà préparée : elle est gardée.`,
  changement: (_jour, quoi) => quoi,
  horaire: (jour, quoi) => `${jour} : horaire vide ou mal écrit pour ${quoi} ; celui de Glacis est gardé.`,
  horaireChoisi: (jour, quoi) =>
    `${jour} : horaire vide ou mal écrit pour ${quoi} ; vérifiez celui que Glacis a choisi.`,
  presence: (jour, quoi) => `${jour} : colonne « Enseignant ou autonomie » non comprise pour ${quoi}.`,
  largeur: jour => `${jour} : une ou plusieurs lignes, sur toute la largeur du tableau, ne sont pas lues.`,
  colonne: (_jour, quoi, plusieurs) => `Colonne${plusieurs ? "s" : ""} que Glacis ne lit pas : ${quoi}.`,
};
/** La phrase qui dit quoi faire, une fois à la fin. @type {Partial<Record<SorteDeRemarque, string>>} */
const CONSEILS = {
  ancien: "Pour suivre quand même un cahier plus ancien : « Importer un .docx », dans Préparer.",
  remplacee: "Pour revenir en arrière : « Annuler », en haut de Préparer.",
  dispute:
    "Pour prendre ce que dit le Word : recopiez-le dans Préparer, ou suivez-le en entier avec « Importer un .docx ».",
  presence: "Exemples de présence : CP, autonomie, CP jusqu'à 9 h 20, puis CE1.",
  largeur: "Si c'est une activité, écrivez son horaire en premier (« 8 h 30 – 9 h »).",
};
/** Au-delà, le message ne se lit plus : la suite est comptée, avec les jours à relire. */
const PHRASES_AU_PLUS = 5,
  NOMS_AU_PLUS = 4;

/** « Lecture », « Calcul » et 3 autres. @param {string[]} noms */
function nommer(noms) {
  const suite = noms.length - NOMS_AU_PLUS;
  return suite > 1 ? `${noms.slice(0, NOMS_AU_PLUS).join(", ")} et ${suite} autres` : noms.join(", ");
}

/** Une phrase, sa sorte et les jours dont elle parle.
 *  @typedef {{sorte: SorteDeRemarque, jours: string[], phrase: string}} PhraseDite */
/** Les phrases d'une sorte : une par jour, et une seule pour les jours qui diraient la même chose. @param {SorteDeRemarque} sorte
 *  @param {Remarque[]} remarques @returns {PhraseDite[]} */
function phrasesDUneSorte(sorte, remarques) {
  /** @type {Map<string, Set<string>>} */
  const nomsParJour = new Map(),
    /** @type {Map<string, {noms: string[], jours: string[]}>} */
    reunies = new Map();
  for (const { jour, quoi } of remarques.filter(chacune => chacune.sorte === sorte)) {
    // un changement est déjà une phrase entière : il ne se réunit pas aux autres du même jour
    const cle = sorte === "changement" ? `${jour} ${quoi}` : jour;
    nomsParJour.set(cle, (nomsParJour.get(cle) ?? new Set()).add(quoi));
  }
  for (const [cle, noms] of nomsParJour) {
    const [jour] = cle.split(" "),
      reunie = reunies.get([...noms].join()) ?? { noms: [...noms], jours: [] };
    if (jour) reunie.jours.push(nomDuJour(jour));
    reunies.set([...noms].join(), reunie);
  }
  return [...reunies.values()].map(({ noms, jours }) => ({
    sorte,
    jours,
    phrase: PHRASES[sorte](jours.join(", "), nommer(noms), noms.length > 1),
  }));
}

/** Les remarques en phrases, suivies des conseils qui vont avec. @param {Remarque[]} remarques
 *  @returns {string} vide s'il n'y a rien */
function phrasesDesRemarques(remarques) {
  const phrases = /** @type {SorteDeRemarque[]} */ (Object.keys(PHRASES)).flatMap(sorte =>
      phrasesDUneSorte(sorte, remarques)
    ),
    reste = phrases.length - PHRASES_AU_PLUS,
    dites = reste > 1 ? phrases.slice(0, PHRASES_AU_PLUS) : phrases,
    message = dites.map(({ phrase }) => phrase);
  if (reste > 1) {
    const jours = [...new Set(phrases.slice(PHRASES_AU_PLUS).flatMap(suivante => suivante.jours))].join(", ");
    message.push(`Et ${reste} autres points${jours && ` (${jours})`}.`);
  }
  for (const [sorte, conseil] of Object.entries(CONSEILS))
    if (dites.some(dite => dite.sorte === sorte)) message.push(conseil);
  return message.join(" ");
}

export { remarque, phrasesDesRemarques };
