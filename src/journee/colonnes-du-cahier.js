/* Les colonnes d'un tableau du cahier journal Word : les reconnaître à leur titre, puis ranger les cases de chaque ligne sous
   le bon titre, même quand l'enseignant a ajouté une colonne, déplacé une bordure ou fusionné des cases.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie le socle (fichiers-word.js, temps.js) ; employé
     par la lecture d'un cahier (lecture-cahier-journal.js) et son écriture (cahier-journal-word.js : les titres).
   Données : aucune ; lit les lignes d'un tableau Word.
   Accroches : aucune.
   Pourquoi ainsi : les titres que Glacis écrit passent avant tout autre, pour qu'une colonne « Compétences » ajoutée à la main
     ne prenne pas la place de « Séance du jour ». Quand des cases sont fusionnées, leur rang ne dit plus leur colonne : c'est
     la largeur qu'elles couvrent sur la grille du tableau qui la dit. Une colonne couverte par une fusion ne dit rien. */
import { attributWord, enfantsCorps, enfantWord, tousLesParagraphesWord } from "../coeur/fichiers-word.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";

/** Une colonne du cahier journal.
 *  @typedef {"horaire"|"niveau"|"titre"|"contenu"|"presence"|"materiel"|"diff"} NomDeColonne */
/** Une case : ses paragraphes, ses deux bords sur la grille du tableau, et si elle prolonge celle du dessus (cases
 *  fusionnées vers le bas). @typedef {{lignes: string[], gauche: number, droite: number, suite: boolean}} CaseLue */
/** Les colonnes d'un tableau : le rang de chacune, les cases de la ligne des titres (aucune quand le tableau n'en a pas), et
 *  les titres que Glacis ne connaît pas, par rang.
 *  @typedef {{rangs: Partial<Record<NomDeColonne, number>>, titres: CaseLue[], inconnus: Map<number, string>}} ColonnesLues */
/** Les cases d'une ligne rangées sous les titres : une par rang de colonne, sauf celles qu'une fusion couvre.
 *  @typedef {Map<number, CaseLue>} CasesRangees */

/** Les titres que Glacis écrit. @type {Record<NomDeColonne, string>} */
const TITRES_DES_COLONNES = {
  horaire: "Horaire",
  niveau: "Niveau",
  titre: "Activité",
  contenu: "Séance du jour (objectif, déroulé)",
  presence: "Enseignant ou autonomie",
  materiel: "Matériel",
  diff: "Différenciation",
};
/** Les titres d'un tableau fait à la main : les plus clairs, puis ceux qui servent à défaut (« Compétences » dit la séance
 *  seulement si aucune autre colonne ne la dit). @type {Array<Array<[NomDeColonne, RegExp]>>} */
const MOTIFS = [
  [
    ["horaire", /^(horaires?|heures?|h)$|horaire/],
    ["niveau", /^(niveaux?|niv|pour)$/],
    ["titre", /activit|titre/],
    ["contenu", /contenu|seance|deroul|ce que je fais|travail/],
    ["presence", /^(enseignant ou autonomie|avec l enseignant|avec qui)$/],
    ["materiel", /materiel/],
    ["diff", /differenc|adaptation/],
  ],
  [
    ["titre", /discipline|domaine|matiere|enseignement/],
    ["contenu", /objectif|competence|programme/],
    ["materiel", /document|support|ressource|a preparer/],
    ["diff", /besoin|aide|pedagogie/],
  ],
];
/** Un tableau sans ligne de titres : l'ordre des colonnes de Glacis pour une classe à un niveau.
 */
const ORDRE_SANS_TITRES = { horaire: 0, titre: 1, contenu: 2, materiel: 3, diff: 4 };
/** Un tableau sans titres qui a plus de colonnes n'est pas celui-là. */
const NOMBRE_SANS_TITRES = Object.keys(ORDRE_SANS_TITRES).length;
/** Au-delà, une case est une phrase, pas un titre de colonne. */
const LONGUEUR_D_UN_TITRE = 60;

/* ---------- les cases d'une ligne, sur la grille du tableau ---------- */

/** Le texte d'un nœud Word (w:t, tabulations, retours à la ligne). @param {Element} noeud @returns {string} */
function texteNoeud(noeud) {
  let texte = "";
  noeud.querySelectorAll("*").forEach(element => {
    if (element.localName === "t") texte += element.textContent;
    else if (element.localName === "tab") texte += " ";
    else if (element.localName === "br") texte += "\n";
  });
  return texte;
}
/** Le texte de chaque paragraphe d'une case, sans les paragraphes vides ; un retour à la ligne (Maj + Entrée) y reste.
 *  @param {Element} noeud @returns {string[]} */
const paragraphes = noeud =>
  tousLesParagraphesWord(noeud)
    .map(paragraphe =>
      texteNoeud(paragraphe)
        .replace(/[^\S\n]+/g, " ")
        .replace(/ ?\n\s*/g, "\n")
        .trim()
    )
    .filter(Boolean);
/** Un nombre écrit dans les propriétés d'une ligne ou d'une case (« gridSpan »…). @param {Element} noeud la ligne ou la case
 *  @param {string} proprietes « trPr » ou « tcPr » @param {string} nom @param {number} defaut */
const nombreEcrit = (noeud, proprietes, nom, defaut) =>
  Number(attributWord(enfantWord(enfantWord(noeud, proprietes), nom), "val") ?? defaut) || defaut;

/** Le bord gauche de chaque colonne de la grille ; une colonne dont Word ne dit pas la largeur en a une ordinaire.
 *  @param {Element} tableau @returns {(rang: number) => number} */
function grilleDuTableau(tableau) {
  const colonnes = [...(enfantWord(tableau, "tblGrid")?.children ?? [])],
    largeurs = colonnes.map(colonne => Number(attributWord(colonne, "w")) || 1000);
  return rang =>
    largeurs.slice(0, rang).reduce((somme, largeur) => somme + largeur, 0) + Math.max(0, rang - largeurs.length) * 1000;
}
/** Les cases d'une ligne. @param {Element} ligne @param {(rang: number) => number} grille @returns {CaseLue[]} */
function casesDeLaLigne(ligne, grille) {
  let rang = nombreEcrit(ligne, "trPr", "gridBefore", 0);
  return enfantsCorps(ligne)
    .filter(enfant => enfant.localName === "tc")
    .map(cellule => {
      const fusion = enfantWord(enfantWord(cellule, "tcPr"), "vMerge"),
        gauche = grille(rang);
      rang += nombreEcrit(cellule, "tcPr", "gridSpan", 1);
      return {
        lignes: paragraphes(cellule),
        gauche,
        droite: grille(rang),
        suite: !!fusion && attributWord(fusion, "val") !== "restart",
      };
    });
}

/* ---------- reconnaître la ligne des titres ---------- */

/** Le texte d'une case, prêt à être comparé. @param {CaseLue} [lue] */
const texteDeLaCase = lue => texteDeRecherche(lue?.lignes.join(" "));
/** Vrai si une ligne, au milieu d'un tableau dont les titres sont connus, en est une autre ligne de titres : elle nomme encore
 *  l'horaire, ou répète deux titres. Une activité peut s'appeler « Activités autonomes » et sa séance « Travail sur fichier ».
 *  @param {string[]} textes @param {CaseLue[]} titres ceux du tableau */
function repeteLesTitres(textes, titres) {
  const connus = [...Object.values(TITRES_DES_COLONNES).map(texteDeRecherche), ...titres.map(texteDeLaCase)];
  return (
    textes.some(texte => /^(horaires?|heures?|h)$/.test(texte)) ||
    textes.filter(texte => texte && connus.includes(texte)).length > 1
  );
}
/** Les colonnes que nomme une ligne ; null quand ce n'est pas une ligne de titres.
 *  @param {CaseLue[]} cases @param {?ColonnesLues} enCours celles que le tableau a déjà @returns {?ColonnesLues} */
function colonnesDesTitres(cases, enCours) {
  const textes = cases.map(texteDeLaCase),
    /** @type {ColonnesLues["rangs"]} */
    rangs = {};
  if (enCours && !repeteLesTitres(textes, enCours.titres)) return null;
  /** @param {(texte: string) => NomDeColonne|undefined} reconnaitre */
  const attribuer = reconnaitre =>
    textes.forEach((texte, rang) => {
      if (!texte || texte.length > LONGUEUR_D_UN_TITRE || Object.values(rangs).includes(rang)) return;
      const colonne = reconnaitre(texte);
      if (colonne) rangs[colonne] = rang;
    });
  const nomsDesColonnes = /** @type {NomDeColonne[]} */ (Object.keys(TITRES_DES_COLONNES));
  attribuer(texte =>
    nomsDesColonnes.find(nom => !(nom in rangs) && texteDeRecherche(TITRES_DES_COLONNES[nom]) === texte)
  );
  const deGlacis = Object.keys(rangs).length;
  for (const motifs of MOTIFS)
    attribuer(texte => motifs.find(([nom, motif]) => !(nom in rangs) && motif.test(texte))?.[0]);
  const reconnues = Object.keys(rangs).length,
    pleines = textes.filter(Boolean).length;
  if (rangs.titre === undefined || (deGlacis < 2 && reconnues < Math.max(2, Math.ceil(pleines * 0.6)))) return null;
  const connus = Object.values(rangs),
    inconnus = cases.flatMap(({ lignes }, rang) =>
      connus.includes(rang) ? [] : [/** @type {[number, string]} */ ([rang, lignes.join(" ")])]
    );
  return { rangs, titres: cases, inconnus: new Map(inconnus) };
}
/** Les colonnes d'un tableau sans ligne de titres : celles de Glacis pour une classe à un niveau ; null si sa première ligne n'y
 *  ressemble pas (trop de cases, ou un niveau à la place de l'activité). @param {CaseLue[]} cases @returns {?ColonnesLues} */
function colonnesSansTitres(cases) {
  const niveaux = ["tous", "et", ...NIVEAUX.map(texteDeRecherche)],
    // « CP », « CP/CE1 », « CP et CE1 »
    seulementDesNiveaux = texteDeLaCase(cases[ORDRE_SANS_TITRES.titre])
      .split(" ")
      .every(mot => niveaux.includes(mot));
  if (cases.length > NOMBRE_SANS_TITRES || seulementDesNiveaux) return null;
  return { rangs: ORDRE_SANS_TITRES, titres: [], inconnus: new Map() };
}

/* ---------- ranger les cases d'une ligne sous les titres ---------- */

/** La largeur que deux cases ont en commun. @param {CaseLue} premiere @param {CaseLue} seconde */
const largeurCommune = (premiere, seconde) =>
  Math.min(premiere.droite, seconde.droite) - Math.max(premiere.gauche, seconde.gauche);
/** Le rang de la case qui a le plus de largeur en commun avec une autre ; -1 s'il n'y en a aucune.
 *  @param {CaseLue[]} cases @param {CaseLue} autre */
function rangEnFace(cases, autre) {
  const communes = cases.map(candidate => largeurCommune(candidate, autre)),
    plusGrande = Math.max(0, ...communes);
  return plusGrande > 0 ? communes.indexOf(plusGrande) : -1;
}

/** Les cases d'une ligne rangées sous les titres. Autant de cases que de titres : chacune à son rang. Sinon, une case fusionnée
 *  va à la colonne « Activité » si elle la couvre, à défaut à la première colonne connue ; elle dit aussi l'horaire si elle
 *  le couvre avec l'activité. Une colonne coupée en deux réunit ses morceaux.
 *  @param {CaseLue[]} cases @param {ColonnesLues} colonnes @returns {CasesRangees} */
function rangerLesCases(cases, { rangs, titres, inconnus }) {
  if (!titres.length || cases.length === titres.length) return new Map(cases.map((lue, rang) => [rang, lue]));
  /** @type {CasesRangees} */
  const rangees = new Map();
  cases.forEach((lue, place) => {
    const couverts = titres.flatMap((titre, rang) => (rangEnFace(cases, titre) === place ? [rang] : []));
    if (!couverts.length) return rangerSous(rangees, rangEnFace(titres, lue), lue);
    const choisi =
      couverts.find(rang => rang === rangs.titre) ?? couverts.find(rang => !inconnus.has(rang)) ?? couverts[0];
    rangerSous(rangees, choisi, lue);
    if (choisi === rangs.titre && rangs.horaire !== undefined && couverts.includes(rangs.horaire))
      rangerSous(rangees, rangs.horaire, lue);
  });
  return rangees;
}
/** Une case qui prolonge celle du dessus (fusionnées vers le bas) dit la même chose.
 *  @param {CasesRangees} rangees complétées sur place @param {CasesRangees} dessus la ligne d'avant @returns {CasesRangees} */
function prolonger(rangees, dessus) {
  for (const [rang, lue] of rangees)
    if (lue.suite) rangees.set(rang, { ...lue, lignes: dessus.get(rang)?.lignes ?? [] });
  return rangees;
}
/** Range une case sous un titre, après ce qu'un morceau y a déjà mis ; hors de tout titre (rang -1), elle ne dit rien.
 *  @param {CasesRangees} rangees @param {number} rang @param {CaseLue} lue */
function rangerSous(rangees, rang, lue) {
  if (rang < 0) return;
  const morceau = rangees.get(rang);
  rangees.set(rang, morceau ? { ...lue, lignes: [...morceau.lignes, ...lue.lignes] } : lue);
}

export {
  TITRES_DES_COLONNES,
  texteNoeud,
  grilleDuTableau,
  casesDeLaLigne,
  colonnesDesTitres,
  colonnesSansTitres,
  rangerLesCases,
  prolonger,
};
