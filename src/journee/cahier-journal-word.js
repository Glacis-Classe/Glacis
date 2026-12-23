/* Le cahier journal Word : lecture tolérante (lireCahierJournal, ses étapes sont dans lecture-cahier-journal.js ; la semaine
   type et les horaires complétés ici) et création du fichier de la semaine (CJWord : rempli de ce qui est préparé).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js), les étapes de la lecture (lecture-cahier-journal.js),
     le calendrier, les niveaux de la classe et le socle (fichiers-word.js : ouvrir, emballer et télécharger un .docx).
   Données : écrit et retire cahier-journal/<semaine>.docx dans le dossier de la classe (CJWord.ecrire, retirer) ; note le
     fichier créé dans les imports (EdtDonnees.enregistrerCj).
   Accroches : aucune ; l'action « cahier-journal » de l'assistant, qui crée le fichier de la semaine suivante, est dans
     action-cahier-journal.js.
   Pourquoi ainsi : les étapes de la lecture (jours, tableaux, colonnes) sont à part, dans lecture-cahier-journal.js,
     et l'action de l'assistant aussi (décembre 2026) ; lireCahierJournal et les compléments d'horaires restent ici, où la
     page, les scénarios et les tests les trouvent ; l'ouverture d'un .docx, son enveloppe et son téléchargement sont dans
     coeur/fichiers-word.js (communs aux autres modules Word). */
import { ajouterJours, lundiDe } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { enfantsCorps, ouvrirWord, paquetWord, W_NS } from "../coeur/fichiers-word.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import {
  dateTexte,
  heureTexte,
  heureVers,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  MOIS,
  texteDeRecherche,
} from "../coeur/temps.js";
import { coursDouble, niveauxClasse, nomClasse } from "../eleves/eleves-et-appel.js";
import { creneaux, EdtDonnees, planComplet } from "./edt-modele.js";
import { CJD, cjLireTableau, cjTesterJour, semaineTypeDuJour, texteNoeud } from "./lecture-cahier-journal.js";

/** Le cahier journal Word de la semaine : son nom, le créer rempli de ce qui est préparé (ecrire), le retirer s'il n'a pas été modifié (retirer), l'exporter (exporter). */
/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** La mise en forme d'un passage ou d'un paragraphe : gras, italique (i), couleur, taille (demi-points), espaces avant
 *  et après, alignement (jc), saut de page avant.
 * @typedef {{gras?: number|boolean, i?: number, couleur?: ?string, taille?: number, espaceAvant?: number,
 *   espaceApres?: number, jc?: string, sautDePage?: boolean}} MiseEnFormeWord */
const CahierJournalWord = {
  /** @param {Date} lundi */
  nom(lundi) {
    return `Cahier journal - semaine du ${lundi.getDate() === 1 ? "1er" : lundi.getDate()} ${MOIS[lundi.getMonth()]} ${lundi.getFullYear()}.docx`;
  },
  /** toute la journée, activités en parallèle comprises (marquées « ∥ », relues ainsi) @param {Date} lundi */
  jours(lundi) {
    /** @type {Array<[Date, CreneauDuPlan[]]>} */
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
  /** cours double ou triple : une ligne par activité et par niveau (même créneau, ou horaires propres) @param {Date} date */
  tousNiveaux(date) {
    const niveaux = niveauxClasse(),
      out = /** @type {CreneauDuPlan[]} */ ([]);
    for (const creneau of planComplet(date) || []) {
      if (creneau.niveau && !niveaux.includes(creneau.niveau)) continue;
      if (
        !creneau.niveau &&
        creneau.variantesParNiveau &&
        Object.keys(creneau.variantesParNiveau).some(niveau => niveaux.includes(niveau))
      ) {
        out.push({ ...creneau, variantesParNiveau: undefined, niveau: niveaux[0] });
        for (const [niveau, variante] of Object.entries(creneau.variantesParNiveau))
          if (niveaux.includes(niveau))
            out.push({
              ...creneau,
              variantesParNiveau: undefined,
              titre: /** @type {{titre: string}} */ (variante).titre,
              detail: /** @type {{detail?: string}} */ (variante).detail || "",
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
  /** Écrit un morceau de texte du document. @param {string|number|null|undefined} creneau */
  x: creneau =>
    String(creneau ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
  /** un passage de texte du document : gras, italique, couleur et taille choisis dans options
   * @param {string|number|null|undefined} texte @param {MiseEnFormeWord} [options] */
  run(texte, options = {}) {
    const couleur = options.couleur ? `<w:color w:val="${options.couleur}"/>` : "";
    const taille = options.taille ? `<w:sz w:val="${options.taille}"/><w:szCs w:val="${options.taille}"/>` : "";
    return (
      `<w:r><w:rPr>${options.gras ? "<w:b/>" : ""}${options.i ? "<w:i/>" : ""}${couleur}${taille}</w:rPr>` +
      `<w:t xml:space="preserve">${this.x(texte)}</w:t></w:r>`
    );
  },
  /** Écrit un paragraphe du document. @param {string|number|null|undefined} texte @param {MiseEnFormeWord} [options] */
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
  /** Une cellule de tableau : sa largeur, son contenu, son fond.
   * @param {number|undefined} w @param {string} contenuXml @param {?string} [fond] */
  cell(w, contenuXml, fond) {
    return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${fond}"/>` : ""}</w:tcPr>${contenuXml || "<w:p/>"}</w:tc>`;
  },
  W: [1450, 2900, 5500, 2900, 2648],
  W2: [1350, 950, 2600, 5150, 2700, 2648],
  /** le début d'un tableau : bordures, largeurs des colonnes, ligne des titres (répétée en haut de chaque page par Word)
   * @param {number[]} largeurs @param {string[]} titres */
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
  /** @param {CreneauDuPlan} creneau @param {number|undefined} largeur @param {?string} fond */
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
  /** @param {CreneauDuPlan} creneau @param {number|undefined} largeur @param {boolean} estPause @param {?string} fond */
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
  /** @param {CreneauDuPlan} creneau @param {number[]} largeurs @param {boolean} dbl */
  ligneDuTableau(creneau, largeurs, dbl) {
    const estPause = creneau.type === "pause",
      horaire = `${heureTexte(minutesDepuisMinuit(creneau.debut))} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}`,
      fond = estPause ? "ECEEF1" : null;
    /* une colonne de texte (séance, matériel, différenciation), vide pour une pause */
    const colonne = (/** @type {number|undefined} */ largeur, /** @type {string|undefined} */ texte) =>
      this.cell(largeur, estPause ? "" : this.paragraphe(texte || "", { taille: 19 }), fond);
    return (
      `<w:tr><w:trPr><w:cantSplit/>${estPause ? "" : `<w:trHeight w:val="760" w:hRule="atLeast"/>`}</w:trPr>` +
      this.cell(largeurs[0], this.paragraphe(horaire, { taille: 18 }), fond) +
      (dbl ? this.celluleDuNiveau(creneau, largeurs.at(-5), fond) : "") +
      this.celluleDeLActivite(creneau, largeurs.at(-4), estPause, fond) +
      colonne(largeurs.at(-3), creneau.contenu) +
      colonne(largeurs.at(-2), creneau.materiel) +
      colonne(largeurs.at(-1), creneau.diff) +
      `</w:tr>`
    );
  },
  /** Écrit un tableau (une ligne par activité). @param {CreneauDuPlan[]} planJour */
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
  /** Écrit le document du cahier journal de la semaine. @param {Date} lundi */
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
  /** un document Word (A4 paysage) à partir de son contenu @param {string} corps */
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
  /** @param {Date} lundi */
  async existe(lundi) {
    try {
      await (await Store.sousDossier(["cahier-journal"], false)).getFileHandle(this.nom(lundi));
      return true;
    } catch {
      return false;
    }
  },
  /** Enregistre le cahier journal en Word. @param {Date} lundi */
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
  /** Retire le cahier journal du dossier. @param {string} nom @param {number} modif */
  async retirer(nom, modif) {
    let dos = null,
      fichier = null;
    try {
      dos = await Store.sousDossier(["cahier-journal"], false);
      fichier = await (await dos.getFileHandle(nom)).getFile();
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "NotFoundError") throw e;
    }
    if (fichier && fichier.lastModified !== modif) {
      toast(`« ${esc(nom)} » a été modifié depuis : il est gardé.`, "warn", 8000);
      return false;
    }
    if (fichier) await /** @type {DossierDeLaClasse} */ (/** @type {unknown} */ (dos)).removeEntry(nom); // déjà retiré à la main : il ne reste qu'à l'oublier
    const copie = structuredClone(Store.get("cj"));
    if (copie.imports) delete copie.imports[nom];
    EdtDonnees.enregistrerCj(copie);
    return true;
  },
  /** Exporte le cahier journal en Word. @param {Date} [date] */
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
    telechargerFichier(this.document(lundi), nom);
    toast(
      `« ${esc(nom)} » téléchargé. Une fois rempli, importez-le avec « ✎ Horaires et activités › Importer un cahier journal ».`,
      "",
      9000
    );
  },
};

/** @typedef {import("./lecture-cahier-journal.js").JoursLus} JoursLus */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** @typedef {import("./lecture-cahier-journal.js").LectureEnCours} LectureEnCours */
/** Les journées écrites dans un cahier journal Word.
 *  @param {ArrayBuffer} buf les octets du fichier .docx @param {string} nomFichier son nom (la semaine qu'il décrit)
 *  @returns {Promise<JoursLus>} les créneaux de chaque jour (« AAAA-MM-JJ ») */
async function lireCahierJournal(buf, nomFichier) {
  const { corps } = await ouvrirWord(buf);
  /* la lecture en cours : le jour de référence (d'après le nom du fichier, sinon le premier jour lu), les jours lus,
     ceux qui ont des horaires, le jour courant */
  /** @type {LectureEnCours} */
  const etat = {
    ref: CJD.date(String(nomFichier || "").replace(/\.docx$/i, "")),
    jours: {},
    avecHeures: new Set(),
    courant: null,
  };
  for (const noeud of enfantsCorps(corps)) {
    if (noeud.localName === "p") cjTesterJour(etat, texteNoeud(noeud));
    else if (noeud.localName === "tbl") cjLireTableau(etat, noeud);
  }
  cjCompleterSemaineType(etat.jours, etat.avecHeures);
  cjCompleterHoraires(etat.jours);
  return etat.jours;
}

/** Jour sans aucun horaire : on complète la semaine type (les activités reconnues reçoivent le contenu écrit).
 *  @param {Object<string, CreneauLu[]>} jours @param {Set<string>} avecHeures */
function cjCompleterSemaineType(jours, avecHeures) {
  for (const [jour, liste] of Object.entries(jours)) {
    if (avecHeures.has(jour) || !liste.length) continue;
    const base = structuredClone(semaineTypeDuJour(jour)),
      /** @type {Set<number>} */
      pris = new Set();
    for (const creneau of liste) {
      const j = base.findIndex(
        (existant, i) => !pris.has(i) && texteDeRecherche(existant.titre) === texteDeRecherche(creneau.titre)
      );
      if (j < 0) continue;
      pris.add(j);
      for (const champ of /** @type {Array<"contenu"|"materiel"|"diff">} */ (["contenu", "materiel", "diff"]))
        if (creneau[champ]) base[j][champ] = creneau[champ];
    }
    jours[jour] = base.length ? base : liste;
  }
}
/** Complète le début et la fin d'une activité d'après sa voisine du groupe : une activité parallèle prend l'horaire de
 *  la précédente, les autres commencent à sa fin ; la première prend le début de la journée type (8 h 30 à défaut).
 *  @param {CreneauLu[]} groupe @param {number} rang @param {string} jour « AAAA-MM-JJ » */
function cjCompleterHorairesDeLActivite(groupe, rang, jour) {
  const creneau = groupe[rang];
  if (!creneau.debut && creneau.parallele && rang > 0) {
    creneau.debut = groupe[rang - 1].debut;
    creneau.fin ||= groupe[rang - 1].fin;
  }
  const debutDeLaJournee = semaineTypeDuJour(jour)[0]?.debut || "08:30";
  if (!creneau.debut) creneau.debut = rang > 0 ? groupe[rang - 1].fin || groupe[rang - 1].debut : debutDeLaJournee;
  if (!creneau.fin) creneau.fin = groupe[rang + 1]?.debut || heureVers(minutesDepuisMinuit(creneau.debut) + 30);
}
/** Les activités d'un niveau, horaires complétés, champs vides retirés, sans celles qui n'ont pas d'horaire valable.
 *  @param {CreneauLu[]} groupe @param {string} jour « AAAA-MM-JJ » @returns {CreneauLu[]} */
function cjHorairesDuGroupe(groupe, jour) {
  groupe.forEach((creneau, rang) => cjCompleterHorairesDeLActivite(groupe, rang, jour));
  groupe.forEach(creneau => {
    for (const champ of /** @type {Array<"contenu"|"materiel"|"diff"|"detail">} */ ([
      "contenu",
      "materiel",
      "diff",
      "detail",
    ]))
      if (!creneau[champ]) delete creneau[champ];
  });
  return groupe.filter(
    creneau => creneau.debut && creneau.fin && minutesDepuisMinuit(creneau.fin) > minutesDepuisMinuit(creneau.debut)
  );
}
/** Horaires manquants : complétés niveau par niveau (colonne « Niveau » : plusieurs activités au même moment).
 *  @param {Object<string, CreneauLu[]|{plan: CreneauLu[], complet?: boolean}>} jours les jours lus, complétés sur place
 *    (un jour sans activité valable est retiré) */
function cjCompleterHoraires(jours) {
  for (const [jour, listeJour] of Object.entries(jours)) {
    const premierNiveau = niveauxClasse()[0],
      /** @type {Object<string, CreneauLu[]>} */
      fils = {};
    /** @type {CreneauLu[]} */ (listeJour).forEach(creneau =>
      (fils[creneau.niveau && creneau.niveau !== premierNiveau ? creneau.niveau : ""] ||= []).push(creneau)
    );
    /** @type {CreneauLu[]} */
    const tout = [];
    for (const groupe of Object.values(fils)) tout.push(...cjHorairesDuGroupe(groupe, jour));
    tout.sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
    if (!tout.length) delete jours[jour];
    else jours[jour] = tout.some(creneau => creneau.niveau) ? { plan: tout, complet: true } : tout;
  }
}

export { CahierJournalWord, lireCahierJournal, cjCompleterSemaineType, cjCompleterHoraires };
