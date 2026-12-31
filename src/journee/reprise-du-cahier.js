/* Reprendre un jour lu dans un cahier journal Word : ses activités, rapprochées de celles que Glacis connaît, donnent le plan à
   enregistrer, les lignes à retenir pour la prochaine lecture, et ce qu'il faut en dire.
   Couche : fonctions (journee/), sans écran ni écriture. Emploie le rapprochement (connu-du-jour.js), les horaires et la
     présence (completer-cahier-journal.js), la comparaison avec la dernière lecture (ecart-du-cahier.js) et le modèle
     (edt-modele.js, glisser-creneaux.js) ; employé par la relecture d'un cahier (relecture-du-cahier.js).
   Données : aucune en propre ; lit les jours préparés et l'emploi du temps.
   Accroches : aucune.
   Pourquoi ainsi : un cahier relu tout seul ne reprend que ce qui a changé dans le Word depuis sa dernière lecture ; une
     activité préparée dans Glacis reste donc comme elle est. Un cahier importé par un geste est suivi en entier. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { completerLesHoraires, lireLesPresences } from "./completer-cahier-journal.js";
import {
  activiteReprise,
  associer,
  changementsADire,
  estDeLaClasse,
  lignesDansLeWord,
  niveauNonDit,
  niveauxEcrits,
  planConnu,
} from "./connu-du-jour.js";
import {
  comparer,
  ditAutreChose,
  ditParGlacis,
  ditParLeWord,
  jointA,
  jointDansGlacis,
  ligneARetenir,
  NOMS_DES_COLONNES,
  riensDeNeuf,
  travailleeDansGlacis,
  travailRemplace,
} from "./ecart-du-cahier.js";
import { edtType } from "./edt-modele.js";
import { Creneaux } from "./glisser-creneaux.js";
import { semaineTypeDuJour } from "./lecture-cahier-journal.js";
import { remarque } from "./remarques-de-lecture.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** @typedef {import("./connu-du-jour.js").Correspondance} Correspondance */
/** @typedef {import("./ecart-du-cahier.js").LigneRetenue} LigneRetenue */
/** @typedef {import("./ecart-du-cahier.js").ColonneSuivie} ColonneSuivie */
/** @typedef {import("./remarques-de-lecture.js").Remarque} Remarque */
/** Un jour lu et ce que Glacis en savait : avant, son plan ; type, l'emploi du temps ; sansHoraires : le Word n'en donne aucun,
 *  il ne fait donc que compléter le jour.
 *  @typedef {{jour: string, avant: CreneauDuPlan[], type: ?CreneauDuPlan[], correspondances: Correspondance[],
 *    sansHoraires: boolean, remarques: Remarque[]}} JourRapproche */
/** Comment reprendre un jour : retenues, la dernière lecture de ce jour, s'il y en a une ; toutSuivre : l'enseignant a choisi ce
 *  cahier, il est suivi en entier ; incomplet : une partie du jour n'a pas pu être lue ; sansReprendre : ce que dit le Word est
 *  seulement retenu.
 *  @typedef {{retenues?: LigneRetenue[], toutSuivre?: boolean, incomplet?: boolean, sansReprendre?: boolean}} FaconDeReprendre */
/** Un jour repris : le plan à enregistrer (rien si le Word n'a rien de nouveau), les lignes à retenir, ce qu'il faut dire, et,
 *  s'il est seulement retenu, si le Word y dit autre chose que Glacis.
 *  @typedef {{plan: ?CreneauDuPlan[], lignes: string[], remarques: Remarque[], differe?: boolean}} JourRepris */

/** La source d'un jour lu dans un cahier journal Word : son début, puis le nom du fichier. */
const SOURCE_CAHIER = "Cahier journal : ";
/** Vrai si l'enseignant a préparé ou changé ce jour dans Glacis : tout ne vient pas d'un cahier ni de l'emploi du temps.
 *  @param {string} jour « AAAA-MM-JJ » */
function travailleDansGlacis(jour) {
  const prepare = Store.get("cj").jours?.[jour];
  return !!prepare?.plan?.length && (!prepare.source?.startsWith(SOURCE_CAHIER) || prepare.source.includes("(modifié"));
}

/** Rapproche les activités lues un jour de celles que Glacis connaît, puis complète leurs horaires et lit leur présence. Un
 *  cahier sans horaires peut nommer une activité de la semaine type que le jour préparé n'a plus : elle y revient.
 *  @param {string} jour « AAAA-MM-JJ » @param {CreneauLu[]} lues @param {LigneRetenue[]} [retenues] @returns {JourRapproche} */
function rapprocher(jour, lues, retenues) {
  const avant = planConnu(jour, true),
    prevues = /** @type {CreneauDuPlan[]} */ (semaineTypeDuJour(jour)),
    sansHoraires = !lues.some(({ debut }) => debut) && avant.length > 0,
    absente = (/** @type {CreneauDuPlan} */ prevue) =>
      !avant.some(
        ({ id, titre }) => (id && id === prevue.id) || texteDeRecherche(titre) === texteDeRecherche(prevue.titre)
      ),
    rapproche = {
      jour,
      avant,
      type: edtType(dateDuTexte(jour)),
      correspondances: associer(
        structuredClone(lues),
        sansHoraires ? [...avant, ...prevues.filter(absente)] : avant,
        retenues
      ),
      sansHoraires,
      remarques: /** @type {Remarque[]} */ ([]),
    };
  completerLesHoraires(rapproche);
  lireLesPresences(rapproche);
  return rapproche;
}

/** La même activité dans l'emploi du temps. @param {CreneauDuPlan} activite @param {?CreneauDuPlan[]} type */
const prevueDans = ({ id }, type) => type?.find(prevue => prevue.id && prevue.id === id);
/** La même ligne dans l'emploi du temps (même activité, même niveau), pour savoir ce que Glacis y a changé.
 *  @param {CreneauDuPlan} activite @param {CreneauDuPlan} ligne @param {?CreneauDuPlan[]} type */
function ditParLEmploiDuTemps(activite, ligne, type) {
  const prevue = prevueDans(activite, type),
    siennes = prevue ? lignesDansLeWord(prevue, niveauxClasse()) : [],
    sienne = siennes.find(({ niveau }) => (niveau || "") === (ligne.niveau || "")) ?? siennes[0];
  return sienne ? ditParGlacis(sienne, type) : {};
}

/** L'activité lue, réduite à ce qu'il faut reprendre ; pour le reste, elle dit ce que Glacis a déjà.
 *  @param {CreneauLu} lue @param {CreneauDuPlan} ligne @param {ColonneSuivie[]} neuves @returns {CreneauLu} */
function seulementLeNeuf(lue, ligne, neuves) {
  const garde = (/** @type {string} */ colonne) => neuves.includes(/** @type {ColonneSuivie} */ (colonne)),
    /** @type {CreneauLu & Record<string, unknown>} */
    reduite = { ...lue, vides: lue.vides?.filter(champ => champ === "type" || garde(champ)) };
  if (!garde("horaire")) Object.assign(reduite, { debut: ligne.debut, fin: ligne.fin });
  if (!garde("titre")) reduite.titre = ligne.titre;
  if (!garde("presence")) delete reduite.enseignant;
  for (const champ of ["niveau", "parallele", "detail", "contenu", "materiel", "diff"])
    if (!garde(champ)) delete reduite[champ];
  return reduite;
}

/** Ce que Glacis et la dernière lecture savaient d'une ligne reconnue. @param {JourRapproche} rapproche
 *  @param {CreneauDuPlan} activite @param {CreneauDuPlan} ligne @param {LigneRetenue} [deja] */
const ceQuiEtaitLa = ({ jour, type }, activite, ligne, deja) => ({
  deja,
  prevu: ditParLEmploiDuTemps(activite, ligne, type),
  travaille: travailleDansGlacis(jour),
});
/** « Lecture » (séance, matériel) @param {CreneauDuPlan} ligne @param {ColonneSuivie[]} colonnes */
const casesNommees = ({ titre }, colonnes) =>
  `« ${titre} » (${colonnes.map(colonne => NOMS_DES_COLONNES[colonne]).join(", ")})`;

/** Garde de chaque activité lue ce que Glacis ne savait pas, et note ce que les deux ont changé.
 *  @param {JourRapproche} rapproche @returns {{correspondances: Correspondance[], nombre: number}} les activités réduites à ce
 *  qu'il faut reprendre, et le nombre de cases reprises */
function garderLeNeuf(rapproche) {
  const { jour, type, correspondances, remarques } = rapproche;
  let nombre = 0;
  const reduites = correspondances.map(correspondance => {
    const { lue, connue, deja } = correspondance;
    if (!connue) return correspondance;
    const { activite, ligne } = connue,
      dit = ditParLeWord(lue, type, activite.id),
      avant = ceQuiEtaitLa(rapproche, activite, ligne, deja),
      { neuves, disputees } = comparer(dit, ditParGlacis({ ...ligne, id: activite.id }, type), avant);
    nombre += neuves.length;
    // un cahier jamais lu, sur un jour que personne n'a préparé, dit aussi ce que font les autres niveaux
    if (!deja && !avant.travaille && dit.niveau !== undefined) neuves.push("niveau");
    if (disputees.length) remarques.push(remarque("dispute", jour, casesNommees(ligne, disputees)));
    return { ...correspondance, lue: seulementLeNeuf(lue, ligne, neuves) };
  });
  return { correspondances: reduites, nombre };
}
/** Dit ce qu'un cahier suivi en entier a remplacé du travail fait dans Glacis. @param {JourRapproche} rapproche
 *  @param {Map<Correspondance, CreneauDuPlan>} reprises l'activité enregistrée pour chaque ligne reprise */
function direCeQuiEstRemplace(rapproche, reprises) {
  const { jour, type, remarques } = rapproche;
  for (const [{ lue, connue, deja }, reprise] of reprises) {
    if (!connue) continue;
    const { activite, ligne } = connue,
      dit = ditParLeWord(lue, type, activite.id),
      connu = ditParGlacis({ ...ligne, id: activite.id }, type),
      obtenu = ditParGlacis({ ...reprise, id: activite.id }, type),
      avant = ceQuiEtaitLa(rapproche, activite, ligne, deja),
      // un cahier jamais lu a sa façon de nommer les activités : un autre titre n'y remplace rien
      remplacees = travailRemplace(dit, { connu, obtenu }, avant).filter(colonne => deja || colonne !== "titre");
    if (remplacees.length) remarques.push(remarque("remplacee", jour, casesNommees(ligne, remplacees)));
  }
}

/* ---------- ce que le Word n'a plus ---------- */

/** Ce que Glacis connaît et que le Word n'a pas : une activité, ou la seule ligne d'un de ses niveaux.
 *  @typedef {{activite: CreneauDuPlan, ligne: CreneauDuPlan}} LigneAbsente */

/** Les activités de Glacis que le Word n'a pas, et, pour une activité qui a une ligne par niveau, les lignes qui lui manquent.
 *  @param {JourRapproche} rapproche @returns {LigneAbsente[]} */
function lignesAbsentes({ avant, correspondances }) {
  return avant.flatMap(activite => {
    const siennes = correspondances.flatMap(({ connue, ecartee }) =>
      connue?.activite === activite && !ecartee ? [connue] : []
    );
    if (!siennes.length) return [{ activite, ligne: activite }];
    return lignesDansLeWord(activite, niveauxClasse())
      .filter(
        (ligne, rang) => !siennes.some(sienne => (rang ? sienne.ligne.niveau === ligne.niveau : sienne.principale))
      )
      .map(ligne => ({ activite, ligne }));
  });
}

/** Parmi les lignes absentes, celles dont le Word ne dit rien : elles n'en ont pas été retirées, elles restent sans qu'on le
 *  dise. @param {LigneAbsente[]} absentes @param {JourRapproche} rapproche @param {FaconDeReprendre} facon */
function nonDites(absentes, { correspondances, sansHoraires }, { incomplet }) {
  /* le Word n'écrit pas les niveaux que la classe n'a pas ; sans colonne « Niveau », il ne dit rien des autres que le premier */
  const sansNiveaux = correspondances.every(({ lue }) => niveauNonDit(lue)),
    /* un Word sans horaires complète le jour : il n'en retire aucune activité ; une ligne qu'on n'a pas su placer peut être
       celle qui manque */
    completeSeulement = sansHoraires || correspondances.some(({ ecartee }) => ecartee);
  return absentes.filter(
    ({ activite, ligne }) =>
      incomplet ||
      (completeSeulement && ligne === activite) ||
      !estDeLaClasse(ligne) ||
      (sansNiveaux && !!ligne.niveau && ligne.niveau !== niveauxClasse()[0])
  );
}
/** Vrai si une ligne retenue est celle que désigne une ligne absente. @param {LigneAbsente} absente */
const designeParUneRetenue =
  ({ activite, ligne }) =>
  (/** @type {LigneRetenue} */ { id, niveau }) =>
    !!id && id === activite.id && (ligne === activite || niveau === ligne.niveau);

/** Trie ce que le Word n'a pas : gardé quand il n'en dit rien, ou quand c'est un travail fait dans Glacis (on le dit) ; retiré
 *  sinon. @param {{absentes: LigneAbsente[], tues: LigneAbsente[]}} listes tues : celles dont le Word ne dit rien
 *  @param {JourRapproche} rapproche @param {FaconDeReprendre} facon
 *  @returns {{gardees: LigneAbsente[], retirees: LigneAbsente[]}} */
function trierLesAbsentes({ absentes, tues }, rapproche, { retenues, toutSuivre }) {
  const { jour, type, remarques } = rapproche;
  /** Vrai si cette ligne a été préparée ou changée dans Glacis depuis la dernière lecture (sans elle, par rapport à l'emploi du
   *  temps). @param {LigneAbsente} absente @param {LigneRetenue[]} [siennes] ce que le Word en disait */
  const preparee = ({ activite, ligne }, siennes = []) =>
    lignesDansLeWord(ligne, niveauxClasse()).some(chacune => {
      const deja = siennes.find(({ niveau }) => niveau === (chacune.niveau || "")) ?? siennes[0];
      return travailleeDansGlacis(
        ditParGlacis({ ...chacune, id: activite.id }, type),
        ceQuiEtaitLa(rapproche, activite, chacune, deja)
      );
    });
  /** Un document joint, un lieu… reste avec l'activité quand seule la ligne d'un de ses niveaux manque.
   *  @param {LigneAbsente} absente @param {LigneRetenue[]} [siennes] */
  const porteDuNeuf = ({ activite, ligne }, [deja] = []) =>
    ligne === activite &&
    jointDansGlacis(activite, { deja, prevue: prevueDans(activite, type), travaille: travailleDansGlacis(jour) });
  /** @param {LigneAbsente} absente */
  const aGarder = absente => {
    if (tues.includes(absente)) return true;
    // une activité qui part avec un document ou un lieu est déjà dite (changementsADire)
    if (toutSuivre && absente.ligne === absente.activite && jointA(absente.activite)) return false;
    const siennes = retenues?.filter(designeParUneRetenue(absente)),
      ajouteeDansGlacis = !!siennes && !siennes.length;
    if (ajouteeDansGlacis && !toutSuivre) return true;
    if (!ajouteeDansGlacis && !preparee(absente, siennes) && (toutSuivre || !porteDuNeuf(absente, siennes)))
      return false;
    remarques.push(remarque(toutSuivre ? "remplacee" : "gardee", jour, `« ${absente.ligne.titre} »`));
    return !toutSuivre;
  };
  /** @type {{gardees: LigneAbsente[], retirees: LigneAbsente[]}} */
  const triees = { gardees: [], retirees: [] };
  for (const absente of absentes) triees[aGarder(absente) ? "gardees" : "retirees"].push(absente);
  return triees;
}

/* ---------- le jour repris ---------- */

/** Une ligne qui n'a pas à être reprise : on ne sait pas la placer, ou elle dit comme la dernière fois et son activité a été
 *  retirée dans Glacis depuis. @param {Correspondance} correspondance @param {JourRapproche} rapproche
 *  @param {FaconDeReprendre} facon */
const resteDeCote = ({ lue, connue, deja, ecartee }, { avant, type }, { toutSuivre }) =>
  ecartee ||
  (!toutSuivre && !!deja && !(connue && avant.includes(connue.activite)) && riensDeNeuf(ditParLeWord(lue, type), deja));

/** Les activités du jour repris : celles du Word, posées sur ce que Glacis savait, puis celles qu'on garde.
 *  @param {Correspondance[]} correspondances @param {{gardees: LigneAbsente[], retirees: LigneAbsente[]}} triees
 *  @returns {{lues: CreneauDuPlan[], gardees: CreneauDuPlan[]}} */
function activitesDuJour(correspondances, { gardees, retirees }) {
  /** L'activité que le Word donne pour toute la classe : ses niveaux restent avec elle. @param {CreneauDuPlan} activite */
  const donneeEntiere = activite => correspondances.some(({ connue }) => connue?.ligne === activite),
    niveauxDe = (/** @type {LigneAbsente[]} */ lignes, /** @type {CreneauDuPlan|undefined} */ activite) =>
      lignes.filter(absente => absente.activite === activite).map(({ ligne }) => ligne.niveau || "");
  const lues = correspondances.map(correspondance => {
    const activite = correspondance.connue?.activite,
      restent = niveauxDe(gardees, activite),
      ecrits = [...niveauxEcrits(correspondance, correspondances), ...niveauxDe(retirees, activite)];
    return activiteReprise(
      correspondance,
      ecrits.filter(niveau => !restent.includes(niveau))
    );
  });
  return {
    lues: /** @type {CreneauDuPlan[]} */ (lues),
    gardees: gardees
      .filter(({ activite, ligne }) => ligne === activite || !donneeEntiere(activite))
      .map(({ ligne }) => structuredClone(ligne)),
  };
}

/** Les activités qui ont perdu une ligne, avec ce qu'elles gardaient et qu'aucune autre de leurs lignes ne garde : en cours double,
 *  le lieu et les documents restent avec la ligne de l'autre niveau, la fiche non.
 *  @param {LigneAbsente[]} retirees @param {Array<{activite?: CreneauDuPlan, ligne: CreneauDuPlan}>} restent
 *  @returns {CreneauDuPlan[]} */
function sansCeQuiReste(retirees, restent) {
  return [...new Set(retirees.map(({ activite }) => activite))].map(activite => {
    const siennes = restent.filter(({ activite: origine }) => origine === activite).map(({ ligne }) => ligne),
      gardees = siennes.flatMap(({ ressources = [] }) => ressources.map(ressource => JSON.stringify(ressource)));
    return {
      ...activite,
      ressources: activite.ressources?.filter(ressource => !gardees.includes(JSON.stringify(ressource))),
      lieu: siennes.some(({ lieu }) => lieu) ? undefined : activite.lieu,
      intervenant: siennes.some(({ intervenant }) => intervenant) ? undefined : activite.intervenant,
    };
  });
}

/** Les lignes à retenir pour la prochaine lecture : celles qui sont lues, et celles d'avant que le Word n'a pas pour autant
 *  retirées. @param {JourRapproche} rapproche @param {FaconDeReprendre} facon @param {LigneAbsente[]} tues les lignes absentes
 *  dont le Word ne dit rien @param {Map<Correspondance, CreneauDuPlan>} [reprises] l'activité enregistrée pour chaque ligne reprise */
function lignesARetenir({ correspondances, type }, { retenues = [], incomplet }, tues, reprises) {
  const nonRetrouvees = retenues.filter(
    retenue =>
      !correspondances.some(({ deja }) => deja === retenue) &&
      (incomplet || tues.some(absente => designeParUneRetenue(absente)(retenue)))
  );
  return [
    ...correspondances.map(correspondance => {
      const { lue, connue, deja, ecartee, horaireNonDit } = correspondance,
        connueAvant = connue ? { id: connue.activite.id, niveau: connue.ligne.niveau } : (deja ?? {});
      return ligneARetenir(reprises?.get(correspondance) ?? connueAvant, ditParLeWord(lue, type, connue?.activite.id), {
        deja,
        activite: connue?.activite,
        horaireChoisi: ecartee || (connue && !horaireNonDit) ? undefined : `${lue.debut}-${lue.fin}`,
      });
    }),
    ...nonRetrouvees.map(retenue => ligneARetenir(retenue, {}, { deja: retenue })),
  ];
}

/** Retient un jour lu sans rien en reprendre. @param {JourRapproche} rapproche @param {FaconDeReprendre} facon
 *  @param {LigneAbsente[]} tues @returns {JourRepris} */
function seulementRetenir(rapproche, facon, tues) {
  const { correspondances, type } = rapproche,
    differe = correspondances.some(
      ({ lue, connue }) =>
        !connue ||
        ditAutreChose(
          ditParLeWord(lue, type, connue.activite.id),
          ditParGlacis({ ...connue.ligne, id: connue.activite.id }, type)
        )
    );
  return { plan: null, lignes: lignesARetenir(rapproche, facon, tues), remarques: [], differe };
}

/** Le plan d'un jour lu, et ce qu'il faut en retenir et en dire.
 *  @param {string} jour « AAAA-MM-JJ » @param {CreneauLu[]} lues @param {FaconDeReprendre} [facon] @returns {JourRepris} */
function reprendreLeJour(jour, lues, facon = {}) {
  const { retenues, toutSuivre } = facon,
    rapproche = rapprocher(jour, lues, retenues),
    { avant, remarques } = rapproche,
    absentes = lignesAbsentes(rapproche),
    tues = nonDites(absentes, rapproche, facon);
  if (facon.sansReprendre) return seulementRetenir(rapproche, facon, tues);
  const aReprendre = rapproche.correspondances.filter(correspondance => !resteDeCote(correspondance, rapproche, facon)),
    { correspondances, nombre } = toutSuivre
      ? { correspondances: aReprendre, nombre: 0 }
      : garderLeNeuf({ ...rapproche, correspondances: aReprendre }),
    triees = trierLesAbsentes({ absentes, tues }, rapproche, facon),
    ajoutee = aReprendre.some(({ connue }) => !connue || !avant.includes(connue.activite)),
    aDuNeuf = nombre > 0 || triees.retirees.length > 0 || ajoutee,
    // un cahier jamais lu devient celui du jour, sauf si l'enseignant l'a préparé dans Glacis
    devientCeluiDuJour = toutSuivre || !(retenues || travailleDansGlacis(jour));
  if (!(devientCeluiDuJour ? aReprendre.length : aDuNeuf))
    return { plan: null, lignes: lignesARetenir(rapproche, facon, tues), remarques };
  const activites = activitesDuJour(correspondances, triees),
    plan = Creneaux.ids([...activites.lues, ...activites.gardees], avant),
    reprises = new Map(aReprendre.map((correspondance, rang) => [correspondance, activites.lues[rang]])),
    restent = [
      ...aReprendre.map(({ connue }, rang) => ({ activite: connue?.activite, ligne: activites.lues[rang] })),
      ...triees.gardees,
    ],
    changements = changementsADire(jour, correspondances, sansCeQuiReste(triees.retirees, restent));
  if (toutSuivre) direCeQuiEstRemplace(rapproche, reprises);
  remarques.push(...changements.map(phrase => remarque("changement", jour, phrase)));
  return { plan, lignes: lignesARetenir(rapproche, facon, tues, reprises), remarques };
}

export { SOURCE_CAHIER, travailleDansGlacis, reprendreLeJour };
