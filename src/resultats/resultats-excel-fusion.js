/* Résultats ↔ classeur Excel : la règle de fusion. Pour chaque case lue dans le classeur, elle compare trois valeurs : ce que
   dit le classeur, ce que dit Glacis, et ce que le classeur disait la dernière fois que Glacis l'a écrit ou relu.
   Couche : fonctions (resultats/). Emploie resultats-excel-trace.js.
   Données : aucune : rend une décision, ne change rien.
   Accroches : aucune.
   Pourquoi ainsi : la règle tient en un seul endroit, sans fichier ni écran, et se vérifie donc entièrement. Elle protège la
     note de Glacis : une case vide n'efface jamais rien ; une valeur du classeur n'en remplace une de Glacis que si
     le classeur avait bien montré celle-ci. Tout le reste est gardé dans Glacis et mis à vérifier. */
import { jetonDeLaValeur, jetonDuRepere } from "./resultats-excel-trace.js";

/** @typedef {import("./resultats-excel-trace.js").TraceDuClasseur} TraceDuClasseur */
/** @typedef {import("./resultats-excel-trace.js").CopieSuivie} CopieSuivie */
/** Une case lue dans le classeur : son repère (ce qu'elle dit de Glacis), sa place (la case elle-même : une feuille recopiée dit deux
 *  fois la même chose), sa valeur comparable (« » : vide), ce qu'on y lit (`vue`) ; `refus` si Glacis ne peut rien en faire (élève
 *  inconnu…), `coupee` : ce que le livret peut garder d'un texte trop long, `cible` : son repère avec la lettre du découpage
 *  que la ligne nomme.
 *  @typedef {{repere: string, place: string, eleve: string, lieu: string, valeur: string, vue: string, refus?: string,
 *    coupee?: string, cible?: string}} CaseLue */
/** Ce qu'on fait d'une case : rien (« pareil » des deux côtés, « garder » celle de Glacis sans rien dire), « prendre » celle du
 *  classeur, garder celle de Glacis et le dire (« vide » : la case a été vidée ; « refuser » : à vérifier). Une case prise peut laisser
 *  à vérifier la valeur qu'elle remplace : `pourquoi` le dit.
 *  @typedef {"pareil" | "garder" | "prendre" | "vide" | "refuser"} SortDeLaCase */
/** Ce qui est décidé pour une case, et pourquoi. @typedef {{sort: SortDeLaCase, pourquoi: string}} DecisionPourLaCase */
/** Ce que ce classeur a déjà dit : `montrait`, cette valeur est la dernière que la case partageait avec Glacis ; `rienDeNeuf`, la case
 *  n'a pas changé depuis, ou c'est une vieille copie ; `estDepassee`, le fichier est plus ancien que la valeur déjà reprise de cette
 *  case ; `dejaDite`, elle a déjà partagé cette valeur avec Glacis ; `estCorrigee`, l'enseignant vient d'y taper une valeur que ce
 *  classeur n'avait jamais dite ; `connait`, il a déjà dit la valeur qui a cette empreinte ; `oublie`, Glacis ne sait plus ce qu'il a
 *  déjà repris de ce classeur.
 *  @typedef {{dejaDite: (caseLue: CaseLue) => boolean, montrait: (caseLue: CaseLue, valeur: string) => boolean,
 *    rienDeNeuf: (caseLue: CaseLue) => boolean, estDepassee: (caseLue: CaseLue) => boolean, estCorrigee: (caseLue: CaseLue) => boolean,
 *    connait: (empreinte: string) => boolean, oublie: boolean}} MemoireDuClasseur */

/** Pourquoi une case du classeur n'a pas remplacé celle de Glacis, tel que l'enseignant le lit. */
const POURQUOI = Object.freeze({
  deuxCotes: "changé aussi dans Glacis",
  sansTrace: "différent de Glacis, sans savoir lequel est le plus récent",
  depassee: "plus ancien que ce que Glacis a déjà repris de ce classeur",
  revenue: "la case d'Excel est revenue à ce qu'elle disait avant",
  coupee: "texte plus long que le livret ne le permet : Glacis n'en garde que le début",
});

/** Ce que ce classeur a déjà dit de chaque case : la trace écrite avec lui, puis ce que Glacis y a lu depuis.
 *  @param {string} cle la clé des empreintes @param {TraceDuClasseur} trace @param {CopieSuivie} copie @param {number} quand la date du
 *    fichier qu'on lit : plus ancien que le dernier repris, ce qu'il répète est dépassé ; plus récent, c'est une correction
 *  @returns {MemoireDuClasseur} */
function memoireDuClasseur(cle, trace, copie, quand) {
  const partagees = (/** @type {CaseLue} */ { repere, place }) => [
    trace.valeurs.get(jetonDuRepere(cle, repere)) ?? "",
    ...(copie.reprises[jetonDuRepere(cle, place)] || []),
  ];
  const jetonDe = (/** @type {CaseLue} */ { repere }, /** @type {string} */ valeur) =>
    jetonDeLaValeur(cle, repere, valeur);
  const montrait = (/** @type {CaseLue} */ caseLue, /** @type {string} */ valeur) =>
      partagees(caseLue).at(-1) === jetonDe(caseLue, valeur),
    dejaDite = (/** @type {CaseLue} */ caseLue) => partagees(caseLue).includes(jetonDe(caseLue, caseLue.valeur)),
    refusees = (/** @type {CaseLue} */ { place }) => copie.refusees[jetonDuRepere(cle, place)] || [],
    dejaRefusee = (/** @type {CaseLue} */ caseLue) => refusees(caseLue).includes(jetonDe(caseLue, caseLue.valeur)),
    /* une empreinte vaut pour un repère : même si la feuille a été renommée depuis, on sait que la valeur n'est pas nouvelle */
    connues = new Set([copie.reprises, copie.refusees].flatMap(dictionnaire => Object.values(dictionnaire).flat())),
    ancien = quand < copie.quand;
  return {
    montrait,
    dejaDite,
    connait: empreinte => connues.has(empreinte),
    oublie: !!copie.oublie,
    rienDeNeuf: caseLue =>
      montrait(caseLue, caseLue.valeur) ||
      refusees(caseLue).at(-1) === jetonDe(caseLue, caseLue.valeur) ||
      (ancien && (dejaDite(caseLue) || dejaRefusee(caseLue))),
    estDepassee: caseLue => ancien && partagees(caseLue).length > 1,
    estCorrigee: caseLue =>
      !!caseLue.valeur && !ancien && !dejaDite(caseLue) && !connues.has(jetonDe(caseLue, caseLue.valeur)),
  };
}

/** Pourquoi une valeur nouvelle du classeur ne remplace pas celle de Glacis ; « » si elle peut la remplacer.
 *  @param {CaseLue} caseLue @param {string} actuelle @param {MemoireDuClasseur | null} memoire @param {boolean} aLaMain une copie choisie à la
 *    main ne ramène pas une valeur que Glacis a déjà vue changer dans ce classeur : c'est la copie qui est en retard */
function raisonDeGarder(caseLue, actuelle, memoire, aLaMain) {
  if (memoire?.oublie) return POURQUOI.sansTrace; // même pour une case vide : l'enseignant a pu y effacer cette valeur dans Glacis
  if (!actuelle) return "";
  if (!memoire) return POURQUOI.sansTrace;
  if (!memoire.montrait(caseLue, actuelle)) return POURQUOI.deuxCotes;
  return memoire.estDepassee(caseLue) || (aLaMain && memoire.dejaDite(caseLue)) ? POURQUOI.depassee : "";
}
/** Ce qu'on fait d'une case du classeur.
 *  @param {CaseLue} caseLue @param {string} actuelle la valeur de Glacis (« » : vide)
 *  @param {MemoireDuClasseur | null} memoire null : ce classeur ne porte pas de trace qu'on puisse vérifier
 *  @param {boolean} aLaMain l'enseignant a choisi lui-même ce fichier : il remplit aussi les cases vides de Glacis
 *  @returns {DecisionPourLaCase} */
function sortDeLaCase(caseLue, actuelle, memoire, aLaMain) {
  const { valeur, refus } = caseLue,
    rienDeNeuf = !!memoire?.rienDeNeuf(caseLue);
  if (refus) return { sort: rienDeNeuf ? "garder" : "refuser", pourquoi: refus };
  if (valeur === actuelle) return { sort: "pareil", pourquoi: "" };
  if (aLaMain && !actuelle) return { sort: "prendre", pourquoi: "" };
  if (rienDeNeuf) return { sort: "garder", pourquoi: "" };
  // sans trace, on ne sait pas si la case a été vidée ou si le classeur est en retard : rien à annoncer
  if (!valeur) return { sort: memoire ? "vide" : "garder", pourquoi: "" };
  const pourquoi = raisonDeGarder(caseLue, actuelle, memoire, aLaMain);
  if (pourquoi) return { sort: "refuser", pourquoi };
  // l'enseignant est revenu en arrière, ou une vieille copie a été réenregistrée : la valeur remplacée reste à vérifier
  return { sort: "prendre", pourquoi: actuelle && memoire?.dejaDite(caseLue) ? POURQUOI.revenue : "" };
}

export { POURQUOI, memoireDuClasseur, sortDeLaCase };
