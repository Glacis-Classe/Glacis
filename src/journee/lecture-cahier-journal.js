/* La lecture tolérante d'un cahier journal Word : les jours écrits librement (« Lundi 2 novembre », « LUNDI 2 nov. »,
   « Lundi 02/11 »), puis, dans chaque tableau, une activité par ligne, telle que l'enseignant l'a écrite.
   Couche : fonctions (journee/). Emploie les colonnes d'un tableau (colonnes-du-cahier.js), le modèle (edt-modele.js), le
     calendrier, les niveaux de la classe et le socle (fichiers-word.js : ouvrir un .docx) ; employé par la relecture d'un
     cahier (relecture-du-cahier.js).
   Données : aucune ; lit les octets d'un .docx qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : cette lecture dit seulement ce qui est écrit, et ce qu'elle n'a pas pu lire. Les horaires manquants
     (completer-cahier-journal.js) et ce que Glacis savait déjà (connu-du-jour.js) viennent ensuite. Un tableau aux titres
     incompris n'est pas deviné : sa journée est « incomplète », et rien n'y sera retiré. */
import { ajouterJours, dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { enfantsCorps, ouvrirWord } from "../coeur/fichiers-word.js";
import { maintenant, MOIS, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import {
  casesDeLaLigne,
  colonnesDesTitres,
  colonnesSansTitres,
  grilleDuTableau,
  prolonger,
  rangerLesCases,
  texteNoeud,
} from "./colonnes-du-cahier.js";
import { devinerType, edtType, titreDitSaMatiere } from "./edt-modele.js";
import { pictogrammeChoisi } from "./pictogramme-du-creneau.js";

/** Une activité lue dans un tableau du cahier journal (ou reprise de la semaine type).
 *  @typedef {Partial<import("./edt-modele.js").CreneauDuPlan> & {debut: string, fin: string, titre: string,
 *    horaire?: string, presence?: string, vides?: string[]}} CreneauLu
 *  horaire : le texte de sa case Horaire (absent : elle n'en a pas en propre) ; presence : la colonne « Enseignant ou autonomie »
 *  telle qu'elle est écrite, lue une fois les horaires connus ; vides : ce que le Word dit vide (sa colonne existe, sa case est
 *  vide), à ne pas confondre avec ce dont il ne dit rien ; « type » : ni le titre ni l'emploi du temps ne disent la matière. */
/** La lecture en cours. ref : le jour de référence (nom du fichier, sinon premier jour lu) ; jours : les activités lues, par jour
 *  « AAAA-MM-JJ » ; courant : le jour du tableau lu ; incomplets : les jours dont une partie n'a pas pu être lue ;
 *  tableauxNonLus : ceux qui ont un tableau aux titres incompris, et s'il portait des heures ; lignesSansTitre : ceux qui ont
 *  une ligne remplie sans nom d'activité ; colonnesIgnorees : les titres des colonnes remplies que Glacis ne connaît pas ;
 *  lignesLarges : les lignes d'une seule case où il ne reconnaît pas d'activité.
 *  @typedef {{ref: ?Date, jours: Object<string, CreneauLu[]>, courant: ?string, incomplets: Set<string>,
 *    tableauxNonLus: Map<string, boolean>, lignesSansTitre: Set<string>, colonnesIgnorees: Set<string>,
 *    lignesLarges: Array<{jour: string, texte: string}>}} LectureEnCours */
/** @typedef {import("./colonnes-du-cahier.js").NomDeColonne} NomDeColonne */
/** L'emploi du temps type d'un jour, vu comme des activités lues. @param {string} jour « AAAA-MM-JJ » @returns {CreneauLu[]} */
const semaineTypeDuJour = jour => /** @type {CreneauLu[]} */ (edtType(dateDuTexte(jour)) || []);

/** Une lecture qui commence. @param {string} [nomFichier] il peut dire la semaine @returns {LectureEnCours} */
const nouvelleLecture = (nomFichier = "") => ({
  ref: CJD.date(nomFichier.replace(/\.docx$/i, "")),
  jours: {},
  courant: null,
  incomplets: new Set(),
  tableauxNonLus: new Map(),
  lignesSansTitre: new Set(),
  colonnesIgnorees: new Set(),
  lignesLarges: [],
});

/** Extrait les heures d'un texte (début et fin).
 *  @param {string} texte @returns {string[]} les heures « HH:MM » dans l'ordre */
function heures(texte) {
  const heuresTrouvees = [...String(texte).matchAll(/(\d{1,2})\s*[hH:]\s*(\d{2})?/g)].map(
    morceau => `${morceau[1].padStart(2, "0")}:${morceau[2] || "00"}`
  );
  return heuresTrouvees;
}
/** Les dates écrites librement : « Lundi 2 novembre 2026 », « LUNDI 2 nov. », « Lundi 02/11 », « Lundi » seul (si la semaine est connue). */
const CJD = {
  JN: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  /** Donne le numéro d'un mois d'après son nom.
   *  @param {string} texte @returns {number} de 0 à 11, -1 si le nom n'est pas reconnu */
  mois(texte) {
    const normal = texteDeRecherche(texte);
    if (normal.length < 3) return -1;
    return MOIS.findIndex(
      nomMois => texteDeRecherche(nomMois).startsWith(normal) || normal.startsWith(texteDeRecherche(nomMois))
    );
  },
  /** Cherche l'année d'une date écrite sans année : la plus proche du jour de référence.
   *  @param {number} jourDuMois @param {number} mois @param {number} anneeEcrite 0 si rien n'est écrit
   *  @param {?Date} [ref] @returns {?Date} */
  annee(jourDuMois, mois, anneeEcrite, ref) {
    if (anneeEcrite) return new Date(anneeEcrite < 100 ? 2000 + anneeEcrite : anneeEcrite, mois, jourDuMois);
    const reference = ref || maintenant();
    /** @type {?Date} */
    let best = null;
    for (const annee of [reference.getFullYear() - 1, reference.getFullYear(), reference.getFullYear() + 1]) {
      const date = new Date(annee, mois, jourDuMois);
      if (!best || Math.abs(Number(date) - Number(reference)) < Math.abs(Number(best) - Number(reference))) best = date;
    }
    return best;
  },
  /** Une date dans un texte libre (nom de fichier, « semaine du … »).
   *  @param {string|null|undefined} brut @param {?Date} [ref] @returns {?Date} */
  date(brut, ref) {
    const texte = String(brut || "").toLowerCase();
    let trouve;
    if ((trouve = texte.match(/(\d{4})-(\d{2})-(\d{2})/))) return new Date(+trouve[1], +trouve[2] - 1, +trouve[3]);
    if ((trouve = texte.match(/\b(1er|\d{1,2})\s+([a-zéèêûôîç]{3,})\.?(?:\s+(\d{4}))?/))) {
      const moisNum = this.mois(trouve[2]);
      if (moisNum >= 0)
        return this.annee(trouve[1] === "1er" ? 1 : +trouve[1], moisNum, trouve[3] ? +trouve[3] : 0, ref);
    }
    if (
      (trouve = texte.match(/\b(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b/)) &&
      +trouve[2] >= 1 &&
      +trouve[2] <= 12
    )
      return this.annee(+trouve[1], +trouve[2] - 1, trouve[3] ? +trouve[3] : 0, ref);
    return null;
  },
  /** Titre d'un jour : commence par le nom du jour, suivi d'une date ou de rien.
   *  @param {string|null|undefined} brut @param {?Date} [ref] @returns {?Date} */
  jour(brut, ref) {
    const texte = String(brut || "")
      .replace(/\s+/g, " ")
      .trim();
    if (texte.length > 60) return null;
    const trouve = texte.match(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b[\s,.:–—-]*(.*)$/i);
    if (!trouve) return null;
    const reste = trouve[2].trim(),
      numeroJour = this.JN.indexOf(trouve[1].toLowerCase());
    if (!reste || /^[:–—\-.,]*$/.test(reste)) {
      if (!ref) return null;
      const lundiRef = lundiDe(ref);
      return ajouterJours(lundiRef, (numeroJour + 6) % 7);
    }
    if (!/^(1er|\d)/i.test(reste)) return null;
    return this.date(reste, ref);
  },
};
/** Un titre de jour (« Lundi 2 novembre ») devient le jour courant ; « Semaine du … » donne le jour de référence.
 *  @param {LectureEnCours} etat @param {string} texte @returns {boolean} vrai si c'était un titre de jour */
function cjTesterJour(etat, texte) {
  const jourTrouve = CJD.jour(texte, etat.ref);
  if (jourTrouve) {
    etat.courant = texteDeLaDate(jourTrouve);
    etat.jours[etat.courant] = etat.jours[etat.courant] || [];
    etat.ref = etat.ref || jourTrouve;
    return true;
  }
  if (/semaine/i.test(texte) && !etat.courant) {
    const dateTrouvee = CJD.date(texte.replace(/^.*semaine/i, ""));
    if (dateTrouvee) etat.ref = dateTrouvee;
  }
  return false;
}
/** Un tableau : ses lignes de titres de colonnes, un titre de jour écrit dans le tableau, puis une activité par ligne.
 *  @param {LectureEnCours} etat @param {Element} tableau */
function cjLireTableau(etat, tableau) {
  const grille = grilleDuTableau(tableau);
  /** @type {?import("./colonnes-du-cahier.js").ColonnesLues} */
  let colonnes = null;
  /** @type {import("./colonnes-du-cahier.js").CasesRangees} */
  let dessus = new Map();
  /** Les jours dont ce tableau n'a pas livré les activités, et s'il y portait des heures. @type {Map<string, boolean>} */
  const nonLus = new Map();
  for (const ligne of enfantsCorps(tableau).filter(enfant => enfant.localName === "tr")) {
    const cases = casesDeLaLigne(ligne, grille),
      pleines = cases.map(({ lignes }) => lignes.join(" ")).filter(Boolean);
    if (pleines.length === 1 && cjTesterJour(etat, pleines[0])) continue; // titre de jour dans le tableau
    /** @type {?import("./colonnes-du-cahier.js").ColonnesLues} */
    const titres = pleines.some(texte => heures(texte).length) ? null : colonnesDesTitres(cases, colonnes);
    if (titres) {
      colonnes = titres;
      dessus = new Map();
      nonLus.delete(etat.courant || "");
      continue;
    }
    if (!etat.courant || !pleines.length) continue;
    if (cases.length < 2) {
      lireLaLigneLarge(etat, etat.courant, cases[0], colonnes);
      dessus = new Map();
      continue;
    }
    colonnes ||= colonnesALaPlaceDesTitres(nonLus, etat.courant, cases);
    if (!colonnes) continue;
    dessus = prolonger(rangerLesCases(cases, colonnes), dessus);
    lireLaLigne(etat, etat.courant, dessus, colonnes);
  }
  noterLesNonLus(etat, nonLus);
}
/** Note les jours dont un tableau n'a pas pu être lu. @param {LectureEnCours} etat @param {Map<string, boolean>} nonLus */
function noterLesNonLus(etat, nonLus) {
  for (const [jour, aDesHeures] of nonLus) {
    etat.tableauxNonLus.set(jour, aDesHeures || !!etat.tableauxNonLus.get(jour));
    etat.incomplets.add(jour);
  }
}
/** Une ligne d'un tableau dont les titres ne sont pas (encore) reconnus. Un tableau fait à la main peut n'en avoir aucun : son
 *  horaire est alors dans la première case, dès la première ligne. Sinon, rien n'est deviné : le jour est à signaler.
 *  @param {Map<string, boolean>} nonLus @param {string} jour @param {import("./colonnes-du-cahier.js").CaseLue[]} cases */
function colonnesALaPlaceDesTitres(nonLus, jour, cases) {
  const aUneHeure = heures(cases[0].lignes.join(" ")).length > 0,
    sansTitres = aUneHeure && !nonLus.has(jour) ? colonnesSansTitres(cases) : null;
  if (sansTitres) return sansTitres;
  if (nonLus.has(jour) || cases.filter(({ lignes }) => lignes.length).length > 1)
    nonLus.set(jour, aUneHeure || !!nonLus.get(jour));
  return null;
}
/** Des mots qui partagent la journée sans être une activité : « Matin », « Après-midi (de 13 h 30 à 16 h 30) ». */
const PARTIE_DE_LA_JOURNEE = /^(?:l |la |le )?(?:matin|matinee|midi|pause meridienne|apres midi|journee)$/;
/** Une ou deux heures dans un texte : « 13 h 30 », « de 13 h 30 à 16 h 30 ». */
const HEURES_DANS_UN_TEXTE =
  /(?:\bde\s+)?\d{1,2}\s*[hH:]\s*(?:\d{2})?(?:\s*(?:[-–—→]|à|a)\s*\d{1,2}\s*[hH:]\s*(?:\d{2})?)?/g;
/** Des heures en tête d'une ligne : « 8 h 30 – 9 h », « De 8 h 30 à 9 h : ». */
const HEURES_EN_TETE = /^(?:[dD]e\s+)?(?:\d{1,2}\s*[hH:]\s*(?:\d{2})?(?:\s|[-–—→:]|(?:à|a|de)(?=\s*\d))*)+/;
/** Lit une ligne d'une seule case, sur toute la largeur du tableau : une activité si elle commence par ses heures (début et
 *  fin), ou si l'emploi du temps en a une de ce nom. « Bruno part à 15 h » est une remarque : elle est à signaler, sauf
 *  « Matin » ou « Après-midi ». @param {LectureEnCours} etat @param {string} jour
 *  @param {import("./colonnes-du-cahier.js").CaseLue} lue @param {?import("./colonnes-du-cahier.js").ColonnesLues} colonnes
 *  aucune : elle est au-dessus des titres, où une ligne sans heures est le titre du tableau */
function lireLaLigneLarge(etat, jour, lue, colonnes) {
  const texte = lue.lignes.join(" "),
    sansHeures = texteDeRecherche(texte.replace(HEURES_DANS_UN_TEXTE, " ")),
    aSesHeures = heures(texte.match(HEURES_EN_TETE)?.[0] ?? "").length > 1,
    prevue = semaineTypeDuJour(jour).find(({ titre }) => texteDeRecherche(titre) === sansHeures);
  if (!prevue && PARTIE_DE_LA_JOURNEE.test(sansHeures)) return;
  if (!colonnes || !(prevue || aSesHeures)) {
    if (colonnes || aSesHeures) etat.lignesLarges.push({ jour, texte });
    return;
  }
  const { titre = 0, horaire } = colonnes.rangs,
    intitule = prevue ? [prevue.titre] : lue.lignes.map(ligne => ligne.replace(HEURES_EN_TETE, "")),
    /** @type {import("./colonnes-du-cahier.js").CasesRangees} */
    rangees = new Map([[titre, { ...lue, lignes: intitule }]]);
  if (horaire !== undefined && heures(texte).length) rangees.set(horaire, lue);
  lireLaLigne(etat, jour, rangees, colonnes);
}
/** Lit une ligne du tableau : son activité, ou ce qui empêche de la lire. @param {LectureEnCours} etat @param {string} jour
 *  @param {import("./colonnes-du-cahier.js").CasesRangees} rangees
 *  @param {import("./colonnes-du-cahier.js").ColonnesLues} colonnes */
function lireLaLigne(etat, jour, rangees, { rangs, inconnus }) {
  const caseDe = (/** @type {NomDeColonne} */ nom) => rangees.get(rangs[nom] ?? -1),
    creneau = cjActivite(jour, caseDe);
  for (const [rang, titre] of inconnus) if (rangees.get(rang)?.lignes.length) etat.colonnesIgnorees.add(titre);
  if (creneau) etat.jours[jour].push(creneau);
  else if (["contenu", "materiel", "diff"].some(nom => caseDe(/** @type {NomDeColonne} */ (nom))?.lignes.length)) {
    etat.lignesSansTitre.add(jour);
    etat.incomplets.add(jour);
  }
}
/** Ce que la ligne dit vide : une case vide dans une colonne qui existe, pas de seconde ligne sous le titre (le détail lu vient
 *  alors de l'emploi du temps), pas de « ∥ » devant lui. @param {CreneauLu} creneau
 *  @param {(nom: NomDeColonne) => boolean} aUneCase cette ligne a-t-elle une case dans cette colonne ?
 *  @param {{par: boolean, detail: boolean, modele?: CreneauLu}} ecrit ce que la case du titre contient ; modele : l'activité
 *  de l'emploi du temps qui a ce titre @returns {string[]} */
function champsVides(creneau, aUneCase, { par, detail, modele }) {
  const colonnes = /** @type {Array<"contenu"|"materiel"|"diff"|"niveau">} */ ([
    "contenu",
    "materiel",
    "diff",
    "niveau",
  ]);
  return [
    ...colonnes.filter(nom => aUneCase(nom) && !creneau[nom]),
    ...(detail ? [] : ["detail"]),
    ...(par ? [] : ["parallele"]),
    ...(modele || titreDitSaMatiere(creneau.titre) ? [] : ["type"]),
  ];
}
/** @param {string} texte */
const surUneLigne = texte => texte.replace(/\s+/g, " ").trim();
/** La case du titre : le titre, ce qui est écrit dessous (« · » entre deux paragraphes), et « ∥ » devant une activité qui a lieu
 *  en même temps que celle de la classe. @param {string[]} lignes @returns {?{titre: string, dessous: string, par: boolean}} */
function titreLu(lignes) {
  const [premiere, ...suite] = lignes.map(surUneLigne).filter(Boolean);
  if (!premiere) return null;
  return {
    titre: premiere.replace(/^∥\s*/, "").trim() || premiere,
    dessous: suite.join(" · "),
    par: premiere.startsWith("∥"),
  };
}
/** Une heure de la journée, de 00:00 à 23:59 : « 25h70 » est une faute de frappe. */
const HEURE_DE_LA_JOURNEE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
/** Les heures d'une case, et son texte. Une heure qui n'existe pas rend tout l'horaire douteux : il est mal écrit, comme une case
 *  sans heure. Réunie avec celle du dessus, la case n'est pas à cette ligne : ses heures ne servent qu'à défaut.
 *  @param {import("./colonnes-du-cahier.js").CaseLue} [caseHoraire] @returns {{debut: string, fin: string, horaire?: string}} */
function horaireLu(caseHoraire) {
  const texte = caseHoraire?.lignes.join(" ") ?? "",
    ecrites = heures(texte).slice(0, 2),
    [debut = "", fin = ""] = ecrites.every(heure => HEURE_DE_LA_JOURNEE.test(heure)) ? ecrites : [];
  return caseHoraire && !caseHoraire.suite ? { debut, fin, horaire: texte } : { debut, fin };
}
/** La matière d'une activité lue, et son pictogramme s'il a été choisi à la main dans l'emploi du temps type.
 *  @param {string} titre @param {CreneauLu} [modele] la même activité dans la semaine type */
const matiereLue = (titre, modele) => ({
  type: modele?.type ?? devinerType(titre),
  icone: pictogrammeChoisi(modele) || undefined,
});

/** Une ligne du tableau : l'activité (titre, horaires, matière reconnue dans l'emploi du temps ou devinée, détail,
 *  séance, matériel, différenciation, niveau), ou null sans titre.
 *  @param {string} courant le jour « AAAA-MM-JJ »
 *  @param {(nom: NomDeColonne) => import("./colonnes-du-cahier.js").CaseLue | undefined} caseDe la case d'une colonne ; rien si
 *  la colonne manque, ou si une fusion la couvre @returns {?CreneauLu} */
function cjActivite(courant, caseDe) {
  const caseHoraire = caseDe("horaire"),
    lignes = caseDe("titre")?.lignes ?? [],
    intitule = titreLu(
      // l'horaire et le titre fusionnés dans une seule case
      caseHoraire === caseDe("titre") ? lignes.map(ligne => ligne.replace(HEURES_EN_TETE, "")) : lignes
    );
  if (!intitule) return null;
  /* le texte d'une colonne du tableau, ses paragraphes séparés par « · » ; une séance garde un paragraphe par ligne */
  const colonne = (/** @type {NomDeColonne} */ nom) => caseDe(nom)?.lignes.map(surUneLigne).join(" · ") ?? "",
    { titre, dessous, par } = intitule,
    modele = semaineTypeDuJour(courant).find(prevue => texteDeRecherche(prevue.titre) === texteDeRecherche(titre)),
    niveau = NIVEAUX.find(connu => texteDeRecherche(connu) === texteDeRecherche(colonne("niveau"))),
    /** @type {CreneauLu} */
    creneau = {
      ...horaireLu(caseHoraire),
      titre,
      ...matiereLue(titre, modele),
      detail: dessous || modele?.detail || "",
      contenu: caseDe("contenu")?.lignes.join("\n") ?? "",
      materiel: colonne("materiel"),
      diff: colonne("diff"),
    };
  if (niveau) creneau.niveau = niveau;
  else if (par) creneau.parallele = true;
  if (caseDe("presence")) creneau.presence = colonne("presence");
  creneau.vides = champsVides(creneau, nom => !!caseDe(nom), { par, detail: !!dessous, modele });
  return creneau;
}

/** Les journées écrites dans un cahier journal Word, telles quelles.
 *  @param {ArrayBuffer} octets le fichier .docx @param {string} nomFichier son nom (la semaine qu'il décrit)
 *  @returns {Promise<LectureEnCours>} */
async function lireLesJours(octets, nomFichier) {
  const { arbre, corps } = await ouvrirWord(octets);
  // un document coupé au milieu : le navigateur en rend le début, comme si le reste avait été effacé
  if (arbre.getElementsByTagName("parsererror").length) throw new Error("ce fichier est abîmé ou incomplet");
  const etat = nouvelleLecture(nomFichier);
  for (const noeud of enfantsCorps(corps)) {
    if (noeud.localName === "p") cjTesterJour(etat, texteNoeud(noeud));
    else if (noeud.localName === "tbl") cjLireTableau(etat, noeud);
  }
  return etat;
}

export { semaineTypeDuJour, nouvelleLecture, CJD, cjTesterJour, cjLireTableau, lireLesJours };
