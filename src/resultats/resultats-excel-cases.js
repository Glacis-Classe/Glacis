/* Résultats ↔ classeur Excel : lire les feuilles, case par case. Une feuille par discipline (une colonne ajoutée dans Excel,
   titre en ligne 1 et code vide, devient une compétence), « Appréciations » et « Compétences ». Chaque feuille se reconnaît à son
   contenu, chaque ligne et chaque colonne à son titre : un onglet renommé, une feuille triée ou une ligne insérée se lisent quand
   même. Ce que Glacis ne sait pas ranger (élève inconnu, sigle inconnu…) est rendu aussi, avec la raison.
   Couche : fonctions (resultats/). Emploie resultats-excel-contenu.js, resultats-xlsx.js et les banques ; reçoit les résultats
     en argument.
   Données : aucune à elle ; la colonne ajoutée dans Excel crée sa compétence dans la copie de travail qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : lire et décider sont deux métiers. Ici, on dit seulement ce que contient chaque case ; ce que Glacis en fait
     est décidé par resultats-excel-fusion.js. */
import { LSU_DECOUPE } from "./decoupages.js";
import { nomDansLeClasseur, RES_DISC } from "./programme-cp.js";
import { FEUILLE_A_VERIFIER } from "./resultats-excel-a-verifier.js";
import {
  CHAMPS_DE_COMPETENCE,
  cibleDuRepere,
  periodesEnTexte,
  repereDAppreciation,
  repereDeCompetence,
  repereDeNote,
  texteNormal,
} from "./resultats-excel-contenu.js";
import {
  COLONNES_DES_COMPETENCES,
  FEUILLE_AIDE,
  FEUILLE_APPRECIATIONS,
  FEUILLE_COMPETENCES,
} from "./resultats-excel-feuilles.js";
import { FEUILLE_DE_LA_TRACE } from "./resultats-excel-trace.js";
import { ClasseurXlsx, colonneAppreciation, rxNorm } from "./resultats-xlsx.js";
import { LSU_LIM } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats-excel-fusion.js").CaseLue} CaseLue */
/** @typedef {import("./resultats-excel-trace.js").FeuillesLues} FeuillesLues */
/** Ce que la lecture emploie tout du long : les résultats, la classe, les sigles du jour où le classeur a été écrit, et la compétence
 *  déjà créée pour une colonne ajoutée (`colonneConnue`, `noterLaColonne`).
 *  @typedef {{resultats: ResultatsComplet, donnees: Donnees, listeEleves: string[], sigles: Map<string, string>,
 *    colonneConnue: (colonne: string) => string | undefined, noterLaColonne: (colonne: string, id: string) => void}} ContexteDeLecture */
/** Une feuille du classeur. @typedef {{nom: string, lignes: unknown[][]}} FeuilleLue */
/** Une case dont on ne sait pas encore la place. @typedef {Omit<CaseLue, "place">} CaseSansPlace */
/** Une colonne d'une feuille de discipline : la compétence qu'elle porte, ou pourquoi elle n'en porte pas.
 *  @typedef {{id: string, refus?: string}} ColonneDeDiscipline */
/** Une ligne d'une feuille de discipline, et l'élève qu'elle nomme. @typedef {{ligne: unknown[], eleve: string, refus?: string}} LigneDEleve */

/** Pourquoi Glacis ne sait pas ranger une case, tel que l'enseignant le lit. */
const REFUS = Object.freeze({
  eleve: "élève inconnu dans Glacis",
  homonymes: "deux élèves peuvent porter ce nom",
  sansNom: "ligne sans nom d'élève",
  sigle: "sigle inconnu",
  observee: "en maternelle, une observation s'écrit dans Glacis",
  seance: "en vie affective, pas de note par élève",
  competence: "compétence inconnue dans Glacis",
  sansTitre: "colonne sans titre",
  colonne: "colonne inconnue",
  periode: "période inconnue",
  coefficient: "le coefficient va de 0,1 à 100",
  sansCode: "ligne sans code : ajoutez la compétence dans la feuille de sa discipline",
});
/** Les feuilles où l'on ne saisit pas de résultats. */
const FEUILLES_SANS_RESULTATS = [FEUILLE_AIDE, FEUILLE_A_VERIFIER, FEUILLE_DE_LA_TRACE];
/** Les titres auxquels on reconnaît la première ligne de « Appréciations », et tous ceux de « Compétences », sans accents ni majuscules. */
const TITRES_DES_APPRECIATIONS = ["eleve", "periode"],
  TITRES_DES_COMPETENCES = COLONNES_DES_COMPETENCES.map(rxNorm);
/** Ce qu'on accepte dans une case quel que soit le réglage des sigles. @type {Readonly<Record<string, string>>} */
const SIGLES_TOUJOURS_LUS = Object.freeze({ A: "A", PA: "PA", NA: "NA", D: "D", ABS: "Abs", AB: "Abs", X: "Abs" });
/** Où Glacis met les champs d'une compétence dans la feuille « Compétences », pour retrouver celui dont on a changé le titre.
 *  @type {Readonly<Record<string, number>>} */
const PLACE_DES_CHAMPS = Object.freeze(
  Object.fromEntries(
    Object.entries(CHAMPS_DE_COMPETENCE).map(([champ, { nom }]) => [champ, COLONNES_DES_COMPETENCES.indexOf(nom)])
  )
);

/** Un sigle sans espaces ni différence de casse, pour le retrouver. @param {unknown} texte */
const sigleNormal = texte => texteNormal(texte).toUpperCase().replace(/\s+/g, "");
/** Vrai si quelque chose est écrit dans cette case. @param {unknown} cellule */
const estEcrite = cellule => (cellule ?? "") !== "";
/** Les mêmes feuilles sans leurs lignes vides : une case tapée par erreur tout en bas ne fait pas parcourir un million de lignes. Une case
 *  vide manque dans sa ligne, comme dans le fichier : `Object.values(ligne)` ne passe que par les cases du fichier, `ligne.some` passerait
 *  par les seize mille qui précèdent une case tapée tout à droite.
 *  @param {FeuillesLues} feuilles @returns {FeuillesLues} */
const feuillesSansLignesVides = feuilles =>
  Object.fromEntries(
    Object.entries(feuilles).map(([nom, lignes]) => [
      nom,
      lignes.filter(ligne => Object.values(ligne || []).some(estEcrite)),
    ])
  );
/** Les rangs des colonnes où l'une de ces lignes contient quelque chose, de gauche à droite. @param {unknown[][]} lignes */
const rangsEcrits = (...lignes) =>
  [
    ...new Set(
      lignes.flatMap(ligne =>
        Object.keys(ligne)
          .map(Number)
          .filter(rang => estEcrite(ligne[rang]))
      )
    ),
  ].sort((premier, second) => premier - second);
/** La ligne des codes d'une feuille de discipline (−1 : il n'y en a pas). @param {unknown[][]} lignes */
const rangDesCodes = lignes => lignes.findIndex(ligne => /^code\b/i.test(texteNormal(ligne[0])));
/** La ligne qui porte tous ces titres (−1 : il n'y en a pas). @param {unknown[][]} lignes @param {string[]} titres */
const rangDesTitres = (lignes, titres) =>
  lignes.findIndex(ligne => {
    const ecrits = Object.values(ligne).map(rxNorm);
    return titres.every(titre => ecrits.includes(titre));
  });
/** La ligne des titres d'une feuille de compétences : « Code », et au moins un champ (−1 : il n'y en a pas). @param {unknown[][]} lignes */
const rangDesTitresDesCompetences = lignes =>
  Object.values(CHAMPS_DE_COMPETENCE)
    .map(({ nom }) => rangDesTitres(lignes, ["code", rxNorm(nom)]))
    .find(rang => rang >= 0) ?? -1;
/** La discipline d'une feuille, d'après son nom. @param {string} nom */
const disciplineDeLaFeuille = nom =>
  RES_DISC.find(discipline => ClasseurXlsx.nomFeuille(nomDansLeClasseur(discipline)) === nom);
/** Ce qu'une feuille contient, quel que soit son nom : « competences », « appreciations », « discipline », ou « » (rien de Glacis).
 *  @param {string} nom @param {unknown[][]} lignes */
function genreDeLaFeuille(nom, lignes) {
  if (FEUILLES_SANS_RESULTATS.includes(nom)) return "";
  if (nom === FEUILLE_COMPETENCES || rangDesTitresDesCompetences(lignes) >= 0) return "competences";
  if (rangDesCodes(lignes) >= 0) return "discipline";
  return rangDesTitres(lignes, TITRES_DES_APPRECIATIONS) >= 0 ? "appreciations" : "";
}
/** Les feuilles de ce genre : leur nom et leurs lignes. @param {FeuillesLues} feuilles @param {string} genre */
const feuillesDuGenre = (feuilles, genre) =>
  Object.entries(feuilles)
    .map(([nom, lignes]) => ({ nom, lignes }))
    .filter(({ nom, lignes }) => genreDeLaFeuille(nom, lignes) === genre);
/** La ligne des titres et les autres. @param {unknown[][]} lignes @param {number} rang celui des titres ; −1 : la première ligne
 *  @returns {{titres: unknown[], autres: unknown[][]}} */
const titresEtLignes = (lignes, rang) => ({
  titres: lignes[Math.max(0, rang)] || [],
  autres: lignes.filter((_, autre) => autre !== Math.max(0, rang)),
});

/** Retrouve l'élève d'une ligne : son nom exact d'abord, puis sans accents ni majuscules s'il n'y a pas d'hésitation.
 *  @param {string[]} listeEleves @returns {(cellule: unknown) => {eleve: string, refus?: string}} */
function chercheurDEleve(listeEleves) {
  const exacts = new Set(listeEleves);
  return cellule => {
    const nom = texteNormal(cellule);
    if (!nom) return { eleve: "", refus: REFUS.sansNom };
    if (exacts.has(nom)) return { eleve: nom };
    const proches = listeEleves.filter(eleve => rxNorm(eleve) === rxNorm(nom));
    if (proches.length === 1) return { eleve: proches[0] };
    return { eleve: nom, refus: proches.length ? REFUS.homonymes : REFUS.eleve };
  };
}
/** Le lecteur de sigles : d'abord ceux du jour où le classeur a été écrit, puis ceux d'aujourd'hui, puis les codes d'origine. Rend
 *  le code, ou null pour un sigle inconnu. @param {ContexteDeLecture} contexte @returns {(cellule: unknown) => string | null} */
function lecteurDeSigles({ resultats, sigles }) {
  const connus = new Map(Object.entries(SIGLES_TOUJOURS_LUS));
  // « dépassé » d'abord : quand il n'est pas utilisé, son sigle peut être le même que celui d'un autre code, qui l'emporte
  for (const code of ["D", "NA", "PA", "A", "Abs"]) connus.set(sigleNormal(resultats.sig(code)), code);
  for (const [sigle, code] of sigles)
    if (Object.values(SIGLES_TOUJOURS_LUS).includes(code)) connus.set(sigleNormal(sigle), code);
  return cellule => {
    const sigle = sigleNormal(cellule);
    return sigle ? (connus.get(sigle) ?? null) : "";
  };
}

/** La compétence d'une colonne qui a un titre ou un code : celle de son code ; sans code, celle qu'on a déjà créée pour
 *  elle, celle qui porte ce libellé, ou une nouvelle.
 *  @param {string} id le code de la colonne @param {string} titre @param {string} disc @param {ContexteDeLecture} contexte
 *  @returns {ColonneDeDiscipline} */
function colonneDeDiscipline(id, titre, disc, { resultats, donnees, colonneConnue, noterLaColonne }) {
  const colonne = `colonne|${disc}|${rxNorm(titre)}`,
    voulu = id || colonneConnue(colonne);
  if (voulu) {
    const connue = donnees.competences.some(competence => competence.id === voulu);
    return connue ? { id: voulu } : { id: voulu, refus: REFUS.competence };
  }
  let competence = donnees.competences.find(autre => autre.disc === disc && rxNorm(autre.lib) === rxNorm(titre));
  if (!competence) {
    competence = { id: resultats.id(), disc, dom: "", lib: titre, prog: "", per: [resultats.periodeActuelle()] };
    donnees.competences.push(competence);
  }
  noterLaColonne(colonne, competence.id);
  return { id: competence.id };
}
/** Où sont, dans une feuille de discipline, la ligne des codes et celle des titres (−1 : effacée). Une feuille triée les a déplacées.
 *  La ligne des titres commence par « Élève » ; si ce mot a été changé, elle porte encore le libellé d'une compétence ; s'ils ont tous
 *  changé aussi, c'est la première ligne, juste au-dessus des codes, si elle n'est pas celle d'un élève.
 *  @param {unknown[][]} lignes @param {ReturnType<typeof chercheurDEleve>} trouver @param {Donnees} donnees */
function rangsDesEntetes(lignes, trouver, { competences }) {
  const codes = rangDesCodes(lignes),
    libelles = new Map(competences.map(({ id, lib }) => [id, rxNorm(lib)])),
    attendus = rangsEcrits(lignes[codes]).map(rang => ({
      rang,
      libelle: libelles.get(texteNormal(lignes[codes][rang])),
    })),
    porteUnLibelle = (/** @type {unknown[]} */ ligne) =>
      attendus.some(({ rang, libelle }) => libelle && rxNorm(ligne[rang]) === libelle),
    { refus } = trouver(lignes[0][0]),
    premiereSansEleve = codes === 1 && (refus === REFUS.eleve || refus === REFUS.sansNom);
  const titres = [
    lignes.findIndex(ligne => rxNorm(ligne[0]) === "eleve"),
    lignes.findIndex(porteUnLibelle),
    premiereSansEleve ? 0 : -1,
  ];
  return { codes, titres: titres.find(rang => rang >= 0) ?? -1 };
}
/** Une feuille de discipline, découpée : la discipline, les codes et les titres de ses colonnes, les lignes des élèves.
 *  @param {FeuilleLue} feuille @param {ContexteDeLecture} contexte */
function feuilleDeDisciplineDecoupee({ nom, lignes }, { donnees, listeEleves }) {
  const trouver = chercheurDEleve(listeEleves),
    rangs = rangsDesEntetes(lignes, trouver, donnees),
    codes = lignes[rangs.codes].map(texteNormal),
    connue = donnees.competences.find(competence => codes.includes(competence.id));
  return {
    codes,
    titres: (lignes[rangs.titres] || []).map(texteNormal),
    disc: disciplineDeLaFeuille(nom)?.k || connue?.disc || "autre",
    lignesDesEleves: lignes
      .filter((_, rang) => rang !== rangs.codes && rang !== rangs.titres)
      .map(ligne => ({ ligne, ...trouver(ligne[0]) })),
  };
}
/** Les cases d'une feuille de discipline, colonne par colonne : le titre (le libellé de la compétence), puis une note par élève. Seule une
 *  colonne qui a un titre ou un code en est une ; ce qui est tapé ailleurs est rendu ensuite, case par case, pour être vérifié.
 *  @param {FeuilleLue} feuille @param {ContexteDeLecture} contexte @returns {CaseSansPlace[]} */
function casesDUneDiscipline(feuille, contexte) {
  const { codes, titres, disc, lignesDesEleves } = feuilleDeDisciplineDecoupee(feuille, contexte),
    lireLeSigle = lecteurDeSigles(contexte),
    nommees = new Set(rangsEcrits(codes, titres)).add(0); // la première est celle des élèves
  /** @type {CaseSansPlace[]} */
  const cases = [];
  /** Ajoute la case d'un élève dans une colonne. @param {LigneDEleve} ligneDEleve @param {number} rang @param {ColonneDeDiscipline} colonne */
  const ajouterLaNote = ({ ligne, eleve, refus }, rang, colonne) => {
    const vue = texteNormal(ligne[rang]),
      code = lireLeSigle(vue),
      lieu = `${feuille.nom} · ${titres[rang] || `colonne ${ClasseurXlsx.colonne(rang)}`}`;
    cases.push({
      ...{ repere: repereDeNote(colonne.id || lieu, eleve), eleve, lieu },
      ...noteLue(
        vue,
        code,
        refus || colonne.refus || refusDeNoter(colonne.id, eleve, code, contexte),
        contexte.resultats
      ),
    });
  };
  for (const rang of nommees) {
    if (!rang) continue;
    const code = codes[rang] || "",
      titre = titres[rang] || "",
      colonne = colonneDeDiscipline(code, titre, disc, contexte);
    if (code && titre && !colonne.refus) cases.push(caseDuTitre(code, titre));
    for (const ligneDEleve of lignesDesEleves) ajouterLaNote(ligneDEleve, rang, colonne);
  }
  for (const ligneDEleve of lignesDesEleves)
    for (const rang of rangsEcrits(ligneDEleve.ligne))
      if (!nommees.has(rang)) ajouterLaNote(ligneDEleve, rang, { id: "", refus: REFUS.sansTitre });
  return cases.filter(estUtile);
}
/** Pourquoi on ne note pas cet élève pour cette compétence, qui s'observe ou se fait en séance ; rien si le classeur répète seulement
 *  la note posée avant. @param {string} id @param {string} eleve @param {string | null} code @param {ContexteDeLecture} contexte */
function refusDeNoter(id, eleve, code, { resultats }) {
  const competence = code ? resultats.competence(id) : undefined,
    mode = competence && resultats.modeDe(competence);
  if (!mode || mode === "note" || code === resultats.codeDe(id, eleve)) return undefined;
  return mode === "seance" ? REFUS.seance : REFUS.observee;
}
/** Ce que dit la case d'une note : son code et le sigle à montrer, ou ce qu'on y lit si le sigle est inconnu.
 *  @param {string} vue @param {string | null} code null : sigle inconnu @param {string | undefined} refus déjà connu pour sa ligne ou sa
 *  colonne @param {ResultatsComplet} resultats @returns {{valeur: string, vue: string, refus?: string}} */
function noteLue(vue, code, refus, resultats) {
  if (code === null) return { valeur: vue, vue, refus: refus || REFUS.sigle };
  return { valeur: code, vue: code && resultats.sig(code), refus };
}
/** Une case vide qu'on ne saurait pas ranger n'apprend rien. @param {CaseSansPlace} caseLue */
const estUtile = ({ refus, valeur }) => !refus || !!valeur;
/** Le titre d'une colonne est le libellé de sa compétence. @param {string} id @param {string} titre @returns {CaseSansPlace} */
const caseDuTitre = (id, titre) => ({
  repere: repereDeCompetence(id, "lib"),
  eleve: "",
  lieu: `Compétences · ${titre} · Libellé`,
  valeur: titre,
  vue: titre,
});

/** Une appréciation lue ; `coupee` : ce que le livret peut en garder, si elle est trop longue. @param {string | null} colonne « g », une
 *  discipline, ou null (colonne inconnue) @param {string} vue */
function texteDuLivret(colonne, vue) {
  const limite = colonne === "g" ? LSU_LIM.generale : LSU_LIM.discipline;
  return { valeur: vue, vue, coupee: colonne && vue.length > limite ? vue.slice(0, limite).trim() : undefined };
}
/** La période du livret qu'une ligne nomme (« S1 », « Semestre 1 », ou « 1 » : dans le découpage choisi) ; `connue` : elle existe.
 *  @param {string} ecrite @param {import("./decoupages.js").DecoupageLsu} choisi */
function periodeLue(ecrite, choisi) {
  const initiale = ecrite.charAt(0).toUpperCase(),
    { lettre, periodes } = Object.values(LSU_DECOUPE).find(decoupage => decoupage.lettre === initiale) || choisi,
    numero = +(ecrite.match(/\d+/)?.[0] || 0);
  return { lettre, numero, connue: !!periodes[numero - 1] };
}
/** Les cases d'une feuille d'appréciations : une ligne par élève et par période du livret.
 *  @param {FeuilleLue} feuille @param {ContexteDeLecture} contexte @returns {CaseSansPlace[]} */
function casesDesAppreciationsLues({ nom, lignes }, { resultats, listeEleves }) {
  const { titres, autres } = titresEtLignes(lignes, rangDesTitres(lignes, TITRES_DES_APPRECIATIONS)),
    noms = titres.map(texteNormal),
    [rangEleve, rangPeriode] = TITRES_DES_APPRECIATIONS.map(titre => noms.findIndex(texte => rxNorm(texte) === titre)),
    trouver = chercheurDEleve(listeEleves);
  return autres.flatMap(ligne => {
    const { eleve, refus: refusDeLEleve } = trouver(ligne[rangEleve]),
      periodeEcrite = texteNormal(ligne[rangPeriode]),
      { lettre, numero, connue } = periodeLue(periodeEcrite, resultats.decoupe()),
      refusDeLaPeriode = connue ? undefined : REFUS.periode;
    return rangsEcrits(noms, ligne)
      .filter(rang => rang !== rangEleve && rang !== rangPeriode)
      .map(rang => {
        const titreEcrit = noms[rang] || "",
          titre = titreEcrit || `colonne ${ClasseurXlsx.colonne(rang)}`,
          colonne = colonneAppreciation(titreEcrit),
          repere = repereDAppreciation(numero, colonne || titre, eleve);
        return {
          repere,
          cible: cibleDuRepere(repere, lettre),
          eleve,
          lieu: `${nom} · ${titre} · ${periodeEcrite || "sans période"}`,
          refus: refusDeLEleve || refusDeLaPeriode || (colonne ? undefined : REFUS.colonne),
          ...texteDuLivret(colonne, texteNormal(ligne[rang])),
        };
      })
      .filter(estUtile);
  });
}

/** Ce qu'une case de la feuille « Compétences » veut dire : sa valeur, ou pourquoi elle ne va pas.
 *  @param {string} champ @param {string} vue @returns {{valeur: string, refus?: string}} */
function champLu(champ, vue) {
  if (!vue) return { valeur: "" };
  if (champ === "per") {
    // « 1-2 » tapé dans Excel devient une date, donc un grand nombre : ce ne sont plus des périodes
    const periodes = /\d\d/.test(vue) ? "" : periodesEnTexte((vue.match(/[1-5]/g) || []).map(Number));
    return periodes ? { valeur: periodes } : { valeur: vue, refus: REFUS.periode };
  }
  if (champ === "coef") {
    const coefficient = +vue.replace(",", ".");
    return coefficient >= 0.1 && coefficient <= 100
      ? { valeur: String(coefficient) }
      : { valeur: vue, refus: REFUS.coefficient };
  }
  return { valeur: vue };
}
/** Vrai si la feuille « Compétences » a perdu sa colonne des codes : les autres ont glissé, on ne sait plus de qui elles parlent.
 *  @param {unknown[][]} lignes */
function aPerduSesCodes(lignes) {
  const titres = lignes[rangDesTitres(lignes, [rxNorm(CHAMPS_DE_COMPETENCE.lib.nom)])]?.map(rxNorm);
  return !!titres && !titres.includes("code") && titres.indexOf("libelle") !== PLACE_DES_CHAMPS.lib;
}
/** Vrai si aucune colonne de Glacis n'a été supprimée ni déplacée dans une feuille de compétences : un titre inconnu y est alors un titre
 *  changé, sinon on ne sait pas. @param {string[]} noms les titres, sans accents ni majuscules @param {unknown[][]} autres les lignes */
const colonnesEnPlace = (noms, autres) =>
  TITRES_DES_COMPETENCES.every(
    (titre, rang) =>
      [rang, -1].includes(noms.indexOf(titre)) && (!!noms[rang] || autres.some(ligne => texteNormal(ligne[rang])))
  );
/** Dans quelle colonne se lit chaque champ (−1 : dans aucune, elle a été supprimée, ou déplacée et renommée).
 *  @param {string[]} noms les titres, sans accents ni majuscules @param {boolean} enPlace @returns {[string, number][]} */
const colonnesDesChamps = (noms, enPlace) =>
  Object.entries(CHAMPS_DE_COMPETENCE).map(([champ, { nom }]) => {
    const rang = noms.indexOf(rxNorm(nom));
    return [champ, rang < 0 && enPlace ? PLACE_DES_CHAMPS[champ] : rang];
  });
/** Ce qu'une ligne contient dans les colonnes que Glacis n'y a pas mises (`rangs`). Une colonne déplacée et renommée en est une : ce que Glacis sait
 *  déjà d'un champ qu'il ne retrouve pas n'est pas à vérifier. @param {unknown[]} ligne @param {string[]} titres @param {number[]} rangs
 *  @param {Competence} competence @param {string[]} introuvables les champs sans colonne @returns {CaseSansPlace[]} */
function casesAjoutees(ligne, titres, rangs, competence, introuvables) {
  const connues = ["", ...introuvables.map(champ => CHAMPS_DE_COMPETENCE[champ].lire(competence))];
  return rangs
    .map(rang => ({ vue: texteNormal(ligne[rang]), titre: titres[rang] || `colonne ${ClasseurXlsx.colonne(rang)}` }))
    .filter(({ vue }) => !connues.includes(vue))
    .map(({ vue, titre }) => ({
      repere: repereDeCompetence(competence.id, `colonne ${titre}`),
      eleve: "",
      lieu: `Compétences · ${competence.lib} · ${titre}`,
      valeur: vue,
      vue,
      refus: REFUS.colonne,
    }));
}
/** Une feuille de compétences, découpée : ses lignes, et où lire le code et chaque champ ; `introuvables` : les champs sans colonne,
 *  `estAjoutee` : vrai pour une colonne que Glacis n'y a pas mise. @param {unknown[][]} lignes */
function feuilleDeCompetencesDecoupee(lignes) {
  const { titres, autres } = titresEtLignes(lignes, rangDesTitresDesCompetences(lignes)),
    textes = titres.map(texteNormal),
    noms = textes.map(rxNorm),
    enPlace = colonnesEnPlace(noms, autres),
    colonnes = colonnesDesChamps(noms, enPlace);
  return {
    autres,
    textes,
    rangDuCode: Math.max(0, noms.indexOf("code")),
    champs: colonnes.filter(([, rang]) => rang >= 0),
    introuvables: colonnes.filter(([, rang]) => rang < 0).map(([champ]) => champ),
    estAjoutee: (/** @type {number} */ rang) =>
      !TITRES_DES_COMPETENCES.includes(noms[rang]) && !(enPlace && rang < TITRES_DES_COMPETENCES.length),
  };
}
/** Les cases d'une feuille de compétences : libellé, domaine, périodes, coefficient, et ce qu'on y a ajouté.
 *  @param {FeuilleLue} feuille @param {ContexteDeLecture} contexte @returns {CaseSansPlace[]} */
function casesDesCompetencesLues({ lignes }, { donnees }) {
  const { autres, textes, rangDuCode, champs, introuvables, estAjoutee } = feuilleDeCompetencesDecoupee(lignes),
    parId = new Map(donnees.competences.map(competence => [competence.id, competence]));
  return autres.flatMap(ligne => {
    const id = texteNormal(ligne[rangDuCode]),
      competence = parId.get(id),
      refusDeLaLigne = competence ? undefined : REFUS.competence;
    if (!id) return ligneSansCode(ligne);
    const cases = champs.flatMap(([champ, rang]) => {
      const vue = texteNormal(ligne[rang]),
        { valeur, refus = refusDeLaLigne } = champLu(champ, vue);
      if (refus && !vue) return [];
      const lieu = `Compétences · ${competence?.lib || id} · ${CHAMPS_DE_COMPETENCE[champ].nom}`;
      return [{ repere: repereDeCompetence(id, champ), eleve: "", lieu, valeur, vue: valeur || vue, refus }];
    });
    if (!competence) return cases;
    return [...cases, ...casesAjoutees(ligne, textes, rangsEcrits(ligne).filter(estAjoutee), competence, introuvables)];
  });
}
/** Une ligne ajoutée à la main dans la feuille « Compétences », sans code : rien n'est créé, mais elle est gardée à vérifier.
 *  @param {unknown[]} ligne @returns {CaseSansPlace[]} */
function ligneSansCode(ligne) {
  const vue = Object.values(ligne).map(texteNormal).filter(Boolean).join(" · ");
  if (!vue) return [];
  return [
    { repere: `ligne|${vue}`, eleve: "", lieu: "Compétences · ligne ajoutée", valeur: vue, vue, refus: REFUS.sansCode },
  ];
}

/** Donne à chaque case sa place : sa feuille et son repère, avec un numéro si la feuille le dit plusieurs fois (une ligne recopiée).
 *  @param {string} feuille @param {CaseSansPlace[]} cases @returns {CaseLue[]} */
function avecLeursPlaces(feuille, cases) {
  /** @type {Map<string, number>} */
  const nombres = new Map();
  return cases.map(caseLue => {
    const nombre = (nombres.get(caseLue.repere) || 0) + 1;
    nombres.set(caseLue.repere, nombre);
    return { ...caseLue, place: `${feuille}|${nombre}|${caseLue.repere}` };
  });
}
/** Toutes les cases d'un classeur, telles qu'on les lit ; les colonnes ajoutées dans Excel y ont créé leur compétence.
 *  @param {FeuillesLues} feuilles @param {ContexteDeLecture} contexte @returns {CaseLue[]} */
function casesDuClasseur(feuilles, contexte) {
  /** @type {[string, (feuille: FeuilleLue, contexte: ContexteDeLecture) => CaseSansPlace[]][]} */
  const lecteurs = [
    ["competences", casesDesCompetencesLues],
    ["appreciations", casesDesAppreciationsLues],
    ["discipline", casesDUneDiscipline],
  ];
  return lecteurs.flatMap(([genre, lire]) =>
    feuillesDuGenre(feuilles, genre).flatMap(feuille => avecLeursPlaces(feuille.nom, lire(feuille, contexte)))
  );
}
/** Les codes des compétences écrits dans un classeur. @param {FeuillesLues} feuilles @returns {string[]} */
const codesDesCompetences = feuilles =>
  [
    ...feuillesDuGenre(feuilles, "competences").flatMap(({ lignes }) => {
      const { autres, rangDuCode } = feuilleDeCompetencesDecoupee(lignes);
      return autres.map(ligne => ligne[rangDuCode]);
    }),
    ...feuillesDuGenre(feuilles, "discipline").flatMap(({ lignes }) => lignes[rangDesCodes(lignes)].slice(1)),
  ]
    .map(texteNormal)
    .filter(Boolean);
/** Ce qui empêche de se fier à un classeur : une feuille de Glacis vide ou sans les titres qui la font reconnaître, ou aucune
 *  feuille de Glacis ; « » si tout va bien. Une feuille supprimée n'empêche rien : elle revient à la prochaine écriture.
 *  @param {FeuillesLues} feuilles */
function feuilleEnDefaut(feuilles) {
  const noms = Object.keys(feuilles),
    genres = new Map(noms.map(nom => [nom, genreDeLaFeuille(nom, feuilles[nom])]));
  const deGlacis = noms.filter(
    nom => nom === FEUILLE_COMPETENCES || nom === FEUILLE_APPRECIATIONS || disciplineDeLaFeuille(nom)
  );
  if (![...genres.values()].some(Boolean) && !deGlacis.length) return "il ne contient aucune feuille de Glacis";
  if (aPerduSesCodes(feuilles[FEUILLE_COMPETENCES] || []))
    return `sa feuille « ${FEUILLE_COMPETENCES} » n'a plus sa colonne « Code »`;
  const vide = deGlacis.find(nom => !feuilles[nom].length);
  if (vide) return `sa feuille « ${vide} » est vide ou abîmée`;
  const sansTitres = deGlacis.find(nom => !genres.get(nom));
  if (!sansTitres) return "";
  return sansTitres === FEUILLE_APPRECIATIONS
    ? `sa feuille « ${sansTitres} » n'a plus ses titres « Élève » et « Période » (ligne 1)`
    : `sa feuille « ${sansTitres} » n'a plus sa ligne « code » (ligne 2)`;
}

export { REFUS, feuillesSansLignesVides, casesDuClasseur, codesDesCompetences, feuilleEnDefaut };
