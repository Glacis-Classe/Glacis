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
import { DOSSIER_NOM, EDITION } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { $, el } from "../coeur/page.js";
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  texteDeLaDate,
} from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { ajouterJours, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { coursDouble, jour, nomClasse } from "../eleves/eleves-et-appel.js";
import { creneaux, EdtDonnees, planComplet, planDuJour } from "./edt-modele.js";
import { STATUTS } from "./deroule.js";
import { CahierJournalWord } from "./cahier-journal-word.js";

/** Les archives du cahier journal : un fichier Word par journée de classe passée (auto : à l'ouverture du dossier ; semaine : à la demande). */
const ArchivesCJ = {
  SEMAINES: 6,
  anneeScolaire(date) {
    const y = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1;
    return `${y}-${y + 1}`;
  },
  nom(date) {
    return `${texteDeLaDate(date)} - ${majuscule(dateTexte(date))}.docx`;
  },
  chemin(date) {
    return ["cahier-journal", "archives", this.anneeScolaire(date)];
  },
  async donnees(date) {
    return memeJour(date, maintenant()) ? jour() : (await Store.lireCle("jour:" + texteDeLaDate(date))) || {};
  },
  /* le document d'une journée */
  async document(date) {
    const cjWord = CahierJournalWord,
      plan = coursDouble() ? cjWord.tousNiveaux(date) : planComplet(date) || [],
      fil = creneaux(date) || [];
    const j = await this.donnees(date),
      journal = j.deroule?.journal || [],
      planDuJourLu = planDuJour(date),
      cls = nomClasse();
    /** Cherche l'entrée du déroulé d'une activité. */
    const ent = creneau => {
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
      cjWord.paragraphe(
        `Plan suivi : ${planDuJourLu ? planDuJourLu.source : "emploi du temps type"}${j.remplacant ? " · journée assurée par un·e remplaçant·e" : ""}${j.absents?.length ? ` · ${j.absents.length} absent${j.absents.length > 1 ? "s" : ""}` : ""}`,
        { taille: 17, couleur: "5A6470", espaceApres: 100 }
      ) +
      cjWord.table(plan) +
      cjWord.paragraphe("", { espaceApres: 0 });
    /* bilan : une ligne par activité */
    const acts = plan.filter(creneau => creneau.type !== "pause"),
      largeurs = [1450, 3300, 2400, 8248];
    const bord = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(cote => `<w:${cote} w:val="single" w:sz="4" w:space="0" w:color="9AA3AD"/>`).join("")}</w:tblBorders>`;
    let tableau = `<w:tbl><w:tblPr><w:tblW w:w="${largeurs.reduce((cumul, largeur) => cumul + largeur)}" w:type="dxa"/>${bord}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${largeurs.map(largeur => `<w:gridCol w:w="${largeur}"/>`).join("")}</w:tblGrid>`;
    tableau += `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${["Horaire", "Activité", "Bilan", "Note"].map((titre, i) => cjWord.cell(largeurs[i], cjWord.paragraphe(titre, { gras: 1, taille: 19, couleur: "FFFFFF" }), "3F6E8C")).join("")}</w:tr>`;
    const couleursStatut = { fait: "2E9E5B", partiel: "C27712", nonfait: "C0392B", passe: "6B7480" },
      n = { fait: 0, partiel: 0, nonfait: 0, passe: 0, rien: 0 };
    for (const creneau of acts) {
      const e = ent(creneau),
        statutLigne = e?.statut && STATUTS[e.statut] ? e.statut : null;
      n[statutLigne || "rien"]++;
      const note = [
        e?.note,
        e?.noteRemplacant ? "Remplaçant·e : " + e.noteRemplacant : "",
        e?.reporte ? `Suite reportée au ${dateTexte(dateDuTexte(e.reporte.date))}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      tableau +=
        `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cjWord.cell(largeurs[0], cjWord.paragraphe(`${heureTexte(minutesDepuisMinuit(creneau.debut))} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}`, { taille: 18 }))}${cjWord.cell(largeurs[1], cjWord.paragraphe((creneau.niveau && coursDouble() ? creneau.niveau + " · " : "") + creneau.titre, { gras: 1, taille: 19 }))}` +
        `${cjWord.cell(largeurs[2], cjWord.paragraphe(statutLigne ? `${STATUTS[statutLigne].icone} ${STATUTS[statutLigne].nom}` : "Non renseignée", { gras: !!statutLigne, taille: 19, couleur: statutLigne ? couleursStatut[statutLigne] : "8A929C" }))}${cjWord.cell(largeurs[3], cjWord.paragraphe(note, { taille: 18 }))}</w:tr>`;
    }
    tableau += "</w:tbl>";
    const resume = `${n.fait} activité${n.fait > 1 ? "s" : ""} faite${n.fait > 1 ? "s" : ""} sur ${acts.length}${n.partiel ? ` · ${n.partiel} en partie` : ""}${n.nonfait ? ` · ${n.nonfait} pas faite${n.nonfait > 1 ? "s" : ""}` : ""}${n.passe ? ` · ${n.passe} créneau${n.passe > 1 ? "x" : ""} passé${n.passe > 1 ? "s" : ""}` : ""}${n.rien ? ` · ${n.rien} non renseignée${n.rien > 1 ? "s" : ""}` : ""}.`;
    corps += this.finDuDocument(resume, tableau, j.messageRemplacant);
    return cjWord.paquet(corps);
  },
  /** La fin du document : titre du bilan (sur une nouvelle page), résumé, tableau, puis le message du remplaçant s'il y en a un. */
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
  /* les jours de classe d'une semaine, jusqu'à hier */
  joursPasses(lundi) {
    const resultat = [],
      hier = ajouterJours(maintenant(), -1);
    for (let k = 0; k < 7; k++) {
      const date = ajouterJours(lundi, k);
      if (texteDeLaDate(date) > texteDeLaDate(hier)) break;
      if (creneaux(date)?.length) resultat.push(date);
    }
    return resultat;
  },
  /** Dit si un fichier existe déjà dans un dossier. */
  async existe(dos, nom) {
    try {
      await dos.getFileHandle(nom);
      return true;
    } catch {
      return false;
    }
  },
  /** Écrit le cahier journal d'un jour dans un fichier Word. */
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
  /* à l'ouverture du dossier : la semaine précédente et celles qui ont été oubliées */
  async auto() {
    if (typeof EDITION !== "undefined" && EDITION !== "classe") return 0;
    if (!Store.dir || this._encours) return 0;
    this._encours = true;
    try {
      const copie = Store.get("cj"),
        faits = { ...(copie.archives || {}) },
        lundi = lundiDe(maintenant()),
        nouveaux = [];
      for (let k = this.SEMAINES; k >= 1; k--) {
        const lundiPasse = ajouterJours(lundi, -7 * k);
        /* les semaines plus anciennes que la première archive ne sont pas rattrapées (première utilisation) */
        if (k > 1 && !Object.keys(faits).some(cle => cle <= texteDeLaDate(lundiPasse))) continue;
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
      }
      if (Object.keys(faits).length !== Object.keys(copie.archives || {}).length) {
        const copieJour = structuredClone(Store.get("cj"));
        copieJour.archives = faits;
        EdtDonnees.enregistrerCj(copieJour);
      }
      if (nouveaux.length)
        toast(
          `Cahier journal archivé : ${nouveaux.length} fichier${nouveaux.length > 1 ? "s" : ""} Word (${nouveaux.map(date => majuscule(JOURS[date.getDay()])).join(", ")}) dans « Glacis/cahier-journal/archives/${this.anneeScolaire(nouveaux[0])} ».`,
          "",
          9000
        );
      return nouveaux.length;
    } finally {
      this._encours = false;
    }
  },
  /* bouton de Préparer › La semaine : refaire les archives de la semaine affichée */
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
        `Créer (ou refaire) ${jours.length} fichier${jours.length > 1 ? "s" : ""} Word, un par journée (${jours.map(date => majuscule(JOURS[date.getDay()])).join(", ")}), dans « cahier-journal/archives/${this.anneeScolaire(jours[0])} » ? Un fichier déjà archivé est remplacé.`,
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
    toast(
      n ? `${n} journée${n > 1 ? "s" : ""} archivée${n > 1 ? "s" : ""} en Word.` : "Archivage impossible.",
      n ? "" : "warn"
    );
  },
  /* Préparer › La semaine (l = son lundi) : bouton « Archiver en Word » */
  boutonSemaine(zone, lundiSemaine) {
    if (typeof EDITION !== "undefined" && EDITION !== "classe") return;
    const h = $(".ppSemH", zone);
    if (!h || !ArchivesCJ.joursPasses(lundiSemaine).length) return;
    const x = el(
      "button",
      {
        class: "btn mini",
        id: "ppArch",
        title:
          "Un fichier Word par journée passée de cette semaine (cahier journal et bilan), dans cahier-journal/archives. Fait automatiquement chaque semaine pour la semaine précédente.",
      },
      `${svg("archives")}<span>Archiver en Word</span>`
    );
    x.onclick = () => ArchivesCJ.semaine(lundiSemaine);
    h.querySelector(".small")?.before(x);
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
