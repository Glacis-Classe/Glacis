/* Le cahier journal Word : lecture tolérante (lireCahierJournal : jours écrits librement, tableaux, colonnes reconnues
   par leur titre) et création du fichier de la semaine (CJWord : rempli de ce qui est préparé).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js), la dernière semaine finie (rapport.js :
     SemaineFinie), le calendrier, les niveaux de la classe et le socle (fichiers-word.js :
     ouvrir, emballer et télécharger un .docx).
   Données : écrit et retire cahier-journal/<semaine>.docx dans le dossier de la classe (CJWord.ecrire, retirer) ; note le
     fichier créé dans les imports (EdtDonnees.enregistrerCj).
   Accroches : déclare l'action « cahier-journal » de l'assistant (Actions.declarer) ; son geste « Voir la semaine » ouvre
     Préparer par le socle (ouvrirVue).
   Pourquoi ainsi : lireCahierJournal est coupée en étapes qui se passent la lecture
     en cours (L) ; l'ouverture d'un .docx, son enveloppe et son téléchargement sont dans coeur/fichiers-word.js
     (communs aux autres modules Word). */
import { ajouterJours, dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Dialogue } from "../coeur/dialogues.js";
import { enfantsCorps, ouvrirWord, paquetWord, telechargerWord, W_NS } from "../coeur/fichiers-word.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import {
  dateTexte,
  heureTexte,
  heureVers,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  MOIS,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { ouvrirVue } from "../coeur/vues.js";
import { coursDouble, NIVEAUX, niveauxClasse, nomClasse } from "../eleves/eleves-et-appel.js";
import { creneaux, devinerType, EdtDonnees, edtType, planComplet } from "./edt-modele.js";
import { SemaineFinie } from "./rapport.js";

/* le texte d'un nœud Word (w:t, tabulations, retours à la ligne) ; ses paragraphes (w:p) ; les heures écrites librement
   (« 8h30 », « 9 h », « 10:15 ») : outils de la lecture tolérante */
function texteNoeud(n) {
  let texte = "";
  n.querySelectorAll("*").forEach(element => {
    if (element.localName === "t") texte += element.textContent;
    else if (element.localName === "tab") texte += " ";
    else if (element.localName === "br") texte += "\n";
  });
  return texte;
}
/** Liste le texte de chaque paragraphe d'un nœud du document Word. */
function paragraphes(n) {
  return [...n.getElementsByTagNameNS(W_NS, "p")]
    .map(paragraphe => texteNoeud(paragraphe).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
/** Extrait les heures d'un texte (début et fin). */
function heures(texte) {
  const heuresTrouvees = [...String(texte).matchAll(/(\d{1,2})\s*[hH:]\s*(\d{2})?/g)].map(
    morceau => `${morceau[1].padStart(2, "0")}:${morceau[2] || "00"}`
  );
  return heuresTrouvees;
}
/* --- dates écrites librement : « Lundi 2 novembre 2026 », « LUNDI 2 nov. », « Lundi 02/11 », « Lundi » seul (si la semaine est connue) --- */
const CJD = {
  JN: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  /** Donne le numéro d'un mois d'après son nom. */
  mois(texte) {
    const normal = texteDeRecherche(texte);
    if (normal.length < 3) return -1;
    return MOIS.findIndex(
      nomMois => texteDeRecherche(nomMois).startsWith(normal) || normal.startsWith(texteDeRecherche(nomMois))
    );
  },
  /** Cherche l'année d'une date écrite sans année. */
  annee(j, mois, y, ref) {
    if (y) return new Date(y < 100 ? 2000 + y : y, mois, j);
    const reference = ref || maintenant();
    /** @type {?Date} */
    let best = null;
    for (const annee of [reference.getFullYear() - 1, reference.getFullYear(), reference.getFullYear() + 1]) {
      const date = new Date(annee, mois, j);
      if (!best || Math.abs(Number(date) - Number(reference)) < Math.abs(Number(best) - Number(reference))) best = date;
    }
    return best;
  },
  /* une date dans un texte libre (nom de fichier, « semaine du … ») */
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
  /* titre d'un jour : commence par le nom du jour, suivi d'une date ou de rien */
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
  ["materiel", /materiel|document|support|ressource|a preparer/],
  ["diff", /differenc|adaptation|besoin|aide|pedagogie/],
];
const CJ_DEFAUT = { horaire: 0, titre: 1, contenu: 2, materiel: 3, diff: 4 };
/** Reconnaît les colonnes du tableau d'après leurs titres. */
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
/** Les journées écrites dans un cahier journal Word.
 *  @param {ArrayBuffer} buf les octets du fichier .docx @param {string} nomFichier son nom (la semaine qu'il décrit)
 *  @returns {Promise<Object<string, (object[]|{plan: object[], complet: boolean})>>} les créneaux de chaque jour (« AAAA-MM-JJ ») */
async function lireCahierJournal(buf, nomFichier) {
  const { corps } = await ouvrirWord(buf);
  /* la lecture en cours : le jour de référence (d'après le nom du fichier, sinon le premier jour lu), les jours lus,
     ceux qui ont des horaires, le jour courant */
  const etat = {
    ref: CJD.date(String(nomFichier || "").replace(/\.docx$/i, "")),
    jours: {},
    avecHeures: new Set(),
    courant: null,
  };
  for (const n of enfantsCorps(corps)) {
    if (n.localName === "p") cjTesterJour(etat, texteNoeud(n));
    else if (n.localName === "tbl") cjLireTableau(etat, n);
  }
  cjCompleterSemaineType(etat.jours, etat.avecHeures);
  cjCompleterHoraires(etat.jours);
  return etat.jours;
}
/* un titre de jour (« Lundi 2 novembre ») devient le jour courant ; « Semaine du … » donne le jour de référence */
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
/* un tableau : ses lignes de titres de colonnes, un titre de jour écrit dans le tableau, puis une activité par ligne */
function cjLireTableau(etat, n) {
  /** @type {Object<string, number>} */
  let map = CJ_DEFAUT;
  for (const ligneTr of [...n.children].filter(enfant => enfant.localName === "tr")) {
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
/* la cellule d'une colonne (titre, horaire…) dans une ligne du tableau, ou rien si la colonne manque ou est vide */
function celluleLue(cel, map, cle) {
  return map[cle] != null && cel[map[cle]] ? cel[map[cle]] : null;
}
/* une ligne du tableau : l'activité (titre, horaires, matière reconnue dans l'emploi du temps ou devinée, détail,
   séance, matériel, différenciation, niveau), ou null sans titre */
function cjActivite(courant, cel, map) {
  const celluleTitre = celluleLue(cel, map, "titre");
  const lignesTitre = celluleTitre ? paragraphes(celluleTitre) : [];
  if (!lignesTitre.length) return null;
  const celluleHoraire = celluleLue(cel, map, "horaire");
  const h = celluleHoraire ? heures(texteNoeud(celluleHoraire)) : [];
  /* « ∥ » devant le titre : en même temps que l'activité de la classe (atelier, groupe) */
  const par = /^∥/.test(lignesTitre[0]),
    titre = lignesTitre[0].replace(/^∥\s*/, "").trim() || lignesTitre[0];
  const modele = (edtType(dateDuTexte(courant)) || []).find(
    creneau => texteDeRecherche(creneau.titre) === texteDeRecherche(titre)
  );
  const typeIcone = modele ? { type: modele.type, icone: modele.icone } : devinerType(titre);
  /* le texte d'une colonne du tableau, ses paragraphes séparés par « · » */
  const colonne = k => {
    const cellule = celluleLue(cel, map, k);
    return cellule ? paragraphes(cellule).join(" · ") : "";
  };
  /** @type {{debut: string, fin: string, titre: string, detail: string, contenu: string, materiel: string, diff: string,
   *  type: *, icone: *, niveau?: string, parallele?: boolean}} */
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
  return creneau;
}
/** jour sans aucun horaire : on complète la semaine type (les activités reconnues reçoivent le contenu écrit) */
function cjCompleterSemaineType(jours, avecHeures) {
  for (const [k, liste] of Object.entries(jours)) {
    if (avecHeures.has(k) || !liste.length) continue;
    const base = structuredClone(edtType(dateDuTexte(k)) || []),
      pris = new Set();
    for (const creneau of liste) {
      const j = base.findIndex(
        (existant, i) => !pris.has(i) && texteDeRecherche(existant.titre) === texteDeRecherche(creneau.titre)
      );
      if (j < 0) continue;
      pris.add(j);
      for (const champ of ["contenu", "materiel", "diff"]) if (creneau[champ]) base[j][champ] = creneau[champ];
    }
    jours[k] = base.length ? base : liste;
  }
}
/** Complète le début et la fin d'une activité d'après sa voisine du groupe : une activité parallèle prend l'horaire de
 *  la précédente, les autres commencent à sa fin ; la première prend le début de la journée type (8 h 30 à défaut). */
function cjCompleterHorairesDeLActivite(groupe, rang, jour) {
  const creneau = groupe[rang];
  if (!creneau.debut && creneau.parallele && rang > 0) {
    creneau.debut = groupe[rang - 1].debut;
    creneau.fin ||= groupe[rang - 1].fin;
  }
  const debutDeLaJournee = (edtType(dateDuTexte(jour)) || [])[0]?.debut || "08:30";
  if (!creneau.debut) creneau.debut = rang > 0 ? groupe[rang - 1].fin || groupe[rang - 1].debut : debutDeLaJournee;
  if (!creneau.fin) creneau.fin = groupe[rang + 1]?.debut || heureVers(minutesDepuisMinuit(creneau.debut) + 30);
}
/** Les activités d'un niveau, horaires complétés, champs vides retirés, sans celles qui n'ont pas d'horaire valable. */
function cjHorairesDuGroupe(groupe, jour) {
  groupe.forEach((creneau, rang) => cjCompleterHorairesDeLActivite(groupe, rang, jour));
  groupe.forEach(creneau => {
    for (const champ of ["contenu", "materiel", "diff", "detail"]) if (!creneau[champ]) delete creneau[champ];
  });
  return groupe.filter(
    creneau => creneau.debut && creneau.fin && minutesDepuisMinuit(creneau.fin) > minutesDepuisMinuit(creneau.debut)
  );
}
/** horaires manquants : complétés niveau par niveau (colonne « Niveau » : plusieurs activités au même moment) */
function cjCompleterHoraires(jours) {
  for (const [k, listeJour] of Object.entries(jours)) {
    const premierNiveau = niveauxClasse()[0],
      fils = {};
    listeJour.forEach(creneau =>
      (fils[creneau.niveau && creneau.niveau !== premierNiveau ? creneau.niveau : ""] ||= []).push(creneau)
    );
    const tout = [];
    for (const groupe of Object.values(fils)) tout.push(...cjHorairesDuGroupe(groupe, k));
    tout.sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
    if (!tout.length) delete jours[k];
    else jours[k] = tout.some(creneau => creneau.niveau) ? { plan: tout, complet: true } : tout;
  }
}

/** Le cahier journal Word de la semaine : son nom, le créer rempli de ce qui est préparé (ecrire), le retirer s'il n'a pas été modifié (retirer), l'exporter (exporter). */
const CahierJournalWord = {
  nom(lundi) {
    return `Cahier journal - semaine du ${lundi.getDate() === 1 ? "1er" : lundi.getDate()} ${MOIS[lundi.getMonth()]} ${lundi.getFullYear()}.docx`;
  },
  /* toute la journée, activités en parallèle comprises (marquées « ∥ », relues ainsi) */
  jours(lundi) {
    /** @type {Array<[Date, object[]]>} */
    const resultat = [],
      niveaux = niveauxClasse();
    for (let k = 0; k < 7; k++) {
      const date = ajouterJours(lundi, k),
        planJour = creneaux(date);
      if (planJour?.length)
        resultat.push([
          date,
          coursDouble()
            ? this.tousNiveaux(date)
            : (planComplet(date) || []).filter(creneau => !creneau.niveau || niveaux.includes(creneau.niveau)),
        ]);
    }
    return resultat;
  },
  /* cours double ou triple : une ligne par activité et par niveau (même créneau, ou horaires propres) */
  tousNiveaux(date) {
    const niveaux = niveauxClasse(),
      out = [];
    for (const creneau of planComplet(date) || []) {
      if (creneau.niveau && !niveaux.includes(creneau.niveau)) continue;
      if (
        !creneau.niveau &&
        creneau.variantesParNiveau &&
        Object.keys(creneau.variantesParNiveau).some(niveau => niveaux.includes(niveau))
      ) {
        out.push({ ...creneau, variantesParNiveau: undefined, niveau: niveaux[0] });
        for (const [niveau, x] of Object.entries(creneau.variantesParNiveau))
          if (niveaux.includes(niveau))
            out.push({
              ...creneau,
              variantesParNiveau: undefined,
              titre: x.titre,
              detail: x.detail || "",
              contenu: "",
              materiel: "",
              diff: "",
              niveau,
            });
      } else out.push(creneau);
    }
    return out.sort(
      (premier, second) =>
        minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut) ||
        niveaux.indexOf(premier.niveau || "") - niveaux.indexOf(second.niveau || "")
    );
  },
  /** Écrit un morceau de texte du document. */
  x: creneau =>
    String(creneau ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
  /* un passage de texte du document : gras, italique, couleur et taille choisis dans options */
  run(texte, options = {}) {
    const couleur = options.couleur ? `<w:color w:val="${options.couleur}"/>` : "";
    const taille = options.taille ? `<w:sz w:val="${options.taille}"/><w:szCs w:val="${options.taille}"/>` : "";
    return (
      `<w:r><w:rPr>${options.gras ? "<w:b/>" : ""}${options.i ? "<w:i/>" : ""}${couleur}${taille}</w:rPr>` +
      `<w:t xml:space="preserve">${this.x(texte)}</w:t></w:r>`
    );
  },
  /** Écrit un paragraphe du document. */
  paragraphe(texte, options = {}) {
    const lignes = String(texte ?? "").split(/\n+/);
    return lignes
      .map(ligneXml => {
        const espaces = `<w:spacing w:before="${options.espaceAvant || 0}" w:after="${options.espaceApres ?? 40}"/>`;
        const alignement = options.jc ? `<w:jc w:val="${options.jc}"/>` : "";
        return (
          `<w:p><w:pPr>${options.sautDePage ? "<w:pageBreakBefore/>" : ""}${espaces}${alignement}</w:pPr>` +
          `${ligneXml ? this.run(ligneXml, options) : ""}</w:p>`
        );
      })
      .join("");
  },
  cell(w, contenuXml, fond) {
    return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${fond}"/>` : ""}</w:tcPr>${contenuXml || "<w:p/>"}</w:tc>`;
  },
  W: [1450, 2900, 5500, 2900, 2648],
  W2: [1350, 950, 2600, 5150, 2700, 2648],
  /* le début d'un tableau : bordures, largeurs des colonnes, ligne des titres (répétée en haut de chaque page par Word) */
  debutDuTableau(largeurs, titres) {
    const bordures = ["top", "left", "bottom", "right", "insideH", "insideV"]
      .map(cote => `<w:${cote} w:val="single" w:sz="4" w:space="0" w:color="9AA3AD"/>`)
      .join("");
    const marges =
      `<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/>` +
      `<w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>`;
    const colonnes = largeurs.map(largeur => `<w:gridCol w:w="${largeur}"/>`).join("");
    const ligneDesTitres = titres
      .map((texte, i) =>
        this.cell(largeurs[i], this.paragraphe(texte, { gras: 1, taille: 19, couleur: "FFFFFF" }), "B5531A")
      )
      .join("");
    return (
      `<w:tbl><w:tblPr><w:tblW w:w="${largeurs.reduce((cumul, largeur) => cumul + largeur)}" w:type="dxa"/>` +
      `<w:tblBorders>${bordures}</w:tblBorders><w:tblLayout w:type="fixed"/>${marges}</w:tblPr>` +
      `<w:tblGrid>${colonnes}</w:tblGrid>` +
      `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${ligneDesTitres}</w:tr>`
    );
  },
  /* la cellule « Niveau » d'une activité (cours double) : « Tous », ou le niveau, en bleu s'il n'est pas le premier */
  celluleDuNiveau(creneau, largeur, fond) {
    return this.cell(
      largeur,
      this.paragraphe(creneau.niveau || "Tous", {
        gras: !!creneau.niveau,
        taille: 18,
        couleur: creneau.niveau && creneau.niveau !== niveauxClasse()[0] ? "1F4FA3" : null,
      }),
      fond
    );
  },
  /* la cellule « Activité » : titre (« ∥ » devant une activité en même temps que la classe), puis son détail */
  celluleDeLActivite(creneau, largeur, estPause, fond) {
    const titre = this.paragraphe((creneau.parallele && !estPause ? "∥ " : "") + creneau.titre, {
      gras: !estPause,
      taille: estPause ? 18 : 20,
      couleur: estPause ? "6B7480" : null,
    });
    const detail =
      creneau.detail && !estPause ? this.paragraphe(creneau.detail, { taille: 17, couleur: "5A6470" }) : "";
    return this.cell(largeur, titre + detail, fond);
  },
  /* une ligne du tableau ; une pause est grisée, sans contenu, et n'a pas de hauteur minimale */
  ligneDuTableau(creneau, largeurs, dbl) {
    const estPause = creneau.type === "pause",
      h = `${heureTexte(minutesDepuisMinuit(creneau.debut))} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}`,
      fond = estPause ? "ECEEF1" : null;
    /* une colonne de texte (séance, matériel, différenciation), vide pour une pause */
    const colonne = (largeur, texte) =>
      this.cell(largeur, estPause ? "" : this.paragraphe(texte || "", { taille: 19 }), fond);
    return (
      `<w:tr><w:trPr><w:cantSplit/>${estPause ? "" : `<w:trHeight w:val="760" w:hRule="atLeast"/>`}</w:trPr>` +
      this.cell(largeurs[0], this.paragraphe(h, { taille: 18 }), fond) +
      (dbl ? this.celluleDuNiveau(creneau, largeurs.at(-5), fond) : "") +
      this.celluleDeLActivite(creneau, largeurs.at(-4), estPause, fond) +
      colonne(largeurs.at(-3), creneau.contenu) +
      colonne(largeurs.at(-2), creneau.materiel) +
      colonne(largeurs.at(-1), creneau.diff) +
      `</w:tr>`
    );
  },
  /** Écrit un tableau (une ligne par activité). */
  table(planJour) {
    // avec un cours double, une colonne « Niveau » s'ajoute et les largeurs changent
    const dbl = coursDouble(),
      largeurs = dbl ? this.W2 : this.W;
    const ent = [
      "Horaire",
      ...(dbl ? ["Niveau"] : []),
      "Activité",
      "Séance du jour (objectif, déroulé)",
      "Matériel",
      "Différenciation",
    ];
    let x = this.debutDuTableau(largeurs, ent);
    // une ligne par activité
    for (const creneau of planJour) x += this.ligneDuTableau(creneau, largeurs, dbl);
    return x + `</w:tbl>`;
  },
  /** Écrit le document du cahier journal de la semaine. */
  document(lundi) {
    const jours = this.jours(lundi),
      cls = nomClasse();
    let corps = "";
    jours.forEach(([date, planJour], indice) => {
      corps += this.paragraphe(
        `Cahier journal${cls ? " · " + cls : ""} · semaine du ${dateTexte(lundi).replace(/^\S+\s/, "")}`,
        { taille: 16, couleur: "8A929C", sautDePage: indice > 0, espaceApres: 0 }
      );
      corps += this.paragraphe(majuscule(dateTexte(date)), {
        gras: 1,
        taille: 32,
        couleur: "B5531A",
        espaceAvant: 60,
        espaceApres: 100,
      });
      if (indice === 0)
        corps += this.paragraphe(
          "Écrivez dans les colonnes. Vous pouvez ajouter, supprimer ou déplacer des lignes et changer les horaires. " +
            "À garder : le titre de chaque jour (« Lundi 2 novembre ») au-dessus de son tableau, " +
            "et les titres des colonnes. « ∥ » devant une activité : " +
            "elle a lieu en même temps que celle de la classe (atelier, groupe). " +
            "Enregistré dans « Glacis/cahier-journal », le fichier est relu tout seul." +
            (coursDouble()
              ? " Colonne « Niveau » : « Tous » pour toute la classe, ou un niveau ; plusieurs lignes peuvent avoir le même horaire, ou des horaires différents selon le niveau."
              : ""),
          { i: 1, taille: 16, couleur: "6B7480", espaceApres: 100 }
        );
      corps += this.table(planJour) + this.paragraphe("", { espaceApres: 0 });
    });
    return this.paquet(corps);
  },
  /* un document Word (A4 paysage) à partir de son contenu */
  paquet(corps) {
    const docXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W_NS}">` +
      `<w:body>${corps}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>` +
      `<w:pgMar w:top="680" w:right="720" w:bottom="680" w:left="720" w:header="400" w:footer="400" w:gutter="0"/>` +
      `</w:sectPr></w:body></w:document>`;
    const styles =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${W_NS}"><w:docDefaults>` +
      `<w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/>` +
      `<w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>` +
      `<w:spacing w:after="40" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
    return paquetWord({ documentXml: docXml, stylesXml: styles });
  },
  /* le fichier Word d'une semaine dans le dossier cahier-journal : existe-t-il ? l'écrire (sans question) ; le retirer s'il
     n'a pas été modifié depuis (annulation de l'assistant) */
  async existe(lundi) {
    try {
      await (await Store.sousDossier(["cahier-journal"], false)).getFileHandle(this.nom(lundi));
      return true;
    } catch {
      return false;
    }
  },
  /** Enregistre le cahier journal en Word. */
  async ecrire(lundi) {
    const nom = this.nom(lundi),
      dos = await Store.sousDossier(["cahier-journal"], true);
    const h = await dos.getFileHandle(nom, { create: true }),
      w = await h.createWritable();
    await w.write(this.document(lundi));
    await w.close();
    const fichier = await h.getFile(),
      copie = structuredClone(Store.get("cj"));
    copie.imports = { ...(copie.imports || {}), [nom]: fichier.lastModified };
    EdtDonnees.enregistrerCj(copie);
    return { nom, modif: fichier.lastModified };
  },
  /** Retire le cahier journal du dossier. */
  async retirer(nom, modif) {
    let dos = null,
      fichier = null;
    try {
      dos = await Store.sousDossier(["cahier-journal"], false);
      fichier = await (await dos.getFileHandle(nom)).getFile();
    } catch (e) {
      if (e.name !== "NotFoundError") throw e;
    }
    if (fichier && fichier.lastModified !== modif) {
      toast(`« ${esc(nom)} » a été modifié depuis : il est gardé.`, "warn", 8000);
      return false;
    }
    if (fichier) await dos.removeEntry(nom); // déjà retiré à la main : il ne reste qu'à l'oublier
    const copie = structuredClone(Store.get("cj"));
    if (copie.imports) delete copie.imports[nom];
    EdtDonnees.enregistrerCj(copie);
    return true;
  },
  /** Exporte le cahier journal en Word. */
  async exporter(date) {
    const lundi = lundiDe(date || maintenant()),
      nom = this.nom(lundi);
    if (!this.jours(lundi).length) return toast("Pas de jour de classe cette semaine-là.", "warn");
    if (Store.dir) {
      try {
        if (
          (await this.existe(lundi)) &&
          !(await Dialogue.confirmer(
            `« ${esc(nom)} » existe déjà dans le dossier cahier-journal. Le remplacer par un fichier reprenant ce qui est préparé dans Glacis ?`,
            { ok: "Remplacer" }
          ))
        )
          return;
        await this.ecrire(lundi);
        toast(
          `Créé : « Glacis/cahier-journal/${esc(nom)} ». Ouvrez-le dans Word ou OnlyOffice ; dès qu'il est enregistré, Glacis le relit.`,
          "",
          10000
        );
        return;
      } catch (e) {
        console.warn("cahier journal", e);
        JournalErreurs.rattrapee(e, "cahier journal : fichier Word");
      }
    }
    telechargerWord(this.document(lundi), nom);
    toast(
      `« ${esc(nom)} » téléchargé. Une fois rempli, importez-le avec « ✎ Horaires et activités › Importer un cahier journal ».`,
      "",
      9000
    );
  },
};

/* ---------- Action de l'assistant (audit de l'assistant) : le cahier journal Word de la semaine suivante ----------
   Seulement pour qui travaille déjà avec un cahier journal Word (au moins un fichier importé ou créé) : la semaine finie,
   l'assistant propose de créer celui de la semaine de classe suivante, rempli de ce qui est préparé. Annuler le retire
   tant qu'il n'a pas été modifié. */
Actions.declarer({
  id: "cahier-journal",
  rang: 100,
  nom: "Cahier journal de la semaine suivante",
  icone: "cahierJ",
  priorite: 30,
  description:
    "Pour un cahier journal tenu dans Word : la semaine finie, crée le fichier de la semaine de classe suivante dans le dossier « cahier-journal », rempli de ce qui est préparé.",
  /** Dit quand l'export se déclenche. */
  async quand(semaine, contexte) {
    if (!semaine.dossier || semaine.remp || !Object.keys(Store.get("cj").imports || {}).length) return null;
    const finie = SemaineFinie.derniere(semaine, contexte);
    if (!finie?.suivant || (finie.suivant.getTime() - finie.d.getTime()) / 864e5 > 21) return null;
    const lundi = lundiDe(finie.suivant),
      cle = "cahier-journal:" + texteDeLaDate(lundi),
      x = Actions.entree(cle);
    if (x && !x.annule) return null;
    if ((this._vus ||= new Set()).has(cle) || (await CahierJournalWord.existe(lundi))) {
      this._vus.add(cle);
      return null;
    }
    return {
      cle,
      date: texteDeLaDate(lundi),
      titre: `Créer le cahier journal de la semaine du ${dateTexte(lundi)}`,
      bouton: "Créer le fichier Word",
      raison:
        `« ${CahierJournalWord.nom(lundi)} » sera rangé dans le dossier « cahier-journal », ` +
        `avec ce qui est déjà préparé pour cette semaine. Ouvrez-le dans Word ; dès qu’il est enregistré, Glacis le relit.`,
      gestes: [{ nom: "Voir la semaine", faire: () => ouvrirVue("prep", "semaine", lundi) }], // Préparer › La semaine
    };
  },
  /** Fait l'export. */
  async faire(options) {
    const lundi = dateDuTexte(options.date);
    this._vus?.delete(options.cle);
    if (await CahierJournalWord.existe(lundi)) return null;
    const resultat = await CahierJournalWord.ecrire(lundi);
    return {
      texte: `Cahier journal de la semaine du ${dateTexte(lundi)} créé (dossier « cahier-journal »)`,
      donnees: resultat,
    };
  },
  async annuler(x) {
    return await CahierJournalWord.retirer(x.nom, x.modif);
  },
});

export { lireCahierJournal, cjCompleterSemaineType, cjCompleterHoraires, CahierJournalWord };
