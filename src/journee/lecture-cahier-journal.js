/* Les étapes de la lecture tolérante d'un cahier journal Word (lireCahierJournal, dans cahier-journal-word.js) : les jours écrits librement (« Lundi 2 novembre »,
   « LUNDI 2 nov. », « Lundi 02/11 »), les tableaux et leurs colonnes reconnues par leur titre, les heures écrites
   librement (la semaine type et les horaires complétés sont dans completer-cahier-journal.js).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js), le calendrier, les niveaux de la classe et le socle
     (fichiers-word.js : ouvrir un .docx).
   Données : aucune ; lit les octets d'un .docx qu'on lui donne.
   Accroches : aucune ; lireCahierJournal (cahier-journal-word.js) enchaîne ces étapes.
   Pourquoi ainsi : lireCahierJournal est coupée en étapes qui se passent la lecture en cours (etat) ; elle reste dans
     cahier-journal-word.js, avec la création du fichier de la semaine, pour que les modules qui l'emploient ne changent pas. */
import { ajouterJours, dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { W_NS } from "../coeur/fichiers-word.js";
import { maintenant, MOIS, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import { devinerType, edtType } from "./edt-modele.js";

/** Une activité lue dans un tableau du cahier journal (ou reprise de la semaine type).
 *  @typedef {{debut: string, fin: string, titre: string, detail?: string, contenu?: string, materiel?: string,
 *    diff?: string, type?: string, icone?: string, niveau?: string, parallele?: boolean, presence?: string}
 *    & Partial<Pick<import("./edt-modele.js").CreneauDuPlan, "ressources"|"compte"|"modifType"|"report"|"enseignant"
 *      |"avec">>} CreneauLu
 *  presence : la colonne « Enseignant ou autonomie » telle qu'elle est écrite, lue une fois les horaires connus. */
/** Les journées lues, par jour « AAAA-MM-JJ » : une liste d'activités, ou un plan à plusieurs niveaux.
 *  @typedef {Object<string, (CreneauLu[]|{plan: CreneauLu[], complet: boolean})>} JoursLus */
/** La lecture en cours : le jour de référence, les jours lus, ceux qui ont des horaires, le jour courant.
 *  @typedef {{ref: ?Date, jours: Object<string, CreneauLu[]>, avecHeures: Set<string>, courant: ?string}} LectureEnCours */
/** L'emploi du temps type d'un jour, vu comme des activités lues. @param {string} jour « AAAA-MM-JJ » @returns {CreneauLu[]} */
const semaineTypeDuJour = jour => /** @type {CreneauLu[]} */ (edtType(dateDuTexte(jour)) || []);

/* le texte d'un nœud Word (w:t, tabulations, retours à la ligne) ; ses paragraphes (w:p) ; les heures écrites librement
   (« 8h30 », « 9 h », « 10:15 ») : outils de la lecture tolérante */
/** Le texte d'un nœud Word. @param {Element} noeud @returns {string} */
function texteNoeud(noeud) {
  let texte = "";
  noeud.querySelectorAll("*").forEach(element => {
    if (element.localName === "t") texte += element.textContent;
    else if (element.localName === "tab") texte += " ";
    else if (element.localName === "br") texte += "\n";
  });
  return texte;
}
/** Liste le texte de chaque paragraphe d'un nœud du document Word.
 *  @param {Element} noeud @returns {string[]} */
function paragraphes(noeud) {
  return [...noeud.getElementsByTagNameNS(W_NS, "p")]
    .map(paragraphe => texteNoeud(paragraphe).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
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
/* --- colonnes reconnues par leur titre (sinon : Horaire | Activité | Contenu | Matériel | Différenciation) --- */
/** @type {Array<[string, RegExp]>} */
const CJ_COLS = [
  ["horaire", /^(horaires?|heures?|h)$|horaire/],
  ["niveau", /^(niveaux?|niv|pour)$/],
  ["titre", /activit|discipline|domaine|matiere|titre|enseignement/],
  ["contenu", /contenu|objectif|seance|deroul|ce que je fais|competence|programme|travail/],
  ["presence", /^(enseignant ou autonomie|avec l enseignant|avec qui)$/],
  ["materiel", /materiel|document|support|ressource|a preparer/],
  ["diff", /differenc|adaptation|besoin|aide|pedagogie/],
];
const CJ_DEFAUT = { horaire: 0, titre: 1, contenu: 2, materiel: 3, diff: 4 };
/** Reconnaît les colonnes du tableau d'après leurs titres.
 *  @param {string[]} textes le texte de chaque cellule d'une ligne
 *  @returns {?Object<string, number>} le rang de chaque colonne reconnue, ou null si la ligne n'est pas une ligne de titres */
function cjEntetes(textes) {
  /** @type {Object<string, number>} */
  const map = {};
  let n = 0;
  textes.forEach((contenu, i) => {
    const texte = texteDeRecherche(contenu);
    if (!texte || texte.length > 60) return;
    const colonne = CJ_COLS.find(([cle, motif]) => !(cle in map) && motif.test(texte));
    if (colonne) {
      map[colonne[0]] = i;
      n++;
    }
  });
  const pleins = textes.filter(texte => texteDeRecherche(texte)).length;
  return n >= Math.max(2, Math.ceil(pleins * 0.6)) && "titre" in map && !textes.some(texte => heures(texte).length)
    ? map
    : null;
}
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
  /** @type {Object<string, number>} */
  let map = CJ_DEFAUT;
  for (const ligneTr of [...tableau.children].filter(enfant => enfant.localName === "tr")) {
    const cel = [...ligneTr.children].filter(enfant => enfant.localName === "tc"),
      texte = cel.map(cellule => paragraphes(cellule).join(" "));
    const pleins = texte.filter(Boolean);
    if (pleins.length === 1 && cjTesterJour(etat, pleins[0])) continue; // titre de jour dans le tableau
    const ent = cjEntetes(texte);
    if (ent) {
      map = ent;
      continue;
    } // ligne de titres de colonnes
    if (!etat.courant || cel.length < 2) continue;
    const creneau = cjActivite(etat.courant, cel, map);
    if (!creneau) continue;
    if (creneau.debut) etat.avecHeures.add(etat.courant);
    etat.jours[etat.courant].push(creneau);
  }
}
/** La cellule d'une colonne (titre, horaire…) dans une ligne du tableau, ou rien si la colonne manque ou est vide.
 *  @param {Element[]} cel @param {Object<string, number>} map @param {string} cle @returns {?Element} */
function celluleLue(cel, map, cle) {
  return map[cle] != null && cel[map[cle]] ? cel[map[cle]] : null;
}
/** Une ligne du tableau : l'activité (titre, horaires, matière reconnue dans l'emploi du temps ou devinée, détail,
 *  séance, matériel, différenciation, niveau), ou null sans titre.
 *  @param {string} courant le jour « AAAA-MM-JJ » @param {Element[]} cel @param {Object<string, number>} map
 *  @returns {?CreneauLu} */
function cjActivite(courant, cel, map) {
  const celluleTitre = celluleLue(cel, map, "titre");
  const lignesTitre = celluleTitre ? paragraphes(celluleTitre) : [];
  if (!lignesTitre.length) return null;
  const celluleHoraire = celluleLue(cel, map, "horaire");
  const h = celluleHoraire ? heures(texteNoeud(celluleHoraire)) : [];
  /* « ∥ » devant le titre : en même temps que l'activité de la classe (atelier, groupe) */
  const par = /^∥/.test(lignesTitre[0]),
    titre = lignesTitre[0].replace(/^∥\s*/, "").trim() || lignesTitre[0];
  const modele = semaineTypeDuJour(courant).find(
    creneau => texteDeRecherche(creneau.titre) === texteDeRecherche(titre)
  );
  const typeIcone = modele ? { type: modele.type, icone: modele.icone } : devinerType(titre);
  /* le texte d'une colonne du tableau, ses paragraphes séparés par « · » */
  const colonne = (/** @type {string} */ cle) => {
    const cellule = celluleLue(cel, map, cle);
    return cellule ? paragraphes(cellule).join(" · ") : "";
  };
  /** @type {CreneauLu} */
  const creneau = {
    debut: h[0] || "",
    fin: h[1] || "",
    titre,
    ...typeIcone,
    detail: lignesTitre.slice(1).join(" · ") || modele?.detail || "",
    contenu: colonne("contenu"),
    materiel: colonne("materiel"),
    diff: colonne("diff"),
  };
  const niveauTrouve = NIVEAUX.find(niveau => texteDeRecherche(niveau) === texteDeRecherche(colonne("niveau")));
  if (niveauTrouve) creneau.niveau = niveauTrouve;
  else if (par) creneau.parallele = true;
  if (map.presence != null) creneau.presence = colonne("presence");
  return creneau;
}

export { semaineTypeDuJour, texteNoeud, CJD, cjTesterJour, cjLireTableau };
