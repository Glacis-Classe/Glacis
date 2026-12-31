/* Ce qu'un cahier journal Word a de nouveau depuis sa dernière lecture. Glacis retient de chaque ligne lue une empreinte par
   colonne ; à la relecture, une case dite comme la dernière fois ne dit rien de plus, et ce que Glacis en a fait depuis reste.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie la présence de l'enseignant en toutes lettres
     (presence-en-texte.js), ce que prévoit l'emploi du temps (reglages-de-la-presence.js), les niveaux de la classe et le
     socle (empreinte.js) ; employé par la relecture d'un cahier (relecture-du-cahier.js, reprise-du-cahier.js).
   Données : aucune en propre ; rend des lignes à retenir (Store « cj », lectures).
   Accroches : aucune.
   Pourquoi ainsi : la date d'un fichier avance aussi quand on le recopie, et un Word enregistré pour un mot rapporte toute la
     semaine. Comparer trois états (ce que le Word disait, ce qu'il dit, ce que Glacis a) dit qui a changé quoi. Quand les deux
     ont changé la même case, Glacis garde la sienne et le signale : le texte du Word, lui, reste dans le Word. Des empreintes
     plutôt que les textes : le fichier du cahier journal grossit peu, et rien n'y est écrit deux fois. */
import { sansCaracteresInterdits } from "../coeur/caracteres-interdits.js";
import { Empreinte } from "../coeur/empreinte.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { presenceEnTexte } from "./presence-en-texte.js";
import { sansLaPresencePrevue } from "./reglages-de-la-presence.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** Ce qu'une ligne du Word peut dire d'une activité.
 *  @typedef {"horaire"|"niveau"|"titre"|"parallele"|"detail"|"contenu"|"presence"|"materiel"|"diff"} ColonneSuivie */
/** Ce que dit une ligne, colonne par colonne : son texte, "" pour une case vide, rien pour une colonne absente.
 *  @typedef {Partial<Record<ColonneSuivie, string>>} CeQuiEstDit */
/** Une ligne telle qu'elle était à la dernière lecture : l'activité de Glacis qu'elle désigne (son identifiant, vide si Glacis
 *  n'en a pas, et le niveau de la ligne), l'empreinte de chaque case, et celle de ce qui était joint à l'activité.
 *  @typedef {{id: string, niveau: string, empreintes: CeQuiEstDit, joint?: string}} LigneRetenue */

/** Les colonnes suivies, dans l'ordre où leurs empreintes sont écrites, et leur nom dans un message.
 *  @type {Record<ColonneSuivie, string>} */
const NOMS_DES_COLONNES = {
  horaire: "horaire",
  niveau: "niveau",
  titre: "titre",
  parallele: "en même temps",
  detail: "détail",
  contenu: "séance",
  presence: "enseignant ou autonomie",
  materiel: "matériel",
  diff: "différenciation",
};
const COLONNES_SUIVIES = /** @type {ColonneSuivie[]} */ (Object.keys(NOMS_DES_COLONNES));

/* ---------- ce que dit une ligne ---------- */

/** Un texte de plusieurs lignes tel que le Word le rend : une seule, « · » entre deux paragraphes. @param {unknown} [texte] */
const enUneLigne = texte =>
  sansCaracteresInterdits(texte)
    .split(/\n+/)
    .map(ligne => ligne.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" · ");

/** Avec qui se fait une activité, dans les mots du Word ; vide quand elle suit l'emploi du temps.
 *  @param {CreneauDuPlan} creneau @param {?CreneauDuPlan[]} type l'emploi du temps de ce jour */
function presenceEcrite(creneau, type) {
  const { niveau, enseignant } = creneau,
    moments = niveau && enseignant ? { [niveau]: enseignant[niveau] ?? [] } : enseignant,
    seul = { ...creneau, enseignant: moments },
    [propre] = sansLaPresencePrevue([seul], type);
  return propre.enseignant || propre.avec ? presenceEnTexte(seul, niveauxClasse()) : "";
}

/** Ce que Glacis a de cette activité, dans les mots du Word (qui n'écrit d'une pause que son horaire et son titre).
 *  @param {CreneauDuPlan} ligne @param {?CreneauDuPlan[]} type l'emploi du temps de ce jour @returns {Required<CeQuiEstDit>} */
function ditParGlacis(ligne, type) {
  return {
    horaire: `${ligne.debut}-${ligne.fin}`,
    niveau: ligne.niveau || "",
    titre: enUneLigne(ligne.titre),
    parallele: ligne.parallele ? "∥" : "",
    detail: enUneLigne(ligne.detail),
    contenu: enUneLigne(ligne.contenu),
    presence: presenceEcrite(ligne, type),
    materiel: enUneLigne(ligne.materiel),
    diff: enUneLigne(ligne.diff),
  };
}

/** Ce que le Word dit d'une activité, une fois ses horaires et sa présence compris.
 *  @param {CreneauLu} lue @param {?CreneauDuPlan[]} type l'emploi du temps de ce jour @param {string} [id] l'activité de Glacis
 *  @returns {CeQuiEstDit} */
function ditParLeWord(lue, type, id) {
  const { vides = [], horaire, debut, fin, enseignant } = lue,
    champs = /** @type {Record<string, unknown>} */ (lue),
    dit = (/** @type {string} */ champ) => {
      if (vides.includes(champ)) return "";
      return champs[champ] ? enUneLigne(champs[champ]) : undefined;
    };
  return {
    horaire: horaire === undefined ? undefined : `${debut}-${fin}`,
    niveau: dit("niveau"),
    titre: enUneLigne(lue.titre),
    parallele: lue.parallele ? "∥" : dit("parallele"),
    detail: dit("detail"),
    contenu: dit("contenu"),
    presence: enseignant && presenceEcrite(/** @type {CreneauDuPlan} */ ({ ...lue, id }), type),
    materiel: dit("materiel"),
    diff: dit("diff"),
  };
}

/** Ce que Glacis garde d'une activité et que le Word n'écrit pas : ses documents, sa fiche, son lieu, son intervenant.
 *  @param {Partial<CreneauDuPlan>} activite @returns {string} vide s'il n'y a rien */
const jointA = ({ ressources = [], lieu = "", intervenant = "" }) =>
  ressources.length || lieu || intervenant ? JSON.stringify([ressources, lieu, intervenant]) : "";

/* ---------- retenir une ligne, la relire ---------- */

/** L'empreinte d'une case vide, la plus courante. */
const VIDE = ".";
/** Devant l'empreinte d'un horaire que le Word n'a pas dit : celui que Glacis a choisi à sa place. */
const CHOISI = "~";
/** L'empreinte d'une case. @param {string} texte */
const empreinteDe = texte => (texte ? Empreinte.secours(texte).slice(0, 6) : VIDE);
/** Vrai si le Word disait quelque chose dans cette case à la dernière lecture. @param {string} colonne
 *  @param {LigneRetenue} [deja] */
function etaitRemplie(colonne, deja) {
  const retenue = deja?.empreintes[/** @type {ColonneSuivie} */ (colonne)];
  return !!retenue && retenue !== VIDE && !retenue.startsWith(CHOISI);
}

/** La ligne à retenir. Une colonne dont le Word ne dit rien garde l'empreinte d'avant, comme ce qui est joint à l'activité.
 *  @param {{id?: string, niveau?: string}} designee @param {CeQuiEstDit} dit
 *  @param {{deja?: LigneRetenue, horaireChoisi?: string, activite?: Partial<CreneauDuPlan>}} [avant] horaireChoisi : celui que
 *  l'activité a dans Glacis quand le Word n'en dit pas ; activite : celle de Glacis, avant cette lecture */
function ligneARetenir({ id = "", niveau = "" }, dit, { deja, horaireChoisi, activite = {} } = {}) {
  const empreintes = COLONNES_SUIVIES.map(colonne => {
    const texte = dit[colonne];
    if (texte !== undefined) return empreinteDe(texte);
    const choisi = colonne === "horaire" && horaireChoisi ? CHOISI + empreinteDe(horaireChoisi) : "-";
    return deja?.empreintes[colonne] ?? choisi;
  });
  return [id, niveau, [...empreintes, deja?.joint ?? empreinteDe(jointA(activite))].join(" ")].join("|");
}
/** @param {string} ecrite ce que ligneARetenir a rendu @returns {LigneRetenue} */
function ligneRetenue(ecrite) {
  const [id, niveau, empreintes = ""] = ecrite.split("|"),
    liste = empreintes.split(" ");
  return {
    id,
    niveau,
    joint: liste[COLONNES_SUIVIES.length],
    empreintes: Object.fromEntries(
      COLONNES_SUIVIES.flatMap((colonne, rang) => (liste[rang] && liste[rang] !== "-" ? [[colonne, liste[rang]]] : []))
    ),
  };
}

/* ---------- comparer ---------- */

/** Vrai si la ligne ne dit rien de plus qu'à la dernière lecture. @param {CeQuiEstDit} dit @param {LigneRetenue} deja */
const riensDeNeuf = (dit, { empreintes }) =>
  COLONNES_SUIVIES.every(colonne => {
    const texte = dit[colonne];
    return texte === undefined || empreintes[colonne] === empreinteDe(texte);
  });

/** Les façons de retrouver une ligne d'une lecture à l'autre, de la plus sûre à la moins sûre : les colonnes qui disent la même
 *  chose. La dernière : son titre a changé, ses heures non. @type {ColonneSuivie[][]} */
const SUITES_D_UNE_LIGNE = [
  COLONNES_SUIVIES,
  ["titre", "niveau", "horaire"],
  ["titre", "niveau"],
  ["titre", "horaire"],
  ["horaire", "niveau"],
];
/** Vrai si ces colonnes disent la même chose qu'à la dernière lecture ; une colonne absente d'un côté ne contredit rien, mais
 *  deux lignes qui n'ont que leurs heures en commun doivent en avoir. @param {ColonneSuivie[]} colonnes
 *  @param {CeQuiEstDit} dit @param {LigneRetenue} deja */
function memeSuite(colonnes, dit, { empreintes }) {
  if (!colonnes.includes("titre") && (dit.horaire === undefined || !empreintes.horaire)) return false;
  return colonnes.every(colonne => {
    const texte = dit[colonne];
    return texte === undefined || !empreintes[colonne] || empreintes[colonne] === empreinteDe(texte);
  });
}

/** La ligne de la dernière lecture que chaque ligne lue continue. Chaque façon de la retrouver passe sur toute la journée avant
 *  la suivante. @param {CeQuiEstDit[]} dits @param {LigneRetenue[]} retenues
 *  @param {(rang: number, retenue: LigneRetenue) => boolean} peutEtreRenommee vrai si la ligne lue peut être, sous un autre titre,
 *  l'activité que désigne cette ligne retenue @returns {Array<LigneRetenue|undefined>} */
function lignesContinuees(dits, retenues, peutEtreRenommee) {
  /** @type {Array<LigneRetenue|undefined>} */
  const trouvees = dits.map(() => undefined);
  for (const colonnes of SUITES_D_UNE_LIGNE)
    dits.forEach((dit, rang) => {
      trouvees[rang] ??= retenues.find(
        retenue =>
          !trouvees.includes(retenue) &&
          memeSuite(colonnes, dit, retenue) &&
          (colonnes.includes("titre") || peutEtreRenommee(rang, retenue))
      );
    });
  return trouvees;
}

/** Ce qui permet de reconnaître un travail fait dans Glacis : deja, la ligne à la dernière lecture ; prevu, l'activité dans
 *  l'emploi du temps ; travaille, ce jour a été préparé ou changé dans Glacis.
 *  @typedef {{deja?: LigneRetenue, prevu: CeQuiEstDit, travaille: boolean}} CeQuiEtaitLa */

/** Vrai si cette case est un travail fait dans Glacis : elle a changé depuis la dernière lecture. Quand le Word n'y disait rien,
 *  c'est ce qui s'écarte de l'emploi du temps, un jour préparé dans Glacis. @param {ColonneSuivie} colonne
 *  @param {Required<CeQuiEstDit>} connu ce que Glacis en a @param {CeQuiEtaitLa} avant */
function estUnTravail(colonne, connu, { deja, prevu, travaille }) {
  const texte = connu[colonne],
    retenue = deja?.empreintes[colonne];
  // une case vide du Word laisse à l'activité ce que prévoit l'emploi du temps
  if ((!retenue || retenue === VIDE) && texte === (prevu[colonne] ?? "")) return false;
  return retenue ? retenue.replace(CHOISI, "") !== empreinteDe(texte) : travaille && !!texte;
}

/** Ce qu'il faut reprendre du Word dans une activité que Glacis a déjà. @param {CeQuiEstDit} dit ce que dit le Word
 *  @param {Required<CeQuiEstDit>} connu @param {CeQuiEtaitLa} avant
 *  @returns {{neuves: ColonneSuivie[], disputees: ColonneSuivie[]}} neuves : à reprendre ; disputees : changées aussi dans Glacis */
function comparer(dit, connu, avant) {
  /** @type {{neuves: ColonneSuivie[], disputees: ColonneSuivie[]}} */
  const triees = { neuves: [], disputees: [] };
  for (const colonne of COLONNES_SUIVIES) {
    const texte = dit[colonne],
      retenue = avant.deja?.empreintes[colonne];
    if (texte === undefined || texte === connu[colonne]) continue;
    // rien de neuf dans le Word ; une case vide qui n'a jamais été lue remplie n'a pas été vidée
    if (retenue ? retenue === empreinteDe(texte) : !texte) continue;
    triees[estUnTravail(colonne, connu, avant) ? "disputees" : "neuves"].push(colonne);
  }
  return triees;
}

/** Les cases d'une activité travaillées dans Glacis qu'un cahier suivi en entier a remplacées. @param {CeQuiEstDit} dit ce que
 *  dit le Word @param {{connu: Required<CeQuiEstDit>, obtenu: Required<CeQuiEstDit>}} glacis ce que Glacis avait, puis ce qu'il a
 *  une fois le Word suivi @param {CeQuiEtaitLa} avant */
const travailRemplace = (dit, { connu, obtenu }, avant) =>
  COLONNES_SUIVIES.filter(
    colonne =>
      dit[colonne] !== undefined &&
      obtenu[colonne] !== connu[colonne] &&
      !!connu[colonne] &&
      estUnTravail(colonne, connu, avant)
  );

/** Vrai si une activité absente du Word a été travaillée dans Glacis. Un Word sans colonne « Niveau » ne dit pas si son niveau y a
 *  été choisi. @param {Required<CeQuiEstDit>} connu @param {CeQuiEtaitLa} avant */
const travailleeDansGlacis = (connu, avant) =>
  COLONNES_SUIVIES.some(
    colonne =>
      !(colonne === "niveau" && avant.deja && !avant.deja.empreintes.niveau) && estUnTravail(colonne, connu, avant)
  );

/** Vrai si Glacis garde un document, une fiche, un lieu ou un intervenant qui n'y était pas à la dernière lecture (sans elle, que
 *  l'emploi du temps n'a pas, un jour préparé dans Glacis). @param {CreneauDuPlan} activite
 *  @param {{deja?: LigneRetenue, prevue?: CreneauDuPlan, travaille: boolean}} avant */
function jointDansGlacis(activite, { deja, prevue, travaille }) {
  const joint = jointA(activite);
  if (!joint) return false;
  return deja?.joint ? deja.joint !== empreinteDe(joint) : travaille && joint !== jointA(prevue ?? {});
}

/** Vrai si le Word dit d'une activité autre chose que Glacis, sans compter ses cases vides.
 *  @param {CeQuiEstDit} dit @param {Required<CeQuiEstDit>} connu */
const ditAutreChose = (dit, connu) => COLONNES_SUIVIES.some(colonne => dit[colonne] && dit[colonne] !== connu[colonne]);

export {
  NOMS_DES_COLONNES,
  enUneLigne,
  ditParGlacis,
  ditParLeWord,
  jointA,
  empreinteDe,
  etaitRemplie,
  ligneARetenir,
  ligneRetenue,
  riensDeNeuf,
  lignesContinuees,
  comparer,
  travailRemplace,
  travailleeDansGlacis,
  jointDansGlacis,
  ditAutreChose,
};
