/* ARCHIVES DU CAHIER JOURNAL : chaque journée de classe passée devient un fichier Word,
   rangé dans « Glacis/cahier-journal/archives/<année scolaire>/ » :
     2026-11-02 - Lundi 2 novembre 2026.docx
   · Automatique : à l'ouverture du dossier, les jours de la semaine précédente (et des
     semaines oubliées, jusqu'à 6 semaines) qui n'ont pas encore leur fichier sont archivés.
   · Le fichier contient le cahier journal du jour (horaire, activité, contenu, matériel,
     différenciation) et le bilan : ce qui a été fait, en partie, pas fait, notes, remplaçant.
   · Un fichier déjà là n'est jamais remplacé automatiquement ; le bouton « Archiver en Word »
     de Préparer › La semaine refait les fichiers de la semaine affichée (avec confirmation).
   · Le sous-dossier « archives » n'est pas relu par l'import des cahiers journaux.
   Couche : fonctions (journee/). Emploie le cahier journal Word (CJWord), le modèle, le déroulé (STATUTS), le calendrier
     et les niveaux de la classe.
   Données : écrit cahier-journal/archives/<année scolaire>/<date>.docx dans le dossier de la classe ; lit les fichiers du
     jour.
   Accroches : écoute « dossier:branche » ; Cadence.chaque(3600) (une fois par heure). */
import { ajouterJours, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM, EDITION } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  texteDeLaDate,
} from "../coeur/temps.js";
import { coursDouble, jour, nomClasse } from "../eleves/eleves-et-appel.js";
import { CahierJournalWord } from "./cahier-journal-word.js";
import { STATUTS } from "./deroule.js";
import { creneaux, EdtDonnees, planComplet, planDuJour } from "./edt-modele.js";

/* la couleur du bilan d'une activité dans le fichier Word */
const COULEURS_DES_STATUTS = { fait: "2E9E5B", partiel: "C27712", nonfait: "C0392B", passe: "6B7480" };
/** « s » au pluriel @param {number} nombre */
function marqueDuPluriel(nombre) {
  return nombre > 1 ? "s" : "";
}
/** la ligne sous le titre : le plan suivi, le remplaçant, le nombre d'absents
 * @param {?import("./edt-modele.js").JourPrepare} planDuJourLu
 * @param {Partial<import("../eleves/eleves-et-appel.js").FichierDuJour>} j le fichier du jour */
function planSuiviTexte(planDuJourLu, j) {
  const source = planDuJourLu ? planDuJourLu.source : "emploi du temps type";
  const remplacant = j.remplacant ? " · journée assurée par un·e remplaçant·e" : "";
  const absents = j.absents?.length ? ` · ${j.absents.length} absent${marqueDuPluriel(j.absents.length)}` : "";
  return `Plan suivi : ${source}${remplacant}${absents}`;
}
/** le début du tableau du bilan (Word) : bordures, largeurs des colonnes, ligne des titres répétée à chaque page
 * @param {typeof CahierJournalWord} cjWord @param {number[]} largeurs */
function debutDuTableauDuBilan(cjWord, largeurs) {
  const bordures = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map(cote => `<w:${cote} w:val="single" w:sz="4" w:space="0" w:color="9AA3AD"/>`)
    .join("");
  const marges =
    `<w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="80" w:type="dxa"/>` +
    `<w:bottom w:w="30" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>`;
  const colonnes = largeurs.map(largeur => `<w:gridCol w:w="${largeur}"/>`).join("");
  const titres = ["Horaire", "Activité", "Bilan", "Note"]
    .map((titre, i) =>
      cjWord.cell(largeurs[i], cjWord.paragraphe(titre, { gras: 1, taille: 19, couleur: "FFFFFF" }), "3F6E8C")
    )
    .join("");
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="${largeurs.reduce((cumul, largeur) => cumul + largeur)}" w:type="dxa"/>` +
    `<w:tblBorders>${bordures}</w:tblBorders><w:tblLayout w:type="fixed"/>${marges}</w:tblPr>` +
    `<w:tblGrid>${colonnes}</w:tblGrid>` +
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${titres}</w:tr>`
  );
}
/** la note d'une activité : celle de l'enseignant, celle du remplaçant, la suite reportée
 *  @param {?import("./deroule.js").EntreeDuJournal|undefined} e */
function noteDuBilan(e) {
  return [
    e?.note,
    e?.noteRemplacant ? "Remplaçant·e : " + e.noteRemplacant : "",
    e?.reporte ? `Suite reportée au ${dateTexte(dateDuTexte(e.reporte.date))}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
/** une ligne du tableau du bilan (Word) : horaire, activité, bilan en couleur, note
 * @param {typeof CahierJournalWord} cjWord @param {number[]} largeurs
 * @param {import("./edt-modele.js").CreneauDuPlan} creneau @param {?keyof typeof STATUTS} statutLigne
 * @param {string} note */
function ligneDuBilanXml(cjWord, largeurs, creneau, statutLigne, note) {
  const horaire = `${heureTexte(minutesDepuisMinuit(creneau.debut))} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}`;
  const activite = (creneau.niveau && coursDouble() ? creneau.niveau + " · " : "") + creneau.titre;
  const bilan = statutLigne ? `${STATUTS[statutLigne].icone} ${STATUTS[statutLigne].nom}` : "Non renseignée";
  const couleur = statutLigne ? COULEURS_DES_STATUTS[statutLigne] : "8A929C";
  return (
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cjWord.cell(largeurs[0], cjWord.paragraphe(horaire, { taille: 18 }))}` +
    `${cjWord.cell(largeurs[1], cjWord.paragraphe(activite, { gras: 1, taille: 19 }))}` +
    `${cjWord.cell(largeurs[2], cjWord.paragraphe(bilan, { gras: !!statutLigne, taille: 19, couleur }))}` +
    `${cjWord.cell(largeurs[3], cjWord.paragraphe(note, { taille: 18 }))}</w:tr>`
  );
}
/** le résumé du bilan : « 5 activités faites sur 7 · 1 en partie · 1 non renseignée. »
 * @param {Object<string, number>} n le compte par statut @param {number} total */
function resumeDuBilan(n, total) {
  const partiel = n.partiel ? ` · ${n.partiel} en partie` : "";
  const nonFait = n.nonfait ? ` · ${n.nonfait} pas faite${marqueDuPluriel(n.nonfait)}` : "";
  const finDeCreneau = n.passe > 1 ? "x" : "";
  const passe = n.passe ? ` · ${n.passe} créneau${finDeCreneau} passé${marqueDuPluriel(n.passe)}` : "";
  const rien = n.rien ? ` · ${n.rien} non renseignée${marqueDuPluriel(n.rien)}` : "";
  return (
    `${n.fait} activité${marqueDuPluriel(n.fait)} faite${marqueDuPluriel(n.fait)} sur ${total}` +
    `${partiel}${nonFait}${passe}${rien}.`
  );
}
/** Les archives du cahier journal : un fichier Word par journée de classe passée (auto : à l'ouverture du dossier ; semaine : à la demande). */
const ArchivesCJ = {
  SEMAINES: 6,
  /** @param {Date} date */
  anneeScolaire(date) {
    const y = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1;
    return `${y}-${y + 1}`;
  },
  /** @param {Date} date */
  nom(date) {
    return `${texteDeLaDate(date)} - ${majuscule(dateTexte(date))}.docx`;
  },
  /** @param {Date} date */
  chemin(date) {
    return ["cahier-journal", "archives", this.anneeScolaire(date)];
  },
  /** @param {Date} date */
  async donnees(date) {
    return memeJour(date, maintenant()) ? jour() : (await Store.lireCle("jour:" + texteDeLaDate(date))) || {};
  },
  /** le document d'une journée @param {Date} date */
  async document(date) {
    const cjWord = CahierJournalWord,
      plan = coursDouble() ? cjWord.tousNiveaux(date) : planComplet(date) || [],
      fil = creneaux(date) || [];
    const j = await this.donnees(date),
      journal = /** @type {import("./deroule.js").EntreeDuJournal[]} */ (j.deroule?.journal || []),
      planDuJourLu = planDuJour(date),
      cls = nomClasse();
    /** Cherche l'entrée du déroulé d'une activité. */
    const ent = (/** @type {import("./edt-modele.js").CreneauDuPlan} */ creneau) => {
      const i = fil.findIndex(entree => entree.titre === creneau.titre && entree.debut === creneau.debut);
      return (
        journal.find(entree => entree.i === i && entree.titre === creneau.titre) ||
        journal.find(entree => entree.titre === creneau.titre) ||
        null
      );
    };
    let corps =
      cjWord.paragraphe(
        `Cahier journal${cls ? " · " + cls : ""} · archive du ${dateTexte(maintenant()).replace(/^\S+\s/, "")}`,
        {
          taille: 16,
          couleur: "8A929C",
          espaceApres: 0,
        }
      ) +
      cjWord.paragraphe(majuscule(dateTexte(date)), {
        gras: 1,
        taille: 32,
        couleur: "B5531A",
        espaceAvant: 60,
        espaceApres: 60,
      }) +
      cjWord.paragraphe(planSuiviTexte(planDuJourLu, j), { taille: 17, couleur: "5A6470", espaceApres: 100 }) +
      cjWord.table(plan) +
      cjWord.paragraphe("", { espaceApres: 0 });
    /* bilan : une ligne par activité */
    const acts = plan.filter(creneau => creneau.type !== "pause"),
      largeurs = [1450, 3300, 2400, 8248];
    let tableau = debutDuTableauDuBilan(cjWord, largeurs);
    const compteParStatut = { fait: 0, partiel: 0, nonfait: 0, passe: 0, rien: 0 };
    for (const creneau of acts) {
      const e = ent(creneau),
        statutLigne = /** @type {?keyof typeof STATUTS} */ (
          e?.statut && STATUTS[/** @type {keyof typeof STATUTS} */ (e.statut)] ? e.statut : null
        );
      compteParStatut[statutLigne || "rien"]++;
      const note = noteDuBilan(e);
      tableau += ligneDuBilanXml(cjWord, largeurs, creneau, statutLigne, note);
    }
    tableau += "</w:tbl>";
    const resume = resumeDuBilan(compteParStatut, acts.length);
    corps += this.finDuDocument(resume, tableau, j.messageRemplacant);
    return cjWord.paquet(corps);
  },
  /** La fin du document : titre du bilan (sur une nouvelle page), résumé, tableau, puis le message du remplaçant s'il y en a un. */
  /** @param {string} resume @param {string} tableau @param {string} [messageRemplacant] */
  finDuDocument(resume, tableau, messageRemplacant) {
    let fin =
      CahierJournalWord.paragraphe("Bilan de la journée", {
        gras: 1,
        taille: 26,
        couleur: "3F6E8C",
        sautDePage: true,
        espaceAvant: 0,
        espaceApres: 40,
      }) +
      CahierJournalWord.paragraphe(resume, { taille: 19, espaceApres: 100 }) +
      tableau;
    if (messageRemplacant)
      fin +=
        CahierJournalWord.paragraphe("", { espaceApres: 0 }) +
        CahierJournalWord.paragraphe("Message du remplaçant : " + messageRemplacant, { taille: 19 });
    return fin;
  },
  /** les jours de classe d'une semaine, jusqu'à hier @param {Date} lundi */
  joursPasses(lundi) {
    const resultat = /** @type {Date[]} */ ([]),
      hier = ajouterJours(maintenant(), -1);
    for (let k = 0; k < 7; k++) {
      const date = ajouterJours(lundi, k);
      if (texteDeLaDate(date) > texteDeLaDate(hier)) break;
      if (creneaux(date)?.length) resultat.push(date);
    }
    return resultat;
  },
  /** Dit si un fichier existe déjà dans un dossier. */
  /** @param {DossierDeLaClasse} dos @param {string} nom */
  async existe(dos, nom) {
    try {
      await dos.getFileHandle(nom);
      return true;
    } catch {
      return false;
    }
  },
  /** Écrit le cahier journal d'un jour dans un fichier Word. */
  /** @param {Date} date @param {boolean} remplacer */
  async ecrire(date, remplacer) {
    const dos = await Store.sousDossier(this.chemin(date), true),
      nom = this.nom(date);
    if (!remplacer && (await this.existe(dos, nom))) return false;
    const h = await dos.getFileHandle(nom, { create: true }),
      w = await h.createWritable();
    await w.write(await this.document(date));
    await w.close();
    return true;
  },
  /** les jours passés d'une semaine qui n'ont pas encore leur fichier : archivés (faits et nouveaux sont complétés)
   * @param {Date} lundiPasse @param {Object<string, string>} faits @param {Date[]} nouveaux */
  async archiverLaSemaine(lundiPasse, faits, nouveaux) {
    for (const date of this.joursPasses(lundiPasse)) {
      if (faits[texteDeLaDate(date)]) continue;
      try {
        if (await this.ecrire(date, false)) nouveaux.push(date);
        faits[texteDeLaDate(date)] = new Date().toISOString();
      } catch (e) {
        console.warn("archive", texteDeLaDate(date), e);
        JournalErreurs.rattrapee(e, "cahier journal : archive Word d'une semaine");
      }
    }
  },
  /* à l'ouverture du dossier : la semaine précédente et celles qui ont été oubliées */
  async auto() {
    if (typeof EDITION !== "undefined" && EDITION !== "classe") return 0;
    if (!Store.dir || /** @type {{_encours?: boolean}} */ (this)._encours) return 0;
    /** @type {{_encours?: boolean}} */ (this)._encours = true;
    try {
      const copie = Store.get("cj"),
        faits = { ...(copie.archives || {}) },
        lundi = lundiDe(maintenant()),
        nouveaux = /** @type {Date[]} */ ([]);
      for (let k = this.SEMAINES; k >= 1; k--) {
        const lundiPasse = ajouterJours(lundi, -7 * k);
        /* les semaines plus anciennes que la première archive ne sont pas rattrapées (première utilisation) */
        if (k > 1 && !Object.keys(faits).some(cle => cle <= texteDeLaDate(lundiPasse))) continue;
        await this.archiverLaSemaine(lundiPasse, faits, nouveaux);
      }
      if (Object.keys(faits).length !== Object.keys(copie.archives || {}).length) {
        const copieJour = structuredClone(Store.get("cj"));
        copieJour.archives = faits;
        EdtDonnees.enregistrerCj(copieJour);
      }
      if (nouveaux.length)
        toast(
          `Cahier journal archivé : ${nouveaux.length} fichier${marqueDuPluriel(nouveaux.length)} Word ` +
            `(${nouveaux.map(date => majuscule(JOURS[date.getDay()])).join(", ")}) ` +
            `dans « Glacis/cahier-journal/archives/${this.anneeScolaire(nouveaux[0])} ».`,
          "",
          9000
        );
      return nouveaux.length;
    } finally {
      /** @type {{_encours?: boolean}} */ (this)._encours = false;
    }
  },
  /** bouton de Préparer › La semaine : refaire les archives de la semaine affichée @param {Date} lundi */
  async semaine(lundi) {
    if (!Store.dir)
      return toast(
        "Choisissez d'abord le dossier « " + DOSSIER_NOM + " » (Réglages) : les archives y sont rangées.",
        "warn"
      );
    const jours = this.joursPasses(lundi);
    if (!jours.length) return toast("Aucun jour de classe passé cette semaine-là.", "warn");
    if (
      !(await Dialogue.confirmer(
        `Créer (ou refaire) ${jours.length} fichier${marqueDuPluriel(jours.length)} Word, un par journée ` +
          `(${jours.map(date => majuscule(JOURS[date.getDay()])).join(", ")}), ` +
          `dans « cahier-journal/archives/${this.anneeScolaire(jours[0])} » ? Un fichier déjà archivé est remplacé.`,
        { ok: "Archiver" }
      ))
    )
      return;
    const copie = structuredClone(Store.get("cj"));
    copie.archives = { ...(copie.archives || {}) };
    let n = 0;
    for (const date of jours) {
      try {
        await this.ecrire(date, true);
        copie.archives[texteDeLaDate(date)] = new Date().toISOString();
        n++;
      } catch (e) {
        console.warn("archive", e);
        JournalErreurs.rattrapee(e, "cahier journal : archive Word");
      }
    }
    EdtDonnees.enregistrerCj(copie);
    if (n) toast(`${n} journée${marqueDuPluriel(n)} archivée${marqueDuPluriel(n)} en Word.`, "");
    else toast("Archivage impossible.", "warn");
  },
  /** Préparer › La semaine (l = son lundi) : bouton « Archiver en Word »
   * @param {ParentNode} zone @param {Date} lundiSemaine */
  boutonSemaine(zone, lundiSemaine) {
    if (typeof EDITION !== "undefined" && EDITION !== "classe") return;
    const h = $(".preparerSemaineEntete", zone);
    if (!h || !ArchivesCJ.joursPasses(lundiSemaine).length) return;
    const boutonArchives = el(
      "button",
      {
        class: "btn mini",
        id: "preparerArchives",
        title:
          "Un fichier Word par journée passée de cette semaine (cahier journal et bilan), dans cahier-journal/archives. Fait automatiquement chaque semaine pour la semaine précédente.",
      },
      html`${svg("archives")}<span>Archiver en Word</span>`
    );
    boutonArchives.onclick = () => ArchivesCJ.semaine(lundiSemaine);
    h.querySelector(".small")?.before(boutonArchives);
  },
};
/* à l'ouverture du dossier (après la lecture des cahiers journaux déposés) */
Crochets.sur("dossier:branche", () => {
  setTimeout(
    () =>
      ArchivesCJ.auto().catch(e => {
        console.warn("archives", e);
        JournalErreurs.rattrapee(e, "cahier journal : archives automatiques");
      }),
    5000
  );
});
/* et chaque lundi, si l'appli reste ouverte d'une semaine à l'autre */
Cadence.chaque(3600, () => {
  if (demarre && Store.dir) ArchivesCJ.auto().catch(() => {});
});

export { ArchivesCJ };
