/* Relire un jour depuis un cahier journal Word sans rien perdre : le Word dit les heures, les titres et les textes de ses
   colonnes ; tout le reste (documents joints, lieu, intervenant, matière choisie…) vient de ce que Glacis savait du jour.
   Couche : fonctions (journee/), sans écran. Emploie le modèle (edt-modele.js), ce que disait la dernière lecture
     (ecart-du-cahier.js), les niveaux de la classe et le socle ; employé par la reprise d'un jour (reprise-du-cahier.js),
     l'enregistrement du cahier journal (cahier-journal.js : planConnu) et l'écriture du fichier Word
     (cahier-journal-word.js : lignesDansLeWord).
   Données : aucune en propre ; lit les jours préparés et l'emploi du temps.
   Accroches : aucune.
   Pourquoi ainsi : on part de l'activité connue et on y pose ce que le Word dit, au lieu d'énumérer ce qu'il faut garder.
     Un champ ajouté demain à une activité est donc gardé sans rien changer ici. Une colonne absente du Word ne dit rien ;
     une colonne présente mais vide a été vidée par l'enseignant (« vides », lecture-cahier-journal.js). */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, majuscule, texteDeRecherche } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { ditParLeWord, enUneLigne, etaitRemplie, lignesContinuees, riensDeNeuf } from "./ecart-du-cahier.js";
import { edtType, planComplet, typesActivites } from "./edt-modele.js";
import { pictogrammeChoisi } from "./pictogramme-du-creneau.js";
import { avecCetAutreContenu, sansSaFiche } from "./seance-preparee.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** Une ligne où chercher une activité lue : la ligne telle que le Word l'écrit, et l'activité de Glacis d'où elle vient (la
 *  même, sauf quand chaque niveau a sa ligne) ; principale : la ligne du premier niveau, ou l'activité entière.
 *  @typedef {{ligne: CreneauDuPlan, activite: CreneauDuPlan, principale: boolean}} LigneConnue */
/** Une activité lue et la ligne qui lui correspond ; deja : cette ligne du Word, telle qu'à la dernière lecture ; renommee :
 *  retrouvée par ses heures, sous un autre titre ; ecartee : on ne sait pas la placer, elle n'est pas reprise ; horaireNonDit : sa
 *  case Horaire est vide ou mal écrite ; horaireChoisi : Glacis lui a donné un horaire, à vérifier.
 *  @typedef {{lue: CreneauLu, connue?: LigneConnue, deja?: import("./ecart-du-cahier.js").LigneRetenue, renommee?: boolean,
 *    ecartee?: boolean, horaireNonDit?: boolean, horaireChoisi?: boolean}} Correspondance */

/** Ce que Glacis savait d'un jour : le jour préparé, sinon l'emploi du temps. Un cahier journal est à l'enseignant : il se
 *  compare à son plan à lui, jamais à la journée changée par un remplaçant.
 *  @param {string} jour « AAAA-MM-JJ » @param {boolean} [deLEnseignant] le plan de l'enseignant, sans le remplaçant
 *  @returns {CreneauDuPlan[]} */
function planConnu(jour, deLEnseignant = false) {
  const date = dateDuTexte(jour),
    prepare = Store.get("cj").jours?.[jour]?.plan,
    affiche = deLEnseignant && TravailRemplacant.programme(jour) ? null : planComplet(date);
  return affiche || (prepare?.length ? prepare : edtType(date)) || [];
}

/** Ce que font, à la place de l'activité, des niveaux dont le Word n'a pas la ligne ; rien s'il n'en reste aucun.
 *  @param {CreneauDuPlan} creneau @param {string[]} ecrits les niveaux qui ont leur ligne */
function variantesSans({ variantesParNiveau = {} }, ecrits) {
  const restent = Object.entries(variantesParNiveau).filter(([niveau]) => !ecrits.includes(niveau));
  return restent.length ? Object.fromEntries(restent) : undefined;
}

/** Les lignes qu'une activité occupe dans le Word d'une classe à plusieurs niveaux : une seule, ou une par niveau dès que l'un
 *  d'eux y fait autre chose. Ce qu'il fait suit alors sa ligne : ni la fiche, ni la suite reportée de la classe.
 *  @param {CreneauDuPlan} creneau @param {string[]} niveaux ceux de la classe @returns {CreneauDuPlan[]} */
function lignesDansLeWord(creneau, niveaux) {
  const variantes = creneau.variantesParNiveau || {};
  const [premier, ...autres] = niveaux;
  if (creneau.niveau || !autres.some(niveau => variantes[niveau])) return [creneau];
  const commune = { ...creneau, variantesParNiveau: undefined, id: undefined };
  return [
    { ...creneau, variantesParNiveau: variantesSans(creneau, autres), niveau: premier },
    ...autres.map(niveau => (variantes[niveau] ? ligneDeLaVariante(creneau, niveau) : { ...commune, niveau })),
  ];
}
/** La ligne d'un niveau qui fait autre chose que la classe. @param {CreneauDuPlan} creneau @param {string} niveau
 *  @returns {CreneauDuPlan} */
function ligneDeLaVariante(creneau, niveau) {
  const variante = creneau.variantesParNiveau?.[niveau] || {};
  return {
    ...avecCetAutreContenu({ ...sansSaFiche(creneau), report: undefined }, variante),
    id: undefined,
    variantesParNiveau: undefined,
    titre: variante.titre || creneau.titre,
    detail: variante.detail,
    contenu: variante.contenu,
    materiel: undefined,
    diff: undefined,
    niveau,
  };
}

/* ---------- retrouver chaque activité lue ---------- */

/** Vrai si le Word ne dit pas pour quel niveau est l'activité (pas de colonne « Niveau »). @param {CreneauLu} lue */
const niveauNonDit = lue => !lue.niveau && !lue.vides?.includes("niveau");
/** @param {CreneauDuPlan} ligne @param {CreneauLu} lue */
const memeTitre = (ligne, lue) => texteDeRecherche(ligne.titre) === texteDeRecherche(lue.titre);
/** Même niveau ; sans colonne « Niveau », une ligne est pour toute la classe ou pour son premier niveau.
 *  @param {CreneauDuPlan} ligne @param {CreneauLu} lue */
const memeNiveau = (ligne, lue) =>
  (ligne.niveau || "") === (lue.niveau || "") || (niveauNonDit(lue) && ligne.niveau === niveauxClasse()[0]);
/** Une activité d'un niveau que la classe n'a pas (elle a changé de niveaux) n'est pas écrite dans le Word.
 *  @param {CreneauDuPlan} ligne */
const estDeLaClasse = ({ niveau }) => !niveau || niveauxClasse().includes(niveau);
/** @param {CreneauDuPlan} ligne @param {CreneauLu} lue */
const memesHeures = (ligne, lue) => ligne.debut === lue.debut && ligne.fin === lue.fin;

/** Toutes deux « ∥ », ou aucune ; avec un niveau, le Word n'en dit rien. @param {CreneauDuPlan} ligne @param {CreneauLu} lue */
const memeParallele = (ligne, lue) => !!lue.niveau || !!ligne.parallele === !!lue.parallele;

/** Vrai si ni le titre ni l'emploi du temps ne disent la matière d'une activité lue. @param {CreneauLu} lue */
const matiereInconnue = lue => !!lue.vides?.includes("type");
/** Une pause n'a ni séance ni matériel : une ligne qui en a est devenue autre chose. @param {CreneauLu} lue */
const estPreparee = ({ contenu, materiel, diff }) => !!(contenu || materiel || diff);

/** Vrai si deux titres différents peuvent nommer la même activité : même matière. Un titre qui ne dit pas la sienne
 *  (« Jardinage au potager ») ne la contredit pas. @param {CreneauDuPlan} ligne @param {CreneauLu} lue */
const memeMatiere = (ligne, lue) =>
  ligne.type === lue.type || (matiereInconnue(lue) && !(ligne.type === "pause" && estPreparee(lue)));
/** Une activité renommée dans le Word : mêmes heures, même niveau, même matière. @param {CreneauDuPlan} ligne
 *  @param {CreneauLu} lue */
const renommee = (ligne, lue) =>
  memesHeures(ligne, lue) && memeNiveau(ligne, lue) && memeParallele(ligne, lue) && memeMatiere(ligne, lue);

/** Les façons de reconnaître une activité, de la plus sûre à la moins sûre ; la quatrième : son niveau a changé (à la même heure, ou sans heure) ; les deux
 *  suivantes : le tableau n'a pas de colonne « Niveau », et la ligne est celle d'un autre niveau de la classe.
 *  @type {Array<(ligne: CreneauDuPlan, lue: CreneauLu) => boolean>} */
const REGLES = [
  (ligne, lue) =>
    memeTitre(ligne, lue) && memeNiveau(ligne, lue) && memesHeures(ligne, lue) && memeParallele(ligne, lue),
  (ligne, lue) => memeTitre(ligne, lue) && memeNiveau(ligne, lue) && ligne.debut === lue.debut,
  (ligne, lue) => memeTitre(ligne, lue) && memeNiveau(ligne, lue),
  (ligne, lue) => memeTitre(ligne, lue) && (ligne.debut === lue.debut || !lue.debut) && !niveauNonDit(lue),
  (ligne, lue) => memeTitre(ligne, lue) && niveauNonDit(lue) && estDeLaClasse(ligne) && memesHeures(ligne, lue),
  (ligne, lue) => memeTitre(ligne, lue) && niveauNonDit(lue) && estDeLaClasse(ligne),
  renommee,
];

/** Associe chaque activité lue à celle que Glacis connaissait : d'abord par la ligne de la dernière lecture qu'elle continue, qui
 *  désigne son activité même si Glacis l'a renommée ou déplacée depuis ; à défaut, par ce qui leur ressemble. Chaque règle passe
 *  sur toute la journée avant la suivante : une activité sûre n'est jamais prise par une autre qui lui ressemble moins.
 *  @param {CreneauLu[]} lues @param {CreneauDuPlan[]} avant
 *  @param {import("./ecart-du-cahier.js").LigneRetenue[]} [retenues] la dernière lecture de ce jour @returns {Correspondance[]} */
function associer(lues, avant, retenues = []) {
  const connues = avant.flatMap(activite => {
      const lignes = lignesDansLeWord(activite, niveauxClasse()),
        entiere = { ligne: activite, activite, principale: true };
      return lignes.length === 1
        ? [entiere]
        : [entiere, ...lignes.map((ligne, rang) => ({ ligne, activite, principale: rang === 0 }))];
    }),
    /** @type {Correspondance[]} */
    correspondances = lues.map(lue => ({ lue }));
  /** Une ligne est libre tant qu'aucune activité lue ne l'a prise ; l'activité entière et sa ligne du premier niveau ne font
   *  qu'une. @param {LigneConnue} candidate */
  const libre = candidate =>
    !correspondances.some(
      ({ connue }) =>
        connue === candidate || (connue?.activite === candidate.activite && connue.principale && candidate.principale)
    );
  /** L'activité que désigne une ligne retenue ; sans colonne « Niveau », celle du premier niveau est l'activité entière.
   *  @param {import("./ecart-du-cahier.js").LigneRetenue} retenue @param {CreneauLu} lue @returns {LigneConnue|undefined} */
  const designee = ({ id, niveau }, lue) => {
    const siennes = connues.filter(({ activite }) => id && activite.id === id),
      sienne = siennes.find(({ ligne }) => (ligne.niveau || "") === niveau);
    return !sienne || (sienne.principale && niveauNonDit(lue)) ? siennes[0] : sienne;
  };
  const dits = lues.map(lue => ditParLeWord(lue, null)),
    continuees = lignesContinuees(dits, retenues, (rang, retenue) => {
      const connue = designee(retenue, lues[rang]);
      return !connue || memeMatiere(connue.ligne, lues[rang]);
    });
  correspondances.forEach((correspondance, rang) => {
    const deja = continuees[rang],
      connue = deja && designee(deja, correspondance.lue);
    if (!deja) return;
    correspondance.deja = deja;
    if (!connue || !libre(connue)) return;
    Object.assign(correspondance, { connue, renommee: !riensDeNeuf({ titre: dits[rang].titre }, deja) });
  });
  parLesRegles(correspondances, connues, libre);
  partagerEntreNiveaux(correspondances);
  return correspondances;
}
/** Retrouve, par ce qui leur ressemble, les activités lues que la dernière lecture n'a pas désignées.
 *  @param {Correspondance[]} correspondances complétées sur place @param {LigneConnue[]} connues
 *  @param {(candidate: LigneConnue) => boolean} libre */
function parLesRegles(correspondances, connues, libre) {
  for (const regle of REGLES)
    for (const correspondance of correspondances) {
      if (correspondance.connue) continue;
      correspondance.connue = connues.find(candidate => regle(candidate.ligne, correspondance.lue) && libre(candidate));
      correspondance.renommee = regle === renommee && !!correspondance.connue;
    }
}

/** Une activité de toute la classe coupée à la main en une ligne par niveau (même titre, mêmes heures) : chacune part de la même
 *  activité, et en garde le lieu et les documents. @param {Correspondance[]} correspondances complétées sur place */
function partagerEntreNiveaux(correspondances) {
  for (const correspondance of correspondances) {
    const { lue, connue } = correspondance;
    if (connue || !lue.niveau) continue;
    const origine = correspondances.find(
      autre =>
        !!autre.connue &&
        !autre.connue.ligne.niveau &&
        !!autre.lue.niveau &&
        autre.lue.niveau !== lue.niveau &&
        memeTitre(autre.connue.ligne, lue) &&
        memesHeures(autre.connue.ligne, lue)
    );
    if (!origine?.connue) continue;
    const { activite } = origine.connue,
      ligne = { ...activite, id: undefined, variantesParNiveau: undefined, niveau: lue.niveau };
    Object.assign(correspondance, { connue: { ligne, activite, principale: false }, deja: origine.deja });
  }
}

/** Les autres niveaux de la classe dont le Word a dit ce qu'ils font pendant une activité : tous s'il a la colonne « Niveau »,
 *  sinon ceux dont la ligne a été reconnue. @param {Correspondance} correspondance @param {Correspondance[]} toutes */
function niveauxEcrits({ lue, connue }, toutes) {
  if (!niveauNonDit(lue)) return niveauxClasse().slice(1); // le premier suit toujours l'activité elle-même
  return toutes
    .filter(autre => autre.connue?.activite === connue?.activite && !autre.connue?.principale)
    .map(autre => autre.connue?.ligne.niveau || "");
}

/* ---------- poser ce que le Word dit sur ce que Glacis savait ---------- */

/** Ce que le Word n'écrit pas pour une pause : ses cases y sont vides sans que personne ne les ait vidées. */
const NON_ECRITS_D_UNE_PAUSE = ["contenu", "detail", "materiel", "diff", "parallele"];
/** Ce que le Word dit d'une activité ; la case « Enseignant ou autonomie » vide d'une pause n'en dit rien non plus.
 *  @param {CreneauLu} lue @param {boolean} estPause @returns {CreneauLu} */
function ceQuiEstDit({ enseignant, ...lue }, estPause) {
  return enseignant && !(estPause && !Object.keys(enseignant).length) ? { ...lue, enseignant } : lue;
}
/** Retire les champs que le Word dit vides. @param {Record<string, unknown>} reprise complétée sur place
 *  @param {{vides: string[], dit: Record<string, unknown>, savait: Record<string, unknown>,
 *    deja?: import("./ecart-du-cahier.js").LigneRetenue}} sources */
function viderLesCases(reprise, { vides, dit, savait, deja }) {
  for (const champ of vides) {
    // le Word y disait quelque chose : l'enseignant l'a effacé ; sinon, il n'en a jamais rien dit
    const reste =
      !etaitRemplie(champ, deja) &&
      ((dit[champ] !== undefined && dit[champ] === savait[champ]) || // relu dans l'emploi du temps : le même
        (savait.type === "pause" && NON_ECRITS_D_UNE_PAUSE.includes(champ)));
    if (reste) reprise[champ] = savait[champ];
    else delete reprise[champ];
  }
}

/** Un texte de plusieurs lignes ne se relit pas tout à fait pareil (lignes vides, « · » entre deux paragraphes d'un matériel) :
 *  si c'est toujours le même, il reste tel quel. @param {unknown} connu @param {unknown} dit @returns {unknown} */
function texteGarde(connu, dit) {
  if (typeof connu !== "string" || typeof dit !== "string") return dit;
  return enUneLigne(connu) === enUneLigne(dit) ? connu : dit;
}

/** Le pictogramme d'une activité reprise : tel quel si son titre n'a pas changé, sinon seulement s'il a été choisi à la main.
 *  @param {CreneauDuPlan} garde @param {unknown} titre */
const pictogrammeRepris = (garde, titre) => (garde.titre === titre ? garde.icone : pictogrammeChoisi(garde));

/** L'activité telle qu'elle s'enregistre. @param {Correspondance} correspondance @param {string[]} ecrits les niveaux dont le
 *  Word a dit ce qu'ils font (niveauxEcrits) @returns {CreneauLu} */
function activiteReprise({ lue: { vides = [], horaire: _horaire, ...champs }, connue, deja }, ecrits) {
  const texteLu = /** @type {CreneauLu} */ (sansLesChamps("", champs));
  if (!connue) return texteLu;
  // une activité garde son identifiant ; la ligne d'un autre niveau, qui devient une activité à part, en reçoit un
  const garde = { ...structuredClone(connue.ligne), id: connue.principale ? connue.activite.id : undefined },
    entiere = connue.ligne === connue.activite,
    lue = ceQuiEstDit(texteLu, garde.type === "pause"),
    /** @type {Record<string, unknown>} */
    savait = garde,
    /** @type {Record<string, unknown>} */
    dit = lue,
    /** @type {Record<string, unknown>} */
    reprise = {
      ...savait,
      ...Object.fromEntries(Object.entries(dit).map(([champ, valeur]) => [champ, texteGarde(savait[champ], valeur)])),
    },
    /* ce qu'un niveau fait à la place de la classe, dans une autre matière : ses minutes ne comptent pas avec elle */
    autreMatiere = garde.titre !== connue.activite.titre && garde.type !== lue.type && !vides.includes("type");
  viderLesCases(reprise, { vides, dit, savait, deja });
  if (autreMatiere) for (const champ of ["domaine", "compte", "modifType"]) delete reprise[champ];
  else reprise.type = garde.type;
  reprise.icone = (!autreMatiere && pictogrammeRepris(garde, reprise.titre)) || lue.icone;
  if (entiere) reprise.variantesParNiveau = variantesSans(garde, ecrits);
  if (lue.enseignant)
    delete reprise.avec; // la même colonne dit les deux
  else if (!entiere) reprise.enseignant = momentsDuSeulNiveau(garde);
  return /** @type {CreneauLu} */ (sansLesChamps(undefined, reprise));
}
/** Une activité sans les champs qui ont cette valeur. @param {unknown} valeur @param {object} activite */
const sansLesChamps = (valeur, activite) =>
  Object.fromEntries(Object.entries(activite).filter(([, contenu]) => contenu !== valeur));

/** Les moments avec l'enseignant du seul niveau d'une ligne. @param {CreneauDuPlan} ligne */
function momentsDuSeulNiveau({ enseignant, niveau = "" }) {
  return enseignant?.[niveau] && { [niveau]: enseignant[niveau] };
}

/* ---------- dire ce qui change de place ---------- */

/** Ce que Glacis seul garde d'une activité, en mots ; sans nommer les documents, le message peut être projeté.
 *  @param {CreneauDuPlan} activite @returns {string} vide s'il n'y a rien */
function gardeParGlacis({ ressources = [], lieu, intervenant }) {
  const pieces = ressources.length > 1 ? `${ressources.length} pièces jointes` : "une pièce jointe";
  return [ressources.length > 0 && pieces, lieu && "le lieu", intervenant && "l'intervenant"]
    .filter(Boolean)
    .join(", ");
}

/** Une activité renommée garde ce qui y était joint : à vérifier. Une activité retirée du Word le perd : à savoir.
 *  @param {string} jour @param {Correspondance[]} correspondances @param {CreneauDuPlan[]} absentes @returns {string[]} */
function changementsADire(jour, correspondances, absentes) {
  const quand = majuscule(dateTexte(dateDuTexte(jour))),
    renommees = correspondances.flatMap(({ lue, connue, renommee: change }) => {
      if (!change || !connue) return [];
      const { titre, type } = connue.ligne;
      if (titre === lue.titre) return []; // renommée aussi dans Glacis, qui garde son titre
      const garde = gardeParGlacis(connue.ligne),
        matiere = matiereInconnue(lue) && type !== "pause" && typesActivites()[type]?.nom,
        suite = [garde && `garde ${garde}`, matiere && `compte toujours en « ${matiere} »`]
          .filter(Boolean)
          .join(" et ");
      return suite ? `${quand} : « ${titre} » est devenue « ${lue.titre} » ; elle ${suite}.` : [];
    }),
    perdues = absentes.flatMap(activite => {
      const garde = gardeParGlacis(activite);
      return garde
        ? `${quand} : « ${activite.titre} » n'est plus dans le cahier journal, ni ce qu'elle gardait (${garde}).`
        : [];
    });
  return [...renommees, ...perdues];
}

export {
  planConnu,
  lignesDansLeWord,
  niveauNonDit,
  estDeLaClasse,
  associer,
  niveauxEcrits,
  activiteReprise,
  changementsADire,
};
